import test from "node:test";
import assert from "node:assert/strict";
import { construirLimpioEstado } from "../../database/src/postgres.js";
import { validarEstadoPayload } from "../../backend/src/validation.js";
import { validarCitasFueraDePeriodosCerrados } from "../../backend/src/period-appointments.js";

test("closed periods retain existing appointments but reject new or rescheduled ones", () => {
  const estado = construirLimpioEstado("2026-12-01");
  estado.periodosFinancieros.push({
    id: "period_2026-10-01_2026-10-31",
    etiqueta: "Octubre 2026",
    inicio: "2026-10-01",
    fin: "2026-10-31",
    estado: "cerrado"
  });
  const citaExistente = {
    id: "cit_pending",
    pacienteId: "pac_1",
    fecha: "2026-10-15",
    estado: "programada"
  };
  estado.citas.push(citaExistente);

  assert.doesNotThrow(() =>
    validarCitasFueraDePeriodosCerrados(estado, [structuredClone(citaExistente)])
  );
  assert.throws(
    () => validarCitasFueraDePeriodosCerrados(estado),
    (error) => error.code === "APPOINTMENT_IN_CLOSED_PERIOD"
  );
  assert.throws(
    () => validarCitasFueraDePeriodosCerrados(estado, [{
      ...citaExistente,
      fecha: "2026-09-15"
    }]),
    (error) => error.code === "APPOINTMENT_IN_CLOSED_PERIOD"
  );
});

test("backend accepts a valid period customization lock in persisted configuration", () => {
  const estado = construirLimpioEstado("2026-12-16");
  estado.config.periodCustomizationLock = "period_2026-12-10_2027-01-10";

  assert.doesNotThrow(() => validarEstadoPayload(estado));
  estado.config.periodCustomizationLock = 42;
  assert.throws(() => validarEstadoPayload(estado), /bloqueo de personalización/);
});
