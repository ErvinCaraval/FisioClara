import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { crearCategoriaModals } from "../../frontend/src/controllers/modals/categories.js";
import {
  construirLimpioEstado,
  esEstadoEfectivamenteVacio,
  normalizarEstado
} from "../../frontend/src/core/migrations.js";
import { cargarTemplates, representarPlantilla } from "../../frontend/src/core/templates.js";
import { representarContextoPeriodo } from "../../frontend/src/views/period-navigation.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../frontend");

globalThis.document = { baseURI: "http://localhost/" };
globalThis.fetch = async (url) => {
  const analizadoUrl = new URL(url);
  if (analizadoUrl.pathname === "/templates/modals/manifest.json") {
    const contenido = await fs.readFile(path.join(ROOT, "templates/modals/manifest.json"), "utf8");
    return { ok: true, status: 200, json: async () => JSON.parse(contenido) };
  }
  const plantillaRuta = analizadoUrl.pathname.replace(/^\/templates\//, "");
  try {
    const contenido = await fs.readFile(path.join(ROOT, "templates", plantillaRuta), "utf8");
    return { ok: true, status: 200, text: async () => contenido };
  } catch {
    return { ok: false, status: 404, text: async () => "" };
  }
};

test.before(async () => {
  await cargarTemplates();
});

test("clean state starts with no predefined expense categories and normalization keeps user categories", () => {
  assert.deepEqual(construirLimpioEstado("2026-12-08").categoriasGastos, []);
  assert.equal(esEstadoEfectivamenteVacio({ categoriasGastos: [] }), true);
  assert.equal(
    esEstadoEfectivamenteVacio({
      servicios: [],
      auditoria: [{ accion: "Servicio eliminado" }]
    }),
    false
  );
  assert.equal(
    esEstadoEfectivamenteVacio({ categoriasGastos: [{ id: "cat_gas_custom" }] }),
    false
  );

  const { state: estado, categoriesChanged: categoriasCambiado } = normalizarEstado({
    categoriasGastos: [
      { id: "cat_alimentacion", nombre: "Alimentación", frecuencia: "Diario", tipo: "Personal" },
      { id: "cat_gas_custom", nombre: "Comida", frecuencia: "Diario", tipo: "Personal" }
    ]
  }, "2026-12-08");

  assert.equal(categoriasCambiado, true);
  assert.deepEqual(estado.categoriasGastos.map((categoria) => categoria.id), ["cat_gas_custom"]);
});

test("creates a custom expense category through the category manager", () => {
  const estado = { categoriasGastos: [], otrosGastos: [] };
  let activoPanel;
  let siguienteIdentificador = 0;

  const mockAlmacen = {
    getState: () => estado,
    genId: () => `category-${++siguienteIdentificador}`,
    addAudit() {},
    saveState() {}
  };

  const mockAbrirPanel = (html, vincular) => {
    const elements = new Map();
    activoPanel = {
      html,
      querySelector(selector) {
        if (!elements.has(selector)) {
          const elemento = {
            value:
              selector === "#frecuenciaCategoriaGasto"
                ? "Mensual"
                : selector === "#tipoCategoriaGasto"
                  ? "Trabajo"
                  : "",
            handlers: {},
            addEventListener(evento, manejador) {
              this.handlers[evento] = manejador;
            }
          };
          elements.set(selector, elemento);
        }
        return elements.get(selector);
      },
      querySelectorAll() {
        return [];
      },
      elements
    };
    vincular(activoPanel, () => {});
  };

  const categoriaModals = crearCategoriaModals({
    store: mockAlmacen,
    sheetOpener: mockAbrirPanel,
    templateRenderer: representarPlantilla,
    toast() {},
    onRender() {}
  });

  categoriaModals.openCategoriasGastosModal();
  assert.match(activoPanel.html, /Mis categorías de gastos/);
  assert.match(activoPanel.html, /id="btnNuevaCategoriaGasto"/);

  activoPanel.querySelector("#btnNuevaCategoriaGasto").handlers.click();
  assert.match(activoPanel.html, /id="nombreCategoriaGasto"/);
  assert.match(activoPanel.html, /id="frecuenciaCategoriaGasto"/);

  activoPanel.querySelector("#nombreCategoriaGasto").value = "Cuidado personal";
  activoPanel.querySelector("#frecuenciaCategoriaGasto").value = "Mensual";
  activoPanel.querySelector("#tipoCategoriaGasto").value = "Trabajo";
  activoPanel.querySelector("#btnGuardarCategoriaGasto").handlers.click();

  assert.deepEqual(estado.categoriasGastos, [
    {
      id: "category-1",
      nombre: "Cuidado personal",
      frecuencia: "Mensual",
      tipo: "Trabajo"
    }
  ]);
  assert.match(activoPanel.html, /Cuidado personal/);
  assert.match(activoPanel.html, /Mensual/);
});

test("runs the category save callback only after the new category is stored and rendered", () => {
  const estado = { categoriasGastos: [], otrosGastos: [] };
  const eventos = [];
  let activoPanel;
  const mockAlmacen = {
    getState: () => estado,
    genId: () => "category-after-save",
    addAudit() {},
    saveState: () => eventos.push("saved")
  };
  const mockAbrirPanel = (html, vincular) => {
    const elements = new Map();
    activoPanel = {
      html,
      querySelector(selector) {
        if (!elements.has(selector)) {
          elements.set(selector, {
            value: selector === "#frecuenciaCategoriaGasto" ? "Mensual" : "",
            handlers: {},
            addEventListener(evento, manejador) {
              this.handlers[evento] = manejador;
            }
          });
        }
        return elements.get(selector);
      },
      querySelectorAll: () => []
    };
    vincular(activoPanel, () => {});
  };

  const categoriaModals = crearCategoriaModals({
    store: mockAlmacen,
    sheetOpener: mockAbrirPanel,
    templateRenderer: representarPlantilla,
    toast() {},
    onRender: () => eventos.push("rendered")
  });
  categoriaModals.openCategoriaGastoEditor(null, {
    afterSave: () => eventos.push(`continued:${estado.categoriasGastos[0]?.nombre}`)
  });
  activoPanel.querySelector("#nombreCategoriaGasto").value = "Materiales";
  activoPanel.querySelector("#tipoCategoriaGasto").value = "Trabajo";
  activoPanel.querySelector("#btnGuardarCategoriaGasto").handlers.click();

  assert.deepEqual(eventos, ["saved", "rendered", "continued:Materiales"]);
});

test("category edits preserve real expenses while updating their category", () => {
  const categoria = { id: "cat-rent", nombre: "Renta", frecuencia: "Mensual", tipo: "Trabajo" };
  const estado = {
    categoriasGastos: [categoria],
    otrosGastos: [{ id: "expense-1", categoria: "Renta", valor: 1000, estadoPago: "pendiente" }]
  };
  let activoPanel;
  const mockAlmacen = {
    getState: () => estado,
    genId: () => "unused",
    addAudit() {},
    saveState() {}
  };
  const mockAbrirPanel = (html, vincular) => {
    const elements = new Map();
    activoPanel = {
      html,
      querySelector(selector) {
        if (!elements.has(selector)) {
          elements.set(selector, {
            value: "",
            handlers: {},
            addEventListener(evento, manejador) {
              this.handlers[evento] = manejador;
            }
          });
        }
        return elements.get(selector);
      },
      querySelectorAll() {
        return [];
      }
    };
    vincular(activoPanel, () => {});
  };

  crearCategoriaModals({
    store: mockAlmacen,
    sheetOpener: mockAbrirPanel,
    templateRenderer: representarPlantilla,
    toast() {},
    onRender() {}
  }).openCategoriaGastoEditor(categoria);

  activoPanel.querySelector("#nombreCategoriaGasto").value = "Arriendo";
  activoPanel.querySelector("#frecuenciaCategoriaGasto").value = "Mensual";
  activoPanel.querySelector("#tipoCategoriaGasto").value = "Trabajo";
  activoPanel.querySelector("#btnGuardarCategoriaGasto").handlers.click();

  assert.equal(estado.otrosGastos[0].categoria, "Arriendo");
});

test("deleting a category preserves its recorded expenses", () => {
  const estado = {
    meta: { hoyISO: "2025-02-01" },
    categoriasGastos: [{ id: "cat-rent", nombre: "Arriendo", frecuencia: "Mensual", tipo: "Personal" }],
    otrosGastos: [{
      id: "expense-1",
      categoria: "Arriendo",
      frecuencia: "Mensual",
      valor: 900000,
      fecha: "2025-01-15"
    }],
  };
  let html = "";
  let eliminarBoton;
  const notifications = [];
  const auditoria = [];
  let saves = 0;
  const categoriaModals = crearCategoriaModals({
    store: {
      getState: () => estado,
      addAudit(...entrada) {
        auditoria.push(entrada);
      },
      saveState() {
        saves += 1;
      }
    },
    sheetOpener: (plantilla, vincular) => {
      html = plantilla;
      const nuevoCategoriaBoton = {
        addEventListener() {}
      };
      const panel = {
        querySelector: () => nuevoCategoriaBoton,
        querySelectorAll: (selector) => {
          if (selector !== "[data-delete-categoria-gasto]") return [];
          eliminarBoton = {
            textContent: "Eliminar",
            getAttribute: () => "cat-rent",
            addEventListener(evento, manejador) {
              this.handler = manejador;
            }
          };
          return [eliminarBoton];
        }
      };
      vincular(panel, () => {});
    },
    templateRenderer: representarPlantilla,
    toast: (mensaje) => notifications.push(mensaje),
    onRender() {}
  });

  categoriaModals.openCategoriasGastosModal();
  assert.match(html, /Los registros se conservarán; elimina sus programaciones/);
  assert.doesNotMatch(html, /data-delete-categoria-gasto="cat-rent" disabled/);

  eliminarBoton.handler();
  assert.equal(eliminarBoton.textContent, "Confirmar eliminación");
  eliminarBoton.handler();

  assert.deepEqual(estado.categoriasGastos, []);
  assert.equal(estado.otrosGastos.length, 1);
  assert.equal(estado.otrosGastos[0].categoria, "Arriendo");
  assert.equal(saves, 1);
  assert.ok(auditoria.some(([action]) => action === "Categoría eliminada"));
  assert.match(notifications[0], /los gastos registrados se conservaron/i);
});

test("recurring expense modal groups categories and frequencies like expense registration", () => {
  const registrationHtml = representarPlantilla("modal-expense-register", {
    periodLabel: "1 al 31 dic 2026",
    periodAssignment: representarContextoPeriodo("1 al 31 dic 2026"),
    frequencyGroups: []
  });
  const html = representarPlantilla("modal-recurring-expense", {
    title: "Programar gasto recurrente",
    periodLabel: "1 al 31 dic 2026",
    periodAssignment: representarContextoPeriodo("1 al 31 dic 2026"),
    categoryGroups: [{
      frequency: "Mensual",
      categories: [{ id: "rent", label: "Arriendo · Trabajo", selected: true }]
    }],
    frequencies: [
      { name: "Mensual", label: "Mensual", selected: true },
      { name: "Ocasional", label: "Ocasional", disabled: true }
    ],
    types: [{ value: "fijo", label: "Valor fijo", selected: true }],
    defaultName: "Arriendo",
    defaultInterval: 1,
    defaultAmount: 250000,
    defaultStart: "2026-12-01",
    defaultEnd: "2026-12-31",
    defaultDescription: "",
    minDate: "2026-12-01",
    maxDate: "2026-12-31",
    submitLabel: "Crear programación",
    isEditing: false
  });

  assert.match(registrationHtml, /class="period-assignment"/);
  assert.match(registrationHtml, /1 al 31 dic 2026/);
  assert.match(registrationHtml, /expenseRegisterDetailsTitle/);
  assert.match(registrationHtml, /expense-schedule-section/);
  assert.match(html, /optgroup label="Mensual"/);
  assert.match(html, /Arriendo · Trabajo/);
  assert.match(html, /value="Mensual"\s+selected/);
  assert.match(html, /value="Ocasional" disabled/);
  assert.match(html, /class="period-assignment"/);
  assert.match(html, /1 al 31 dic 2026/);
  assert.match(html, /expenseScheduleDetailsTitle/);
  assert.match(html, /expense-schedule-section/);
  assert.match(html, /id="expenseFormulaExpression"/);
  assert.match(html, /id="expenseFormulaKeypad"/);
  assert.match(html, /id="expenseFormulaApply"/);
  assert.match(html, /id="gastoProgramadoValor"[^>]+step="1"/);
  assert.match(html, /id="gastoProgramadoVistaPrevia"/);
  assert.doesNotMatch(html, /Cada movimiento se creará como pendiente/);
  assert.doesNotMatch(html, /no se agregan a «Movimientos»/);
  assert.doesNotMatch(html, /gastoProgramadoEstadoPago/);
});
