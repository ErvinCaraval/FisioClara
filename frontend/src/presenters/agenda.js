import { PERIODO_OPCIONES } from "../config/constants.js";
import { formatearCOP } from "../core/formatters.js";
import { formatearFechaCorto, resolverPeriodoRango } from "../core/periods.js";
import { obtenerCitaServicioIds, obtenerServicioPrecio } from "../domain/appointments.js";
import { obtenerMontoRecibidoForCita, obtenerPendienteMonto } from "../domain/payments.js";
import { formatearDiaHeading } from "./summary.js";

const ESTADO_FILTRAR_OPCIONES = [
  { id: "todas", label: "Todos" },
  { id: "pendientes", label: "Por atender" },
  { id: "realizadas", label: "Realizados" },
  { id: "por_cobrar", label: "Por cobrar" }
];

/**
 * Prepara el modelo de presentación para la pestaña activa de Agenda (`citas`, `personas` o `servicios`).
 * @param {Object} estado Estado de la aplicación.
 * @param {{tab: string, viewMode?: string, selectedDate?: string, personSearch?: string, estadoFiltrar?: string}} opciones
 * @returns {Object} Modelo listo para `representarAgendaVista`.
 */
export function crearAgendaModelo(estado, { tab: pestana, viewMode: vistaModo, selectedDate: seleccionadoFecha, personSearch: personaBuscar, estadoFiltrar = "todas" }) {
  const hoyISO = estado.meta.hoyISO;
  const counts = {
    citas: estado.citas.length,
    personas: estado.pacientes.length,
    servicios: estado.servicios.length
  };

  if (pestana === "servicios") {
    return { tab: pestana, counts, services: estado.servicios, formatCOP: formatearCOP };
  }

  if (pestana === "personas") {
    const consulta = (personaBuscar || "").trim().toLowerCase();
    const consultaDigitos = consulta.replace(/[\s()-]/g, "");
    const personas = estado.pacientes
      .filter(
        (persona) =>
          !consulta ||
          persona.nombre.toLowerCase().includes(consulta) ||
          (persona.direccion || "").toLowerCase().includes(consulta) ||
          (persona.telefono || "").toLowerCase().includes(consulta) ||
          (consultaDigitos.length > 0 && (persona.telefono || "").replace(/[\s()-]/g, "").includes(consultaDigitos))
      )
      .map((persona) => {
        const citaCantidad = estado.citas.filter((cita) => cita.pacienteId === persona.id).length;
        const asignadoServicios = (persona.servicioIds || [])
          .map((servicioIdentificador) => estado.servicios.find((servicio) => servicio.id === servicioIdentificador))
          .filter(Boolean)
          .map((servicio) => `${servicio.nombre} ${formatearCOP(obtenerServicioPrecio(servicio))}`);
        return {
          person: persona,
          appointmentCount: citaCantidad,
          serviceSummary: asignadoServicios.length ? asignadoServicios.join(" · ") : "Sin servicios asignados"
        };
      });

    return { tab: pestana, counts, people: personas, search: personaBuscar || "" };
  }

  const refFecha = seleccionadoFecha || estado.config?.selectorGlobal?.fechaReferencia || hoyISO;
  const activoModo = vistaModo || estado.config?.selectorGlobal?.opcion || "7d";
  const periodoConfiguracion = estado.config?.selectorGlobal || { opcion: activoModo };
  const rango = resolverPeriodoRango({ ...periodoConfiguracion, opcion: activoModo }, refFecha);
  const seleccionadoPeriodoOpcion = PERIODO_OPCIONES.find((opt) => opt.id === activoModo) || PERIODO_OPCIONES[1];
  const mappedCitas = estado.citas
    .filter((cita) => cita.fecha >= rango.start && cita.fecha <= rango.end)
    .sort((a, b) => (a.fecha + a.inicio).localeCompare(b.fecha + b.inicio))
    .map((cita) => {
      const persona = estado.pacientes.find((elemento) => elemento.id === cita.pacienteId);
      const servicioIds = obtenerCitaServicioIds(cita);
      const servicioResumen = servicioIds
        .map((servicioIdentificador) => estado.servicios.find((servicio) => servicio.id === servicioIdentificador)?.nombre || "Servicio eliminado")
        .join(" · ");
      const pagoRecibido = obtenerMontoRecibidoForCita(estado.cobros, cita.id);
      const pagoSaldo = obtenerPendienteMonto(cita, estado.cobros);
      return {
        appointment: cita,
        personName: persona ? persona.nombre : "Paciente",
        serviceSummary: servicioResumen,
        paymentReceived: pagoRecibido,
        paymentBalance: pagoSaldo,
        dayLabel: formatearDiaHeading(cita.fecha, hoyISO)
      };
    });

  const filtradoCitas = mappedCitas.filter((elemento) => {
    const st = elemento.appointment.estado;
    if (estadoFiltrar === "pendientes") return st === "programada" || st === "confirmada";
    if (estadoFiltrar === "realizadas") return st === "realizada";
    if (estadoFiltrar === "por_cobrar") return st === "realizada" && elemento.paymentBalance > 0;
    return true;
  });

  return {
    tab: pestana,
    counts,
    appointments: filtradoCitas,
    totalInRange: mappedCitas.length,
    statusFilter: estadoFiltrar,
    statusFilters: ESTADO_FILTRAR_OPCIONES.map((opt) => ({ ...opt, active: opt.id === estadoFiltrar })),
    periodOptions: PERIODO_OPCIONES,
    viewMode: activoModo,
    periodLabel: seleccionadoPeriodoOpcion?.label || "",
    periodConfig: periodoConfiguracion,
    range: rango,
    showTodayButton: hoyISO < rango.start || hoyISO > rango.end,
    formatDateShort: formatearFechaCorto,
    formatCOP: formatearCOP
  };
}
