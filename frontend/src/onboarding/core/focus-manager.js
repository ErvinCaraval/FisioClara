const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])"
].join(",");

function obtenerEnfocable(container) {
  return [...container.querySelectorAll(FOCUSABLE_SELECTOR)].filter((elemento) => {
    const rect = elemento.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

export function crearFocusManager(container, {
  initialFocusSelector,
  onEscape,
  onArrowLeft,
  onArrowRight,
  restoreFocus = true
} = {}) {
  const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  function enfocarInicial() {
    const preferred = initialFocusSelector
      ? container.querySelector(initialFocusSelector)
      : null;
    const focusables = obtenerEnfocable(container);
    (preferred || focusables[0] || container).focus({ preventScroll: true });
  }

  function manejarKeydown(evento) {
    const overlaySuperior = document.querySelector(
      ".onboarding-help-backdrop, .onboarding-welcome-backdrop"
    );
    if (overlaySuperior && !overlaySuperior.contains(container)) return;

    if (evento.key === "Escape" && typeof onEscape === "function") {
      evento.preventDefault();
      evento.stopImmediatePropagation();
      onEscape();
      return;
    }
    if (evento.key === "ArrowLeft" && typeof onArrowLeft === "function") {
      evento.preventDefault();
      onArrowLeft();
      return;
    }
    if (evento.key === "ArrowRight" && typeof onArrowRight === "function") {
      evento.preventDefault();
      onArrowRight();
      return;
    }
    if (evento.key !== "Tab") return;

    const focusables = obtenerEnfocable(container);
    if (!focusables.length) {
      evento.preventDefault();
      container.focus();
      return;
    }
    const primero = focusables[0];
    const ultimo = focusables[focusables.length - 1];
    if (!container.contains(document.activeElement)) {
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
  }

  document.addEventListener("keydown", manejarKeydown);
  requestAnimationFrame(enfocarInicial);

  return {
    destroy() {
      document.removeEventListener("keydown", manejarKeydown);
      if (restoreFocus && anterior?.isConnected) anterior.focus({ preventScroll: true });
    },
    focus: enfocarInicial
  };
}
