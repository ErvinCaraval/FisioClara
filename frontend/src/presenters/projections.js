import { formatearCOP } from "../core/formatters.js";
import { formatearFechaCorto } from "../core/periods.js";

function formatearRango(rango) {
  return `${formatearCOP(rango.minimo)} – ${formatearCOP(rango.maximo)}`;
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
    modelLabel: datos?.model === "regresion_lineal_v1"
      ? "Regresión lineal supervisada · ML"
      : "Modelo financiero",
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
      balanceClass: periodo.balance >= 0 ? "val-primary" : "val-rose"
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
