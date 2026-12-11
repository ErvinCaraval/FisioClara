import { PERIODO_OPCIONES, TIMEZONE } from "../config/constants.js";
import { createFinancialPeriodId, resolvePeriodRange } from "./period-range.js";

export { createFinancialPeriodId };

const MESES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export { PERIODO_OPCIONES, PERIODO_OPCIONES as PERIOD_OPTIONS };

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

export function agregarDiasISO(iso, delta) {
  const { y, m, d } = analizarFecha(iso);
  const dt = fechaUTC(y, m - 1, d + delta);
  return aISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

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

export function formatearFechaCorto(iso) {
  if (!iso) return "";
  const { y, m, d } = analizarFecha(iso);
  return `${d} ${MESES_CORTO[m - 1]} ${y}`;
}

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

export function enRango(fechaISO, inicioISO, finISO) {
  return fechaISO >= inicioISO && fechaISO <= finISO;
}
