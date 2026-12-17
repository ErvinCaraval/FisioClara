const PREDETERMINADO_TIEMPOESPERA_MS = 15_000;
const SALUD_TIEMPOESPERA_MS = 8_000;
const PATRON_ID_PESTANA = /^[A-Za-z0-9_-]{32,64}$/;
let tokenCsrf = null;
let idPestana = null;

/**
 * Configura el token CSRF enviado en mutaciones.
 * @param {string|null} token Token de la sesión actual.
 * @returns {void}
 * @sideeffect Actualiza el estado privado del cliente API.
 */
export function establecerTokenCsrf(token) {
  tokenCsrf = typeof token === "string" ? token : null;
}

export function establecerIdPestana(id) {
  if (typeof id !== "string" || !PATRON_ID_PESTANA.test(id)) {
    throw new Error("El identificador de esta pestaña no es válido.");
  }
  idPestana = id;
}

async function solicitudJson(url, opciones = {}, tiempoEsperaMs = PREDETERMINADO_TIEMPOESPERA_MS) {
  if (typeof fetch !== "function") {
    throw new Error("Fetch no disponible en este entorno.");
  }
  const controlador = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controlador ? setTimeout(() => controlador.abort(), tiempoEsperaMs) : null;

  try {
    const respuesta = await fetch(url, {
      ...opciones,
      headers: {
        "Content-Type": "application/json",
        ...(opciones.headers || {}),
        ...(idPestana ? { "X-Fisioclara-Tab-ID": idPestana } : {}),
        ...(tokenCsrf && ["POST", "PUT", "PATCH", "DELETE"].includes((opciones.method || "GET").toUpperCase())
          ? { "X-CSRF-Token": tokenCsrf }
          : {})
      },
      signal: controlador ? controlador.signal : undefined
    });

    const texto = await respuesta.text();
    const datos = texto ? JSON.parse(texto) : {};
    if (!respuesta.ok) {
      const error = new Error(datos.error || `Error HTTP ${respuesta.status}`);
      error.status = respuesta.status;
      error.data = datos;
      if (respuesta.status === 401 && typeof window !== "undefined") {
        window.location.replace(window.location.pathname === "/admin" ? "/admin" : "/");
      }
      throw error;
    }
    return datos;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function comprobarSalud() {
  try {
    const datos = await solicitudJson("./api/health", { method: "GET" }, SALUD_TIEMPOESPERA_MS);
    return Boolean(datos?.ok);
  } catch {
    return false;
  }
}

export function obtenerRemotoEstado() {
  return solicitudJson("./api/state", { method: "GET" });
}

export function enviarRemotoEstado(estado, esperadoRevision) {
  return solicitudJson("./api/state", {
    method: "PUT",
    body: JSON.stringify({ state: estado, expectedRevision: esperadoRevision })
  });
}

export function eliminarRemotoPeriodosCerrados(ids, esperadoRevision) {
  return solicitudJson("./api/periods/closed/delete", {
    method: "POST",
    body: JSON.stringify({ ids, expectedRevision: esperadoRevision })
  });
}

export function restaurarRemotoRespaldo(estado) {
  return solicitudJson("./api/backup/restore", {
    method: "POST",
    body: JSON.stringify({ state: estado })
  });
}

export function restablecerRemotoEstado() {
  return solicitudJson("./api/state/reset", { method: "POST", body: "{}" });
}

export function conciliarRemotoDiezmo() {
  return solicitudJson("./api/tithe/reconcile", { method: "POST", body: "{}" });
}

export function obtenerRemotoMetricas(inicio, fin, periodo = null, criterio = "pago") {
  const params = new URLSearchParams({ start: inicio, end: fin });
  if (periodo) params.set("period", periodo);
  if (criterio) params.set("basis", criterio);
  return solicitudJson(`./api/metrics?${params.toString()}`, { method: "GET" });
}

export function previsualizarFormulaGastoRemota(expression, variables) {
  return solicitudJson("./api/expenses/formula/preview", {
    method: "POST",
    body: JSON.stringify({ expression, variables })
  });
}

export function obtenerRemotoProyecciones(periodos, horizonte = 3) {
  const params = new URLSearchParams({
    periods: String(periodos),
    horizon: String(horizonte)
  });
  return solicitudJson(`./api/finance/projections?${params.toString()}`, { method: "GET" });
}

export function cerrarSesion() {
  return solicitudJson("./api/auth/logout", { method: "POST", body: "{}" });
}

export function obtenerUsuariosAdmin() {
  return solicitudJson("./api/admin/users", { method: "GET" });
}

export function actualizarEstadoUsuarioAdmin(userId, status) {
  return solicitudJson(`./api/admin/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify({ status })
  });
}

export function actualizarRolUsuarioAdmin(userId, role) {
  return solicitudJson(`./api/admin/users/${encodeURIComponent(userId)}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role })
  });
}

export function eliminarUsuarioAdmin(userId) {
  return solicitudJson(`./api/admin/users/${encodeURIComponent(userId)}`, {
    method: "DELETE"
  });
}

export function obtenerHistorialFinancieroUsuarioAdmin(userId) {
  return solicitudJson(
    `./api/admin/users/${encodeURIComponent(userId)}/financial-history`,
    { method: "GET" },
    15_000
  );
}

export {
  comprobarSalud as checkHealth,
  obtenerRemotoEstado as fetchRemoteState,
  enviarRemotoEstado as pushRemoteState,
  eliminarRemotoPeriodosCerrados as deleteRemoteClosedPeriods,
  restaurarRemotoRespaldo as restoreRemoteBackup,
  restablecerRemotoEstado as resetRemoteState,
  conciliarRemotoDiezmo as reconcileRemoteTithe,
  obtenerRemotoMetricas as fetchRemoteMetrics,
  previsualizarFormulaGastoRemota as previewRemoteExpenseFormula,
  obtenerRemotoProyecciones as fetchRemoteProjections
};
