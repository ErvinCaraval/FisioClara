import { TIMEZONE } from "../config/constants.js";

export function formatearCOP(monto) {
  const rounded = Math.round(monto || 0);
  const signo = rounded < 0 ? "-" : "";
  const abs = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${signo}$${abs}`;
}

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

export function normalizarTextoClave(valor) {
  return String(valor || "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function csvCell(valor) {
  const texto = typeof valor === "number" ? String(valor) : String(valor ?? "");
  const seguroTexto = typeof valor === "number" || !/^[=+\-@\t\r]/.test(texto) ? texto : `'${texto}`;
  return `"${seguroTexto.replace(/"/g, '""')}"`;
}
