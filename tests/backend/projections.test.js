import test from "node:test";
import assert from "node:assert/strict";
import { crearProyeccionesFinancieras } from "../../backend/src/finance/projections.js";
import { crearCompromisosFuturos } from "../../backend/src/finance/projections/drivers.js";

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
  assert.equal(result.forecasts[0].ranges.balance.minimo,
    result.forecasts[0].ranges.ingresos.minimo - result.forecasts[0].ranges.gastos.maximo);
  assert.ok(result.forecasts[0].ranges.ingresos.minimo <= result.forecasts[0].ingresos);
  assert.ok(result.forecasts[0].ranges.ingresos.maximo >= result.forecasts[0].ingresos);
  assert.match(result.recommendations[0].detail, /un solo período/);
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
  assert.equal(first.pipelineCitas.expectedCollection, 60000);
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
  assert.equal(first.escenarios.prudente.expensesRecurring, 32500);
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
