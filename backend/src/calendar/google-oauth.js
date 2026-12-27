import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual
} from "node:crypto";
import { OAuth2Client } from "google-auth-library";

export const GOOGLE_CALENDAR_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events"
];

const STATE_TTL_MS = 10 * 60 * 1000;
const TAB_ID_PATTERN = /^[A-Za-z0-9_-]{32,64}$/;
const RETURN_PATHS = new Set(["/resumen", "/agenda", "/dinero", "/historial"]);
const GOOGLE_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);

function stateKey(clientSecret) {
  if (typeof clientSecret !== "string" || clientSecret.length < 16) {
    throw new Error("La conexión de Google Calendar no está configurada en el servidor.");
  }
  return createHash("sha256")
    .update("fisioclara-google-calendar-state:")
    .update(clientSecret)
    .digest();
}

function calendarTokenKey(encodedKey) {
  if (typeof encodedKey !== "string" || !encodedKey) {
    throw new Error("Falta configurar FISIOCLARA_CALENDAR_TOKEN_KEY en el servidor.");
  }
  if (!/^[A-Za-z0-9+/]{43}=$/.test(encodedKey)) {
    throw new Error("FISIOCLARA_CALENDAR_TOKEN_KEY debe contener 32 bytes en Base64.");
  }
  const key = Buffer.from(encodedKey, "base64");
  if (key.length !== 32) {
    throw new Error("FISIOCLARA_CALENDAR_TOKEN_KEY debe contener 32 bytes en Base64.");
  }
  return key;
}

export function validarClaveRefreshToken(encodedKey) {
  calendarTokenKey(encodedKey);
  return true;
}

function decodificarBase64UrlCanonical(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const decoded = Buffer.from(value, "base64url");
  return decoded.toString("base64url") === value ? decoded : null;
}

function compararConstanteTiempo(primero, segundo) {
  const a = Buffer.from(String(primero || ""));
  const b = Buffer.from(String(segundo || ""));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function crearClienteOAuthCalendar(configuracion, factory = null) {
  const { googleClientId, googleClientSecret, googleCalendarRedirectUri } = configuracion;
  if (!googleClientId || !googleClientSecret || !googleCalendarRedirectUri) {
    throw new Error("Configura las credenciales OAuth y la URL de retorno de Google Calendar.");
  }
  return factory
    ? factory(googleClientId, googleClientSecret, googleCalendarRedirectUri)
    : new OAuth2Client(googleClientId, googleClientSecret, googleCalendarRedirectUri);
}

export async function crearSolicitudAutorizacionCalendar(
  configuracion,
  { userId, tabId, returnTo = "/resumen" },
  oauthClientFactory = null
) {
  if (!Number.isSafeInteger(userId) || userId < 1 || !TAB_ID_PATTERN.test(tabId || "")) {
    throw new Error("La sesión de la aplicación no es válida para conectar Google Calendar.");
  }
  const cliente = crearClienteOAuthCalendar(configuracion, oauthClientFactory);
  const { codeVerifier, codeChallenge } = await cliente.generateCodeVerifierAsync();
  const nonce = randomBytes(32).toString("base64url");
  const payload = {
    userId,
    tabId,
    codeVerifier,
    nonce,
    returnTo: RETURN_PATHS.has(returnTo) ? returnTo : "/resumen",
    expiresAt: Date.now() + STATE_TTL_MS
  };
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", stateKey(configuracion.googleClientSecret), iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final()
  ]);
  const state = `v1.${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`;
  const authorizationUrl = cliente.generateAuthUrl({
    access_type: "offline",
    include_granted_scopes: true,
    prompt: "consent select_account",
    scope: GOOGLE_CALENDAR_SCOPES,
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: "S256"
  });
  return { state, authorizationUrl, tabId };
}

export function descifrarEstadoCalendar(state, clientSecret, now = Date.now()) {
  if (typeof state !== "string" || !state.startsWith("v1.")) return null;
  const parts = state.split(".");
  if (parts.length !== 4) return null;
  try {
    const iv = decodificarBase64UrlCanonical(parts[1]);
    const tag = decodificarBase64UrlCanonical(parts[2]);
    const encrypted = decodificarBase64UrlCanonical(parts[3]);
    if (!iv || !tag || !encrypted) return null;
    if (iv.length !== 12 || tag.length !== 16 || encrypted.length === 0) return null;
    const decipher = createDecipheriv("aes-256-gcm", stateKey(clientSecret), iv);
    decipher.setAuthTag(tag);
    const payload = JSON.parse(
      Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8")
    );
    if (
      !Number.isSafeInteger(payload.userId) ||
      payload.userId < 1 ||
      !TAB_ID_PATTERN.test(payload.tabId || "") ||
      typeof payload.codeVerifier !== "string" ||
      typeof payload.nonce !== "string" ||
      !Number.isFinite(payload.expiresAt) ||
      payload.expiresAt <= now
    ) {
      return null;
    }
    return {
      ...payload,
      returnTo: RETURN_PATHS.has(payload.returnTo) ? payload.returnTo : "/resumen"
    };
  } catch {
    return null;
  }
}

export function calendarStateCookieName(tabId, secure = true) {
  const tabHash = createHash("sha256").update(tabId).digest("hex");
  return `${secure ? "__Host-" : ""}fisioclara-calendar-state-${tabHash}`;
}

export function compararEstadoCalendarCookie(cookieState, queryState) {
  return compararConstanteTiempo(cookieState, queryState);
}

export function cifrarRefreshToken(refreshToken, encodedKey) {
  if (typeof refreshToken !== "string" || refreshToken.length < 10) {
    throw new Error("Google no entregó un token de renovación válido.");
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", calendarTokenKey(encodedKey), iv);
  const encrypted = Buffer.concat([cipher.update(refreshToken, "utf8"), cipher.final()]);
  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    encrypted.toString("base64url")
  ].join(".");
}

export function descifrarRefreshToken(encryptedToken, encodedKey) {
  if (typeof encryptedToken !== "string") {
    throw new Error("La conexión de Google Calendar no contiene un token válido.");
  }
  const parts = encryptedToken.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("El token guardado de Google Calendar no tiene un formato válido.");
  }
  try {
    const iv = decodificarBase64UrlCanonical(parts[1]);
    const tag = decodificarBase64UrlCanonical(parts[2]);
    const encrypted = decodificarBase64UrlCanonical(parts[3]);
    if (!iv || !tag || !encrypted || iv.length !== 12 || tag.length !== 16 || encrypted.length === 0) {
      throw new Error("El token guardado de Google Calendar no tiene un formato válido.");
    }
    const decipher = createDecipheriv("aes-256-gcm", calendarTokenKey(encodedKey), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  } catch {
    throw new Error("No se pudo descifrar la conexión de Google Calendar; revisa la clave del servidor.");
  }
}

export async function intercambiarCodigoCalendar(
  configuracion,
  { code, codeVerifier, nonce },
  oauthClientFactory = null
) {
  const cliente = crearClienteOAuthCalendar(configuracion, oauthClientFactory);
  const { tokens } = await cliente.getToken({
    code,
    codeVerifier,
    redirect_uri: configuracion.googleCalendarRedirectUri
  });
  if (!tokens.id_token) throw new Error("Google no devolvió una identidad verificada.");
  const ticket = await cliente.verifyIdToken({
    idToken: tokens.id_token,
    audience: configuracion.googleClientId
  });
  const identidad = ticket.getPayload();
  const email = typeof identidad?.email === "string" ? identidad.email.trim().toLowerCase() : "";
  const scopes = String(tokens.scope || "").split(/\s+/).filter(Boolean);
  if (
    !identidad?.sub ||
    !identidad.email_verified ||
    !GOOGLE_ISSUERS.has(identidad.iss) ||
    identidad.nonce !== nonce ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    (scopes.length && !scopes.includes("https://www.googleapis.com/auth/calendar.events"))
  ) {
    throw new Error("Google no concedió los permisos necesarios para Calendar.");
  }
  return {
    email,
    refreshToken: tokens.refresh_token || null,
    scope: scopes.join(" ") || GOOGLE_CALENDAR_SCOPES.join(" ")
  };
}

export function crearClienteAutorizadoCalendar(configuracion, refreshToken, oauthClientFactory = null) {
  const cliente = crearClienteOAuthCalendar(configuracion, oauthClientFactory);
  cliente.setCredentials({ refresh_token: refreshToken });
  return cliente;
}
