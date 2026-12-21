import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { crearBaseDatos } from "../../../database/src/postgres.js";
import { inicioServidor } from "../../../backend/src/server.js";
import { validarEntornoQa } from "../helpers/database-safety.js";

const databaseUrl = process.env.DATABASE_URL ||
  "postgresql:///fisioclara_local_development?host=/var/run/postgresql";
const migrationDatabaseUrl = process.env.DATABASE_MIGRATIONS_URL || databaseUrl;
validarEntornoQa(databaseUrl, migrationDatabaseUrl);

test("persistencia aislada crea, lee, revisa y reinicia estado", async () => {
  const schema = `qa_${randomUUID().replaceAll("-", "")}`;
  const database = await crearBaseDatos(databaseUrl, {
    migrationDatabaseUrl,
    schema,
    dropSchemaOnClose: true
  });
  try {
    const clean = await database.readState();
    assert.equal(clean.revision, 1);
    const state = clean.state;
    state.pacientes.push({
      id: "pac_qa",
      nombre: "Paciente QA aislado",
      telefono: "3001234567",
      servicios: ["srv_dom"],
      notas: ""
    });
    const saved = await database.writeState(state, { expectedRevision: clean.revision });
    assert.equal(saved.revision, 2);
    const reread = await database.readState();
    assert.equal(reread.state.pacientes[0].nombre, "Paciente QA aislado");
  } finally {
    await database.close();
  }
});

test("API aislada responde salud, métricas y protección de acceso", async () => {
  const schema = `qa_${randomUUID().replaceAll("-", "")}`;
  const app = await inicioServidor({
    host: "127.0.0.1",
    port: 0,
    databaseUrl,
    migrationDatabaseUrl,
    schema,
    dropSchemaOnClose: true,
    authRequired: false,
    accessKey: "qa-local-key",
    httpsKeyFile: "",
    httpsCertFile: ""
  });
  try {
    const headers = { "X-Fisioclara-Key": "qa-local-key" };
    let response = await fetch(`${app.url}/api/health`);
    assert.equal(response.status, 200);

    response = await fetch(`${app.url}/api/state`);
    assert.equal(response.status, 401);

    response = await fetch(`${app.url}/api/health`, {
      headers: { "X-Fisioclara-Key": "qa-local-key" }
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, storage: "postgresql" });

    response = await fetch(`${app.url}/api/metrics?start=2026-01-01&end=2026-01-31`, {
      headers: { "X-Fisioclara-Key": "qa-local-key" }
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.metrics.startISO, "2026-01-01");

    response = await fetch(`${app.url}/api/expenses/formula/preview`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Fisioclara-Key": "qa-local-key"
      },
      body: JSON.stringify({ expression: "porcentaje(100000, 10)", variables: {} })
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).amount, 10000);

    response = await fetch(`${app.url}/api/state`, { headers });
    assert.equal(response.status, 200);
    const initial = await response.json();

    response = await fetch(`${app.url}/api/state`, {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ state: { invalid: true }, expectedRevision: initial.revision })
    });
    assert.equal(response.status, 400);

    response = await fetch(`${app.url}/api/state`, {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ state: initial.state, expectedRevision: initial.revision })
    });
    assert.equal(response.status, 200);
    const updated = await response.json();
    assert.equal(updated.revision, initial.revision + 1);

    response = await fetch(`${app.url}/api/state`, {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ state: initial.state, expectedRevision: initial.revision })
    });
    assert.equal(response.status, 409);
  } finally {
    await app.close();
  }
});

test("rechazo de revisión concurrente no permite sobrescritura perdida", async () => {
  const schema = `qa_${randomUUID().replaceAll("-", "")}`;
  const database = await crearBaseDatos(databaseUrl, {
    schema,
    dropSchemaOnClose: true
  });
  try {
    const initial = await database.readState();
    const first = await database.writeState(initial.state, { expectedRevision: initial.revision });
    await assert.rejects(
      () => database.writeState(first.state, { expectedRevision: initial.revision }),
      (error) => error.statusCode === 409
    );
  } finally {
    await database.close();
  }
});

test("snapshot SQL no contiene parámetros exclusivos de PostgreSQL 17", async () => {
  const schemaSql = await readFile(
    new URL("../../../database/schema.sql", import.meta.url),
    "utf8"
  );
  assert.doesNotMatch(schemaSql, /^\s*SET\s+transaction_timeout\s*=/m);
});
