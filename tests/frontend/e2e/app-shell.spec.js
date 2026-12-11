import { expect, prueba as pruebaSinBootstrap } from "./playwright-api.js";
import { prueba, navegarA } from "./support.js";

const periods = ["1d", "7d", "15d", "1m", "3m", "6m", "1y"];

pruebaSinBootstrap("unauthenticated visitors only see the Google login gate", async ({ page }) => {
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        authenticated: false,
        configured: false,
        email: null,
        name: null,
        csrfToken: null
      })
    })
  );
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Inicia sesión" })).toBeVisible();
  await expect(page.locator("#applicationRoot")).toBeHidden();
  await expect(page.locator("#googleLoginButton")).toBeHidden();
  await expect(page.locator("#loginSetupMessage")).toContainText("no está configurado");
});

prueba("main navigation, every period, theme persistence, backup modal and mobile layout", async ({ page: pagina }) => {
  await expect(pagina.getByRole("heading", { name: "Resumen general" })).toBeVisible();
  await expect(pagina.locator("#appMain")).not.toHaveAttribute("aria-busy", "true");
  await pagina.keyboard.press("Tab");
  await expect(pagina.locator(".skip-link")).toBeFocused();
  await pagina.keyboard.press("Enter");
  await expect(pagina.locator("#appMain")).toBeFocused();

  for (const periodo of periods) {
    const opcion = pagina.locator(`[data-hoy-per="${periodo}"]`);
    await opcion.click();
    await expect(opcion).toHaveAttribute("aria-selected", "true");
  }
  await pagina.locator('[data-hoy-per="1d"]').focus();
  await pagina.keyboard.press("ArrowRight");
  await expect(pagina.locator('[data-hoy-per="7d"]')).toHaveAttribute("aria-selected", "true");
  await expect(pagina.locator('[data-hoy-per="7d"]')).toBeFocused();

  await pagina.locator("#btnHoyVerAgenda").click();
  await expect(pagina.locator('[data-ag-tab="citas"]')).toHaveAttribute("aria-selected", "true");
  for (const periodo of periods) {
    const opcion = pagina.locator(`[data-agenda-view="${periodo}"]`);
    await opcion.click();
    await expect(opcion).toHaveAttribute("aria-selected", "true");
  }
  for (const pestana of ["personas", "servicios", "citas"]) {
    await pagina.locator(`[data-ag-tab="${pestana}"]`).click();
    await expect(pagina.locator(`[data-ag-tab="${pestana}"]`)).toHaveAttribute("aria-selected", "true");
  }

  await navegarA(pagina, "dinero");
  for (const [pestana, etiqueta] of [
    ["ingresos", "Ingresos"],
    ["gastos", "Gastos"],
    ["apartados", "Apartados"],
    ["resumen", "Análisis"]
  ]) {
    const pestanaBoton = pagina.locator(`[data-din-tab="${pestana}"]`);
    await pestanaBoton.click();
    await expect(pestanaBoton).toHaveAttribute("aria-selected", "true");
    await expect(pagina.locator("#headerSubtitle")).toContainText(etiqueta);
  }

  await pagina.locator('[data-din-tab="ingresos"]').click();
  for (const periodo of periods) {
    const opcion = pagina.locator(`[data-period-option="${periodo}"]`);
    await opcion.click();
    await expect(opcion).toHaveClass(/active/);
  }
  const periodoEtiqueta = pagina.locator(".period-navigation-label").first();
  const actualRango = await periodoEtiqueta.textContent();
  await pagina.locator('[data-period-step="next"]').first().click();
  await expect(periodoEtiqueta).not.toHaveText(actualRango);
  await pagina.locator('[data-period-step="prev"]').first().click();
  await expect(periodoEtiqueta).toHaveText(actualRango);

  await pagina.locator("#btnHeaderTheme").click();
  const tema = await pagina.locator("html").getAttribute("data-theme");
  expect(tema).toBe("dark");
  await pagina.reload();
  await expect(pagina.locator("html")).toHaveAttribute("data-theme", "dark");
  await pagina.locator("#btnHeaderTheme").click();
  await expect(pagina.locator("html")).toHaveAttribute("data-theme", "light");

  await pagina.locator("#btnHeaderBackup").click();
  await expect(pagina.locator("#modalBackdrop")).toBeVisible();
  await pagina.locator("#modalBackdrop [data-close-modal]").click();
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);

  await pagina.setViewportSize({ width: 390, height: 844 });
  await expect(pagina.locator(".bottom-nav")).toBeVisible();

  const verificarNoHorizontalDesbordamiento = async () => {
    const widths = await pagina.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      main: document.querySelector("#appMain").scrollWidth,
      mainViewport: document.querySelector("#appMain").clientWidth
    }));
    expect(widths.document).toBeLessThanOrEqual(widths.viewport);
    expect(widths.body).toBeLessThanOrEqual(widths.viewport);
    expect(widths.main).toBeLessThanOrEqual(widths.mainViewport);
  };
  const adaptableWidths = [320, 390, 768, 1024, 1440];
  for (const ancho of adaptableWidths) {
    await pagina.setViewportSize({ width: ancho, height: 900 });
    await verificarNoHorizontalDesbordamiento();
  }

  for (const pestana of ["hoy", "agenda", "dinero"]) {
    await pagina.locator(`.nav-item[data-tab="${pestana}"]`).click();
    await expect(pagina.locator(`.nav-item[data-tab="${pestana}"]`)).toHaveAttribute("aria-current", "page");
    for (const ancho of [320, 390, 768, 1024, 1440]) {
      await pagina.setViewportSize({ width: ancho, height: 900 });
      await verificarNoHorizontalDesbordamiento();
    }
    if (pestana === "agenda") {
      for (const section of ["citas", "personas", "servicios"]) {
        await pagina.locator(`[data-ag-tab="${section}"]`).click();
        for (const ancho of adaptableWidths) {
          await pagina.setViewportSize({ width: ancho, height: 900 });
          await verificarNoHorizontalDesbordamiento();
        }
      }
    }
    if (pestana === "dinero") {
      for (const section of ["ingresos", "gastos", "apartados", "resumen"]) {
        await pagina.locator(`[data-din-tab="${section}"]`).click();
        for (const ancho of adaptableWidths) {
          await pagina.setViewportSize({ width: ancho, height: 900 });
          await verificarNoHorizontalDesbordamiento();
        }
        if (section === "gastos") {
          await pagina.setViewportSize({ width: 1440, height: 900 });
          const resumenDesktop = await pagina.locator(".expense-summary").boundingBox();
          const obligacionesDesktop = await pagina.locator(".expense-obligations").boundingBox();
          const movimientosDesktop = await pagina.locator(".expense-movements").boundingBox();
          expect(Math.abs(resumenDesktop.y - obligacionesDesktop.y)).toBeLessThan(2);
          expect(movimientosDesktop.y).toBeGreaterThanOrEqual(
            Math.max(resumenDesktop.y + resumenDesktop.height, obligacionesDesktop.y + obligacionesDesktop.height)
          );

          await pagina.setViewportSize({ width: 390, height: 844 });
          const resumenMobile = await pagina.locator(".expense-summary").boundingBox();
          const obligacionesMobile = await pagina.locator(".expense-obligations").boundingBox();
          const movimientosMobile = await pagina.locator(".expense-movements").boundingBox();
          expect(obligacionesMobile.y).toBeGreaterThan(resumenMobile.y);
          expect(movimientosMobile.y).toBeGreaterThan(obligacionesMobile.y);
        }
      }
    }
  }
});
