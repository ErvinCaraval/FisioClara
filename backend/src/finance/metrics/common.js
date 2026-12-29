import { enRango } from "../calendar.js";

/**
 * Determina si uns movimiento pertenece al rango por `periodoId` explícito o por fecha.
 * @param {Object} movimiento Registro con posible `periodoId`.
 * @param {string|null} fecha Fecha efectiva del movimiento.
 * @param {string} inicioISO Inicio inclusivo `YYYY-MM-DD`.
 * @param {string} finISO Fin inclusivo `YYYY-MM-DD`.
 * @param {string|null} [periodoId] ID del período consultado si existe.
 * @returns {boolean}
 */
export function movimientoPerteneceAlRango(movimiento, fecha, inicioISO, finISO, periodoId = null) {
  if (periodoId && movimiento.periodoId) return movimiento.periodoId === periodoId;
  return Boolean(fecha && enRango(fecha, inicioISO, finISO));
}

/**
 * Resuelve la frecuencia efectiva de un gasto usando su snapshot o su categoría.
 * @param {Object} estado Estado del usuario.
 * @param {Object} gasto Registro de gasto.
 * @returns {string} Frecuencia normalizada.
 */
export function obtenerGastoFrecuencia(estado, gasto) {
  const guardadoFrecuencia = ["Diario", "Semanal", "Quincenal", "Mensual", "Trimestral", "Semestral", "Anual", "Ocasional"].includes(gasto.frecuencia)
    ? gasto.frecuencia
    : null;
  const categoriaFrecuencia = (estado.categoriasGastos || []).find(
    (categoria) => categoria.nombre === gasto.categoria
  )?.frecuencia;
  return guardadoFrecuencia || categoriaFrecuencia || "Ocasional";
}

/**
 * Obtiene la fecha computable de un gasto pagado según el criterio temporal (`pago` u `ocurrencia`).
 * @param {Object} gasto Registro de gasto.
 * @param {"pago"|"ocurrencia"} fechaCriterio Criterio temporal activo.
 * @returns {string|null} Fecha ISO o `null` si el gasto está pendiente.
 */
export function obtenerGastoFecha(gasto, fechaCriterio) {
  if ((gasto.estadoPago || "pagado") !== "pagado") return null;
  return fechaCriterio === "ocurrencia"
    ? gasto.fechaOcurrencia || gasto.fecha
    : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
}

/**
 * Filtra gastos pagados que pertenecen al rango o período indicado.
 * @param {Object} estado Estado del usuario.
 * @param {string} inicioISO Inicio inclusivo `YYYY-MM-DD`.
 * @param {string} finISO Fin inclusivo `YYYY-MM-DD`.
 * @param {"pago"|"ocurrencia"} fechaCriterio Criterio temporal activo.
 * @param {string|null} [periodoId] ID de período opcional.
 * @returns {Array<Object>} Gastos pagados dentro del rango.
 */
export function obtenerGastoMetricasEnRango(estado, inicioISO, finISO, fechaCriterio, periodoId = null) {
  return (estado.otrosGastos || []).filter((gasto) => {
    const fecha = obtenerGastoFecha(gasto, fechaCriterio);
    return Boolean(fecha) && movimientoPerteneceAlRango(gasto, fecha, inicioISO, finISO, periodoId);
  });
}
