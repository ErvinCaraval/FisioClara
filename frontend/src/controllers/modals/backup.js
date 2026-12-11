import { descargarBlob } from "../../core/dom.js";
import { obtenerAlmacen } from "../../core/store.js";
import { representarPlantilla } from "../../core/templates.js";
import { confirmarDialog, abrirPanel } from "../../ui/modal.js";
import { mostrarToast } from "../../ui/toast.js";

export function abrirRespaldoModal({ onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();

  abrirPanel(representarPlantilla("modal-backup", {}), (panel, cerrar) => {
    panel.querySelector("#btnModalExportJson").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(estado, null, 2)], { type: "application/json" });
      descargarBlob(blob, `fisioclara-respaldo-${estado.meta.hoyISO}.json`);
      cerrar();
      mostrarToast("Respaldo descargado");
    });

    let respaldoARestaurar = null;
    let respaldoLeerIdentificador = 0;
    const archivoEntrada = panel.querySelector("#backupFile");
    const estadoVisual = panel.querySelector("#backupStatus");
    const restaurarBoton = panel.querySelector("#btnModalRestoreJson");

    archivoEntrada.addEventListener("change", () => {
      const actualLeerIdentificador = ++respaldoLeerIdentificador;
      respaldoARestaurar = null;
      restaurarBoton.disabled = true;
      const archivo = archivoEntrada.files?.[0];
      if (!archivo) {
        estadoVisual.textContent = "Aún no has seleccionado un archivo.";
        return;
      }

      const reader = new FileReader();
      reader.addEventListener("load", () => {
        if (actualLeerIdentificador !== respaldoLeerIdentificador) return;
        try {
          const analizado = JSON.parse(String(reader.result || ""));
          respaldoARestaurar = almacen.validateBackup(analizado);
          estadoVisual.textContent = [
            "Respaldo válido:",
            `${respaldoARestaurar.pacientes.length} pacientes`,
            `${respaldoARestaurar.citas.length} citas`,
            `${respaldoARestaurar.cobros.length} cobros`,
            `${respaldoARestaurar.otrosGastos.length} gastos`
          ].join(" · ");
          restaurarBoton.disabled = false;
        } catch (error) {
          estadoVisual.textContent = `No se puede restaurar este archivo: ${error.message}`;
        }
      });
      reader.addEventListener("error", () => {
        if (actualLeerIdentificador !== respaldoLeerIdentificador) return;
        estadoVisual.textContent = `No se pudo leer el archivo: ${reader.error?.message || "error de lectura"}`;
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
      if (!aceptado) {
        abrirRespaldoModal({ onRender: alRepresentar });
        return;
      }
      try {
        almacen.restoreBackup(respaldoARestaurar);
      } catch (error) {
        mostrarToast(`No se pudo restaurar el respaldo: ${error.message}`);
        return;
      }
      mostrarToast("Respaldo restaurado");
      alRepresentar();
    });

    panel.querySelector("#btnModalResetData").addEventListener("click", async () => {
      const aceptado = await confirmarDialog({
        title: "Restablecer datos",
        message:
          "Se borrarán todos los datos guardados, incluidas personas, citas, cobros, gastos, categorías y servicios personalizados. Se restaurarán los catálogos iniciales y la regla estándar de diezmo. ¿Continuar?",
        confirmLabel: "Sí, restablecer todo",
        danger: true
      });
      if (!aceptado) {
        abrirRespaldoModal({ onRender: alRepresentar });
        return;
      }
      almacen.resetToCleanState();
      mostrarToast("Datos registrados borrados");
      alRepresentar();
    });
  });
}
