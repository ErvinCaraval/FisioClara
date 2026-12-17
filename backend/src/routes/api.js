import { randomUUID } from "node:crypto";
import { construirLimpioEstado } from "../../../database/src/postgres.js";
import { eliminarCitasPendientesDePeriodos } from "../period-appointments.js";
import { calcularServidorMetricas, conciliarDiezmoDeducciones } from "../finance.js";
import { evaluarFormulaGasto } from "../finance/expense-formula.js";
import { crearProyeccionesFinancieras } from "../finance/projections.js";
import { validarEstadoPayload } from "../validation.js";
import { validarConfiguracionPeriodo } from "../validation/structure.js";
import { esAuthorized } from "../http/authorization.js";
import { leerJsonCuerpo } from "../http/request-body.js";
import { enviarJson } from "../http/response.js";

function errorSolicitud(mensaje, statusCode = 400) {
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
 * Enruta una solicitud `/api`, aplica autenticación/autorización y ejecuta el endpoint.
 * @param {{req: Object, res: Object, url: URL, db: Object, config: Object, auth: Object, procesarGastosRecurrentes?: Function}} opciones Contexto HTTP.
 * @returns {Promise<void>} Resuelve después de escribir la respuesta.
 * @throws {Error} Errores HTTP con `statusCode` y conflictos con `currentRevision`.
 * @sideeffect Lee o modifica PostgreSQL y puede registrar auditoría administrativa.
 */
export async function manejarApiSolicitud({
  req,
  res,
  url,
  db,
  config: configuracion,
  auth,
  procesarGastosRecurrentes
}) {
  const pathname = url.pathname;
  if (pathname.startsWith("/api/")) {
    if (pathname === "/api/health" && req.method === "GET") {
      await db.health();
      enviarJson(res, 200, { ok: true, storage: "postgresql" });
      return;
    }

    if (await auth.handleRequest(req, res, url)) return;

    let sesion = null;
    if (configuracion.authRequired) {
      sesion = await auth.getSession(req);
      if (!sesion) {
        enviarJson(res, 401, { error: "Inicia sesión con tu cuenta de Google." });
        return;
      }
      if (!auth.validateProtectedRequest(req, sesion)) {
        enviarJson(res, 403, { error: "La solicitud no superó la validación de seguridad." });
        return;
      }
    } else if (!esAuthorized(req, configuracion.accessKey)) {
      enviarJson(res, 401, { error: "Acceso no autorizado. Verifica la clave de acceso." });
      return;
    }

    if (pathname.startsWith("/api/admin/")) {
      if (!sesion) {
        enviarJson(res, 401, { error: "Inicia sesión con una cuenta de administrador." });
        return;
      }
      if (sesion.role !== "admin") {
        enviarJson(res, 403, { error: "No tienes permisos para administrar usuarios." });
        return;
      }
      if (pathname === "/api/admin/users" && req.method === "GET") {
        enviarJson(res, 200, { users: await db.listGoogleUsers() });
        return;
      }
      const historialFinancieroMatch = pathname.match(
        /^\/api\/admin\/users\/(\d+)\/financial-history$/
      );
      if (historialFinancieroMatch && req.method === "GET") {
        const userId = Number(historialFinancieroMatch[1]);
        if (!Number.isSafeInteger(userId)) {
          throw errorSolicitud("El usuario indicado no es válido.");
        }
        const user = await db.getGoogleUserById(userId);
        if (!user) {
          enviarJson(res, 404, { error: "No se encontró el usuario solicitado." });
          return;
        }
        if (user.status === "pendiente") {
          enviarJson(res, 200, { hasData: false, state: null });
          return;
        }
        await db.logAdminAccess({
          adminId: sesion.userId,
          userId,
          action: "consultar_datos"
        });
        const historial = await db.forUser(userId).readFinancialHistory();
        enviarJson(res, 200, { hasData: true, state: historial });
        return;
      }
      const rolMatch = pathname.match(/^\/api\/admin\/users\/(\d+)\/role$/);
      if (rolMatch && req.method === "PATCH") {
        const userId = Number(rolMatch[1]);
        const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
        if (
          !Number.isSafeInteger(userId) ||
          !cuerpo ||
          typeof cuerpo !== "object" ||
          Array.isArray(cuerpo) ||
          Object.keys(cuerpo).length !== 1 ||
          !["admin", "usuario"].includes(cuerpo.role)
        ) {
          throw errorSolicitud("El rol solicitado no es válido.");
        }
        const user = await db.updateGoogleUserRole(userId, cuerpo.role, sesion.userId);
        if (!user) {
          enviarJson(res, 404, { error: "No se encontró el usuario solicitado." });
          return;
        }
        enviarJson(res, 200, { user });
        return;
      }
      const usuarioMatch = pathname.match(/^\/api\/admin\/users\/(\d+)$/);
      if (usuarioMatch && req.method === "DELETE") {
        const userId = Number(usuarioMatch[1]);
        if (!Number.isSafeInteger(userId)) {
          throw errorSolicitud("El usuario indicado no es válido.");
        }
        const result = await db.deleteGoogleUser(userId, sesion.userId);
        if (!result) {
          enviarJson(res, 404, { error: "No se encontró el usuario solicitado." });
          return;
        }
        enviarJson(res, 200, { deleted: true });
        return;
      }
      if (usuarioMatch && req.method === "PATCH") {
        const userId = Number(usuarioMatch[1]);
        const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
        if (
          !Number.isSafeInteger(userId) ||
          !cuerpo ||
          typeof cuerpo !== "object" ||
          Array.isArray(cuerpo) ||
          Object.keys(cuerpo).length !== 1 ||
          !["activo", "bloqueado"].includes(cuerpo.status)
        ) {
          throw errorSolicitud("El estado de acceso solicitado no es válido.");
        }
        const user = await db.updateGoogleUserAccess(userId, cuerpo.status, sesion.userId);
        if (!user) {
          enviarJson(res, 404, { error: "No se encontró el usuario solicitado." });
          return;
        }
        enviarJson(res, 200, { user });
        return;
      }
      enviarJson(res, 404, { error: "Endpoint de administración no encontrado." });
      return;
    }

    const dbUsuario = sesion ? db.forUser(sesion.userId) : db;
    const procesarGastosUsuario = procesarGastosRecurrentes
      ? () => procesarGastosRecurrentes(sesion?.userId)
      : null;

    if (pathname === "/api/state" && req.method === "GET") {
      const instantanea = procesarGastosUsuario
        ? await procesarGastosUsuario()
        : await dbUsuario.readState();
      enviarJson(res, 200, instantanea);
      return;
    }

    if (pathname === "/api/state" && req.method === "PUT") {
      const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
      const candidatoEstado = cuerpo?.state ?? cuerpo;
      const esperadoRevision = cuerpo?.expectedRevision ?? null;
      validarEstadoPayload(candidatoEstado);
      await dbUsuario.writeState(candidatoEstado, {
        expectedRevision: esperadoRevision,
        protectClosedPeriods: true
      });
      const resultado = procesarGastosUsuario
        ? await procesarGastosUsuario()
        : await dbUsuario.readState();
      enviarJson(res, 200, {
        revision: resultado.revision,
        updatedAt: resultado.updatedAt,
        state: resultado.state
      });
      return;
    }

    if (pathname === "/api/periods/closed/delete" && req.method === "POST") {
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
        throw errorSolicitud("La solicitud de eliminación de períodos no es válida.");
      }

      const instantanea = await dbUsuario.readState();
      if (cuerpo.expectedRevision !== instantanea.revision) {
        const error = errorSolicitud(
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
        throw errorSolicitud(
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
        throw errorSolicitud(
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
      return;
    }

    if (pathname === "/api/backup/restore" && req.method === "POST") {
      const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
      const candidatoEstado = cuerpo?.state ?? cuerpo;
      validarEstadoPayload(candidatoEstado);
      await dbUsuario.writeState(candidatoEstado, { expectedRevision: null });
      const resultado = procesarGastosUsuario
        ? await procesarGastosUsuario()
        : await dbUsuario.readState();
      enviarJson(res, 200, {
        revision: resultado.revision,
        updatedAt: resultado.updatedAt,
        state: resultado.state
      });
      return;
    }

    if (pathname === "/api/state/reset" && req.method === "POST") {
      const resultado = await dbUsuario.writeState(construirLimpioEstado(), { expectedRevision: null });
      enviarJson(res, 200, resultado);
      return;
    }

    if (pathname === "/api/metrics" && req.method === "GET") {
      const instantanea = procesarGastosUsuario
        ? await procesarGastosUsuario()
        : await dbUsuario.readState();
      const { state: estado } = instantanea;
      if (url.searchParams.has("periodConfig") || url.searchParams.has("reference")) {
        const error = new Error("Envía las fechas inicial y final del período ya resueltas por la interfaz.");
        error.statusCode = 400;
        throw error;
      }
      const inicio = url.searchParams.get("start") || estado.meta.hoyISO;
      const fin = url.searchParams.get("end") || estado.meta.hoyISO;
      const periodoSolicitado = url.searchParams.get("period");
      if (periodoSolicitado) {
        validarConfiguracionPeriodo({ opcion: periodoSolicitado }, "consulta de métricas");
      }
      const periodo = periodoSolicitado || null;
      const fechaCriterio = url.searchParams.get("basis") || "pago";
      const metricas = calcularServidorMetricas(estado, inicio, fin, periodo, fechaCriterio);
      enviarJson(res, 200, { metrics: metricas });
      return;
    }

    if (pathname === "/api/expenses/formula/preview" && req.method === "POST") {
      const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
      if (
        !cuerpo ||
        typeof cuerpo !== "object" ||
        Array.isArray(cuerpo) ||
        Object.keys(cuerpo).some((clave) => !["expression", "variables"].includes(clave))
      ) {
        throw errorSolicitud("La solicitud de cálculo de gasto no es válida.");
      }
      const amount = evaluarFormulaGasto(cuerpo.expression, cuerpo.variables);
      enviarJson(res, 200, { amount });
      return;
    }

    if (pathname === "/api/finance/projections" && req.method === "GET") {
      const instantanea = await dbUsuario.readState();
      const textoPeriodos = url.searchParams.get("periods");
      const textoHorizonte = url.searchParams.get("horizon") || "3";
      if (
        [...url.searchParams.keys()].some((clave) => !["periods", "horizon"].includes(clave)) ||
        (textoPeriodos !== null && !/^[1-9]\d*$/.test(textoPeriodos)) ||
        !/^[1-9]\d*$/.test(textoHorizonte)
      ) {
        throw errorSolicitud("Los parámetros de la proyección no son válidos.");
      }
      const periodosDisponibles = instantanea.state.periodosFinancieros
        .filter((periodo) => periodo.estado === "cerrado").length;
      const cantidadPeriodos = textoPeriodos === null
        ? Math.min(6, periodosDisponibles)
        : Number(textoPeriodos);
      try {
        const proyecciones = crearProyeccionesFinancieras(
          instantanea.state,
          cantidadPeriodos,
          Number(textoHorizonte)
        );
        enviarJson(res, 200, proyecciones);
      } catch (error) {
        if (error instanceof RangeError) throw errorSolicitud(error.message);
        throw error;
      }
      return;
    }

    if (pathname === "/api/tithe/reconcile" && req.method === "POST") {
      const instantanea = await dbUsuario.readState();
      const resultado = conciliarDiezmoDeducciones(instantanea.state, instantanea.state.meta.hoyISO);
      const guardado = await dbUsuario.writeState(instantanea.state, { expectedRevision: instantanea.revision });
      enviarJson(res, 200, { ...resultado, revision: guardado.revision, state: guardado.state });
      return;
    }

    enviarJson(res, 404, { error: "Endpoint no encontrado." });
    return;
  }
}
