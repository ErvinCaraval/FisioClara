import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { enviarJson } from "../http/response.js";

const SCOPES = ["openid", "email", "profile"];
const MAX_PENDING_LOGINS = 500;
const LOGIN_STATE_TTL_MS = 10 * 60 * 1000;
const PATRON_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function normalizarCorreosPermitidos(valor) {
  if (typeof valor !== "string") return [];
  return valor.split(",").map((correo) => correo.trim().toLowerCase()).filter(Boolean);
}

export function correoGooglePermitido(correo, listaCorreos) {
  const correosPermitidos = normalizarCorreosPermitidos(listaCorreos);
  const correoNormalizado = typeof correo === "string" ? correo.trim().toLowerCase() : "";
  return correosPermitidos.includes(correoNormalizado);
}

function leerCookie(req, nombre) {
  const cookies = (req.headers.cookie || "").split(";");
  const entrada = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${nombre}=`));
  return entrada ? entrada.slice(nombre.length + 1) : "";
}

function cookieSesion(nombre, token, { secure, maxAge }) {
  return [
    `${nombre}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
    ...(secure ? ["Secure"] : [])
  ].join("; ");
}

function redirigir(res, estado, stateCookieName, secureCookies) {
  res.writeHead(303, {
    Location: `/?auth=${estado}`,
    "Set-Cookie": cookieSesion(stateCookieName, "", { secure: secureCookies, maxAge: 0 }),
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer"
  });
  res.end();
}

function compararTokens(tokenRecibido, tokenEsperado) {
  if (typeof tokenRecibido !== "string" || typeof tokenEsperado !== "string") return false;
  const recibido = Buffer.from(tokenRecibido);
  const esperado = Buffer.from(tokenEsperado);
  return recibido.length === esperado.length && timingSafeEqual(recibido, esperado);
}

export function crearAutenticacionGoogle(configuracion, db) {
  const correosPermitidos = normalizarCorreosPermitidos(configuracion.allowedGoogleEmail);
  const listaCorreosValida = correosPermitidos.length > 0 &&
    correosPermitidos.every((correo) => PATRON_CORREO.test(correo));
  let redirectUriValida = false;
  try {
    const redirectUri = new URL(configuracion.googleRedirectUri);
    const esLocal = ["localhost", "127.0.0.1", "::1"].includes(redirectUri.hostname);
    redirectUriValida =
      redirectUri.pathname === "/api/auth/google/callback" &&
      (redirectUri.protocol === "https:" || (!configuracion.secureCookies && esLocal && redirectUri.protocol === "http:"));
  } catch {
    redirectUriValida = false;
  }
  const oauthConfigurado = Boolean(
    configuracion.googleClientId &&
    configuracion.googleClientSecret &&
    redirectUriValida &&
    listaCorreosValida
  );
  const oauthClient = oauthConfigurado
    ? new OAuth2Client(
        configuracion.googleClientId,
        configuracion.googleClientSecret,
        configuracion.googleRedirectUri
      )
    : null;
  const cookieNombre = configuracion.secureCookies
    ? "__Host-fisioclara-session"
    : "fisioclara-session";
  const stateCookieName = configuracion.secureCookies
    ? "__Host-fisioclara-oauth-state"
    : "fisioclara-oauth-state";
  const loginsPendientes = new Map();

  function limpiarLoginsPendientes() {
    const ahora = Date.now();
    for (const [estado, login] of loginsPendientes) {
      if (login.expira <= ahora) loginsPendientes.delete(estado);
    }
    while (loginsPendientes.size >= MAX_PENDING_LOGINS) {
      loginsPendientes.delete(loginsPendientes.keys().next().value);
    }
  }

  async function obtenerSesion(req) {
    if (!configuracion.authRequired) return { email: null, name: null };
    const token = leerCookie(req, cookieNombre);
    if (!token || !/^[A-Za-z0-9_-]{40,}$/.test(token)) return null;
    const tokenHash = hashToken(token);
    const sesion = await db.getAuthSession(tokenHash);
    if (!sesion) return null;
    if (!correoGooglePermitido(sesion.email, configuracion.allowedGoogleEmail)) {
      await db.deleteAuthSession(tokenHash);
      return null;
    }
    return sesion;
  }

  async function manejarSolicitud(req, res, url) {
    const ruta = url.pathname;
    if (ruta === "/api/auth/session" && req.method === "GET") {
      if (!configuracion.authRequired) {
        enviarJson(res, 200, { authenticated: true, configured: false, email: null, name: null });
        return true;
      }
      const sesion = await obtenerSesion(req);
      enviarJson(res, 200, {
        authenticated: Boolean(sesion),
        configured: oauthConfigurado,
        email: sesion?.email || null,
        name: sesion?.name || null,
        csrfToken: sesion?.csrfToken || null
      });
      return true;
    }

    if (ruta === "/api/auth/google" && req.method === "GET") {
      if (!oauthClient) {
        enviarJson(res, 503, { error: "El inicio de sesión con Google aún no está configurado." });
        return true;
      }
      limpiarLoginsPendientes();
      const estado = randomBytes(32).toString("base64url");
      const nonce = randomBytes(32).toString("base64url");
      const { codeVerifier, codeChallenge } = await oauthClient.generateCodeVerifierAsync();
      loginsPendientes.set(estado, {
        nonce,
        codeVerifier,
        expira: Date.now() + LOGIN_STATE_TTL_MS
      });
      const urlGoogle = oauthClient.generateAuthUrl({
        access_type: "online",
        include_granted_scopes: false,
        prompt: "select_account",
        scope: SCOPES,
        state: estado,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: "S256"
      });
      res.writeHead(302, {
        Location: urlGoogle,
        "Set-Cookie": cookieSesion(stateCookieName, estado, {
          secure: configuracion.secureCookies,
          maxAge: LOGIN_STATE_TTL_MS / 1000
        }),
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer"
      });
      res.end();
      return true;
    }

    if (ruta === "/api/auth/google/callback" && req.method === "GET") {
      if (!oauthClient) {
        enviarJson(res, 503, { error: "El inicio de sesión con Google aún no está configurado." });
        return true;
      }
      const estado = url.searchParams.get("state") || "";
      const login = loginsPendientes.get(estado);
      loginsPendientes.delete(estado);
      if (!login || login.expira <= Date.now() || !compararTokens(leerCookie(req, stateCookieName), estado)) {
        redirigir(res, "error", stateCookieName, configuracion.secureCookies);
        return true;
      }
      if (url.searchParams.has("error")) {
        redirigir(res, "cancelled", stateCookieName, configuracion.secureCookies);
        return true;
      }

      try {
        const codigo = url.searchParams.get("code");
        if (!codigo) throw new Error("Google no devolvió un código de autorización.");
        const { tokens } = await oauthClient.getToken({
          code: codigo,
          codeVerifier: login.codeVerifier,
          redirect_uri: configuracion.googleRedirectUri
        });
        if (!tokens.id_token) throw new Error("Google no devolvió una identidad verificada.");
        const ticket = await oauthClient.verifyIdToken({
          idToken: tokens.id_token,
          audience: configuracion.googleClientId
        });
        const identidad = ticket.getPayload();
        const correo = identidad?.email?.toLowerCase();
        const emisorValido = ["https://accounts.google.com", "accounts.google.com"].includes(identidad?.iss);
        if (
          !identidad?.sub ||
          !identidad.email_verified ||
          !emisorValido ||
          identidad.nonce !== login.nonce ||
          !correoGooglePermitido(correo, configuracion.allowedGoogleEmail)
        ) {
          redirigir(res, "denied", stateCookieName, configuracion.secureCookies);
          return true;
        }

        const tokenSesion = randomBytes(32).toString("base64url");
        const csrfToken = randomBytes(32).toString("base64url");
        const expiresAt = new Date(Date.now() + configuracion.sessionTtlSeconds * 1000);
        await db.createAuthSession({
          tokenHash: hashToken(tokenSesion),
          csrfToken,
          email: correo,
          name: identidad.name || correo,
          expiresAt
        });
        res.writeHead(303, {
          Location: "/",
          "Set-Cookie": [
            cookieSesion(cookieNombre, tokenSesion, {
              secure: configuracion.secureCookies,
              maxAge: configuracion.sessionTtlSeconds
            }),
            cookieSesion(stateCookieName, "", {
              secure: configuracion.secureCookies,
              maxAge: 0
            })
          ],
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer"
        });
        res.end();
      } catch (error) {
        console.error("Falló la autenticación de Google:", error.name || "Error");
        redirigir(res, "error", stateCookieName, configuracion.secureCookies);
      }
      return true;
    }

    if (ruta === "/api/auth/logout" && req.method === "POST") {
      if (configuracion.authRequired) {
        const token = leerCookie(req, cookieNombre);
        const sesion = await obtenerSesion(req);
        if (sesion && !validarSolicitudProtegida(req, sesion)) {
          enviarJson(res, 403, { error: "La solicitud no superó la validación de seguridad." });
          return true;
        }
        if (token && /^[A-Za-z0-9_-]{40,}$/.test(token)) {
          await db.deleteAuthSession(hashToken(token));
        }
      }
      res.writeHead(204, {
        "Set-Cookie": cookieSesion(cookieNombre, "", {
          secure: configuracion.secureCookies,
          maxAge: 0
        }),
        "Cache-Control": "no-store"
      });
      res.end();
      return true;
    }
    return false;
  }

  function validarSolicitudProtegida(req, sesion) {
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return true;
    return compararTokens(req.headers["x-csrf-token"], sesion?.csrfToken);
  }

  return {
    configured: oauthConfigurado,
    handleRequest: manejarSolicitud,
    getSession: obtenerSesion,
    validateProtectedRequest: validarSolicitudProtegida
  };
}