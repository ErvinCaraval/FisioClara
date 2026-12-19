import test from "node:test";
import assert from "node:assert/strict";
import { construirLimpioEstado } from "../../database/src/postgres.js";
import { validarEstadoPayload } from "../../backend/src/validation.js";
import {
  eliminarCitasDePeriodosCerrados,
  eliminarCitasPendientesDePeriodos
} from "../../backend/src/period-appointments.js";

test("closing a period removes appointments in every state and preserves other ranges", () => {
  const periodoCerrado = {
    id: "period_october",
    inicio: "2026-10-01",
    fin: "2026-10-31",
    estado: "cerrado"
  };
  const estado = {
    periodosFinancieros: [periodoCerrado],
    seriesCitas: [{
      id: "series_weekly",
      fechaInicio: "2026-10-05",
      frecuenciaSemanas: 1,
      diasSemana: [1],
      fin: { tipo: "cantidad", cantidad: 4 }
    }],
    citas: [
      { id: "cit_pending", serieId: "series_weekly", fecha: "2026-10-05", estado: "programada" },
      { id: "cit_confirmed", fecha: "2026-10-10", estado: "confirmada" },
      { id: "cit_completed", fecha: "2026-10-15", estado: "realizada" },
      { id: "cit_cancelled", fecha: "2026-10-20", estado: "cancelada" },
      { id: "cit_no_show", fecha: "2026-10-25", estado: "no_asistio" },
      { id: "cit_other_period", fecha: "2026-11-05", estado: "programada" }
    ]
  };

  const eliminados = eliminarCitasDePeriodosCerrados(estado, [periodoCerrado]);

  assert.deepEqual(eliminados, [
    "cit_pending",
    "cit_confirmed",
    "cit_completed",
    "cit_cancelled",
    "cit_no_show"
  ]);
  assert.deepEqual(estado.citas.map((cita) => cita.id), ["cit_other_period"]);
  assert.deepEqual(estado.seriesCitas, []);
});

test("closed-period deletion removes only pending appointments and reconciles their series", () => {
  const periodoSeleccionado = {
    id: "period_october",
    inicio: "2026-10-01",
    fin: "2026-10-31",
    estado: "cerrado"
  };
  const periodoConservado = {
    id: "period_overlap",
    inicio: "2026-10-15",
    fin: "2026-10-15",
    estado: "cerrado"
  };
  const estado = {
    periodosFinancieros: [periodoSeleccionado, periodoConservado],
    seriesCitas: [{
      id: "series_weekly",
      fechaInicio: "2026-10-05",
      frecuenciaSemanas: 1,
      diasSemana: [1],
      fin: { tipo: "cantidad", cantidad: 3 }
    }],
    citas: [
      { id: "appointment_pending", serieId: "series_weekly", fecha: "2026-10-05", estado: "programada" },
      { id: "appointment_completed", serieId: "series_weekly", fecha: "2026-10-12", estado: "realizada" },
      { id: "appointment_later", serieId: "series_weekly", fecha: "2026-10-19", estado: "realizada" },
      { id: "appointment_overlapping", fecha: "2026-10-15", estado: "confirmada" },
      { id: "appointment_cancelled", fecha: "2026-10-20", estado: "cancelada" },
      { id: "appointment_no_show", fecha: "2026-10-21", estado: "no_asistio" }
    ]
  };

  const deletedIds = eliminarCitasPendientesDePeriodos(estado, [periodoSeleccionado]);

  assert.deepEqual(deletedIds, ["appointment_pending"]);
  assert.deepEqual(
    estado.citas.map((cita) => cita.id),
    ["appointment_completed", "appointment_later", "appointment_overlapping", "appointment_cancelled", "appointment_no_show"]
  );
  assert.equal(estado.seriesCitas.length, 1);
  assert.equal(estado.seriesCitas[0].fechaInicio, "2026-10-12");
  assert.equal(estado.seriesCitas[0].fin.cantidad, 2);
});

test("closed-period deletion detaches a single remaining appointment from its series", () => {
  const periodoSeleccionado = {
    id: "period_october",
    inicio: "2026-10-01",
    fin: "2026-10-31",
    estado: "cerrado"
  };
  const estado = {
    periodosFinancieros: [periodoSeleccionado],
    seriesCitas: [{
      id: "series_pair",
      fechaInicio: "2026-10-05",
      frecuenciaSemanas: 1,
      diasSemana: [1],
      fin: { tipo: "cantidad", cantidad: 2 }
    }],
    citas: [
      { id: "appointment_pending", serieId: "series_pair", fecha: "2026-10-05", estado: "programada" },
      { id: "appointment_completed", serieId: "series_pair", fecha: "2026-10-12", estado: "realizada" }
    ]
  };

  const deletedIds = eliminarCitasPendientesDePeriodos(estado, [periodoSeleccionado]);

  assert.deepEqual(deletedIds, ["appointment_pending"]);
  assert.deepEqual(estado.seriesCitas, []);
  assert.equal("serieId" in estado.citas[0], false);
});

test("backend accepts a valid period customization lock in persisted configuration", () => {
  const estado = construirLimpioEstado("2026-12-16");
  estado.config.periodCustomizationLock = "period_2026-12-10_2027-01-10";

  assert.doesNotThrow(() => validarEstadoPayload(estado));
  estado.config.periodCustomizationLock = 42;
  assert.throws(() => validarEstadoPayload(estado), /bloqueo de personalización/);
});
