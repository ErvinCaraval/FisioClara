const usuarioTours = [
  {
    id: "configurar-diezmo",
    version: 2,
    title: "Configurar el diezmo",
    group: "Dinero",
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
        description: "El diezmo puede ser un porcentaje o un valor fijo; revisa la configuración sin guardarla.",
        action: "Revisar porcentaje o valor",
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
        description: "En el uso real, este botón guarda el porcentaje o valor y el estado. Aquí solo aprende dónde se configuran.",
        action: "Cerrar el recorrido sin guardar",
        placement: "top",
        modal: true
      }
    ]
  },
  {
    id: "resumen",
    version: 2,
    title: "Guía del resumen",
    group: "Resumen y ajustes",
    route: "hoy",
    routeLabel: "Resumen",
    steps: [
      {
        selector: ".hero-amount",
        routeLabel: "Resumen",
        title: "Tu panorama",
        description: "Aquí ves cuánto quedó después de restar los gastos y el diezmo del período.",
        action: "Revisar la ganancia",
        placement: "bottom"
      },
      {
        selector: ".summary-toolbar",
        routeLabel: "Resumen",
        title: "Elige el período",
        description: "Elige cuánto tiempo quieres revisar. Las flechas te llevan al período anterior o al siguiente.",
        action: "Revisar el período",
        placement: "bottom"
      },
      {
        selector: "[data-period-customize]",
        routeLabel: "Resumen · Cambiar fechas",
        title: "Cambia las fechas del período",
        description:
          "Aquí eliges las fechas del período. El cambio solo afecta la opción seleccionada. Si el botón está inactivo, no agregues datos para habilitarlo.",
        action: "Revisar cómo elegir las fechas",
        placement: "bottom",
        example: {
          title: "Formas de elegir las fechas",
          details: [
            "Según el calendario: usa las fechas habituales de cada período",
            "Desde una fecha: elige el inicio y el siguiente período comienza cuando termina el anterior",
            "Elegir fechas: indica desde cuándo y hasta cuándo, incluidos ambos días"
          ]
        }
      },
      {
        selector: ".summary-stats",
        routeLabel: "Resumen",
        title: "Consulta tus cifras",
        description: "Los ingresos, gastos, citas realizadas y cobros pendientes se muestran juntos.",
        action: "Revisar tus cifras",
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
        selector: '[data-tour-target="theme"]',
        routeLabel: "Resumen · Preferencias",
        title: "Cambia el tema visual",
        description: "Este botón alterna entre tema claro y oscuro; no cambia tus datos.",
        action: "Ubicar el cambio de tema",
        placement: "bottom"
      },
      {
        selector: '[data-tour-target="sync"]',
        routeLabel: "Resumen · Sincronización",
        title: "Comprueba la sincronización",
        description: "El indicador informa si los cambios están sincronizados con tu cuenta.",
        action: "Revisar el estado",
        placement: "bottom"
      },
      {
        openSelector: '[data-tour-target="backup"]',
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
        selector: '[data-tour-target="logout"]',
        routeLabel: "Resumen · Cuenta",
        title: "Cierra sesión al terminar",
        description: "Cerrar sesión sale de la cuenta; no elimina tus registros. No pulses este control durante el recorrido.",
        action: "Ubicar cerrar sesión",
        placement: "bottom"
      },
      {
        selector: '[data-tour-target="help"]',
        routeLabel: "Resumen",
        title: "Ayuda cuando la necesites",
        description: "El centro de ayuda guarda avances y puede repetir recorridos.",
        action: "Abrir centro de ayuda",
        placement: "bottom"
      }
    ]
  },
  {
    id: "primer-periodo",
    version: 4,
    title: "Cerrar y consultar un período",
    group: "Períodos e historial",
    route: "dinero",
    routeLabel: "Dinero",
    steps: [
      {
        route: "dinero",
        subtab: "resumen",
        selector: ".summary-period-controls",
        routeLabel: "Dinero · Análisis",
        title: "Elige el período",
        description: "En Análisis puedes revisar y cerrar el período seleccionado; el botón está junto a las fechas.",
        action: "Revisar el período",
        placement: "bottom"
      },
      {
        selector: "[data-close-financial-period]",
        routeLabel: "Dinero · Análisis",
        title: "Revisa el cierre",
        description: "El botón aparece junto a las fechas. El cierre archiva sus movimientos; las citas existentes se conservan. Esta práctica no cierra nada.",
        action: "Revisar el control",
        placement: "bottom",
        example: {
          title: "En un cierre real",
          details: [
            "Solo se puede cerrar un período que terminó, con ingresos o gastos y sin cruces con otro período cerrado",
            "Los ingresos, gastos y aportes del rango quedan archivados; las citas existentes permanecen en Agenda e historial",
            "El período cerrado aparece en Historial; aquí no cerramos nada"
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
    version: 4,
    title: "Cambiar las fechas del período",
    group: "Resumen y ajustes",
    route: "hoy",
    routeLabel: "Resumen",
    steps: [
      {
        selector: ".summary-toolbar .period-options-control",
        routeLabel: "Resumen",
        title: "Elige cada cuánto",
        description: "Revisa las opciones de tiempo. En esta guía no cambiaremos tu selección.",
        action: "Revisar las opciones",
        placement: "bottom"
      },
      {
        selector: "[data-period-customize]",
        routeLabel: "Resumen · Cambiar fechas",
        title: "Cómo cambiar las fechas",
        description:
          "Puedes cambiar las fechas antes de registrar movimientos. La opción «Desde una fecha» propone hoy como inicio, pero puedes cambiarlo. Si cambias las fechas por error y el período sigue vacío y abierto, puedes volver a las fechas anteriores. No apliques ni cierres períodos durante esta guía.",
        action: "Revisar el formulario",
        placement: "bottom",
        example: {
          title: "Si todavía aparece bloqueado",
          details: [
            "Si cambiaste las fechas por error y el período sigue vacío y abierto, usa «Volver a las fechas anteriores»",
            "El aviso debajo de los botones explica el bloqueo y cuándo puedes volver",
            "Si quieres conservar las fechas, registra un ingreso o gasto y cierra ese período",
            "El cierre no se puede deshacer; no registres datos ni cierres para habilitar una práctica"
          ]
        }
      },
      {
        selector: "[data-period-restore]",
        routeLabel: "Resumen · Volver a las fechas anteriores",
        title: "Cuándo volver al período anterior",
        description:
          "Este botón está junto a «Cambiar fechas». Puedes usarlo si cambiaste las fechas por error y el período sigue vacío y abierto. El aviso te explica cuándo no está disponible.",
        action: "Revisar esta opción",
        placement: "bottom",
        example: {
          title: "Úsalo solo si todavía no hay datos",
          details: [
            "Puedes restaurar la selección anterior si el período no tiene movimientos ni está cerrado",
            "Con movimientos, conserva el rango y ciérralo normalmente",
            "El cierre es definitivo; esta guía no guarda ni modifica datos"
          ]
        }
      },
      {
        selector: ".summary-toolbar",
        routeLabel: "Resumen · Ejemplo de práctica",
        title: "Ejemplo: configura una quincena",
        description: "En la pantalla real, elige «Elegir fechas», indica el inicio y el final y aplica. El ejemplo no se guarda.",
        action: "Finalizar sin aplicar cambios",
        placement: "bottom",
        example: {
          title: "Ejemplo, no se guarda",
          details: [
            "Opción elegida: quincenal",
            "Forma de elegir: fechas",
            "Desde: 1 de diciembre · Hasta: 15 de diciembre (incluidos)",
            "Al cambiar una fecha, la otra se ajusta para mantener el período quincenal",
            "Al aplicar, estas fechas quedan guardadas para la opción elegida"
          ]
        }
      }
    ]
  },
  {
    id: "agenda-citas",
    version: 3,
    title: "Agenda · Citas",
    group: "Agenda",
    route: "agenda",
    routeLabel: "Agenda",
    steps: [
      {
        route: "agenda",
        subtab: "citas",
        selector: ".agenda-tabs",
        routeLabel: "Agenda · Citas",
        title: "Organiza tu agenda",
        description: "Estas pestañas separan citas, pacientes y servicios.",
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
        title: "Elige al paciente",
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
        description: "Elige cada cuánto se repite, qué días y cuándo termina.",
        action: "Elegir la repetición",
        placement: "bottom",
        modal: true
      },
      {
        openSelector: "#citRepetir",
        selector: "#citRecInterval",
        routeLabel: "Agenda · Citas · Repetición",
        title: "Elige cada cuánto",
        description: "Al activar «Repetir», indica cada cuántas semanas se agendan las sesiones.",
        action: "Revisar la repetición",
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
        description: "Si marcas que ya fue cobrada, registra la fecha, el medio y el valor recibido.",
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
        title: "Confirma el valor recibido",
        description: "Puedes registrar un abono parcial; el saldo de la cita se calcula con lo que falta por cobrar.",
        action: "Revisar valor",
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
            "Valor recibido: $80.000",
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
    id: "integrar-google-calendar",
    version: 1,
    title: "Conectar Google Calendar",
    group: "Agenda",
    route: "hoy",
    routeLabel: "Resumen",
    steps: [
      {
        route: "hoy",
        selector: '[data-tour-target="calendar"]',
        routeLabel: "Resumen",
        title: "Google Calendar: integración opcional",
        description: "Este botón abre el estado de conexión y las acciones para conectar o sincronizar. La guía solo explica la función; no inicia la autorización ni modifica tus citas.",
        action: "Ubicar el acceso; conecta solo cuando quieras",
        placement: "top",
        timeout: 9000,
        example: {
          title: "Qué se sincroniza",
          details: [
            "Los eventos privados incluyen paciente, servicios, valor, lugar, fecha, hora y estado",
            "No se envían notas clínicas ni teléfonos; los cambios viajan de FisioClara a Google",
            "Editar o borrar un evento en Google no cambia la cita original",
            "Al desconectar, los eventos ya creados se conservan en Google Calendar",
            "La conexión requiere configuración del servidor y autorización de la cuenta de Google"
          ]
        }
      }
    ]
  },
  {
    id: "agenda-personas",
    version: 3,
    title: "Agenda · Pacientes",
    group: "Agenda",
    route: "agenda",
    routeLabel: "Agenda",
    steps: [
      {
        route: "agenda",
        subtab: "personas",
        selector: ".agenda-tabs",
        routeLabel: "Agenda · Pacientes",
        title: "Abre Pacientes",
        description: "El directorio guarda datos de contacto y servicios asignados.",
        action: "Abrir Pacientes",
        placement: "bottom"
      },
      {
        selector: "#agPacSearch",
        routeLabel: "Agenda · Pacientes",
        title: "Busca pacientes",
        description: "Filtra por nombre, teléfono o dirección.",
        action: "Buscar paciente",
        placement: "bottom"
      },
      {
        openSelector: "#btnNewPersona",
        selector: "#npNom",
        routeLabel: "Agenda · Pacientes · Nuevo paciente",
        title: "Nombre del paciente",
        description: "Escribe un nombre con letras; se usa para identificar el registro.",
        action: "Agregar nombre",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#npIni",
        routeLabel: "Agenda · Pacientes · Nuevo paciente",
        title: "Usa iniciales para identificar al paciente",
        description: "Las iniciales se muestran en la tarjeta del directorio; son opcionales.",
        action: "Revisar iniciales",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#npServices",
        routeLabel: "Agenda · Pacientes · Nuevo paciente",
        title: "Asigna servicios",
        description: "El paciente podrá recibir solo los servicios seleccionados.",
        action: "Asignar servicios",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#npTel",
        routeLabel: "Agenda · Pacientes · Nuevo paciente",
        title: "Datos de contacto",
        description: "Registra teléfono, pagador, dirección y nota si son necesarios.",
        action: "Completar datos",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#npNom",
        routeLabel: "Agenda · Pacientes · Nuevo paciente",
        title: "Estado activo",
        description: "Los pacientes nuevos quedan activos por defecto. Al editar una ficha puedes suspenderla.",
        action: "Revisar estado",
        placement: "bottom",
        modal: true,
        example: {
          title: "Estado de ejemplo",
          details: [
            "Paciente nuevo: activo por defecto",
            "Al editar una ficha existente, el interruptor permite activarla o desactivarla",
            "Este ejemplo no cambia ningún estado"
          ]
        }
      },
      {
        selector: "#btnSavePac",
        routeLabel: "Agenda · Pacientes · Nuevo paciente",
        title: "Así se guardaría el paciente",
        description: "En el uso real, este botón guardaría la ficha. En la práctica no se crea ningún registro.",
        action: "Revisar el paso de guardado",
        placement: "top",
        modal: true
      },
      {
        route: "agenda",
        subtab: "personas",
        selector: ".agenda-tabs",
        routeLabel: "Agenda · Pacientes · Ejemplo",
        title: "Protege la eliminación",
        description: "Al editar un paciente, la aplicación pide confirmar antes de eliminarlo. Aquí no se borra ningún registro.",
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
    group: "Agenda",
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
        description: "En el uso real, este botón guardaría el servicio para asignarlo a pacientes y citas. En esta práctica no se guarda.",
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
            "Eliminar quita el servicio de los pacientes asignados",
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
    group: "Dinero",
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
        title: "Valor recibido",
        description: "Registra el valor exacto que entró a tu cuenta.",
        action: "Ingresar valor",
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
    group: "Dinero",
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
        description: "Las categorías organizan los gastos según cada cuánto se repiten y si son de trabajo o personales.",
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
        title: "Cada cuánto se repite",
        description: "Esta opción ayuda a organizar los gastos y a elegir sus fechas.",
        action: "Elegir cada cuánto",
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
        description: "Desde Categorías puedes cambiar cada cuánto se repite el gasto y si es de trabajo o personal. Si eliminas la categoría, los gastos anteriores conservan su nombre.",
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
            "Nombre, categoría y cada cuánto se repite",
            "Tipo de valor (fijo o variable) y valor por ocurrencia",
            "Fechas desde y hasta; la calculadora permite revisar una fórmula y aplicar el valor",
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
            "Se repite cada mes",
            "Tipo: valor fijo · $800.000 por ocurrencia",
            "Rango: del 1 de enero al 31 de diciembre",
            "Suspender pausa nuevas ocurrencias; eliminar quita la programación"
          ]
        }
      },
      {
        selector: ".expense-movements",
        routeLabel: "Dinero · Gastos",
        title: "Revisa gastos y pendientes",
        description: "La pantalla separa los gastos pagados de los pendientes. Puedes filtrar según cada cuánto se repiten, editarlos o marcarlos como pagados.",
        action: "Revisar el ejemplo",
        placement: "top",
        example: {
          title: "Cómo leer y actualizar movimientos",
          details: [
            "Usa el filtro para ver el subtotal de cada opción",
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
    group: "Dinero",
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
        description: "El formulario pide categoría, cada cuánto se repite, valor, fechas, estado del pago y una nota opcional.",
        action: "Ver campos",
        placement: "top",
        example: {
          title: "Gasto pagado de ejemplo, no se guarda",
          details: [
            "Categoría: Insumos; cada cuánto se repite y su tipo determinan cómo se agrupa",
            "Se repite cada mes · del 1 al 31 de enero",
            "Valor: $45.000",
            "Estado: Pagado · fecha real de pago: 15 de enero",
            "Nota opcional: material para una sesión",
            "La calculadora permite escribir una fórmula, revisar el resultado y pasarlo al campo de valor sin registrar el gasto"
          ]
        }
      },
      {
        selector: ".expense-movements",
        routeLabel: "Dinero · Gastos · Calculadora",
        title: "Usa la calculadora de gastos",
        description: "En el formulario abre «Calculadora de gastos», escribe una expresión o usa el teclado y revisa el resultado antes de aplicarlo al valor.",
        action: "Revisar las teclas disponibles",
        placement: "top",
        example: {
          title: "Funciones del teclado",
          details: [
            "AC borra toda la expresión; ⌫ elimina el último carácter",
            "Usa números, punto decimal, paréntesis y suma, resta, multiplicación o división",
            "√x calcula raíz cuadrada; xʸ y x² elevan a una potencia; % inserta un cálculo porcentual",
            "«Usar valor calculado» solo copia el resultado al campo; el gasto se registra después de confirmar"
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
            "Valor: $120.000",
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
        description: "Al editar o registrar un gasto no recurrente, elige categoría, fecha de ocurrencia, valor y estado de pago.",
        action: "Revisar las opciones adicionales",
        placement: "bottom",
        example: {
          title: "Opciones del gasto ocasional",
          details: [
            "«Ocasional» usa una sola fecha; las demás opciones pueden incluir varios días seguidos",
            "La fecha de pago solo aplica si el estado es Pagado",
            "Puedes agregar una nota o calcular el valor con la calculadora",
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
    group: "Dinero",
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
        description: "Elige si separarás un porcentaje de la base o un valor fijo por período.",
        action: "Elegir tipo",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#apVal",
        routeLabel: "Dinero · Apartados · Nueva regla",
        title: "Valor configurado",
        description: "Ingresa el porcentaje o valor que se aplicará.",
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
        description: "En la tarjeta de una regla, «Registrar aporte» abre un formulario para indicar fecha y valor. No lo guardes durante la práctica.",
        action: "Revisar los campos del aporte",
        placement: "bottom",
        example: {
          title: "Aporte de ejemplo",
          details: [
            "Regla: Ahorro para vacaciones",
            "Fecha real de entrega: 15 de enero",
            "Valor: $50.000",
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
    group: "Dinero",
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
        title: "Más cifras del período",
        description: "Abre la lista para consultar otros datos del período.",
        action: "Ver más cifras",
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
    group: "Dinero",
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
        title: "Entiende la confianza de la estimación",
        description: "La confianza depende de qué tanto se parecen los resultados anteriores a los cálculos.",
        action: "Revisar el ejemplo",
        placement: "bottom",
        example: {
          title: "Qué revisar en el resultado",
          details: [
            "Cuántos períodos anteriores se usaron",
            "Qué tanto se parecieron los resultados anteriores",
            "La estimación sirve de guía, pero no asegura resultados"
          ]
        }
      },
      {
        selector: ".projection-controls",
        routeLabel: "Dinero · Proyecciones",
        title: "Resultados estimados",
        description: "Compara ingresos y gastos estimados. También puedes revisar gastos por categoría, fuentes, pagos programados y citas futuras.",
        action: "Revisar el ejemplo",
        placement: "bottom",
        example: {
          title: "Lectura del resultado",
          details: [
            "El resultado resta los gastos a los ingresos; no es el efectivo que tienes disponible",
            "Los resultados prudente, intermedio y favorable son posibilidades, no probabilidades ni garantías",
            "Las citas futuras y los gastos programados aparecen por separado",
            "Abre la lista para ver los períodos anteriores usados"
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
    title: "Guía del historial",
    group: "Períodos e historial",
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
            "Fechas y opción del período",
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
  },
  {
    id: "periodo-dialogo",
    version: 2,
    title: "Resumen · Cambiar las fechas",
    group: "Resumen y ajustes",
    route: "hoy",
    routeLabel: "Resumen",
    steps: [
      {
        selector: "[data-period-customize]",
        title: "Abre la opción para cambiar fechas",
        description: "Aquí puedes cambiar las fechas de la opción seleccionada. Si el botón está inactivo, no agregues datos ni cierres períodos para practicar.",
        action: "Revisar el acceso",
        placement: "bottom",
        example: {
          title: "Práctica segura",
          details: [
            "Abrir el diálogo no guarda cambios",
            "Si el período está bloqueado, continúa; no necesitas desbloquearlo"
          ]
        }
      },
      {
        openSelector: "[data-period-customize]",
        selector: "[data-period-mode]",
        timeout: 700,
        routeLabel: "Resumen · Cambiar fechas",
        title: "Elige cómo escoger las fechas",
        description: "Puedes usar las fechas habituales del calendario, empezar desde una fecha o elegir las fechas de inicio y final.",
        action: "Revisar las opciones",
        placement: "bottom",
        modal: true
      },
      {
        selector: "[data-period-interval]",
        timeout: 700,
        routeLabel: "Resumen · Desde una fecha",
        title: "Indica cada cuánto",
        description: "Este campo aparece al elegir «Desde una fecha». Indica cada cuántos períodos empieza uno nuevo.",
        action: "Revisar cada cuánto se repite",
        placement: "bottom",
        modal: true
      },
      {
        selector: "[data-period-anchor]",
        timeout: 700,
        routeLabel: "Resumen · Desde una fecha",
        title: "Define la fecha inicial",
        description: "Hoy aparece como inicio, pero puedes elegir otra fecha. El siguiente período empieza cuando termine el anterior.",
        action: "Revisar la fecha inicial",
        placement: "bottom",
        modal: true
      },
      {
        selector: "[data-period-start]",
        timeout: 700,
        routeLabel: "Resumen · Elegir fechas",
        title: "Elige el inicio del rango",
        description: "La fecha de inicio cuenta como parte del período. Si la cambias, ajustamos la fecha final para conservar su duración.",
        action: "Revisar la fecha inicial",
        placement: "bottom",
        modal: true
      },
      {
        selector: "[data-period-end]",
        timeout: 700,
        routeLabel: "Resumen · Elegir fechas",
        title: "Elige el final del rango",
        description: "La fecha final también cuenta como parte del período. Si la cambias, ajustamos la fecha de inicio para conservar su duración.",
        action: "Revisar la fecha final",
        placement: "bottom",
        modal: true
      },
      {
        selector: "[data-period-apply]",
        timeout: 700,
        routeLabel: "Resumen · Cambiar fechas",
        title: "Aplicar guarda las fechas",
        description: "No pulses Aplicar durante la guía: el cambio afecta el período seleccionado.",
        action: "Revisar sin aplicar",
        placement: "top",
        modal: true
      },
      {
        selector: ".summary-toolbar",
        title: "Salir sin guardar",
        description: "Al avanzar, la guía cierra el diálogo sin aplicar cambios.",
        action: "Continuar sin guardar",
        placement: "bottom",
        example: {
          title: "Si no viste los campos",
          details: [
            "Los campos de ciclo y rango solo aparecen en su modo correspondiente",
            "Un período bloqueado impide abrir el diálogo; no cambies datos para habilitarlo"
          ]
        }
      }
    ]
  },
  {
    id: "agenda-editar-citas",
    version: 1,
    title: "Agenda · Editar citas",
    group: "Agenda",
    route: "agenda",
    routeLabel: "Agenda · Citas",
    steps: [
      {
        route: "agenda",
        subtab: "citas",
        selectors: [".agenda-appointments", ".agenda-tabs"],
        title: "Selecciona una cita",
        description: "Abre una cita existente para revisar sus opciones. Si la agenda está vacía, el ejemplo final explica el flujo sin crear una cita.",
        action: "Revisar la agenda",
        placement: "top",
        example: {
          title: "No se crean citas durante esta guía",
          details: ["La edición solo está disponible si ya existe una cita."]
        }
      },
      {
        openSelector: "[data-edit-cita]",
        selector: "#citEstado",
        timeout: 700,
        routeLabel: "Agenda · Editar cita",
        title: "Cambia el estado",
        description: "En edición puedes actualizar el estado de la cita. No guardes durante la práctica.",
        action: "Revisar estado",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citEditScope",
        timeout: 700,
        routeLabel: "Agenda · Editar serie",
        title: "Elige a cuáles citas aplicar cambios",
        description: "En una serie puedes modificar solo esta cita, esta y las siguientes o todas las citas de la serie.",
        action: "Revisar el alcance",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citLugar",
        timeout: 700,
        routeLabel: "Agenda · Editar cita",
        title: "Actualiza lugar y dirección",
        description: "El lugar se conserva en la cita; cambiarlo no modifica los pagos existentes.",
        action: "Revisar el lugar",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#citNota",
        timeout: 700,
        routeLabel: "Agenda · Editar cita",
        title: "Agrega una nota administrativa",
        description: "La nota es opcional. Evita incluir diagnósticos u otros datos clínicos.",
        action: "Revisar la nota",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnIcsCita",
        timeout: 700,
        routeLabel: "Agenda · Editar cita",
        title: "Descarga para tu calendario",
        description: "El archivo ICS permite añadir la cita a una aplicación de calendario.",
        action: "Revisar la descarga sin activarla",
        placement: "top",
        modal: true
      },
      {
        selector: "#btnEliminarCita",
        timeout: 700,
        routeLabel: "Agenda · Editar cita",
        title: "La eliminación requiere confirmación",
        description: "Al pulsarlo, el botón solicita una segunda confirmación. La guía solo lo resalta y no activa ninguno de los clics.",
        action: "Revisar sin activar la eliminación",
        placement: "top",
        modal: true,
        example: {
          title: "Antes de confirmar una eliminación",
          details: [
            "En una serie, afecta solo a esa fecha",
            "Los cobros registrados se conservan",
            "Avanzar cierra la ficha sin eliminar la cita"
          ]
        }
      },
      {
        selectors: [".agenda-appointments", ".agenda-tabs"],
        routeLabel: "Agenda · Editar cita",
        title: "Termina sin guardar",
        description: "Al continuar, el modal de edición se cierra sin aplicar cambios.",
        action: "Finalizar la práctica",
        placement: "top",
        example: {
          title: "Si no había citas",
          details: [
            "La guía omite los controles de edición que no existen",
            "Crea una cita solo cuando quieras usar la aplicación; no es requisito para practicar"
          ]
        }
      }
    ]
  },
  {
    id: "agenda-editar-personas",
    version: 1,
    title: "Agenda · Editar pacientes",
    group: "Agenda",
    route: "agenda",
    routeLabel: "Agenda · Pacientes",
    steps: [
      {
        route: "agenda",
        subtab: "personas",
        selectors: [".agenda-people", ".agenda-tabs"],
        title: "Selecciona un paciente",
        description: "La edición requiere una ficha existente. Si aún no tienes pacientes, revisa el ejemplo y continúa sin crear datos.",
        action: "Revisar pacientes",
        placement: "top"
      },
      {
        openSelector: "[data-edit-persona]",
        selector: "#npPag",
        timeout: 700,
        routeLabel: "Agenda · Editar paciente",
        title: "Revisa el pagador habitual",
        description: "Indica quién suele pagar; si paga el mismo paciente, conserva esa opción.",
        action: "Revisar el pagador",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#npDir",
        timeout: 700,
        routeLabel: "Agenda · Editar paciente",
        title: "Actualiza la dirección frecuente",
        description: "Es opcional y ayuda a completar citas a domicilio.",
        action: "Revisar la dirección",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#npNota",
        timeout: 700,
        routeLabel: "Agenda · Editar paciente",
        title: "Revisa la nota administrativa",
        description: "Usa este campo para instrucciones administrativas, no para información clínica.",
        action: "Revisar la nota",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#npServices",
        timeout: 700,
        routeLabel: "Agenda · Editar paciente",
        title: "Administra servicios asignados",
        description: "Solo los servicios marcados podrán seleccionarse al agendar una cita para este paciente.",
        action: "Revisar servicios",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#npActivo",
        timeout: 700,
        routeLabel: "Agenda · Editar paciente",
        title: "Activa o suspende la ficha",
        description: "Cambiar el estado no borra el historial. No cambies ni guardes la ficha durante la práctica.",
        action: "Revisar el estado",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnDeletePac",
        timeout: 700,
        routeLabel: "Agenda · Editar paciente",
        title: "La eliminación requiere confirmación",
        description: "Al pulsarlo, el botón solicita una segunda confirmación. La guía solo lo resalta y no activa ninguno de los clics.",
        action: "Revisar sin activar la eliminación",
        placement: "top",
        modal: true,
        example: {
          title: "Efecto de la confirmación final",
          details: [
            "Eliminar un paciente también elimina sus citas asociadas",
            "Los ingresos ya cobrados se conservan",
            "La guía cierra la ficha sin ejecutar la segunda confirmación"
          ]
        }
      },
      {
        selectors: [".agenda-people", ".agenda-tabs"],
        routeLabel: "Agenda · Pacientes",
        title: "Cierra sin guardar",
        description: "Avanzar cierra el formulario sin modificar la ficha.",
        action: "Finalizar la práctica",
        placement: "top",
        example: {
          title: "Si aún no tienes pacientes",
          details: ["No se crea ni elimina ningún registro para completar este recorrido."]
        }
      }
    ]
  },
  {
    id: "agenda-editar-servicios",
    version: 1,
    title: "Agenda · Editar servicios",
    group: "Agenda",
    route: "agenda",
    routeLabel: "Agenda · Servicios",
    steps: [
      {
        route: "agenda",
        subtab: "servicios",
        selectors: [".agenda-services", ".agenda-tabs"],
        title: "Selecciona un servicio",
        description: "La edición requiere un servicio existente. Si el catálogo está vacío, continúa con el ejemplo seguro.",
        action: "Revisar Servicios",
        placement: "top"
      },
      {
        openSelector: "[data-edit-srv]",
        selector: "#srvNom",
        timeout: 700,
        routeLabel: "Agenda · Editar servicio",
        title: "Actualiza el nombre",
        description: "El nombre identifica el servicio en las fichas y citas. No guardes durante la práctica.",
        action: "Revisar el nombre",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#srvVal",
        timeout: 700,
        routeLabel: "Agenda · Editar servicio",
        title: "Revisa la tarifa",
        description: "Las citas anteriores conservan el valor que tenían al crearse.",
        action: "Revisar la tarifa",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#srvDom",
        timeout: 700,
        routeLabel: "Agenda · Editar servicio",
        title: "Revisa el recargo a domicilio",
        description: "El recargo se suma al valor base cuando corresponda.",
        action: "Revisar el recargo",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#srvDur",
        timeout: 700,
        routeLabel: "Agenda · Editar servicio",
        title: "Revisa la duración",
        description: "La duración determina el espacio ocupado al crear citas nuevas.",
        action: "Revisar la duración",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnDelSrv",
        timeout: 700,
        routeLabel: "Agenda · Editar servicio",
        title: "La eliminación requiere confirmación",
        description: "Al pulsarlo, el botón solicita una segunda confirmación. La guía solo lo resalta y no activa ninguno de los clics.",
        action: "Revisar sin activar la eliminación",
        placement: "top",
        modal: true,
        example: {
          title: "Efecto de la confirmación final",
          details: [
            "Se quita el servicio de los pacientes asignados",
            "Las citas anteriores conservan su fecha y valor",
            "La guía no ejecuta la segunda confirmación"
          ]
        }
      },
      {
        selectors: [".agenda-services", ".agenda-tabs"],
        routeLabel: "Agenda · Servicios",
        title: "Cierra sin guardar",
        description: "La guía cierra el modal al continuar y no cambia el catálogo.",
        action: "Finalizar la práctica",
        placement: "top",
        example: {
          title: "Si no había servicios",
          details: ["No se crea ni elimina ningún servicio durante este recorrido."]
        }
      }
    ]
  },
  {
    id: "dinero-cobros-devoluciones",
    version: 1,
    title: "Dinero · Cobros y devoluciones",
    group: "Dinero",
    route: "dinero",
    routeLabel: "Dinero · Ingresos",
    steps: [
      {
        route: "dinero",
        subtab: "ingresos",
        selector: ".income-payments",
        title: "Abre un cobro existente",
        description: "El formulario de cobro requiere un movimiento existente. Si no hay cobros, continúa; el ejemplo final no crea datos.",
        action: "Revisar cobros",
        placement: "top"
      },
      {
        openSelector: "[data-edit-ingreso]",
        selector: "#cobFecha",
        timeout: 700,
        routeLabel: "Dinero · Editar cobro",
        title: "Revisa la fecha del movimiento",
        description: "La fecha debe pertenecer a un período abierto para editar el cobro.",
        action: "Revisar la fecha",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#cobMonto",
        timeout: 700,
        routeLabel: "Dinero · Editar cobro",
        title: "Revisa el valor recibido",
        description: "Un cobro con devoluciones no puede quedar por debajo del valor ya devuelto.",
        action: "Revisar el valor",
        placement: "bottom",
        modal: true
      },
      {
        selector: "[data-medio]",
        timeout: 700,
        routeLabel: "Dinero · Editar cobro",
        title: "Clasifica el medio de pago",
        description: "El medio permite analizar cómo se recibieron los ingresos.",
        action: "Revisar el medio",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#cobPagador",
        timeout: 700,
        routeLabel: "Dinero · Editar cobro",
        title: "Revisa quién pagó",
        description: "El pagador identifica el origen del cobro.",
        action: "Revisar el pagador",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnDevCobro",
        timeout: 700,
        routeLabel: "Dinero · Editar cobro",
        title: "La devolución es otro movimiento",
        description: "Solo aparece cuando el cobro tiene saldo reembolsable y pertenece a un período abierto.",
        action: "Revisar la opción sin activarla",
        placement: "top",
        modal: true
      },
      {
        selector: "#btnDelCobro",
        timeout: 700,
        routeLabel: "Dinero · Editar cobro",
        title: "La eliminación requiere confirmación",
        description: "Al pulsarlo, el botón solicita una segunda confirmación. La guía solo lo resalta y no activa ninguno de los clics.",
        action: "Revisar sin activar la eliminación",
        placement: "top",
        modal: true
      },
      {
        openSelector: "#btnDevCobro",
        selector: "#devFecha",
        timeout: 700,
        routeLabel: "Dinero · Devolución",
        title: "Registra la fecha real de devolución",
        description: "El movimiento negativo se asigna al período abierto seleccionado.",
        action: "Revisar la fecha sin guardar",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#devMonto",
        timeout: 700,
        routeLabel: "Dinero · Devolución",
        title: "No superes el saldo disponible",
        description: "El máximo permitido es el valor que aún queda por devolver.",
        action: "Revisar el valor",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnGuardarDev",
        timeout: 700,
        routeLabel: "Dinero · Devolución",
        title: "No confirmes durante la práctica",
        description: "Confirmar registra la devolución. No pulses este botón.",
        action: "Revisar sin confirmar",
        placement: "top",
        modal: true
      },
      {
        selector: ".income-payments",
        routeLabel: "Dinero · Ingresos",
        title: "Sin cobros disponibles",
        description: "Si no se abrió un formulario, no hay un cobro elegible en el período seleccionado. No necesitas crear uno para practicar.",
        action: "Finalizar la práctica",
        placement: "top",
        example: {
          title: "Ejemplo de devolución",
          details: [
            "Cobro recibido: $100.000",
            "Devolución parcial: $25.000, con fecha real",
            "El saldo restante para devolver es $75.000",
            "La guía no guarda ni devuelve dinero"
          ]
        }
      }
    ]
  },
  {
    id: "dinero-programar-gastos",
    version: 1,
    title: "Dinero · Programar gastos",
    group: "Dinero",
    route: "dinero",
    routeLabel: "Dinero · Gastos",
    steps: [
      {
        route: "dinero",
        subtab: "gastos",
        selector: ".expense-management-actions",
        title: "Se requiere una categoría",
        description: "Las programaciones usan una categoría existente. Si el botón está deshabilitado, continúa con el ejemplo: no hace falta crear una categoría.",
        action: "Revisar la sección",
        placement: "bottom"
      },
      {
        openSelector: "#btnProgramarGasto",
        selector: "#gastoProgramadoNombre",
        timeout: 700,
        routeLabel: "Dinero · Gasto recurrente",
        title: "Identifica la programación",
        description: "Usa un nombre claro, por ejemplo, arriendo del consultorio.",
        action: "Revisar el nombre",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#gastoProgramadoCategoria",
        timeout: 700,
        routeLabel: "Dinero · Gasto recurrente",
        title: "Asigna una categoría",
        description: "Cada cuánto se repiten los gastos de la categoría determina las opciones disponibles al programarlos.",
        action: "Revisar categoría",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#gastoProgramadoFrecuencia",
        timeout: 700,
        routeLabel: "Dinero · Gasto recurrente",
        title: "Elige cada cuánto se repite",
        description: "Selecciona si el gasto se repite por días, semanas, meses o años.",
        action: "Revisar la repetición",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#gastoProgramadoIntervalo",
        timeout: 700,
        routeLabel: "Dinero · Gasto recurrente",
        title: "Indica cada cuánto",
        description: "Si elegiste meses, escribe 2 para repetir el gasto cada 2 meses.",
        action: "Revisar la repetición",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#gastoProgramadoTipoImporte",
        timeout: 700,
        routeLabel: "Dinero · Gasto recurrente",
        title: "Elige el tipo de valor",
        description: "El valor fijo se mantiene; el variable permite actualizarlo en cada ocurrencia.",
        action: "Revisar el tipo de valor",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#gastoProgramadoValor",
        timeout: 700,
        routeLabel: "Dinero · Gasto recurrente",
        title: "Establece el valor por ocurrencia",
        description: "La calculadora puede ayudarte a obtenerlo; aplicar el cálculo no registra un pago.",
        action: "Revisar el valor",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#gastoProgramadoInicio",
        timeout: 700,
        routeLabel: "Dinero · Gasto recurrente",
        title: "Define cuándo comienza",
        description: "La programación genera ocurrencias a partir de esta fecha.",
        action: "Revisar la fecha inicial",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#gastoProgramadoFin",
        timeout: 700,
        routeLabel: "Dinero · Gasto recurrente",
        title: "Define cuándo termina",
        description: "El límite Hasta restringe las ocurrencias de la programación.",
        action: "Revisar la fecha final",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#gastoProgramadoVistaPrevia",
        timeout: 700,
        routeLabel: "Dinero · Gasto recurrente",
        title: "Revisa las ocurrencias",
        description: "La vista previa permite comprobar las fechas antes de guardar.",
        action: "Revisar la vista previa",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnGuardarGastoProgramado",
        timeout: 700,
        routeLabel: "Dinero · Gasto recurrente",
        title: "No guardes la programación",
        description: "Guardar crea ocurrencias pendientes. No pulses el botón durante esta práctica.",
        action: "Revisar sin guardar",
        placement: "top",
        modal: true
      },
      {
        selector: ".expense-schedules",
        routeLabel: "Dinero · Gastos",
        title: "Editar o pausar una programación",
        description: "Una programación existente se puede editar, pausar o reanudar. Eliminarla no equivale a registrar un pago.",
        action: "Revisar programaciones",
        placement: "top",
        example: {
          title: "Ejemplo, no se guarda",
          details: [
            "Arriendo: mensual, valor fijo, del 1 de enero al 31 de diciembre",
            "Pausar evita nuevas ocurrencias; reanudar continúa la programación",
            "Editar o eliminar requiere una programación existente"
          ]
        }
      },
      {
        selector: "[data-toggle-gasto-programado]",
        timeout: 700,
        routeLabel: "Dinero · Gastos recurrentes",
        title: "Pausar o reanudar",
        description: "Este control alterna el estado de la programación. La guía lo resalta, pero no lo activa.",
        action: "Revisar el control sin cambiar su estado",
        placement: "top"
      },
      {
        openSelector: "[data-edit-gasto-programado]",
        selector: "#gastoProgramadoNombre",
        timeout: 700,
        routeLabel: "Dinero · Editar programación",
        title: "Edita una programación existente",
        description: "Abre una programación para revisar sus campos y ocurrencias sin guardar cambios.",
        action: "Revisar la edición",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnEliminarGastoProgramado",
        timeout: 700,
        routeLabel: "Dinero · Editar programación",
        title: "Eliminar requiere confirmación",
        description: "La eliminación requiere confirmar y afecta la programación. No pulses este botón.",
        action: "Revisar sin eliminar",
        placement: "top",
        modal: true
      },
      {
        selector: ".expense-schedules",
        routeLabel: "Dinero · Gastos",
        title: "Sin programaciones existentes",
        description: "Si no apareció el formulario de edición, no hay programaciones guardadas. No necesitas crear una para practicar.",
        action: "Finalizar la práctica",
        placement: "top",
        example: {
          title: "La guía no cambia programaciones",
          details: [
            "Pausar y reanudar sí cambian el estado, por eso solo se señalan",
            "Editar no se guarda y eliminar no se confirma",
            "Al avanzar se cierra el formulario abierto"
          ]
        }
      }
    ]
  },
  {
    id: "dinero-editar-gastos",
    version: 1,
    title: "Dinero · Registrar y editar gastos",
    group: "Dinero",
    route: "dinero",
    routeLabel: "Dinero · Gastos",
    steps: [
      {
        route: "dinero",
        subtab: "gastos",
        selector: ".expense-management-actions",
        title: "Registra un gasto sin guardarlo",
        description: "El formulario necesita una categoría. Si el botón está deshabilitado, consulta el ejemplo y sigue sin crear datos.",
        action: "Revisar el acceso al formulario",
        placement: "bottom"
      },
      {
        openSelector: "#btnAddOtroGasto",
        selector: "#registroGastoCategoria",
        timeout: 700,
        routeLabel: "Dinero · Registrar gasto",
        title: "Elige una categoría",
        description: "Al seleccionar una categoría aparecen los campos para elegir cada cuánto se repite, las fechas, el valor y el estado del pago.",
        action: "Revisar el selector",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#registroGastoCampos",
        timeout: 700,
        routeLabel: "Dinero · Registrar gasto",
        title: "Los campos dependen de la categoría",
        description: "La guía no selecciona ni registra datos. En el uso real, completa los campos que aparecen para la opción elegida.",
        action: "Revisar los campos",
        placement: "bottom",
        modal: true,
        example: {
          title: "Campos del registro",
          details: [
            "Cada cuánto se repite y valor por gasto",
            "Fechas Desde/Hasta; el rango se muestra antes de registrar",
            "Estado Pagado o Pendiente; si está pagado, indica la fecha real",
            "Nota opcional y calculadora de gastos"
          ]
        }
      },
      {
        selector: ".expense-formula-editor > summary",
        timeout: 700,
        routeLabel: "Dinero · Calculadora",
        title: "Calcula sin registrar",
        description: "La calculadora evalúa una fórmula y permite copiar el resultado al campo de valor; registrar el gasto es una acción separada.",
        action: "Revisar la calculadora",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnRegistrarCategoria",
        timeout: 700,
        routeLabel: "Dinero · Registrar gasto",
        title: "No registres durante la práctica",
        description: "Este botón guarda los movimientos del rango indicado. No lo pulses.",
        action: "Revisar sin guardar",
        placement: "top",
        modal: true
      },
      {
        openSelector: "[data-edit-otro-gasto]",
        selector: "#otroGastoEstadoPago",
        timeout: 700,
        routeLabel: "Dinero · Editar gasto",
        title: "Actualiza el estado del pago",
        description: "Al editar, elige Pagado o Pendiente; al marcarlo pagado registra la fecha real.",
        action: "Revisar el estado",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#otroGastoFechaPago",
        timeout: 700,
        routeLabel: "Dinero · Editar gasto",
        title: "Indica la fecha real de pago",
        description: "La fecha de pago puede ser distinta a la fecha de ocurrencia.",
        action: "Revisar la fecha",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnEliminarOtroGasto",
        timeout: 700,
        routeLabel: "Dinero · Editar gasto",
        title: "Eliminar está sujeto al período",
        description: "Los movimientos de períodos cerrados no se pueden editar ni eliminar. No pulses Eliminar durante la práctica.",
        action: "Revisar sin eliminar",
        placement: "top",
        modal: true
      },
      {
        selector: "[data-mark-otro-gasto-paid]",
        timeout: 700,
        routeLabel: "Dinero · Gastos pendientes",
        title: "Registrar un pago real",
        description: "Este control abre el formulario para indicar la fecha de pago. La guía no lo activa ni registra pagos.",
        action: "Revisar el control sin marcar pagado",
        placement: "top"
      },
      {
        openSelector: "[data-mark-otro-gasto-paid]",
        selector: "#otroGastoFechaPago",
        timeout: 700,
        routeLabel: "Dinero · Marcar pagado",
        title: "Indica la fecha efectiva",
        description: "El valor se refleja como gasto con la fecha real de pago.",
        action: "Revisar la fecha sin guardar",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnGuardarOtroGasto",
        timeout: 700,
        routeLabel: "Dinero · Marcar pagado",
        title: "No confirmes el pago",
        description: "Confirmar actualiza el movimiento. La guía no guarda ni marca gastos como pagados.",
        action: "Revisar sin confirmar",
        placement: "top",
        modal: true
      },
      {
        selector: ".expense-movements",
        routeLabel: "Dinero · Gastos",
        title: "Sin movimientos disponibles",
        description: "Si no se abrió un modal de edición, no hay un gasto existente que editar. La práctica no crea datos.",
        action: "Finalizar la práctica",
        placement: "top",
        example: {
          title: "Ejemplo de gasto pendiente",
          details: [
            "Ocurrencia: 20 de enero · valor: $120.000 · estado: Pendiente",
            "Al pagar, registra la fecha real; entonces se refleja como desembolso",
            "La práctica no cambia ningún gasto"
          ]
        }
      }
    ]
  },
  {
    id: "dinero-aportes",
    version: 1,
    title: "Dinero · Registrar aportes",
    group: "Dinero",
    route: "dinero",
    routeLabel: "Dinero · Apartados",
    steps: [
      {
        route: "dinero",
        subtab: "apartados",
        selector: ".apartments-rules",
        title: "Elige una regla existente",
        description: "Un aporte se vincula a una regla de ahorro existente. Si no hay reglas, continúa con el ejemplo.",
        action: "Revisar las reglas",
        placement: "top"
      },
      {
        openSelector: "[data-record-ap]",
        selector: "#aporteFecha",
        timeout: 700,
        routeLabel: "Dinero · Registrar aporte",
        title: "Indica la fecha real",
        description: "Registra la fecha en que realmente separaste o entregaste el dinero.",
        action: "Revisar la fecha",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#aporteMonto",
        timeout: 700,
        routeLabel: "Dinero · Registrar aporte",
        title: "Registra el valor aportado",
        description: "El aporte no se cuenta como un gasto adicional.",
        action: "Revisar el valor",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnGuardarAporte",
        timeout: 700,
        routeLabel: "Dinero · Registrar aporte",
        title: "No guardes un aporte de práctica",
        description: "Guardar registra dinero realmente separado. No pulses este botón.",
        action: "Revisar sin guardar",
        placement: "top",
        modal: true
      },
      {
        openSelector: '[data-edit-ap]:not([data-edit-ap="apa_diezmo"])',
        selector: "#apNom",
        timeout: 700,
        routeLabel: "Dinero · Editar regla",
        title: "Edita una regla de ahorro",
        description: "Puedes actualizar el nombre, tipo, valor, base de cálculo y destino. No guardes cambios durante la guía.",
        action: "Revisar la regla",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnDelAp",
        timeout: 700,
        routeLabel: "Dinero · Editar regla",
        title: "La eliminación requiere confirmación",
        description: "Al pulsarlo, el botón solicita una segunda confirmación. La guía solo lo resalta y no activa ninguno de los clics.",
        action: "Revisar sin activar la eliminación",
        placement: "top",
        modal: true,
        example: {
          title: "Efecto de la confirmación final",
          details: [
            "Eliminar una regla también elimina sus aportes asociados",
            "La guía no ejecuta la segunda confirmación"
          ]
        }
      },
      {
        selector: ".apartments-rules",
        routeLabel: "Dinero · Apartados",
        title: "Si no había reglas disponibles",
        description: "No se crea ni elimina una regla para completar el recorrido.",
        action: "Finalizar la práctica",
        placement: "top",
        example: {
          title: "Ejemplo de aporte",
          details: [
            "Regla: ahorro para equipo · fecha real: 15 de enero · valor: $50.000",
            "El aporte representa dinero efectivamente separado, no una regla ni un gasto"
          ]
        }
      }
    ]
  },
  {
    id: "cierre-historial-seguro",
    version: 3,
    title: "Cierre de períodos · Confirmaciones",
    group: "Períodos e historial",
    route: "dinero",
    routeLabel: "Dinero",
    steps: [
      {
        route: "dinero",
        subtab: "resumen",
        selector: "[data-close-financial-period]",
        routeLabel: "Dinero · Análisis",
        title: "Revisa el cierre junto a las fechas",
        description: "El botón puede estar deshabilitado si el período no se puede cerrar. No crees movimientos para habilitarlo.",
        action: "Revisar el control",
        placement: "top",
        example: {
          title: "El cierre es irreversible",
          details: [
            "Archiva los movimientos del rango; conserva las citas existentes en Agenda e historial",
            "Revisa la fecha final, incluidas las fechas futuras, antes de aceptar",
            "No cierres un período como parte de esta práctica"
          ]
        }
      },
      {
        openSelector: "[data-close-financial-period]",
        selector: "#modalConfirmMessage",
        timeout: 700,
        routeLabel: "Dinero · Confirmar cierre",
        title: "Lee la confirmación, no la aceptes",
        description: "La confirmación resume qué se archivará y las consecuencias para las citas. No pulses Aceptar.",
        action: "Revisar el mensaje",
        placement: "bottom",
        modal: true
      },
      {
        openSelector: "#btnConfirmCancel",
        selector: ".summary-period-controls",
        timeout: 700,
        routeLabel: "Dinero · Confirmar cierre",
        title: "Cancela la práctica",
        description: "Al avanzar, la guía activa Cancelar para cerrar la confirmación de práctica sin ejecutar el cierre.",
        action: "Salir sin cerrar",
        placement: "top",
        modal: true
      },
      {
        route: "historial",
        selectors: [".history-overview", ".history-page"],
        routeLabel: "Historial",
        title: "Consulta el archivo",
        description: "Después de un cierre real, el historial muestra resultados, períodos y movimientos archivados.",
        action: "Revisar Historial",
        placement: "bottom"
      },
      {
        selector: ".history-movement-details > summary",
        timeout: 700,
        routeLabel: "Historial · Movimientos",
        title: "Despliega los movimientos",
        description: "Cada período permite expandir su detalle, incluidos aportes y movimientos archivados.",
        action: "Revisar el detalle",
        placement: "bottom"
      },
      {
        selector: "[data-history-export-xlsx='all']",
        timeout: 700,
        routeLabel: "Historial · Descargas",
        title: "Exporta sin eliminar",
        description: "Excel descarga el historial completo; PDF usa la impresión del navegador.",
        action: "Revisar la descarga sin activarla",
        placement: "top"
      },
      {
        openSelector: "[data-history-delete-all]",
        selector: "#modalConfirmMessage",
        timeout: 700,
        routeLabel: "Historial · Eliminar archivo",
        title: "Revisa la confirmación sin aceptar",
        description: "Eliminar el historial afecta períodos y movimientos asociados. No pulses Aceptar.",
        action: "Revisar el mensaje",
        placement: "bottom",
        modal: true
      },
      {
        openSelector: "#btnConfirmCancel",
        selector: ".history-page",
        timeout: 700,
        routeLabel: "Historial · Eliminar archivo",
        title: "Cancela la eliminación",
        description: "Al avanzar, la guía activa Cancelar y cierra la confirmación sin eliminar períodos.",
        action: "Salir sin eliminar",
        placement: "top",
        modal: true
      },
      {
        selector: ".history-page",
        routeLabel: "Historial",
        title: "Sin períodos cerrados",
        description: "Si todavía no hay períodos, los controles de detalle y eliminación no aparecen. No necesitas crear cierres para completar la guía.",
        action: "Finalizar la práctica",
        placement: "top",
        example: {
          title: "Exporta antes de borrar",
          details: [
            "Descarga PDF o Excel si necesitas conservar una copia",
            "Eliminar un período o el historial completo no se puede deshacer",
            "La guía no cierra ni elimina períodos"
          ]
        }
      }
    ]
  },
  {
    id: "cuenta-respaldo-seguro",
    version: 1,
    title: "Cuenta · Respaldo y restablecimiento",
    group: "Cuenta y seguridad",
    route: "hoy",
    routeLabel: "Resumen · Respaldo",
    steps: [
      {
        openSelector: '[data-tour-target="backup"]',
        selector: "#btnModalExportJson",
        title: "Exporta una copia",
        description: "El respaldo JSON conserva los datos actuales. Revisamos el control sin descargar archivos.",
        action: "Ubicar exportación",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#backupFile",
        routeLabel: "Resumen · Restaurar respaldo",
        title: "Selecciona un archivo válido",
        description: "La restauración reemplaza los datos actuales; primero valida el respaldo y conserva una copia.",
        action: "Revisar la selección sin adjuntar archivos",
        placement: "bottom",
        modal: true
      },
      {
        selector: "#btnModalRestoreJson",
        routeLabel: "Resumen · Restaurar respaldo",
        title: "Restaurar requiere un respaldo válido",
        description: "El botón se habilita tras seleccionar un JSON válido. No selecciones ni restaures un archivo durante esta guía.",
        action: "Revisar sin restaurar",
        placement: "top",
        modal: true
      },
      {
        selector: "#btnModalResetData",
        routeLabel: "Resumen · Restablecer datos",
        title: "El restablecimiento es destructivo",
        description: "Borra los datos guardados y restablece los catálogos iniciales. No pulses el botón; la confirmación se explica sin abrirla.",
        action: "Revisar el riesgo",
        placement: "top",
        modal: true,
        example: {
          title: "Qué confirma el diálogo",
          details: [
            "Se borran pacientes, citas, cobros, gastos, categorías y servicios personalizados",
            "La aplicación restaura los catálogos iniciales y la regla estándar de diezmo",
            "La guía no abre ni acepta esta confirmación"
          ]
        }
      },
      {
        selector: '[data-tour-target="help"]',
        routeLabel: "Resumen",
        title: "Ayuda sin riesgo",
        description: "Los recorridos enseñan los controles sin ejecutar acciones ni guardar datos.",
        action: "Finalizar la práctica",
        placement: "bottom"
      }
    ]
  }
];

const adminTours = [
  {
    id: "administracion",
    version: 2,
    title: "Guía de administración",
    group: "Administración",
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
