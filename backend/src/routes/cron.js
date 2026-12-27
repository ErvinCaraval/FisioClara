import { timingSafeEqual } from "node:crypto";
import { procesarGastosRecurrentesTodos } from "../finance/recurring-expenses.js";
import { procesarColasGoogleCalendarTodos } from "../calendar/google-calendar-sync.js";
import { enviarJson } from "../http/response.js";

function tokensCoinciden(recibido, esperado) {
  if (typeof recibido !== "string" || typeof esperado !== "string") return false;
  const bufRecibido = Buffer.from(recibido);
  const bufEsperado = Buffer.from(esperado);
  return bufRecibido.length === bufEsperado.length && timingSafeEqual(bufRecibido, bufEsperado);
}

/**
 * Ejecuta la tarea programada de gastos recurrentes autenticada mediante `CRON_SECRET`.
 * @param {{req: Object, res: Object, pathname: string, db: Object, procesarGastosRecurrentes?: Function, cronSecret?: string}} contexto Solicitud HTTP y dependencias.
 * @returns {Promise<boolean>} `true` si la ruta correspondía al endpoint de cron y fue atendida.
 */
export async function manejarCronRutas({
  req,
  res,
  pathname,
  db,
  configuracion,
  procesarGastosRecurrentes,
  cronSecret = process.env.CRON_SECRET || ""
}) {
  if (pathname !== "/api/cron/recurring-expenses") return false;

  if (!["GET", "POST"].includes(req.method)) {
    enviarJson(res, 405, { error: "Método no permitido." });
    return true;
  }

  if (!cronSecret) {
    enviarJson(res, 503, { error: "CRON_SECRET no está configurado en el servidor." });
    return true;
  }

  const autorizacion = req.headers.authorization || "";
  if (!tokensCoinciden(autorizacion, `Bearer ${cronSecret}`)) {
    enviarJson(res, 401, { error: "No autorizado para ejecutar la tarea programada." });
    return true;
  }

  const processedUsers = procesarGastosRecurrentes
    ? await procesarGastosRecurrentesTodos(db, procesarGastosRecurrentes)
    : 0;
  const response = { ok: true, processedUsers };
  if (configuracion) {
    response.calendar = await procesarColasGoogleCalendarTodos(db, configuracion);
  }
  enviarJson(res, 200, response);
  return true;
}
