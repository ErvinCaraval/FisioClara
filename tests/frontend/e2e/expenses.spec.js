import { expect } from "./playwright-api.js";
import {
  prueba,
  navegarA,
  registrarGasto,
  leerRemotoEstado,
  esperarForRemotoEstado
} from "./support.js";
import { resolverPeriodoRango } from "../../../frontend/src/core/periods.js";
import { formatearCOP } from "../../../frontend/src/core/formatters.js";
import { generarFechasGastoEnRango } from "../../../shared/expense-scheduling.js";

function shiftFecha(fechaISO, dias) {
  const fecha = new Date(`${fechaISO}T12:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

async function abrirGastos(pagina) {
  await navegarA(pagina, "dinero");
  await pagina.locator('[data-din-tab="gastos"]').click();
}

async function crearGastoCategoria(pagina, { name: nombre, frequency: frecuencia, type: tipo }) {
  await pagina.locator("#btnGestionarCategorias").click();
  await pagina.locator("#btnNuevaCategoriaGasto").click();
  await pagina.locator("#nombreCategoriaGasto").fill(nombre);
  await pagina.locator("#frecuenciaCategoriaGasto").selectOption({ label: frecuencia });
  await pagina.locator("#tipoCategoriaGasto").selectOption({ label: tipo });
  await pagina.locator("#btnGuardarCategoriaGasto").click();
  await pagina.locator("#modalBackdrop [data-close-modal]").click();
}

prueba("records, filters, edits and deletes expenses by occurrence and payment date", async ({ page: pagina, request: solicitud }) => {
  await abrirGastos(pagina);
  await expect(pagina.locator("#btnAddTransporteRapido")).toHaveCount(0);
  await crearGastoCategoria(pagina, {
    name: "Emergencia del hogar",
    frequency: "Ocasional",
    type: "Personal"
  });
  const inicial = await leerRemotoEstado(solicitud);
  expect(inicial.state).not.toHaveProperty("gastos");
  const hoy = inicial.state.meta.hoyISO;
  const ocurrenciaFecha = shiftFecha(hoy, -1);

  await registrarGasto(pagina, {
    category: "Emergencia del hogar · Personal",
    date: ocurrenciaFecha,
    amount: 75000,
    note: "Reparación de prueba"
  });
  let estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.otrosGastos.some((gasto) => gasto.nota === "Reparación de prueba")
  );
  const gasto = estado.otrosGastos.find((elemento) => elemento.nota === "Reparación de prueba");
  await pagina.locator(`[data-edit-otro-gasto="${gasto.id}"]`).click();
  await pagina.locator("#otroGastoEstadoPago").selectOption("pagado");
  await pagina.locator("#otroGastoFechaPago").fill(hoy);
  await pagina.locator("#btnGuardarOtroGasto").click();

  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.otrosGastos.some((elemento) => elemento.id === gasto.id && elemento.fechaPago === hoy)
  );
  const actualizadoGasto = estado.otrosGastos.find((elemento) => elemento.id === gasto.id);
  expect(actualizadoGasto).toMatchObject({
    fechaOcurrencia: ocurrenciaFecha,
    fechaPago: hoy,
    estadoPago: "pagado",
    valor: 75000
  });

  const pagadoPorOcurrencia = await solicitud.get(
    `/api/metrics?start=${ocurrenciaFecha}&end=${ocurrenciaFecha}&basis=pago`
  );
  expect((await pagadoPorOcurrencia.json()).metrics.totalGastos).toBe(0);
  const occurredPorOcurrencia = await solicitud.get(
    `/api/metrics?start=${ocurrenciaFecha}&end=${ocurrenciaFecha}&basis=ocurrencia`
  );
  expect((await occurredPorOcurrencia.json()).metrics.totalGastos).toBe(75000);
  const pagadoPorPagoFecha = await solicitud.get(`/api/metrics?start=${hoy}&end=${hoy}&basis=pago`);
  expect((await pagadoPorPagoFecha.json()).metrics.totalGastos).toBe(75000);

  await pagina.locator(`[data-otro-gasto-frecuencia="Mensual"]`).click();
  await expect(pagina.locator(`[data-edit-otro-gasto="${gasto.id}"]`)).toHaveCount(0);
  await pagina.locator(`[data-otro-gasto-frecuencia="Ocasional"]`).click();
  await pagina.locator(`[data-edit-otro-gasto="${gasto.id}"]`).click();
  await pagina.locator("#otroGastoEstadoPago").selectOption("pendiente");
  await expect(pagina.locator("#otroGastoFechaPago")).toBeDisabled();
  await pagina.locator("#otroGastoFecha").fill(hoy);
  await pagina.locator("#btnGuardarOtroGasto").click();

  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.otrosGastos.some((elemento) => elemento.id === gasto.id && elemento.estadoPago === "pendiente")
  );
  expect(estado.otrosGastos.find((elemento) => elemento.id === gasto.id).fechaPago ?? null).toBeNull();
  const pendienteMetricas = await solicitud.get(`/api/metrics?start=${hoy}&end=${hoy}&basis=pago`);
  expect((await pendienteMetricas.json()).metrics.totalGastos).toBe(0);

  await pagina.locator(`[data-edit-otro-gasto="${gasto.id}"]`).click();
  await pagina.locator("#otroGastoEstadoPago").selectOption("pagado");
  await pagina.locator("#otroGastoFechaPago").fill(hoy);
  await pagina.locator("#btnGuardarOtroGasto").click();
  await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.otrosGastos.some((elemento) => elemento.id === gasto.id && elemento.estadoPago === "pagado")
  );

  await pagina.locator(`[data-edit-otro-gasto="${gasto.id}"]`).click();
  await pagina.locator("#btnEliminarOtroGasto").click();
  await pagina.locator("#btnEliminarOtroGasto").click();
  await expect.poll(async () => {
    const remoto = await leerRemotoEstado(solicitud);
    return remoto.state.otrosGastos.some((elemento) => elemento.id === gasto.id);
  }).toBe(false);
});

prueba("keeps ordinary pending expenses separate from recurring schedules", async ({
  page: pagina,
  request: solicitud
}) => {
  await abrirGastos(pagina);
  const { state: inicial } = await leerRemotoEstado(solicitud);
  const hoy = inicial.meta.hoyISO;

  await pagina.locator("#btnGestionarCategorias").click();
  await pagina.locator("#btnNuevaCategoriaGasto").click();
  await pagina.locator("#nombreCategoriaGasto").fill("Gasto mensual QA");
  await pagina.locator("#frecuenciaCategoriaGasto").selectOption({ label: "Mensual" });
  await pagina.locator("#tipoCategoriaGasto").selectOption({ label: "Trabajo" });
  await expect(pagina.locator("#descripcionRecurrenciaGasto")).toHaveCount(0);
  await expect(pagina.locator("#valorRecurrenciaGasto")).toHaveCount(0);
  await pagina.locator("#btnGuardarCategoriaGasto").click();

  let estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.categoriasGastos.some((categoria) => categoria.nombre === "Gasto mensual QA")
  );
  await pagina.locator("#modalBackdrop [data-close-modal]").click();
  await registrarGasto(pagina, {
    category: "Gasto mensual QA · Trabajo",
    date: hoy,
    amount: 200000,
    note: "Pago mensual pendiente",
    paymentStatus: "pendiente"
  });
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.otrosGastos.some((gasto) => gasto.nota === "Pago mensual pendiente")
  );
  const gasto = estado.otrosGastos.find((elemento) => elemento.nota === "Pago mensual pendiente");
  expect(estado.otrosGastos.find((elemento) => elemento.id === gasto.id)).toMatchObject({
    valor: 200000,
    estadoPago: "pendiente",
    frecuencia: "Mensual"
  });
  expect(estado.gastosRecurrentes).toEqual([]);
  expect(estado.otrosGastos.find((elemento) => elemento.id === gasto.id)).not.toHaveProperty("obligacionId");
  await expect(pagina.locator(".expense-obligations")).toHaveCount(0);
  await expect(pagina.locator(".money-section")).not.toContainText("Obligaciones proyectadas");
  const metricas = await solicitud.get(`/api/metrics?start=${hoy}&end=${hoy}`);
  expect((await metricas.json()).metrics.totalGastosPendientes).toBe(200000);
});

prueba("defaults to the remaining period and confirms every daily expense occurrence", async ({
  page: pagina,
  request: solicitud
}) => {
  await abrirGastos(pagina);
  await crearGastoCategoria(pagina, {
    name: "Compra diaria QA",
    frequency: "Diario",
    type: "Personal"
  });
  const { state } = await leerRemotoEstado(solicitud);
  const hoy = state.meta.hoyISO;
  const rangoPeriodo = resolverPeriodoRango(
    state.config.selectorGlobal,
    state.config.selectorGlobal.fechaReferencia || hoy
  );
  const fechasEsperadas = generarFechasGastoEnRango({
    inicio: hoy,
    fin: rangoPeriodo.end,
    frecuencia: "Diario"
  });
  expect(fechasEsperadas).not.toBeNull();

  const periodoSeleccionado = await pagina.locator(".period-navigation-label").innerText();
  await pagina.locator("#btnAddOtroGasto").click();
  await expect(pagina.locator(".period-assignment")).toBeVisible();
  await expect(pagina.locator(".period-assignment")).toContainText(periodoSeleccionado);
  await expect(pagina.locator(".period-assignment")).toContainText("No necesitas cerrar el anterior");
  await pagina.locator("#registroGastoCategoria").selectOption({
    label: "Compra diaria QA · Personal"
  });
  await expect(pagina.locator("#registroGastoDesde")).toHaveValue(hoy);
  await expect(pagina.locator("#registroGastoHasta")).toHaveValue(rangoPeriodo.end);
  await expect(pagina.locator("#registroGastoEstadoPago")).toHaveValue(
    rangoPeriodo.end > hoy ? "pendiente" : "pagado"
  );
  await pagina.locator("#registroGastoValor").fill("1000");
  await pagina.locator("#registroGastoFrecuencia").selectOption("Ocasional");
  await expect(pagina.locator("#registroGastoHasta")).toBeDisabled();
  await expect(pagina.locator("#registroGastoHasta")).toHaveValue(hoy);
  await expect(pagina.locator("#registroGastoRango")).toContainText("1 gasto");
  await pagina.locator("#registroGastoFrecuencia").selectOption("Diario");
  await expect(pagina.locator("#registroGastoHasta")).toBeEnabled();
  await expect(pagina.locator("#registroGastoHasta")).toHaveValue(rangoPeriodo.end);
  await expect(pagina.locator("#registroGastoRango")).toContainText(
    `${fechasEsperadas.length} ${fechasEsperadas.length === 1 ? "gasto" : "gastos"}`
  );
  await expect(pagina.locator("#registroGastoRango")).toContainText(
    `total ${formatearCOP(1000 * fechasEsperadas.length)}`
  );
  await pagina.locator("#registroGastoNota").fill("Serie confirmada QA");
  await pagina.locator("#btnRegistrarCategoria").click();
  if (fechasEsperadas.length > 1) {
    await expect(pagina.locator("#btnConfirmAccept")).toBeVisible();
    await expect(pagina.locator("#modalBackdrop")).toContainText(
      `Se crearán ${fechasEsperadas.length} gastos`
    );
    await pagina.locator("#btnConfirmAccept").click();
  }

  const guardado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.otrosGastos.filter((gasto) => gasto.nota === "Serie confirmada QA").length === fechasEsperadas.length
  );
  const gastos = guardado.otrosGastos.filter((gasto) => gasto.nota === "Serie confirmada QA");
  const periodoPersistido = guardado.periodosFinancieros.find(
    (periodo) => periodo.inicio === rangoPeriodo.start && periodo.fin === rangoPeriodo.end
  );
  const estadoPagoEsperado = rangoPeriodo.end > hoy ? "pendiente" : "pagado";
  expect(periodoPersistido).toBeDefined();
  expect(gastos.map((gasto) => gasto.fechaOcurrencia).sort()).toEqual(fechasEsperadas);
  expect(gastos.every((gasto) =>
    gasto.periodoId === periodoPersistido.id &&
    gasto.frecuencia === "Diario" &&
    gasto.valor === 1000 &&
    gasto.estadoPago === estadoPagoEsperado &&
    (estadoPagoEsperado === "pendiente" ? !gasto.fechaPago : gasto.fechaPago === hoy)
  )).toBe(true);

  const respuestaMetricas = await solicitud.get(
    `/api/metrics?start=${rangoPeriodo.start}&end=${rangoPeriodo.end}&basis=ocurrencia`
  );
  expect(respuestaMetricas.ok()).toBeTruthy();
  const { metrics } = await respuestaMetricas.json();
  expect(metrics.totalGastos).toBe(estadoPagoEsperado === "pagado" ? 1000 * fechasEsperadas.length : 0);
  expect(metrics.totalGastosPendientes).toBe(
    estadoPagoEsperado === "pendiente" ? 1000 * fechasEsperadas.length : 0
  );
});

prueba("schedules recurring expenses and creates only the occurrence due today", async ({
  page: pagina,
  request: solicitud
}) => {
  await abrirGastos(pagina);
  const { state: inicial } = await leerRemotoEstado(solicitud);
  const hoy = inicial.meta.hoyISO;
  const nombreCategoria = "Servicios programados QA";

  await crearGastoCategoria(pagina, {
    name: nombreCategoria,
    frequency: "Mensual",
    type: "Trabajo"
  });
  await pagina.locator("#btnProgramarGasto").click();
  await pagina.locator("#gastoProgramadoNombre").fill("Internet del consultorio");
  await pagina.locator("#gastoProgramadoCategoria").selectOption({ label: `${nombreCategoria} · Trabajo` });
  await pagina.locator("#gastoProgramadoFrecuencia").selectOption({ label: "Diario" });
  await pagina.locator("#gastoProgramadoIntervalo").fill("1");
  await pagina.locator("#gastoProgramadoValor").fill("65000");
  await pagina.locator("#gastoProgramadoInicio").fill(hoy);
  await pagina.locator("#gastoProgramadoFin").fill(shiftFecha(hoy, 2));
  await expect(pagina.locator("#gastoProgramadoVistaPrevia")).toContainText("3 fechas");
  await expect(pagina.locator("#gastoProgramadoVistaPrevia")).toContainText(
    `total ${formatearCOP(195000)}`
  );
  await pagina.locator("#gastoProgramadoDescripcion").fill("Servicio de internet");
  await pagina.locator("#btnGuardarGastoProgramado").click();

  const estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.gastosRecurrentes.some((gasto) => gasto.nombre === "Internet del consultorio") &&
    remoto.otrosGastos.some((gasto) => gasto.recurrenteId)
  );
  const programacion = estado.gastosRecurrentes.find(
    (gasto) => gasto.nombre === "Internet del consultorio"
  );
  const generados = estado.otrosGastos.filter((gasto) => gasto.recurrenteId === programacion.id);

  expect(programacion).toMatchObject({
    categoria: nombreCategoria,
    frecuencia: "Diario",
    intervalo: 1,
    fechaInicio: hoy,
    fechaFin: shiftFecha(hoy, 2),
    estado: "activa"
  });
  expect(generados).toHaveLength(1);
  expect(generados[0]).toMatchObject({
    fechaProgramada: hoy,
    estadoPago: "pendiente",
    valor: 65000
  });
  await expect(pagina.locator(".expense-schedules")).toContainText("Internet del consultorio");
  await expect(pagina.locator(".expense-schedule-row")).toContainText("1 gasto generado");
  await expect(pagina.locator(`[data-edit-otro-gasto="${generados[0].id}"]`)).toBeVisible();

  const metricas = await solicitud.get(`/api/metrics?start=${hoy}&end=${hoy}`);
  const metricasJson = await metricas.json();
  expect(metricasJson.metrics.totalGastos).toBe(0);
  expect(metricasJson.metrics.totalGastosPendientes).toBe(65000);

  await pagina.locator(`[data-edit-otro-gasto="${generados[0].id}"]`).click();
  await pagina.locator("#btnEliminarOtroGasto").click();
  await pagina.locator("#btnEliminarOtroGasto").click();
  const omitido = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.gastosRecurrentes.some((elemento) =>
      elemento.id === programacion.id &&
      elemento.ocurrencias.some((ocurrencia) => ocurrencia.fecha === hoy && ocurrencia.omitida)
    )
  );
  expect(omitido.otrosGastos.some((gasto) => gasto.id === generados[0].id)).toBe(false);
  expect((await leerRemotoEstado(solicitud)).state.otrosGastos).toHaveLength(0);
});
