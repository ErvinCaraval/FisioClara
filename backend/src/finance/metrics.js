import { esValidoISOFecha } from "../validation/primitives.js";
import { PERIODO_FRECUENCIA_POR_OPCION } from "./calendar.js";
import { generarServidorRecurrenteObligaciones } from "./obligations.js";
import { calcularCitaMetricas } from "./metrics/appointments.js";
import { calcularGastoMetricas } from "./metrics/expenses.js";
import { calcularIngresoMetricas } from "./metrics/income.js";
import { calcularAhorrosMetricas } from "./metrics/savings.js";
import { calcularDiezmoMetricas } from "./metrics/tithe.js";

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
  const ingresoMetricas = calcularIngresoMetricas(estado, inicioISO, finISO);
  const gastoMetricas = calcularGastoMetricas(estado, inicioISO, finISO, fechaCriterio);
  const diezmoMetricas = calcularDiezmoMetricas(
    estado,
    inicioISO,
    finISO,
    fechaCriterio,
    ingresoMetricas.ingresos,
    gastoMetricas.totalGastos
  );
  const citaMetricas = calcularCitaMetricas(estado, inicioISO, finISO);
  const obligaciones = generarServidorRecurrenteObligaciones(estado, inicioISO, finISO);
  const totalObligacionesProgramadas = obligaciones.reduce((suma, elemento) => suma + elemento.montoProgramado, 0);
  const totalObligaciones = obligaciones.reduce((suma, elemento) => suma + elemento.saldoPendiente, 0);
  const ingresosProyectados = ingresoMetricas.ingresos + citaMetricas.pendienteCobro;
  const gastosProyectados =
    gastoMetricas.totalGastos + totalObligaciones + gastoMetricas.totalGastosOcasionalesPendientes;
  const ahorrosMetricas = calcularAhorrosMetricas(
    estado,
    inicioISO,
    finISO,
    diezmoMetricas.saldoEstimado,
    diezmoMetricas.gananciaAntesDiezmo,
    ingresoMetricas.ingresos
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
    obligacionesProgramadas: obligaciones,
    totalObligacionesProgramadas,
    totalObligaciones,
    totalGastosOcasionalesPendientes: gastoMetricas.totalGastosOcasionalesPendientes,
    ingresosProyectados,
    gastosProyectados,
    gastosReales: gastoMetricas.totalGastos,
    resultadoReal: diezmoMetricas.gananciaAntesDiezmo,
    resultadoProyectado: ingresosProyectados - gastosProyectados,
    gastosCount: gastoMetricas.otrosGastosPeriodo.length
  };
}
