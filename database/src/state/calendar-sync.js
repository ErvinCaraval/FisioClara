import { randomBytes } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

function describirCitaCalendario(cita) {
  return {
    date: cita.fecha,
    start: cita.inicio,
    end: cita.fin || null,
    status: cita.estado || "programada"
  };
}

function mismaCitaCalendario(primera, segunda) {
  return isDeepStrictEqual(
    primera ? describirCitaCalendario(primera) : null,
    segunda ? describirCitaCalendario(segunda) : null
  );
}

/**
 * Encola únicamente cambios de fecha, hora o estado de citas, dentro de la transacción que guarda el estado.
 * La carga de la cola excluye pacientes, notas y demás información clínica.
 * @param {import("pg").PoolClient} cliente Cliente PostgreSQL transaccional del tenant.
 * @param {Array<Object>} anteriores Citas persistidas antes del cambio.
 * @param {Array<Object>} siguientes Citas validadas que se guardarán.
 * @returns {Promise<number>} Cantidad de citas agregadas a la cola.
 */
export async function encolarCambiosCitasCalendario(cliente, anteriores, siguientes) {
  const conexion = await cliente.query(
    "SELECT 1 FROM google_calendar_connections WHERE id = 1"
  );
  if (!conexion.rowCount) return 0;

  const anterioresPorId = new Map(anteriores.map((cita) => [cita.id, cita]));
  const siguientesPorId = new Map(siguientes.map((cita) => [cita.id, cita]));
  const cambios = [];

  for (const [appointmentId, cita] of siguientesPorId) {
    const anterior = anterioresPorId.get(appointmentId);
    if (mismaCitaCalendario(anterior, cita)) continue;
    cambios.push({
      appointmentId,
      eventId: randomBytes(16).toString("hex"),
      operation: "upsert",
      payload: describirCitaCalendario(cita)
    });
  }

  for (const [appointmentId, cita] of anterioresPorId) {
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
