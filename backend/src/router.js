import { enviarJson } from "./http/response.js";
import { manejarApiSolicitud } from "./routes/api.js";

export function crearSolicitudManejador({
  db,
  config: configuracion,
  auth,
  procesarGastosRecurrentes
}) {
  return async function manejarSolicitud(req, res) {
    try {
      const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      if (!url.pathname.startsWith("/api/")) {
        enviarJson(res, 404, { error: "Ruta no encontrada." });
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
