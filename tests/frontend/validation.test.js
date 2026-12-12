import test from "node:test";
import assert from "node:assert/strict";
import {
  esNombrePersonaValido,
  esTelefonoValido,
  leerEnteroSeguro,
  leerNumeroFinito
} from "../../frontend/src/domain/validation.js";
import { esValidoISOFecha } from "../../frontend/src/domain/dates.js";

test("person names require letters and reject numeric-only input", () => {
  assert.equal(esNombrePersonaValido("Laura Pérez"), true);
  assert.equal(esNombrePersonaValido("12345"), false);
  assert.equal(esNombrePersonaValido("   "), false);
  assert.equal(esNombrePersonaValido(12345), false);
});

test("phone numbers accept common international punctuation but reject letters and invalid lengths", () => {
  assert.equal(esTelefonoValido("+57 (300) 123-4567"), true);
  assert.equal(esTelefonoValido("Sin registrar"), true);
  assert.equal(esTelefonoValido("300ABC4567"), false);
  assert.equal(esTelefonoValido("123"), false);
});

test("integer input parser rejects empty, fractional and unsafe values", () => {
  assert.equal(leerEnteroSeguro("80000"), 80000);
  assert.equal(leerEnteroSeguro(""), null);
  assert.equal(leerEnteroSeguro("100.5"), null);
  assert.equal(leerEnteroSeguro("9007199254740992"), null);
});

test("finite number input parser accepts decimal percentages and rejects invalid values", () => {
  assert.equal(leerNumeroFinito("8.25"), 8.25);
  assert.equal(leerNumeroFinito(""), null);
  assert.equal(leerNumeroFinito("NaN"), null);
  assert.equal(leerNumeroFinito("Infinity"), null);
});

test("ISO date validation rejects year zero, which PostgreSQL DATE cannot store", () => {
  assert.equal(esValidoISOFecha("0000-01-01"), false);
  assert.equal(esValidoISOFecha("0001-01-01"), true);
});
