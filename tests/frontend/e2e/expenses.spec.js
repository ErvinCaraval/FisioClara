import { expect } from "./playwright-api.js";
import {
  prueba,
  navegarA,
  registrarGasto,
  leerRemotoEstado,
  esperarForRemotoEstado
} from "./support.js";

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
    note: "Pago mensual pendiente"
  });
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.otrosGastos.some((gasto) => gasto.nota === "Pago mensual pendiente")
  );
  const gasto = estado.otrosGastos.find((elemento) => elemento.nota === "Pago mensual pendiente");
  await pagina.locator(`[data-edit-otro-gasto="${gasto.id}"]`).click();
  await pagina.locator("#otroGastoEstadoPago").selectOption("pendiente");
  await expect(pagina.locator("#otroGastoObligacion")).toHaveCount(0);
  await pagina.locator("#btnGuardarOtroGasto").click();

  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.otrosGastos.some((elemento) => elemento.id === gasto.id && elemento.estadoPago === "pendiente")
  );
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
  await pagina.locator("#gastoProgramadoCategoria").selectOption({ label: nombreCategoria });
  await pagina.locator("#gastoProgramadoFrecuencia").selectOption({ label: "Diario" });
  await pagina.locator("#gastoProgramadoIntervalo").fill("1");
  await pagina.locator("#gastoProgramadoValor").fill("65000");
  await pagina.locator("#gastoProgramadoInicio").fill(hoy);
  await pagina.locator("#gastoProgramadoFin").fill(shiftFecha(hoy, 2));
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
