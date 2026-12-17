import { TIMEZONE } from "../config/constants.js";

/**
 * Formatea un monto numérico entero en pesos colombianos (COP).
 * @param {number} monto Valor monetario.
 * @returns {string}
 */
export function formatearCOP(monto) {
  const rounded = Math.round(monto || 0);
  const signo = rounded < 0 ? "-" : "";
  const abs = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${signo}$${abs}`;
}

/**
 * Construye el subtítulo de la cabecera principal para la fecha actual.
 * @param {string} iso Fecha `YYYY-MM-DD`.
 * @returns {string}
 */
export function formatearHoySubtitle(iso) {
  const [ano, mes, dia] = iso.split("-").map(Number);
  const fecha = new Date(Date.UTC(ano, mes - 1, dia, 12));
  const etiqueta = new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TIMEZONE
  }).format(fecha);
  return `${etiqueta.charAt(0).toUpperCase()}${etiqueta.slice(1)} · Resumen`;
}

/**
 * Normaliza un texto eliminando diacríticos y espacios para comparaciones insensibles.
 * @param {any} valor Texto de entrada.
 * @returns {string}
 */
export function normalizarTextoClave(valor) {
  return String(valor || "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Escapa una celda CSV y neutraliza caracteres iniciales que disparen fórmulas en hojas de cálculo.
 * @param {any} valor Valor de celda.
 * @returns {string} Celda entrecomillada segura.
 */
export function csvCell(valor) {
  if (typeof valor === "number") {
    return Number.isFinite(valor) ? `"${String(valor)}"` : '""';
  }
  const texto = String(valor ?? "");
  const seguroTexto = !/^\s*[=+\-@\t\r]/.test(texto) ? texto : `'${texto}`;
  return `"${seguroTexto.replace(/"/g, '""')}"`;
}
