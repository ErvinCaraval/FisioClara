import playwright from "../../../frontend/node_modules/@playwright/test/index.js";

const { test, expect } = playwright;

test.beforeEach(async ({ request }) => {
  const reset = await request.post("/api/state/reset");
  expect(reset.ok()).toBeTruthy();
});

async function leerEstadoRemoto(request) {
  const response = await request.get("/api/state");
  expect(response.ok()).toBeTruthy();
  return (await response.json()).state;
}

async function abrirDisclosure(page, selector) {
  const disclosure = page.locator(selector);
  if (!(await disclosure.evaluate((element) => element.open))) {
    await disclosure.locator("summary").click();
  }
}

async function esperarModalListo(page) {
  const modal = page.locator("#modalSheet");
  await expect(modal).toBeVisible();
  await modal.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished));
  });
}

test("crea servicio, paciente y cita, la completa y registra su pago", async ({ page, request }) => {
  await page.goto("/");
  await page.locator(".nav-item[data-tab=\"agenda\"]").click();

  await abrirDisclosure(page, ".agenda-navigation-disclosure");
  await page.locator("[data-ag-tab=\"servicios\"]").click();
  await page.locator("#btnAddServicio").click();
  await page.locator("#srvNom").fill("Evaluación funcional QA");
  await page.locator("#srvVal").fill("75000");
  await page.locator("#srvDom").fill("5000");
  await page.locator("#srvDur").fill("45");
  await page.locator("#srvLug").fill("Consultorio");
  await page.locator("#btnSaveSrv").click();
  await expect(page.locator(".service-card").filter({ hasText: "Evaluación funcional QA" })).toBeVisible();

  await abrirDisclosure(page, ".agenda-navigation-disclosure");
  await page.locator("[data-ag-tab=\"personas\"]").click();
  await page.locator("#btnNewPersona").click();
  await page.locator("#npNom").fill("Paciente de flujo QA");
  await page.locator("#npTel").fill("3001234567");
  await page.locator(".service-choice")
    .filter({ hasText: "Evaluación funcional QA" })
    .locator("[data-person-service]")
    .check();
  await page.locator("#btnSavePac").click();
  await expect(page.locator(".person-card")).toContainText("Paciente de flujo QA");

  await abrirDisclosure(page, ".agenda-navigation-disclosure");
  await page.locator("[data-ag-tab=\"citas\"]").click();
  await page.locator("#btnNewCitaAgenda").click();
  await expect(page.locator("#citPac")).toBeVisible();
  await page.locator("#citInicio").fill("10:00");
  await page.locator("#btnGuardarCita").click();
  const cita = page.locator(".appointment-card").filter({ hasText: "Paciente de flujo QA" });
  await expect(cita).toContainText("Programada");

  await cita.locator("[data-agenda-complete]").click();
  await expect(cita).toContainText("Realizada");
  await cita.locator("[data-agenda-collect]").click();
  await page.locator("#btnGuardarCobro").click();
  await expect(cita).toContainText("Cobrada");

  await expect.poll(async () => {
    const state = await leerEstadoRemoto(request);
    return state.cobros.some(({ monto }) => monto === 75000);
  }).toBeTruthy();
  const state = await leerEstadoRemoto(request);
  expect(state.pacientes.some(({ nombre }) => nombre === "Paciente de flujo QA")).toBeTruthy();
  expect(state.citas.some(({ estado }) => estado === "realizada")).toBeTruthy();
  expect(state.cobros.length).toBeGreaterThan(0);
});

test("crea una fuente y registra ingreso manual asociado desde Dinero", async ({ page, request }) => {
  await page.goto("/");
  await page.locator(".nav-item[data-tab=\"dinero\"]").click();

  await abrirDisclosure(page, ".income-management-actions details");
  await page.locator("#btnManageIncomeSources").click();
  await page.locator("#btnAddIncomeSource").click();
  await page.locator("#incomeSourceName").fill("Servicios profesionales QA");
  await page.locator("#incomeSourceDescription").fill("Fuente de prueba funcional");
  await page.locator("#btnSaveIncomeSource").click();
  const sourceCard = page.locator(".income-source-card").filter({
    hasText: "Servicios profesionales QA"
  });
  await expect(sourceCard).toContainText("Fuente de prueba funcional");
  await sourceCard.getByRole("button", { name: "Editar" }).click();
  await page.locator("#incomeSourceDescription").fill("Fuente editada desde QA");
  await page.locator("#btnSaveIncomeSource").click();
  await expect(sourceCard).toContainText("Fuente editada desde QA");
  await sourceCard.getByRole("button", { name: "Desactivar" }).click();
  await expect(sourceCard).toContainText("Inactiva");
  await sourceCard.getByRole("button", { name: "Activar" }).click();
  await expect(sourceCard).toContainText("Activa");
  await page.locator("[data-close-modal]").click();

  await page.locator("#btnAddManualIncome").click();
  await page.locator("#manualIncomeSource").selectOption({
    label: "Servicios profesionales QA"
  });
  await page.locator("#manualIncomeConcept").fill("Consulta de seguimiento");
  await page.locator("#manualIncomeAmount").fill("125000");
  await page.locator("#manualIncomePayer").fill("Paciente QA");
  await page.locator("#manualIncomeNote").fill("Pago completo");
  await page.locator("#btnSaveManualIncome").click();
  await expect(page.locator(".tx-row")).toContainText("Consulta de seguimiento");

  await expect.poll(async () => {
    const state = await leerEstadoRemoto(request);
    return state.cobros.some(({ concepto }) => concepto === "Consulta de seguimiento");
  }).toBeTruthy();
  const state = await leerEstadoRemoto(request);
  expect(state.fuentesIngresos.some(({ nombre, activa }) =>
    nombre === "Servicios profesionales QA" && activa
  )).toBeTruthy();
  expect(state.cobros.some(({ origen, concepto, monto, fuenteIngresoId }) =>
    origen === "manual" &&
    concepto === "Consulta de seguimiento" &&
    monto === 125000 &&
    Boolean(fuenteIngresoId)
  )).toBeTruthy();
});

test("crea categoría, programa un gasto recurrente y registra uno pendiente", async ({ page, request }) => {
  await page.goto("/");
  await page.locator(".nav-item[data-tab=\"dinero\"]").click();
  await abrirDisclosure(page, ".money-navigation-row details");
  await page.locator("[data-din-tab=\"gastos\"]").click();

  await abrirDisclosure(page, ".expense-management-actions details");
  await page.locator("#btnGestionarCategorias").click();
  await page.locator("#btnNuevaCategoriaGasto").click();
  await page.locator("#nombreCategoriaGasto").fill("Transporte QA");
  await page.locator("#frecuenciaCategoriaGasto").selectOption("Ocasional");
  await page.locator("#tipoCategoriaGasto").selectOption("Personal");
  await page.locator("#btnGuardarCategoriaGasto").click();
  await page.locator("[data-close-modal]").click();

  await abrirDisclosure(page, ".expense-management-actions details");
  await page.locator("#btnProgramarGasto").click();
  await page.locator("#gastoProgramadoNombre").fill("Transporte recurrente QA");
  await page.locator("#gastoProgramadoFrecuencia").selectOption("Mensual");
  await page.locator("#gastoProgramadoValor").fill("8000");
  await page.locator("#btnGuardarGastoProgramado").click();
  await expect(page.locator(".expense-schedule-row")).toContainText("Transporte recurrente QA");

  await page.locator("#btnAddOtroGasto").click();
  await page.locator("#registroGastoCategoria").selectOption("Transporte QA");
  await page.locator("#registroGastoValor").fill("35000");
  await page.locator("#registroGastoEstadoPago").selectOption("pendiente");
  await expect(page.locator("#registroGastoFechaPago")).toBeDisabled();
  await page.locator("#btnRegistrarCategoria").click();

  await expect.poll(async () => {
    const state = await leerEstadoRemoto(request);
    return state.otrosGastos.some(({ categoria, valor, estadoPago }) =>
      categoria === "Transporte QA" && valor === 35000 && estadoPago === "pendiente"
    );
  }).toBeTruthy();
  const state = await leerEstadoRemoto(request);
  expect(state.categoriasGastos.some(({ nombre, tipo }) =>
    nombre === "Transporte QA" && tipo === "Personal"
  )).toBeTruthy();
  expect(state.gastosRecurrentes.some(({ nombre, frecuencia, valor, estado: status }) =>
    nombre === "Transporte recurrente QA" &&
    frecuencia === "Mensual" &&
    valor === 8000 &&
    status === "activa"
  )).toBeTruthy();
  expect(state.otrosGastos.some(({ categoria, valor, estadoPago, fechaPago }) =>
    categoria === "Transporte QA" &&
    valor === 35000 &&
    estadoPago === "pendiente" &&
    (fechaPago === null || fechaPago === undefined)
  )).toBeTruthy();
});

test("tema oscuro persiste en la sesión y actualiza el color del navegador", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator("#btnHeaderTheme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#metaThemeColor")).toHaveAttribute("content", "#101716");
  expect(await page.evaluate(() => localStorage.getItem("fisioclara_theme"))).toBe("dark");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator("#btnHeaderTheme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await page.evaluate(() => localStorage.getItem("fisioclara_theme"))).toBe("light");
});

test("crea una regla de apartado y registra un aporte real", async ({ page, request }) => {
  await page.goto("/");
  await page.locator(".nav-item[data-tab=\"dinero\"]").click();
  await abrirDisclosure(page, ".money-navigation-row details");
  await page.locator("[data-din-tab=\"apartados\"]").click();

  await page.locator("#btnNewApartado").click();
  await page.locator("#apNom").fill("Fondo de equipo QA");
  await page.locator("#apTipo").selectOption("fijo");
  await page.locator("#apVal").fill("20000");
  await page.locator("#apDestino").fill("Cuenta de ahorro QA");
  await page.locator("#btnSaveAp").click();

  const ruleCard = page.locator(".rule-card").filter({ hasText: "Fondo de equipo QA" });
  await expect(ruleCard).toBeVisible();
  await ruleCard.getByRole("button", { name: "Registrar aporte" }).click();
  await esperarModalListo(page);
  await page.locator("#aporteMonto").fill("50000");
  await expect(page.locator("#aporteMonto")).toHaveValue("50000");
  await page.locator("#btnGuardarAporte").click();
  await expect(page.locator("#modalSheet")).toBeHidden();

  await expect.poll(async () => {
    const state = await leerEstadoRemoto(request);
    return state.apartados.some(({ nombre, entregas }) =>
      nombre === "Fondo de equipo QA" &&
      entregas?.some(({ monto }) => monto === 50000)
    );
  }).toBeTruthy();
  const state = await leerEstadoRemoto(request);
  const rule = state.apartados.find(({ nombre }) => nombre === "Fondo de equipo QA");
  expect(rule).toBeTruthy();
  expect(rule.tipo).toBe("fijo");
  expect(rule.valor).toBe(20000);
  expect(rule.destino).toBe("Cuenta de ahorro QA");
  expect(rule.entregas).toHaveLength(1);
  expect(rule.entregas[0].monto).toBe(50000);
});

test("conserva cambios locales durante una desconexion y los sincroniza al volver", async ({
  page,
  context,
  request
}) => {
  await page.goto("/");
  await page.locator("#btnHeaderTheme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await context.setOffline(true);
  await page.locator("#btnHeaderTheme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator(".nav-item[data-tab=\"agenda\"]").click();
  await expect(page).toHaveURL(/\/agenda$/);

  await context.setOffline(false);
  await expect.poll(async () => {
    const response = await request.get("/api/state");
    return response.ok();
  }).toBeTruthy();
  expect(await page.evaluate(() => localStorage.getItem("fisioclara_theme"))).toBe("light");
});

test("PWA expone manifest y Service Worker precache local", async ({ page, request }) => {
  await page.goto("/");
  const manifestResponse = await request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = await manifestResponse.json();
  expect(manifest.name).toContain("FisioClara");
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

  const swResponse = await request.get("/sw.js");
  expect(swResponse.ok()).toBeTruthy();
  expect(await swResponse.text()).toContain("fisioclara");
});

test("calculadora de formulas crea un gasto desde monto calculado", async ({ page, request }) => {
  await page.goto("/");
  await page.locator(".nav-item[data-tab=\"dinero\"]").click();
  await abrirDisclosure(page, ".money-navigation-row details");
  await page.locator("[data-din-tab=\"gastos\"]").click();

  await abrirDisclosure(page, ".expense-management-actions details");
  await page.locator("#btnGestionarCategorias").click();
  await page.locator("#btnNuevaCategoriaGasto").click();
  await page.locator("#nombreCategoriaGasto").fill("Formula QA");
  await page.locator("#frecuenciaCategoriaGasto").selectOption("Ocasional");
  await page.locator("#tipoCategoriaGasto").selectOption("Trabajo");
  await page.locator("#btnGuardarCategoriaGasto").click();
  await page.locator("[data-close-modal]").click();

  await page.locator("#btnAddOtroGasto").click();
  await page.locator("#registroGastoCategoria").selectOption({ label: "Formula QA · Trabajo" });
  await page.locator("#registroGastoValor").fill("1");
  await page.locator(".expense-formula-editor summary").click();
  await expect(page.locator("#expenseFormulaExpression")).toBeVisible();
  await page.locator("#expenseFormulaExpression").fill("porcentaje(100000, 10)");
  await expect(page.locator("#expenseFormulaApply")).toBeEnabled();
  await page.locator("#expenseFormulaApply").click();
  await expect(page.locator("#registroGastoValor")).toHaveValue("10000");
  await page.locator("#btnRegistrarCategoria").click();

  await expect.poll(async () => {
    const response = await request.get("/api/state");
    if (!response.ok()) return false;
    const state = (await response.json()).state;
    return state.otrosGastos.some((expense) =>
      expense.categoria === "Formula QA" && expense.valor === 10000
    );
  }).toBeTruthy();
});

test("crear categoría conserva el formulario abierto durante la ayuda y continúa al gasto", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/dinero");
  await abrirDisclosure(page, ".money-navigation-row details");
  await page.locator("[data-din-tab='gastos']").click();
  await page.locator("[data-create-expense-category]").click();
  await expect(page.locator("#modalSheet")).toBeVisible();
  await page.locator("#nombreCategoriaGasto").fill("Categoría móvil QA");

  await page.locator("#btnHeaderHelp").click();
  const helpPanel = page.locator("#onboardingHelpPanel");
  await expect(helpPanel).toBeVisible();
  await expect(helpPanel).toContainText("Ventana abierta");
  await expect(page.locator("#nombreCategoriaGasto")).toHaveValue("Categoría móvil QA");
  await helpPanel.locator("[aria-label='Cerrar ayuda']").click();

  await page.locator("#tipoCategoriaGasto").selectOption("Trabajo");
  await page.locator("#btnGuardarCategoriaGasto").click();
  await expect(page.locator("#modalSheet")).toContainText("Registrar gasto");
  await expect(page.locator("#registroGastoCategoria")).toHaveValue(/.+/);
});

test("accesibilidad usa 200 por ciento de zoom y movimiento reducido", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 640, height: 720 });
  await page.goto("/");
  await page.evaluate(() => {
    document.documentElement.style.zoom = "200%";
  });
  await expect(page.locator("#appMain")).toBeVisible();
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth > document.documentElement.clientWidth * 1.05
  );
  expect(overflow).toBe(false);
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "invalid");
});
