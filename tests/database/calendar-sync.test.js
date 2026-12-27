import test from "node:test";
import assert from "node:assert/strict";
import { encolarCambiosCitasCalendario } from "../../database/src/state/calendar-sync.js";

function clienteCalendario(conectado = true) {
  const queries = [];
  return {
    queries,
    async query(sql, values = []) {
      queries.push({ sql, values });
      if (sql.includes("SELECT 1 FROM google_calendar_connections")) {
        return { rowCount: conectado ? 1 : 0, rows: conectado ? [{ "?column?": 1 }] : [] };
      }
      return { rowCount: 1, rows: [] };
    }
  };
}

test("calendar outbox syncs identifying appointment details but excludes notes and contact data", async () => {
  const cliente = clienteCalendario();
  const estadoAnterior = {
    pacientes: [
      { id: "p1", nombre: "Nombre anterior", telefono: "3001234567", nota: "Nota clínica" },
      { id: "p2", nombre: "Paciente sin cambios", telefono: "3111111111" }
    ],
    servicios: [{ id: "s1", nombre: "Fisioterapia" }],
    citas: [
      {
        id: "cita-editada",
        pacienteId: "p1",
        servicioIds: ["s1"],
        fecha: "2027-01-20",
        inicio: "09:00",
        fin: "09:30",
        estado: "programada",
        valor: 50000,
        lugar: "Consultorio"
      },
      { id: "cita-eliminada", fecha: "2027-01-21", inicio: "10:00", estado: "programada" },
      {
        id: "cita-sin-cambios",
        pacienteId: "p2",
        fecha: "2027-01-22",
        inicio: "11:00",
        estado: "programada"
      }
    ]
  };
  const estadoSiguiente = {
    pacientes: [
      { id: "p1", nombre: "Nombre nuevo", telefono: "3001234567", nota: "Diagnóstico privado" },
      { id: "p2", nombre: "Paciente sin cambios", telefono: "3111111111" }
    ],
    servicios: [{ id: "s1", nombre: "Fisioterapia" }],
    citas: [
      {
        id: "cita-editada",
        pacienteId: "p1",
        servicioIds: ["s1"],
        fecha: "2027-01-20",
        inicio: "09:15",
        fin: "09:45",
        estado: "confirmada",
        valor: 50000,
        lugar: "Consultorio",
        nota: "Diagnóstico privado"
      },
      {
        id: "cita-sin-cambios",
        pacienteId: "p2",
        fecha: "2027-01-22",
        inicio: "11:00",
        estado: "programada",
        nota: "Nota actualizada"
      },
      { id: "cita-nueva", fecha: "2027-01-23", inicio: "12:00", estado: "programada" }
    ]
  };

  const queued = await encolarCambiosCitasCalendario(cliente, estadoAnterior, estadoSiguiente);

  assert.equal(queued, 3);
  assert.equal(cliente.queries.length, 2);
  const insert = cliente.queries[1];
  assert.match(insert.sql, /ON CONFLICT \(appointment_id\) DO UPDATE/);
  const jobs = [];
  for (let index = 0; index < insert.values.length; index += 4) {
    jobs.push({
      appointmentId: insert.values[index],
      operation: insert.values[index + 2],
      payload: insert.values[index + 3] ? JSON.parse(insert.values[index + 3]) : null
    });
  }
  assert.deepEqual(jobs.find((job) => job.appointmentId === "cita-editada"), {
    appointmentId: "cita-editada",
    operation: "upsert",
    payload: {
      date: "2027-01-20",
      start: "09:15",
      end: "09:45",
      status: "confirmada",
      patientName: "Nombre nuevo",
      serviceNames: ["Fisioterapia"],
      value: 50000,
      place: "Consultorio"
    }
  });
  assert.deepEqual(jobs.find((job) => job.appointmentId === "cita-eliminada"), {
    appointmentId: "cita-eliminada",
    operation: "delete",
    payload: null
  });
  assert.deepEqual(jobs.find((job) => job.appointmentId === "cita-nueva"), {
    appointmentId: "cita-nueva",
    operation: "upsert",
    payload: {
      date: "2027-01-23",
      start: "12:00",
      end: null,
      status: "programada",
      patientName: "Paciente",
      serviceNames: [],
      value: null,
      place: ""
    }
  });
  assert.equal(JSON.stringify(insert.values).includes("Nombre nuevo"), true);
  assert.equal(JSON.stringify(insert.values).includes("Diagnóstico privado"), false);
  assert.equal(JSON.stringify(insert.values).includes("3001234567"), false);
});

test("calendar outbox does not add jobs for an unconnected user", async () => {
  const cliente = clienteCalendario(false);
  const queued = await encolarCambiosCitasCalendario(
    cliente,
    { citas: [], pacientes: [], servicios: [] },
    {
      citas: [{ id: "cita-nueva", fecha: "2027-01-23", inicio: "12:00" }],
      pacientes: [],
      servicios: []
    }
  );
  assert.equal(queued, 0);
  assert.equal(cliente.queries.length, 1);
});
