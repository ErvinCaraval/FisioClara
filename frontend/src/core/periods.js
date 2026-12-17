import { PERIODO_OPCIONES, TIMEZONE } from "../config/constants.js";
import { createFinancialPeriodId, resolvePeriodRange } from "./period-range.js";

export { createFinancialPeriodId };

const MESES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export { PERIODO_OPCIONES, PERIODO_OPCIONES as PERIOD_OPTIONS };

/**
 * Obtiene la fecha actual en formato ISO (`YYYY-MM-DD`) según la zona horaria de Bogotá.
 * @param {Date} [ahora] Fecha/instante de referencia.
 * @returns {string} Fecha ISO actual.
 */
export function obtenerHoyISO(ahora = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(ahora);
  const values = Object.fromEntries(parts.map((parte) => [parte.type, parte.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

/**
 * Obtiene la hora actual (`HH:MM`, formato 24h) en la zona horaria configurada.
 * @param {Date} [ahora] Fecha/instante de referencia.
 * @returns {string} Hora formateada `HH:MM`.
 */
export function obtenerActualHoraBogota(ahora = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(ahora);
  const values = Object.fromEntries(parts.map((parte) => [parte.type, parte.value]));
  return `${values.hour}:${values.minute}`;
}

function analizarFecha(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function fechaUTC(y, indiceMes, d) {
  const fecha = new Date(0);
  fecha.setUTCHours(0, 0, 0, 0);
  fecha.setUTCFullYear(y, indiceMes, d);
  return fecha;
}

function aISO(y, m, d) {
  return `${String(y).padStart(4, "0")}-${pad2(m)}-${pad2(d)}`;
}

function diasEnMes(y, m) {
  return fechaUTC(y, m, 0).getUTCDate();
}

/**
 * Suma o resta días calendario a una fecha ISO sin depender de la zona horaria local.
 * @param {string} iso Fecha base (`YYYY-MM-DD`).
 * @param {number} delta Cantidad de días a sumar o restar.
 * @returns {string} Nueva fecha ISO.
 */
export function agregarDiasISO(iso, delta) {
  const { y, m, d } = analizarFecha(iso);
  const dt = fechaUTC(y, m - 1, d + delta);
  return aISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Calcula la diferencia en días enteros entre dos fechas ISO.
 * @param {string} inicioISO Fecha inicial (`YYYY-MM-DD`).
 * @param {string} finISO Fecha final (`YYYY-MM-DD`).
 * @returns {number} Días de diferencia (`finISO - inicioISO`).
 */
export function diferenciaDiasISO(inicioISO, finISO) {
  const a = analizarFecha(inicioISO);
  const b = analizarFecha(finISO);
  const msA = fechaUTC(a.y, a.m - 1, a.d).getTime();
  const msB = fechaUTC(b.y, b.m - 1, b.d).getTime();
  return Math.round((msB - msA) / 86400000);
}

/**
 * Suma meses conservando el día ancla original (clamping para 28/29/30/31).
 */
export function agregarMesesClamped(anclaISO, mesesAAgregar, anclaDiaSobrescribir) {
  const { y, m, d } = analizarFecha(anclaISO);
  const anclaDia = anclaDiaSobrescribir || d;
  const totalMeses = y * 12 + (m - 1) + mesesAAgregar;
  const destinoY = Math.floor(totalMeses / 12);
  const destinoM = (totalMeses % 12) + 1;
  const maxD = diasEnMes(destinoY, destinoM);
  return aISO(destinoY, destinoM, Math.min(anclaDia, maxD));
}

/**
 * Formatea una fecha ISO en etiqueta corta legible (`d mes yyyy`).
 * @param {string} iso Fecha ISO (`YYYY-MM-DD`).
 * @returns {string} Fecha corta formateada o cadena vacía.
 */
export function formatearFechaCorto(iso) {
  if (!iso) return "";
  const { y, m, d } = analizarFecha(iso);
  return `${d} ${MESES_CORTO[m - 1]} ${y}`;
}

/**
 * Formatea un rango de fechas ISO en una etiqueta compacta en español.
 * @param {string} inicioISO Fecha inicial (`YYYY-MM-DD`).
 * @param {string} finISO Fecha final (`YYYY-MM-DD`).
 * @returns {string} Etiqueta legible del rango.
 */
export function formatearRangoEtiqueta(inicioISO, finISO) {
  if (inicioISO === finISO) return formatearFechaCorto(inicioISO);
  const a = analizarFecha(inicioISO);
  const b = analizarFecha(finISO);
  if (a.y === b.y && a.m === b.m) {
    return `${a.d} al ${b.d} ${MESES_CORTO[a.m - 1]} ${a.y}`;
  }
  if (a.y === b.y) {
    return `${a.d} ${MESES_CORTO[a.m - 1]} al ${b.d} ${MESES_CORTO[b.m - 1]} ${a.y}`;
  }
  return `${formatearFechaCorto(inicioISO)} al ${formatearFechaCorto(finISO)}`;
}

/**
 * Dado una configuración de periodicidad y una fecha de referencia (refISO),
 * retorna { start, end, label, prevStart, prevEnd, isInProgress, nextStart }.
 */
export function resolverPeriodoRango(configuracion, refISO) {
  const ref = refISO || obtenerHoyISO();
  return resolvePeriodRange(configuracion, ref);
}

/**
 * Verifica si una fecha ISO está dentro de un rango inclusivo `[inicioISO, finISO]`.
 * @param {string} fechaISO Fecha a evaluar.
 * @param {string} inicioISO Límite inferior inclusivo.
 * @param {string} finISO Límite superior inclusivo.
 * @returns {boolean} `true` si la fecha pertenece al rango.
 */
export function enRango(fechaISO, inicioISO, finISO) {
  return fechaISO >= inicioISO && fechaISO <= finISO;
}
