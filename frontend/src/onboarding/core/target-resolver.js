function estaVisible(elemento, enabled = false) {
  if (!elemento || !elemento.isConnected) return false;
  if (elemento.closest("[hidden], .hidden, [aria-hidden='true'], [inert]")) return false;
  const rect = elemento.getBoundingClientRect();
  const style = getComputedStyle(elemento);
  return rect.width > 0 &&
    rect.height > 0 &&
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    (!enabled || (!elemento.disabled && elemento.getAttribute("aria-disabled") !== "true"));
}

export function encontrarElementoVisible(selector, root = document, enabled = false) {
  const selectores = Array.isArray(selector) ? selector : [selector];
  const elementos = selectores.flatMap((item) => Array.from(root.querySelectorAll(item)));
  return elementos.find((elemento) => estaVisible(elemento, enabled)) || null;
}

function abrirDisclosuresObjetivo(selector, root) {
  const selectores = Array.isArray(selector) ? selector : [selector];
  const elementos = selectores.flatMap((item) => Array.from(root.querySelectorAll(item)));
  elementos.forEach((elemento) => {
    elemento.closest("details[data-mobile-disclosure]")?.setAttribute("open", "");
  });
}

export function esperarElemento(selector, {
  root = document,
  timeout = 9000,
  interval = 100,
  enabled = false,
  signal
} = {}) {
  return new Promise((resolver) => {
    let temporizador;
    let intervalo;
    let observer;
    let terminado = false;

    const finalizar = (elemento) => {
      if (terminado) return;
      terminado = true;
      clearTimeout(temporizador);
      clearInterval(intervalo);
      observer?.disconnect();
      signal?.removeEventListener("abort", abortar);
      resolver(elemento || null);
    };
    const abortar = () => finalizar(null);
    if (signal?.aborted) {
      finalizar(null);
      return;
    }

    const comprobar = () => {
      const elemento = encontrarElementoVisible(selector, root, enabled);
      if (elemento) finalizar(elemento);
    };

    temporizador = setTimeout(() => finalizar(null), timeout);
    intervalo = setInterval(comprobar, interval);
    signal?.addEventListener("abort", abortar, { once: true });
    if (typeof MutationObserver === "function") {
      observer = new MutationObserver(comprobar);
      observer.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "hidden", "aria-hidden", "style"]
      });
    }
    comprobar();
  });
}

export async function resolverObjetivo(step, {
  navigate,
  timeout = 9000,
  root = document,
  signal
} = {}) {
  const targetSelector = step?.selectors || step?.selector;
  if (!targetSelector || signal?.aborted) return null;
  if (step.route && typeof navigate === "function") {
    await navigate(step.route, step.subtab);
    if (signal?.aborted) return null;
    await new Promise((resolver) => requestAnimationFrame(() => requestAnimationFrame(resolver)));
    if (signal?.aborted) return null;
  }
  if (step.openSelector) {
    abrirDisclosuresObjetivo(step.openSelector, root);
    const opener = await esperarElemento(step.openSelector, {
      root,
      timeout,
      enabled: true,
      signal
    });
    if (!opener || signal?.aborted) return null;
    opener.click();
    await new Promise((resolver) => requestAnimationFrame(resolver));
    if (signal?.aborted) return null;
  }
  abrirDisclosuresObjetivo(targetSelector, root);
  return esperarElemento(targetSelector, {
    root,
    timeout,
    enabled: Boolean(step.requiresEnabled),
    signal
  });
}
