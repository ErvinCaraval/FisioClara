import assert from "node:assert/strict";
import test from "node:test";

import {
  obtenerAyudaContextual,
  obtenerAyudaVista,
  SECTION_HELP
} from "../../frontend/src/onboarding/config/view-help.js";

test("la ayuda contextual reconoce rutas y secciones reales", () => {
  const root = {
    querySelector(selector) {
      if (selector === "#modalBackdrop:not(.hidden)") return null;
      if (selector.includes("[data-din-tab]")) {
        return {
          textContent: "Gastos",
          getAttribute(name) {
            return name === "data-din-tab" ? "gastos" : null;
          }
        };
      }
      return null;
    }
  };

  assert.equal(SECTION_HELP["/dinero:gastos"].name, "Dinero · Gastos");
  assert.equal(obtenerAyudaContextual("/dinero", root).name, "Dinero · Gastos");
  assert.equal(obtenerAyudaVista("/historial").name, "Historial");
});

test("la ayuda de formulario describe el modal abierto", () => {
  const title = { textContent: "Registrar gasto" };
  const root = {
    querySelector(selector) {
      if (selector === "#modalBackdrop:not(.hidden)") return {};
      if (selector === "#modalSheet .modal-head h3") return title;
      return null;
    }
  };

  const ayuda = obtenerAyudaContextual("/dinero", root);
  assert.equal(ayuda.name, "Formulario · Registrar gasto");
  assert.match(ayuda.description, /categoría/i);
});

test("la ayuda contextual mantiene una salida segura para rutas desconocidas", () => {
  const root = { querySelector() { return null; } };
  assert.equal(obtenerAyudaContextual("/ruta-nueva", root).name, "Resumen");
});
