import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";

import { manejarAdminRutas } from "../../../backend/src/routes/admin.js";

function respuestaCapturada() {
  return {
    statusCode: 200,
    body: null,
    writeHead(statusCode) {
      this.statusCode = statusCode;
    },
    end(body) {
      this.body = body ? JSON.parse(body) : null;
    }
  };
}

test("administración rechaza sin sesión y sin rol administrador", async () => {
  const noSesion = respuestaCapturada();
  const handledNoSesion = await manejarAdminRutas({
    req: { method: "GET" },
    res: noSesion,
    pathname: "/api/admin/users",
    db: {},
    configuracion: { maxBodyBytes: 1024 },
    sesion: null
  });
  assert.equal(handledNoSesion, true);
  assert.equal(noSesion.statusCode, 401);

  const noAdmin = respuestaCapturada();
  const handledNoAdmin = await manejarAdminRutas({
    req: { method: "GET" },
    res: noAdmin,
    pathname: "/api/admin/users",
    db: {},
    configuracion: { maxBodyBytes: 1024 },
    sesion: { userId: 1, role: "usuario" }
  });
  assert.equal(handledNoAdmin, true);
  assert.equal(noAdmin.statusCode, 403);
});

test("administración cubre listado, estado, rol, eliminación e historial", async () => {
  const llamadas = [];
  const db = {
    listGoogleUsers: async () => [{ id: 2, status: "activo", role: "usuario" }],
    updateGoogleUserAccess: async (userId, status, adminId) => {
      llamadas.push(["status", userId, status, adminId]);
      return { id: userId, status };
    },
    updateGoogleUserRole: async (userId, role, adminId) => {
      llamadas.push(["role", userId, role, adminId]);
      return { id: userId, role };
    },
    deleteGoogleUser: async (userId, adminId) => {
      llamadas.push(["delete", userId, adminId]);
      return { id: userId };
    },
    readAdminFinancialHistory: async (adminId, userId) => {
      llamadas.push(["history", adminId, userId]);
      return { periods: [] };
    }
  };
  const sesion = { userId: 1, role: "admin" };

  const list = respuestaCapturada();
  await manejarAdminRutas({
    req: { method: "GET" }, res: list, pathname: "/api/admin/users",
    db, configuracion: { maxBodyBytes: 1024 }, sesion
  });
  assert.equal(list.statusCode, 200);
  assert.equal(list.body.users[0].id, 2);

  for (const [method, pathname, body, expected] of [
    ["PATCH", "/api/admin/users/2", JSON.stringify({ status: "bloqueado" }), ["status", 2, "bloqueado", 1]],
    ["PATCH", "/api/admin/users/2/role", JSON.stringify({ role: "admin" }), ["role", 2, "admin", 1]],
    ["DELETE", "/api/admin/users/2", "", ["delete", 2, 1]],
    ["GET", "/api/admin/users/2/financial-history", "", ["history", 1, 2]]
  ]) {
    const response = respuestaCapturada();
    const req = Object.assign(
      body ? Readable.from([Buffer.from(body)]) : Readable.from([]),
      { method }
    );
    await manejarAdminRutas({
      req,
      res: response,
      pathname,
      db,
      configuracion: { maxBodyBytes: 1024 },
      sesion
    });
    assert.deepEqual(llamadas.at(-1), expected);
  }
});
