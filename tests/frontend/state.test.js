import test from "node:test";
import assert from "node:assert/strict";
import { ALMACENAMIENTO_CLAVE } from "../../frontend/src/config/constants.js";
import { crearAlmacen } from "../../frontend/src/core/store.js";
import { normalizarEstado } from "../../frontend/src/core/migrations.js";

test("legacy active period customization migrates into its frequency-specific setting", () => {
  const { state: estado } = normalizarEstado(
    {
      config: {
        selectorGlobal: {
          opcion: "1m",
          modoPeriodo: "rango",
          intervalo: 1,
          fechaAncla: null,
          customStart: "2026-12-10",
          customEnd: "2027-01-10"
        }
      }
    },
    "2026-12-10"
  );
  assert.deepEqual(estado.config.selectorGlobal.ajustesPorPeriodo["1m"], {
    modoPeriodo: "rango",
    intervalo: 1,
    fechaAncla: null,
    customStart: "2026-12-10",
    customEnd: "2027-01-10"
  });
});

test("range period normalization preserves a valid navigation anchor", () => {
  const { state: estado } = normalizarEstado(
    {
      config: {
        selectorGlobal: {
          opcion: "6m",
          modoPeriodo: "rango",
          intervalo: 1,
          fechaAncla: "2027-01-05",
          customStart: "2027-01-05",
          customEnd: "2027-07-04"
        }
      }
    },
    "2027-01-05"
  );

  assert.equal(estado.config.selectorGlobal.fechaAncla, "2027-01-05");
  assert.equal(estado.config.selectorGlobal.ajustesPorPeriodo["6m"].fechaAncla, "2027-01-05");
  assert.equal(estado.config.selectorGlobal.customEnd, "2027-07-04");
});

test("local state normalization preserves a formula snapshot on an expense", () => {
  const formula = {
    version: 1,
    expression: "cantidad * precio",
    variables: { cantidad: 2, precio: 15000 }
  };
  const { state } = normalizarEstado({
    otrosGastos: [{ id: "expense-formula", calculoFormula: formula }]
  }, "2026-12-10");

  assert.deepEqual(state.otrosGastos[0].calculoFormula, formula);
});

test("authenticated users keep browser state under separate local storage keys", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };

  const propietario = crearAlmacen({ userId: 1, storage });
  const otraCuenta = crearAlmacen({ userId: 2, storage });
  propietario.getState().servicios[0].nombre = "Solo propietario";
  propietario.saveState();

  assert.ok(values.has(ALMACENAMIENTO_CLAVE));
  assert.ok(values.has(`${ALMACENAMIENTO_CLAVE}:usuario:2`));
  assert.equal(JSON.parse(values.get(ALMACENAMIENTO_CLAVE)).servicios[0].nombre, "Solo propietario");
  assert.notEqual(otraCuenta.getState().servicios[0].nombre, "Solo propietario");
});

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
  let healthChecks = 0;

  const almacenSubir = crearAlmacen({
    nowProvider: () => "2026-12-05",
    storage: {
      getItem: () => serializado,
      setItem: (_, v) => {
        serializado = v;
      }
    },
    api: {
      checkHealth: async () => {
        healthChecks += 1;
        return true;
      },
      fetchRemoteState: async () => ({ revision: 1, isEmpty: true, state: {} }),
      pushRemoteState: async (estado, esperadoRevision) => {
        pushedPayload = { state: estado, expectedRevision: esperadoRevision };
        return { revision: 2, state: estado };
      }
    }
  });

  const conectado = await almacenSubir.initRemoteSync();
  assert.equal(conectado, true);
  assert.equal(healthChecks, 0);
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

test("sync recovers local edits after the backend returns from startup unavailability", async () => {
  let disponible = false;
  let remoto = null;
  let revision = 0;
  const almacen = crearAlmacen({
    nowProvider: () => "2026-12-05",
    api: {
      checkHealth: async () => disponible,
      fetchRemoteState: async () => {
        if (!disponible) throw new Error("Backend unavailable");
        return {
          revision,
          isEmpty: !remoto,
          state: remoto || {}
        };
      },
      pushRemoteState: async (estado, revisionEsperada) => {
        if (revisionEsperada !== revision) {
          const error = new Error("Revision conflict");
          error.status = 409;
          error.data = { currentRevision: revision };
          throw error;
        }
        remoto = structuredClone(estado);
        revision += 1;
        return { revision, state: remoto };
      }
    }
  });

  assert.equal(await almacen.initRemoteSync(), false);
  assert.equal(almacen.getSyncInfo().backendEnabled, false);
  almacen.update((estado) => estado.pacientes.push({
    id: "local-during-outage",
    nombre: "Guardado local",
    servicioIds: []
  }));
  disponible = true;

  assert.equal(await almacen.initRemoteSync(), true);
  assert.equal(almacen.getSyncInfo().status, "synced");
  assert.equal(remoto.pacientes[0].id, "local-during-outage");
});

test("remote sync retries a local write after a temporary network outage", async () => {
  let disponible = true;
  let remoto = null;
  let revision = 0;
  const almacen = crearAlmacen({
    nowProvider: () => "2026-12-05",
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => ({
        revision,
        isEmpty: !remoto,
        state: remoto || {}
      }),
      pushRemoteState: async (estado, revisionEsperada) => {
        if (!disponible) throw new Error("Backend unavailable");
        if (revisionEsperada !== revision) {
          const error = new Error("Revision conflict");
          error.status = 409;
          error.data = { currentRevision: revision };
          throw error;
        }
        remoto = structuredClone(estado);
        revision += 1;
        return { revision, state: remoto };
      }
    }
  });

  await almacen.initRemoteSync();
  disponible = false;
  almacen.update((estado) => estado.pacientes.push({
    id: "saved-while-offline",
    nombre: "Cambios locales",
    servicioIds: []
  }));
  await almacen.retrySync();
  assert.equal(almacen.getSyncInfo().status, "offline");
  assert.equal(almacen.getState().pacientes[0].id, "saved-while-offline");

  disponible = true;
  assert.equal(await almacen.retrySync(), true);
  assert.equal(almacen.getSyncInfo().status, "synced");
  assert.equal(remoto.pacientes[0].id, "saved-while-offline");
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

test("projection queries sync the user's latest state and formula previews stay server-validated", async () => {
  let revision = 1;
  let stateSent = null;
  const almacen = crearAlmacen({
    nowProvider: () => "2026-12-05",
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => ({ revision, isEmpty: true, state: {} }),
      pushRemoteState: async (state) => {
        stateSent = state;
        revision += 1;
        return { revision };
      },
      fetchRemoteProjections: async (periods, horizon, reference) => ({ periods, horizon, reference }),
      previewRemoteExpenseFormula: async () => ({ amount: 30000 })
    }
  });
  await almacen.initRemoteSync();
  almacen.update((state) => state.periodosFinancieros.push({
    id: "period-1",
    inicio: "2026-01-01",
    fin: "2026-01-31",
    estado: "cerrado"
  }));

  const reference = {
    start: "2026-02-01",
    end: "2026-02-28",
    option: "1m",
    mode: "calendario",
    interval: 1,
    anchor: "2026-02-01"
  };
  const projections = await almacen.fetchProjections(1, 2, reference);
  const preview = await almacen.previewExpenseFormula("cantidad * precio", {
    cantidad: 3,
    precio: 10000
  });

  assert.equal(stateSent.periodosFinancieros[0].id, "period-1");
  assert.deepEqual(projections, { periods: 1, horizon: 2, reference });
  assert.deepEqual(preview, { amount: 30000 });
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

async function sincronizarEdicionesConcurrentes(estadoInicial, actualizarPrimera, actualizarSegunda) {
  let revision = 1;
  let remoto = structuredClone(estadoInicial);
  const api = {
    checkHealth: async () => true,
    fetchRemoteState: async () => ({
      revision,
      isEmpty: false,
      state: structuredClone(remoto)
    }),
    pushRemoteState: async (estado, revisionEsperada) => {
      await new Promise((resolver) => setTimeout(resolver, 5));
      if (revisionEsperada !== revision) {
        const error = new Error("Revision conflict");
        error.status = 409;
        error.data = { currentRevision: revision };
        throw error;
      }
      remoto = structuredClone(estado);
      revision += 1;
      return { revision, state: structuredClone(remoto) };
    }
  };
  const almacenes = [0, 1].map(() =>
    crearAlmacen({ nowProvider: () => "2026-12-05", api })
  );
  await Promise.all(almacenes.map((almacen) => almacen.initRemoteSync()));
  almacenes[0].update(actualizarPrimera);
  almacenes[1].update(actualizarSegunda);
  const resultados = await Promise.all(almacenes.map((almacen) => almacen.retrySync()));
  return { almacenes, resultados, remoto };
}

test("concurrent patient service additions merge as a set after a revision conflict", async () => {
  const { almacenes, resultados, remoto } = await sincronizarEdicionesConcurrentes(
    {
      meta: { hoyISO: "2026-12-05" },
      servicios: [
        { id: "srv_1", nombre: "Terapia uno", duracionMin: 30, valor: 50000, lugar: "Consultorio" },
        { id: "srv_2", nombre: "Terapia dos", duracionMin: 60, valor: 80000, lugar: "Domicilio" }
      ],
      pacientes: [{ id: "pac_1", nombre: "Paciente", servicioIds: [] }],
      citas: [],
      cobros: [],
      otrosGastos: [],
      categoriasGastos: [],
      apartados: [],
      obligaciones: [],
      auditoria: []
    },
    (estado) => estado.pacientes[0].servicioIds.push("srv_1"),
    (estado) => estado.pacientes[0].servicioIds.push("srv_2")
  );

  assert.deepEqual(resultados, [true, true]);
  assert.deepEqual(
    remoto.pacientes[0].servicioIds.slice().sort(),
    ["srv_1", "srv_2"]
  );
  assert.deepEqual(almacenes.map((almacen) => almacen.getSyncInfo().status), ["synced", "synced"]);
});

test("concurrent recurring occurrence additions merge by occurrence date", async () => {
  const { almacenes, resultados, remoto } = await sincronizarEdicionesConcurrentes(
    {
      meta: { hoyISO: "2026-12-05" },
      servicios: [],
      pacientes: [],
      citas: [],
      cobros: [],
      otrosGastos: [],
      categoriasGastos: [],
      apartados: [],
      gastosRecurrentes: [{
        id: "rec_1",
        nombre: "Internet",
        descripcion: "",
        categoria: "Servicios",
        frecuencia: "Diaria",
        intervalo: 1,
        valor: 65000,
        tipoImporte: "fijo",
        fechaInicio: "2026-12-05",
        fechaFin: null,
        estado: "activa",
        ocurrencias: []
      }],
      obligaciones: [],
      auditoria: []
    },
    (estado) => estado.gastosRecurrentes[0].ocurrencias.push({
      fecha: "2026-12-06",
      gastoId: null,
      omitida: true
    }),
    (estado) => estado.gastosRecurrentes[0].ocurrencias.push({
      fecha: "2026-12-07",
      gastoId: null,
      omitida: true
    })
  );

  assert.deepEqual(resultados, [true, true]);
  assert.deepEqual(
    remoto.gastosRecurrentes[0].ocurrencias.map((ocurrencia) => ocurrencia.fecha).sort(),
    ["2026-12-06", "2026-12-07"]
  );
  assert.deepEqual(almacenes.map((almacen) => almacen.getSyncInfo().status), ["synced", "synced"]);
});

test("concurrent payment additions merge after a revision conflict without losing either payment", async () => {
  let revision = 1;
  let remoto = null;
  const api = {
    checkHealth: async () => true,
    fetchRemoteState: async () => ({
      revision,
      isEmpty: false,
      state: structuredClone(remoto)
    }),
    pushRemoteState: async (estado, revisionEsperada) => {
      await new Promise((resolver) => setTimeout(resolver, 5));
      if (revisionEsperada !== revision) {
        const error = new Error("Revision conflict");
        error.status = 409;
        error.data = { currentRevision: revision };
        throw error;
      }
      remoto = structuredClone(estado);
      revision += 1;
      return { revision, state: structuredClone(remoto) };
    }
  };
  const estadoInicial = {
    meta: { hoyISO: "2026-12-05" },
    servicios: [{ id: "srv_dom", nombre: "Terapia", duracionMin: 60, valor: 80000, lugar: "Domicilio" }],
    pacientes: [],
    citas: [],
    cobros: [],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: [],
    gastosRecurrentes: [],
    seriesCitas: [],
    periodosFinancieros: [],
    auditoria: []
  };
  remoto = structuredClone(estadoInicial);
  const primeraPestana = crearAlmacen({ nowProvider: () => "2026-12-05", api });
  const segundaPestana = crearAlmacen({ nowProvider: () => "2026-12-05", api });
  await primeraPestana.initRemoteSync();
  await segundaPestana.initRemoteSync();

  const crearCobro = (id, pagador) => ({
    id,
    citaId: null,
    fecha: "2026-12-05",
    monto: 50000,
    medio: "Nequi",
    pagador,
    nota: "",
    esDevolucion: false
  });
  primeraPestana.update((estado) => estado.cobros.push(crearCobro("pago-pestana-1", "Cliente Uno")));
  segundaPestana.update((estado) => estado.cobros.push(crearCobro("pago-pestana-2", "Cliente Dos")));

  const [primeraSincronizacion, segundaSincronizacion] = await Promise.all([
    primeraPestana.retrySync(),
    segundaPestana.retrySync()
  ]);
  const idsRemotos = remoto.cobros.map((pago) => pago.id).sort();

  assert.deepEqual(idsRemotos, ["pago-pestana-1", "pago-pestana-2"]);
  assert.equal(primeraSincronizacion, true);
  assert.equal(segundaSincronizacion, true);
  assert.equal(primeraPestana.getSyncInfo().status, "synced");
  assert.equal(segundaPestana.getSyncInfo().status, "synced");
});

test("remote sync adopts expense type snapshots before saving a closed period again", async () => {
  let revision = 1;
  let remoto = null;
  const almacen = crearAlmacen({
    nowProvider: () => "2026-12-11",
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => ({ revision, isEmpty: true, state: {} }),
      pushRemoteState: async (estado, revisionEsperada) => {
        assert.equal(revisionEsperada, revision);
        if (remoto) {
          const periodosCerrados = new Set(
            remoto.periodosFinancieros
              .filter((periodo) => periodo.estado === "cerrado")
              .map((periodo) => periodo.id)
          );
          for (const gastoRemoto of remoto.otrosGastos.filter((gasto) =>
            periodosCerrados.has(gasto.periodoId)
          )) {
            const gastoEnviado = estado.otrosGastos.find((gasto) => gasto.id === gastoRemoto.id);
            if (gastoEnviado?.tipo !== gastoRemoto.tipo) {
              const error = new Error("Un movimiento perteneciente a un período cerrado no se puede modificar ni eliminar.");
              error.status = 409;
              error.data = { currentRevision: revision };
              throw error;
            }
          }
        }

        remoto = structuredClone(estado);
        remoto.otrosGastos = remoto.otrosGastos.map((gasto) => ({
          ...gasto,
          tipo: gasto.tipo || "Trabajo"
        }));
        revision += 1;
        return { revision, state: remoto };
      }
    }
  });

  await almacen.initRemoteSync();
  almacen.update((estado) => {
    const periodoId = "period_2027-03-03_2027-04-02";
    estado.periodosFinancieros.push({
      id: periodoId,
      opcion: "1m",
      etiqueta: "Personalizado · Marzo 2027",
      inicio: "2027-03-03",
      fin: "2027-04-02",
      estado: "cerrado",
      cerradoEn: "2026-12-11T00:00:00.000Z"
    });
    estado.otrosGastos.push({
      id: "gasto_materializado",
      periodoId,
      frecuencia: "Ocasional",
      categoria: "Insumos",
      fecha: "2027-03-05",
      fechaOcurrencia: "2027-03-05",
      fechaPago: "2027-03-05",
      estadoPago: "pagado",
      valor: 35000
    });
  });
  assert.equal(await almacen.retrySync(), true);
  assert.equal(almacen.getState().otrosGastos[0].tipo, "Trabajo");

  almacen.update((estado) => {
    estado.meta.hoyISO = "2026-12-12";
  });
  assert.equal(await almacen.retrySync(), true);
  assert.equal(almacen.getSyncInfo().status, "synced");
});

test("closed-period deletion persists the confirmed server state locally", async () => {
  let revision = 1;
  let remoto = null;
  let serializado = null;
  const periodId = "period_2026-01-01_2026-01-31";
  const almacen = crearAlmacen({
    nowProvider: () => "2026-02-01",
    storage: {
      getItem: () => serializado,
      setItem: (_, valor) => {
        serializado = valor;
      }
    },
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => ({ revision, isEmpty: true, state: {} }),
      pushRemoteState: async (estado) => {
        remoto = structuredClone(estado);
        revision += 1;
        return { revision, state: remoto };
      },
      deleteRemoteClosedPeriods: async (ids, expectedRevision) => {
        assert.equal(expectedRevision, revision);
        remoto.periodosFinancieros = remoto.periodosFinancieros.filter(
          (periodo) => !ids.includes(periodo.id)
        );
        remoto.cobros = remoto.cobros.filter((pago) => !ids.includes(pago.periodoId));
        remoto.otrosGastos = remoto.otrosGastos.filter((gasto) => !ids.includes(gasto.periodoId));
        remoto.citas = remoto.citas.filter((cita) => cita.id !== "cit-pending");
        revision += 1;
        return {
          revision,
          state: structuredClone(remoto),
          deletedPeriodIds: ids,
          deletedAppointmentCount: 1,
          deletedAppointmentIds: ["cit-pending"]
        };
      }
    }
  });

  await almacen.initRemoteSync();
  almacen.update((estado) => {
    estado.periodosFinancieros.push({
      id: periodId,
      opcion: "1m",
      etiqueta: "Enero 2026",
      inicio: "2026-01-01",
      fin: "2026-01-31",
      estado: "cerrado",
      cerradoEn: "2026-02-01T00:00:00.000Z"
    });
    estado.cobros.push({ id: "cob-1", periodoId: periodId, fecha: "2026-01-05", monto: 1000 });
    estado.otrosGastos.push({
      id: "gasto-1",
      periodoId: periodId,
      frecuencia: "Ocasional",
      categoria: "Prueba",
      fecha: "2026-01-06",
      valor: 100
    });
    estado.citas.push({
      id: "cit-pending",
      pacienteId: "pacient-1",
      fecha: "2026-01-15",
      inicio: "09:00",
      valor: 100,
      estado: "programada"
    });
  });
  await almacen.retrySync();
  const resultado = await almacen.deleteClosedPeriods([periodId]);

  assert.deepEqual(resultado.deletedPeriodIds, [periodId]);
  assert.equal(resultado.deletedAppointmentCount, 1);
  assert.deepEqual(almacen.getState().periodosFinancieros, []);
  assert.deepEqual(almacen.getState().cobros, []);
  assert.deepEqual(almacen.getState().otrosGastos, []);
  assert.deepEqual(almacen.getState().citas, []);
  assert.deepEqual(JSON.parse(serializado).periodosFinancieros, []);
  assert.equal(almacen.getSyncInfo().revision, revision);
});

test("closing a period waits for state sync before reconciling tithe and adopts the deduction", async () => {
  let revision = 0;
  let remoto = null;
  const eventos = [];
  const almacen = crearAlmacen({
    nowProvider: () => "2026-12-11",
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => ({ revision, isEmpty: true, state: {} }),
      pushRemoteState: async (estado, revisionEsperada) => {
        assert.equal(revisionEsperada, revision);
        eventos.push("guardar");
        remoto = structuredClone(estado);
        revision += 1;
        return { revision, state: remoto };
      },
      reconcileRemoteTithe: async () => {
        eventos.push("conciliar");
        if (!remoto) return { revision, state: {} };
        const diezmo = remoto.apartados.find((apartado) => apartado.id === "apa_diezmo");
        diezmo.deducciones.push({
          id: "die_apa_diezmo_2027-03-03_2027-04-02",
          inicio: "2027-03-03",
          fin: "2027-04-02",
          monto: 15000
        });
        revision += 1;
        return { revision, state: remoto };
      }
    }
  });

  await almacen.initRemoteSync();
  eventos.length = 0;
  almacen.update((estado) => {
    estado.periodosFinancieros.push({
      id: "period_2027-03-03_2027-04-02",
      opcion: "1m",
      inicio: "2027-03-03",
      fin: "2027-04-02",
      estado: "cerrado",
      cerradoEn: "2026-12-11T12:00:00.000Z"
    });
  });
  const conciliado = await almacen.reconcileTithe();

  assert.equal(conciliado, true);
  assert.deepEqual(eventos.slice(-2), ["guardar", "conciliar"]);
  assert.equal(
    almacen.getState().apartados.find((apartado) => apartado.id === "apa_diezmo")
      .deducciones.some((deduccion) => deduccion.monto === 15000),
    true
  );
});

test("remote sync adopts server-materialized recurring expenses", async () => {
  let revision = 0;
  const almacen = crearAlmacen({
    nowProvider: () => "2026-12-05",
    api: {
      checkHealth: async () => true,
      fetchRemoteState: async () => ({ revision, isEmpty: true, state: {} }),
      pushRemoteState: async (state) => {
        revision += 1;
        if (!state.gastosRecurrentes.length) return { revision, state };

        const confirmado = structuredClone(state);
        const programacion = confirmado.gastosRecurrentes[0];
        const gasto = {
          id: "gasto_programado_test",
          frecuencia: "Diaria",
          categoria: programacion.categoria,
          tipo: "Trabajo",
          fecha: "2026-12-05",
          fechaOcurrencia: "2026-12-05",
          estadoPago: "pendiente",
          valor: 65000,
          recurrenteId: programacion.id,
          fechaProgramada: "2026-12-05"
        };
        confirmado.otrosGastos.push(gasto);
        programacion.ocurrencias.push({
          fecha: "2026-12-05",
          gastoId: gasto.id,
          omitida: false
        });
        return { revision, state: confirmado };
      }
    }
  });

  await almacen.initRemoteSync();
  almacen.update((state) => {
    state.categoriasGastos.push({
      id: "cat_gas_servicios",
      nombre: "Servicios",
      frecuencia: "Mensual",
      tipo: "Trabajo",
      estado: "activa"
    });
    state.gastosRecurrentes.push({
      id: "gasto_rec_test",
      nombre: "Internet",
      descripcion: "",
      categoria: "Servicios",
      frecuencia: "Diaria",
      intervalo: 1,
      valor: 65000,
      tipoImporte: "fijo",
      fechaInicio: "2026-12-05",
      fechaFin: null,
      estado: "activa",
      ocurrencias: []
    });
  });

  for (let intento = 0; intento < 20 && !almacen.getState().otrosGastos.length; intento += 1) {
    await new Promise((resolver) => setTimeout(resolver, 5));
  }

  assert.equal(almacen.getState().otrosGastos[0]?.id, "gasto_programado_test");
  assert.deepEqual(almacen.getState().gastosRecurrentes[0].ocurrencias, [
    { fecha: "2026-12-05", gastoId: "gasto_programado_test", omitida: false }
  ]);
});
