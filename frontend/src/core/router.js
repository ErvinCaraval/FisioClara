import { NAV_TABS } from "../config/constants.js";

const RUTAS_PESTANAS = Object.freeze({
  hoy: "/resumen",
  agenda: "/agenda",
  dinero: "/dinero",
  historial: "/historial"
});

const PESTANAS_RUTAS = Object.freeze(
  Object.fromEntries([
    ...Object.entries(RUTAS_PESTANAS).map(([pestana, ruta]) => [ruta, pestana]),
    ["/", "hoy"]
  ])
);

function obtenerPestanaDesdeRuta(ruta) {
  return PESTANAS_RUTAS[ruta] || null;
}

/**
 * Inicializa el router SPA basado en rutas limpias del historial del navegador.
 * @param {object} [opciones] Callbacks (`onNavigate`) y objeto `window` inyectable.
 * @returns {{navigate: Function, getCurrentTab: Function, destroy: Function}} Controlador de navegación.
 */
export function crearRouter({ onNavigate: alNavegar, windowObject = globalThis.window } = {}) {
  if (!windowObject?.history || !windowObject.location) {
    throw new Error("El router necesita un objeto de ventana con historial y ubicación.");
  }

  let actualPestana = obtenerPestanaDesdeRuta(windowObject.location.pathname) || "hoy";

  if (windowObject.location.pathname !== RUTAS_PESTANAS[actualPestana]) {
    windowObject.history.replaceState({ tab: actualPestana }, "", RUTAS_PESTANAS[actualPestana]);
  }

  function notificarNavegacion(pestana, sub) {
    if (typeof alNavegar === "function") {
      alNavegar({ tab: pestana, sub });
    }
  }

  function obtenerActualPestana() {
    return actualPestana;
  }

  function navegar(pestana, sub) {
    actualPestana = NAV_TABS[pestana] ? pestana : "hoy";
    const ruta = RUTAS_PESTANAS[actualPestana];
    if (windowObject.location.pathname !== ruta) {
      windowObject.history.pushState({ tab: actualPestana, subtab: sub }, "", ruta);
    } else if (sub) {
      windowObject.history.replaceState({ tab: actualPestana, subtab: sub }, "", ruta);
    }
    notificarNavegacion(actualPestana, sub);
  }

  function restaurarDesdeHistorial() {
    const pestana = obtenerPestanaDesdeRuta(windowObject.location.pathname);
    if (pestana) {
      actualPestana = pestana;
    } else {
      actualPestana = "hoy";
    }
    if (windowObject.location.pathname !== RUTAS_PESTANAS[actualPestana]) {
      windowObject.history.replaceState({ tab: actualPestana }, "", RUTAS_PESTANAS[actualPestana]);
    }
    const estado = windowObject.history.state || {};
    notificarNavegacion(actualPestana, estado.subtab || estado.sub);
  }

  windowObject.addEventListener("popstate", restaurarDesdeHistorial);

  return {
    getCurrentTab: obtenerActualPestana,
    navigate: navegar,
    destroy: () => windowObject.removeEventListener("popstate", restaurarDesdeHistorial)
  };
}
