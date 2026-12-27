import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { crearBaseDatos } from "../../database/src/postgres.js";

test("Google Calendar queue writes atomically and remains isolated per tenant", async () => {
  const schema = `calendar_${randomUUID().replaceAll("-", "")}`;
  const database = await crearBaseDatos(process.env.DATABASE_URL, {
    schema,
    dropSchemaOnClose: true
  });

  try {
    const first = await database.findOrCreateGoogleUser({
      googleSub: `calendar-test-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "Calendar test one"
    });
    const second = await database.findOrCreateGoogleUser({
      googleSub: `calendar-test-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "Calendar test two"
    });
    const firstTenant = database.forUser(first.id);
    const secondTenant = database.forUser(second.id);
    await secondTenant.readState();
    await firstTenant.saveGoogleCalendarConnection({
      googleEmail: "calendar@example.com",
      encryptedRefreshToken: "encrypted-test-token",
      scope: "https://www.googleapis.com/auth/calendar.events"
    });

    const initial = await firstTenant.readState();
    const next = structuredClone(initial.state);
    next.pacientes.push({
      id: "calendar-patient",
      nombre: "Paciente privado",
      iniciales: "PP",
      telefono: "3001234567",
      pagador: "El mismo paciente",
      servicioIds: [],
      direccion: "",
      nota: "Nota clínica privada",
      activo: true
    });
    next.citas.push({
      id: "calendar-appointment",
      pacienteId: "calendar-patient",
      fecha: "2099-01-20",
      inicio: "09:00",
      fin: "09:30",
      estado: "programada",
      servicioIds: [],
      valor: 50000,
      lugar: "Domicilio"
    });
    const saved = await firstTenant.writeState(next, {
      expectedRevision: initial.revision,
      syncCalendarAppointments: true
    });

    assert.equal(saved.calendarSyncQueued, 1);
    assert.equal((await firstTenant.readGoogleCalendarStatus()).pendingCount, 1);
    assert.equal((await secondTenant.readGoogleCalendarStatus()).connected, false);
    assert.deepEqual(await secondTenant.claimGoogleCalendarJobs(), []);

    const [job] = await firstTenant.claimGoogleCalendarJobs();
    assert.equal(job.appointmentId, "calendar-appointment");
    assert.deepEqual(job.payload, {
      date: "2099-01-20",
      start: "09:00",
      end: "09:30",
      status: "programada",
      patientName: "Paciente privado",
      serviceNames: [],
      value: 50000,
      place: "Domicilio"
    });
    assert.equal(JSON.stringify(job.payload).includes("Paciente privado"), true);
    assert.equal(JSON.stringify(job.payload).includes("Nota clínica privada"), false);
    assert.equal(JSON.stringify(job.payload).includes("3001234567"), false);
    assert.equal(await firstTenant.completeGoogleCalendarJob({
      appointmentId: job.appointmentId,
      generation: job.generation,
      operation: job.operation,
      googleEventId: job.googleEventId
    }), true);
    assert.equal((await firstTenant.readGoogleCalendarStatus()).pendingCount, 0);

    const disconnected = await firstTenant.deleteGoogleCalendarConnection();
    assert.equal(disconnected.google_email, "calendar@example.com");
    assert.equal((await firstTenant.readGoogleCalendarStatus()).connected, false);
  } finally {
    await database.close();
  }
});
