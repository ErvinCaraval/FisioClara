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

prueba("creates a variable recurring obligation, associates its payment and preserves edits", async ({
  page: pagina,
  request: solicitud
}) => {
  await abrirGastos(pagina);
  const { state: inicial } = await leerRemotoEstado(solicitud);
  const hoy = inicial.meta.hoyISO;
  const vencimientoDia = Number(hoy.slice(-2));

  await pagina.locator("#btnGestionarCategorias").click();
  await pagina.locator("#btnNuevaCategoriaGasto").click();
  await pagina.locator("#nombreCategoriaGasto").fill("Obligación QA");
  await pagina.locator("#frecuenciaCategoriaGasto").selectOption({ label: "Mensual" });
  await pagina.locator("#tipoCategoriaGasto").selectOption({ label: "Trabajo" });
  await pagina.locator("#descripcionRecurrenciaGasto").fill("Prueba de obligación mensual");
  await pagina.locator("#valorRecurrenciaGasto").fill("200000");
  await pagina.locator("#tipoImporteRecurrenciaGasto").selectOption("variable");
  await pagina.locator("#inicioRecurrenciaGasto").fill(hoy);
  await pagina.locator("#primeraOcurrenciaGasto").fill(hoy);
  await pagina.locator("#diaVencimientoGasto").fill(String(vencimientoDia));
  await pagina.locator("#btnGuardarCategoriaGasto").click();

  let estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.gastosRecurrentes.some((configuracion) => configuracion.categoria === "Obligación QA")
  );
  const categoria = estado.categoriasGastos.find((elemento) => elemento.nombre === "Obligación QA");
  const recurrente = estado.gastosRecurrentes.find((elemento) => elemento.categoria === categoria.nombre);
  expect(recurrente).toMatchObject({
    frecuencia: "Mensual",
    valor: 200000,
    tipoImporte: "variable",
    descripcion: "Prueba de obligación mensual",
    diaVencimiento: vencimientoDia
  });

  const metricasRespuesta = await solicitud.get(`/api/metrics?start=${hoy}&end=${hoy}`);
  const obligaciones = (await metricasRespuesta.json()).metrics.obligacionesProgramadas;
  const obligacion = obligaciones.find((elemento) => elemento.configId === recurrente.id);
  expect(obligacion).toBeTruthy();

  await pagina.locator("#modalBackdrop [data-close-modal]").click();
  await registrarGasto(pagina, { category: "Obligación QA · Trabajo", date: hoy, amount: 150000 });
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.otrosGastos.some((gasto) => gasto.categoria === "Obligación QA")
  );
  const gasto = estado.otrosGastos.find((elemento) => elemento.categoria === "Obligación QA");
  await pagina.locator(`[data-edit-otro-gasto="${gasto.id}"]`).click();
  await expect(pagina.locator("#otroGastoObligacion")).toBeVisible();
  await pagina.locator("#otroGastoObligacion").selectOption(obligacion.id);
  await pagina.locator("#btnGuardarOtroGasto").click();

  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.otrosGastos.some((gasto) => gasto.obligacionId === obligacion.id)
  );
  expect(estado.otrosGastos.find((elemento) => elemento.obligacionId === obligacion.id)).toMatchObject({
    valor: 150000,
    estadoPago: "pagado",
    frecuencia: "Mensual"
  });
  const actualizadoMetricas = await solicitud.get(`/api/metrics?start=${hoy}&end=${hoy}`);
  const actualizadoObligacion = (await actualizadoMetricas.json()).metrics.obligacionesProgramadas.find(
    (elemento) => elemento.id === obligacion.id
  );
  expect(actualizadoObligacion).toMatchObject({ montoReal: 150000, saldoPendiente: 50000, estado: "parcial" });

  await pagina.locator("#btnGestionarCategorias").click();
  await expect(pagina.locator(`[data-delete-categoria-gasto="${categoria.id}"]`)).toBeEnabled();
  await expect(pagina.locator(".category-card")).toContainText("Los gastos registrados se conservarán");
  await expect(pagina.locator(".category-card")).toContainText("La recurrencia se finalizará desde hoy");
  await pagina.locator(`[data-edit-categoria-gasto="${categoria.id}"]`).click();
  await pagina.locator("#valorRecurrenciaGasto").fill("250000");
  await pagina.locator("#btnGuardarCategoriaGasto").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.gastosRecurrentes.some(
      (configuracion) => configuracion.id === recurrente.id && configuracion.valor === 250000 && configuracion.historial.length > 0
    )
  );
  expect(estado.gastosRecurrentes.find((elemento) => elemento.id === recurrente.id).historial[0].valorAnterior).toBe(200000);

  const eliminarCategoria = pagina.locator(`[data-delete-categoria-gasto="${categoria.id}"]`);
  await expect(eliminarCategoria).toBeEnabled();
  await expect(pagina.locator(".category-card")).toContainText("Los gastos registrados se conservarán");
  await eliminarCategoria.click();
  await expect(eliminarCategoria).toContainText("Confirmar eliminación");
  await eliminarCategoria.click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    !remoto.categoriasGastos.some((elemento) => elemento.id === categoria.id) &&
    remoto.gastosRecurrentes.some(
      (configuracion) => configuracion.id === recurrente.id && configuracion.estado === "finalizada"
    ) &&
    remoto.otrosGastos.some(
      (elemento) => elemento.id === gasto.id && elemento.categoria === categoria.nombre
    )
  );
  expect(estado.gastosRecurrentes.find((elemento) => elemento.id === recurrente.id).historial).toHaveLength(2);
  await expect(pagina.locator(".category-empty-state")).toContainText("Aún no tienes categorías");
  await pagina.locator("#modalBackdrop [data-close-modal]").click();

  await pagina.locator(`[data-edit-otro-gasto="${gasto.id}"]`).click();
  const gastoCategoria = pagina.locator("#otroGastoCategoria");
  await expect(gastoCategoria).toHaveValue(categoria.nombre);
  await expect(gastoCategoria.locator("option:checked")).toContainText("Categoría eliminada (histórica)");
  await pagina.locator("#modalBackdrop [data-close-modal]").click();
});
