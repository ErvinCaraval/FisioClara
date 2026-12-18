const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MONTHS_PER_OPTION = Object.freeze({ "1m": 1, "3m": 3, "6m": 6, "1y": 12 });

function parseISODate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month, day };
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function utcDate(year, monthIndex, day) {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, monthIndex, day);
  return date;
}

function toISO(year, month, day) {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

function daysInMonth(year, month) {
  return utcDate(year, month, 0).getUTCDate();
}

/**
 * Suma o resta días calendario a una fecha ISO sin depender de la zona horaria local.
 * @param {string} iso Fecha base (`YYYY-MM-DD`).
 * @param {number} delta Días a sumar (o restar si es negativo).
 * @returns {string} Fecha resultante en formato ISO (`YYYY-MM-DD`).
 */
export function addDaysISO(iso, delta) {
  const { year, month, day } = parseISODate(iso);
  const date = utcDate(year, month - 1, day + delta);
  return toISO(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/**
 * Calcula la diferencia entera en días calendario entre dos fechas ISO.
 * @param {string} startISO Fecha inicial (`YYYY-MM-DD`).
 * @param {string} endISO Fecha final (`YYYY-MM-DD`).
 * @returns {number} Cantidad de días (`endISO - startISO`).
 */
export function differenceDaysISO(startISO, endISO) {
  const start = parseISODate(startISO);
  const end = parseISODate(endISO);
  return Math.round(
    (utcDate(end.year, end.month - 1, end.day).getTime() -
      utcDate(start.year, start.month - 1, start.day).getTime()) / 86400000
  );
}

/**
 * Suma meses a una fecha ancla ajustando el día al último día válido del mes destino.
 * @param {string} anchorISO Fecha base (`YYYY-MM-DD`).
 * @param {number} months Meses a sumar o restar.
 * @param {number} [anchorDayOverride] Día ancla explícito a preservar cuando sea posible.
 * @returns {string} Fecha destino en formato ISO (`YYYY-MM-DD`).
 */
export function addMonthsClampedISO(anchorISO, months, anchorDayOverride) {
  const { year, month, day } = parseISODate(anchorISO);
  const anchorDay = anchorDayOverride || day;
  const totalMonths = year * 12 + month - 1 + months;
  const destinationYear = Math.floor(totalMonths / 12);
  const destinationMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return toISO(destinationYear, destinationMonth, Math.min(anchorDay, daysInMonth(destinationYear, destinationMonth)));
}

function formatDateShort(iso) {
  const { year, month, day } = parseISODate(iso);
  return `${day} ${MONTHS_SHORT[month - 1]} ${year}`;
}

function formatRangeLabel(startISO, endISO) {
  if (startISO === endISO) return formatDateShort(startISO);
  const start = parseISODate(startISO);
  const end = parseISODate(endISO);
  if (start.year === end.year && start.month === end.month) {
    return `${start.day} al ${end.day} ${MONTHS_SHORT[start.month - 1]} ${start.year}`;
  }
  if (start.year === end.year) {
    return `${start.day} ${MONTHS_SHORT[start.month - 1]} al ${end.day} ${MONTHS_SHORT[end.month - 1]} ${start.year}`;
  }
  return `${formatDateShort(startISO)} al ${formatDateShort(endISO)}`;
}

function buildRange(start, nextStart, reference, mode, interval, previousStart, nextEnd) {
  const end = addDaysISO(nextStart, -1);
  return {
    start,
    end,
    prevStart: previousStart || addDaysISO(start, -differenceDaysISO(start, nextStart)),
    prevEnd: addDaysISO(start, -1),
    nextStart,
    nextEnd: nextEnd || addDaysISO(addDaysISO(nextStart, differenceDaysISO(start, nextStart)), -1),
    isInProgress: reference >= start && reference <= end,
    label: formatRangeLabel(start, end),
    mode,
    interval
  };
}

function buildCalendarMonthRange(start, nextStart, reference, months) {
  const previousStart = addMonthsClampedISO(start, -months, 1);
  const nextBoundary = addMonthsClampedISO(start, months * 2, 1);
  return buildRange(
    start,
    nextStart,
    reference,
    "calendario",
    1,
    previousStart,
    addDaysISO(nextBoundary, -1)
  );
}

function resolveCalendarPeriod(option, reference, weekStartDay) {
  const { year, month, day } = parseISODate(reference);

  if (option === "1d") {
    return buildRange(reference, addDaysISO(reference, 1), reference, "calendario", 1);
  }
  if (option === "7d") {
    const weekday = utcDate(year, month - 1, day).getUTCDay();
    const firstWeekday = Number.isInteger(weekStartDay) && weekStartDay >= 0 && weekStartDay <= 6
      ? weekStartDay
      : 1;
    const start = addDaysISO(reference, -((weekday - firstWeekday + 7) % 7));
    return buildRange(start, addDaysISO(start, 7), reference, "calendario", 1);
  }
  if (option === "15d") {
    const start = day <= 15 ? toISO(year, month, 1) : toISO(year, month, 16);
    const nextStart = day <= 15
      ? toISO(year, month, 16)
      : toISO(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, 1);
    const previousStart = day <= 15
      ? toISO(month === 1 ? year - 1 : year, month === 1 ? 12 : month, 16)
      : toISO(year, month, 1);
    const end = addDaysISO(nextStart, -1);
    const nextEnd = Number(nextStart.slice(-2)) === 1
      ? toISO(Number(nextStart.slice(0, 4)), Number(nextStart.slice(5, 7)), 15)
      : toISO(year, month, daysInMonth(year, month));
    return {
      ...buildRange(start, nextStart, reference, "calendario", 1, previousStart, nextEnd),
      end,
      label: formatRangeLabel(start, end)
    };
  }
  if (option === "1m") {
    const start = toISO(year, month, 1);
    const nextStart = month === 12 ? toISO(year + 1, 1, 1) : toISO(year, month + 1, 1);
    return buildCalendarMonthRange(start, nextStart, reference, 1);
  }
  if (option === "3m" || option === "6m") {
    const months = Number(option[0]);
    const firstMonth = Math.floor((month - 1) / months) * months + 1;
    const start = toISO(year, firstMonth, 1);
    const nextStart = addMonthsClampedISO(start, months, 1);
    return buildCalendarMonthRange(start, nextStart, reference, months);
  }
  const start = toISO(year, 1, 1);
  return buildCalendarMonthRange(start, toISO(year + 1, 1, 1), reference, 12);
}

function resolveAnchoredPeriod(config, reference) {
  const option = config.opcion || "1m";
  const interval = config.intervalo || 1;
  const anchor = config.fechaAncla;
  if (option === "1d" || option === "7d" || option === "15d") {
    const daysPerCycle = option === "1d" ? interval : option === "7d" ? 7 * interval : 15 * interval;
    const index = Math.floor(differenceDaysISO(anchor, reference) / daysPerCycle);
    const start = addDaysISO(anchor, index * daysPerCycle);
    return buildRange(start, addDaysISO(start, daysPerCycle), reference, "anclado", interval);
  }

  const monthsPerCycle = MONTHS_PER_OPTION[option];
  if (!monthsPerCycle) throw new RangeError("La frecuencia del período anclado no es válida.");
  const anchorParts = parseISODate(anchor);
  const referenceParts = parseISODate(reference);
  const monthDifference = (referenceParts.year - anchorParts.year) * 12 + referenceParts.month - anchorParts.month;
  let index = Math.floor(monthDifference / (monthsPerCycle * interval));
  const boundary = (cycleIndex) =>
    addMonthsClampedISO(anchor, cycleIndex * monthsPerCycle * interval, anchorParts.day);
  while (boundary(index) > reference) index -= 1;
  while (boundary(index + 1) <= reference) index += 1;
  return buildRange(
    boundary(index),
    boundary(index + 1),
    reference,
    "anclado",
    interval,
    boundary(index - 1),
    addDaysISO(boundary(index + 2), -1)
  );
}

/**
 * Resuelve inicio, fin, navegación y etiqueta de un período en modo calendario, anclado o rango exacto.
 * @param {object} [config] Configuración del período.
 * @param {string} [referenceISO] Fecha de referencia para ubicar el período activo.
 * @returns {object} Rango resuelto con fechas límite y navegabilidad.
 * @throws {TypeError|RangeError} Si faltan parámetros obligatorios o el rango es inválido.
 */
export function resolvePeriodRange(config = {}, referenceISO) {
  const reference = referenceISO || config.fechaReferencia;
  if (!reference) throw new TypeError("Se requiere una fecha de referencia válida para calcular el período.");

  const mode = config.modoPeriodo || (config.opcion === "custom" ? "rango" : "calendario");
  const interval = Number.isInteger(config.intervalo) ? config.intervalo : 1;

  if (mode === "rango") {
    const start = config.customStart;
    const end = config.customEnd;
    if (!start || !end || start > end) {
      throw new RangeError("El rango personalizado debe tener inicio y fin válidos, con inicio anterior o igual al fin.");
    }
    const length = differenceDaysISO(start, end) + 1;
    const nextStart = addDaysISO(end, 1);
    const option = config.opcion || "1m";
    const supportsAnchoredCadence =
      ["1d", "7d", "15d"].includes(option) ||
      Object.prototype.hasOwnProperty.call(MONTHS_PER_OPTION, option);
    const anchor = config.fechaAncla || start;
    const cadenceRange = supportsAnchoredCadence
      ? resolveAnchoredPeriod({
          opcion: option,
          intervalo: 1,
          fechaAncla: anchor
        }, start)
      : null;
    const followsCadence = cadenceRange?.start === start && cadenceRange.end === end;
    return {
      start,
      end,
      prevStart: followsCadence ? cadenceRange.prevStart : addDaysISO(start, -length),
      prevEnd: followsCadence ? cadenceRange.prevEnd : addDaysISO(start, -1),
      nextStart: followsCadence ? cadenceRange.nextStart : nextStart,
      nextEnd: followsCadence ? cadenceRange.nextEnd : addDaysISO(nextStart, length - 1),
      isInProgress: reference >= start && reference <= end,
      label: formatRangeLabel(start, end),
      mode,
      interval: 1
    };
  }

  if (mode === "anclado") {
    if (!config.fechaAncla || !Number.isInteger(interval) || interval < 1) {
      throw new RangeError("El período anclado requiere una frecuencia positiva y una fecha ancla válida.");
    }
    return resolveAnchoredPeriod({ ...config, intervalo: interval }, reference);
  }

  return resolveCalendarPeriod(config.opcion || "1m", reference, config.weekStartDay);
}

/**
 * Construye el identificador canónico de período financiero para un par inicio/fin ISO.
 * @param {string} startISO Fecha inicial (`YYYY-MM-DD`).
 * @param {string} endISO Fecha final (`YYYY-MM-DD`).
 * @returns {string} Identificador con formato `period_<startISO>_<endISO>`.
 */
export function createFinancialPeriodId(startISO, endISO) {
  return `period_${startISO}_${endISO}`;
}
