import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { inicioServidor } from "../../../backend/src/server.js";
import { validarEntornoQa } from "../helpers/database-safety.js";

const databaseUrl = process.env.DATABASE_URL ||
  "postgresql:///fisioclara_local_development?host=/var/run/postgresql";
validarEntornoQa(databaseUrl, process.env.DATABASE_MIGRATIONS_URL || databaseUrl);

test("Fuzz local rechaza payloads estructuralmente peligrosos", async () => {
  const app = await inicioServidor({
    host: "127.0.0.1",
    port: 0,
    databaseUrl,
    migrationDatabaseUrl: process.env.DATABASE_MIGRATIONS_URL || databaseUrl,
    schema: `qa_fuzz_${randomUUID().replaceAll("-", "")}`,
    dropSchemaOnClose: true,
    authRequired: false,
    accessKey: "secure-local-key",
    maxBodyBytes: 8192,
    httpsKeyFile: "",
    httpsCertFile: ""
  });
  const payloads = [
    "",
    "{",
    "[]",
    "null",
    JSON.stringify({ state: null }),
    JSON.stringify({ state: { pacientes: null } }),
    JSON.stringify({ state: { pacientes: Array(100).fill({ nombre: "<script>" }) } }),
    " ".repeat(9000),
    JSON.stringify({ __proto__: { admin: true } }),
    JSON.stringify({ expression: "__proto__", variables: { constructor: 1 } })
  ];

  try {
    for (const payload of payloads) {
      const response = await fetch(`${app.url}/api/state`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-Fisioclara-Key": "secure-local-key"
        },
        body: payload
      });
      assert.ok([400, 413, 422].includes(response.status), `payload inesperado: ${response.status}`);
    }

    for (let index = 0; index < 50; index += 1) {
      const response = await fetch(`${app.url}/api/expenses/formula/preview`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Fisioclara-Key": "secure-local-key"
        },
        body: JSON.stringify({
          expression: index % 2 ? `${"(".repeat(index % 8)}constructor${")".repeat(index % 8)}` : `${index} / 0`,
          variables: {}
        })
      });
      assert.ok([400, 422, 200].includes(response.status));
      assert.ok(response.status !== 500);
    }
  } finally {
    await app.close();
  }
});
