import test from "node:test";
import assert from "node:assert/strict";

import { crearAlmacen } from "../../../frontend/src/core/store.js";
import { construirLimpioEstado } from "../../../frontend/src/core/migrations.js";
import { ALMACENAMIENTO_CLAVE } from "../../../frontend/src/config/constants.js";

function crearStorageInicializado(value = null) {
  const data = new Map();
  if (value !== null) data.set(ALMACENAMIENTO_CLAVE, value);
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, valueToStore) => data.set(key, String(valueToStore))
  };
}

function crearPaciente(id, nombre) {
  return {
    id,
    nombre,
    iniciales: nombre.slice(0, 1),
    telefono: "Sin registrar",
    pagador: "El mismo paciente",
    direccion: "Domicilio",
    nota: "",
    activo: true,
    servicioIds: ["srv_dom"]
  };
}

test("almacén local inicializa, actualiza, notifica, audita y restaura respaldos", () => {
  const storage = crearStorageInicializado();
  const store = crearAlmacen({
    storage,
    api: { checkHealth: async () => false },
    nowProvider: () => "2026-04-15"
  });
  assert.equal(store.getState().meta.hoyISO, "2026-04-15");
  assert.equal(store.getState().pacientes.length, 0);

  let notifications = 0;
  const unsubscribe = store.subscribe(() => notifications++);
  store.update((state) => state.pacientes.push(crearPaciente("pac_local", "Local")), {
    audit: { accion: "Paciente creado", detalle: "Local", nuevo: "Activo" }
  });
  assert.equal(notifications, 1);
  assert.equal(store.getState().auditoria[0].accion, "Paciente creado");
  assert.equal(JSON.parse(storage.data.get(ALMACENAMIENTO_CLAVE)).pacientes[0].id, "pac_local");

  const restored = store.restoreBackup(structuredClone(store.getState()));
  assert.equal(restored.pacientes[0].nombre, "Local");
  assert.equal(notifications, 2);
  const reset = store.resetToCleanState();
  assert.equal(reset.pacientes.length, 0);
  assert.equal(notifications, 3);
  assert.equal(store.getPersistenceError(), null);
  unsubscribe();
  store.saveState();
  assert.equal(notifications, 3);
});

test("almacén queda en modo local si el backend no responde", async () => {
  let reads = 0;
  const store = crearAlmacen({
    storage: crearStorageInicializado(),
    api: {
      checkHealth: async () => {
        throw new Error("The health preflight should not run");
      },
      fetchRemoteState: async () => {
        reads++;
        throw new Error("Backend unavailable");
      }
    },
    nowProvider: () => "2026-04-15"
  });
  assert.equal(await store.initRemoteSync(), false);
  assert.equal(reads, 1);
  assert.equal(store.getSyncInfo().status, "offline");
  assert.equal(store.getSyncInfo().backendEnabled, false);
});

test("sincronización remota reemplaza estado local por la instantánea del servidor", async () => {
  const remoteState = construirLimpioEstado("2026-04-15");
  remoteState.pacientes.push(crearPaciente("pac_remote", "Remoto"));
  const store = crearAlmacen({
    storage: crearStorageInicializado(),
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => ({
        revision: 8,
        isEmpty: false,
        state: structuredClone(remoteState)
      })
    },
    nowProvider: () => "2026-04-15"
  });

  assert.equal(await store.initRemoteSync(), true);
  assert.deepEqual(store.getState().pacientes.map(({ id }) => id), ["pac_remote"]);
  assert.equal(store.getSyncInfo().status, "synced");
  assert.equal(store.getSyncInfo().revision, 8);
});

test("resuelve conflicto optimista fusionando altas independientes por identificador", async () => {
  const base = construirLimpioEstado("2026-04-15");
  let remoteState = structuredClone(base);
  let revision = 1;
  let initialFetch = true;
  let pushCount = 0;
  const store = crearAlmacen({
    storage: crearStorageInicializado(),
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => {
        if (initialFetch) {
          initialFetch = false;
          return { revision, isEmpty: false, state: structuredClone(base) };
        }
        return { revision, isEmpty: false, state: structuredClone(remoteState) };
      },
      pushRemoteState: async (state, expectedRevision) => {
        pushCount++;
        if (pushCount === 1) {
          revision = 2;
          remoteState = structuredClone(base);
          remoteState.pacientes.push(crearPaciente("pac_remote", "Remoto"));
          const error = new Error("revision conflict");
          error.status = 409;
          error.data = { currentRevision: revision };
          throw error;
        }
        assert.equal(expectedRevision, revision);
        remoteState = structuredClone(state);
        revision++;
        return { revision, state: structuredClone(remoteState) };
      }
    },
    nowProvider: () => "2026-04-15"
  });

  assert.equal(await store.initRemoteSync(), true);
  store.getState().pacientes.push(crearPaciente("pac_local", "Local"));
  assert.equal(await store.retrySync(), true);
  assert.deepEqual(
    store.getState().pacientes.map(({ id }) => id).sort(),
    ["pac_local", "pac_remote"]
  );
  assert.deepEqual(
    remoteState.pacientes.map(({ id }) => id).sort(),
    ["pac_local", "pac_remote"]
  );
  assert.equal(store.getSyncInfo().revision, 3);
  assert.equal(store.getSyncInfo().status, "synced");
});

test("sincronización remota conserva una edición que llega al finalizar el guardado anterior", async () => {
  const base = construirLimpioEstado("2026-04-15");
  let remoteState = structuredClone(base);
  let revision = 1;
  let pushCount = 0;
  const store = crearAlmacen({
    storage: crearStorageInicializado(),
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => ({
        revision,
        isEmpty: false,
        state: structuredClone(remoteState)
      }),
      pushRemoteState: async (state) => {
        pushCount++;
        remoteState = structuredClone(state);
        revision++;
        return { revision, state: structuredClone(remoteState) };
      }
    },
    nowProvider: () => "2026-04-15"
  });

  assert.equal(await store.initRemoteSync(), true);
  let scheduled = false;
  store.subscribeSync(({ status }) => {
    if (status !== "synced" || scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      store.getState().servicios.push({
        id: "srv_late",
        nombre: "Servicio posterior",
        valor: 105000
      });
      store.saveState();
    });
  });

  assert.equal(await store.retrySync(), true);
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(pushCount, 2);
  assert.equal(
    remoteState.servicios.find((servicio) => servicio.id === "srv_late")?.valor,
    105000
  );
});
