import playwright from "../../../frontend/node_modules/@playwright/test/index.js";

const { test, expect } = playwright;

test.beforeEach(async ({ request }) => {
  const reset = await request.post("/api/state/reset");
  expect(reset.ok()).toBeTruthy();
});

test("carga el resumen y muestra navegación principal", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#applicationRoot")).not.toHaveClass(/hidden/);
  await expect(page.locator("#appMain")).toContainText("Ganancia del período");
  await expect(page.locator(".nav-item[data-tab=\"agenda\"]")).toBeVisible();
  await expect(page.locator(".nav-item[data-tab=\"dinero\"]")).toBeVisible();
  await expect(page.locator(".nav-item[data-tab=\"historial\"]")).toBeVisible();
});

test("navega entre agenda, dinero e historial sin errores", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/");
  await page.locator(".nav-item[data-tab=\"agenda\"]").click();
  await expect(page).toHaveURL(/\/agenda$/);

  await page.locator(".nav-item[data-tab=\"dinero\"]").click();
  await expect(page).toHaveURL(/\/dinero$/);

  await page.locator(".nav-item[data-tab=\"historial\"]").click();
  await expect(page).toHaveURL(/\/historial$/);

  expect(pageErrors).toEqual([]);
});

test("la interfaz es usable con navegación por teclado", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ||
    document.activeElement?.textContent?.trim());
  expect(focused).toBeTruthy();
});

test("API aislada devuelve estado e integra fórmula", async ({ request }) => {
  const state = await request.get("/api/state");
  expect(state.ok()).toBeTruthy();
  expect((await state.json()).state).toHaveProperty("pacientes");

  const formula = await request.post("/api/expenses/formula/preview", {
    data: { expression: "porcentaje(100000, 10)", variables: {} }
  });
  expect(formula.ok()).toBeTruthy();
  expect((await formula.json()).amount).toBe(10000);
});
