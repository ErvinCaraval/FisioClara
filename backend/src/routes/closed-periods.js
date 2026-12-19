import { randomUUID } from "node:crypto";
import { leerJsonCuerpo } from "../http/request-body.js";
import { enviarJson } from "../http/response.js";
import { eliminarCitasPendientesDePeriodos } from "../period-appointments.js";
import { validarEstadoPayload } from "../validation.js";

function crearErrorSolicitud(mensaje, statusCode = 400) {
  const error = new Error(mensaje);
  error.statusCode = statusCode;
  return error;
}

function obtenerFechaHoraBogota() {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date());
  const campos = Object.fromEntries(
    partes.filter((parte) => parte.type !== "literal").map((parte) => [parte.type, parte.value])
  );
  return `${campos.year}-${campos.month}-${campos.day} ${campos.hour}:${campos.minute}`;
}

function obtenerCobroOrigen(pago) {
  if (pago.cobroOrigenId) return pago.cobroOrigenId;
  const prefijo = "Devolución de ";
  return typeof pago.nota === "string" && pago.nota.startsWith(prefijo)
    ? pago.nota.slice(prefijo.length)
    : null;
}

/**
 * Procesa `POST /api/periods/closed/delete` eliminando períodos cerrados y sus dependencias válidas.
 * @param {{req: Object, res: Object, dbUsuario: Object, configuracion: Object}} contexto
 * @returns {Promise<void>} Responde con el nuevo estado, revisión y conteos eliminados.
 * @throws {Error} Errores HTTP `400` por formato inválido o `409` por conflicto de revisión/devoluciones.
 * @sideeffect Elimina períodos, movimientos, deducciones de diezmo y citas pendientes asociadas en PostgreSQL.
 */
export async function manejarEliminarPeriodosCerrados({ req, res, dbUsuario, configuracion }) {
  const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
  if (
    !cuerpo ||
    typeof cuerpo !== "object" ||
    Array.isArray(cuerpo) ||
    !Array.isArray(cuerpo.ids) ||
    cuerpo.ids.length < 1 ||
    cuerpo.ids.length > 1000 ||
    !Number.isSafeInteger(cuerpo.expectedRevision) ||
    cuerpo.expectedRevision < 1 ||
    cuerpo.ids.some((id) => typeof id !== "string" || !id.trim() || id.length > 256) ||
    new Set(cuerpo.ids).size !== cuerpo.ids.length ||
    Object.keys(cuerpo).some((clave) => !["ids", "expectedRevision"].includes(clave))
  ) {
    throw crearErrorSolicitud("La solicitud de eliminación de períodos no es válida.");
  }

  const instantanea = await dbUsuario.readState();
  if (cuerpo.expectedRevision !== instantanea.revision) {
    const error = crearErrorSolicitud(
      `El historial cambió: el servidor tiene la revisión ${instantanea.revision}. Actualiza la pantalla e inténtalo de nuevo.`,
      409
    );
    error.currentRevision = instantanea.revision;
    throw error;
  }

  const idsSolicitados = new Set(cuerpo.ids);
  const periodosSeleccionados = instantanea.state.periodosFinancieros.filter(
    (periodo) => idsSolicitados.has(periodo.id) && periodo.estado === "cerrado"
  );
  if (periodosSeleccionados.length !== idsSolicitados.size) {
    throw crearErrorSolicitud(
      "Uno o más períodos ya no existen o no están cerrados. Actualiza el historial.",
      409
    );
  }

  const cobrosAEliminar = instantanea.state.cobros.filter(
    (pago) => idsSolicitados.has(pago.periodoId)
  );
  const cobrosIdsAEliminar = new Set(cobrosAEliminar.map((pago) => pago.id));
  const devolucionExterna = instantanea.state.cobros.find(
    (pago) =>
      pago.esDevolucion &&
      !idsSolicitados.has(pago.periodoId) &&
      cobrosIdsAEliminar.has(obtenerCobroOrigen(pago))
  );
  if (devolucionExterna) {
    throw crearErrorSolicitud(
      "No se puede eliminar: una devolución fuera de estos períodos depende de un cobro seleccionado.",
      409
    );
  }

  const siguienteEstado = structuredClone(instantanea.state);
  const citasEliminadas = eliminarCitasPendientesDePeriodos(
    siguienteEstado,
    periodosSeleccionados
  );
  const periodos = new Map(
    periodosSeleccionados.map((periodo) => [periodo.id, periodo])
  );
  const gastosAEliminar = siguienteEstado.otrosGastos.filter(
    (gasto) => idsSolicitados.has(gasto.periodoId)
  );
  const gastoIdsAEliminar = new Set(gastosAEliminar.map((gasto) => gasto.id));
  for (const programacion of siguienteEstado.gastosRecurrentes || []) {
    if (idsSolicitados.has(programacion.periodoId)) {
      programacion.periodoId = null;
      programacion.estado = "finalizada";
    }
    for (const ocurrencia of programacion.ocurrencias || []) {
      if (!gastoIdsAEliminar.has(ocurrencia.gastoId)) continue;
      ocurrencia.gastoId = null;
      ocurrencia.omitida = true;
    }
  }
  siguienteEstado.periodosFinancieros = siguienteEstado.periodosFinancieros.filter(
    (periodo) => !idsSolicitados.has(periodo.id)
  );
  siguienteEstado.cobros = siguienteEstado.cobros.filter(
    (pago) => !idsSolicitados.has(pago.periodoId)
  );
  siguienteEstado.otrosGastos = siguienteEstado.otrosGastos.filter(
    (gasto) => !idsSolicitados.has(gasto.periodoId)
  );
  for (const apartado of siguienteEstado.apartados) {
    for (const entrega of apartado.entregas || []) {
      if (idsSolicitados.has(entrega.periodoId)) entrega.periodoId = null;
    }
  }

  let deduccionesEliminadas = 0;
  const diezmo = siguienteEstado.apartados.find(
    (apartado) =>
      apartado.id === "apa_diezmo" ||
      (apartado.nombre || "").trim().toLocaleLowerCase() === "diezmo"
  );
  if (Array.isArray(diezmo?.deducciones)) {
    const deduccionesOriginales = diezmo.deducciones.length;
    diezmo.deducciones = diezmo.deducciones.filter(
      (deduccion) =>
        ![...periodos.values()].some(
          (periodo) => deduccion.inicio >= periodo.inicio && deduccion.fin <= periodo.fin
        )
    );
    deduccionesEliminadas = deduccionesOriginales - diezmo.deducciones.length;
  }

  siguienteEstado.auditoria.unshift({
    id: `aud_${randomUUID()}`,
    fechaHora: obtenerFechaHoraBogota(),
    usuario: "Titular",
    accion: "Eliminar períodos cerrados",
    detalle: `${periodosSeleccionados.length} período(s), ${citasEliminadas.length} cita(s) pendiente(s) y sus movimientos asignados`,
    anterior: `${cobrosAEliminar.length} cobro(s), ${gastosAEliminar.length} gasto(s)`,
    nuevo: "Eliminados permanentemente"
  });
  validarEstadoPayload(siguienteEstado);

  const resultado = await dbUsuario.writeState(siguienteEstado, {
    expectedRevision: cuerpo.expectedRevision,
    protectClosedPeriods: true,
    allowClosedPeriodDeletion: cuerpo.ids
  });
  enviarJson(res, 200, {
    ...resultado,
    deletedPeriodIds: cuerpo.ids,
    deletedPaymentCount: cobrosAEliminar.length,
    deletedExpenseCount: gastosAEliminar.length,
    deletedTitheDeductionCount: deduccionesEliminadas,
    deletedAppointmentCount: citasEliminadas.length,
    deletedAppointmentIds: citasEliminadas
  });
}
