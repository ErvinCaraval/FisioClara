import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { CHECKLIST } from "../../frontend/src/onboarding/config/checklist.js";
import { obtenerTours } from "../../frontend/src/onboarding/config/tours.js";
import { CONTEXTUAL_GUIDES } from "../../frontend/src/onboarding/config/contextual-guides.js";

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

test("los recorridos principales usan objetivos estables de encabezado y ayuda", () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const template = readFileSync(
    path.join(testDir, "../../frontend/templates/pages/index.html"),
    "utf8"
  );
  const tours = obtenerTours("usuario").flatMap(({ steps }) => steps);
  const stableTargets = ["theme", "sync", "logout", "backup", "calendar"];

  for (const target of stableTargets) {
    assert.match(template, new RegExp(`data-tour-target="${target}"`));
  }

  for (const target of ["theme", "sync", "logout", "calendar"]) {
    assert.ok(
      tours.some(({ selector }) => selector === `[data-tour-target="${target}"]`),
      `debe existir un recorrido que use el objetivo estable ${target}`
    );
  }

  assert.ok(
    tours.some(
      ({ openSelector }) => openSelector === '[data-tour-target="backup"]'
    )
  );
});

test("las ayudas contextuales identifican la vista y sección real", () => {
  assert.ok(CONTEXTUAL_GUIDES.some(
    (guide) => guide.route === "dinero" && guide.subtab === "gastos"
  ));
  assert.ok(CONTEXTUAL_GUIDES.some(
    (guide) => guide.route === "agenda" && guide.subtab === "citas"
  ));
  assert.ok(CONTEXTUAL_GUIDES.every((guide) => guide.selector));
});
