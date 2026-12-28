import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import test from "node:test";
import { CHECKLIST } from "../../frontend/src/onboarding/config/checklist.js";
import {
  HELP_MODAL_CONTEXTS,
  HELP_VIEWS
} from "../../frontend/src/onboarding/config/help-catalog.js";
import {
  getHelpSelector,
  resolverContextoAyuda
} from "../../frontend/src/onboarding/core/help-context.js";
import {
  encontrarElementoVisible,
  esperarElemento
} from "../../frontend/src/onboarding/core/target-resolver.js";
import { obtenerTours } from "../../frontend/src/onboarding/config/tours.js";

const toursOriginales = [
  "configurar-diezmo",
  "resumen",
  "primer-periodo",
  "periodo-personalizado",
  "agenda-citas",
  "agenda-personas",
  "agenda-servicios",
  "dinero-ingresos",
  "dinero-gastos",
  "dinero-registrar-gasto",
  "dinero-apartados",
  "dinero-resumen",
  "dinero-proyecciones",
  "historial",
  "integrar-google-calendar"
];

const toursNuevos = [
  "periodo-dialogo",
  "agenda-editar-citas",
  "agenda-editar-personas",
  "agenda-editar-servicios",
  "dinero-cobros-devoluciones",
  "dinero-programar-gastos",
  "dinero-editar-gastos",
  "dinero-aportes",
  "cierre-historial-seguro",
  "cuenta-respaldo-seguro"
];

async function leerFuentesDeInterfaz(directorio, excluirOnboarding = false) {
  const entradas = await readdir(directorio, { withFileTypes: true });
  const archivos = await Promise.all(entradas.map(async (entrada) => {
    const ruta = join(directorio, entrada.name);
    if (entrada.isDirectory()) {
      if (excluirOnboarding && entrada.name === "onboarding") return [];
      return leerFuentesDeInterfaz(ruta, excluirOnboarding);
    }
    if (!/\.(?:html|js)$/.test(entrada.name)) return [];
    return [await readFile(ruta, "utf8")];
  }));
  return archivos.flat().join("\n");
}

function extraerSelectores(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(extraerSelectores);
  if (value && typeof value === "object") return Object.values(value).flatMap(extraerSelectores);
  return [];
}

test("los nuevos recorridos preservan los IDs existentes y los primeros pasos", () => {
  const tours = obtenerTours("usuario");
  const ids = new Set(tours.map(({ id }) => id));
  const checklistIds = CHECKLIST.map(({ tourId }) => tourId);

  assert.equal(tours.length, 25);
  assert.ok(toursOriginales.every((id) => ids.has(id)));
  assert.ok(toursNuevos.every((id) => ids.has(id)));
  const agendaIds = tours.filter(({ group }) => group === "Agenda").map(({ id }) => id);
  assert.ok(
    agendaIds.indexOf("agenda-citas") < agendaIds.indexOf("integrar-google-calendar") &&
      agendaIds.indexOf("integrar-google-calendar") < agendaIds.indexOf("agenda-personas"),
    "Google Calendar debe aparecer después de la guía de citas, como función opcional"
  );
  assert.deepEqual(checklistIds, [
    "periodo-personalizado",
    "agenda-servicios",
    "agenda-personas",
    "agenda-citas",
    "dinero-ingresos",
    "dinero-gastos",
    "dinero-registrar-gasto",
    "configurar-diezmo",
    "dinero-apartados",
    "primer-periodo"
  ]);
});

test("los recorridos condicionales tienen grupo y fallback seguro", () => {
  const tours = obtenerTours("usuario");
  const grupos = new Set(tours.map(({ group }) => group));

  assert.deepEqual([...grupos], [
    "Dinero",
    "Resumen y ajustes",
    "Períodos e historial",
    "Agenda",
    "Cuenta y seguridad"
  ]);

  for (const id of toursNuevos) {
    const tour = tours.find((item) => item.id === id);
    assert.ok(tour.steps.length > 0, `${id} debe tener pasos`);
    assert.ok(
      tour.steps.some((step) => step.example),
      `${id} debe funcionar sin datos de práctica`
    );
  }

  assert.equal(obtenerTours("admin").map(({ id }) => id).join(","), "administracion");
});

test("los recorridos no activan automáticamente controles de eliminación", () => {
  const controlesDeEliminacion = new Set([
    "#btnEliminarCita",
    "#btnDeletePac",
    "#btnDelSrv",
    "#btnDelCobro",
    "#btnDelAp"
  ]);
  const pasos = obtenerTours("usuario").flatMap(({ steps }) => steps);

  for (const step of pasos) {
    if (controlesDeEliminacion.has(step.selector)) {
      assert.equal(step.openSelector, undefined, `${step.selector} no debe activarse automáticamente`);
    }
  }
});

test("el catálogo cubre las vistas y solo referencia recorridos existentes", () => {
  const views = new Set(HELP_VIEWS.map(({ id }) => id));
  const expectedViews = [
    "resumen",
    "agenda.citas",
    "agenda.pacientes",
    "agenda.servicios",
    "dinero.ingresos",
    "dinero.gastos",
    "dinero.apartados",
    "dinero.analisis",
    "dinero.proyeccion",
    "historial",
    "administracion"
  ];
  const tours = new Set([
    ...obtenerTours("usuario"),
    ...obtenerTours("admin")
  ].map(({ id }) => id));

  assert.deepEqual([...views], expectedViews);
  const agendaTabs = HELP_VIEWS.find(({ id }) => id === "agenda.citas").elements[0];
  assert.equal(getHelpSelector(agendaTabs), ".agenda-tabs");
  assert.equal(getHelpSelector(agendaTabs, true), ".agenda-navigation-disclosure > summary");
  for (const context of [...HELP_VIEWS, ...HELP_MODAL_CONTEXTS]) {
    for (const tourId of context.tours || []) {
      assert.ok(tours.has(tourId), `${context.id} referencia un recorrido inexistente: ${tourId}`);
    }
    for (const element of context.elements || []) {
      assert.ok(getHelpSelector(element), `${context.id} contiene un elemento sin selector`);
      if (element.selectors && !Array.isArray(element.selectors)) {
        assert.ok(element.selectors.desktop, `${context.id} necesita selector de escritorio`);
        assert.ok(element.selectors.mobile, `${context.id} necesita selector móvil`);
      }
    }
  }
});

test("los selectores de ayuda mantienen anclas en las plantillas y vistas reales", async () => {
  const [templates, views, service] = await Promise.all([
    leerFuentesDeInterfaz(fileURLToPath(new URL("../../frontend/templates/", import.meta.url))),
    leerFuentesDeInterfaz(fileURLToPath(new URL("../../frontend/src/", import.meta.url)), true),
    readFile(new URL("../../frontend/src/onboarding/core/onboarding-service.js", import.meta.url), "utf8")
  ]);
  const source = `${templates}\n${views}\n${service}`;
  const contexts = [...HELP_VIEWS, ...HELP_MODAL_CONTEXTS];
  const tours = [...obtenerTours("usuario"), ...obtenerTours("admin")];
  const selectors = [
    ...contexts.flatMap((context) => [
      ...extraerSelectores(context.selectors),
      ...(context.elements || []).flatMap((element) =>
        extraerSelectores(element.selectors || element.selector)
      )
    ]),
    ...tours.flatMap((tour) =>
      tour.steps.flatMap((step) => [
        ...extraerSelectores(step.selectors || step.selector),
        ...extraerSelectores(step.openSelector)
      ])
    )
  ];

  for (const selector of selectors) {
    for (const id of selector.matchAll(/#([\w-]+)/g)) {
      assert.ok(
        new RegExp(`(?:id\\s*=\\s*["']${id[1]}["']|#${id[1]}|["']${id[1]}["'])`).test(source),
        `${selector} no aparece en la interfaz`
      );
    }
    for (const className of selector.matchAll(/\.([\w-]+)/g)) {
      assert.ok(source.includes(className[1]), `${selector} no aparece en la interfaz`);
    }
    for (const attribute of selector.matchAll(/\[([\w-]+)/g)) {
      assert.ok(source.includes(attribute[1]), `${selector} no aparece en la interfaz`);
    }
  }
});

test("el contexto de ayuda sigue la subsección, el estado de datos y el modal abierto", () => {
  const nav = { getAttribute: () => "dinero" };
  const tab = { getAttribute: () => "gastos" };
  const elementoVisible = {
    closest: () => null,
    getBoundingClientRect: () => ({ width: 10, height: 10 })
  };
  const modalAbierto = {
    classList: { contains: () => false },
    querySelector: (selector) => selector === "#modalSheet" ? modalInput : null
  };
  const modalCerrado = { classList: { contains: () => true } };
  const modalInput = { querySelector: (selector) => selector === "#citPac" ? elementoVisible : null };
  const root = {
    querySelector(selector) {
      if (selector === ".nav-item[aria-current='page']") return nav;
      if (selector === "[data-din-tab][aria-selected='true']") return tab;
      if (selector === ".period-config-dialog[open]") return null;
      if (selector === "#modalBackdrop") return modalCerrado;
      return elementoVisible;
    }
  };

  const context = resolverContextoAyuda({ root, state: { categoriasGastos: [] } });
  assert.equal(context.id, "dinero.gastos");
  assert.match(context.stateMessage, /No hay categorías configuradas/);

  root.querySelector = (selector) => {
    if (selector === ".nav-item[aria-current='page']") return nav;
    if (selector === "[data-din-tab][aria-selected='true']") return tab;
    if (selector === ".period-config-dialog[open]") return null;
    if (selector === "#modalBackdrop") return modalAbierto;
    if (selector === "#modalSheet") return modalInput;
    if (selector === "#citPac") return elementoVisible;
    return null;
  };
  const modalContext = resolverContextoAyuda({
    root,
    state: { pacientes: [], servicios: [] }
  });
  assert.equal(modalContext.modalId, "modal.cita");
  assert.match(modalContext.stateMessage, /agregar un paciente y crear un servicio/);
});

test("el resolvedor ignora objetivos ocultos o deshabilitados cuando se requiere una acción", () => {
  const previousGetComputedStyle = globalThis.getComputedStyle;
  globalThis.getComputedStyle = () => ({ display: "block", visibility: "visible" });
  const element = {
    isConnected: true,
    disabled: false,
    getAttribute: () => null,
    closest: () => null,
    getBoundingClientRect: () => ({ width: 20, height: 20 })
  };
  const root = { querySelectorAll: () => [element] };

  try {
    assert.equal(encontrarElementoVisible("#target", root), element);
    element.closest = () => ({});
    assert.equal(encontrarElementoVisible("#target", root), null);
    element.closest = () => null;
    element.disabled = true;
    assert.equal(encontrarElementoVisible("#target", root, true), null);
  } finally {
    if (previousGetComputedStyle) globalThis.getComputedStyle = previousGetComputedStyle;
    else delete globalThis.getComputedStyle;
  }
});

test("esperar un objetivo admite cancelación inmediata", async () => {
  const controller = new AbortController();
  const waiting = esperarElemento("#never", {
    root: { querySelectorAll: () => [] },
    timeout: 5000,
    signal: controller.signal
  });
  controller.abort();
  assert.equal(await waiting, null);
});
