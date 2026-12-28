export const HELP_VIEWS = Object.freeze([
  {
    id: "resumen",
    route: "hoy",
    section: "Resumen",
    title: "Panorama del período",
    description: "Consulta la ganancia estimada, sus componentes y las citas de hoy.",
    instructions: [
      "Usa el selector global para elegir el rango que quieres revisar.",
      "Despliega «Así se calcula tu ganancia» para ver ingresos, gastos pagados y diezmo.",
      "Las cifras en cero pueden ser un resultado real; revisa el conteo de movimientos para distinguirlo de un período sin actividad."
    ],
    elements: [
      { label: "Período global", selector: ".summary-toolbar" },
      { label: "Ganancia y desglose", selector: ".hero-card" },
      { label: "Indicadores del período", selector: ".summary-stats" },
      { label: "Citas de hoy", selector: ".summary-today-section" }
    ],
    tours: ["resumen", "periodo-personalizado"]
  },
  {
    id: "agenda.citas",
    route: "agenda",
    subtab: "citas",
    section: "Agenda",
    subsection: "Citas",
    title: "Consultar y programar citas",
    description: "Revisa las atenciones por fecha y estado, y abre una cita para consultar sus acciones.",
    instructions: [
      "Cambia el rango o la vista para encontrar las citas.",
      "Para programar, elige un paciente y al menos un servicio; puedes agregar un paciente desde el formulario.",
      "La repetición es opcional: revisa la vista previa antes de guardar."
    ],
    elements: [
      {
        label: "Pestañas de Agenda",
        selectors: {
          desktop: ".agenda-tabs",
          mobile: ".agenda-navigation-disclosure > summary"
        }
      },
      { label: "Nueva cita", selector: "#btnNewCitaAgenda" },
      { label: "Calendario y filtros", selector: ".agenda-appointments" }
    ],
    tours: ["agenda-citas", "agenda-editar-citas"]
  },
  {
    id: "agenda.pacientes",
    route: "agenda",
    subtab: "personas",
    section: "Agenda",
    subsection: "Pacientes",
    title: "Pacientes",
    description: "Consulta fichas de pacientes, servicios asignados e información de contacto.",
    instructions: [
      "Usa la búsqueda para encontrar una ficha.",
      "Agrega un paciente desde esta vista o desde el formulario de una cita.",
      "Si no hay pacientes, crea el primero antes de agendar."
    ],
    elements: [
      {
        label: "Pestañas de Agenda",
        selectors: {
          desktop: ".agenda-tabs",
          mobile: ".agenda-navigation-disclosure > summary"
        }
      },
      { label: "Agregar paciente", selector: "#btnNewPersona" },
      { label: "Búsqueda de pacientes", selector: "#agPacSearch" }
    ],
    tours: ["agenda-personas", "agenda-editar-personas"]
  },
  {
    id: "agenda.servicios",
    route: "agenda",
    subtab: "servicios",
    section: "Agenda",
    subsection: "Servicios",
    title: "Servicios y tarifas",
    description: "Define las atenciones, duración y tarifa habitual que puedes asignar a pacientes.",
    instructions: [
      "Crea los servicios antes de programar citas.",
      "Las citas ya agendadas conservan el valor que tenían al crearse.",
      "Puedes asignar servicios desde la ficha del paciente."
    ],
    elements: [
      {
        label: "Pestañas de Agenda",
        selectors: {
          desktop: ".agenda-tabs",
          mobile: ".agenda-navigation-disclosure > summary"
        }
      },
      { label: "Crear servicio", selector: "#btnAddServicio" },
      { label: "Catálogo de servicios", selector: ".service-grid" }
    ],
    tours: ["agenda-servicios", "agenda-editar-servicios"]
  },
  {
    id: "dinero.ingresos",
    route: "dinero",
    subtab: "ingresos",
    section: "Dinero",
    subsection: "Ingresos",
    title: "Ingresos recibidos",
    description: "Consulta cobros de citas e ingresos manuales del período seleccionado.",
    instructions: [
      "Elige el período de esta vista y, si lo necesitas, filtra los movimientos.",
      "Los cobros de citas permanecen vinculados a su atención; los ingresos manuales se registran por separado.",
      "Las fuentes de ingreso son etiquetas para clasificar el origen del dinero."
    ],
    elements: [
      {
        label: "Pestañas de Dinero",
        selectors: {
          desktop: ".money-tabs",
          mobile: ".money-navigation-row > details > summary"
        }
      },
      { label: "Registrar ingreso", selector: "#btnAddManualIncome" },
      { label: "Fuentes de ingreso", selector: "#btnManageIncomeSources" }
    ],
    tours: ["dinero-ingresos", "dinero-cobros-devoluciones"]
  },
  {
    id: "dinero.gastos",
    route: "dinero",
    subtab: "gastos",
    section: "Dinero",
    subsection: "Gastos",
    title: "Gastos del período",
    description: "Consulta gastos pagados y pendientes, y administra gastos recurrentes y categorías.",
    instructions: [
      "Los gastos se clasifican con categorías; si aún no tienes, créala desde el acceso que aparece junto al aviso.",
      "El período y el filtro de frecuencia determinan qué subtotal se muestra en esta vista.",
      "Un gasto pendiente no se cuenta como pagado hasta que cambies su estado."
    ],
    elements: [
      { label: "Registrar gasto", selector: "#btnAddOtroGasto" },
      { label: "Programar gasto", selector: "#btnProgramarGasto" },
      {
        label: "Categorías",
        selectors: {
          desktop: "#btnGestionarCategorias",
          mobile: ".expense-management-actions > details > summary"
        }
      },
      { label: "Movimientos", selector: ".expense-summary" }
    ],
    stateMessage: ({ state }) =>
      (state.categoriasGastos || []).length === 0
        ? "No hay categorías configuradas. Crea una primero; Registrar y Programar seguirán deshabilitados hasta que exista una categoría."
        : "",
    tours: ["dinero-gastos", "dinero-registrar-gasto", "dinero-programar-gastos", "dinero-editar-gastos"]
  },
  {
    id: "dinero.apartados",
    route: "dinero",
    subtab: "apartados",
    section: "Dinero",
    subsection: "Apartados",
    title: "Reglas de ahorro y diezmo",
    description: "Aquí conviven dos herramientas relacionadas con separar dinero, pero con propósitos distintos.",
    instructions: [
      "Una regla de ahorro recomienda cuánto separar por período y permite registrar aportes reales.",
      "El diezmo es la regla estándar usada en los cálculos del Resumen y Análisis; revisa su estado y base.",
      "Registrar un aporte documenta dinero efectivamente separado; no agrega un gasto."
    ],
    elements: [
      { label: "Nueva regla de ahorro", selector: "#btnNewApartado" },
      { label: "Reglas de ahorro", selector: ".apartments-rules" },
      { label: "Diezmo e historial", selector: ".apartments-tithe" }
    ],
    tours: ["configurar-diezmo", "dinero-apartados", "dinero-aportes"]
  },
  {
    id: "dinero.analisis",
    route: "dinero",
    subtab: "resumen",
    section: "Dinero",
    subsection: "Análisis",
    title: "Análisis financiero",
    description: "Compara ingresos, gastos y ganancia del período antes de guardarlo en el Historial.",
    instructions: [
      "Los controles de período de Dinero afectan la vista financiera actual; el selector global de Resumen es independiente.",
      "El cierre está disponible cuando el período terminó, contiene al menos un ingreso o gasto y no se cruza con otro período cerrado.",
      "Cerrar un período archiva movimientos y no se puede deshacer."
    ],
    elements: [
      { label: "Análisis", selector: ".money-section.money-summary" },
      { label: "Guardar y cerrar período", selector: "[data-close-financial-period]" }
    ],
    tours: ["dinero-resumen", "primer-periodo", "cierre-historial-seguro"]
  },
  {
    id: "dinero.proyeccion",
    route: "dinero",
    subtab: "proyecciones",
    section: "Dinero",
    subsection: "Proyección",
    title: "Estimación de períodos futuros",
    description: "Compara períodos cerrados con una estimación; no representa dinero disponible ni una operación financiera.",
    instructions: [
      "Las estimaciones necesitan períodos cerrados comparables.",
      "Revisa los períodos de referencia y ajustes antes de interpretar el resultado.",
      "Las citas futuras se presentan por separado y los gastos pendientes aparecen como pagos por hacer."
    ],
    elements: [
      { label: "Selector de períodos", selector: ".projection-period-controls" },
      { label: "Ajustar estimación", selector: ".projection-controls" },
      { label: "Comparación de períodos", selector: ".projection-empty-state" }
    ],
    stateMessage: ({ state }) =>
      (state.periodosFinancieros || []).length === 0
        ? "Todavía no hay períodos cerrados para usar como referencia."
        : "",
    tours: ["dinero-proyecciones"]
  },
  {
    id: "historial",
    route: "historial",
    section: "Historial",
    title: "Períodos cerrados",
    description: "Consulta resultados y movimientos archivados, y descarga reportes.",
    instructions: [
      "Abre un período para revisar sus cifras y movimientos.",
      "Si todavía no hay períodos, ve a Dinero → Análisis y cierra uno que cumpla los requisitos.",
      "La eliminación del historial requiere confirmación y no se puede deshacer."
    ],
    elements: [
      { label: "Períodos guardados", selector: ".history-page" },
      { label: "Exportar historial", selector: ".history-export-panel" }
    ],
    tours: ["historial", "primer-periodo", "cierre-historial-seguro"]
  },
  {
    id: "administracion",
    route: "admin",
    section: "Administración",
    title: "Administración de cuentas",
    description: "Consulta cuentas y su historial en modo de solo lectura.",
    instructions: [
      "Busca una cuenta por nombre o correo.",
      "Selecciona una cuenta para consultar su resumen e historial.",
      "Las guías de administración no cambian permisos ni datos."
    ],
    elements: [
      { label: "Buscar cuenta", selector: "#adminUserSearch" },
      { label: "Detalle de cuenta", selector: "#adminUserDetail" }
    ],
    tours: ["administracion"]
  }
]);

export const HELP_MODAL_CONTEXTS = Object.freeze([
  {
    id: "modal.confirmacion",
    selectors: ["#modalConfirmMessage"],
    title: "Confirmación de acción",
    description: "Revisa el mensaje y el alcance antes de confirmar. Abrir la ayuda no confirma la operación.",
    instructions: ["Cancelar o cerrar mantiene la operación sin confirmar."]
  },
  {
    id: "modal.respaldo",
    selectors: ["#backupFile", "#btnModalExportJson"],
    title: "Respaldos y datos",
    description: "Exportar descarga una copia; restaurar reemplaza los datos actuales del dispositivo.",
    instructions: [
      "Selecciona un JSON válido y revisa el resumen antes de restaurar.",
      "Restablecer elimina datos; exporta un respaldo antes de continuar."
    ],
    elements: [
      { label: "Exportar respaldo", selector: "#btnModalExportJson" },
      { label: "Seleccionar archivo JSON", selector: "#backupFile" },
      { label: "Restaurar respaldo", selector: "#btnModalRestoreJson" },
      { label: "Restablecer datos", selector: "#btnModalResetData" }
    ],
    tours: ["cuenta-respaldo-seguro"]
  },
  {
    id: "modal.cita",
    selectors: ["#citPac", "#citFecha", "#citRepetir", "#btnGuardarCita"],
    title: "Formulario de cita",
    description: "Elige paciente, servicios, fecha y hora; revisa valor y pago antes de guardar.",
    instructions: [
      "Si faltan pacientes, puedes agregar uno desde aquí; se necesitan servicios disponibles para asignar la atención.",
      "La repetición es opcional. Comprueba las fechas de la vista previa y no guardes si solo estás consultando la ayuda."
    ],
    elements: [
      { label: "Paciente", selector: "#citPac" },
      { label: "Servicios", selector: "#citServices" },
      { label: "Fecha y hora", selector: ".appointment-date-time" },
      { label: "Repetición opcional", selector: "#citRepetir" },
      { label: "Pago", selector: "#citPagoChips" }
    ],
    stateMessage: ({ state }) => {
      const missing = [];
      if (!(state.pacientes || []).length) missing.push("agregar un paciente");
      if (!(state.servicios || []).length) missing.push("crear un servicio");
      return missing.length ? `Para completar una cita, primero debes ${missing.join(" y ")}.` : "";
    },
    tours: ["agenda-citas", "agenda-editar-citas"]
  },
  {
    id: "modal.paciente",
    selectors: ["#npServices", "#npTel", "#btnSavePac"],
    title: "Ficha de paciente",
    description: "Registra la información de contacto y asigna los servicios que recibe.",
    instructions: ["Nombre e información básica identifican la ficha; los datos opcionales pueden completarse después."]
  },
  {
    id: "modal.servicio",
    selectors: ["#srvNom", "#srvVal", "#btnSaveSrv"],
    title: "Servicio",
    description: "Define nombre, tarifa, duración y lugar habitual de una atención.",
    instructions: ["Los cambios al servicio no reescriben el valor de citas que ya estaban agendadas."]
  },
  {
    id: "modal.ingreso",
    selectors: ["#manualIncomeDate", "#manualIncomeAmount", "#btnSaveManualIncome"],
    title: "Ingreso manual",
    description: "Registra un ingreso que no corresponde a un cobro de cita.",
    instructions: ["La fecha debe pertenecer al período indicado en el formulario."]
  },
  {
    id: "modal.cobro",
    selectors: ["#cobFecha", "#cobMonto", "#btnGuardarCobro"],
    title: "Cobro de cita",
    description: "Registra el dinero recibido para una atención y consulta el saldo restante.",
    instructions: ["La fecha debe estar dentro del período mostrado; modificar el cobro no cambia los datos de la cita."]
  },
  {
    id: "modal.devolucion",
    selectors: ["#devFecha", "#devMonto", "#btnGuardarDev"],
    title: "Devolución",
    description: "Registra una devolución vinculada al pago original.",
    instructions: ["El máximo disponible se calcula a partir de los pagos registrados; revisa el valor antes de confirmar."]
  },
  {
    id: "modal.fuentes-ingreso",
    selectors: ["#incomeSourceName", "#btnAddIncomeSource", "#btnSaveIncomeSource"],
    title: "Fuentes de ingreso",
    description: "Crea etiquetas para clasificar el origen de los ingresos manuales.",
    instructions: ["Desactivar una fuente no modifica los ingresos históricos que ya la usan."]
  },
  {
    id: "modal.registro-gasto",
    selectors: ["#registroGastoCategoria", "#btnRegistrarCategoria"],
    title: "Registrar gasto",
    description: "Selecciona categoría y completa frecuencia, fechas, valor y estado del pago.",
    instructions: ["La categoría es requisito. El gasto solo se registra cuando confirmas el botón final."],
    elements: [
      { label: "Categoría", selector: "#registroGastoCategoria" },
      { label: "Fechas y frecuencia", selector: "#registroGastoDesde" },
      { label: "Pago", selector: "#registroGastoEstadoPago" },
      { label: "Registrar gasto", selector: "#btnRegistrarCategoria" }
    ],
    stateMessage: ({ state }) =>
      (state.categoriasGastos || []).length === 0
        ? "No hay categorías. Crea una desde Gastos → Categorías antes de registrar."
        : ""
  },
  {
    id: "modal.gasto-recurrente",
    selectors: ["#gastoProgramadoNombre", "#btnGuardarGastoProgramado"],
    title: "Gasto recurrente",
    description: "Define una programación, su categoría, frecuencia, valor y fechas.",
    instructions: ["Programar un gasto no lo marca como pagado; revisa la vista previa antes de guardar."]
  },
  {
    id: "modal.categorias-gasto",
    selectors: ["#btnNuevaCategoriaGasto"],
    title: "Categorías de gastos",
    description: "Las categorías clasifican movimientos y permiten habilitar el registro de gastos.",
    instructions: ["Cada categoría conserva su frecuencia y tipo; verifica su uso antes de eliminarla."]
  },
  {
    id: "modal.editor-categoria",
    selectors: ["#nombreCategoriaGasto", "#btnGuardarCategoriaGasto"],
    title: "Crear o editar categoría",
    description: "Escribe un nombre y define frecuencia y tipo de gasto.",
    instructions: ["Cambiar el nombre también actualiza las referencias existentes según las reglas actuales."]
  },
  {
    id: "modal.apartado",
    selectors: ["#apNom", "#apTipo", "#btnSaveAp"],
    title: "Regla de ahorro o diezmo",
    description: "Una regla calcula cuánto separar; la regla de diezmo además participa en los cálculos financieros.",
    instructions: ["Revisa base, valor, período y estado. No guardes cambios si solo estás explorando."]
  },
  {
    id: "modal.aporte",
    selectors: ["#aporteFecha", "#aporteMonto", "#btnGuardarAporte"],
    title: "Registrar aporte",
    description: "Documenta dinero realmente separado o entregado para una regla.",
    instructions: ["Un aporte no se registra como un gasto adicional."]
  },
  {
    id: "modal.calendario",
    selectors: [".calendar-modal-body"],
    title: "Google Calendar",
    description: "La conexión es opcional y depende de la configuración de la integración.",
    instructions: ["Revisa el estado antes de conectar o desconectar; esta ayuda no modifica la integración."]
  },
  {
    id: "modal.periodo",
    selectors: [".period-config-dialog[open]"],
    title: "Personalizar período",
    description: "Ajusta el período global del Resumen. Cada opción conserva su configuración.",
    instructions: ["Revisa las fechas incluidas y el mensaje de bloqueo antes de aplicar cambios."]
  }
]);

export const HELP_FAQ_GROUPS = Object.freeze([
  {
    title: "Empezar y períodos",
    questions: [
      ["¿En qué orden conviene empezar?", "Primero define el período; después crea servicios, agrega pacientes y agenda citas; registra ingresos y gastos; configura el diezmo y los apartados; al final analiza, cierra y consulta el período en Historial."],
      ["¿La aplicación se usa igual en celular y computador?", "Las funciones son las mismas. En celular se compactan acciones y filtros dentro de menús desplegables; en computador se muestran más controles y períodos en barras horizontales."],
      ["¿Por qué veo flechas o menús compactos?", "En listas que no caben a lo ancho, usa las flechas o abre el desplegable correspondiente."],
      ["¿Qué debo revisar en Resumen?", "La tarjeta principal muestra la ganancia estimada del período. Debajo puedes consultar ingresos, gastos pagados, citas realizadas y saldo pendiente. Usa los controles de período para cambiar el rango."],
      ["¿Cómo puedo moverme entre secciones?", "Usa la navegación principal: Resumen para cifras generales, Agenda para citas y pacientes, Dinero para movimientos y Apartados, e Historial para períodos cerrados."],
      ["¿Cómo cambio las fechas de un período?", "En Resumen, selecciona «Cambiar fechas». Puedes usar las fechas del calendario, empezar desde una fecha que elijas o definir inicio y final. Cada opción conserva su configuración."],
      ["¿En qué período aparecerá un ingreso o gasto?", "El movimiento queda en el período seleccionado. El formulario muestra el rango y requiere una fecha dentro de este."]
    ]
  },
  {
    title: "Agenda e ingresos",
    questions: [
      ["¿Cómo creo servicios?", "En Agenda abre Servicios y selecciona Crear servicio. Define nombre, duración, lugar y tarifa; después podrás asignarlo a pacientes."],
      ["¿Cómo registro un paciente?", "En Agenda abre Pacientes y selecciona Agregar paciente. Puedes asignarle servicios desde su ficha."],
      ["¿Cómo programo una cita?", "En Agenda → Citas selecciona Nueva cita, elige paciente y servicio, confirma fecha y hora, revisa el valor y pago. La repetición es opcional."],
      ["¿Cómo consulto o modifico una cita?", "Abre la cita desde Agenda o desde el calendario y usa sus acciones disponibles. Las citas de períodos cerrados tienen restricciones para proteger el historial."],
      ["¿Cómo conecto FisioClara con Google Calendar?", "La conexión es opcional y requiere que la integración esté configurada en el servidor. La sincronización es unidireccional; al desconectar, los eventos existentes permanecen en Google Calendar."],
      ["¿Qué diferencia hay entre ingreso manual y cobro de cita?", "El ingreso manual no pertenece a una cita; el cobro de cita se vincula a una atención."],
      ["¿Qué es una fuente de ingreso?", "Una etiqueta que ayuda a clasificar de dónde llegó el dinero."]
    ]
  },
  {
    title: "Gastos y apartados",
    questions: [
      ["¿Cómo organizo y registro los gastos?", "Crea categorías y elige su frecuencia. Después puedes programar un gasto o registrar uno pagado o pendiente. El gasto se registra cuando confirmas el formulario."],
      ["¿Qué significa gasto pendiente?", "Es un gasto registrado que todavía no has pagado; no se suma al total pagado hasta que cambies su estado."],
      ["¿Cómo se calcula la ganancia y el diezmo?", "La ganancia parte de los ingresos y descuenta gastos pagados. Si hay una regla de diezmo, se calcula sobre la base configurada; el valor abierto puede ser provisional."],
      ["¿Qué diferencia hay entre una regla de ahorro y un aporte?", "La regla recomienda cuánto separar. El aporte registra el dinero que realmente guardaste o entregaste y no se cuenta como gasto."],
      ["¿Cómo interpreto los indicadores financieros?", "Los ingresos recibidos son cobros registrados, los gastos pagados son egresos realizados y el saldo pendiente corresponde a citas con cobro incompleto. La ganancia sigue las reglas del período."]
    ]
  },
  {
    title: "Cierre, historial y respaldos",
    questions: [
      ["¿Qué pasa al cerrar un período?", "En Dinero → Análisis, el cierre guarda ingresos, gastos y aportes en Historial; no se puede deshacer. Revisa fechas y restricciones antes de confirmar."],
      ["¿Qué contiene el historial?", "Aquí consultas períodos cerrados y sus movimientos, y puedes descargar informes. Borrar un período o todo el historial requiere confirmación."],
      ["¿Qué pasa al restaurar o restablecer datos?", "Restaurar reemplaza los datos actuales. Restablecer elimina datos personalizados y recupera catálogos iniciales. Ambas operaciones requieren cuidado; exporta primero un respaldo."]
    ]
  }
]);
