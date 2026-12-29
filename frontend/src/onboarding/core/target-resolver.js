function estaVisible(elemento, enabled = false) {
  if (!elemento || !elemento.isConnected) return false;
  if (elemento.closest("[hidden]")) return false;
  const rect = elemento.getBoundingClientRect();
  const style = getComputedStyle(elemento);
  return rect.width > 0 &&
    rect.height > 0 &&
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    (!enabled || !elemento.disabled);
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
  enabled = false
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
      resolver(elemento || null);
    };

    const comprobar = () => {
      abrirDisclosuresObjetivo(selector, root);
      const elemento = encontrarElementoVisible(selector, root, enabled);
      if (elemento) finalizar(elemento);
    };

    temporizador = setTimeout(() => finalizar(null), timeout);
    intervalo = setInterval(comprobar, interval);
    if (typeof MutationObserver === "function") {
      observer = new MutationObserver(comprobar);
      observer.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "hidden", "aria-hidden", "style", "open"]
      });
    }
    comprobar();
  });
}

export async function resolverObjetivo(step, {
  navigate,
  timeout = 9000,
  root = document
} = {}) {
  const targetSelector = step?.selectors || step?.selector;
  if (!targetSelector) return null;
  if (step.route && typeof navigate === "function") {
    await navigate(step.route, step.subtab);
    await new Promise((resolver) => requestAnimationFrame(() => requestAnimationFrame(resolver)));
  }
  if (step.subtab) {
    const subtabSelector =
      step.route === "agenda"
        ? `[data-ag-tab="${step.subtab}"]`
        : step.route === "dinero"
          ? `[data-din-tab="${step.subtab}"]`
          : null;
    if (subtabSelector) {
      abrirDisclosuresObjetivo(subtabSelector, root);
      await new Promise((resolver) => requestAnimationFrame(resolver));
      const subtab = await esperarElemento(subtabSelector, { root, timeout, enabled: true });
      if (
        subtab &&
        subtab.getAttribute("aria-selected") !== "true"
      ) {
        subtab.click();
        await new Promise((resolver) => requestAnimationFrame(() => requestAnimationFrame(resolver)));
      }
    }
  }
  if (step.openSelector) {
    abrirDisclosuresObjetivo(step.openSelector, root);
    await new Promise((resolver) => requestAnimationFrame(resolver));
    const opener = await esperarElemento(step.openSelector, {
      root,
      timeout,
      enabled: true
    });
    if (!opener) return null;
    opener.click();
    await new Promise((resolver) => requestAnimationFrame(resolver));
  }
  abrirDisclosuresObjetivo(targetSelector, root);
  await new Promise((resolver) => requestAnimationFrame(resolver));
  const target = await esperarElemento(targetSelector, { root, timeout });
  return target;
}
