import { obtenerGastoFrecuencia, obtenerGastoMetricasEnRango, movimientoPerteneceAlRango } from "./common.js";

/**
 * Agrega gastos pagados y pendientes por tipo, categoría y frecuencia dentro del rango.
 * @param {Object} estado Estado del usuario.
 * @param {string} inicioISO Inicio inclusivo `YYYY-MM-DD`.
 * @param {string} finISO Fin inclusivo `YYYY-MM-DD`.
 * @param {"pago"|"ocurrencia"} fechaCriterio Criterio temporal activo.
 * @param {string|null} [periodoId] ID del período consultado si existe.
 * @returns {Object} Totales y desgloses de gastos para el rango.
 */
export function calcularGastoMetricas(estado, inicioISO, finISO, fechaCriterio, periodoId = null) {
  const otrosGastosPeriodo = obtenerGastoMetricasEnRango(estado, inicioISO, finISO, fechaCriterio, periodoId);
  const gastosPendientes = (estado.otrosGastos || []).filter(
    (gasto) =>
      gasto.estadoPago === "pendiente" &&
      movimientoPerteneceAlRango(
        gasto,
        gasto.fechaOcurrencia || gasto.fecha,
        inicioISO,
        finISO,
        periodoId
      )
  );
  const totalGastosPendientes = gastosPendientes.reduce(
    (suma, gasto) => suma + Math.round(Number(gasto.valor) || 0),
    0
  );
  const totalOtrosGastos = otrosGastosPeriodo.reduce(
    (suma, gasto) => suma + Math.round(gasto.valor || 0),
    0
  );
  const gastosPorTipo = { Trabajo: 0, Personal: 0, "Sin clasificar": 0 };
  const gastosPorFrecuencia = {
    Diario: 0,
    Semanal: 0,
    Quincenal: 0,
    Mensual: 0,
    Trimestral: 0,
    Semestral: 0,
    Anual: 0,
    Ocasional: 0
  };
  const gastosPorCategoria = {};
  const gastosPorCategoriaYFrecuencia = {};
  const gastosPorTipoYFrecuencia = {
    Diario: { Trabajo: 0, Personal: 0, "Sin clasificar": 0 }
  };
  for (const gasto of otrosGastosPeriodo) {
    const categoria = (estado.categoriasGastos || []).find((elemento) => elemento.nombre === gasto.categoria);
    const tipo = ["Trabajo", "Personal", "Sin clasificar"].includes(categoria?.tipo)
      ? categoria.tipo
      : ["Trabajo", "Personal", "Sin clasificar"].includes(gasto.tipo)
        ? gasto.tipo
        : "Sin clasificar";
    const monto = Math.round(Number(gasto.valor) || 0);
    gastosPorTipo[tipo] += monto;
    const frecuencia = obtenerGastoFrecuencia(estado, gasto);
    gastosPorFrecuencia[frecuencia] += monto;
    gastosPorCategoria[gasto.categoria || "Sin categoría"] =
      (gastosPorCategoria[gasto.categoria || "Sin categoría"] || 0) + monto;
    gastosPorCategoriaYFrecuencia[frecuencia] ||= {};
    gastosPorCategoriaYFrecuencia[frecuencia][gasto.categoria || "Sin categoría"] =
      (gastosPorCategoriaYFrecuencia[frecuencia][gasto.categoria || "Sin categoría"] || 0) + monto;
    gastosPorTipoYFrecuencia[frecuencia] ||= { Trabajo: 0, Personal: 0, "Sin clasificar": 0 };
    gastosPorTipoYFrecuencia[frecuencia][tipo] += monto;
  }
  const totalGastos = totalOtrosGastos;
  return {
    otrosGastosPeriodo,
    totalGastosPendientes,
    totalOtrosGastos,
    totalGastos,
    gastosPorTipo,
    gastosPorFrecuencia,
    gastosPorCategoria,
    gastosPorCategoriaYFrecuencia,
    gastosPorTipoYFrecuencia
  };
}
