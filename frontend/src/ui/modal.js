import { vincularCarousels } from "../core/dom.js";
import { representarPlantilla } from "../core/templates.js";

const ENFOCABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])"
].join(", ");

let activoLimpieza = null;

function obtenerEnfocableElements(container) {
  return [...container.querySelectorAll(ENFOCABLE_SELECTOR)].filter(
    (el) => el.offsetParent !== null || el === document.activeElement
  );
}

export function abrirPanel(html, alMount) {
  if (typeof activoLimpieza === "function") {
    activoLimpieza();
    activoLimpieza = null;
  }

  const backdrop = document.getElementById("modalBackdrop");
  const panel = document.getElementById("modalSheet");
  const anteriorEnfoque = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  panel.innerHTML = html;
  backdrop.classList.remove("hidden");

  const heading = panel.querySelector(".modal-head h3");
  if (heading) {
    if (!heading.id) heading.id = "modalDialogTitle";
    backdrop.setAttribute("aria-labelledby", heading.id);
  } else {
    backdrop.removeAttribute("aria-labelledby");
  }

  let cerrado = false;
  const cerrar = () => {
    if (cerrado) return;
    cerrado = true;
    document.removeEventListener("keydown", manejarKeydown);
    backdrop.onclick = null;
    backdrop.classList.add("hidden");
    panel.innerHTML = "";
    activoLimpieza = null;
    if (anteriorEnfoque && typeof anteriorEnfoque.focus === "function" && document.contains(anteriorEnfoque)) {
      anteriorEnfoque.focus();
    }
  };

  const manejarKeydown = (evento) => {
    if (evento.key === "Escape") {
      evento.preventDefault();
      cerrar();
      return;
    }
    if (evento.key !== "Tab") return;

    const focusables = obtenerEnfocableElements(panel);
    if (focusables.length === 0) {
      evento.preventDefault();
      return;
    }
    const primero = focusables[0];
    const ultimo = focusables[focusables.length - 1];
    if (evento.shiftKey && document.activeElement === primero) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primero.focus();
    }
  };

  activoLimpieza = () => {
    document.removeEventListener("keydown", manejarKeydown);
    backdrop.onclick = null;
  };

  document.addEventListener("keydown", manejarKeydown);
  panel.querySelectorAll("[data-close-modal]").forEach((boton) => {
    boton.addEventListener("click", cerrar);
  });
  backdrop.onclick = (evento) => {
    if (evento.target === backdrop) cerrar();
  };

  if (alMount) alMount(panel, cerrar);
  vincularCarousels(panel);

  requestAnimationFrame(() => {
    if (cerrado) return;
    const focusables = obtenerEnfocableElements(panel);
    const preferred = panel.querySelector("input, select, textarea") || focusables[0] || panel;
    if (preferred && typeof preferred.focus === "function") {
      preferred.focus();
    }
  });

  return cerrar;
}

export function confirmarDialog({
  title: titulo = "Confirmar acción",
  message: mensaje,
  confirmLabel: confirmarEtiqueta = "Continuar",
  cancelLabel: cancelarEtiqueta = "Cancelar",
  danger: peligro = false
}) {
  return new Promise((resolver) => {
    let liquidado = false;
    const finish = (valor) => {
      if (liquidado) return;
      liquidado = true;
      resolver(valor);
    };

    const html = representarPlantilla("modal-confirm", {
      title: titulo,
      message: mensaje,
      confirmLabel: confirmarEtiqueta,
      cancelLabel: cancelarEtiqueta,
      confirmButtonClass: peligro ? "btn-danger-soft" : "btn-primary"
    });

    const cerrar = abrirPanel(html, (panel, cerrarPanel) => {
      panel.querySelector("#btnConfirmAccept")?.addEventListener("click", () => {
        finish(true);
        cerrarPanel();
      });
      panel.querySelector("#btnConfirmCancel")?.addEventListener("click", () => {
        finish(false);
        cerrarPanel();
      });
      panel.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => finish(false));
      });
    });

    const backdrop = document.getElementById("modalBackdrop");
    const origClick = backdrop?.onclick;
    if (backdrop) {
      backdrop.onclick = (evento) => {
        if (evento.target === backdrop) {
          finish(false);
        }
        origClick?.(evento);
      };
    }

    // Si el modal se cierra por Escape antes de resolver, aseguramos resolve(false).
    const alEscape = (evento) => {
      if (evento.key === "Escape") {
        finish(false);
        document.removeEventListener("keydown", alEscape);
      }
    };
    document.addEventListener("keydown", alEscape, { once: true });
    void cerrar;
  });
}
