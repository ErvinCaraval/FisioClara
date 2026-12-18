import { expect, prueba as pruebaSinBootstrap } from "./playwright-api.js";
import { prueba, navegarA, leerRemotoEstado } from "./support.js";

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

prueba("main sections support direct URLs, reload, and browser history", async ({ page: pagina }) => {
  await pagina.goto("/");
  await expect(pagina).toHaveURL(/\/resumen$/);
  await expect(pagina.locator('.nav-item[data-tab="hoy"]')).toHaveAttribute("aria-current", "page");

  await pagina.goto("/agenda");
  await expect(pagina).toHaveURL(/\/agenda$/);
  await expect(pagina.locator('.nav-item[data-tab="agenda"]')).toHaveAttribute("aria-current", "page");

  await pagina.reload();
  await expect(pagina.locator('.nav-item[data-tab="agenda"]')).toHaveAttribute("aria-current", "page");

  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await expect(pagina).toHaveURL(/\/dinero$/);
  await expect(pagina.locator('.nav-item[data-tab="dinero"]')).toHaveAttribute("aria-current", "page");

  await pagina.goBack();
  await expect(pagina).toHaveURL(/\/agenda$/);
  await expect(pagina.locator('.nav-item[data-tab="agenda"]')).toHaveAttribute("aria-current", "page");

  await pagina.goForward();
  await expect(pagina).toHaveURL(/\/dinero$/);
  await expect(pagina.locator('.nav-item[data-tab="dinero"]')).toHaveAttribute("aria-current", "page");

  await pagina.goto("/historial");
  await expect(pagina.locator('.nav-item[data-tab="historial"]')).toHaveAttribute("aria-current", "page");
  await expect(pagina.getByRole("heading", { name: "Historial de movimientos" })).toBeVisible();
  await pagina.reload();
  await expect(pagina.locator('.nav-item[data-tab="historial"]')).toHaveAttribute("aria-current", "page");
});

prueba("custom inclusive period ranges are saved and restored from PostgreSQL", async ({ page: pagina, request: solicitud }) => {
  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await pagina.locator("[data-period-customize]").click();
  await pagina.locator("[data-period-mode]").selectOption("rango");
  await pagina.locator("[data-period-start]").fill("2026-12-10");
  await pagina.locator("[data-period-end]").fill("2027-01-10");
  await pagina.locator("[data-period-apply]").click();

  await expect(pagina.locator(".period-navigation-label").first()).toHaveText("10 dic 2026 al 10 ene 2027");
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  let { state: estado } = await leerRemotoEstado(solicitud);
  expect(estado.config.selectorGlobal).toMatchObject({
    modoPeriodo: "rango",
    customStart: "2026-12-10",
    customEnd: "2027-01-10",
    ajustesPorPeriodo: {
      "1m": { modoPeriodo: "rango", customStart: "2026-12-10", customEnd: "2027-01-10" }
    }
  });
  expect(estado.config.periodCustomizationLock).toBe("period_2026-12-10_2027-01-10");
  await expect(pagina.locator("[data-period-customize]")).toBeDisabled();
  await pagina.locator('.nav-item[data-tab="agenda"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await expect(pagina.locator("[data-period-customize]")).toBeDisabled();
  await pagina.locator("[data-close-financial-period]").click();
  await pagina.locator("#btnConfirmAccept").click();
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  ({ state: estado } = await leerRemotoEstado(solicitud));
  expect(estado.config.periodCustomizationLock).toBeNull();
  await pagina.locator('.nav-item[data-tab="hoy"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await expect(pagina.locator("[data-period-customize]")).toBeEnabled();

  await pagina.locator('[data-period-option="7d"]').click();
  await pagina.locator('[data-period-step="today"]').click();
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText("14 al 20 dic 2026");
  await pagina.locator("[data-period-customize]").click();
  await expect(pagina.locator("[data-period-config-panel]")).toBeVisible();
  await pagina.locator("[data-period-mode]").selectOption("anclado");
  await pagina.locator("[data-period-interval]").fill("2");
  await pagina.locator("[data-period-anchor]").fill("2026-12-10");
  await pagina.locator("[data-period-apply]").click();
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText("10 al 23 dic 2026");
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  ({ state: estado } = await leerRemotoEstado(solicitud));
  expect(estado.config.selectorGlobal).toMatchObject({
    opcion: "7d",
    modoPeriodo: "anclado",
    intervalo: 2,
    fechaAncla: "2026-12-10",
    ajustesPorPeriodo: {
      "1m": { modoPeriodo: "rango", customStart: "2027-01-11", customEnd: "2027-02-11" },
      "7d": { modoPeriodo: "anclado", intervalo: 2, fechaAncla: "2026-12-10" }
    }
  });
  expect(estado.config.periodCustomizationLock).toBe("period_2026-12-10_2026-12-23");

  await pagina.locator('.nav-item[data-tab="agenda"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await expect(pagina.locator("[data-period-customize]")).toBeDisabled();
  await pagina.locator("[data-close-financial-period]").click();
  await pagina.locator("#btnConfirmAccept").click();
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  ({ state: estado } = await leerRemotoEstado(solicitud));
  expect(estado.config.periodCustomizationLock).toBeNull();
  await pagina.locator('.nav-item[data-tab="hoy"]').click();

  await pagina.locator('[data-hoy-per="1m"]').click();
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText("11 ene al 11 feb 2027");
  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await pagina.locator("[data-period-customize]").click();
  await expect(pagina.locator("[data-period-config-panel]")).toBeVisible();
  await pagina.locator("[data-period-mode]").selectOption("calendario");
  await pagina.locator("[data-period-apply]").click();
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  ({ state: estado } = await leerRemotoEstado(solicitud));
  expect(estado.config.selectorGlobal.modoPeriodo).toBe("calendario");
});

prueba("period customization appears once in the shared Money navigation", async ({ page: pagina }) => {
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  await pagina.locator('.nav-item[data-tab="agenda"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);

  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(1);
  await expect(pagina.locator("[data-period-customize]")).toBeVisible();
  await pagina.locator("[data-period-customize]").click();
  await expect(pagina.locator("[data-period-config-panel]")).toBeVisible();
  await expect(pagina.locator("[data-period-config-panel]")).toHaveAttribute("open", "");
  await pagina.getByRole("button", { name: "Cancelar" }).click();
  await expect(pagina.locator("[data-period-config-panel]")).not.toHaveAttribute("open", "");
  await pagina.setViewportSize({ width: 320, height: 640 });
  await pagina.locator("[data-period-customize]").click();
  const dialogoMovil = await pagina.locator("[data-period-config-panel]").boundingBox();
  expect(dialogoMovil.x).toBeGreaterThanOrEqual(0);
  expect(dialogoMovil.x + dialogoMovil.width).toBeLessThanOrEqual(320);
  expect(dialogoMovil.y).toBeGreaterThanOrEqual(0);
  expect(dialogoMovil.y + dialogoMovil.height).toBeLessThanOrEqual(640);
  await pagina.keyboard.press("Escape");
  await expect(pagina.locator("[data-period-config-panel]")).not.toHaveAttribute("open", "");

  for (const pestana of ["ingresos", "gastos", "apartados", "resumen"]) {
    await pagina.locator(`[data-din-tab="${pestana}"]`).click();
    await expect(pagina.locator("[data-period-customize]")).toHaveCount(1);
    await expect(pagina.locator("[data-period-customize]")).toBeVisible();
  }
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

  await pagina.setViewportSize({ width: 390, height: 844 });
  await pagina.locator("#btnHeaderBackup").click();
  await expect(pagina.locator("#modalBackdrop")).toBeVisible();
  const modalPadding = await pagina.locator("#modalSheet").evaluate((sheet) => {
    const style = getComputedStyle(sheet);
    return {
      top: Number.parseFloat(style.paddingTop),
      right: Number.parseFloat(style.paddingRight),
      bottom: Number.parseFloat(style.paddingBottom)
    };
  });
  expect(modalPadding.top).toBeGreaterThan(0);
  expect(modalPadding.right).toBeGreaterThan(0);
  expect(modalPadding.bottom).toBeGreaterThan(0);
  await pagina.locator("#modalBackdrop [data-close-modal]").click();
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);

  await expect(pagina.locator(".bottom-nav")).toBeVisible();
  const mobileSpacing = await pagina.evaluate(() => ({
    headerTop: Number.parseFloat(getComputedStyle(document.querySelector(".app-header")).paddingTop),
    mainBottom: Number.parseFloat(getComputedStyle(document.querySelector("#appMain")).paddingBottom),
    navHeight: document.querySelector(".bottom-nav").getBoundingClientRect().height
  }));
  expect(mobileSpacing.headerTop).toBeGreaterThan(0);
  expect(mobileSpacing.mainBottom).toBeGreaterThanOrEqual(88);
  expect(mobileSpacing.navHeight).toBeGreaterThanOrEqual(72);
  const mobileHeader = await pagina.evaluate(() => {
    const title = document.querySelector(".app-title");
    const subtitle = document.querySelector(".app-kicker");
    const logout = document.querySelector(".logout-button");
    return {
      titleHeight: title.getBoundingClientRect().height,
      titleLineHeight: Number.parseFloat(getComputedStyle(title).lineHeight),
      subtitleDisplay: getComputedStyle(subtitle).display,
      logoutHeight: logout.getBoundingClientRect().height
    };
  });
  expect(mobileHeader.titleHeight).toBeLessThanOrEqual(mobileHeader.titleLineHeight + 2);
  expect(mobileHeader.subtitleDisplay).toBe("none");
  expect(mobileHeader.logoutHeight).toBeGreaterThanOrEqual(38);
  const mobilePeriodCarousel = await pagina.locator(".income-period-controls .carousel-track").evaluate((track) => ({
    display: getComputedStyle(track).display,
    scrollWidth: track.scrollWidth,
    clientWidth: track.clientWidth,
    optionCount: track.querySelectorAll(".pill-tab").length
  }));
  expect(mobilePeriodCarousel.display).toBe("flex");
  expect(mobilePeriodCarousel.scrollWidth).toBeGreaterThan(mobilePeriodCarousel.clientWidth);
  expect(mobilePeriodCarousel.optionCount).toBe(7);
  await pagina.setViewportSize({ width: 320, height: 844 });
  const narrowHeader = await pagina.evaluate(() => {
    const title = document.querySelector(".app-title");
    const buttons = [...document.querySelectorAll(".header-badges button")];
    const navigationLabels = [...document.querySelectorAll(".bottom-nav .nav-item span")];
    return {
      titleFits: title.scrollWidth <= title.clientWidth,
      navigationLabelsFit: navigationLabels.every((label) => label.scrollWidth <= label.clientWidth + 1),
      undersizedButtons: buttons.flatMap((button) => {
        const bounds = button.getBoundingClientRect();
        return bounds.width >= 40 && bounds.height >= 44
          ? []
          : [{
              label: button.getAttribute("aria-label") || button.title || button.textContent.trim(),
              width: bounds.width,
              height: bounds.height
            }];
      })
    };
  });
  expect(narrowHeader.titleFits).toBe(true);
  expect(narrowHeader.navigationLabelsFit).toBe(true);
  expect(narrowHeader.undersizedButtons).toEqual([]);
  const narrowPeriodCarousel = await pagina.locator(".income-period-controls .carousel-track").evaluate((track) => ({
    display: getComputedStyle(track).display,
    overflowX: getComputedStyle(track).overflowX,
    scrollWidth: track.scrollWidth,
    clientWidth: track.clientWidth,
    optionCount: track.querySelectorAll(".pill-tab").length
  }));
  expect(narrowPeriodCarousel.display).toBe("flex");
  expect(narrowPeriodCarousel.overflowX).toBe("auto");
  expect(narrowPeriodCarousel.scrollWidth).toBeGreaterThan(narrowPeriodCarousel.clientWidth);
  expect(narrowPeriodCarousel.optionCount).toBe(7);
  await pagina.setViewportSize({ width: 390, height: 844 });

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
          const movimientosDesktop = await pagina.locator(".expense-movements").boundingBox();
          expect(await pagina.locator(".expense-obligations").count()).toBe(0);
          expect(movimientosDesktop.y).toBeGreaterThanOrEqual(resumenDesktop.y + resumenDesktop.height);
          const personalizarDesktop = await pagina.locator(".period-customize-trigger").boundingBox();
          const frecuenciaDesktop = await pagina.locator("[data-period-scope]").first().boundingBox();
          const ajustesPeriodoDesktop = await pagina.locator(".money-period-settings").boundingBox();
          expect(personalizarDesktop.y + personalizarDesktop.height).toBeLessThanOrEqual(frecuenciaDesktop.y);
          expect(Math.abs(
            personalizarDesktop.x + personalizarDesktop.width -
            ajustesPeriodoDesktop.x - ajustesPeriodoDesktop.width
          )).toBeLessThan(2);

          await pagina.setViewportSize({ width: 390, height: 844 });
          const personalizarMobile = await pagina.locator(".period-customize-trigger").boundingBox();
          const frecuenciaMobile = await pagina.locator("[data-period-scope]").first().boundingBox();
          const ajustesPeriodoMobile = await pagina.locator(".money-period-settings").boundingBox();
          expect(personalizarMobile.y + personalizarMobile.height).toBeLessThanOrEqual(frecuenciaMobile.y);
          expect(Math.abs(
            personalizarMobile.x + personalizarMobile.width -
            ajustesPeriodoMobile.x - ajustesPeriodoMobile.width
          )).toBeLessThan(2);
          expect(await pagina.locator(".expense-obligations").count()).toBe(0);
        }
      }
    }
  }
});
