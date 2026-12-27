import {
  calendarStateCookieName,
  compararEstadoCalendarCookie,
  crearSolicitudAutorizacionCalendar,
  cifrarRefreshToken,
  descifrarEstadoCalendar,
  descifrarRefreshToken,
  intercambiarCodigoCalendar,
  validarClaveRefreshToken
} from "../calendar/google-oauth.js";
import { procesarColaGoogleCalendar } from "../calendar/google-calendar-sync.js";
import { enviarJson } from "../http/response.js";

const TAB_ID_PATTERN = /^[A-Za-z0-9_-]{32,64}$/;
const RETURN_PATHS = new Set(["/resumen", "/agenda", "/dinero", "/historial"]);

function leerCookie(req, nombre) {
  const cookies = String(req.headers.cookie || "").split(";");
  const entrada = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${nombre}=`));
  return entrada ? entrada.slice(nombre.length + 1) : "";
}

function cookieEstado(nombre, valor, { secure, maxAge }) {
  return [
    `${nombre}=${valor}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
    ...(secure ? ["Secure"] : [])
  ].join("; ");
}

function enviarJsonConCookie(res, status, body, setCookie) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Set-Cookie": setCookie
  });
  res.end(JSON.stringify(body));
}

function calendarioConfigurado(configuracion) {
  try {
    const redirect = new URL(configuracion.googleCalendarRedirectUri);
    const isLocal = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(redirect.hostname);
    const redirectValid =
      redirect.pathname === "/api/calendar/google/callback" &&
      (redirect.protocol === "https:" ||
        (!configuracion.secureCookies && isLocal && redirect.protocol === "http:"));
    validarClaveRefreshToken(configuracion.calendarTokenEncryptionKey);
    return Boolean(
      redirectValid &&
      configuracion.googleClientId &&
      configuracion.googleClientSecret
    );
  } catch {
    return false;
  }
}

function fechaHoyBogota() {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const parte = (tipo) => partes.find((item) => item.type === tipo)?.value;
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}

function redirigirResultado(res, ruta, resultado, cookieName, secure) {
  res.writeHead(303, {
    Location: `${ruta}?calendar=${encodeURIComponent(resultado)}`,
    ...(cookieName
      ? {
          "Set-Cookie": cookieEstado(cookieName, "", {
            secure,
            maxAge: 0
          })
        }
      : {}),
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer"
  });
  res.end();
}

function validarRedirectCalendar(configuracion) {
  try {
    const redirect = new URL(configuracion.googleCalendarRedirectUri);
    const isLocal = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(redirect.hostname);
    return (
      redirect.pathname === "/api/calendar/google/callback" &&
      (redirect.protocol === "https:" ||
        (!configuracion.secureCookies && isLocal && redirect.protocol === "http:"))
    );
  } catch {
    return false;
  }
}

async function manejarCallbackGoogle({ req, res, url, db, auth, configuracion }) {
  const stateParam = url.searchParams.get("state") || "";
  const payload = descifrarEstadoCalendar(stateParam, configuracion.googleClientSecret);
  if (!payload) {
    redirigirResultado(res, "/resumen", "error", null, configuracion.secureCookies);
    return;
  }
  const nombreCookie = calendarStateCookieName(payload.tabId, configuracion.secureCookies);
  if (!compararEstadoCalendarCookie(leerCookie(req, nombreCookie), stateParam)) {
    redirigirResultado(
      res,
      payload.returnTo,
      "error",
      nombreCookie,
      configuracion.secureCookies
    );
    return;
  }
  const sesion = await auth.getSessionForTab(req, payload.tabId);
  if (!sesion || sesion.userId !== payload.userId) {
    redirigirResultado(
      res,
      payload.returnTo,
      "error",
      nombreCookie,
      configuracion.secureCookies
    );
    return;
  }
  if (url.searchParams.get("error")) {
    redirigirResultado(
      res,
      payload.returnTo,
      "cancelled",
      nombreCookie,
      configuracion.secureCookies
    );
    return;
  }
  const code = url.searchParams.get("code");
  if (!code) {
    redirigirResultado(
      res,
      payload.returnTo,
      "error",
      nombreCookie,
      configuracion.secureCookies
    );
    return;
  }

  try {
    const identidad = await intercambiarCodigoCalendar(configuracion, {
      code,
      codeVerifier: payload.codeVerifier,
      nonce: payload.nonce
    });
    const dbUsuario = db.forUser(sesion.userId);
    const conexionAnterior = await dbUsuario.readGoogleCalendarConnection();
    const refreshToken =
      identidad.refreshToken ||
      (conexionAnterior?.google_email?.toLowerCase() === identidad.email
        ? descifrarRefreshToken(
            conexionAnterior.encrypted_refresh_token,
            configuracion.calendarTokenEncryptionKey
          )
        : null);
    if (!refreshToken) {
      throw new Error("Google no entregó un token de renovación; vuelve a autorizar Calendar.");
    }
    await dbUsuario.saveGoogleCalendarConnection({
      googleEmail: identidad.email,
      encryptedRefreshToken: cifrarRefreshToken(
        refreshToken,
        configuracion.calendarTokenEncryptionKey
      ),
      scope: identidad.scope
    });
    const instantanea = await dbUsuario.readState();
    const citasFuturas = instantanea.state.citas.filter(
      (cita) => typeof cita.fecha === "string" && cita.fecha >= fechaHoyBogota()
    );
    await dbUsuario.enqueueGoogleCalendarAppointments({
      ...instantanea.state,
      citas: citasFuturas
    });
    redirigirResultado(
      res,
      payload.returnTo,
      "connected",
      nombreCookie,
      configuracion.secureCookies
    );
  } catch (error) {
    console.error("No se pudo completar OAuth de Google Calendar:", error.name || "Error");
    redirigirResultado(
      res,
      payload.returnTo,
      "error",
      nombreCookie,
      configuracion.secureCookies
    );
  }
}

/**
 * Maneja endpoints protegidos para vincular y sincronizar citas con el Calendar primario.
 */
export async function manejarRutasGoogleCalendar({
  req,
  res,
  url,
  db,
  dbUsuario,
  auth,
  sesion,
  configuracion
}) {
  const pathname = url.pathname;
  if (pathname === "/api/calendar/google/callback" && req.method === "GET") {
    await manejarCallbackGoogle({ req, res, url, db, auth, configuracion });
    return true;
  }
  if (!pathname.startsWith("/api/calendar/")) return false;

  if (!configuracion.authRequired || !sesion) {
    enviarJson(res, 401, { error: "Inicia sesión con tu cuenta de FisioClara." });
    return true;
  }

  if (pathname === "/api/calendar/google/status" && req.method === "GET") {
    const status = await dbUsuario.readGoogleCalendarStatus();
    enviarJson(res, 200, {
      ...status,
      configured: calendarioConfigurado(configuracion)
    });
    return true;
  }

  if (pathname === "/api/calendar/google/connect" && req.method === "POST") {
    if (!calendarioConfigurado(configuracion)) {
      enviarJson(res, 503, {
        error: "Google Calendar requiere credenciales OAuth, URI de retorno y clave de cifrado en el servidor."
      });
      return true;
    }
    const tabId = req.headers["x-fisioclara-tab-id"];
    if (!TAB_ID_PATTERN.test(tabId || "")) {
      enviarJson(res, 403, { error: "La pestaña actual no tiene una sesión válida." });
      return true;
    }
    const returnTo = url.searchParams.get("returnTo") || "/resumen";
    const authorization = await crearSolicitudAutorizacionCalendar(configuracion, {
      userId: sesion.userId,
      tabId,
      returnTo: RETURN_PATHS.has(returnTo) ? returnTo : "/resumen"
    });
    const nombreCookie = calendarStateCookieName(tabId, configuracion.secureCookies);
    enviarJsonConCookie(
      res,
      200,
      { authorizationUrl: authorization.authorizationUrl },
      cookieEstado(nombreCookie, authorization.state, {
        secure: configuracion.secureCookies,
        maxAge: 600
      })
    );
    return true;
  }

  if (pathname === "/api/calendar/google/sync" && req.method === "POST") {
    if (!calendarioConfigurado(configuracion)) {
      enviarJson(res, 503, { error: "La integración de Google Calendar no está configurada." });
      return true;
    }
    const resultado = await procesarColaGoogleCalendar(dbUsuario, configuracion);
    enviarJson(res, 200, resultado);
    return true;
  }

  if (pathname === "/api/calendar/google/retry" && req.method === "POST") {
    if (!calendarioConfigurado(configuracion)) {
      enviarJson(res, 503, { error: "La integración de Google Calendar no está configurada." });
      return true;
    }
    const retried = await dbUsuario.retryGoogleCalendarJobs();
    enviarJson(res, 200, { retried });
    return true;
  }

  if (pathname === "/api/calendar/google/disconnect" && req.method === "POST") {
    const conexion = await dbUsuario.readGoogleCalendarConnection();
    if (!conexion) {
      enviarJson(res, 200, { disconnected: true, revoked: true });
      return true;
    }
    let revoked = false;
    let warning = null;
    try {
      const refreshToken = descifrarRefreshToken(
        conexion.encrypted_refresh_token,
        configuracion.calendarTokenEncryptionKey
      );
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5_000);
      try {
        const response = await fetch("https://oauth2.googleapis.com/revoke", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ token: refreshToken }),
          signal: controller.signal
        });
        revoked = response.ok;
        if (!response.ok) warning = "No se pudo revocar el permiso en Google; la conexión local sí se eliminó.";
      } finally {
        clearTimeout(timeout);
      }
    } catch (error) {
      warning = error.name === "AbortError"
        ? "Google tardó demasiado en revocar el permiso; la conexión local sí se eliminó."
        : "Google no pudo revocar el permiso; la conexión local sí se eliminó.";
    }
    await dbUsuario.deleteGoogleCalendarConnection();
    enviarJson(res, 200, { disconnected: true, revoked, warning });
    return true;
  }

  enviarJson(res, 405, { error: "Método no permitido para la ruta de Google Calendar." });
  return true;
}

