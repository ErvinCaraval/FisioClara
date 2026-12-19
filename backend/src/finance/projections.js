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
  "Pronóstico diario robusto con validación retrospectiva, compromisos recurrentes, gastos pendientes y reglas financieras configuradas.";
const MAX_BACKTEST_ORIGINS = 5;

function daysBetween(start, end) {
  return Math.floor(
    (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000
  ) + 1;
}

function addDays(date, days) {
  const timestamp = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(timestamp)
    ? new Date(timestamp + days * 86_400_000).toISOString().slice(0, 10)
    : null;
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

function getExpenseCategoryModels(state, historical, horizon, periodDays) {
  const names = new Set(
    historical.flatMap((period) => Object.keys(period.nonRecurringExpensesByCategory))
  );
  const categoryMetadata = new Map(
    (state.categoriasGastos || []).map((category) => [category.nombre, category])
  );
  return [...names].map((category) => {
    const metadata = categoryMetadata.get(category);
    const series = pronosticarSerie(
      historical.map((period) =>
        (period.nonRecurringExpensesByCategory[category] || 0) / period.days
      ),
      horizon,
      periodDays
    );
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
    if (forecasts[0].ranges.balance.minimo < 0) {
      recommendations.push({
        type: "warning",
        title: forecasts[0].balance < 0 ? "Posible saldo negativo" : "El saldo podría ser negativo",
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
        const current = values.at(-1) || 0;
        return { category, increase: trend.slopePerDay * periodDays, current: current * periodDays };
      })
      .filter(({ increase, current }) =>
        increase > Math.max(1000, Math.abs(current) * 0.1)
      )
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

export function crearProyeccionesFinancieras(state, periodCount, horizon = 3) {
  const closedPeriods = (state.periodosFinancieros || [])
    .filter((period) =>
      period.estado === "cerrado" &&
      typeof period.id === "string" &&
      typeof period.inicio === "string" &&
      typeof period.fin === "string" &&
      period.fin >= period.inicio
    )
    .sort((a, b) => a.fin.localeCompare(b.fin) || a.inicio.localeCompare(b.inicio));
  validateInputs(periodCount, horizon, closedPeriods.length);
  if (!closedPeriods.length) return emptyProjection(horizon);

  const selectedPeriods = closedPeriods.slice(-periodCount);
  const historical = crearHistorialEconomico(state, selectedPeriods);
  const periodDays = Math.max(1, Math.round(medianaHistorica(historical.map((period) => period.days))));
  const grossIncomeModel = pronosticarSerie(
    historical.map((period) => period.grossIncome / period.days),
    horizon,
    periodDays
  );
  const refundsModel = pronosticarSerie(
    historical.map((period) => period.refunds / period.days),
    horizon,
    periodDays
  );
  const nonRecurringExpenseModel = pronosticarSerie(
    historical.map((period) => period.nonRecurringExpenses / period.days),
    horizon,
    periodDays
  );
  const categoryModels = getExpenseCategoryModels(state, historical, horizon, periodDays);
  const confidenceError = Math.max(
    grossIncomeModel.relativeError,
    nonRecurringExpenseModel.relativeError,
    historical.some((period) => period.refunds > 0) ? refundsModel.relativeError : 0
  );
  const confidence = nivelConfiabilidad(periodCount, confidenceError);
  const today = state.meta?.hoyISO || selectedPeriods.at(-1).fin;
  const ranges = crearRangoFechas(today, periodDays, horizon);
  const commitments = crearCompromisosFuturos(state, ranges, today);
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
    const base = scenarioSet.base;
    const gross = grossIncomeModel.forecasts[index];
    const refunds = refundsModel.forecasts[index];
    const nonRecurring = nonRecurringExpenseModel.forecasts[index];
    const periodCommitments = commitments.byPeriod[index];
    const recurring = sumItems(periodCommitments.recurringExpenses, "amount");
    const pending = sumItems(periodCommitments.pendingExpenses, "amount");
    const incomeRange = {
      minimo: gross.minimum - refunds.maximum,
      maximo: gross.maximum - refunds.minimum
    };
    const expenseRange = {
      minimo: nonRecurring.minimum + recurring + pending,
      maximo: nonRecurring.maximum + recurring + pending
    };
    return {
      offset: index + 1,
      label: `Período +${index + 1}`,
      start: range.start,
      end: range.end,
      ingresos: base.income,
      gastos: base.expenses,
      balance: base.operatingBalance,
      ranges: {
        ingresos: incomeRange,
        gastos: expenseRange,
        balance: {
          minimo: incomeRange.minimo - expenseRange.maximo,
          maximo: incomeRange.maximo - expenseRange.minimo
        }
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
        expectedCollection: sumItems(periodCommitments.appointments, "expectedCollection")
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
    Math.max(0, periodCount - 3)
  );
  return {
    model: MODEL_ID,
    modelDescription: MODEL_DESCRIPTION,
    availablePeriodCount: closedPeriods.length,
    trainingPeriodCount: periodCount,
    validationPeriodCount,
    horizon,
    targetPeriodDays: periodDays,
    confidence,
    confidenceExplanation: `Indicador orientativo calculado con ${periodCount} períodos y ${validationPeriodCount} pruebas retrospectivas; no representa una probabilidad garantizada.`,
    historical: historical.map((period) => ({
      id: period.id,
      start: period.start,
      end: period.end,
      days: period.days,
      grossIncome: period.grossIncome,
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
