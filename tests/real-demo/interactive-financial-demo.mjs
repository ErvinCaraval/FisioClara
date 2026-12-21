import playwright from "../../frontend/node_modules/@playwright/test/index.js";
import { spawn } from "node:child_process";
import {
  agregarDiasISO,
  diferenciaDiasISO,
  resolverPeriodoRango
} from "../../frontend/src/core/periods.js";

const { chromium, expect } = playwright;
const baseUrl = process.env.FISIOCLARA_DEMO_URL || "http://127.0.0.1:4183";
const databaseUrl = process.env.DATABASE_URL ||
  "postgresql:///fisioclara_local_development?host=/var/run/postgresql";

const periodOptions = [
  { id: "1d", label: "Diario", income: 125000, expense: 25000, citas: 1, devolucion: 10000, custom: { mode: "rango", startOffset: 0, endOffset: 0 } },
  { id: "7d", label: "Semanal", income: 875000, expense: 175000, citas: 1, devolucion: 15000, custom: { mode: "anclado", interval: 1, anchorOffset: 0 } },
  { id: "15d", label: "Quincenal", income: 1750000, expense: 350000, citas: 1, devolucion: 20000, custom: { mode: "rango", startOffset: 0, endOffset: 14 } },
  { id: "1m", label: "Mensual", income: 3500000, expense: 700000, citas: 1, devolucion: 25000, custom: { mode: "calendario" } },
  { id: "3m", label: "Trimestral", income: 10500000, expense: 2100000, citas: 1, devolucion: 30000, custom: { mode: "anclado", interval: 1, anchorOffset: -30 } },
  { id: "6m", label: "Semestral", income: 21000000, expense: 4200000, citas: 1, devolucion: 35000, custom: { mode: "rango", startOffset: 0, endOffset: 179 } },
  { id: "1y", label: "Anual", income: 42000000, expense: 8400000, citas: 1, devolucion: 40000, custom: { mode: "calendario" } }
];

let server = null;
let frontend = null;

async function isHealthy(url) {
  try {
    const response = await fetch(url);
    return response.ok;
  } catch {
    return false;
  }
}

if (!(await isHealthy("http://127.0.0.1:4184/api/health"))) {
  server = spawn(
    "npm",
    ["run", "qa:e2e:demo-server"],
    {
      shell: false,
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
        DATABASE_MIGRATIONS_URL: process.env.DATABASE_MIGRATIONS_URL || databaseUrl,
        HTTP_PROXY: "",
        HTTPS_PROXY: "",
        ALL_PROXY: "",
        NO_PROXY: "127.0.0.1,localhost",
        NODE_USE_ENV_PROXY: "0"
      },
      stdio: "inherit"
    }
  );
}

if (!(await isHealthy(baseUrl))) {
  frontend = spawn(
    "npm",
    ["--prefix", "frontend", "run", "dev", "--", "--mode", "test", "--port", "4183"],
    {
      shell: false,
      env: {
        ...process.env,
        FISIOCLARA_API_PROXY_TARGET: "http://127.0.0.1:4184",
        HTTP_PROXY: "",
        HTTPS_PROXY: "",
        ALL_PROXY: "",
        NO_PROXY: "127.0.0.1,localhost",
        NODE_USE_ENV_PROXY: "0"
      },
      stdio: "inherit"
    }
  );
}

for (let attempt = 0; attempt < 30; attempt += 1) {
  if (await isHealthy(baseUrl) && await isHealthy("http://127.0.0.1:4184/api/health")) break;
  await new Promise((resolve) => setTimeout(resolve, 250));
}
if (!(await isHealthy(baseUrl)) || !(await isHealthy("http://127.0.0.1:4184/api/health"))) {
  throw new Error("No quedó disponible el frontend ni el backend de la demostración.");
}

if (!process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
  server.kill("SIGTERM");
  frontend?.kill("SIGTERM");
  throw new Error(
    "Esta demostración requiere una sesión gráfica. Ejecútala desde la terminal normal de Ubuntu, no desde el sandbox sin X/Wayland."
  );
}

let browser;
try {
  browser = await chromium.launch({
    headless: false,
    timeout: 120000,
    args: [
      "--ozone-platform=x11",
      "--disable-gpu",
      "--disable-dev-shm-usage"
    ],
    env: {
      ...process.env,
      QT_QPA_PLATFORM: "xcb",
      WEBKIT_DISABLE_COMPOSITING_MODE: "1"
    }
  });
} catch (error) {
  server.kill("SIGTERM");
  frontend?.kill("SIGTERM");
  throw error;
}
const context = await browser.newContext({ acceptDownloads: true });
const page = await context.newPage();

page.on("dialog", (dialog) => dialog.accept().catch(() => {}));

async function pause(label) {
  console.log(`\n${label}`);
  await page.waitForTimeout(
    Number(process.env.FISIOCLARA_DEMO_PAUSE_MS || 5000)
  );
}

async function resetState() {
  const response = await context.request.post("http://127.0.0.1:4184/api/state/reset");
  if (!response.ok()) {
    throw new Error(`No se pudo resetear la demo: HTTP ${response.status()}`);
  }
}

async function openMoney() {
  await page.locator('.nav-item[data-tab="dinero"]').click();
  await expectVisibleHeading(page, "Dinero");
  await page.waitForTimeout(500);
}

async function demonstrateAppointment(period) {
  await page.locator('.nav-item[data-tab="agenda"]').click();
  await expectVisibleHeading(page, "Agenda");
  await page.locator('[data-ag-tab="servicios"]').click();
  const serviceExists = await page.locator(".service-card").filter({ hasText: "Terapia de demostración" }).count();
  if (!serviceExists) {
    await page.locator("#btnAddServicio").click();
    await page.locator("#srvNom").fill("Terapia de demostración");
    await page.locator("#srvVal").fill("100000");
    await page.locator("#srvDom").fill("0");
    await page.locator("#srvDur").fill("60");
    await page.locator("#srvLug").fill("Consultorio");
    await page.locator("#btnSaveSrv").click();
  }

  await page.locator('[data-ag-tab="personas"]').click();
  const patientExists = await page.locator(".person-card").filter({ hasText: `Paciente ${period.label}` }).count();
  if (!patientExists) {
    await page.locator("#btnNewPersona").click();
    await page.locator("#npNom").fill(`Paciente ${period.label}`);
    await page.locator("#npTel").fill("3000000000");
    await page.locator("[data-person-service]").first().check();
    await page.locator("#btnSavePac").click();
  }

  await page.locator('[data-ag-tab="citas"]').click();
  await page.locator("#btnNewCitaAgenda").click();
  await page.locator("#citPac").selectOption({ label: `Paciente ${period.label}` });
  await page.locator("[data-cit-service]").first().check();
  await page.locator("#citInicio").fill("09:00");
  await page.locator("[data-cit-pago='cobrada']").click();
  await page.locator("#citMontoPagado").fill("100000");
  await page.locator("#btnGuardarCita").click();
  await page.locator("#modalBackdrop").waitFor({ state: "hidden", timeout: 10000 }).catch(async () => {
    await page.locator("[data-close-modal]").first().click().catch(() => {});
  });
  await page.waitForTimeout(1200);
}

async function demonstrateIncomeSource() {
  await openMoney();
  await page.locator('[data-din-tab="ingresos"]').click();
  await page.locator("#btnManageIncomeSources").filter({ hasText: "Fuentes" }).click();
  await page.locator("#btnAddIncomeSource").click();
  await page.locator("#incomeSourceName").fill("Consultas externas");
  await page.locator("#incomeSourceDescription").fill("Ingreso fuera de citas demostradas");
  await page.locator("#incomeSourceColor").fill("#2563eb");
  await page.locator("#btnSaveIncomeSource").click();
  await page.waitForTimeout(1200);
  await page.locator("[data-close-modal]").click();
}

async function demonstrateManualRefund() {
  await page.locator('[data-din-tab="ingresos"]').click();
  const manualIncome = page.locator("[data-edit-ingreso]").first();
  if (await manualIncome.count()) {
    await manualIncome.click();
    if (await page.locator("#btnDevCobro").count()) {
      await page.locator("#btnDevCobro").click();
      await page.locator("#devMonto").fill("1000");
      await page.locator("#btnGuardarDev").click();
      await page.waitForTimeout(1200);
    }
  }
}

async function demonstrateExpenseFormula() {
  await openMoney();
  await page.locator('[data-din-tab="gastos"]').click();
  const addExpense = page.locator("#btnAddOtroGasto");
  if (!(await addExpense.isEnabled())) {
    await pause("El periodo actual no permite registrar gastos; mostrando la vista existente.");
    return;
  }
  await addExpense.click();
  await page.locator("#registroGastoCategoria").selectOption({ index: 1 }).catch(() => {});
  await page.locator(".expense-formula-editor summary").click();
  await page.locator("#expenseFormulaExpression").fill("porcentaje(100000, 10)");
  await page.waitForTimeout(500);
  await page.locator("#expenseFormulaApply").click().catch(() => {});
  await page.locator("[data-close-modal]").click();
}

async function demonstrateSavingsContribution() {
  await page.locator('[data-din-tab="apartados"]').click();
  const rule = page.locator("[data-record-ap]").first();
  if (await rule.count()) {
    await rule.click();
    await page.locator("#aporteMonto").fill("50000");
    await page.locator("#btnGuardarAporte").click();
    await page.waitForTimeout(1200);
  }
}

async function demonstrateHistoryExport() {
  await page.locator(".nav-item[data-tab='historial']").click();
  await expectVisibleHeading(page, "Historial");
  const exportButton = page.locator("[data-history-export-xlsx]").first();
  if (await exportButton.count()) {
    await exportButton.scrollIntoViewIfNeeded();
  }
}

async function demonstrateAgendaCatalog() {
  await page.locator('.nav-item[data-tab="agenda"]').click();
  await expectVisibleHeading(page, "Agenda");
  await page.locator('[data-ag-tab="servicios"]').click();
  await page.waitForTimeout(1200);
  await page.locator('[data-ag-tab="personas"]').click();
  await page.waitForTimeout(1200);
  await page.locator('[data-ag-tab="citas"]').click();
  await page.waitForTimeout(1200);
}

async function demonstrateBackup() {
  await page.locator("#btnHeaderBackup").click();
  await page.waitForTimeout(1200);
  await page.locator("[data-close-modal]").click();
}

async function expectVisibleHeading(page, text) {
  await page.locator("#headerTitle").waitFor({ state: "visible", timeout: 10000 });
  const heading = (await page.locator("#headerTitle").textContent())?.trim();
  if (heading !== text) {
    throw new Error(`Navegación inesperada: esperaba "${text}" y encontré "${heading}".`);
  }
}

function resolveCustomSettings(period, hoy) {
  if (period.custom.mode === "rango") {
    return {
      mode: "rango",
      start: agregarDiasISO(hoy, period.custom.startOffset),
      end: agregarDiasISO(hoy, period.custom.endOffset)
    };
  }
  if (period.custom.mode === "anclado") {
    return {
      mode: "anclado",
      interval: period.custom.interval,
      anchor: agregarDiasISO(hoy, period.custom.anchorOffset)
    };
  }
  return { mode: "calendario" };
}

async function personalizePeriod(period, settings) {
  await page.locator(".nav-item[data-tab='hoy']").click();
  await expectVisibleHeading(page, "Resumen general");
  await page.locator(".summary-period-customization [data-period-customize]").click();
  await expect(page.locator("[data-period-config-panel]")).toBeVisible();
  await page.locator("[data-period-mode]").selectOption(settings.mode);

  if (settings.mode === "rango") {
    await page.locator("[data-period-start]").fill(settings.start);
    await page.locator("[data-period-end]").fill(settings.end);
  } else if (settings.mode === "anclado") {
    await page.locator("[data-period-interval]").fill(String(settings.interval));
    await page.locator("[data-period-anchor]").fill(settings.anchor);
  }

  await page.locator("[data-period-apply]").click();
  await page.waitForTimeout(1500);
}

async function seedPeriod(period) {
  const snapshot = await context.request.get("http://127.0.0.1:4184/api/state");
  if (!snapshot.ok()) throw new Error(`No se pudo leer estado: HTTP ${snapshot.status()}`);
  const { state, revision } = await snapshot.json();
  const hoy = state.meta.hoyISO;
  const custom = resolveCustomSettings(period, hoy);
  const optionIndex = periodOptions.findIndex((item) => item.id === period.id);
  const categoryId = `demo-cat-${period.id}`;
  const paymentDate = hoy;
  const sourceId = "demo-income-source";

  state.fuentesIngresos ||= [];
  if (!state.fuentesIngresos.some((item) => item.id === sourceId)) {
    state.fuentesIngresos.push({
      id: sourceId,
      nombre: "Ingresos de demostración",
      descripcion: "Fuente creada por la demostración interactiva",
      color: "#0d7a6f",
      activa: true,
      creadoEn: `${hoy}T12:00:00.000Z`
    });
  }

  state.servicios ||= [];
  const serviceId = "demo-service-fisioterapia";
  if (!state.servicios.some((item) => item.id === serviceId)) {
    state.servicios.push({
      id: serviceId,
      nombre: "Terapia de demostración",
      valor: period.income > 0 ? 100000 : 100000,
      duracionMin: 60,
      recargoDomicilio: 0,
      lugar: "Consultorio"
    });
  }

  state.pacientes ||= [];
  const patientId = `demo-patient-${period.id}`;
  if (!state.pacientes.some((item) => item.id === patientId)) {
    state.pacientes.push({
      id: patientId,
      nombre: `Paciente ${period.label}`,
      telefono: "3000000000",
      direccion: "Dirección demostración",
      nota: "Persona creada por el recorrido financiero",
      servicioIds: [serviceId],
      activo: true
    });
  }

  const customConfig = custom.mode === "rango"
    ? {
      opcion: period.id,
      modoPeriodo: "rango",
      intervalo: 1,
      fechaAncla: custom.start,
      customStart: custom.start,
      customEnd: custom.end
    }
    : custom.mode === "anclado"
      ? {
        opcion: period.id,
        modoPeriodo: "anclado",
        intervalo: custom.interval,
        fechaAncla: custom.anchor,
        customStart: null,
        customEnd: null
      }
      : {
        opcion: period.id,
        modoPeriodo: "calendario",
        intervalo: 1,
        fechaAncla: null,
        customStart: null,
        customEnd: null
      };
  const range = resolverPeriodoRango(customConfig, paymentDate);
  const rangeDays = diferenciaDiasISO(range.start, range.end);
  const appointmentDates = [];
  for (let index = 0; index < period.citas; index += 1) {
    const offset = period.citas === 1
      ? 0
      : Math.round(index * rangeDays / (period.citas - 1));
    appointmentDates.push(agregarDiasISO(range.start, offset));
  }
  state.citas ||= [];
  const appointmentIds = [];
  for (let index = 0; index < period.citas; index += 1) {
    const appointmentId = `demo-cita-${period.id}-${index + 1}`;
    appointmentIds.push(appointmentId);
    if (!state.citas.some((item) => item.id === appointmentId)) {
      const startHour = 9 + index;
      state.citas.push({
        id: appointmentId,
        pacienteId: patientId,
        servicioIds: [serviceId],
        fecha: appointmentDates[index],
        inicio: `${String(startHour).padStart(2, "0")}:00`,
        fin: `${String(startHour + 1).padStart(2, "0")}:00`,
        valor: 100000,
        estado: "realizada",
        lugar: "Consultorio",
        nota: `Cita ${index + 1} del periodo ${period.label}`
      });
    }
  }
  const appointmentId = appointmentIds[0];
  const periodId = `period_${range.start}_${range.end}`;
  if (!state.periodosFinancieros.some((item) => item.id === periodId)) {
    state.periodosFinancieros.push({
      id: periodId,
      opcion: period.id,
      etiqueta: range.label,
      inicio: range.start,
      fin: range.end,
      estado: "abierto",
      cerradoEn: null
    });
  }

  if (!state.categoriasGastos.some((item) => item.id === categoryId)) {
    state.categoriasGastos.push({
      id: categoryId,
      nombre: `Gasto ${period.label}`,
      frecuencia: period.id === "1d" ? "Diario"
        : period.id === "7d" ? "Semanal"
        : period.id === "15d" ? "Quincenal"
        : period.id === "1m" ? "Mensual"
        : period.id === "3m" ? "Trimestral"
        : period.id === "6m" ? "Semestral"
        : "Anual",
      tipo: "Trabajo"
    });
  }
  const incomeId = `demo-income-${period.id}-${optionIndex}`;
  if (!state.cobros.some((item) => item.id === incomeId)) {
    state.cobros.push({
    id: incomeId,
    fecha: paymentDate,
    monto: period.income,
    medio: "Nequi",
    pagador: "Demostración FisioClara",
    nota: `Ingreso ${period.label}`,
    esDevolucion: false,
    origen: "manual",
    fuenteIngresoId: sourceId,
    concepto: `Ingreso ${period.label}`,
    periodoId: periodId
    });
  }
  for (const appointmentId of appointmentIds) {
    const appointmentPaymentId = `demo-cita-cobro-${appointmentId}`;
    if (state.cobros.some((item) => item.id === appointmentPaymentId)) continue;
    state.cobros.push({
      id: appointmentPaymentId,
      citaId: appointmentId,
      fecha: paymentDate,
      monto: 100000,
      medio: "Efectivo",
      pagador: `Paciente ${period.label}`,
      nota: "Pago inmediato de cita",
      esDevolucion: false,
      origen: "cita",
      periodoId: periodId
    });
  }
  const firstAppointmentPaymentId = `demo-cita-cobro-${appointmentIds[0]}`;
  const appointmentPaymentId = firstAppointmentPaymentId;
  const expenseId = `demo-expense-${period.id}-${optionIndex}`;
  if (!state.otrosGastos.some((item) => item.id === expenseId)) {
    state.otrosGastos.push({
    id: expenseId,
    categoria: `Gasto ${period.label}`,
    tipo: "Trabajo",
    frecuencia: "Ocasional",
    fecha: paymentDate,
    fechaOcurrencia: paymentDate,
    fechaPago: paymentDate,
    estadoPago: "pagado",
    valor: period.expense,
    nota: `Gasto ${period.label}`,
    periodoId: periodId
    });
  }
  const pendingExpenseId = `demo-expense-pending-${period.id}`;
  if (!state.otrosGastos.some((item) => item.id === pendingExpenseId)) {
    state.otrosGastos.push({
      id: pendingExpenseId,
      categoria: `Gasto ${period.label}`,
      tipo: "Trabajo",
      frecuencia: "Ocasional",
      fecha: paymentDate,
      fechaOcurrencia: paymentDate,
      fechaPago: null,
      estadoPago: "pendiente",
      valor: Math.round(period.expense * 0.2),
      nota: `Gasto pendiente ${period.label}`,
      periodoId: periodId
    });
  }
  const refundId = `demo-refund-${period.id}`;
  if (!state.cobros.some((item) => item.id === refundId)) {
    state.cobros.push({
      id: refundId,
      citaId: appointmentId,
      cobroOrigenId: appointmentPaymentId,
      fecha: paymentDate,
      monto: -Math.round(100000 * 0.1),
      medio: "Efectivo",
      pagador: `Paciente ${period.label}`,
      nota: `Devolución de ${appointmentPaymentId}`,
      esDevolucion: true,
      origen: "cita",
      periodoId: periodId
    });
  }
  const tithe = state.apartados.find((item) => item.id === "apa_diezmo");
  tithe.tipo = "porcentaje";
  tithe.valor = 10;
  tithe.frecuencia = state.categoriasGastos.at(-1).frecuencia;
  tithe.estado = "activa";

  state.config.selectorGlobal.opcion = period.id;
  state.config.selectorGlobal.modoPeriodo = customConfig.modoPeriodo;
  state.config.selectorGlobal.intervalo = customConfig.intervalo;
  state.config.selectorGlobal.fechaAncla = customConfig.fechaAncla;
  state.config.selectorGlobal.customStart = customConfig.customStart;
  state.config.selectorGlobal.customEnd = customConfig.customEnd;
  state.config.selectorGlobal.fechaReferencia = paymentDate;
  state.config.selectorGlobal.ajustesPorPeriodo ||= {};
  state.config.selectorGlobal.ajustesPorPeriodo[period.id] = {
    modoPeriodo: customConfig.modoPeriodo,
    intervalo: customConfig.intervalo,
    fechaAncla: customConfig.fechaAncla,
    customStart: customConfig.customStart,
    customEnd: customConfig.customEnd
  };

  const write = await context.request.put("http://127.0.0.1:4184/api/state", {
    data: { state, expectedRevision: revision }
  });
  if (!write.ok()) {
    const details = await write.text();
    if (write.status() === 409) {
      await page.waitForTimeout(1200);
      return seedPeriod(period);
    }
    throw new Error(`No se pudo sembrar ${period.label}: HTTP ${write.status()} ${details}`);
  }

  const verification = await context.request.get("http://127.0.0.1:4184/api/state");
  if (!verification.ok()) {
    throw new Error(`No se pudo verificar el periodo ${period.label}.`);
  }
  const verified = await verification.json();
  const manualIncome = verified.state.cobros.find(
    (item) => item.id === `demo-income-${period.id}-${optionIndex}`
  );
  const appointmentPayment = verified.state.cobros.find(
    (item) =>
      item.citaId &&
      appointmentIds.includes(item.citaId) &&
      item.origen === "cita" &&
      item.esDevolucion === false
  );
  const expense = verified.state.otrosGastos.find(
    (item) => item.id === `demo-expense-${period.id}-${optionIndex}`
  );
  const pendingExpense = verified.state.otrosGastos.find(
    (item) => item.id === `demo-expense-pending-${period.id}`
  );
  const refund = verified.state.cobros.find(
    (item) => item.id === `demo-refund-${period.id}`
  );
  const periodAppointments = verified.state.citas.filter(
    (item) =>
      item.fecha >= range.start &&
      item.fecha <= range.end &&
      item.servicioIds?.includes("demo-service-fisioterapia")
  );
  const periodAppointmentPayments = verified.state.cobros.filter(
    (item) =>
      item.origen === "cita" &&
      item.esDevolucion === false &&
      item.citaId &&
      item.citaId.startsWith(`demo-cita-${period.id}-`)
  );
  if (
    manualIncome?.origen !== "manual" ||
    manualIncome?.concepto !== `Ingreso ${period.label}` ||
    manualIncome?.periodoId !== periodId ||
    appointmentPayment?.origen !== "cita" ||
    appointmentPayment?.citaId !== appointmentId ||
    appointmentPayment?.monto !== 100000 ||
    appointmentPayment?.periodoId !== periodId ||
    expense?.periodoId !== periodId ||
    pendingExpense?.estadoPago !== "pendiente" ||
    pendingExpense?.fechaPago != null ||
    refund?.esDevolucion !== true ||
    refund?.cobroOrigenId !== appointmentPaymentId ||
    verified.state.apartados.find((item) => item.id === "apa_diezmo")?.valor !== 10
  ) {
    throw new Error(
      `La verificación del periodo ${period.label} falló: ` +
      `manual=${Boolean(manualIncome)}, cita=${Boolean(appointmentPayment)}, ` +
      `gasto=${Boolean(expense)}, pendiente=${Boolean(pendingExpense)}, ` +
      `devolución=${Boolean(refund)}, citas=${periodAppointments.length}/${period.citas}, ` +
      `cobrosCita=${periodAppointmentPayments.length}/${period.citas}`
    );
  }

  await page.reload();
  await page.locator("#btnHeaderSync").waitFor({ state: "visible", timeout: 10000 });
  await page.waitForTimeout(1800);
  await personalizePeriod(period, custom);
  await page.locator('.nav-item[data-tab="hoy"]').click();
  await page.locator(`[data-hoy-per="${period.id}"]`).click();
  await page.waitForTimeout(1200);
}

try {
  await resetState();
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 120000 });
  await pause("Aplicación abierta. Entrando al proceso financiero.");
  await openMoney();
  await pause("Mostrando servicios, personas y citas.");
  await demonstrateAgendaCatalog();
  await pause("Mostrando gestión de fuentes de ingreso.");
  await demonstrateIncomeSource();
  await pause("Mostrando calculadora de gastos.");
  await demonstrateExpenseFormula();
  await pause("Mostrando apartados y aportes.");
  await demonstrateSavingsContribution();

  for (const period of periodOptions) {
    await pause(`Periodo ${period.label}: seleccionando configuración.`);
    await seedPeriod(period);
    await demonstrateAppointment(period);
    await pause(`Periodo ${period.label}: ingreso ${period.income.toLocaleString("es-CO")} COP, gasto ${period.expense.toLocaleString("es-CO")} COP, diezmo 10%.`);
    await page.locator(".nav-item[data-tab='hoy']").click();
    await expectVisibleHeading(page, "Resumen general");
    await page.waitForTimeout(1500);
    await openMoney();
    await page.locator('[data-din-tab="proyecciones"]').click();
    await expectVisibleHeading(page, "Dinero");
    await page.waitForTimeout(1500);
    const closeButton = page.locator("[data-close-financial-period]");
    if (await closeButton.isEnabled()) {
      await pause(`Periodo ${period.label}: cerrando periodo seleccionado.`);
      await closeButton.click();
      await page.locator("#modalBackdrop").waitFor({ state: "visible", timeout: 10000 });
      await page.locator("#btnConfirmAccept").click();
      await page.waitForTimeout(1500);
    }
    await page.locator(".nav-item[data-tab='historial']").click();
    await expectVisibleHeading(page, "Historial");
    await page.waitForTimeout(1500);
    await openMoney();
    await page.waitForTimeout(1500);
  }

  await pause("Mostrando respaldos y exportación.");
  await demonstrateBackup();
  await demonstrateHistoryExport();
  await pause("Demostración terminada. El navegador permanecerá abierto para que pueda explorar.");
  if (process.env.FISIOCLARA_DEMO_KEEP_OPEN === "1") {
    await new Promise(() => {});
  }
} finally {
  if (server) server.kill("SIGTERM");
  if (frontend) frontend.kill("SIGTERM");
  await browser.close();
}
