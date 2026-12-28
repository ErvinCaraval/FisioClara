import { PERIODO_CONTEXTO_LABELS, PERIODO_OPCIONES, TIMEZONE } from "../config/constants.js";
import { formatearCOP } from "../core/formatters.js";
import {
  crearContextoPeriodo,
  obtenerBloqueoPersonalizacionPeriodo,
  puedeRestaurarPersonalizacionPeriodo
} from "../core/financial-periods.js";
import { formatearRangoEtiqueta, resolverPeriodoRango } from "../core/periods.js";
import { obtenerCitaServicioIds } from "../domain/appointments.js";
import { obtenerMontoRecibidoForCita, obtenerPendienteMonto } from "../domain/payments.js";

/**
 * Formatea una fecha ISO como encabezado corto de día (prefijando `"Hoy · "` si coincide con `hoyISO`).
 * @param {string} iso Fecha objetivo (`YYYY-MM-DD`).
 * @param {string} hoyISO Fecha actual ISO (`YYYY-MM-DD`).
 * @returns {string} Encabezado legible del día.
 */
export function formatearDiaHeading(iso, hoyISO) {
  const [ano, mes, dia] = iso.split("-").map(Number);
  const fecha = new Date(Date.UTC(ano, mes - 1, dia, 12));
  const etiqueta = new Intl.DateTimeFormat("es-CO", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: TIMEZONE
  }).format(fecha);
  const limpio = `${etiqueta.charAt(0).toUpperCase()}${etiqueta.slice(1)}`;
  return iso === hoyISO ? `Hoy · ${limpio}` : limpio;
}

/**
 * Construye el view-model de la vista Resumen combinando estado local y métricas del servidor.
 * @param {object} estado Estado normalizado de la aplicación.
 * @param {object|null} [servidorMetricas] Métricas devueltas por `/api/metrics`, o `null` si falló la consulta.
 * @returns {object} Modelo de vista de Resumen.
 */
export function crearResumenModelo(estado, servidorMetricas = null) {
  const configuracion = estado.config.selectorGlobal;
  const hoyISO = estado.meta.hoyISO;
  const referenciaFecha = configuracion.fechaReferencia || hoyISO;
  const rango = resolverPeriodoRango(configuracion, referenciaFecha);
  const hoyEnPeriodo = hoyISO >= rango.start && hoyISO <= rango.end;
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
    pendienteCobro: 0,
    citasPendientesCobro: [],
    cobrosCount: 0,
    gastosCount: 0,
    citasCount: 0,
    citasRealizadasCount: 0
  };
  const seleccionadoOpcion =
    PERIODO_OPCIONES.find((opcion) => opcion.id === configuracion.opcion) ||
    PERIODO_OPCIONES.find((opcion) => opcion.id === "1m");
  const contextoPeriodo = crearContextoPeriodo(configuracion, rango);

  const hoyCitas = (estado.citas || [])
    .filter(
      (cita) =>
        hoyEnPeriodo &&
        cita.fecha === hoyISO &&
        cita.estado !== "cancelada" &&
        cita.estado !== "no_asistio"
    )
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
    .map((cita) => {
      const persona = (estado.pacientes || []).find((p) => p.id === cita.pacienteId);
      const servicioNames = obtenerCitaServicioIds(cita)
        .map((identificador) => (estado.servicios || []).find((s) => s.id === identificador)?.nombre)
        .filter(Boolean)
        .join(" · ");
      const recibido = obtenerMontoRecibidoForCita(estado.cobros, cita.id);
      const saldo = obtenerPendienteMonto(cita, estado.cobros);
      return {
        id: cita.id,
        start: cita.inicio,
        end: cita.fin || "",
        personName: persona ? persona.nombre : "Paciente",
        place: cita.lugar || "Domicilio",
        serviceSummary: servicioNames || "Sesión",
        valueFormatted: formatearCOP(cita.valor),
        status: cita.estado,
        canComplete: cita.estado === "programada" || cita.estado === "confirmada",
        canCollect: cita.estado === "realizada" && saldo > 0,
        isPaid: saldo === 0 && recibido > 0,
        balanceFormatted: formatearCOP(saldo)
      };
    });

  const mensajeBloqueoPersonalizacion = obtenerBloqueoPersonalizacionPeriodo(estado, contextoPeriodo);
  const restauracionDisponible = puedeRestaurarPersonalizacionPeriodo(estado, contextoPeriodo);

  return {
    periodOptions: PERIODO_OPCIONES,
    config: configuracion,
    range: rango,
    periodCustomizationLockMessage: mensajeBloqueoPersonalizacion,
    periodCustomizationRestoreAvailable: restauracionDisponible,
    periodCustomizationRestoreLabel: "Volver a las fechas anteriores",
    periodCustomizationRestoreStatusMessage: restauracionDisponible
      ? mensajeBloqueoPersonalizacion
      : mensajeBloqueoPersonalizacion
        ? `${mensajeBloqueoPersonalizacion} «Volver a las fechas anteriores» no está disponible porque el período ya tiene movimientos o está cerrado.`
        : "Podrás volver a las fechas anteriores mientras el período siga vacío y abierto.",
    todayISO: hoyISO,
    showTodayButton: hoyISO < rango.start || hoyISO > rango.end,
    selectedOption: seleccionadoOpcion,
    contextLabel: configuracion.modoPeriodo === "rango"
      ? formatearRangoEtiqueta(rango.start, rango.end)
      : PERIODO_CONTEXTO_LABELS[seleccionadoOpcion.id] || seleccionadoOpcion.label,
    metrics: metricas,
    metricsLoading: false,
    todayAppointments: hoyCitas,
    todayOutsidePeriod: !hoyEnPeriodo,
    formatCOP: formatearCOP
  };
}
