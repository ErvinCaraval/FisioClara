import { MONEY_PESTANA_LABELS, NAV_TABS } from "./config/constants.js";
import { crearAgendaControlador } from "./controllers/agenda.js";
import { crearModalActions } from "./controllers/modals/index.js";
import { crearMoneyControlador } from "./controllers/money.js";
import { crearHistorialControlador } from "./controllers/history.js";
import { crearResumenControlador } from "./controllers/summary.js";
import { vincularPestanaTecladoNavegacion, inicializarCarouselGlobalArrastrar } from "./core/dom.js";
import {
  cerrarSesion,
  establecerIdPestana,
  establecerTokenCsrf,
  procesarColaGoogleCalendar
} from "./core/api.js";
import { formatearHoySubtitle } from "./core/formatters.js";
import { crearRouter } from "./core/router.js";
import { crearAlmacen, establecerPredeterminadoAlmacen } from "./core/store.js";
import { avanzarPeriodoCerradoSeleccionado } from "./core/financial-periods.js";
import { cargarTemplates } from "./core/templates.js";
import { inicializarTema, toggleTema } from "./core/theme.js";
import { registrarSesionPestana } from "./core/session-tabs.js";
import { mostrarToast } from "./ui/toast.js";
import { abrirIntegracionGoogleCalendar } from "./controllers/google-calendar.js";

let cerrarCanalSesionPestana = null;

function registrarServicioWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  if (
    window.location.protocol !== "https:" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
  ) {
    return;
  }
  navigator.serviceWorker.register("./sw.js").catch((error) => {
    console.warn("No se pudo registrar el Service Worker:", error);
  });
}

function setupGlobalErrorLimite() {
  window.addEventListener("error", (evento) => {
    console.error("Error inesperado en la aplicación:", evento.error || evento.message);
  });
  window.addEventListener("unhandledrejection", (evento) => {
    console.error("Promesa rechazada sin manejar:", evento.reason);
  });
}

function inicializarDisclosuresResponsivos(root) {
  const breakpoint = window.matchMedia("(max-width: 767px)");
  const ajustar = (detalle) => {
    detalle.open = !breakpoint.matches;
  };
  const ajustarSubarbol = (nodo) => {
    if (!(nodo instanceof Element)) return;
    if (nodo.matches("details[data-mobile-disclosure]")) ajustar(nodo);
    nodo.querySelectorAll("details[data-mobile-disclosure]").forEach(ajustar);
  };
  const observer = new MutationObserver((cambios) => {
    cambios.forEach((cambio) => cambio.addedNodes.forEach(ajustarSubarbol));
  });
  ajustarSubarbol(root);
  observer.observe(root, { childList: true, subtree: true });
  breakpoint.addEventListener("change", () => ajustarSubarbol(root));
}

function obtenerIdPestana() {
  const clave = "fisioclara-tab-id";
  const patron = /^[A-Za-z0-9_-]{32,64}$/;
  let id = window.sessionStorage.getItem(clave);
  if (typeof id !== "string" || !patron.test(id)) {
    if (typeof window.crypto?.randomUUID !== "function") {
      throw new Error("Este navegador no permite crear una sesión segura para la pestaña.");
    }
    id = window.crypto.randomUUID().replaceAll("-", "");
    window.sessionStorage.setItem(clave, id);
  }
  return id;
}

function anunciarPestanaActiva(idPestana, userId, elementosAuth) {
  cerrarCanalSesionPestana?.();
  cerrarCanalSesionPestana = registrarSesionPestana({
    tabId: idPestana,
    userId,
    onSessionReplaced: () => {
      establecerTokenCsrf(null);
      elementosAuth.applicationRoot?.classList.add("hidden");
      elementosAuth.authGate?.classList.remove("hidden");
      if (elementosAuth.headerUserName) {
        elementosAuth.headerUserName.textContent = "";
        elementosAuth.headerUserName.classList.add("hidden");
      }
      if (elementosAuth.loginMessage) {
        elementosAuth.loginMessage.textContent =
          "La sesión se trasladó a otra pestaña. Inicia sesión aquí de nuevo si quieres continuar en esta.";
      }
    }
  });
}

function actualizarSincronizacionInsignia({ status: estado, message: mensaje }) {
  const pill = document.getElementById("btnHeaderSync");
  if (!pill) return;
  const etiqueta = pill.querySelector(".sync-label");
  const cortoLabels = {
    local: "Local",
    syncing: "Guardando...",
    synced: "En línea",
    offline: "Sin red",
    error: "Reintentar"
  };
  const etiquetaVisible = cortoLabels[estado] || "Local";
  pill.className = `sync-pill sync-pill-${estado}`;
  pill.title = mensaje;
  pill.setAttribute("aria-label", `${etiquetaVisible} · ${mensaje}`);
  if (etiqueta) etiqueta.textContent = etiquetaVisible;
}

/**
 * Inicializa la aplicación principal: verifica sesión Google/CSRF, carga plantillas, sincroniza el almacén y monta el router.
 * @returns {Promise<void>} Promesa resuelta tras completar o abortar el arranque inicial.
 */
export async function bootstrapAplicacion() {
  setupGlobalErrorLimite();

  const authGate = document.getElementById("authGate");
  const loginMessage = document.getElementById("loginMessage");
  const loginSetupMessage = document.getElementById("loginSetupMessage");
  const googleLoginButton = document.getElementById("googleLoginButton");
  const applicationRoot = document.getElementById("applicationRoot");
  let idPestana;
  try {
    idPestana = obtenerIdPestana();
    establecerIdPestana(idPestana);
  } catch (error) {
    if (loginMessage) {
      loginMessage.textContent = error.message || "No se pudo identificar esta pestaña de forma segura.";
    }
    authGate?.classList.remove("hidden");
    applicationRoot?.classList.add("hidden");
    return;
  }
  const loginUrl = new URL("/api/auth/google", window.location.origin);
  const rutaRetorno = window.location.pathname === "/" ? "/resumen" : window.location.pathname;
  loginUrl.searchParams.set("returnTo", rutaRetorno);
  loginUrl.searchParams.set("tabId", idPestana);
  if (googleLoginButton) {
    googleLoginButton.href = `${loginUrl.pathname}${loginUrl.search}`;
  }
  const authErrors = {
    denied: "Google no pudo verificar la identidad o el correo de esta cuenta.",
    cancelled: "Cancelaste el inicio de sesión con Google.",
    pending: "Tu cuenta está pendiente de aprobación. Podrás acceder cuando un administrador la active.",
    blocked: "Esta cuenta está bloqueada. Contacta con el administrador de FisioClara.",
    error: "No se pudo completar el inicio de sesión. Inténtalo de nuevo."
  };
  const authError = new URLSearchParams(window.location.search).get("auth");
  const calendarResult = new URLSearchParams(window.location.search).get("calendar");
  if (authError && authErrors[authError] && loginMessage) {
    loginMessage.textContent = authErrors[authError];
    window.history.replaceState(null, "", window.location.pathname);
  }

  let sesion;
  try {
    const respuesta = await fetch("./api/auth/session", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "X-Fisioclara-Tab-ID": idPestana }
    });
    sesion = await respuesta.json();
    if (!respuesta.ok) throw new Error(sesion.error || "No se pudo verificar la sesión.");
    if (!sesion.authenticated) {
      authGate?.classList.remove("hidden");
      if (!sesion.configured) {
        googleLoginButton?.classList.add("hidden");
        if (loginSetupMessage) {
          loginSetupMessage.textContent =
            "El acceso con Google aún no está configurado en el servidor. Configura las credenciales OAuth para habilitar el inicio de sesión.";
          loginSetupMessage.classList.remove("hidden");
        }
      }
      return;
    }
    if (sesion.configured && (!Number.isSafeInteger(sesion.userId) || sesion.userId < 1)) {
      throw new Error("La sesión no contiene una identidad de usuario válida.");
    }
    establecerTokenCsrf(sesion.csrfToken);
    const headerUserName = document.getElementById("headerUserName");
    const nombreUsuario = typeof sesion.name === "string" ? sesion.name.trim() : "";
    if (headerUserName && nombreUsuario) {
      headerUserName.textContent = nombreUsuario;
      headerUserName.title = nombreUsuario;
      headerUserName.setAttribute("aria-label", `Cuenta activa: ${nombreUsuario}`);
      headerUserName.classList.remove("hidden");
    }
    authGate?.classList.add("hidden");
    applicationRoot?.classList.remove("hidden");
    anunciarPestanaActiva(idPestana, sesion.userId, {
      authGate,
      applicationRoot,
      headerUserName,
      loginMessage
    });
    if (authError && authErrors[authError]) mostrarToast(authErrors[authError]);
    const logoutButton = document.getElementById("btnLogout");
    logoutButton?.addEventListener("click", async () => {
      logoutButton.disabled = true;
      try {
        await cerrarSesion();
        window.location.replace("/");
      } catch (error) {
        logoutButton.disabled = false;
        mostrarToast(error.message || "No se pudo cerrar la sesión.");
      }
    });
  } catch (error) {
    if (loginMessage) loginMessage.textContent = error.message || "No se pudo verificar tu sesión.";
    authGate?.classList.remove("hidden");
    return;
  }

  try {
    await cargarTemplates();
  } catch (error) {
    console.error("No se pudieron cargar las plantillas HTML.", error);
    const main = document.getElementById("appMain");
    if (main) {
      main.textContent =
        "No se pudieron cargar las plantillas de la aplicación. Recarga la página o revisa que los archivos estén disponibles.";
    }
    return;
  }

  const main = document.getElementById("appMain");
  if (main) inicializarDisclosuresResponsivos(main);

  const almacen = crearAlmacen({
    userId: sesion.userId,
    onError: (mensaje) => mostrarToast(mensaje)
  });
  establecerPredeterminadoAlmacen(almacen);

  let actualAtrasManejador = null;
  let controllers = null;
  let router = null;
  let representarGeneration = 0;

  function representar() {
    const generation = ++representarGeneration;
    const esActualRepresentar = () => generation === representarGeneration;
    const estado = almacen.getState();
    if (avanzarPeriodoCerradoSeleccionado(estado, { advance: false })) {
      almacen.saveState({ notify: false });
    }
    const actualPestana = router.getCurrentTab();
    const main = document.getElementById("appMain");
    const tituloEl = document.getElementById("headerTitle");
    const subEl = document.getElementById("headerSubtitle");
    const atrasBtn = document.getElementById("btnHeaderBack");

    let encabezadoMeta = {
      title: NAV_TABS[actualPestana] || "Resumen general",
      subtitle: formatearHoySubtitle(estado.meta.hoyISO),
      canGoBack: false
    };

    if (actualPestana === "agenda") {
      encabezadoMeta = controllers.agenda.getHeaderMeta();
    } else if (actualPestana === "dinero") {
      encabezadoMeta.subtitle = `Dinero · ${MONEY_PESTANA_LABELS[controllers.money.getSubTab()] || ""}`;
    } else if (actualPestana === "historial") {
      encabezadoMeta.subtitle = "Períodos financieros cerrados";
    }

    if (tituloEl) tituloEl.textContent = encabezadoMeta.title;
    if (subEl) subEl.textContent = encabezadoMeta.subtitle;
    actualAtrasManejador = encabezadoMeta.canGoBack ? encabezadoMeta.onBack : null;
    if (atrasBtn) atrasBtn.classList.toggle("hidden", !encabezadoMeta.canGoBack);

    document.querySelectorAll(".nav-item").forEach((b) => {
      const activo = b.getAttribute("data-tab") === actualPestana;
      b.classList.toggle("active", activo);
      if (activo) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });

    const controladorClave = {
      hoy: "summary",
      agenda: "agenda",
      dinero: "money",
      historial: "history"
    }[actualPestana];
    const enfocadoPestana = document.activeElement instanceof HTMLElement
      ? document.activeElement.closest('[role="tab"]')
      : null;
    const enfocadoPestanaListaEtiqueta = enfocadoPestana?.closest('[role="tablist"]')?.getAttribute("aria-label");
    const enfocadoPestanaEtiqueta = enfocadoPestana?.textContent?.trim();
    main.setAttribute("aria-busy", "true");
    if (main.childElementCount === 0) {
      const cargando = document.createElement("div");
      const indicator = document.createElement("span");
      const etiqueta = document.createElement("span");
      cargando.className = "loading-state";
      cargando.setAttribute("role", "status");
      indicator.className = "loading-state-indicator";
      indicator.setAttribute("aria-hidden", "true");
      etiqueta.textContent = "Cargando tus datos…";
      cargando.append(indicator, etiqueta);
      main.append(cargando);
    }
    Promise.resolve(controllers[controladorClave]?.render(main, estado, esActualRepresentar))
      .then(() => {
        if (!esActualRepresentar()) return;
        main.removeAttribute("aria-busy");
        if (!enfocadoPestanaListaEtiqueta || !enfocadoPestanaEtiqueta) return;
        const tablist = [...main.querySelectorAll('[role="tablist"]')].find(
          (elemento) => elemento.getAttribute("aria-label") === enfocadoPestanaListaEtiqueta
        );
        const actualizadoPestana = [...(tablist?.querySelectorAll('[role="tab"]') || [])].find(
          (elemento) => elemento.textContent?.trim() === enfocadoPestanaEtiqueta
        );
        actualizadoPestana?.focus({ preventScroll: true });
      })
      .catch((error) => {
        console.error("No se pudo completar el render de la vista.", error);
        if (!esActualRepresentar()) return;
        main.removeAttribute("aria-busy");
        const errorEstado = document.createElement("section");
        errorEstado.className = "view-error";
        errorEstado.setAttribute("role", "alert");
        const mensaje = document.createElement("p");
        mensaje.textContent = "No pudimos cargar esta sección. Comprueba tu conexión e inténtalo de nuevo.";
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "btn-sm btn-primary";
        retry.textContent = "Reintentar";
        retry.addEventListener("click", representar);
        errorEstado.append(mensaje, retry);
        main.replaceChildren(errorEstado);
      });
  }

  const modals = crearModalActions({ onRender: representar });

  router = crearRouter({
    onNavigate: ({ tab: pestana, sub }) => {
      if (pestana === "dinero" && sub) controllers.money.setSubTab(sub);
      if (pestana === "agenda" && sub) controllers.agenda.setAgendaTab(sub);
      const main = document.getElementById("appMain");
      if (main) main.scrollTop = 0;
      representar();
    }
  });
  if (import.meta.env.MODE === "test") {
    window.__FISIOCLARA_ROUTER__ = router;
  }

  const moneyControlador = crearMoneyControlador({ store: almacen, modals, onRender: representar });
  const agendaControlador = crearAgendaControlador({ store: almacen, modals, onRender: representar });
  const resumenControlador = crearResumenControlador({
    store: almacen,
    modals,
    navigate: router.navigate,
    onRender: representar
  });
  const historialControlador = crearHistorialControlador();

  controllers = {
    summary: resumenControlador,
    agenda: agendaControlador,
    money: moneyControlador,
    history: historialControlador
  };
  if (import.meta.env.MODE === "test") {
    window.__FISIOCLARA_MONEY_CONTROLLER__ = controllers.money;
    window.__FISIOCLARA_RENDER__ = representar;
  }

  almacen.subscribe(() => representar());
  almacen.subscribeSync(actualizarSincronizacionInsignia);

  inicializarTema();
  inicializarCarouselGlobalArrastrar();
  vincularPestanaTecladoNavegacion(document);

  document.querySelectorAll(".nav-item").forEach((link) => {
    link.addEventListener("click", (evento) => {
      if (
        evento.button !== 0 ||
        evento.metaKey ||
        evento.ctrlKey ||
        evento.shiftKey ||
        evento.altKey
      ) {
        return;
      }
      evento.preventDefault();
      router.navigate(link.getAttribute("data-tab"));
    });
  });

  document.getElementById("btnHeaderBack")?.addEventListener("click", () => {
    if (actualAtrasManejador) {
      const fn = actualAtrasManejador;
      actualAtrasManejador = null;
      fn();
    }
  });

  document.getElementById("btnHeaderSync")?.addEventListener("click", () => {
    const informacion = almacen.getSyncInfo();
    if (!informacion.backendEnabled) {
      void almacen.initRemoteSync().then((conectado) => {
        mostrarToast(conectado ? "Conectado con la base de datos" : "Trabajando en modo local (sin servidor)");
      });
    } else if (informacion.status === "offline" || informacion.status === "error") {
      void almacen.retrySync();
    } else {
      mostrarToast(informacion.message);
    }
  });

  document.getElementById("btnHeaderTheme")?.addEventListener("click", () => toggleTema(mostrarToast));
  document.getElementById("btnHeaderCalendar")?.addEventListener("click", abrirIntegracionGoogleCalendar);
  document.getElementById("btnHeaderBackup")?.addEventListener("click", () => modals.openBackupModal());

  window.addEventListener("online", () => {
    const informacion = almacen.getSyncInfo();
    if (informacion.backendEnabled) void almacen.retrySync();
  });

  representar();

  const persistenciaError = almacen.getPersistenceError();
  if (persistenciaError) mostrarToast(persistenciaError.message);

  registrarServicioWorker();
  void almacen.initRemoteSync();

  const calendarMessages = {
    connected: "Google Calendar se conectó correctamente.",
    cancelled: "Cancelaste la conexión con Google Calendar.",
    error: "No se pudo conectar Google Calendar. Revisa la configuración e inténtalo de nuevo."
  };
  if (calendarResult && calendarMessages[calendarResult]) {
    window.history.replaceState(null, "", window.location.pathname);
    mostrarToast(calendarMessages[calendarResult]);
    if (calendarResult === "connected") {
      void procesarColaGoogleCalendar().catch((error) => {
        console.warn("Las citas quedaron en la cola de sincronización de Google Calendar:", error);
        mostrarToast("La conexión está activa, pero no se pudo completar la sincronización ahora.");
      });
    }
  }

  if (window.__FISIOCLARA_DISABLE_AUTO_ONBOARDING__ !== true) {
    const onboardingIsSynced = Boolean(sesion.configured);
    void import("./onboarding/index.js")
      .then(({ iniciarOnboarding }) =>
        iniciarOnboarding({
          root: document.getElementById("onboardingRoot"),
          userId: onboardingIsSynced ? sesion.userId : "local",
          role: sesion.role || "user",
          checklistEnabled: true,
          welcomeEnabled: onboardingIsSynced,
          remoteSyncEnabled: onboardingIsSynced,
          navigate: router.navigate,
          getState: () => almacen.getState()
        })
      )
      .catch((error) => {
        console.warn("No se pudo iniciar el onboarding.", error);
      });
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", bootstrapAplicacion);
}
