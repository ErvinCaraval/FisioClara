import {
  actualizarRolUsuarioAdmin,
  actualizarEstadoUsuarioAdmin,
  cerrarSesion,
  eliminarUsuarioAdmin,
  establecerIdPestana,
  establecerTokenCsrf,
  obtenerHistorialFinancieroUsuarioAdmin,
  obtenerUsuariosAdmin
} from "./core/api.js";
import { cargarTemplates, representarPlantilla } from "./core/templates.js";
import { crearHistorialControlador } from "./controllers/history.js";
import { inicializarTema, toggleTema } from "./core/theme.js";
import { registrarSesionPestana } from "./core/session-tabs.js";
import { confirmarDialog } from "./ui/modal.js";

const ID_PESTANA_CLAVE = "fisioclara-tab-id";
const ID_PESTANA_PATTERN = /^[A-Za-z0-9_-]{32,64}$/;
const ETIQUETAS_ESTADO = { pendiente: "Pendiente", activo: "Activo", bloqueado: "Suspendido" };
const ETIQUETAS_ROL = { super_admin: "Super administrador", admin: "Administrador", usuario: "Usuario" };

let usuarios = [];
let userIdSeleccionado = null;
let solicitudSeleccion = 0;
let cerrarCanalSesion = null;
const historialSoloLectura = crearHistorialControlador({ store: {}, readOnly: true });

/**
 * Renderiza en HTML el historial financiero de un usuario para inspección administrativa.
 * @param {object} estado Estado financiero del usuario.
 * @returns {string} HTML generado del historial en modo solo lectura.
 */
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

/**
 * Genera los botones de acción disponibles para una fila de usuario en el panel administrativo.
 * @param {string} status Estado actual del usuario (`pendiente`, `activo`, `bloqueado`).
 * @param {boolean} isSelf Indica si la fila corresponde al administrador autenticado.
 * @param {number|string} userId Identificador del usuario.
 * @param {string} role Rol actual del usuario (`usuario`, `admin` o `super_admin`).
 * @param {string} actorRole Rol del administrador autenticado.
 * @returns {string} HTML de acciones renderizadas.
 */
export function etiquetasAccion(status, isSelf, userId, role, actorRole = "admin") {
  const puedeGestionarAdministradores = actorRole === "super_admin";
  return representarPlantilla("adminUserActions", {
    userId,
    isSelf,
    isPending: status === "pendiente",
    isActive: status === "activo",
    isBlocked: status === "bloqueado",
    canPromoteAdmin: !isSelf && status === "activo" && role === "usuario",
    canPromoteSuperAdmin: puedeGestionarAdministradores && !isSelf && status === "activo" && role === "usuario",
    canRemoveAdmin: puedeGestionarAdministradores && !isSelf && role === "admin",
    canRemoveSuperAdmin: puedeGestionarAdministradores && !isSelf && role === "super_admin",
    canDelete: !isSelf && role === "usuario"
  });
}

function representarListaUsuarios(lista, usuarioActualId, usuarioActualRol) {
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
  const usuariosVista = filtrados.map((usuario) => {
    const isSelf = usuario.id === usuarioActualId;
    const isSelected = usuario.id === userIdSeleccionado;
    return {
      id: usuario.id,
      name: usuario.name,
      email: usuario.email,
      isSelected,
      ariaCurrent: isSelected ? "true" : "false",
      statusClass: `admin-status-${usuario.status}`,
      statusLabel: ETIQUETAS_ESTADO[usuario.status] || "Desconocido",
      roleLabel: ETIQUETAS_ROL[usuario.role] || "Usuario",
      actions: etiquetasAccion(usuario.status, isSelf, usuario.id, usuario.role, usuarioActualRol)
    };
  });
  contenedor.innerHTML = representarPlantilla("adminUserList", {
    hasUsers: usuariosVista.length > 0,
    users: usuariosVista,
    emptyMessage: lista.length ? "No hay coincidencias." : "Aún no hay cuentas registradas."
  });
}

async function seleccionarUsuario(userId, usuarioActualId, usuarioActualRol) {
  userIdSeleccionado = userId;
  const solicitudActual = ++solicitudSeleccion;
  representarListaUsuarios(usuarios, usuarioActualId, usuarioActualRol);
  const detalle = document.getElementById("adminUserDetail");
  if (!detalle) return;
  detalle.innerHTML = representarPlantilla("adminUserDetail", { isLoading: true });
  try {
    const resultado = await obtenerHistorialFinancieroUsuarioAdmin(userId);
    if (solicitudActual !== solicitudSeleccion) return;
    if (!resultado.hasData) {
      detalle.innerHTML = representarPlantilla("adminUserDetail", { hasNoData: true });
      return;
    }
    detalle.innerHTML = representarPlantilla("adminUserDetail", {
      hasHistory: true,
      history: representarHistorialUsuario(resultado.state)
    });
  } catch (error) {
    if (solicitudActual !== solicitudSeleccion) return;
    detalle.innerHTML = representarPlantilla("adminUserDetail", {
      hasError: true,
      message: error.message || "No se pudo cargar el historial financiero."
    });
  }
}

async function cargarUsuarios(usuarioActualId, usuarioActualRol) {
  const contenedor = document.getElementById("adminUserList");
  if (contenedor) {
    contenedor.innerHTML = representarPlantilla("adminUserList", { isLoading: true });
  }
  try {
    const respuesta = await obtenerUsuariosAdmin();
    usuarios = respuesta.users || [];
    representarListaUsuarios(usuarios, usuarioActualId, usuarioActualRol);
  } catch (error) {
    if (contenedor) {
      contenedor.innerHTML = representarPlantilla("adminUserList", {
        hasError: true,
        message: error.message || "No se pudieron cargar los usuarios."
      });
    }
  }
}

function enlazarPanel(usuarioActualId, usuarioActualRol) {
  const userList = document.getElementById("adminUserList");
  userList?.addEventListener("click", async (evento) => {
    const seleccionar = evento.target.closest("[data-admin-select]");
    if (seleccionar) {
      await seleccionarUsuario(Number(seleccionar.dataset.adminSelect), usuarioActualId, usuarioActualRol);
      return;
    }
    const eliminar = evento.target.closest("[data-admin-delete]");
    if (eliminar) {
      const userId = Number(eliminar.dataset.adminUserId);
      const usuario = usuarios.find((elemento) => elemento.id === userId);
      if (!Number.isSafeInteger(userId) || !usuario) return;
      const confirmar = await confirmarDialog({
        title: "Eliminar cuenta",
        message: `Eliminar la cuenta de ${usuario.name} y todos sus datos financieros y registros asociados. Esta acción es permanente y no se puede deshacer.`,
        confirmLabel: "Eliminar cuenta",
        cancelLabel: "Conservar cuenta",
        danger: true
      });
      if (!confirmar) return;
      eliminar.disabled = true;
      try {
        await eliminarUsuarioAdmin(userId);
        if (userIdSeleccionado === userId) {
          userIdSeleccionado = null;
          const detalle = document.getElementById("adminUserDetail");
          if (detalle) {
            detalle.innerHTML = representarPlantilla("adminUserDetail", { isEmpty: true });
          }
        }
        await cargarUsuarios(usuarioActualId, usuarioActualRol);
        mostrarToast("La cuenta y todos sus datos fueron eliminados.");
      } catch (error) {
        eliminar.disabled = false;
        mostrarToast(error.message || "No se pudo eliminar la cuenta.");
      }
      return;
    }
    const roleAction = evento.target.closest("[data-admin-role]");
    if (roleAction) {
      const userId = Number(roleAction.dataset.adminUserId);
      const user = usuarios.find((elemento) => elemento.id === userId);
      const role = roleAction.dataset.adminRole;
      if (!Number.isSafeInteger(userId) || !user || !["admin", "super_admin", "usuario"].includes(role)) return;
      const mensaje = role === "super_admin"
        ? `Dar permisos de super administrador a ${user.name}? Podrá gestionar administradores y todas las cuentas de la clínica.`
        : role === "admin"
          ? `Dar permisos de administrador a ${user.name}? Podrá gestionar cuentas estándar y consultar sus historiales financieros.`
          : `Quitar permisos administrativos a ${user.name}? Su cuenta seguirá activa como usuario.`;
      const confirmar = await confirmarDialog({
        title: role === "usuario" ? "Quitar administración" : "Otorgar administración",
        message: mensaje,
        confirmLabel: role === "usuario" ? "Quitar permisos" : "Otorgar permisos",
        cancelLabel: "Cancelar",
        danger: role === "usuario"
      });
      if (!confirmar) return;
      roleAction.disabled = true;
      try {
        await actualizarRolUsuarioAdmin(userId, role);
        await cargarUsuarios(usuarioActualId, usuarioActualRol);
        mostrarToast(
          role === "super_admin"
            ? "La cuenta ahora es super administradora."
            : role === "admin"
              ? "La cuenta ahora es administradora."
              : "Se quitaron los permisos administrativos."
        );
      } catch (error) {
        roleAction.disabled = false;
        mostrarToast(error.message || "No se pudo actualizar el rol.");
      }
      return;
    }
    const action = evento.target.closest("[data-admin-status]");
    if (!action) return;
    const userId = Number(action.dataset.adminUserId);
    if (!Number.isSafeInteger(userId)) return;
    const status = action.dataset.adminStatus;
    if (status === "bloqueado") {
      const confirmar = await confirmarDialog({
        title: "Suspender cuenta",
        message: "¿Suspender esta cuenta? Se cerrarán sus sesiones activas.",
        confirmLabel: "Suspender",
        cancelLabel: "Mantener activa",
        danger: true
      });
      if (!confirmar) return;
    }
    action.disabled = true;
    try {
      await actualizarEstadoUsuarioAdmin(userId, status);
      await cargarUsuarios(usuarioActualId, usuarioActualRol);
      if (userIdSeleccionado === userId) await seleccionarUsuario(userId, usuarioActualId, usuarioActualRol);
      mostrarToast(status === "activo" ? "Acceso permitido." : "Acceso suspendido y sesiones revocadas.");
    } catch (error) {
      action.disabled = false;
      mostrarToast(error.message || "No se pudo actualizar el acceso.");
    }
  });
  document.getElementById("adminRefreshUsers")?.addEventListener("click", () =>
    void cargarUsuarios(usuarioActualId, usuarioActualRol)
  );
  document.getElementById("adminUserSearch")?.addEventListener("input", () =>
    representarListaUsuarios(usuarios, usuarioActualId, usuarioActualRol)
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
  void cargarUsuarios(usuarioActualId, usuarioActualRol);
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
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  const adminSetupToken = fragment.get("setup");
  const authMessages = {
    pending: "Tu cuenta está pendiente de aprobación.",
    blocked: "Esta cuenta está bloqueada. Contacta al administrador.",
    denied: "Google no pudo verificar la identidad de la cuenta.",
    cancelled: "Cancelaste el inicio de sesión con Google.",
    setup_invalid: "El enlace de activación venció o ya fue utilizado. Solicita uno nuevo al instalador.",
    error: "No se pudo completar el inicio de sesión. Inténtalo de nuevo."
  };
  if (loginMessage) loginMessage.textContent = authMessages[params.get("auth")] || "";
  if (params.has("auth") || adminSetupToken) window.history.replaceState(null, "", "/admin");
  if (adminSetupToken) {
    if (setupMessage) {
      setupMessage.textContent =
        "Este enlace de un solo uso activará como administradora la cuenta de Google con la que inicies sesión. Vence en 24 horas.";
      setupMessage.classList.remove("hidden");
    }
    if (loginButton) loginButton.textContent = "Activar administración con Google";
  }

  try {
    const tabId = obtenerIdPestana();
    establecerIdPestana(tabId);
    const loginUrl = new URL("/api/auth/google", window.location.origin);
    loginUrl.searchParams.set("returnTo", "/admin");
    loginUrl.searchParams.set("tabId", tabId);
    if (loginButton) loginButton.href = `${loginUrl.pathname}${loginUrl.search}`;
    if (loginButton && adminSetupToken) {
      loginButton.addEventListener("click", async (evento) => {
        evento.preventDefault();
        if (loginButton.getAttribute("aria-disabled") === "true") return;
        loginButton.setAttribute("aria-disabled", "true");
        loginButton.textContent = "Preparando activación…";
        try {
          const response = await fetch("/api/auth/google", {
            method: "POST",
            credentials: "same-origin",
            cache: "no-store",
            headers: { "Content-Type": "application/json", "X-Fisioclara-Tab-ID": tabId },
            body: JSON.stringify({ tabId, returnTo: "/admin", setupToken: adminSetupToken })
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "No se pudo iniciar la activación.");
          window.location.assign(result.authorizationUrl);
        } catch (error) {
          loginButton.removeAttribute("aria-disabled");
          loginButton.textContent = "Activar administración con Google";
          if (loginMessage) loginMessage.textContent = error.message || "No se pudo iniciar la activación.";
        }
      });
    }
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
    if (adminSetupToken) {
      login?.classList.remove("hidden");
      return;
    }
    if (!session.authenticated) {
      login?.classList.remove("hidden");
      return;
    }
    if (!Number.isSafeInteger(session.userId) || session.userId < 1) {
      throw new Error("La sesión no contiene una identidad de usuario válida.");
    }
    establecerTokenCsrf(session.csrfToken);
    logoutButton?.classList.remove("hidden");
    cerrarCanalSesion?.();
    cerrarCanalSesion = registrarSesionPestana({
      tabId,
      userId: session.userId,
      onSessionReplaced: () => {
        establecerTokenCsrf(null);
        dashboard?.classList.add("hidden");
        denied?.classList.add("hidden");
        logoutButton?.classList.add("hidden");
        login?.classList.remove("hidden");
        if (loginMessage) {
          loginMessage.textContent =
            "La sesión se trasladó a otra pestaña. Inicia sesión aquí de nuevo si quieres continuar en esta.";
        }
      }
    });
    if (!["admin", "super_admin"].includes(session.role)) {
      denied?.classList.remove("hidden");
      return;
    }
    await cargarTemplates();
    dashboard?.classList.remove("hidden");
    enlazarPanel(session.userId, session.role);
    if (["admin", "super_admin"].includes(session.role)) {
      void import("./onboarding/index.js")
        .then(({ iniciarOnboarding }) =>
          iniciarOnboarding({
            root: document.getElementById("adminOnboardingRoot"),
            userId: session.userId,
            role: "admin",
            checklistEnabled: false,
            navigate: () => {},
            getState: () => ({})
          })
        )
        .catch((error) => {
          console.warn("No se pudo iniciar el onboarding administrativo.", error);
        });
    }
  } catch (error) {
    if (loginMessage) {
      loginMessage.textContent = error.message || "No se pudo cargar la consola administrativa.";
      login?.classList.remove("hidden");
    }
  }
}

if (typeof document !== "undefined") {
  inicializarTema();
  document.getElementById("adminThemeToggle")?.addEventListener("click", () => {
    toggleTema((mensaje) => mostrarToast(mensaje));
  });
  void iniciarPortalAdmin();
}
