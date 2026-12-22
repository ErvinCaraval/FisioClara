import test from "node:test";
import assert from "node:assert/strict";

import {
  actualizarEstadoUsuarioAdmin,
  actualizarRolUsuarioAdmin,
  cerrarSesion,
  comprobarSalud,
  conciliarRemotoDiezmo,
  eliminarRemotoPeriodosCerrados,
  eliminarRemotoOnboardingProgreso,
  eliminarUsuarioAdmin,
  establecerIdPestana,
  establecerTokenCsrf,
  enviarRemotoEstado,
  obtenerHistorialFinancieroUsuarioAdmin,
  obtenerRemotoEstado,
  obtenerRemotoOnboardingProgreso,
  obtenerRemotoMetricas,
  obtenerRemotoProyecciones,
  obtenerUsuariosAdmin,
  previsualizarFormulaGastoRemota,
  restaurarRemotoRespaldo,
  restablecerRemotoEstado,
  guardarRemotoOnboardingProgreso
} from "../../../frontend/src/core/api.js";

function respuestaJson(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

function urlAbsoluta(value) {
  return new URL(value, "http://fisioclara.test");
}

async function conFetchMock(handler, run) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = handler;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("cliente API serializa todos los endpoints y propaga encabezados de sesión", async () => {
  const requests = [];
  establecerIdPestana("a".repeat(32));
  establecerTokenCsrf("csrf-qa");

  await conFetchMock(async (url, options) => {
    requests.push({ url: String(url), options });
    return respuestaJson({ ok: true, revision: 3 });
  }, async () => {
    await obtenerRemotoEstado();
    await enviarRemotoEstado({ pacientes: [] }, 2);
    await eliminarRemotoPeriodosCerrados(["period_1"], 3);
    await restaurarRemotoRespaldo({ pacientes: [] });
    await restablecerRemotoEstado();
    await obtenerRemotoOnboardingProgreso();
    await guardarRemotoOnboardingProgreso({ schemaVersion: 1 }, 2);
    await eliminarRemotoOnboardingProgreso();
    await conciliarRemotoDiezmo();
    await obtenerRemotoMetricas("2026-01-01", "2026-01-31", "1m", "ocurrencia");
    await previsualizarFormulaGastoRemota("cantidad * precio", { cantidad: 2, precio: 10 });
    await obtenerRemotoProyecciones(6, 2, {
      start: "2026-01-01",
      end: "2026-01-31",
      option: "1m",
      mode: "anclado",
      interval: 2,
      anchor: "2026-01-01",
      weekStartDay: 0
    });
    await cerrarSesion();
    await obtenerUsuariosAdmin();
    await actualizarEstadoUsuarioAdmin("user/1", "activo");
    await actualizarRolUsuarioAdmin(2, "admin");
    await eliminarUsuarioAdmin(3);
    await obtenerHistorialFinancieroUsuarioAdmin(4);
  });

  assert.equal(requests.length, 18);
  assert.deepEqual(
    requests.slice(0, 9).map(({ url, options }) => [
      urlAbsoluta(url).pathname,
      options.method
    ]),
    [
      ["/api/state", "GET"],
      ["/api/state", "PUT"],
      ["/api/periods/closed/delete", "POST"],
      ["/api/backup/restore", "POST"],
      ["/api/state/reset", "POST"],
      ["/api/onboarding/progress", "GET"],
      ["/api/onboarding/progress", "PUT"],
      ["/api/onboarding/progress", "DELETE"],
      ["/api/tithe/reconcile", "POST"]
    ]
  );
  const mutation = requests[1];
  assert.deepEqual(JSON.parse(mutation.options.body), {
    state: { pacientes: [] },
    expectedRevision: 2
  });
  assert.equal(mutation.options.headers["X-Fisioclara-Tab-ID"], "a".repeat(32));
  assert.equal(mutation.options.headers["X-CSRF-Token"], "csrf-qa");
  assert.equal(requests[0].options.headers["X-CSRF-Token"], undefined);

  const metricsUrl = urlAbsoluta(requests[9].url);
  assert.equal(metricsUrl.searchParams.get("basis"), "ocurrencia");
  assert.equal(metricsUrl.searchParams.get("period"), "1m");
  const projectionUrl = urlAbsoluta(requests[11].url);
  assert.equal(projectionUrl.searchParams.get("referenceMode"), "anclado");
  assert.equal(projectionUrl.searchParams.get("weekStartDay"), "0");

  assert.equal(urlAbsoluta(requests[12].url).pathname, "/api/auth/logout");
  assert.equal(urlAbsoluta(requests[13].url).pathname, "/api/admin/users");
  assert.equal(urlAbsoluta(requests[14].url).pathname, "/api/admin/users/user%2F1");
  assert.equal(urlAbsoluta(requests[15].url).pathname, "/api/admin/users/2/role");
  assert.equal(urlAbsoluta(requests[16].url).pathname, "/api/admin/users/3");
  assert.equal(urlAbsoluta(requests[17].url).pathname, "/api/admin/users/4/financial-history");
  establecerTokenCsrf(null);
});

test("cliente API informa errores HTTP y JSON inválido y redirige sesiones caducadas", async () => {
  await conFetchMock(async () => respuestaJson({ error: "No autorizado", detail: "private" }, 403), async () => {
    await assert.rejects(obtenerRemotoEstado(), (error) => {
      assert.equal(error.status, 403);
      assert.deepEqual(error.data, { error: "No autorizado", detail: "private" });
      return true;
    });
  });

  await conFetchMock(async () => new Response("{invalid"), async () => {
    await assert.rejects(obtenerRemotoEstado(), SyntaxError);
  });

  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
  const destinations = [];
  try {
    globalThis.window = {
      location: {
        pathname: "/agenda",
        replace: (path) => destinations.push(path)
      }
    };
    await conFetchMock(async () => respuestaJson({ error: "expired" }, 401), async () => {
      await assert.rejects(obtenerRemotoEstado(), { status: 401 });
    });
    assert.deepEqual(destinations, ["/"]);

    globalThis.window.location.pathname = "/admin";
    await conFetchMock(async () => respuestaJson({ error: "expired" }, 401), async () => {
      await assert.rejects(obtenerRemotoEstado(), { status: 401 });
    });
    assert.deepEqual(destinations, ["/", "/admin"]);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "window", descriptor);
    else delete globalThis.window;
  }
});

test("salud falla de forma explícita como false y rechaza identificadores de pestaña inválidos", async () => {
  await conFetchMock(async () => respuestaJson({ ok: false }, 503), async () => {
    assert.equal(await comprobarSalud(), false);
  });
  assert.throws(() => establecerIdPestana("short"), /no es válido/);
});
