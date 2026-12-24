import { MONEY_PESTANA_LABELS } from "../config/constants.js";
import { formatearFechaCorto, formatearRangoEtiqueta } from "../core/periods.js";
import { representarPlantilla } from "../core/templates.js";
import { representarNavegacionPeriodo } from "./period-navigation.js";
import { representarProyecciones } from "../presenters/projections.js";

function periodoNavegacion(rango, configuracion, mostrarHoyBoton = false) {
  return representarNavegacionPeriodo(rango, configuracion, mostrarHoyBoton, "Navegación del período");
}

function controlCierrePeriodo(modelo) {
  const notaBloqueo = modelo.periodOverlap
    ? `Se cruza con un período cerrado (${formatearRangoEtiqueta(modelo.periodOverlap.inicio, modelo.periodOverlap.fin)}).`
    : !modelo.periodCanCloseByEndDate
      ? `El período termina el ${formatearFechaCorto(modelo.periodContext.fin)}. Podrás cerrarlo cuando finalice.`
    : "Sin ingresos ni gastos: registra al menos uno para cerrar.";
  const puedeCerrar = modelo.periodCanClose &&
    !modelo.periodOverlap &&
    modelo.periodCanCloseByEndDate;
  return modelo.periodClosed
    ? `<div class="period-close-status" role="status">Período cerrado · ${formatearRangoEtiqueta(modelo.periodContext.inicio, modelo.periodContext.fin)} · <a href="/historial">Ver historial</a></div>`
    : `<button type="button" class="btn-sm btn-soft period-close-button" data-close-financial-period${puedeCerrar ? "" : " disabled"}>
        <span class="period-close-main">Cerrar período seleccionado</span>
        <span class="period-close-range">${formatearRangoEtiqueta(modelo.periodContext.inicio, modelo.periodContext.fin)}</span>
        ${puedeCerrar ? "" : `<span class="period-close-disabled-note">${notaBloqueo}</span>`}
      </button>`;
}

function periodoCarousel(configuracion, section, opciones) {
  return representarPlantilla("periodCarousel", {
    section,
    options: opciones.map((opcion) => ({
      ...opcion,
      active: configuracion.opcion === opcion.id
    }))
  });
}

function formatearCompactoGraficaEtiqueta(monto, formatearCOP) {
  const abs = Math.abs(Math.round(monto || 0));
  if (abs === 0) return "$0";
  if (abs >= 1000000) return `${monto < 0 ? "-" : ""}$${(abs / 1000000).toFixed(1).replace(".0", "")}M`;
  if (abs >= 10000) return `${monto < 0 ? "-" : ""}$${Math.round(abs / 1000)}k`;
  return formatearCOP(monto);
}

function representarIngreso(modelo) {
  const {
    info: informacion,
    showTodayButton: mostrarHoyBoton,
    metrics: metricas,
    citasPendientes,
    cobros,
    incomeFilter: filtroIngreso,
    incomeFilterOptions: opcionesFiltroIngreso,
    incomeTotal: totalIngresos,
    incomeMethods: metodosIngreso,
    incomeOrigins: origenesIngreso,
    incomeSourceBreakdown: fuentesIngreso,
    formatCOP: formatearCOP,
    formatDateShort: formatearFechaCorto,
    periodOptions: periodoOpciones
  } = modelo;

  const pagoMethodsBreakdown = (metodosIngreso || []).map((elemento) => ({
    method: elemento.method,
    totalFormatted: formatearCOP(elemento.total),
    countLabel: `${elemento.count} ${elemento.count === 1 ? "mov." : "movs."}`,
    hasMoney: elemento.total > 0
  }));

  return {
    periodCarousel: periodoCarousel(
      informacion.config,
      "Ingresos",
      periodoOpciones
    ),
    periodNavigation: periodoNavegacion(informacion.range, informacion.config, mostrarHoyBoton),
    incomeTotal: formatearCOP(totalIngresos),
    incomeFilter: filtroIngreso,
    incomeFilterOptions: opcionesFiltroIngreso.map((opcion) => ({
      ...opcion,
      selected: opcion.id === filtroIngreso
    })),
    hasIncomeOrigins: origenesIngreso.some((elemento) => elemento.total !== 0),
    incomeOrigins: origenesIngreso.map((elemento) => ({
      label: elemento.label,
      totalFormatted: formatearCOP(elemento.total)
    })),
    hasIncomeSources: fuentesIngreso.length > 0,
    incomeSourceBreakdown: fuentesIngreso.map((fuente) => ({
      label: fuente.label,
      color: fuente.color,
      totalFormatted: formatearCOP(fuente.total)
    })),
    paymentCountNumber: cobros.length,
    paymentMethodsBreakdown: pagoMethodsBreakdown,
    hasMethodBreakdown: pagoMethodsBreakdown.length > 0,
    pendingTotal: formatearCOP(metricas.pendienteCobro),
    pendingCount: citasPendientes.length,
    hasPending: citasPendientes.length > 0,
    pendingRows: citasPendientes.map((cita) => ({
      id: cita.id,
      personName: cita.personName,
      status: cita.estado,
      date: formatearFechaCorto(cita.fecha),
      start: cita.inicio,
      place: cita.lugar,
      serviceSummary: cita.serviceSummary || "",
      hasPartialPayment: cita.received > 0,
      receivedFormatted: formatearCOP(cita.received),
      balance: formatearCOP(cita.saldoPendiente)
    })),
    hasPayments: cobros.length > 0,
    payments: cobros.map((pago) => ({
      id: pago.id,
      payer: pago.pagador,
      isRefund: Boolean(pago.esDevolucion),
      isAppointmentPayment: pago.isAppointmentPayment,
      isManualPayment: pago.isManualPayment,
      sourceName: pago.sourceName,
      sourceInactive: pago.sourceInactive,
      concept: pago.concepto || "",
      date: formatearFechaCorto(pago.fecha),
      method: pago.medio,
      note: pago.nota || "",
      amountClass: pago.monto < 0 ? "val-rose" : "val-primary",
      amountLabel: `${pago.monto >= 0 ? "+" : ""}${formatearCOP(pago.monto)}`
    })),
    rangeLabel: informacion.range.label
  };
}

function representarGastos(modelo) {
  const {
    scopeOptions: alcanceOpciones,
    scope: alcance,
    config: configuracion,
    range: rango,
    periodClosed: periodoCerrado,
    hasExpenseCategories: tieneCategoriasGasto,
    showTodayButton: mostrarHoyBoton,
    periodFrequency: periodoFrecuencia,
    periodMatchedTotal: periodoMatchedTotal,
    frequency: frecuencia,
    frequencyOptions: frecuenciaOpciones,
    total,
    categoryTotals: categoriaTotals,
    typeSummary: tipoResumen,
    movements: movimientos,
    hasPendingExpenses,
    pendingExpenses,
    projectedExpenseTotal: totalGastosPrevisto,
    emptyMovements: vacioMovimientos,
    scheduledExpenses: programaciones,
    hasScheduledExpenses: tieneGastosProgramados,
    formatCOP: formatearCOP,
    formatDateShort: formatearFechaCorto
  } = modelo;

  const breakdownRows = [];
  categoriaTotals.forEach(([etiqueta, monto]) => breakdownRows.push({ label: etiqueta, amount: formatearCOP(monto) }));
  const canCreateExpense = !periodoCerrado && tieneCategoriasGasto;
  const hasExpenseActionNotice = periodoCerrado || !tieneCategoriasGasto;

  return {
    scopeCarousel: representarPlantilla("expenseScopeCarousel", {
      options: alcanceOpciones.map((opcion) => ({ ...opcion, active: alcance === opcion.id }))
    }),
    periodNavigation: periodoNavegacion(rango, configuracion, mostrarHoyBoton),
    canCreateExpense,
    hasExpenseActionNotice,
    expenseActionNotice: periodoCerrado
      ? "El período está cerrado. Selecciona un período abierto para registrar o programar gastos."
      : "Primero crea una categoría en «Categorías» para poder registrar o programar gastos.",
    expenseSummaryLabel: frecuencia === "Todos" ? "Total real del período" : `Subtotal por frecuencia · ${frecuencia}`,
    expenseSummaryNote: periodoFrecuencia
      ? `Los resultados reales incluyen los gastos pagados correspondientes a este período (${formatearCOP(periodoMatchedTotal)}).`
      : "El filtro por frecuencia cambia el subtotal mostrado.",
    expenseTotal: formatearCOP(total),
    breakdownRows,
    typeSummary: tipoResumen,
    hasBreakdown: breakdownRows.length > 0,
    rangeLabel: rango.label,
    movementCount: movimientos.length,
    frequencyOptions: frecuenciaOpciones.map((etiqueta) => ({ label: etiqueta, active: frecuencia === etiqueta })),
    hasMovements: movimientos.length > 0,
    hasPendingExpenses,
    pendingExpenses,
    projectedExpenseTotal: totalGastosPrevisto,
    hasScheduledExpenses: tieneGastosProgramados,
    scheduledExpenseCount: programaciones.length,
    scheduledExpenses: programaciones.map((programacion) => ({
      ...programacion,
      recurrenceSummary: `${programacion.cadence} · ${programacion.dateRange}`,
      occurrenceSummary: `${programacion.occurrenceCount} ${
        programacion.occurrenceCount === 1 ? "gasto generado" : "gastos generados"
      }`
    })),
    movements: movimientos.map((movimiento) => ({
      id: movimiento.id,
      title: movimiento.title,
      badgeClass: "badge-indigo",
      frequency: movimiento.frequency,
      expenseType: movimiento.expenseType || "Trabajo",
      isPending: movimiento.paymentStatus === "pendiente",
      isPaid: movimiento.paymentStatus !== "pendiente",
      canMarkPaid: movimiento.paymentStatus === "pendiente" && !periodoCerrado,
      date: formatearFechaCorto(movimiento.date),
      detail: movimiento.detail,
      value: formatearCOP(movimiento.value)
    })),
    emptyMovements: vacioMovimientos
  };
}

function representarApartments(modelo) {
  const {
    info: informacion,
    showTodayButton: mostrarHoyBoton,
    metrics: metricas,
    otherApartmentsTotal: otroApartmentsTotal,
    titheConfiguration: diezmoConfiguracion,
    formatCOP: formatearCOP,
    periodOptions: periodoOpciones,
    titheDeductions: diezmoDeducciones,
    hasTitheDeductions: tieneDiezmoDeducciones
  } = modelo;
  const freqEtiqueta = metricas.activeFrequency || "del período";
  const provisionalDiezmo = Number(metricas.diezmoProvisional) || 0;
  const tieneProvisionalDiezmo = provisionalDiezmo > 0;
  const saldoEstimado = metricas.saldoEstimado ?? metricas.saldoDisponible;
  const provisionalIntervalo = metricas.diezmoProvisionalInicio && metricas.diezmoProvisionalFin
    ? `${formatearFechaCorto(metricas.diezmoProvisionalInicio)}–${formatearFechaCorto(metricas.diezmoProvisionalFin)}`
    : "";
  const provisionalBase = metricas.diezmoTipo === "porcentaje" && Number.isFinite(metricas.diezmoProvisionalBaseMonto)
    ? `${metricas.diezmoPorcentaje}% de ganancia ${formatearCOP(metricas.diezmoProvisionalBaseMonto)}`
    : "monto fijo configurado";
  const resumenRows = [
    { label: "Ingresos cobrados (Agenda)", value: formatearCOP(metricas.ingresos), valueClass: "val-primary", rowClass: "" },
    { label: `− Gastos del período (${freqEtiqueta})`, value: `− ${formatearCOP(metricas.totalGastos)}`, valueClass: "val-rose", rowClass: "" },
    { label: "= Ganancia antes del diezmo", value: formatearCOP(metricas.gananciaAntesDiezmo), valueClass: "", rowClass: "" },
    {
      label: `− ${tieneProvisionalDiezmo ? "Diezmo definitivo" : `Diezmo${
        metricas.diezmoReglaConfigurada
          ? ` (${metricas.diezmoTipo === "porcentaje" ? `${metricas.diezmoPorcentaje}%` : "monto fijo"})`
          : " (sin regla)"
      }`}`,
      value: `− ${formatearCOP(metricas.diezmoMonto)}`,
      valueClass: "val-indigo",
      rowClass: "apartments-summary-row-divider"
    },
    ...(tieneProvisionalDiezmo
      ? [{
          label: `− Diezmo provisional (estimado, aún no definitivo) · ${provisionalBase}${provisionalIntervalo ? ` · ${provisionalIntervalo}` : ""}`,
          value: `− ${formatearCOP(provisionalDiezmo)}`,
          valueClass: "val-indigo",
          rowClass: ""
        }]
      : []),
    {
      label: `= Ganancia ${tieneProvisionalDiezmo ? "estimada" : "neta"} después del diezmo`,
      value: formatearCOP(saldoEstimado),
      valueClass: "",
      rowClass: "apartments-summary-row-divider"
    },
    { label: "− Otros apartados", value: `− ${formatearCOP(otroApartmentsTotal)}`, valueClass: "val-indigo", rowClass: "" },
  ];

  return {
    periodCarousel: periodoCarousel(
      informacion.config,
      "Apartados",
      periodoOpciones
    ),
    periodNavigation: periodoNavegacion(informacion.range, informacion.config, mostrarHoyBoton),
    apartmentCallout: metricas.diezmoReglaConfigurada
      ? `el diezmo se calcula con la regla configurada (${metricas.diezmoTipo === "porcentaje" ? `${metricas.diezmoPorcentaje}%` : "monto fijo"}) sobre los ingresos menos los gastos del período con frecuencia ${freqEtiqueta}.`
      : `no hay una regla de diezmo configurada. Crea una regla para que se calcule después de restar los gastos con frecuencia ${freqEtiqueta}.`,
    apartmentSummaryRows: resumenRows,
    availableAfterApartments: formatearCOP(metricas.saldoTrasApartados),
    plannedApartments: formatearCOP(metricas.apartadosTotal),
    pendingApartments: formatearCOP(metricas.apartadosPendientes),
    hasTitheConfiguration: Boolean(diezmoConfiguracion),
    titheConfigurationValue: diezmoConfiguracion?.value || "Sin configurar",
    titheConfigurationMeta: diezmoConfiguracion
      ? `Período actual: ${diezmoConfiguracion.period} · ${diezmoConfiguracion.status}`
      : "Configura el porcentaje para el período seleccionado",
    titheDeductions: diezmoDeducciones,
    hasTitheDeductions: tieneDiezmoDeducciones,
    ruleCount: metricas.apartadosDetalle.length,
    hasRules: metricas.apartadosDetalle.length > 0,
    rules: metricas.apartadosDetalle.map((apartment) => {
      const baseEtiqueta =
        apartment.base === "d"
          ? `sobre ganancia después del diezmo (${formatearCOP(apartment.baseMonto)})`
          : apartment.base === "c" || apartment.base === "b"
            ? `sobre ganancia antes del diezmo (${formatearCOP(apartment.baseMonto)})`
            : `sobre ingresos brutos (${formatearCOP(apartment.baseMonto)})`;
      const percent =
        apartment.debia > 0
          ? Math.min(100, Math.round((apartment.entregado / apartment.debia) * 100))
          : apartment.entregado > 0
            ? 100
            : 0;
      const esUpAFecha = apartment.falta === 0 && (apartment.debia > 0 || apartment.entregado > 0);
      return {
        id: apartment.id,
        name: apartment.nombre,
        destination: apartment.destino,
        ruleValue: apartment.tipo === "porcentaje" ? `${apartment.valor}%` : formatearCOP(apartment.valor),
        due: formatearCOP(apartment.debia),
        formula:
          apartment.tipo === "porcentaje"
            ? `${apartment.valor} % ${baseEtiqueta}`
            : `Monto fijo del período (${formatearCOP(apartment.valor)})`,
        delivered: formatearCOP(apartment.entregado),
        remaining: formatearCOP(apartment.falta),
        percent,
        progressLabel: `${percent}% separado`,
        progressStyle: `width:${percent}%`,
        statusLabel: esUpAFecha ? "Al día ✓" : apartment.debia > 0 ? "Por separar" : "Sin monto aún",
        statusBadgeClass: esUpAFecha ? "badge-green" : "badge-indigo"
      };
    })
  };
}

function representarAnalisis(modelo) {
  const { config: configuracion, range: rango, showTodayButton: mostrarHoyBoton, metrics: metricas, comparisonLabel: comparacionEtiqueta, barHeight: barraHeight, formatCOP: formatearCOP, periodOptions: periodoOpciones } = modelo;
  const provisionalDiezmo = Number(metricas.diezmoProvisional) || 0;
  const diezmoTotal = metricas.diezmoMonto + provisionalDiezmo;
  const saldoEstimado = metricas.saldoEstimado ?? metricas.saldoDisponible;
  const provisionalIntervalo = metricas.diezmoProvisionalInicio && metricas.diezmoProvisionalFin
    ? `${formatearFechaCorto(metricas.diezmoProvisionalInicio)}–${formatearFechaCorto(metricas.diezmoProvisionalFin)}`
    : "";
  const provisionalBase = metricas.diezmoTipo === "porcentaje" && Number.isFinite(metricas.diezmoProvisionalBaseMonto)
    ? `${metricas.diezmoPorcentaje}% de ganancia ${formatearCOP(metricas.diezmoProvisionalBaseMonto)}`
    : "monto fijo configurado";
  const diezmoEtiqueta = !metricas.diezmoReglaConfigurada
    ? "Sin regla"
    : metricas.diezmoTipo === "porcentaje"
      ? `Diezmo ${metricas.diezmoPorcentaje}%`
      : "Diezmo";

  const barraValues = [
    {
      x: 28,
      textX: 49,
      height: barraHeight.income,
      label: "Ingresos",
      valueLabel: formatearCompactoGraficaEtiqueta(metricas.ingresos, formatearCOP),
      color: "var(--primary)"
    },
    {
      x: 104,
      textX: 125,
      height: barraHeight.expenses,
      label: "Gastos",
      valueLabel: formatearCompactoGraficaEtiqueta(metricas.totalGastos, formatearCOP),
      color: "var(--rose)"
    },
    {
      x: 180,
      textX: 201,
      height: barraHeight.tithe,
      label: provisionalDiezmo > 0 ? "Diezmo est." : diezmoEtiqueta,
      valueLabel: formatearCompactoGraficaEtiqueta(diezmoTotal, formatearCOP),
      color: "var(--indigo)"
    },
    {
      x: 256,
      textX: 277,
      height: barraHeight.available,
      label: provisionalDiezmo > 0 ? "Estimado" : "Disponible",
      valueLabel: formatearCompactoGraficaEtiqueta(saldoEstimado, formatearCOP),
      color: "var(--green)"
    }
  ].map((barra) => ({
    ...barra,
    y: 96 - barra.height,
    valueY: 96 - barra.height - 5
  }));

  const metodoHint = (metricas.ingresosPorMedio || [])
    .filter((m) => m.total !== 0)
    .map((m) => `${m.method} ${formatearCOP(m.total)}`)
    .join(" · ");

  const freqEtiqueta = metricas.activeFrequency || "del período";
  const indicators = [
    {
      name: "Ingresos del período",
      value: formatearCOP(metricas.ingresos),
      valueClass: "val-primary",
      hint: metodoHint || `${metricas.cobrosCount} cobros recibidos`
    },
    {
      name: `Gastos (${freqEtiqueta})`,
      value: formatearCOP(metricas.totalGastos),
      valueClass: "val-rose",
      hint: `Trabajo ${formatearCOP(metricas.totalGastosTrabajo)} · Personal ${formatearCOP(metricas.totalGastosPersonales)} · Sin clasificar ${formatearCOP(metricas.totalGastosSinClasificar)}`
    },
    {
      name: "Ganancia antes del diezmo",
      value: formatearCOP(metricas.gananciaAntesDiezmo),
      hint: `Ingresos cobrados − gastos (${freqEtiqueta})`
    },
    {
      name: "Resultado real antes del diezmo",
      value: formatearCOP(metricas.resultadoReal ?? metricas.gananciaAntesDiezmo),
      valueClass: "val-primary",
      hint: "Solo cobros recibidos y gastos efectivamente pagados"
    },
    {
      name: "Proyección antes del diezmo",
      value: formatearCOP(metricas.resultadoProyectado),
      valueClass: "val-indigo",
      hint: `${formatearCOP(metricas.ingresosProyectados)} recibidos y por cobrar − ${formatearCOP(metricas.gastosProyectados)} pagados y registrados pendientes de pago`
    },
    {
      name: !metricas.diezmoReglaConfigurada
        ? "Diezmo (sin regla)"
        : metricas.diezmoTipo === "porcentaje"
          ? `Diezmo definitivo (${metricas.diezmoPorcentaje}%)`
          : "Diezmo definitivo (monto fijo)",
      value: formatearCOP(metricas.diezmoMonto),
      valueClass: "val-indigo",
      hint: !metricas.diezmoReglaConfigurada
        ? "Configura una regla en Apartados para calcularlo"
        : metricas.diezmoTipo === "porcentaje"
          ? `${metricas.diezmoPorcentaje}% sobre la ganancia de los intervalos cerrados (${formatearCOP(metricas.diezmoBaseMonto)})`
          : `Monto fijo de los intervalos cerrados (${formatearCOP(metricas.diezmoMonto)})`
    },
    ...(provisionalDiezmo > 0
      ? [{
          name: "Diezmo provisional (estimado, aún no definitivo)",
          value: formatearCOP(provisionalDiezmo),
          valueClass: "val-indigo",
          hint: `Estimación ${metricas.diezmoFrecuencia || "del intervalo abierto"}${provisionalIntervalo ? ` ${provisionalIntervalo}` : ""}: ${provisionalBase}`
        }]
      : []),
    {
      name: "Citas pendientes",
      value: formatearCOP(metricas.pendienteCobro),
      hint: `${metricas.citasPendientesCobro.length} por cobrar en Agenda`
    },
    {
      name: "Citas realizadas",
      value: metricas.citasRealizadasCount,
      hint: `De ${metricas.citasCount} en el período`
    },
    {
      name: `Ganancia ${provisionalDiezmo > 0 ? "estimada" : "neta"} después del diezmo`,
      value: formatearCOP(saldoEstimado),
      valueClass: "val-primary",
      wide: true,
      hint: `Ganancia antes del diezmo (${formatearCOP(metricas.gananciaAntesDiezmo)}) − ${
        !metricas.diezmoReglaConfigurada
          ? "diezmo sin regla"
          : metricas.diezmoTipo === "porcentaje"
            ? `Diezmo ${metricas.diezmoPorcentaje}%`
            : "Diezmo fijo"
      } (${formatearCOP(metricas.diezmoMonto)})${
        provisionalDiezmo > 0 ? ` − provisional (${formatearCOP(provisionalDiezmo)})` : ""
      }`
    }
  ];

  return {
    periodCarousel: periodoCarousel(
      configuracion,
      "Análisis",
      periodoOpciones
    ),
    periodNavigation: periodoNavegacion(rango, configuracion, mostrarHoyBoton),
    comparisonLabel: comparacionEtiqueta,
    hasComparisonData: metricas.ingresos > 0 || metricas.totalGastos > 0,
    bars: barraValues,
    indicators: indicators.map((elemento) => ({
      ...elemento,
      valueClass: elemento.valueClass || ""
    }))
  };
}

/**
 * Renderiza el HTML completo de la sección Dinero a partir del view-model generado.
 * @param {object} modelo Modelo de datos construido por `crearMoneyModelo`.
 * @returns {string} HTML de la vista Dinero.
 */
export function representarMoneyVista(modelo) {
  const labels = MONEY_PESTANA_LABELS;
  const tabs = Object.entries(labels).map(([identificador, etiqueta]) => ({
    id: identificador,
    label: etiqueta,
    active: modelo.tab === identificador
  }));

  const vistaBase = {
    tabs,
    metricsUnavailable: Boolean(modelo.metricsUnavailable),
    showProjections: modelo.tab === "proyecciones",
    showIncome: modelo.tab === "ingresos",
    showExpenses: modelo.tab === "gastos",
    showApartments: modelo.tab === "apartados",
    showSummary: modelo.tab === "resumen"
  };

  if (modelo.tab === "proyecciones") {
    return representarPlantilla("money", {
      ...vistaBase,
      ...representarProyecciones(modelo),
      periodCarousel: periodoCarousel(modelo.config, "Proyecciones", modelo.periodOptions),
      periodNavigation: periodoNavegacion(modelo.range, modelo.config, modelo.showTodayButton),
      periodCloseControl: controlCierrePeriodo(modelo)
    });
  }

  Object.assign(
    vistaBase,
    modelo.tab === "ingresos"
      ? representarIngreso(modelo)
      : modelo.tab === "gastos"
        ? representarGastos(modelo)
        : modelo.tab === "apartados"
          ? representarApartments(modelo)
          : representarAnalisis(modelo)
  );

  return representarPlantilla("money", vistaBase);
}
