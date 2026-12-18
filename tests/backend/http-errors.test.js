import test from "node:test";
import assert from "node:assert/strict";
import { crearErrorPublico } from "../../backend/src/http/errors.js";

test("public errors preserve client errors but mask internal server messages", () => {
  assert.deepEqual(
    crearErrorPublico(Object.assign(new Error("Solicitud inválida"), { statusCode: 400 })),
    { statusCode: 400, body: { error: "Solicitud inválida" } }
  );
  assert.deepEqual(
    crearErrorPublico(Object.assign(new Error("private SQL details"), { statusCode: 500 })),
    { statusCode: 500, body: { error: "Error interno del servidor." } }
  );
});

test("public conflicts retain the current revision without exposing unrelated error details", () => {
  assert.deepEqual(
    crearErrorPublico(Object.assign(new Error("conflict"), {
      statusCode: 409,
      currentRevision: 7
    })),
    { statusCode: 409, body: { error: "conflict", currentRevision: 7 } }
  );
});
