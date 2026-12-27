import { crearErrorPublico } from "./http/errors.js";
import { crearLimitadorTasa, obtenerClaveCliente } from "./http/rate-limiter.js";
import { enviarJson } from "./http/response.js";
import { manejarApiSolicitud } from "./routes/api.js";

export { crearLimitadorTasa } from "./http/rate-limiter.js";

/**
 * Crea el manejador HTTP de rutas API y aplica límites de tasa.
 * @param {{db: Object, config: Object, auth: Object, procesarGastosRecurrentes: Function}} opciones Dependencias.
 * @returns {Function} Manejador asincrónico compatible con HTTP nativo.
 * @throws {Error} Convierte errores internos a respuestas JSON.
 * @sideeffect Envía respuestas HTTP y puede leer bases de datos.
 */
export function crearSolicitudManejador({
  db,
  config: configuracion,
  auth,
  procesarGastosRecurrentes
}) {
  const limitadorApi = crearLimitadorTasa({ maximo: 600, ventanaMs: 60_000 });
  const limitadorAuth = crearLimitadorTasa({ maximo: 20, ventanaMs: 10 * 60_000 });
  return async function manejarSolicitud(req, res) {
    try {
      const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      if (!url.pathname.startsWith("/api/")) {
        enviarJson(res, 404, { error: "Ruta no encontrada." });
        return;
      }
      const claveCliente = obtenerClaveCliente(req, {
        trustProxyHeaders: configuracion.trustProxyHeaders === true
      });
      const esRutaAuth =
        url.pathname === "/api/auth/google" ||
        url.pathname === "/api/auth/google/callback" ||
        url.pathname === "/api/auth/logout" ||
        url.pathname === "/api/calendar/google/connect" ||
        url.pathname === "/api/calendar/google/callback";
      const limite = esRutaAuth
        ? limitadorAuth.permitir(claveCliente)
        : limitadorApi.permitir(claveCliente);
      if (!limite.permitido) {
        res.writeHead(429, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "Retry-After": String(limite.reintentarEnSegundos)
        });
        res.end(JSON.stringify({ error: "Demasiadas solicitudes. Inténtalo nuevamente más tarde." }));
        return;
      }

      await manejarApiSolicitud({
        req,
        res,
        url,
        db,
        config: configuracion,
        auth,
        procesarGastosRecurrentes
      });
    } catch (error) {
      const { statusCode, body } = crearErrorPublico(error);
      if (statusCode >= 500) console.error("Error en servidor:", error);
      enviarJson(res, statusCode, body);
    }
  };
}
