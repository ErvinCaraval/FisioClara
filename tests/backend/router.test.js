import test from "node:test";
import assert from "node:assert/strict";
import { crearLimitadorTasa, crearSolicitudManejador } from "../../backend/src/router.js";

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
