import { formatearCOP } from "../core/formatters.js";
import { formatearFechaCorto } from "../core/periods.js";

function formatearRango(rango) {
  return `${formatearCOP(rango.minimo)} – ${formatearCOP(rango.maximo)}`;
}

function chartPoint(index, value, count, minimum, maximum) {
  const x = count <= 1 ? 300 : index * 600 / (count - 1);
  const spread = Math.max(1, maximum - minimum);
  const y = 200 - ((value - minimum) / spread) * 160;
  return `${x.toFixed(1)},${y.toFixed(1)}`;
}

function createBalanceChart(data) {
  const history = (data?.historical || []).slice(-6);
  const forecasts = data?.forecasts || [];
  if (!history.length || !forecasts.length) return "";
  const lastBalance = history.at(-1).balance;
  const series = [
    { key: "history", values: history.map((period) => period.balance) },
    ...["prudente", "base", "favorable"].map((scenario) => ({
      key: scenario,
      values: [lastBalance, ...forecasts.map((period) =>
        period.escenarios?.[scenario]?.operatingBalance ?? period.balance
      )]
    }))
  ];
  const allValues = series.flatMap((item) => item.values);
  const pointCount = history.length + forecasts.length;
  const minimum = Math.min(0, ...allValues);
  const maximum = Math.max(0, ...allValues);
  const historyPath = series[0].values
    .map((value, index) => `${index ? "L" : "M"}${chartPoint(index, value, pointCount, minimum, maximum)}`)
    .join(" ");
  const futureStart = history.length - 1;
  const futurePaths = series.slice(1).map((item) => {
    const values = [lastBalance, ...item.values.slice(1)];
    return `<path class="projection-chart-line is-${item.key}" d="${values
      .map((value, index) =>
        `${index ? "L" : "M"}${chartPoint(futureStart + index, value, pointCount, minimum, maximum)}`
      )
      .join(" ")}"/>`;
  }).join("");
  const zeroY = chartPoint(0, 0, pointCount, minimum, maximum).split(",")[1];
  return `<svg class="projection-chart" viewBox="0 0 600 220" role="img" aria-label="Saldo operativo histórico y tres escenarios futuros"><line class="projection-chart-zero" x1="0" y1="${zeroY}" x2="600" y2="${zeroY}"/><path class="projection-chart-line is-history" d="${historyPath}"/>${futurePaths}</svg>`;
}

function representScenario(scenario, name, className) {
  return {
    name,
    className,
    grossIncome: formatearCOP(scenario.grossIncome),
    refunds: formatearCOP(scenario.refunds),
    income: formatearCOP(scenario.income),
    expenses: formatearCOP(scenario.expenses),
    operatingBalance: formatearCOP(scenario.operatingBalance),
    tithe: formatearCOP(scenario.tithe),
    savings: formatearCOP(scenario.savings),
    disposable: formatearCOP(scenario.disposableBalance),
    disposableClass: scenario.disposableBalance >= 0 ? "val-primary" : "val-rose"
  };
}

function formatRate(rate) {
  return `${Math.round((Number(rate) || 0) * 100)}%`;
}

/**
 * Adapta los datos de proyecciones financieras del servidor al formato esperado por la plantilla de Dinero.
 * @param {object} modelo Submodelo de proyecciones generado por `crearMoneyModelo`.
 * @returns {object} Propiedades listas para renderizado HTML.
 */
export function representarProyecciones(modelo) {
  const datos = modelo.projectionData;
  const historicos = (datos?.historical || []).slice(-8).reverse();
  return {
    periodCount: modelo.closedPeriodCount,
    hasClosedPeriods: modelo.closedPeriodCount > 0,
    selectedPeriodCount: modelo.projectionPeriodCount,
    horizon: modelo.projectionHorizon,
    horizons: Array.from({ length: 6 }, (_, index) => ({
      value: index + 1,
      label: `${index + 1} ${index === 0 ? "período" : "períodos"}`,
      selected: modelo.projectionHorizon === index + 1
    })),
    isLoading: modelo.projectionLoading,
    hasError: Boolean(modelo.projectionError),
    errorMessage: modelo.projectionError || "",
    hasNoClosedPeriods: modelo.closedPeriodCount === 0,
    hasResults: Boolean(datos?.forecasts?.length),
    confidence: datos?.confidence || "—",
    confidenceClass: datos?.confidence === "Alta"
      ? "projection-confidence-high"
      : datos?.confidence === "Media"
        ? "projection-confidence-medium"
        : "projection-confidence-low",
    modelLabel: datos?.model === "tendencia_financiera_robusta_v2"
      ? "Pronóstico financiero robusto"
      : "Modelo financiero",
    modelDescription: datos?.modelDescription || "",
    confidenceExplanation: datos?.confidenceExplanation || "",
    chartSvg: createBalanceChart(datos),
    hasChart: Boolean(datos?.forecasts?.length && datos?.historical?.length),
    targetPeriodLabel: datos?.targetPeriodDays
      ? `Duración equivalente: ${datos.targetPeriodDays} días`
      : "",
    forecasts: (datos?.forecasts || []).map((periodo) => ({
      ...periodo,
      dateRange: periodo.start && periodo.end
        ? `${formatearFechaCorto(periodo.start)} – ${formatearFechaCorto(periodo.end)}`
        : "",
      incomeFormatted: formatearCOP(periodo.ingresos),
      expenseFormatted: formatearCOP(periodo.gastos),
      balanceFormatted: formatearCOP(periodo.balance),
      incomeRange: formatearRango(periodo.ranges.ingresos),
      expenseRange: formatearRango(periodo.ranges.gastos),
      balanceRange: periodo.ranges.balance
        ? formatearRango(periodo.ranges.balance)
        : "",
      balanceClass: periodo.balance >= 0 ? "val-primary" : "val-rose",
      scenarios: periodo.escenarios
        ? [
          representScenario(periodo.escenarios.prudente, "Prudente", "is-prudent"),
          representScenario(periodo.escenarios.base, "Central", "is-base"),
          representScenario(periodo.escenarios.favorable, "Favorable", "is-favorable")
        ]
        : [],
      expenseCategories: (periodo.escenarios?.base?.expensesByCategory || [])
        .slice()
        .sort((a, b) => b.amount - a.amount)
        .map((item) => ({
          category: item.category,
          type: item.type || "Sin clasificar",
          frequency: item.frequency || "Ocasional",
          amount: formatearCOP(item.amount),
          width: periodo.escenarios.base.expenses
            ? Math.round(item.amount / periodo.escenarios.base.expenses * 100)
            : 0
        })),
      hasExpenseCategories: Boolean(periodo.escenarios?.base?.expensesByCategory?.length),
      recurringCommitments: (periodo.compromisos?.recurrentes || []).map((item) => ({
        name: item.name,
        date: formatearFechaCorto(item.date),
        amount: formatearCOP(item.amount)
      })),
      pendingCommitments: (periodo.compromisos?.pendientes || []).map((item) => ({
        name: item.name,
        date: formatearFechaCorto(item.date),
        amount: formatearCOP(item.amount)
      })),
      hasCommitments: Boolean(
        periodo.compromisos?.recurrentes?.length || periodo.compromisos?.pendientes?.length
      ),
      appointmentCount: periodo.pipelineCitas?.count || 0,
      appointmentPotential: formatearCOP(periodo.pipelineCitas?.expectedCollection || 0),
      appointmentAssumption: datos?.attendance?.sampleSize
        ? `Basado en ${datos.attendance.sampleSize} citas finalizadas: ${formatRate(datos.attendance.attendanceRate)} de asistencia y ${formatRate(datos.attendance.collectionRate)} de cobro.`
        : "Sin historial de citas finalizadas: se usan supuestos iniciales de 75% de asistencia y 80% de cobro.",
      appointmentPipeline: (periodo.compromisos?.citas || [])
        .slice()
        .sort((a, b) =>
          (a.date + (a.start || "")).localeCompare(b.date + (b.start || ""))
        )
        .map((appointment) => ({
          date: formatearFechaCorto(appointment.date),
          timeLabel: appointment.start ? ` · ${appointment.start}` : "",
          personName: appointment.personName || "Cliente",
          serviceSummary: appointment.serviceSummary || "Sin servicio",
          statusLabel: appointment.status === "confirmada" ? "Confirmada" : "Programada",
          expectedCollection: formatearCOP(appointment.expectedCollection),
          outstanding: formatearCOP(appointment.outstanding)
        })),
      hasAppointmentPipeline: Boolean(periodo.pipelineCitas?.count),
      hasAppointmentDetails: Boolean(periodo.compromisos?.citas?.length),
      savingsAllocations: (periodo.escenarios?.base?.savingsAllocations || []).map((rule) => ({
        name: rule.name,
        destination: rule.destination,
        frequency: rule.frequency,
        amount: formatearCOP(rule.amount)
      })),
      hasSavingsAllocations: Boolean(periodo.escenarios?.base?.savingsAllocations?.length)
    })),
    hasRecommendations: Boolean(datos?.recommendations?.length),
    recommendations: (datos?.recommendations || []).map((recommendation) => ({
      ...recommendation,
      className: `projection-recommendation-${recommendation.type}`
    })),
    hasHistory: historicos.length > 0,
    history: historicos.map((periodo) => ({
      dateRange: `${formatearFechaCorto(periodo.start)} – ${formatearFechaCorto(periodo.end)}`,
      daysLabel: `${periodo.days} días`,
      income: formatearCOP(periodo.income),
      expenses: formatearCOP(periodo.expenses),
      balance: formatearCOP(periodo.balance)
    }))
  };
}
