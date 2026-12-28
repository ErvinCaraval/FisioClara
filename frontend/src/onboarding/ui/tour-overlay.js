import { crearFocusManager } from "../core/focus-manager.js";
import { encontrarElementoVisible } from "../core/target-resolver.js";

function crearElemento(tag, clase, texto = "") {
  const elemento = document.createElement(tag);
  if (clase) elemento.className = clase;
  if (texto) elemento.textContent = texto;
  return elemento;
}

function posicionTooltip(tooltip, targetRect, placement) {
  const margin = 16;
  const gap = 14;
  const width = tooltip.offsetWidth;
  const height = tooltip.offsetHeight;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const candidatos = {
    top: {
      top: targetRect.top - height - gap,
      left: targetRect.left + targetRect.width / 2 - width / 2
    },
    bottom: {
      top: targetRect.bottom + gap,
      left: targetRect.left + targetRect.width / 2 - width / 2
    },
    left: {
      top: targetRect.top + targetRect.height / 2 - height / 2,
      left: targetRect.left - width - gap
    },
    right: {
      top: targetRect.top + targetRect.height / 2 - height / 2,
      left: targetRect.right + gap
    }
  };
  const cabe = (posicion) =>
    posicion.left >= margin &&
    posicion.top >= margin &&
    posicion.left + width <= viewportWidth - margin &&
    posicion.top + height <= viewportHeight - margin;

  const preferido = candidatos[placement] || candidatos.bottom;
  const siguiente = cabe(preferido)
    ? preferido
    : Object.values(candidatos).find(cabe) || preferido;

  tooltip.style.left = `${Math.max(margin, Math.min(viewportWidth - width - margin, siguiente.left))}px`;
  tooltip.style.top = `${Math.max(margin, Math.min(viewportHeight - height - margin, siguiente.top))}px`;
}

export function crearTourOverlay({ root, onPrev, onNext, onSkip }) {
  const overlay = crearElemento("div", "onboarding-tour");
  const spotlight = crearElemento("div", "onboarding-spotlight");
  const tooltip = crearElemento("section", "onboarding-tooltip");
  tooltip.setAttribute("role", "dialog");
  tooltip.setAttribute("aria-modal", "true");
  tooltip.setAttribute("aria-labelledby", "onboardingTourTitle");
  tooltip.setAttribute("aria-describedby", "onboardingTourDescription");
  tooltip.tabIndex = -1;

  const progress = crearElemento("span", "onboarding-progress");
  const route = crearElemento("span", "onboarding-tour-route");
  const title = crearElemento("h2", "onboarding-tour-title");
  title.id = "onboardingTourTitle";
  const description = crearElemento("p", "onboarding-tour-description");
  description.id = "onboardingTourDescription";
  const example = crearElemento("aside", "onboarding-tour-example");
  example.hidden = true;
  const practiceNote = crearElemento(
    "p",
    "onboarding-tour-practice-note",
    "Modo práctica: los controles de la aplicación están protegidos. Avanza con el recorrido; no se guarda ningún dato."
  );
  const action = crearElemento("p", "onboarding-tour-action");
  const live = crearElemento("span", "onboarding-visually-hidden");
  live.setAttribute("aria-live", "polite");

  const controls = crearElemento("div", "onboarding-tour-controls");
  const skip = crearElemento("button", "btn-sm btn-ghost");
  skip.type = "button";
  skip.textContent = "Omitir";
  const previous = crearElemento("button", "btn-sm btn-soft");
  previous.type = "button";
  previous.textContent = "Anterior";
  const next = crearElemento("button", "btn-sm btn-primary");
  next.type = "button";
  controls.append(skip, previous, next);
  const content = crearElemento("div", "onboarding-tooltip-content");
  content.append(progress, route, title, description, example, practiceNote, action, live);
  tooltip.append(content, controls);
  overlay.append(spotlight, tooltip);
  root.append(overlay);

  let target = null;
  let step = null;
  let index = 0;
  let total = 1;
  let resizeObserver = null;
  let mutationObserver = null;
  let cerrado = false;
  let mobilePlacementSet = false;

  const updatePosition = () => {
    if (!target || !target.isConnected) return;
    const rect = target.getBoundingClientRect();
    spotlight.style.left = `${rect.left - 6}px`;
    spotlight.style.top = `${rect.top - 6}px`;
    spotlight.style.width = `${rect.width + 12}px`;
    spotlight.style.height = `${rect.height + 12}px`;
    spotlight.style.borderRadius = `${Math.min(18, parseFloat(getComputedStyle(target).borderRadius) || 12)}px`;

    if (window.matchMedia("(max-width: 767px)").matches) {
      tooltip.classList.add("is-mobile");
      if (!mobilePlacementSet) {
        tooltip.classList.toggle(
          "is-mobile-top",
          rect.top + rect.height / 2 > window.innerHeight / 2
        );
        mobilePlacementSet = true;
      }
      tooltip.style.left = "";
      tooltip.style.top = "";
      return;
    }
    tooltip.classList.remove("is-mobile", "is-mobile-top");
    posicionTooltip(tooltip, rect, step?.placement || "bottom");
  };

  const actualizar = () => requestAnimationFrame(updatePosition);
  const manejarScroll = () => actualizar();
  const manejarResize = () => actualizar();

  document.addEventListener("scroll", manejarScroll, true);
  window.addEventListener("resize", manejarResize);

  const focusManager = crearFocusManager(tooltip, {
    initialFocusSelector: ".btn-primary",
    onEscape: () => onSkip?.(),
    onArrowLeft: () => onPrev?.(),
    onArrowRight: () => onNext?.()
  });

  function render({ targetElement, stepData, stepIndex, stepTotal, routeLabel, nextLabel }) {
    mobilePlacementSet = false;
    target = targetElement;
    step = stepData;
    index = stepIndex;
    total = stepTotal;
    progress.textContent = `${index + 1} de ${total}`;
    route.textContent = routeLabel || "";
    route.hidden = !routeLabel;
    title.textContent = step.title;
    description.textContent = step.description;
    example.replaceChildren();
    if (step.example) {
      example.hidden = false;
      const exampleTitle = crearElemento("strong", "", step.example.title);
      const exampleList = document.createElement("ul");
      for (const detail of step.example.details) {
        exampleList.append(crearElemento("li", "", detail));
      }
      example.append(exampleTitle, exampleList);
    } else {
      example.hidden = true;
    }
    action.textContent = `Sugerencia: ${step.action}`;
    live.textContent = `${routeLabel ? `${routeLabel}. ` : ""}Paso ${index + 1} de ${total}: ${step.title}`;
    previous.disabled = index === 0;
    next.textContent = nextLabel || (index === total - 1 ? "Finalizar" : "Siguiente");

    resizeObserver?.disconnect();
    mutationObserver?.disconnect();
    if (typeof ResizeObserver === "function") {
      resizeObserver = new ResizeObserver(actualizar);
      resizeObserver.observe(target);
    }
    if (typeof MutationObserver === "function") {
      mutationObserver = new MutationObserver(() => {
        if (target?.isConnected) return;
        const replacement = encontrarElementoVisible(step?.selectors || step?.selector);
        if (!replacement) {
          spotlight.hidden = true;
          return;
        }
        target = replacement;
        spotlight.hidden = false;
        resizeObserver?.observe(target);
        actualizar();
      });
      mutationObserver.observe(document.body, { childList: true, subtree: true });
    }

      const dialog = target.closest("dialog");
      (dialog || root).append(overlay);
    target.scrollIntoView({
      block: "center",
      inline: "nearest",
      behavior: "auto"
    });
    actualizar();
    focusManager.focus();
  }

  previous.addEventListener("click", () => onPrev?.());
  next.addEventListener("click", () => onNext?.());
  skip.addEventListener("click", () => onSkip?.());

  function destroy() {
    if (cerrado) return;
    cerrado = true;
    resizeObserver?.disconnect();
    mutationObserver?.disconnect();
    document.removeEventListener("scroll", manejarScroll, true);
    window.removeEventListener("resize", manejarResize);
    focusManager.destroy();
    overlay.remove();
  }

  return {
    render,
    setPaused(paused) {
      overlay.classList.toggle("is-paused", paused);
      overlay.toggleAttribute("inert", paused);
      if (paused) overlay.setAttribute("aria-hidden", "true");
      else overlay.removeAttribute("aria-hidden");
    },
    destroy
  };
}
