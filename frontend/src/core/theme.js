import { TEMA_ALMACENAMIENTO_CLAVE } from "../config/constants.js";
import { representarPlantilla } from "./templates.js";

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

export function toggleTema(alNotificar) {
  const actual = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  const siguiente = actual === "dark" ? "light" : "dark";
  aplicarTema(siguiente);
  if (typeof alNotificar === "function") {
    alNotificar(siguiente === "dark" ? "Modo oscuro activado" : "Modo claro activado");
  }
  return siguiente;
}
