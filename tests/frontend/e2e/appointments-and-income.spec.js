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
  await crearPersona(pagina, "Agenda E2E");
  const inicial = await esperarForRemotoEstado(solicitud, (estado) =>
    estado.pacientes.some((persona) => persona.nombre === "Agenda E2E")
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

prueba("supports partial and grouped receipts, refunds, calendar export and cancellation warnings", async ({
  page: pagina,
  request: solicitud
}) => {
  await crearPersona(pagina, "Cobros E2E");
  let estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.pacientes.some((persona) => persona.nombre === "Cobros E2E")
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

  await navegarA(pagina, "dinero");
  await pagina.locator('[data-din-tab="ingresos"]').click();
  await pagina.locator("#btnCobroAgrupado").click();
  await pagina.locator("#cobroAgrupadoMonto").fill("70000");
  await expect(pagina.locator("#btnGuardarCobroAgrupado")).toBeEnabled();
  await pagina.locator("#btnGuardarCobroAgrupado").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) => remoto.cobros.length === 2);
  const agrupadoReceipt = estado.cobros.find((pago) => Array.isArray(pago.asignaciones));
  expect(agrupadoReceipt.asignaciones).toEqual([
    { citaId: citas[0].id, monto: 20000 },
    { citaId: citas[1].id, monto: 50000 }
  ]);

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
