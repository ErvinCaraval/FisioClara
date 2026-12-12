import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVIDOR_ROOT = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(SERVIDOR_ROOT, "..");

export function cargarConfiguracion(overrides = {}) {
  const distDir = path.join(REPO_ROOT, "frontend", "dist");
  const devDir = path.join(REPO_ROOT, "frontend");
  const predeterminadoStaticDir = fs.existsSync(path.join(distDir, "index.html")) ? distDir : devDir;
  const isProduction = process.env.NODE_ENV === "production";
  const authRequired = overrides.authRequired ?? process.env.FISIOCLARA_AUTH_REQUIRED !== "false";
  const allowedGoogleEmail = (overrides.allowedGoogleEmail ?? process.env.FISIOCLARA_ALLOWED_EMAIL ?? "")
    .trim()
    .toLowerCase();
  const adminGoogleEmail = (overrides.adminGoogleEmail ?? process.env.FISIOCLARA_ADMIN_EMAIL ?? allowedGoogleEmail)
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

  if (isProduction && !authRequired) {
    throw new Error("La autenticación no se puede desactivar en producción.");
  }
  if (isProduction && !secureCookies) {
    throw new Error("Las cookies seguras son obligatorias en producción.");
  }
  if (authRequired && !adminGoogleEmail) {
    throw new Error("Configura FISIOCLARA_ADMIN_EMAIL o FISIOCLARA_ALLOWED_EMAIL para designar al administrador inicial.");
  }
  if (
    (allowedGoogleEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(allowedGoogleEmail)) ||
    (adminGoogleEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminGoogleEmail))
  ) {
    throw new Error("Los correos de Google configurados deben ser válidos.");
  }
  if (!Number.isSafeInteger(sessionTtlSeconds) || sessionTtlSeconds < 300 || sessionTtlSeconds > 7 * 24 * 60 * 60) {
    throw new Error("La duración de la sesión debe estar entre 5 minutos y 7 días.");
  }

  return {
    host: overrides.host || process.env.HOST || "127.0.0.1",
    port: Number(overrides.port ?? process.env.PORT ?? 4175),
    databaseUrl: overrides.databaseUrl ?? process.env.DATABASE_URL,
    migrationDatabaseUrl: overrides.migrationDatabaseUrl ??
      process.env.DATABASE_MIGRATIONS_URL ??
      overrides.databaseUrl ??
      process.env.DATABASE_URL,
    databaseSchema: overrides.schema ?? process.env.PG_SCHEMA ?? "public",
    dropSchemaOnClose: overrides.dropSchemaOnClose ?? false,
    httpsKeyFile: httpsKeyFile ? path.resolve(SERVIDOR_ROOT, httpsKeyFile) : "",
    httpsCertFile: httpsCertFile ? path.resolve(SERVIDOR_ROOT, httpsCertFile) : "",
    staticDir: overrides.staticDir || process.env.FISIOCLARA_STATIC_DIR || predeterminadoStaticDir,
    accessKey: overrides.accessKey ?? process.env.FISIOCLARA_ACCESS_KEY ?? "",
    authRequired,
    googleClientId: overrides.googleClientId ?? process.env.GOOGLE_CLIENT_ID ?? "",
    googleClientSecret: overrides.googleClientSecret ?? process.env.GOOGLE_CLIENT_SECRET ?? "",
    googleRedirectUri: overrides.googleRedirectUri ?? process.env.GOOGLE_REDIRECT_URI ?? "",
    allowedGoogleEmail,
    adminGoogleEmail,
    secureCookies,
    sessionTtlSeconds,
    maxBodyBytes: Number(overrides.maxBodyBytes ?? 2 * 1024 * 1024)
  };
}
