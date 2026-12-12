import test from "node:test";
import assert from "node:assert/strict";
import { obtenerConsecutiveDates } from "../../frontend/src/domain/dates.js";
import {
  obtenerFinHora,
  obtenerCitaDuracion,
  obtenerCitaPrecio,
  obtenerCitaDates,
  obtenerRecurrenteCitaDates,
  obtenerCitaConflicts,
  markCitaCompletado
} from "../../frontend/src/domain/appointments.js";
import {
  obtenerPendienteMonto,
  obtenerRefundableMonto,
  crearDevolucion
} from "../../frontend/src/domain/payments.js";
import { obtenerGastoFrecuencia } from "../../frontend/src/domain/expense-display.js";

test("daily series validates calendar dates and the 365-day cap", () => {
  assert.deepEqual(obtenerConsecutiveDates("2024-02-28", 3), ["2024-02-28", "2024-02-29", "2024-03-01"]);
  assert.equal(obtenerConsecutiveDates("2023-02-29", 2), null);
  assert.equal(obtenerConsecutiveDates("2024-01-01", 366), null);
});

test("appointment duration and interval conflicts use service length", () => {
  const servicios = [
    { id: "srv", duracionMin: 90 },
    { id: "srv2", duracionMin: 30 }
  ];
  const citas = [
    { id: "a", fecha: "2025-01-01", inicio: "10:00", fin: "11:30", servicioIds: ["srv"], estado: "programada" },
    { id: "cancelled", fecha: "2025-01-01", inicio: "11:00", fin: "12:00", servicioIds: ["srv"], estado: "cancelada" }
  ];

  assert.equal(obtenerFinHora("10:30", 90), "12:00");
  assert.equal(obtenerFinHora("23:30", 60), null);
  assert.equal(obtenerCitaDuracion(servicios, ["srv", "srv2"]), 120);
  assert.deepEqual(
    obtenerCitaConflicts(
      citas,
      { fecha: "2025-01-01", inicio: "11:00", servicioIds: ["srv", "srv2"] },
      servicios
    ).map((cita) => cita.id),
    ["a"]
  );
  assert.deepEqual(
    obtenerCitaConflicts(
      [{ id: "b", fecha: "2025-01-01", inicio: "10:45", fin: "11:15", estado: "programada" }],
      { fecha: "2025-01-01", inicio: "10:00", servicioIds: ["srv"], fin: "10:30" },
      servicios
    ),
    []
  );
});

test("appointment prices sum assigned services and apply domicile surcharges only to home services", () => {
  const servicios = [
    { id: "home", valor: 80000, recargoDomicilio: 10000, lugar: "Domicilio" },
    { id: "office", valor: 60000, recargoDomicilio: 5000, lugar: "Consultorio" }
  ];

  assert.equal(obtenerCitaPrecio(servicios, ["home", "office"]), 150000);
});

test("appointment recurrence dates use the intended weekly and Monday-Wednesday-Friday schedules", () => {
  assert.deepEqual(
    obtenerCitaDates("weekly4", "2025-01-06"),
    ["2025-01-06", "2025-01-13", "2025-01-20", "2025-01-27"]
  );
  assert.equal(obtenerCitaDates("lmv4", "2025-01-06").length, 12);
  assert.equal(obtenerCitaDates("dailyN", "2024-01-01", 366), null);
});

test("flexible appointment recurrence respects selected weekdays, week intervals, and end dates", () => {
  const opciones = {
    startDate: "2026-12-07",
    intervalWeeks: 2,
    weekdays: [1, 3],
    endMode: "count",
    count: 5
  };
  assert.deepEqual(obtenerRecurrenteCitaDates(opciones), [
    "2026-12-07",
    "2026-12-09",
    "2026-12-21",
    "2026-12-23",
    "2027-01-04"
  ]);
  assert.deepEqual(
    obtenerRecurrenteCitaDates({ ...opciones, endMode: "date", endDate: "2026-12-23" }),
    ["2026-12-07", "2026-12-09", "2026-12-21", "2026-12-23"]
  );
  assert.equal(obtenerRecurrenteCitaDates({ ...opciones, count: 1 }), null);
  assert.equal(obtenerRecurrenteCitaDates({ ...opciones, endMode: "date", endDate: "2026-12-06" }), null);
});

test("partial payments leave a balance and refunds cannot exceed the remaining receipt", () => {
  const cita = { id: "appointment", valor: 80000 };
  const pago = { id: "payment", citaId: cita.id, monto: 50000, medio: "Efectivo", pagador: "Paciente" };
  const primeroDevolucion = crearDevolucion(pago, 30000, "2025-01-02", "refund-1", []);
  const movimientos = [pago, primeroDevolucion];

  assert.equal(obtenerPendienteMonto(cita, [pago]), 30000);
  assert.equal(obtenerRefundableMonto(pago, movimientos), 20000);
  assert.equal(crearDevolucion(pago, 20001, "2025-01-03", "refund-2", movimientos), null);
  assert.equal(crearDevolucion(pago, 20000, "2025-01-03", "refund-2", movimientos).monto, -20000);
});

test("individual payments and refunds affect only their linked appointment", () => {
  const primeroCita = { id: "oldest", valor: 3000 };
  const segundoCita = { id: "newest", valor: 3000 };
  const primerPago = { id: "payment-1", citaId: primeroCita.id, monto: 3000, medio: "Transferencia" };
  const segundoPago = { id: "payment-2", citaId: segundoCita.id, monto: 2000, medio: "Transferencia" };
  assert.equal(obtenerPendienteMonto(primeroCita, [primerPago, segundoPago]), 0);
  assert.equal(obtenerPendienteMonto(segundoCita, [primerPago, segundoPago]), 1000);

  const devolucion = crearDevolucion(primerPago, 2000, "2025-01-02", "refund-1", [primerPago]);
  assert.equal(devolucion.citaId, primeroCita.id);
  assert.equal(devolucion.monto, -2000);
  assert.equal(obtenerPendienteMonto(primeroCita, [primerPago, devolucion]), 2000);
  assert.equal(obtenerPendienteMonto(segundoCita, [primerPago, segundoPago, devolucion]), 1000);
});

test("expense frequency snapshots are preserved when category configuration changes", () => {
  const estado = {
    citas: [],
    cobros: [],
    otrosGastos: [{ id: "expense-1", fecha: "2025-01-10", categoria: "Arriendo", frecuencia: "Mensual", valor: 100000 }],
    categoriasGastos: [{ nombre: "Arriendo", frecuencia: "Anual", tipo: "Personal" }],
    gastosRecurrentes: [],
    apartados: []
  };

  assert.equal(obtenerGastoFrecuencia(estado, estado.otrosGastos[0]), "Mensual");
});

test("markAppointmentCompleted transitions scheduled/confirmed appointments and ignores already completed ones", () => {
  const estado = {
    citas: [
      { id: "c1", estado: "programada" },
      { id: "c2", estado: "realizada" }
    ]
  };
  const res = markCitaCompletado(estado, "c1");
  assert.equal(res.previousStatus, "programada");
  assert.equal(estado.citas[0].estado, "realizada");
  assert.equal(markCitaCompletado(estado, "c2"), null);
});
