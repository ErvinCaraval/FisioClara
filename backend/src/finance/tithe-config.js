import { agregarDiasISO } from "./calendar.js";

/**
 * Calcula los límites `[start, end]` del intervalo calendario de diezmo que contiene a `fechaISO`.
 * @param {string} frecuencia Frecuencia configurada (`Diario`, `Semanal`, `Mensual`, etc.).
 * @param {string} fechaISO Fecha de referencia `YYYY-MM-DD`.
 * @returns {{start: string, end: string}} Rango inclusivo del intervalo.
 */
export function primeroDiezmoIntervalo(frecuencia, fechaISO) {
  const [y, m, d] = fechaISO.split("-").map(Number);
  if (frecuencia === "Diario") return { start: fechaISO, end: fechaISO };
  if (frecuencia === "Semanal") {
    const dt = new Date(Date.UTC(y, m - 1, d));
    const mondayDesplazamiento = (dt.getUTCDay() - 1 + 7) % 7;
    const inicio = agregarDiasISO(fechaISO, -mondayDesplazamiento);
    return { start: inicio, end: agregarDiasISO(inicio, 6) };
  }
  if (frecuencia === "Quincenal") {
    if (d <= 15) return { start: `${y}-${String(m).padStart(2, "0")}-01`, end: `${y}-${String(m).padStart(2, "0")}-15` };
    const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { start: `${y}-${String(m).padStart(2, "0")}-16`, end: `${y}-${String(m).padStart(2, "0")}-${ultimo}` };
  }
  if (frecuencia === "Mensual") {
    const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { start: `${y}-${String(m).padStart(2, "0")}-01`, end: `${y}-${String(m).padStart(2, "0")}-${ultimo}` };
  }
  if (frecuencia === "Trimestral") {
    const inicioMes = Math.floor((m - 1) / 3) * 3 + 1;
    const finMes = inicioMes + 2;
    const ultimo = new Date(Date.UTC(y, finMes, 0)).getUTCDate();
    return { start: `${y}-${String(inicioMes).padStart(2, "0")}-01`, end: `${y}-${String(finMes).padStart(2, "0")}-${ultimo}` };
  }
  if (frecuencia === "Semestral") {
    const inicioMes = m <= 6 ? 1 : 7;
    const finMes = inicioMes + 5;
    const ultimo = new Date(Date.UTC(y, finMes, 0)).getUTCDate();
    return { start: `${y}-${String(inicioMes).padStart(2, "0")}-01`, end: `${y}-${String(finMes).padStart(2, "0")}-${ultimo}` };
  }
  const ultimo = new Date(Date.UTC(y, 12, 31)).getUTCDate();
  return { start: `${y}-01-01`, end: `${y}-12-${ultimo}` };
}

/**
 * Resuelve la versión de configuración de diezmo vigente para una fecha dada.
 * @param {Object} diezmo Objeto apartado del diezmo con `configuraciones` históricas.
 * @param {string} fechaISO Fecha objetivo `YYYY-MM-DD`.
 * @returns {Object} Configuración aplicable en esa fecha.
 */
export function obtenerDiezmoConfiguracion(diezmo, fechaISO) {
  const configs = Array.isArray(diezmo.configuraciones) ? diezmo.configuraciones : [];
  return configs
    .filter((elemento) => !elemento.fechaEfectiva || elemento.fechaEfectiva <= fechaISO)
    .sort((a, b) => (a.fechaEfectiva || "").localeCompare(b.fechaEfectiva || ""))
    .at(-1) || diezmo;
}

/**
 * Calcula el importe del diezmo según el tipo de regla (`porcentaje` o `fijo`).
 * @param {number} base Ganancia neta base para reglas porcentuales.
 * @param {"porcentaje"|"fijo"} tipo Modalidad de la regla.
 * @param {number} valor Porcentaje o monto fijo configurado.
 * @returns {number} Importe entero redondeado en pesos.
 */
export function calcularMontoDiezmo(base, tipo, valor) {
  const valorConfigurado = Number(valor);
  if (!Number.isFinite(valorConfigurado) || valorConfigurado <= 0) return 0;
  if (tipo === "porcentaje") {
    return Math.round((Math.max(0, Number(base) || 0) * valorConfigurado) / 100);
  }
  return tipo === "fijo" ? Math.round(valorConfigurado) : 0;
}
