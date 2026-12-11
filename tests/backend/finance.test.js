import test from "node:test";
import assert from "node:assert/strict";
import {
  calcularServidorMetricas,
  generarServidorRecurrenteObligaciones,
  conciliarDiezmoDeducciones
} from "../../backend/src/finance.js";
import { validarEstadoPayload } from "../../backend/src/validation.js";
import { construirLimpioEstado } from "../../database/src/postgres.js";

function estadoConDefaults(overrides = {}) {
  return {
    citas: [],
    cobros: [],
    otrosGastos: [],
    categoriasGastos: [],
    gastosRecurrentes: [],
    apartados: [],
    ...overrides
  };
}

test("backend calculates the net income and configured tithe after ordinary expenses", () => {
  const estado = estadoConDefaults({
    meta: { hoyISO: "2025-02-01" },
    cobros: [{ fecha: "2025-01-15", monto: 5000000 }],
    otrosGastos: [
      { fecha: "2025-01-15", categoria: "Alimentación", valor: 450000, frecuencia: "Diario" },
      { fecha: "2025-01-15", categoria: "EPS", valor: 200000, frecuencia: "Mensual" },
      { fecha: "2025-01-15", categoria: "Obligación semanal", valor: 200000, frecuencia: "Semanal" },
      { fecha: "2025-01-15", categoria: "Obligación quincenal", valor: 200000, frecuencia: "Quincenal" }
    ],
    categoriasGastos: [
      { nombre: "Alimentación", frecuencia: "Diario", tipo: "Personal" },
      { nombre: "EPS", frecuencia: "Mensual", tipo: "Trabajo" },
      { nombre: "Obligación semanal", frecuencia: "Semanal", tipo: "Trabajo" },
      { nombre: "Obligación quincenal", frecuencia: "Quincenal", tipo: "Trabajo" }
    ],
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
  });

  conciliarDiezmoDeducciones(estado, estado.meta.hoyISO);
  const metricas = calcularServidorMetricas(estado, "2025-01-01", "2025-01-31", "1m");
  assert.equal(metricas.ingresos, 5000000);
  assert.equal(metricas.totalGastos, 1050000);
  assert.equal(metricas.gananciaAntesDiezmo, 3950000);
  assert.equal(metricas.diezmoMonto, 395000);
  assert.equal(metricas.saldoDisponible, 3555000);
});

test("backend uses the configured percentage and does not apply tithe to a loss", () => {
  const profitable = estadoConDefaults({
    meta: { hoyISO: "2025-02-01" },
    cobros: [{ fecha: "2025-01-15", monto: 3650000 }],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 15,
      frecuencia: "Mensual",
      fechaInicio: "2025-01-01",
      primeraAplicacion: "2025-01-01"
    }]
  });
  const perdida = estadoConDefaults({
    cobros: [{ fecha: "2025-01-15", monto: 10000 }],
    otrosGastos: [{ fecha: "2025-01-15", categoria: "Arriendo", valor: 12000 }],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 15,
      frecuencia: "Mensual"
    }]
  });

  conciliarDiezmoDeducciones(profitable, profitable.meta.hoyISO);
  const profitableMetricas = calcularServidorMetricas(profitable, "2025-01-01", "2025-01-31", "1m");
  const perdidaMetricas = calcularServidorMetricas(perdida, "2025-01-01", "2025-01-31", "1m");
  assert.equal(profitableMetricas.diezmoMonto, 547500);
  assert.equal(profitableMetricas.saldoDisponible, 3102500);
  assert.equal(perdidaMetricas.gananciaAntesDiezmo, -2000);
  assert.equal(perdidaMetricas.diezmoMonto, 0);
  assert.equal(perdidaMetricas.saldoDisponible, -2000);
});

test("open recurring tithe intervals are estimates and are not deducted as definitive", () => {
  const estado = estadoConDefaults({
    meta: { hoyISO: "2025-02-15" },
    cobros: [
      { fecha: "2025-01-15", monto: 1000000 },
      { fecha: "2025-02-10", monto: 2000000 }
    ],
    apartados: [
      {
        id: "apa_diezmo",
        nombre: "Diezmo",
        tipo: "porcentaje",
        valor: 10,
        frecuencia: "Trimestral",
        fechaInicio: "2025-01-01",
        primeraAplicacion: "2025-01-01",
        estado: "activa"
      },
      {
        id: "apa_ahorro",
        nombre: "Ahorro",
        tipo: "porcentaje",
        valor: 10,
        base: "d"
      }
    ]
  });

  const enero = calcularServidorMetricas(estado, "2025-01-01", "2025-01-31", "1m");
  const february = calcularServidorMetricas(estado, "2025-02-01", "2025-02-28", "1m");
  assert.equal(enero.diezmoProvisional, 100000);
  assert.equal(enero.diezmoMonto, 0);
  assert.equal(enero.saldoDisponible, 1000000);
  assert.equal(enero.saldoEstimado, 900000);
  assert.equal(enero.apartadosDetalle[0].baseMonto, 900000);
  assert.equal(enero.apartadosDetalle[0].debia, 90000);
  assert.equal(february.diezmoProvisional, 300000);
  assert.equal(february.diezmoMonto, 0);
  assert.equal(february.saldoEstimado, 1700000);
  assert.equal(february.apartadosDetalle[0].baseMonto, 1700000);
  assert.equal(february.apartadosDetalle[0].debia, 170000);
  assert.equal(february.saldoTrasApartados, 1530000);
});

test("tithe reconciliation uses the historical frequency and amount after rule changes", () => {
  const estado = estadoConDefaults({
    meta: { hoyISO: "2025-03-01" },
    cobros: [
      { fecha: "2025-01-15", monto: 1000000 },
      { fecha: "2025-02-10", monto: 2000000 }
    ],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 20,
      frecuencia: "Semanal",
      fechaInicio: "2025-01-01",
      primeraAplicacion: "2025-01-01",
      estado: "activa",
      configuraciones: [
        {
          id: "tithe-monthly",
          fechaEfectiva: "2025-01-01",
          tipo: "porcentaje",
          valor: 10,
          frecuencia: "Mensual",
          fechaInicio: "2025-01-01",
          primeraAplicacion: "2025-01-01",
          estado: "activa"
        },
        {
          id: "tithe-weekly",
          fechaEfectiva: "2025-02-01",
          tipo: "porcentaje",
          valor: 20,
          frecuencia: "Semanal",
          estado: "activa"
        }
      ]
    }]
  });

  conciliarDiezmoDeducciones(estado, estado.meta.hoyISO);
  const enero = estado.apartados[0].deducciones.find((elemento) => elemento.inicio === "2025-01-01");
  const februaryIngresoSemana = estado.apartados[0].deducciones.find(
    (elemento) => elemento.inicio === "2025-02-10"
  );
  assert.equal(enero.frecuencia, "Mensual");
  assert.equal(enero.monto, 100000);
  assert.equal(februaryIngresoSemana.frecuencia, "Semanal");
  assert.equal(februaryIngresoSemana.monto, 400000);
  assert.equal(februaryIngresoSemana.configuracionId, "tithe-weekly");
});

test("recurring obligations are projected separately and count only unpaid balances", () => {
  const estado = estadoConDefaults({
    cobros: [{ fecha: "2025-01-15", monto: 100000 }],
    otrosGastos: [{
      id: "paid-part",
      fecha: "2025-01-31",
      valor: 50000,
      categoria: "EPS",
      obligacionId: "obg_rec_eps_2025-01-31"
    }],
    gastosRecurrentes: [{
      id: "rec_eps",
      nombre: "EPS",
      categoria: "Salud",
      frecuencia: "Mensual",
      valor: 200000,
      fechaInicio: "2025-01-31",
      estado: "activa"
    }]
  });

  const metricas = calcularServidorMetricas(estado, "2025-01-01", "2025-01-31", "1m");
  assert.equal(metricas.gastosReales, 50000);
  assert.equal(metricas.resultadoReal, 50000);
  assert.equal(metricas.totalObligacionesProgramadas, 200000);
  assert.equal(metricas.totalObligaciones, 150000);
  assert.equal(metricas.resultadoProyectado, -100000);
});

test("quincenal obligations use calendar half-month boundaries", () => {
  const estado = estadoConDefaults({
    gastosRecurrentes: [{
      id: "rec_quincenal",
      nombre: "Ahorro",
      categoria: "Finanzas",
      frecuencia: "Quincenal",
      valor: 50000,
      fechaInicio: "2025-01-01",
      estado: "activa"
    }]
  });
  const obligaciones = generarServidorRecurrenteObligaciones(estado, "2025-01-01", "2025-01-31");
  assert.deepEqual(obligaciones.map((elemento) => elemento.fechaOcurrencia), ["2025-01-01", "2025-01-16"]);
});

test("monthly recurring obligations preserve their anchor day and historical amount", () => {
  const estado = estadoConDefaults({
    gastosRecurrentes: [{
      id: "rec_rent",
      nombre: "Arriendo actualizado",
      categoria: "Vivienda actualizada",
      frecuencia: "Mensual",
      valor: 1500000,
      fechaInicio: "2025-02-01",
      estado: "activa",
      historial: [{
        fechaEfectiva: "2025-02-01",
        nombreAnterior: "Arriendo",
        categoriaAnterior: "Vivienda",
        fechaInicioAnterior: "2025-01-31",
        valorAnterior: 1200000,
        frecuenciaAnterior: "Mensual",
        estadoAnterior: "activa"
      }]
    }]
  });

  const obligaciones = generarServidorRecurrenteObligaciones(estado, "2025-01-01", "2025-03-31");
  assert.deepEqual(
    obligaciones.map(({ fechaOcurrencia, montoProgramado, nombre, categoria }) => [
      fechaOcurrencia,
      montoProgramado,
      nombre,
      categoria
    ]),
    [
      ["2025-01-31", 1200000, "Arriendo", "Vivienda"],
      ["2025-02-01", 1500000, "Arriendo actualizado", "Vivienda actualizada"],
      ["2025-03-01", 1500000, "Arriendo actualizado", "Vivienda actualizada"]
    ]
  );

  const mesFin = generarServidorRecurrenteObligaciones(estadoConDefaults({
    gastosRecurrentes: [{
      id: "rec_month_end",
      frecuencia: "Mensual",
      valor: 1,
      fechaInicio: "2025-01-31",
      estado: "activa"
    }]
  }), "2025-01-01", "2025-03-31");
  assert.deepEqual(
    mesFin.map((elemento) => elemento.fechaOcurrencia),
    ["2025-01-31", "2025-02-28", "2025-03-31"]
  );
});

test("quincenal obligations align to calendar halves after a non-boundary start date", () => {
  const estado = estadoConDefaults({
    gastosRecurrentes: [{
      id: "rec_half-month",
      frecuencia: "Quincenal",
      valor: 50000,
      fechaInicio: "2025-01-05",
      estado: "activa"
    }]
  });

  assert.deepEqual(
    generarServidorRecurrenteObligaciones(estado, "2025-01-01", "2025-02-28").map((elemento) => elemento.fechaOcurrencia),
    ["2025-01-16", "2025-02-01", "2025-02-16"]
  );
});

test("monthly due days clamp to month end and remain attached to variable estimates", () => {
  const estado = estadoConDefaults({
    gastosRecurrentes: [{
      id: "rec-variable-month-end",
      frecuencia: "Mensual",
      valor: 80000,
      tipoImporte: "variable",
      fechaInicio: "2025-01-01",
      diaVencimiento: 31,
      estado: "activa"
    }]
  });

  const obligaciones = generarServidorRecurrenteObligaciones(estado, "2025-01-01", "2025-03-31");
  assert.deepEqual(
    obligaciones.map(({ fechaOcurrencia, fechaVencimiento, tipoImporte }) => [
      fechaOcurrencia,
      fechaVencimiento,
      tipoImporte
    ]),
    [
      ["2025-01-31", "2025-01-31", "variable"],
      ["2025-02-28", "2025-02-28", "variable"],
      ["2025-03-31", "2025-03-31", "variable"]
    ]
  );

  const anoFin = generarServidorRecurrenteObligaciones(estadoConDefaults({
    gastosRecurrentes: [{
      id: "rec-year-boundary",
      frecuencia: "Mensual",
      valor: 1,
      fechaInicio: "2025-11-01",
      diaVencimiento: 31,
      estado: "activa"
    }]
  }), "2025-11-01", "2026-02-28");
  assert.deepEqual(
    anoFin.map((elemento) => elemento.fechaOcurrencia),
    ["2025-11-30", "2025-12-31", "2026-01-31", "2026-02-28"]
  );
});

test("actual metrics use payment dates while projections keep unpaid occasional expenses separate", () => {
  const estado = estadoConDefaults({
    otrosGastos: [
      {
        id: "paid-next-month",
        fecha: "2025-01-31",
        fechaOcurrencia: "2025-01-31",
        fechaPago: "2025-02-02",
        estadoPago: "pagado",
        valor: 40000,
        categoria: "Reparación"
      },
      {
        id: "pending-occasional",
        fecha: "2025-01-20",
        fechaOcurrencia: "2025-01-20",
        estadoPago: "pendiente",
        valor: 50000,
        categoria: "Reparación"
      },
      {
        id: "pending-obligation-payment",
        fecha: "2025-01-01",
        fechaOcurrencia: "2025-01-01",
        estadoPago: "pendiente",
        obligacionId: "obg_rec_monthly_2025-01-01",
        valor: 30000,
        categoria: "EPS"
      }
    ],
    gastosRecurrentes: [{
      id: "rec_monthly",
      frecuencia: "Mensual",
      valor: 100000,
      fechaInicio: "2025-01-01",
      estado: "activa"
    }]
  });

  const enero = calcularServidorMetricas(estado, "2025-01-01", "2025-01-31");
  const eneroPorOcurrencia = calcularServidorMetricas(estado, "2025-01-01", "2025-01-31", null, "ocurrencia");
  const february = calcularServidorMetricas(estado, "2025-02-01", "2025-02-28");

  assert.equal(enero.totalGastos, 0);
  assert.equal(enero.totalObligaciones, 100000);
  assert.equal(enero.totalGastosOcasionalesPendientes, 50000);
  assert.equal(enero.gastosProyectados, 150000);
  assert.equal(enero.resultadoProyectado, -150000);
  assert.equal(eneroPorOcurrencia.totalGastos, 40000);
  assert.equal(february.totalGastos, 40000);
});

test("backend validation bounds historical tithe percentages and rejects duplicate deductions", () => {
  const invalidoAhorrosBase = construirLimpioEstado("2025-01-01");
  invalidoAhorrosBase.apartados.push({
    id: "apa_ahorro",
    nombre: "Ahorro",
    tipo: "porcentaje",
    valor: 10,
    base: "invalid"
  });
  assert.throws(() => validarEstadoPayload(invalidoAhorrosBase), /Base inválida en apartado/);

  const invalidoConfiguracion = construirLimpioEstado("2025-01-01");
  invalidoConfiguracion.apartados[0].configuraciones.push({
    id: "invalid-tithe-version",
    fechaEfectiva: "2025-01-01",
    tipo: "porcentaje",
    valor: 101,
    frecuencia: "Mensual",
    estado: "activa"
  });
  assert.throws(() => validarEstadoPayload(invalidoConfiguracion), /no puede superar 100/);

  const duplicateDeducciones = construirLimpioEstado("2025-01-01");
  duplicateDeducciones.apartados[0].deducciones = [
    { id: "duplicate", inicio: "2025-01-01", fin: "2025-01-31", monto: 100 },
    { id: "duplicate", inicio: "2025-01-01", fin: "2025-01-31", monto: 100 }
  ];
  assert.throws(() => validarEstadoPayload(duplicateDeducciones), /deducciones duplicadas/);
});

test("tithe deductions remain separate from ordinary savings rules", () => {
  const estado = estadoConDefaults({
    meta: { hoyISO: "2025-02-01" },
    cobros: [{ fecha: "2025-01-15", monto: 1000000 }],
    apartados: [
      {
        id: "apa_diezmo",
        nombre: "Diezmo",
        tipo: "porcentaje",
        valor: 10,
        frecuencia: "Mensual",
        fechaInicio: "2025-01-01",
        primeraAplicacion: "2025-01-01",
        estado: "activa"
      },
      {
        id: "apa_ahorro",
        nombre: "Ahorro",
        tipo: "fijo",
        valor: 100000,
        base: "a",
        entregas: []
      }
    ]
  });

  conciliarDiezmoDeducciones(estado, estado.meta.hoyISO);
  const metricas = calcularServidorMetricas(estado, "2025-01-01", "2025-01-31");
  assert.equal(metricas.diezmoMonto, 100000);
  assert.equal(metricas.apartadosDetalle.length, 1);
  assert.equal(metricas.apartadosTotal, 100000);
  assert.equal(metricas.saldoTrasApartados, 800000);
});
