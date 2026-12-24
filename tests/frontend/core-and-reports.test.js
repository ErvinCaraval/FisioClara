import test from "node:test";
import assert from "node:assert/strict";
import { csvCell } from "../../frontend/src/core/formatters.js";
import { resolverPeriodoRango } from "../../frontend/src/core/periods.js";
import { registrarPrecompilado, representarPlantilla } from "../../frontend/src/core/templates.js";
import {
  moverPeriodoConfigurado,
  obtenerRangoCalendarioPersonalizado,
  seleccionarOpcionPeriodo
} from "../../frontend/src/core/period-config.js";
import {
  avanzarPeriodoCerradoSeleccionado,
  buscarPeriodoCerradoSuperpuesto
} from "../../frontend/src/core/financial-periods.js";
import { construirFinanceCSV } from "../../frontend/src/domain/reports.js";

test("resolvePeriodRange computes calendar bounds for all periodicities", () => {
  assert.deepEqual(
    { start: resolverPeriodoRango({ opcion: "1d" }, "2026-12-05").start, end: resolverPeriodoRango({ opcion: "1d" }, "2026-12-05").end },
    { start: "2026-12-05", end: "2026-12-05" }
  );

  const semana = resolverPeriodoRango({ opcion: "7d" }, "2026-12-05"); // Saturday
  assert.equal(semana.start, "2026-11-30");
  assert.equal(semana.end, "2026-12-06");

  const quincenal1 = resolverPeriodoRango({ opcion: "15d" }, "2026-12-10");
  assert.equal(quincenal1.start, "2026-12-01");
  assert.equal(quincenal1.end, "2026-12-15");

  const quincenal2 = resolverPeriodoRango({ opcion: "15d" }, "2026-02-20");
  assert.equal(quincenal2.start, "2026-02-16");
  assert.equal(quincenal2.end, "2026-02-28");

  const quarter = resolverPeriodoRango({ opcion: "3m" }, "2026-11-12");
  assert.equal(quarter.start, "2026-10-01");
  assert.equal(quarter.end, "2026-12-31");
  assert.equal(quarter.prevStart, "2026-07-01");
  assert.equal(quarter.nextEnd, "2027-03-31");

  const semester = resolverPeriodoRango({ opcion: "6m" }, "2026-08-01");
  assert.equal(semester.start, "2026-07-01");
  assert.equal(semester.end, "2026-12-31");

  const ano = resolverPeriodoRango({ opcion: "1y" }, "2026-05-05");
  assert.equal(ano.start, "2026-01-01");
  assert.equal(ano.end, "2026-12-31");

  const monthly = resolverPeriodoRango({ opcion: "1m" }, "2026-12-10");
  assert.equal(monthly.prevStart, "2026-11-01");
  assert.equal(monthly.nextEnd, "2027-01-31");

  const quincena = resolverPeriodoRango({ opcion: "15d" }, "2026-01-10");
  assert.equal(quincena.nextStart, "2026-01-16");
  assert.equal(quincena.nextEnd, "2026-01-31");
});

test("closed-period lookup leaves existing appointment records untouched", () => {
  const estado = {
    periodosFinancieros: [{
      id: "period_closed",
      inicio: "2026-10-01",
      fin: "2026-10-31",
      estado: "cerrado"
    }],
    citas: [
      { id: "pending", fecha: "2026-10-10", estado: "programada" },
      { id: "confirmed", fecha: "2026-10-11", estado: "confirmada" },
      { id: "completed", fecha: "2026-10-12", estado: "realizada" },
      { id: "cancelled", fecha: "2026-10-13", estado: "cancelada" },
      { id: "no_show", fecha: "2026-10-14", estado: "no_asistio" },
      { id: "outside", fecha: "2026-11-10", estado: "programada" }
    ],
    seriesCitas: []
  };

  const citasAntes = structuredClone(estado.citas);
  assert.equal(
    buscarPeriodoCerradoSuperpuesto(estado.periodosFinancieros, {
      id: null,
      inicio: "2026-10-10",
      fin: "2026-10-10"
    }).id,
    "period_closed"
  );
  assert.deepEqual(estado.citas, citasAntes);
});

test("resolvePeriodRange supports anchored cycles and inclusive custom ranges", () => {
  const anchoredMonth = resolverPeriodoRango(
    {
      opcion: "1m",
      modoPeriodo: "anclado",
      intervalo: 1,
      fechaAncla: "2026-12-10"
    },
    "2027-01-10"
  );
  assert.equal(anchoredMonth.start, "2027-01-10");
  assert.equal(anchoredMonth.end, "2027-02-09");
  assert.equal(anchoredMonth.prevStart, "2026-12-10");
  assert.equal(anchoredMonth.prevEnd, "2027-01-09");

  const leapCycle = resolverPeriodoRango(
    {
      opcion: "1m",
      modoPeriodo: "anclado",
      intervalo: 1,
      fechaAncla: "2024-01-31"
    },
    "2024-02-29"
  );
  assert.equal(leapCycle.start, "2024-02-29");
  assert.equal(leapCycle.end, "2024-03-30");

  const earlyYearCycle = resolverPeriodoRango(
    {
      opcion: "1m",
      modoPeriodo: "anclado",
      intervalo: 1,
      fechaAncla: "0001-01-31"
    },
    "0001-02-01"
  );
  assert.equal(earlyYearCycle.start, "0001-01-31");
  assert.equal(earlyYearCycle.end, "0001-02-27");

  const exactRange = resolverPeriodoRango(
    {
      opcion: "1m",
      modoPeriodo: "rango",
      customStart: "2026-12-10",
      customEnd: "2027-01-10"
    },
    "2026-12-25"
  );
  assert.equal(exactRange.start, "2026-12-10");
  assert.equal(exactRange.end, "2027-01-10");
  assert.equal(exactRange.prevStart, "2026-11-08");
  assert.equal(exactRange.prevEnd, "2026-12-09");
});

test("exact-range defaults follow the selected calendar period and preserve saved custom bounds", () => {
  const expected = [
    ["1d", "2024-02-29", "2024-02-29", "2024-02-29"],
    ["7d", "2026-12-10", "2026-12-07", "2026-12-13"],
    ["15d", "2026-12-10", "2026-12-01", "2026-12-15"],
    ["1m", "2026-02-10", "2026-02-01", "2026-02-28"],
    ["3m", "2026-11-12", "2026-10-01", "2026-12-31"],
    ["6m", "2026-08-01", "2026-07-01", "2026-12-31"],
    ["1y", "2026-05-05", "2026-01-01", "2026-12-31"]
  ];

  for (const [opcion, referencia, inicio, fin] of expected) {
    assert.deepEqual(
      obtenerRangoCalendarioPersonalizado({ opcion }, referencia),
      { start: inicio, end: fin },
      `natural range for ${opcion}`
    );
  }
  assert.deepEqual(
    obtenerRangoCalendarioPersonalizado({ opcion: "15d" }, "2026-12-20"),
    { start: "2026-12-16", end: "2026-12-31" }
  );
});

test("calendar defaults resolve the natural end for each cadence", () => {
  const cases = [
    ["1d", "2024-02-29", "2024-02-29"],
    ["7d", "2026-12-15", "2026-12-20"],
    ["15d", "2026-12-10", "2026-12-15"],
    ["15d", "2026-12-20", "2026-12-31"],
    ["1m", "2024-02-10", "2024-02-29"],
    ["3m", "2026-11-15", "2026-12-31"],
    ["6m", "2026-08-15", "2026-12-31"],
    ["1y", "2026-06-01", "2026-12-31"]
  ];

  for (const [opcion, inicio, finEsperado] of cases) {
    assert.equal(
      obtenerRangoCalendarioPersonalizado({ opcion }, inicio).end,
      finEsperado,
      `natural end for ${opcion} from ${inicio}`
    );
  }
});

test("exact-range endpoints stay aligned when their calendar period crosses New Year", () => {
  const cases = [
    ["1d", "2026-12-31", "2026-12-31", "2027-01-01", "2027-01-01"],
    ["7d", "2026-12-31", "2027-01-03", "2027-01-01", "2026-12-28"],
    ["15d", "2026-12-31", "2026-12-31", "2027-01-01", "2027-01-01"],
    ["1m", "2026-12-31", "2026-12-31", "2027-01-01", "2027-01-01"],
    ["3m", "2026-12-31", "2026-12-31", "2027-01-01", "2027-01-01"],
    ["6m", "2026-12-31", "2026-12-31", "2027-01-01", "2027-01-01"],
    ["1y", "2026-12-31", "2026-12-31", "2027-01-01", "2027-01-01"]
  ];

  for (const [opcion, inicio, finEsperado, fin, inicioEsperado] of cases) {
    const rangoDesde = obtenerRangoCalendarioPersonalizado({ opcion }, inicio);
    const rangoHasta = obtenerRangoCalendarioPersonalizado({ opcion }, fin);
    assert.equal(rangoDesde.end, finEsperado, `end for ${opcion} from ${inicio}`);
    assert.equal(rangoHasta.start, inicioEsperado, `start for ${opcion} from ${fin}`);
  }
});

test("anchored cycles honor each selected cadence across month and year boundaries", () => {
  const cases = [
    ["1d", "2026-12-31", "2027-01-01", "2027-01-01", "2027-01-01"],
    ["7d", "2026-12-28", "2027-01-01", "2026-12-28", "2027-01-03"],
    ["15d", "2026-12-20", "2027-01-03", "2026-12-20", "2027-01-03"],
    ["1m", "2024-01-31", "2024-02-29", "2024-02-29", "2024-03-30"],
    ["3m", "2026-11-30", "2027-02-28", "2027-02-28", "2027-05-29"],
    ["6m", "2026-10-31", "2027-04-30", "2027-04-30", "2027-10-30"],
    ["1y", "2024-02-29", "2025-02-28", "2025-02-28", "2026-02-27"]
  ];

  for (const [opcion, fechaAncla, referencia, expectedStart, expectedEnd] of cases) {
    const range = resolverPeriodoRango(
      { opcion, modoPeriodo: "anclado", intervalo: 1, fechaAncla },
      referencia
    );
    assert.equal(range.start, expectedStart, `start for ${opcion}`);
    assert.equal(range.end, expectedEnd, `end for ${opcion}`);
  }
});

test("exact-range navigation preserves selected dates and moves today by the current range length", () => {
  const config = {
    opcion: "1m",
    modoPeriodo: "rango",
    intervalo: 1,
    fechaAncla: "2024-01-31",
    customStart: "2024-01-31",
    customEnd: "2024-02-28"
  };
  const referenceConfig = {};

  moverPeriodoConfigurado(
    config,
    referenceConfig,
    resolverPeriodoRango(config, config.customStart),
    "next",
    "2024-02-05"
  );
  assert.equal(config.customStart, "2024-02-29");
  assert.equal(config.customEnd, "2024-03-30");

  moverPeriodoConfigurado(
    config,
    referenceConfig,
    resolverPeriodoRango(config, config.customStart),
    "next",
    "2024-02-05"
  );
  assert.equal(config.customStart, "2024-03-31");
  assert.equal(config.customEnd, "2024-04-29");

  moverPeriodoConfigurado(
    config,
    referenceConfig,
    resolverPeriodoRango(config, config.customStart),
    "today",
    "2024-02-29"
  );
  assert.equal(config.customStart, "2024-02-29");
  assert.equal(config.customEnd, "2024-03-29");
});

test("exact ranges edited from their end keep the exclusive boundary as their navigation anchor", () => {
  const config = {
    opcion: "1m",
    modoPeriodo: "rango",
    intervalo: 1,
    fechaAncla: "2024-03-31",
    customStart: "2024-02-29",
    customEnd: "2024-03-30"
  };
  const range = resolverPeriodoRango(config, config.customStart);

  assert.equal(range.nextStart, "2024-03-31");
  assert.equal(range.nextEnd, "2024-04-29");
});

test("exact-range navigation retains fixed-length behavior for manually sized ranges", () => {
  const config = {
    opcion: "1m",
    modoPeriodo: "rango",
    intervalo: 1,
    fechaAncla: null,
    customStart: "2024-02-01",
    customEnd: "2024-02-09"
  };
  const referenceConfig = {};

  moverPeriodoConfigurado(
    config,
    referenceConfig,
    resolverPeriodoRango(config, config.customStart),
    "next",
    "2024-02-05"
  );
  assert.equal(config.customStart, "2024-02-10");
  assert.equal(config.customEnd, "2024-02-18");
});

test("per-frequency period settings remain isolated while switching options", () => {
  const config = {
    opcion: "1m",
    modoPeriodo: "rango",
    intervalo: 1,
    fechaAncla: null,
    customStart: "2026-12-10",
    customEnd: "2027-01-10"
  };
  assert.equal(seleccionarOpcionPeriodo(config, "7d"), true);
  assert.equal(config.modoPeriodo, "calendario");
  assert.deepEqual(config.ajustesPorPeriodo["1m"], {
    modoPeriodo: "rango",
    intervalo: 1,
    fechaAncla: null,
    customStart: "2026-12-10",
    customEnd: "2027-01-10"
  });

  Object.assign(config, {
    modoPeriodo: "anclado",
    intervalo: 2,
    fechaAncla: "2026-12-10"
  });
  assert.equal(seleccionarOpcionPeriodo(config, "1m"), true);
  assert.equal(config.modoPeriodo, "rango");
  assert.equal(config.customStart, "2026-12-10");
  assert.equal(config.customEnd, "2027-01-10");
  assert.equal(seleccionarOpcionPeriodo(config, "invalid"), false);
  assert.equal(config.opcion, "1m");
});

test("selected closed financial periods advance without removing archived movements", () => {
  const estado = {
    meta: { hoyISO: "2027-03-03" },
    config: {
      selectorGlobal: {
        opcion: "1m",
        modoPeriodo: "rango",
        intervalo: 1,
        customStart: "2027-02-02",
        customEnd: "2027-03-02"
      }
    },
    periodosFinancieros: [{
      id: "period_2027-02-02_2027-03-02",
      estado: "cerrado"
    }],
    cobros: [{ id: "archived-payment", periodoId: "period_2027-02-02_2027-03-02" }]
  };

  assert.equal(avanzarPeriodoCerradoSeleccionado(estado), true);
  assert.equal(estado.config.selectorGlobal.customStart, "2027-03-03");
  assert.equal(estado.config.selectorGlobal.customEnd, "2027-03-31");
  assert.equal(avanzarPeriodoCerradoSeleccionado(estado), false);
  assert.equal(estado.cobros[0].periodoId, "period_2027-02-02_2027-03-02");
});

test("template engine handles nested sections, inverted sections, and auto-escaping", () => {
  registrarPrecompilado({
    nestedSample:
      "{{#groups}}<div>{{title}}:{{#items}}[{{name}}]{{/items}}{{^items}}empty{{/items}}</div>{{/groups}}"
  });

  const html = representarPlantilla("nestedSample", {
    groups: [
      { title: "A", items: [{ name: "<b>1</b>" }, { name: "2" }] },
      { title: "B", items: [] }
    ]
  });

  assert.equal(html, "<div>A:[&lt;b&gt;1&lt;/b&gt;][2]</div><div>B:empty</div>");
});

test("csvCell neutralizes spreadsheet formula injection", () => {
  assert.equal(csvCell("=CMD()"), `"'=CMD()"`);
  assert.equal(csvCell("+SUM(A1)"), `"'+SUM(A1)"`);
  assert.equal(csvCell("-1+1"), `"'-1+1"`);
  assert.equal(csvCell("@evil"), `"'@evil"`);
  assert.equal(csvCell(-15000), `"-15000"`);
});

test("buildFinanceCsv outputs UTF-8 BOM, summary metrics, and dated movements", () => {
  const estado = {
    citas: [],
    cobros: [{ id: "c1", citaId: "cit1", fecha: "2026-12-03", monto: 100000, medio: "Nequi" }],
    otrosGastos: [{ id: "o1", fecha: "2026-12-05", categoria: "Alimentación", valor: 10000 }],
    categoriasGastos: [{ nombre: "Alimentación", frecuencia: "Diario", tipo: "Personal" }],
    apartados: [{ id: "apa_diezmo", nombre: "Diezmo", tipo: "porcentaje", valor: 10, base: "c", entregas: [] }]
  };

  const servidorMetricas = {
    ingresos: 100000,
    totalGastos: 10000,
    gananciaAntesDiezmo: 90000,
    diezmoMonto: 9000,
    diezmoProvisional: 3000,
    diezmoProvisionalBaseMonto: 30000,
    diezmoProvisionalInicio: "2026-12-10",
    diezmoProvisionalFin: "2026-12-31",
    saldoDisponible: 81000,
    saldoEstimado: 78000
  };
  const csv = construirFinanceCSV(estado, { start: "2026-12-01", end: "2026-12-31" }, null, servidorMetricas);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.match(csv, /"Ingresos cobrados","100000"/);
  assert.match(csv, /"Gastos del período","10000"/);
  assert.match(csv, /"Ganancia antes del diezmo","90000"/);
  assert.match(csv, /"Diezmo","9000"/);
  assert.match(csv, /"Saldo después del diezmo","81000"/);
  assert.match(csv, /"Diezmo provisional \(estimado, no definitivo\)","3000"/);
  assert.match(csv, /"Base del diezmo provisional","30000"/);
  assert.match(csv, /"Intervalo del diezmo provisional","2026-12-10 a 2026-12-31"/);
  assert.match(csv, /"Saldo estimado después del diezmo","78000"/);
  assert.match(csv, /"2026-12-03","Ingreso de cita","Pago de cita","Cita","","","","","Nequi","100000"/);
  assert.match(csv, /"2026-12-05","Gasto","Alimentación","Gasto","","","Diario","Personal","","-10000"/);
  assert.doesNotMatch(csv, /Transporte/);

  const mensualCSV = construirFinanceCSV(estado, { start: "2026-12-01", end: "2026-12-31" }, "1m", servidorMetricas);
  assert.match(mensualCSV, /"Frecuencia aplicada","Mensual"/);
  assert.match(mensualCSV, /"Gastos del período","10000"/);
});

test("csvCell and construirFinanceCSV handle leading-whitespace formulas, non-finite numbers, refunds, and payer detail", () => {
  assert.equal(csvCell("  =HYPERLINK()"), `"'  =HYPERLINK()"`);
  assert.equal(csvCell(Number.NaN), `""`);
  assert.equal(csvCell(Number.POSITIVE_INFINITY), `""`);

  const estado = {
    citas: [],
    cobros: [
      { id: "c1", fecha: "2026-12-03", monto: 120000, medio: "Efectivo", pagador: "María López", nota: "Abono" },
      { id: "d1", fecha: "2026-12-04", monto: -30000, medio: "Efectivo", pagador: "María López", nota: "Devolución parcial", esDevolucion: true }
    ],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: []
  };

  const csv = construirFinanceCSV(estado, { start: "2026-12-01", end: "2026-12-31" }, "1m", {
    ingresos: 90000,
    totalGastos: 0,
    gananciaAntesDiezmo: 90000,
    diezmoMonto: 0,
    saldoDisponible: 90000
  });
  assert.match(csv, /"2026-12-03","Ingreso manual","María López · Abono","Manual","","","","","Efectivo","120000"/);
  assert.match(csv, /"2026-12-04","Devolución","María López · Devolución parcial","Manual","","","","","Efectivo","-30000"/);
});
