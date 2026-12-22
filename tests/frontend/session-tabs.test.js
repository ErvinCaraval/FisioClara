import assert from "node:assert/strict";
import test from "node:test";
import { registrarSesionPestana } from "../../frontend/src/core/session-tabs.js";

test("solo una sesión de la misma cuenta en otra pestaña reemplaza la sesión actual", () => {
  const channel = {
    closed: false,
    listener: null,
    message: null,
    addEventListener(type, listener) {
      assert.equal(type, "message");
      this.listener = listener;
    },
    postMessage(message) {
      this.message = message;
    },
    close() {
      this.closed = true;
    }
  };
  let replaced = 0;
  const close = registrarSesionPestana({
    tabId: "tab-a",
    userId: 1,
    onSessionReplaced: () => replaced += 1,
    createChannel: (name) => {
      assert.equal(name, "fisioclara-session");
      return channel;
    }
  });

  assert.deepEqual(channel.message, { type: "active-tab", tabId: "tab-a", userId: 1 });
  channel.listener({ data: { type: "active-tab", tabId: "tab-b", userId: 2 } });
  channel.listener({ data: { type: "active-tab", tabId: "tab-a", userId: 1 } });
  assert.equal(replaced, 0);

  channel.listener({ data: { type: "active-tab", tabId: "tab-b", userId: 1 } });
  assert.equal(replaced, 1);
  close();
  assert.equal(channel.closed, true);
});

test("no anuncia una sesión sin identidad autenticada", () => {
  const close = registrarSesionPestana({
    tabId: "tab-a",
    userId: null,
    onSessionReplaced: () => assert.fail("no debe registrarse sin una cuenta"),
    createChannel: () => assert.fail("no debe abrir un canal sin una cuenta")
  });

  assert.equal(typeof close, "function");
});
