import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { crearSolicitudManejador } from "../../backend/src/router.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../frontend");

test("the /admin route serves the independent admin portal instead of the main app shell", async () => {
  const res = {
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body) {
      this.body = body.toString();
    }
  };
  const manejar = crearSolicitudManejador({
    db: {},
    config: { staticDir: root },
    auth: {}
  });

  await manejar({
    method: "GET",
    url: "/admin?auth=pending",
    headers: { host: "app.example" }
  }, res);

  assert.equal(res.statusCode, 200);
  assert.match(res.body, /Consola de administración/);
  assert.match(res.body, /adminDashboard/);
  assert.doesNotMatch(res.body, /id="applicationRoot"/);
});

test("the root route serves the main app page from the modular pages directory", async () => {
  const res = {
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body) {
      this.body = body.toString();
    }
  };
  const manejar = crearSolicitudManejador({
    db: {},
    config: { staticDir: root },
    auth: {}
  });

  await manejar({
    method: "GET",
    url: "/",
    headers: { host: "app.example" }
  }, res);

  assert.equal(res.statusCode, 200);
  assert.match(res.body, /id="applicationRoot"/);
  assert.doesNotMatch(res.body, /adminDashboard/);
});
