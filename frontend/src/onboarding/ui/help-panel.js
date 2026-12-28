import { crearFocusManager } from "../core/focus-manager.js";
import { CHECKLIST } from "../config/checklist.js";
import { obtenerTour, obtenerTours } from "../config/tours.js";

function crearElemento(tag, clase, texto = "") {
  const elemento = document.createElement(tag);
  if (clase) elemento.className = clase;
  if (texto) elemento.textContent = texto;
  return elemento;
}

function crearFaq(pregunta, respuesta) {
  const details = document.createElement("details");
  details.className = "onboarding-faq";
  const summary = document.createElement("summary");
  summary.textContent = pregunta;
  const p = document.createElement("p");
  p.textContent = respuesta;
  details.append(summary, p);
  return details;
}

function crearGrupoFaq(titulo, preguntas, abierto = false) {
  const details = document.createElement("details");
  details.className = "onboarding-faq-group";
  details.open = abierto;
  const summary = document.createElement("summary");
  const name = crearElemento("strong", "", titulo);
  const count = crearElemento("span", "onboarding-tour-group-count", `${preguntas.length} temas`);
  summary.append(name, count);
  details.append(summary, ...preguntas);
  return details;
}

export function crearHelpPanel({
  root,
  role,
  context,
  checklistEnabled = role !== "admin",
  getState,
  progressStore,
  onRestartTour,
  onNavigate,
  onClose
}) {
  const estado = getState?.() || {};
  const availableTours = obtenerTours(checklistEnabled ? "usuario" : role);
  const backdrop = crearElemento("div", "onboarding-help-backdrop");
  const panel = crearElemento("aside", "onboarding-help-panel");
  panel.id = "onboardingHelpPanel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "onboardingHelpTitle");
  panel.tabIndex = -1;

  const header = crearElemento("div", "onboarding-help-header");
  const headingWrap = crearElemento("div");
  const eyebrow = crearElemento("span", "onboarding-eyebrow", "AYUDA PARA USAR FISIOCLARA");
  const title = crearElemento("h2", "onboarding-help-title", "Centro de ayuda");
  title.id = "onboardingHelpTitle";
  headingWrap.append(eyebrow, title);
  const close = crearElemento("button", "onboarding-icon-button");
  close.type = "button";
  close.setAttribute("aria-label", "Cerrar ayuda");
  close.innerHTML = '<span aria-hidden="true">×</span><span>Cerrar</span>';
  header.append(headingWrap, close);

  const content = crearElemento("div", "onboarding-help-content");
  const search = crearElemento("input", "onboarding-help-search");
  search.type = "search";
  search.setAttribute("aria-label", "Buscar en la ayuda");
  search.placeholder = "Buscar una sección, tarea o pregunta";
  const currentContext = crearElemento("section", "onboarding-help-context");
  currentContext.setAttribute("aria-labelledby", "onboardingCurrentContextTitle");
  const contextEyebrow = crearElemento(
    "span",
    "onboarding-eyebrow",
    context?.modalId ? `${context.section} · Ventana abierta` : context?.section || "Ubicación actual"
  );
  const contextTitle = crearElemento("h3", "", context?.title || "Ayuda contextual");
  contextTitle.id = "onboardingCurrentContextTitle";
  const contextDescription = crearElemento(
    "p",
    "onboarding-context-description",
    context?.description || "Selecciona una guía o busca una pregunta."
  );
  const contextInstructions = crearElemento("ul", "onboarding-context-instructions");
  for (const instruction of context?.instructions || []) {
    contextInstructions.append(crearElemento("li", "", instruction));
  }
  const contextState = crearElemento("p", "onboarding-context-state");
  contextState.setAttribute("role", "status");
  contextState.hidden = !context?.stateMessage;
  contextState.textContent = context?.stateMessage || "";
  const contextElements = crearElemento("ul", "onboarding-context-elements");
  for (const element of context?.elements || []) {
    contextElements.append(crearElemento("li", "", element.label));
  }
  contextElements.hidden = !(context?.elements || []).length;
  const contextTour = (context?.tours || []).find((tourId) =>
    availableTours.some((tour) => tour.id === tourId)
  );
  let contextTourButton = null;
  if (contextTour && !context?.modalId) {
    contextTourButton = crearElemento("button", "btn-sm btn-soft onboarding-context-tour");
    contextTourButton.type = "button";
    contextTourButton.textContent = "Iniciar recorrido de esta sección";
    contextTourButton.addEventListener("click", () => onRestartTour?.(contextTour));
  }
  const contextTourNote = crearElemento(
    "p",
    "onboarding-context-tour-note",
    "El formulario permanece abierto. Cierra la ayuda para continuar editándolo."
  );
  contextTourNote.hidden = !context?.modalId;
  currentContext.append(
    contextEyebrow,
    contextTitle,
    contextDescription,
    contextInstructions,
    contextState,
    contextElements
  );
  if (contextTourButton) currentContext.append(contextTourButton);
  if (context?.modalId) currentContext.append(contextTourNote);
  const viewSelector = crearElemento("div", "onboarding-help-tabs");
  viewSelector.setAttribute("role", "group");
  viewSelector.setAttribute("aria-label", "Contenido del centro de ayuda");
  const guidesButton = crearElemento("button", "onboarding-help-tab", "Guías paso a paso");
  guidesButton.type = "button";
  guidesButton.setAttribute("aria-pressed", "true");
  const faqButton = crearElemento("button", "onboarding-help-tab", "Preguntas frecuentes");
  faqButton.type = "button";
  faqButton.setAttribute("aria-pressed", "false");
  viewSelector.append(guidesButton, faqButton);
  const guidesView = crearElemento("div", "onboarding-help-view onboarding-help-view-guides");
  const faqView = crearElemento("div", "onboarding-help-view onboarding-help-view-faq");
  faqView.hidden = true;
  guidesButton.addEventListener("click", () => {
    guidesButton.setAttribute("aria-pressed", "true");
    faqButton.setAttribute("aria-pressed", "false");
    guidesView.hidden = false;
    faqView.hidden = true;
  });
  faqButton.addEventListener("click", () => {
    guidesButton.setAttribute("aria-pressed", "false");
    faqButton.setAttribute("aria-pressed", "true");
    guidesView.hidden = true;
    faqView.hidden = false;
  });
  const checklistSection = crearElemento("section", "onboarding-help-section");
  const checklistTitle = crearElemento("h3", "", "Primeros pasos");
  const checklistIntro = crearElemento(
    "p",
    "onboarding-checklist-intro",
    "Las guías te muestran cómo usar cada sección sin guardar cambios. En smartphone, algunas acciones aparecen dentro de desplegables; en escritorio se muestran en paneles más amplios. Al terminar una guía aparecerá como «Guía completada»; los pasos que ya realizaste en tu cuenta aparecerán como «Configurado»."
  );
  const progressLabel = crearElemento("p", "onboarding-progress-label");
  const progressTrack = crearElemento("div", "onboarding-progress-track");
  const progressBar = crearElemento("span", "onboarding-progress-bar");
  progressTrack.append(progressBar);
  const checklistList = crearElemento("div", "onboarding-checklist");
  checklistList.id = "onboardingChecklist";
  checklistList.classList.add("is-collapsed");
  const checklistHint = crearElemento(
    "p",
    "onboarding-checklist-intro",
    "Te mostramos el siguiente paso. Puedes ver todos los pasos cuando quieras."
  );
  checklistHint.hidden = !checklistEnabled;
  const checklistToggle = crearElemento(
    "button",
    "onboarding-checklist-toggle",
    `Ver los ${CHECKLIST.length} pasos`
  );
  checklistToggle.type = "button";
  checklistToggle.hidden = !checklistEnabled;
  checklistToggle.setAttribute("aria-controls", checklistList.id);
  checklistToggle.setAttribute("aria-expanded", "false");
  checklistToggle.addEventListener("click", () => {
    const expanded = checklistList.classList.toggle("is-expanded");
    checklistList.classList.toggle("is-collapsed", !expanded);
    checklistToggle.setAttribute("aria-expanded", String(expanded));
    checklistToggle.textContent = expanded
      ? "Ocultar pasos adicionales"
      : `Ver los ${CHECKLIST.length} pasos`;
  });
  checklistSection.append(
    checklistTitle,
    checklistIntro,
    progressLabel,
    progressTrack,
    checklistHint,
    checklistToggle,
    checklistList
  );

  const toursSection = crearElemento("section", "onboarding-help-section");
  const toursTitle = crearElemento("h3", "", "Guías paso a paso");
  toursSection.append(toursTitle);

  const faqSection = crearElemento("section", "onboarding-help-section");
  const faqTitle = crearElemento("h3", "", "Preguntas frecuentes");
  faqSection.append(
    faqTitle,
    crearGrupoFaq("Empezar y períodos", [
      crearFaq(
        "¿En qué orden conviene empezar?",
        "Primero define el período; después crea servicios, agrega pacientes y agenda citas; registra ingresos y gastos; configura el diezmo y los apartados; al final analiza, cierra y consulta el período en Historial."
      ),
      crearFaq(
        "¿La aplicación se usa igual en celular y computador?",
        "Las funciones son las mismas. En celular se compactan acciones y filtros dentro de menús desplegables para evitar desplazamientos horizontales; en computador se muestran más controles visibles y periodos completos en barras horizontales."
      ),
      crearFaq(
        "¿Por qué veo flechas o menúes compactos?",
        "En listas que no caben a lo ancho, puedes usar las flechas o abrir el desplegable correspondiente. Las barras principales de períodos buscan mostrar todas las opciones cuando el ancho disponible lo permite."
      ),
      crearFaq(
        "¿Qué debo revisar en Resumen?",
        "La tarjeta principal muestra la ganancia estimada del período. Debajo puedes consultar ingresos, gastos pagados, citas realizadas y saldo pendiente. Usa las flechas o las pestañas para cambiar de período y «Cambiar fechas» solo cuando necesites personalizarlo."
      ),
      crearFaq(
        "¿Cómo puedo moverme rápidamente entre secciones?",
        "Usa la navegación principal: Resumen para cifras generales, Agenda para citas y pacientes, Dinero para movimientos y Apartados, y Historial para períodos cerrados. En celular la navegación permanece fija abajo; en computador aparece arriba."
      ),
      crearFaq(
        "¿Cómo cambio las fechas de un período?",
        "En Resumen, selecciona «Cambiar fechas». Puedes usar las fechas del calendario, empezar desde una fecha que elijas o escoger las fechas de inicio y final. Si cambias una fecha, la otra puede ajustarse para conservar la duración del período. Cada opción guarda sus propias fechas. Puedes volver a las fechas anteriores mientras el período siga vacío y abierto; la aplicación te avisará si no es posible."
      ),
      crearFaq(
        "¿En qué período aparecerá un ingreso o gasto?",
        "El movimiento queda en el período seleccionado. En el formulario verás las fechas que abarca y debes elegir una fecha dentro de ese período. Puedes avanzar al siguiente período y registrar allí sin cerrar el anterior."
      )
    ], true),
    crearGrupoFaq("Agenda e ingresos", [
      crearFaq(
        "¿Cómo creo servicios?",
        "En Agenda abre la pestaña Servicios y selecciona Crear servicio. Define el nombre, duración, ubicación o tipo de atención y la tarifa. Los servicios se pueden asignar después a pacientes y se usan al calcular el valor de una cita."
      ),
      crearFaq(
        "¿Cómo registro un paciente?",
        "En Agenda abre Pacientes y selecciona Agregar paciente. Introduce el nombre y, si corresponde, teléfono, dirección y pagador habitual. Después puedes asignarle uno o varios servicios desde su ficha."
      ),
      crearFaq(
        "¿Cómo programo una cita?",
        "En Agenda → Citas selecciona Nueva cita, elige paciente y servicio, confirma fecha y hora, ajusta el valor si corresponde y define el estado de pago. Si la atención se repite, activa la opción de repetición y revisa las fechas generadas antes de guardar."
      ),
      crearFaq(
        "¿Cómo consulto, modifico o cancelo una cita?",
        "Abre la cita desde la lista de Agenda o desde el calendario. Usa la opción de edición para cambiar datos permitidos; usa la acción de eliminar cuando quieras cancelar la atención. Las citas de períodos cerrados tienen restricciones para proteger el historial."
      ),
      crearFaq(
        "¿Cómo conecto FisioClara con Google Calendar?",
        "En Resumen, abre el botón de Google Calendar. La conexión es opcional y requiere que la integración esté configurada en el servidor. FisioClara envía a la cuenta autorizada el nombre del paciente, servicios, valor, lugar, fecha, hora y estado; no envía notas clínicas ni teléfonos. Los eventos son privados y la sincronización va en una sola dirección. Al desconectar, los eventos ya creados se conservan en Google Calendar."
      ),
      crearFaq(
        "¿Cómo se programa una cita repetida?",
        "En una cita nueva activa «Repetir esta cita», elige cada cuánto, qué días y cuándo termina. Revisa las fechas antes de guardar. También puedes elegir a cuáles citas aplicar el estado y el pago."
      ),
      crearFaq("¿Qué diferencia hay entre ingreso manual y cobro de cita?", "El ingreso manual no pertenece a una cita; el cobro de cita se vincula a una atención."),
      crearFaq("¿Qué es una fuente de ingreso?", "Una etiqueta que ayuda a clasificar de dónde llegó el dinero.")
    ]),
    crearGrupoFaq("Gastos y apartados", [
      crearFaq(
        "¿Cómo registro un ingreso manual?",
        "En Dinero → Ingresos selecciona Registrar ingreso. Elige o confirma el período, introduce la fecha, el valor, el medio de pago y la descripción o fuente que corresponda. Revisa el movimiento antes de confirmar."
      ),
      crearFaq(
        "¿Cómo organizo y registro los gastos?",
        "Crea primero las categorías y elige cada cuánto se repiten los gastos. Después puedes programar un gasto o registrar uno pagado o pendiente. La calculadora te ayuda a obtener el valor, pero el gasto solo se registra cuando lo confirmas."
      ),
      crearFaq("¿Qué significa gasto pendiente?", "Es un gasto que registraste pero todavía no has pagado. No se suma al total de lo que ya pagaste hasta que lo marques como pagado."),
      crearFaq(
        "¿Cómo se calcula la ganancia y el diezmo?",
        "Restamos los gastos pagados de los ingresos para calcular la ganancia. Los gastos pendientes se descuentan cuando los marcas como pagados. Si tienes una regla de diezmo, se calcula sobre esa ganancia. La regla inicial es del 10% y se administra en Dinero → Apartados. Mientras el período está abierto, el valor del diezmo es aproximado; se confirma al cerrar. Si el período es futuro, puede aparecer en $0 hasta que comience."
      ),
      crearFaq(
        "¿Qué diferencia hay entre una regla de ahorro y un aporte?",
        "La regla te indica cuánto separar. El aporte registra el dinero que realmente guardaste o entregaste. No se cuenta como un gasto adicional."
      ),
      crearFaq(
        "¿Cómo interpreto los indicadores financieros?",
        "Los ingresos recibidos son los cobros registrados, los gastos pagados son los egresos ya realizados y la pendiente por cobrar corresponde a citas con saldo. La ganancia combina ingresos y gastos según las reglas del período; el diezmo se calcula sobre la base configurada."
      )
    ]),
    crearGrupoFaq("Cierre, historial y respaldos", [
      crearFaq(
        "¿Qué pasa al cerrar un período?",
        "En Dinero → Análisis, el botón «Guardar y cerrar período» está junto a las fechas. Solo podrás usarlo cuando el período haya terminado, tenga al menos un ingreso o gasto y no se cruce con otro período cerrado. Al cerrar, los ingresos, gastos y aportes quedan guardados en Historial y ya no se pueden editar ni eliminar desde el período abierto. Las citas existentes se conservan en Agenda e Historial: puedes cambiar su estado o nota, pero no moverlas ni crear citas nuevas en un período cerrado. Revisa las fechas antes de confirmar; el cierre no se puede deshacer."
      ),
      crearFaq("¿Qué contiene el historial?", "Aquí consultas los períodos cerrados y sus movimientos, y puedes descargar un informe en PDF o Excel. Borrar un período o todo el historial requiere confirmación y no se puede deshacer."),
      crearFaq(
        "¿Qué pasa al restaurar o restablecer datos?",
        "Restaurar un archivo de respaldo reemplaza los datos actuales. «Restablecer datos» borra pacientes, citas, cobros, gastos, categorías y servicios personalizados; también recupera las listas iniciales y la regla de diezmo del 10%. No se puede deshacer: descarga un respaldo antes de continuar y no uses estas acciones para practicar."
      )
    ])
  );

  panel.append(header, content);
  backdrop.append(panel);
  root.append(backdrop);

  const checklistItems = checklistEnabled ? CHECKLIST.map((item) => {
    const configured = item.completed(estado);
    const tour =
      availableTours.find(({ id }) => id === item.tourId) ||
      obtenerTour("usuario", item.tourId);
    const practiced = Boolean(
      tour && progressStore.getTour(tour.id, tour.version).status === "completed"
    );
    return {
      ...item,
      completed: configured || practiced,
      statusLabel: configured ? "Configurado" : practiced ? "Guía completada" : "Pendiente"
    };
  }) : [];
  const completedCount = checklistItems.filter((item) => item.completed).length;
  progressLabel.textContent = `${completedCount} de ${checklistItems.length} pasos completados o configurados`;
  progressBar.style.width = `${checklistItems.length ? completedCount / checklistItems.length * 100 : 0}%`;
  if (checklistItems.length && completedCount === checklistItems.length) {
    checklistSection.classList.add("is-celebrated");
    const celebration = crearElemento(
      "p",
      "onboarding-checklist-celebration",
      "Ya completaste o configuraste todos los pasos."
    );
    checklistSection.append(celebration);
  }
  const currentIndex = checklistItems.findIndex((item) => !item.completed);
  checklistItems.forEach((item, index) => {
    const button = crearElemento("button", "onboarding-checklist-item");
    button.type = "button";
    button.dataset.helpSearch = `${item.label} ${item.description}`.toLocaleLowerCase("es");
    button.classList.toggle("is-complete", item.completed);
    button.setAttribute(
      "aria-label",
      `Paso ${index + 1}: ${item.label}, ${item.statusLabel.toLowerCase()}`
    );
    if (index === currentIndex) button.setAttribute("aria-current", "step");
    const marker = crearElemento("span", "onboarding-checklist-marker", String(index + 1));
    const copy = crearElemento("span", "onboarding-checklist-copy");
    const label = crearElemento("strong", "", item.label);
    const description = crearElemento("small", "", item.description);
    const status = crearElemento(
      "span",
      "onboarding-checklist-status",
      item.statusLabel
    );
    copy.append(label, description, status);
    button.append(marker, copy);
    button.addEventListener("click", () =>
      onNavigate?.(item.route, item.subtab, item.actionSelector, item.tourId)
    );
    checklistList.append(button);
  });

  const toursByGroup = new Map();
  availableTours.forEach((tour) => {
    const group = tour.group || "Otras guías";
    const tours = toursByGroup.get(group) || [];
    tours.push(tour);
    toursByGroup.set(group, tours);
  });
  const groupOrder = [
    "Resumen y ajustes",
    "Agenda",
    "Dinero",
    "Períodos e historial",
    "Cuenta y seguridad",
    "Administración",
    "Otros recorridos"
  ];
  const orderedGroups = [...toursByGroup.entries()].sort(([left], [right]) => {
    const leftIndex = groupOrder.indexOf(left);
    const rightIndex = groupOrder.indexOf(right);
    return (leftIndex < 0 ? groupOrder.length : leftIndex) -
      (rightIndex < 0 ? groupOrder.length : rightIndex);
  });

  orderedGroups.forEach(([group, tours], index) => {
    const groupDetails = document.createElement("details");
    groupDetails.className = "onboarding-tour-group";
    groupDetails.open = index === 0;
    const groupSummary = document.createElement("summary");
    const groupName = crearElemento("strong", "", group);
    const groupCount = crearElemento(
      "span",
      "onboarding-tour-group-count",
      `${tours.length} ${tours.length === 1 ? "guía" : "guías"}`
    );
    groupSummary.append(groupName, groupCount);

    const toursList = crearElemento("div", "onboarding-tour-list");
    tours.forEach((tour) => {
      const status = progressStore.getTour(tour.id, tour.version).status;
      const button = crearElemento("button", "onboarding-tour-card");
      button.type = "button";
      button.dataset.helpSearch = `${tour.title} ${tour.group} ${tour.steps
        .map((step) => `${step.title} ${step.description}`)
        .join(" ")}`.toLocaleLowerCase("es");
      const name = crearElemento("strong", "", tour.title);
      const state = crearElemento("span", "", status === "completed"
        ? "Guía completada"
        : status === "skipped"
          ? "Omitido"
          : "Disponible");
      button.append(name, state);
      button.addEventListener("click", () => onRestartTour?.(tour.id));
      toursList.append(button);
    });

    groupDetails.append(groupSummary, toursList);
    toursSection.append(groupDetails);
  });

  guidesView.append(checklistSection, toursSection);
  faqView.append(faqSection);
  content.append(search, currentContext, viewSelector, guidesView, faqView);

  search.addEventListener("input", () => {
    const term = search.value.trim().toLocaleLowerCase("es");
    const matches = (element) =>
      !term || (element.dataset.helpSearch || element.textContent).toLocaleLowerCase("es").includes(term);
    currentContext.hidden = Boolean(term) && !matches(currentContext);
    checklistList.querySelectorAll(".onboarding-checklist-item").forEach((item) => {
      item.hidden = !matches(item);
    });
    toursSection.querySelectorAll(".onboarding-tour-group").forEach((group) => {
      const cards = [...group.querySelectorAll(".onboarding-tour-card")];
      cards.forEach((card) => {
        card.hidden = !matches(card);
      });
      group.hidden = cards.length > 0 && cards.every((card) => card.hidden);
    });
    faqSection.querySelectorAll(".onboarding-faq-group").forEach((group) => {
      const questions = [...group.querySelectorAll(".onboarding-faq")];
      questions.forEach((question) => {
        question.hidden = !matches(question);
      });
      group.hidden = questions.length > 0 && questions.every((question) => question.hidden);
    });
  });

  let cerrado = false;
  const cerrar = () => {
    if (cerrado) return;
    cerrado = true;
    focusManager.destroy();
    backdrop.remove();
    onClose?.();
  };
  close.addEventListener("click", cerrar);
  backdrop.addEventListener("click", (evento) => {
    if (evento.target === backdrop) cerrar();
  });

  const focusManager = crearFocusManager(panel, {
    initialFocusSelector: ".onboarding-icon-button",
    onEscape: cerrar
  });

  return {
    close: cerrar
  };
}
