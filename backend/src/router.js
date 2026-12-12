import { enviarJson } from "./http/response.js";
import { servirStatic } from "./http/static-files.js";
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
      if (url.pathname.startsWith("/api/")) {
        await manejarApiSolicitud({
          req,
          res,
          url,
          db,
          config: configuracion,
          auth,
          procesarGastosRecurrentes
        });
        return;
      }

      if (req.method !== "GET" && req.method !== "HEAD") {
        enviarJson(res, 405, { error: "Método no permitido." });
        return;
      }

      const rutaStatic = ["/admin", "/admin/"].includes(url.pathname) ? "/admin.html" : url.pathname;
      await servirStatic(res, configuracion.staticDir, rutaStatic);
    } catch (error) {
      const estado = error.statusCode || 500;
      const cuerpo = { error: error.message || "Error interno del servidor." };
      if (error.currentRevision !== undefined) cuerpo.currentRevision = error.currentRevision;
      if (estado >= 500) console.error("Error en servidor:", error);
      enviarJson(res, estado, cuerpo);
    }
  };
}
