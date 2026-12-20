import test from "node:test";
import assert from "node:assert/strict";
import { crearProyeccionesFinancieras } from "../../backend/src/finance/projections.js";
import {
  crearCompromisosFuturos
} from "../../backend/src/finance/projections/drivers.js";
import { crearRangoFechas } from "../../backend/src/finance/projections/scenarios.js";

function crearEstado(cantidades) {
  const periodosFinancieros = cantidades.map((_, indice) => {
    const inicio = new Date(Date.UTC(2026, indice, 1));
    const fin = new Date(Date.UTC(2026, indice + 1, 0));
    return {
      id: `period_${indice}`,
      inicio: inicio.toISOString().slice(0, 10),
      fin: fin.toISOString().slice(0, 10),
      estado: "cerrado"
    };
  });
  const cobros = [];
  const otrosGastos = [];
  cantidades.forEach(([ingresos, gastos], indice) => {
    cobros.push({ periodoId: `period_${indice}`, fecha: periodosFinancieros[indice].fin, monto: ingresos });
    otrosGastos.push({
      periodoId: `period_${indice}`,
      fechaPago: periodosFinancieros[indice].fin,
      estadoPago: "pagado",
      categoria: "Insumos",
      valor: gastos
    });
  });
  return { periodosFinancieros, cobros, otrosGastos };
}

test("period-bound projections use the same natural quincena cadence as expense materialization", () => {
  const state = {
    periodosFinancieros: [{
      id: "quincena",
      inicio: "2026-01-16",
      fin: "2026-02-15",
      estado: "abierto"
    }],
    categoriasGastos: [{ nombre: "Servicios", frecuencia: "Quincenal", tipo: "Trabajo" }],
    gastosRecurrentes: [{
      id: "programacion_quincenal",
      periodoId: "quincena",
      nombre: "Servicios",
      categoria: "Servicios",
      frecuencia: "Quincenal",
      intervalo: 1,
      fechaInicio: "2026-01-16",
      fechaFin: "2026-02-15",
      estado: "activa",
      valor: 10000,
      tipoImporte: "fijo",
      ocurrencias: [{ fecha: "2026-01-16", gastoId: "gasto_actual", omitida: false }]
    }],
    otrosGastos: [],
    citas: [],
    cobros: []
  };
  const ranges = [
    { start: "2026-01-16", end: "2026-01-31" },
    { start: "2026-02-01", end: "2026-02-15" }
  ];

  const commitments = crearCompromisosFuturos(state, ranges, "2026-01-17");

  assert.deepEqual(commitments.byPeriod[0].recurringExpenses, []);
  assert.deepEqual(
    commitments.byPeriod[1].recurringExpenses.map((expense) => expense.date),
    ["2026-02-01"]
  );
});

test("projections return a cautious baseline for one closed period", () => {
  const result = crearProyeccionesFinancieras(crearEstado([[100000, 40000]]), 1, 2);

  assert.equal(result.trainingPeriodCount, 1);
  assert.equal(result.confidence, "Muy baja");
  assert.equal(result.model, "tendencia_financiera_robusta_v2");
  assert.equal(result.forecasts.length, 2);
  assert.equal(result.forecasts[0].balance, 60000);
  assert.equal(result.forecasts[0].ranges.balance, null);
  assert.equal(result.forecasts[0].ranges.ingresos, null);
  assert.match(result.confidenceExplanation, /sin atribuirles un margen de confianza inventado/);
  assert.match(result.recommendations[0].detail, /un solo período/);
});

test("projected tithe uses the selected weekly financial period when the rule is monthly", () => {
  const periodRanges = [
    ["2025-01-13", "2025-01-19"],
    ["2025-01-20", "2025-01-26"],
    ["2025-01-27", "2025-02-02"]
  ];
  const periodosFinancieros = periodRanges.map(([inicio, fin], index) => ({
    id: `week_${index}`,
    inicio,
    fin,
    opcion: "7d",
    estado: "cerrado"
  }));
  const cobros = periodosFinancieros.map((periodo) => ({
    periodoId: periodo.id,
    fecha: periodo.fin,
    monto: 100000
  }));
  const otrosGastos = periodosFinancieros.map((periodo) => ({
    periodoId: periodo.id,
    fechaPago: periodo.fin,
    estadoPago: "pagado",
    categoria: "Insumos",
    valor: 10000
  }));
  const state = {
    meta: { hoyISO: "2025-02-03" },
    periodosFinancieros,
    cobros,
    otrosGastos,
    citas: [],
    gastosRecurrentes: [],
    categoriasGastos: [],
    fuentesIngresos: [],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: "2025-01-01",
      primeraAplicacion: "2025-01-01",
      estado: "activa"
    }]
  };
  const reference = {
    start: "2025-02-03",
    end: "2025-02-09",
    option: "7d",
    mode: "rango",
    weekStartDay: 1
  };

  const result = crearProyeccionesFinancieras(state, 3, 1, reference);

  assert.equal(result.forecasts[0].start, "2025-02-10");
  assert.equal(result.forecasts[0].end, "2025-02-16");
  assert.equal(result.forecasts[0].escenarios.base.operatingBalance, 90000);
  assert.equal(result.forecasts[0].escenarios.base.tithe, 9000);
});

test("projections learn an upward trend and exclude unpaid expenses", () => {
  const state = crearEstado([[100000, 40000], [120000, 50000], [140000, 60000]]);
  state.otrosGastos.push({
    periodoId: "period_2",
    fechaOcurrencia: "2026-03-20",
    estadoPago: "pendiente",
    categoria: "Arriendo",
    valor: 90000
  });

  const result = crearProyeccionesFinancieras(state, 3, 1);

  assert.equal(result.confidence, "Baja");
  assert.equal(result.historical[2].expenses, 60000);
  assert.ok(result.forecasts[0].ingresos > result.historical[2].income);
  assert.ok(result.forecasts[0].gastos > result.historical[2].expenses);
  assert.equal(result.validationPeriodCount, 0);
});

test("robust forecast limits the impact of an isolated extreme period", () => {
  const amounts = [
    [100000, 40000],
    [101000, 40500],
    [99000, 39800],
    [102000, 41000],
    [100000, 40200],
    [98000, 39500],
    [101000, 40500],
    [1500000, 600000]
  ];
  const result = crearProyeccionesFinancieras(crearEstado(amounts), amounts.length, 1);

  assert.ok(result.forecasts[0].ingresos < 200000);
  assert.ok(result.forecasts[0].gastos < 100000);
  assert.ok(result.forecasts[0].ranges.ingresos.maximo > result.forecasts[0].ingresos);
  assert.ok(result.forecasts[0].ranges.gastos.maximo > result.forecasts[0].gastos);
  assert.equal(result.validationPeriodCount, 5);
  assert.notEqual(result.confidence, "Alta");
});

test("stable monthly history does not create an artificial trend", () => {
  const amounts = Array.from({ length: 10 }, () => [100000, 40000]);
  const result = crearProyeccionesFinancieras(crearEstado(amounts), amounts.length, 1);
  const estimate = result.forecasts[0];

  assert.ok(estimate.ingresos >= 90000 && estimate.ingresos <= 110000);
  assert.ok(estimate.gastos >= 35000 && estimate.gastos <= 45000);
  assert.equal(result.confidence, "Alta");
});

test("declining income generates a cautious downward-trend signal", () => {
  const amounts = [
    [250000, 40000],
    [220000, 40000],
    [190000, 40000],
    [160000, 40000],
    [130000, 40000],
    [100000, 40000]
  ];
  const result = crearProyeccionesFinancieras(crearEstado(amounts), amounts.length, 1);

  assert.ok(
    result.forecasts[0].ingresos / result.targetPeriodDays <
      result.historical.at(-1).income / result.historical.at(-1).days
  );
  assert.ok(result.recommendations.some((recommendation) =>
    recommendation.title === "Ingresos con tendencia descendente"
  ));
});

test("validation and uncertainty widen with forecast horizon", () => {
  const amounts = Array.from({ length: 10 }, (_, indice) => [
    90000 + indice * 3500,
    35000 + indice * 1200
  ]);
  const state = crearEstado(amounts);
  const oneStep = crearProyeccionesFinancieras(state, amounts.length, 1);
  const threeSteps = crearProyeccionesFinancieras(state, amounts.length, 3);
  const firstRange = threeSteps.forecasts[0].ranges.ingresos;
  const thirdRange = threeSteps.forecasts[2].ranges.ingresos;

  assert.equal(oneStep.validationPeriodCount, 5);
  assert.equal(oneStep.confidence, "Alta");
  assert.ok(thirdRange.maximo - thirdRange.minimo > firstRange.maximo - firstRange.minimo);
  assert.equal(
    threeSteps.forecasts[0].ranges.balance.minimo,
    threeSteps.forecasts[0].ranges.ingresos.minimo - threeSteps.forecasts[0].ranges.gastos.maximo
  );
});

test("income and expense estimates compare different-length periods by daily rates", () => {
  const state = crearEstado([[90000, 30000], [100000, 33000], [100000, 33000]]);
  const result = crearProyeccionesFinancieras(state, 3, 1);

  assert.equal(result.historical[1].days, 28);
  assert.equal(result.historical[2].days, 31);
  assert.equal(result.targetPeriodDays, 31);
  assert.ok(result.forecasts[0].ingresos > 90000);
  assert.ok(result.forecasts[0].ingresos < 130000);
});

test("projections reject period counts outside the available closed history", () => {
  assert.throws(
    () => crearProyeccionesFinancieras(crearEstado([[100000, 40000]]), 2),
    /entre 1 y 1 períodos/
  );
  assert.throws(
    () => crearProyeccionesFinancieras({ periodosFinancieros: [] }, 1),
    /No hay períodos cerrados disponibles/
  );
});

test("scenario forecast integrates refunds, rule-based reserves, pending costs and separate appointment pipeline", () => {
  const state = crearEstado([
    [100000, 40000],
    [100000, 40000],
    [100000, 40000]
  ]);
  state.meta = { hoyISO: "2026-03-31" };
  state.categoriasGastos = [{
    id: "cat-insumos",
    nombre: "Insumos",
    tipo: "Trabajo",
    frecuencia: "Ocasional"
  }];
  state.cobros.push({
    periodoId: "period_2",
    fecha: "2026-03-20",
    monto: 5000,
    esDevolucion: true
  });
  state.otrosGastos.push({
    id: "rent-pending",
    fechaProgramada: "2026-03-30",
    fechaOcurrencia: "2026-03-30",
    estadoPago: "pendiente",
    categoria: "Insumos",
    valor: 15000
  });
  state.otrosGastos.push(
    { id: "variable-cost-1", recurrenteId: "travel-schedule", periodoId: "period_2", fechaPago: "2026-03-10", estadoPago: "pagado", categoria: "Insumos", valor: 8000 },
    { id: "variable-cost-2", recurrenteId: "travel-schedule", periodoId: "period_2", fechaPago: "2026-03-18", estadoPago: "pagado", categoria: "Insumos", valor: 10000 },
    { id: "variable-cost-3", recurrenteId: "travel-schedule", periodoId: "period_2", fechaPago: "2026-03-24", estadoPago: "pagado", categoria: "Insumos", valor: 12000 }
  );
  state.gastosRecurrentes = [{
    id: "rent-schedule",
    nombre: "Renta",
    categoria: "Insumos",
    frecuencia: "Mensual",
    intervalo: 1,
    valor: 20000,
    tipoImporte: "fijo",
    fechaInicio: "2026-04-05",
    fechaFin: null,
    estado: "activa",
    ocurrencias: []
  }, {
    id: "travel-schedule",
    nombre: "Transporte",
    categoria: "Insumos",
    frecuencia: "Mensual",
    intervalo: 1,
    valor: 15000,
    tipoImporte: "variable",
    fechaInicio: "2026-04-10",
    fechaFin: null,
    estado: "activa",
    ocurrencias: []
  }];
  state.citas = [{
    id: "future-appointment",
    pacienteId: "patient-1",
    servicioIds: ["service-1"],
    fecha: "2026-04-10",
    inicio: "09:30",
    estado: "programada",
    valor: 100000
  }];
  state.pacientes = [{ id: "patient-1", nombre: "Ana Pérez" }];
  state.servicios = [{ id: "service-1", nombre: "Terapia" }];
  state.apartados = [
    {
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: "2026-01-01",
      primeraAplicacion: "2026-01-01",
      estado: "activa",
      configuraciones: [{
        id: "tithe-config-april",
        fechaEfectiva: "2026-04-15",
        tipo: "porcentaje",
        valor: 20,
        frecuencia: "Mensual",
        fechaInicio: "2026-01-01",
        primeraAplicacion: "2026-01-01",
        estado: "activa"
      }]
    },
    {
      id: "saving-rule",
      nombre: "Ahorro",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      base: "d",
      fechaInicio: "2026-01-01",
      primeraAplicacion: "2026-01-01",
      estado: "activa"
    }
  ];

  const result = crearProyeccionesFinancieras(state, 3, 2);
  const [first, second] = result.forecasts;

  assert.equal(result.historical[2].grossIncome, 100000);
  assert.equal(result.historical[2].refunds, 5000);
  assert.equal(result.historical[2].income, 95000);
  assert.equal(first.compromisos.recurrentes.length, 2);
  assert.equal(first.compromisos.pendientes.length, 1);
  assert.equal(second.compromisos.pendientes.length, 0);
  assert.equal(first.pipelineCitas.expectedCollection, null);
  assert.equal(first.compromisos.citas[0].personName, "Ana Pérez");
  assert.equal(first.compromisos.citas[0].serviceSummary, "Terapia");
  assert.equal(first.compromisos.citas[0].start, "09:30");
  assert.equal(first.escenarios.base.income, first.sources.grossIncome - first.sources.refunds);
  assert.equal(
    first.escenarios.base.expenses,
    first.escenarios.base.expensesNonRecurring +
      first.escenarios.base.expensesRecurring +
      first.escenarios.base.expensesPending
  );
  assert.equal(first.escenarios.base.expensesRecurring, 30000);
  assert.equal(first.escenarios.prudente.expensesRecurring, 32000);
  assert.equal(first.escenarios.favorable.expensesRecurring, 28000);
  assert.ok(first.escenarios.base.tithe > 0);
  assert.equal(
    first.escenarios.base.tithe,
    Math.round(Math.max(0, first.escenarios.base.operatingBalance) / 31 * 30 * 0.2)
  );
  assert.ok(first.escenarios.base.savings > 0);
  assert.equal(
    first.escenarios.base.disposableBalance,
    first.escenarios.base.operatingBalance -
      first.escenarios.base.tithe -
      first.escenarios.base.savings
  );
  assert.ok(first.escenarios.prudente.disposableBalance <= first.escenarios.base.disposableBalance);
  assert.ok(first.escenarios.favorable.disposableBalance >= first.escenarios.base.disposableBalance);
});

test("calendar forecasts follow each selected cadence across month and year boundaries", () => {
  const cases = [
    [{ start: "2024-02-29", end: "2024-02-29", option: "1d", mode: "calendario" },
      [["2024-03-01", "2024-03-01"], ["2024-03-02", "2024-03-02"]]],
    [{ start: "2026-03-02", end: "2026-03-08", option: "7d", mode: "calendario", weekStartDay: 1 },
      [["2026-03-09", "2026-03-15"], ["2026-03-16", "2026-03-22"]]],
    [{ start: "2026-01-04", end: "2026-01-10", option: "7d", mode: "calendario", weekStartDay: 0 },
      [["2026-01-11", "2026-01-17"], ["2026-01-18", "2026-01-24"]]],
    [{ start: "2026-01-16", end: "2026-01-31", option: "15d", mode: "calendario" },
      [["2026-02-01", "2026-02-15"], ["2026-02-16", "2026-02-28"]]],
    [{ start: "2024-01-01", end: "2024-01-31", option: "1m", mode: "calendario" },
      [["2024-02-01", "2024-02-29"], ["2024-03-01", "2024-03-31"]]],
    [{ start: "2026-10-01", end: "2026-12-31", option: "3m", mode: "calendario" },
      [["2027-01-01", "2027-03-31"], ["2027-04-01", "2027-06-30"]]],
    [{ start: "2026-07-01", end: "2026-12-31", option: "6m", mode: "calendario" },
      [["2027-01-01", "2027-06-30"], ["2027-07-01", "2027-12-31"]]],
    [{ start: "2024-01-01", end: "2024-12-31", option: "1y", mode: "calendario" },
      [["2025-01-01", "2025-12-31"], ["2026-01-01", "2026-12-31"]]]
  ];

  for (const [reference, expected] of cases) {
    const ranges = crearRangoFechas(reference, 1, expected.length);
    assert.deepEqual(ranges.map(({ start, end }) => [start, end]), expected);
  }
});

test("anchored and exact ranges continue from their configured boundaries", () => {
  const anchored = crearRangoFechas({
    start: "2024-01-31",
    end: "2024-02-28",
    option: "1m",
    mode: "anclado",
    interval: 1,
    anchor: "2024-01-31"
  }, 1, 2);
  assert.deepEqual(
    anchored.map(({ start, end }) => [start, end]),
    [["2024-02-29", "2024-03-30"], ["2024-03-31", "2024-04-29"]]
  );

  const exact = crearRangoFechas({
    start: "2026-01-10",
    end: "2026-01-13",
    option: "1m",
    mode: "rango",
    interval: 1,
    anchor: "2026-01-10"
  }, 1, 2);
  assert.deepEqual(
    exact.map(({ start, end }) => [start, end]),
    [["2026-01-14", "2026-01-17"], ["2026-01-18", "2026-01-21"]]
  );
});

test("monthly exact ranges keep their selected start day instead of a stale anchor", () => {
  const ranges = crearRangoFechas({
    start: "2024-01-11",
    end: "2024-02-10",
    option: "1m",
    mode: "rango",
    interval: 1,
    anchor: "2024-01-10"
  }, 1, 3);

  assert.deepEqual(
    ranges.map(({ start, end }) => [start, end]),
    [
      ["2024-02-11", "2024-03-10"],
      ["2024-03-11", "2024-04-10"],
      ["2024-04-11", "2024-05-10"]
    ]
  );
});

test("exact monthly projections include prior ranges across negative month offsets", () => {
  const starts = [
    "2027-08-11", "2027-09-11", "2027-10-11", "2027-11-11", "2027-12-11",
    "2028-01-11", "2028-02-11", "2028-03-11", "2028-04-11", "2028-05-11"
  ];
  const ends = [
    "2027-09-10", "2027-10-10", "2027-11-10", "2027-12-10", "2028-01-10",
    "2028-02-10", "2028-03-10", "2028-04-10", "2028-05-10", "2028-06-10"
  ];
  const state = {
    periodosFinancieros: starts.map((inicio, index) => ({
      id: `period_${index}`,
      inicio,
      fin: ends[index],
      opcion: "1m",
      estado: "cerrado"
    })),
    cobros: [],
    otrosGastos: [],
    gastosRecurrentes: [],
    citas: [],
    categoriasGastos: [],
    fuentesIngresos: [],
    apartados: []
  };
  const reference = {
    start: "2028-06-11",
    end: "2028-07-10",
    option: "1m",
    mode: "rango",
    interval: 1,
    anchor: "2027-01-11"
  };

  const result = crearProyeccionesFinancieras(state, 10, 1, reference);

  assert.equal(result.availablePeriodCount, 10);
  assert.equal(result.trainingPeriodCount, 10);
});

test("training history honors the selected reference date and frequency", () => {
  const state = crearEstado([[100000, 40000], [110000, 45000], [120000, 50000]]);
  state.periodosFinancieros.forEach((period) => {
    period.opcion = "1m";
  });
  state.periodosFinancieros.push({
    id: "daily_period",
    inicio: "2026-03-30",
    fin: "2026-03-30",
    opcion: "1d",
    estado: "cerrado"
  });
  const result = crearProyeccionesFinancieras(state, 2, 1, {
    start: "2026-03-01",
    end: "2026-03-31",
    option: "1m",
    mode: "calendario",
    interval: 1,
    anchor: "2026-03-01"
  });

  assert.deepEqual(result.historical.map((period) => period.id), ["period_1", "period_2"]);
  assert.equal(result.referenceRange.end, "2026-03-31");
  assert.equal(result.forecasts[0].start, "2026-04-01");
  assert.equal(result.forecasts[0].end, "2026-04-30");
});

test("income source projections reconcile to gross income and exclude unknown appointment collection rates", () => {
  const state = crearEstado([[100000, 40000], [120000, 50000], [140000, 60000]]);
  state.periodosFinancieros.forEach((period) => {
    period.opcion = "1m";
  });
  state.fuentesIngresos = [{
    id: "source-manual",
    nombre: "Consulta particular",
    color: "#123456"
  }];
  for (const payment of state.cobros) {
    payment.origen = "manual";
    payment.fuenteIngresoId = "source-manual";
  }
  state.cobros.push({
    periodoId: "period_1",
    fecha: "2026-02-15",
    monto: 25000,
    origen: "cita",
    citaId: "appointment-paid"
  });
  state.meta = { hoyISO: "2026-03-31" };
  state.citas = [{
    id: "appointment-future",
    fecha: "2026-04-10",
    estado: "programada",
    valor: 50000
  }];
  const result = crearProyeccionesFinancieras(state, 3, 1, {
    start: "2026-03-01",
    end: "2026-03-31",
    option: "1m",
    mode: "calendario",
    interval: 1,
    anchor: "2026-03-01"
  });
  const forecast = result.forecasts[0];
  const sources = forecast.escenarios.base.incomeBySource;

  assert.equal(result.historical[1].grossIncomeBySource["source-manual"], 120000);
  assert.equal(result.historical[1].grossIncomeBySource.__appointments__, 25000);
  assert.equal(sources.reduce((sum, source) => sum + source.amount, 0), forecast.sources.grossIncome);
  assert.equal(forecast.pipelineCitas.expectedCollection, null);
});

test("appointment assumptions use only the selected historical periods and collected payments", () => {
  const state = crearEstado([[100000, 40000], [110000, 45000], [120000, 50000]]);
  state.periodosFinancieros.forEach((period) => {
    period.opcion = "1m";
  });
  state.meta = { hoyISO: "2026-03-31" };
  state.citas = [
    { id: "in-range-completed", fecha: "2026-01-15", estado: "realizada", valor: 100000 },
    { id: "in-range-missed", fecha: "2026-02-15", estado: "no_asistio", valor: 100000 },
    { id: "outside-history", fecha: "2025-12-15", estado: "realizada", valor: 100000 },
    { id: "future-appointment", fecha: "2026-04-15", estado: "programada", valor: 50000 }
  ];
  state.cobros.push(
    { fecha: "2026-01-15", citaId: "in-range-completed", monto: 80000 },
    { fecha: "2025-12-15", citaId: "outside-history", monto: 100000 }
  );
  const result = crearProyeccionesFinancieras(state, 3, 1, {
    start: "2026-03-01",
    end: "2026-03-31",
    option: "1m",
    mode: "calendario",
    interval: 1,
    anchor: "2026-03-01"
  });

  assert.equal(result.attendance.sampleSize, 2);
  assert.equal(result.attendance.attendanceRate, 0.5);
  assert.equal(result.attendance.collectionSampleSize, 1);
  assert.equal(result.attendance.collectionRate, 0.8);
  assert.equal(result.forecasts[0].pipelineCitas.expectedCollection, 20000);
});
