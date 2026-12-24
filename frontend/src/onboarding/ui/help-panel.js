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
  details.className = "onboarding-tour-group onboarding-faq-group";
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
  checklistEnabled = role !== "admin",
  getState,
  progressStore,
  onRestartTour,
  onNavigate,
  onClose
}) {
  const backdrop = crearElemento("div", "onboarding-help-backdrop");
  const panel = crearElemento("aside", "onboarding-help-panel");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "onboardingHelpTitle");
  panel.tabIndex = -1;

  const header = crearElemento("div", "onboarding-help-header");
  const headingWrap = crearElemento("div");
  const eyebrow = crearElemento("span", "onboarding-eyebrow", "CENTRO DE AYUDA");
  const title = crearElemento("h2", "onboarding-help-title", "Aprende a tu ritmo");
  title.id = "onboardingHelpTitle";
  headingWrap.append(eyebrow, title);
  const close = crearElemento("button", "onboarding-icon-button");
  close.type = "button";
  close.setAttribute("aria-label", "Cerrar ayuda");
  close.innerHTML = '<span aria-hidden="true">×</span><span>Cerrar</span>';
  header.append(headingWrap, close);

  const content = crearElemento("div", "onboarding-help-content");
  const checklistSection = crearElemento("section", "onboarding-help-section");
  const checklistTitle = crearElemento("h3", "", "Primeros pasos");
  const checklistIntro = crearElemento(
    "p",
    "onboarding-checklist-intro",
    "Estos pasos son una práctica guiada. Los recorridos no guardan cambios: al terminarlos verás «Practicado»; la configuración real aparece como «Configurado»."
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
    "Te mostramos el siguiente paso. Puedes desplegar la guía completa cuando quieras."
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
  const toursTitle = crearElemento("h3", "", "Recorridos");
  toursSection.append(toursTitle);

  const faqSection = crearElemento("section", "onboarding-help-section");
  const faqTitle = crearElemento("h3", "", "Preguntas frecuentes");
  faqSection.append(
    faqTitle,
    crearGrupoFaq("Empezar y períodos", [
      crearFaq(
        "¿En qué orden conviene empezar?",
        "Primero define el período; después crea servicios, personas y citas; registra ingresos y gastos; configura diezmo y apartados; al final analiza, cierra y consulta el período en Historial."
      ),
      crearFaq(
        "¿Cómo personalizo un período?",
        "En Resumen, elige la frecuencia y pulsa «Personalizar período». «Ciclo desde una fecha elegida» propone hoy como inicio, pero puedes cambiarlo. «Rango exacto» incluye ambas fechas y ajusta la otra según la frecuencia. Cada frecuencia conserva su propio ajuste. «Volver al período anterior» solo permite deshacer una personalización mientras el rango siga vacío y abierto; el aviso debajo explica cuándo está inactivo."
      ),
      crearFaq(
        "¿A qué período se asigna un ingreso o gasto?",
        "El rango marcado «Período seleccionado» es el destino. Los formularios muestran «Período de registro» y sus fechas; la fecha del movimiento debe estar dentro de ese rango. Puedes avanzar al ciclo siguiente y registrar allí sin cerrar el anterior: los movimientos quedan separados por período."
      )
    ], true),
    crearGrupoFaq("Agenda e ingresos", [
      crearFaq(
        "¿Cómo se programa una cita repetida?",
        "En una cita nueva activa «Repetir esta cita», define frecuencia, días y fin por cantidad o fecha. Revisa la vista previa y decide a cuáles sesiones aplicar el estado y, si ya cobraste, el pago."
      ),
      crearFaq("¿Qué diferencia hay entre ingreso manual y cobro de cita?", "El ingreso manual no pertenece a una cita; el cobro de cita se vincula a una atención."),
      crearFaq("¿Qué es una fuente de ingreso?", "Una etiqueta que ayuda a clasificar de dónde llegó el dinero.")
    ]),
    crearGrupoFaq("Gastos y apartados", [
      crearFaq(
        "¿Cómo organizo y registro los gastos?",
        "Crea primero las categorías y define su frecuencia y tipo. Después puedes programar un gasto recurrente o registrar uno pagado o pendiente; la calculadora ayuda a obtener el monto, pero no registra el gasto hasta confirmar."
      ),
      crearFaq("¿Qué significa gasto pendiente?", "Es una obligación futura que no cambia el total real hasta pagarse."),
      crearFaq(
        "¿Cómo se calcula la ganancia y el diezmo?",
        "Se restan los gastos de la frecuencia mostrada a los ingresos; el porcentaje configurado se calcula sobre esa ganancia. La regla estándar es 10% y se administra en Dinero → Apartados. En el período vigente el diezmo aparece como estimación provisional y se confirma al cierre. En un ciclo futuro que aún no está vigente puede mostrarse en $0 provisionalmente; revisa el cálculo cuando ese ciclo comience."
      ),
      crearFaq(
        "¿Qué diferencia hay entre una regla de apartado y un aporte?",
        "La regla calcula cuánto separar; el aporte registra el dinero que realmente guardaste o entregaste. Un aporte no se cuenta como gasto adicional."
      )
    ]),
    crearGrupoFaq("Cierre, historial y respaldos", [
      crearFaq(
        "¿Qué pasa al cerrar un período?",
        "Solo se habilita cuando el rango terminó, tiene al menos un ingreso o gasto y no se cruza con otro período cerrado. El cierre archiva ingresos, gastos y aportes fechados en el rango y los bloquea para edición. Las citas ya existentes se conservan en Agenda e historial; puedes actualizar su estado o nota, pero no moverlas dentro de un período cerrado ni crear citas nuevas en él. Revisa las fechas antes de confirmar: el cierre financiero no se puede deshacer."
      ),
      crearFaq("¿Qué contiene el historial?", "Resultados acumulados, movimientos, exportaciones y períodos cerrados. Puedes descargar PDF o Excel; eliminar un período o todo el historial requiere confirmación y no se puede deshacer."),
      crearFaq(
        "¿Qué pasa al restaurar o restablecer datos?",
        "Restaurar un JSON reemplaza los datos guardados. «Restablecer datos» borra todos los datos, incluidas personas, citas, cobros, gastos, categorías y servicios personalizados; también restaura los catálogos iniciales y la regla estándar de diezmo. No se puede deshacer: exporta un respaldo antes y no uses ninguna de estas acciones como práctica."
      )
    ])
  );

  content.append(checklistSection, toursSection, faqSection);
  panel.append(header, content);
  backdrop.append(panel);
  root.append(backdrop);

  const estado = getState?.() || {};
  const availableTours = obtenerTours(checklistEnabled ? "usuario" : role);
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
      statusLabel: configured ? "Configurado" : practiced ? "Practicado" : "Pendiente"
    };
  }) : [];
  const completedCount = checklistItems.filter((item) => item.completed).length;
  progressLabel.textContent = `${completedCount} de ${checklistItems.length} practicados o configurados`;
  progressBar.style.width = `${checklistItems.length ? completedCount / checklistItems.length * 100 : 0}%`;
  if (checklistItems.length && completedCount === checklistItems.length) {
    checklistSection.classList.add("is-celebrated");
    const celebration = crearElemento(
      "p",
      "onboarding-checklist-celebration",
      "Todos los pasos están practicados o configurados."
    );
    checklistSection.append(celebration);
  }
  const currentIndex = checklistItems.findIndex((item) => !item.completed);
  checklistItems.forEach((item, index) => {
    const button = crearElemento("button", "onboarding-checklist-item");
    button.type = "button";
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
    const group = tour.group || "Otros recorridos";
    const tours = toursByGroup.get(group) || [];
    tours.push(tour);
    toursByGroup.set(group, tours);
  });
  const groupOrder = [
    "Resumen y configuración",
    "Agenda",
    "Dinero",
    "Cierre e Historial",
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
      `${tours.length} ${tours.length === 1 ? "recorrido" : "recorridos"}`
    );
    groupSummary.append(groupName, groupCount);

    const toursList = crearElemento("div", "onboarding-tour-list");
    tours.forEach((tour) => {
      const status = progressStore.getTour(tour.id, tour.version).status;
      const button = crearElemento("button", "onboarding-tour-card");
      button.type = "button";
      const name = crearElemento("strong", "", tour.title);
      const state = crearElemento("span", "", status === "completed"
        ? "Practicado"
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
