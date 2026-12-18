import { readFile } from "node:fs/promises";
import { expect } from "./playwright-api.js";
import {
  prueba,
  crearCita,
  crearPersona,
  navegarA,
  leerRemotoEstado,
  esperarForRemotoEstado
} from "./support.js";

prueba("validates overlapping appointments and creates a weekly appointment series", async ({ page: pagina, request: solicitud }) => {
  await crearPersona(pagina, "Agenda Ejemplo");
  const inicial = await esperarForRemotoEstado(solicitud, (estado) =>
    estado.pacientes.some((persona) => persona.nombre === "Agenda Ejemplo")
  );
  const fecha = inicial.meta.hoyISO;

  await crearCita(pagina, { date: fecha, start: "09:00" });
  let estado = await esperarForRemotoEstado(solicitud, (remoto) => remoto.citas.length === 1);
  const primeroCita = estado.citas[0];

  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="citas"]').click();
  await pagina.locator("#btnNewCitaAgenda").click();
  await pagina.locator("#citFecha").fill(fecha);
  await pagina.locator("#citInicio").fill("09:30");
  await expect(pagina.locator("#citConflictBox")).toBeVisible();
  await pagina.locator("#btnGuardarCita").click();
  await expect(pagina.locator("#modalBackdrop")).not.toHaveClass(/hidden/);
  expect((await leerRemotoEstado(solicitud)).state.citas).toHaveLength(1);

  await pagina.locator("#citInicio").fill("10:00");
  await expect(pagina.locator("#citConflictBox")).toHaveClass(/hidden/);
  await pagina.locator("#btnGuardarCita").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) => remoto.citas.length === 2);

  await crearCita(pagina, { date: fecha, start: "11:00", recurrence: "weekly4" });
  estado = await esperarForRemotoEstado(solicitud, (remoto) => remoto.citas.length === 6);
  const series = estado.citas.filter((cita) => cita.fecha !== fecha);
  expect(series).toHaveLength(3);
  expect(estado.seriesCitas).toHaveLength(1);
  expect(series.every((cita) => cita.serieId === estado.seriesCitas[0].id)).toBe(true);
  expect(estado.citas.some((cita) => cita.id === primeroCita.id)).toBe(true);

  const citaSeries = estado.seriesCitas[0];
  const primeroEnSeries = estado.citas.find((cita) => cita.serieId === citaSeries.id);
  const shiftedFecha = new Date(`${primeroEnSeries.fecha}T00:00:00Z`);
  shiftedFecha.setUTCDate(shiftedFecha.getUTCDate() + 1);
  const nuevoInicioFecha = shiftedFecha.toISOString().slice(0, 10);
  await pagina.locator(`[data-edit-cita="${primeroEnSeries.id}"]`).first().click();
  await expect(pagina.locator("#citEditScope")).toBeVisible();
  await pagina.locator("#citEditScope").selectOption("all");
  await pagina.locator("#citFecha").fill(nuevoInicioFecha);
  await pagina.locator("#btnGuardarCita").click();
  await pagina.locator("#btnConfirmAccept").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.seriesCitas?.[0]?.fechaInicio === nuevoInicioFecha
  );
  expect(estado.citas.filter((cita) => cita.serieId === citaSeries.id)).toHaveLength(4);
  expect(estado.seriesCitas[0].diasSemana).toContain(
    new Date(`${nuevoInicioFecha}T00:00:00Z`).getUTCDay()
  );
});

prueba("supports individual partial receipts, refunds, calendar export and cancellation warnings", async ({
  page: pagina,
  request: solicitud
}) => {
  await crearPersona(pagina, "Cobros Ejemplo");
  let estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.pacientes.some((persona) => persona.nombre === "Cobros Ejemplo")
  );
  const fecha = estado.meta.hoyISO;

  await crearCita(pagina, { date: fecha, start: "09:00", value: 50000 });
  await crearCita(pagina, { date: fecha, start: "11:00", value: 50000 });
  estado = await esperarForRemotoEstado(solicitud, (remoto) => remoto.citas.length === 2);
  const citas = [...estado.citas].sort((a, b) => a.inicio.localeCompare(b.inicio));

  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="citas"]').click();
  for (const cita of citas) {
    await pagina.locator(`[data-agenda-complete="${cita.id}"]`).click();
  }
  await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.citas.length === 2 && remoto.citas.every((elemento) => elemento.estado === "realizada")
  );

  await pagina.locator(`[data-agenda-collect="${citas[0].id}"]`).click();
  await pagina.locator("#cobMonto").fill("30000");
  await pagina.locator("#btnGuardarCobro").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) => remoto.cobros.length === 1);
  const individualReceipt = estado.cobros[0];
  expect(individualReceipt.monto).toBe(30000);

  const metricasRespuesta = await solicitud.get(`/api/metrics?start=${fecha}&end=${fecha}`);
  const metricas = (await metricasRespuesta.json()).metrics;
  expect(metricas.citasPendientesCobro).toHaveLength(2);
  expect(metricas.citasPendientesCobro.map((cita) => cita.saldoPendiente)).toEqual([20000, 50000]);

  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="citas"]').click();
  await expect(pagina.locator("#btnAgendaCobroAgrupado")).toHaveCount(0);
  await pagina.locator(`[data-agenda-collect="${citas[1].id}"]`).click();
  await pagina.locator("#cobMonto").fill("50000");
  await pagina.locator("#btnGuardarCobro").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) => remoto.cobros.length === 2);
  expect(estado.cobros.map((pago) => pago.citaId).sort()).toEqual(citas.map((cita) => cita.id).sort());
  expect(estado.cobros.every((pago) => !("asignaciones" in pago))).toBe(true);

  await navegarA(pagina, "dinero");
  await pagina.locator(`[data-edit-ingreso="${individualReceipt.id}"]`).click();
  await pagina.locator("#btnDevCobro").click();
  await pagina.locator("#devMonto").fill("5000");
  await pagina.locator("#btnGuardarDev").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.cobros.some((pago) => pago.esDevolucion && pago.monto === -5000)
  );

  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="citas"]').click();
  await pagina.locator(`[data-edit-cita="${citas[0].id}"]`).first().click();
  const [descargar] = await Promise.all([
    pagina.waitForEvent("download"),
    pagina.locator("#btnIcsCita").click()
  ]);
  expect(descargar.suggestedFilename()).toMatch(/\.ics$/);

  await pagina.locator("#citEstado").selectOption("cancelada");
  await expect(pagina.locator("#citPaidCancelWarn")).toBeVisible();
  await pagina.locator("#btnGuardarCita").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.citas.some((cita) => cita.id === citas[0].id && cita.estado === "cancelada")
  );
  expect(estado.cobros).toHaveLength(3);
});

prueba("closes the selected financial period and exposes its assigned movements in history", async ({
  page: pagina,
  request: solicitud
}) => {
  await crearPersona(pagina, "Historial Ejemplo");
  let estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.pacientes.some((persona) => persona.nombre === "Historial Ejemplo")
  );
  const fecha = estado.meta.hoyISO;

  await crearCita(pagina, { date: fecha, start: "09:00", value: 45000 });
  estado = await esperarForRemotoEstado(solicitud, (remoto) => remoto.citas.length === 1);
  const cita = estado.citas[0];

  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="citas"]').click();
  await pagina.locator(`[data-agenda-complete="${cita.id}"]`).click();
  await pagina.locator(`[data-agenda-collect="${cita.id}"]`).click();
  await pagina.locator("#cobMonto").fill("45000");
  await pagina.locator("#btnGuardarCobro").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) => remoto.cobros.length === 1);

  await navegarA(pagina, "dinero");
  await pagina.locator('[data-din-tab="proyecciones"]').click();
  const rangoCerrado = await pagina.locator(".period-navigation-label").first().textContent();
  await pagina.locator("[data-close-financial-period]").click();
  const [anio, mes] = fecha.split("-").map(Number);
  const finDelMes = new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);
  if (fecha < finDelMes) {
    await expect(pagina.locator("#modalBackdrop .callout-warn")).toContainText("rango termina el");
  }
  await pagina.locator("#btnConfirmAccept").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.periodosFinancieros.some((periodo) => periodo.estado === "cerrado")
  );
  const periodoCerrado = estado.periodosFinancieros.find((periodo) => periodo.estado === "cerrado");
  expect(estado.cobros[0].periodoId).toBe(periodoCerrado.id);
  await pagina.reload();
  await expect(pagina.locator(".income-payments")).toContainText("Aún no hay cobros");
  await expect(pagina.locator(".period-navigation-label").first()).not.toHaveText(rangoCerrado);
  await expect(pagina.locator(".income-payments")).toContainText("Aún no hay cobros");
  await expect(pagina.locator(".income-payments")).not.toContainText("Historial Ejemplo");
  const rangoSiguiente = await pagina.locator(".period-navigation-label").first().textContent();

  await pagina.locator('[data-din-tab="gastos"]').click();
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText(rangoSiguiente);
  await expect(pagina.locator(".expense-movement-row")).toHaveCount(0);

  await pagina.locator('[data-din-tab="apartados"]').click();
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText(rangoSiguiente);
  await expect(pagina.locator(".apartments-tithe")).toContainText("No hay deducciones definitivas");

  await pagina.locator('[data-din-tab="resumen"]').click();
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText(rangoSiguiente);

  await navegarA(pagina, "hoy");
  await expect(pagina.locator(".summary-period-navigation .period-navigation-label")).toHaveText(rangoSiguiente);
  await expect(pagina.locator(".summary-today-section")).toContainText("Hoy no pertenece a este período");
  await expect(pagina.locator(".summary-today-section")).not.toContainText("Historial Ejemplo");

  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="citas"]').click();
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText(rangoSiguiente);
  await expect(pagina.locator(".appointment-empty")).toContainText("Tu agenda está despejada");
  await expect(pagina.locator(".appointment-card")).toHaveCount(0);

  await navegarA(pagina, "historial");
  await expect(pagina.getByRole("heading", { name: "Historial de movimientos" })).toBeVisible();
  const tarjetaPeriodo = pagina.locator(".history-period-card");
  await expect(tarjetaPeriodo).toContainText("1 movimiento");
  await expect(tarjetaPeriodo.locator(".history-chart")).toBeVisible();
  await expect(tarjetaPeriodo.locator(".history-chart-bar")).toHaveCount(5);
  await expect(tarjetaPeriodo.locator(".history-movement-details")).not.toHaveAttribute("open", "");
  const [descargaPeriodo] = await Promise.all([
    pagina.waitForEvent("download"),
    tarjetaPeriodo.locator(".history-period-actions [data-history-export-xlsx]").click()
  ]);
  expect(descargaPeriodo.suggestedFilename()).toMatch(/^fisioclara-historial-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const archivoExcel = await readFile(await descargaPeriodo.path());
  expect(archivoExcel.readUInt32LE(0)).toBe(0x04034b50);
  expect(archivoExcel.includes(Buffer.from("Historial financiero"))).toBe(true);
  const [descargaCompleta] = await Promise.all([
    pagina.waitForEvent("download"),
    pagina.locator('[data-history-export-xlsx="all"]').click()
  ]);
  expect(descargaCompleta.suggestedFilename()).toMatch(
    /^fisioclara-historial-completo-\d{4}-\d{2}-\d{2}\.xlsx$/
  );

  await pagina.evaluate(() => {
    window.__historyPrintSnapshot = null;
    window.print = () => {
      window.__historyPrintSnapshot = {
        single: document.body.classList.contains("printing-history-single-period"),
        selected: document.querySelectorAll(".history-print-target").length,
        expandedDetails: [...document.querySelectorAll(".history-movement-details")].filter(
          (details) => details.open
        ).length
      };
      window.dispatchEvent(new Event("afterprint"));
    };
  });
  await pagina.locator('[data-history-print="all"]').click();
  const estadoImpresionCompleta = await pagina.evaluate(() => window.__historyPrintSnapshot);
  expect(estadoImpresionCompleta).toEqual({ single: false, selected: 0, expandedDetails: 1 });
  await expect(tarjetaPeriodo.locator(".history-movement-details")).not.toHaveAttribute("open", "");

  await tarjetaPeriodo.locator(".history-period-actions [data-history-print]").click();
  const estadoImpresion = await pagina.evaluate(() => window.__historyPrintSnapshot);
  expect(estadoImpresion).toEqual({ single: true, selected: 1, expandedDetails: 1 });
  await expect(tarjetaPeriodo.locator(".history-movement-details")).not.toHaveAttribute("open", "");

  await tarjetaPeriodo.locator(".history-movement-details > summary").click();
  await expect(tarjetaPeriodo).toContainText("Historial Ejemplo");
  await pagina.setViewportSize({ width: 320, height: 640 });
  const tieneDesbordamientoHorizontal = await pagina.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(tieneDesbordamientoHorizontal).toBe(false);
});
