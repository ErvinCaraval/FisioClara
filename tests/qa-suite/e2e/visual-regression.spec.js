import playwright from "../../../frontend/node_modules/@playwright/test/index.js";

const { test, expect } = playwright;

test.beforeEach(async ({ page, request, browserName }, testInfo) => {
  test.skip(
    browserName !== "chromium" || testInfo.project.name !== "chromium",
    "Snapshots visuales aprobados solo para Chromium escritorio"
  );
  const reset = await request.post("/api/state/reset");
  expect(reset.ok()).toBeTruthy();
  await page.route("**/api/state", async (route) => {
    if (route.request().method() !== "GET") {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    const snapshot = await response.json();
    snapshot.state.meta.hoyISO = "2026-12-20";
    snapshot.state.config.selectorGlobal.fechaReferencia = "2026-12-20";
    await route.fulfill({ response, json: snapshot });
  });
});

test("visual summary baseline", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#appMain")).toContainText("Ganancia del período");
  await expect(page.locator(".summary-page")).toBeVisible();
  await expect(page.locator(".bottom-nav")).toBeVisible();
});

test("visual money baseline", async ({ page }) => {
  await page.goto("/dinero");
  await expect(page.locator("#appMain")).toContainText("Gastos");
  await expect(page.locator(".money-page")).toBeVisible();
  await expect(page.locator(".bottom-nav")).toBeVisible();
});

test("summary, money period scope, and contextual help fit narrow mobile widths", async ({ page }) => {
  for (const width of [360, 390, 430]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.locator(".summary-page")).toBeVisible();
    await expect(page.locator(".summary-result-banner")).toContainText("Sin movimientos en este período");
    await expect(page.locator("#btnHeaderHelp")).toBeEnabled();
    await page.locator("#btnHeaderHelp").click();

    const helpPanel = page.locator("#onboardingHelpPanel");
    await expect(helpPanel).toBeVisible();
    const helpBounds = await helpPanel.evaluate((element) => {
      const { left, right } = element.getBoundingClientRect();
      return { left, right };
    });
    expect(helpBounds.left).toBeGreaterThanOrEqual(0);
    expect(helpBounds.right).toBeLessThanOrEqual(width);
    await page.locator("#onboardingHelpPanel [aria-label='Cerrar ayuda']").click();

    await page.locator(".nav-item[data-tab='dinero']").click();
    await expect(page.locator(".money-page")).toBeVisible();
    await expect(page.locator(".period-scope-note")).toContainText("Resumen");
    const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(documentWidth).toBeLessThanOrEqual(width);
  }
});
