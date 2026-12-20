import {
  crearCompromisosFuturos,
  crearHistorialEconomico
} from "./projections/drivers.js";
import {
  medianaHistorica,
  nivelConfiabilidad,
  pronosticarSerie
} from "./projections/statistics.js";
import {
  crearEscenariosPeriodo,
  crearRangoFechas
} from "./projections/scenarios.js";

const MODEL_ID = "tendencia_financiera_robusta_v2";
const MODEL_DESCRIPTION =
  "Modelo estadístico de tendencia robusta y validación retrospectiva; integra compromisos, movimientos, devoluciones y reglas financieras configuradas.";
const MAX_BACKTEST_ORIGINS = 5;
const MONTHS_BY_OPTION = { "1m": 1, "3m": 3, "6m": 6, "1y": 12 };

function daysBetween(start, end) {
  return Math.floor(
    (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000
  ) + 1;
}

function emptyProjection(horizon) {
  return {
    model: MODEL_ID,
    modelDescription: MODEL_DESCRIPTION,
    availablePeriodCount: 0,
    trainingPeriodCount: 0,
    validationPeriodCount: 0,
    horizon,
    confidence: "Muy baja",
    confidenceExplanation: "Aún no hay períodos cerrados para aprender del historial.",
    historical: [],
    forecasts: [],
    recommendations: [{
      type: "info",
      title: "Todavía no hay períodos cerrados",
      detail: "Cierra al menos un período para generar una primera referencia."
    }]
  };
}

function validateInputs(periodCount, horizon, closedPeriodCount) {
  if (!Number.isSafeInteger(horizon) || horizon < 1 || horizon > 6) {
    throw new RangeError("El horizonte debe estar entre 1 y 6 períodos.");
  }
  if (closedPeriodCount === 0) {
    if (periodCount !== 0) {
      throw new RangeError("No hay períodos cerrados disponibles para entrenar el modelo.");
    }
    return;
  }
  if (
    !Number.isSafeInteger(periodCount) ||
    periodCount < 1 ||
    periodCount > closedPeriodCount
  ) {
    throw new RangeError(`Elige entre 1 y ${closedPeriodCount} períodos cerrados.`);
  }
}

function sumItems(items, field) {
  return items.reduce((sum, item) => sum + (Number(item[field]) || 0), 0);
}

function monthParts(date) {
  return date.split("-").map(Number);
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function dateInMonth(year, month, day) {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month, 0);
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(Math.min(day, date.getUTCDate()))}`;
}

function lastDayOfMonth(year, month) {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month, 0);
  return `${String(date.getUTCFullYear()).padStart(4, "0")}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function differenceMonths(start, end) {
  const [startYear, startMonth] = monthParts(start);
  const [endYear, endMonth] = monthParts(end);
  return (endYear - startYear) * 12 + endMonth - startMonth;
}

function periodMatchesCalendarCadence(period, reference) {
  const option = reference.option;
  const start = period.inicio;
  const end = period.fin;
  const [year, month, day] = monthParts(start);
  const duration = daysBetween(start, end);
  if (option === "1d") return duration === 1;
  if (option === "7d") {
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const firstWeekday = Number.isInteger(reference.weekStartDay) ? reference.weekStartDay : 1;
    return duration === 7 && weekday === firstWeekday;
  }
  if (option === "15d") {
    return (day === 1 && end.slice(-2) === "15") ||
      (day === 16 && Number(end.slice(-2)) >= 28);
  }
  if (MONTHS_BY_OPTION[option]) {
    const months = MONTHS_BY_OPTION[option];
    if (day !== 1 || (month - 1) % months !== 0) return false;
    const lastMonthIndex = year * 12 + month - 1 + months - 1;
    const expectedEnd = lastDayOfMonth(
      Math.floor(lastMonthIndex / 12),
      (lastMonthIndex % 12) + 1
    );
    return expectedEnd === end;
  }
  return false;
}

function periodMatchesAnchoredCadence(period, reference) {
  const option = reference.option;
  const anchor = reference.anchor || reference.start;
  const interval = Number(reference.interval) || 1;
  const duration = daysBetween(period.inicio, period.fin);
  const dayCycle = { "1d": 1, "7d": 7, "15d": 15 }[option];
  if (dayCycle) {
    const cycleDays = dayCycle * interval;
    const offset = daysBetween(anchor, period.inicio) - 1;
    return duration === cycleDays && offset % cycleDays === 0;
  }
  const months = MONTHS_BY_OPTION[option];
  if (!months) return false;
  const monthCycle = months * interval;
  const monthOffset = differenceMonths(anchor, period.inicio);
  if (monthOffset % monthCycle !== 0) return false;
  const [anchorYear, anchorMonth, anchorDay] = monthParts(anchor);
  const startMonth = anchorMonth - 1 + monthOffset;
  const expectedYear = anchorYear + Math.floor(startMonth / 12);
  const expectedMonth = ((startMonth % 12) + 12) % 12 + 1;
  const expectedStart = dateInMonth(
    expectedYear,
    expectedMonth,
    anchorDay
  );
  if (period.inicio !== expectedStart) return false;
  const nextMonth = startMonth + monthCycle;
  const nextStart = dateInMonth(
    anchorYear + Math.floor(nextMonth / 12),
    ((nextMonth % 12) + 12) % 12 + 1,
    anchorDay
  );
  return daysBetween(period.inicio, period.fin) === daysBetween(period.inicio, nextStart) - 1;
}

function periodMatchesExactRangeCadence(period, reference) {
  const selected = { inicio: reference.start, fin: reference.end };
  const cadenceReference = { ...reference, anchor: reference.start };
  if (periodMatchesCalendarCadence(selected, cadenceReference)) {
    return periodMatchesCalendarCadence(period, cadenceReference);
  }
  if (periodMatchesAnchoredCadence(selected, cadenceReference)) {
    return periodMatchesAnchoredCadence(period, cadenceReference);
  }
  return daysBetween(period.inicio, period.fin) === daysBetween(reference.start, reference.end);
}

function compatiblePeriods(state, reference) {
  return (state.periodosFinancieros || [])
    .filter((period) =>
      period.estado === "cerrado" &&
      typeof period.id === "string" &&
      typeof period.inicio === "string" &&
      typeof period.fin === "string" &&
      period.fin >= period.inicio &&
      (
        period.fin < reference.start ||
        (period.inicio === reference.start && period.fin === reference.end)
      )
    )
    .filter((period) => {
      if (!reference.option) return true;
      if (period.opcion && period.opcion !== reference.option) return false;
      if (period.opcion === reference.option) {
        return reference.mode === "anclado"
          ? periodMatchesAnchoredCadence(period, reference)
          : reference.mode === "rango"
            ? periodMatchesExactRangeCadence(period, reference)
            : periodMatchesCalendarCadence(period, reference);
      }
      if (reference.mode === "anclado") return periodMatchesAnchoredCadence(period, reference);
      if (reference.mode === "rango") return periodMatchesExactRangeCadence(period, reference);
      return periodMatchesCalendarCadence(period, reference);
    })
    .sort((a, b) => a.fin.localeCompare(b.fin) || a.inicio.localeCompare(b.inicio));
}

function scaleForecastsToRanges(model, ranges, baseDays) {
  return {
    ...model,
    forecasts: model.forecasts.map((forecast, index) => {
      const factor = ranges[index].days / baseDays;
      return {
        value: Math.round(forecast.value * factor),
        minimum: Number.isFinite(forecast.minimum)
          ? Math.max(0, Math.round(forecast.minimum * factor))
          : null,
        maximum: Number.isFinite(forecast.maximum)
          ? Math.max(0, Math.round(forecast.maximum * factor))
          : null
      };
    })
  };
}

function getExpenseCategoryModels(state, historical, horizon, periodDays, ranges) {
  const names = new Set(
    historical.flatMap((period) => Object.keys(period.nonRecurringExpensesByCategory))
  );
  const categoryMetadata = new Map(
    (state.categoriasGastos || []).map((category) => [category.nombre, category])
  );
  return [...names].map((category) => {
    const metadata = categoryMetadata.get(category);
    const series = scaleForecastsToRanges(pronosticarSerie(
      historical.map((period) =>
        (period.nonRecurringExpensesByCategory[category] || 0) / period.days
      ),
      horizon,
      periodDays
    ), ranges, periodDays);
    return {
      category,
      type: metadata?.tipo || "Sin clasificar",
      frequency: metadata?.frecuencia || "Ocasional",
      forecasts: series.forecasts
    };
  });
}

function buildRecommendationList({
  periodCount,
  forecasts,
  historical,
  incomeModel,
  periodDays
}) {
  const recommendations = [];
  if (periodCount < 3) {
    recommendations.push({
      type: "info",
      title: "Historial todavía corto",
      detail: periodCount === 1
        ? "Con un solo período el modelo ofrece una referencia suavizada; aún no puede aprender una tendencia."
        : "Con menos de tres períodos el modelo usa una referencia suavizada y no proyecta una tendencia aprendida."
    });
  } else {
    if (forecasts[0].ranges.balance?.minimo < 0) {
      recommendations.push({
        type: "warning",
        title: forecasts[0].balance < 0 ? "Posible déficit operativo" : "El resultado operativo podría ser negativo",
        detail: "El rango de incertidumbre incluye un resultado negativo. Revisa los compromisos y contrástalos con tus registros."
      });
    }
    if (incomeModel.slopePerDay < 0 && incomeModel.trendReliability >= 0.35) {
      recommendations.push({
        type: "income",
        title: "Ingresos con tendencia descendente",
        detail: "La tendencia robusta amortiguada observa una disminución en los ingresos diarios de los períodos seleccionados."
      });
    }
    const categoryNames = [...new Set(
      historical.flatMap((period) => Object.keys(period.expensesByCategory))
    )];
    const risingCategories = categoryNames
      .map((category) => {
        const values = historical.map((period) =>
          (period.expensesByCategory[category] || 0) / period.days
        );
        const trend = pronosticarSerie(values, 1, periodDays);
        return {
          category,
          increase: trend.slopePerDay * periodDays,
          reliable: trend.trendReliability >= 0.35
        };
      })
      .filter(({ increase, reliable }) => increase > 0 && reliable)
      .sort((a, b) => b.increase - a.increase)
      .slice(0, 3);
    for (const { category } of risingCategories) {
      recommendations.push({
        type: "expense",
        title: `Gasto en aumento: ${category}`,
        detail: "El historial muestra un aumento en esta categoría. Revisa si corresponde a un cambio esperado o a un costo que puedas ajustar."
      });
    }
    if (!recommendations.length) {
      recommendations.push({
        type: "positive",
        title: "Sin alertas de tendencia",
        detail: "Con los períodos seleccionados, el modelo no detecta una señal clara que requiera atención inmediata."
      });
    }
  }
  return recommendations;
}

function getIncomeSourceModels(state, historical, horizon, periodDays, ranges) {
  const sourceIds = new Set(
    historical.flatMap((period) => Object.keys(period.grossIncomeBySource))
  );
  const sourceMetadata = new Map(
    (state.fuentesIngresos || []).map((source) => [source.id, source])
  );
  return [...sourceIds].map((id) => {
    const metadata = sourceMetadata.get(id);
    const label = id === "__appointments__"
      ? "Citas"
      : id === "__unassigned__"
        ? "Ingresos sin fuente"
        : metadata?.nombre || "Fuente archivada";
    const color = /^#[\da-f]{6}$/i.test(metadata?.color || "")
      ? metadata.color
      : "#667085";
    const series = scaleForecastsToRanges(pronosticarSerie(
      historical.map((period) =>
        (period.grossIncomeBySource[id] || 0) / period.days
      ),
      horizon,
      periodDays
    ), ranges, periodDays);
    return { id, label, color, forecasts: series.forecasts };
  });
}

function allocateIncomeSources(models, offset, expectedTotal) {
  const raw = models.map((model) => ({
    id: model.id,
    label: model.label,
    color: model.color,
    amount: model.forecasts[offset].value
  }));
  const total = raw.reduce((sum, item) => sum + item.amount, 0);
  if (!raw.length || total <= 0) {
    return expectedTotal > 0
      ? [{ id: "__no-history__", label: "Sin desglose histórico", color: "#667085", amount: expectedTotal }]
      : [];
  }
  const allocation = raw.map((item) => ({
    ...item,
    amount: Math.round(item.amount / total * expectedTotal)
  }));
  allocation[0].amount += expectedTotal - allocation.reduce((sum, item) => sum + item.amount, 0);
  return allocation;
}

function cadenceLabel(option) {
  return ({
    "1d": "Diario",
    "7d": "Semanal",
    "15d": "Quincenal",
    "1m": "Mensual",
    "3m": "Trimestral",
    "6m": "Semestral",
    "1y": "Anual"
  })[option] || "Rango seleccionado";
}

export function crearProyeccionesFinancieras(state, periodCount, horizon = 3, referenceConfig = null) {
  const allClosedPeriods = (state.periodosFinancieros || [])
    .filter((period) =>
      period.estado === "cerrado" &&
      typeof period.id === "string" &&
      typeof period.inicio === "string" &&
      typeof period.fin === "string" &&
      period.fin >= period.inicio
    )
    .sort((a, b) => a.fin.localeCompare(b.fin) || a.inicio.localeCompare(b.inicio));
  const latestClosed = allClosedPeriods.at(-1);
  const reference = referenceConfig || (latestClosed
    ? {
      start: latestClosed.inicio,
      end: latestClosed.fin,
      option: latestClosed.opcion || null,
      mode: latestClosed.opcion ? "calendario" : "rango",
      interval: 1
    }
    : null);
  if (!reference) {
    validateInputs(periodCount ?? 0, horizon, 0);
    return emptyProjection(horizon);
  }
  const closedPeriods = compatiblePeriods(state, reference);
  const selectedPeriodCount = periodCount ?? Math.min(6, closedPeriods.length);
  validateInputs(selectedPeriodCount, horizon, closedPeriods.length);
  if (!closedPeriods.length) {
    const empty = emptyProjection(horizon);
    return {
      ...empty,
      referenceRange: reference,
      availablePeriodCount: 0,
      recommendations: [{
        type: "info",
        title: "No hay historial compatible",
        detail: `Cierra períodos de frecuencia ${cadenceLabel(reference.option)} anteriores o iguales al rango seleccionado.`
      }]
    };
  }

  const selectedPeriods = closedPeriods.slice(-selectedPeriodCount);
  const historical = crearHistorialEconomico(state, selectedPeriods);
  const ranges = crearRangoFechas(reference, 1, horizon)
    .map((range) => ({ ...range, option: reference.option }));
  const periodDays = Math.max(1, Math.round(medianaHistorica(ranges.map((range) => range.days))));
  const grossIncomeModel = scaleForecastsToRanges(pronosticarSerie(
    historical.map((period) => period.grossIncome / period.days),
    horizon,
    periodDays
  ), ranges, periodDays);
  const refundsModel = scaleForecastsToRanges(pronosticarSerie(
    historical.map((period) => period.refunds / period.days),
    horizon,
    periodDays
  ), ranges, periodDays);
  const nonRecurringExpenseModel = scaleForecastsToRanges(pronosticarSerie(
    historical.map((period) => period.nonRecurringExpenses / period.days),
    horizon,
    periodDays
  ), ranges, periodDays);
  const categoryModels = getExpenseCategoryModels(state, historical, horizon, periodDays, ranges);
  const incomeSourceModels = getIncomeSourceModels(state, historical, horizon, periodDays, ranges);
  const confidenceError = Math.max(
    grossIncomeModel.relativeError,
    nonRecurringExpenseModel.relativeError,
    historical.some((period) => period.refunds > 0) ? refundsModel.relativeError : 0
  );
  const confidence = nivelConfiabilidad(selectedPeriodCount, confidenceError);
  const today = state.meta?.hoyISO || reference.end;
  const commitments = crearCompromisosFuturos(state, ranges, today, {
    historicalPeriods: selectedPeriods,
    historyEnd: reference.end
  });
  const forecasts = ranges.map((range, index) => {
    const scenarioSet = crearEscenariosPeriodo({
      state,
      range,
      offset: index,
      grossForecast: grossIncomeModel,
      refundsForecast: refundsModel,
      nonRecurringForecast: nonRecurringExpenseModel,
      categoryModels,
      commitments
    });
    for (const scenario of Object.values(scenarioSet)) {
      scenario.incomeBySource = allocateIncomeSources(
        incomeSourceModels,
        index,
        scenario.grossIncome
      );
    }
    const base = scenarioSet.base;
    const gross = grossIncomeModel.forecasts[index];
    const refunds = refundsModel.forecasts[index];
    const nonRecurring = nonRecurringExpenseModel.forecasts[index];
    const periodCommitments = commitments.byPeriod[index];
    const recurring = sumItems(periodCommitments.recurringExpenses, "amount");
    const recurringMinimum = periodCommitments.recurringExpenses.reduce(
      (sum, item) => sum + (item.variable ? item.minimumAmount ?? item.amount : item.amount),
      0
    );
    const recurringMaximum = periodCommitments.recurringExpenses.reduce(
      (sum, item) => sum + (item.variable ? item.maximumAmount ?? item.amount : item.amount),
      0
    );
    const pending = sumItems(periodCommitments.pendingExpenses, "amount");
    const incomeRange = Number.isFinite(gross.minimum) && Number.isFinite(refunds.minimum)
      ? {
        minimo: gross.minimum - refunds.maximum,
        maximo: gross.maximum - refunds.minimum
      }
      : null;
    const expenseRange = Number.isFinite(nonRecurring.minimum)
      ? {
        minimo: nonRecurring.minimum + recurringMinimum + pending,
        maximo: nonRecurring.maximum + recurringMaximum + pending
      }
      : null;
    return {
      offset: index + 1,
      label: `${cadenceLabel(reference.option)} +${index + 1}`,
      start: range.start,
      end: range.end,
      ingresos: base.income,
      gastos: base.expenses,
      balance: base.operatingBalance,
      ranges: {
        ingresos: incomeRange,
        gastos: expenseRange,
        balance: incomeRange && expenseRange
          ? {
            minimo: incomeRange.minimo - expenseRange.maximo,
            maximo: incomeRange.maximo - expenseRange.minimo
          }
          : null
      },
      escenarios: scenarioSet,
      compromisos: {
        recurrentes: periodCommitments.recurringExpenses,
        pendientes: periodCommitments.pendingExpenses,
        citas: periodCommitments.appointments
      },
      pipelineCitas: {
        count: periodCommitments.appointments.length,
        outstanding: sumItems(periodCommitments.appointments, "outstanding"),
        expectedCollection: periodCommitments.appointments.every((appointment) =>
          Number.isFinite(appointment.expectedCollection)
        )
          ? sumItems(periodCommitments.appointments, "expectedCollection")
          : null
      },
      sources: {
        grossIncome: gross.value,
        refunds: refunds.value,
        nonRecurringExpenses: nonRecurring.value,
        recurringExpenses: recurring,
        pendingExpenses: pending
      }
    };
  });

  const validationPeriodCount = Math.min(
    MAX_BACKTEST_ORIGINS,
    Math.max(0, selectedPeriodCount - 3)
  );
  return {
    model: MODEL_ID,
    modelDescription: MODEL_DESCRIPTION,
    availablePeriodCount: closedPeriods.length,
    trainingPeriodCount: selectedPeriodCount,
    validationPeriodCount,
    horizon,
    targetPeriodDays: periodDays,
    targetPeriodLabel: cadenceLabel(reference.option),
    referenceRange: {
      start: reference.start,
      end: reference.end,
      option: reference.option || null,
      mode: reference.mode || "rango",
      interval: Number(reference.interval) || 1
    },
    trainingRange: {
      start: selectedPeriods[0].inicio,
      end: selectedPeriods.at(-1).fin
    },
    diagnostics: {
      meanAbsoluteError: Math.round((grossIncomeModel.meanAbsoluteError || 0) * periodDays),
      relativeError: grossIncomeModel.relativeError
    },
    confidence,
    confidenceExplanation: validationPeriodCount
      ? `Indicador orientativo calculado con ${selectedPeriodCount} períodos comparables y ${validationPeriodCount} pruebas retrospectivas; no representa una probabilidad garantizada.`
      : `No hay suficientes períodos para validar los intervalos retrospectivamente; se muestran estimaciones centrales sin atribuirles un margen de confianza inventado.`,
    historical: historical.map((period) => ({
      id: period.id,
      start: period.start,
      end: period.end,
      days: period.days,
      grossIncome: period.grossIncome,
      grossIncomeBySource: period.grossIncomeBySource,
      refunds: period.refunds,
      income: period.income,
      expenses: period.expenses,
      recurringExpenses: period.recurringExpenses,
      nonRecurringExpenses: period.nonRecurringExpenses,
      expensesByCategory: period.expensesByCategory,
      expenseTypes: period.expenseTypes,
      expenseFrequencies: period.expenseFrequencies,
      balance: period.income - period.expenses,
      appointmentCount: period.appointmentCount,
      completedAppointments: period.completedAppointments,
      missedAppointments: period.missedAppointments,
      titheDeducted: period.titheDeducted,
      titheDelivered: period.titheDelivered,
      savingsDelivered: period.savingsDelivered
    })),
    forecasts,
    recommendations: buildRecommendationList({
      periodCount,
      forecasts,
      historical,
      incomeModel: grossIncomeModel,
      periodDays
    }),
    attendance: commitments.attendance
  };
}
