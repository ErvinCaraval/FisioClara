import test from "node:test";
import assert from "node:assert/strict";
import {
  calcularServidorMetricas,
  conciliarDiezmoDeducciones
} from "../../backend/src/finance.js";
import {
  crearProcesadorGastosRecurrentes,
  materializarGastosRecurrentes
} from "../../backend/src/finance/recurring-expenses.js";
import {
  frecuenciaGastoPermitida,
  generarFechasGastoEnRango
} from "../../shared/expense-scheduling.js";
import { validarEstadoPayload } from "../../backend/src/validation.js";
import { construirLimpioEstado } from "../../database/src/postgres.js";

function estadoConDefaults(overrides = {}) {
  return {
    citas: [],
    cobros: [],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: [],
    ...overrides
  };
}

test("expense schedules generate cadence dates only inside their inclusive main period", () => {
  const casos = [
    ["Diario", "2024-02-28", "2024-03-01", ["2024-02-28", "2024-02-29", "2024-03-01"]],
    ["Semanal", "2026-01-30", "2026-02-20", ["2026-01-30", "2026-02-06", "2026-02-13", "2026-02-20"]],
    ["Quincenal", "2026-01-01", "2026-02-15", ["2026-01-01", "2026-01-16", "2026-02-01"]],
    ["Mensual", "2024-01-31", "2024-05-30", ["2024-01-31", "2024-02-29", "2024-03-31", "2024-04-30"]],
    ["Trimestral", "2026-01-31", "2026-10-30", ["2026-01-31", "2026-04-30", "2026-07-31"]],
    ["Semestral", "2026-01-31", "2026-07-31", ["2026-01-31", "2026-07-31"]],
    ["Anual", "2024-01-01", "2025-12-31", ["2024-01-01", "2025-01-01"]]
  ];

  for (const [frecuencia, inicio, fin, expected] of casos) {
    assert.deepEqual(
      generarFechasGastoEnRango({ inicio, fin, frecuencia }),
      expected,
      frecuencia
    );
  }
  assert.equal(frecuenciaGastoPermitida("Mensual", "1m"), true);
  assert.equal(frecuenciaGastoPermitida("Trimestral", "1m"), false);
  assert.equal(frecuenciaGastoPermitida("Trimestral", "3m"), true);
  assert.equal(generarFechasGastoEnRango({
    inicio: "2024-01-01",
    fin: "2024-12-31",
    frecuencia: "Diario",
    maxOcurrencias: 365
  }), null);
});

test("every compatible cadence resolves within each financial period, including leap-year annual periods", () => {
  const periodos = [
    { opcion: "1d", inicio: "2024-02-29", fin: "2024-02-29", diario: 1 },
    { opcion: "7d", inicio: "2024-02-26", fin: "2024-03-03", diario: 7 },
    { opcion: "15d", inicio: "2024-02-16", fin: "2024-03-01", diario: 15 },
    { opcion: "1m", inicio: "2024-01-01", fin: "2024-01-31", diario: 31 },
    { opcion: "3m", inicio: "2024-01-01", fin: "2024-03-31", diario: 91 },
    { opcion: "6m", inicio: "2024-01-01", fin: "2024-06-30", diario: 182 },
    { opcion: "1y", inicio: "2024-01-01", fin: "2024-12-31", diario: 366 }
  ];
  const frecuencias = [
    "Diario", "Semanal", "Quincenal", "Mensual",
    "Trimestral", "Semestral", "Anual"
  ];

  for (const periodo of periodos) {
    const frecuenciasCompatibles = frecuencias.filter((frecuencia) =>
      frecuenciaGastoPermitida(frecuencia, periodo.opcion)
    );
    assert.equal(frecuenciasCompatibles.length, frecuencias.indexOf(frecuenciasCompatibles.at(-1)) + 1);
    for (const frecuencia of frecuenciasCompatibles) {
      const fechas = generarFechasGastoEnRango({
        inicio: periodo.inicio,
        fin: periodo.fin,
        frecuencia
      });
      assert.ok(fechas, `${periodo.opcion} / ${frecuencia}`);
      assert.equal(fechas[0], periodo.inicio);
      assert.ok(fechas.every((fecha) => fecha >= periodo.inicio && fecha <= periodo.fin));
    }
    assert.equal(
      generarFechasGastoEnRango({
        inicio: periodo.inicio,
        fin: periodo.fin,
        frecuencia: "Diario"
      }).length,
      periodo.diario,
      `${periodo.opcion} daily occurrence count`
    );
  }
});

test("period-bound expense schedules materialize only valid dates and keep the period assignment", () => {
  const estado = {
    categoriasGastos: [{ nombre: "Servicios", frecuencia: "Mensual", tipo: "Trabajo" }],
    otrosGastos: [],
    periodosFinancieros: [{
      id: "periodo_enero",
      inicio: "2026-01-01",
      fin: "2026-01-31",
      opcion: "1m",
      estado: "abierto"
    }],
    gastosRecurrentes: [{
      id: "programacion_semanal",
      periodoId: "periodo_enero",
      nombre: "Insumos",
      descripcion: "",
      categoria: "Servicios",
      frecuencia: "Semanal",
      intervalo: 1,
      valor: 25000,
      tipoImporte: "fijo",
      fechaInicio: "2026-01-05",
      fechaFin: "2026-01-20",
      estado: "activa",
      ocurrencias: []
    }]
  };

  const resultado = materializarGastosRecurrentes(estado, "2026-01-20");
  assert.deepEqual(resultado, { changed: true, createdCount: 3 });
  assert.deepEqual(
    estado.otrosGastos.map((gasto) => gasto.fechaProgramada),
    ["2026-01-05", "2026-01-12", "2026-01-19"]
  );
  assert.ok(estado.otrosGastos.every((gasto) =>
    gasto.periodoId === "periodo_enero" && gasto.frecuencia === "Semanal"
  ));
});

test("manual income sources validate references and stay in the financial period total", () => {
  const estado = construirLimpioEstado("2026-01-15");
  const periodo = {
    id: "period_2026-01-01_2026-01-31",
    opcion: "1m",
    etiqueta: "Enero 2026",
    inicio: "2026-01-01",
    fin: "2026-01-31",
    estado: "abierto",
    cerradoEn: null
  };
  estado.periodosFinancieros = [periodo];
  estado.fuentesIngresos = [{
    id: "source_freelance",
    nombre: "Trabajo independiente",
    descripcion: "Servicios por fuera de las citas",
    color: "#14b8a6",
    activa: true,
    creadoEn: "2026-01-02T10:00:00.000Z"
  }];
  estado.cobros = [{
    id: "manual_1",
    citaId: null,
    origen: "manual",
    fuenteIngresoId: "source_freelance",
    concepto: "Asesoría",
    periodoId: periodo.id,
    fecha: "2026-01-15",
    monto: 75000,
    medio: "Transferencia",
    pagador: "Cliente independiente",
    nota: "",
    esDevolucion: false
  }];

  assert.doesNotThrow(() => validarEstadoPayload(estado));
  assert.equal(
    calcularServidorMetricas(estado, "2026-01-01", "2026-01-31", "1m").ingresos,
    75000
  );

  estado.cobros[0].fecha = "2026-02-01";
  assert.throws(() => validarEstadoPayload(estado), /no pertenece al período asignado/);
  estado.cobros[0].fecha = "2026-01-15";
  estado.cobros[0].fuenteIngresoId = "missing_source";
  assert.throws(() => validarEstadoPayload(estado), /fuente de ingresos inexistente/);
});

test("older states without the dynamic income-source collection remain valid", () => {
  const estado = construirLimpioEstado("2026-01-15");
  delete estado.fuentesIngresos;
  assert.doesNotThrow(() => validarEstadoPayload(estado));
});

test("backend validation rejects incompatible or out-of-period expenses", () => {
  const estado = construirLimpioEstado("2026-01-15");
  const periodo = {
    id: "period_2026-01-01_2026-01-31",
    opcion: "1m",
    etiqueta: "Enero 2026",
    inicio: "2026-01-01",
    fin: "2026-01-31",
    estado: "abierto",
    cerradoEn: null
  };
  estado.periodosFinancieros = [periodo];
  estado.categoriasGastos = [{
    id: "categoria_servicios",
    nombre: "Servicios",
    frecuencia: "Mensual",
    tipo: "Trabajo"
  }];
  estado.gastosRecurrentes = [{
    id: "programacion",
    periodoId: periodo.id,
    nombre: "Servicios",
    descripcion: "",
    categoria: "Servicios",
    frecuencia: "Mensual",
    intervalo: 1,
    valor: 25000,
    tipoImporte: "fijo",
    fechaInicio: "2026-01-01",
    fechaFin: "2026-01-31",
    estado: "activa",
    ocurrencias: []
  }];

  assert.doesNotThrow(() => validarEstadoPayload(estado));
  estado.gastosRecurrentes[0].frecuencia = "Anual";
  assert.throws(() => validarEstadoPayload(estado), /excede la duración del período/);

  estado.gastosRecurrentes = [];
  estado.otrosGastos = [{
    id: "gasto_fuera",
    periodoId: periodo.id,
    frecuencia: "Ocasional",
    categoria: "Servicios",
    tipo: "Trabajo",
    fecha: "2026-02-01",
    valor: 1000,
    estadoPago: "pagado",
    fechaPago: "2026-02-01",
    nota: ""
  }];
  assert.throws(() => validarEstadoPayload(estado), /dentro de su período financiero/);

  estado.otrosGastos[0].fecha = "2026-01-31";
  estado.otrosGastos[0].fechaOcurrencia = "2026-02-01";
  assert.throws(() => validarEstadoPayload(estado), /debe coincidir con su fecha de ocurrencia/);

  estado.otrosGastos[0].fecha = "2026-02-01";
  assert.throws(() => validarEstadoPayload(estado), /dentro de su período financiero/);
});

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

test("recurring expense processing creates only due occurrences and is idempotent", () => {
  const estado = {
    categoriasGastos: [{ nombre: "Servicios", frecuencia: "Mensual", tipo: "Trabajo" }],
    otrosGastos: [],
    gastosRecurrentes: [
      {
        id: "rec_daily",
        nombre: "Insumos",
        descripcion: "",
        categoria: "Servicios",
        frecuencia: "Diario",
        intervalo: 1,
        valor: 12000,
        tipoImporte: "fijo",
        fechaInicio: "2026-12-08",
        fechaFin: "2026-12-11",
        estado: "activa",
        ocurrencias: []
      },
      {
        id: "rec_paused",
        nombre: "Arriendo pausado",
        descripcion: "",
        categoria: "Servicios",
        frecuencia: "Mensual",
        intervalo: 1,
        valor: 200000,
        tipoImporte: "fijo",
        fechaInicio: "2026-12-09",
        fechaFin: null,
        estado: "suspendida",
        ocurrencias: []
      }
    ]
  };

  const resultado = materializarGastosRecurrentes(estado, "2026-12-10");
  assert.deepEqual(resultado, { changed: true, createdCount: 3 });
  assert.deepEqual(
    estado.otrosGastos.map((gasto) => gasto.fechaProgramada).sort(),
    ["2026-12-08", "2026-12-09", "2026-12-10"]
  );
  assert.ok(estado.otrosGastos.every((gasto) => gasto.estadoPago === "pendiente"));
  assert.equal(estado.gastosRecurrentes[1].ocurrencias[0].omitida, true);

  const repetido = materializarGastosRecurrentes(estado, "2026-12-10");
  assert.deepEqual(repetido, { changed: false, createdCount: 0 });
  assert.equal(estado.otrosGastos.length, 3);
});

test("concurrent recurring processing re-reads state after an in-flight write", async () => {
  let estado = {
    categoriasGastos: [{ nombre: "Servicios", frecuencia: "Mensual", tipo: "Trabajo" }],
    otrosGastos: [],
    gastosRecurrentes: []
  };
  let revision = 0;
  let lecturas = 0;
  let iniciarPrimeraLectura;
  let liberarPrimeraLectura;
  const primeraLecturaIniciada = new Promise((resolver) => {
    iniciarPrimeraLectura = resolver;
  });
  const primeraLecturaLiberada = new Promise((resolver) => {
    liberarPrimeraLectura = resolver;
  });
  const db = {
    async readState() {
      const instantanea = {
        state: JSON.parse(JSON.stringify(estado)),
        revision
      };
      if (++lecturas === 1) {
        iniciarPrimeraLectura();
        await primeraLecturaLiberada;
      }
      return instantanea;
    },
    async writeState(siguienteEstado, { expectedRevision }) {
      assert.equal(expectedRevision, revision);
      estado = JSON.parse(JSON.stringify(siguienteEstado));
      revision += 1;
    }
  };
  const procesar = crearProcesadorGastosRecurrentes(db, {
    fechaHoy: () => "2026-12-18"
  });

  const primeraSolicitud = procesar();
  await primeraLecturaIniciada;
  await db.writeState({
    ...estado,
    gastosRecurrentes: [{
      id: "rec_due_today",
      nombre: "Internet",
      descripcion: "",
      categoria: "Servicios",
      frecuencia: "Diario",
      intervalo: 1,
      valor: 65000,
      tipoImporte: "fijo",
      fechaInicio: "2026-12-18",
      fechaFin: "2026-12-20",
      estado: "activa",
      ocurrencias: []
    }]
  }, { expectedRevision: revision });
  const segundaSolicitud = procesar();
  liberarPrimeraLectura();

  const [primera, segunda] = await Promise.all([primeraSolicitud, segundaSolicitud]);
  assert.equal(primera.state.otrosGastos.length, 0);
  assert.equal(segunda.state.otrosGastos.length, 1);
  assert.equal(segunda.state.otrosGastos[0].recurrenteId, "rec_due_today");
  assert.equal(segunda.state.gastosRecurrentes[0].ocurrencias[0].fecha, "2026-12-18");
});

test("monthly recurring expenses preserve their anchored day and interval", () => {
  const estado = {
    categoriasGastos: [{ nombre: "Servicios", frecuencia: "Mensual", tipo: "Trabajo" }],
    otrosGastos: [],
    gastosRecurrentes: [{
      id: "rec_bimonthly",
      nombre: "Servicio bimestral",
      descripcion: "",
      categoria: "Servicios",
      frecuencia: "Mensual",
      intervalo: 2,
      valor: 50000,
      tipoImporte: "fijo",
      fechaInicio: "2026-01-31",
      fechaFin: null,
      estado: "activa",
      ocurrencias: []
    }]
  };

  const resultado = materializarGastosRecurrentes(estado, "2026-05-31");
  assert.equal(resultado.createdCount, 3);
  assert.deepEqual(
    estado.otrosGastos.map((gasto) => gasto.fechaProgramada),
    ["2026-01-31", "2026-03-31", "2026-05-31"]
  );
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

  const enero = calcularServidorMetricas(estado, "2025-01-01", "2025-01-31");
  const february = calcularServidorMetricas(estado, "2025-02-01", "2025-02-28");
  assert.equal(enero.diezmoProvisional, 100000);
  assert.equal(enero.diezmoMonto, 0);
  assert.equal(enero.saldoDisponible, 1000000);
  assert.equal(enero.saldoEstimado, 900000);
  assert.equal(enero.apartadosDetalle[0].baseMonto, 900000);
  assert.equal(enero.apartadosDetalle[0].debia, 90000);
  assert.equal(february.diezmoProvisional, 200000);
  assert.equal(february.diezmoMonto, 0);
  assert.equal(february.saldoEstimado, 1800000);
  assert.equal(february.apartadosDetalle[0].baseMonto, 1800000);
  assert.equal(february.apartadosDetalle[0].debia, 180000);
  assert.equal(february.saldoTrasApartados, 1620000);
});

test("open tithe estimate uses only the selected range and the effective rule type", () => {
  const porcentaje = estadoConDefaults({
    meta: { hoyISO: "2025-02-15" },
    cobros: [
      { fecha: "2025-02-01", monto: 100000 },
      { fecha: "2025-02-10", monto: 60000 }
    ],
    otrosGastos: [
      { fecha: "2025-02-01", categoria: "Gasto previo", valor: 10000 },
      { fecha: "2025-02-10", categoria: "Gasto del rango", valor: 10000 }
    ],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: "2025-02-01",
      primeraAplicacion: "2025-02-01",
      estado: "activa"
    }]
  });
  const fijoConfigurado = structuredClone(porcentaje);
  fijoConfigurado.apartados[0].configuraciones = [{
    id: "tithe-fixed",
    fechaEfectiva: "2025-02-01",
    tipo: "fijo",
    valor: 7000,
    frecuencia: "Mensual",
    fechaInicio: "2025-02-01",
    primeraAplicacion: "2025-02-01",
    estado: "activa"
  }];

  const estimacionPorcentual = calcularServidorMetricas(porcentaje, "2025-02-10", "2025-02-20", "1m");
  const estimacionFija = calcularServidorMetricas(fijoConfigurado, "2025-02-10", "2025-02-20", "1m");

  assert.equal(estimacionPorcentual.diezmoProvisionalBaseMonto, 50000);
  assert.equal(estimacionPorcentual.diezmoProvisional, 5000);
  assert.equal(estimacionPorcentual.diezmoProvisionalInicio, "2025-02-10");
  assert.equal(estimacionPorcentual.diezmoProvisionalFin, "2025-02-20");
  assert.equal(estimacionPorcentual.saldoEstimado, 45000);
  assert.equal(estimacionFija.diezmoTipo, "fijo");
  assert.equal(estimacionFija.diezmoProvisional, 7000);
});

test("open tithe estimate follows the selected financial period instead of the rule cadence", () => {
  const estado = estadoConDefaults({
    meta: { hoyISO: "2025-02-14" },
    cobros: [
      { fecha: "2025-02-09", monto: 1000000 },
      { fecha: "2025-02-12", monto: 120000 }
    ],
    otrosGastos: [
      { fechaPago: "2025-02-09", valor: 500000, estadoPago: "pagado" },
      { fechaPago: "2025-02-13", valor: 20000, estadoPago: "pagado" }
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

  const metricas = calcularServidorMetricas(
    estado, "2025-02-10", "2025-02-16", "7d"
  );

  assert.equal(metricas.diezmoFrecuencia, "Semanal");
  assert.equal(metricas.diezmoProvisionalBaseMonto, 100000);
  assert.equal(metricas.diezmoProvisional, 10000);
  assert.equal(metricas.diezmoProvisionalInicio, "2025-02-10");
  assert.equal(metricas.diezmoProvisionalFin, "2025-02-16");
});

test("open tithe estimate uses the whole selected period instead of legacy start dates", () => {
  const estado = estadoConDefaults({
    meta: { hoyISO: "2025-02-14" },
    cobros: [
      { fecha: "2025-02-10", monto: 100000 },
      { fecha: "2025-02-13", monto: 100000 }
    ],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: "2025-02-12",
      primeraAplicacion: "2025-02-13",
      estado: "activa"
    }]
  });

  const metricas = calcularServidorMetricas(
    estado, "2025-02-10", "2025-02-16", "7d"
  );

  assert.equal(metricas.diezmoProvisionalBaseMonto, 200000);
  assert.equal(metricas.diezmoProvisional, 20000);
  assert.equal(metricas.diezmoProvisionalInicio, "2025-02-10");
});

test("the December-to-January example estimates 10% of the selected open financial period", () => {
  const periodoId = "period_2026-12-10_2027-01-10";
  const estado = estadoConDefaults({
    meta: { hoyISO: "2026-12-10" },
    periodosFinancieros: [{
      id: periodoId,
      opcion: "1m",
      etiqueta: "10 dic 2026 al 10 ene 2027",
      inicio: "2026-12-10",
      fin: "2027-01-10",
      estado: "abierto",
      cerradoEn: null
    }],
    cobros: [
      { fecha: "2026-12-10", monto: 60000 },
      { fecha: "2026-12-10", monto: -10000 },
      { fecha: "2026-12-12", monto: 100000 },
      { fecha: "2026-12-14", monto: 50000 },
      { fecha: "2026-12-18", monto: 50000 },
      { fecha: "2026-12-20", monto: 50000 },
      { fecha: "2026-12-22", monto: 100000 },
      { fecha: "2026-12-24", monto: 20000 },
      { fecha: "2027-01-04", monto: 20000 },
      { fecha: "2027-01-10", monto: 20000 }
    ],
    otrosGastos: [
      ...Array.from({ length: 22 }, (_, index) => ({
        fecha: `2026-12-${String(index + 10).padStart(2, "0")}`,
        categoria: "Insumos diarios",
        valor: 1000
      })),
      { fecha: "2026-12-10", categoria: "Arriendo mensual", valor: 143000 },
      { fecha: "2026-12-15", categoria: "Transporte quincenal", valor: 20000 },
      ...Array.from({ length: 10 }, (_, index) => ({
        fecha: `2027-01-${String(index + 1).padStart(2, "0")}`,
        categoria: "Insumos diarios",
        valor: 1000
      })),
      { fecha: "2027-01-01", categoria: "Transporte quincenal", valor: 20000 },
      { fecha: "2027-01-10", categoria: "Arriendo mensual", valor: 143000 }
    ],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: "2026-12-10",
      primeraAplicacion: "2026-12-10",
      estado: "activa"
    }]
  });
  for (const movimiento of [...estado.cobros, ...estado.otrosGastos]) {
    movimiento.periodoId = periodoId;
  }

  const metricas = calcularServidorMetricas(estado, "2026-12-10", "2027-01-10", "1m");

  assert.equal(metricas.ingresos, 460000);
  assert.equal(metricas.totalGastos, 358000);
  assert.equal(metricas.gananciaAntesDiezmo, 102000);
  assert.equal(metricas.diezmoMonto, 0);
  assert.equal(metricas.diezmoProvisionalBaseMonto, 102000);
  assert.equal(metricas.diezmoProvisional, 10200);
  assert.equal(metricas.diezmoProvisionalInicio, "2026-12-10");
  assert.equal(metricas.diezmoProvisionalFin, "2027-01-10");
  assert.equal(metricas.saldoEstimado, 91800);
});

test("the open tithe estimate uses the selected financial period's assigned movements", () => {
  const periodoMensualId = "period_2026-12-11_2027-01-10";
  const estado = estadoConDefaults({
    meta: { hoyISO: "2026-12-19" },
    periodosFinancieros: [{
      id: periodoMensualId,
      inicio: "2026-12-11",
      fin: "2027-01-10",
      opcion: "1m",
      estado: "abierto"
    }],
    cobros: [
      { fecha: "2026-12-19", monto: 100000, periodoId: "period_daily" },
      { fecha: "2026-12-17", monto: 200000, periodoId: "period_weekly" },
      { fecha: "2026-12-12", monto: 300000, periodoId: periodoMensualId }
    ],
    otrosGastos: [
      { fecha: "2026-12-19", fechaPago: "2026-12-19", valor: 20000, periodoId: "period_daily" },
      { fecha: "2026-12-17", fechaPago: "2026-12-17", valor: 40000, periodoId: "period_weekly" },
      { fecha: "2026-12-12", fechaPago: "2026-12-12", valor: 60000, periodoId: periodoMensualId }
    ],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: "2026-12-11",
      primeraAplicacion: "2026-12-11",
      estado: "activa"
    }]
  });

  const metricas = calcularServidorMetricas(
    estado, "2026-12-11", "2027-01-10", "1m"
  );

  assert.equal(metricas.ingresos, 300000);
  assert.equal(metricas.totalGastos, 60000);
  assert.equal(metricas.gananciaAntesDiezmo, 240000);
  assert.equal(metricas.diezmoProvisionalBaseMonto, 240000);
  assert.equal(metricas.diezmoProvisional, 24000);
  assert.equal(metricas.saldoEstimado, 216000);
});

test("tithe reconciliation uses transaction dates for movements assigned to a longer period", () => {
  const periodoId = "period_2026-12-10_2027-01-10";
  const estado = estadoConDefaults({
    meta: { hoyISO: "2027-01-01" },
    cobros: [
      { fecha: "2026-12-10", monto: 100000, periodoId },
      { fecha: "2027-01-04", monto: 500000, periodoId }
    ],
    otrosGastos: [
      { fecha: "2026-12-10", fechaPago: "2026-12-10", valor: 20000, periodoId },
      { fecha: "2027-01-04", fechaPago: "2027-01-04", valor: 10000, periodoId }
    ],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: "2026-12-10",
      primeraAplicacion: "2026-12-10",
      estado: "activa"
    }]
  });

  const resultado = conciliarDiezmoDeducciones(estado, "2027-01-01");

  assert.equal(resultado.added, 1);
  assert.deepEqual(
    resultado.deductions.map(({ inicio, fin, ingresos, gastos, monto }) => ({
      inicio, fin, ingresos, gastos, monto
    })),
    [{ inicio: "2026-12-10", fin: "2026-12-31", ingresos: 100000, gastos: 20000, monto: 8000 }]
  );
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

test("closed financial periods reconcile tithe using their selected cadence", () => {
  const cases = [
    { option: "1d", start: "2024-02-29", end: "2024-02-29", previous: "2024-02-28" },
    { option: "7d", start: "2024-02-26", end: "2024-03-03", previous: "2024-02-25" },
    { option: "15d", start: "2024-02-16", end: "2024-02-29", previous: "2024-02-15" },
    { option: "1m", start: "2024-03-01", end: "2024-03-31", previous: "2024-02-29" },
    { option: "3m", start: "2024-04-01", end: "2024-06-30", previous: "2024-03-31" },
    { option: "6m", start: "2024-07-01", end: "2024-12-31", previous: "2024-06-30" },
    { option: "1y", start: "2025-01-01", end: "2025-12-31", previous: "2024-12-31" }
  ];

  for (const period of cases) {
    const periodId = `period_${period.start}_${period.end}`;
    const estado = estadoConDefaults({
      meta: { hoyISO: period.previous },
      periodosFinancieros: [{
        id: periodId,
        opcion: period.option,
        inicio: period.start,
        fin: period.end,
        estado: "cerrado"
      }],
      cobros: [{ fecha: period.end, monto: 100000 }],
      otrosGastos: [{
        fecha: period.end,
        fechaPago: period.end,
        estadoPago: "pagado",
        valor: 10000
      }],
      apartados: [{
        id: "apa_diezmo",
        nombre: "Diezmo",
        tipo: "porcentaje",
        valor: 10,
        frecuencia: "Mensual",
        fechaInicio: period.start,
        primeraAplicacion: period.start,
        estado: "activa"
      }]
    });

    const resultado = conciliarDiezmoDeducciones(estado, period.previous);
    const deduccion = resultado.deductions.find(
      (item) => item.inicio === period.start && item.fin === period.end
    );

    assert.equal(resultado.added, 1, period.option);
    assert.equal(deduccion.frecuencia, ({
      "1d": "Diario",
      "7d": "Semanal",
      "15d": "Quincenal",
      "1m": "Mensual",
      "3m": "Trimestral",
      "6m": "Semestral",
      "1y": "Anual"
    })[period.option], period.option);
    assert.equal(deduccion.monto, 9000, period.option);
    assert.equal(conciliarDiezmoDeducciones(estado, period.previous).added, 0, period.option);

    const metricas = calcularServidorMetricas(
      estado, period.start, period.end, period.option
    );
    assert.equal(metricas.diezmoMonto, 9000, period.option);
    assert.equal(metricas.diezmoProvisional, 0, period.option);
  }
});

test("tithe reconciliation does not duplicate a legacy deduction overlapping a closed period", () => {
  const existingDeduction = {
    id: "die_apa_diezmo_2025-02-01_2025-02-28",
    estado: "definitivo",
    frecuencia: "Mensual",
    inicio: "2025-02-01",
    fin: "2025-02-28",
    monto: 9000
  };
  const estado = estadoConDefaults({
    meta: { hoyISO: "2025-03-01" },
    periodosFinancieros: [{
      id: "week-closed",
      opcion: "7d",
      inicio: "2025-02-10",
      fin: "2025-02-16",
      estado: "cerrado"
    }],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: "2025-01-01",
      primeraAplicacion: "2025-01-01",
      estado: "activa",
      deducciones: [existingDeduction]
    }]
  });

  const resultado = conciliarDiezmoDeducciones(estado, "2025-03-01");
  const deduccionesQueSolapanFebrero = resultado.deductions.filter(
    (deduccion) => deduccion.inicio <= "2025-02-28" && deduccion.fin >= "2025-02-01"
  );

  assert.equal(deduccionesQueSolapanFebrero.length, 1);
  assert.equal(deduccionesQueSolapanFebrero[0].id, existingDeduction.id);
  assert.equal(
    resultado.deductions.some(
      (deduccion) => deduccion.inicio === "2025-02-01" && deduccion.fin === "2025-02-09"
    ),
    false
  );
  assert.equal(
    resultado.deductions.some(
      (deduccion) => deduccion.inicio === "2025-02-17" && deduccion.fin === "2025-02-28"
    ),
    false
  );
});

test("non-monthly periods retain the configured fixed tithe amount", () => {
  const estado = estadoConDefaults({
    meta: { hoyISO: "2023-12-31" },
    periodosFinancieros: [{
      id: "quarter-fixed",
      opcion: "3m",
      inicio: "2024-01-01",
      fin: "2024-03-31",
      estado: "cerrado"
    }],
    cobros: [{ fecha: "2024-03-31", monto: 1000000 }],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: "2024-01-01",
      primeraAplicacion: "2024-01-01",
      estado: "activa",
      configuraciones: [{
        id: "fixed-quarterly-tithe",
        fechaEfectiva: "2024-01-01",
        tipo: "fijo",
        valor: 7000,
        frecuencia: "Mensual",
        fechaInicio: "2024-01-01",
        primeraAplicacion: "2024-01-01",
        estado: "activa"
      }]
    }]
  });

  const resultado = conciliarDiezmoDeducciones(estado, "2023-12-31");

  assert.equal(resultado.added, 1);
  assert.equal(resultado.deductions[0].frecuencia, "Trimestral");
  assert.equal(resultado.deductions[0].tipo, "fijo");
  assert.equal(resultado.deductions[0].valorConfigurado, 7000);
  assert.equal(resultado.deductions[0].monto, 7000);
});

test("closed monthly periods reconcile date-only tithe updates and stop showing provisional duplicates", () => {
  const periodoId = "period_2026-12-11_2027-01-10";
  const estado = estadoConDefaults({
    meta: { hoyISO: "2026-12-19" },
    periodosFinancieros: [{
      id: periodoId,
      opcion: "1m",
      etiqueta: "Personalizado · 11 dic 2026 al 10 ene 2027",
      inicio: "2026-12-11",
      fin: "2027-01-10",
      estado: "cerrado",
      cerradoEn: "2026-12-19T12:00:00.000Z"
    }],
    cobros: [{ fecha: "2026-12-19", monto: 3200000, periodoId }],
    otrosGastos: [{
      fecha: "2026-12-19",
      fechaPago: "2026-12-19",
      estadoPago: "pagado",
      categoria: "Transporte",
      tipo: "Trabajo",
      valor: 500000,
      periodoId
    }],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: "2026-05-11",
      primeraAplicacion: "2026-05-11",
      estado: "activa",
      deducciones: [],
      configuraciones: [
        {
          id: "tithe-before-date-edit",
          fechaEfectiva: "2026-12-19",
          tipo: "porcentaje",
          valor: 10,
          frecuencia: "Mensual",
          fechaInicio: "2026-12-19",
          primeraAplicacion: "2026-12-19",
          estado: "activa"
        },
        {
          id: "tithe-after-date-edit",
          fechaEfectiva: "2026-12-19",
          tipo: "porcentaje",
          valor: 10,
          frecuencia: "Mensual",
          estado: "activa"
        }
      ]
    }]
  });

  const estadoAbierto = structuredClone(estado);
  estadoAbierto.periodosFinancieros[0].estado = "abierto";
  const estimacion = calcularServidorMetricas(
    estadoAbierto, "2026-12-11", "2027-01-10", "1m"
  );
  assert.equal(estimacion.diezmoProvisional, 270000);

  const reconciliacion = conciliarDiezmoDeducciones(estado, "2026-12-19");
  assert.equal(reconciliacion.added, 1);
  assert.deepEqual(
    reconciliacion.deductions.map(({ inicio, fin, monto, configuracionId }) => ({
      inicio, fin, monto, configuracionId
    })),
    [{
      inicio: "2026-12-11",
      fin: "2027-01-10",
      monto: 270000,
      configuracionId: "tithe-after-date-edit"
    }]
  );

  const metricasCerradas = calcularServidorMetricas(
    estado, "2026-12-11", "2027-01-10", "1m"
  );
  assert.equal(metricasCerradas.diezmoMonto, estimacion.diezmoProvisional);
  assert.equal(metricasCerradas.diezmoProvisional, 0);
  assert.equal(metricasCerradas.saldoEstimado, 2430000);
  assert.equal(conciliarDiezmoDeducciones(estado, "2026-12-19").added, 0);
});

test("tithe reconciliation still defers a closed period when its calculation changes mid-period", () => {
  const estado = estadoConDefaults({
    meta: { hoyISO: "2026-12-19" },
    periodosFinancieros: [{
      id: "period_2026-12-11_2027-01-10",
      opcion: "1m",
      etiqueta: "Personalizado · 11 dic 2026 al 10 ene 2027",
      inicio: "2026-12-11",
      fin: "2027-01-10",
      estado: "cerrado",
      cerradoEn: "2026-12-19T12:00:00.000Z"
    }],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 20,
      frecuencia: "Mensual",
      fechaInicio: "2026-05-11",
      primeraAplicacion: "2026-05-11",
      estado: "activa",
      deducciones: [],
      configuraciones: [
        {
          id: "tithe-before-rate-edit",
          fechaEfectiva: "2026-12-19",
          tipo: "porcentaje",
          valor: 10,
          frecuencia: "Mensual",
          estado: "activa"
        },
        {
          id: "tithe-after-rate-edit",
          fechaEfectiva: "2026-12-19",
          tipo: "porcentaje",
          valor: 20,
          frecuencia: "Mensual",
          estado: "activa"
        }
      ]
    }]
  });

  const reconciliacion = conciliarDiezmoDeducciones(estado, "2026-12-19");
  assert.equal(reconciliacion.added, 0);
  assert.deepEqual(reconciliacion.deductions, []);
});

test("a closed future monthly period gets a definitive tithe and calculates savings after it", () => {
  const periodoId = "period_2027-03-03_2027-04-02";
  const estado = estadoConDefaults({
    meta: { hoyISO: "2026-12-11" },
    periodosFinancieros: [{
      id: periodoId,
      opcion: "1m",
      etiqueta: "Personalizado · 3 mar al 2 abr 2027",
      inicio: "2027-03-03",
      fin: "2027-04-02",
      estado: "cerrado",
      cerradoEn: "2026-12-11T12:00:00.000Z"
    }],
    cobros: [
      { fecha: "2027-03-05", monto: 80000, periodoId },
      { fecha: "2027-03-12", monto: 80000, periodoId },
      { fecha: "2027-03-19", monto: 80000, periodoId }
    ],
    otrosGastos: [
      { fecha: "2027-03-05", fechaPago: "2027-03-05", estadoPago: "pagado", valor: 35000, periodoId },
      { fecha: "2027-03-12", fechaPago: "2027-03-12", estadoPago: "pagado", valor: 30000, periodoId },
      { fecha: "2027-03-19", fechaPago: "2027-03-19", estadoPago: "pagado", valor: 25000, periodoId }
    ],
    apartados: [
      {
        id: "apa_diezmo",
        nombre: "Diezmo",
        tipo: "porcentaje",
        valor: 10,
        frecuencia: "Mensual",
        fechaInicio: "2026-12-11",
        primeraAplicacion: "2026-12-11",
        estado: "activa"
      },
      {
        id: "apa_ahorro",
        nombre: "Ahorro para equipo de terapia",
        tipo: "porcentaje",
        valor: 20,
        base: "d",
        destino: "Cuenta de ahorro para equipos",
        entregas: []
      }
    ]
  });

  const conciliacion = conciliarDiezmoDeducciones(estado, estado.meta.hoyISO);
  const deduccion = estado.apartados[0].deducciones.find(
    (elemento) => elemento.inicio === "2027-03-03" && elemento.fin === "2027-04-02"
  );
  const metricas = calcularServidorMetricas(
    estado,
    "2027-03-03",
    "2027-04-02",
    "1m"
  );

  assert.equal(conciliacion.added, 1);
  assert.equal(deduccion.monto, 15000);
  assert.equal(deduccion.gananciaNeta, 150000);
  assert.equal(metricas.diezmoMonto, 15000);
  assert.equal(metricas.saldoEstimado, 135000);
  assert.equal(metricas.apartadosDetalle[0].baseMonto, 135000);
  assert.equal(metricas.apartadosDetalle[0].debia, 27000);

  const periodoAbierto = structuredClone(estado);
  periodoAbierto.periodosFinancieros[0].estado = "abierto";
  periodoAbierto.apartados[0].deducciones = [];
  assert.equal(conciliarDiezmoDeducciones(periodoAbierto, estado.meta.hoyISO).added, 0);

  const repeated = conciliarDiezmoDeducciones(estado, "2027-05-01");
  assert.equal(
    repeated.deductions.filter(
      (elemento) => elemento.inicio <= "2027-04-02" && elemento.fin >= "2027-03-03"
    ).length,
    1
  );
});

test("tithe reconciliation stops on the configured end date", () => {
  const estado = estadoConDefaults({
    meta: { hoyISO: "2025-03-01" },
    cobros: [
      { fecha: "2025-01-10", monto: 100000 },
      { fecha: "2025-01-20", monto: 200000 },
      { fecha: "2025-02-10", monto: 400000 }
    ],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: "2025-01-01",
      primeraAplicacion: "2025-01-01",
      fechaFin: "2025-01-15",
      estado: "activa"
    }]
  });

  const resultado = conciliarDiezmoDeducciones(estado, estado.meta.hoyISO);

  assert.equal(resultado.added, 1);
  assert.deepEqual(
    estado.apartados[0].deducciones.map(({ inicio, fin, monto }) => ({ inicio, fin, monto })),
    [{ inicio: "2025-01-01", fin: "2025-01-15", monto: 10000 }]
  );
});

test("provisional tithe only includes dates through the configured end date", () => {
  const estado = estadoConDefaults({
    meta: { hoyISO: "2025-02-15" },
    cobros: [
      { fecha: "2025-02-05", monto: 100000 },
      { fecha: "2025-02-25", monto: 200000 }
    ],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: "2025-02-01",
      primeraAplicacion: "2025-02-01",
      fechaFin: "2025-02-20",
      estado: "activa"
    }]
  });

  const metricas = calcularServidorMetricas(estado, "2025-02-01", "2025-02-28", "1m");

  assert.equal(metricas.diezmoProvisionalBaseMonto, 100000);
  assert.equal(metricas.diezmoProvisional, 10000);
  assert.equal(metricas.diezmoProvisionalInicio, "2025-02-01");
  assert.equal(metricas.diezmoProvisionalFin, "2025-02-20");

  const expirado = structuredClone(estado);
  expirado.meta.hoyISO = "2025-02-28";
  const metricasExpiradas = calcularServidorMetricas(expirado, "2025-02-01", "2025-02-28", "1m");
  assert.equal(metricasExpiradas.diezmoActiva, false);
  assert.equal(metricasExpiradas.diezmoProvisional, 0);
});

test("metrics use payment dates while only recorded unpaid expenses remain pending", () => {
  const estado = estadoConDefaults({
    periodosFinancieros: [{
      id: "period_2025-01-01_2025-01-31",
      inicio: "2025-01-01",
      fin: "2025-01-31"
    }],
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
        periodoId: "period_2025-01-01_2025-01-31",
        fecha: "2025-01-20",
        fechaOcurrencia: "2025-01-20",
        estadoPago: "pendiente",
        valor: 50000,
        categoria: "Reparación"
      }
    ]
  });

  const enero = calcularServidorMetricas(estado, "2025-01-01", "2025-01-31");
  const eneroPorOcurrencia = calcularServidorMetricas(estado, "2025-01-01", "2025-01-31", null, "ocurrencia");
  const february = calcularServidorMetricas(estado, "2025-02-01", "2025-02-28");

  assert.equal(enero.totalGastos, 0);
  assert.equal(enero.totalGastosPendientes, 50000);
  assert.equal(eneroPorOcurrencia.totalGastos, 40000);
  assert.equal(february.totalGastos, 40000);
});

test("period assignment overrides movement dates only for the exact period range", () => {
  const estado = estadoConDefaults({
    meta: { hoyISO: "2025-02-15" },
    periodosFinancieros: [{
      id: "period_2025-01-01_2025-01-31",
      inicio: "2025-01-01",
      fin: "2025-01-31",
      estado: "abierto"
    }],
    cobros: [{
      id: "payment_assigned_to_january",
      fecha: "2025-02-02",
      monto: 100000,
      periodoId: "period_2025-01-01_2025-01-31"
    }],
    otrosGastos: [{
      id: "expense_assigned_to_january",
      fecha: "2025-02-02",
      fechaOcurrencia: "2025-02-02",
      fechaPago: "2025-02-02",
      estadoPago: "pagado",
      valor: 25000,
      categoria: "Reparación",
      periodoId: "period_2025-01-01_2025-01-31"
    }]
  });

  const enero = calcularServidorMetricas(estado, "2025-01-01", "2025-01-31");
  const febrero = calcularServidorMetricas(estado, "2025-02-01", "2025-02-28");
  const eneroParcial = calcularServidorMetricas(estado, "2025-01-10", "2025-01-20");

  assert.equal(enero.ingresos, 100000);
  assert.equal(enero.totalGastos, 25000);
  assert.equal(febrero.ingresos, 100000);
  assert.equal(febrero.totalGastos, 25000);
  assert.equal(eneroParcial.ingresos, 0);
  assert.equal(eneroParcial.totalGastos, 0);
});

test("savings contributions are attributed to their assigned closed period", () => {
  const estado = estadoConDefaults({
    meta: { hoyISO: "2025-01-15" },
    periodosFinancieros: [
      {
        id: "period_2025-01-01_2025-01-15",
        inicio: "2025-01-01",
        fin: "2025-01-15",
        estado: "cerrado"
      },
      {
        id: "period_2025-01-10_2025-01-20",
        inicio: "2025-01-10",
        fin: "2025-01-20",
        estado: "cerrado"
      }
    ],
    apartados: [{
      id: "apa_equipo",
      nombre: "Equipo",
      tipo: "fijo",
      valor: 0,
      entregas: [
        { id: "delivery_first", fecha: "2025-01-12", monto: 10000, periodoId: "period_2025-01-01_2025-01-15" },
        { id: "delivery_second", fecha: "2025-01-12", monto: 20000, periodoId: "period_2025-01-10_2025-01-20" }
      ]
    }]
  });

  const primerPeriodo = calcularServidorMetricas(estado, "2025-01-01", "2025-01-15");
  const segundoPeriodo = calcularServidorMetricas(estado, "2025-01-10", "2025-01-20");

  assert.equal(primerPeriodo.apartadosDetalle[0].entregado, 10000);
  assert.equal(segundoPeriodo.apartadosDetalle[0].entregado, 20000);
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

  const configuracionAjena = construirLimpioEstado("2025-01-01");
  configuracionAjena.apartados[0].deducciones.push({
    id: "orphan-deduction",
    inicio: "2025-01-01",
    fin: "2025-01-31",
    monto: 100,
    configuracionId: "missing-version"
  });
  assert.throws(() => validarEstadoPayload(configuracionAjena), /configuración ajena o inexistente/);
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
