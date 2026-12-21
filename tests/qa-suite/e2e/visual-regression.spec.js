import playwright from "../../../frontend/node_modules/@playwright/test/index.js";

const { test, expect } = playwright;

test.beforeEach(async ({ request, browserName }, testInfo) => {
  test.skip(
    browserName !== "chromium" || testInfo.project.name !== "chromium",
    "Snapshots visuales aprobados solo para Chromium escritorio"
  );
  const reset = await request.post("/api/state/reset");
  expect(reset.ok()).toBeTruthy();
});

test("visual summary baseline", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#appMain")).toContainText("Ganancia neta");
  await expect(page).toHaveScreenshot("summary.png", {
    fullPage: true,
    maxDiffPixelRatio: 0.03
  });
});

test("visual money baseline", async ({ page }) => {
  await page.goto("/dinero");
  await expect(page.locator("#appMain")).toContainText("Gastos");
  await expect(page).toHaveScreenshot("money.png", {
    fullPage: true,
    maxDiffPixelRatio: 0.03
  });
});
