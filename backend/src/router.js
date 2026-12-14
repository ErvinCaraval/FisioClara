import { enviarJson } from "./http/response.js";
import { manejarApiSolicitud } from "./routes/api.js";

/**
 * Crea un limitador en memoria por clave cliente.
 * @param {{maximo: number, ventanaMs: number, ahora?: Function}} opciones Configuración de ventana.
 * @returns {{permitir: Function}} Función que decide si una solicitud está permitida.
 * @sideeffect Conserva contadores temporales y elimina entradas expiradas.
 */
export function crearLimitadorTasa({ maximo, ventanaMs, ahora = () => Date.now() }) {
  const solicitudes = new Map();
  return {
    permitir(clave) {
      const instante = ahora();
      let registro = solicitudes.get(clave);
      if (!registro || registro.reiniciaEn <= instante) {
        registro = { cuenta: 0, reiniciaEn: instante + ventanaMs };
      }
      registro.cuenta += 1;
      solicitudes.set(clave, registro);
      if (solicitudes.size > 10000) {
        for (const [claveRegistro, valor] of solicitudes) {
          if (valor.reiniciaEn <= instante) solicitudes.delete(claveRegistro);
        }
      }
      return {
        permitido: registro.cuenta <= maximo,
        reintentarEnSegundos: Math.max(1, Math.ceil((registro.reiniciaEn - instante) / 1000))
      };
    }
  };
}

function obtenerClaveCliente(req) {
  const reenviado = req.headers["x-forwarded-for"];
  if (typeof reenviado === "string" && reenviado.trim()) {
    return reenviado.split(",", 1)[0].trim();
  }
  return req.socket?.remoteAddress || req.connection?.remoteAddress || "desconocido";
}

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
      const claveCliente = obtenerClaveCliente(req);
      const esRutaAuth =
        url.pathname === "/api/auth/google" ||
        url.pathname === "/api/auth/google/callback" ||
        url.pathname === "/api/auth/logout";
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
      const estado = error.statusCode || 500;
      const cuerpo = { error: error.message || "Error interno del servidor." };
      if (error.currentRevision !== undefined) cuerpo.currentRevision = error.currentRevision;
      if (estado >= 500) console.error("Error en servidor:", error);
      enviarJson(res, estado, cuerpo);
    }
  };
}
