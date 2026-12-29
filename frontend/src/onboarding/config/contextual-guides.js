export const CONTEXTUAL_GUIDES = Object.freeze([
  {
    id: "periodo-global",
    route: "hoy",
    selector: ".summary-toolbar",
    roles: ["usuario"],
    title: "Período global",
    description: "Cambia el rango para recalcular los indicadores del resumen.",
    placement: "bottom"
  },
  {
    id: "crear-servicio",
    route: "agenda",
    subtab: "servicios",
    selector: "#btnAddServicio",
    roles: ["usuario"],
    title: "¿Qué es un servicio?",
    description: "Define duración, tarifa y lugar; las citas conservan su valor.",
    placement: "bottom"
  },
  {
    id: "agregar-paciente",
    route: "agenda",
    subtab: "personas",
    selector: "#btnNewPersona",
    roles: ["usuario"],
    title: "¿Qué guardas aquí?",
    description: "Agrega los datos de contacto del paciente y asígnale los servicios que recibe.",
    placement: "bottom"
  },
  {
    id: "nueva-cita",
    route: "agenda",
    subtab: "citas",
    selector: "#btnNewCitaAgenda",
    roles: ["usuario"],
    title: "¿Cómo se agenda?",
    description: "Elige paciente, servicio, fecha y hora; el sistema valida cruces.",
    placement: "bottom"
  },
  {
    id: "fuentes-ingreso",
    route: "dinero",
    subtab: "ingresos",
    selector: "#btnManageIncomeSources",
    roles: ["usuario"],
    title: "¿Qué son las fuentes?",
    description: "Clasifican ingresos manuales para ver de dónde llegó el dinero.",
    placement: "bottom"
  },
  {
    id: "categorias-gasto",
    route: "dinero",
    subtab: "gastos",
    selector: "#btnGestionarCategorias",
    roles: ["usuario"],
    title: "¿Por qué crear categorías?",
    description: "Una categoría permite registrar gastos y analizar cómo se distribuyen.",
    placement: "bottom"
  },
  {
    id: "gasto-pendiente",
    route: "dinero",
    subtab: "gastos",
    selector: ".expense-forecast-summary",
    roles: ["usuario"],
    title: "Gasto pendiente",
    description: "Es una obligación futura; no cambia el total real hasta pagarse.",
    placement: "top"
  },
  {
    id: "reglas-apartados",
    route: "dinero",
    subtab: "apartados",
    selector: "#btnNewApartado",
    roles: ["usuario"],
    title: "¿Qué es una regla?",
    description: "Define cuánto separar por período y a dónde se destina.",
    placement: "bottom"
  },
  {
    id: "cerrar-periodo",
    route: "dinero",
    subtab: "resumen",
    selector: "[data-close-financial-period]",
    roles: ["usuario"],
    title: "Cerrar período",
    description: "En Dinero → Análisis, el control está junto a las fechas del período. Archiva los movimientos y permite consultarlos después en Historial.",
    placement: "bottom"
  },
  {
    id: "sincronizacion",
    route: "hoy",
    selector: "#btnHeaderSync",
    roles: ["usuario"],
    title: "Estado de sincronización",
    description: "Indica si tus cambios están guardados en la base de datos.",
    placement: "bottom"
  },
  {
    id: "admin-busqueda",
    selector: "#adminUserSearch",
    roles: ["admin"],
    title: "Buscar cuentas",
    description: "Filtra por nombre o correo sin cambiar permisos.",
    placement: "bottom"
  },
  {
    id: "admin-detalle",
    selector: "#adminUserDetail",
    roles: ["admin"],
    title: "Historial de solo lectura",
    description: "Consulta movimientos; esta vista no modifica la cuenta seleccionada.",
    placement: "left"
  }
]);

export const EMPTY_STATE_GUIDES = Object.freeze([
  {
    id: "empty-summary-citas",
    selector: ".summary-today-section .empty-state",
    label: "Crea tu primera cita",
    roles: ["usuario"],
    action: {
      route: "agenda",
      subtab: "citas",
      clickSelector: "#btnNewCitaAgenda"
    }
  },
  {
    id: "empty-agenda-servicios",
    selector: ".agenda-services .empty-state",
    label: "Crear primer servicio",
    roles: ["usuario"],
    action: {
      route: "agenda",
      subtab: "servicios",
      clickSelector: "#btnAddServicio"
    }
  },
  {
    id: "empty-agenda-pacientes",
    selector: ".agenda-people .empty-state",
    label: "Agregar primer paciente",
    roles: ["usuario"],
    action: {
      route: "agenda",
      subtab: "personas",
      clickSelector: "#btnNewPersona"
    }
  },
  {
    id: "empty-money-ingresos",
    selector: ".money-income .empty-state",
    label: "Registrar ingreso",
    roles: ["usuario"],
    action: {
      route: "dinero",
      subtab: "ingresos",
      clickSelector: "#btnAddManualIncome"
    }
  },
  {
    id: "empty-money-reglas",
    selector: ".money-apartments .empty-state",
    label: "Crear regla",
    roles: ["usuario"],
    action: {
      route: "dinero",
      subtab: "apartados",
      clickSelector: "#btnNewApartado"
    }
  },
  {
    id: "empty-history",
    selector: ".history-page > .empty-state",
    label: "Cerrar primer período",
    roles: ["usuario"],
    action: {
      route: "dinero",
      subtab: "proyecciones"
    }
  }
]);
