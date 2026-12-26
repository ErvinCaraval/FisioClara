import { GASTO_FREQUENCIES, PERIODO_FRECUENCIA_POR_OPCION, PERIODO_OPCIONES } from "../config/constants.js";
import { formatearCOP } from "../core/formatters.js";
import { diferenciaDiasISO, formatearFechaCorto, resolverPeriodoRango } from "../core/periods.js";
import { obtenerCitaServicioIds } from "../domain/appointments.js";
import { obtenerGastoFrecuencia, obtenerGastoTipo } from "../domain/expense-display.js";
import { obtenerMontoRecibidoForCita } from "../domain/payments.js";
import { mismosAjustesPorPeriodo } from "../core/period-config.js";
import {
  buscarPeriodoCerradoSuperpuesto,
  crearContextoPeriodo,
  movimientoPerteneceAlPeriodo,
  periodoTieneIngresosOGastos
} from "../core/financial-periods.js";

function crearRangoResolver(estado, periodoOrigen) {
  const referenciaFecha = estado.config.selectorGlobal.fechaReferencia || estado.meta.hoyISO;

  return function obtenerActivoRango(modClave) {
    const moduloConfiguracion = estado.config.periodicidades?.[modClave];
    const globalConfiguracion = estado.config.selectorGlobal;
    const clavesConfiguracion = [
      "opcion",
      "modoPeriodo",
      "intervalo",
      "fechaAncla",
      "customStart",
      "customEnd"
    ];
    const sameConfiguracion =
      moduloConfiguracion &&
      clavesConfiguracion.every(
        (clave) => (moduloConfiguracion[clave] ?? null) === (globalConfiguracion[clave] ?? null)
      ) &&
      mismosAjustesPorPeriodo(
        moduloConfiguracion?.ajustesPorPeriodo,
        globalConfiguracion.ajustesPorPeriodo
      );
    const usarOwn = periodoOrigen === "propio" && moduloConfiguracion && !sameConfiguracion;
    const configuracion = usarOwn ? moduloConfiguracion : globalConfiguracion;

    return {
      config: configuracion,
      range: resolverPeriodoRango(configuracion, referenciaFecha),
      isOwn: Boolean(usarOwn),
      hasDifferentOwn: Boolean(moduloConfiguracion && !sameConfiguracion),
      ownLabel: moduloConfiguracion ? moduloConfiguracion.opcion : ""
    };
  };
}

function crearIngresoModelo(estado, obtenerActivoRango, servidorMetricas, filtroIngreso = "all") {
  const filtroIngresoActual = ["all", "manual", "appointments"].includes(filtroIngreso)
    ? filtroIngreso
    : "all";
  const informacion = obtenerActivoRango("ingresos");
  const contextoPeriodo = crearContextoPeriodo(informacion.config, informacion.range);
  const fuentes = estado.fuentesIngresos || [];
  const fuentesPorId = new Map(fuentes.map((fuente) => [fuente.id, fuente]));
  const todosCobros = (estado.cobros || [])
    .filter((pago) => movimientoPerteneceAlPeriodo(pago, contextoPeriodo, pago.fecha))
    .map((pago) => {
      const fuente = fuentesPorId.get(pago.fuenteIngresoId);
      return {
        ...pago,
        sourceName: fuente?.nombre || "",
        sourceColor: fuente?.color || "",
        sourceInactive: Boolean(fuente && !fuente.activa),
        isAppointmentPayment: Boolean(pago.citaId || pago.origen === "cita"),
        isManualPayment: !pago.citaId && pago.origen !== "cita"
      };
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const cobros = todosCobros.filter((pago) => {
    if (filtroIngresoActual === "appointments") return pago.isAppointmentPayment;
    if (filtroIngresoActual === "manual") return pago.isManualPayment;
    return true;
  });

  const metricas = servidorMetricas || {
    ingresos: 0,
    ingresosPorMedio: [],
    pendienteCobro: 0,
    citasPendientesCobro: [],
    cobrosCount: 0,
    activeFrequency: null
  };
  const totalCobrosFiltrado = cobros.reduce((suma, pago) => suma + Number(pago.monto || 0), 0);
  const metodosFiltrados = filtroIngresoActual === "all" && servidorMetricas
    ? metricas.ingresosPorMedio
    : [...cobros.reduce((grupos, pago) => {
        const metodo = pago.medio || "Sin medio";
        const grupo = grupos.get(metodo) || { method: metodo, total: 0, count: 0 };
        grupo.total += Number(pago.monto || 0);
        grupo.count += 1;
        grupos.set(metodo, grupo);
        return grupos;
      }, new Map()).values()];
  const resumenOrigenes = [
    {
      label: "Citas",
      total: cobros.filter((pago) => pago.isAppointmentPayment).reduce((suma, pago) => suma + Number(pago.monto || 0), 0)
    },
    {
      label: "Manuales",
      total: cobros.filter((pago) => pago.isManualPayment).reduce((suma, pago) => suma + Number(pago.monto || 0), 0)
    }
  ];
  const desgloseFuentes = [...cobros.reduce((grupos, pago) => {
    const fuenteId = pago.fuenteIngresoId || "__sin_fuente__";
    if (fuenteId === "__sin_fuente__" && !pago.isManualPayment) return grupos;
    const grupo = grupos.get(fuenteId) || {
      id: pago.fuenteIngresoId,
      label: pago.sourceName || "Sin fuente",
      color: pago.sourceColor || "#94a3b8",
      total: 0
    };
    grupo.total += Number(pago.monto || 0);
    grupos.set(fuenteId, grupo);
    return grupos;
  }, new Map()).values()];
  const opcionesFiltroIngreso = [
    { id: "all", label: "Todos los ingresos" },
    { id: "manual", label: "Ingresos manuales" },
    { id: "appointments", label: "Citas" }
  ];
  const citasPendientes = [...metricas.citasPendientesCobro]
    .sort((a, b) => (a.fecha + a.inicio).localeCompare(b.fecha + b.inicio))
    .map((cita) => {
      const servicioResumen = obtenerCitaServicioIds(cita)
        .map((identificador) => (estado.servicios || []).find((s) => s.id === identificador)?.nombre)
        .filter(Boolean)
        .join(" · ");
      const recibido = obtenerMontoRecibidoForCita(estado.cobros, cita.id);
      return {
        ...cita,
        personName:
          (estado.pacientes || []).find((persona) => persona.id === cita.pacienteId)?.nombre || "Paciente",
        serviceSummary: servicioResumen,
        received: recibido
      };
    });

  return {
    tab: "ingresos",
    info: informacion,
    periodContext: contextoPeriodo,
    cobros,
    incomeFilter: filtroIngresoActual,
    incomeFilterOptions: opcionesFiltroIngreso,
    incomeTotal: servidorMetricas
      ? filtroIngresoActual === "all" ? metricas.ingresos : totalCobrosFiltrado
      : 0,
    incomeMethods: metodosFiltrados,
    incomeOrigins: resumenOrigenes,
    incomeSourceBreakdown: desgloseFuentes,
    metrics: metricas,
    citasPendientes
  };
}

function crearGastoModelo(estado, frecuencia, servidorMetricas) {
  const configuracion = estado.config.selectorGlobal;
  const rango = resolverPeriodoRango(configuracion, configuracion.fechaReferencia || estado.meta.hoyISO);
  const contextoPeriodo = crearContextoPeriodo(configuracion, rango);
  const otroGastos = (estado.otrosGastos || [])
    .filter((gasto) => {
      const fecha = gasto.estadoPago === "pendiente"
        ? gasto.fechaOcurrencia || gasto.fecha
        : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
      return movimientoPerteneceAlPeriodo(gasto, contextoPeriodo, fecha);
    })
    .filter((gasto) => frecuencia === "Todos" || obtenerGastoFrecuencia(estado, gasto) === frecuencia)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  const movimientos = otroGastos.map((gasto) => ({
      id: gasto.id,
      date: gasto.estadoPago === "pendiente"
        ? gasto.fechaOcurrencia || gasto.fecha
        : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha,
      value: gasto.valor,
      title: gasto.categoria,
      frequency: obtenerGastoFrecuencia(estado, gasto),
      expenseType: obtenerGastoTipo(estado, gasto),
      paymentStatus: gasto.estadoPago || "pagado",
      detail: gasto.nota || ""
    })).sort((a, b) => b.date.localeCompare(a.date));
  const unidadesFrecuencia = {
    Diario: "día(s)",
    Semanal: "semana(s)",
    Quincenal: "quincena(s)",
    Mensual: "mes(es)",
    Trimestral: "trimestre(s)",
    Semestral: "semestre(s)",
    Anual: "año(s)"
  };
  const programaciones = (estado.gastosRecurrentes || [])
    .filter((programacion) => !programacion.periodoId || programacion.periodoId === contextoPeriodo.id)
    .map((programacion) => ({
      id: programacion.id,
      name: programacion.nombre,
      category: programacion.categoria,
      cadence: `Cada ${programacion.intervalo} ${unidadesFrecuencia[programacion.frecuencia]}`,
      amount: formatearCOP(programacion.valor),
      amountType: programacion.tipoImporte === "variable" ? "Valor variable" : "Valor fijo",
      dateRange: `${formatearFechaCorto(programacion.fechaInicio)}${
        programacion.fechaFin ? ` – ${formatearFechaCorto(programacion.fechaFin)}` : " · Sin fecha final"
      }`,
      status: programacion.estado,
      statusLabel: programacion.estado === "activa"
        ? "Activa"
        : programacion.estado === "suspendida" ? "Suspendida" : "Finalizada",
      statusClass: programacion.estado === "activa" ? "badge-green" : "badge-indigo",
      toggleLabel: programacion.estado === "activa" ? "Suspender" : "Reanudar",
      canToggle: programacion.estado !== "finalizada",
      occurrenceCount: (programacion.ocurrencias || []).filter((ocurrencia) => !ocurrencia.omitida).length
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  const periodoFrecuencia = PERIODO_FRECUENCIA_POR_OPCION[configuracion.opcion] || null;
  const tieneCategoriasGasto = (estado.categoriasGastos || []).length > 0;
  const periodoMatchedMetricas = servidorMetricas || {
    totalGastos: 0,
    gastosPorFrecuencia: {},
    gastosPorCategoriaYFrecuencia: {},
    gastosPorTipoYFrecuencia: {},
    totalGastosPendientes: 0
  };
  const gastosPendientes = servidorMetricas
    ? otroGastos
      .filter((gasto) => gasto.estadoPago === "pendiente")
      .reduce((suma, gasto) => suma + Math.round(Number(gasto.valor) || 0), 0)
    : 0;
  const frecuenciaTotals = periodoMatchedMetricas.gastosPorFrecuencia || {};
  const categoriaTotals = periodoMatchedMetricas.gastosPorCategoriaYFrecuencia || {};
  const tipoTotals = frecuencia === "Todos"
    ? { Trabajo: periodoMatchedMetricas.totalGastosTrabajo || 0, Personal: periodoMatchedMetricas.totalGastosPersonales || 0, "Sin clasificar": periodoMatchedMetricas.totalGastosSinClasificar || 0 }
    : periodoMatchedMetricas.gastosPorTipoYFrecuencia?.[frecuencia] || { Trabajo: 0, Personal: 0, "Sin clasificar": 0 };
  const seleccionadoCategorias = frecuencia === "Todos"
    ? periodoMatchedMetricas.gastosPorCategoria || {}
    : categoriaTotals[frecuencia] || {};
  const total = frecuencia === "Todos"
    ? periodoMatchedMetricas.totalGastos || 0
    : frecuenciaTotals[frecuencia] || 0;
  const totalPrevisto = total + gastosPendientes;
  return {
    tab: "gastos",
    config: configuracion,
    range: rango,
    periodContext: contextoPeriodo,
    scopeOptions: PERIODO_OPCIONES,
    scope: configuracion.opcion,
    periodFrequency: periodoFrecuencia,
    periodMatchedTotal: periodoMatchedMetricas.totalGastos,
    hasExpenseCategories: tieneCategoriasGasto,
    frequency: frecuencia,
    frequencyOptions: ["Todos", ...GASTO_FREQUENCIES],
    total,
    typeSummary: Object.entries(tipoTotals).map(([etiqueta, monto]) => ({
      label: etiqueta,
      amount: formatearCOP(monto)
    })),
    categoryTotals: Object.entries(seleccionadoCategorias).sort(([a], [b]) => a.localeCompare(b, "es")),
    movements: movimientos,
    scheduledExpenses: programaciones,
    hasScheduledExpenses: programaciones.length > 0,
    emptyMovements:
      frecuencia === "Todos"
        ? `No hay gastos registrados en ${rango.label}.`
        : `No hay gastos con la opción «${frecuencia}» en ${rango.label}.`,
    hasPendingExpenses: gastosPendientes > 0,
    pendingExpenses: formatearCOP(gastosPendientes),
    projectedExpenseTotal: formatearCOP(totalPrevisto)
  };
}

function crearApartmentsModelo(estado, obtenerActivoRango, servidorMetricas) {
  const informacion = obtenerActivoRango("apartados");
  const metricas = servidorMetricas || {
    ingresos: 0,
    totalGastos: 0,
    gananciaAntesDiezmo: 0,
    diezmoReglaConfigurada: false,
    diezmoTipo: null,
    diezmoPorcentaje: 0,
    diezmoBaseMonto: 0,
    diezmoMonto: 0,
    saldoDisponible: 0,
    saldoTrasApartados: 0,
    apartadosDetalle: [],
    apartadosTotal: 0,
    apartadosPendientes: 0
  };
  const diezmo = (estado.apartados || []).find(
    (elemento) => elemento.id === "apa_diezmo" || (elemento.nombre || "").trim().toLocaleLowerCase() === "diezmo"
  );
  const diezmoConfiguracion = diezmo
    ? {
        id: diezmo.id,
        name: diezmo.nombre || "Diezmo",
        value: diezmo.tipo === "porcentaje" ? `${diezmo.valor}%` : formatearCOP(diezmo.valor),
        period: informacion.range.label,
        status: diezmo.estado || "activa"
      }
    : null;
  const diezmoDeducciones = (diezmo?.deducciones || [])
    .filter((elemento) => elemento.inicio <= informacion.range.end && elemento.fin >= informacion.range.start)
    .sort((a, b) => b.inicio.localeCompare(a.inicio))
    .map((elemento) => ({
      id: elemento.id,
      range: `${formatearFechaCorto(elemento.inicio)} – ${formatearFechaCorto(elemento.fin)}`,
      status: elemento.estado || "definitivo",
      amount: formatearCOP(elemento.monto),
      base: formatearCOP(elemento.gananciaNeta),
      percentage: elemento.porcentaje === null ? "Valor fijo" : `${elemento.porcentaje}%`
    }));

  return {
    tab: "apartados",
    info: informacion,
    metrics: metricas,
    titheConfiguration: diezmoConfiguracion,
    titheDeductions: diezmoDeducciones,
    hasTitheDeductions: diezmoDeducciones.length > 0,
    otherApartmentsTotal: metricas.apartadosTotal
  };
}

function crearAnalisisModelo(estado, servidorMetricas, anteriorMetricas) {
  const configuracion = estado.config.selectorGlobal;
  const rango = resolverPeriodoRango(configuracion, configuracion.fechaReferencia || estado.meta.hoyISO);
  const metricas = servidorMetricas || {
    ingresos: 0,
    totalGastos: 0,
    totalGastosTrabajo: 0,
    totalGastosPersonales: 0,
    totalGastosSinClasificar: 0,
    diezmoMonto: 0,
    diezmoProvisional: 0,
    diezmoReglaConfigurada: false,
    diezmoTipo: null,
    diezmoPorcentaje: 0,
    diezmoBaseMonto: 0,
    saldoDisponible: 0,
    gananciaAntesDiezmo: 0,
    resultadoReal: 0,
    resultadoProyectado: 0,
    ingresosProyectados: 0,
    gastosProyectados: 0,
    ingresosPorMedio: [],
    cobrosCount: 0,
    pendienteCobro: 0,
    citasPendientesCobro: [],
    citasCount: 0,
    citasRealizadasCount: 0,
    activeFrequency: null
  };
  const anterior = anteriorMetricas || { ingresos: 0 };
  const totalDias = Math.max(1, diferenciaDiasISO(rango.start, rango.end) + 1);
  const esEnProgress = estado.meta.hoyISO >= rango.start && estado.meta.hoyISO <= rango.end;
  const transcurridoDias = esEnProgress ? Math.max(1, diferenciaDiasISO(rango.start, estado.meta.hoyISO) + 1) : totalDias;
  const ingresoDiferencia = metricas.ingresos - anterior.ingresos;
  const comparacionEtiqueta =
    esEnProgress && transcurridoDias < totalDias
      ? `En curso · día ${transcurridoDias} de ${totalDias}`
      : anterior.ingresos > 0
      ? `${ingresoDiferencia >= 0 ? "+" : ""}${Math.round((ingresoDiferencia / anterior.ingresos) * 100)}% vs. anterior`
        : "Sin base previa";

  const maxBarra = Math.max(
    1,
    metricas.ingresos,
    metricas.totalGastos,
    Math.max(0, metricas.diezmoMonto + (metricas.diezmoProvisional || 0)),
    Math.max(0, metricas.saldoEstimado ?? metricas.saldoDisponible)
  );
  const barraHeight = (valor) => Math.max(8, Math.round((Math.max(0, valor) / maxBarra) * 82));

  return {
    tab: "resumen",
    config: configuracion,
    range: rango,
    metrics: metricas,
    comparisonLabel: comparacionEtiqueta,
    barHeight: {
      income: barraHeight(metricas.ingresos),
      expenses: barraHeight(metricas.totalGastos),
      tithe: barraHeight(metricas.diezmoMonto + (metricas.diezmoProvisional || 0)),
      available: barraHeight(metricas.saldoEstimado ?? metricas.saldoDisponible)
    }
  };
}

function mismaCadencia(periodo, configuracion, rango) {
  if (periodo.opcion && periodo.opcion !== configuracion.opcion) return false;
  const coincideConPeriodo = (ajustes) => {
    const resuelto = resolverPeriodoRango(ajustes, periodo.inicio);
    return resuelto.start === periodo.inicio && resuelto.end === periodo.fin;
  };
  const coincideConReferencia = (ajustes) => {
    const resuelto = resolverPeriodoRango(ajustes, rango.start);
    return resuelto.start === rango.start && resuelto.end === rango.end;
  };
  const calendario = {
    opcion: configuracion.opcion,
    modoPeriodo: "calendario",
    weekStartDay: configuracion.weekStartDay
  };
  if (configuracion.modoPeriodo === "anclado") {
    return coincideConPeriodo({
      ...configuracion,
      fechaReferencia: periodo.inicio
    });
  }
  if (configuracion.modoPeriodo !== "rango") return coincideConPeriodo(calendario);
  if (coincideConReferencia(calendario)) return coincideConPeriodo(calendario);
  const anclado = {
    opcion: configuracion.opcion,
    modoPeriodo: "anclado",
    intervalo: 1,
    fechaAncla: configuracion.fechaAncla || rango.start
  };
  try {
    if (coincideConReferencia(anclado)) return coincideConPeriodo(anclado);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  return periodo.fin >= periodo.inicio &&
    diferenciaDiasISO(periodo.inicio, periodo.fin) === diferenciaDiasISO(rango.start, rango.end);
}

function crearProyeccionesModelo(estado, {
  projectionData: datosProyeccion = null,
  projectionPeriodCount: cantidadPeriodos = 0,
  projectionHorizon: horizonte = 3,
  projectionLoading: cargando = false,
  projectionError: error = null
}) {
  const configuracion = estado.config.selectorGlobal;
  const referencia = configuracion.fechaReferencia || estado.meta.hoyISO;
  const rango = resolverPeriodoRango(configuracion, referencia);
  const contextoPeriodo = crearContextoPeriodo(configuracion, rango);
  const periodosCerrados = (estado.periodosFinancieros || [])
    .filter((periodo) =>
      periodo.estado === "cerrado" &&
      (
        periodo.fin < rango.start ||
        (periodo.inicio === rango.start && periodo.fin === rango.end)
      ) &&
      mismaCadencia(periodo, configuracion, rango)
    )
    .sort((a, b) => a.fin.localeCompare(b.fin) || a.inicio.localeCompare(b.inicio));
  return {
    tab: "proyecciones",
    closedPeriodCount: periodosCerrados.length,
    config: configuracion,
    range: rango,
    activeRange: rango,
    projectionReference: {
      start: rango.start,
      end: rango.end,
      option: configuracion.opcion || "1m",
      mode: configuracion.modoPeriodo || "calendario",
      interval: Number(configuracion.intervalo) || 1,
      anchor: configuracion.fechaAncla || rango.start,
      ...(Number.isInteger(configuracion.weekStartDay)
        ? { weekStartDay: configuracion.weekStartDay }
        : {})
    },
    periodContext: contextoPeriodo,
    periodClosed: periodosCerrados.some((periodo) => periodo.id === contextoPeriodo.id),
    periodOverlap: buscarPeriodoCerradoSuperpuesto(
      estado.periodosFinancieros,
      contextoPeriodo
    ),
    periodCanClose: periodoTieneIngresosOGastos(estado, contextoPeriodo),
    periodCanCloseByEndDate: contextoPeriodo.fin <= estado.meta.hoyISO,
    showTodayButton: estado.meta.hoyISO < rango.start || estado.meta.hoyISO > rango.end,
    periodOptions: PERIODO_OPCIONES,
    projectionPeriodCount: cantidadPeriodos,
    projectionHorizon: horizonte,
    projectionData: datosProyeccion,
    projectionLoading: cargando,
    projectionError: error
  };
}

/**
 * Construye el view-model completo de la vista Dinero según la subpestaña y métricas activas.
 * @param {object} estado Estado normalizado de la aplicación.
 * @param {object} opciones Estado local del controlador (`tab`, `periodSource`, `expenseFrequency`, métricas y proyecciones).
 * @returns {object} Modelo de datos listo para `representarMoneyVista`.
 */
export function crearMoneyModelo(estado, {
  tab: pestana,
  periodSource: periodoOrigen,
  expenseFrequency: gastoFrecuencia,
  serverMetrics: servidorMetricas = null,
  previousMetrics: anteriorMetricas = null,
  projectionData: datosProyeccion = null,
  projectionPeriodCount: cantidadPeriodos = 0,
  projectionHorizon: horizonte = 3,
  projectionLoading: proyeccionCargando = false,
  projectionError: proyeccionError = null,
  incomeFilter: filtroIngreso = "all"
}) {
  if (pestana === "proyecciones") {
    return crearProyeccionesModelo(estado, {
      projectionData: datosProyeccion,
      projectionPeriodCount: cantidadPeriodos,
      projectionHorizon: horizonte,
      projectionLoading: proyeccionCargando,
      projectionError: proyeccionError
    });
  }
  const obtenerActivoRango = crearRangoResolver(estado, periodoOrigen);
  const modelo =
    pestana === "ingresos"
      ? crearIngresoModelo(estado, obtenerActivoRango, servidorMetricas, filtroIngreso)
      : pestana === "gastos"
        ? crearGastoModelo(estado, gastoFrecuencia, servidorMetricas)
        : pestana === "apartados"
          ? crearApartmentsModelo(estado, obtenerActivoRango, servidorMetricas)
          : crearAnalisisModelo(estado, servidorMetricas, anteriorMetricas);

  const configuracionPeriodo = modelo.config || modelo.info.config;
  const rangoPeriodo = modelo.range || modelo.info.range;
  modelo.periodContext ||= crearContextoPeriodo(configuracionPeriodo, rangoPeriodo);
  modelo.periodClosed = estado.periodosFinancieros?.some(
    (periodo) => periodo.id === modelo.periodContext.id && periodo.estado === "cerrado"
  ) || false;
  modelo.periodOverlap = buscarPeriodoCerradoSuperpuesto(
    estado.periodosFinancieros,
    modelo.periodContext
  );
  modelo.periodCanClose = periodoTieneIngresosOGastos(estado, modelo.periodContext);
  modelo.periodCanCloseByEndDate = modelo.periodContext.fin <= estado.meta.hoyISO;
  modelo.activeRange = modelo.range || modelo.info.range;
  modelo.showTodayButton = estado.meta.hoyISO < modelo.activeRange.start || estado.meta.hoyISO > modelo.activeRange.end;
  modelo.periodOptions = PERIODO_OPCIONES;
  modelo.formatCOP = formatearCOP;
  modelo.formatDateShort = formatearFechaCorto;
  return modelo;
}
