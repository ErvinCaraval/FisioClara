import test from "node:test";
import assert from "node:assert/strict";

import { crearRouter } from "../../../frontend/src/core/router.js";

test("router conserva las rutas principales de regresión", () => {
  const listeners = new Map();
  const windowObject = {
    location: { pathname: "/" },
    history: {
      replaceState(_state, _title, ruta) { windowObject.location.pathname = ruta; },
      pushState(_state, _title, ruta) { windowObject.location.pathname = ruta; }
    },
    addEventListener(type, callback) { listeners.set(type, callback); },
    removeEventListener(type) { listeners.delete(type); }
  };
  let navigated = null;
  const router = crearRouter({
    windowObject,
    onNavigate: (navigation) => { navigated = navigation; }
  });
  assert.equal(windowObject.location.pathname, "/resumen");
  router.navigate("agenda");
  assert.equal(windowObject.location.pathname, "/agenda");
  assert.deepEqual(navigated, { tab: "agenda", sub: undefined });
  router.navigate("dinero");
  assert.equal(windowObject.location.pathname, "/dinero");
  router.navigate("historial");
  assert.equal(windowObject.location.pathname, "/historial");
  router.destroy();
  assert.equal(listeners.size, 0);
});
