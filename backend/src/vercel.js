import { crearBaseDatos } from "../../database/src/postgres.js";
import { crearAutenticacionGoogle } from "./auth/google.js";
import { cargarConfiguracion } from "./config.js";
import { crearProcesadorGastosRecurrentes } from "./finance/recurring-expenses.js";
import { crearErrorPublico } from "./http/errors.js";
import { enviarJson } from "./http/response.js";
import { crearSolicitudManejador } from "./router.js";

function resolverHost(req) {
  const forwarded = req?.headers?.["x-forwarded-host"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",", 1)[0].trim();
  }
  const host = req?.headers?.host;
  if (typeof host === "string" && host.trim()) {
    return host.trim();
  }
  return (process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "").trim();
}

/**
 * Resuelve la configuración efectiva para ejecución serverless en Vercel.
 * @param {Object} [req] Solicitud HTTP entrante usada como respaldo para inferir el dominio público.
 * @param {Object} [overrides] Sobrescrituras opcionales para pruebas.
 * @returns {Object} Configuración validada para Vercel y PostgreSQL.
 */
export function cargarConfiguracionVercel(req = null, overrides = {}) {
  const configOverrides = { ...overrides };
  if (configOverrides.secureCookies === undefined && process.env.VERCEL === "1") {
    configOverrides.secureCookies = true;
  }
  if (configOverrides.trustProxyHeaders === undefined && process.env.VERCEL === "1") {
    configOverrides.trustProxyHeaders = true;
  }
  if (configOverrides.googleRedirectUri === undefined && !process.env.GOOGLE_REDIRECT_URI) {
    const host = resolverHost(req);
    if (host) {
      const esLocal = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
      const protocolo = esLocal ? "http" : "https";
      configOverrides.googleRedirectUri = `${protocolo}://${host}/api/auth/google/callback`;
    }
  }
  return cargarConfiguracion(configOverrides);
}

/**
 * Crea un manejador serverless reutilizable entre invocaciones calientes en Vercel.
 * @param {Object} [dependencias] Dependencias inyectables (`crearDb`, `cargarConfig`, `poolMax`).
 * @returns {Function} Manejador asíncrono `(req, res) => Promise<void>`.
 */
export function crearManejadorVercel({
  crearDb = crearBaseDatos,
  cargarConfig = cargarConfiguracionVercel,
  poolMax = 4
} = {}) {
  let contextoPromise = null;

  async function inicializar(req) {
    const configuracion = cargarConfig(req);
    const db = await crearDb(configuracion.databaseUrl, {
      migrationDatabaseUrl: configuracion.migrationDatabaseUrl,
      schema: configuracion.databaseSchema,
      dropSchemaOnClose: false,
      poolMax
    });
    try {
      if (configuracion.authRequired && configuracion.allowedGoogleEmail) {
        await db.ensureAuthorizedGoogleUser(configuracion.allowedGoogleEmail);
      }
      const procesarGastosRecurrentes = crearProcesadorGastosRecurrentes(db);
      const auth = crearAutenticacionGoogle(configuracion, db);
      const manejarSolicitud = crearSolicitudManejador({
        db,
        config: configuracion,
        auth,
        procesarGastosRecurrentes
      });
      return { db, manejarSolicitud };
    } catch (error) {
      await db.close();
      throw error;
    }
  }

  return async function manejarVercelSolicitud(req, res) {
    try {
      if (!contextoPromise) {
        contextoPromise = inicializar(req).catch((error) => {
          contextoPromise = null;
          throw error;
        });
      }
      const { manejarSolicitud } = await contextoPromise;
      await manejarSolicitud(req, res);
    } catch (error) {
      console.error("Error en función serverless:", error);
      if (!res.headersSent) {
        const { statusCode, body } = crearErrorPublico(error);
        enviarJson(res, statusCode, body);
      }
    }
  };
}

const manejadorPredeterminado = crearManejadorVercel();

/**
 * Punto de entrada serverless por defecto para Vercel Functions (`/api/*`).
 * @param {Object} req Solicitud HTTP entrante.
 * @param {Object} res Respuesta HTTP saliente.
 * @returns {Promise<void>}
 */
export default function manejarVercel(req, res) {
  return manejadorPredeterminado(req, res);
}
