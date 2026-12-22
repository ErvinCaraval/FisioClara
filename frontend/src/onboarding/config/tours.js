const usuarioTours = [
  {
    id: "configurar-diezmo",
    version: 2,
    title: "Configurar el diezmo",
    route: "dinero",
    routeLabel: "Dinero · Apartados",
    steps: [
      {
        route: "dinero",
        subtab: "apartados",
        selector: ".money-tabs",
        routeLabel: "Dinero · Apartados",
        title: "Abre Apartados",
        description: "Aquí se calcula el diezmo y se administran las reglas de ahorro.",
        action: "Revisar Apartados",
        placement: "bottom"
      },
      {
        selector: '[data-edit-ap="apa_diezmo"]',
        routeLabel: "Dinero · Apartados · Diezmo",
        title: "Abre la regla de diezmo",
        description: "La regla inicial está configurada en 10%; puedes revisar sus valores.",
        action: "Configurar diezmo",
        placement: "bottom"
      },
      {
        openSelector: '[data-edit-ap="apa_diezmo"]',
        selector: "#apVal",
        routeLabel: "Dinero · Apartados · Diezmo",
        title: "Revisa el porcentaje",
        description: "El diezmo puede ser un porcentaje o un monto fijo; revisa la configuración sin guardarla.",
        action: "Revisar porcentaje o monto",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#apTitheStatus",
        routeLabel: "Dinero · Apartados · Diezmo",
        title: "Revisa el estado",
        description: "Activa calcula el diezmo; suspendida lo pausa; finalizada deja de calcularlo. No se puede eliminar.",
        action: "Revisar estado y período",
        placement: "bottom",
        modal: true,
        example: {
          title: "Antes de cambiarlo",
          details: [
            "El período financiero seleccionado determina a qué rango se aplica",
            "Finalizarlo no borra el historial de cierres",
            "En esta práctica no cambies ni guardes la regla"
          ]
        }
      },
      {
        selector: "#btnSaveAp",
        routeLabel: "Dinero · Apartados · Diezmo",
        title: "No guardes durante la práctica",
        description: "En el uso real, este botón guarda el porcentaje o monto y el estado. Aquí solo aprende dónde se configuran.",
        action: "Cerrar el recorrido sin guardar",
        placement: "top",
        modal: true
      }
    ]
  },
  {
    id: "resumen",
    version: 2,
    title: "Recorrido del resumen",
    route: "hoy",
    routeLabel: "Resumen",
    steps: [
      {
        selector: ".hero-card",
        routeLabel: "Resumen",
        title: "Tu panorama",
        description: "Aquí ves la ganancia neta y los indicadores del período seleccionado.",
        action: "Revisar resumen",
        placement: "bottom"
      },
      {
        selector: ".summary-toolbar",
        routeLabel: "Resumen",
        title: "Elige el período",
        description: "Las pestañas de frecuencia cambian el rango de las métricas; las flechas recorren períodos.",
        action: "Revisar frecuencia y navegación",
        placement: "bottom"
      },
      {
        selector: "[data-period-customize]",
        routeLabel: "Resumen · Personalizar período",
        title: "Personalizar el período",
        description:
          "El diálogo permite elegir el modo del período y aplicar el ajuste solo a esa frecuencia. Si está bloqueado, no agregues datos para habilitarlo.",
        action: "Revisar los modos disponibles",
        placement: "bottom",
        example: {
          title: "Qué configurar en el diálogo",
          details: [
            "Calendario: usa los límites naturales de la frecuencia",
            "Ciclo desde una fecha: indica cada cuántos días y la fecha inicial",
            "Rango exacto: define Desde y Hasta (ambos incluidos), luego aplica"
          ]
        }
      },
      {
        selector: ".summary-stats",
        routeLabel: "Resumen",
        title: "Lee tus indicadores",
        description: "Ingresos, gastos, citas realizadas y saldo pendiente se actualizan juntos.",
        action: "Revisar indicadores",
        placement: "top"
      },
      {
        selector: ".summary-today-section",
        routeLabel: "Resumen",
        title: "Hoy en tu agenda",
        description: "Consulta citas de hoy, márcalas realizadas o registra cobros pendientes.",
        action: "Abrir una cita",
        placement: "top"
      },
      {
        selector: ".hero-breakdown-toggle",
        routeLabel: "Resumen",
        title: "Comprueba cómo se calcula el resultado",
        description: "Despliega el detalle para ver qué ingresos, gastos y apartados forman la ganancia.",
        action: "Revisar el desglose",
        placement: "bottom"
      },
      {
        selector: "#btnHoyVerAgenda",
        routeLabel: "Resumen",
        title: "Abre la agenda completa",
        description: "Este enlace lleva a la vista de citas sin perder el período actual.",
        action: "Ir a Agenda",
        placement: "bottom"
      },
      {
        selector: "#btnHeaderTheme",
        routeLabel: "Resumen · Preferencias",
        title: "Cambia el tema visual",
        description: "Este botón alterna entre tema claro y oscuro; no cambia tus datos.",
        action: "Ubicar el cambio de tema",
        placement: "bottom"
      },
      {
        selector: "#btnHeaderSync",
        routeLabel: "Resumen · Sincronización",
        title: "Comprueba la sincronización",
        description: "El indicador informa si los cambios están sincronizados con tu cuenta.",
        action: "Revisar el estado",
        placement: "bottom"
      },
      {
        openSelector: "#btnHeaderBackup",
        selector: "#btnModalExportJson",
        routeLabel: "Resumen · Respaldo",
        title: "Respalda tus datos",
        description: "Exportar descarga una copia de los datos actuales en formato JSON.",
        action: "Revisar exportación",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#backupFile",
        routeLabel: "Resumen · Restaurar respaldo",
        title: "Selecciona el archivo antes de restaurar",
        description: "Elige un JSON exportado por FisioClara; revisa su contenido y solo entonces se habilita la restauración.",
        action: "Revisar selección segura",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnModalRestoreJson",
        routeLabel: "Resumen · Restaurar respaldo",
        title: "Restaurar reemplaza los datos",
        description: "La restauración sustituye los datos guardados en este dispositivo. Exporta un respaldo antes y no pulses el botón durante la práctica.",
        action: "Revisar el riesgo sin restaurar",
        placement: "top",
        modal: true
      },
      {
        selector: "#btnModalResetData",
        routeLabel: "Resumen · Restablecer datos",
        title: "Restablecer es una acción destructiva",
        description: "Elimina los datos del dispositivo después de una confirmación. No lo uses para practicar; conserva antes un respaldo.",
        action: "Ubicar la acción sin pulsarla",
        placement: "top",
        modal: true
      },
      {
        selector: "#btnLogout",
        routeLabel: "Resumen · Cuenta",
        title: "Cierra sesión al terminar",
        description: "Cerrar sesión sale de la cuenta; no elimina tus registros. No pulses este control durante el recorrido.",
        action: "Ubicar cerrar sesión",
        placement: "bottom"
      },
      {
        selector: "#btnHeaderHelp",
        routeLabel: "Resumen",
        title: "Ayuda cuando la necesites",
        description: "El centro de ayuda guarda avances y puede repetir recorridos.",
        action: "Abrir ayuda",
        placement: "bottom"
      }
    ]
  },
  {
    id: "primer-periodo",
    version: 2,
    title: "Crear y cerrar el primer período",
    route: "dinero",
    routeLabel: "Dinero",
    steps: [
      {
        route: "dinero",
        subtab: "proyecciones",
        selector: ".projection-period-controls",
        routeLabel: "Dinero · Proyecciones",
        title: "Elige el período",
        description: "Revisa el período que se usaría en un cierre. Esta práctica no cambia la selección real.",
        action: "Elegir período",
        placement: "bottom"
      },
      {
        selector: ".projection-controls",
        routeLabel: "Dinero · Proyecciones",
        title: "Revisa el historial necesario",
        description: "La proyección usa períodos cerrados compatibles; si todavía no hay ninguno, esta sección explica cómo habilitarlos.",
        action: "Revisar el ejemplo",
        placement: "bottom",
        example: {
          title: "Ejemplo de práctica",
          details: [
            "Se requieren períodos cerrados de la frecuencia seleccionada",
            "Sin historial compatible, no se genera una proyección",
            "No es necesario crear movimientos ni cerrar períodos para practicar"
          ]
        }
      },
      {
        selector: "[data-close-financial-period]",
        routeLabel: "Dinero · Proyecciones",
        title: "Así se cerraría el período",
        description: "Cierra solo después de revisar los movimientos y la confirmación. El cierre es definitivo y elimina las citas dentro de ese rango.",
        action: "Finalizar la práctica sin cerrar nada",
        placement: "bottom",
        example: {
          title: "En un cierre real",
          details: [
            "Se archivan los ingresos, gastos y aportes fechados en el rango; el diálogo informa si incluye fechas futuras",
            "Se eliminan todas las citas del rango, sin importar su estado, y no se pueden recuperar desde el cierre",
            "El período y sus movimientos quedan en Historial; aquí no cerramos nada"
          ]
        }
      },
      {
        route: "historial",
        selector: ".history-page",
        routeLabel: "Historial",
        title: "Después del cierre, consulta Historial",
        description: "Un cierre real aparece aquí con su resumen, movimientos y acciones de descarga. En esta práctica no creamos ese cierre.",
        action: "Revisar dónde queda archivado",
        placement: "bottom",
        example: {
          title: "Secuencia recomendada",
          details: [
            "Verifica el rango y los movimientos antes de cerrar",
            "Cierra solo cuando hayas terminado de registrarlos",
            "Después consulta el resumen y los movimientos en Historial"
          ]
        }
      }
    ]
  },
  {
    id: "periodo-personalizado",
    version: 2,
    title: "Crear un período personalizado",
    route: "hoy",
    routeLabel: "Resumen",
    steps: [
      {
        selector: ".summary-toolbar",
        routeLabel: "Resumen",
        title: "Elige la frecuencia",
        description: "Observa las frecuencias disponibles. En esta práctica no cambiaremos la selección real.",
        action: "Elegir frecuencia",
        placement: "bottom"
      },
      {
        selector: "[data-period-customize]",
        routeLabel: "Resumen · Personalizar período",
        title: "La personalización en la pantalla real",
        description:
          "Personaliza el período antes de registrar movimientos. Al aplicar, la opción queda bloqueada hasta cerrar ese mismo período; cerrar es definitivo. No apliques ni cierres durante esta práctica.",
        action: "Revisar el formulario",
        placement: "bottom",
        example: {
          title: "Si todavía aparece bloqueado",
          details: [
            "Un período aplicado queda bloqueado para evitar cambiar su rango mientras se registran movimientos",
            "Para reactivarlo, debes registrar al menos un ingreso o gasto y cerrar ese mismo período",
            "El cierre no se puede deshacer; no registres datos ni cierres para habilitar una práctica"
          ]
        }
      },
      {
        selector: ".summary-toolbar",
        routeLabel: "Resumen · Ejemplo de práctica",
        title: "Ejemplo: configura una quincena",
        description: "En la pantalla real, elige Rango exacto, define las fechas incluidas y aplica. El siguiente ejemplo no se guarda.",
        action: "Finalizar sin aplicar cambios",
        placement: "bottom",
        example: {
          title: "Ejemplo, no se guarda",
          details: [
            "Frecuencia elegida: quincenal",
            "Tipo: rango exacto",
            "Desde: 1 de diciembre · Hasta: 15 de diciembre (incluidos)",
            "Al aplicar, el ajuste queda asociado a esa frecuencia"
          ]
        }
      }
    ]
  },
  {
    id: "agenda-citas",
    version: 3,
    title: "Agenda · Citas",
    route: "agenda",
    routeLabel: "Agenda",
    steps: [
      {
        route: "agenda",
        subtab: "citas",
        selector: ".agenda-tabs",
        routeLabel: "Agenda · Citas",
        title: "Organiza tu agenda",
        description: "Estas pestañas separan citas, personas y servicios.",
        action: "Cambiar pestaña",
        placement: "bottom"
      },
      {
        selector: ".agenda-period-navigation",
        routeLabel: "Agenda · Citas",
        title: "Elige el rango",
        description: "Navega por fechas y cambia la vista de citas del período.",
        action: "Revisar período",
        placement: "bottom"
      },
      {
        selector: "[data-agenda-status-filter]",
        routeLabel: "Agenda · Citas",
        title: "Filtra por estado",
        description: "Muestra todos, por atender, realizados o por cobrar.",
        action: "Probar filtro",
        placement: "bottom"
      },
      {
        openSelector: "#btnNewCitaAgenda",
        selectors: ["#citPac", "#btnModalCreateFirstPerson"],
        routeLabel: "Agenda · Citas · Nueva cita",
        title: "Elige la persona",
        description: "Selecciona el paciente o agrega uno nuevo desde el mismo modal.",
        action: "Elegir paciente",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citServices",
        routeLabel: "Agenda · Citas · Nueva cita",
        title: "Selecciona servicios",
        description: "La duración y el valor se calculan con los servicios elegidos.",
        action: "Elegir servicios",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citFecha",
        routeLabel: "Agenda · Citas · Nueva cita",
        title: "Define la fecha",
        description: "El sistema valida fechas, horarios y cruces con otras citas.",
        action: "Elegir fecha",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citInicio",
        routeLabel: "Agenda · Citas · Nueva cita",
        title: "Define la hora",
        description: "La hora final se calcula según la duración de los servicios.",
        action: "Elegir hora",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citValor",
        routeLabel: "Agenda · Citas · Nueva cita",
        title: "Revisa el valor",
        description: "Puedes conservar el valor calculado o ajustarlo si corresponde.",
        action: "Revisar valor",
        placement: "bottom",
        modal: true
      },
      {
        selector: ".modal-payment-box",
        routeLabel: "Agenda · Citas · Nueva cita",
        title: "Define cómo se cobrará",
        description: "Una cita nueva queda programada y pendiente de cobro, salvo que marques que ya fue cobrada.",
        action: "Revisar estado del pago",
        placement: "bottom",
        modal: true,
        example: {
          title: "No confundas estado y pago",
          details: [
            "Programada, confirmada, realizada, cancelada o no asistió describen la cita",
            "Pendiente o ya cobrada describen el dinero",
            "El estado de la cita se cambia al editarla"
          ]
        }
      },
      {
        selector: "#citRepetir",
        routeLabel: "Agenda · Citas · Nueva cita",
        title: "Repite la cita",
        description: "Configura frecuencia, días y fin para crear una serie.",
        action: "Configurar repetición",
        placement: "bottom",
        modal: true
      },
      {
        openSelector: "#citRepetir",
        selector: "#citRecInterval",
        routeLabel: "Agenda · Citas · Repetición",
        title: "Define la frecuencia",
        description: "Al activar Repetir, elige cada cuántas semanas se agendan las sesiones.",
        action: "Revisar frecuencia",
        placement: "bottom",
        modal: true
      },
      {
        selector: "[data-cit-weekday]",
        routeLabel: "Agenda · Citas · Repetición",
        title: "Elige los días de atención",
        description: "La fecha inicial siempre se incluye; puedes sumar otros días de la semana.",
        action: "Revisar días",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citRecCount",
        routeLabel: "Agenda · Citas · Repetición",
        title: "Decide cuándo termina",
        description: "Puedes indicar una cantidad de citas o elegir una fecha final; el límite es 365 citas por serie.",
        action: "Revisar cantidad",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citRecEndDate",
        routeLabel: "Agenda · Citas · Repetición",
        title: "También puedes terminar por fecha",
        description: "La alternativa «Hasta el» agenda las ocurrencias hasta la fecha indicada.",
        action: "Revisar fecha final",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citRecPreview",
        routeLabel: "Agenda · Citas · Repetición",
        title: "Confirma la vista previa",
        description: "Revisa las fechas propuestas y cualquier conflicto antes de agendar la serie.",
        action: "Revisar vista previa",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citRecStatus",
        routeLabel: "Agenda · Citas · Repetición",
        title: "Elige el estado de las nuevas citas",
        description: "La serie puede quedar programada, confirmada, realizada, cancelada o marcada como no asistió.",
        action: "Revisar estado de la serie",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citRecStatusScope",
        routeLabel: "Agenda · Citas · Repetición",
        title: "Indica a cuáles citas aplicar el estado",
        description: "Puedes aplicar el estado a todas, elegir fechas o dejar todas programadas.",
        action: "Revisar alcance",
        placement: "bottom",
        modal: true,
        example: {
          title: "Si eliges solo algunas",
          details: [
            "Selecciona «Solo las citas que elija»",
            "Marca las fechas que recibirán el estado",
            "Las demás quedan programadas"
          ]
        }
      },
      {
        selector: "#citPagoChips",
        routeLabel: "Agenda · Citas · Pago",
        title: "Elige pendiente o ya cobrada",
        description: "Si marcas que ya fue cobrada, registra la fecha, el medio y el monto recibido.",
        action: "Revisar opciones de pago",
        placement: "bottom",
        modal: true
      },
      {
        openSelector: '[data-cit-pago="cobrada"]',
        selector: "#citFechaCobro",
        routeLabel: "Agenda · Citas · Pago",
        title: "Registra la fecha real del cobro",
        description: "Al seleccionar «Ya cobrada» se muestran los datos del pago recibido.",
        action: "Revisar fecha del cobro",
        placement: "bottom",
        modal: true
      },
      {
        selector: "[data-cit-medio]",
        routeLabel: "Agenda · Citas · Pago",
        title: "Indica el medio de pago",
        description: "Selecciona cómo recibiste el dinero para clasificar el cobro.",
        action: "Revisar medio de pago",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citMontoPagado",
        routeLabel: "Agenda · Citas · Pago",
        title: "Confirma el monto recibido",
        description: "Puedes registrar un abono parcial; el saldo de la cita se calcula con lo que falta por cobrar.",
        action: "Revisar monto",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citRecPaymentScope",
        routeLabel: "Agenda · Citas · Pago de una serie",
        title: "Define a cuáles citas asignar el cobro",
        description: "Al repetir una cita ya cobrada, decide si el cobro corresponde a la primera, a todas, a algunas o a ninguna.",
        action: "Revisar alcance del cobro",
        placement: "bottom",
        modal: true,
        example: {
          title: "Un cobro no se duplica por accidente",
          details: [
            "«Solo la primera cita» registra un único cobro",
            "«Todas» registra un cobro por cada sesión",
            "«Ninguna» deja la serie pendiente de cobro"
          ]
        }
      },
      {
        selector: "#btnGuardarCita",
        routeLabel: "Agenda · Citas · Nueva cita",
        title: "Así se guardaría la cita",
        description: "En el uso real, este botón guardaría la cita. En esta práctica no se crea ningún registro.",
        action: "Revisar el paso de guardado",
        placement: "top",
        modal: true
      },
      {
        selector: "[data-agenda-status-filter]",
        routeLabel: "Agenda · Citas · Ejemplo",
        title: "Así se marca como realizada",
        description: "En una cita real, este control cambia su estado. Aquí solo revisamos un ejemplo.",
        action: "Revisar el ejemplo",
        placement: "left",
        example: {
          title: "Cita de ejemplo, no se guarda",
          details: [
            "Estado inicial: Por atender",
            "Después de la atención: Realizada",
            "No se modifica ninguna cita"
          ]
        }
      },
      {
        selector: "[data-agenda-status-filter]",
        routeLabel: "Agenda · Citas · Cobro",
        title: "Así se registra un cobro",
        description: "Un cobro se vincula a una cita y reduce su saldo pendiente. En esta práctica no se registra.",
        action: "Revisar el ejemplo",
        placement: "bottom",
        example: {
          title: "Cobro de ejemplo, no se guarda",
          details: [
            "Cita: valoración inicial",
            "Monto recibido: $80.000",
            "Saldo pendiente: $0"
          ]
        }
      },
      {
        selector: ".agenda-appointments",
        routeLabel: "Agenda · Citas · Edición",
        title: "Editar una cita existente",
        description: "Desde la ficha puedes cambiar estado, elegir si el cambio aplica a una o varias citas de la serie, descargar el evento o eliminarlo.",
        action: "Revisar acciones de edición",
        placement: "top",
        example: {
          title: "Al editar una cita",
          details: [
            "Los cobros existentes se conservan y no cambian al editar",
            "Eliminar una cita de una serie afecta solo a esa fecha",
            "Descargar para calendario crea un archivo .ics; eliminar requiere confirmación"
          ]
        }
      }
    ]
  },
  {
    id: "agenda-personas",
    version: 3,
    title: "Agenda · Personas",
    route: "agenda",
    routeLabel: "Agenda",
    steps: [
      {
        route: "agenda",
        subtab: "personas",
        selector: ".agenda-tabs",
        routeLabel: "Agenda · Personas",
        title: "Abre Personas",
        description: "El directorio guarda datos de contacto y servicios asignados.",
        action: "Abrir Personas",
        placement: "bottom"
      },
      {
        selector: "#agPacSearch",
        routeLabel: "Agenda · Personas",
        title: "Busca personas",
        description: "Filtra por nombre, teléfono o dirección.",
        action: "Buscar persona",
        placement: "bottom"
      },
      {
        openSelector: "#btnNewPersona",
        selector: "#npNom",
        routeLabel: "Agenda · Personas · Nueva persona",
        title: "Nombre de la persona",
        description: "Escribe un nombre con letras; se usa para identificar el registro.",
        action: "Agregar nombre",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#npIni",
        routeLabel: "Agenda · Personas · Nueva persona",
        title: "Usa iniciales para identificarla",
        description: "Las iniciales se muestran en la tarjeta del directorio; son opcionales.",
        action: "Revisar iniciales",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#npServices",
        routeLabel: "Agenda · Personas · Nueva persona",
        title: "Asigna servicios",
        description: "La persona podrá recibir solo los servicios seleccionados.",
        action: "Asignar servicios",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#npTel",
        routeLabel: "Agenda · Personas · Nueva persona",
        title: "Datos de contacto",
        description: "Registra teléfono, pagador, dirección y nota si son necesarios.",
        action: "Completar datos",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#npNom",
        routeLabel: "Agenda · Personas · Nueva persona",
        title: "Estado activo",
        description: "Las personas nuevas quedan activas por defecto. Al editar una ficha puedes suspenderla.",
        action: "Revisar estado",
        placement: "bottom",
        modal: true,
        example: {
          title: "Estado de ejemplo",
          details: [
            "Persona nueva: activa por defecto",
            "Al editar una ficha existente, el interruptor permite activarla o desactivarla",
            "Este ejemplo no cambia ningún estado"
          ]
        }
      },
      {
        selector: "#btnSavePac",
        routeLabel: "Agenda · Personas · Nueva persona",
        title: "Así se guardaría la persona",
        description: "En el uso real, este botón guardaría la ficha. En la práctica no se crea ningún registro.",
        action: "Revisar el paso de guardado",
        placement: "top",
        modal: true
      },
      {
        route: "agenda",
        subtab: "personas",
        selector: ".agenda-tabs",
        routeLabel: "Agenda · Personas · Ejemplo",
        title: "Protege la eliminación",
        description: "Al editar una persona existente, la aplicación pide confirmar antes de eliminarla. Aquí no se borra ningún registro.",
        action: "Revisar el ejemplo",
        placement: "bottom",
        example: {
          title: "Confirmación de ejemplo",
          details: [
            "Editar permite cambiar contacto, pagador, dirección, nota y servicios asignados",
            "Eliminar también elimina sus citas asociadas; los ingresos ya cobrados se conservan",
            "La eliminación requiere confirmación explícita y aquí no se borra nada"
          ]
        }
      }
    ]
  },
  {
    id: "agenda-servicios",
    version: 3,
    title: "Agenda · Servicios",
    route: "agenda",
    routeLabel: "Agenda",
    steps: [
      {
        route: "agenda",
        subtab: "servicios",
        selector: ".agenda-tabs",
        routeLabel: "Agenda · Servicios",
        title: "Abre Servicios",
        description: "El catálogo define tarifas, duración y lugar de atención.",
        action: "Abrir Servicios",
        placement: "bottom"
      },
      {
        openSelector: "#btnAddServicio",
        selector: "#srvNom",
        routeLabel: "Agenda · Servicios · Nuevo servicio",
        title: "Nombre del servicio",
        description: "Describe claramente la atención que ofrecerás.",
        action: "Escribir nombre",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#srvVal",
        routeLabel: "Agenda · Servicios · Nuevo servicio",
        title: "Tarifa base",
        description: "Este valor se usa al crear citas y conservar su precio.",
        action: "Definir tarifa",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#srvDom",
        routeLabel: "Agenda · Servicios · Nuevo servicio",
        title: "Recargo domiciliario",
        description: "Agrega un valor adicional solo cuando la atención sea a domicilio.",
        action: "Definir recargo",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#srvDur",
        routeLabel: "Agenda · Servicios · Nuevo servicio",
        title: "Duración",
        description: "Define los minutos que ocupa la atención en la agenda.",
        action: "Elegir duración",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#srvLug",
        routeLabel: "Agenda · Servicios · Nuevo servicio",
        title: "Lugar de atención",
        description: "Indica si se atiende en consultorio, domicilio u otro lugar.",
        action: "Elegir lugar",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnSaveSrv",
        routeLabel: "Agenda · Servicios · Nuevo servicio",
        title: "Así se guardaría el servicio",
        description: "En el uso real, este botón guardaría el servicio para asignarlo a personas y citas. En esta práctica no se guarda.",
        action: "Revisar el paso de guardado",
        placement: "top",
        modal: true
      },
      {
        selector: ".agenda-services",
        routeLabel: "Agenda · Servicios · Edición",
        title: "Editar o eliminar un servicio",
        description: "Selecciona una tarjeta para ajustar la tarifa, el recargo, la duración o el lugar. La acción de eliminar solo aparece al editar.",
        action: "Revisar edición y eliminación",
        placement: "top",
        example: {
          title: "Antes de eliminar",
          details: [
            "Eliminar quita el servicio de las personas asignadas",
            "Las citas anteriores conservan su fecha y valor",
            "No se elimina ningún servicio durante esta práctica"
          ]
        }
      }
    ]
  },
  {
    id: "dinero-ingresos",
    version: 3,
    title: "Dinero · Ingresos",
    route: "dinero",
    routeLabel: "Dinero",
    steps: [
      {
        route: "dinero",
        subtab: "ingresos",
        selector: ".money-tabs",
        routeLabel: "Dinero · Ingresos",
        title: "Abre Ingresos",
        description: "Consulta cobros de citas, ingresos manuales y fuentes.",
        action: "Abrir Ingresos",
        placement: "bottom"
      },
      {
        openSelector: "#btnAddManualIncome",
        selector: "#manualIncomeConcept",
        routeLabel: "Dinero · Ingresos · Nuevo ingreso",
        title: "Describe el ingreso",
        description: "Usa un concepto claro para reconocer el movimiento.",
        action: "Escribir concepto",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#manualIncomeSource",
        routeLabel: "Dinero · Ingresos · Nuevo ingreso",
        title: "Clasifica la fuente",
        description: "Asigna una fuente para saber de dónde llegó el dinero.",
        action: "Elegir fuente",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#manualIncomeDate",
        routeLabel: "Dinero · Ingresos · Nuevo ingreso",
        title: "Fecha del ingreso",
        description: "La fecha determina el período financiero al que pertenece.",
        action: "Elegir fecha",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#manualIncomeAmount",
        routeLabel: "Dinero · Ingresos · Nuevo ingreso",
        title: "Monto recibido",
        description: "Registra el valor exacto que entró a tu cuenta.",
        action: "Ingresar monto",
        placement: "bottom",
        modal: true
      },
      {
        selector: "[data-manual-income-method]",
        routeLabel: "Dinero · Ingresos · Nuevo ingreso",
        title: "Clasifica el medio de pago",
        description: "Selecciona el medio por el que recibiste el dinero; el filtro del período permite comparar los resultados.",
        action: "Revisar medio de pago",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#manualIncomePayer",
        routeLabel: "Dinero · Ingresos · Nuevo ingreso",
        title: "Origen o pagador",
        description: "Añade el detalle que te permita reconocer el movimiento.",
        action: "Completar origen",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#manualIncomeNote",
        routeLabel: "Dinero · Ingresos · Nuevo ingreso",
        title: "Agrega observaciones si hacen falta",
        description: "La referencia identifica a la persona o el origen; las observaciones agregan un detalle opcional.",
        action: "Revisar notas",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnSaveManualIncome",
        routeLabel: "Dinero · Ingresos · Nuevo ingreso",
        title: "Así se guardaría el ingreso",
        description: "En el uso real, el movimiento aparecería en el período seleccionado. En esta práctica no se registra.",
        action: "Revisar el paso de guardado",
        placement: "top",
        modal: true
      },
      {
        openSelector: "#btnManageIncomeSources",
        selector: "#btnAddIncomeSource",
        routeLabel: "Dinero · Ingresos · Fuentes",
        title: "Gestiona fuentes",
        description: "Crea, edita o desactiva fuentes para clasificar ingresos.",
        action: "Abrir fuentes",
        placement: "bottom",
        modal: true
      },
      {
        openSelector: "#btnAddIncomeSource",
        selector: "#incomeSourceName",
        routeLabel: "Dinero · Ingresos · Nueva fuente",
        title: "Nombre de la fuente",
        description: "Usa un nombre corto y reconocible.",
        action: "Escribir nombre",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#incomeSourceDescription",
        routeLabel: "Dinero · Ingresos · Nueva fuente",
        title: "Descripción",
        description: "Explica qué ingresos pertenecen a esta fuente.",
        action: "Agregar descripción",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#incomeSourceColor",
        routeLabel: "Dinero · Ingresos · Nueva fuente",
        title: "Identificador visual",
        description: "Elige un color para reconocer la fuente en los gráficos.",
        action: "Elegir color",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnSaveIncomeSource",
        routeLabel: "Dinero · Ingresos · Nueva fuente",
        title: "Así se guardaría la fuente",
        description: "En el uso real, podrías usarla al clasificar ingresos manuales. En esta práctica no se crea.",
        action: "Revisar el paso de guardado",
        placement: "top",
        modal: true
      },
      {
        openSelector: "#btnCancelIncomeSource",
        selector: "#btnAddIncomeSource",
        routeLabel: "Dinero · Ingresos · Fuentes",
        title: "Edita o desactiva fuentes existentes",
        description: "Al volver a la lista, los botones de cada fuente permiten cambiar sus datos o alternar su estado.",
        action: "Volver sin guardar la fuente de ejemplo",
        placement: "bottom",
        modal: true,
        example: {
          title: "Qué ocurre al desactivarla",
          details: [
            "Las fuentes inactivas dejan de ofrecerse para nuevos ingresos",
            "Los movimientos históricos conservan su clasificación",
            "No guardes ni cambies fuentes durante la práctica"
          ]
        }
      },
      {
        selector: "#incomeOriginFilter",
        routeLabel: "Dinero · Ingresos",
        title: "Filtra por origen",
        description: "Muestra todos, manuales o cobros vinculados a citas.",
        action: "Cambiar filtro",
        placement: "bottom"
      },
      {
        selector: ".income-total-card",
        routeLabel: "Dinero · Ingresos",
        title: "Total recibido",
        description: "Resume los ingresos del período y filtro actuales.",
        action: "Revisar total",
        placement: "bottom"
      },
      {
        selector: ".income-payments",
        routeLabel: "Dinero · Ingresos · Cobros",
        title: "Edita cobros y registra devoluciones",
        description: "Abre un cobro existente para revisar sus datos, registrar una devolución o eliminarlo si las reglas del período lo permiten.",
        action: "Revisar acciones de cobros",
        placement: "top",
        example: {
          title: "Antes de editar o devolver",
          details: [
            "La devolución es un movimiento negativo vinculado al cobro original y no puede superar el saldo disponible",
            "Los movimientos de períodos cerrados no se pueden modificar ni eliminar",
            "Una devolución se registra con su fecha y queda asignada al período correspondiente"
          ]
        }
      }
    ]
  },
  {
    id: "dinero-gastos",
    version: 3,
    title: "Dinero · Gastos",
    route: "dinero",
    routeLabel: "Dinero",
    steps: [
      {
        route: "dinero",
        subtab: "gastos",
        selector: ".money-tabs",
        routeLabel: "Dinero · Gastos",
        title: "Abre Gastos",
        description: "Registra gastos reales, pendientes y programaciones.",
        action: "Abrir Gastos",
        placement: "bottom"
      },
      {
        openSelector: "#btnGestionarCategorias",
        selector: "#btnNuevaCategoriaGasto",
        routeLabel: "Dinero · Gastos · Categorías",
        title: "Gestiona categorías",
        description: "Las categorías organizan gastos por frecuencia y tipo.",
        action: "Abrir categorías",
        placement: "bottom",
        modal: true
      },
      {
        openSelector: "#btnNuevaCategoriaGasto",
        selector: "#nombreCategoriaGasto",
        routeLabel: "Dinero · Gastos · Nueva categoría",
        title: "Nombre de categoría",
        description: "Usa un nombre único y fácil de reconocer.",
        action: "Escribir nombre",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#frecuenciaCategoriaGasto",
        routeLabel: "Dinero · Gastos · Nueva categoría",
        title: "Frecuencia",
        description: "Define cómo se clasifica el gasto en el análisis.",
        action: "Elegir frecuencia",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#tipoCategoriaGasto",
        routeLabel: "Dinero · Gastos · Nueva categoría",
        title: "Tipo de gasto",
        description: "Clasifica el gasto como trabajo, personal o sin clasificar.",
        action: "Elegir tipo",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnGuardarCategoriaGasto",
        routeLabel: "Dinero · Gastos · Nueva categoría",
        title: "Así se guardaría la categoría",
        description: "En el uso real, este botón guardaría la categoría. En la práctica no se crea ninguna.",
        action: "Revisar el paso de guardado",
        placement: "top",
        modal: true
      },
      {
        selector: ".expense-management-actions",
        routeLabel: "Dinero · Gastos · Categorías",
        title: "Edita categorías con cuidado",
        description: "Desde Categorías puedes editar su frecuencia o tipo. Al eliminarla, los gastos históricos conservan la categoría guardada.",
        action: "Revisar edición y eliminación",
        placement: "bottom",
        example: {
          title: "Antes de borrar una categoría",
          details: [
            "Comprueba si tiene gastos o programaciones asociadas",
            "Eliminarla no borra la categoría histórica de movimientos ya registrados",
            "No elimines categorías durante esta práctica"
          ]
        }
      },
      {
        selector: "#btnProgramarGasto",
        routeLabel: "Dinero · Gastos · Programación",
        title: "Programa gastos previsibles",
        description: "Primero crea una categoría. Después puedes definir una programación y revisar sus ocurrencias antes de guardarla.",
        action: "Revisar el acceso a programaciones",
        placement: "bottom",
        example: {
          title: "Campos de una programación",
          details: [
            "Nombre, categoría y frecuencia con intervalo",
            "Tipo de monto (fijo o variable) y monto por ocurrencia",
            "Fechas Desde/Hasta; la calculadora permite revisar una fórmula y aplicar el monto",
            "Las ocurrencias aparecen pendientes y se pueden editar, suspender, reanudar o eliminar"
          ]
        }
      },
      {
        selector: ".expense-schedules",
        routeLabel: "Dinero · Gastos · Programación",
        title: "Revisa las programaciones",
        description: "La lista muestra el estado y las próximas ocurrencias. Puedes editar o pausar una programación sin registrar un pago.",
        action: "Revisar un ejemplo",
        placement: "top",
        example: {
          title: "Programación de ejemplo, no se guarda",
          details: [
            "Nombre: Arriendo del consultorio",
            "Frecuencia: mensual · intervalo: cada mes",
            "Tipo: monto fijo · $800.000 por ocurrencia",
            "Rango: del 1 de enero al 31 de diciembre",
            "Suspender pausa nuevas ocurrencias; eliminar quita la programación"
          ]
        }
      },
      {
        selector: ".expense-movements",
        routeLabel: "Dinero · Gastos",
        title: "Revisa gastos y pendientes",
        description: "El resumen separa el gasto real del pendiente; los filtros agrupan por frecuencia y las filas permiten editar o marcar pagado.",
        action: "Revisar el ejemplo",
        placement: "top",
        example: {
          title: "Cómo leer y actualizar movimientos",
          details: [
            "Usa el filtro de frecuencia para ver un subtotal",
            "«Marcar pagado» abre el movimiento para registrar su fecha real de pago",
            "Editar permite cambiar sus datos; eliminar está limitado por el período cerrado"
          ]
        }
      }
    ]
  },
  {
    id: "dinero-registrar-gasto",
    version: 2,
    title: "Dinero · Registrar gasto",
    route: "dinero",
    routeLabel: "Dinero",
    steps: [
      {
        route: "dinero",
        subtab: "gastos",
        selector: ".money-tabs",
        routeLabel: "Dinero · Gastos",
        title: "Abre Gastos",
        description: "Desde esta pestaña se registran movimientos y se consultan sus estados.",
        action: "Abrir Gastos",
        placement: "bottom"
      },
      {
        selector: ".expense-management-actions",
        routeLabel: "Dinero · Gastos · Registrar",
        title: "Antes de registrar",
        description: "Para habilitar el formulario se necesita al menos una categoría. Esta práctica no crea categorías ni gastos reales.",
        action: "Revisar requisito",
        placement: "bottom",
        example: {
          title: "Requisito de ejemplo",
          details: [
            "Primero configura una categoría de gasto",
            "Después podrás abrir el formulario de registro",
            "No necesitas guardar datos para completar esta práctica"
          ]
        }
      },
      {
        selector: ".expense-movements",
        routeLabel: "Dinero · Gastos · Ejemplo",
        title: "Completa los datos del gasto",
        description: "El formulario pide categoría, frecuencia, monto, rango de fechas, estado de pago y una nota opcional.",
        action: "Ver campos",
        placement: "top",
        example: {
          title: "Gasto pagado de ejemplo, no se guarda",
          details: [
            "Categoría: Insumos; su frecuencia y tipo determinan cómo se agrupa",
            "Frecuencia: mensual · rango: 1 al 31 de enero",
            "Monto: $45.000",
            "Estado: Pagado · fecha real de pago: 15 de enero",
            "Nota opcional: material para una sesión",
            "La calculadora permite escribir una fórmula, revisar el resultado y pasarlo al monto sin registrar el gasto"
          ]
        }
      },
      {
        selector: ".expense-movements",
        routeLabel: "Dinero · Gastos · Calculadora",
        title: "Usa la calculadora de gastos",
        description: "En el formulario abre «Calculadora de gastos», escribe una expresión o usa el teclado y revisa el resultado antes de aplicarlo al monto.",
        action: "Revisar las teclas disponibles",
        placement: "top",
        example: {
          title: "Funciones del teclado",
          details: [
            "AC borra toda la expresión; ⌫ elimina el último carácter",
            "Usa números, punto decimal, paréntesis y suma, resta, multiplicación o división",
            "√x calcula raíz cuadrada; xʸ y x² elevan a una potencia; % inserta un cálculo porcentual",
            "«Usar monto calculado» solo copia el resultado al campo; el gasto se registra después de confirmar"
          ]
        }
      },
      {
        selector: ".expense-movements",
        routeLabel: "Dinero · Gastos · Ejemplo",
        title: "Distingue pagado y pendiente",
        description: "Un gasto pendiente queda visible para seguimiento; al pagarlo se refleja como desembolso del período.",
        action: "Revisar estados",
        placement: "top",
        example: {
          title: "Gasto pendiente de ejemplo, no se guarda",
          details: [
            "Categoría: Servicios",
            "Fecha: 20 de enero",
            "Monto: $120.000",
            "Estado: Pendiente",
            "La fecha de ocurrencia y la fecha de pago son distintas; al pagar, usa la fecha real",
            "No se modifica el saldo real durante la práctica"
          ]
        }
      },
      {
        selector: ".expense-management-actions",
        routeLabel: "Dinero · Gastos · Gasto ocasional",
        title: "También puedes registrar un gasto ocasional",
        description: "Al editar o registrar un gasto no recurrente, elige categoría, fecha de ocurrencia, monto y estado de pago.",
        action: "Revisar las opciones adicionales",
        placement: "bottom",
        example: {
          title: "Opciones del gasto ocasional",
          details: [
            "La frecuencia «Ocasional» usa una sola fecha; otras frecuencias permiten varios días consecutivos",
            "La fecha de pago solo aplica si el estado es Pagado",
            "Puedes agregar una nota o calcular el monto con la calculadora",
            "Los períodos cerrados no se pueden editar ni eliminar"
          ]
        }
      }
    ]
  },
  {
    id: "dinero-apartados",
    version: 3,
    title: "Dinero · Apartados",
    route: "dinero",
    routeLabel: "Dinero",
    steps: [
      {
        route: "dinero",
        subtab: "apartados",
        selector: ".money-tabs",
        routeLabel: "Dinero · Apartados",
        title: "Abre Apartados",
        description: "Configura reglas, diezmo y aportes automáticos.",
        action: "Abrir Apartados",
        placement: "bottom"
      },
      {
        openSelector: "#btnNewApartado",
        selector: "#apNom",
        routeLabel: "Dinero · Apartados · Nueva regla",
        title: "Nombre de la regla",
        description: "Identifica el propósito del apartado.",
        action: "Escribir nombre",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#apTipo",
        routeLabel: "Dinero · Apartados · Nueva regla",
        title: "Tipo de cálculo",
        description: "Elige si separarás un porcentaje de la base o un monto fijo por período.",
        action: "Elegir tipo",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#apVal",
        routeLabel: "Dinero · Apartados · Nueva regla",
        title: "Valor configurado",
        description: "Ingresa el porcentaje o monto que se aplicará.",
        action: "Configurar valor",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#apBase",
        routeLabel: "Dinero · Apartados · Nueva regla",
        title: "Base del cálculo",
        description: "Elige ganancia antes del diezmo, ganancia después del diezmo (estimada si está abierto) o ingresos brutos.",
        action: "Elegir base",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#apDestino",
        routeLabel: "Dinero · Apartados · Nueva regla",
        title: "Destino",
        description: "Describe dónde se reserva o entrega el apartado.",
        action: "Definir destino",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnSaveAp",
        routeLabel: "Dinero · Apartados · Nueva regla",
        title: "Así se guardaría la regla",
        description: "En el uso real, este botón guardaría la regla. En esta práctica no se crea ningún apartado.",
        action: "Revisar el paso de guardado",
        placement: "top",
        modal: true
      },
      {
        selector: ".apartments-rules",
        routeLabel: "Dinero · Apartados · Aportes",
        title: "Compara lo programado con lo realmente separado",
        description: "Cada regla muestra cuánto se debe separar, cuánto has aportado y cuánto falta. Configurar una regla no registra dinero entregado.",
        action: "Revisar el seguimiento",
        placement: "top",
        example: {
          title: "Ejemplo de seguimiento",
          details: [
            "Programado: $100.000",
            "Aportado: $40.000 · por separar: $60.000",
            "Editar permite cambiar la regla; eliminar una regla también elimina sus aportes"
          ]
        }
      },
      {
        selector: "#btnNewApartado",
        routeLabel: "Dinero · Apartados · Ejemplo de aporte",
        title: "Registra solo el aporte que realmente hiciste",
        description: "En la tarjeta de una regla, «Registrar aporte» abre un formulario para indicar fecha y monto. No lo guardes durante la práctica.",
        action: "Revisar los campos del aporte",
        placement: "bottom",
        example: {
          title: "Aporte de ejemplo",
          details: [
            "Regla: Ahorro para vacaciones",
            "Fecha real de entrega: 15 de enero",
            "Monto: $50.000",
            "El aporte no es un gasto adicional; solo se registra después de guardar en el uso real"
          ]
        }
      }
    ]
  },
  {
    id: "dinero-resumen",
    version: 2,
    title: "Dinero · Análisis",
    route: "dinero",
    routeLabel: "Dinero",
    steps: [
      {
        route: "dinero",
        subtab: "resumen",
        selector: ".money-tabs",
        routeLabel: "Dinero · Análisis",
        title: "Abre Análisis",
        description: "Compara ingresos, gastos y saldo del período.",
        action: "Abrir Análisis",
        placement: "bottom"
      },
      {
        selector: ".money-chart-card",
        routeLabel: "Dinero · Análisis",
        title: "Comparativa",
        description: "El gráfico muestra los valores principales del período.",
        action: "Revisar gráfico",
        placement: "bottom"
      },
      {
        selector: ".analysis-details-toggle",
        routeLabel: "Dinero · Análisis",
        title: "Indicadores detallados",
        description: "Abre la lista completa de métricas financieras.",
        action: "Ver indicadores",
        placement: "bottom"
      },
      {
        selector: "#btnExportFinanceCsv",
        routeLabel: "Dinero · Análisis",
        title: "Exporta CSV",
        description: "Descarga el detalle financiero en una hoja de cálculo.",
        action: "Descargar CSV",
        placement: "bottom"
      },
      {
        selector: "#btnPrintFinanceReport",
        routeLabel: "Dinero · Análisis",
        title: "Imprime o guarda PDF",
        description: "Usa el diálogo de impresión para guardar el informe.",
        action: "Guardar PDF",
        placement: "bottom"
      }
    ]
  },
  {
    id: "dinero-proyecciones",
    version: 3,
    title: "Dinero · Proyecciones",
    route: "dinero",
    routeLabel: "Dinero",
    steps: [
      {
        route: "dinero",
        subtab: "proyecciones",
        selector: ".money-tabs",
        routeLabel: "Dinero · Proyecciones",
        title: "Abre Proyecciones",
        description: "Anticipa resultados usando períodos cerrados compatibles.",
        action: "Abrir Proyecciones",
        placement: "bottom"
      },
      {
        selector: ".projection-period-controls",
        routeLabel: "Dinero · Proyecciones",
        title: "Rango de referencia",
        description: "Selecciona el período futuro que quieres estimar.",
        action: "Elegir rango",
        placement: "bottom"
      },
      {
        selector: ".projection-controls",
        routeLabel: "Dinero · Proyecciones",
        title: "Elige el historial de referencia",
        description: "Cuando hay períodos compatibles, puedes elegir cuántos usar como referencia. Sin períodos cerrados, este control no se muestra.",
        action: "Revisar el ejemplo",
        placement: "bottom",
        example: {
          title: "Ejemplo, no cambia tus datos",
          details: [
            "Usar los últimos 3 períodos cerrados",
            "Solo cuentan períodos compatibles con el rango",
            "El ejemplo no selecciona ni cierra períodos"
          ]
        }
      },
      {
        selector: ".projection-controls",
        routeLabel: "Dinero · Proyecciones",
        title: "Define el horizonte",
        description: "Selecciona cuántos períodos futuros quieres estimar; la opción aparece cuando hay historial compatible.",
        action: "Revisar el ejemplo",
        placement: "bottom",
        example: {
          title: "Ejemplo, no cambia tus datos",
          details: [
            "Horizonte: próximos 3 períodos",
            "Cada estimación conserva su rango de incertidumbre",
            "No es una garantía de ingresos ni de saldo disponible"
          ]
        }
      },
      {
        selector: ".projection-controls",
        routeLabel: "Dinero · Proyecciones",
        title: "Interpreta el modelo y su confiabilidad",
        description: "Con historial suficiente, el resumen indica los períodos utilizados y la confiabilidad del modelo.",
        action: "Revisar el ejemplo",
        placement: "bottom",
        example: {
          title: "Qué revisar en el resultado",
          details: [
            "Cantidad y rango de períodos de referencia",
            "Nivel de confiabilidad según los datos disponibles",
            "Una estimación orienta; no asegura resultados"
          ]
        }
      },
      {
        selector: ".projection-controls",
        routeLabel: "Dinero · Proyecciones",
        title: "Resultados estimados",
        description: "Compara resultado operativo e ingresos/gastos; revisa escenarios, gastos por categoría, fuentes, compromisos y citas futuras.",
        action: "Revisar el ejemplo",
        placement: "bottom",
        example: {
          title: "Lectura del resultado",
          details: [
            "El resultado operativo es ingresos menos gastos del período, no efectivo acumulado",
            "Prudente, central y favorable son escenarios, no probabilidades ni garantías",
            "Compromisos conocidos, citas futuras, gastos por categoría y fuentes aparecen como detalles separados",
            "Despliega el historial para verificar los períodos que alimentaron el modelo"
          ]
        }
      },
      {
        selector: ".projection-controls",
        routeLabel: "Dinero · Proyecciones",
        title: "Señales y recomendaciones",
        description: "Las recomendaciones señalan tendencias que puedes revisar junto con los datos y compromisos del período.",
        action: "Revisar el ejemplo",
        placement: "top",
        example: {
          title: "Usa las recomendaciones como orientación",
          details: [
            "Contrasta la señal con tus movimientos reales",
            "Revisa gastos recurrentes y cobros pendientes",
            "Una recomendación no ejecuta cambios ni garantiza resultados"
          ]
        }
      }
    ]
  },
  {
    id: "historial",
    version: 3,
    title: "Recorrido del historial",
    route: "historial",
    routeLabel: "Historial",
    steps: [
      {
        selector: ".history-page",
        routeLabel: "Historial",
        title: "Tu archivo",
        description: "Consulta períodos cerrados y resultados acumulados.",
        action: "Revisar archivo",
        placement: "bottom"
      },
      {
        selector: ".history-page",
        routeLabel: "Historial",
        title: "Resumen acumulado",
        description: "Cuando haya períodos cerrados, el consolidado reúne ingresos, gastos, diezmo y cantidad de períodos.",
        action: "Revisar resumen",
        placement: "bottom",
        example: {
          title: "Qué encontrarás en el consolidado",
          details: [
            "Número de períodos guardados",
            "Ingresos netos, gastos pagados y saldo después del diezmo",
            "Diezmo pendiente de entregar"
          ]
        }
      },
      {
        selector: ".history-page",
        routeLabel: "Historial",
        title: "Descarga el historial",
        description: "Con períodos guardados, puedes exportar el archivo completo a Excel o imprimirlo para guardarlo como PDF.",
        action: "Revisar las opciones de descarga",
        placement: "bottom",
        example: {
          title: "Opciones de descarga",
          details: [
            "Excel: descarga los períodos y movimientos",
            "PDF: usa Imprimir y elige Guardar como PDF",
            "La práctica no descarga ni modifica archivos"
          ]
        }
      },
      {
        selector: ".history-page",
        routeLabel: "Historial",
        title: "Períodos cerrados",
        description: "Cada tarjeta representa un período cerrado y conserva sus resultados y movimientos. Si aún no hay cierres, el archivo muestra un estado vacío.",
        action: "Revisar el ejemplo",
        placement: "top",
        example: {
          title: "Ejemplo de período archivado",
          details: [
            "Rango y frecuencia del período",
            "Ingresos, gastos, diezmo y saldo",
            "La práctica no crea un cierre"
          ]
        }
      },
      {
        selector: ".history-page",
        routeLabel: "Historial",
        title: "Detalle de movimientos",
        description: "Al desplegar un período guardado puedes consultar los movimientos y los aportes asociados.",
        action: "Revisar el ejemplo",
        placement: "top",
        example: {
          title: "Detalle de ejemplo",
          details: [
            "Movimientos incluidos al cerrar el período",
            "Gastos pendientes mostrados aparte, no restados",
            "Aportes y entregas de diezmo asociados al cierre"
          ]
        }
      },
      {
        selector: ".history-page",
        routeLabel: "Historial · Acciones",
        title: "Descargar o eliminar un período",
        description: "En cada período cerrado puedes guardar PDF o descargar Excel. Eliminar un período o el historial completo borra ese archivo y requiere confirmación.",
        action: "Revisar acciones sin eliminar",
        placement: "top",
        example: {
          title: "Antes de eliminar",
          details: [
            "El PDF abre la impresión; elige «Guardar como PDF»",
            "Excel descarga el detalle del período o del historial completo",
            "Eliminar no se puede deshacer; exporta primero lo que necesites conservar",
            "Esta práctica no descarga ni elimina datos"
          ]
        }
      }
    ]
  }
];

const adminTours = [
  {
    id: "administracion",
    version: 2,
    title: "Recorrido de administración",
    routeLabel: "Administración",
    steps: [
      {
        selector: "#adminUsersCount",
        routeLabel: "Administración",
        title: "Cuentas y accesos",
        description: "Revisa cuentas pendientes, activas y suspendidas.",
        action: "Buscar cuenta",
        placement: "bottom"
      },
      {
        selector: "#adminUserSearch",
        routeLabel: "Administración",
        title: "Selecciona una cuenta",
        description: "Filtra por nombre o correo sin cambiar permisos.",
        action: "Buscar usuario",
        placement: "bottom"
      },
      {
        selector: "#adminUserDetail",
        routeLabel: "Administración",
        title: "Historial de solo lectura",
        description: "Consulta movimientos sin editar datos financieros.",
        action: "Consultar historial",
        placement: "left"
      },
      {
        selector: "#adminRefreshUsers",
        routeLabel: "Administración",
        title: "Actualiza la lista de cuentas",
        description: "Vuelve a cargar el listado para ver cambios recientes de estado o rol.",
        action: "Ubicar Actualizar",
        placement: "bottom"
      },
      {
        selector: "#adminUserList",
        routeLabel: "Administración",
        title: "Permisos y eliminación con cuidado",
        description: "Las acciones dependen del estado y del rol de la cuenta; aprobar, suspender, cambiar permisos y eliminar tienen efectos distintos.",
        action: "Revisar las diferencias sin cambiar cuentas",
        placement: "right",
        example: {
          title: "Acciones administrativas",
          details: [
            "Permitir acceso activa una cuenta pendiente o bloqueada; Suspender impide su acceso",
            "Hacer administrador y Quitar administrador cambian el rol, no el historial financiero",
            "Eliminar cuenta es permanente; el recorrido es de solo lectura y no ejecuta acciones"
          ]
        }
      },
      {
        selector: ".admin-header-actions",
        routeLabel: "Administración · Preferencias",
        title: "Preferencias y salida",
        description: "En la parte superior puedes volver a la aplicación, cambiar el tema y cerrar la sesión administrativa.",
        action: "Revisar controles de la consola",
        placement: "bottom"
      }
    ]
  }
];

export const TOURS = Object.freeze({
  usuario: usuarioTours,
  admin: adminTours
});

export function obtenerTours(role) {
  return TOURS[role] || TOURS.usuario;
}

export function obtenerTour(role, tourId) {
  return obtenerTours(role).find((tour) => tour.id === tourId) || null;
}
