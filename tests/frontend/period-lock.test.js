import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  avanzarPeriodoCerradoSeleccionado,
  bloquearPersonalizacionPeriodo,
  desbloquearPersonalizacionPeriodo,
  obtenerBloqueoPersonalizacionPeriodo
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
    /no se puede cerrar.*registrar al menos un ingreso o un gasto/
  );
});

test("locked period customization is placed in the global Summary period controls", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-16");
  estado.config.periodCustomizationLock = "period_2026-12-01_2026-12-31";

  const resumen = representarResumenVista(crearResumenModelo(estado));
  const agendaModelo = crearAgendaModelo(estado, {
    tab: "citas",
    viewMode: "1m",
    selectedDate: "2026-12-16"
  });
  const agenda = representarAgendaVista(agendaModelo);

  assert.equal([...resumen.matchAll(/data-period-customize/g)].length, 1);
  assert.ok(resumen.indexOf("data-period-customize") > resumen.indexOf("summary-period-customization"));
  assert.match(resumen, /data-period-customize[^>]*disabled/);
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

test("exact-range fields initialize from the selected cadence and clear constraints when mode changes", () => {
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
  vincularConfiguracionPeriodo(container, configuracion, {
    guardar() {},
    representar() {}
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

  end.value = "2026-12-08";
  listeners.get("end-input")();
  assert.equal(start.value, "2026-12-02");
  assert.equal(end.value, "2026-12-08");
  assert.equal(start.validationMessage, "");
  assert.equal(end.validationMessage, "");

  mode.value = "anclado";
  listeners.get("mode-change")();
  assert.equal(start.max, "");
  assert.equal(end.min, "");
  assert.equal(start.validationMessage, "");
  assert.equal(end.validationMessage, "");

  const allCadences = [
    ["1d", "2026-06-03", "2026-06-03", "2026-06-03", "2026-06-04", "2026-06-04", "2026-06-04"],
    ["7d", "2026-06-03", "2026-06-03", "2026-06-09", "2026-06-10", "2026-06-04", "2026-06-10"],
    ["15d", "2026-06-03", "2026-06-03", "2026-06-17", "2026-06-20", "2026-06-06", "2026-06-20"],
    ["1m", "2026-06-03", "2026-06-03", "2026-07-02", "2026-06-20", "2026-05-21", "2026-06-20"],
    ["3m", "2026-06-03", "2026-06-03", "2026-09-02", "2026-06-20", "2026-03-21", "2026-06-20"],
    ["6m", "2026-06-03", "2026-06-03", "2026-12-02", "2026-06-20", "2025-12-21", "2026-06-20"],
    ["6m", "2027-01-05", "2027-01-05", "2027-07-04", "2027-07-04", "2027-01-05", "2027-07-04"],
    ["1y", "2026-06-03", "2026-06-03", "2027-06-02", "2026-06-20", "2025-06-21", "2026-06-20"],
    ["1y", "2026-06-01", "2026-06-01", "2027-05-31", "2027-06-01", "2026-06-02", "2027-06-01"]
  ];
  mode.value = "rango";
  listeners.get("mode-change")();
  for (const [opcion, inicio, inicioDesde, finDesde, fin, inicioHasta, finHasta] of allCadences) {
    configuracion.opcion = opcion;
    start.value = inicio;
    listeners.get("start-input")();
    assert.equal(start.value, inicioDesde, `start for ${opcion} after changing start`);
    assert.equal(end.value, finDesde, `end for ${opcion} after changing start`);
    end.value = fin;
    listeners.get("end-input")();
    assert.equal(start.value, inicioHasta, `start for ${opcion} after changing end`);
    assert.equal(end.value, finHasta, `end for ${opcion} after changing end`);
  }

  const boundaryCases = [
    ["1d", "2026-12-31", "2026-12-31", "2026-12-31", "2027-01-01", "2027-01-01", "2027-01-01"],
    ["7d", "2026-12-31", "2026-12-31", "2027-01-06", "2027-01-01", "2026-12-26", "2027-01-01"],
    ["15d", "2026-12-31", "2026-12-31", "2027-01-14", "2027-01-01", "2026-12-18", "2027-01-01"],
    ["1m", "2024-01-31", "2024-01-31", "2024-02-28", "2024-02-29", "2024-02-01", "2024-02-29"],
    ["3m", "2026-12-31", "2026-12-31", "2027-03-30", "2027-01-01", "2026-10-02", "2027-01-01"],
    ["6m", "2026-12-31", "2026-12-31", "2027-06-29", "2027-01-01", "2026-07-02", "2027-01-01"],
    ["1y", "2026-12-31", "2026-12-31", "2027-12-30", "2027-01-01", "2026-01-02", "2027-01-01"]
  ];
  for (const [opcion, inicio, inicioDesde, finDesde, fin, inicioHasta, finHasta] of boundaryCases) {
    configuracion.opcion = opcion;
    start.value = inicio;
    listeners.get("start-change")();
    assert.equal(start.value, inicioDesde, `boundary start for ${opcion}`);
    assert.equal(end.value, finDesde, `boundary end for ${opcion}`);
    end.value = fin;
    listeners.get("end-change")();
    assert.equal(start.value, inicioHasta, `boundary start from end for ${opcion}`);
    assert.equal(end.value, finHasta, `boundary end from end for ${opcion}`);
  }

  configuracion.opcion = "1m";
  mode.value = "rango";
  listeners.get("mode-change")();
  end.value = "2024-03-30";
  listeners.get("end-input")();
  assert.equal(start.value, "2024-02-29");
  listeners.get("apply-click")();
  assert.equal(configuracion.fechaAncla, "2024-03-31");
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
