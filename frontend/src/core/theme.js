import { TEMA_ALMACENAMIENTO_CLAVE } from "../config/constants.js";
import { representarPlantilla } from "./templates.js";

/**
 * Aplica el tema visual (`light` o `dark`), actualiza meta tags e iconos y guarda la preferencia.
 * @param {string} tema Tema solicitado (`dark` o `light`).
 * @returns {string} Tema efectivamente aplicado.
 */
export function aplicarTema(tema) {
  const resolved = tema === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", resolved);

  const meta = document.getElementById("metaThemeColor");
  if (meta) meta.setAttribute("content", resolved === "dark" ? "#101716" : "#08776C");

  document.querySelectorAll(".theme-icon-slot").forEach((bloque) => {
    bloque.innerHTML = representarPlantilla(resolved === "dark" ? "iconSun" : "iconMoon", {});
  });

  try {
    localStorage.setItem(TEMA_ALMACENAMIENTO_CLAVE, resolved);
  } catch {
    // Almacenamiento no disponible.
  }

  return resolved;
}

/**
 * Inicializa el tema visual a partir de `localStorage` o la preferencia del sistema.
 * @returns {string} Tema aplicado inicialmente.
 */
export function inicializarTema() {
  let guardado = null;
  try {
    guardado = localStorage.getItem(TEMA_ALMACENAMIENTO_CLAVE);
  } catch {
    // Ignorar error de acceso.
  }
  if (!guardado && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    guardado = "dark";
  }
  return aplicarTema(guardado || "light");
}

/**
 * Alterna entre modo claro y modo oscuro, notificando opcionalmente al usuario.
 * @param {Function} [alNotificar] Callback opcional que recibe el mensaje del cambio.
 * @returns {string} Nuevo tema aplicado (`light` o `dark`).
 */
export function toggleTema(alNotificar) {
  const actual = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  const siguiente = actual === "dark" ? "light" : "dark";
  aplicarTema(siguiente);
  if (typeof alNotificar === "function") {
    alNotificar(siguiente === "dark" ? "Modo oscuro activado" : "Modo claro activado");
  }
  return siguiente;
}
