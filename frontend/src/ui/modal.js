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
let activoInterrupt = null;
let activoAnteriorEnfoque = null;
const modalStack = [];
let modalOpenCount = 0;

function marcarModalAbierto() {
  modalOpenCount += 1;
  document.body.classList.add("modal-open");
}

function marcarModalCerrado() {
  modalOpenCount = Math.max(0, modalOpenCount - 1);
  if (modalOpenCount === 0) document.body.classList.remove("modal-open");
}

function obtenerEnfocableElements(container) {
  return [...container.querySelectorAll(ENFOCABLE_SELECTOR)].filter((el) => {
    if (el !== document.activeElement && el.offsetParent === null) return false;
    return typeof getComputedStyle !== "function" || getComputedStyle(el).visibility !== "hidden";
  });
}

function sincronizarDialogoAccesibilidad(backdrop, panel, abierta) {
  if (!abierta) {
    backdrop.removeAttribute("role");
    backdrop.removeAttribute("aria-modal");
    backdrop.removeAttribute("aria-labelledby");
    backdrop.removeAttribute("aria-describedby");
    return;
  }
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  const heading = panel.querySelector(".modal-head h3");
  if (heading) {
    if (!heading.id) heading.id = "modalDialogTitle";
    backdrop.setAttribute("aria-labelledby", heading.id);
  } else {
    backdrop.removeAttribute("aria-labelledby");
  }
  const descripcion = panel.querySelector("#modalConfirmMessage");
  if (descripcion?.id) {
    backdrop.setAttribute("aria-describedby", descripcion.id);
  } else {
    backdrop.removeAttribute("aria-describedby");
  }
}

/**
 * Abre un panel modal inferior reutilizable con contención de foco y soporte de apilamiento.
 * @param {string} html HTML interno del modal.
 * @param {Function} [alMount] Callback `(panel, cerrar) => void` ejecutado tras montar el contenido.
 * @param {{stack?: boolean, onInterrupt?: Function|null, initialFocusSelector?: string|null}} [opciones]
 * @returns {Function} Función idempotente para cerrar el panel actual.
 */
export function abrirPanel(html, alMount, {
  stack = false,
  onInterrupt = null,
  initialFocusSelector = null,
  dismissOnBackdrop = true
} = {}) {
  const backdrop = document.getElementById("modalBackdrop");
  const panel = document.getElementById("modalSheet");
  const anteriorEnfoque = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  if (typeof activoLimpieza === "function") {
    marcarModalCerrado();
    if (stack) {
      const fragment = document.createDocumentFragment();
      while (panel.firstChild) fragment.append(panel.firstChild);
      activoLimpieza();
      modalStack.push({
        fragment,
        anteriorEnfoque: activoAnteriorEnfoque,
        onInterrupt: activoInterrupt
      });
    } else {
      while (modalStack.length) {
        const entrada = modalStack.pop();
        entrada.onInterrupt?.();
      }
      activoInterrupt?.();
      activoLimpieza();
    }
    activoLimpieza = null;
    activoInterrupt = null;
  }

  activoInterrupt = onInterrupt;
  activoAnteriorEnfoque = anteriorEnfoque;

  panel.innerHTML = html;
  backdrop.classList.remove("hidden");
  marcarModalAbierto();
  sincronizarDialogoAccesibilidad(backdrop, panel, true);

  let cerrado = false;
  const montarEventos = (destinoAnteriorEnfoque) => {
    const manejarKeydown = (evento) => {
      if (document.querySelector(
        ".onboarding-help-backdrop, .onboarding-welcome-backdrop"
      )) return;
      if (evento.key === "Escape") {
        evento.preventDefault();
        cerrar();
        return;
      }
      if (evento.key !== "Tab") return;

      const focusables = obtenerEnfocableElements(panel);
      if (focusables.length === 0) {
        evento.preventDefault();
        panel.focus();
        return;
      }
      const primero = focusables[0];
      const ultimo = focusables[focusables.length - 1];
      if (!panel.contains(document.activeElement)) {
        evento.preventDefault();
        (evento.shiftKey ? ultimo : primero).focus();
        return;
      }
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
      if (dismissOnBackdrop && evento.target === backdrop) cerrar();
    };
    activoAnteriorEnfoque = destinoAnteriorEnfoque;
  };

  const cerrar = () => {
    if (cerrado) return;
    cerrado = true;
    activoLimpieza?.();
    activoLimpieza = null;
    activoInterrupt?.();
    activoInterrupt = null;

    if (modalStack.length > 0) {
      const padre = modalStack.pop();
      panel.replaceChildren(padre.fragment);
      sincronizarDialogoAccesibilidad(backdrop, panel, true);
      const cerrarPadre = () => {
        activoLimpieza?.();
        activoLimpieza = null;
        activoInterrupt?.();
        activoInterrupt = null;
        marcarModalCerrado();
        backdrop.classList.add("hidden");
        sincronizarDialogoAccesibilidad(backdrop, panel, false);
        panel.innerHTML = "";
        if (padre.anteriorEnfoque && typeof padre.anteriorEnfoque.focus === "function" && document.contains(padre.anteriorEnfoque)) {
          padre.anteriorEnfoque.focus();
        }
      };
      const manejarPadreKeydown = (evento) => {
        if (evento.key === "Escape") {
          evento.preventDefault();
          cerrarPadre();
          return;
        }
        if (evento.key !== "Tab") return;
        const focusables = obtenerEnfocableElements(panel);
        if (focusables.length === 0) {
          evento.preventDefault();
          panel.focus();
          return;
        }
        const primero = focusables[0];
        const ultimo = focusables[focusables.length - 1];
        if (!panel.contains(document.activeElement)) {
          evento.preventDefault();
          (evento.shiftKey ? ultimo : primero).focus();
          return;
        }
        if (evento.shiftKey && document.activeElement === primero) {
          evento.preventDefault();
          ultimo.focus();
        } else if (!evento.shiftKey && document.activeElement === ultimo) {
          evento.preventDefault();
          primero.focus();
        }
      };
      activoLimpieza = () => {
        document.removeEventListener("keydown", manejarPadreKeydown);
        backdrop.onclick = null;
      };
      activoInterrupt = padre.onInterrupt;
      activoAnteriorEnfoque = padre.anteriorEnfoque;
      document.addEventListener("keydown", manejarPadreKeydown);
      backdrop.onclick = (evento) => {
        if (evento.target === backdrop) cerrarPadre();
      };
      if (anteriorEnfoque && typeof anteriorEnfoque.focus === "function" && panel.contains(anteriorEnfoque)) {
        anteriorEnfoque.focus();
      }
      return;
    }

    marcarModalCerrado();
    backdrop.classList.add("hidden");
    sincronizarDialogoAccesibilidad(backdrop, panel, false);
    panel.innerHTML = "";
    activoAnteriorEnfoque = null;
    if (anteriorEnfoque && typeof anteriorEnfoque.focus === "function" && document.contains(anteriorEnfoque)) {
      anteriorEnfoque.focus();
    }
  };

  montarEventos(anteriorEnfoque);

  if (alMount) alMount(panel, cerrar);
  vincularCarousels(panel);

  requestAnimationFrame(() => {
    if (cerrado) return;
    const focusables = obtenerEnfocableElements(panel);
    const preferred =
      (initialFocusSelector && panel.querySelector(initialFocusSelector)) ||
      panel.querySelector("input, select, textarea") ||
      focusables[0] ||
      panel;
    if (preferred && typeof preferred.focus === "function") {
      preferred.focus();
    }
  });

  return cerrar;
}

/**
 * Muestra un diálogo modal de confirmación apilado sobre cualquier modal activo sin destruir su formulario.
 * @param {{title?: string, message: string, confirmLabel?: string, cancelLabel?: string, danger?: boolean}} opciones
 * @returns {Promise<boolean>} Resuelve `true` si el usuario confirma o `false` si cancela o cierra.
 */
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

    abrirPanel(
      html,
      (panel, cerrarPanel) => {
        panel.querySelector("#btnConfirmAccept")?.addEventListener("click", () => {
          finish(true);
          cerrarPanel();
        });
        panel.querySelector("#btnConfirmCancel")?.addEventListener("click", () => {
          finish(false);
          cerrarPanel();
        });
      },
      {
        stack: true,
        onInterrupt: () => finish(false),
        initialFocusSelector: "#btnConfirmCancel"
      }
    );
  });
}
