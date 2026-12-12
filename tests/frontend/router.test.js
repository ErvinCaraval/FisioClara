import test from "node:test";
import assert from "node:assert/strict";
import { crearRouter } from "../../frontend/src/core/router.js";

function crearVentanaFalsa(rutaInicial = "/") {
  const historial = [rutaInicial];
  const escuchadores = new Map();
  let indice = 0;
  const ventana = {
    location: { pathname: rutaInicial },
    history: {
      pushState(_estado, _titulo, ruta) {
        historial.splice(indice + 1);
        historial.push(ruta);
        indice = historial.length - 1;
        ventana.location.pathname = ruta;
      },
      replaceState(_estado, _titulo, ruta) {
        historial[indice] = ruta;
        ventana.location.pathname = ruta;
      },
      back() {
        if (indice === 0) return;
        ventana.location.pathname = historial[--indice];
        escuchadores.get("popstate")?.();
      },
      forward() {
        if (indice >= historial.length - 1) return;
        ventana.location.pathname = historial[++indice];
        escuchadores.get("popstate")?.();
      }
    },
    addEventListener(tipo, manejador) {
      escuchadores.set(tipo, manejador);
    },
    removeEventListener(tipo, manejador) {
      if (escuchadores.get(tipo) === manejador) escuchadores.delete(tipo);
    }
  };
  return ventana;
}

test("router resolves direct section URLs and follows browser back and forward", () => {
  const ventana = crearVentanaFalsa("/agenda");
  const navegaciones = [];
  const router = crearRouter({
    windowObject: ventana,
    onNavigate: (ruta) => navegaciones.push(ruta)
  });

  test("router resolves the financial movement history route", () => {
    const ventana = crearVentanaFalsa("/historial");
    const router = crearRouter({ windowObject: ventana });

    assert.equal(router.getCurrentTab(), "historial");
    router.navigate("dinero");
    ventana.history.back();
    assert.equal(router.getCurrentTab(), "historial");

    router.destroy();
  });

  assert.equal(router.getCurrentTab(), "agenda");

  router.navigate("dinero");
  assert.equal(ventana.location.pathname, "/dinero");
  assert.equal(router.getCurrentTab(), "dinero");

  ventana.history.back();
  assert.equal(router.getCurrentTab(), "agenda");

  ventana.history.forward();
  assert.equal(router.getCurrentTab(), "dinero");
  assert.deepEqual(
    navegaciones.map(({ tab }) => tab),
    ["dinero", "agenda", "dinero"]
  );

  router.destroy();
});

test("router canonicalizes unknown paths and tabs to the home route", () => {
  const ventana = crearVentanaFalsa("/seccion-desconocida");
  const router = crearRouter({ windowObject: ventana });

  assert.equal(router.getCurrentTab(), "hoy");
  assert.equal(ventana.location.pathname, "/resumen");

  router.navigate("no-existe");
  assert.equal(router.getCurrentTab(), "hoy");
  assert.equal(ventana.location.pathname, "/resumen");

  router.destroy();
});

test("router uses the summary route as canonical and keeps the root as its alias", () => {
  const ventana = crearVentanaFalsa("/");
  const router = crearRouter({ windowObject: ventana });

  assert.equal(router.getCurrentTab(), "hoy");
  assert.equal(ventana.location.pathname, "/resumen");

  ventana.history.back();
  assert.equal(router.getCurrentTab(), "hoy");
  assert.equal(ventana.location.pathname, "/resumen");

  router.destroy();
});
