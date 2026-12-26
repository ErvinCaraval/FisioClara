import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  avanzarPeriodoCerradoSeleccionado,
  bloquearPersonalizacionPeriodo,
  desbloquearPersonalizacionPeriodo,
  obtenerBloqueoPersonalizacionPeriodo,
  puedeRestaurarPersonalizacionPeriodo,
  restaurarPersonalizacionPeriodo
} from "../../frontend/src/core/financial-periods.js";
import {
  representarPersonalizacionPeriodo,
  vincularConfiguracionPeriodo
} from "../../frontend/src/core/period-config.js";
import { normalizarEstado } from "../../frontend/src/core/migrations.js";
import { crearAgendaModelo } from "../../frontend/src/presenters/agenda.js";
import { crearMoneyModelo } from "../../frontend/src/presenters/money.js";
import { crearResumenModelo } from "../../frontend/src/presenters/summary.js";
import { representarAgendaVista } from "../../frontend/src/views/agenda.js";
import { representarMoneyVista } from "../../frontend/src/views/money.js";
import { representarResumenVista } from "../../frontend/src/views/summary.js";
import { cargarTemplates } from "../../frontend/src/core/templates.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../frontend");
globalThis.document = { baseURI: "http://localhost/" };
globalThis.fetch = async (url) => {
  const parsedUrl = new URL(url);
  if (parsedUrl.pathname === "/templates/modals/manifest.json") {
    const manifestPath = path.join(ROOT, "templates/modals/manifest.json");
    const content = await fs.readFile(manifestPath, "utf8");
    return { ok: true, status: 200, json: async () => JSON.parse(content) };
  }
  const [, group, relativePath] = parsedUrl.pathname.match(/^\/templates\/(views|modals|icons)\/(.+)$/) || [];
  const filePath = path.join(ROOT, "templates", group || "views", relativePath || "");
  const content = await fs.readFile(filePath, "utf8");
  return { ok: true, status: 200, text: async () => content };
};

test.before(async () => {
  await cargarTemplates();
});

test("period personalization lock is released only for its matching period", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-16");
  const configuracion = estado.config.selectorGlobal;
  configuracion.modoPeriodo = "rango";
  configuracion.customStart = "2026-12-10";
  configuracion.customEnd = "2027-01-10";
  configuracion.fechaReferencia = configuracion.customStart;

  const periodoBloqueado = bloquearPersonalizacionPeriodo(estado, configuracion);
  assert.equal(periodoBloqueado, "period_2026-12-10_2027-01-10");
  assert.equal(estado.config.periodCustomizationLock, periodoBloqueado);
  assert.equal(desbloquearPersonalizacionPeriodo(estado, "period_2026-12-11_2027-01-11"), false);
  assert.equal(estado.config.periodCustomizationLock, periodoBloqueado);
  assert.equal(desbloquearPersonalizacionPeriodo(estado, periodoBloqueado), true);
  assert.equal(estado.config.periodCustomizationLock, null);
});

test("an empty locked period explains that income or expense is required before closure", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-16");
  estado.config.periodCustomizationLock = "period_2026-12-10_2027-01-10";

  assert.match(
    obtenerBloqueoPersonalizacionPeriodo(estado, { id: estado.config.periodCustomizationLock }),
    /no se puede cerrar porque no tiene ingresos ni gastos/
  );
});

test("an empty custom period can restore its previous selector without clearing movement data", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-16");
  const configuracionAnterior = structuredClone(estado.config.selectorGlobal);
  const configuracion = estado.config.selectorGlobal;
  Object.assign(configuracion, {
    modoPeriodo: "rango",
    customStart: "2026-12-10",
    customEnd: "2027-01-10",
    fechaReferencia: "2026-12-10"
  });
  estado.config.periodCustomizationLock = "period_2026-12-10_2027-01-10";
  estado.config.periodCustomizationPrevious = configuracionAnterior;
  const contexto = {
    id: estado.config.periodCustomizationLock,
    inicio: "2026-12-10",
    fin: "2027-01-10"
  };

  assert.equal(puedeRestaurarPersonalizacionPeriodo(estado, contexto), true);
  assert.equal(restaurarPersonalizacionPeriodo(estado, contexto), true);
  assert.deepEqual(estado.config.selectorGlobal, configuracionAnterior);
  assert.equal(estado.config.periodCustomizationLock, null);
  assert.equal(estado.config.periodCustomizationPrevious, null);
});

test("a custom period with movements or a closed record cannot be restored", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-16");
  const contexto = {
    id: "period_2026-12-10_2027-01-10",
    inicio: "2026-12-10",
    fin: "2027-01-10"
  };
  estado.config.periodCustomizationLock = contexto.id;
  estado.config.periodCustomizationPrevious = structuredClone(estado.config.selectorGlobal);
  estado.cobros.push({
    id: "cobro_personalizacion",
    fecha: "2026-12-15",
    monto: 1000
  });
  assert.equal(puedeRestaurarPersonalizacionPeriodo(estado, contexto), false);
  assert.equal(restaurarPersonalizacionPeriodo(estado, contexto), false);
  estado.cobros = [];
  estado.periodosFinancieros.push({ id: contexto.id, estado: "cerrado" });
  assert.equal(puedeRestaurarPersonalizacionPeriodo(estado, contexto), false);
});

test("locked period customization is placed in the global Summary period controls", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-16");
  const resumenInicial = representarResumenVista(crearResumenModelo(estado));
  const botonRestaurarInicial = resumenInicial.match(/<button[^>]*data-period-restore[^>]*>/)?.[0];
  assert.ok(botonRestaurarInicial);
  assert.match(botonRestaurarInicial, /\sdisabled(?:\s|>)/);
  assert.match(resumenInicial, /Podrás volver a las fechas anteriores mientras el período siga vacío y abierto/);

  estado.config.periodCustomizationLock = "period_2026-12-01_2026-12-31";

  const resumen = representarResumenVista(crearResumenModelo(estado));
  const botonRestaurarDisponible = resumen.match(/<button[^>]*data-period-restore[^>]*>/)?.[0];
  const agendaModelo = crearAgendaModelo(estado, {
    tab: "citas",
    viewMode: "1m",
    selectedDate: "2026-12-16"
  });
  const agenda = representarAgendaVista(agendaModelo);

  assert.equal([...resumen.matchAll(/data-period-customize/g)].length, 1);
  assert.ok(resumen.indexOf("data-period-customize") > resumen.indexOf("summary-period-customization"));
  assert.match(resumen, /data-period-customize[^>]*disabled/);
  assert.match(resumen, /data-period-restore/);
  assert.ok(botonRestaurarDisponible);
  assert.doesNotMatch(botonRestaurarDisponible, /\sdisabled(?:\s|>)/);
  assert.ok(resumen.indexOf("data-period-customize") < resumen.indexOf("data-period-restore"));
  assert.ok(resumen.indexOf("data-period-restore") < resumen.indexOf("period-customize-status"));
  assert.doesNotMatch(agenda, /data-period-customize/);
  for (const tab of ["ingresos", "gastos", "apartados", "resumen"]) {
    const dinero = representarMoneyVista(crearMoneyModelo(estado, {
      tab,
      periodSource: "global",
      expenseFrequency: "Todos"
    }));
    const customizationCount = [...dinero.matchAll(/data-period-customize/g)].length;
    assert.equal(customizationCount, 0, `Money ${tab} should not render global period settings`);
  }
  assert.doesNotMatch(resumen, /period-customize-lock|Para reactivar la personalización/);
  assert.doesNotMatch(agenda, /Personalización pausada/);

  estado.cobros.push({
    id: "cobro_período_bloqueado",
    fecha: "2026-12-16",
    monto: 1000
  });
  const resumenConMovimientos = representarResumenVista(crearResumenModelo(estado));
  const botonRestaurarBloqueado =
    resumenConMovimientos.match(/<button[^>]*data-period-restore[^>]*>/)?.[0];
  assert.ok(botonRestaurarBloqueado);
  assert.match(botonRestaurarBloqueado, /\sdisabled(?:\s|>)/);
  assert.match(resumenConMovimientos, /no está disponible porque el período ya tiene movimientos o está cerrado/);
});

test("projections prevent closing a range that overlaps an existing closed period", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-20");
  estado.config.selectorGlobal.opcion = "1d";
  estado.config.selectorGlobal.fechaReferencia = "2026-12-20";
  estado.periodosFinancieros.push({
    id: "period_2026-12-01_2026-12-31",
    inicio: "2026-12-01",
    fin: "2026-12-31",
    estado: "cerrado"
  });
  estado.cobros.push({
    id: "cobro_dia",
    fecha: "2026-12-20",
    monto: 25000
  });

  const modelo = crearMoneyModelo(estado, {
    tab: "resumen",
    periodSource: "global",
    expenseFrequency: "Todos"
  });
  const vista = representarMoneyVista(modelo);

  assert.equal(modelo.periodOverlap.id, "period_2026-12-01_2026-12-31");
  assert.match(vista, /data-close-financial-period[^>]*disabled/);
  assert.match(vista, /Se cruza con un período cerrado/);
});

test("a stale customization lock clears after its matching period is already closed", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-16");
  const configuracion = estado.config.selectorGlobal;
  Object.assign(configuracion, {
    modoPeriodo: "rango",
    customStart: "2026-12-10",
    customEnd: "2027-01-10",
    fechaReferencia: "2026-12-10"
  });
  const periodoId = "period_2026-12-10_2027-01-10";
  estado.config.periodCustomizationLock = periodoId;
  estado.periodosFinancieros.push({ id: periodoId, estado: "cerrado" });

  assert.equal(avanzarPeriodoCerradoSeleccionado(estado), true);
  assert.equal(estado.config.periodCustomizationLock, null);
  assert.equal(configuracion.customStart, "2027-01-11");
  assert.equal(configuracion.customEnd, "2027-02-11");
  assert.equal(
    obtenerBloqueoPersonalizacionPeriodo(estado, { id: "period_2027-01-11_2027-02-11" }),
    ""
  );
});

test("clearing a stale lock is reported even when the selector is on another period", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-16");
  estado.config.periodCustomizationLock = "period_2026-11-01_2026-11-30";
  estado.periodosFinancieros.push({
    id: "period_2026-11-01_2026-11-30",
    estado: "cerrado"
  });

  assert.equal(avanzarPeriodoCerradoSeleccionado(estado), true);
  assert.equal(estado.config.periodCustomizationLock, null);
  assert.equal(estado.config.selectorGlobal.fechaReferencia, "2026-12-16");
});

test("render-time closed-period cleanup preserves a manually selected closed period", () => {
  const { state: estado } = normalizarEstado({}, "2027-03-03");
  const configuracion = estado.config.selectorGlobal;
  Object.assign(configuracion, {
    modoPeriodo: "rango",
    customStart: "2027-02-02",
    customEnd: "2027-03-02",
    fechaReferencia: "2027-02-02"
  });
  estado.config.periodCustomizationLock = "period_2026-11-01_2026-11-30";
  estado.periodosFinancieros.push(
    {
      id: "period_2026-11-01_2026-11-30",
      estado: "cerrado"
    },
    {
      id: "period_2027-02-02_2027-03-02",
      estado: "cerrado"
    }
  );

  assert.equal(avanzarPeriodoCerradoSeleccionado(estado, { advance: false }), true);
  assert.equal(estado.config.periodCustomizationLock, null);
  assert.equal(configuracion.customStart, "2027-02-02");
  assert.equal(configuracion.customEnd, "2027-03-02");
  assert.equal(configuracion.fechaReferencia, "2027-02-02");
});

test("period customization handler refuses to open while the lock is active", () => {
  const listeners = new Map();
  let modalOpens = 0;
  const trigger = {
    disabled: false,
    addEventListener: (event, callback) => listeners.set(`trigger-${event}`, callback),
    setAttribute() {}
  };
  const panel = {
    open: false,
    showModal: () => { modalOpens += 1; },
    addEventListener() {}
  };
  const modo = { value: "calendario", addEventListener() {} };
  const rangeStart = { hidden: false };
  const rangeEnd = { hidden: false };
  const guardar = { addEventListener: (event, callback) => listeners.set(`save-${event}`, callback) };
  const elementos = new Map([
    ["[data-period-customize]", trigger],
    ["[data-period-config-panel]", panel],
    ["[data-period-mode]", modo],
    ["[data-period-anchored-fields]", rangeStart],
    ["[data-period-range-fields]", rangeEnd],
    ["[data-period-apply]", guardar]
  ]);
  const container = {
    querySelector: (selector) => elementos.get(selector) || null,
    querySelectorAll: () => []
  };

  vincularConfiguracionPeriodo(container, {}, {
    locked: true,
    guardar() {},
    representar() {}
  });
  listeners.get("trigger-click")();

  assert.equal(trigger.disabled, true);
  assert.equal(modalOpens, 0);
});

test("exact-range fields adjust the paired date to the selected cadence", () => {
  const listeners = new Map();
  const makeInput = (name, value = "") => ({
    value,
    min: "",
    max: "",
    hidden: false,
    addEventListener: (event, callback) => listeners.set(`${name}-${event}`, callback),
    setCustomValidity(message) {
      this.validationMessage = message;
    }
  });
  const trigger = { addEventListener() {}, setAttribute() {} };
  const panel = { open: false, addEventListener() {} };
  const mode = {
    value: "calendario",
    addEventListener: (event, callback) => listeners.set(`mode-${event}`, callback)
  };
  const anchoredFields = { hidden: true };
  const rangeFields = { hidden: true };
  const start = makeInput("start");
  const end = makeInput("end");
  const apply = {
    addEventListener: (event, callback) => listeners.set(`apply-${event}`, callback)
  };
  const elements = new Map([
    ["[data-period-customize]", trigger],
    ["[data-period-config-panel]", panel],
    ["[data-period-mode]", mode],
    ["[data-period-anchored-fields]", anchoredFields],
    ["[data-period-range-fields]", rangeFields],
    ["[data-period-start]", start],
    ["[data-period-end]", end],
    ["[data-period-apply]", apply]
  ]);
  const container = {
    querySelector: (selector) => elements.get(selector) || null,
    querySelectorAll: () => []
  };

  const configuracion = {
    opcion: "7d",
    fechaReferencia: "2026-12-10",
    modoPeriodo: "calendario"
  };
  let configuracionPrevia;
  vincularConfiguracionPeriodo(container, configuracion, {
    guardar() {},
    representar() {},
    onApply: ({ previousConfiguration }) => {
      configuracionPrevia = previousConfiguration;
    }
  });

  mode.value = "rango";
  listeners.get("mode-change")();
  assert.equal(start.value, "2026-12-07");
  assert.equal(end.value, "2026-12-13");
  assert.equal(start.max, "");
  assert.equal(end.min, "");

  start.value = "2026-12-15";
  listeners.get("start-input")();
  assert.equal(start.value, "2026-12-15");
  assert.equal(end.value, "2026-12-21");
  assert.equal(start.max, "");
  assert.equal(end.min, "");

  end.value = "2027-01-05";
  listeners.get("end-input")();
  assert.equal(start.value, "2026-12-30");
  assert.equal(end.value, "2027-01-05");
  assert.equal(start.validationMessage, "");
  assert.equal(end.validationMessage, "");

  end.value = "2026-12-14";
  listeners.get("end-input")();
  assert.equal(start.value, "2026-12-08");
  assert.equal(start.validationMessage, "");
  assert.equal(end.validationMessage, "");

  mode.value = "anclado";
  listeners.get("mode-change")();
  assert.equal(start.max, "");
  assert.equal(end.min, "");
  assert.equal(start.validationMessage, "");
  assert.equal(end.validationMessage, "");

  mode.value = "rango";
  listeners.get("mode-change")();
  end.value = "2027-01-05";
  listeners.get("end-input")();
  listeners.get("apply-click")();
  assert.equal(configuracion.modoPeriodo, "rango");
  assert.equal(configuracion.customStart, "2026-12-30");
  assert.equal(configuracion.customEnd, "2027-01-05");
  assert.equal(configuracion.fechaAncla, "2027-01-06");
  assert.equal(configuracionPrevia.modoPeriodo, "calendario");
});

test("rendered exact-range dates use the active calendar cadence and preserve saved custom bounds", () => {
  const expected = [
    ["1d", "2026-12-10", "2026-12-10"],
    ["7d", "2026-12-07", "2026-12-13"],
    ["15d", "2026-12-01", "2026-12-15"],
    ["1m", "2026-12-01", "2026-12-31"],
    ["3m", "2026-10-01", "2026-12-31"],
    ["6m", "2026-07-01", "2026-12-31"],
    ["1y", "2026-01-01", "2026-12-31"]
  ];

  for (const [opcion, inicio, fin] of expected) {
    const html = representarPersonalizacionPeriodo({
      opcion,
      modoPeriodo: "rango",
      fechaReferencia: "2026-12-10"
    });
    assert.match(html, new RegExp(`data-period-start value="${inicio}"`));
    assert.match(html, new RegExp(`data-period-end value="${fin}"`));
  }

  const rangoGuardado = representarPersonalizacionPeriodo({
    opcion: "1m",
    modoPeriodo: "rango",
    fechaReferencia: "2026-12-10",
    customStart: "2026-12-10",
    customEnd: "2027-01-10"
  });
  assert.match(rangoGuardado, /data-period-start value="2026-12-10"/);
  assert.match(rangoGuardado, /data-period-end value="2027-01-10"/);
});

test("anchored cycle defaults to today's editable reference date and preserves a saved anchor", () => {
  const referenciaHoy = "2026-12-23";
  const htmlHoy = representarPersonalizacionPeriodo(
    { opcion: "1m", modoPeriodo: "calendario" },
    { referenceISO: referenciaHoy }
  );
  assert.match(htmlHoy, new RegExp(`data-period-anchor value="${referenciaHoy}"`));

  const fechaAnclaGuardada = "2026-12-10";
  const htmlGuardado = representarPersonalizacionPeriodo({
    opcion: "1m",
    modoPeriodo: "anclado",
    fechaAncla: fechaAnclaGuardada
  }, { referenceISO: referenciaHoy });
  assert.match(htmlGuardado, new RegExp(`data-period-anchor value="${fechaAnclaGuardada}"`));
});
