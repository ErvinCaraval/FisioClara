function tienePeriodoPersonalizado(estado) {
  const configuracion = estado.config?.selectorGlobal || estado.config || {};
  const ajustes = Object.values(configuracion.ajustesPorPeriodo || {});
  return (
    configuracion.modoPeriodo === "anclado" ||
    configuracion.modoPeriodo === "rango" ||
    ajustes.some(
      (ajuste) =>
        ajuste.modoPeriodo === "anclado" ||
        ajuste.modoPeriodo === "rango" ||
        ajuste.customStart ||
        ajuste.customEnd
    )
  );
}

export const CHECKLIST = Object.freeze([
  {
    id: "periodo-personalizado",
    label: "Resumen · Elegir fechas del período",
    description: "Elige cada cuánto quieres revisar tus datos y cómo calcular las fechas del período.",
    route: "hoy",
    tourId: "periodo-personalizado",
    completed: tienePeriodoPersonalizado
  },
  {
    id: "servicio",
    label: "Agenda · Servicios",
    description: "Crea el catálogo de atenciones, tarifas y duraciones.",
    route: "agenda",
    subtab: "servicios",
    tourId: "agenda-servicios",
    actionSelector: "#btnAddServicio",
    completed: (estado) => (estado.servicios || []).length > 1
  },
  {
    id: "paciente",
    label: "Agenda · Pacientes",
    description: "Agrega a tus pacientes y asígnales los servicios que reciben.",
    route: "agenda",
    subtab: "personas",
    tourId: "agenda-personas",
    actionSelector: "#btnNewPersona",
    completed: (estado) => (estado.pacientes || []).length > 0
  },
  {
    id: "cita",
    label: "Agenda · Citas",
    description: "Programa atenciones y aprende a manejar sus cobros y cambios.",
    route: "agenda",
    subtab: "citas",
    tourId: "agenda-citas",
    actionSelector: "#btnNewCitaAgenda",
    completed: (estado) => (estado.citas || []).length > 0
  },
  {
    id: "ingreso",
    label: "Dinero · Ingresos",
    description: "Registra los cobros de citas y otros ingresos por su origen.",
    route: "dinero",
    subtab: "ingresos",
    tourId: "dinero-ingresos",
    actionSelector: "#btnAddManualIncome",
    completed: (estado) => (estado.cobros || []).some((pago) => !pago.esDevolucion)
  },
  {
    id: "gastos-configuracion",
    label: "Dinero · Gastos y categorías",
    description: "Organiza categorías y programa gastos recurrentes antes de registrarlos.",
    route: "dinero",
    subtab: "gastos",
    tourId: "dinero-gastos",
    completed: (estado) => (estado.categoriasGastos || []).length > 0
  },
  {
    id: "gasto",
    label: "Dinero · Registrar gasto",
    description: "Registra gastos pagados o pendientes y actualiza su estado.",
    route: "dinero",
    subtab: "gastos",
    tourId: "dinero-registrar-gasto",
    actionSelector: "#btnAddOtroGasto",
    completed: (estado) => (estado.otrosGastos || []).length > 0
  },
  {
    id: "diezmo",
    label: "Dinero · Configurar diezmo",
    description: "Revisa cómo se calcula el diezmo antes de analizar o cerrar períodos.",
    route: "dinero",
    subtab: "apartados",
    tourId: "configurar-diezmo",
    completed: (estado) =>
      (estado.apartados || []).some(
        (apartado) =>
          apartado.id === "apa_diezmo" &&
          ["porcentaje", "fijo"].includes(apartado.tipo) &&
          Number(apartado.valor) > 0
      )
  },
  {
    id: "apartados",
    label: "Dinero · Apartados de ahorro",
    description: "Define reglas de ahorro y registra aportes efectivamente separados.",
    route: "dinero",
    subtab: "apartados",
    tourId: "dinero-apartados",
    completed: (estado) =>
      (estado.apartados || []).some((apartado) => apartado.id !== "apa_diezmo")
  },
  {
    id: "periodo",
    label: "Dinero · Cerrar un período",
    description: "En Análisis, cierra el período seleccionado y consulta sus movimientos en Historial.",
    route: "dinero",
    subtab: "resumen",
    tourId: "primer-periodo",
    actionSelector: "[data-close-financial-period]",
    completed: (estado) => (estado.periodosFinancieros || []).length > 0
  }
]);
