import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { leerJsonCuerpo } from "../http/request-body.js";
import { enviarJson } from "../http/response.js";

const SCOPES = ["openid", "email", "profile"];
const MAX_PENDING_LOGINS = 500;
const LOGIN_STATE_TTL_MS = 10 * 60 * 1000;
const PATRON_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PATRON_ID_PESTANA = /^[A-Za-z0-9_-]{32,64}$/;
const PATRON_ENLACE_ADMIN = /^[A-Za-z0-9_-]{43}$/;
const RUTAS_RETORNO_PERMITIDAS = new Set(["/resumen", "/agenda", "/dinero", "/historial", "/admin"]);

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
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

function normalizarRutaRetorno(ruta) {
  if (ruta === "/") return "/resumen";
  return RUTAS_RETORNO_PERMITIDAS.has(ruta) ? ruta : "/resumen";
}

function redirigir(
  res,
  estado,
  stateCookieName,
  secureCookies,
  rutaRetorno = "/resumen",
  sessionCookieName = null,
  adminSetupToken = null
) {
  const fragmentoConfiguracion = adminSetupToken
    ? `#setup=${encodeURIComponent(adminSetupToken)}`
    : "";
  res.writeHead(303, {
    Location: `${rutaRetorno}?auth=${estado}${fragmentoConfiguracion}`,
    "Set-Cookie": [
      ...(sessionCookieName ? [cookieSesion(sessionCookieName, "", { secure: secureCookies, maxAge: 0 })] : []),
      ...(stateCookieName ? [cookieSesion(stateCookieName, "", { secure: secureCookies, maxAge: 0 })] : [])
    ],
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

/**
 * Crea el componente de autenticación Google, sesiones y protección CSRF.
 * @param {Object} configuracion Configuración OAuth y de sesiones.
 * @param {Object} db Adaptador de usuarios y sesiones PostgreSQL.
 * @param {Object|null} oauthClientForTests Cliente OAuth reemplazable por pruebas.
 * @returns {{handleRequest: Function, getSession: Function, validateProtectedRequest: Function}}
 * @throws {Error} Puede rechazar configuración inválida en las rutas.
 * @sideeffect Conserva estados OAuth temporales y crea/elimina sesiones en PostgreSQL.
 */
export function crearAutenticacionGoogle(configuracion, db, oauthClientForTests = null) {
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
    redirectUriValida
  );
  const oauthClient = oauthConfigurado
    ? oauthClientForTests || new OAuth2Client(
        configuracion.googleClientId,
        configuracion.googleClientSecret,
        configuracion.googleRedirectUri
      )
    : null;
  const cookieNombreLegado = configuracion.secureCookies
    ? "__Host-fisioclara-session"
    : "fisioclara-session";
  const cookieNombrePrefijo = `${cookieNombreLegado}-`;
  const stateCookieNombreLegado = configuracion.secureCookies
    ? "__Host-fisioclara-oauth-state"
    : "fisioclara-oauth-state";
  const stateCookiePrefijo = `${stateCookieNombreLegado}-`;
  const nombreCookieSesion = (tabIdHash) => `${cookieNombrePrefijo}${tabIdHash}`;
  const nombreCookieEstadoOAuth = (tabIdHash) => `${stateCookiePrefijo}${tabIdHash}`;
  const loginsPendientes = new Map();
  const estadosConsumidos = new Set();
  const secretoEstado = configuracion.oauthStateSecret || configuracion.googleClientSecret || "";
  const claveEstado = secretoEstado
    ? createHash("sha256").update("fisioclara-oauth-state:").update(secretoEstado).digest()
    : null;

  function registrarEstadoConsumido(estado) {
    estadosConsumidos.add(estado);
    while (estadosConsumidos.size > MAX_PENDING_LOGINS) {
      estadosConsumidos.delete(estadosConsumidos.values().next().value);
    }
  }

  function cifrarEstadoOAuth(datos) {
    if (!claveEstado) return randomBytes(32).toString("base64url");
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", claveEstado, iv);
    const carga = JSON.stringify({
      n: datos.nonce,
      v: datos.codeVerifier,
      t: datos.tabIdHash,
      r: datos.rutaRetorno,
      ...(datos.adminSetupToken ? { a: datos.adminSetupToken } : {}),
      e: datos.expira
    });
    const cifrado = Buffer.concat([cipher.update(carga, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${cifrado.toString("base64url")}`;
  }

  function descifrarEstadoOAuth(estado) {
    if (!claveEstado || typeof estado !== "string" || !estado.startsWith("v1.")) return null;
    const partes = estado.split(".");
    if (partes.length !== 4) return null;
    try {
      const iv = Buffer.from(partes[1], "base64url");
      const tag = Buffer.from(partes[2], "base64url");
      const cifrado = Buffer.from(partes[3], "base64url");
      if (iv.length !== 12 || tag.length !== 16 || cifrado.length === 0) return null;
      const decipher = createDecipheriv("aes-256-gcm", claveEstado, iv);
      decipher.setAuthTag(tag);
      const plano = Buffer.concat([decipher.update(cifrado), decipher.final()]).toString("utf8");
      const parsed = JSON.parse(plano);
      if (
        !parsed ||
        typeof parsed.n !== "string" ||
        typeof parsed.v !== "string" ||
        typeof parsed.t !== "string" ||
        !Number.isFinite(parsed.e)
      ) {
        return null;
      }
      return {
        nonce: parsed.n,
        codeVerifier: parsed.v,
        tabIdHash: parsed.t,
        rutaRetorno: normalizarRutaRetorno(parsed.r),
        adminSetupToken: typeof parsed.a === "string" ? parsed.a : null,
        expira: parsed.e
      };
    } catch {
      return null;
    }
  }

  function limpiarLoginsPendientes() {
    const ahora = Date.now();
    for (const [estado, login] of loginsPendientes) {
      if (login.expira <= ahora) loginsPendientes.delete(estado);
    }
    while (loginsPendientes.size >= MAX_PENDING_LOGINS) {
      loginsPendientes.delete(loginsPendientes.keys().next().value);
    }
  }

  async function prepararLogin({ tabId, rutaRetorno, adminSetupToken = null }) {
    limpiarLoginsPendientes();
    const nonce = randomBytes(32).toString("base64url");
    const { codeVerifier, codeChallenge } = await oauthClient.generateCodeVerifierAsync();
    const tabIdHash = hashToken(tabId);
    const datosLogin = {
      nonce,
      codeVerifier,
      tabIdHash,
      rutaRetorno: normalizarRutaRetorno(rutaRetorno),
      adminSetupToken,
      expira: Date.now() + LOGIN_STATE_TTL_MS
    };
    const estado = cifrarEstadoOAuth(datosLogin);
    loginsPendientes.set(estado, datosLogin);
    const authorizationUrl = oauthClient.generateAuthUrl({
      access_type: "online",
      include_granted_scopes: false,
      prompt: "select_account",
      scope: SCOPES,
      state: estado,
      nonce,
      code_challenge: codeChallenge,
      code_challenge_method: "S256"
    });
    return { estado, authorizationUrl };
  }

  function consumirLoginPendiente(estado) {
    if (!estado || estadosConsumidos.has(estado)) return null;
    const local = loginsPendientes.get(estado);
    if (local) {
      loginsPendientes.delete(estado);
      registrarEstadoConsumido(estado);
      return local;
    }
    const stateless = descifrarEstadoOAuth(estado);
    if (!stateless) return null;
    registrarEstadoConsumido(estado);
    return stateless;
  }

  function obtenerTokenSesion(req, tabIdHash) {
    const nombreCookiePestana = nombreCookieSesion(tabIdHash);
    const tokenPestana = leerCookie(req, nombreCookiePestana);
    if (typeof tokenPestana === "string" && /^[A-Za-z0-9_-]{40,}$/.test(tokenPestana)) {
      return { token: tokenPestana, cookieName: nombreCookiePestana };
    }
    const tokenLegado = leerCookie(req, cookieNombreLegado);
    if (typeof tokenLegado === "string" && /^[A-Za-z0-9_-]{40,}$/.test(tokenLegado)) {
      return { token: tokenLegado, cookieName: cookieNombreLegado };
    }
    return { token: "", cookieName: nombreCookiePestana };
  }

  async function obtenerSesion(req) {
    if (!configuracion.authRequired) return { email: null, name: null };
    const idPestana = req.headers["x-fisioclara-tab-id"];
    if (typeof idPestana !== "string" || !PATRON_ID_PESTANA.test(idPestana)) return null;
    const tabIdHash = hashToken(idPestana);
    const { token } = obtenerTokenSesion(req, tabIdHash);
    if (!token) return null;
    const tokenHash = hashToken(token);
    return db.getAuthSession(tokenHash, tabIdHash);
  }

  async function obtenerSesionParaTab(req, tabId) {
    if (!PATRON_ID_PESTANA.test(tabId || "")) return null;
    return obtenerSesion({
      ...req,
      headers: { ...req.headers, "x-fisioclara-tab-id": tabId }
    });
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
        configured: Boolean(oauthConfigurado),
        email: sesion?.email || null,
        name: sesion?.name || null,
        userId: sesion?.userId || null,
        role: sesion?.role || null,
        csrfToken: sesion?.csrfToken || null
      });
      return true;
    }

    if (ruta === "/api/auth/google" && ["GET", "POST"].includes(req.method)) {
      if (!oauthClient) {
        enviarJson(res, 503, { error: "El inicio de sesión con Google aún no está configurado." });
        return true;
      }
      let idPestana;
      let rutaRetorno;
      let adminSetupToken = null;
      if (req.method === "POST") {
        let body;
        try {
          body = await leerJsonCuerpo(req, configuracion.maxBodyBytes || 4096);
        } catch (error) {
          enviarJson(res, error.statusCode || 400, { error: error.message });
          return true;
        }
        if (
          !body ||
          typeof body !== "object" ||
          Array.isArray(body) ||
          Object.keys(body).some((key) => !["tabId", "returnTo", "setupToken"].includes(key)) ||
          typeof body.setupToken !== "string" ||
          !PATRON_ENLACE_ADMIN.test(body.setupToken) ||
          body.returnTo !== "/admin"
        ) {
          enviarJson(res, 400, { error: "El enlace de activación no es válido." });
          return true;
        }
        let expectedOrigin = "";
        try {
          expectedOrigin = new URL(configuracion.googleRedirectUri).origin;
        } catch {
          expectedOrigin = "";
        }
        if (!expectedOrigin || req.headers.origin !== expectedOrigin) {
          enviarJson(res, 403, { error: "La solicitud de activación debe provenir de FisioClara." });
          return true;
        }
        adminSetupToken = body.setupToken;
        const tokenValido = await db.validateInitialAdminSetupLink(hashToken(adminSetupToken));
        if (!tokenValido) {
          enviarJson(res, 410, { error: "El enlace venció o ya fue utilizado. Solicita uno nuevo al instalador." });
          return true;
        }
        idPestana = body.tabId;
        rutaRetorno = body.returnTo;
      } else {
        idPestana = url.searchParams.get("tabId") || "";
        rutaRetorno = url.searchParams.get("returnTo");
      }
      if (!PATRON_ID_PESTANA.test(idPestana)) {
        enviarJson(res, 400, { error: "No se pudo identificar esta pestaña. Recarga la aplicación e inténtalo de nuevo." });
        return true;
      }
      const tabIdHash = hashToken(idPestana);
      const stateCookieName = nombreCookieEstadoOAuth(tabIdHash);
      const { estado, authorizationUrl } = await prepararLogin({
        tabId: idPestana,
        rutaRetorno,
        adminSetupToken
      });
      if (req.method === "POST") {
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Set-Cookie": cookieSesion(stateCookieName, estado, {
            secure: configuracion.secureCookies,
            maxAge: LOGIN_STATE_TTL_MS / 1000
          }),
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer"
        });
        res.end(JSON.stringify({ authorizationUrl }));
        return true;
      }
      res.writeHead(302, {
        Location: authorizationUrl,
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
      const login = consumirLoginPendiente(estado);
      if (!login || login.expira <= Date.now()) {
        redirigir(res, "error", null, configuracion.secureCookies);
        return true;
      }
      const stateCookieName = nombreCookieEstadoOAuth(login.tabIdHash);
      const stateToken =
        leerCookie(req, stateCookieName) ||
        leerCookie(req, stateCookieNombreLegado);
      if (!compararTokens(stateToken, estado)) {
        redirigir(res, "error", stateCookieName, configuracion.secureCookies);
        return true;
      }
      const sessionCookieName = nombreCookieSesion(login.tabIdHash);
      if (url.searchParams.has("error")) {
        redirigir(
          res,
          "cancelled",
          stateCookieName,
          configuracion.secureCookies,
          login.rutaRetorno,
          null,
          login.adminSetupToken
        );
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
        const correo = typeof identidad?.email === "string" ? identidad.email.trim().toLowerCase() : "";
        const emisorValido = ["https://accounts.google.com", "accounts.google.com"].includes(identidad?.iss);
        if (
          !identidad?.sub ||
          !identidad.email_verified ||
          !emisorValido ||
          identidad.nonce !== login.nonce ||
          !PATRON_CORREO.test(correo)
        ) {
          redirigir(
            res,
            "denied",
            stateCookieName,
            configuracion.secureCookies,
            login.rutaRetorno,
            sessionCookieName,
            login.adminSetupToken
          );
          return true;
        }

        const datosIdentidad = {
          googleSub: identidad.sub,
          email: correo,
          name: identidad.name || correo
        };
        if (configuracion.initialAdminEmail) {
          datosIdentidad.initialAdminEmail = configuracion.initialAdminEmail;
        }
        if (login.adminSetupToken) {
          datosIdentidad.adminSetupTokenHash = hashToken(login.adminSetupToken);
        }
        const usuario = await db.findOrCreateGoogleUser(datosIdentidad);
        login.adminSetupToken = null;
        if (usuario.status !== "activo") {
          const estadoAcceso = usuario.status === "bloqueado" ? "blocked" : "pending";
          redirigir(
            res,
            estadoAcceso,
            stateCookieName,
            configuracion.secureCookies,
            login.rutaRetorno,
            sessionCookieName
          );
          return true;
        }
        await db.ensureUserState(usuario.id);
        const tokenSesion = randomBytes(32).toString("base64url");
        const csrfToken = randomBytes(32).toString("base64url");
        const expiresAt = new Date(Date.now() + configuracion.sessionTtlSeconds * 1000);
        const tokenHash = hashToken(tokenSesion);
        await db.createAuthSession({
          tokenHash,
          csrfToken,
          userId: usuario.id,
          name: usuario.name,
          expiresAt,
          tabIdHash: login.tabIdHash
        });
        res.writeHead(303, {
          Location: login.rutaRetorno,
          "Set-Cookie": [
            cookieSesion(sessionCookieName, tokenSesion, {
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
        const enlaceInvalido = error.code === "ADMIN_SETUP_LINK_INVALID";
        redirigir(
          res,
          enlaceInvalido ? "setup_invalid" : "error",
          stateCookieName,
          configuracion.secureCookies,
          login.rutaRetorno,
          null,
          enlaceInvalido ? null : login.adminSetupToken
        );
      }
      return true;
    }

    if (ruta === "/api/auth/logout" && req.method === "POST") {
      if (configuracion.authRequired) {
        const idPestana = req.headers["x-fisioclara-tab-id"];
        if (typeof idPestana !== "string" || !PATRON_ID_PESTANA.test(idPestana)) {
          enviarJson(res, 401, { error: "Esta sesión pertenece a otra pestaña o ya no está activa." });
          return true;
        }
        const { token, cookieName } = obtenerTokenSesion(req, hashToken(idPestana));
        const sesion = await obtenerSesion(req);
        if (!sesion) {
          enviarJson(res, 401, { error: "Esta sesión pertenece a otra pestaña o ya no está activa." });
          return true;
        }
        if (!validarSolicitudProtegida(req, sesion)) {
          enviarJson(res, 403, { error: "La solicitud no superó la validación de seguridad." });
          return true;
        }
        if (token && /^[A-Za-z0-9_-]{40,}$/.test(token)) {
          await db.deleteAuthSession(hashToken(token));
        }
        res.writeHead(204, {
          "Set-Cookie": cookieSesion(cookieName, "", {
            secure: configuracion.secureCookies,
            maxAge: 0
          }),
          "Cache-Control": "no-store"
        });
        res.end();
        return true;
      }
      res.writeHead(204, {
        "Set-Cookie": cookieSesion(cookieNombreLegado, "", {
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
    getSessionForTab: obtenerSesionParaTab,
    validateProtectedRequest: validarSolicitudProtegida
  };
}