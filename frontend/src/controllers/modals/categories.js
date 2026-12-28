import { GASTO_FREQUENCIES, GASTO_TYPES } from "../../config/constants.js";
import { obtenerAlmacen } from "../../core/store.js";
import { representarPlantilla } from "../../core/templates.js";
import { abrirPanel } from "../../ui/modal.js";
import { mostrarToast } from "../../ui/toast.js";

/**
 * Crea los manejadores de modales para listar, crear y editar categorías de gastos.
 * @param {object} [opciones] Dependencias inyectables del modal.
 * @returns {{openCategoriasGastosModal: Function, openCategoriaGastoEditor: Function}} Métodos para abrir los modales.
 */
export function crearCategoriaModals({
  store: almacen = obtenerAlmacen(),
  sheetOpener: panelOpener = abrirPanel,
  templateRenderer: plantillaRenderer = representarPlantilla,
  toast = mostrarToast,
  onRender: alRepresentar = () => {}
} = {}) {
  function abrirCategoriaGastoEditor(existente, { afterSave } = {}) {
    const estado = almacen.getState();

    panelOpener(
      plantillaRenderer("modal-expense-category-editor", {
        title: existente ? "Editar categoría" : "Crear categoría",
        name: existente?.nombre || "",
        frequencies: GASTO_FREQUENCIES.map((etiqueta) => ({
          label: etiqueta,
          selected: etiqueta === (existente?.frecuencia || "Diario")
        })),
        types: GASTO_TYPES.map((etiqueta) => ({
          label: etiqueta,
          selected: etiqueta === (existente?.tipo || "Sin clasificar")
        })),
        submitLabel: existente ? "Actualizar categoría" : "Crear categoría"
      }),
      (panel, cerrar) => {
        panel.querySelector("#btnGuardarCategoriaGasto").addEventListener("click", () => {
          const nombre = panel.querySelector("#nombreCategoriaGasto").value.trim();
          const frecuencia = panel.querySelector("#frecuenciaCategoriaGasto").value;
          const tipo = panel.querySelector("#tipoCategoriaGasto").value;

          if (!nombre) {
            toast("Escribe un nombre para la categoría");
            return;
          }
          if (!GASTO_TYPES.includes(tipo)) {
            toast("Elige si la categoría es de trabajo o personal");
            return;
          }
          const duplicada = estado.categoriasGastos.some(
            (elemento) =>
              elemento.id !== existente?.id &&
              elemento.nombre.trim().toLocaleLowerCase() === nombre.toLocaleLowerCase()
          );
          if (duplicada) {
            toast("Ya existe una categoría con ese nombre");
            return;
          }

          if (existente) {
            const anterior = existente.nombre;
            (estado.otrosGastos || []).forEach((gasto) => {
              if (gasto.categoria === anterior) gasto.categoria = nombre;
            });
            (estado.gastosRecurrentes || []).forEach((gasto) => {
              if (gasto.categoria === anterior) gasto.categoria = nombre;
            });
            existente.nombre = nombre;
            existente.frecuencia = frecuencia;
            existente.tipo = tipo;
            almacen.addAudit("Categoría actualizada", nombre, anterior, `${frecuencia} · ${tipo}`);
          } else {
            estado.categoriasGastos.push({
              id: almacen.genId("cat_gas"),
              nombre,
              frecuencia,
              tipo
            });
            almacen.addAudit("Categoría creada", nombre, "—", `${frecuencia} · ${tipo}`);
          }

          almacen.saveState();
          cerrar();
          alRepresentar();
          toast(existente ? "Categoría actualizada" : "Categoría creada");
          if (afterSave) afterSave(nombre);
          else abrirCategoriasGastosModal();
        });
      }
    );
  }

  function abrirCategoriasGastosModal() {
    const estado = almacen.getState();
    estado.categoriasGastos = estado.categoriasGastos || [];
    let confirmarEliminarIdentificador = null;

    const groups = GASTO_FREQUENCIES.map((frecuencia) => {
      const categorias = estado.categoriasGastos.filter((categoria) => categoria.frecuencia === frecuencia);
      if (!categorias.length) return null;

      return {
        frequency: frecuencia,
        count: categorias.length,
        categories: categorias.map((categoria) => {
          const usageCantidad = (estado.otrosGastos || []).filter(
            (gasto) => gasto.categoria === categoria.nombre
          ).length;
          const recurringCantidad = (estado.gastosRecurrentes || []).filter(
            (gasto) => gasto.categoria === categoria.nombre
          ).length;
          return {
            id: categoria.id,
            name: categoria.nombre,
            type: categoria.tipo || "Sin clasificar",
            usageCount: usageCantidad,
            recurringCount: recurringCantidad,
            hasUsage: usageCantidad > 0 || recurringCantidad > 0,
            deleteHint: usageCantidad > 0 || recurringCantidad > 0
              ? "Los registros se conservarán; elimina sus programaciones antes de borrar la categoría."
              : ""
          };
        })
      };
    }).filter(Boolean);

    panelOpener(
      plantillaRenderer("modal-expense-categories", {
        countLabel: `${estado.categoriasGastos.length} ${
          estado.categoriasGastos.length === 1 ? "categoría" : "categorías"
        }`,
        hasGroups: groups.length > 0,
        groups
      }),
      (panel, cerrar) => {
        panel.querySelector("#btnNuevaCategoriaGasto").addEventListener("click", () => {
          cerrar();
          abrirCategoriaGastoEditor(null);
        });

        panel.querySelectorAll("[data-edit-categoria-gasto]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const categoria = estado.categoriasGastos.find(
              (elemento) => elemento.id === btn.getAttribute("data-edit-categoria-gasto")
            );
            if (!categoria) return;
            cerrar();
            abrirCategoriaGastoEditor(categoria);
          });
        });

        panel.querySelectorAll("[data-delete-categoria-gasto]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const categoriaIdentificador = btn.getAttribute("data-delete-categoria-gasto");
            const categoria = estado.categoriasGastos.find((elemento) => elemento.id === categoriaIdentificador);
            if (!categoria) return;
            const gastosRelacionados = (estado.otrosGastos || []).filter(
              (gasto) => gasto.categoria === categoria.nombre
            );
            const programacionesRelacionadas = (estado.gastosRecurrentes || []).filter(
              (gasto) => gasto.categoria === categoria.nombre
            );
            if (programacionesRelacionadas.length) {
              toast("Elimina o cambia de categoría las programaciones antes de borrar esta categoría");
              return;
            }
            if (confirmarEliminarIdentificador !== categoriaIdentificador) {
              confirmarEliminarIdentificador = categoriaIdentificador;
              btn.textContent = "Confirmar eliminación";
              return;
            }
            estado.categoriasGastos = estado.categoriasGastos.filter((elemento) => elemento.id !== categoriaIdentificador);
            almacen.addAudit("Categoría eliminada", categoria.nombre, "Activa", "Eliminada");
            almacen.saveState();
            cerrar();
            toast(
              gastosRelacionados.length
                ? "Categoría eliminada. Los gastos registrados se conservaron."
                : "Categoría eliminada"
            );
            abrirCategoriasGastosModal();
          });
        });
      }
    );
  }

  return {
    openCategoriasGastosModal: abrirCategoriasGastosModal,
    openCategoriaGastoEditor: abrirCategoriaGastoEditor
  };
}

/**
 * Abre el modal principal de administración de categorías de gastos.
 * @param {object} [opciones] Opciones del modal (`onRender`).
 * @returns {void}
 */
export function abrirCategoriasGastosModal({ onRender: alRepresentar = () => {} } = {}) {
  return crearCategoriaModals({ onRender: alRepresentar }).openCategoriasGastosModal();
}

/**
 * Abre el modal de creación o edición de una categoría de gastos específica.
 * @param {object|null} existente Categoría existente a editar o `null` para crear una nueva.
 * @param {object} [opciones] Opciones del modal (`onRender`).
 * @returns {void}
 */
export function abrirCategoriaGastoEditor(existente, {
  onRender: alRepresentar = () => {},
  afterSave
} = {}) {
  return crearCategoriaModals({ onRender: alRepresentar })
    .openCategoriaGastoEditor(existente, { afterSave });
}
