import { obtenerAlmacen } from "../../core/store.js";
import { representarPlantilla } from "../../core/templates.js";
import { abrirPanel } from "../../ui/modal.js";
import { mostrarToast } from "../../ui/toast.js";

const COLOR_FUENTE_PREDETERMINADO = "#14b8a6";

function normalizarNombre(nombre) {
  return nombre.normalize("NFKC").trim().toLocaleLowerCase("es-CO");
}

/**
 * Abre el administrador de fuentes dinámicas de ingresos.
 * @param {{onRender?: Function, stack?: boolean, onSourceSaved?: Function}} opciones
 * @returns {void}
 */
export function abrirFuentesIngresosModal({
  onRender: alRepresentar = () => {},
  stack = false,
  onSourceSaved = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  estado.fuentesIngresos ||= [];
  let ultimaFuenteGuardada = null;

  abrirPanel(
    representarPlantilla("modal-income-sources", { sources: [], hasSources: false }),
    (panel, cerrar) => {
      function representar(editor = null) {
        const fuentes = [...estado.fuentesIngresos]
          .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
          .map((fuente) => ({
            id: fuente.id,
            name: fuente.nombre,
            description: fuente.descripcion || "",
            color: fuente.color,
            inactive: !fuente.activa,
            toggleLabel: fuente.activa ? "Desactivar" : "Activar"
          }));
        const activas = fuentes.filter((fuente) => !fuente.inactive).length;
        panel.innerHTML = representarPlantilla("modal-income-sources", {
          sources: fuentes,
          hasSources: fuentes.length > 0,
          sourceSummary: fuentes.length
            ? `${fuentes.length} ${fuentes.length === 1 ? "fuente" : "fuentes"} · ${activas} ${activas === 1 ? "activa" : "activas"}`
            : "Sin fuentes configuradas",
          editor: editor
            ? {
                id: editor.id || "",
                name: editor.nombre || "",
                description: editor.descripcion || "",
                color: editor.color || COLOR_FUENTE_PREDETERMINADO,
                editorTitle: editor.id ? "Editar fuente" : "Nueva fuente"
              }
            : null
        });
        panel.querySelector("[data-close-modal]")?.addEventListener("click", cerrar);
        panel.querySelector("#btnAddIncomeSource")?.addEventListener("click", () => representar({}));
        panel.querySelector("#btnCancelIncomeSource")?.addEventListener("click", () => representar());
        panel.querySelector("#incomeSourceColor")?.addEventListener("input", (evento) => {
          const color = evento.currentTarget.value.toUpperCase();
          panel.querySelector("#incomeSourceColorPreview")?.style.setProperty("--income-source-color", color);
          panel.querySelector("#incomeSourceColorValue").textContent = color;
        });

        panel.querySelectorAll("[data-edit-income-source]").forEach((boton) => {
          boton.addEventListener("click", () => {
            const fuente = estado.fuentesIngresos.find(
              (elemento) => elemento.id === boton.getAttribute("data-edit-income-source")
            );
            if (fuente) representar(fuente);
          });
        });
        panel.querySelectorAll("[data-toggle-income-source]").forEach((boton) => {
          boton.addEventListener("click", () => {
            const fuente = estado.fuentesIngresos.find(
              (elemento) => elemento.id === boton.getAttribute("data-toggle-income-source")
            );
            if (!fuente) return;
            fuente.activa = !fuente.activa;
            almacen.addAudit(
              fuente.activa ? "Activar fuente de ingresos" : "Desactivar fuente de ingresos",
              fuente.nombre,
              fuente.activa ? "Inactiva" : "Activa",
              fuente.activa ? "Activa" : "Inactiva"
            );
            almacen.saveState();
            alRepresentar();
            representar();
          });
        });
        panel.querySelector("#btnSaveIncomeSource")?.addEventListener("click", () => {
          const nombre = panel.querySelector("#incomeSourceName").value.trim();
          const descripcion = panel.querySelector("#incomeSourceDescription").value.trim();
          const color = panel.querySelector("#incomeSourceColor").value;
          if (!nombre || nombre.length > 80 || descripcion.length > 500) {
            mostrarToast("Revisa el nombre y la descripción de la fuente.");
            return;
          }
          const duplicada = estado.fuentesIngresos.some(
            (fuente) =>
              fuente.id !== editor.id &&
              normalizarNombre(fuente.nombre) === normalizarNombre(nombre)
          );
          if (duplicada) {
            mostrarToast("Ya existe una fuente con ese nombre.");
            return;
          }

          let fuente = editor.id
            ? estado.fuentesIngresos.find((elemento) => elemento.id === editor.id)
            : null;
          const nombreAnterior = fuente?.nombre || "";
          if (!fuente) {
            fuente = {
              id: almacen.genId("fuente_ingreso"),
              nombre,
              descripcion,
              color,
              activa: true,
              creadoEn: new Date().toISOString()
            };
            estado.fuentesIngresos.push(fuente);
            almacen.addAudit("Crear fuente de ingresos", nombre, "—", "Activa");
          } else {
            fuente.nombre = nombre;
            fuente.descripcion = descripcion;
            fuente.color = color;
            almacen.addAudit("Editar fuente de ingresos", nombre, nombreAnterior, nombre);
          }
          almacen.saveState();
          ultimaFuenteGuardada = fuente;
          alRepresentar();
          representar();
          mostrarToast(editor.id ? "Fuente actualizada" : "Fuente creada");
        });
      }

      representar();
    },
    {
      stack,
      onInterrupt: () => {
        if (ultimaFuenteGuardada) {
          queueMicrotask(() => onSourceSaved?.(ultimaFuenteGuardada));
        }
      }
    }
  );
}
