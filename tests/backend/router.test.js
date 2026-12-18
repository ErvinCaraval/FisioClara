import test from "node:test";
import assert from "node:assert/strict";
import { crearSolicitudManejador } from "../../backend/src/router.js";
import { crearLimitadorTasa, obtenerClaveCliente } from "../../backend/src/http/rate-limiter.js";

test("rate limiter allows the configured burst and blocks within the window", () => {
  let now = 1_000;
  const limiter = crearLimitadorTasa({
    maximo: 2,
    ventanaMs: 60_000,
    ahora: () => now
  });

  assert.equal(limiter.permitir("cliente").permitido, true);
  assert.equal(limiter.permitir("cliente").permitido, true);
  assert.equal(limiter.permitir("cliente").permitido, false);

  now += 60_000;
  assert.equal(limiter.permitir("cliente").permitido, true);
});

test("client keys ignore forwarded headers unless a trusted proxy is configured", () => {
  const req = {
    headers: { "x-forwarded-for": "198.51.100.10, 198.51.100.11" },
    socket: { remoteAddress: "192.0.2.5" }
  };
  assert.equal(obtenerClaveCliente(req), "192.0.2.5");
  assert.equal(obtenerClaveCliente(req, { trustProxyHeaders: true }), "198.51.100.11");
  assert.equal(
    obtenerClaveCliente({ ...req, headers: { "x-forwarded-for": "spoofed" } }, { trustProxyHeaders: true }),
    "192.0.2.5"
  );
});

test("the backend does not serve frontend routes", async () => {
  const manejar = crearSolicitudManejador({
    db: {},
    config: {},
    auth: {}
  });

  for (const pathname of ["/", "/admin", "/resumen", "/assets/app.css"]) {
    const res = {
      writeHead(statusCode, headers) {
        this.statusCode = statusCode;
        this.headers = headers;
      },
      end(body) {
        this.body = body.toString();
      }
    };
    await manejar({
      method: "GET",
      url: pathname,
      headers: { host: "api.example" }
    }, res);

    assert.equal(res.statusCode, 404);
    assert.deepEqual(JSON.parse(res.body), { error: "Ruta no encontrada." });
  }
});

test("the API masks internal error details while logging the original failure", async () => {
  const manejar = crearSolicitudManejador({
    db: { health: async () => { throw new Error("private database connection detail"); } },
    config: { trustProxyHeaders: false },
    auth: {}
  });
  const res = {
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body) {
      this.body = body.toString();
    }
  };
  const originalError = console.error;
  const logs = [];
  console.error = (...args) => logs.push(args);
  try {
    await manejar({
      method: "GET",
      url: "/api/health",
      headers: { host: "api.example" }
    }, res);
  } finally {
    console.error = originalError;
  }

  assert.equal(res.statusCode, 500);
  assert.deepEqual(JSON.parse(res.body), { error: "Error interno del servidor." });
  assert.equal(logs.length, 1);
  assert.match(logs[0][1].message, /private database connection detail/);
});
