import { randomBytes } from "node:crypto";
import {
  crearClienteAutorizadoCalendar,
  descifrarRefreshToken
} from "./google-oauth.js";

const CALENDAR_API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const TIME_ZONE = "America/Bogota";
const STATUS_LABELS = {
  programada: "Programada",
  confirmada: "Confirmada",
  realizada: "Realizada",
  cancelada: "Cancelada",
  no_asistio: "No asistió"
};
const MAX_BATCH_SIZE = 5;

function validarFechaHora(fecha, hora) {
  if (
    typeof fecha !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(fecha) ||
    typeof hora !== "string" ||
    !/^\d{2}:\d{2}$/.test(hora)
  ) {
    throw new Error("La cita contiene una fecha u hora que Google Calendar no acepta.");
  }
  const [year, month, day] = fecha.split("-").map(Number);
  const [hours, minutes] = hora.split(":").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.toISOString().slice(0, 10) !== fecha ||
    hours > 23 ||
    minutes > 59
  ) {
    throw new Error("La cita contiene una fecha u hora que Google Calendar no acepta.");
  }
}

function obtenerHoraFin(fecha, horaInicio, horaFin) {
  if (horaFin) return { date: fecha, time: horaFin };
  const [year, month, day] = fecha.split("-").map(Number);
  const [hours, minutes] = horaInicio.split(":").map(Number);
  const fin = new Date(Date.UTC(year, month - 1, day, hours, minutes + 30));
  return {
    date: fin.toISOString().slice(0, 10),
    time: fin.toISOString().slice(11, 16)
  };
}

function limpiarTextoCalendario(valor, maxLength = 120) {
  return String(valor || "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function crearEvento(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("La cita pendiente no contiene datos de fecha y hora.");
  }
  validarFechaHora(payload.date, payload.start);
  const fin = obtenerHoraFin(payload.date, payload.start, payload.end);
  validarFechaHora(fin.date, fin.time);
  const estado = STATUS_LABELS[payload.status] || "Programada";
  const paciente = limpiarTextoCalendario(payload.patientName) || "Paciente";
  const servicios = Array.isArray(payload.serviceNames)
    ? payload.serviceNames.map((servicio) => limpiarTextoCalendario(servicio)).filter(Boolean)
    : [];
  const valor = Number.isSafeInteger(payload.value) && payload.value >= 0
    ? new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(payload.value)
    : null;
  const lugar = limpiarTextoCalendario(payload.place);
  return {
    summary: limpiarTextoCalendario(
      [paciente, ...servicios].join(" · "),
      250
    ),
    description: [
      `Estado en FisioClara: ${estado}.`,
      ...(valor ? [`Valor: $${valor} COP.`] : []),
      ...(lugar ? [`Lugar: ${lugar}.`] : [])
    ].join("\n"),
    start: {
      dateTime: `${payload.date}T${payload.start}:00`,
      timeZone: TIME_ZONE
    },
    end: {
      dateTime: `${fin.date}T${fin.time}:00`,
      timeZone: TIME_ZONE
    },
    visibility: "private",
    reminders: { useDefault: true }
  };
}

async function llamarCalendar({ accessToken, url, method, body, fetchImpl }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4_000);
  try {
    const response = await fetchImpl(url, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(body ? { "Content-Type": "application/json" } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal
    });
    if (!response.ok) {
      const error = new Error(`Google Calendar respondió HTTP ${response.status}.`);
      error.statusCode = response.status;
      throw error;
    }
    if (response.status === 204 || method === "DELETE") return null;
    return response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function obtenerAccessToken(clienteOAuth) {
  const resultado = await clienteOAuth.getAccessToken();
  const accessToken = typeof resultado === "string" ? resultado : resultado?.token;
  if (!accessToken) throw new Error("Google no entregó un token de acceso para Calendar.");
  return accessToken;
}

async function sincronizarTrabajo(clienteOAuth, trabajo, fetchImpl) {
  const accessToken = await obtenerAccessToken(clienteOAuth);
  const eventId = trabajo.googleEventId || randomBytes(16).toString("hex");
  const eventUrl = `${CALENDAR_API}/${encodeURIComponent(eventId)}`;

  if (trabajo.operation === "delete") {
    try {
      await llamarCalendar({
        accessToken,
        url: eventUrl,
        method: "DELETE",
        fetchImpl
      });
    } catch (error) {
      if (![404, 410].includes(error.statusCode)) throw error;
    }
    return eventId;
  }

  const event = crearEvento(trabajo.payload);
  if (trabajo.googleEventId) {
    try {
      await llamarCalendar({
        accessToken,
        url: eventUrl,
        method: "PATCH",
        body: event,
        fetchImpl
      });
      return eventId;
    } catch (error) {
      if (error.statusCode !== 404) throw error;
    }
  }

  if (trabajo.googleEventId) {
    const response = await llamarCalendar({
      accessToken,
      url: CALENDAR_API,
      method: "POST",
      body: { ...event, id: eventId },
      fetchImpl
    }).catch(async (error) => {
      if (error.statusCode !== 409) throw error;
      return llamarCalendar({
        accessToken,
        url: eventUrl,
        method: "PATCH",
        body: event,
        fetchImpl
      });
    });
    return response?.id || eventId;
  }

  const response = await llamarCalendar({
    accessToken,
    url: CALENDAR_API,
    method: "POST",
    body: { ...event, id: eventId },
    fetchImpl
  });
  return response?.id || eventId;
}

function calcularReintento(trabajo, error) {
  if ([401, 403].includes(error.statusCode)) return 21_600;
  const intentos = Math.max(0, Number(trabajo.attemptCount) - 1);
  return Math.min(21_600, 60 * 2 ** Math.min(intentos, 8));
}

/**
 * Procesa un lote acotado de cambios pendientes del calendario de un usuario.
 * Los errores por trabajo se guardan en la cola y no revierten la cita de FisioClara.
 */
export async function procesarColaGoogleCalendar(
  dbUsuario,
  configuracion,
  { limit = MAX_BATCH_SIZE, fetchImpl = globalThis.fetch, oauthClientFactory = null } = {}
) {
  if (typeof fetchImpl !== "function") throw new Error("El servidor no dispone de fetch para Google Calendar.");
  const conexion = await dbUsuario.readGoogleCalendarConnection();
  if (!conexion) return { processed: 0, succeeded: 0, failed: 0, pendingCount: 0, failedCount: 0 };

  const refreshToken = descifrarRefreshToken(
    conexion.encrypted_refresh_token,
    configuracion.calendarTokenEncryptionKey
  );
  const clienteOAuth = crearClienteAutorizadoCalendar(
    configuracion,
    refreshToken,
    oauthClientFactory
  );
  const lote = await dbUsuario.claimGoogleCalendarJobs(
    Math.min(MAX_BATCH_SIZE, Math.max(1, Number(limit) || MAX_BATCH_SIZE))
  );
  let succeeded = 0;
  let failed = 0;
  for (const trabajo of lote) {
    try {
      const googleEventId = await sincronizarTrabajo(clienteOAuth, trabajo, fetchImpl);
      const completado = await dbUsuario.completeGoogleCalendarJob({
        appointmentId: trabajo.appointmentId,
        generation: trabajo.generation,
        operation: trabajo.operation,
        googleEventId
      });
      if (completado) succeeded += 1;
    } catch (error) {
      await dbUsuario.failGoogleCalendarJob({
        appointmentId: trabajo.appointmentId,
        generation: trabajo.generation,
        message: error.message || "No se pudo sincronizar el evento.",
        retryDelaySeconds: calcularReintento(trabajo, error)
      });
      failed += 1;
    }
  }
  const status = await dbUsuario.readGoogleCalendarStatus();
  return {
    processed: lote.length,
    succeeded,
    failed,
    pendingCount: status.pendingCount,
    failedCount: status.failedCount,
    hasMore: lote.length === Math.min(MAX_BATCH_SIZE, Math.max(1, Number(limit) || MAX_BATCH_SIZE))
  };
}

export async function procesarColasGoogleCalendarTodos(db, configuracion) {
  const usuarios = await db.listGoogleUsers();
  if (!usuarios.length) return { processedUsers: 0, processed: 0 };
  let processedUsers = 0;
  let processed = 0;
  for (const usuario of usuarios) {
    if (usuario.status !== "activo") continue;
    const dbUsuario = db.forUser(usuario.id);
    const status = await dbUsuario.readGoogleCalendarStatus();
    if (!status.connected) continue;
    const resultado = await procesarColaGoogleCalendar(dbUsuario, configuracion);
    processedUsers += 1;
    processed += resultado.processed;
    if (processed >= 25) break;
  }
  return { processedUsers, processed };
}
