import { crearWelcomeDialog } from "../ui/welcome-dialog.js";
import { crearTourOverlay } from "../ui/tour-overlay.js";
import { crearHelpPanel } from "../ui/help-panel.js";
import { obtenerTour, obtenerTours } from "../config/tours.js";
import { CHECKLIST } from "../config/checklist.js";
import { resolverObjetivo, esperarElemento } from "./target-resolver.js";

export function crearOnboardingService({
  root,
  helpButton: helpButtonProp,
  role,
  welcomeEnabled = true,
  checklistEnabled = role !== "admin",
  navigate,
  getState,
  getContext,
  progressStore
}) {
  let helpButton = helpButtonProp;
  let createdHelpButton = null;
  let helpButtonHome = null;
  let activeTour = null;
  let activeStepIndex = 0;
  let stepResolutionGeneration = 0;
  let checklistSequenceIndex = null;
  let tourOverlay = null;
  let welcomeDialog = null;
  let helpPanel = null;
  let modalObserver = null;
  let pausedByModal = false;
  let pausedByHelp = false;
  let activeStepModal = false;
  let completingTour = false;
  let destroyed = false;

  function obtenerContextoActual() {
    if (typeof getContext === "function") return getContext() || {};
    const route = window.location.pathname.includes("/admin")
      ? "admin"
      : window.location.pathname.includes("/agenda")
      ? "agenda"
      : window.location.pathname.includes("/dinero")
        ? "dinero"
        : window.location.pathname.includes("/historial")
          ? "historial"
          : "hoy";
    const subtab =
      document.querySelector('[role="tab"][aria-selected="true"][data-ag-tab]')?.dataset.agTab ||
      document.querySelector('[role="tab"][aria-selected="true"][data-din-tab]')?.dataset.dinTab ||
      null;
    const modalBackdrop = document.getElementById("modalBackdrop");
    const modalOpen = modalBackdrop && !modalBackdrop.classList.contains("hidden");
    const modalTitle = modalOpen
      ? document.querySelector("#modalSheet h2, #modalSheet h3")?.textContent?.trim()
      : "";
    return { route, subtab, modalOpen: Boolean(modalOpen), modalTitle };
  }

  function obtenerTourInicial() {
    return role === "admin" && !checklistEnabled
      ? "administracion"
      : "periodo-personalizado";
  }

  function obtenerIndiceChecklist(tourId) {
    const index = CHECKLIST.findIndex((item) => item.tourId === tourId);
    return index >= 0 ? index : null;
  }

  function obtenerTourDisponible(tourId) {
    if (checklistEnabled) return obtenerTour("usuario", tourId) || obtenerTour(role, tourId);
    return obtenerTour(role, tourId);
  }

  function cerrarTour() {
    stepResolutionGeneration += 1;
    cerrarModalActual();
    tourOverlay?.destroy();
    tourOverlay = null;
    activeTour = null;
    activeStepIndex = 0;
    activeStepModal = false;
  }

  function cerrarModalActual() {
    const periodConfigDialog = document.querySelector(
      ".period-config-dialog[open]"
    );
    if (periodConfigDialog) {
      periodConfigDialog.close();
      return;
    }
    const close = document.querySelector("#modalBackdrop [data-close-modal]");
    if (close && !close.disabled) close.click();
  }

  function crearOverlay() {
    tourOverlay = crearTourOverlay({
      root,
      onPrev: () => {
        if (activeStepIndex > 0) {
          const previousStep = activeTour.steps[activeStepIndex - 1];
          if (activeStepModal && !previousStep?.modal) cerrarModalActual();
          activeStepIndex -= 1;
          void mostrarPaso();
        }
      },
      onNext: () => {
        if (activeStepIndex < activeTour.steps.length - 1) {
          const nextStep = activeTour.steps[activeStepIndex + 1];
          if (activeStepModal && !nextStep?.modal) cerrarModalActual();
          activeStepIndex += 1;
          void mostrarPaso();
        } else {
          completarTour();
        }
      },
      onSkip: omitirTour
    });
  }

  async function completarTour() {
    if (!activeTour || completingTour) return;
    completingTour = true;
    try {
      progressStore.completeTour(activeTour.id, activeTour.version);
      cerrarTour();
      if (checklistSequenceIndex === null) return;
      const siguienteIndice = checklistSequenceIndex + 1;
      if (siguienteIndice >= CHECKLIST.length) {
        checklistSequenceIndex = null;
        return;
      }
      checklistSequenceIndex = siguienteIndice;
      const siguienteTourId = CHECKLIST[siguienteIndice]?.tourId;
      if (siguienteTourId) await iniciarTour(siguienteTourId, { force: true });
      else checklistSequenceIndex = null;
    } finally {
      completingTour = false;
    }
  }

  function omitirTour() {
    if (!activeTour) return;
    progressStore.skipTour(activeTour.id, activeTour.version);
    checklistSequenceIndex = null;
    cerrarTour();
  }

  async function mostrarPaso() {
    if (!activeTour || destroyed) return;
    const tour = activeTour;
    const stepIndex = activeStepIndex;
    const generation = ++stepResolutionGeneration;
    const step = tour.steps[stepIndex];
    if (!step) {
      completarTour();
      return;
    }
    tourOverlay?.destroy();
    tourOverlay = null;
    activeStepModal = Boolean(step.modal);
    const target = await resolverObjetivo(step, { navigate, timeout: step.timeout || 9000 });
    if (
      destroyed ||
      activeTour !== tour ||
      activeStepIndex !== stepIndex ||
      generation !== stepResolutionGeneration
    ) return;
    if (!target) {
      if (stepIndex < tour.steps.length - 1) {
        const nextStep = tour.steps[stepIndex + 1];
        if (activeStepModal && !nextStep?.modal) cerrarModalActual();
        activeStepIndex = stepIndex + 1;
        await mostrarPaso();
      } else {
        completarTour();
      }
      return;
    }
    if (activeStepModal && pausedByModal) {
      pausedByModal = false;
      reanudarTour();
    }
    if (!tourOverlay) crearOverlay();
    const nextLabel =
      stepIndex === tour.steps.length - 1 &&
      checklistSequenceIndex !== null &&
      checklistSequenceIndex < CHECKLIST.length - 1
        ? "Siguiente paso"
        : undefined;
    tourOverlay?.render({
      targetElement: target,
      stepData: step,
      stepIndex,
      stepTotal: tour.steps.length,
      routeLabel: step.routeLabel || tour.routeLabel,
      nextLabel
    });
  }

  async function iniciarTour(tourId, { force = false } = {}) {
    if (destroyed) return;
    const tour = obtenerTourDisponible(tourId);
    if (!tour) return;
    const status = progressStore.getTour(tour.id, tour.version).status;
    if (!force && status === "completed") return;
    stepResolutionGeneration += 1;
    if (activeStepModal) cerrarModalActual();
    welcomeDialog?.close();
    welcomeDialog = null;
    progressStore.startTour(tour.id, tour.version);
    activeTour = tour;
    activeStepIndex = 0;
    activeStepModal = false;
    cerrarTourOverlay();
    if (tour.route && !tour.steps[0]?.route && typeof navigate === "function") {
      await navigate(tour.route);
    }
    if (destroyed || activeTour !== tour) return;
    await mostrarPaso();
  }

  function cerrarTourOverlay() {
    tourOverlay?.destroy();
    tourOverlay = null;
  }

  function mostrarBienvenida() {
    if (!welcomeEnabled || !root || !progressStore.shouldShowWelcome()) return;
    welcomeDialog = crearWelcomeDialog({
      root,
      role,
      onStart: () => {
        progressStore.markWelcomeStarted();
        const tourId = obtenerTourInicial();
        checklistSequenceIndex = obtenerIndiceChecklist(tourId);
        iniciarTour(tourId, { force: true });
      },
      onSnooze: () => progressStore.snoozeWelcome(),
      onDismiss: () => progressStore.dismissWelcome()
    });
  }

  function pausarTour() {
    tourOverlay?.setPaused(true);
  }

  function reanudarTour() {
    tourOverlay?.setPaused(false);
  }

  function abrirAyuda() {
    if (helpPanel) {
      helpPanel.close();
      helpPanel = null;
      return;
    }
    if (activeTour) {
      pausedByHelp = true;
      pausarTour();
    }
    helpPanel = crearHelpPanel({
      root,
      role,
      checklistEnabled,
      getState,
      getContext: obtenerContextoActual,
      progressStore,
      onRestartTour: (tourId) => {
        helpPanel?.close();
        helpPanel = null;
        checklistSequenceIndex = null;
        iniciarTour(tourId, { force: true });
      },
      onNavigate: async (route, subtab, actionSelector, tourId) => {
        helpPanel?.close();
        helpPanel = null;
        if (tourId) {
          checklistSequenceIndex = obtenerIndiceChecklist(tourId);
          await iniciarTour(tourId, { force: true });
          return;
        }
        await navigate?.(route, subtab);
        if (actionSelector) {
          const action = await esperarElemento(actionSelector, { timeout: 9000, enabled: true });
          action?.click();
        }
      },
      onClose: () => {
        helpPanel = null;
        helpButton?.setAttribute("aria-expanded", "false");
        if (pausedByHelp) {
          pausedByHelp = false;
          reanudarTour();
        }
      }
    });
    helpButton?.setAttribute("aria-expanded", "true");
  }

  function observarModal() {
    const modal = document.getElementById("modalBackdrop");
    if (!modal || typeof MutationObserver !== "function") return;
    const actualizarUbicacionAyuda = (abierto) => {
      if (!helpButton) return;
      if (helpButtonHome) {
        if (abierto) return;
        const { parent, nextSibling } = helpButtonHome;
        helpButton.classList.remove("onboarding-floating-help-button");
        parent.insertBefore(
          helpButton,
          nextSibling?.parentNode === parent ? nextSibling : null
        );
        helpButtonHome = null;
        return;
      }
      if (helpButton.classList.contains("onboarding-floating-help-button")) return;
      if (abierto && !helpButtonHome && helpButton.parentNode) {
        helpButtonHome = {
          parent: helpButton.parentNode,
          nextSibling: helpButton.nextSibling
        };
        helpButton.classList.add("onboarding-floating-help-button");
        document.body.append(helpButton);
      }
    };
    modalObserver = new MutationObserver(() => {
      const abierto = !modal.classList.contains("hidden");
      actualizarUbicacionAyuda(abierto);
      if (abierto && activeTour && !pausedByModal) {
        if (!activeStepModal) {
          pausedByModal = true;
          pausarTour();
        }
      } else if (!abierto && pausedByModal) {
        pausedByModal = false;
        reanudarTour();
      }
    });
    modalObserver.observe(modal, { attributes: true, attributeFilter: ["class"] });
    actualizarUbicacionAyuda(!modal.classList.contains("hidden"));
  }

  async function init() {
    if (destroyed || !root) return;
    const helpButtonId = role === "admin" ? "adminHelpButton" : "btnHeaderHelp";
    if (!helpButton?.isConnected) {
      helpButton = document.getElementById(helpButtonId);
      if (!helpButton) {
        helpButton = document.createElement("button");
        helpButton.id = helpButtonId;
        helpButton.type = "button";
        helpButton.className = "onboarding-floating-help-button onboarding-help-button";
        helpButton.dataset.tourTarget = "help";
        helpButton.setAttribute("aria-label", "Abrir ayuda");
        helpButton.innerHTML =
          '<svg class="onboarding-help-icon-desktop" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.4 2.4 0 0 1 4.6 1c0 1.8-2.3 2-2.3 3.8"/><path d="M12 17h.01"/></svg><svg class="onboarding-help-icon-mobile" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 8.5C7 5.46 9.24 3 12 3s5 2.46 5 5.5c0 2.4-1.5 3.5-3.3 4.7-1.1.7-1.7 1.5-1.7 2.8"/><path d="M12 20h.01"/></svg><span>Ayuda</span>';
        root.append(helpButton);
        createdHelpButton = helpButton;
      }
    }
    helpButton.dataset.tourTarget ||= "help";
    helpButton.setAttribute("aria-haspopup", "dialog");
    helpButton.setAttribute("aria-controls", "onboardingHelpPanel");
    helpButton.setAttribute("aria-expanded", "false");
    helpButton.setAttribute("title", "Guías paso a paso y preguntas frecuentes");
    await progressStore.load();
    if (destroyed) return;
    if (helpButton) {
      helpButton.classList.add("is-ready");
      helpButton.disabled = false;
      helpButton.removeAttribute("aria-hidden");
      helpButton.tabIndex = 0;
    }
    helpButton?.addEventListener("click", abrirAyuda);
    observarModal();
    mostrarBienvenida();
  }

  return {
    init,
    startTour: (tourId, options) => {
      checklistSequenceIndex = null;
      return iniciarTour(tourId, options);
    },
    pause: pausarTour,
    resume: reanudarTour,
    skipTour: omitirTour,
    restartTour: (tourId) => {
      checklistSequenceIndex = null;
      return iniciarTour(tourId, { force: true });
    },
    openHelp: abrirAyuda,
    getTourStatus: (tourId) => {
      const tour = obtenerTourDisponible(tourId);
      return tour ? progressStore.getTour(tour.id, tour.version).status : "pending";
    },
    getTours: () => obtenerTours(checklistEnabled ? "usuario" : role),
    getProgress: () => progressStore.getProgress(),
    resetProgress: () => progressStore.reset(),
    dismissGuide: (guideId) => progressStore.dismissGuide(guideId),
    isGuideDismissed: (guideId) => progressStore.isGuideDismissed(guideId),
    destroy() {
      destroyed = true;
      modalObserver?.disconnect();
      if (helpButtonHome) {
        const { parent, nextSibling } = helpButtonHome;
        helpButton?.classList.remove("onboarding-floating-help-button");
        parent.insertBefore(
          helpButton,
          nextSibling?.parentNode === parent ? nextSibling : null
        );
        helpButtonHome = null;
      }
      welcomeDialog?.close();
      helpPanel?.close();
      cerrarTour();
      helpButton?.removeEventListener("click", abrirAyuda);
      createdHelpButton?.remove();
      createdHelpButton = null;
    }
  };
}
