import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { inicioServidor } from "../../../backend/src/server.js";
import { validarEntornoQa } from "../helpers/database-safety.js";

const databaseUrl = process.env.DATABASE_URL ||
  "postgresql:///fisioclara_local_development?host=/var/run/postgresql";
validarEntornoQa(databaseUrl, process.env.DATABASE_MIGRATIONS_URL || databaseUrl);

test("acceso sin clave y payload excesivo son rechazados", async () => {
  const app = await inicioServidor({
    host: "127.0.0.1",
    port: 0,
    databaseUrl,
    migrationDatabaseUrl: process.env.DATABASE_MIGRATIONS_URL || databaseUrl,
    schema: `qa_${randomUUID().replaceAll("-", "")}`,
    dropSchemaOnClose: true,
    authRequired: false,
    accessKey: "secure-local-key",
    maxBodyBytes: 1024,
    httpsKeyFile: "",
    httpsCertFile: ""
  });

  test("cuerpos HTTP malformados y rutas inseguros reciben respuestas controladas", async () => {
    const app = await inicioServidor({
      host: "127.0.0.1",
      port: 0,
      databaseUrl,
      migrationDatabaseUrl: process.env.DATABASE_MIGRATIONS_URL || databaseUrl,
      schema: `qa_${randomUUID().replaceAll("-", "")}`,
      dropSchemaOnClose: true,
      authRequired: false,
      accessKey: "secure-local-key",
      maxBodyBytes: 4096,
      httpsKeyFile: "",
      httpsCertFile: ""
    });
    try {
      const malformed = await fetch(`${app.url}/api/state`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Fisioclara-Key": "secure-local-key"
        },
        body: "{malformed"
      });
      assert.ok([400, 422].includes(malformed.status));

      const wrongType = await fetch(`${app.url}/api/expenses/formula/preview`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Fisioclara-Key": "secure-local-key"
        },
        body: JSON.stringify({ expression: null, variables: [] })
      });
      assert.ok([400, 422].includes(wrongType.status));

      const traversal = await fetch(
        `${app.url}/api/%2e%2e/%2e%2e/etc/passwd`,
        { headers: { "X-Fisioclara-Key": "secure-local-key" } }
      );
      assert.ok([404, 400].includes(traversal.status));
    } finally {
      await app.close();
    }
  });
  try {
    const denied = await fetch(`${app.url}/api/state`);
    assert.equal(denied.status, 401);

    const oversized = await fetch(`${app.url}/api/state`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Fisioclara-Key": "secure-local-key"
      },
      body: " ".repeat(2048)
    });
    assert.equal(oversized.status, 413);

    const unknown = await fetch(`${app.url}/api/not-a-route`, {
      headers: { "X-Fisioclara-Key": "secure-local-key" }
    });
    assert.equal(unknown.status, 404);
  } finally {
    await app.close();
  }
});

