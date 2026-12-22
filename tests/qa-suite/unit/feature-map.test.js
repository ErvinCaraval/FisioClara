import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import {
  AGENDA_TABS,
  MONEY_TABS,
  NAV_TABS,
  PAGO_METHODS,
  GASTO_TYPES,
  GASTO_FREQUENCIES
} from "../../../frontend/src/config/constants.js";

test("mapa funcional principal contiene todas las secciones SPA", () => {
  assert.deepEqual(Object.keys(NAV_TABS), ["hoy", "agenda", "dinero", "historial"]);
  assert.deepEqual([...AGENDA_TABS], ["citas", "personas", "servicios"]);
  assert.deepEqual([...MONEY_TABS], ["ingresos", "gastos", "apartados", "resumen", "proyecciones"]);
});

test("mapa funcional financiero incluye métodos, tipos y frecuencias soportados", () => {
  assert.deepEqual([...PAGO_METHODS], ["Nequi", "Daviplata", "Cuenta bancaria", "Efectivo"]);
  assert.deepEqual([...GASTO_TYPES], ["Trabajo", "Personal", "Sin clasificar"]);
  assert.ok(GASTO_FREQUENCIES.includes("Diario"));
  assert.ok(GASTO_FREQUENCIES.includes("Mensual"));
  assert.ok(GASTO_FREQUENCIES.includes("Anual"));
});

test("rutas HTTP críticas permanecen implementadas", async () => {
  const apiSource = await readFile(
    new URL("../../../backend/src/routes/api.js", import.meta.url),
    "utf8"
  );
  const adminSource = await readFile(
    new URL("../../../backend/src/routes/admin.js", import.meta.url),
    "utf8"
  );
  const requiredApiRoutes = [
    "/api/health",
    "/api/state",
    "/api/periods/closed/delete",
    "/api/backup/restore",
    "/api/state/reset",
    "/api/onboarding/progress",
    "/api/metrics",
    "/api/expenses/formula/preview",
    "/api/finance/projections",
    "/api/tithe/reconcile"
  ];
  for (const route of requiredApiRoutes) {
    assert.match(apiSource, new RegExp(route.replaceAll("/", "\\/")));
  }
  assert.match(adminSource, /\/api\/admin\/users/);
  assert.match(adminSource, /financial-history/);
  assert.match(adminSource, /\/role/);
  assert.match(adminSource, /updateGoogleUserAccess/);
  assert.match(adminSource, /deleteGoogleUser/);
});

