import {
  actualizarEstadoUsuarioAdmin,
  cerrarSesion,
  eliminarUsuarioAdmin,
  establecerIdPestana,
  establecerTokenCsrf,
  obtenerHistorialFinancieroUsuarioAdmin,
  obtenerUsuariosAdmin
} from "./core/api.js";
import { escapeHtml } from "./core/templates.js";
import { crearHistorialControlador } from "./controllers/history.js";

const ID_PESTANA_CLAVE = "fisioclara-tab-id";
const ID_PESTANA_PATTERN = /^[A-Za-z0-9_-]{32,64}$/;
const ETIQUETAS_ESTADO = { pendiente: "Pendiente", activo: "Activo", bloqueado: "Suspendido" };
const ETIQUETAS_ROL = { admin: "Administrador", usuario: "Usuario" };

let usuarios = [];
let userIdSeleccionado = null;
let solicitudSeleccion = 0;
let canalSesion = null;
const historialSoloLectura = crearHistorialControlador({ store: {}, readOnly: true });

export function representarHistorialUsuario(estado) {
  const contenedor = { innerHTML: "" };
  historialSoloLectura.render(contenedor, estado);
  return contenedor.innerHTML;
}

function obtenerIdPestana() {
  let id = window.sessionStorage.getItem(ID_PESTANA_CLAVE);
  if (typeof id !== "string" || !ID_PESTANA_PATTERN.test(id)) {
    if (typeof window.crypto?.randomUUID !== "function") {
      throw new Error("Este navegador no permite crear una sesión segura para la pestaña.");
    }
    id = window.crypto.randomUUID().replaceAll("-", "");
    window.sessionStorage.setItem(ID_PESTANA_CLAVE, id);
  }
  return id;
}

function mostrarToast(mensaje) {
  const toast = document.getElementById("adminToast");
  if (!toast) return;
  toast.textContent = mensaje;
  toast.classList.remove("hidden");
  window.clearTimeout(mostrarToast.temporizador);
  mostrarToast.temporizador = window.setTimeout(() => toast.classList.add("hidden"), 3500);
}

export function etiquetasAccion(status, isSelf, userId, role) {
  const controlAcceso = isSelf
    ? '<span class="admin-self-label">Tu cuenta</span>'
    : status === "pendiente"
      ? `<button type="button" class="btn-sm btn-primary btn-compact" data-admin-status="activo" data-admin-user-id="${userId}">Permitir acceso</button>
         <button type="button" class="btn-sm btn-danger-soft btn-compact" data-admin-status="bloqueado" data-admin-user-id="${userId}">Suspender</button>`
      : status === "activo"
        ? `<button type="button" class="btn-sm btn-danger-soft btn-compact" data-admin-status="bloqueado" data-admin-user-id="${userId}">Suspender</button>`
        : status === "bloqueado"
          ? `<button type="button" class="btn-sm btn-primary btn-compact" data-admin-status="activo" data-admin-user-id="${userId}">Permitir acceso</button>`
          : "";
  const controlEliminacion = !isSelf && role === "usuario"
    ? `<button type="button" class="btn-sm btn-danger-soft btn-compact" data-admin-delete data-admin-user-id="${userId}">Eliminar cuenta</button>`
    : "";
  return `${controlAcceso}${controlEliminacion}`;
}

function representarListaUsuarios(lista, usuarioActualId) {
  const filtro = document.getElementById("adminUserSearch")?.value.trim().toLocaleLowerCase("es-CO") || "";
  const filtrados = lista.filter((usuario) =>
    `${usuario.name} ${usuario.email}`.toLocaleLowerCase("es-CO").includes(filtro)
  );
  const cantidad = document.getElementById("adminUsersCount");
  if (cantidad) {
    const pendientes = lista.filter((usuario) => usuario.status === "pendiente").length;
    cantidad.textContent = `${lista.length} cuentas · ${pendientes} pendientes`;
  }
  const contenedor = document.getElementById("adminUserList");
  if (!contenedor) return;
  if (filtrados.length === 0) {
    contenedor.innerHTML = `<p class="admin-muted">${lista.length ? "No hay coincidencias." : "Aún no hay cuentas registradas."}</p>`;
    return;
  }
  contenedor.innerHTML = `
    <div class="admin-user-cards">
      ${filtrados.map((usuario) => `
        <article class="admin-user-card ${usuario.id === userIdSeleccionado ? "is-selected" : ""}">
          <div class="admin-user-card-heading">
            <button type="button" class="admin-user-select" data-admin-select="${usuario.id}" aria-current="${usuario.id === userIdSeleccionado ? "true" : "false"}">
              <span class="admin-user-name">${escapeHtml(usuario.name)}</span>
              <span class="admin-user-email">${escapeHtml(usuario.email)}</span>
            </button>
            <span class="admin-status admin-status-${escapeHtml(usuario.status)}">${escapeHtml(ETIQUETAS_ESTADO[usuario.status] || "Desconocido")}</span>
          </div>
          <div class="admin-user-card-footer">
            <span class="admin-role">${escapeHtml(ETIQUETAS_ROL[usuario.role] || "Usuario")}</span>
            <div class="admin-user-actions">${etiquetasAccion(
              usuario.status,
              usuario.id === usuarioActualId,
              usuario.id,
              usuario.role
            )}</div>
          </div>
        </article>
      `).join("")}
    </div>`;
}

async function seleccionarUsuario(userId, usuarioActualId) {
  userIdSeleccionado = userId;
  const solicitudActual = ++solicitudSeleccion;
  representarListaUsuarios(usuarios, usuarioActualId);
  const detalle = document.getElementById("adminUserDetail");
  if (!detalle) return;
  detalle.innerHTML = '<p class="admin-muted" role="status">Cargando historial financiero…</p>';
  try {
    const resultado = await obtenerHistorialFinancieroUsuarioAdmin(userId);
    if (solicitudActual !== solicitudSeleccion) return;
    if (!resultado.hasData) {
      detalle.innerHTML = '<p class="admin-muted">El historial estará disponible cuando la cuenta tenga acceso activo.</p>';
      return;
    }
    detalle.innerHTML = `
      <section class="admin-history-section" aria-label="Historial financiero">
        ${representarHistorialUsuario(resultado.state)}
      </section>`;
  } catch (error) {
    if (solicitudActual !== solicitudSeleccion) return;
    detalle.innerHTML = `<p class="admin-error" role="alert">${escapeHtml(error.message || "No se pudo cargar el historial financiero.")}</p>`;
  }
}

async function cargarUsuarios(usuarioActualId) {
  const contenedor = document.getElementById("adminUserList");
  if (contenedor) contenedor.innerHTML = '<p class="admin-muted" role="status">Cargando usuarios…</p>';
  try {
    const respuesta = await obtenerUsuariosAdmin();
    usuarios = respuesta.users || [];
    representarListaUsuarios(usuarios, usuarioActualId);
  } catch (error) {
    if (contenedor) {
      contenedor.innerHTML = `<p class="admin-error" role="alert">${escapeHtml(error.message || "No se pudieron cargar los usuarios.")}</p>`;
    }
  }
}

function enlazarPanel(usuarioActualId) {
  const userList = document.getElementById("adminUserList");
  userList?.addEventListener("click", async (evento) => {
    const seleccionar = evento.target.closest("[data-admin-select]");
    if (seleccionar) {
      await seleccionarUsuario(Number(seleccionar.dataset.adminSelect), usuarioActualId);
      return;
    }
    const eliminar = evento.target.closest("[data-admin-delete]");
    if (eliminar) {
      const userId = Number(eliminar.dataset.adminUserId);
      const usuario = usuarios.find((elemento) => elemento.id === userId);
      if (!Number.isSafeInteger(userId) || !usuario) return;
      const confirmar = window.confirm(
        `Eliminar la cuenta de ${usuario.name} y todos sus datos financieros y registros asociados. Esta acción es permanente y no se puede deshacer.`
      );
      if (!confirmar) return;
      eliminar.disabled = true;
      try {
        await eliminarUsuarioAdmin(userId);
        if (userIdSeleccionado === userId) {
          userIdSeleccionado = null;
          const detalle = document.getElementById("adminUserDetail");
          if (detalle) {
            detalle.innerHTML = `
              <div class="admin-empty-state">
                <span class="admin-empty-icon" aria-hidden="true">⌕</span>
                <h2>Selecciona una cuenta</h2>
                <p>Podrás revisar únicamente su historial de movimientos.</p>
              </div>`;
          }
        }
        await cargarUsuarios(usuarioActualId);
        mostrarToast("La cuenta y todos sus datos fueron eliminados.");
      } catch (error) {
        eliminar.disabled = false;
        mostrarToast(error.message || "No se pudo eliminar la cuenta.");
      }
      return;
    }
    const action = evento.target.closest("[data-admin-status]");
    if (!action) return;
    const userId = Number(action.dataset.adminUserId);
    if (!Number.isSafeInteger(userId)) return;
    const status = action.dataset.adminStatus;
    if (status === "bloqueado" && !window.confirm("¿Suspender esta cuenta? Se cerrarán sus sesiones activas.")) return;
    action.disabled = true;
    try {
      await actualizarEstadoUsuarioAdmin(userId, status);
      await cargarUsuarios(usuarioActualId);
      if (userIdSeleccionado === userId) await seleccionarUsuario(userId, usuarioActualId);
      mostrarToast(status === "activo" ? "Acceso permitido." : "Acceso suspendido y sesiones revocadas.");
    } catch (error) {
      action.disabled = false;
      mostrarToast(error.message || "No se pudo actualizar el acceso.");
    }
  });
  document.getElementById("adminRefreshUsers")?.addEventListener("click", () => void cargarUsuarios(usuarioActualId));
  document.getElementById("adminUserSearch")?.addEventListener("input", () =>
    representarListaUsuarios(usuarios, usuarioActualId)
  );
  document.getElementById("adminLogout")?.addEventListener("click", async (evento) => {
    const button = evento.currentTarget;
    button.disabled = true;
    try {
      await cerrarSesion();
      window.location.replace("/admin");
    } catch (error) {
      button.disabled = false;
      mostrarToast(error.message || "No se pudo cerrar la sesión.");
    }
  });
  void cargarUsuarios(usuarioActualId);
}

async function iniciarPortalAdmin() {
  const login = document.getElementById("adminLogin");
  const denied = document.getElementById("adminDenied");
  const dashboard = document.getElementById("adminDashboard");
  const loginMessage = document.getElementById("adminAuthMessage");
  const setupMessage = document.getElementById("adminLoginSetup");
  const loginButton = document.getElementById("adminGoogleLogin");
  const logoutButton = document.getElementById("adminLogout");
  const params = new URLSearchParams(window.location.search);
  const authMessages = {
    pending: "Tu cuenta está pendiente de aprobación.",
    blocked: "Esta cuenta está bloqueada. Contacta al administrador.",
    denied: "Google no pudo verificar la identidad de la cuenta.",
    cancelled: "Cancelaste el inicio de sesión con Google.",
    error: "No se pudo completar el inicio de sesión. Inténtalo de nuevo."
  };
  if (loginMessage) loginMessage.textContent = authMessages[params.get("auth")] || "";
  if (params.has("auth")) window.history.replaceState(null, "", "/admin");

  try {
    const tabId = obtenerIdPestana();
    establecerIdPestana(tabId);
    const loginUrl = new URL("/api/auth/google", window.location.origin);
    loginUrl.searchParams.set("returnTo", "/admin");
    loginUrl.searchParams.set("tabId", tabId);
    if (loginButton) loginButton.href = `${loginUrl.pathname}${loginUrl.search}`;
    const response = await fetch("/api/auth/session", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "X-Fisioclara-Tab-ID": tabId }
    });
    const session = await response.json();
    if (!response.ok) throw new Error(session.error || "No se pudo verificar la sesión.");
    if (!session.configured) {
      if (loginButton) loginButton.classList.add("hidden");
      if (setupMessage) {
        setupMessage.textContent = "El acceso con Google no está configurado en el servidor.";
        setupMessage.classList.remove("hidden");
      }
      login?.classList.remove("hidden");
      return;
    }
    if (!session.authenticated) {
      login?.classList.remove("hidden");
      return;
    }
    establecerTokenCsrf(session.csrfToken);
    logoutButton?.classList.remove("hidden");
    if (session.role !== "admin") {
      denied?.classList.remove("hidden");
      return;
    }
    if (!Number.isSafeInteger(session.userId) || session.userId < 1) {
      throw new Error("La sesión no contiene una identidad de usuario válida.");
    }
    dashboard?.classList.remove("hidden");
    if (typeof BroadcastChannel === "function") {
      canalSesion?.close();
      canalSesion = new BroadcastChannel("fisioclara-session");
      canalSesion.postMessage({ type: "active-tab", tabId });
    }
    enlazarPanel(session.userId);
  } catch (error) {
    if (loginMessage) {
      loginMessage.textContent = error.message || "No se pudo cargar la consola administrativa.";
      login?.classList.remove("hidden");
    }
  }
}

if (typeof document !== "undefined") {
  void iniciarPortalAdmin();
}
