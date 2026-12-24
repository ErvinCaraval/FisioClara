import { expect } from "./playwright-api.js";
import {
  prueba,
  crearCita,
  crearPersona,
  esperarForRemotoEstado,
  leerRemotoEstado,
  navegarA,
  registrarGasto
} from "./support.js";
import {
  createFinancialPeriodId,
  agregarDiasISO,
  agregarMesesClamped,
  formatearRangoEtiqueta,
  resolverPeriodoRango
} from "../../../frontend/src/core/periods.js";

prueba("no cierra períodos vacíos ni con solo aportes; acepta ingresos o gastos", async ({
  page: pagina,
  request: solicitud
}) => {
  await navegarA(pagina, "hoy");
  await pagina.locator('[data-hoy-per="1d"]').click();
  await navegarA(pagina, "dinero");
  await pagina.locator('[data-din-tab="proyecciones"]').click();
  const botonCierre = pagina.locator("[data-close-financial-period]");
  await expect(botonCierre).toBeDisabled();
  await expect(botonCierre).toContainText("Sin ingresos ni gastos");

  const inicial = await leerRemotoEstado(solicitud);
  const rango = resolverPeriodoRango(
    inicial.state.config.selectorGlobal,
    inicial.state.meta.hoyISO
  );
  const periodoId = createFinancialPeriodId(rango.start, rango.end);
  const estado = structuredClone(inicial.state);
  estado.periodosFinancieros.push({
    id: periodoId,
    opcion: inicial.state.config.selectorGlobal.opcion,
    etiqueta: "Período vacío E2E",
    inicio: rango.start,
    fin: rango.end,
    estado: "cerrado",
    cerradoEn: new Date().toISOString()
  });
  const respuesta = await solicitud.put("/api/state", {
    data: { state: estado, expectedRevision: inicial.revision }
  });
  expect(respuesta.status()).toBe(409);
  expect((await respuesta.json()).error).toContain("ingreso o un gasto");
  await expect(botonCierre).toBeDisabled();

  estado.apartados[0].entregas.push({
    id: "aporte_periodo_solo_aporte",
    fecha: rango.start,
    monto: 10000,
    periodoId,
    nombreRegla: estado.apartados[0].nombre
  });
  const respuestaSoloAportes = await solicitud.put("/api/state", {
    data: { state: estado, expectedRevision: inicial.revision }
  });
  expect(respuestaSoloAportes.status()).toBe(409);
  expect((await respuestaSoloAportes.json()).error).toContain("ingreso o un gasto");

  estado.cobros.push({
    id: "ingreso_periodo_con_aporte",
    fecha: rango.start,
    monto: 25000,
    medio: "Efectivo",
    pagador: "Cliente",
    nota: "",
    esDevolucion: false,
    periodoId
  });
  const respuestaConIngreso = await solicitud.put("/api/state", {
    data: { state: estado, expectedRevision: inicial.revision }
  });
  expect(respuestaConIngreso.status()).toBe(200);
});

prueba("no permite cerrar un período futuro desde la interfaz ni desde el API", async ({
  page: pagina,
  request: solicitud
}) => {
  await navegarA(pagina, "dinero");
  await pagina.locator('[data-din-tab="proyecciones"]').click();
  const botonCierre = pagina.locator("[data-close-financial-period]");
  await expect(botonCierre).toBeDisabled();
  await expect(botonCierre).toContainText("Podrás cerrarlo cuando finalice");

  const inicial = await leerRemotoEstado(solicitud);
  const manana = agregarDiasISO(inicial.state.meta.hoyISO, 1);
  const estado = structuredClone(inicial.state);
  estado.periodosFinancieros.push({
    id: createFinancialPeriodId(manana, manana),
    opcion: "1d",
    etiqueta: "Período futuro E2E",
    inicio: manana,
    fin: manana,
    estado: "cerrado",
    cerradoEn: new Date().toISOString()
  });
  const respuesta = await solicitud.put("/api/state", {
    data: { state: estado, expectedRevision: inicial.revision }
  });

  expect(respuesta.status()).toBe(409);
  expect((await respuesta.json()).error).toContain("antes de que termine");
});

async function marcarCitaYRegistrarCobro(pagina, solicitud, citaId, fecha, monto) {
  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="citas"]').click();
  await pagina.locator(`[data-agenda-complete="${citaId}"]`).click();
  await esperarForRemotoEstado(solicitud, (estado) =>
    estado.citas.some((cita) => cita.id === citaId && cita.estado === "realizada")
  );
  await pagina.locator(`[data-agenda-collect="${citaId}"]`).click();
  await pagina.locator("#cobFecha").fill(fecha);
  await pagina.locator("#cobMonto").fill(String(monto));
  await pagina.locator("#btnGuardarCobro").click();
  return esperarForRemotoEstado(solicitud, (estado) =>
    estado.cobros.some((cobro) => cobro.citaId === citaId && cobro.monto === monto)
  );
}

function primerDiaTrimestre(fechaISO) {
  const [anio, mes] = fechaISO.split("-").map(Number);
  const mesInicial = Math.floor((mes - 1) / 3) * 3 + 1;
  return `${anio}-${String(mesInicial).padStart(2, "0")}-01`;
}

prueba("ciclo anclado propone hoy y permite cambiar la fecha de inicio", async ({
  page: pagina,
  request: solicitud
}) => {
  await navegarA(pagina, "hoy");
  const { state: inicial } = await leerRemotoEstado(solicitud);
  const hoy = inicial.meta.hoyISO;
  const fechaModificada = agregarDiasISO(hoy, -3);

  await pagina.locator(".summary-period-customization [data-period-customize]").click();
  await pagina.locator("[data-period-mode]").selectOption("anclado");
  await expect(pagina.locator("[data-period-anchor]")).toHaveValue(hoy);
  await pagina.locator("[data-period-anchor]").fill(fechaModificada);
  await expect(pagina.locator("[data-period-anchor]")).toHaveValue(fechaModificada);
  await pagina.locator("[data-period-cancel]").first().click();
});

prueba("caso sencillo: el rango diario exacto aplica, avisa y filtra un solo día", async ({
  page: pagina,
  request: solicitud
}) => {
  const { state: inicial } = await leerRemotoEstado(solicitud);
  const hoy = inicial.meta.hoyISO;

  await pagina.locator('[data-hoy-per="1d"]').click();
  await pagina.locator(".summary-period-customization [data-period-customize]").click();
  await expect(pagina.locator("[data-period-config-panel]")).toBeVisible();
  await pagina.locator("[data-period-mode]").selectOption("rango");
  await expect(pagina.locator("[data-period-start]")).toHaveValue(hoy, { timeout: 10000 });
  await expect(pagina.locator("[data-period-end]")).toHaveValue(hoy, { timeout: 10000 });
  await pagina.locator("[data-period-apply]").click();

  await expect(pagina.locator("#toast")).toContainText("no se puede cerrar hasta registrar al menos un ingreso o un gasto");
  await expect(pagina.locator(".summary-period-customization [data-period-customize]")).toBeDisabled();
  const estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.config.periodCustomizationLock === `period_${hoy}_${hoy}`
  );
  expect(estado.config.selectorGlobal).toMatchObject({
    opcion: "1d",
    modoPeriodo: "rango",
    customStart: hoy,
    customEnd: hoy
  });
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText(
    formatearRangoEtiqueta(hoy, hoy)
  );

  const respuesta = await solicitud.get(`/api/metrics?start=${hoy}&end=${hoy}`);
  expect(respuesta.ok()).toBeTruthy();
  const { metrics: metricas } = await respuesta.json();
  expect(metricas.ingresos).toBe(0);
  expect(metricas.totalGastos).toBe(0);
});

prueba("cambiar Desde y Hasta ajusta cada extremo al ciclo y permite restaurar", async ({
  page: pagina,
  request: solicitud
}) => {
  await navegarA(pagina, "hoy");
  const { state: inicial } = await leerRemotoEstado(solicitud);
  const inicio = inicial.meta.hoyISO;
  const rangoEsperado = resolverPeriodoRango({
    opcion: "1m",
    modoPeriodo: "anclado",
    intervalo: 1,
    fechaAncla: inicio
  }, inicio);
  const fin = rangoEsperado.end;

  await pagina.locator('[data-hoy-per="1m"]').click();
  await pagina.locator(".summary-period-customization [data-period-customize]").click();
  await pagina.locator("[data-period-mode]").selectOption("rango");
  await pagina.locator("[data-period-start]").fill(inicio);
  await expect(pagina.locator("[data-period-end]")).toHaveValue(fin);
  const finSeleccionado = agregarDiasISO(fin, 5);
  const referenciaSiguiente = agregarDiasISO(finSeleccionado, 1);
  const rangoHasta = resolverPeriodoRango({
    opcion: "1m",
    modoPeriodo: "anclado",
    intervalo: 1,
    fechaAncla: referenciaSiguiente
  }, referenciaSiguiente);
  const inicioAjustado = rangoHasta.prevStart;
  await pagina.locator("[data-period-end]").fill(finSeleccionado);
  await expect(pagina.locator("[data-period-start]")).toHaveValue(inicioAjustado);
  await expect(pagina.locator("[data-period-end]")).toHaveValue(finSeleccionado);
  await pagina.locator("[data-period-apply]").click();

  await expect(pagina.locator("[data-period-restore]")).toBeVisible();
  await expect(pagina.locator("[data-period-restore]"))
    .toHaveClass(/period-customize-trigger/);
  const ubicacionAcciones = await pagina.locator(".summary-period-customization").evaluate((customizacion) => {
    const acciones = customizacion.querySelector(".period-customize-actions").getBoundingClientRect();
    const personalizar = customizacion.querySelector("[data-period-customize]").getBoundingClientRect();
    const restaurar = customizacion.querySelector("[data-period-restore]").getBoundingClientRect();
    const mensaje = customizacion.querySelector(".period-customize-status").getBoundingClientRect();
    return {
      botonesEnLaMismaFila:
        Math.abs(
          (personalizar.top + personalizar.height / 2) -
          (restaurar.top + restaurar.height / 2)
        ) < 2,
      mensajeDebajo: mensaje.top >= acciones.bottom
    };
  });
  expect(ubicacionAcciones.botonesEnLaMismaFila).toBe(true);
  expect(ubicacionAcciones.mensajeDebajo).toBe(true);
  await expect(pagina.locator(".hero-label")).toContainText(
    formatearRangoEtiqueta(inicioAjustado, finSeleccionado)
  );
  let estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.config.selectorGlobal.customStart === inicioAjustado &&
    remoto.config.selectorGlobal.customEnd === finSeleccionado
  );
  expect(estado.config.periodCustomizationPrevious.modoPeriodo).toBe("calendario");

  await pagina.locator("[data-period-restore]").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.config.periodCustomizationLock === null &&
    remoto.config.periodCustomizationPrevious === null &&
    remoto.config.selectorGlobal.modoPeriodo === "calendario"
  );
  expect(estado.config.selectorGlobal.customStart ?? null).toBeNull();
  expect(estado.config.selectorGlobal.customEnd ?? null).toBeNull();
});

prueba("caso intermedio: un ciclo anclado de seis meses incluye el pago y excluye el día siguiente", async ({
  page: pagina,
  request: solicitud
}) => {
  await crearPersona(pagina, "Caso intermedio");
  const { state: inicial } = await leerRemotoEstado(solicitud);
  const hoy = inicial.meta.hoyISO;
  await crearCita(pagina, { date: hoy, start: "09:00", value: 80000 });
  const conCita = await esperarForRemotoEstado(solicitud, (estado) => estado.citas.length === 1);
  await marcarCitaYRegistrarCobro(pagina, solicitud, conCita.citas[0].id, hoy, 30000);

  const inicio = primerDiaTrimestre(hoy);
  const fin = agregarDiasISO(agregarMesesClamped(inicio, 6), -1);
  const rangoEsperado = resolverPeriodoRango({
    opcion: "3m",
    modoPeriodo: "anclado",
    intervalo: 2,
    fechaAncla: inicio
  }, hoy);
  expect(rangoEsperado).toMatchObject({ start: inicio, end: fin });

  await navegarA(pagina, "hoy");
  await expect(pagina.locator(".summary-period-customization [data-period-customize]")).toBeEnabled();
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  await pagina.locator('[data-hoy-per="3m"]').click();
  const rangoCalendario = resolverPeriodoRango({ opcion: "3m", modoPeriodo: "calendario" }, hoy);
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText(rangoCalendario.label);
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  await pagina.locator(".summary-period-customization [data-period-customize]").click();
  await expect(pagina.locator("[data-period-config-panel]")).toBeVisible();
  await pagina.locator("[data-period-mode]").selectOption("anclado");
  await pagina.locator("[data-period-interval]").fill("2");
  await pagina.locator("[data-period-anchor]").fill(inicio);
  await pagina.locator("[data-period-apply]").click();

  await expect(pagina.locator("#toast")).toContainText("no se puede cerrar hasta registrar al menos un ingreso o un gasto");
  await expect(pagina.locator(".summary-period-customization [data-period-customize]")).toBeDisabled();
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText(
    formatearRangoEtiqueta(inicio, fin)
  );
  const estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.config.selectorGlobal.modoPeriodo === "anclado" &&
    remoto.config.selectorGlobal.fechaAncla === inicio
  );
  expect(estado.config.selectorGlobal).toMatchObject({
    opcion: "3m",
    modoPeriodo: "anclado",
    intervalo: 2,
    fechaAncla: inicio
  });

  const respuestaIncluida = await solicitud.get(`/api/metrics?start=${inicio}&end=${fin}`);
  expect(respuestaIncluida.ok()).toBeTruthy();
  const { metrics: metricasIncluidas } = await respuestaIncluida.json();
  expect(metricasIncluidas.ingresos).toBe(30000);
  expect(metricasIncluidas.citasPendientesCobro[0].saldoPendiente).toBe(50000);
  const fechaExterna = agregarDiasISO(fin, 1);
  const respuestaExterna = await solicitud.get(`/api/metrics?start=${fechaExterna}&end=${fechaExterna}`);
  expect(respuestaExterna.ok()).toBeTruthy();
  expect((await respuestaExterna.json()).metrics.ingresos).toBe(0);
});

prueba("caso complejo: el semestre exacto integra cobros, gastos, cierre e historial", async ({
  page: pagina,
  request: solicitud
}) => {
  const { state: inicial } = await leerRemotoEstado(solicitud);
  const hoy = inicial.meta.hoyISO;
  const rangoSemestralCalendario = resolverPeriodoRango({
    opcion: "6m",
    modoPeriodo: "calendario"
  }, hoy);
  await navegarA(pagina, "hoy");
  await pagina.locator('[data-hoy-per="6m"]').click();
  await pagina.locator(".summary-period-customization [data-period-customize]").click();
  await pagina.locator("[data-period-mode]").selectOption("rango");
  await expect(pagina.locator("[data-period-start]")).toHaveValue(rangoSemestralCalendario.start);
  await pagina.locator("[data-period-end]").fill(hoy);
  await pagina.locator("[data-period-apply]").click();
  await expect(pagina.locator("#toast")).toContainText("no se puede cerrar hasta registrar al menos un ingreso o un gasto");
  await expect(pagina.locator(".summary-period-customization [data-period-customize]")).toBeDisabled();
  let estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.config.selectorGlobal.modoPeriodo === "rango" &&
    remoto.config.selectorGlobal.customEnd === hoy
  );
  const rangoSemestral = resolverPeriodoRango(estado.config.selectorGlobal, hoy);
  expect(rangoSemestral.end).toBe(hoy);

  await crearPersona(pagina, "Caso complejo");
  await crearCita(pagina, { date: hoy, start: "09:00", value: 60000 });
  estado = await esperarForRemotoEstado(solicitud, (remoto) => remoto.citas.length === 1);
  const citaId = estado.citas[0].id;
  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="citas"]').click();
  await pagina.locator(`[data-agenda-complete="${citaId}"]`).click();
  await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.citas.some((cita) => cita.id === citaId && cita.estado === "realizada")
  );

  await navegarA(pagina, "dinero");
  await pagina.locator('[data-din-tab="ingresos"]').click();
  await pagina.locator(`[data-cobrar-cita="${citaId}"]`).click();
  await pagina.locator("#cobFecha").fill(hoy);
  await pagina.locator("#cobMonto").fill("60000");
  await pagina.locator("#btnGuardarCobro").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.cobros.some((cobro) => cobro.citaId === citaId && cobro.monto === 60000)
  );

  await pagina.locator('[data-din-tab="gastos"]').click();
  await pagina.locator("#btnGestionarCategorias").click();
  await pagina.locator("#btnNuevaCategoriaGasto").click();
  await pagina.locator("#nombreCategoriaGasto").fill("Caso complejo");
  await pagina.locator("#frecuenciaCategoriaGasto").selectOption({ label: "Semestral" });
  await pagina.locator("#tipoCategoriaGasto").selectOption({ label: "Trabajo" });
  await pagina.locator("#btnGuardarCategoriaGasto").click();
  await pagina.locator("#modalBackdrop [data-close-modal]").click();
  await registrarGasto(pagina, {
    category: "Caso complejo · Trabajo",
    date: hoy,
    amount: 15000,
    note: "Gasto caso complejo"
  });
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.otrosGastos.some((gasto) => gasto.nota === "Gasto caso complejo")
  );
  const gasto = estado.otrosGastos.find((elemento) => elemento.nota === "Gasto caso complejo");
  await pagina.locator(`[data-edit-otro-gasto="${gasto.id}"]`).click();
  await pagina.locator("#otroGastoEstadoPago").selectOption("pagado");
  await pagina.locator("#otroGastoFechaPago").fill(hoy);
  await pagina.locator("#btnGuardarOtroGasto").click();
  await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.otrosGastos.some((elemento) => elemento.id === gasto.id && elemento.estadoPago === "pagado")
  );

  const respuesta = await solicitud.get(
    `/api/metrics?start=${rangoSemestral.start}&end=${rangoSemestral.end}`
  );
  expect(respuesta.ok()).toBeTruthy();
  const { metrics: metricas } = await respuesta.json();
  expect(metricas.ingresos).toBe(60000);
  expect(metricas.totalGastos).toBe(15000);

  await navegarA(pagina, "dinero");
  await pagina.locator('[data-din-tab="proyecciones"]').click();
  await expect(pagina.locator("[data-close-financial-period]")).toBeEnabled();
  await pagina.locator("[data-close-financial-period]").click();
  await pagina.locator("#btnConfirmAccept").click();
  const idPeriodo = `period_${rangoSemestral.start}_${rangoSemestral.end}`;
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.periodosFinancieros.some((periodo) => periodo.id === idPeriodo && periodo.estado === "cerrado")
  );
  expect(estado.config.periodCustomizationLock).toBeNull();
  expect(estado.cobros.find((cobro) => cobro.citaId === citaId).periodoId).toBe(idPeriodo);
  expect(estado.otrosGastos.find((elemento) => elemento.id === gasto.id).periodoId).toBe(idPeriodo);

  await navegarA(pagina, "hoy");
  await expect(pagina.locator(".summary-period-customization [data-period-customize]")).toBeEnabled();
  await navegarA(pagina, "historial");
  await expect(pagina.locator(".history-period-card").first()).toContainText("2 movimientos");
});
