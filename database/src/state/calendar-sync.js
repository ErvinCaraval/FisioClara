import { randomBytes } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

function describirCitaCalendario(cita, estado) {
  const paciente = (estado.pacientes || []).find((persona) => persona.id === cita.pacienteId);
  const servicios = new Map((estado.servicios || []).map((servicio) => [servicio.id, servicio.nombre]));
  const servicioIds = Array.isArray(cita.servicioIds)
    ? cita.servicioIds
    : cita.servicioId
      ? [cita.servicioId]
      : [];
  return {
    date: cita.fecha,
    start: cita.inicio,
    end: cita.fin || null,
    status: cita.estado || "programada",
    patientName: paciente?.nombre || "Paciente",
    serviceNames: servicioIds.map((id) => servicios.get(id)).filter(Boolean),
    value: Number.isSafeInteger(cita.valor) ? cita.valor : null,
    place: cita.lugar || ""
  };
}

function mismaCitaCalendario(citaAnterior, estadoAnterior, citaSiguiente, estadoSiguiente) {
  return isDeepStrictEqual(
    citaAnterior ? describirCitaCalendario(citaAnterior, estadoAnterior) : null,
    citaSiguiente ? describirCitaCalendario(citaSiguiente, estadoSiguiente) : null
  );
}

/**
 * Encola cambios que afectan el evento, excluyendo notas y datos de contacto.
 * @param {import("pg").PoolClient} cliente Cliente PostgreSQL transaccional del tenant.
 * @param {Object} estadoAnterior Estado persistido antes del cambio.
 * @param {Object} estadoSiguiente Estado validado que se guardará.
 * @returns {Promise<number>} Cantidad de citas agregadas a la cola.
 */
export async function encolarCambiosCitasCalendario(cliente, estadoAnterior, estadoSiguiente) {
  const conexion = await cliente.query(
    "SELECT 1 FROM google_calendar_connections WHERE id = 1"
  );
  if (!conexion.rowCount) return 0;

  const citasAnteriores = estadoAnterior.citas || [];
  const citasSiguientes = estadoSiguiente.citas || [];
  const anterioresPorId = new Map(citasAnteriores.map((cita) => [cita.id, cita]));
  const siguientesPorId = new Map(citasSiguientes.map((cita) => [cita.id, cita]));
  const cambios = [];

  for (const [appointmentId, cita] of siguientesPorId) {
    const anterior = anterioresPorId.get(appointmentId);
    if (mismaCitaCalendario(anterior, estadoAnterior, cita, estadoSiguiente)) continue;
    cambios.push({
      appointmentId,
      eventId: randomBytes(16).toString("hex"),
      operation: "upsert",
      payload: describirCitaCalendario(cita, estadoSiguiente)
    });
  }

  for (const [appointmentId] of anterioresPorId) {
    if (siguientesPorId.has(appointmentId)) continue;
    cambios.push({
      appointmentId,
      eventId: randomBytes(16).toString("hex"),
      operation: "delete",
      payload: null
    });
  }

  if (!cambios.length) return 0;

  const valores = [];
  const filas = cambios.map((cambio, indice) => {
    const offset = indice * 4;
    valores.push(
      cambio.appointmentId,
      cambio.eventId,
      cambio.operation,
      cambio.payload ? JSON.stringify(cambio.payload) : null
    );
    return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}::jsonb)`;
  });

  await cliente.query(
    `INSERT INTO google_calendar_sync_queue
       (appointment_id, google_event_id, operation, payload)
     VALUES ${filas.join(", ")}
     ON CONFLICT (appointment_id) DO UPDATE SET
       operation = EXCLUDED.operation,
       payload = EXCLUDED.payload,
       status = 'pending',
       generation = google_calendar_sync_queue.generation + 1,
       attempt_count = 0,
       next_attempt_at = NOW(),
       locked_until = NULL,
       last_error = NULL,
       updated_at = NOW()`,
    valores
  );
  return cambios.length;
}
