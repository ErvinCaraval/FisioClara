import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { construirLimpioEstado } from "../../database/src/postgres.js";
import {
  construirLimpioEstado as construirEstadoFrontend,
  normalizarEstado
} from "../../frontend/src/core/migrations.js";
import { inicioServidor } from "../../backend/src/server.js";
import { manejarApiSolicitud } from "../../backend/src/routes/api.js";
import { materializarGastosRecurrentes } from "../../backend/src/finance/recurring-expenses.js";
import { validarEstadoPayload } from "../../backend/src/validation.js";

function pruebaServidorOpciones(overrides = {}) {
  return {
    port: 0,
    host: "127.0.0.1",
    schema: `test_${randomUUID().replaceAll("-", "")}`,
    dropSchemaOnClose: true,
    authRequired: false,
    httpsKeyFile: "",
    httpsCertFile: "",
    ...overrides
  };
}

function moverFechaISO(fecha, dias) {
  const desplazada = new Date(`${fecha}T00:00:00Z`);
  desplazada.setUTCDate(desplazada.getUTCDate() + dias);
  return desplazada.toISOString().slice(0, 10);
}

test("authenticated API requests resolve the database from the verified session user", async () => {
  const instantanea = { revision: 3, state: { owner: "user-42" } };
  let userIdSeleccionado = null;
  const res = {
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body) {
      this.body = body;
    }
  };

  await manejarApiSolicitud({
    req: { method: "GET", headers: {} },
    res,
    url: new URL("https://app.example/api/state"),
    db: {
      forUser(userId) {
        userIdSeleccionado = userId;
        return { readState: async () => instantanea };
      }
    },
    config: { authRequired: true },
    auth: {
      handleRequest: async () => false,
      getSession: async () => ({ userId: 42 }),
      validateProtectedRequest: () => true
    }
  });

  assert.equal(userIdSeleccionado, 42);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(JSON.parse(res.body), instantanea);
});

test("period-only state saves return immediately without running recurring-expense processing", async () => {
  const state = construirEstadoFrontend("2026-12-05");
  const instantanea = {
    revision: 2,
    updatedAt: "2026-12-05T12:00:00.000Z",
    state,
    periodConfigurationOnly: true
  };
  let procesadorInvocado = false;
  const res = {
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body) {
      this.body = body;
    }
  };
  const body = JSON.stringify({ state, expectedRevision: 1 });

  await manejarApiSolicitud({
    req: {
      method: "PUT",
      headers: {},
      async *[Symbol.asyncIterator]() {
        yield Buffer.from(body);
      }
    },
    res,
    url: new URL("https://app.example/api/state"),
    db: {
      writeState: async () => instantanea
    },
    config: { authRequired: false, accessKey: "", maxBodyBytes: 1024 * 1024 },
    auth: { handleRequest: async () => false },
    procesarGastosRecurrentes: async () => {
      procesadorInvocado = true;
      throw new Error("No debe procesar gastos para un cambio exclusivo del período.");
    }
  });

  assert.equal(res.statusCode, 200);
  assert.equal(procesadorInvocado, false);
  assert.deepEqual(JSON.parse(res.body), {
    revision: instantanea.revision,
    updatedAt: instantanea.updatedAt,
    state
  });
});

test("expense formula preview and financial projections use the authenticated backend", async () => {
  const tenantIds = [];
  const exactHistory = [
    { start: "2026-06-11", end: "2026-07-10", income: 4100000, expense: 700000 },
    { start: "2026-07-11", end: "2026-08-10", income: 4250000, expense: 650000 },
    { start: "2026-08-11", end: "2026-09-10", income: 4400000, expense: 620000 },
    { start: "2026-09-11", end: "2026-10-10", income: 4550000, expense: 600000 },
    { start: "2026-10-11", end: "2026-11-10", income: 4700000, expense: 575000 },
    { start: "2026-11-11", end: "2026-12-10", income: 4850000, expense: 550000 }
  ];
  const state = {
    periodosFinancieros: [
      {
        id: "period_closed",
        inicio: "2026-01-01",
        fin: "2026-01-31",
        estado: "cerrado"
      },
      ...exactHistory.map((period, index) => ({
        id: `period_closed_exact_${index + 1}`,
        inicio: period.start,
        fin: period.end,
        opcion: "1m",
        intervalo: 1,
        estado: "cerrado"
      }))
    ],
    cobros: [
      { periodoId: "period_closed", fecha: "2026-01-10", monto: 100000 },
      ...exactHistory.map((period, index) => ({
        periodoId: `period_closed_exact_${index + 1}`,
        fecha: period.end,
        monto: period.income
      }))
    ],
    otrosGastos: [
      {
        periodoId: "period_closed",
        fechaPago: "2026-01-15",
        estadoPago: "pagado",
        categoria: "Insumos",
        valor: 40000
      },
      ...exactHistory.map((period, index) => ({
        periodoId: `period_closed_exact_${index + 1}`,
        fechaPago: period.end,
        estadoPago: "pagado",
        categoria: "Insumos",
        valor: period.expense
      }))
    ]
  };
  const db = {
    forUser(userId) {
      tenantIds.push(userId);
      return { readState: async () => ({ state }) };
    }
  };
  const invoke = async ({ method, path, body = "" }) => {
    const res = {
      writeHead(statusCode, headers) {
        this.statusCode = statusCode;
        this.headers = headers;
      },
      end(content = "") {
        this.body = content;
      }
    };
    await manejarApiSolicitud({
      req: {
        method,
        headers: {},
        async *[Symbol.asyncIterator]() {
          if (body) yield Buffer.from(body);
        }
      },
      res,
      url: new URL(`https://app.example${path}`),
      db,
      config: { authRequired: true, maxBodyBytes: 2048 },
      auth: {
        handleRequest: async () => false,
        getSession: async () => ({ userId: 42, role: "usuario" }),
        validateProtectedRequest: () => true
      }
    });
    return res;
  };

  const preview = await invoke({
    method: "POST",
    path: "/api/expenses/formula/preview",
    body: JSON.stringify({ expression: "cantidad * precio", variables: { cantidad: 2, precio: 25000 } })
  });
  assert.equal(preview.statusCode, 200);
  assert.deepEqual(JSON.parse(preview.body), { amount: 50000 });

  const scientificPreview = await invoke({
    method: "POST",
    path: "/api/expenses/formula/preview",
    body: JSON.stringify({ expression: "raiz(area) + base^exponente", variables: { area: 81, base: 2, exponente: 3 } })
  });
  assert.equal(scientificPreview.statusCode, 200);
  assert.deepEqual(JSON.parse(scientificPreview.body), { amount: 17 });

  const projection = await invoke({
    method: "GET",
    path: "/api/finance/projections?periods=1&horizon=1&referenceStart=2026-01-01&referenceEnd=2026-01-31&referenceOption=1m&referenceMode=calendario&referenceInterval=1&referenceAnchor=2026-01-01"
  });
  assert.equal(projection.statusCode, 200);
  const projectionData = JSON.parse(projection.body);
  assert.equal(projectionData.model, "tendencia_financiera_robusta_v2");
  assert.equal(projectionData.historical[0].income, 100000);
  assert.equal(projectionData.referenceRange.start, "2026-01-01");
  assert.equal(projectionData.forecasts[0].start, "2026-02-01");
  assert.equal(projectionData.forecasts[0].end, "2026-02-28");
  assert.equal(projectionData.validationPeriodCount, 0);
  assert.equal(projectionData.forecasts[0].ranges.balance, null);
  assert.deepEqual(
    Object.keys(projectionData.forecasts[0].escenarios),
    ["prudente", "base", "favorable"]
  );
  assert.equal(
    projectionData.forecasts[0].escenarios.base.operatingBalance,
    projectionData.forecasts[0].balance
  );
  assert.equal(projectionData.forecasts[0].pipelineCitas.count, 0);
  const exactProjection = await invoke({
    method: "GET",
    path: "/api/finance/projections?periods=6&horizon=3&referenceStart=2026-12-11&referenceEnd=2027-01-10&referenceOption=1m&referenceMode=rango&referenceInterval=1&referenceAnchor=2027-01-11"
  });
  assert.equal(exactProjection.statusCode, 200);
  const exactProjectionData = JSON.parse(exactProjection.body);
  assert.deepEqual(exactProjectionData.referenceRange, {
    start: "2026-12-11",
    end: "2027-01-10",
    option: "1m",
    mode: "rango",
    interval: 1
  });
  assert.equal(exactProjectionData.historical.length, 6);
  assert.equal(exactProjectionData.forecasts.length, 3);
  assert.equal(exactProjectionData.forecasts[0].start, "2027-01-11");
  assert.equal(exactProjectionData.forecasts[0].end, "2027-02-10");
  const exactProjectionWithoutAnchor = await invoke({
    method: "GET",
    path: "/api/finance/projections?periods=1&horizon=1&referenceStart=2026-01-01&referenceEnd=2026-01-31&referenceOption=1m&referenceMode=rango&referenceInterval=1"
  });
  assert.equal(exactProjectionWithoutAnchor.statusCode, 200);
  assert.equal(
    JSON.parse(exactProjectionWithoutAnchor.body).referenceRange.mode,
    "rango"
  );
  await assert.rejects(
    invoke({
      method: "GET",
      path: "/api/finance/projections?referenceStart=2026-02-30"
    }),
    /Los parámetros de la proyección no son válidos/
  );
  assert.deepEqual(tenantIds, [42, 42, 42, 42, 42, 42]);
});

test("closed-period API deletion preserves appointments of every state", async () => {
  const estado = construirLimpioEstado("2026-12-01");
  const periodo = {
    id: "period_2026-10-01_2026-10-31",
    opcion: "1m",
    etiqueta: "Octubre 2026",
    inicio: "2026-10-01",
    fin: "2026-10-31",
    estado: "cerrado",
    cerradoEn: "2026-11-01T00:00:00.000Z"
  };
  estado.periodosFinancieros.push(periodo);
  estado.pacientes.push({
    id: "pac_period_delete",
    nombre: "Paciente de prueba",
    iniciales: "PD",
    telefono: "3001234567",
    pagador: "El mismo paciente",
    servicioIds: [],
    direccion: "",
    nota: "",
    activo: true
  });
  estado.citas.push(
    { id: "cit_pending", pacienteId: "pac_period_delete", fecha: "2026-10-15", inicio: "09:00", valor: 50000, estado: "programada" },
    { id: "cit_completed", pacienteId: "pac_period_delete", fecha: "2026-10-16", inicio: "09:00", valor: 50000, estado: "realizada" }
  );
  estado.categoriasGastos.push({
    id: "cat_period_delete",
    nombre: "Renta programada",
    frecuencia: "Mensual",
    tipo: "Trabajo"
  });
  estado.gastosRecurrentes.push({
    id: "rec_period_delete",
    nombre: "Renta",
    descripcion: "",
    categoria: "Renta programada",
    frecuencia: "Mensual",
    intervalo: 1,
    valor: 100000,
    tipoImporte: "fijo",
    fechaInicio: "2026-10-05",
    fechaFin: null,
    estado: "activa",
    ocurrencias: [{ fecha: "2026-10-05", gastoId: "gasto_rec_period_delete", omitida: false }]
  });
  estado.otrosGastos.push({
    id: "gasto_rec_period_delete",
    fecha: "2026-10-05",
    fechaOcurrencia: "2026-10-05",
    estadoPago: "pendiente",
    valor: 100000,
    categoria: "Renta programada",
    frecuencia: "Mensual",
    tipo: "Trabajo",
    nota: "Programado: Renta",
    recurrenteId: "rec_period_delete",
    fechaProgramada: "2026-10-05",
    periodoId: periodo.id
  });
  const instantanea = { revision: 1, state: estado };
  let persistido = null;
  const res = {
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body) {
      this.body = body;
    }
  };

  await manejarApiSolicitud({
    req: {
      method: "POST",
      headers: {},
      async *[Symbol.asyncIterator]() {
        yield Buffer.from(JSON.stringify({
          ids: [periodo.id],
          expectedRevision: instantanea.revision
        }));
      }
    },
    res,
    url: new URL("https://app.example/api/periods/closed/delete"),
    db: {
      readState: async () => instantanea,
      writeState: async (siguienteEstado, opciones) => {
        persistido = { state: structuredClone(siguienteEstado), options: opciones };
        return { revision: 2, state: siguienteEstado, updatedAt: "2026-12-01T00:00:00.000Z" };
      }
    },
    config: { authRequired: false, maxBodyBytes: 16384 },
    auth: { handleRequest: async () => false }
  });

  const resultado = JSON.parse(res.body);
  assert.equal(res.statusCode, 200);
  assert.equal(resultado.preservedAppointmentCount, 2);
  assert.equal(resultado.deletedExpenseCount, 1);
  assert.deepEqual(resultado.state.citas.map((cita) => cita.id), ["cit_pending", "cit_completed"]);
  assert.deepEqual(persistido.state.citas.map((cita) => cita.id), ["cit_pending", "cit_completed"]);
  assert.deepEqual(resultado.state.otrosGastos, []);
  assert.deepEqual(resultado.state.gastosRecurrentes[0].ocurrencias, [
    { fecha: "2026-10-05", gastoId: null, omitida: true }
  ]);
  assert.deepEqual(
    materializarGastosRecurrentes(resultado.state, "2026-10-05"),
    { changed: false, createdCount: 0 }
  );
  assert.deepEqual(persistido.options.allowClosedPeriodDeletion, [periodo.id]);
});

test("state API rejects appointments in closed periods instead of silently deleting them", async () => {
  const estado = construirLimpioEstado("2026-12-01");
  const periodo = {
    id: "period_2026-10-01_2026-10-31",
    opcion: "1m",
    etiqueta: "Octubre 2026",
    inicio: "2026-10-01",
    fin: "2026-10-31",
    estado: "cerrado",
    cerradoEn: "2026-11-01T00:00:00.000Z"
  };
  estado.periodosFinancieros.push(periodo);
  estado.pacientes.push({
    id: "pac_period_close",
    nombre: "Paciente de prueba",
    iniciales: "PC",
    telefono: "3001234567",
    pagador: "El mismo paciente",
    servicioIds: [],
    direccion: "",
    nota: "",
    activo: true
  });
  estado.citas.push(
    { id: "cit_pending", pacienteId: "pac_period_close", fecha: "2026-10-10", inicio: "09:00", valor: 50000, estado: "programada" },
    { id: "cit_confirmed", pacienteId: "pac_period_close", fecha: "2026-10-11", inicio: "09:00", valor: 50000, estado: "confirmada" },
    { id: "cit_completed", pacienteId: "pac_period_close", fecha: "2026-10-12", inicio: "09:00", valor: 50000, estado: "realizada" },
    { id: "cit_cancelled", pacienteId: "pac_period_close", fecha: "2026-10-13", inicio: "09:00", valor: 50000, estado: "cancelada" },
    { id: "cit_no_show", pacienteId: "pac_period_close", fecha: "2026-10-14", inicio: "09:00", valor: 50000, estado: "no_asistio" },
    { id: "cit_other_period", pacienteId: "pac_period_close", fecha: "2026-11-10", inicio: "09:00", valor: 50000, estado: "programada" }
  );

  let persistido = null;
  const res = {
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body) {
      this.body = body;
    }
  };

  await assert.rejects(
    manejarApiSolicitud({
      req: {
        method: "PUT",
        headers: {},
        async *[Symbol.asyncIterator]() {
          yield Buffer.from(JSON.stringify({ state: estado, expectedRevision: 1 }));
        }
      },
      res,
      url: new URL("https://app.example/api/state"),
      db: {
        writeState: async (siguienteEstado) => {
          persistido = structuredClone(siguienteEstado);
          return { revision: 2, state: siguienteEstado, updatedAt: "2026-12-01T00:00:00.000Z" };
        },
        readState: async () => ({
          revision: 2,
          state: persistido,
          updatedAt: "2026-12-01T00:00:00.000Z"
        })
      },
      config: { authRequired: false, maxBodyBytes: 16384 },
      auth: { handleRequest: async () => false }
    }),
    (error) =>
      error.statusCode === 409 &&
      error.code === "APPOINTMENT_IN_CLOSED_PERIOD" &&
      /no se puede guardar la cita/i.test(error.message)
  );

  assert.equal(persistido, null);
});

test("admin users endpoints enforce the administrator role and CSRF before changing access", async () => {
  const llamadas = [];
  const cambiosRol = [];
  const auth = {
    handleRequest: async () => false,
    getSession: async () => ({ userId: 7, role: "admin" }),
    validateProtectedRequest: () => true
  };
  const db = {
    listGoogleUsers: async () => [{ id: 8, email: "pending@example.com", status: "pendiente" }],
    updateGoogleUserAccess: async (...argumentos) => {
      llamadas.push(argumentos);
      return { id: argumentos[0], status: argumentos[1] };
    },
    updateGoogleUserRole: async (...argumentos) => {
      cambiosRol.push(argumentos);
      return { id: argumentos[0], role: argumentos[1], status: "activo" };
    }
  };
  const invoke = async ({ method = "GET", path = "/api/admin/users", body = "", session = { userId: 7, role: "admin" }, valid = true } = {}) => {
    const res = {
      writeHead(statusCode, headers) {
        this.statusCode = statusCode;
        this.headers = headers;
      },
      end(content = "") {
        this.body = content;
      }
    };
    await manejarApiSolicitud({
      req: {
        method,
        headers: {},
        async *[Symbol.asyncIterator]() {
          if (body) yield Buffer.from(body);
        }
      },
      res,
      url: new URL(`https://app.example${path}`),
      db,
      config: { authRequired: true, maxBodyBytes: 1024 },
      auth: {
        ...auth,
        getSession: async () => session,
        validateProtectedRequest: () => valid
      }
    });
    return res;
  };

  const denied = await invoke({ session: { userId: 8, role: "usuario" } });
  assert.equal(denied.statusCode, 403);
  assert.equal(llamadas.length, 0);

  const listed = await invoke();
  assert.equal(listed.statusCode, 200);
  assert.equal(JSON.parse(listed.body).users[0].status, "pendiente");

  const withoutCsrf = await invoke({
    method: "PATCH",
    path: "/api/admin/users/8",
    body: JSON.stringify({ status: "activo" }),
    valid: false
  });
  assert.equal(withoutCsrf.statusCode, 403);
  assert.equal(llamadas.length, 0);

  const approved = await invoke({
    method: "PATCH",
    path: "/api/admin/users/8",
    body: JSON.stringify({ status: "activo" })
  });
  assert.equal(approved.statusCode, 200);
  assert.deepEqual(llamadas, [[8, "activo", 7]]);

  const roleWithoutCsrf = await invoke({
    method: "PATCH",
    path: "/api/admin/users/8/role",
    body: JSON.stringify({ role: "admin" }),
    valid: false
  });
  assert.equal(roleWithoutCsrf.statusCode, 403);
  assert.equal(cambiosRol.length, 0);

  const promoted = await invoke({
    method: "PATCH",
    path: "/api/admin/users/8/role",
    body: JSON.stringify({ role: "admin" })
  });
  assert.equal(promoted.statusCode, 200);
  assert.deepEqual(JSON.parse(promoted.body).user, { id: 8, role: "admin", status: "activo" });
  assert.deepEqual(cambiosRol, [[8, "admin", 7]]);

  const superPromoted = await invoke({
    method: "PATCH",
    path: "/api/admin/users/8/role",
    body: JSON.stringify({ role: "super_admin" }),
    session: { userId: 7, role: "super_admin" }
  });
  assert.equal(superPromoted.statusCode, 200);
  assert.deepEqual(cambiosRol.at(-1), [8, "super_admin", 7]);
});

test("admin financial history reads only movement data from the selected tenant", async () => {
  const llamadas = [];
  const history = {
    periodosFinancieros: [{ id: "period-1", estado: "cerrado" }],
    cobros: [{ id: "payment-1", periodoId: "period-1" }],
    otrosGastos: [],
    apartados: []
  };
  const db = {
    readAdminFinancialHistory: async (adminId, userId) => {
      llamadas.push(["read-admin-history", adminId, userId]);
      return userId === 9
        ? { hasData: false, state: null }
        : { hasData: true, state: history };
    }
  };
  const invoke = async (path) => {
    const res = {
      writeHead(statusCode, headers) {
        this.statusCode = statusCode;
        this.headers = headers;
      },
      end(body = "") {
        this.body = body;
      }
    };
    await manejarApiSolicitud({
      req: { method: "GET", headers: {} },
      res,
      url: new URL(`https://app.example${path}`),
      db,
      config: { authRequired: true },
      auth: {
        handleRequest: async () => false,
        getSession: async () => ({ userId: 7, role: "admin" }),
        validateProtectedRequest: () => true
      }
    });
    return res;
  };

  const data = await invoke("/api/admin/users/8/financial-history");
  assert.equal(data.statusCode, 200);
  assert.deepEqual(JSON.parse(data.body), { hasData: true, state: history });
  assert.deepEqual(llamadas, [["read-admin-history", 7, 8]]);

  llamadas.length = 0;
  const pending = await invoke("/api/admin/users/9/financial-history");
  assert.equal(pending.statusCode, 200);
  assert.deepEqual(JSON.parse(pending.body), { hasData: false, state: null });
  assert.deepEqual(llamadas, [["read-admin-history", 7, 9]]);

  for (const endpoint of ["data", "activity", "access-history"]) {
    const retired = await invoke(`/api/admin/users/8/${endpoint}`);
    assert.equal(retired.statusCode, 404);
  }
});

test("admin account deletion delegates the selected user and administrator to the database", async () => {
  const llamadas = [];
  const db = {
    deleteGoogleUser: async (userId, adminId) => {
      llamadas.push([userId, adminId]);
      return userId === 8 ? { id: userId, deleted: true } : null;
    }
  };
  const invoke = async ({ userId = 8, session = { userId: 7, role: "admin" }, valid = true } = {}) => {
    const res = {
      writeHead(statusCode, headers) {
        this.statusCode = statusCode;
        this.headers = headers;
      },
      end(body = "") {
        this.body = body;
      }
    };
    await manejarApiSolicitud({
      req: { method: "DELETE", headers: {} },
      res,
      url: new URL(`https://app.example/api/admin/users/${userId}`),
      db,
      config: { authRequired: true },
      auth: {
        handleRequest: async () => false,
        getSession: async () => session,
        validateProtectedRequest: () => valid
      }
    });
    return res;
  };

  const deniedRole = await invoke({ session: { userId: 8, role: "usuario" } });
  assert.equal(deniedRole.statusCode, 403);
  const deniedCsrf = await invoke({ valid: false });
  assert.equal(deniedCsrf.statusCode, 403);
  assert.deepEqual(llamadas, []);

  const deleted = await invoke();
  assert.equal(deleted.statusCode, 200);
  assert.deepEqual(JSON.parse(deleted.body), { deleted: true });
  const missing = await invoke({ userId: 9 });
  assert.equal(missing.statusCode, 404);
  assert.deepEqual(llamadas, [[8, 7], [9, 7]]);
});

test("backend API persists state in PostgreSQL, validates business rules, and enforces revision checks", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());

  try {
    const shaAnterior = process.env.VERCEL_GIT_COMMIT_SHA;
    process.env.VERCEL_GIT_COMMIT_SHA = "test-deployment-sha";
    let salud;
    try {
      const saludRes = await fetch(`${aplicacion.url}/api/health`);
      assert.equal(saludRes.status, 200);
      salud = await saludRes.json();
    } finally {
      if (shaAnterior === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA;
      else process.env.VERCEL_GIT_COMMIT_SHA = shaAnterior;
    }
    assert.equal(salud.ok, true);
    assert.equal(salud.storage, "postgresql");
    assert.equal(salud.deploymentSha, "test-deployment-sha");

    const inicialRes = await fetch(`${aplicacion.url}/api/state`);
    assert.equal(inicialRes.status, 200);
    const inicial = await inicialRes.json();
    assert.equal(inicial.revision, 1);
    assert.equal(inicial.isEmpty, true);
    assert.deepEqual(inicial.state.categoriasGastos, []);
    assert.deepEqual(
      normalizarEstado(inicial.state, inicial.state.meta.hoyISO).state,
      construirEstadoFrontend(inicial.state.meta.hoyISO)
    );

    // Guardar paciente, cita, cobro y gasto categorizado
    const siguienteEstado = structuredClone(inicial.state);
    Object.assign(siguienteEstado.config.selectorGlobal, {
      opcion: "1m",
      fechaReferencia: "2026-12-25",
      modoPeriodo: "anclado",
      intervalo: 1,
      fechaAncla: "2026-12-10",
      customStart: null,
      customEnd: null
    });
    siguienteEstado.config.selectorGlobal.ajustesPorPeriodo = {
      "1m": {
        modoPeriodo: "anclado",
        intervalo: 1,
        fechaAncla: "2026-12-10",
        customStart: null,
        customEnd: null
      },
      "7d": {
        modoPeriodo: "rango",
        intervalo: 1,
        fechaAncla: null,
        customStart: "2026-12-10",
        customEnd: "2026-12-16"
      }
    };
    siguienteEstado.config.periodicidades.ingresos.ajustesPorPeriodo = {
      "1y": {
        modoPeriodo: "anclado",
        intervalo: 2,
        fechaAncla: "2026-01-01",
        customStart: null,
        customEnd: null
      }
    };
    siguienteEstado.pacientes.push({
      id: "pac_1",
      nombre: "Laura Pérez",
      iniciales: "LP",
      telefono: "3001234567",
      pagador: "El mismo paciente",
      servicioIds: ["srv_dom"],
      direccion: "Chapinero",
      nota: "",
      activo: true
    });

    siguienteEstado.citas.push({
      id: "cit_1",
      pacienteId: "pac_1",
      servicioIds: ["srv_dom"],
      fecha: "2026-12-05",
      inicio: "10:00",
      fin: "11:00",
      lugar: "Chapinero",
      valor: 80000,
      estado: "realizada",
      nota: ""
    });
    siguienteEstado.seriesCitas.push({
      id: "serie_1",
      fechaInicio: "2026-12-05",
      frecuenciaSemanas: 4,
      diasSemana: [6],
      fin: { tipo: "cantidad", cantidad: 2 }
    });
    siguienteEstado.citas[0].serieId = "serie_1";
    siguienteEstado.citas.push({
      id: "cit_2",
      serieId: "serie_1",
      pacienteId: "pac_1",
      servicioIds: ["srv_dom"],
      fecha: "2027-01-02",
      inicio: "10:00",
      fin: "11:00",
      lugar: "Chapinero",
      valor: 80000,
      estado: "programada",
      nota: ""
    });
    siguienteEstado.cobros.push({
      id: "cob_1",
      citaId: "cit_1",
      fecha: "2026-12-05",
      monto: 80000,
      medio: "Nequi",
      pagador: "Laura Pérez",
      nota: "Pago sesión",
      esDevolucion: false
    });
    siguienteEstado.otrosGastos.push({
      id: "otro_1",
      frecuencia: "Ocasional",
      categoria: "Reparación",
      fecha: "2026-12-01",
      fechaOcurrencia: "2026-12-01",
      fechaPago: "2026-12-05",
      estadoPago: "pagado",
      valor: 5000,
      nota: "Reparación",
      calculoFormula: {
        version: 1,
        expression: "precio_unitario + mano_obra",
        variables: { precio_unitario: 2000, mano_obra: 3000 }
      }
    });
    const diezmoRegla = siguienteEstado.apartados.find((elemento) => elemento.id === "apa_diezmo");
    diezmoRegla.fechaInicio = "2026-12-01";
    diezmoRegla.primeraAplicacion = "2026-12-01";
    diezmoRegla.configuraciones.push({
      id: "titcfg_future",
      fechaEfectiva: "2027-01-01",
      tipo: "porcentaje",
      valor: 12,
      frecuencia: "Mensual",
      estado: "activa",
      fechaInicio: "2027-01-01",
      primeraAplicacion: "2027-01-01",
      base: "c",
      destino: "Fondo"
    });
    siguienteEstado.apartados.push({
      id: "apa_ahorro",
      nombre: "Ahorro neto",
      tipo: "porcentaje",
      valor: 10,
      base: "d",
      destino: "Cuenta de ahorro",
      entregas: []
    });

    const guardarRes = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: siguienteEstado, expectedRevision: 1 })
    });
    assert.equal(guardarRes.status, 200);
    const guardado = await guardarRes.json();
    assert.equal(guardado.revision, 2);
    assert.equal("gastos" in guardado.state, false);
    assert.equal(guardado.state.pacientes[0].nombre, "Laura Pérez");
    assert.deepEqual(guardado.state.seriesCitas, siguienteEstado.seriesCitas);
    assert.equal(guardado.state.citas.find((cita) => cita.id === "cit_2").serieId, "serie_1");
    assert.equal(guardado.state.otrosGastos[0].fechaOcurrencia, "2026-12-01");
    assert.equal(guardado.state.otrosGastos[0].fechaPago, "2026-12-05");
    assert.equal(guardado.state.otrosGastos[0].estadoPago, "pagado");
    assert.deepEqual(guardado.state.otrosGastos[0].calculoFormula, siguienteEstado.otrosGastos[0].calculoFormula);
    assert.equal(guardado.state.config.selectorGlobal.modoPeriodo, "anclado");
    assert.equal(guardado.state.config.selectorGlobal.fechaAncla, "2026-12-10");
    assert.deepEqual(guardado.state.config.selectorGlobal.ajustesPorPeriodo, siguienteEstado.config.selectorGlobal.ajustesPorPeriodo);
    assert.deepEqual(
      guardado.state.config.periodicidades.ingresos.ajustesPorPeriodo,
      siguienteEstado.config.periodicidades.ingresos.ajustesPorPeriodo
    );
    assert.deepEqual(
      guardado.state.apartados.find((elemento) => elemento.id === "apa_diezmo").configuraciones,
      diezmoRegla.configuraciones
    );
    assert.equal(guardado.state.apartados.find((elemento) => elemento.id === "apa_ahorro").base, "d");

    // Verificar métricas calculadas en el servidor (todas vs por frecuencia exacta del período)
    const metricasRes = await fetch(`${aplicacion.url}/api/metrics?start=2026-12-01&end=2026-12-31`);
    assert.equal(metricasRes.status, 200);
    const { metrics: metricas } = await metricasRes.json();
    assert.equal(metricas.ingresos, 80000);
    assert.equal(metricas.totalGastos, 5000);
    assert.equal(metricas.gananciaAntesDiezmo, 75000);
    assert.equal(metricas.diezmoProvisional, 7500);
    assert.equal(metricas.diezmoProvisionalBaseMonto, 75000);
    assert.equal(metricas.diezmoProvisionalInicio, "2026-12-01");
    assert.equal(metricas.diezmoProvisionalFin, "2026-12-31");
    assert.equal(metricas.diezmoMonto, 0);
    assert.equal(metricas.saldoDisponible, 75000);
    assert.equal(metricas.saldoEstimado, 67500);
    assert.equal(metricas.apartadosDetalle[0].baseMonto, 67500);
    assert.equal(metricas.apartadosDetalle[0].debia, 6750);
    assert.equal(metricas.ingresosProyectados, 80000);
    assert.equal(metricas.gastosProyectados, 5000);
    assert.equal(metricas.resultadoProyectado, 75000);

    const mensualMetricasRes = await fetch(`${aplicacion.url}/api/metrics?start=2026-12-01&end=2026-12-31&period=1m`);
    assert.equal(mensualMetricasRes.status, 200);
    const mensualMetricas = (await mensualMetricasRes.json()).metrics;
    assert.equal(mensualMetricas.activeFrequency, "Mensual");
    assert.equal(mensualMetricas.totalGastos, 5000);
    assert.equal(mensualMetricas.totalGastosPendientes, 0);
    assert.equal(mensualMetricas.diezmoProvisional, 7500);
    assert.equal(mensualMetricas.saldoDisponible, 75000);
    assert.equal(mensualMetricas.saldoEstimado, 67500);

    const rangoResuelto = await fetch(
      `${aplicacion.url}/api/metrics?start=2026-12-10&end=2027-01-09&period=1m`
    );
    assert.equal(rangoResuelto.status, 200);
    assert.equal("range" in await rangoResuelto.json(), false);
    const rangoSinResolver = await fetch(
      `${aplicacion.url}/api/metrics?periodConfig=%7B%22opcion%22%3A%221m%22%7D&reference=2026-12-25`
    );
    assert.equal(rangoSinResolver.status, 400);

    const pagadoCriterio = await fetch(`${aplicacion.url}/api/metrics?start=2026-12-01&end=2026-12-01`);
    const ocurrenciaCriterio = await fetch(`${aplicacion.url}/api/metrics?start=2026-12-01&end=2026-12-01&basis=ocurrencia`);
    assert.equal((await pagadoCriterio.json()).metrics.totalGastos, 0);
    assert.equal((await ocurrenciaCriterio.json()).metrics.totalGastos, 5000);

    // Conflicto de revisión obsoleta (409)
    const obsoletoRes = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: siguienteEstado, expectedRevision: 1 })
    });
    assert.equal(obsoletoRes.status, 409);

    const invalidoSeriesEstado = structuredClone(guardado.state);
    invalidoSeriesEstado.seriesCitas[0].fin.cantidad = 1;
    const invalidoSeriesRes = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: invalidoSeriesEstado, expectedRevision: 2 })
    });
    assert.equal(invalidoSeriesRes.status, 400);
    assert.match((await invalidoSeriesRes.json()).error, /entre 2 y 365/);

    // Regla de negocio: rechazar cita superpuesta (400)
    const overlapEstado = structuredClone(guardado.state);
    overlapEstado.citas.push({
      id: "cit_overlap",
      pacienteId: "pac_1",
      servicioIds: ["srv_dom"],
      fecha: "2026-12-05",
      inicio: "10:30",
      fin: "11:30",
      lugar: "Chapinero",
      valor: 80000,
      estado: "programada",
      nota: ""
    });
    const overlapRes = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: overlapEstado, expectedRevision: 2 })
    });
    assert.equal(overlapRes.status, 400);
    assert.match((await overlapRes.json()).error, /Conflicto de horario/);

    // Regla de negocio: rechazar devolución mayor al cobro (400)
    const badDevolucionEstado = structuredClone(guardado.state);
    badDevolucionEstado.cobros.push({
      id: "dev_bad",
      citaId: "cit_1",
      cobroOrigenId: "cob_1",
      fecha: "2026-12-06",
      monto: -90000,
      medio: "Nequi",
      pagador: "Laura Pérez",
      nota: "Exceso",
      esDevolucion: true
    });
    const badDevolucionRes = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: badDevolucionEstado, expectedRevision: 2 })
    });
    assert.equal(badDevolucionRes.status, 400);
    assert.match((await badDevolucionRes.json()).error, /superan el cobro/);

    // Restaurar y reiniciar
    const restablecerRes = await fetch(`${aplicacion.url}/api/state/reset`, { method: "POST" });
    assert.equal(restablecerRes.status, 200);
    const restablecerDatos = await restablecerRes.json();
    assert.equal(restablecerDatos.state.pacientes.length, 0);
  } finally {
    await aplicacion.close();
  }

});

test("savings contributions retain their closed-period association and survive period deletion", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());

  try {
    const inicialRes = await fetch(`${aplicacion.url}/api/state`);
    const inicial = await inicialRes.json();
    const estado = structuredClone(inicial.state);
    const finPeriodo = inicial.state.meta.hoyISO;
    const inicioPeriodo = moverFechaISO(finPeriodo, -30);
    const periodId = `period_${inicioPeriodo}_${finPeriodo}`;
    estado.periodosFinancieros.push({
      id: periodId,
      opcion: "1m",
      etiqueta: "Período personalizado de prueba",
      inicio: inicioPeriodo,
      fin: finPeriodo,
      estado: "cerrado",
      cerradoEn: new Date().toISOString()
    });
    estado.cobros.push({
      id: "cobro_periodo_ahorro",
      fecha: inicioPeriodo,
      monto: 25000,
      medio: "Efectivo",
      pagador: "Cliente",
      nota: "",
      esDevolucion: false,
      periodoId: periodId
    });
    estado.apartados.push({
      id: "apa_ahorro",
      nombre: "Ahorro para equipo de terapia",
      tipo: "porcentaje",
      valor: 20,
      base: "d",
      destino: "Cuenta de ahorro",
      frecuencia: "Mensual",
      fechaInicio: inicioPeriodo,
      primeraAplicacion: inicioPeriodo,
      fechaFin: null,
      estado: "activa",
      configuraciones: [],
      deducciones: [],
      entregas: [{
        id: "ent_ahorro",
        fecha: finPeriodo,
        monto: 27000,
        periodoId: periodId
      }]
    });

    const guardarRes = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(guardarRes.status, 200);
    const guardado = await guardarRes.json();
    const aporteGuardado = guardado.state.apartados
      .find((apartado) => apartado.id === "apa_ahorro")
      .entregas[0];
    assert.equal(aporteGuardado.periodoId, periodId);
    assert.equal(aporteGuardado.nombreRegla, "Ahorro para equipo de terapia");

    const eliminarAporte = structuredClone(guardado.state);
    eliminarAporte.apartados.find((apartado) => apartado.id === "apa_ahorro").entregas = [];
    const respuestaEliminarAporte = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: eliminarAporte, expectedRevision: guardado.revision })
    });
    assert.equal(respuestaEliminarAporte.status, 409);

    const eliminarRegla = structuredClone(guardado.state);
    eliminarRegla.apartados = eliminarRegla.apartados.filter((apartado) => apartado.id !== "apa_ahorro");
    const respuestaEliminarRegla = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: eliminarRegla, expectedRevision: guardado.revision })
    });
    assert.equal(respuestaEliminarRegla.status, 409);

    const eliminarRes = await fetch(`${aplicacion.url}/api/periods/closed/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [periodId], expectedRevision: guardado.revision })
    });
    const eliminado = await eliminarRes.json();
    assert.equal(eliminarRes.status, 200, JSON.stringify(eliminado));
    const aporteConservado = eliminado.state.apartados
      .find((apartado) => apartado.id === "apa_ahorro")
      .entregas[0];
    assert.equal(aporteConservado.periodoId, undefined);
    assert.equal(aporteConservado.nombreRegla, "Ahorro para equipo de terapia");
    assert.equal(eliminado.state.cobros.some((cobro) => cobro.id === "cobro_periodo_ahorro"), false);
    assert.deepEqual(eliminado.state.periodosFinancieros, []);
  } finally {
    await aplicacion.close();
  }
});

test("Google authentication is required by default and private API data stays blocked without a session", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones({
    authRequired: true,
    allowedGoogleEmail: "titular@example.com",
    googleClientId: "",
    googleClientSecret: "",
    googleRedirectUri: ""
  }));

  try {
    const sesionRes = await fetch(`${aplicacion.url}/api/auth/session`);
    assert.equal(sesionRes.status, 200);
    assert.deepEqual(await sesionRes.json(), {
      authenticated: false,
      configured: false,
      email: null,
      name: null,
      userId: null,
      role: null,
      csrfToken: null
    });

    const estadoRes = await fetch(`${aplicacion.url}/api/state`);
    assert.equal(estadoRes.status, 401);
    assert.match((await estadoRes.json()).error, /Google/);

    const iniciarRes = await fetch(`${aplicacion.url}/api/auth/google`);
    assert.equal(iniciarRes.status, 503);

    const tokenNoAutorizado = "sesion-no-autorizada-" + "x".repeat(40);
    const tokenHashNoAutorizado = createHash("sha256").update(tokenNoAutorizado).digest("hex");
    const idPestanaNoAutorizada = "n".repeat(32);
    await assert.rejects(
      aplicacion.db.createAuthSession({
        tokenHash: tokenHashNoAutorizado,
        csrfToken: "c".repeat(43),
        userId: 2,
        name: "Otra cuenta",
        expiresAt: new Date(Date.now() + 60_000),
        tabIdHash: createHash("sha256").update(idPestanaNoAutorizada).digest("hex")
      }),
      (error) => error.statusCode === 403
    );
    const sesionNoAutorizada = await fetch(`${aplicacion.url}/api/auth/session`, {
      headers: {
        Cookie: `fisioclara-session=${tokenNoAutorizado}`,
        "X-Fisioclara-Tab-ID": idPestanaNoAutorizada
      }
    });
    assert.equal((await sesionNoAutorizada.json()).authenticated, false);
    assert.equal(await aplicacion.db.getAuthSession(
      tokenHashNoAutorizado,
      createHash("sha256").update(idPestanaNoAutorizada).digest("hex")
    ), null);

    const tokenSesion = "sesion-de-prueba-" + "x".repeat(40);
    const tokenHash = createHash("sha256").update(tokenSesion).digest("hex");
    const csrfToken = "d".repeat(43);
    const idPestanaActiva = "a".repeat(32);
    const idPestanaSecundaria = "b".repeat(32);
    const idPestanaHash = createHash("sha256").update(idPestanaActiva).digest("hex");
    await aplicacion.db.createAuthSession({
      tokenHash,
      csrfToken,
      userId: 1,
      name: "Titular",
      expiresAt: new Date(Date.now() + 60_000),
      tabIdHash: idPestanaHash
    });

    const cookie = `fisioclara-session=${tokenSesion}`;
    const sesionAutenticada = await fetch(`${aplicacion.url}/api/auth/session`, {
      headers: { Cookie: cookie, "X-Fisioclara-Tab-ID": idPestanaActiva }
    });
    const sesion = await sesionAutenticada.json();
    assert.equal(sesion.authenticated, true);
    assert.equal(sesion.email, "titular@example.com");
    assert.equal(sesion.userId, 1);
    assert.equal(sesion.csrfToken, csrfToken);

    const estadoAutenticado = await fetch(`${aplicacion.url}/api/state`, {
      headers: { Cookie: cookie, "X-Fisioclara-Tab-ID": idPestanaActiva }
    });
    assert.equal(estadoAutenticado.status, 200);

    const sesionOtraPestana = await fetch(`${aplicacion.url}/api/auth/session`, {
      headers: { Cookie: cookie, "X-Fisioclara-Tab-ID": idPestanaSecundaria }
    });
    assert.equal((await sesionOtraPestana.json()).authenticated, false);
    const estadoOtraPestana = await fetch(`${aplicacion.url}/api/state`, {
      headers: { Cookie: cookie, "X-Fisioclara-Tab-ID": idPestanaSecundaria }
    });
    assert.equal(estadoOtraPestana.status, 401);
    const cierreOtraPestana = await fetch(`${aplicacion.url}/api/auth/logout`, {
      method: "POST",
      headers: {
        Cookie: cookie,
        "X-Fisioclara-Tab-ID": idPestanaSecundaria,
        "X-CSRF-Token": csrfToken
      }
    });
    assert.equal(cierreOtraPestana.status, 401);
    const sesionTabPrincipalTrasIntento = await fetch(`${aplicacion.url}/api/auth/session`, {
      headers: { Cookie: cookie, "X-Fisioclara-Tab-ID": idPestanaActiva }
    });
    assert.equal((await sesionTabPrincipalTrasIntento.json()).authenticated, true);

    const escrituraSinCsrf = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: {
        Cookie: cookie,
        "X-Fisioclara-Tab-ID": idPestanaActiva,
        "Content-Type": "application/json"
      },
      body: "{}"
    });
    assert.equal(escrituraSinCsrf.status, 403);

    const logoutSinCsrf = await fetch(`${aplicacion.url}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: cookie, "X-Fisioclara-Tab-ID": idPestanaActiva }
    });
    assert.equal(logoutSinCsrf.status, 403);

    const logout = await fetch(`${aplicacion.url}/api/auth/logout`, {
      method: "POST",
      headers: {
        Cookie: cookie,
        "X-Fisioclara-Tab-ID": idPestanaActiva,
        "X-CSRF-Token": csrfToken
      }
    });
    assert.equal(logout.status, 204);
    const estadoTrasLogout = await fetch(`${aplicacion.url}/api/state`, {
      headers: { Cookie: cookie, "X-Fisioclara-Tab-ID": idPestanaActiva }
    });
    assert.equal(estadoTrasLogout.status, 401);
  } finally {
    await aplicacion.close();
  }
});

test("authenticated Google users read and write only their own PostgreSQL tenant", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones({
    authRequired: true,
    allowedGoogleEmail: "titular@example.com"
  }));
  const hash = (value) => createHash("sha256").update(value).digest("hex");

  try {
    const enlaceAdmin = await aplicacion.db.createInitialAdminSetupLink();
    const usuarioA = await aplicacion.db.findOrCreateGoogleUser({
      googleSub: "google-sub-user-a",
      email: "usuario-a@example.com",
      name: "Usuario A",
      adminSetupTokenHash: hash(enlaceAdmin.token)
    });
    const usuarioB = await aplicacion.db.findOrCreateGoogleUser({
      googleSub: "google-sub-user-b",
      email: "usuario-b@example.com",
      name: "Usuario B"
    });
    await aplicacion.db.updateGoogleUserAccess(usuarioB.id, "activo", usuarioA.id);
    await Promise.all([
      aplicacion.db.ensureUserState(usuarioA.id),
      aplicacion.db.ensureUserState(usuarioB.id)
    ]);

    const crearCredenciales = async (usuarioId, sufijo) => {
      const token = `sesion-${sufijo}-` + "x".repeat(40);
      const tabId = sufijo.repeat(32);
      const csrfToken = sufijo.repeat(43);
      await aplicacion.db.createAuthSession({
        tokenHash: hash(token),
        csrfToken,
        userId: usuarioId,
        name: `Usuario ${sufijo.toUpperCase()}`,
        expiresAt: new Date(Date.now() + 60_000),
        tabIdHash: hash(tabId)
      });
      return {
        Cookie: `fisioclara-session-${hash(tabId)}=${token}`,
        "X-Fisioclara-Tab-ID": tabId,
        "X-CSRF-Token": csrfToken
      };
    };
    const credencialesA = await crearCredenciales(usuarioA.id, "a");
    const credencialesB = await crearCredenciales(usuarioB.id, "b");
    const cookiesCompartidas = `${credencialesA.Cookie}; ${credencialesB.Cookie}`;
    const solicitudA = { ...credencialesA, Cookie: cookiesCompartidas };
    const solicitudB = { ...credencialesB, Cookie: cookiesCompartidas };
    const estadoInicialA = await (await fetch(`${aplicacion.url}/api/state`, {
      headers: solicitudA
    })).json();
    const estadoInicialB = await (await fetch(`${aplicacion.url}/api/state`, {
      headers: solicitudB
    })).json();

    const actualizadoA = structuredClone(estadoInicialA.state);
    actualizadoA.servicios[0].nombre = "Servicio privado de A";
    const escrituraA = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { ...solicitudA, "Content-Type": "application/json" },
      body: JSON.stringify({ state: actualizadoA, expectedRevision: estadoInicialA.revision })
    });
    assert.equal(escrituraA.status, 200);

    const estadoFinalA = await (await fetch(`${aplicacion.url}/api/state`, {
      headers: solicitudA
    })).json();
    const estadoFinalB = await (await fetch(`${aplicacion.url}/api/state`, {
      headers: solicitudB
    })).json();
    assert.equal(estadoFinalA.state.servicios[0].nombre, "Servicio privado de A");
    assert.equal(estadoFinalB.state.servicios[0].nombre, estadoInicialB.state.servicios[0].nombre);
    assert.equal(estadoFinalB.revision, estadoInicialB.revision);

    const logoutA = await fetch(`${aplicacion.url}/api/auth/logout`, {
      method: "POST",
      headers: solicitudA
    });
    assert.equal(logoutA.status, 204);
    assert.match(
      logoutA.headers.get("set-cookie"),
      new RegExp(`^fisioclara-session-${hash("a".repeat(32))}=;`)
    );
    const estadoAtrasLogout = await fetch(`${aplicacion.url}/api/state`, {
      headers: solicitudA
    });
    const estadoBtrasLogout = await fetch(`${aplicacion.url}/api/state`, {
      headers: solicitudB
    });
    assert.equal(estadoAtrasLogout.status, 401);
    assert.equal(estadoBtrasLogout.status, 200);
  } finally {
    await aplicacion.close();
  }
});

test("Google login uses one-time state, PKCE, and only identity scopes", async () => {
  const idPestana = "p".repeat(32);
  const hashPestana = createHash("sha256").update(idPestana).digest("hex");

  const aplicacion = await inicioServidor(pruebaServidorOpciones({
    authRequired: true,
    googleClientId: "test-client-id.apps.googleusercontent.com",
    googleClientSecret: "test-client-secret",
    googleRedirectUri: "http://localhost:4175/api/auth/google/callback",
    allowedGoogleEmail: ""
  }));

  try {
    const sesion = await fetch(`${aplicacion.url}/api/auth/session`);
    assert.equal((await sesion.json()).configured, true);

    const sinIdPestana = await fetch(`${aplicacion.url}/api/auth/google`, { redirect: "manual" });
    assert.equal(sinIdPestana.status, 400);
    const respuesta = await fetch(
      `${aplicacion.url}/api/auth/google?tabId=${idPestana}`,
      { redirect: "manual" }
    );
    assert.equal(respuesta.status, 302);
    const destinoGoogle = new URL(respuesta.headers.get("location"));
    assert.equal(destinoGoogle.origin, "https://accounts.google.com");
    assert.equal(destinoGoogle.searchParams.get("prompt"), "select_account");
    assert.equal(destinoGoogle.searchParams.get("code_challenge_method"), "S256");
    assert.deepEqual(
      destinoGoogle.searchParams.get("scope").split(" ").sort(),
      ["email", "openid", "profile"]
    );

    const estado = destinoGoogle.searchParams.get("state");
    const stateCookie = respuesta.headers.get("set-cookie").split(";")[0];
    assert.equal(stateCookie, `fisioclara-oauth-state-${hashPestana}=${estado}`);

    const otraPestana = "q".repeat(32);
    const otraHashPestana = createHash("sha256").update(otraPestana).digest("hex");
    const loginOtraPestana = await fetch(
      `${aplicacion.url}/api/auth/google?tabId=${otraPestana}`,
      { redirect: "manual" }
    );
    const estadoOtraPestana = new URL(loginOtraPestana.headers.get("location")).searchParams.get("state");
    const cookieOtraPestana = loginOtraPestana.headers.get("set-cookie").split(";")[0];
    assert.equal(cookieOtraPestana, `fisioclara-oauth-state-${otraHashPestana}=${estadoOtraPestana}`);
    assert.notEqual(cookieOtraPestana.split("=")[0], stateCookie.split("=")[0]);

    const callbackSinCookie = await fetch(
      `${aplicacion.url}/api/auth/google/callback?state=${encodeURIComponent(estado)}&error=access_denied`,
      { redirect: "manual" }
    );
    assert.equal(callbackSinCookie.status, 303);
    assert.match(callbackSinCookie.headers.get("location"), /auth=error/);

    const nuevoLogin = await fetch(
      `${aplicacion.url}/api/auth/google?returnTo=%2Fagenda&tabId=${idPestana}`,
      { redirect: "manual" }
    );
    const nuevoDestino = new URL(nuevoLogin.headers.get("location"));
    const nuevoEstado = nuevoDestino.searchParams.get("state");
    const nuevaCookie = nuevoLogin.headers.get("set-cookie").split(";")[0];
    const callbackCancelado = await fetch(
      `${aplicacion.url}/api/auth/google/callback?state=${encodeURIComponent(nuevoEstado)}&error=access_denied`,
      { headers: { Cookie: nuevaCookie }, redirect: "manual" }
    );
    assert.equal(callbackCancelado.status, 303);
    assert.equal(callbackCancelado.headers.get("location"), "/agenda?auth=cancelled");

    const loginNoConfiable = await fetch(
      `${aplicacion.url}/api/auth/google?returnTo=https%3A%2F%2Fexample.com&tabId=${idPestana}`,
      { redirect: "manual" }
    );
    const destinoNoConfiable = new URL(loginNoConfiable.headers.get("location"));
    const estadoNoConfiable = destinoNoConfiable.searchParams.get("state");
    const cookieNoConfiable = loginNoConfiable.headers.get("set-cookie").split(";")[0];
    const callbackNoConfiable = await fetch(
      `${aplicacion.url}/api/auth/google/callback?state=${encodeURIComponent(estadoNoConfiable)}&error=access_denied`,
      { headers: { Cookie: cookieNoConfiable }, redirect: "manual" }
    );
    assert.equal(callbackNoConfiable.headers.get("location"), "/resumen?auth=cancelled");
  } finally {
    await aplicacion.close();
  }
});

test("user-created expense categories persist through PostgreSQL create, rename, and delete", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());

  try {
    const inicialRespuesta = await fetch(`${aplicacion.url}/api/state`);
    const inicial = await inicialRespuesta.json();
    assert.deepEqual(inicial.state.categoriasGastos, []);

    const estado = structuredClone(inicial.state);
    estado.categoriasGastos.push({
      id: "cat_gas_test",
      nombre: "Comida",
      frecuencia: "Diario",
      tipo: "Personal"
    });
    const createdRespuesta = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(createdRespuesta.status, 200);
    const created = await createdRespuesta.json();
    const almacenadoCreated = await (await fetch(`${aplicacion.url}/api/state`)).json();
    assert.equal(almacenadoCreated.isEmpty, false);

    const gastoEstado = structuredClone(almacenadoCreated.state);
    gastoEstado.otrosGastos.push({
      id: "expense_category_test",
      frecuencia: "Diario",
      categoria: "Comida",
      fecha: "2026-12-08",
      fechaOcurrencia: "2026-12-08",
      fechaPago: "2026-12-08",
      estadoPago: "pagado",
      valor: 12000,
      nota: ""
    });
    const gastoRespuesta = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: gastoEstado, expectedRevision: created.revision })
    });
    assert.equal(gastoRespuesta.status, 200);
    const conGasto = await gastoRespuesta.json();
    assert.deepEqual(conGasto.state.categoriasGastos, estado.categoriasGastos);
    assert.equal(conGasto.state.otrosGastos[0].categoria, "Comida");

    const renamedEstado = structuredClone(conGasto.state);
    renamedEstado.categoriasGastos[0].nombre = "Mercado";
    renamedEstado.otrosGastos[0].categoria = "Mercado";
    const renamedRespuesta = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: renamedEstado, expectedRevision: conGasto.revision })
    });
    assert.equal(renamedRespuesta.status, 200);
    const renamed = await renamedRespuesta.json();
    assert.equal(renamed.state.categoriasGastos[0].nombre, "Mercado");
    assert.equal(renamed.state.otrosGastos[0].categoria, "Mercado");

    renamed.state.categoriasGastos = [];
    renamed.state.otrosGastos = [];
    const deletedRespuesta = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: renamed.state, expectedRevision: renamed.revision })
    });
    assert.equal(deletedRespuesta.status, 200);
    const deleted = await deletedRespuesta.json();
    assert.deepEqual(deleted.state.categoriasGastos, []);
    assert.deepEqual(deleted.state.otrosGastos, []);
  } finally {
    await aplicacion.close();
  }
});

test("PostgreSQL preserves payment and service snapshots when appointments or services are removed", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const estado = structuredClone(inicial.state);
    estado.pacientes.push({
      id: "history_patient",
      nombre: "Paciente histórico",
      servicioIds: ["srv_dom"]
    });
    estado.citas.push({
      id: "history_appointment",
      pacienteId: "history_patient",
      servicioIds: ["srv_dom"],
      fecha: "2026-12-05",
      inicio: "10:00",
      fin: "11:00",
      valor: 80000,
      estado: "realizada"
    });
    estado.cobros.push({
      id: "history_payment",
      citaId: "history_appointment",
      fecha: "2026-12-05",
      monto: 80000,
      medio: "Efectivo",
      pagador: "Paciente histórico",
      esDevolucion: false
    });

    const primeroGuardar = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(primeroGuardar.status, 200);

    const guardadoEstado = (await primeroGuardar.json()).state;
    guardadoEstado.servicios = [];
    guardadoEstado.pacientes[0].servicioIds = [];
    const sinServicio = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: guardadoEstado, expectedRevision: 2 })
    });
    assert.equal(sinServicio.status, 200);
    const despuesServicioRemoval = (await sinServicio.json()).state;
    assert.deepEqual(despuesServicioRemoval.citas[0].servicioIds, ["srv_dom"]);

    despuesServicioRemoval.citas = [];
    const sinCita = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: despuesServicioRemoval, expectedRevision: 3 })
    });
    assert.equal(sinCita.status, 200);
    const finalEstado = (await sinCita.json()).state;
    assert.equal(finalEstado.cobros[0].citaId, "history_appointment");
  } finally {
    await aplicacion.close();
  }
});

test("PostgreSQL persists a recurring schedule and materializes its due expense once", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const estado = structuredClone(inicial.state);
    const hoy = estado.meta.hoyISO;
    const periodo = {
      id: `period_${hoy}_${hoy}`,
      opcion: "1d",
      etiqueta: "Hoy",
      inicio: hoy,
      fin: hoy,
      estado: "abierto",
      cerradoEn: null
    };
    estado.periodosFinancieros.push(periodo);
    estado.categoriasGastos.push({
      id: "category_recurring_test",
      nombre: "Arriendo programado",
      frecuencia: "Diario",
      tipo: "Trabajo"
    });
    estado.gastosRecurrentes.push({
      id: "recurring_rent_test",
      periodoId: periodo.id,
      nombre: "Arriendo",
      descripcion: "Consultorio",
      categoria: "Arriendo programado",
      frecuencia: "Diario",
      intervalo: 1,
      valor: 250000,
      tipoImporte: "fijo",
      fechaInicio: hoy,
      fechaFin: hoy,
      estado: "activa",
      ocurrencias: []
    });

    const respuesta = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(respuesta.status, 200);
    const guardado = await respuesta.json();
    assert.equal(guardado.state.gastosRecurrentes[0].ocurrencias.length, 1);
    assert.equal(guardado.state.gastosRecurrentes[0].periodoId, periodo.id);
    assert.equal(guardado.state.otrosGastos.length, 1);
    assert.deepEqual(guardado.state.otrosGastos[0], {
      id: guardado.state.gastosRecurrentes[0].ocurrencias[0].gastoId,
      periodoId: periodo.id,
      frecuencia: "Diario",
      categoria: "Arriendo programado",
      tipo: "Trabajo",
      fecha: hoy,
      fechaOcurrencia: hoy,
      estadoPago: "pendiente",
      valor: 250000,
      nota: "Consultorio",
      recurrenteId: "recurring_rent_test",
      fechaProgramada: hoy
    });

    const repetido = await (await fetch(`${aplicacion.url}/api/state`)).json();
    assert.equal(repetido.state.otrosGastos.length, 1);
    const metricas = await (await fetch(`${aplicacion.url}/api/metrics?start=${hoy}&end=${hoy}`)).json();
    assert.equal(metricas.metrics.totalGastos, 0);
    assert.equal(metricas.metrics.totalGastosPendientes, 250000);
  } finally {
    await aplicacion.close();
  }
});

test("PostgreSQL stores ordinary pending expenses without projected obligations", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const estado = structuredClone(inicial.state);
    estado.otrosGastos.push({
      id: "expense_pending_test",
      frecuencia: "Ocasional",
      categoria: "Hogar",
      tipo: "Personal",
      fecha: "2026-03-01",
      fechaOcurrencia: "2026-03-01",
      estadoPago: "pendiente",
      valor: 100000,
      nota: ""
    });

    const respuesta = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(respuesta.status, 200);
    const guardado = await respuesta.json();
    assert.equal(guardado.state.otrosGastos[0].estadoPago, "pendiente");
    assert.equal(guardado.state.otrosGastos[0].valor, 100000);
    assert.deepEqual(guardado.state.gastosRecurrentes, []);
  } finally {
    await aplicacion.close();
  }
});

test("backend enforces access keys and only serves API routes", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones({
    accessKey: "secreto-123"
  }));

  try {
    const unauth = await fetch(`${aplicacion.url}/api/state`);
    assert.equal(unauth.status, 401);

    const autenticacion = await fetch(`${aplicacion.url}/api/state`, {
      headers: { Authorization: "Bearer secreto-123" }
    });
    assert.equal(autenticacion.status, 200);

    for (const ruta of ["/", "/resumen", "/agenda", "/dinero", "/admin", "/assets/app.css"]) {
      const rutaRes = await fetch(`${aplicacion.url}${ruta}`);
      assert.equal(rutaRes.status, 404);
      assert.deepEqual(await rutaRes.json(), { error: "Ruta no encontrada." });
    }
  } finally {
    await aplicacion.close();
  }
});

test("API covers backup restore, malformed requests, unsupported routes and metrics query validation", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());

  try {
    const estado = construirLimpioEstado("2026-12-01");
    estado.servicios.push({
      id: "srv_restore",
      nombre: "Servicio restaurado",
      duracionMin: 45,
      valor: 90000,
      recargoDomicilio: 0,
      lugar: "Consultorio"
    });
    const restaurar = await fetch(`${aplicacion.url}/api/backup/restore`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado })
    });
    assert.equal(restaurar.status, 200);
    assert.ok((await restaurar.json()).state.servicios.some((servicio) => servicio.id === "srv_restore"));

    const malformado = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: "{"
    });
    assert.equal(malformado.status, 400);

    const vacioCuerpo = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: ""
    });
    assert.equal(vacioCuerpo.status, 400);

    const desconocidoEndpoint = await fetch(`${aplicacion.url}/api/not-found`);
    assert.equal(desconocidoEndpoint.status, 404);
    const noAdmitidoMetodo = await fetch(`${aplicacion.url}/`, { method: "PUT" });
    assert.equal(noAdmitidoMetodo.status, 404);

    const invalidoFecha = await fetch(`${aplicacion.url}/api/metrics?start=not-a-date&end=2026-12-31`);
    assert.equal(invalidoFecha.status, 400);
    const invalidoRango = await fetch(`${aplicacion.url}/api/metrics?start=2026-12-31&end=2026-12-01`);
    assert.equal(invalidoRango.status, 400);
    const invalidoCriterio = await fetch(`${aplicacion.url}/api/metrics?start=2026-12-01&end=2026-12-31&basis=unknown`);
    assert.equal(invalidoCriterio.status, 400);
  } finally {
    await aplicacion.close();
  }
});

test("API rejects requests whose JSON body exceeds its configured limit", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones({
    maxBodyBytes: 32
  }));

  try {
    const respuesta = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: "x".repeat(100) })
    });
    assert.equal(respuesta.status, 413);
  } finally {
    await aplicacion.close();
  }
});

test("tithe reconciliation creates closed intervals once and preserves snapshots", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const estado = structuredClone(inicial.state);
    estado.cobros.push({
      id: "cob_jan",
      fecha: "2026-01-15",
      monto: 1000000,
      medio: "Nequi",
      pagador: "Cliente",
      nota: "",
      esDevolucion: false
    });
    estado.otrosGastos.push({
      id: "gas_jan",
      fecha: "2026-01-15",
      valor: 100000,
      categoria: "Alimentación",
      frecuencia: "Mensual",
      nota: ""
    });
    const diezmo = estado.apartados.find((elemento) => elemento.id === "apa_diezmo");
    diezmo.frecuencia = "Mensual";
    diezmo.primeraAplicacion = "2026-01-01";
    diezmo.fechaInicio = "2026-01-01";
    diezmo.valor = 10;

    await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });

    const primero = await fetch(`${aplicacion.url}/api/tithe/reconcile`, { method: "POST", body: "{}" });
    assert.equal(primero.status, 200);
    const primeroDatos = await primero.json();
    assert.ok(primeroDatos.added >= 1);
    assert.equal(primeroDatos.deductions.find((elemento) => elemento.inicio === "2026-01-01").gananciaNeta, 900000);
    assert.equal(primeroDatos.deductions.find((elemento) => elemento.inicio === "2026-01-01").monto, 90000);

    const segundo = await fetch(`${aplicacion.url}/api/tithe/reconcile`, { method: "POST", body: "{}" });
    assert.equal(segundo.status, 200);
    const segundoDatos = await segundo.json();
    assert.equal(segundoDatos.added, 0);
    assert.equal(segundoDatos.revision, primeroDatos.revision);

    const persisted = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const eneroDeduccion = persisted.state.apartados[0].deducciones.find(
      (elemento) => elemento.inicio === "2026-01-01"
    );
    assert.equal(eneroDeduccion.configuracionId, "apa_diezmo");
    assert.deepEqual(eneroDeduccion.movimientos, { cobrosCount: 1, gastosCount: 1 });
  } finally {
    await aplicacion.close();
  }
});

test("buildCleanState initializes valid 10% tithe rule", () => {
  const limpio = construirLimpioEstado("2026-12-05");
  assert.equal(limpio.apartados[0].id, "apa_diezmo");
  assert.equal(limpio.apartados[0].valor, 10);
});

test("the API rejects closing an empty financial period but accepts one with a payment", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const estado = structuredClone(inicial.state);
    const periodoId = "period_2026-01-01_2026-01-31";
    estado.periodosFinancieros.push({
      id: periodoId,
      opcion: "1m",
      etiqueta: "Enero 2026",
      inicio: "2026-01-01",
      fin: "2026-01-31",
      estado: "cerrado",
      cerradoEn: "2026-02-01T00:00:00.000Z"
    });

    const respuestaVacia = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(respuestaVacia.status, 409);
    assert.match((await respuestaVacia.json()).error, /ingresos ni gastos/);

    estado.apartados[0].entregas.push({
      id: "aporte_sin_ingreso_ni_gasto",
      fecha: "2026-01-15",
      monto: 1000,
      periodoId
    });
    const respuestaSoloAporte = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(respuestaSoloAporte.status, 409);
    assert.match((await respuestaSoloAporte.json()).error, /ingresos ni gastos/);

    estado.cobros.push({
      id: "cobro_periodo_no_vacio",
      fecha: "2026-01-15",
      monto: 25000,
      medio: "Efectivo",
      pagador: "Cliente",
      nota: "",
      esDevolucion: false,
      periodoId
    });
    const respuestaConMovimiento = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(respuestaConMovimiento.status, 200);
    const guardado = await respuestaConMovimiento.json();
    assert.equal(guardado.state.periodosFinancieros[0].estado, "cerrado");
    assert.equal(guardado.state.cobros[0].periodoId, periodoId);
  } finally {
    await aplicacion.close();
  }
});

test("the API persists a previous selector snapshot for safe customization recovery", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const estado = structuredClone(inicial.state);
    estado.config.periodCustomizationPrevious =
      structuredClone(estado.config.selectorGlobal);

    const respuesta = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });

    assert.equal(respuesta.status, 200);
    const guardado = await respuesta.json();
    assert.deepEqual(
      guardado.state.config.periodCustomizationPrevious,
      estado.config.selectorGlobal
    );
  } finally {
    await aplicacion.close();
  }
});

test("the API rejects closing a period that overlaps an already proposed closed period", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const estado = structuredClone(inicial.state);
    const hoy = inicial.state.meta.hoyISO;
    const inicioMes = `${hoy.slice(0, 7)}-01`;
    const mesId = `period_${inicioMes}_${hoy}`;
    const diaId = `period_${hoy}_${hoy}`;
    estado.periodosFinancieros.push(
      {
        id: mesId,
        opcion: "1m",
        etiqueta: "Diciembre 2026",
        inicio: inicioMes,
        fin: hoy,
        estado: "cerrado",
        cerradoEn: new Date().toISOString()
      },
      {
        id: diaId,
        opcion: "1d",
        etiqueta: "Hoy",
        inicio: hoy,
        fin: hoy,
        estado: "cerrado",
        cerradoEn: new Date().toISOString()
      }
    );
    estado.cobros.push(
      {
        id: "cobro_mes",
        fecha: inicioMes,
        monto: 10000,
        medio: "Efectivo",
        pagador: "Cliente",
        nota: "",
        esDevolucion: false,
        periodoId: mesId
      },
      {
        id: "cobro_dia",
        fecha: hoy,
        monto: 25000,
        medio: "Efectivo",
        pagador: "Cliente",
        nota: "",
        esDevolucion: false,
        periodoId: diaId
      }
    );

    const respuesta = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });

    assert.equal(respuesta.status, 409);
    assert.match((await respuesta.json()).error, /se cruza con otro período cerrado/);
  } finally {
    await aplicacion.close();
  }
});

test("financial periods retain explicitly assigned movements and protect closed records", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const estado = structuredClone(inicial.state);
    const periodoId = "period_2026-01-01_2026-01-31";
    estado.periodosFinancieros.push({
      id: periodoId,
      opcion: "1m",
      etiqueta: "Enero 2026",
      inicio: "2026-01-01",
      fin: "2026-01-31",
      estado: "abierto",
      cerradoEn: null
    });
    estado.cobros.push({
      id: "cob_periodo",
      fecha: "2027-03-05",
      monto: 250000,
      medio: "Efectivo",
      pagador: "Cliente",
      nota: "",
      esDevolucion: false,
      periodoId
    });

    const guardado = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(guardado.status, 200);
    let instantanea = await guardado.json();
    assert.equal(instantanea.state.cobros[0].periodoId, periodoId);

    const metricasRes = await fetch(
      `${aplicacion.url}/api/metrics?start=2026-01-01&end=2026-01-31`
    );
    assert.equal(metricasRes.status, 200);
    assert.equal((await metricasRes.json()).metrics.ingresos, 250000);

    const cerrado = structuredClone(instantanea.state);
    cerrado.periodosFinancieros[0].estado = "cerrado";
    cerrado.periodosFinancieros[0].cerradoEn = "2026-02-01T00:00:00.000Z";
    const respuestaCierre = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: cerrado, expectedRevision: instantanea.revision })
    });
    assert.equal(respuestaCierre.status, 200);
    instantanea = await respuestaCierre.json();

    const actualizacionNoRelacionada = structuredClone(instantanea.state);
    actualizacionNoRelacionada.meta.hoyISO = "2026-02-02";
    const respuestaNormal = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        state: actualizacionNoRelacionada,
        expectedRevision: instantanea.revision
      })
    });
    assert.equal(respuestaNormal.status, 200);
    instantanea = await respuestaNormal.json();

    const movimientoAlterado = structuredClone(instantanea.state);
    movimientoAlterado.cobros[0].monto = 250001;
    const respuestaAlteracion = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: movimientoAlterado, expectedRevision: instantanea.revision })
    });
    assert.equal(respuestaAlteracion.status, 409);
    assert.match((await respuestaAlteracion.json()).error, /período cerrado/);
  } finally {
    await aplicacion.close();
  }
});

test("closed periods can be deleted individually or in bulk without touching open-period records", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const estado = structuredClone(inicial.state);
    const hoy = inicial.state.meta.hoyISO;
    const inicioMesActual = `${hoy.slice(0, 7)}-01`;
    const periodos = [
      {
        id: "period_2026-10-01_2026-10-31",
        etiqueta: "Octubre 2026",
        inicio: "2026-10-01",
        fin: "2026-10-31",
        estado: "cerrado",
        cerradoEn: "2026-11-01T00:00:00.000Z"
      },
      {
        id: "period_2026-11-01_2026-11-30",
        etiqueta: "Noviembre 2026",
        inicio: "2026-11-01",
        fin: "2026-11-30",
        estado: "cerrado",
        cerradoEn: "2026-12-01T00:00:00.000Z"
      },
      {
        id: `period_${inicioMesActual}_${hoy}`,
        etiqueta: "Diciembre 2026",
        inicio: inicioMesActual,
        fin: hoy,
        estado: "abierto",
        cerradoEn: null
      }
    ].map((periodo) => ({ ...periodo, opcion: "1m" }));
    estado.periodosFinancieros.push(...periodos);
    estado.pacientes.push({
      id: "pac_period_delete",
      nombre: "Paciente de prueba",
      iniciales: "PD",
      telefono: "3001234567",
      pagador: "El mismo paciente",
      servicioIds: [],
      direccion: "",
      nota: "",
      activo: true
    });
    estado.citas.push({
      id: "cit_dec_pending",
      pacienteId: "pac_period_delete",
      fecha: hoy,
      inicio: "09:00",
      valor: 50000,
      estado: "programada"
    });
    estado.categoriasGastos.push({
      id: "cat_eliminacion",
      nombre: "Prueba de eliminación",
      frecuencia: "Ocasional",
      tipo: "Trabajo"
    });
    estado.gastosRecurrentes.push({
      id: "programacion_periodo_eliminado",
      periodoId: periodos[0].id,
      nombre: "Servicio del período eliminado",
      descripcion: "",
      categoria: "Prueba de eliminación",
      frecuencia: "Mensual",
      intervalo: 1,
      valor: 10000,
      tipoImporte: "fijo",
      fechaInicio: periodos[0].inicio,
      fechaFin: periodos[0].fin,
      estado: "finalizada",
      ocurrencias: []
    });
    for (const [indice, periodo] of periodos.entries()) {
      estado.cobros.push({
        id: `cob_delete_${indice}`,
        fecha: `${periodo.inicio.slice(0, 7)}-05`,
        monto: (indice + 1) * 1000,
        medio: "Efectivo",
        pagador: "Cliente",
        nota: "",
        esDevolucion: false,
        periodoId: periodo.id
      });
      estado.otrosGastos.push({
        id: `gasto_delete_${indice}`,
        frecuencia: "Ocasional",
        categoria: "Prueba de eliminación",
        tipo: "Trabajo",
        fecha: `${periodo.inicio.slice(0, 7)}-06`,
        fechaOcurrencia: `${periodo.inicio.slice(0, 7)}-06`,
        fechaPago: `${periodo.inicio.slice(0, 7)}-06`,
        estadoPago: "pagado",
        valor: (indice + 1) * 100,
        nota: "",
        periodoId: periodo.id
      });
    }
    const diezmo = estado.apartados.find((apartado) => apartado.id === "apa_diezmo");
    diezmo.deducciones.push(
      { id: "ded_octubre", estado: "definitivo", inicio: "2026-10-01", fin: "2026-10-31", monto: 100 },
      { id: "ded_noviembre", estado: "definitivo", inicio: "2026-11-01", fin: "2026-11-30", monto: 200 }
    );
    diezmo.entregas.push({ id: "entrega_conservada", fecha: "2026-11-20", monto: 50 });

    const guardar = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(guardar.status, 200);
    const guardado = await guardar.json();
    assert.deepEqual(
      guardado.state.citas.map((cita) => cita.id),
      ["cit_dec_pending"]
    );

    const eliminar = (ids, expectedRevision) =>
      fetch(`${aplicacion.url}/api/periods/closed/delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, expectedRevision })
      });
    const individual = await eliminar([periodos[0].id], guardado.revision);
    assert.equal(individual.status, 200);
    const individualResultado = await individual.json();
    assert.deepEqual(individualResultado.deletedPeriodIds, [periodos[0].id]);
    assert.equal(individualResultado.deletedPaymentCount, 1);
    assert.equal(individualResultado.deletedExpenseCount, 1);
    assert.equal(individualResultado.deletedTitheDeductionCount, 1);
    assert.equal(individualResultado.preservedAppointmentCount, 0);
    assert.deepEqual(
      individualResultado.state.citas.map((cita) => cita.id).sort(),
      ["cit_dec_pending"]
    );
    assert.deepEqual(
      individualResultado.state.periodosFinancieros.map((periodo) => periodo.id).sort(),
      [periodos[1].id, periodos[2].id]
    );
    assert.deepEqual(
      individualResultado.state.cobros.map((pago) => pago.periodoId).sort(),
      [periodos[1].id, periodos[2].id]
    );
    assert.deepEqual(
      individualResultado.state.otrosGastos.map((gasto) => gasto.periodoId).sort(),
      [periodos[1].id, periodos[2].id]
    );
    assert.equal(individualResultado.state.gastosRecurrentes[0].periodoId, undefined);
    assert.equal(individualResultado.state.gastosRecurrentes[0].estado, "finalizada");
    assert.deepEqual(
      individualResultado.state.apartados[0].deducciones.map((deduccion) => deduccion.id),
      ["ded_noviembre"]
    );
    assert.equal(individualResultado.state.apartados[0].entregas[0].id, "entrega_conservada");

    const stale = await eliminar([periodos[1].id], guardado.revision);
    assert.equal(stale.status, 409);

    const intentarEliminarPorEstado = structuredClone(individualResultado.state);
    intentarEliminarPorEstado.periodosFinancieros = intentarEliminarPorEstado.periodosFinancieros.filter(
      (periodo) => periodo.id !== periodos[1].id
    );
    intentarEliminarPorEstado.cobros = intentarEliminarPorEstado.cobros.filter(
      (pago) => pago.periodoId !== periodos[1].id
    );
    intentarEliminarPorEstado.otrosGastos = intentarEliminarPorEstado.otrosGastos.filter(
      (gasto) => gasto.periodoId !== periodos[1].id
    );
    const protegido = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        state: intentarEliminarPorEstado,
        expectedRevision: individualResultado.revision
      })
    });
    assert.equal(protegido.status, 409);

    const todos = await eliminar([periodos[1].id], individualResultado.revision);
    assert.equal(todos.status, 200);
    const todosResultado = await todos.json();
    assert.equal(todosResultado.preservedAppointmentCount, 0);
    assert.deepEqual(
      todosResultado.state.citas.map((cita) => cita.id).sort(),
      ["cit_dec_pending"]
    );
    assert.deepEqual(
      todosResultado.state.periodosFinancieros.map((periodo) => periodo.id).sort(),
      [periodos[2].id]
    );
    assert.deepEqual(todosResultado.state.cobros.map((pago) => pago.periodoId), [periodos[2].id]);
    assert.deepEqual(todosResultado.state.otrosGastos.map((gasto) => gasto.periodoId), [periodos[2].id]);
    assert.deepEqual(todosResultado.state.apartados[0].deducciones, []);
    assert.equal(todosResultado.state.apartados[0].entregas[0].id, "entrega_conservada");
    assert.match(todosResultado.state.auditoria[0].accion, /Eliminar períodos cerrados/);
  } finally {
    await aplicacion.close();
  }
});

test("closed period deletion blocks external refunds but permits deleting both related periods", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const estado = structuredClone(inicial.state);
    const periodoOrigen = {
      id: "period_2026-10-01_2026-10-31",
      opcion: "1m",
      etiqueta: "Octubre 2026",
      inicio: "2026-10-01",
      fin: "2026-10-31",
      estado: "cerrado",
      cerradoEn: "2026-11-01T00:00:00.000Z"
    };
    const periodoDevolucion = {
      ...periodoOrigen,
      id: "period_2026-11-01_2026-11-30",
      etiqueta: "Noviembre 2026",
      inicio: "2026-11-01",
      fin: "2026-11-30",
      cerradoEn: "2026-12-01T00:00:00.000Z"
    };
    estado.periodosFinancieros.push(periodoOrigen, periodoDevolucion);
    estado.cobros.push(
      {
        id: "cobro_origen",
        fecha: "2026-10-05",
        monto: 1000,
        medio: "Efectivo",
        pagador: "Cliente",
        nota: "",
        esDevolucion: false,
        periodoId: periodoOrigen.id
      },
      {
        id: "cobro_devolucion",
        cobroOrigenId: "cobro_origen",
        fecha: "2026-11-05",
        monto: -500,
        medio: "Efectivo",
        pagador: "Cliente",
        nota: "",
        esDevolucion: true,
        periodoId: periodoDevolucion.id
      }
    );
    const guardar = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(guardar.status, 200);
    const guardado = await guardar.json();
    const eliminar = (ids) =>
      fetch(`${aplicacion.url}/api/periods/closed/delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, expectedRevision: guardado.revision })
      });

    const bloqueado = await eliminar([periodoOrigen.id]);
    assert.equal(bloqueado.status, 409);
    assert.match((await bloqueado.json()).error, /devolución/);
    const persistido = await (await fetch(`${aplicacion.url}/api/state`)).json();
    assert.deepEqual(
      persistido.state.periodosFinancieros.map((periodo) => periodo.id).sort(),
      [periodoOrigen.id, periodoDevolucion.id]
    );

    const ambos = await fetch(`${aplicacion.url}/api/periods/closed/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ids: [periodoOrigen.id, periodoDevolucion.id],
        expectedRevision: persistido.revision
      })
    });
    assert.equal(ambos.status, 200);
    const ambosResultado = await ambos.json();
    assert.deepEqual(ambosResultado.state.periodosFinancieros, []);
    assert.deepEqual(ambosResultado.state.cobros, []);
  } finally {
    await aplicacion.close();
  }
});

test("state validation rejects fields without a relational schema", () => {
  const adicionalMetadatos = construirLimpioEstado("2026-12-05");
  adicionalMetadatos.meta.unmodeled = "value";
  assert.throws(() => validarEstadoPayload(adicionalMetadatos), /Campo no soportado en metadatos/);

  const adicionalReglaCampo = construirLimpioEstado("2026-12-05");
  adicionalReglaCampo.seriesCitas.push({
    id: "series_1",
    fechaInicio: "2026-12-07",
    frecuenciaSemanas: 1,
    diasSemana: [1],
    fin: { tipo: "cantidad", cantidad: 2 },
    customRule: true
  });
  assert.throws(() => validarEstadoPayload(adicionalReglaCampo), /Campo no soportado en series de citas/);

  const reminders = construirLimpioEstado("2026-12-05");
  reminders.config.recordatorios.push({ mensaje: "No modelado" });
  assert.throws(() => validarEstadoPayload(reminders), /no tienen un modelo activo/);

  const ajusteFrecuenciaInvalido = construirLimpioEstado("2026-12-05");
  ajusteFrecuenciaInvalido.config.selectorGlobal.ajustesPorPeriodo = {
    weekly: { modoPeriodo: "anclado", intervalo: 2, fechaAncla: "2026-12-01" }
  };
  assert.throws(() => validarEstadoPayload(ajusteFrecuenciaInvalido), /Opción de ajuste inválida/);

  const rangoFrecuenciaInvalido = construirLimpioEstado("2026-12-05");
  rangoFrecuenciaInvalido.config.selectorGlobal.ajustesPorPeriodo = {
    "7d": {
      modoPeriodo: "rango",
      intervalo: 1,
      fechaAncla: null,
      customStart: "2026-12-10",
      customEnd: "2026-12-09"
    }
  };
  assert.throws(() => validarEstadoPayload(rangoFrecuenciaInvalido), /rango personalizado.*fechas válidas/);

  const rangoConAncla = construirLimpioEstado("2026-12-05");
  const configuracionRango = {
    modoPeriodo: "rango",
    intervalo: 1,
    fechaAncla: "2027-01-05",
    customStart: "2027-01-05",
    customEnd: "2027-07-04"
  };
  Object.assign(rangoConAncla.config.selectorGlobal, {
    opcion: "6m",
    ...configuracionRango,
    fechaReferencia: "2027-01-05",
    ajustesPorPeriodo: { "6m": configuracionRango }
  });
  assert.doesNotThrow(() => validarEstadoPayload(rangoConAncla));

  const ajusteActivoInconsistente = construirLimpioEstado("2026-12-05");
  ajusteActivoInconsistente.config.selectorGlobal.ajustesPorPeriodo = {
    "1m": { modoPeriodo: "anclado", intervalo: 1, fechaAncla: "2026-12-01" }
  };
  assert.throws(() => validarEstadoPayload(ajusteActivoInconsistente), /no coincide con su configuración/);

  const gastoConObligacionObsoleta = construirLimpioEstado("2026-12-05");
  gastoConObligacionObsoleta.otrosGastos.push({
    id: "expense_test",
    fecha: "2026-03-01",
    valor: 1000,
    obligacionId: "obg_missing_2026-03-01"
  });
  assert.throws(() => validarEstadoPayload(gastoConObligacionObsoleta), /Campo no soportado.*gastos/);

  const frecuenciaRecurrenteInvalida = construirLimpioEstado("2026-12-05");
  frecuenciaRecurrenteInvalida.categoriasGastos.push({
    id: "category_recurrence",
    nombre: "Servicios",
    frecuencia: "Mensual",
    tipo: "Trabajo"
  });
  frecuenciaRecurrenteInvalida.gastosRecurrentes.push({
    id: "recurrence_invalid",
    nombre: "Arriendo",
    descripcion: "",
    categoria: "Servicios",
    frecuencia: "Ocasional",
    intervalo: 1,
    valor: 100000,
    tipoImporte: "fijo",
    fechaInicio: "2026-12-05",
    fechaFin: null,
    estado: "activa",
    ocurrencias: []
  });
  assert.throws(() => validarEstadoPayload(frecuenciaRecurrenteInvalida), /Frecuencia inválida en gasto programado/);
});

test("state validation rejects malformed types and inconsistent financial relations", () => {
  const montoTexto = construirLimpioEstado("2026-12-05");
  montoTexto.servicios[0].valor = "80000";
  assert.throws(() => validarEstadoPayload(montoTexto), /valor positivo y seguro/);

  const telefonoInvalido = construirLimpioEstado("2026-12-05");
  telefonoInvalido.pacientes.push({
    id: "pac_1",
    nombre: "Laura Pérez",
    telefono: "300ABC4567",
    servicioIds: ["srv_dom"],
    activo: true
  });
  assert.throws(() => validarEstadoPayload(telefonoInvalido), /teléfono.*formato válido/);

  const nombreInvalido = construirLimpioEstado("2026-12-05");
  nombreInvalido.pacientes.push({
    id: "pac_1",
    nombre: "12345",
    servicioIds: ["srv_dom"]
  });
  assert.throws(() => validarEstadoPayload(nombreInvalido), /nombre.*no puede incluir números/);

  const estado = construirLimpioEstado("2026-12-05");
  estado.pacientes.push({
    id: "pac_1",
    nombre: "Laura Pérez",
    telefono: "3001234567",
    servicioIds: ["srv_dom"],
    activo: true
  });
  estado.citas.push(
    {
      id: "cit_1",
      pacienteId: "pac_1",
      servicioIds: ["srv_dom"],
      fecha: "2026-12-05",
      inicio: "09:00",
      fin: "10:00",
      lugar: "Consultorio",
      valor: 80000,
      estado: "realizada",
      nota: ""
    },
    {
      id: "cit_2",
      pacienteId: "pac_1",
      servicioIds: ["srv_dom"],
      fecha: "2026-12-05",
      inicio: "10:00",
      fin: "11:00",
      lugar: "Consultorio",
      valor: 80000,
      estado: "realizada",
      nota: ""
    }
  );
  estado.cobros.push({
    id: "cob_1",
    citaId: "cit_1",
    asignaciones: [
      { citaId: "cit_1", monto: 30000 },
      { citaId: "cit_2", monto: 30000 }
    ],
    fecha: "2026-12-05",
    monto: 70000,
    medio: "Efectivo",
    pagador: "Laura Pérez",
    nota: "",
    esDevolucion: false
  });
  assert.throws(() => validarEstadoPayload(estado), /Campo no soportado en cobros/);

  const finalInvalido = structuredClone(estado);
  finalInvalido.cobros = [];
  finalInvalido.citas[0].fin = "25:00";
  assert.throws(() => validarEstadoPayload(finalInvalido), /Hora final inválida/);

  const aporteInvalido = construirLimpioEstado("2026-12-05");
  aporteInvalido.apartados[0].entregas = [{
    id: "ent_1",
    fecha: "2026-12-05",
    monto: "25000"
  }];
  assert.throws(() => validarEstadoPayload(aporteInvalido), /importe entero seguro/);

  const categoriasDuplicadas = construirLimpioEstado("2026-12-05");
  categoriasDuplicadas.categoriasGastos.push(
    { id: "cat_1", nombre: "Arriendo", frecuencia: "Mensual", tipo: "Personal" },
    { id: "cat_2", nombre: " arriendo ", frecuencia: "Mensual", tipo: "Personal" }
  );
  assert.throws(() => validarEstadoPayload(categoriasDuplicadas), /mismo nombre/);
});

test("backend checks recurring appointment overlaps using each service duration", () => {
  const estado = construirLimpioEstado("2026-12-05");
  estado.servicios[0].duracionMin = 45;
  estado.pacientes.push({
    id: "pac_1",
    nombre: "Laura Pérez",
    telefono: "3001234567",
    pagador: "El mismo paciente",
    servicioIds: ["srv_dom"],
    direccion: "Consultorio",
    nota: "",
    activo: true
  });
  estado.seriesCitas.push({
    id: "series_1",
    fechaInicio: "2026-12-07",
    frecuenciaSemanas: 1,
    diasSemana: [1],
    fin: { tipo: "cantidad", cantidad: 2 }
  });
  estado.citas.push(
    {
      id: "cit_1",
      serieId: "series_1",
      pacienteId: "pac_1",
      servicioIds: ["srv_dom"],
      fecha: "2026-12-07",
      inicio: "09:00",
      fin: null,
      lugar: "Consultorio",
      valor: 80000,
      estado: "programada",
      nota: ""
    },
    {
      id: "cit_2",
      serieId: "series_1",
      pacienteId: "pac_1",
      servicioIds: ["srv_dom"],
      fecha: "2026-12-14",
      inicio: "09:00",
      fin: null,
      lugar: "Consultorio",
      valor: 80000,
      estado: "programada",
      nota: ""
    }
  );

  const citaLibreAlFinalDelIntervalo = structuredClone(estado);
  citaLibreAlFinalDelIntervalo.citas.push({
    id: "cit_3",
    pacienteId: "pac_1",
    servicioIds: ["srv_dom"],
    fecha: "2026-12-14",
    inicio: "09:45",
    fin: null,
    lugar: "Consultorio",
    valor: 80000,
    estado: "programada",
    nota: ""
  });
  assert.doesNotThrow(() => validarEstadoPayload(citaLibreAlFinalDelIntervalo));

  const citaEnConflicto = structuredClone(estado);
  citaEnConflicto.citas.push({
    id: "cit_3",
    pacienteId: "pac_1",
    servicioIds: ["srv_dom"],
    fecha: "2026-12-14",
    inicio: "09:30",
    fin: null,
    lugar: "Consultorio",
    valor: 80000,
    estado: "programada",
    nota: ""
  });
  assert.throws(() => validarEstadoPayload(citaEnConflicto), /Conflicto de horario el 2026-12-14/);
});

test("state validation rejects database-incompatible dates, invalid audit timestamps, and unlinked refunds", () => {
  const yearZero = construirLimpioEstado("2026-12-05");
  yearZero.meta.hoyISO = "0000-01-01";
  assert.throws(() => validarEstadoPayload(yearZero), /fecha actual.*no es válida/);

  const auditDate = construirLimpioEstado("2026-12-05");
  auditDate.auditoria.push({ id: "aud_1", fechaHora: "2026-02-30 09:15" });
  assert.throws(() => validarEstadoPayload(auditDate), /fecha de auditoría.*formato válido/);

  const auditTime = construirLimpioEstado("2026-12-05");
  auditTime.auditoria.push({ id: "aud_1", fechaHora: "2026-12-05 24:00" });
  assert.throws(() => validarEstadoPayload(auditTime), /fecha de auditoría.*formato válido/);

  const unlinkedRefund = construirLimpioEstado("2026-12-05");
  unlinkedRefund.cobros.push({
    id: "dev_1",
    fecha: "2026-12-05",
    monto: -500,
    medio: "Efectivo",
    pagador: "Cliente",
    nota: "Devolución",
    esDevolucion: true
  });
  assert.throws(() => validarEstadoPayload(unlinkedRefund), /requiere un cobro de origen válido/);

  const legacyLinkedRefund = construirLimpioEstado("2026-12-05");
  legacyLinkedRefund.cobros.push(
    {
      id: "cob_1",
      fecha: "2026-12-05",
      monto: 1000,
      medio: "Efectivo",
      pagador: "Cliente",
      nota: "",
      esDevolucion: false
    },
    {
      id: "dev_1",
      fecha: "2026-12-05",
      monto: -500,
      medio: "Efectivo",
      pagador: "Cliente",
      nota: "Devolución de cob_1",
      esDevolucion: true
    }
  );
  assert.doesNotThrow(() => validarEstadoPayload(legacyLinkedRefund));
});

test("state API rejects invalid types before changing persisted state", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const invalido = structuredClone(inicial.state);
    invalido.servicios[0].valor = "80000";
    const rechazo = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: invalido, expectedRevision: inicial.revision })
    });
    assert.equal(rechazo.status, 400);
    assert.match((await rechazo.json()).error, /valor positivo y seguro/);

    const trasRechazo = await (await fetch(`${aplicacion.url}/api/state`)).json();
    assert.equal(trasRechazo.revision, inicial.revision);
    assert.equal(trasRechazo.state.servicios[0].valor, 80000);

    const valido = structuredClone(trasRechazo.state);
    valido.servicios[0].valor = 85000;
    const aceptado = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: valido, expectedRevision: trasRechazo.revision })
    });
    assert.equal(aceptado.status, 200);
    const aceptadoDatos = await aceptado.json();
    assert.equal(aceptadoDatos.state.servicios[0].valor, 85000);

    const revisionAceptada = aceptadoDatos.revision;
    const casosInvalidos = [
      {
        message: "date year zero",
        actualizar: (state) => { state.meta.hoyISO = "0000-01-01"; },
        error: /fecha actual.*no es válida/
      },
      {
        message: "malformed audit timestamp",
        actualizar: (state) => { state.auditoria.push({ id: "aud_1", fechaHora: "2026-02-30 09:15" }); },
        error: /fecha de auditoría.*formato válido/
      },
      {
        message: "unlinked refund",
        actualizar: (state) => {
          state.cobros.push({
            id: "dev_1",
            fecha: "2026-12-05",
            monto: -500,
            medio: "Efectivo",
            pagador: "Cliente",
            nota: "Devolución",
            esDevolucion: true
          });
        },
        error: /requiere un cobro de origen válido/
      }
    ];
    for (const caso of casosInvalidos) {
      const estadoInvalido = structuredClone(aceptadoDatos.state);
      caso.actualizar(estadoInvalido);
      const respuesta = await fetch(`${aplicacion.url}/api/state`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: estadoInvalido, expectedRevision: revisionAceptada })
      });
      assert.equal(respuesta.status, 400, caso.message);
      assert.match((await respuesta.json()).error, caso.error);
      const estadoPersistido = await (await fetch(`${aplicacion.url}/api/state`)).json();
      assert.equal(estadoPersistido.revision, revisionAceptada, caso.message);
    }

    const devolucionLegada = structuredClone(aceptadoDatos.state);
    devolucionLegada.cobros.push(
      {
        id: "cob_legacy",
        fecha: "2026-12-05",
        monto: 1000,
        medio: "Efectivo",
        pagador: "Cliente",
        nota: "",
        esDevolucion: false
      },
      {
        id: "dev_legacy",
        fecha: "2026-12-05",
        monto: -500,
        medio: "Efectivo",
        pagador: "Cliente",
        nota: "Devolución de cob_legacy",
        esDevolucion: true
      }
    );
    const devolucionAceptada = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: devolucionLegada, expectedRevision: revisionAceptada })
    });
    assert.equal(devolucionAceptada.status, 200);
    const devolucionGuardada = await devolucionAceptada.json();
    assert.equal(
      devolucionGuardada.state.cobros.find((pago) => pago.id === "dev_legacy").cobroOrigenId,
      "cob_legacy"
    );
  } finally {
    await aplicacion.close();
  }
});

test("state API persists status and payment separately for repeated appointments", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const estado = structuredClone(inicial.state);
    estado.pacientes.push({
      id: "pac_series",
      nombre: "Laura Pérez",
      iniciales: "LP",
      telefono: "3001234567",
      pagador: "El mismo paciente",
      servicioIds: ["srv_dom"],
      direccion: "Consultorio",
      nota: "",
      activo: true
    });
    estado.seriesCitas.push({
      id: "serie_series",
      fechaInicio: "2026-12-07",
      frecuenciaSemanas: 1,
      diasSemana: [1],
      fin: { tipo: "cantidad", cantidad: 2 }
    });
    estado.citas.push(
      {
        id: "cit_series_1",
        serieId: "serie_series",
        pacienteId: "pac_series",
        servicioIds: ["srv_dom"],
        fecha: "2026-12-07",
        inicio: "09:00",
        fin: "10:00",
        lugar: "Consultorio",
        valor: 80000,
        estado: "confirmada",
        nota: ""
      },
      {
        id: "cit_series_2",
        serieId: "serie_series",
        pacienteId: "pac_series",
        servicioIds: ["srv_dom"],
        fecha: "2026-12-14",
        inicio: "09:00",
        fin: "10:00",
        lugar: "Consultorio",
        valor: 80000,
        estado: "programada",
        nota: ""
      }
    );
    estado.cobros.push({
      id: "cob_series_2",
      citaId: "cit_series_2",
      fecha: "2026-12-05",
      monto: 25000,
      medio: "Nequi",
      pagador: "Laura Pérez",
      nota: "Abono de la segunda cita",
      esDevolucion: false
    });

    const response = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(response.status, 200);
    const guardado = (await response.json()).state;
    assert.deepEqual(guardado.citas.map((cita) => cita.estado), ["confirmada", "programada"]);
    assert.equal(guardado.cobros.length, 1);
    assert.equal(guardado.cobros[0].citaId, "cit_series_2");
    assert.equal(guardado.cobros[0].medio, "Nequi");
  } finally {
    await aplicacion.close();
  }
});
