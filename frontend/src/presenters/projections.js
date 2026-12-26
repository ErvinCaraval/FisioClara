import { formatearCOP } from "../core/formatters.js";
import { formatearFechaCorto } from "../core/periods.js";

function formatearRango(rango) {
  if (!rango || !Number.isFinite(rango.minimo) || !Number.isFinite(rango.maximo)) {
    return "No hay datos suficientes para calcular un rango";
  }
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
  return `<svg class="projection-chart" viewBox="0 0 600 220" role="img" aria-label="Ingresos menos gastos por período: datos anteriores y tres posibilidades futuras"><line class="projection-chart-zero" x1="0" y1="${zeroY}" x2="600" y2="${zeroY}"/><path class="projection-chart-line is-history" d="${historyPath}"/>${futurePaths}</svg>`;
}

function createIncomeExpenseChart(data) {
  const history = (data?.historical || []).slice(-6);
  const forecasts = data?.forecasts || [];
  if (!history.length || !forecasts.length) return "";
  const historySeries = [
    { key: "income", values: history.map((period) => period.income) },
    { key: "expenses", values: history.map((period) => period.expenses) }
  ];
  const futureSeries = [
    {
      key: "income",
      values: [history.at(-1).income, ...forecasts.map((period) =>
        period.escenarios?.base?.income ?? period.ingresos
      )]
    },
    {
      key: "expenses",
      values: [history.at(-1).expenses, ...forecasts.map((period) =>
        period.escenarios?.base?.expenses ?? period.gastos
      )]
    }
  ];
  const allValues = [...historySeries, ...futureSeries].flatMap((series) => series.values);
  const minimum = Math.min(0, ...allValues);
  const maximum = Math.max(0, ...allValues);
  const pointCount = history.length + forecasts.length;
  const historyPaths = historySeries.map((series) =>
    `<path class="projection-chart-line is-${series.key}" d="${series.values
      .map((value, index) => `${index ? "L" : "M"}${chartPoint(index, value, pointCount, minimum, maximum)}`)
      .join(" ")}"/>`
  ).join("");
  const futurePaths = futureSeries.map((series) =>
    `<path class="projection-chart-line is-${series.key} is-forecast" d="${series.values
      .map((value, index) =>
        `${index ? "L" : "M"}${chartPoint(history.length - 1 + index, value, pointCount, minimum, maximum)}`
      )
      .join(" ")}"/>`
  ).join("");
  const zeroY = chartPoint(0, 0, pointCount, minimum, maximum).split(",")[1];
  return `<svg class="projection-chart" viewBox="0 0 600 220" role="img" aria-label="Ingresos y gastos de períodos anteriores y futuros"><line class="projection-chart-zero" x1="0" y1="${zeroY}" x2="600" y2="${zeroY}"/>${historyPaths}${futurePaths}</svg>`;
}

function explicarConfianza(datos) {
  if (!datos) return "";
  if (!datos.availablePeriodCount) {
    return "Aún no hay períodos cerrados para usar como referencia.";
  }
  if (datos.validationPeriodCount) {
    const cantidadPeriodos = datos.trainingPeriodCount;
    const periodo = cantidadPeriodos === 1 ? "período" : "períodos";
    return `Referencia basada en ${cantidadPeriodos} ${periodo} y ${datos.validationPeriodCount} comparaciones con resultados anteriores. No es una garantía.`;
  }
  return "Aún no hay suficientes períodos para comparar estas estimaciones con resultados anteriores. Tómalas como referencia, no como una garantía.";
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
      ? "Estimación basada en tus datos"
      : "Estimación financiera",
    modelDescription: datos
      ? "Estima resultados futuros con períodos cerrados, movimientos, devoluciones, citas, gastos programados y las reglas financieras que configuraste."
      : "",
    confidenceExplanation: explicarConfianza(datos),
    chartSvg: createBalanceChart(datos),
    incomeExpenseChartSvg: createIncomeExpenseChart(datos),
    referenceRangeLabel: datos?.referenceRange
      ? `${formatearFechaCorto(datos.referenceRange.start)} – ${formatearFechaCorto(datos.referenceRange.end)}`
      : "",
    trainingRangeLabel: datos?.trainingRange
      ? `${formatearFechaCorto(datos.trainingRange.start)} – ${formatearFechaCorto(datos.trainingRange.end)}`
      : "",
    errorMetricLabel: Number.isFinite(datos?.diagnostics?.meanAbsoluteError)
      ? `Al comparar con períodos anteriores, la estimación de ingresos se desvió en promedio ${formatearCOP(datos.diagnostics.meanAbsoluteError)} por período.`
      : "",
    hasChart: Boolean(datos?.forecasts?.length && datos?.historical?.length),
    targetPeriodLabel: datos?.targetPeriodLabel
      ? `Los períodos estimados siguen la opción ${datos.targetPeriodLabel} y empiezan después de las fechas seleccionadas.`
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
          representScenario(periodo.escenarios.base, "Intermedio", "is-base"),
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
      incomeSources: (periodo.escenarios?.base?.incomeBySource || []).map((source) => ({
        label: source.label,
        color: /^#[\da-f]{6}$/i.test(source.color || "") ? source.color : "#667085",
        amount: formatearCOP(source.amount),
        width: periodo.escenarios.base.grossIncome
          ? Math.round(source.amount / periodo.escenarios.base.grossIncome * 100)
          : 0
      })),
      hasIncomeSources: Boolean(periodo.escenarios?.base?.incomeBySource?.length),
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
      appointmentPotential: Number.isFinite(periodo.pipelineCitas?.expectedCollection)
        ? formatearCOP(periodo.pipelineCitas.expectedCollection)
        : "Sin estimación con los datos disponibles",
      appointmentAssumption: datos?.attendance?.sampleSize
        ? `Estimación basada en ${datos.attendance.sampleSize} citas realizadas${datos.attendance.collectionSampleSize
          ? ` y ${datos.attendance.collectionSampleSize} con cobro registrado`
          : ""}. Asistencia observada: ${formatRate(datos.attendance.attendanceRate)}${Number.isFinite(datos.attendance.collectionRate)
            ? `; citas con cobro registrado: ${formatRate(datos.attendance.collectionRate)}`
            : "; todavía no hay datos suficientes para estimar los cobros"}.`
        : "No hay suficientes citas realizadas para estimar los cobros; no se asigna un valor supuesto.",
      appointmentPipeline: (periodo.compromisos?.citas || [])
        .slice()
        .sort((a, b) =>
          (a.date + (a.start || "")).localeCompare(b.date + (b.start || ""))
        )
        .map((appointment) => ({
          date: formatearFechaCorto(appointment.date),
          timeLabel: appointment.start ? ` · ${appointment.start}` : "",
          personName: appointment.personName || "Paciente",
          serviceSummary: appointment.serviceSummary || "Sin servicio",
          statusLabel: appointment.status === "confirmada" ? "Confirmada" : "Programada",
          expectedCollection: Number.isFinite(appointment.expectedCollection)
            ? formatearCOP(appointment.expectedCollection)
            : "Sin estimación",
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
