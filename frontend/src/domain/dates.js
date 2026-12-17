import { agregarDiasISO } from "../core/periods.js";

export const MAX_SERIES_DIAS = 365;

/**
 * Valida que una cadena represente una fecha real en formato ISO (`YYYY-MM-DD`).
 * @param {unknown} valor Valor a comprobar.
 * @returns {boolean} `true` si la fecha es válida en calendario gregoriano.
 */
export function esValidoISOFecha(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split("-").map(Number);
  if (ano < 1) return false;
  const fecha = new Date(Date.UTC(ano, mes - 1, dia));
  fecha.setUTCFullYear(ano);
  return fecha.getUTCFullYear() === ano && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/**
 * Genera un arreglo de fechas consecutivas desde `inicioFecha` hasta `MAX_SERIES_DIAS`.
 * @param {string} inicioFecha Fecha inicial ISO (`YYYY-MM-DD`).
 * @param {number|string} diaCantidad Cantidad de días consecutivos (`1..365`).
 * @returns {string[]|null} Lista de fechas ISO consecutivas o `null` si los parámetros son inválidos.
 */
export function obtenerConsecutiveDates(inicioFecha, diaCantidad) {
  const cantidad = Number(diaCantidad);
  if (!esValidoISOFecha(inicioFecha) || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_SERIES_DIAS) {
    return null;
  }

  return Array.from({ length: cantidad }, (_, indice) => agregarDiasISO(inicioFecha, indice));
}
