import { expect, prueba as pruebaSinBootstrap } from "./playwright-api.js";
import { prueba, navegarA, leerRemotoEstado } from "./support.js";
import { resolverPeriodoRango } from "../../../frontend/src/core/periods.js";

const periods = ["1d", "7d", "15d", "1m", "3m", "6m", "1y"];

async function registrarMovimientoParaPeriodoActual(pagina, solicitud) {
  const inicial = await leerRemotoEstado(solicitud);
  const rango = resolverPeriodoRango(
    inicial.state.config.selectorGlobal,
    inicial.state.config.selectorGlobal.fechaReferencia || inicial.state.meta.hoyISO
  );
  const estado = structuredClone(inicial.state);
  estado.cobros.push({
    id: `cob_period_close_${Date.now()}`,
    fecha: rango.start,
    monto: 1000,
    medio: "Efectivo",
    pagador: "Prueba de cierre",
    nota: "",
    esDevolucion: false
  });
  const respuesta = await solicitud.put("/api/state", {
    data: { state: estado, expectedRevision: inicial.revision }
  });
  expect(respuesta.ok()).toBeTruthy();
  await pagina.reload();
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  await pagina.locator('[data-din-tab="proyecciones"]').click();
}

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

pruebaSinBootstrap("tabs only replace the session when the active account matches", async ({ page }) => {
  async function abrirSesion(pagina, userId, tabId) {
    await pagina.route("**/api/auth/session", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          authenticated: true,
          configured: true,
          email: `usuario-${userId}@example.com`,
          name: `Usuario ${userId}`,
          userId,
          role: "usuario",
          csrfToken: `csrf-${userId}`
        })
      })
    );
    await pagina.addInitScript((id) => {
      sessionStorage.setItem("fisioclara-tab-id", id);
    }, tabId);
    await pagina.goto("/");
    await expect(pagina.locator("#appMain")).toContainText("Ganancia neta");
  }

  await abrirSesion(page, 1, "a".repeat(32));
  const nombreCuenta = page.locator(".header-badges #headerUserName");
  await expect(nombreCuenta).toHaveText("Usuario 1");
  await expect(nombreCuenta).not.toContainText("@");
  const otraCuenta = await page.context().newPage();
  await abrirSesion(otraCuenta, 2, "b".repeat(32));
  await expect(page.locator("#applicationRoot")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(nombreCuenta).toBeVisible();
  const [nombreBox, iconosBox] = await Promise.all([
    nombreCuenta.boundingBox(),
    page.locator(".header-badges").boundingBox()
  ]);
  expect(nombreBox.x + nombreBox.width).toBeCloseTo(iconosBox.x + iconosBox.width, 0);

  const mismaCuenta = await page.context().newPage();
  await abrirSesion(mismaCuenta, 1, "c".repeat(32));
  await expect(page.locator("#applicationRoot")).toBeHidden();
  await expect(otraCuenta.locator("#applicationRoot")).toBeVisible();
  await expect(mismaCuenta.locator("#applicationRoot")).toBeVisible();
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
  await pagina.locator(".summary-period-customization [data-period-customize]").click();
  await pagina.locator("[data-period-mode]").selectOption("rango");
  await pagina.locator("[data-period-start]").fill("2026-12-10");
  await pagina.locator("[data-period-end]").fill("2027-01-10");
  await pagina.locator("[data-period-apply]").click();

  await expect(pagina.locator("#toast")).toContainText("no se puede cerrar hasta registrar al menos un ingreso o un gasto");
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText("11 dic 2026 al 10 ene 2027");
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  let { state: estado } = await leerRemotoEstado(solicitud);
  expect(estado.config.selectorGlobal).toMatchObject({
    modoPeriodo: "rango",
    customStart: "2026-12-11",
    customEnd: "2027-01-10",
    ajustesPorPeriodo: {
      "1m": { modoPeriodo: "rango", customStart: "2026-12-11", customEnd: "2027-01-10" }
    }
  });
  expect(estado.config.periodCustomizationLock).toBe("period_2026-12-11_2027-01-10");
  await expect(pagina.locator(".summary-period-customization [data-period-customize]")).toBeDisabled();
  await pagina.locator('.nav-item[data-tab="agenda"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await pagina.locator('[data-din-tab="proyecciones"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  await registrarMovimientoParaPeriodoActual(pagina, solicitud);
  await pagina.locator("[data-close-financial-period]").click();
  await pagina.locator("#btnConfirmAccept").click();
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  await expect.poll(async () => {
    ({ state: estado } = await leerRemotoEstado(solicitud));
    return estado.config.periodCustomizationLock;
  }).toBeNull();
  expect(estado.config.periodCustomizationLock).toBeNull();
  await pagina.locator('.nav-item[data-tab="hoy"]').click();
  await expect(pagina.locator(".summary-period-customization [data-period-customize]")).toBeEnabled();

  await pagina.locator('[data-hoy-per="7d"]').click();
  await pagina.locator('[data-period-step="today"]').click();
  const rangoHoy = resolverPeriodoRango(
    { opcion: "7d", modoPeriodo: "calendario" },
    estado.meta.hoyISO
  );
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText(rangoHoy.label);
  let rangoAnclado = rangoHoy;
  while (rangoAnclado.start <= "2027-01-10") {
    await pagina.locator('[data-period-step="next"]').click();
    rangoAnclado = resolverPeriodoRango(
      { opcion: "7d", modoPeriodo: "calendario" },
      rangoAnclado.nextStart
    );
  }
  await pagina.locator(".summary-period-customization [data-period-customize]").click();
  await expect(pagina.locator("[data-period-config-panel]")).toBeVisible();
  await pagina.locator("[data-period-mode]").selectOption("anclado");
  await pagina.locator("[data-period-interval]").fill("2");
  await pagina.locator("[data-period-anchor]").fill(rangoAnclado.start);
  await pagina.locator("[data-period-apply]").click();
  const periodoAnclado = resolverPeriodoRango({
    opcion: "7d",
    modoPeriodo: "anclado",
    intervalo: 2,
    fechaAncla: rangoAnclado.start
  }, rangoAnclado.start);
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText(periodoAnclado.label);
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  ({ state: estado } = await leerRemotoEstado(solicitud));
  expect(estado.config.selectorGlobal).toMatchObject({
    opcion: "7d",
    modoPeriodo: "anclado",
    intervalo: 2,
    fechaAncla: rangoAnclado.start,
    ajustesPorPeriodo: {
      "1m": { modoPeriodo: "rango", customStart: "2027-01-11", customEnd: "2027-02-10" },
      "7d": { modoPeriodo: "anclado", intervalo: 2, fechaAncla: rangoAnclado.start }
    }
  });
  expect(estado.config.periodCustomizationLock).toBe(`period_${periodoAnclado.start}_${periodoAnclado.end}`);

  await pagina.locator('.nav-item[data-tab="agenda"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await pagina.locator('[data-din-tab="proyecciones"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  await registrarMovimientoParaPeriodoActual(pagina, solicitud);
  await pagina.locator("[data-close-financial-period]").click();
  await pagina.locator("#btnConfirmAccept").click();
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  await expect.poll(async () => {
    ({ state: estado } = await leerRemotoEstado(solicitud));
    return estado.config.periodCustomizationLock;
  }).toBeNull();
  expect(estado.config.periodCustomizationLock).toBeNull();
  await pagina.locator('.nav-item[data-tab="hoy"]').click();

  await pagina.locator('[data-hoy-per="1m"]').click();
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText("11 ene al 10 feb 2027");
  await pagina.locator(".summary-period-customization [data-period-customize]").click();
  await expect(pagina.locator("[data-period-config-panel]")).toBeVisible();
  await pagina.locator("[data-period-mode]").selectOption("calendario");
  await pagina.locator("[data-period-apply]").click();
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  ({ state: estado } = await leerRemotoEstado(solicitud));
  expect(estado.config.selectorGlobal.modoPeriodo).toBe("calendario");
});

prueba("period customization appears only in Summary global period controls", async ({ page: pagina }) => {
  const verificarFilaCentrada = async (selector) => {
    const posiciones = await pagina.locator(selector).evaluate((fila) => {
      const bounds = fila.getBoundingClientRect();
      const carrusel = fila.querySelector(".carousel-shell").getBoundingClientRect();
      return {
        filaCentro: bounds.left + bounds.width / 2,
        carruselCentro: carrusel.left + carrusel.width / 2
      };
    });
    expect(Math.abs(posiciones.filaCentro - posiciones.carruselCentro)).toBeLessThan(2);
  };
  const verificarFechaCentrada = async (selector) => {
    const posiciones = await pagina.locator(selector).evaluate((panel) => {
      const bounds = panel.getBoundingClientRect();
      const fecha = panel.querySelector(".period-navigation-shell").getBoundingClientRect();
      return {
        panelCentro: bounds.left + bounds.width / 2,
        fechaCentro: fecha.left + fecha.width / 2
      };
    });
    expect(Math.abs(posiciones.panelCentro - posiciones.fechaCentro)).toBeLessThan(2);
  };
  const verificarPersonalizacionCentrada = async () => {
    const posiciones = await pagina.locator(".summary-toolbar").evaluate((toolbar) => {
      const periodos = toolbar.querySelector(".period-options-control").getBoundingClientRect();
      const acciones = toolbar.querySelector(".summary-period-actions").getBoundingClientRect();
      const personalizar = toolbar.querySelector("[data-period-customize]").getBoundingClientRect();
      const revisar = toolbar.querySelector(".summary-period-review").getBoundingClientRect();
      return {
        periodosCentro: periodos.left + periodos.width / 2,
        accionesCentro: acciones.left + acciones.width / 2,
        personalizarCentro: personalizar.left + personalizar.width / 2,
        revisarCentro: revisar.left + revisar.width / 2,
        botonesMismaFila: Math.abs(personalizar.top - revisar.top) < 2,
        revisarAlLado: revisar.left >= personalizar.right
      };
    });
    expect(Math.abs(posiciones.periodosCentro - posiciones.accionesCentro)).toBeLessThan(2);
    expect(posiciones.botonesMismaFila).toBe(true);
    expect(posiciones.revisarAlLado).toBe(true);
  };
  const personalizar = pagina.locator(".summary-period-customization [data-period-customize]");
  await expect(personalizar).toHaveCount(1);
  await expect(personalizar).toBeVisible();
  await verificarFilaCentrada(".summary-toolbar .period-options-row");
  await pagina.locator('[data-hoy-per="1d"]').click();
  await pagina.locator('.summary-period-navigation [data-period-step="prev"]').click();
  await expect(pagina.locator(".summary-period-review")).toBeVisible();
  await verificarPersonalizacionCentrada();

  await pagina.locator('.nav-item[data-tab="agenda"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  await pagina.locator('[data-ag-tab="citas"]').click();
  await verificarFilaCentrada(".agenda-appointments-toolbar .period-options-row");

  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  for (const pestana of ["ingresos", "gastos", "apartados", "resumen", "proyecciones"]) {
    await pagina.locator(`[data-din-tab="${pestana}"]`).click();
    await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
    await expect(pagina.locator("[data-close-financial-period]")).toHaveCount(
      pestana === "proyecciones" ? 1 : 0
    );
    const filaPeriodo = pestana === "ingresos"
      ? ".income-period-controls .period-options-row"
      : ".money-period-controls .period-options-row";
    await verificarFilaCentrada(filaPeriodo);
    if (pestana !== "proyecciones") {
      await verificarFechaCentrada(
        pestana === "ingresos" ? ".income-period-controls" : ".money-period-controls"
      );
    } else {
      const posiciones = await pagina.locator(".projection-period-controls").evaluate((panel) => {
        const fecha = panel.querySelector(".period-navigation-shell").getBoundingClientRect();
        const cierre = panel.querySelector(".period-close-button, .period-close-status").getBoundingClientRect();
        return {
          fechaWidth: fecha.width,
          cierreWidth: cierre.width,
          fechaCentroY: fecha.top + fecha.height / 2,
          cierreCentroY: cierre.top + cierre.height / 2
        };
      });
      expect(Math.abs(posiciones.fechaWidth - posiciones.cierreWidth)).toBeLessThan(2);
      expect(Math.abs(posiciones.fechaCentroY - posiciones.cierreCentroY)).toBeLessThan(2);
    }
  }

  await pagina.locator('.nav-item[data-tab="hoy"]').click();
  await pagina.setViewportSize({ width: 320, height: 640 });
  const toolbarMobile = await pagina.locator(".summary-toolbar").boundingBox();
  const opcionesMobile = await pagina.locator(".summary-toolbar .period-options-control").boundingBox();
  const personalizarMobile = await personalizar.boundingBox();
  expect(personalizarMobile.y).toBeGreaterThanOrEqual(opcionesMobile.y + opcionesMobile.height);
  expect(personalizarMobile.x + personalizarMobile.width).toBeLessThanOrEqual(
    toolbarMobile.x + toolbarMobile.width
  );
  await verificarFilaCentrada(".summary-toolbar .period-options-row");
  await verificarPersonalizacionCentrada();
  const distribucionPeriodos = await pagina
    .locator(".summary-toolbar .period-options-row .carousel-track")
    .evaluate((track) => {
      const bounds = track.getBoundingClientRect();
      const filas = new Map();
      for (const opcion of track.querySelectorAll(".pill-tab")) {
        const opcionBounds = opcion.getBoundingClientRect();
        const claveFila = Math.round(opcionBounds.top);
        const fila = filas.get(claveFila) || { left: opcionBounds.left, right: opcionBounds.right };
        fila.left = Math.min(fila.left, opcionBounds.left);
        fila.right = Math.max(fila.right, opcionBounds.right);
        filas.set(claveFila, fila);
      }
      return {
        centroTrack: bounds.left + bounds.width / 2,
        anchoContenido: track.scrollWidth,
        anchoTrack: track.clientWidth,
        centrosFilas: [...filas.values()].map((fila) => (fila.left + fila.right) / 2)
      };
    });
  expect(distribucionPeriodos.anchoContenido).toBeLessThanOrEqual(distribucionPeriodos.anchoTrack + 1);
  expect(distribucionPeriodos.centrosFilas).toHaveLength(2);
  for (const centroFila of distribucionPeriodos.centrosFilas) {
    expect(Math.abs(centroFila - distribucionPeriodos.centroTrack)).toBeLessThan(2);
  }
  await personalizar.click();
  await expect(pagina.locator("[data-period-config-panel]")).toBeVisible();
  await expect(pagina.locator("[data-period-config-panel]")).toHaveAttribute("open", "");
  const verificarAccionesVisibles = async () => {
    const bounds = await pagina.evaluate(() => {
      const body = document.querySelector(".period-config-body").getBoundingClientRect();
      const actions = document.querySelector(".period-config-actions").getBoundingClientRect();
      const dialog = document.querySelector(".period-config").getBoundingClientRect();
      return { bodyBottom: body.bottom, actionsTop: actions.top, actionsBottom: actions.bottom, dialogBottom: dialog.bottom };
    });
    expect(bounds.actionsTop).toBeGreaterThanOrEqual(bounds.bodyBottom);
    expect(bounds.actionsBottom).toBeLessThanOrEqual(bounds.dialogBottom);
  };
  await verificarAccionesVisibles();
  await pagina.getByRole("button", { name: "Cancelar" }).click();
  await expect(pagina.locator("[data-period-config-panel]")).not.toHaveAttribute("open", "");
  await pagina.setViewportSize({ width: 320, height: 640 });
  await pagina.locator("[data-period-customize]").click();
  await verificarAccionesVisibles();
  const dialogoMovil = await pagina.locator("[data-period-config-panel]").boundingBox();
  expect(dialogoMovil.x).toBeGreaterThanOrEqual(0);
  expect(dialogoMovil.x + dialogoMovil.width).toBeLessThanOrEqual(320);
  expect(dialogoMovil.y).toBeGreaterThanOrEqual(0);
  expect(dialogoMovil.y + dialogoMovil.height).toBeLessThanOrEqual(640);
  await pagina.keyboard.press("Escape");
  await expect(pagina.locator("[data-period-config-panel]")).not.toHaveAttribute("open", "");

  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await pagina.locator('[data-din-tab="proyecciones"]').click();
  await expect(pagina.locator(".projection-period-controls")).toBeVisible();
  const distribucionMovil = await pagina.locator(".projection-period-controls").evaluate((panel) => {
    const fecha = panel.querySelector(".period-navigation-shell").getBoundingClientRect();
    const cierre = panel.querySelector(".period-close-button, .period-close-status").getBoundingClientRect();
    return {
      fechaBottom: fecha.bottom,
      cierreTop: cierre.top,
      fechaWidth: fecha.width,
      cierreWidth: cierre.width,
      panelLeft: panel.getBoundingClientRect().left,
      panelRight: panel.getBoundingClientRect().right,
      fechaLeft: fecha.left,
      fechaRight: fecha.right,
      cierreLeft: cierre.left,
      cierreRight: cierre.right,
      viewportWidth: document.documentElement.clientWidth,
      documentWidth: document.documentElement.scrollWidth
    };
  });
  expect(distribucionMovil.fechaBottom).toBeLessThanOrEqual(distribucionMovil.cierreTop);
  expect(Math.abs(distribucionMovil.fechaWidth - distribucionMovil.cierreWidth)).toBeLessThan(2);
  expect(distribucionMovil.fechaLeft).toBeGreaterThanOrEqual(distribucionMovil.panelLeft);
  expect(distribucionMovil.fechaRight).toBeLessThanOrEqual(distribucionMovil.panelRight);
  expect(distribucionMovil.cierreLeft).toBeGreaterThanOrEqual(distribucionMovil.panelLeft);
  expect(distribucionMovil.cierreRight).toBeLessThanOrEqual(distribucionMovil.panelRight);
  expect(distribucionMovil.documentWidth).toBeLessThanOrEqual(distribucionMovil.viewportWidth);
});

prueba("main navigation, every period, theme persistence, backup modal and mobile layout", async ({ page: pagina }) => {
  const verificarPeriodosEnDosFilas = async () => {
    const distribucion = await pagina
      .locator(".income-period-controls .carousel-track")
      .evaluate((track) => {
        const bounds = track.getBoundingClientRect();
        const filas = new Map();
        for (const opcion of track.querySelectorAll(".pill-tab")) {
          const opcionBounds = opcion.getBoundingClientRect();
          const fila = Math.round(opcionBounds.top);
          const extremos = filas.get(fila) || { left: opcionBounds.left, right: opcionBounds.right };
          extremos.left = Math.min(extremos.left, opcionBounds.left);
          extremos.right = Math.max(extremos.right, opcionBounds.right);
          filas.set(fila, extremos);
        }
        return {
          display: getComputedStyle(track).display,
          scrollWidth: track.scrollWidth,
          clientWidth: track.clientWidth,
          trackCenter: bounds.left + bounds.width / 2,
          rowCenters: [...filas.values()].map((row) => (row.left + row.right) / 2),
          optionCount: track.querySelectorAll(".pill-tab").length
        };
      });
    expect(distribucion.display).toBe("flex");
    expect(distribucion.scrollWidth).toBeLessThanOrEqual(distribucion.clientWidth + 1);
    expect(distribucion.optionCount).toBe(7);
    expect(distribucion.rowCenters).toHaveLength(2);
    for (const center of distribucion.rowCenters) {
      expect(Math.abs(center - distribucion.trackCenter)).toBeLessThan(2);
    }
  };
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
  const verificarEtiquetasAgendaCentradas = async () => {
    const posiciones = await pagina.locator(".agenda-tabs").evaluate((tabs) =>
      [...tabs.querySelectorAll(".agenda-tab-label")].map((label) => {
        const labelBounds = label.getBoundingClientRect();
        const tabBounds = label.closest(".seg-tab").getBoundingClientRect();
        return {
          text: label.textContent.trim(),
          labelCenter: labelBounds.left + labelBounds.width / 2,
          tabCenter: tabBounds.left + tabBounds.width / 2
        };
      })
    );
    for (const etiqueta of posiciones) {
      expect(Math.abs(etiqueta.labelCenter - etiqueta.tabCenter)).toBeLessThan(2);
    }
  };
  await pagina.setViewportSize({ width: 1024, height: 768 });
  await verificarEtiquetasAgendaCentradas();
  await pagina.setViewportSize({ width: 390, height: 844 });
  await verificarEtiquetasAgendaCentradas();
  for (const [tab, section] of [
    ["personas", ".agenda-people"],
    ["servicios", ".agenda-services"]
  ]) {
    await pagina.locator(`[data-ag-tab="${tab}"]`).click();
    for (const width of [390, 1024]) {
      await pagina.setViewportSize({ width, height: 844 });
      const inset = await pagina.locator(section).evaluate((content) => {
        const bounds = content.getBoundingClientRect();
        const headingText = content.querySelector(".view-section-heading > div").getBoundingClientRect();
        return headingText.left - bounds.left;
      });
      expect(inset).toBeGreaterThanOrEqual(7);
      expect(inset).toBeLessThanOrEqual(9);
    }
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
    await expect(pagina.locator("#toast")).toBeVisible();
    await expect(pagina.locator("#toast")).toContainText(":");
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
  await verificarPeriodosEnDosFilas();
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
  await verificarPeriodosEnDosFilas();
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
          await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
          await pagina.setViewportSize({ width: 390, height: 844 });
          await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
          expect(await pagina.locator(".expense-obligations").count()).toBe(0);
        }
      }
      await pagina.setViewportSize({ width: 320, height: 900 });
      const pestañasDinero = await pagina.locator(".money-tabs").evaluate((navigation) => {
        const last = navigation.querySelector(".seg-tab:last-child");
        navigation.scrollLeft = navigation.scrollWidth;
        const lastBounds = last.getBoundingClientRect();
        const bounds = navigation.getBoundingClientRect();
        return {
          overflowX: getComputedStyle(navigation).overflowX,
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: document.documentElement.clientWidth,
          labelsStayWhole: [...navigation.querySelectorAll(".seg-tab")].every(
            (tab) => getComputedStyle(tab).whiteSpace === "nowrap"
          ),
          lastTabReachable: lastBounds.right <= bounds.right + 1
        };
      });
      expect(pestañasDinero.overflowX).toBe("auto");
      expect(pestañasDinero.documentWidth).toBeLessThanOrEqual(pestañasDinero.viewportWidth);
      expect(pestañasDinero.labelsStayWhole).toBe(true);
      expect(pestañasDinero.lastTabReachable).toBe(true);
    }
  }
});
