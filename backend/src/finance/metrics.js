import { esValidoISOFecha } from "../validation/primitives.js";
import { PERIODO_FRECUENCIA_POR_OPCION } from "./calendar.js";
import { calcularCitaMetricas } from "./metrics/appointments.js";
import { calcularGastoMetricas } from "./metrics/expenses.js";
import { calcularIngresoMetricas } from "./metrics/income.js";
import { calcularAhorrosMetricas } from "./metrics/savings.js";
import { calcularDiezmoMetricas } from "./metrics/tithe.js";

/**
 * Calcula en el servidor todas las métricas financieras y de citas para un rango dado.
 * @param {Object} estado Estado completo del tenant.
 * @param {string} inicioISO Inicio inclusivo del rango `YYYY-MM-DD`.
 * @param {string} finISO Fin inclusivo del rango `YYYY-MM-DD`.
 * @param {string|null} [periodoOpcion] Código de opción de período (`1d`, `7d`, `1m`, etc.).
 * @param {"pago"|"ocurrencia"} [fechaCriterio] Criterio de fecha para gastos pagados.
 * @returns {Object} Resumen de ingresos, gastos, diezmo definitivo/provisional, apartados y citas.
 * @throws {Error} Error HTTP `400` si el rango o el criterio temporal son inválidos.
 */
export function calcularServidorMetricas(estado, inicioISO, finISO, periodoOpcion = null, fechaCriterio = "pago") {
  if (!esValidoISOFecha(inicioISO) || !esValidoISOFecha(finISO) || inicioISO > finISO) {
    const error = new Error("Rango de fechas inválido (usa YYYY-MM-DD con inicio <= fin).");
    error.statusCode = 400;
    throw error;
  }
  if (!["pago", "ocurrencia"].includes(fechaCriterio)) {
    const error = new Error("Criterio temporal inválido (usa pago u ocurrencia).");
    error.statusCode = 400;
    throw error;
  }

  const activoFrecuencia = periodoOpcion ? PERIODO_FRECUENCIA_POR_OPCION[periodoOpcion] || null : null;
  const periodoId = (estado.periodosFinancieros || []).find(
    (periodo) => periodo.inicio === inicioISO && periodo.fin === finISO
  )?.id || null;
  const ingresoMetricas = calcularIngresoMetricas(estado, inicioISO, finISO, periodoId);
  const gastoMetricas = calcularGastoMetricas(estado, inicioISO, finISO, fechaCriterio, periodoId);
  const diezmoMetricas = calcularDiezmoMetricas(
    estado,
    inicioISO,
    finISO,
    fechaCriterio,
    ingresoMetricas.ingresos,
    gastoMetricas.totalGastos,
    periodoId,
    activoFrecuencia
  );
  const citaMetricas = calcularCitaMetricas(estado, inicioISO, finISO);
  const ingresosProyectados = ingresoMetricas.ingresos + citaMetricas.pendienteCobro;
  const gastosProyectados =
    gastoMetricas.totalGastos + gastoMetricas.totalGastosPendientes;
  const ahorrosMetricas = calcularAhorrosMetricas(
    estado,
    inicioISO,
    finISO,
    diezmoMetricas.saldoEstimado,
    diezmoMetricas.gananciaAntesDiezmo,
    ingresoMetricas.ingresos,
    periodoId
  );

  return {
    startISO: inicioISO,
    endISO: finISO,
    activeFrequency: activoFrecuencia,
    ingresos: ingresoMetricas.ingresos,
    ingresosPorMedio: ingresoMetricas.ingresosPorMedio,
    totalOtrosGastos: gastoMetricas.totalOtrosGastos,
    totalGastosTrabajo: gastoMetricas.gastosPorTipo.Trabajo,
    totalGastosPersonales: gastoMetricas.gastosPorTipo.Personal,
    totalGastosSinClasificar: gastoMetricas.gastosPorTipo["Sin clasificar"],
    gastosPorFrecuencia: gastoMetricas.gastosPorFrecuencia,
    gastosPorCategoria: gastoMetricas.gastosPorCategoria,
    gastosPorCategoriaYFrecuencia: gastoMetricas.gastosPorCategoriaYFrecuencia,
    gastosPorTipoYFrecuencia: gastoMetricas.gastosPorTipoYFrecuencia,
    totalGastos: gastoMetricas.totalGastos,
    ...diezmoMetricas,
    ...ahorrosMetricas,
    pendienteCobro: citaMetricas.pendienteCobro,
    citasPendientesCobro: citaMetricas.citasPendientesCobro,
    citasCount: citaMetricas.citasCount,
    citasRealizadasCount: citaMetricas.citasRealizadasCount,
    cobrosCount: ingresoMetricas.cobrosPeriodo.length,
    totalGastosPendientes: gastoMetricas.totalGastosPendientes,
    ingresosProyectados,
    gastosProyectados,
    gastosReales: gastoMetricas.totalGastos,
    resultadoReal: diezmoMetricas.gananciaAntesDiezmo,
    resultadoProyectado: ingresosProyectados - gastosProyectados,
    gastosCount: gastoMetricas.otrosGastosPeriodo.length
  };
}
