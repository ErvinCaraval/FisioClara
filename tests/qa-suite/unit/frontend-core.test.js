import test from "node:test";
import assert from "node:assert/strict";

import {
  addDaysISO,
  addMonthsClampedISO,
  resolvePeriodRange,
  createFinancialPeriodId
} from "../../../frontend/src/core/period-range.js";
import {
  agregarDiasISO,
  diferenciaDiasISO,
  agregarMesesClamped,
  resolverPeriodoRango,
  enRango,
  formatearFechaCorto,
  formatearRangoEtiqueta
} from "../../../frontend/src/core/periods.js";
import {
  formatearCOP,
  formatearHoySubtitle,
  normalizarTextoClave,
  csvCell
} from "../../../frontend/src/core/formatters.js";
import {
  guardarAjustePeriodo,
  mismosAjustesPorPeriodo,
  moverPeriodoConfigurado,
  seleccionarOpcionPeriodo,
  obtenerRangoCalendarioPersonalizado
} from "../../../frontend/src/core/period-config.js";
import {
  asegurarPeriodoAbierto,
  avanzarPeriodoCerradoSeleccionado,
  bloquearPersonalizacionPeriodo,
  crearContextoPeriodo,
  desbloquearPersonalizacionPeriodo,
  obtenerBloqueoPersonalizacionPeriodo,
  obtenerContextoPeriodo,
  obtenerPeriodoBloqueadoPersonalizacion
} from "../../../frontend/src/core/financial-periods.js";
import { crearMemoriaAlmacenamiento, obtenerNavegadorAlmacenamiento } from "../../../frontend/src/core/storage.js";
import {
  escapeHtml,
  extractPlantilla,
  registrarPrecompilado,
  representarPlantilla
} from "../../../frontend/src/core/templates.js";
import { crearRouter } from "../../../frontend/src/core/router.js";
import {
  construirLimpioEstado,
  esEstadoEfectivamenteVacio,
  normalizarEstado,
  validarRespaldo
} from "../../../frontend/src/core/migrations.js";

test("calendarios naturales cubren días, semanas configurables, quincenas, meses y años", () => {
  assert.deepEqual(resolvePeriodRange({ opcion: "1d" }, "2024-02-29"), {
    start: "2024-02-29",
    end: "2024-02-29",
    prevStart: "2024-02-28",
    prevEnd: "2024-02-28",
    nextStart: "2024-03-01",
    nextEnd: "2024-03-01",
    isInProgress: true,
    label: "29 feb 2024",
    mode: "calendario",
    interval: 1
  });

  const sundayStart = resolvePeriodRange({
    opcion: "7d",
    weekStartDay: 0
  }, "2024-03-31");
  assert.equal(sundayStart.start, "2024-03-31");
  assert.equal(sundayStart.end, "2024-04-06");

  const mondayStart = resolvePeriodRange({
    opcion: "7d",
    weekStartDay: 1
  }, "2024-03-31");
  assert.equal(mondayStart.start, "2024-03-25");
  assert.equal(mondayStart.end, "2024-03-31");

  const halfMonth = resolvePeriodRange({ opcion: "15d" }, "2024-02-29");
  assert.equal(halfMonth.start, "2024-02-16");
  assert.equal(halfMonth.end, "2024-02-29");
  assert.equal(halfMonth.prevStart, "2024-02-01");
  assert.equal(halfMonth.nextStart, "2024-03-01");

  assert.deepEqual(
    ["1m", "3m", "6m", "1y"].map((opcion) => {
      const { start, end } = resolvePeriodRange({ opcion }, "2024-11-15");
      return [start, end];
    }),
    [
      ["2024-11-01", "2024-11-30"],
      ["2024-10-01", "2024-12-31"],
      ["2024-07-01", "2024-12-31"],
      ["2024-01-01", "2024-12-31"]
    ]
  );
});

test("períodos anclados y rangos exactos mantienen límites y navegación", () => {
  const twoWeekBlock = resolvePeriodRange({
    opcion: "7d",
    modoPeriodo: "anclado",
    intervalo: 2,
    fechaAncla: "2026-01-05"
  }, "2026-01-18");
  assert.equal(twoWeekBlock.start, "2026-01-05");
  assert.equal(twoWeekBlock.end, "2026-01-18");

  const clampedMonth = resolvePeriodRange({
    opcion: "1m",
    modoPeriodo: "anclado",
    intervalo: 1,
    fechaAncla: "2024-01-31"
  }, "2024-02-29");
  assert.equal(clampedMonth.start, "2024-02-29");
  assert.equal(clampedMonth.end, "2024-03-30");

  const exact = resolvePeriodRange({
    opcion: "custom",
    modoPeriodo: "rango",
    customStart: "2026-03-02",
    customEnd: "2026-03-09"
  }, "2026-03-05");
  assert.equal(exact.start, "2026-03-02");
  assert.equal(exact.end, "2026-03-09");
  assert.equal(exact.prevStart, "2026-02-22");
  assert.equal(exact.nextStart, "2026-03-10");
  assert.throws(() => resolvePeriodRange({}, undefined), TypeError);
  assert.throws(() => resolvePeriodRange({
    modoPeriodo: "rango",
    customStart: "2026-03-10",
    customEnd: "2026-03-01"
  }, "2026-03-05"), RangeError);
});

test("fechas y formatos son estables en límites gregorianos y zonas horarias", () => {
  assert.equal(agregarDiasISO("2024-02-28", 1), "2024-02-29");
  assert.equal(addDaysISO("2024-03-01", -1), "2024-02-29");
  assert.equal(diferenciaDiasISO("2024-02-28", "2024-03-01"), 2);
  assert.equal(agregarMesesClamped("2024-01-31", 1), "2024-02-29");
  assert.equal(addMonthsClampedISO("2024-03-31", -1, 31), "2024-02-29");
  assert.equal(enRango("2026-01-01", "2026-01-01", "2026-01-31"), true);
  assert.equal(enRango("2026-02-01", "2026-01-01", "2026-01-31"), false);
  assert.equal(formatearCOP(1234567.5), "$1.234.568");
  assert.equal(formatearCOP(-1200), "-$1.200");
  assert.equal(formatearCOP(Number.NaN), "$0");
  assert.equal(formatearFechaCorto("2024-02-29"), "29 feb 2024");
  assert.equal(formatearRangoEtiqueta("2024-02-28", "2024-03-01"), "28 feb al 1 mar 2024");
  assert.match(formatearHoySubtitle("2024-02-29"), /^Jueves, 29 de febrero · Resumen$/);
  assert.equal(normalizarTextoClave("  María   "), "maria");
  assert.equal(csvCell("=1+1"), "\"'=1+1\"");
  assert.equal(csvCell("línea,\n\"dos\""), "\"línea,\n\"\"dos\"\"\"");
});

test("configuración de períodos guarda ajustes por opción y restaura el modo elegido", () => {
  const configuracion = {
    opcion: "7d",
    fechaReferencia: "2026-01-07",
    modoPeriodo: "anclado",
    intervalo: 2,
    fechaAncla: "2026-01-05",
    customStart: null,
    customEnd: null,
    ajustesPorPeriodo: {}
  };
  guardarAjustePeriodo(configuracion);
  assert.equal(seleccionarOpcionPeriodo(configuracion, "1m"), true);
  assert.equal(configuracion.modoPeriodo, "calendario");
  assert.equal(seleccionarOpcionPeriodo(configuracion, "7d"), true);
  assert.equal(configuracion.intervalo, 2);
  assert.equal(configuracion.fechaAncla, "2026-01-05");
  assert.equal(seleccionarOpcionPeriodo(configuracion, "invalid"), false);
  assert.equal(mismosAjustesPorPeriodo(configuracion.ajustesPorPeriodo, {
    "7d": {
      modoPeriodo: "anclado",
      intervalo: 2,
      fechaAncla: "2026-01-05",
      customStart: null,
      customEnd: null
    },
    "1m": {
      modoPeriodo: "calendario",
      intervalo: 1,
      fechaAncla: null,
      customStart: null,
      customEnd: null
    }
  }), true);
  assert.deepEqual(obtenerRangoCalendarioPersonalizado({ opcion: "1m" }, "2024-02-29"), {
    start: "2024-02-01",
    end: "2024-02-29"
  });

  const rangeConfig = {
    opcion: "1m",
    modoPeriodo: "rango",
    customStart: "2026-01-01",
    customEnd: "2026-01-31",
    fechaReferencia: "2026-01-01",
    ajustesPorPeriodo: {}
  };
  moverPeriodoConfigurado(rangeConfig, rangeConfig, {
    prevStart: "2025-12-01",
    prevEnd: "2025-12-31",
    nextStart: "2026-02-01",
    nextEnd: "2026-02-28"
  }, "next", "2026-01-15");
  assert.equal(rangeConfig.customStart, "2026-02-01");
  assert.equal(rangeConfig.fechaReferencia, "2026-02-01");
  moverPeriodoConfigurado(rangeConfig, rangeConfig, {
    prevStart: "2026-01-01",
    prevEnd: "2026-01-31"
  }, "today", "2026-04-10");
  assert.equal(rangeConfig.customStart, "2026-04-10");
  assert.equal(rangeConfig.customEnd, "2026-05-07");
});

test("contexto financiero bloquea personalización hasta registrar y cerrar movimientos", () => {
  const state = construirLimpioEstado("2026-03-20");
  const config = state.config.selectorGlobal;
  config.fechaReferencia = "2026-03-20";
  const context = obtenerContextoPeriodo(state);
  assert.deepEqual(context, crearContextoPeriodo(config, resolverPeriodoRango(config, "2026-03-20")));
  const lockId = bloquearPersonalizacionPeriodo(state, config);
  assert.equal(lockId, "period_2026-03-01_2026-03-31");
  assert.equal(createFinancialPeriodId("2026-03-01", "2026-03-31"), lockId);
  assert.deepEqual(obtenerPeriodoBloqueadoPersonalizacion(state), {
    id: lockId,
    inicio: "2026-03-01",
    fin: "2026-03-31"
  });
  assert.match(obtenerBloqueoPersonalizacionPeriodo(state, context), /no se puede cerrar/);

  state.cobros.push({ id: "p1", periodoId: lockId, fecha: "2026-03-20", monto: 1000 });
  assert.match(obtenerBloqueoPersonalizacionPeriodo(state, context), /selecciona el mismo período.*y ciérralo/);
  assert.equal(asegurarPeriodoAbierto(state, context).estado, "abierto");
  state.periodosFinancieros[0].estado = "cerrado";
  assert.equal(asegurarPeriodoAbierto(state, context), null);
  assert.equal(desbloquearPersonalizacionPeriodo(state, lockId), true);
  assert.equal(desbloquearPersonalizacionPeriodo(state, lockId), false);

  state.config.periodCustomizationLock = lockId;
  state.periodosFinancieros[0].estado = "cerrado";
  assert.equal(avanzarPeriodoCerradoSeleccionado(state), true);
  assert.equal(state.config.periodCustomizationLock, null);
  assert.equal(state.config.selectorGlobal.fechaReferencia, "2026-04-01");
});

test("almacenamiento de navegador usa persistencia local o fallback en memoria", () => {
  const memory = crearMemoriaAlmacenamiento();
  assert.equal(memory.getItem("missing"), null);
  memory.setItem("count", 4);
  assert.equal(memory.getItem("count"), "4");

  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  try {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("blocked by privacy settings");
      }
    });
    const fallback = obtenerNavegadorAlmacenamiento();
    fallback.setItem("safe", "yes");
    assert.equal(fallback.getItem("safe"), "yes");
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete globalThis.localStorage;
  }
});

test("plantillas renderizan listas, secciones, escape y reportan errores de contrato", () => {
  registrarPrecompilado({
    "qa-core-template": "<h1>{{title}}</h1>{{#rows}}<p>{{name}}</p>{{/rows}}{{^rows}}<em>vacío</em>{{/rows}} {{{trusted}}}",
    "qa-core-broken": "{{#items}}x{{/other}}"
  });
  assert.equal(representarPlantilla("qa-core-template", {
    title: "<unsafe>",
    rows: [{ name: "A & B" }, { name: "C" }],
    trusted: "<b>raw</b>"
  }), "<h1>&lt;unsafe&gt;</h1><p>A &amp; B</p><p>C</p> <b>raw</b>");
  assert.match(representarPlantilla("qa-core-template", { title: "empty", rows: [] }), /<em>vacío<\/em>/);
  assert.equal(escapeHtml(`'\"<&>`), "&#39;&quot;&lt;&amp;&gt;");
  assert.equal(extractPlantilla("<template id=\"qa\">body</template>", "qa"), "body");
  assert.throws(() => extractPlantilla("<template id=\"other\">body</template>", "qa"), /missing/);
  assert.throws(() => representarPlantilla("qa-core-broken", { items: true }), /Unexpected template closing tag/);
  assert.throws(() => representarPlantilla("qa-core-absent"), /has not been loaded/);
});

test("router SPA normaliza rutas, navega, restaura historial y libera listener", () => {
  const events = new Map();
  const visited = [];
  const location = { pathname: "/not-a-route" };
  const windowObject = {
    location,
    history: {
      replaceState(_state, _title, path) {
        location.pathname = path;
      },
      pushState(_state, _title, path) {
        location.pathname = path;
      }
    },
    addEventListener(name, callback) {
      events.set(name, callback);
    },
    removeEventListener(name, callback) {
      if (events.get(name) === callback) events.delete(name);
    }
  };
  const router = crearRouter({
    windowObject,
    onNavigate: (route) => visited.push(route)
  });
  assert.equal(location.pathname, "/resumen");
  assert.equal(router.getCurrentTab(), "hoy");
  router.navigate("agenda", "services");
  assert.equal(location.pathname, "/agenda");
  assert.deepEqual(visited.at(-1), { tab: "agenda", sub: "services" });
  router.navigate("unknown");
  assert.equal(location.pathname, "/resumen");

  location.pathname = "/historial";
  events.get("popstate")();
  assert.equal(router.getCurrentTab(), "historial");
  assert.deepEqual(visited.at(-1), { tab: "historial", sub: undefined });
  router.destroy();
  assert.equal(events.has("popstate"), false);
});

test("migraciones normalizan datos antiguos, asignaciones y respaldos", () => {
  const legacy = construirLimpioEstado("2026-01-01");
  legacy.gastos = [{ id: "legacy" }];
  legacy.categoriasGastos.push({ id: "cat_gas_old", nombre: "Servicios", frecuencia: "bad", tipo: "bad" });
  legacy.servicios = [{ id: "srv_legacy", nombre: "Sesión", valor: 50000, duracionMin: 45 }];
  legacy.pacientes.push({ id: "pac_legacy", nombre: "Paciente", tarifa: 50000 });
  legacy.citas.push({ id: "cit_legacy", pacienteId: "pac_legacy", servicioId: "srv_legacy" });
  legacy.cobros = [
    {
      id: "pay_bundle",
      monto: 10000,
      asignaciones: [
        { citaId: "cit_legacy", monto: 6000 },
        { citaId: "cit_other", monto: 4000 }
      ]
    },
    {
      id: "refund_bundle",
      monto: -1000,
      esDevolucion: true,
      cobroOrigenId: "pay_bundle",
      asignaciones: [{ citaId: "cit_other", monto: -1000 }]
    }
  ];
  legacy.config.periodicidades.gastos.nombre = "Viajes";
  legacy.config.selectorGlobal.modalidad = "legacy";
  const normalized = normalizarEstado(legacy, "2026-04-01");
  assert.equal(normalized.state.meta.hoyISO, "2026-04-01");
  assert.equal("gastos" in normalized.state, false);
  assert.deepEqual(normalized.state.pacientes[0].servicioIds, ["srv_legacy"]);
  assert.deepEqual(normalized.state.citas[0].servicioIds, ["srv_legacy"]);
  assert.equal("tarifa" in normalized.state.pacientes[0], false);
  assert.equal(normalized.state.config.periodicidades.gastos.nombre, "Gastos");
  assert.equal(normalized.state.config.selectorGlobal.modoPeriodo, "calendario");
  assert.equal(normalized.state.cobros.length, 3);
  assert.equal(normalized.state.cobros[1].id, "pay_bundle_individual_2");
  assert.equal(normalized.state.cobros[2].cobroOrigenId, "pay_bundle_individual_2");
  assert.equal(normalized.state.categoriasGastos[0].frecuencia, "Ocasional");
  assert.equal(normalized.categoriesChanged, true);

  const clean = construirLimpioEstado("2026-01-01");
  assert.equal(esEstadoEfectivamenteVacio(clean), true);
  clean.auditoria.push({ id: "audit1" });
  assert.equal(esEstadoEfectivamenteVacio(clean), false);
  const backup = construirLimpioEstado("2026-01-01");
  assert.deepEqual(validarRespaldo(backup, "2026-02-01").meta.hoyISO, "2026-02-01");
  assert.throws(() => validarRespaldo({ pacientes: [] }), /servicios/);
  assert.throws(() => validarRespaldo([]), /objeto JSON válido/);
});
