export const VIEW_HELP = Object.freeze({
  "/resumen": {
    name: "Resumen",
    description: "Revisa los indicadores del período y las citas de hoy.",
    instructions: [
      "Los valores $0 pueden representar ausencia de movimientos o un resultado real igual a cero.",
      "El período global cambia el rango que muestran las cifras.",
      "Desde aquí puedes abrir la agenda completa o consultar el detalle del cálculo."
    ],
    selectors: ['[data-help-target="summary-period"]', '[data-help-target="summary-result"]', '[data-help-target="summary-today"]']
  },
  "/agenda": {
    name: "Agenda",
    description: "Consulta citas, pacientes y servicios.",
    instructions: [
      "Usa las pestañas para cambiar entre Citas, Pacientes y Servicios.",
      "Para agendar necesitas al menos un paciente y un servicio.",
      "Los estados indican si una cita está programada, confirmada, realizada o cancelada."
    ],
    selectors: ['[data-help-target="agenda-tabs"]', "#btnNewCitaAgenda", "#btnNewPersona", "#btnAddServicio"]
  },
  "/dinero": {
    name: "Dinero",
    description: "Administra ingresos, gastos, categorías, recurrentes y apartados.",
    instructions: [
      "Los ingresos y gastos pertenecen al período financiero seleccionado.",
      "Necesitas categorías para registrar gastos.",
      "Los apartados diferencian reglas de ahorro del diezmo; ambos tienen finalidades distintas."
    ],
    selectors: ['[data-help-target="money-tabs"]', ".money-period-controls", "#btnAddManualIncome", "#btnGestionarCategorias"]
  },
  "/historial": {
    name: "Historial",
    description: "Consulta períodos cerrados y sus movimientos archivados.",
    instructions: [
      "Solo aparecen aquí los períodos que ya fueron cerrados.",
      "Puedes consultar, imprimir o descargar el historial.",
      "Las acciones destructivas requieren confirmación."
    ],
    selectors: ['[data-help-target="history-page"]']
  },
  "/admin": {
    name: "Administración",
    description: "Revisa cuentas, roles y estados de acceso.",
    instructions: [
      "La búsqueda filtra cuentas sin cambiar sus datos.",
      "Los cambios de rol y permisos tienen confirmaciones propias.",
      "Las acciones destructivas no deben usarse como prueba."
    ],
    selectors: ["#adminUserSearch", "#adminUserDetail"]
  }
});

export const SECTION_HELP = Object.freeze({
  "/agenda:citas": {
    name: "Agenda · Citas",
    description: "Consulta y programa las atenciones de la agenda.",
    instructions: [
      "Puedes filtrar las citas por estado y navegar por el rango mostrado.",
      "Para crear una cita necesitas pacientes y servicios disponibles.",
      "Las citas pueden incluir pagos, recurrencias y notas según la operación."
    ]
  },
  "/agenda:personas": {
    name: "Agenda · Pacientes",
    description: "Registra pacientes y consulta los servicios asignados.",
    instructions: [
      "Agrega los datos de contacto necesarios y asigna los servicios que recibe la persona.",
      "Puedes consultar y editar una ficha desde su listado.",
      "La búsqueda ayuda a encontrar una persona por nombre, teléfono o dirección."
    ]
  },
  "/agenda:servicios": {
    name: "Agenda · Servicios",
    description: "Administra los servicios que se ofrecen.",
    instructions: [
      "Define nombre, duración, ubicación y tarifa habitual.",
      "Los servicios disponibles pueden asignarse a pacientes y usarse al agendar.",
      "Las citas conservan la información necesaria aunque cambie el catálogo."
    ]
  },
  "/dinero:ingresos": {
    name: "Dinero · Ingresos",
    description: "Consulta cobros y registra ingresos manuales.",
    instructions: [
      "Los movimientos se muestran dentro del período seleccionado.",
      "Puedes filtrar por origen y consultar el desglose por fuente.",
      "Los cobros de citas y los ingresos manuales tienen recorridos distintos."
    ]
  },
  "/dinero:gastos": {
    name: "Dinero · Gastos",
    description: "Organiza categorías, registros y gastos recurrentes.",
    instructions: [
      "Necesitas categorías para registrar gastos.",
      "Los gastos pueden ser pagados o pendientes y pertenecen al período seleccionado.",
      "La sección diferencia registros habituales de programaciones recurrentes."
    ]
  },
  "/dinero:apartados": {
    name: "Dinero · Apartados",
    description: "Revisa el diezmo y las reglas de ahorro.",
    instructions: [
      "El diezmo calcula una deducción; una regla de ahorro define cuánto separar.",
      "Los aportes registran entregas reales y no deben confundirse con gastos.",
      "Las reglas aparecen juntas porque ambas participan en la planificación financiera."
    ]
  },
  "/dinero:resumen": {
    name: "Dinero · Análisis",
    description: "Revisa el análisis financiero y los controles de cierre.",
    instructions: [
      "El período mostrado debe interpretarse junto con sus fechas.",
      "El cierre conserva los movimientos en el Historial según las reglas de la aplicación.",
      "Cierra solo cuando hayas terminado de revisar el rango."
    ]
  },
  "/dinero:proyecciones": {
    name: "Dinero · Proyección",
    description: "Consulta estimaciones basadas en el historial disponible.",
    instructions: [
      "La proyección necesita información cerrada suficiente para mostrar resultados.",
      "Un estado vacío indica qué datos o períodos hacen falta.",
      "Las estimaciones no reemplazan los movimientos reales."
    ]
  }
});

const MODAL_HELP = Object.freeze({
  "crear cita": "Completa paciente, servicios, fecha y hora. La recurrencia es avanzada y se puede revisar antes de guardar.",
  "registrar gasto": "Selecciona categoría, valor, fechas y estado de pago. Si no hay categorías, puedes crear una desde la dependencia.",
  "crear categoría": "Define nombre, frecuencia y tipo. Los datos registrados se conservarán cuando una categoría cambie.",
  "editar categoría": "Revisa nombre, frecuencia y tipo; los cambios pueden afectar cómo se presentan registros existentes.",
  "crear paciente": "Completa los datos necesarios y asigna servicios. Los campos opcionales pueden dejarse sin información.",
  "restaurar respaldo": "Revisa que el archivo sea válido antes de restaurar; esta operación reemplaza los datos actuales.",
  "respaldos y datos": "Puedes exportar una copia o seleccionar un respaldo válido. El restablecimiento es destructivo."
});

export function obtenerAyudaVista(pathname) {
  return VIEW_HELP[pathname] || VIEW_HELP["/resumen"];
}

function normalizarTexto(texto) {
  return String(texto || "").trim().toLocaleLowerCase();
}

export function obtenerAyudaContextual(pathname, root = globalThis.document) {
  const base = obtenerAyudaVista(pathname);
  const modal = root?.querySelector?.("#modalBackdrop:not(.hidden)") &&
    root.querySelector?.("#modalSheet .modal-head h3");
  if (modal) {
    const title = normalizarTexto(modal.textContent);
    const match = Object.entries(MODAL_HELP).find(([key]) => title.includes(key));
    return {
      ...base,
      name: `Formulario · ${modal.textContent.trim()}`,
      description: match ? MODAL_HELP[match[0]] : "Completa los campos de este formulario sin perder la información que ya hayas escrito.",
      instructions: [
        match ? MODAL_HELP[match[0]] : "La ayuda no modifica ni guarda el formulario por ti.",
        "Puedes cerrar la ayuda y regresar al mismo modal con los datos conservados."
      ]
    };
  }

  const activeTab = root?.querySelector?.(`[data-ag-tab][aria-selected="true"], [data-din-tab][aria-selected="true"]`);
  if (activeTab) {
    const tab = activeTab.getAttribute("data-ag-tab") || activeTab.getAttribute("data-din-tab");
    const section = SECTION_HELP[`${pathname}:${tab}`];
    if (section) return { ...base, ...section };
  }
  return base;
}

export function validarSelectoresAyuda(root = globalThis.document) {
  if (!root?.querySelectorAll) return [];
  const faltantes = [];
  for (const [path, ayuda] of Object.entries(VIEW_HELP)) {
    for (const selector of ayuda.selectors) {
      if (!root.querySelectorAll(selector).length) {
        faltantes.push({ path, selector });
      }
    }
  }
  return faltantes;
}
