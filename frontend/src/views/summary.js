import { formatearFechaCorto } from "../core/periods.js";
import { representarPersonalizacionPeriodo } from "../core/period-config.js";
import { representarPlantilla } from "../core/templates.js";
import { representarNavegacionPeriodo } from "./period-navigation.js";

/**
 * Renderiza el HTML completo de la vista Resumen general (tarjetas, KPIs y citas de hoy).
 * @param {object} modelo Parámetros y métricas construidas por `crearResumenModelo`.
 * @returns {string} HTML renderizado de Resumen.
 */
export function representarResumenVista({
  periodOptions: periodoOpciones,
  config: configuracion,
  range: rango,
  showTodayButton: mostrarHoyBoton = false,
  selectedOption: seleccionadoOpcion,
  metrics: metricas,
  metricsLoading: metricasLoading = false,
  metricsUnavailable: metricasUnavailable = false,
  contextLabel: etiquetaContexto = seleccionadoOpcion.label,
  periodCustomizationLockMessage: mensajeBloqueoPersonalizacion = "",
  periodCustomizationRestoreAvailable: restauracionDisponible = false,
  periodCustomizationRestoreLabel: etiquetaRestauracion = "Volver a las fechas anteriores",
  periodCustomizationRestoreStatusMessage: mensajeEstadoRestauracion =
    "Podrás volver a las fechas anteriores mientras el período siga vacío y abierto.",
  todayISO: hoyISO,
  todayAppointments: hoyCitas = [],
  todayOutsidePeriod: hoyFueraDelPeriodo = false,
  formatCOP: formatearCOP
}) {
  const contextoEtiqueta = etiquetaContexto;
  const provisionalDiezmo = metricasLoading ? 0 : Number(metricas.diezmoProvisional) || 0;
  const tieneProvisionalDiezmo = provisionalDiezmo > 0;
  const saldoEstimado = metricasLoading ? "—" : metricas.saldoEstimado ?? metricas.saldoDisponible;
  const provisionalIntervalo = metricas.diezmoProvisionalInicio && metricas.diezmoProvisionalFin
    ? `${formatearFechaCorto(metricas.diezmoProvisionalInicio)}–${formatearFechaCorto(metricas.diezmoProvisionalFin)}`
    : "";
  const provisionalBase = metricas.diezmoTipo === "porcentaje" && Number.isFinite(metricas.diezmoProvisionalBaseMonto)
    ? `${metricas.diezmoPorcentaje}% de ${formatearCOP(metricas.diezmoProvisionalBaseMonto)}`
    : "valor fijo configurado";
  const diezmoEtiqueta = metricasLoading
    ? "Diezmo"
    : !metricas.diezmoReglaConfigurada
    ? "Diezmo (sin regla configurada)"
    : metricas.diezmoTipo === "porcentaje"
      ? `Diezmo (${metricas.diezmoPorcentaje}% de ${formatearCOP(metricas.diezmoBaseMonto)})`
      : "Diezmo (valor fijo)";

  return representarPlantilla("summary", {
    metricsLoading: metricasLoading,
    metricsUnavailable: metricasUnavailable,
    periodOptions: periodoOpciones.map((opcion) => ({ ...opcion, active: configuracion.opcion === opcion.id })),
    periodNavigation: representarNavegacionPeriodo(
      rango,
      configuracion,
      mostrarHoyBoton,
      "Navegación del período global"
    ),
    periodCustomization: representarPersonalizacionPeriodo(configuracion, {
      locked: Boolean(mensajeBloqueoPersonalizacion),
      referenceISO: hoyISO,
      lockMessage: mensajeBloqueoPersonalizacion,
      restoreAvailable: restauracionDisponible,
      restoreLabel: etiquetaRestauracion,
      restoreStatusMessage: mensajeEstadoRestauracion
    }),
    contextLabel: contextoEtiqueta,
    selectedOptionLabel: seleccionadoOpcion.label,
    heroTitle: tieneProvisionalDiezmo ? "Ganancia estimada del período" : "Ganancia del período",
    saldoDisponible: metricasLoading ? "—" : formatearCOP(saldoEstimado),
    heroDescription: metricasLoading
      ? "Actualizando cifras del período…"
      : tieneProvisionalDiezmo
      ? `El diezmo de ${formatearCOP(provisionalDiezmo)} es un cálculo aproximado${provisionalIntervalo ? ` para ${provisionalIntervalo}` : ""}; se confirmará cuando cierres el período.`
      : metricas.diezmoReglaConfigurada
      ? `Se descuentan los gastos pagados. El diezmo (${metricas.diezmoTipo === "porcentaje" ? `${metricas.diezmoPorcentaje}%` : "valor fijo"}) se calcula sobre la ganancia resultante.`
      : "Se descuentan los gastos pagados. No hay una regla de diezmo configurada.",
    breakdownRows: [
      { label: `1. Ingresos de ${contextoEtiqueta}`, value: metricasLoading ? "—" : formatearCOP(metricas.ingresos), strong: true },
      { label: "2. − Gastos pagados del período", value: metricasLoading ? "—" : `− ${formatearCOP(metricas.totalGastos)}` },
      { label: "3. = Ganancia antes del diezmo", value: metricasLoading ? "—" : formatearCOP(metricas.gananciaAntesDiezmo), strong: true },
      { label: `4. − ${tieneProvisionalDiezmo ? "Diezmo confirmado (períodos cerrados)" : diezmoEtiqueta}`, value: metricasLoading ? "—" : `− ${formatearCOP(metricas.diezmoMonto)}` },
      ...(tieneProvisionalDiezmo
        ? [{ label: `5. − Diezmo estimado (se confirma al cerrar) · ${provisionalBase}${provisionalIntervalo ? ` · ${provisionalIntervalo}` : ""}`, value: `− ${formatearCOP(provisionalDiezmo)}` }]
        : []),
      {
        label: `${tieneProvisionalDiezmo ? "6. = Ganancia estimada" : "5. = Ganancia del período"} después del diezmo`,
        value: metricasLoading ? "—" : formatearCOP(saldoEstimado),
        strong: true,
        total: true
      }
    ],
    summaryStats: [
      {
        icon: "↗",
        tone: "summary-stat-income",
        label: "Ingresos recibidos",
        value: metricasLoading ? "—" : formatearCOP(metricas.ingresos),
        detail: metricasLoading ? "Actualizando cifras…" : `${metricas.cobrosCount} ${metricas.cobrosCount === 1 ? "cobro" : "cobros"} en el período`
      },
      {
        icon: "−",
        tone: "summary-stat-expense",
        label: "Gastos pagados",
        value: metricasLoading ? "—" : formatearCOP(metricas.totalGastos),
        detail: metricasLoading ? "Actualizando cifras…" : `Período ${seleccionadoOpcion.label.toLowerCase()}`
      },
      {
        icon: "✓",
        tone: "summary-stat-appointments",
        label: "Citas realizadas",
        value: metricasLoading ? "—" : `${metricas.citasRealizadasCount} / ${metricas.citasCount}`,
        detail: metricasLoading ? "Actualizando cifras…" : "Atendidas de las citas del período"
      },
      {
        icon: "$",
        tone: "summary-stat-pending",
        label: "Por recibir",
        value: metricasLoading ? "—" : formatearCOP(metricas.pendienteCobro),
        detail: metricasLoading ? "Actualizando cifras…" : `${metricas.citasPendientesCobro.length} citas todavía tienen saldo por cobrar`
      }
    ],
    hasTodayAppointments: hoyCitas.length > 0,
    todayOutsidePeriod: hoyFueraDelPeriodo,
    todayAppointmentsCount: hoyCitas.length,
    todayAppointments: hoyCitas.map((elemento) => ({
      ...elemento,
      statusBadgeClass: elemento.status === "realizada" ? "badge-green" : elemento.status === "confirmada" ? "badge-teal" : "badge-indigo"
    }))
  });
}
