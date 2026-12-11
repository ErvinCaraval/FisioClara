import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { construirLimpioEstado } from "../../database/src/postgres.js";
import { inicioServidor } from "../../backend/src/server.js";
import { correoGooglePermitido } from "../../backend/src/auth/google.js";
import { validarEstadoPayload } from "../../backend/src/validation.js";

function pruebaServidorOpciones(overrides = {}) {
  return {
    port: 0,
    host: "127.0.0.1",
    schema: `test_${randomUUID().replaceAll("-", "")}`,
    dropSchemaOnClose: true,
    authRequired: false,
    ...overrides
  };
}

test("backend API persists state in PostgreSQL, validates business rules, and enforces revision checks", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());

  try {
    const saludRes = await fetch(`${aplicacion.url}/api/health`);
    assert.equal(saludRes.status, 200);
    const salud = await saludRes.json();
    assert.equal(salud.ok, true);
    assert.equal(salud.storage, "postgresql");

    const inicialRes = await fetch(`${aplicacion.url}/api/state`);
    assert.equal(inicialRes.status, 200);
    const inicial = await inicialRes.json();
    assert.equal(inicial.revision, 1);
    assert.equal(inicial.isEmpty, true);
    assert.deepEqual(inicial.state.categoriasGastos, []);

    // Guardar paciente, cita, cobro y gasto categorizado
    const siguienteEstado = structuredClone(inicial.state);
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
      nota: "Reparación"
    });
    siguienteEstado.gastosRecurrentes.push({
      id: "rec_eps",
      nombre: "EPS",
      descripcion: "Aporte de salud variable",
      categoria: "Salud",
      frecuencia: "Mensual",
      valor: 500000,
      tipoImporte: "variable",
      fechaInicio: "2026-12-31",
      primeraOcurrencia: "2026-12-31",
      estado: "activa",
      historial: [{
        fechaEfectiva: "2026-02-01",
        fechaInicioAnterior: "2026-01-01",
        primeraOcurrenciaAnterior: "2026-01-01",
        fechaFinAnterior: "2026-01-31",
        nombreAnterior: "EPS anterior",
        categoriaAnterior: "Salud",
        descripcionAnterior: "",
        valorAnterior: 450000,
        frecuenciaAnterior: "Mensual",
        estadoAnterior: "suspendida",
        diaVencimientoAnterior: 31,
        tipoImporteAnterior: "fijo"
      }]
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
    assert.equal(guardado.state.gastosRecurrentes[0].tipoImporte, "variable");
    assert.equal(guardado.state.gastosRecurrentes[0].descripcion, "Aporte de salud variable");
    assert.equal(guardado.state.gastosRecurrentes[0].primeraOcurrencia, "2026-12-31");
    assert.deepEqual(guardado.state.gastosRecurrentes[0].historial, siguienteEstado.gastosRecurrentes[0].historial);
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
    assert.equal(metricas.diezmoMonto, 0);
    assert.equal(metricas.saldoDisponible, 75000);
    assert.equal(metricas.saldoEstimado, 67500);
    assert.equal(metricas.apartadosDetalle[0].baseMonto, 67500);
    assert.equal(metricas.apartadosDetalle[0].debia, 6750);
    assert.equal(metricas.ingresosProyectados, 80000);
    assert.equal(metricas.gastosProyectados, 505000);
    assert.equal(metricas.resultadoProyectado, -425000);

    const mensualMetricasRes = await fetch(`${aplicacion.url}/api/metrics?start=2026-12-01&end=2026-12-31&period=1m`);
    assert.equal(mensualMetricasRes.status, 200);
    const mensualMetricas = (await mensualMetricasRes.json()).metrics;
    assert.equal(mensualMetricas.activeFrequency, "Mensual");
    assert.equal(mensualMetricas.totalGastos, 5000);
    assert.equal(mensualMetricas.totalObligaciones, 500000);
    assert.equal(mensualMetricas.diezmoProvisional, 7500);
    assert.equal(mensualMetricas.saldoDisponible, 75000);
    assert.equal(mensualMetricas.saldoEstimado, 67500);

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
      csrfToken: null
    });

    const estadoRes = await fetch(`${aplicacion.url}/api/state`);
    assert.equal(estadoRes.status, 401);
    assert.match((await estadoRes.json()).error, /Google/);

    const iniciarRes = await fetch(`${aplicacion.url}/api/auth/google`);
    assert.equal(iniciarRes.status, 503);

    const tokenNoAutorizado = "sesion-no-autorizada-" + "x".repeat(40);
    const tokenHashNoAutorizado = createHash("sha256").update(tokenNoAutorizado).digest("hex");
    await aplicacion.db.createAuthSession({
      tokenHash: tokenHashNoAutorizado,
      csrfToken: "csrf-no-autorizado",
      email: "otra@example.com",
      name: "Otra cuenta",
      expiresAt: new Date(Date.now() + 60_000)
    });
    const sesionNoAutorizada = await fetch(`${aplicacion.url}/api/auth/session`, {
      headers: { Cookie: `fisioclara-session=${tokenNoAutorizado}` }
    });
    assert.equal((await sesionNoAutorizada.json()).authenticated, false);
    assert.equal(await aplicacion.db.getAuthSession(tokenHashNoAutorizado), null);

    const tokenSesion = "sesion-de-prueba-" + "x".repeat(40);
    const tokenHash = createHash("sha256").update(tokenSesion).digest("hex");
    const csrfToken = "token-csrf-de-prueba";
    await aplicacion.db.createAuthSession({
      tokenHash,
      csrfToken,
      email: "titular@example.com",
      name: "Titular",
      expiresAt: new Date(Date.now() + 60_000)
    });

    const cookie = `fisioclara-session=${tokenSesion}`;
    const sesionAutenticada = await fetch(`${aplicacion.url}/api/auth/session`, {
      headers: { Cookie: cookie }
    });
    const sesion = await sesionAutenticada.json();
    assert.equal(sesion.authenticated, true);
    assert.equal(sesion.email, "titular@example.com");
    assert.equal(sesion.csrfToken, csrfToken);

    const estadoAutenticado = await fetch(`${aplicacion.url}/api/state`, {
      headers: { Cookie: cookie }
    });
    assert.equal(estadoAutenticado.status, 200);

    const escrituraSinCsrf = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: "{}"
    });
    assert.equal(escrituraSinCsrf.status, 403);

    const logoutSinCsrf = await fetch(`${aplicacion.url}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: cookie }
    });
    assert.equal(logoutSinCsrf.status, 403);

    const logout = await fetch(`${aplicacion.url}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: cookie, "X-CSRF-Token": csrfToken }
    });
    assert.equal(logout.status, 204);
    const estadoTrasLogout = await fetch(`${aplicacion.url}/api/state`, {
      headers: { Cookie: cookie }
    });
    assert.equal(estadoTrasLogout.status, 401);
  } finally {
    await aplicacion.close();
  }
});

test("Google login uses one-time state, PKCE, and only identity scopes", async () => {
  const correosAutorizados = "titular@example.com, otra@example.com";
  assert.equal(correoGooglePermitido("OTRA@example.com", correosAutorizados), true);
  assert.equal(correoGooglePermitido("no-autorizada@example.com", correosAutorizados), false);

  const aplicacion = await inicioServidor(pruebaServidorOpciones({
    authRequired: true,
    googleClientId: "test-client-id.apps.googleusercontent.com",
    googleClientSecret: "test-client-secret",
    googleRedirectUri: "http://localhost:4175/api/auth/google/callback",
    allowedGoogleEmail: correosAutorizados
  }));

  try {
    const sesion = await fetch(`${aplicacion.url}/api/auth/session`);
    assert.equal((await sesion.json()).configured, true);

    const respuesta = await fetch(`${aplicacion.url}/api/auth/google`, { redirect: "manual" });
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
    assert.match(stateCookie, new RegExp(`^fisioclara-oauth-state=${estado}$`));

    const callbackSinCookie = await fetch(
      `${aplicacion.url}/api/auth/google/callback?state=${encodeURIComponent(estado)}&error=access_denied`,
      { redirect: "manual" }
    );
    assert.equal(callbackSinCookie.status, 303);
    assert.match(callbackSinCookie.headers.get("location"), /auth=error/);

    const nuevoLogin = await fetch(`${aplicacion.url}/api/auth/google`, { redirect: "manual" });
    const nuevoDestino = new URL(nuevoLogin.headers.get("location"));
    const nuevoEstado = nuevoDestino.searchParams.get("state");
    const nuevaCookie = nuevoLogin.headers.get("set-cookie").split(";")[0];
    const callbackCancelado = await fetch(
      `${aplicacion.url}/api/auth/google/callback?state=${encodeURIComponent(nuevoEstado)}&error=access_denied`,
      { headers: { Cookie: nuevaCookie }, redirect: "manual" }
    );
    assert.equal(callbackCancelado.status, 303);
    assert.match(callbackCancelado.headers.get("location"), /auth=cancelled/);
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
      citaId: null,
      asignaciones: [{ citaId: "history_appointment", monto: 80000 }],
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
    assert.equal(finalEstado.cobros[0].citaId, null);
    assert.equal(finalEstado.cobros[0].asignaciones[0].citaId, "history_appointment");
    assert.equal(finalEstado.cobros[0].asignaciones[0].monto, 80000);
  } finally {
    await aplicacion.close();
  }
});

test("PostgreSQL stores obligation payments as recurring expense and occurrence date", async () => {
  const aplicacion = await inicioServidor(pruebaServidorOpciones());
  try {
    const inicial = await (await fetch(`${aplicacion.url}/api/state`)).json();
    const estado = structuredClone(inicial.state);
    estado.gastosRecurrentes.push({
      id: "rec_obligation_test",
      nombre: "Arriendo",
      categoria: "Hogar",
      frecuencia: "Mensual",
      valor: 100000,
      fechaInicio: "2026-01-01",
      primeraOcurrencia: "2026-01-01",
      estado: "activa"
    });
    estado.otrosGastos.push({
      id: "expense_obligation_test",
      frecuencia: "Mensual",
      categoria: "Hogar",
      tipo: "Personal",
      fecha: "2026-03-01",
      fechaOcurrencia: "2026-03-01",
      fechaPago: "2026-03-01",
      estadoPago: "pagado",
      valor: 100000,
      obligacionId: "obg_rec_obligation_test_2026-03-01",
      nota: ""
    });

    const respuesta = await fetch(`${aplicacion.url}/api/state`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: estado, expectedRevision: inicial.revision })
    });
    assert.equal(respuesta.status, 200);
    const guardado = await respuesta.json();
    assert.equal(guardado.state.otrosGastos[0].obligacionId, "obg_rec_obligation_test_2026-03-01");
  } finally {
    await aplicacion.close();
  }
});

test("backend enforces access key when configured and serves frontend assets safely", async () => {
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

    const htmlRes = await fetch(`${aplicacion.url}/`);
    assert.equal(htmlRes.status, 200);
    assert.match(await htmlRes.text(), /FisioClara/);

    const recorrido = await fetch(`${aplicacion.url}/../backend/src/server.js`);
    assert.ok(recorrido.status === 403 || recorrido.status === 404);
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
    assert.equal(noAdmitidoMetodo.status, 405);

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
    assert.equal((await segundo.json()).added, 0);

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

  const obligaciones = construirLimpioEstado("2026-12-05");
  obligaciones.obligaciones.push({ nombre: "No modelada" });
  assert.throws(() => validarEstadoPayload(obligaciones), /obligaciones se calculan/);

  const vinculadoGasto = construirLimpioEstado("2026-12-05");
  vinculadoGasto.gastosRecurrentes.push({
    id: "rec_test",
    nombre: "Servicio",
    frecuencia: "Mensual",
    fechaInicio: "2026-01-01",
    valor: 1000
  });
  vinculadoGasto.otrosGastos.push({
    id: "expense_test",
    fecha: "2026-03-01",
    valor: 1000,
    obligacionId: "obg_rec_test_2026-03-01"
  });
  assert.doesNotThrow(() => validarEstadoPayload(vinculadoGasto));
  vinculadoGasto.otrosGastos[0].obligacionId = "obg_missing_2026-03-01";
  assert.throws(() => validarEstadoPayload(vinculadoGasto), /gasto recurrente existente/);
});
