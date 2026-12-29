const PREDETERMINADO_TIEMPOESPERA_MS = 15_000;
const SALUD_TIEMPOESPERA_MS = 8_000;
const PATRON_ID_PESTANA = /^[A-Za-z0-9_-]{32,64}$/;
let tokenCsrf = null;
let idPestana = null;
let calendarSyncPromise = null;

/**
 * Configura el token CSRF enviado en mutaciones.
 * @param {string|null} token Token de la sesión actual.
 * @returns {void}
 * @sideeffect Actualiza el estado privado del cliente API.
 */
export function establecerTokenCsrf(token) {
  tokenCsrf = typeof token === "string" ? token : null;
}

/**
 * Registra el identificador único de la pestaña actual para validaciones de sesión y bloqueo optimista.
 * @param {string} id Identificador alfanumérico de 32 a 64 caracteres.
 * @returns {void}
 */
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

/**
 * Verifica si el servidor backend responde correctamente en `/api/health`.
 * @returns {Promise<boolean>} `true` si el backend está disponible y sano.
 */
export async function comprobarSalud() {
  try {
    const datos = await solicitudJson("./api/health", { method: "GET" }, SALUD_TIEMPOESPERA_MS);
    return Boolean(datos?.ok);
  } catch {
    return false;
  }
}

/**
 * Obtiene el estado completo del usuario autenticado desde el backend.
 * @returns {Promise<object>} Respuesta con estado, revisión y metadatos de sesión.
 */
export function obtenerRemotoEstado() {
  return solicitudJson("./api/state", { method: "GET" });
}

/**
 * Envía el estado completo del usuario al backend con control optimista de revisión.
 * @param {object} estado Estado normalizado de la aplicación.
 * @param {number} esperadoRevision Revisión esperada en servidor.
 * @returns {Promise<object>} Respuesta con la nueva revisión persistida.
 */
export function enviarRemotoEstado(estado, esperadoRevision) {
  return solicitudJson("./api/state", {
    method: "PUT",
    body: JSON.stringify({ state: estado, expectedRevision: esperadoRevision })
  }).then((resultado) => {
    programarGoogleCalendarSiPendiente(resultado);
    return resultado;
  });
}

function programarGoogleCalendarSiPendiente(resultado) {
  if (Number(resultado?.calendarSyncQueued) > 0) {
    void procesarColaGoogleCalendar().catch((error) => {
      console.warn("Las citas quedaron guardadas; no se pudo iniciar su sincronización con Google Calendar:", error);
    });
  }
}

/**
 * Procesa varios lotes pequeños de la cola durable de Google Calendar.
 * @returns {Promise<object>} Resultado del último lote procesado.
 */
export function procesarColaGoogleCalendar() {
  if (calendarSyncPromise) return calendarSyncPromise;
  calendarSyncPromise = (async () => {
    let resultado = { processed: 0, succeeded: 0, failed: 0, hasMore: false };
    for (let intento = 0; intento < 10; intento += 1) {
      resultado = await solicitudJson("./api/calendar/google/sync", {
        method: "POST",
        body: "{}"
      }, 30_000);
      if (!resultado.hasMore || resultado.processed === 0) break;
    }
    return resultado;
  })().finally(() => {
    calendarSyncPromise = null;
  });
  return calendarSyncPromise;
}

export async function reintentarGoogleCalendar() {
  const { retried } = await solicitudJson("./api/calendar/google/retry", {
    method: "POST",
    body: "{}"
  });
  const resultado = await procesarColaGoogleCalendar();
  return { ...resultado, retried };
}

export function obtenerEstadoGoogleCalendar() {
  return solicitudJson("./api/calendar/google/status", { method: "GET" });
}

export function iniciarConexionGoogleCalendar(returnTo = "/resumen") {
  const destino = new URLSearchParams({ returnTo });
  return solicitudJson(`./api/calendar/google/connect?${destino}`, {
    method: "POST",
    body: "{}"
  });
}

export function desconectarGoogleCalendar() {
  return solicitudJson("./api/calendar/google/disconnect", {
    method: "POST",
    body: "{}"
  });
}

/**
 * Solicita al servidor la eliminación transaccional de períodos cerrados y sus movimientos dependientes.
 * @param {string[]} ids Identificadores de períodos cerrados a eliminar.
 * @param {number} esperadoRevision Revisión esperada en servidor.
 * @returns {Promise<object>} Resultado con estado actualizado y cantidad de citas conservadas.
 */
export function eliminarRemotoPeriodosCerrados(ids, esperadoRevision) {
  return solicitudJson("./api/periods/closed/delete", {
    method: "POST",
    body: JSON.stringify({ ids, expectedRevision: esperadoRevision })
  });
}

/**
 * Restaura una copia de seguridad JSON en el almacenamiento remoto del servidor.
 * @param {object} estado Respaldo validado de la aplicación.
 * @returns {Promise<object>} Estado restaurado y nueva revisión.
 */
export function restaurarRemotoRespaldo(estado) {
  return solicitudJson("./api/backup/restore", {
    method: "POST",
    body: JSON.stringify({ state: estado })
  }).then((resultado) => {
    programarGoogleCalendarSiPendiente(resultado);
    return resultado;
  });
}

/**
 * Restablece el estado remoto del usuario a un estado limpio inicial.
 * @returns {Promise<object>} Nuevo estado vacío y revisión inicializada.
 */
export function restablecerRemotoEstado() {
  return solicitudJson("./api/state/reset", { method: "POST", body: "{}" }).then((resultado) => {
    programarGoogleCalendarSiPendiente(resultado);
    return resultado;
  });
}

/**
 * Obtiene el progreso de onboarding del usuario autenticado.
 * @returns {Promise<{progress: Object|null, revision: number, updatedAt: string|null}>}
 */
export function obtenerRemotoOnboardingProgreso() {
  return solicitudJson("./api/onboarding/progress", { method: "GET" });
}

/**
 * Guarda el progreso de onboarding con control optimista de revisión.
 * @param {Object} progreso Progreso normalizado.
 * @param {number|null} esperadoRevision Revisión actual esperada.
 * @returns {Promise<{progress: Object, revision: number, updatedAt: string}>}
 */
export function guardarRemotoOnboardingProgreso(progreso, esperadoRevision) {
  return solicitudJson("./api/onboarding/progress", {
    method: "PUT",
    body: JSON.stringify({ progress: progreso, expectedRevision: esperadoRevision })
  });
}

/**
 * Elimina el progreso remoto de onboarding del usuario autenticado.
 * @returns {Promise<{progress: null, revision: number, updatedAt: null}>}
 */
export function eliminarRemotoOnboardingProgreso() {
  return solicitudJson("./api/onboarding/progress", {
    method: "DELETE",
    body: "{}"
  });
}

/**
 * Ejecuta la reconciliación de deducciones de diezmo pendientes en el servidor.
 * @returns {Promise<object>} Estado actualizado y detalle de la conciliación.
 */
export function conciliarRemotoDiezmo() {
  return solicitudJson("./api/tithe/reconcile", { method: "POST", body: "{}" });
}

/**
 * Consulta métricas financieras calculadas en el servidor para un rango de fechas.
 * @param {string} inicio Fecha inicial ISO (`YYYY-MM-DD`).
 * @param {string} fin Fecha final ISO (`YYYY-MM-DD`).
 * @param {string|null} [periodo] Opción o etiqueta del período seleccionado.
 * @param {string} [criterio] Criterio de cálculo (`pago` o `devengado`).
 * @returns {Promise<object>} Métricas agregadas calculadas por el servidor.
 */
export function obtenerRemotoMetricas(inicio, fin, periodo = null, criterio = "pago") {
  const params = new URLSearchParams({ start: inicio, end: fin });
  if (periodo) params.set("period", periodo);
  if (criterio) params.set("basis", criterio);
  return solicitudJson(`./api/metrics?${params.toString()}`, { method: "GET" });
}

/**
 * Solicita al servidor la validación y cálculo previo de una fórmula matemática de gasto.
 * @param {string} expression Expresión matemática ingresada por el usuario.
 * @param {Record<string, number>} variables Valores numéricos de las variables de la expresión.
 * @returns {Promise<object>} Resultado redondeado e instantánea estructurada de la fórmula.
 */
export function previsualizarFormulaGastoRemota(expression, variables) {
  return solicitudJson("./api/expenses/formula/preview", {
    method: "POST",
    body: JSON.stringify({ expression, variables })
  });
}

/**
 * Obtiene proyecciones financieras calculadas en el servidor sobre períodos cerrados.
 * @param {number|string} periodos Cantidad de períodos compatibles para analizar.
 * @param {number} [horizonte] Número de períodos futuros a proyectar.
 * @param {object|null} [referencia] Rango y periodicidad actualmente seleccionados.
 * @returns {Promise<object>} Proyecciones estimadas y nivel de confianza.
 */
export function obtenerRemotoProyecciones(periodos, horizonte = 3, referencia = null) {
  const params = new URLSearchParams({
    periods: String(periodos),
    horizon: String(horizonte)
  });
  if (referencia) {
    params.set("referenceStart", referencia.start);
    params.set("referenceEnd", referencia.end);
    params.set("referenceOption", referencia.option);
    params.set("referenceMode", referencia.mode);
    params.set("referenceInterval", String(referencia.interval));
    params.set("referenceAnchor", referencia.anchor || referencia.start);
    if (Number.isInteger(referencia.weekStartDay)) {
      params.set("weekStartDay", String(referencia.weekStartDay));
    }
  }
  return solicitudJson(`./api/finance/projections?${params.toString()}`, { method: "GET" });
}

/**
 * Cierra la sesión autenticada actual en el servidor.
 * @returns {Promise<object>} Confirmación de cierre de sesión.
 */
export function cerrarSesion() {
  return solicitudJson("./api/auth/logout", { method: "POST", body: "{}" });
}

/**
 * Lista los usuarios registrados para el portal de administración.
 * @returns {Promise<object>} Colección de usuarios y metadatos de acceso.
 */
export function obtenerUsuariosAdmin() {
  return solicitudJson("./api/admin/users", { method: "GET" });
}

/**
 * Actualiza el estado de aprobación o bloqueo de un usuario desde administración.
 * @param {number|string} userId Identificador del usuario.
 * @param {string} status Nuevo estado (`pendiente`, `activo`, `bloqueado`).
 * @returns {Promise<object>} Usuario actualizado.
 */
export function actualizarEstadoUsuarioAdmin(userId, status) {
  return solicitudJson(`./api/admin/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify({ status })
  });
}

/**
 * Cambia el rol administrativo o estándar de un usuario existente.
 * @param {number|string} userId Identificador del usuario.
 * @param {string} role Nuevo rol (`usuario`, `admin` o `super_admin`).
 * @returns {Promise<object>} Usuario actualizado.
 */
export function actualizarRolUsuarioAdmin(userId, role) {
  return solicitudJson(`./api/admin/users/${encodeURIComponent(userId)}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role })
  });
}

/**
 * Elimina permanentemente un usuario y su esquema tenant desde el panel administrativo.
 * @param {number|string} userId Identificador del usuario a eliminar.
 * @returns {Promise<object>} Confirmación de eliminación.
 */
export function eliminarUsuarioAdmin(userId) {
  return solicitudJson(`./api/admin/users/${encodeURIComponent(userId)}`, {
    method: "DELETE"
  });
}

/**
 * Obtiene el historial financiero de un usuario específico para auditoría administrativa.
 * @param {number|string} userId Identificador del usuario consultado.
 * @returns {Promise<object>} Estado financiero de solo lectura del usuario.
 */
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
