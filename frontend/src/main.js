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
  iniciarCambioCuentaGoogle
} from "./core/api.js";
import { formatearHoySubtitle } from "./core/formatters.js";
import { crearRouter } from "./core/router.js";
import { crearAlmacen, establecerPredeterminadoAlmacen } from "./core/store.js";
import { avanzarPeriodoCerradoSeleccionado } from "./core/financial-periods.js";
import { cargarTemplates, escapeHtml } from "./core/templates.js";
import { inicializarTema, toggleTema } from "./core/theme.js";
import { mostrarToast } from "./ui/toast.js";
import { abrirPanel } from "./ui/modal.js";

let canalSesionPestana = null;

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

function anunciarPestanaActiva(idPestana, elementosAuth) {
  if (typeof BroadcastChannel !== "function") return;
  canalSesionPestana?.close();
  canalSesionPestana = new BroadcastChannel("fisioclara-session");
  canalSesionPestana.addEventListener("message", (evento) => {
    if (evento.data?.type !== "active-tab" || evento.data.tabId === idPestana) return;
    establecerTokenCsrf(null);
    elementosAuth.applicationRoot?.classList.add("hidden");
    elementosAuth.authGate?.classList.remove("hidden");
    if (elementosAuth.loginMessage) {
      elementosAuth.loginMessage.textContent =
        "La sesión se trasladó a otra pestaña. Inicia sesión aquí de nuevo si quieres continuar en esta.";
    }
  });
  canalSesionPestana.postMessage({ type: "active-tab", tabId: idPestana });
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
  pill.className = `sync-pill sync-pill-${estado}`;
  pill.title = mensaje;
  pill.setAttribute("aria-label", mensaje);
  if (etiqueta) etiqueta.textContent = cortoLabels[estado] || "Local";
}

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
  if (googleLoginButton) {
    const loginUrl = new URL("/api/auth/google", window.location.origin);
    loginUrl.searchParams.set("returnTo", window.location.pathname);
    loginUrl.searchParams.set("tabId", idPestana);
    googleLoginButton.href = `${loginUrl.pathname}${loginUrl.search}`;
  }
  const authErrors = {
    denied: "Esta cuenta de Google no está autorizada para acceder a FisioClara.",
    cancelled: "Cancelaste el inicio de sesión con Google.",
    "account-changed": "La cuenta autorizada se cambió y verificó correctamente.",
    "same-account": "Seleccionaste la cuenta que ya estaba autorizada.",
    "email-mismatch": "Verificaste una cuenta diferente a la que indicaste en FisioClara.",
    "change-expired": "La sesión para cambiar la cuenta venció. Inténtalo de nuevo.",
    error: "No se pudo completar el inicio de sesión. Inténtalo de nuevo."
  };
  const authError = new URLSearchParams(window.location.search).get("auth");
  if (authError && authErrors[authError] && loginMessage) {
    loginMessage.textContent = authErrors[authError];
    window.history.replaceState(null, "", window.location.pathname);
  }

  try {
    const respuesta = await fetch("./api/auth/session", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "X-Fisioclara-Tab-ID": idPestana }
    });
    const sesion = await respuesta.json();
    if (!respuesta.ok) throw new Error(sesion.error || "No se pudo verificar la sesión.");
    if (!sesion.authenticated) {
      authGate?.classList.remove("hidden");
      if (!sesion.configured) {
        googleLoginButton?.classList.add("hidden");
        if (loginSetupMessage) {
          loginSetupMessage.textContent =
            "El acceso con Google aún no está configurado en el servidor. Configura las credenciales OAuth y el correo autorizado para habilitar el inicio de sesión.";
          loginSetupMessage.classList.remove("hidden");
        }
      }
      return;
    }
    establecerTokenCsrf(sesion.csrfToken);
    authGate?.classList.add("hidden");
    applicationRoot?.classList.remove("hidden");
    anunciarPestanaActiva(idPestana, { authGate, applicationRoot, loginMessage });
    if (authError && authErrors[authError]) mostrarToast(authErrors[authError]);
    const changeAccountButton = document.getElementById("btnChangeGoogleAccount");
    if (sesion.email) {
      changeAccountButton?.classList.remove("hidden");
      if (changeAccountButton) {
        changeAccountButton.title = `Cuenta actual: ${sesion.email}. Verifica otra cuenta Google para cambiarla.`;
      }
    }
    changeAccountButton?.addEventListener("click", async () => {
      abrirPanel(`
        <div class="modal-head">
          <div class="account-settings-heading">
            <span class="account-settings-heading-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="8" r="3.5"></circle>
                <path d="M5.5 19c.8-3.2 3-5 6.5-5s5.7 1.8 6.5 5"></path>
              </svg>
            </span>
            <div>
              <h3 id="accountSettingsTitle">Acceso a la aplicación</h3>
              <p>Administra la cuenta Google autorizada</p>
            </div>
          </div>
          <button type="button" class="modal-close" data-close-modal aria-label="Cerrar">×</button>
        </div>
        <form id="accountSettingsForm" class="account-settings-form">
          <section class="account-current-card">
            <div class="account-current-icon" aria-hidden="true">G</div>
            <div class="account-current-copy">
              <span>Cuenta actual</span>
              <strong id="currentAuthorizedEmail">${escapeHtml(sesion.email || "")}</strong>
            </div>
            <span class="account-status">
              <span aria-hidden="true"></span>
              Activa
            </span>
          </section>

          <div class="account-settings-divider"></div>

          <div class="field-group">
            <label class="field-label" for="authorizedGoogleEmail">Nueva cuenta autorizada</label>
            <input id="authorizedGoogleEmail" name="email" type="email"
              class="input-box" autocomplete="email" autocapitalize="none"
              spellcheck="false" placeholder="nombre@gmail.com" required>
            <p class="field-help">Introduce el correo exacto que quieres autorizar.</p>
          </div>

          <div class="account-verification-note">
            <span class="account-verification-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M12 3l7 3v5c0 4.6-2.8 8.2-7 10-4.2-1.8-7-5.4-7-10V6l7-3z"></path>
                <path d="M9 12l2 2 4-4"></path>
              </svg>
            </span>
            <p>
              <strong>Verificación segura</strong>
              Te enviaremos a Google para confirmar que eres dueño de esa cuenta.
            </p>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-sm btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn-sm btn-primary" id="btnSaveAuthorizedAccount">
              <span>Verificar y cambiar</span>
            </button>
          </div>
        </form>
      `, (panel, cerrarPanel) => {
        const form = panel.querySelector("#accountSettingsForm");
        form?.addEventListener("submit", async (event) => {
          event.preventDefault();
          const submitButton = panel.querySelector("#btnSaveAuthorizedAccount");
          const submitLabel = submitButton.querySelector("span");
          submitButton.disabled = true;
          submitButton.classList.add("is-loading");
          submitLabel.textContent = "Verificando...";
          try {
            const email = panel.querySelector("#authorizedGoogleEmail").value;
            const respuesta = await iniciarCambioCuentaGoogle(email);
            const destino = new URL(respuesta.authorizationUrl);
            if (destino.protocol !== "https:" || destino.hostname !== "accounts.google.com") {
              throw new Error("Google devolvió una dirección de autorización no válida.");
            }
            cerrarPanel();
            window.location.assign(destino.toString());
          } catch (error) {
            submitButton.disabled = false;
            submitButton.classList.remove("is-loading");
            submitLabel.textContent = "Verificar y cambiar";
            mostrarToast(error.message || "No se pudo iniciar el cambio de cuenta.");
          }
        });
      });
    });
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

  const almacen = crearAlmacen({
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
    if (avanzarPeriodoCerradoSeleccionado(estado)) {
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
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", bootstrapAplicacion);
}
