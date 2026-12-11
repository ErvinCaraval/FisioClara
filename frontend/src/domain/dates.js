import { agregarDiasISO } from "../core/periods.js";

export const MAX_SERIES_DIAS = 365;

export function esValidoISOFecha(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split("-").map(Number);
  if (ano < 1) return false;
  const fecha = new Date(Date.UTC(ano, mes - 1, dia));
  fecha.setUTCFullYear(ano);
  return fecha.getUTCFullYear() === ano && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

export function obtenerConsecutiveDates(inicioFecha, diaCantidad) {
  const cantidad = Number(diaCantidad);
  if (!esValidoISOFecha(inicioFecha) || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_SERIES_DIAS) {
    return null;
  }

  return Array.from({ length: cantidad }, (_, indice) => agregarDiasISO(inicioFecha, indice));
}
