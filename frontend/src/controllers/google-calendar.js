import {
  desconectarGoogleCalendar,
  iniciarConexionGoogleCalendar,
  obtenerEstadoGoogleCalendar,
  reintentarGoogleCalendar
} from "../core/api.js";
import { representarPlantilla } from "../core/templates.js";
import { confirmarDialog, abrirPanel } from "../ui/modal.js";
import { mostrarToast } from "../ui/toast.js";

function crearModeloEstado(status = {}, extra = {}) {
  return {
    loading: false,
    configured: Boolean(status.configured),
    connected: Boolean(status.connected),
    googleEmail: status.googleEmail || "",
    pendingCount: Number(status.pendingCount) || 0,
    failedCount: Number(status.failedCount) || 0,
    lastError: status.lastError || "",
    ...extra
  };
}

export function abrirIntegracionGoogleCalendar() {
  let abierto = true;
  const inicial = representarPlantilla("modal-google-calendar", { loading: true });

  abrirPanel(
    inicial,
    (panel, cerrar) => {
      async function consultarEstado(extra = {}) {
        try {
          const status = await obtenerEstadoGoogleCalendar();
          if (abierto) representar(crearModeloEstado(status, extra));
        } catch (error) {
          if (abierto) {
            representar(crearModeloEstado({}, {
              configured: false,
              errorMessage: error.message || "No se pudo consultar la conexión con Google Calendar."
            }));
          }
        }
      }

      function representar(modelo) {
        panel.innerHTML = representarPlantilla("modal-google-calendar", modelo);
        panel.querySelector("[data-close-modal]")?.addEventListener("click", cerrar);
        panel.querySelector("[data-calendar-connect]")?.addEventListener("click", async (event) => {
          const button = event.currentTarget;
          button.disabled = true;
          button.setAttribute("aria-busy", "true");
          try {
            const response = await iniciarConexionGoogleCalendar(window.location.pathname);
            const authorizationUrl = new URL(response.authorizationUrl);
            if (authorizationUrl.protocol !== "https:" || authorizationUrl.hostname !== "accounts.google.com") {
              throw new Error("Google devolvió una URL de autorización no válida.");
            }
            window.location.assign(authorizationUrl.toString());
          } catch (error) {
            if (!abierto) return;
            await consultarEstado({
              errorMessage: error.message || "No se pudo iniciar la conexión con Google Calendar."
            });
          }
        });
        panel.querySelector("[data-calendar-sync]")?.addEventListener("click", async (event) => {
          const button = event.currentTarget;
          button.disabled = true;
          button.classList.add("is-loading");
          button.setAttribute("aria-busy", "true");
          try {
            const result = await reintentarGoogleCalendar();
            await consultarEstado();
            mostrarToast(
              result.failed
                ? `Se sincronizaron ${result.succeeded}; ${result.failed} requieren atención.`
                : result.succeeded
                  ? `Se sincronizaron ${result.succeeded} citas con Google Calendar.`
                  : result.retried
                    ? `${result.retried} eventos se reintentaron.`
                    : "No hay cambios pendientes para sincronizar."
            );
          } catch (error) {
            if (abierto) await consultarEstado({ errorMessage: error.message });
          }
        });
        panel.querySelector("[data-calendar-disconnect]")?.addEventListener("click", async () => {
          const confirmado = await confirmarDialog({
            title: "Desconectar Google Calendar",
            message: "FisioClara dejará de sincronizar citas. Los eventos que ya están en Google Calendar se conservarán.",
            confirmLabel: "Desconectar",
            danger: true
          });
          if (!confirmado || !abierto) return;
          try {
            const result = await desconectarGoogleCalendar();
            await consultarEstado({ warning: result.warning || "" });
            mostrarToast(
              result.warning || "Google Calendar se desconectó de FisioClara."
            );
          } catch (error) {
            if (abierto) await consultarEstado({ errorMessage: error.message });
          }
        });
      }

      void consultarEstado();
    },
    {
      initialFocusSelector: "[data-close-modal]",
      onInterrupt: () => {
        abierto = false;
      }
    }
  );
}
