import { representarPlantilla } from "../core/templates.js";
import { representarNavegacionPeriodo } from "./period-navigation.js";

const ETIQUETAS_ESTADO_CITA = {
  programada: "Programada",
  confirmada: "Confirmada",
  realizada: "Realizada",
  cancelada: "Cancelada",
  no_asistio: "No asistió"
};

function mapearCitaRow(modelo, { appointment: cita, personName: personaNombre, serviceSummary: servicioResumen, paymentReceived: pagoRecibido, paymentBalance: pagoSaldo }) {
  const estado = cita.estado;
  const estadoInsigniaClass =
    estado === "realizada"
      ? "badge-green"
      : estado === "confirmada"
        ? "badge-teal"
        : estado === "programada"
          ? "badge-indigo"
          : "badge-slate";
  const esDimmed = estado === "cancelada" || estado === "no_asistio";
  const tienePago = pagoRecibido > 0;
  return {
    id: cita.id,
    fecha: cita.fecha,
    start: cita.inicio,
    dateLabel:
      modelo.viewMode === "1d"
        ? cita.fin
        : modelo.formatDateShort(cita.fecha).slice(0, 6),
    personName: personaNombre,
    serviceSummary: servicioResumen,
    place: cita.lugar,
    value: modelo.formatCOP(cita.valor),
    hasPayment: tienePago,
    paymentBadgeClass: pagoSaldo > 0 ? "badge-teal" : "badge-green",
    paymentStatus: pagoSaldo > 0 ? `Abono ${modelo.formatCOP(pagoRecibido)}` : "Cobrada",
    badgeClass: estadoInsigniaClass,
    status: ETIQUETAS_ESTADO_CITA[estado] || estado.replace("_", " "),
    dimmed: esDimmed,
    canComplete: estado === "programada" || estado === "confirmada",
    canCollect: estado === "realizada" && pagoSaldo > 0,
    balanceFormatted: modelo.formatCOP(pagoSaldo)
  };
}

/**
 * Renderiza el HTML completo de la sección Agenda desde su modelo de presentación.
 * @param {Object} modelo Modelo devuelto por `crearAgendaModelo`.
 * @returns {string} HTML listo para montar.
 */
export function representarAgendaVista(modelo) {
  const tabs = [
    { id: "citas", label: "Citas", count: modelo.counts.citas },
    { id: "personas", label: "Pacientes", count: modelo.counts.personas },
    { id: "servicios", label: "Servicios", count: modelo.counts.servicios }
  ].map((pestana) => ({ ...pestana, active: modelo.tab === pestana.id }));

  const citas = modelo.appointments || [];
  const fechaGrupoMapear = new Map();
  citas.forEach((elemento) => {
    const clave = elemento.appointment.fecha;
    if (!fechaGrupoMapear.has(clave)) {
      fechaGrupoMapear.set(clave, {
        date: clave,
        dayLabel: elemento.dayLabel || modelo.formatDateShort?.(clave) || clave,
        items: []
      });
    }
    fechaGrupoMapear.get(clave).items.push(mapearCitaRow(modelo, elemento));
  });

  const fechaGroups = [...fechaGrupoMapear.values()].map((grupo) => ({
    ...grupo,
    countLabel: `${grupo.items.length} ${grupo.items.length === 1 ? "cita" : "citas"}`
  }));

  const vista = {
    tabs,
    showServices: modelo.tab === "servicios",
    showPeople: modelo.tab === "personas",
    showAppointments: modelo.tab === "citas",
    serviceCount: modelo.services?.length || 0,
    peopleCount: modelo.counts.personas,
    services: (modelo.services || []).map((servicio) => ({
      id: servicio.id,
      nombre: servicio.nombre,
      duracion: servicio.duracionMin,
      lugar: servicio.lugar,
      valor: modelo.formatCOP(servicio.valor),
      hasSurcharge: /domicilio/i.test(String(servicio.lugar || "")) && Boolean(servicio.recargoDomicilio),
      surcharge: modelo.formatCOP(servicio.recargoDomicilio)
    })),
    search: modelo.search || "",
    people: (modelo.people || []).map(({ person: persona, appointmentCount: citaCantidad, serviceSummary: servicioResumen }) => ({
      id: persona.id,
      initials: persona.iniciales,
      name: persona.nombre,
      contact: [persona.telefono, persona.direccion].filter(Boolean).join(" · ") || "Sin datos de contacto",
      serviceSummary: servicioResumen,
      appointmentCount: citaCantidad,
      appointmentCountLabel: `${citaCantidad} ${citaCantidad === 1 ? "cita" : "citas"}`,
      inactive: !persona.activo
    })),
    hasPeople: Boolean(modelo.people?.length),
    hasPeopleRecords: modelo.counts.personas > 0,
    periodOptions: (modelo.periodOptions || []).map((opcion) => ({
      ...opcion,
      active: modelo.viewMode === opcion.id
    })),
    statusFilters: modelo.statusFilters || [],
    hasStatusFilters: Boolean(modelo.statusFilters?.length),
    periodLabel: modelo.periodLabel || "",
    filteredCountLabel: `${citas.length} ${citas.length === 1 ? "cita" : "citas"} en este período`,
    rangeLabel: modelo.range?.label || "",
    periodNavigation: modelo.range
      ? representarNavegacionPeriodo(
          modelo.range,
          modelo.periodConfig,
          Boolean(modelo.showTodayButton),
          "Navegación del período de citas"
        )
      : "",
    hasAppointments: citas.length > 0,
    hasAnyInRange: (modelo.totalInRange ?? citas.length) > 0,
    showGroupHeaders: modelo.viewMode !== "1d",
    dateGroups: fechaGroups
  };

  return representarPlantilla("agenda", vista);
}
