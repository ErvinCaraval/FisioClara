import fs from "node:fs/promises";
import { expect } from "./playwright-api.js";
import { prueba, navegarA, leerRemotoEstado, esperarForRemotoEstado } from "./support.js";
import { resolverPeriodoRango } from "../../../frontend/src/core/periods.js";

function anteriorMes(hoyISO) {
  const [ano, mes] = hoyISO.split("-").map(Number);
  const inicio = new Date(Date.UTC(ano, mes - 2, 1));
  const fin = new Date(Date.UTC(ano, mes - 1, 0));
  const aISO = (fecha) => fecha.toISOString().slice(0, 10);
  return { start: aISO(inicio), end: aISO(fin), movement: aISO(new Date(Date.UTC(ano, mes - 2, 10))) };
}

prueba("configures tithe and savings rules while retaining real rule contributions", async ({ page: pagina, request: solicitud }) => {
  await navegarA(pagina, "dinero");
  await pagina.locator('[data-din-tab="apartados"]').click();
  await expect(pagina.locator("#appMain")).not.toContainText("Metas de ahorro");
  const { state: inicial } = await leerRemotoEstado(solicitud);
  const hoy = inicial.meta.hoyISO;
  const rangoPeriodoActual = resolverPeriodoRango(inicial.config.selectorGlobal, hoy);
  const frecuenciaPorOpcion = {
    "1d": "Diario",
    "7d": "Semanal",
    "15d": "Quincenal",
    "1m": "Mensual",
    "3m": "Trimestral",
    "6m": "Semestral",
    "1y": "Anual"
  };
  const opcionPeriodoActual = inicial.config.selectorGlobal.opcion;
  const frecuenciaPeriodoActual = frecuenciaPorOpcion[opcionPeriodoActual];

  await pagina.locator('[data-edit-ap="apa_diezmo"]').click();
  await expect(pagina.locator("#modalBackdrop")).toContainText("Período al que se aplica");
  await expect(pagina.locator("#modalBackdrop")).not.toContainText("Fecha de inicio");
  await expect(pagina.locator("#modalBackdrop")).not.toContainText("Primera aplicación");
  await expect(pagina.locator("#modalBackdrop")).not.toContainText("¿Dónde lo guardas o a quién lo entregas?");
  await pagina.locator("#apVal").fill("15");
  await expect(pagina.locator("#apDestino")).toHaveCount(0);
  await pagina.locator("#btnSaveAp").click();
  let estado = await esperarForRemotoEstado(solicitud, (remoto) => {
    const regla = remoto.apartados.find((elemento) => elemento.id === "apa_diezmo");
    return regla?.valor === 15 && regla.frecuencia === frecuenciaPeriodoActual;
  });
  expect(estado.apartados.find((elemento) => elemento.id === "apa_diezmo").configuraciones.length).toBeGreaterThan(0);
  expect(estado.periodosFinancieros.some(
    (periodo) =>
      periodo.estado === "abierto" &&
      periodo.opcion === opcionPeriodoActual &&
      periodo.inicio === rangoPeriodoActual.start &&
      periodo.fin === rangoPeriodoActual.end
  )).toBe(true);

  await pagina.locator("#btnNewApartado").click();
  await pagina.locator("#apNom").fill("Ahorro QA");
  await pagina.locator("#apVal").fill("8.25");
  await pagina.locator("#apBase").selectOption("a");
  await pagina.locator("#apDestino").fill("Cuenta QA");
  await pagina.locator("#btnSaveAp").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.apartados.some((elemento) => elemento.nombre === "Ahorro QA" && elemento.valor === 8.25)
  );
  const ahorrosRegla = estado.apartados.find((elemento) => elemento.nombre === "Ahorro QA");
  expect(ahorrosRegla).toMatchObject({ tipo: "porcentaje", valor: 8.25, base: "a", destino: "Cuenta QA" });
  const ahorrosMetricasRespuesta = await solicitud.get(`/api/metrics?start=${hoy}&end=${hoy}`);
  const ahorrosMetricas = (await ahorrosMetricasRespuesta.json()).metrics;
  expect(ahorrosMetricas.apartadosDetalle.some((elemento) => elemento.id === ahorrosRegla.id)).toBe(true);
  await expect(pagina.locator(`[data-record-ap="${ahorrosRegla.id}"]`)).toBeVisible();
  await pagina.locator(`[data-record-ap="${ahorrosRegla.id}"]`).click();
  await pagina.locator("#aporteFecha").fill(hoy);
  await pagina.locator("#aporteMonto").fill("12500");
  await pagina.locator("#btnGuardarAporte").click();
  await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.apartados.find((elemento) => elemento.id === ahorrosRegla.id)?.entregas.length === 1
  );

  await pagina.locator(`[data-record-ap="${ahorrosRegla.id}"]`).click();
  await pagina.locator("#aporteFecha").fill(hoy);
  await pagina.locator("#aporteMonto").fill("12500");
  await pagina.locator("#btnGuardarAporte").click();
  await expect(pagina.locator("#toast")).toContainText("Ese aporte ya fue registrado");
  await pagina.locator("#modalBackdrop [data-close-modal]").click();

  expect(estado).not.toHaveProperty("metasAhorro");
});

prueba("calculates the master prompt benchmark in PostgreSQL, API metrics and the rendered summary", async ({
  page: pagina,
  request: solicitud
}) => {
  const inicial = await leerRemotoEstado(solicitud);
  const rango = anteriorMes(inicial.state.meta.hoyISO);
  let guardar;
  let detalleFallo = "";
  for (let intento = 0; intento < 3; intento += 1) {
    const instantanea = await leerRemotoEstado(solicitud);
    const estado = structuredClone(instantanea.state);
    estado.cobros.push({
      id: "e2e-income-benchmark",
      citaId: null,
      fecha: rango.movement,
      monto: 5000000,
      medio: "Nequi",
      pagador: "Cliente QA",
      nota: "Ingreso para prueba matemática",
      esDevolucion: false
    });
    for (const [identificador, categoria, frecuencia, monto] of [
      ["e2e-food", "Alimentación", "Diario", 450000],
      ["e2e-weekly", "Otro", "Semanal", 200000],
      ["e2e-fortnightly", "Compra personal", "Quincenal", 200000],
      ["e2e-monthly", "Arriendo", "Mensual", 200000]
    ]) {
      estado.otrosGastos.push({
        id: identificador,
        frecuencia,
        categoria,
        fecha: rango.movement,
        fechaOcurrencia: rango.movement,
        fechaPago: rango.movement,
        estadoPago: "pagado",
        valor: monto,
        nota: "Benchmark financiero"
      });
    }
    const diezmo = estado.apartados.find((elemento) => elemento.id === "apa_diezmo");
    Object.assign(diezmo, {
      valor: 10,
      frecuencia: "Mensual",
      fechaInicio: rango.start,
      primeraAplicacion: rango.start,
      fechaFin: null,
      estado: "activa",
      configuraciones: [],
      deducciones: []
    });

    guardar = await solicitud.put("/api/state", {
      data: { state: estado, expectedRevision: instantanea.revision }
    });
    if (guardar.ok()) break;
    detalleFallo = await guardar.text();
    if (guardar.status() !== 409) {
      throw new Error(`State save failed: ${detalleFallo}`);
    }
  }
  expect(guardar?.ok(), `State save failed after optimistic retries: ${detalleFallo}`).toBeTruthy();
  const reconciliation = await solicitud.post("/api/tithe/reconcile", { data: {} });
  expect(reconciliation.ok()).toBeTruthy();
  const reconciled = await reconciliation.json();
  const deduccion = reconciled.deductions.find(
    (elemento) => elemento.inicio === rango.start && elemento.fin === rango.end
  );
  expect(deduccion).toMatchObject({
    ingresos: 5000000,
    gastos: 1050000,
    gananciaNeta: 3950000,
    monto: 395000,
    gananciaReal: 3555000
  });

  await pagina.reload();
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  await pagina.locator('[data-period-step="prev"]').first().click();
  await expect(pagina.locator("#appMain")).toContainText("$3.950.000", { timeout: 10000 });
  await expect(pagina.locator("#appMain")).toContainText("$395.000", { timeout: 10000 });
  await expect(pagina.locator("#appMain")).toContainText("$3.555.000", { timeout: 10000 });
});

prueba("exports a backup, rejects invalid JSON, restores valid data and confirms reset", async ({
  page: pagina,
  request: solicitud
}) => {
  const antes = await leerRemotoEstado(solicitud);
  await pagina.locator("#btnHeaderBackup").click();
  const [descargar] = await Promise.all([
    pagina.waitForEvent("download"),
    pagina.locator("#btnModalExportJson").click()
  ]);
  expect(descargar.suggestedFilename()).toMatch(/^fisioclara-respaldo-.*\.json$/);
  const downloadedArchivo = await descargar.path();
  const respaldo = JSON.parse(await fs.readFile(downloadedArchivo, "utf8"));
  expect(respaldo.meta.hoyISO).toBe(antes.state.meta.hoyISO);
  expect(respaldo).not.toHaveProperty("gastos");
  expect(respaldo).not.toHaveProperty("metasAhorro");

  const candidato = structuredClone(antes.state);
  candidato.servicios.push({
    id: "srv-e2e-restore",
    nombre: "Servicio restaurado QA",
    duracionMin: 45,
    valor: 99000,
    recargoDomicilio: 0,
    lugar: "Consultorio"
  });
  await pagina.locator("#btnHeaderBackup").click();
  await pagina.locator("#backupFile").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from("{ invalid json")
  });
  await expect(pagina.locator("#backupStatus")).toContainText("No se puede restaurar");
  await expect(pagina.locator("#btnModalRestoreJson")).toBeDisabled();

  await pagina.locator("#backupFile").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(candidato))
  });
  await expect(pagina.locator("#backupStatus")).toContainText("Respaldo válido");
  await pagina.locator("#btnModalRestoreJson").click();
  await pagina.locator("#btnConfirmAccept").click();
  let estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.servicios.some((servicio) => servicio.id === "srv-e2e-restore")
  );
  expect(estado.servicios.some((elemento) => elemento.nombre === "Servicio restaurado QA")).toBe(true);

  await pagina.locator("#btnHeaderBackup").click();
  await pagina.locator("#btnModalResetData").click();
  await pagina.locator("#btnConfirmCancel").click();
  estado = await leerRemotoEstado(solicitud);
  expect(estado.state.servicios.some((elemento) => elemento.id === "srv-e2e-restore")).toBe(true);

  await pagina.locator("#btnModalResetData").click();
  await pagina.locator("#btnConfirmAccept").click();
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.servicios.length === 1 && remoto.pacientes.length === 0
  );
  expect(estado.servicios.some((elemento) => elemento.id === "srv-e2e-restore")).toBe(false);
});
