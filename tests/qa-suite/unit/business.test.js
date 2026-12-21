import test from "node:test";
import assert from "node:assert/strict";

import {
  agregarDiasISO,
  agregarMesesClamped,
  enRango,
  primeroRecurrenteOcurrencia,
  siguienteRecurrenteOcurrencia
} from "../../../backend/src/finance/calendar.js";
import { evaluarFormulaGasto } from "../../../backend/src/finance/expense-formula.js";
import { calcularServidorMetricas } from "../../../backend/src/finance/metrics.js";
import { construirLimpioEstado } from "../../../database/src/state/defaults.js";
import { resolvePeriodRange } from "../../../frontend/src/core/period-range.js";
import { esNombrePersonaValido, leerNumeroFinito } from "../../../frontend/src/domain/validation.js";

test("rango inclusivo acepta límites y rechaza fechas fuera", () => {
  assert.equal(enRango("2026-01-01", "2026-01-01", "2026-01-31"), true);
  assert.equal(enRango("2026-01-31", "2026-01-01", "2026-01-31"), true);
  assert.equal(enRango("2025-12-31", "2026-01-01", "2026-01-31"), false);
});

test("días respetan cambio de mes, año y año bisiesto", () => {
  assert.equal(agregarDiasISO("2026-01-31", 1), "2026-02-01");
  assert.equal(agregarDiasISO("2026-12-31", 1), "2027-01-01");
  assert.equal(agregarDiasISO("2024-02-28", 1), "2024-02-29");
});

test("meses se acotan al último día válido", () => {
  assert.equal(agregarMesesClamped("2024-01-31", 1), "2024-02-29");
  assert.equal(agregarMesesClamped("2025-01-31", 1), "2025-02-28");
  assert.equal(agregarMesesClamped("2026-03-31", -1), "2026-02-28");
});

test("quincenal inicia en día 1 o 16 según la fecha inicial", () => {
  assert.equal(primeroRecurrenteOcurrencia("Quincenal", "2026-01-01", null), "2026-01-01");
  assert.equal(primeroRecurrenteOcurrencia("Quincenal", "2026-01-10", null), "2026-01-16");
  assert.equal(siguienteRecurrenteOcurrencia("Quincenal", "2026-01-15", "2026-01-15"), "2026-01-16");
  assert.equal(siguienteRecurrenteOcurrencia("Quincenal", "2026-01-16", "2026-01-16"), "2026-02-01");
});

test("fórmula calcula operaciones, porcentajes y variables", () => {
  assert.equal(evaluarFormulaGasto("120000 + iva", { iva: 22800 }), 142800);
  assert.equal(evaluarFormulaGasto("porcentaje(100000, 10)", {}), 10000);
  assert.equal(evaluarFormulaGasto("raiz(81)", {}), 9);
  assert.throws(() => evaluarFormulaGasto("constructor", {}), /reservado/i);
  assert.throws(() => evaluarFormulaGasto("monto + impuesto", { monto: 100 }), /Falta/i);
});

test("estado limpio contiene la deducción inicial sin movimientos", () => {
  const estado = construirLimpioEstado("2026-01-15");
  assert.equal(estado.meta.hoyISO, "2026-01-15");
  assert.equal(estado.pacientes.length, 0);
  assert.equal(estado.cobros.length, 0);
  assert.equal(estado.apartados[0].valor, 10);
});

test("métricas separan ingresos reales y pendientes de citas", () => {
  const estado = construirLimpioEstado("2026-01-15");
  estado.pacientes.push({
    id: "pac_1", nombre: "Paciente QA", telefono: "3001234567",
    servicios: ["srv_dom"], notas: ""
  });
  estado.citas.push({
    id: "cit_1", pacienteId: "pac_1", servicioId: "srv_dom",
    fecha: "2026-01-15", inicio: "09:00", fin: "10:00",
    estadoPago: "pendiente", estado: "realizada", valor: 80000
  });
  const metricas = calcularServidorMetricas(
    estado,
    "2026-01-15",
    "2026-01-31"
  );
  assert.equal(metricas.ingresos, 0);
  assert.equal(metricas.pendienteCobro, 80000);
});

test("períodos mensuales cubren el mes completo sin solapamiento", () => {
  const rango = resolvePeriodRange(
    { opcion: "1m", modoPeriodo: "calendario", fechaReferencia: "2026-02-10" },
    "2026-02-10"
  );
  assert.equal(rango.start, "2026-02-01");
  assert.equal(rango.end, "2026-02-28");
});

test("validadores rechazan nombres vacíos y números no finitos", () => {
  assert.equal(esNombrePersonaValido("Paciente válido"), true);
  assert.equal(esNombrePersonaValido("   "), false);
  assert.equal(leerNumeroFinito("12.50"), 12.5);
  assert.equal(leerNumeroFinito("Infinity"), null);
});
