import { descargarBlob } from "../../core/dom.js";
import { obtenerAlmacen } from "../../core/store.js";
import { representarPlantilla } from "../../core/templates.js";
import { confirmarDialog, abrirPanel } from "../../ui/modal.js";
import { mostrarToast } from "../../ui/toast.js";

/**
 * Abre el modal para exportar, restaurar desde JSON o restablecer los datos locales/remotos.
 * @param {{onRender?: Function}} [opciones]
 * @returns {void}
 */
export function abrirRespaldoModal({ onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();

  abrirPanel(representarPlantilla("modal-backup", {}), (panel, cerrar) => {
    panel.querySelector("#btnModalExportJson").addEventListener("click", () => {
      const estadoActual = almacen.getState();
      const blob = new Blob([JSON.stringify(estadoActual, null, 2)], { type: "application/json" });
      descargarBlob(blob, `fisioclara-respaldo-${estadoActual.meta.hoyISO}.json`);
      cerrar();
      mostrarToast("Respaldo descargado");
    });

    let respaldoARestaurar = null;
    let respaldoLeerIdentificador = 0;
    const archivoEntrada = panel.querySelector("#backupFile");
    const archivoEtiqueta = panel.querySelector("#backupFileLabel");
    const estadoVisual = panel.querySelector("#backupStatus");
    const restaurarBoton = panel.querySelector("#btnModalRestoreJson");

    const actualizarEstadoVisual = (mensaje, tono = "neutral") => {
      estadoVisual.textContent = mensaje;
      estadoVisual.classList.toggle("val-rose", tono === "error");
    };

    archivoEntrada.addEventListener("change", () => {
      const actualLeerIdentificador = ++respaldoLeerIdentificador;
      respaldoARestaurar = null;
      restaurarBoton.disabled = true;
      const archivo = archivoEntrada.files?.[0];
      if (!archivo) {
        archivoEtiqueta.textContent = "Seleccionar archivo JSON";
        actualizarEstadoVisual("Aún no has seleccionado un archivo.");
        return;
      }
      archivoEtiqueta.textContent = archivo.name;

      const reader = new FileReader();
      reader.addEventListener("load", () => {
        if (actualLeerIdentificador !== respaldoLeerIdentificador) return;
        try {
          const analizado = JSON.parse(String(reader.result || ""));
          respaldoARestaurar = almacen.validateBackup(analizado);
          actualizarEstadoVisual([
            "Respaldo válido:",
            `${respaldoARestaurar.pacientes.length} pacientes`,
            `${respaldoARestaurar.citas.length} citas`,
            `${respaldoARestaurar.cobros.length} cobros`,
            `${respaldoARestaurar.otrosGastos.length} gastos`
          ].join(" · "));
          restaurarBoton.disabled = false;
        } catch (error) {
          actualizarEstadoVisual(`No se puede restaurar este archivo: ${error.message}`, "error");
        }
      });
      reader.addEventListener("error", () => {
        if (actualLeerIdentificador !== respaldoLeerIdentificador) return;
        actualizarEstadoVisual(
          `No se pudo leer el archivo: ${reader.error?.message || "error de lectura"}`,
          "error"
        );
      });
      reader.readAsText(archivo);
    });

    restaurarBoton.addEventListener("click", async () => {
      if (!respaldoARestaurar) return;
      const aceptado = await confirmarDialog({
        title: "Restaurar respaldo",
        message: "Los datos actuales de este dispositivo serán reemplazados por el respaldo seleccionado. ¿Continuar?",
        confirmLabel: "Sí, restaurar",
        danger: true
      });
      if (!aceptado) return;
      try {
        almacen.restoreBackup(respaldoARestaurar);
      } catch (error) {
        mostrarToast(`No se pudo restaurar el respaldo: ${error.message}`);
        return;
      }
      cerrar();
      mostrarToast("Respaldo restaurado");
    });

    panel.querySelector("#btnModalResetData").addEventListener("click", async () => {
      const aceptado = await confirmarDialog({
        title: "Restablecer datos",
        message:
          "Se borrarán todos los datos guardados, incluidos pacientes, citas, cobros, gastos, categorías y servicios personalizados. Se restaurarán los catálogos iniciales y la regla estándar de diezmo. ¿Continuar?",
        confirmLabel: "Sí, restablecer todo",
        danger: true
      });
      if (!aceptado) return;
      try {
        almacen.resetToCleanState();
      } catch (error) {
        mostrarToast(`No se pudieron restablecer los datos: ${error.message}`);
        return;
      }
      cerrar();
      mostrarToast("Datos registrados borrados");
    });
    void alRepresentar;
  });
}
