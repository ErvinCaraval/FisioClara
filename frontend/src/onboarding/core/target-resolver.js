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
    let nodo = elemento.parentElement;
    while (nodo) {
      if (nodo.matches?.("details[data-mobile-disclosure]")) {
        nodo.open = true;
        nodo.setAttribute("open", "");
      }
      nodo = nodo.parentElement;
    }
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
        attributeFilter: ["class", "hidden", "aria-hidden", "style"]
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
    const tabSelector =
      `[data-ag-tab="${CSS.escape(step.subtab)}"], [data-din-tab="${CSS.escape(step.subtab)}"]`;
    const deadline = Date.now() + timeout;
    let tab = null;
    while (Date.now() < deadline) {
      abrirDisclosuresObjetivo(tabSelector, root);
      tab = encontrarElementoVisible(tabSelector, root);
      if (tab) break;
      await new Promise((resolver) => setTimeout(resolver, 100));
    }
    if (tab) {
      for (let intento = 0; intento < 50; intento += 1) {
        abrirDisclosuresObjetivo(tabSelector, root);
        const actual = encontrarElementoVisible(tabSelector, root);
        if (actual?.getAttribute("aria-selected") === "true") break;
        if (actual) {
          actual.click();
        } else {
          const oculto = root.querySelectorAll(tabSelector);
          for (const candidato of oculto) {
            if (candidato.getAttribute("data-din-tab") === step.subtab ||
              candidato.getAttribute("data-ag-tab") === step.subtab) {
              candidato.click();
              break;
            }
          }
        }
        await new Promise((resolver) => setTimeout(resolver, 100));
      }
      const seleccionado = encontrarElementoVisible(tabSelector, root);
      if (seleccionado?.getAttribute("aria-selected") !== "true") {
        const tabKey = step.route === "agenda" ? "agenda" : step.route;
        history.replaceState({ tab: tabKey, subtab: step.subtab }, "", location.pathname);
        window.dispatchEvent(new PopStateEvent("popstate"));
        await new Promise((resolver) => setTimeout(resolver, 300));
      }
    }
  }
  if (step.openSelector) {
    abrirDisclosuresObjetivo(step.openSelector, root);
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
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    abrirDisclosuresObjetivo(targetSelector, root);
    const target = encontrarElementoVisible(targetSelector, root);
    if (target) return target;
    await new Promise((resolver) => setTimeout(resolver, 100));
  }
  return null;
}
