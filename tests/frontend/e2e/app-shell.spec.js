import { expect, prueba as pruebaSinBootstrap } from "./playwright-api.js";
import {
  prueba,
  navegarA,
  leerRemotoEstado,
  esperarForRemotoEstado
} from "./support.js";
import { agregarDiasISO, resolverPeriodoRango } from "../../../frontend/src/core/periods.js";

const periods = ["1d", "7d", "15d", "1m", "3m", "6m", "1y"];

pruebaSinBootstrap("does not flash the login page while the session is being verified", async ({ page }) => {
  let resolverSesion;
  const sesionPendiente = new Promise((resolve) => {
    resolverSesion = resolve;
  });
  await page.route("**/api/auth/session", async (route) => {
    await sesionPendiente;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        authenticated: true,
        configured: true,
        email: "usuario@example.com",
        name: "Usuario",
        userId: 1,
        role: "usuario",
        csrfToken: "csrf-test"
      })
    });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#authLoading")).toBeVisible();
  await expect(page.locator("#authGate")).toBeHidden();
  resolverSesion();
  await expect(page.locator("#authLoading")).toBeHidden();
  await expect(page.locator("#applicationRoot")).toBeVisible();
});

async function asegurarDisclosureAbierto(pagina, disclosure, contenido) {
  const viewport = pagina.viewportSize();
  if (viewport && viewport.width <= 767) {
    await pagina.evaluate(() => new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    }));
    for (let intento = 0; intento < 6; intento += 1) {
      if (await disclosure.evaluate((element) => element.open)) break;
      await expect(disclosure.locator("summary")).toBeVisible();
      await disclosure.locator("summary").click();
      await pagina.waitForTimeout(50);
    }
  } else if (!(await disclosure.evaluate((element) => element.open))) {
    await disclosure.evaluate((element) => {
      element.open = true;
    });
  }
  await expect(disclosure).toHaveJSProperty("open", true);
  await expect(contenido).toBeVisible();
}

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
  await pagina.locator('[data-din-tab="resumen"]').click();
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
  await expect(page.locator("#googleLoginButton")).toHaveAttribute("href", /returnTo=%2Fresumen/);
  await expect(page.locator("#loginPitch")).toBeVisible();
  await expect(page.getByText("Agenda y pacientes en orden")).toBeVisible();
  await expect(page.getByRole("link", { name: "Privacidad" })).toBeVisible();
  await expect(page.locator(".login-card")).toHaveCSS("animation-name", "login-card-enter");
  await expect(page.locator(".login-access-mark svg")).toHaveCSS("animation-name", "login-heartbeat");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".login-card")).toHaveCSS("animation-name", "none");
  await expect(page.locator(".login-access-mark svg")).toHaveCSS("animation-name", "none");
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
    await expect(pagina.locator("#appMain")).toContainText("Ganancia del período");
  }

  await abrirSesion(page, 1, "a".repeat(32));
  const nombreCuenta = page.locator(".header-badges #headerUserName");
  await expect(nombreCuenta).toHaveText("Usuario 1");
  await expect(nombreCuenta).not.toContainText("@");
  const otraCuenta = await page.context().newPage();
  await abrirSesion(otraCuenta, 2, "b".repeat(32));
  await expect(page.locator("#applicationRoot")).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(nombreCuenta).toBeVisible();
  const [nombreBox, iconosBox, syncBox, logoutBox] = await Promise.all([
    nombreCuenta.boundingBox(),
    page.locator(".header-badges").boundingBox(),
    page.locator("#btnHeaderSync").boundingBox(),
    page.locator("#btnLogout").boundingBox()
  ]);
  expect(nombreBox.x + nombreBox.width).toBeCloseTo(iconosBox.x + iconosBox.width, 0);
  expect(Math.abs(syncBox.y - logoutBox.y)).toBeLessThan(1);
  expect(nombreBox.y).toBeGreaterThan(syncBox.y + syncBox.height - 1);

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
  const estadoInicial = await leerRemotoEstado(solicitud);
  const hoy = estadoInicial.state.meta.hoyISO;
  await pagina.locator(".summary-period-customization [data-period-customize]").click();
  await pagina.locator("[data-period-mode]").selectOption("rango");
  await pagina.locator("[data-period-start]").fill(agregarDiasISO(hoy, -31));
  await pagina.locator("[data-period-end]").fill(hoy);
  await pagina.locator("[data-period-apply]").click();

  await expect(pagina.locator("#toast")).toContainText("no se puede cerrar porque no tiene ingresos ni gastos");
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  let { state: estado } = await leerRemotoEstado(solicitud);
  const rangoPersonalizado = resolverPeriodoRango(
    estado.config.selectorGlobal,
    estado.config.selectorGlobal.fechaReferencia || hoy
  );
  expect(rangoPersonalizado.end).toBe(hoy);
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText(rangoPersonalizado.label);
  expect(estado.config.selectorGlobal).toMatchObject({
    modoPeriodo: "rango",
    customStart: rangoPersonalizado.start,
    customEnd: hoy
  });
  expect(estado.config.periodCustomizationLock).toBe(
    `period_${rangoPersonalizado.start}_${rangoPersonalizado.end}`
  );
  await expect(pagina.locator(".summary-period-customization [data-period-customize]")).toBeDisabled();
  await pagina.locator('.nav-item[data-tab="agenda"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await pagina.locator('[data-din-tab="resumen"]').click();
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
  estado = await esperarForRemotoEstado(solicitud, (remoto) =>
    remoto.config.selectorGlobal.opcion === "7d"
  );
  const fechaAncla = agregarDiasISO(estado.meta.hoyISO, -13);
  await pagina.locator(".summary-period-customization [data-period-customize]").click();
  await expect(pagina.locator("[data-period-config-panel]")).toBeVisible();
  await pagina.locator("[data-period-mode]").selectOption("anclado");
  await pagina.locator("[data-period-interval]").fill("2");
  await pagina.locator("[data-period-anchor]").fill(fechaAncla);
  await pagina.locator("[data-period-apply]").click();
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  ({ state: estado } = await leerRemotoEstado(solicitud));
  const periodoAnclado = resolverPeriodoRango(
    estado.config.selectorGlobal,
    estado.config.selectorGlobal.fechaReferencia || estado.meta.hoyISO
  );
  await expect(pagina.locator(".period-navigation-label").first()).toHaveText(periodoAnclado.label);
  expect(estado.config.selectorGlobal).toMatchObject({
    opcion: "7d",
    modoPeriodo: "anclado",
    intervalo: 2,
    fechaAncla,
    ajustesPorPeriodo: { "7d": { modoPeriodo: "anclado", intervalo: 2, fechaAncla } }
  });
  expect(estado.config.periodCustomizationLock).toBe(`period_${periodoAnclado.start}_${periodoAnclado.end}`);

  await pagina.locator('.nav-item[data-tab="agenda"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  await pagina.locator('.nav-item[data-tab="dinero"]').click();
  await pagina.locator('[data-din-tab="proyecciones"]').click();
  await expect(pagina.locator("[data-period-customize]")).toHaveCount(0);
  await pagina.locator('.nav-item[data-tab="hoy"]').click();
  await expect(pagina.locator("[data-period-restore]")).toBeEnabled();
  await pagina.locator("[data-period-restore]").click();
  await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
  await expect.poll(async () => {
    ({ state: estado } = await leerRemotoEstado(solicitud));
    return estado.config.periodCustomizationLock;
  }).toBeNull();
  expect(estado.config.periodCustomizationLock).toBeNull();

  await pagina.locator('[data-hoy-per="1m"]').click();
  await expect(pagina.locator(".period-navigation-label").first()).toBeVisible();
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
  const verificarAccionesCentradas = async () => {
    const posiciones = await pagina.locator(".summary-toolbar").evaluate((toolbar) => {
      const periodos = toolbar.querySelector(".period-options-control").getBoundingClientRect();
      const acciones = toolbar.querySelector(".summary-period-actions").getBoundingClientRect();
      return {
        periodosCentro: periodos.left + periodos.width / 2,
        accionesCentro: acciones.left + acciones.width / 2
      };
    });
    expect(Math.abs(posiciones.periodosCentro - posiciones.accionesCentro)).toBeLessThan(2);
  };
  const personalizar = pagina.locator(".summary-period-customization [data-period-customize]");
  await expect(personalizar).toHaveCount(1);
  await expect(personalizar).toBeVisible();
  await verificarFilaCentrada(".summary-toolbar .period-options-row");
  await pagina.locator('[data-hoy-per="1d"]').click();
  await pagina.locator('.summary-period-navigation [data-period-step="prev"]').click();
  const volverHoy = pagina.locator('.summary-period-navigation [data-period-step="today"]');
  await expect(volverHoy).toBeVisible();
  await volverHoy.click();
  await expect(pagina.locator('.summary-period-navigation [data-period-step="today"]')).toHaveCount(0);
  await verificarAccionesCentradas();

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
      pestana === "resumen" ? 1 : 0
    );
    const filaPeriodo = pestana === "ingresos"
      ? ".income-period-controls .period-options-row"
      : ".money-period-controls .period-options-row";
    await verificarFilaCentrada(filaPeriodo);
    if (pestana === "resumen") {
      const posiciones = await pagina.locator(".summary-period-controls").evaluate((panel) => {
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
    } else {
      await verificarFechaCentrada(
        pestana === "ingresos" ? ".income-period-controls" : ".money-period-controls"
      );
    }
  }

  await pagina.locator('.nav-item[data-tab="hoy"]').click();
  await pagina.setViewportSize({ width: 320, height: 640 });
  const summaryPeriodDisclosure = pagina.locator(
    ".summary-toolbar > details[data-mobile-disclosure]"
  );
  const periodSettingsDisclosure = pagina.locator(
    ".summary-period-customization details[data-mobile-disclosure]"
  );
  await summaryPeriodDisclosure.locator("summary").click();
  await periodSettingsDisclosure.locator("summary").click();
  const toolbarMobile = await pagina.locator(".summary-toolbar").boundingBox();
  const opcionesMobile = await pagina.locator(".summary-toolbar .period-options-control").boundingBox();
  const personalizarMobile = await personalizar.boundingBox();
  expect(personalizarMobile.y).toBeGreaterThanOrEqual(opcionesMobile.y + opcionesMobile.height);
  expect(personalizarMobile.x + personalizarMobile.width).toBeLessThanOrEqual(
    toolbarMobile.x + toolbarMobile.width
  );
  await verificarFilaCentrada(".summary-toolbar .period-options-row");
  await verificarAccionesCentradas();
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
  await asegurarDisclosureAbierto(
    pagina,
    periodSettingsDisclosure,
    pagina.locator("[data-period-customize]")
  );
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
  const moneyNavigationDisclosure = pagina.locator(
    ".money-navigation-row > details[data-mobile-disclosure]"
  );
  await asegurarDisclosureAbierto(pagina, moneyNavigationDisclosure, pagina.locator(".money-tabs"));
  await pagina.locator('[data-din-tab="resumen"]').click();
  await expect(pagina.locator(".summary-period-controls")).toBeVisible();
  const distribucionMovil = await pagina.locator(".summary-period-controls").evaluate((panel) => {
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
    const disclosure = pagina.locator(".income-period-controls > details[data-mobile-disclosure]");
    await asegurarDisclosureAbierto(pagina, disclosure, disclosure.locator(".carousel-track"));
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
  const summaryDisclosure = pagina.locator(".summary-toolbar > details[data-mobile-disclosure]");
  await expect(summaryDisclosure).toHaveAttribute("open", "");
  await pagina.setViewportSize({ width: 390, height: 844 });
  await expect(summaryDisclosure).not.toHaveAttribute("open", "");
  await expect(summaryDisclosure.locator("summary")).toBeVisible();
  await expect(pagina.locator('[data-hoy-per="1m"]')).toBeHidden();
  await summaryDisclosure.locator("summary").click();
  await expect(pagina.locator('[data-hoy-per="1m"]')).toBeVisible();
  await pagina.setViewportSize({ width: 1280, height: 800 });
  await expect(summaryDisclosure).toHaveAttribute("open", "");
  await expect(summaryDisclosure.locator("summary")).toBeHidden();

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
  const verificarEtiquetasAgendaCentradas = async (espacioMinimo) => {
    const navigationDisclosure = pagina.locator(
      ".agenda-page > .agenda-navigation-disclosure[data-mobile-disclosure]"
    );
    await asegurarDisclosureAbierto(
      pagina,
      navigationDisclosure,
      pagina.locator(".agenda-tabs")
    );
    await expect(pagina.locator(".agenda-tabs .seg-tab")).toHaveCount(3);
    const mediciones = await pagina.locator(".agenda-tabs").evaluate((tabs) => {
      const botones = [...tabs.querySelectorAll(".seg-tab")];
      const posiciones = botones.map((tab) => {
        const etiqueta = tab.querySelector(".agenda-tab-label");
        const etiquetaBounds = etiqueta.getBoundingClientRect();
        const tabBounds = tab.getBoundingClientRect();
        return {
          text: etiqueta.textContent.trim(),
          labelCenter: etiquetaBounds.left + etiquetaBounds.width / 2,
          tabCenter: tabBounds.left + tabBounds.width / 2
        };
      });
      const espacios = botones.slice(1).map((tab, index) => {
        const anterior = botones[index].getBoundingClientRect();
        return tab.getBoundingClientRect().left - anterior.right;
      });
      return { posiciones, espacios };
    });
    for (const etiqueta of mediciones.posiciones) {
      expect(Math.abs(etiqueta.labelCenter - etiqueta.tabCenter)).toBeLessThan(2);
    }
    for (const espacio of mediciones.espacios) {
      expect(espacio).toBeGreaterThanOrEqual(espacioMinimo);
    }
  };
  await pagina.setViewportSize({ width: 1024, height: 768 });
  const desktopAgendaTabs = await pagina.locator(".agenda-tabs").evaluate((tabs) => ({
    gap: getComputedStyle(tabs).gap,
    borderRadius: getComputedStyle(tabs).borderRadius,
    activeTabRadius: getComputedStyle(tabs.querySelector(".seg-tab.active")).borderRadius
  }));
  expect(desktopAgendaTabs.gap).toBe("12px");
  expect(desktopAgendaTabs.borderRadius).toBe("28px");
  expect(desktopAgendaTabs.activeTabRadius).toBe("16px");
  await verificarEtiquetasAgendaCentradas(12);
  await pagina.setViewportSize({ width: 390, height: 844 });
  await verificarEtiquetasAgendaCentradas(8);
  await pagina.setViewportSize({ width: 320, height: 844 });
  await verificarEtiquetasAgendaCentradas(8);
  const agendaNavigation = pagina.locator(
    ".agenda-page > .agenda-navigation-disclosure[data-mobile-disclosure]"
  );
  const agendaNavigationSummary = agendaNavigation.locator("summary");
  const agendaChevron = await agendaNavigationSummary.evaluate((summary) => {
    const style = getComputedStyle(summary, "::after");
    return {
      content: style.content,
      borderRightStyle: style.borderRightStyle,
      borderBottomStyle: style.borderBottomStyle
    };
  });
  expect(agendaChevron.content).toBe('""');
  expect(agendaChevron.borderRightStyle).toBe("solid");
  expect(agendaChevron.borderBottomStyle).toBe("solid");
  await pagina.locator('[data-ag-tab="personas"]').click();
  await expect(agendaNavigationSummary).toContainText("Sección: Pacientes");
  await expect(pagina.locator(".agenda-tabs")).toBeHidden();
  await agendaNavigationSummary.click();
  await pagina.locator('[data-ag-tab="servicios"]').click();
  await expect(agendaNavigationSummary).toContainText("Sección: Servicios");
  await expect(pagina.locator(".agenda-tabs")).toBeHidden();
  await agendaNavigationSummary.click();
  await pagina.locator('[data-ag-tab="citas"]').click();
  await expect(agendaNavigationSummary).toContainText("Sección: Citas");
  await expect(pagina.locator(".agenda-tabs")).toBeHidden();
  await pagina.setViewportSize({ width: 1024, height: 768 });
  await expect(pagina.locator(".agenda-tabs")).toBeVisible();
  for (const [tab, section] of [
    ["personas", ".agenda-people"],
    ["servicios", ".agenda-services"]
  ]) {
    await pagina.locator(`[data-ag-tab="${tab}"]`).click();
    for (const width of [390, 1024]) {
      await pagina.setViewportSize({ width, height: 844 });
      const insets = await pagina.locator(section).evaluate((content) => {
        const bounds = content.getBoundingClientRect();
        const headingText = content.querySelector(".view-section-heading > div").getBoundingClientRect();
        const cards = content.querySelector(".service-grid, .people-grid");
        return {
          heading: headingText.left - bounds.left,
          sectionPadding: Number.parseFloat(getComputedStyle(content).paddingLeft),
          cards: cards ? cards.getBoundingClientRect().left - bounds.left : null
        };
      });
      const minInset = width === 390 ? 14 : 18;
      for (const inset of Object.values(insets).filter(Number.isFinite)) {
        expect(inset).toBeGreaterThanOrEqual(minInset);
        expect(inset).toBeLessThanOrEqual(minInset + 2);
      }
    }
  }
  await pagina.locator('[data-ag-tab="citas"]').click();
  for (const width of [390, 1024]) {
    await pagina.setViewportSize({ width, height: 844 });
    const insets = await pagina.locator(".agenda-appointments").evaluate((section) => {
      const bounds = section.getBoundingClientRect();
      const heading = section.querySelector(".view-section-heading > div").getBoundingClientRect();
      const period = section.querySelector(".agenda-period-navigation").getBoundingClientRect();
      return {
        heading: heading.left - bounds.left,
        period: period.left - bounds.left
      };
    });
    const minInset = width === 390 ? 14 : 18;
    for (const inset of Object.values(insets)) {
      expect(inset).toBeGreaterThanOrEqual(minInset);
      expect(inset).toBeLessThanOrEqual(minInset + 2);
    }
  }

  await pagina.setViewportSize({ width: 390, height: 844 });
  const agendaPeriodDisclosure = pagina.locator(
    ".agenda-appointments-toolbar > details[data-mobile-disclosure]"
  );
  await expect(pagina.locator("[data-agenda-view]").first()).toBeHidden();
  await agendaPeriodDisclosure.locator("summary").click();
  await expect(pagina.locator("[data-agenda-view]").first()).toBeVisible();
  const agendaStatusDisclosure = pagina.locator(
    ".agenda-toolbar-footer > details[data-mobile-disclosure]"
  );
  if (await agendaStatusDisclosure.count()) {
    await expect(pagina.locator("[data-agenda-status-filter]").first()).toBeHidden();
    await agendaStatusDisclosure.locator("summary").click();
    await expect(pagina.locator("[data-agenda-status-filter]").first()).toBeVisible();
  }

  await pagina.setViewportSize({ width: 1024, height: 844 });
  await navegarA(pagina, "dinero");
  const moneyNavigationSurface = await pagina
    .locator(".money-navigation-row")
    .evaluate((row) => ({
      outer: getComputedStyle(row).backgroundColor,
      inner: getComputedStyle(row.querySelector(".money-tabs")).backgroundColor
    }));
  expect(moneyNavigationSurface.outer).toBe("rgba(0, 0, 0, 0)");
  expect(moneyNavigationSurface.inner).not.toBe(moneyNavigationSurface.outer);
  await pagina.setViewportSize({ width: 840, height: 844 });
  for (const pestana of ["gastos", "apartados", "resumen", "proyecciones"]) {
    await pagina.locator(`[data-din-tab="${pestana}"]`).click();
    const visiblePeriodOptions = await pagina
      .locator(".money-period-controls .carousel-track")
      .evaluate((track) => {
        const bounds = track.getBoundingClientRect();
        return [...track.querySelectorAll(".pill-tab")].filter((option) => {
          const optionBounds = option.getBoundingClientRect();
          return optionBounds.left >= bounds.left && optionBounds.right <= bounds.right;
        }).length;
      });
    expect(visiblePeriodOptions).toBe(7);
  }
  const moneyTabAlignment = await pagina.locator(".money-navigation-row").evaluate((row) => {
    const tabs = row.querySelector(".money-tabs").getBoundingClientRect();
    const section = row.closest(".money-page").querySelector(".money-section").getBoundingClientRect();
    return {
      tabsLeft: tabs.left,
      tabsWidth: tabs.width,
      sectionLeft: section.left,
      sectionWidth: section.width
    };
  });
  expect(Math.abs(moneyTabAlignment.tabsLeft - moneyTabAlignment.sectionLeft)).toBeLessThan(2);
  expect(Math.abs(moneyTabAlignment.tabsWidth - moneyTabAlignment.sectionWidth)).toBeLessThan(2);
  await pagina.locator('[data-din-tab="gastos"]').click();
  const expenseActionLayout = await pagina
    .locator(".money-view-heading > .expense-management-actions")
    .evaluate((actions) => ({
      display: getComputedStyle(actions).display,
      buttonRects: [...actions.querySelectorAll(".btn-sm")].map((button) => {
        const rect = button.getBoundingClientRect();
        return { top: rect.top, width: rect.width };
      })
    }));
  expect(expenseActionLayout.display).toBe("flex");
  expect(expenseActionLayout.buttonRects).toHaveLength(3);
  expect(expenseActionLayout.buttonRects.every((button) => button.width < 180)).toBe(true);
  expect(Math.max(...expenseActionLayout.buttonRects.map((button) => button.top))
    - Math.min(...expenseActionLayout.buttonRects.map((button) => button.top))).toBeLessThan(2);
  await pagina.setViewportSize({ width: 1024, height: 844 });
  await pagina.locator('[data-din-tab="ingresos"]').click();
  await pagina.setViewportSize({ width: 390, height: 844 });
  for (const [pestana, etiqueta] of [
    ["ingresos", "Ingresos"],
    ["gastos", "Gastos"],
    ["apartados", "Apartados"],
    ["resumen", "Análisis"]
  ]) {
    const pestanaBoton = pagina.locator(`[data-din-tab="${pestana}"]`);
    const navigationDisclosure = pagina.locator(".money-navigation-row > details[data-mobile-disclosure]");
    await asegurarDisclosureAbierto(pagina, navigationDisclosure, pagina.locator(".money-tabs"));
    if (pestana === "ingresos") {
      const navigationHeight = await pagina.locator(".money-tabs").evaluate((tabs) => ({
        height: tabs.getBoundingClientRect().height,
        tabHeights: [...tabs.querySelectorAll(".seg-tab")].map(
          (tab) => tab.getBoundingClientRect().height
        )
      }));
      expect(navigationHeight.height).toBeLessThanOrEqual(60);
      expect(navigationHeight.tabHeights.every((height) => height <= 52)).toBe(true);
    }
    await pestanaBoton.click();
    await expect(pestanaBoton).toHaveAttribute("aria-selected", "true");
    await expect(pagina.locator("#headerSubtitle")).toContainText(etiqueta);
    if (pestana === "gastos") {
      await expect(pagina.locator("#btnAddOtroGasto")).toBeVisible();
      await expect(pagina.locator("#btnProgramarGasto")).toBeHidden();
      await pagina.locator(".expense-management-actions summary").click();
      await expect(pagina.locator("#btnProgramarGasto")).toBeVisible();
    }
    if (pestana === "apartados") {
      const titheActions = pagina.locator(".apartments-tithe .mobile-action-disclosure");
      await expect(pagina.locator('.apartments-tithe [data-edit-ap="apa_diezmo"]')).toBeHidden();
      await titheActions.locator("summary").click();
      await expect(pagina.locator('.apartments-tithe [data-edit-ap="apa_diezmo"]')).toBeVisible();
      const ruleActions = pagina.locator(".rule-card-actions").first();
      if (await ruleActions.count()) {
        await expect(ruleActions.locator("[data-record-ap]")).toBeVisible();
        await expect(ruleActions.locator("[data-edit-ap]")).toBeHidden();
        await ruleActions.locator("summary").click();
        await expect(ruleActions.locator("[data-edit-ap]")).toBeVisible();
      }
    }
    if (pestana === "resumen") {
      await expect(pagina.locator(".period-close-button")).toBeVisible();
      await expect(pagina.locator("#btnExportFinanceCsv")).toBeHidden();
      await pagina.locator(".money-report-actions summary").click();
      await expect(pagina.locator("#btnExportFinanceCsv")).toBeVisible();
    }
  }

  const navigationDisclosure = pagina.locator(".money-navigation-row > details[data-mobile-disclosure]");
  await asegurarDisclosureAbierto(pagina, navigationDisclosure, pagina.locator(".money-tabs"));
  await pagina.locator('[data-din-tab="ingresos"]').click();
  const incomeActions = pagina.locator(".income-management-actions > details[data-mobile-disclosure]");
  await expect(pagina.locator("#btnAddManualIncome")).toBeVisible();
  await expect(pagina.locator("#btnManageIncomeSources")).toBeHidden();
  await incomeActions.locator("summary").click();
  await expect(pagina.locator("#btnManageIncomeSources")).toBeVisible();
  const incomePeriodDisclosure = pagina.locator(".income-period-controls > details[data-mobile-disclosure]");
  for (const periodo of periods) {
    await asegurarDisclosureAbierto(
      pagina,
      incomePeriodDisclosure,
      pagina.locator(".income-period-controls .carousel-track")
    );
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
        const moneyNavigationDisclosure = pagina.locator(
          ".money-navigation-row > details[data-mobile-disclosure]"
        );
        await asegurarDisclosureAbierto(pagina, moneyNavigationDisclosure, pagina.locator(".money-tabs"));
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
      const narrowMoneyNavigation = pagina.locator(
        ".money-navigation-row > details[data-mobile-disclosure]"
      );
      await asegurarDisclosureAbierto(pagina, narrowMoneyNavigation, pagina.locator(".money-tabs"));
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
