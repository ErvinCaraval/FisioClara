import {
  verificar,
  verificarSoloKeys,
  verificarTexto,
  verificarImporte,
  esValidoISOFecha
} from "./primitives.js";

function obtenerOrigenLegadoDevolucion(pago) {
  const prefijo = "Devolución de ";
  return typeof pago.nota === "string" && pago.nota.startsWith(prefijo)
    ? pago.nota.slice(prefijo.length)
    : null;
}

/**
 * Valida cobros y devoluciones asegurando origen válido y que los reembolsos no superen el cobro original.
 * @param {Object} payload Estado completo a validar.
 * @returns {void}
 * @throws {Error} Error HTTP `400` si algún cobro o devolución viola reglas financieras.
 */
export function validarPagos(payload) {
  const pagosPorIdentificador = new Map(payload.cobros.map((cobro) => [cobro.id, cobro]));
  const reembolsadoTotals = new Map();

  for (const pago of payload.cobros) {
    verificarSoloKeys(
      pago,
      new Set([
        "id", "citaId", "cobroOrigenId", "fecha", "monto",
        "medio", "pagador", "nota", "esDevolucion", "periodoId",
        "origen", "fuenteIngresoId", "concepto"
      ]),
      "cobros"
    );
    verificarTexto(pago.id, "El id del cobro", { requerido: true });
    if (pago.periodoId !== undefined && pago.periodoId !== null) {
      verificarTexto(pago.periodoId, `El período del cobro ${pago.id}`, { requerido: true });
    }
    verificar(esValidoISOFecha(pago.fecha), `Fecha inválida en cobro ${pago.id}.`);
    verificarImporte(pago.monto, `Monto del cobro ${pago.id}`);
    verificar(pago.monto !== 0, `Monto inválido en cobro ${pago.id}.`);
    if (pago.citaId !== undefined && pago.citaId !== null) {
      verificarTexto(pago.citaId, `Cita del cobro ${pago.id}`);
    }
    if (pago.origen !== undefined) {
      verificar(["cita", "manual"].includes(pago.origen), `Origen inválido en cobro ${pago.id}.`);
      verificar(
        pago.origen !== "manual" || (!pago.citaId && typeof pago.fuenteIngresoId === "string"),
        `El ingreso manual ${pago.id} requiere una fuente y no puede vincularse a una cita.`
      );
      verificar(
        pago.origen !== "manual" || typeof pago.periodoId === "string",
        `El ingreso ${pago.id} requiere un período financiero.`
      );
      verificar(
        pago.origen !== "cita" || typeof pago.periodoId === "string",
        `El cobro de cita ${pago.id} requiere un período financiero.`
      );
      verificar(
        pago.origen !== "manual" || (typeof pago.concepto === "string" && pago.concepto.trim().length > 0),
        `El ingreso manual ${pago.id} requiere un concepto.`
      );
      verificar(
        pago.origen !== "cita" || Boolean(pago.citaId),
        `El cobro de cita ${pago.id} requiere una cita vinculada.`
      );
    }
    if (pago.fuenteIngresoId !== undefined && pago.fuenteIngresoId !== null) {
      verificarTexto(pago.fuenteIngresoId, `Fuente del cobro ${pago.id}`, { requerido: true });
      verificar(
        (payload.fuentesIngresos || []).some((fuente) => fuente.id === pago.fuenteIngresoId),
        `El cobro ${pago.id} referencia una fuente de ingresos inexistente.`
      );
    }
    if (pago.concepto !== undefined) {
      verificarTexto(pago.concepto, `Concepto del cobro ${pago.id}`);
      verificar(pago.concepto.length <= 160, `El concepto del cobro ${pago.id} supera 160 caracteres.`);
    }
    if (pago.cobroOrigenId !== undefined && pago.cobroOrigenId !== null) {
      verificarTexto(pago.cobroOrigenId, `Cobro origen de ${pago.id}`, { requerido: true });
    }
    for (const clave of ["medio", "pagador", "nota"]) {
      if (pago[clave] !== undefined) verificarTexto(pago[clave], `${clave} en cobro ${pago.id}`);
    }
    if (pago.esDevolucion !== undefined) {
      verificar(typeof pago.esDevolucion === "boolean", `El indicador de devolución en ${pago.id} debe ser booleano.`);
    }

    if (pago.esDevolucion) {
      verificar(pago.monto < 0, `La devolución ${pago.id} debe tener monto negativo.`);
      const origenId = pago.cobroOrigenId ?? obtenerOrigenLegadoDevolucion(pago);
      verificar(
        typeof origenId === "string" && origenId.trim().length > 0,
        `La devolución ${pago.id} requiere un cobro de origen válido.`
      );
      verificarTexto(origenId, `El cobro de origen de la devolución ${pago.id}`, { requerido: true });
      const origen = pagosPorIdentificador.get(origenId);
      verificar(origen && !origen.esDevolucion, `Cobro origen inválido en devolución ${pago.id}.`);
      verificar(
        pago.origen === undefined || pago.origen === origen.origen,
        `La devolución ${pago.id} debe conservar el origen de su cobro original.`
      );
      verificar(
        pago.fuenteIngresoId === undefined || pago.fuenteIngresoId === origen.fuenteIngresoId,
        `La devolución ${pago.id} debe conservar la fuente de su cobro original.`
      );
      verificar(
        !origen.citaId || pago.citaId === origen.citaId,
        `La devolución ${pago.id} debe conservar la cita de su cobro original.`
      );
      const siguienteTotal = (reembolsadoTotals.get(origen.id) || 0) + Math.abs(pago.monto);
      verificar(Number.isSafeInteger(siguienteTotal), `Las devoluciones exceden el rango seguro del cobro ${origen.id}.`);
      verificar(siguienteTotal <= origen.monto, `Las devoluciones superan el cobro ${origen.id}.`);
      reembolsadoTotals.set(origen.id, siguienteTotal);
    } else {
      verificar(
        pago.cobroOrigenId === undefined || pago.cobroOrigenId === null,
        `Solo una devolución puede tener cobro de origen (${pago.id}).`
      );
      verificar(pago.monto > 0, `El cobro ${pago.id} debe ser positivo.`);
    }
  }
}
