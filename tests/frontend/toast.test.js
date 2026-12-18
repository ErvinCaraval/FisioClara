import test from "node:test";
import assert from "node:assert/strict";
import { mostrarToast } from "../../frontend/src/ui/toast.js";

test("period notifications are highlighted and remain visible for their configured duration", () => {
  const propiedades = ["document", "window", "setTimeout", "clearTimeout"];
  const descriptores = new Map(
    propiedades.map((propiedad) => [propiedad, Object.getOwnPropertyDescriptor(globalThis, propiedad)])
  );
  const clases = new Set(["hidden"]);
  const elemento = {
    textContent: "",
    classList: {
      add: (clase) => clases.add(clase),
      remove: (clase) => clases.delete(clase),
      toggle(clase, forzado) {
        if (forzado) clases.add(clase);
        else clases.delete(clase);
      }
    }
  };
  let duracion;
  let ocultar;

  globalThis.document = { getElementById: () => elemento };
  globalThis.window = { requestAnimationFrame: (callback) => callback() };
  globalThis.setTimeout = (callback, tiempo) => {
    ocultar = callback;
    duracion = tiempo;
    return 1;
  };
  globalThis.clearTimeout = () => {};

  try {
    mostrarToast("Mensual: 1 al 31 dic 2026", { duration: 4500, variant: "period" });

    assert.equal(elemento.textContent, "Mensual: 1 al 31 dic 2026");
    assert.equal(clases.has("toast-period"), true);
    assert.equal(clases.has("hidden"), false);
    assert.equal(duracion, 4500);

    ocultar();
    assert.equal(clases.has("hidden"), true);
    assert.equal(clases.has("toast-period"), false);
  } finally {
    for (const [propiedad, descriptor] of descriptores) {
      if (descriptor) Object.defineProperty(globalThis, propiedad, descriptor);
      else delete globalThis[propiedad];
    }
  }
});
