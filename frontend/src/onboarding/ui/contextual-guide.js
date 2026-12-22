import { EMPTY_STATE_GUIDES } from "../config/contextual-guides.js";
import { esperarElemento } from "../core/target-resolver.js";

function crearElemento(tag, clase, texto = "") {
  const elemento = document.createElement(tag);
  if (clase) elemento.className = clase;
  if (texto) elemento.textContent = texto;
  return elemento;
}

export function crearContextualGuideManager({
  root,
  role,
  onAction
}) {
  const emptyActions = new Map();
  let observer;
  let scheduled = false;
  let destroyed = false;

  function render() {
    if (destroyed) return;
    EMPTY_STATE_GUIDES.filter((guide) =>
      !guide.roles || guide.roles.includes(role)
    ).forEach((guide) => {
      const target = document.querySelector(guide.selector);
      if (!target) {
        emptyActions.get(guide.id)?.remove();
        emptyActions.delete(guide.id);
        return;
      }
      if (emptyActions.has(guide.id)) return;
      const button = crearElemento("button", "onboarding-empty-state-action", guide.label);
      button.type = "button";
      button.addEventListener("click", () => onAction?.(guide.action));
      target.append(button);
      emptyActions.set(guide.id, button);
    });
  }

  function schedule() {
    if (scheduled || destroyed) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      render();
    });
  }

  if (typeof MutationObserver === "function") {
    observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
  }
  window.addEventListener("resize", schedule);
  schedule();

  return {
    async waitForGuide(selector, timeout = 9000) {
      return esperarElemento(selector, { timeout });
    },
    performAction(action) {
      onAction?.(action);
    },
    destroy() {
      destroyed = true;
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
      emptyActions.forEach((button) => button.remove());
      emptyActions.clear();
    }
  };
}
