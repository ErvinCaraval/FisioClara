import test from "node:test";
import assert from "node:assert/strict";
import handler from "../../api/index.js";
import { cargarConfiguracionVercel, crearManejadorVercel } from "../../backend/src/vercel.js";
import { manejarCronRutas } from "../../backend/src/routes/cron.js";

function crearRespuestaSimulada() {
  return {
    statusCode: 200,
    headers: {},
    body: "",
    headersSent: false,
    writeHead(statusCode, headers = {}) {
      this.statusCode = statusCode;
      this.headers = headers;
      this.headersSent = true;
    },
    end(chunk = "") {
      this.body = chunk ? String(chunk) : "";
    }
  };
}

test("api/index exports a valid Vercel serverless handler function", () => {
  assert.equal(typeof handler, "function");
});

test("cargarConfiguracionVercel infers HTTPS redirect URI and secure cookies in Vercel", () => {
  const originalVercel = process.env.VERCEL;
  const originalRedirect = process.env.GOOGLE_REDIRECT_URI;
  const originalSecure = process.env.FISIOCLARA_SECURE_COOKIES;
  try {
    process.env.VERCEL = "1";
    delete process.env.GOOGLE_REDIRECT_URI;
    delete process.env.FISIOCLARA_SECURE_COOKIES;

    const cfg = cargarConfiguracionVercel(
      { headers: { "x-forwarded-host": "fisioclara.vercel.app" } },
      { databaseUrl: "postgres://neon", authRequired: true }
    );
    assert.equal(cfg.secureCookies, true);
    assert.equal(cfg.trustProxyHeaders, true);
    assert.equal(cfg.googleRedirectUri, "https://fisioclara.vercel.app/api/auth/google/callback");
  } finally {
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
    if (originalRedirect === undefined) delete process.env.GOOGLE_REDIRECT_URI;
    else process.env.GOOGLE_REDIRECT_URI = originalRedirect;
    if (originalSecure === undefined) delete process.env.FISIOCLARA_SECURE_COOKIES;
    else process.env.FISIOCLARA_SECURE_COOKIES = originalSecure;
  }
});

test("Vercel initialization errors return a generic message instead of internal details", async () => {
  const vercelHandler = crearManejadorVercel({
    cargarConfig: () => { throw new Error("private database connection detail"); }
  });
  const response = crearRespuestaSimulada();
  const originalError = console.error;
  console.error = () => {};
  try {
    await vercelHandler(
      { method: "GET", url: "/api/health", headers: { host: "app.vercel.app" } },
      response
    );
  } finally {
    console.error = originalError;
  }

  assert.equal(response.statusCode, 500);
  assert.deepEqual(JSON.parse(response.body), { error: "Error interno del servidor." });
});

test("crearManejadorVercel reuses initialized database adapter across requests", async () => {
  let initCalls = 0;
  let healthCalls = 0;
  const vercelHandler = crearManejadorVercel({
    cargarConfig: () => ({
      databaseUrl: "postgres://runtime",
      migrationDatabaseUrl: "postgres://migrations",
      databaseSchema: "public",
      authRequired: false,
      allowedGoogleEmail: "",
      initialAdminEmail: "",
      httpsKeyFile: "",
      httpsCertFile: "",
      accessKey: "",
      googleClientId: "",
      googleClientSecret: "",
      googleRedirectUri: "",
      secureCookies: false,
      sessionTtlSeconds: 3600,
      maxBodyBytes: 1024
    }),
    crearDb: async (_url, options) => {
      initCalls += 1;
      assert.equal(options.poolMax, 4);
      return {
        health: async () => { healthCalls += 1; },
        close: async () => {}
      };
    }
  });

  const res1 = crearRespuestaSimulada();
  await vercelHandler({ method: "GET", url: "/api/health", headers: { host: "app.vercel.app" } }, res1);
  const res2 = crearRespuestaSimulada();
  await vercelHandler({ method: "GET", url: "/api/health", headers: { host: "app.vercel.app" } }, res2);

  assert.equal(res1.statusCode, 200);
  assert.equal(res2.statusCode, 200);
  assert.equal(initCalls, 1);
  assert.equal(healthCalls, 2);
});

test("manejarCronRutas enforces CRON_SECRET and runs recurring expense processing", async () => {
  const resUnconfigured = crearRespuestaSimulada();
  await manejarCronRutas({
    req: { method: "GET", headers: {} },
    res: resUnconfigured,
    pathname: "/api/cron/recurring-expenses",
    db: {},
    cronSecret: ""
  });
  assert.equal(resUnconfigured.statusCode, 503);

  const resUnauthorized = crearRespuestaSimulada();
  await manejarCronRutas({
    req: { method: "GET", headers: { authorization: "Bearer wrong" } },
    res: resUnauthorized,
    pathname: "/api/cron/recurring-expenses",
    db: {},
    cronSecret: "super-secret"
  });
  assert.equal(resUnauthorized.statusCode, 401);

  const processed = [];
  const resAuthorized = crearRespuestaSimulada();
  await manejarCronRutas({
    req: { method: "GET", headers: { authorization: "Bearer super-secret" } },
    res: resAuthorized,
    pathname: "/api/cron/recurring-expenses",
    db: {
      listGoogleUsers: async () => [
        { id: 1, status: "activo" },
        { id: 2, status: "pendiente" },
        { id: 3, status: "activo" }
      ]
    },
    procesarGastosRecurrentes: async (userId) => { processed.push(userId); },
    cronSecret: "super-secret"
  });
  assert.equal(resAuthorized.statusCode, 200);
  assert.deepEqual(JSON.parse(resAuthorized.body), { ok: true, processedUsers: 2 });
  assert.deepEqual(processed, [1, 3]);
});
