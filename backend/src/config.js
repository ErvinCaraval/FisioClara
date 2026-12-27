import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVIDOR_ROOT = path.resolve(__dirname, "..");

/**
 * Construye y valida la configuración efectiva del servidor.
 * @param {Object} overrides Valores explícitos usados por pruebas o arranque.
 * @returns {Object} Configuración normalizada para HTTP, OAuth, sesiones y PostgreSQL.
 * @throws {Error} Si la configuración combina valores incompatibles o contiene formatos inválidos.
 * @sideeffect Lee variables de entorno y resuelve rutas HTTPS relativas al backend.
 */
export function cargarConfiguracion(overrides = {}) {
  const isProduction = process.env.NODE_ENV === "production";
  const authRequired = overrides.authRequired ?? process.env.FISIOCLARA_AUTH_REQUIRED !== "false";
  const allowedGoogleEmail = (overrides.allowedGoogleEmail ?? process.env.FISIOCLARA_ALLOWED_EMAIL ?? "")
    .trim()
    .toLowerCase();
  const initialAdminEmail = (overrides.initialAdminEmail ?? process.env.FISIOCLARA_INITIAL_ADMIN_EMAIL ?? "")
    .trim()
    .toLowerCase();
  const httpsKeyFile = overrides.httpsKeyFile ?? process.env.HTTPS_KEY_FILE ?? "";
  const httpsCertFile = overrides.httpsCertFile ?? process.env.HTTPS_CERT_FILE ?? "";
  if (Boolean(httpsKeyFile) !== Boolean(httpsCertFile)) {
    throw new Error("HTTPS_KEY_FILE y HTTPS_CERT_FILE deben configurarse juntos.");
  }
  const httpsEnabled = Boolean(httpsKeyFile && httpsCertFile);
  const secureCookies = overrides.secureCookies ??
    (process.env.FISIOCLARA_SECURE_COOKIES === "true" || isProduction || httpsEnabled);
  const sessionTtlSeconds = Number(overrides.sessionTtlSeconds ?? 12 * 60 * 60);
  const databaseUrl = overrides.databaseUrl ?? process.env.DATABASE_URL;
  const googleRedirectUri = overrides.googleRedirectUri ?? process.env.GOOGLE_REDIRECT_URI ?? "";
  const googleCalendarRedirectUri =
    overrides.googleCalendarRedirectUri ??
    process.env.GOOGLE_CALENDAR_REDIRECT_URI ??
    googleRedirectUri.replace(
      /\/api\/auth\/google\/callback$/,
      "/api/calendar/google/callback"
    );
  const migrationDatabaseUrl =
    overrides.migrationDatabaseUrl ||
    process.env.DATABASE_MIGRATIONS_URL ||
    (overrides.databaseUrl === undefined ? process.env.DATABASE_URL_UNPOOLED : undefined) ||
    databaseUrl;

  if (isProduction && !authRequired) {
    throw new Error("La autenticación no se puede desactivar en producción.");
  }
  if (isProduction && !secureCookies) {
    throw new Error("Las cookies seguras son obligatorias en producción.");
  }
  if (allowedGoogleEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(allowedGoogleEmail)) {
    throw new Error("Los correos de Google configurados deben ser válidos.");
  }
  if (initialAdminEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(initialAdminEmail)) {
    throw new Error("FISIOCLARA_INITIAL_ADMIN_EMAIL debe contener un correo válido.");
  }
  if (!Number.isSafeInteger(sessionTtlSeconds) || sessionTtlSeconds < 300 || sessionTtlSeconds > 7 * 24 * 60 * 60) {
    throw new Error("La duración de la sesión debe estar entre 5 minutos y 7 días.");
  }

  return {
    host: overrides.host || process.env.HOST || "127.0.0.1",
    port: Number(overrides.port ?? process.env.PORT ?? 4175),
    databaseUrl,
    migrationDatabaseUrl,
    databaseSchema: overrides.schema ?? process.env.PG_SCHEMA ?? "public",
    dropSchemaOnClose: overrides.dropSchemaOnClose ?? false,
    trustProxyHeaders: overrides.trustProxyHeaders ?? process.env.FISIOCLARA_TRUST_PROXY_HEADERS === "true",
    httpsKeyFile: httpsKeyFile ? path.resolve(SERVIDOR_ROOT, httpsKeyFile) : "",
    httpsCertFile: httpsCertFile ? path.resolve(SERVIDOR_ROOT, httpsCertFile) : "",
    accessKey: overrides.accessKey ?? process.env.FISIOCLARA_ACCESS_KEY ?? "",
    authRequired,
    googleClientId: overrides.googleClientId ?? process.env.GOOGLE_CLIENT_ID ?? "",
    googleClientSecret: overrides.googleClientSecret ?? process.env.GOOGLE_CLIENT_SECRET ?? "",
    googleRedirectUri,
    googleCalendarRedirectUri,
    calendarTokenEncryptionKey:
      overrides.calendarTokenEncryptionKey ??
      process.env.FISIOCLARA_CALENDAR_TOKEN_KEY ??
      "",
    allowedGoogleEmail,
    initialAdminEmail,
    secureCookies,
    sessionTtlSeconds,
    maxBodyBytes: Number(overrides.maxBodyBytes ?? 2 * 1024 * 1024)
  };
}
