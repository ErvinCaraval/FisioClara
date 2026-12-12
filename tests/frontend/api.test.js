import test from "node:test";
import assert from "node:assert/strict";
import {
  eliminarRemotoPeriodosCerrados,
  establecerIdPestana,
  establecerTokenCsrf,
  actualizarEstadoUsuarioAdmin,
  actualizarRolUsuarioAdmin,
  eliminarUsuarioAdmin,
  obtenerHistorialFinancieroUsuarioAdmin,
  obtenerUsuariosAdmin,
  obtenerRemotoEstado,
  obtenerRemotoMetricas
} from "../../frontend/src/core/api.js";

test("authenticated API requests carry the current tab identifier", async (t) => {
  const idPestana = "a".repeat(32);
  establecerIdPestana(idPestana);
  const mockFetch = t.mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ revision: 1 }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    })
  );

  await obtenerRemotoEstado();

  assert.equal(mockFetch.mock.calls[0].arguments[1].headers["X-Fisioclara-Tab-ID"], idPestana);
});

test("metrics API sends the frontend-resolved range without period configuration", async (t) => {
  const mockFetch = t.mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ metrics: {}, range: { start: "2026-12-10", end: "2027-01-09" } }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    })
  );
  await obtenerRemotoMetricas("2026-12-10", "2027-01-09", "1m");

  const url = new URL(mockFetch.mock.calls[0].arguments[0], "http://localhost");
  assert.equal(url.searchParams.get("start"), "2026-12-10");
  assert.equal(url.searchParams.get("end"), "2027-01-09");
  assert.equal(url.searchParams.get("period"), "1m");
  assert.equal(url.searchParams.has("periodConfig"), false);
  assert.equal(url.searchParams.has("reference"), false);
});

test("closed-period deletion sends the selected IDs and revision with CSRF protection", async (t) => {
  establecerIdPestana("b".repeat(32));
  establecerTokenCsrf("csrf-token-test");
  const mockFetch = t.mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ deletedPeriodIds: ["period-1"] }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    })
  );

  await eliminarRemotoPeriodosCerrados(["period-1"], 7);

  const [url, options] = mockFetch.mock.calls[0].arguments;
  assert.equal(new URL(url, "http://localhost").pathname, "/api/periods/closed/delete");
  assert.equal(options.method, "POST");
  assert.deepEqual(JSON.parse(options.body), { ids: ["period-1"], expectedRevision: 7 });
  assert.equal(options.headers["X-Fisioclara-Tab-ID"], "b".repeat(32));
  assert.equal(options.headers["X-CSRF-Token"], "csrf-token-test");
});

test("admin user requests include CSRF protection and send only the selected access status", async (t) => {
  establecerIdPestana("c".repeat(32));
  establecerTokenCsrf("admin-csrf-token");
  const mockFetch = t.mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ users: [], user: { id: 4, status: "activo" } }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    })
  );

  await obtenerUsuariosAdmin();
  await actualizarEstadoUsuarioAdmin(4, "activo");
  await actualizarRolUsuarioAdmin(4, "admin");

  const [listCall, updateCall, roleCall] = mockFetch.mock.calls;
  assert.equal(new URL(listCall.arguments[0], "http://localhost").pathname, "/api/admin/users");
  assert.equal(new URL(updateCall.arguments[0], "http://localhost").pathname, "/api/admin/users/4");
  assert.equal(updateCall.arguments[1].method, "PATCH");
  assert.deepEqual(JSON.parse(updateCall.arguments[1].body), { status: "activo" });
  assert.equal(updateCall.arguments[1].headers["X-CSRF-Token"], "admin-csrf-token");
  assert.equal(new URL(roleCall.arguments[0], "http://localhost").pathname, "/api/admin/users/4/role");
  assert.equal(roleCall.arguments[1].method, "PATCH");
  assert.deepEqual(JSON.parse(roleCall.arguments[1].body), { role: "admin" });
  assert.equal(roleCall.arguments[1].headers["X-CSRF-Token"], "admin-csrf-token");
});

test("admin financial history request loads only the selected account's movement history", async (t) => {
  const mockFetch = t.mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ hasData: true, state: {} }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    })
  );

  await obtenerHistorialFinancieroUsuarioAdmin(12);

  const url = new URL(mockFetch.mock.calls[0].arguments[0], "http://localhost");
  assert.equal(url.pathname, "/api/admin/users/12/financial-history");
  assert.equal(url.search, "");
});

test("admin account deletion uses DELETE and CSRF protection", async (t) => {
  establecerIdPestana("d".repeat(32));
  establecerTokenCsrf("delete-admin-csrf-token");
  const mockFetch = t.mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ deleted: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    })
  );

  await eliminarUsuarioAdmin(12);

  const [url, options] = mockFetch.mock.calls[0].arguments;
  assert.equal(new URL(url, "http://localhost").pathname, "/api/admin/users/12");
  assert.equal(options.method, "DELETE");
  assert.equal(options.headers["X-Fisioclara-Tab-ID"], "d".repeat(32));
  assert.equal(options.headers["X-CSRF-Token"], "delete-admin-csrf-token");
});
