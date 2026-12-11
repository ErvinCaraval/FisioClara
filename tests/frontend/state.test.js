import test from "node:test";
import assert from "node:assert/strict";
import { ALMACENAMIENTO_CLAVE } from "../../frontend/src/config/constants.js";
import { crearAlmacen } from "../../frontend/src/core/store.js";

test("state migration preserves user records, keeps the tithe configurable, and never resets on demo version changes", () => {
  const guardado = {
    meta: { demoDataVersion: 1, hoyISO: "2020-01-01" },
    servicios: [{ id: "service-1", nombre: "Terapia", duracionMin: 60, valor: 80000, lugar: "Domicilio" }],
    pacientes: [{ id: "patient-1", nombre: "Paciente existente", tarifa: 80000 }],
    citas: [
      {
        id: "appointment-1",
        pacienteId: "patient-1",
        servicioId: "service-1",
        fecha: "2025-01-02",
        inicio: "10:00",
        fin: "11:00",
        valor: 80000
      }
    ],
    cobros: [],
    otrosGastos: [{
      id: "expense-legacy",
      frecuencia: "Ocasional",
      categoria: "Reparación",
      fecha: "2025-01-03",
      valor: 25000
    }],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 18,
      base: "c",
      destino: "Diezmo",
      frecuencia: "Semanal",
      entregas: []
    }],
    gastos: [{ id: "legacy-trip", valor: 10000 }],
    metasAhorro: [{ id: "legacy-goal", aportes: [] }],
    obligaciones: [],
    auditoria: []
  };
  let serializado = JSON.stringify(guardado);

  const almacen = crearAlmacen({
    nowProvider: () => "2025-01-01",
    storage: {
      getItem: (clave) => (clave === ALMACENAMIENTO_CLAVE ? serializado : null),
      setItem: (clave, valor) => {
        if (clave === ALMACENAMIENTO_CLAVE) serializado = valor;
      }
    }
  });

  const estado = almacen.getState();
  assert.equal(estado.pacientes[0].id, "patient-1");
  assert.deepEqual(estado.pacientes[0].servicioIds, ["service-1"]);
  assert.equal("tarifa" in estado.pacientes[0], false);
  assert.deepEqual(estado.citas[0].servicioIds, ["service-1"]);
  assert.equal("servicioId" in estado.citas[0], false);
  assert.equal(estado.citas[0].valor, 80000);
  assert.deepEqual(
    {
      occurrence: estado.otrosGastos[0].fechaOcurrencia,
      paid: estado.otrosGastos[0].fechaPago,
      status: estado.otrosGastos[0].estadoPago
    },
    { occurrence: "2025-01-03", paid: "2025-01-03", status: "pagado" }
  );
  assert.equal(estado.meta.demoDataVersion, 1);
  assert.equal("gastos" in estado, false);
  assert.equal("metasAhorro" in estado, false);
  assert.equal(estado.config.periodicidades.gastos.nombre, "Gastos");
  assert.deepEqual(
    {
      id: estado.apartados[0].id,
      nombre: estado.apartados[0].nombre,
      tipo: estado.apartados[0].tipo,
      valor: estado.apartados[0].valor,
      base: estado.apartados[0].base,
      frecuencia: estado.apartados[0].frecuencia
    },
    { id: "apa_diezmo", nombre: "Diezmo", tipo: "porcentaje", valor: 18, base: "c", frecuencia: "Semanal" }
  );
  assert.equal(JSON.parse(serializado).pacientes[0].id, "patient-1");
  assert.deepEqual(JSON.parse(serializado).citas[0].servicioIds, ["service-1"]);
});

test("corrupt saved data is reported and never overwritten by a normal save", () => {
  let writes = 0;
  const originalConsoleError = console.error;
  console.error = () => {};

  try {
    const almacen = crearAlmacen({
      nowProvider: () => "2025-01-01",
      storage: {
        getItem: () => "{broken json",
        setItem: () => {
          writes += 1;
        }
      }
    });
    assert.match(almacen.getPersistenceError().message, /dañados/);
    assert.throws(() => almacen.saveState(), /no pudieron leerse/);
    assert.equal(writes, 0);
  } finally {
    console.error = originalConsoleError;
  }
});

test("backup validation rejects malformed records and restore preserves state when persistence fails", () => {
  const guardado = {
    meta: { hoyISO: "2025-01-01" },
    servicios: [],
    pacientes: [{ id: "original" }],
    citas: [],
    cobros: [],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: [],
    obligaciones: [],
    auditoria: []
  };
  let serializado = JSON.stringify(guardado);
  let fallarWrites = false;

  const almacen = crearAlmacen({
    nowProvider: () => "2025-01-01",
    storage: {
      getItem: () => serializado,
      setItem: (clave, valor) => {
        if (fallarWrites) throw new Error("storage full");
        serializado = valor;
      }
    }
  });

  const respaldo = {
    ...guardado,
    pacientes: [{ id: "restored" }],
    gastos: [{ id: "legacy-trip", valor: 10000 }],
    metasAhorro: [{ id: "legacy-goal", aportes: [] }]
  };
  assert.throws(() => almacen.validateBackup({ ...respaldo, cobros: "invalid" }), /lista válida de cobros/);
  assert.equal(almacen.getState().pacientes[0].id, "original");

  const originalConsoleError = console.error;
  console.error = () => {};
  fallarWrites = true;
  try {
    assert.throws(() => almacen.restoreBackup(respaldo), /storage full/);
    assert.equal(almacen.getState().pacientes[0].id, "original");
  } finally {
    fallarWrites = false;
    console.error = originalConsoleError;
  }

  const restored = almacen.restoreBackup(respaldo);
  assert.equal(restored.pacientes[0].id, "restored");
  assert.equal("gastos" in restored, false);
  assert.equal("metasAhorro" in restored, false);
  assert.equal(JSON.parse(serializado).pacientes[0].id, "restored");
});

test("store subscribe notifies listeners on state updates, restore, and reset", () => {
  const almacen = crearAlmacen({ nowProvider: () => "2025-01-01" });
  let notifications = 0;
  const cancelarSuscripcion = almacen.subscribe(() => {
    notifications += 1;
  });

  almacen.update(
    (estado) => {
      estado.pacientes.push({ id: "p1", nombre: "Ana", servicioIds: [] });
    },
    { audit: { accion: "Crear", detalle: "Ana" } }
  );
  assert.equal(notifications, 1);
  assert.equal(almacen.getState().auditoria[0].accion, "Crear");

  almacen.resetToCleanState();
  assert.equal(notifications, 2);
  assert.equal(almacen.getState().pacientes.length, 0);

  cancelarSuscripcion();
  almacen.saveState();
  assert.equal(notifications, 2);
});

test("remote sync uploads existing local user data when server is empty and pulls when server has data", async () => {
  const localDatos = {
    meta: { hoyISO: "2026-12-05" },
    servicios: [{ id: "srv_dom", nombre: "Terapia", duracionMin: 60, valor: 80000, lugar: "Domicilio" }],
    pacientes: [{ id: "pac_local", nombre: "Paciente Local", servicioIds: ["srv_dom"] }],
    citas: [],
    cobros: [],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: [],
    obligaciones: [],
    auditoria: []
  };
  let serializado = JSON.stringify(localDatos);
  let pushedPayload = null;

  const almacenSubir = crearAlmacen({
    nowProvider: () => "2026-12-05",
    storage: {
      getItem: () => serializado,
      setItem: (_, v) => {
        serializado = v;
      }
    },
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => ({ revision: 1, isEmpty: true, state: {} }),
      pushRemoteState: async (estado, esperadoRevision) => {
        pushedPayload = { state: estado, expectedRevision: esperadoRevision };
        return { revision: 2, state: estado };
      }
    }
  });

  const conectado = await almacenSubir.initRemoteSync();
  assert.equal(conectado, true);
  assert.equal(pushedPayload.expectedRevision, 1);
  assert.equal(pushedPayload.state.pacientes[0].nombre, "Paciente Local");
  assert.equal(almacenSubir.getSyncInfo().status, "synced");

  // Caso inverso: local vacío y servidor con datos -> descarga datos del servidor
  const almacenDescargar = crearAlmacen({
    nowProvider: () => "2026-12-05",
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => ({
        revision: 5,
        isEmpty: false,
        state: {
          ...localDatos,
          pacientes: [{ id: "pac_remote", nombre: "Paciente Remoto", servicioIds: ["srv_dom"] }]
        }
      }),
      pushRemoteState: async () => ({ revision: 6 })
    }
  });

  await almacenDescargar.initRemoteSync();
  assert.equal(almacenDescargar.getState().pacientes[0].nombre, "Paciente Remoto");
  assert.equal(almacenDescargar.getSyncInfo().revision, 5);
});

test("metrics failures remain visible to callers instead of silently returning financial zeros", async () => {
  const almacen = crearAlmacen({
    nowProvider: () => "2026-12-05",
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => ({ revision: 1, isEmpty: true, state: {} }),
      fetchRemoteMetrics: async () => {
        throw new Error("Backend unavailable");
      }
    }
  });

  await almacen.initRemoteSync();
  await assert.rejects(almacen.fetchMetrics("2026-12-01", "2026-12-05"), /Backend unavailable/);
  assert.equal(almacen.getSyncInfo().status, "offline");
});

test("remote state writes from saves and metric requests are serialized", async () => {
  let revision = 0;
  let concurrentWrites = 0;
  let maximoConcurrentWrites = 0;
  let conflicts = 0;
  const almacen = crearAlmacen({
    nowProvider: () => "2026-12-05",
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => ({ revision, isEmpty: true, state: {} }),
      pushRemoteState: async (_estado, esperadoRevision) => {
        concurrentWrites += 1;
        maximoConcurrentWrites = Math.max(maximoConcurrentWrites, concurrentWrites);
        await new Promise((resolver) => setTimeout(resolver, 5));
        concurrentWrites -= 1;
        if (esperadoRevision !== revision) {
          conflicts += 1;
          const error = new Error("Revision conflict");
          error.status = 409;
          error.data = { currentRevision: revision };
          throw error;
        }
        revision += 1;
        return { revision };
      },
      fetchRemoteMetrics: async () => ({ metrics: { ingresos: 0 } })
    }
  });

  await almacen.initRemoteSync();
  almacen.update((estado) => estado.pacientes.push({ id: "p1", nombre: "Ana", servicioIds: [] }));
  const metricas = await almacen.fetchMetrics("2026-12-01", "2026-12-05");
  await new Promise((resolver) => setTimeout(resolver, 20));

  assert.deepEqual(metricas, { ingresos: 0 });
  assert.equal(maximoConcurrentWrites, 1);
  assert.equal(conflicts, 0);
  assert.equal(almacen.getSyncInfo().status, "synced");
});
