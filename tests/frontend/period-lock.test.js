import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bloquearPersonalizacionPeriodo, desbloquearPersonalizacionPeriodo } from "../../frontend/src/core/financial-periods.js";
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

test("period personalization lock is released only by closing its matching period", () => {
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
  for (const html of [resumen, agenda]) {
    assert.doesNotMatch(html, /Personalización pausada hasta cerrar el período/);
  }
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
  const apply = { addEventListener() {} };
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

  vincularConfiguracionPeriodo(container, {
    opcion: "7d",
    fechaReferencia: "2026-12-10",
    modoPeriodo: "calendario"
  }, {
    guardar() {},
    representar() {}
  });

  mode.value = "rango";
  listeners.get("mode-change")();
  assert.equal(start.value, "2026-12-07");
  assert.equal(end.value, "2026-12-13");
  assert.equal(start.max, "2026-12-13");
  assert.equal(end.min, "2026-12-07");

  start.value = "2026-12-20";
  listeners.get("start-input")();
  assert.notEqual(start.validationMessage, "");
  end.value = "2026-12-20";
  listeners.get("end-input")();
  assert.equal(start.validationMessage, "");
  assert.equal(end.validationMessage, "");

  mode.value = "anclado";
  listeners.get("mode-change")();
  assert.equal(start.max, "");
  assert.equal(end.min, "");
  assert.equal(start.validationMessage, "");
  assert.equal(end.validationMessage, "");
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
