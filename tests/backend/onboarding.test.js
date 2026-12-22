import test from "node:test";
import assert from "node:assert/strict";

import { manejarApiSolicitud } from "../../backend/src/routes/api.js";

function progresoValido(userId = 42, role = "usuario") {
  return {
    schemaVersion: 1,
    userId,
    role,
    welcome: {
      status: "pending",
      snoozedUntil: null,
      updatedAt: null
    },
    tours: {},
    guides: {},
    checklist: {},
    updatedAt: null
  };
}

async function invocar({ method, body = "", session = { userId: 42, role: "usuario" }, db }) {
  const res = {
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(content = "") {
      this.body = content;
    }
  };
  try {
    await manejarApiSolicitud({
      req: {
        method,
        headers: {},
        async *[Symbol.asyncIterator]() {
          if (body) yield Buffer.from(body);
        }
      },
      res,
      url: new URL("https://app.example/api/onboarding/progress"),
      db,
      config: { authRequired: true, maxBodyBytes: 8192 },
      auth: {
        handleRequest: async () => false,
        getSession: async () => session,
        validateProtectedRequest: () => true
      }
    });
  } catch (error) {
    res.statusCode = error.statusCode || 500;
    res.body = JSON.stringify({ error: error.message });
  }
  return res;
}

test("onboarding API reads, writes and deletes the authenticated user's progress", async () => {
  const llamadas = [];
  const tenant = {
    readOnboardingProgress: async (role) => {
      llamadas.push(["read", role]);
      return { progress: progresoValido(), revision: 4, updatedAt: "2026-12-21T12:00:00.000Z" };
    },
    writeOnboardingProgress: async (role, progress, expectedRevision) => {
      llamadas.push(["write", role, progress, expectedRevision]);
      return { progress, revision: expectedRevision + 1, updatedAt: "2026-12-21T12:01:00.000Z" };
    },
    deleteOnboardingProgress: async (role) => {
      llamadas.push(["delete", role]);
      return { progress: null, revision: 0, updatedAt: null };
    }
  };
  const db = {
    forUser(userId) {
      assert.equal(userId, 42);
      return tenant;
    }
  };

  const lectura = await invocar({ method: "GET", db });
  assert.equal(lectura.statusCode, 200);
  assert.equal(JSON.parse(lectura.body).revision, 4);

  const progreso = progresoValido();
  progreso.welcome.status = "started";
  const escritura = await invocar({
    method: "PUT",
    body: JSON.stringify({ progress: progreso, expectedRevision: 4 }),
    db
  });
  assert.equal(escritura.statusCode, 200);
  assert.equal(JSON.parse(escritura.body).revision, 5);

  const eliminacion = await invocar({ method: "DELETE", db });
  assert.equal(eliminacion.statusCode, 200);
  assert.deepEqual(llamadas, [
    ["read", "usuario"],
    ["write", "usuario", progreso, 4],
    ["delete", "usuario"]
  ]);
});

test("onboarding API rejects progress from another user", async () => {
  const res = await invocar({
    method: "PUT",
    body: JSON.stringify({
      progress: progresoValido(99),
      expectedRevision: null
    }),
    db: {
      forUser() {
        return {
          writeOnboardingProgress: async () => {
            throw new Error("No debe persistirse.");
          }
        };
      }
    }
  });

  assert.equal(res.statusCode, 400);
  assert.match(JSON.parse(res.body).error, /otro usuario/);
});
