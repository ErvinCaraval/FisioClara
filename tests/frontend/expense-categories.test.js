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

test("category edits preserve prior recurring expense configuration", () => {
  const categoria = { id: "cat-rent", nombre: "Renta", frecuencia: "Mensual", tipo: "Trabajo" };
  const recurrente = {
    id: "rec-rent",
    nombre: "Renta",
    categoria: "Renta",
    frecuencia: "Mensual",
    valor: 1000,
    fechaInicio: "2025-01-01",
    estado: "activa"
  };
  const estado = {
    meta: { hoyISO: "2025-02-01" },
    categoriasGastos: [categoria],
    gastosRecurrentes: [recurrente],
    otrosGastos: [{ id: "expense-1", categoria: "Renta" }]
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
  activoPanel.querySelector("#valorRecurrenciaGasto").value = "1500";
  activoPanel.querySelector("#inicioRecurrenciaGasto").value = "2025-02-01";
  activoPanel.querySelector("#btnGuardarCategoriaGasto").handlers.click();

  assert.equal(recurrente.categoria, "Arriendo");
  assert.equal(recurrente.valor, 1500);
  assert.equal(estado.otrosGastos[0].categoria, "Arriendo");
  assert.deepEqual(recurrente.historial[0], {
    fechaEfectiva: "2025-02-01",
    nombreAnterior: "Renta",
    categoriaAnterior: "Renta",
    descripcionAnterior: "",
    primeraOcurrenciaAnterior: "2025-01-01",
    fechaInicioAnterior: "2025-01-01",
    fechaFinAnterior: undefined,
    valorAnterior: 1000,
    frecuenciaAnterior: "Mensual",
    diaVencimientoAnterior: undefined,
    tipoImporteAnterior: "fijo",
    estadoAnterior: "activa"
  });
});

test("deleting a category preserves expenses and finalizes its recurrence", () => {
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
    gastosRecurrentes: [{
      id: "rec-rent",
      nombre: "Arriendo",
      categoria: "Arriendo",
      frecuencia: "Mensual",
      valor: 900000,
      fechaInicio: "2025-01-01",
      primeraOcurrencia: "2025-01-01",
      fechaFin: "2025-01-31",
      estado: "activa"
    }]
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
  assert.match(html, /obligación recurrente configurada/);
  assert.match(html, /Los gastos registrados se conservarán en el historial/);
  assert.match(html, /La recurrencia se finalizará desde hoy/);
  assert.doesNotMatch(html, /data-delete-categoria-gasto="cat-rent" disabled/);

  eliminarBoton.handler();
  assert.equal(eliminarBoton.textContent, "Confirmar eliminación");
  eliminarBoton.handler();

  assert.deepEqual(estado.categoriasGastos, []);
  assert.equal(estado.otrosGastos.length, 1);
  assert.equal(estado.otrosGastos[0].categoria, "Arriendo");
  assert.equal(estado.gastosRecurrentes[0].estado, "finalizada");
  assert.equal(estado.gastosRecurrentes[0].fechaInicio, "2025-02-01");
  assert.equal(estado.gastosRecurrentes[0].primeraOcurrencia, "2025-02-01");
  assert.equal(estado.gastosRecurrentes[0].fechaFin, undefined);
  assert.equal(estado.gastosRecurrentes[0].historial[0].fechaFinAnterior, "2025-01-31");
  assert.equal(saves, 1);
  assert.ok(auditoria.some(([action]) => action === "Categoría eliminada"));
  assert.ok(auditoria.some(([action]) => action === "Recurrencia finalizada al eliminar categoría"));
  assert.match(notifications[0], /conservaron los gastos.*finalizó la recurrencia/i);
});

test("finalizing a recurrence preserves its supported frequency in historical configuration", () => {
  const categoria = { id: "cat-rent", nombre: "Arriendo", frecuencia: "Mensual", tipo: "Personal" };
  const recurrente = {
    id: "rec-rent",
    nombre: "Arriendo",
    categoria: "Arriendo",
    frecuencia: "Mensual",
    valor: 900000,
    fechaInicio: "2025-01-01",
    primeraOcurrencia: "2025-01-01",
    estado: "activa"
  };
  const estado = {
    meta: { hoyISO: "2025-02-01" },
    categoriasGastos: [categoria],
    gastosRecurrentes: [recurrente],
    otrosGastos: []
  };
  let activoPanel;
  const mockAbrirPanel = (html, vincular) => {
    const elements = new Map();
    activoPanel = {
      html,
      querySelector(selector) {
        if (!elements.has(selector)) {
          elements.set(selector, {
            value: selector === "#frecuenciaCategoriaGasto"
              ? "Ocasional"
              : selector === "#nombreCategoriaGasto"
                ? "Arriendo"
              : selector === "#tipoCategoriaGasto"
                ? "Personal"
                : "",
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
    store: { getState: () => estado, addAudit() {}, saveState() {} },
    sheetOpener: mockAbrirPanel,
    templateRenderer: representarPlantilla,
    toast() {},
    onRender() {}
  }).openCategoriaGastoEditor(categoria);

  activoPanel.querySelector("#inicioRecurrenciaGasto").value = "2025-02-01";
  activoPanel.querySelector("#btnGuardarCategoriaGasto").handlers.click();

  assert.equal(recurrente.frecuencia, "Mensual");
  assert.equal(recurrente.estado, "finalizada");
  assert.equal(recurrente.historial[0].frecuenciaAnterior, "Mensual");
});
