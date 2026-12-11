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
  const secureCookies = overrides.secureCookies ??
    (process.env.FISIOCLARA_SECURE_COOKIES === "true" || isProduction);
  const sessionTtlSeconds = Number(overrides.sessionTtlSeconds ?? 12 * 60 * 60);

  if (isProduction && !authRequired) {
    throw new Error("La autenticación no se puede desactivar en producción.");
  }
  if (isProduction && !secureCookies) {
    throw new Error("Las cookies seguras son obligatorias en producción.");
  }
  if (!Number.isSafeInteger(sessionTtlSeconds) || sessionTtlSeconds < 300 || sessionTtlSeconds > 7 * 24 * 60 * 60) {
    throw new Error("La duración de la sesión debe estar entre 5 minutos y 7 días.");
  }

  return {
    host: overrides.host || process.env.HOST || "127.0.0.1",
    port: Number(overrides.port ?? process.env.PORT ?? 4175),
    databaseUrl: overrides.databaseUrl ?? process.env.DATABASE_URL,
    databaseSchema: overrides.schema ?? process.env.PG_SCHEMA ?? "public",
    dropSchemaOnClose: overrides.dropSchemaOnClose ?? false,
    staticDir: overrides.staticDir || process.env.FISIOCLARA_STATIC_DIR || predeterminadoStaticDir,
    accessKey: overrides.accessKey ?? process.env.FISIOCLARA_ACCESS_KEY ?? "",
    authRequired,
    googleClientId: overrides.googleClientId ?? process.env.GOOGLE_CLIENT_ID ?? "",
    googleClientSecret: overrides.googleClientSecret ?? process.env.GOOGLE_CLIENT_SECRET ?? "",
    googleRedirectUri: overrides.googleRedirectUri ?? process.env.GOOGLE_REDIRECT_URI ?? "",
    allowedGoogleEmail: (overrides.allowedGoogleEmail ?? process.env.FISIOCLARA_ALLOWED_EMAIL ?? "").trim().toLowerCase(),
    secureCookies,
    sessionTtlSeconds,
    maxBodyBytes: Number(overrides.maxBodyBytes ?? 2 * 1024 * 1024)
  };
}
