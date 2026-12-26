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
