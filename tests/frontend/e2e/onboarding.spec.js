import { expect } from "./playwright-api.js";
import { prueba } from "./support.js";

prueba.use({ autoStartOnboarding: false });

async function mostrarTodosLosPasos(pagina) {
  await pagina.locator(".onboarding-checklist-toggle").click();
}

prueba("onboarding muestra bienvenida, tour y centro de ayuda", async ({ page: pagina }) => {
  await pagina.evaluate(() => {
    Object.keys(localStorage)
      .filter((clave) => clave.startsWith("fisioclara_onboarding_v1"))
      .forEach((clave) => localStorage.removeItem(clave));
  });
  await pagina.evaluate(async () => {
    await fetch("/api/onboarding/progress", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
  });
  await pagina.reload();
  await pagina.setViewportSize({ width: 390, height: 844 });
  await pagina.evaluate(async () => {
    const { iniciarOnboarding } = await import("/src/onboarding/index.js");
    await iniciarOnboarding({
      root: document.getElementById("onboardingRoot"),
      helpButton: document.getElementById("btnHeaderHelp"),
      userId: 1,
      role: "usuario",
      navigate: () => {},
      getState: () => ({
        servicios: [],
        pacientes: [],
        citas: [],
        cobros: [],
        periodosFinancieros: [],
        apartados: [{ id: "apa_diezmo", tipo: "porcentaje", valor: 10 }]
      })
    });
  });

  await expect(pagina.locator(".onboarding-welcome")).toBeVisible();
  await pagina.getByRole("button", { name: "Comenzar recorrido" }).click();
  await expect(pagina.locator(".onboarding-tooltip")).toBeVisible();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Elige cada cuánto");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title"))
    .toHaveText("Cómo cambiar las fechas");
  await pagina.locator(".onboarding-tour-controls .btn-ghost").click();
  await expect(pagina.locator(".onboarding-tooltip")).toHaveCount(0);

  await expect(pagina.locator("#btnHeaderHelp")).toBeVisible();
  await expect(pagina.locator(".app-header #btnHeaderHelp")).toHaveCount(0);
  await expect(pagina.locator("#btnHeaderHelp")).toHaveClass(/onboarding-floating-help-button/);
  await expect(pagina.locator("#btnHeaderHelp")).toHaveCSS("position", "fixed");
  await expect(pagina.locator("#btnHeaderHelp")).toHaveText("Ayuda");
  await expect(pagina.locator(".onboarding-guide-trigger")).toHaveCount(0);
  await expect(pagina.locator("#btnHeaderHelp"))
    .toHaveAttribute("aria-haspopup", "dialog");
  await expect(pagina.locator("#btnHeaderHelp"))
    .toHaveAttribute("aria-expanded", "false");
  await expect(pagina.locator("#btnHeaderHelp"))
    .toHaveAttribute("title", "Guías paso a paso y preguntas frecuentes");
  await pagina.locator("#btnHeaderHelp").click();
  await expect(pagina.locator(".onboarding-help-panel")).toBeVisible();
  await expect(pagina.locator(".onboarding-help-panel"))
    .toHaveAttribute("id", "onboardingHelpPanel");
  await expect(pagina.locator("#btnHeaderHelp"))
    .toHaveAttribute("aria-expanded", "true");
  await expect(pagina.locator(".onboarding-help-panel")).toContainText("Primeros pasos");
  const guidesView = pagina.locator(".onboarding-help-view-guides");
  const faqView = pagina.locator(".onboarding-help-view-faq");
  const faqButton = pagina.locator(".onboarding-help-tab").filter({ hasText: "Preguntas frecuentes" });
  await expect(pagina.locator(".onboarding-help-tab")).toHaveCount(2);
  await expect(guidesView.locator(".onboarding-help-section")).toHaveCount(3);
  await expect(guidesView.locator("h3").nth(0)).toHaveText("Ayuda según lo que estás viendo");
  await expect(guidesView.locator("h3").nth(1)).toHaveText("Primeros pasos");
  await expect(guidesView.locator("h3").nth(2)).toHaveText("Guías paso a paso");
  await expect(guidesView.locator(".onboarding-contextual-current"))
    .toContainText("Estás en:");
  await expect(guidesView.locator(".onboarding-contextual-tour-actions"))
    .toBeVisible();
  await expect(guidesView).toBeVisible();
  await expect(faqView).toBeHidden();
  await faqButton.click();
  await expect(guidesView).toBeHidden();
  await expect(faqView).toBeVisible();
  await expect(faqView.locator("h3")).toHaveText("Preguntas frecuentes");
  await expect(pagina.locator(".onboarding-faq")).toHaveCount(24);
  const faqGroups = pagina.locator(".onboarding-faq-group");
  await expect(faqGroups).toHaveCount(4);
  const periodFaq = faqGroups.nth(0).locator(".onboarding-faq")
    .filter({ hasText: "¿En qué período aparecerá un ingreso o gasto?" });
  await periodFaq.locator("summary").click();
  const titheGroup = faqGroups.nth(2);
  await titheGroup.locator("summary").first().click();
  await titheGroup.locator(".onboarding-faq")
    .filter({ hasText: "¿Cómo se calcula la ganancia y el diezmo?" })
    .locator("summary").click();
  const closedPeriodGroup = faqGroups.nth(3);
  await closedPeriodGroup.locator("summary").first().click();
  await closedPeriodGroup.locator(".onboarding-faq")
    .filter({ hasText: "¿Qué pasa al cerrar un período?" })
    .locator("summary").click();
  await expect(pagina.locator(".onboarding-help-panel"))
    .toContainText("¿En qué período aparecerá un ingreso o gasto?");
  await expect(pagina.locator(".onboarding-help-panel"))
    .toContainText("El movimiento queda en el período seleccionado");
  await expect(pagina.locator(".onboarding-help-panel"))
    .toContainText("Si el período es futuro, puede aparecer en $0 hasta que comience");
  await expect(pagina.locator(".onboarding-help-panel"))
    .toContainText("¿Qué pasa al cerrar un período?");
  await expect(pagina.locator(".onboarding-help-panel"))
    .toContainText("¿Cómo conecto FisioClara con Google Calendar?");
  await expect(pagina.locator(".onboarding-help-panel"))
    .toContainText("Las citas existentes se conservan en Agenda e Historial");
  await expect(pagina.locator(".onboarding-help-panel")).toHaveCount(1);
  await pagina.locator(".onboarding-help-tab").filter({ hasText: "Guías paso a paso" }).click();
  await expect(guidesView).toBeVisible();
  await expect(faqView).toBeHidden();
  await expect(pagina.locator(".onboarding-checklist-item")).toHaveCount(10);
  await expect(pagina.locator(".onboarding-checklist-item:visible")).toHaveCount(1);
  const checklistToggle = pagina.locator(".onboarding-checklist-toggle");
  await expect(checklistToggle).toHaveAttribute("aria-expanded", "false");
  await checklistToggle.click();
  await expect(pagina.locator(".onboarding-checklist-item:visible")).toHaveCount(10);
  await expect(checklistToggle).toHaveText("Ocultar pasos adicionales");
  await checklistToggle.click();
  await expect(pagina.locator(".onboarding-checklist-item:visible")).toHaveCount(1);
  const checklistLabels = await pagina.locator(".onboarding-checklist-item strong").allTextContents();
  expect(checklistLabels).toEqual([
    "Resumen · Elegir fechas del período",
    "Agenda · Servicios",
    "Agenda · Pacientes",
    "Agenda · Citas",
    "Dinero · Ingresos",
    "Dinero · Gastos y categorías",
    "Dinero · Registrar gasto",
    "Dinero · Configurar diezmo",
    "Dinero · Apartados de ahorro",
    "Dinero · Cerrar un período"
  ]);
  await expect(pagina.locator(".onboarding-checklist-item").nth(0))
    .toHaveAttribute("aria-current", "step");
  await expect(pagina.locator(".onboarding-icon-button")).toContainText("Cerrar");
  await pagina.getByRole("button", { name: "Cerrar ayuda" }).click();
  await expect(pagina.locator(".onboarding-help-panel")).toHaveCount(0);
  await expect(pagina.locator("#btnHeaderHelp"))
    .toHaveAttribute("aria-expanded", "false");
});

prueba("la ayuda contextual identifica la sección, pestaña y modal activos", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { iniciarOnboarding } = await import("/src/onboarding/index.js");
    await iniciarOnboarding({
      root: document.getElementById("onboardingRoot"),
      userId: 1,
      role: "usuario",
      welcomeEnabled: false,
      remoteSyncEnabled: false,
      navigate: () => {},
      getState: () => ({})
    });
  });
  await expect(pagina.locator("#btnHeaderHelp")).toBeVisible();
  await pagina.locator('[data-tab="agenda"]').click();
  await pagina.locator('[data-ag-tab="servicios"]').click();
  await pagina.locator("#btnAddServicio").click();
  await expect(pagina.locator("#modalBackdrop")).not.toHaveClass(/hidden/);
  await pagina.locator("#btnHeaderHelp").click();
  await expect(pagina.locator(".onboarding-contextual-current"))
    .toContainText("Estás en: Agenda · Servicios");
  await expect(pagina.locator(".onboarding-contextual-current"))
    .toContainText("Nuevo servicio");
  await expect(pagina.locator(".onboarding-contextual-help"))
    .toContainText("Hay un formulario abierto");
  await expect(pagina.locator(".onboarding-contextual-tour-actions"))
    .toBeVisible();
});

prueba("la ayuda contextual identifica las pestañas de Dinero", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { iniciarOnboarding } = await import("/src/onboarding/index.js");
    await iniciarOnboarding({
      root: document.getElementById("onboardingRoot"),
      userId: 1,
      role: "usuario",
      welcomeEnabled: false,
      remoteSyncEnabled: false,
      navigate: () => {},
      getState: () => ({})
    });
  });
  await pagina.locator('[data-tab="dinero"]').click();
  await pagina.locator('[data-din-tab="gastos"]').click();
  await expect(pagina.locator('[data-din-tab="gastos"]'))
    .toHaveAttribute("aria-selected", "true");
  await expect(pagina.locator(".money-expenses")).toBeVisible();
  await pagina.locator("#btnHeaderHelp").click();
  await expect(pagina.locator(".onboarding-contextual-current"))
    .toContainText("Estás en: Dinero · Gastos");
  await expect(pagina.locator(".onboarding-contextual-tour-actions"))
    .toBeVisible();
});

prueba("la guía de Google Calendar aparece tras la guía de citas y no ejecuta la conexión", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { iniciarOnboarding } = await import("/src/onboarding/index.js");
    window.__onboarding = await iniciarOnboarding({
      root: document.getElementById("onboardingRoot"),
      helpButton: document.getElementById("btnHeaderHelp"),
      userId: 1,
      role: "usuario",
      welcomeEnabled: false,
      remoteSyncEnabled: false,
      navigate: () => {},
      getState: () => ({})
    });
  });

  await pagina.locator("#btnHeaderHelp").click();
  await pagina.locator(".onboarding-tour-group summary")
    .filter({ hasText: /^Agenda/ })
    .click();
  const agendaGuides = pagina.locator(".onboarding-tour-group")
    .filter({ hasText: "Agenda · Citas" })
    .locator(".onboarding-tour-card strong");
  const agendaGuideTitles = await agendaGuides.allTextContents();
  expect(agendaGuideTitles.indexOf("Agenda · Citas"))
    .toBeLessThan(agendaGuideTitles.indexOf("Conectar Google Calendar"));

  await pagina.locator(".onboarding-tour-card")
    .filter({ hasText: "Conectar Google Calendar" })
    .click();
  await expect(pagina.locator(".onboarding-tour-title"))
    .toHaveText("Google Calendar: integración opcional");
  await expect(pagina.locator(".onboarding-tour-example"))
    .toContainText("No se envían notas clínicas ni teléfonos");
  await expect(pagina.locator("#btnHeaderCalendar")).toBeVisible();
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
  await expect(pagina.locator(".onboarding-tour")).toHaveCount(0);
});

prueba("elegir un paso de ayuda mantiene el recorrido abierto si la vista vuelve a renderizarse", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progressStore = {
      load: async () => {},
      getTour: () => ({ status: "pending" }),
      startTour: () => {},
      completeTour: () => {},
      skipTour: () => {},
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: () => {},
      getState: () => ({
        servicios: [],
        pacientes: [],
        citas: [],
        cobros: [],
        periodosFinancieros: []
      }),
      progressStore
    });
    await window.__onboarding.init();
    window.__onboarding.openHelp();
  });

  await pagina.locator(".onboarding-checklist-item").first().click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Elige cada cuánto");
  await expect(pagina.locator(".onboarding-help-panel")).toHaveCount(0);
  await pagina.locator(".summary-toolbar").evaluate((target) => {
    target.replaceWith(target.cloneNode(true));
  });
  await expect(pagina.locator(".onboarding-tooltip")).toBeVisible();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Elige cada cuánto");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title"))
    .toHaveText("Cómo cambiar las fechas");
  await pagina.locator(".onboarding-tour-controls .btn-ghost").click();
  await expect(pagina.locator(".onboarding-tour")).toHaveCount(0);
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("cerrar ayuda no cierra el modal que estaba abierto", async ({ page: pagina }) => {
  await pagina.evaluate(() => {
    Object.keys(localStorage)
      .filter((clave) => clave.startsWith("fisioclara_onboarding_v1"))
      .forEach((clave) => localStorage.removeItem(clave));
  });
  await pagina.evaluate(async () => {
    await fetch("/api/onboarding/progress", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
  });
  await pagina.reload();
  await pagina.evaluate(async () => {
    const { abrirPanel } = await import("/src/ui/modal.js");
    const { iniciarOnboarding } = await import("/src/onboarding/index.js");
    window.__modalPrueba = abrirPanel(
      '<div class="modal-head"><h3>Formulario de prueba</h3></div><button type="button" data-close-modal>Cerrar formulario</button>',
      null,
      { dismissOnBackdrop: false }
    );
    await iniciarOnboarding({
      root: document.getElementById("onboardingRoot"),
      helpButton: document.getElementById("btnHeaderHelp"),
      userId: 1,
      role: "usuario",
      navigate: () => {},
      getState: () => ({
        servicios: [],
        pacientes: [],
        citas: [],
        cobros: [],
        periodosFinancieros: []
      })
    });
  });

  await expect(pagina.locator(".onboarding-welcome")).toBeVisible();
  await pagina.getByRole("button", { name: "Omitir" }).click();
  await expect(pagina.locator("#modalBackdrop")).not.toHaveClass(/hidden/);
  await pagina.locator("#btnHeaderHelp").click();
  await expect(pagina.locator(".onboarding-help-panel")).toBeVisible();
  await pagina.keyboard.press("Escape");
  await expect(pagina.locator(".onboarding-help-panel")).toHaveCount(0);
  await expect(pagina.locator("#modalBackdrop")).not.toHaveClass(/hidden/);
  await pagina.keyboard.press("Escape");
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
});

prueba("onboarding se mantiene dentro de móviles y escritorio", async ({ page: pagina }) => {
  for (const [width, height] of [[320, 568], [360, 800], [768, 900], [790, 900], [1280, 900]]) {
    await pagina.setViewportSize({ width, height });
    await pagina.evaluate(() => {
      Object.keys(localStorage)
        .filter((clave) => clave.startsWith("fisioclara_onboarding_v1"))
        .forEach((clave) => localStorage.removeItem(clave));
    });
    await pagina.evaluate(async () => {
      await fetch("/api/onboarding/progress", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: "{}"
      });
    });
    await pagina.reload();
    await pagina.evaluate(async () => {
      const { iniciarOnboarding } = await import("/src/onboarding/index.js");
      window.__onboarding = await iniciarOnboarding({
        root: document.getElementById("onboardingRoot"),
        helpButton: document.getElementById("btnHeaderHelp"),
        userId: 1,
        role: "usuario",
        navigate: () => {},
        getState: () => ({ servicios: [], pacientes: [], citas: [], cobros: [], periodosFinancieros: [] })
      });
    });

    await expect(pagina.locator(".onboarding-welcome")).toBeVisible();
    const welcomeBox = await pagina.locator(".onboarding-welcome").boundingBox();
    expect(welcomeBox).not.toBeNull();
    expect(welcomeBox.x).toBeGreaterThanOrEqual(0);
    expect(welcomeBox.x + welcomeBox.width).toBeLessThanOrEqual(width);

    await pagina.getByRole("button", { name: "Comenzar recorrido" }).click();
    await expect(pagina.locator(".onboarding-tooltip")).toBeVisible();
    await expect(pagina.locator(".onboarding-tooltip")).toHaveCSS("opacity", "1");
    const estilosOmitir = await pagina
      .locator(".onboarding-tour-controls .btn-ghost")
      .evaluate((button) => {
        const style = getComputedStyle(button);
        return {
          backgroundColor: style.backgroundColor,
          borderColor: style.borderColor,
          color: style.color
        };
      });
    expect(estilosOmitir.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(estilosOmitir.borderColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(estilosOmitir.color).not.toBe("rgba(0, 0, 0, 0)");
    const temaAnterior = await pagina.evaluate(() => document.documentElement.getAttribute("data-theme"));
    for (const tema of ["light", "dark"]) {
      await pagina.evaluate((value) => {
        const skip = document.querySelector(".onboarding-tour-controls .btn-ghost");
        skip.style.setProperty("transition", "none", "important");
        document.documentElement.setAttribute("data-theme", value);
      }, tema);
      const contraste = await pagina
        .locator(".onboarding-tour-controls .btn-ghost")
        .evaluate((button) => {
          const rgb = (value) => value.match(/[\d.]+/g).slice(0, 3).map(Number);
          const luminancia = (value) => {
            const [red, green, blue] = rgb(value).map((channel) => {
              const normalized = channel / 255;
              return normalized <= 0.04045
                ? normalized / 12.92
                : ((normalized + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
          };
          const style = getComputedStyle(button);
          const values = [luminancia(style.color), luminancia(style.backgroundColor)].sort((a, b) => b - a);
          return {
            ratio: (values[0] + 0.05) / (values[1] + 0.05),
            color: style.color,
            background: style.backgroundColor
          };
        });
      expect(
        contraste.ratio,
        `Contraste de Omitir en tema ${tema}: ${contraste.color} sobre ${contraste.background}`
      ).toBeGreaterThanOrEqual(4.5);
    }
    await pagina.evaluate((value) => {
      document
        .querySelector(".onboarding-tour-controls .btn-ghost")
        ?.style.removeProperty("transition");
      if (value === null) document.documentElement.removeAttribute("data-theme");
      else document.documentElement.setAttribute("data-theme", value);
    }, temaAnterior);
    const tooltipBox = await pagina.locator(".onboarding-tooltip").boundingBox();
    expect(tooltipBox).not.toBeNull();
    expect(tooltipBox.x).toBeGreaterThanOrEqual(0);
    expect(tooltipBox.x + tooltipBox.width).toBeLessThanOrEqual(width);
    expect(tooltipBox.y).toBeGreaterThanOrEqual(0);
    expect(tooltipBox.y + tooltipBox.height).toBeLessThanOrEqual(height);
    if (width <= 767) {
      const mobileTooltip = await pagina.locator(".onboarding-tooltip").evaluate((tooltip) => {
        const tooltipRect = tooltip.getBoundingClientRect();
        const targetRect = document.querySelector(".onboarding-spotlight").getBoundingClientRect();
        return {
          height: tooltipRect.height,
          overlapsTarget: tooltipRect.top < targetRect.bottom &&
            tooltipRect.bottom > targetRect.top
        };
      });
      expect(mobileTooltip.height / height).toBeLessThanOrEqual(0.34);
      expect(mobileTooltip.overlapsTarget).toBe(false);
      await pagina.evaluate(async () => {
        await window.__onboarding.startTour("resumen", { force: true });
      });
      await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Tu panorama");
      await pagina.locator(".onboarding-tour-controls .btn-primary").click();
      await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Elige el período");
      await pagina.locator(".onboarding-tour-controls .btn-primary").click();
      await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Cambia las fechas del período");
      const mobileControls = await pagina
        .locator(".onboarding-tour-controls .btn-primary")
        .evaluate((button) => {
          const buttonRect = button.getBoundingClientRect();
          const tooltip = button.closest(".onboarding-tooltip");
          const tooltipRect = tooltip.getBoundingClientRect();
          const hitTarget = document.elementFromPoint(
            buttonRect.left + buttonRect.width / 2,
            buttonRect.top + buttonRect.height / 2
          );
          return {
            withinTooltip: buttonRect.top >= tooltipRect.top &&
              buttonRect.bottom <= tooltipRect.bottom,
            receivesTap: hitTarget === button || button.contains(hitTarget)
          };
        });
      expect(mobileControls.withinTooltip).toBe(true);
      expect(mobileControls.receivesTap).toBe(true);
      await pagina.locator(".onboarding-tour-controls .btn-primary").click();
      await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Consulta tus cifras");
    } else {
      await expect(pagina.locator(".onboarding-tooltip")).not.toHaveClass(/is-mobile/);
      await expect(pagina.locator(".onboarding-help-icon-desktop")).toBeVisible();
      await expect(pagina.locator(".onboarding-help-icon-mobile")).toBeHidden();
      await expect(pagina.locator("#btnHeaderHelp")).toHaveClass(/onboarding-floating-help-button/);
      await expect(pagina.locator("#btnHeaderHelp")).toHaveCSS("position", "fixed");
      await expect(pagina.locator("#btnHeaderHelp")).toHaveText("Ayuda");
      const floatingHelpBox = await pagina.locator("#btnHeaderHelp").boundingBox();
      expect(floatingHelpBox).not.toBeNull();
      expect(floatingHelpBox.x).toBeGreaterThanOrEqual(0);
      expect(floatingHelpBox.x + floatingHelpBox.width).toBeLessThanOrEqual(width);
      expect(floatingHelpBox.y + floatingHelpBox.height).toBeLessThanOrEqual(height);
    }
    await pagina.locator(".onboarding-tour-controls .btn-ghost").click();

    await pagina.locator("#btnHeaderHelp").click();
    if (width <= 767) {
      await expect(pagina.locator(".onboarding-help-icon-desktop")).toBeHidden();
      await expect(pagina.locator(".onboarding-help-icon-mobile")).toBeVisible();
      const helpButtonBox = await pagina.locator("#btnHeaderHelp").boundingBox();
      expect(helpButtonBox?.width).toBe(44);
      expect(helpButtonBox?.height).toBe(44);
      await expect(pagina.locator("#btnHeaderHelp")).toHaveCSS("position", "fixed");
      await expect(pagina.locator("#btnHeaderHelp span")).toBeHidden();
    }
    await expect(pagina.locator(".onboarding-help-panel")).toBeVisible();
    await expect(pagina.locator(".onboarding-help-panel")).toHaveCSS("opacity", "1");
    const helpBox = await pagina.locator(".onboarding-help-panel").boundingBox();
    expect(helpBox).not.toBeNull();
    expect(helpBox.x).toBeGreaterThanOrEqual(0);
    expect(helpBox.y).toBeGreaterThanOrEqual(0);
    expect(helpBox.x + helpBox.width).toBeLessThanOrEqual(width);
    expect(helpBox.y + helpBox.height).toBeLessThanOrEqual(height);
    if (width <= 767) {
      expect(helpBox.x).toBeGreaterThanOrEqual(8);
      expect(width - helpBox.x - helpBox.width).toBeGreaterThanOrEqual(8);
      expect(helpBox.height / height).toBeLessThanOrEqual(0.83);
      const panelDimensions = await pagina.locator(".onboarding-help-panel").evaluate((panel) => ({
        scrollWidth: panel.scrollWidth,
        clientWidth: panel.clientWidth,
        scrollHeight: panel.scrollHeight,
        clientHeight: panel.clientHeight
      }));
      expect(panelDimensions.scrollWidth).toBeLessThanOrEqual(panelDimensions.clientWidth);
      expect(panelDimensions.scrollHeight).toBeGreaterThan(panelDimensions.clientHeight);
    }
    await pagina.getByRole("button", { name: "Cerrar ayuda" }).click();
  }
});

prueba("onboarding no muestra controles vacíos si el target no existe", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progressStore = {
      load: async () => {},
      getTour: () => ({ status: "pending" }),
      startTour: () => {},
      completeTour: () => {},
      skipTour: () => {},
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      userId: 1,
      role: "usuario",
      navigate: () => {},
      getState: () => ({ servicios: [], pacientes: [], citas: [], cobros: [], periodosFinancieros: [] }),
      progressStore
    });
    await window.__onboarding.init();
    window.__onboarding.startTour("agenda-citas", { force: true });
  });

  await pagina.waitForTimeout(500);
  await expect(pagina.locator(".onboarding-tour")).toHaveCount(0);
  await expect(pagina.locator(".onboarding-tooltip")).toHaveCount(0);
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("onboarding navega a Agenda y muestra la ruta actual", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progressStore = {
      load: async () => {},
      getTour: () => ({ status: "pending" }),
      startTour: () => {},
      completeTour: () => {},
      skipTour: () => {},
      shouldShowWelcome: () => true,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: async (tab, subtab) => {
        const path = tab === "hoy" ? "/resumen" : `/${tab}`;
        if (location.pathname !== path) {
          history.pushState({ tab }, "", path);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
        await new Promise((resolve) => window.setTimeout(resolve, 150));
        if (subtab) {
          document.querySelector(`[data-ag-tab="${subtab}"]`)?.click();
        }
      },
      getState: () => ({ servicios: [], pacientes: [], citas: [], cobros: [], periodosFinancieros: [] }),
      progressStore
    });
    await window.__onboarding.init();
    window.__onboarding.startTour("agenda-citas", { force: true });
  });

  await expect(pagina).toHaveURL(/\/agenda$/);
  await expect(pagina.locator(".onboarding-welcome")).toHaveCount(0);
  await expect(pagina.locator(".onboarding-tour-route")).toHaveText("Agenda · Citas");
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Organiza tu agenda");
  await expect(pagina.locator(".agenda-tabs")).toBeVisible();
  await expect(pagina.locator('[data-ag-tab="citas"]')).toHaveAttribute("aria-selected", "true");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Elige el rango");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Filtra por estado");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-route")).toHaveText("Agenda · Citas · Nueva cita");
  await expect(pagina.locator("#modalBackdrop")).not.toHaveClass(/hidden/);
  await expect(pagina.locator("#btnModalCreateFirstPerson")).toBeVisible();
  for (const title of [
    "Selecciona servicios",
    "Define la fecha",
    "Define la hora",
    "Revisa el valor",
    "Define cómo se cobrará",
    "Repite la cita",
    "Elige cada cuánto",
    "Elige los días de atención",
    "Decide cuándo termina",
    "También puedes terminar por fecha",
    "Confirma la vista previa",
    "Elige el estado de las nuevas citas",
    "Indica a cuáles citas aplicar el estado",
    "Elige pendiente o ya cobrada",
    "Registra la fecha real del cobro",
    "Indica el medio de pago",
    "Confirma el valor recibido",
    "Define a cuáles citas asignar el cobro",
    "Así se guardaría la cita"
  ]) {
    await pagina.locator(".onboarding-tour-controls .btn-primary").click();
    await expect(pagina.locator(".onboarding-tour-title")).toHaveText(title);
  }
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Así se marca como realizada");
  await expect(pagina.locator(".onboarding-tour-example")).toContainText("no se guarda");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Así se registra un cobro");
  await expect(pagina.locator(".onboarding-tour-example")).toContainText("no se guarda");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Editar una cita existente");
  await expect(pagina.locator(".onboarding-tour-example")).toContainText("eliminar requiere confirmación");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour")).toHaveCount(0);
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("onboarding personas explica estado y eliminación sin depender de datos existentes", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progressStore = {
      load: async () => {},
      getTour: () => ({ status: "pending" }),
      startTour: () => {},
      completeTour: () => {},
      skipTour: () => {},
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: async (tab, subtab) => {
        const path = tab === "hoy" ? "/resumen" : `/${tab}`;
        if (location.pathname !== path) {
          history.pushState({ tab }, "", path);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
        await new Promise((resolve) => window.setTimeout(resolve, 150));
        if (subtab) document.querySelector(`[data-ag-tab="${subtab}"]`)?.click();
      },
      getState: () => ({
        servicios: [],
        pacientes: [],
        citas: [],
        cobros: [],
        periodosFinancieros: []
      }),
      progressStore
    });
    await window.__onboarding.init();
    window.__onboarding.startTour("agenda-personas", { force: true });
  });

  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Abre Pacientes");
  for (const title of [
    "Busca pacientes",
    "Nombre del paciente",
    "Usa iniciales para identificar al paciente",
    "Asigna servicios",
    "Datos de contacto",
    "Estado activo"
  ]) {
    await pagina.locator(".onboarding-tour-controls .btn-primary").click();
    await expect(pagina.locator(".onboarding-tour-title")).toHaveText(title);
  }
  await expect(pagina.locator(".onboarding-tour-example")).toContainText("activo por defecto");
  await expect(pagina.locator("#npActivo")).toHaveCount(0);
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Así se guardaría el paciente");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Protege la eliminación");
  await expect(pagina.locator(".onboarding-tour-example")).toContainText("aquí no se borra nada");
  await expect(pagina.locator("#btnDeletePac")).toHaveCount(0);
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour")).toHaveCount(0);
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("onboarding de gastos separa configuración y registro con ejemplos seguros", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progressStore = {
      load: async () => {},
      getTour: () => ({ status: "pending" }),
      startTour: () => {},
      completeTour: () => {},
      skipTour: () => {},
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: async (tab, subtab) => {
        const path = tab === "hoy" ? "/resumen" : `/${tab}`;
        if (location.pathname !== path) {
          history.pushState({ tab }, "", path);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
        await new Promise((resolve) => window.setTimeout(resolve, 150));
        if (subtab) document.querySelector(`[data-din-tab="${subtab}"]`)?.click();
      },
      getState: () => ({
        servicios: [],
        pacientes: [],
        citas: [],
        cobros: [],
        periodosFinancieros: [],
        categoriasGastos: [],
        otrosGastos: []
      }),
      progressStore
    });
    await window.__onboarding.init();
    window.__onboarding.startTour("dinero-registrar-gasto", { force: true });
  });

  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Abre Gastos");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Antes de registrar");
  await expect(pagina.locator(".onboarding-tour-example")).toContainText("Primero configura una categoría");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Completa los datos del gasto");
  await expect(pagina.locator(".onboarding-tour-example")).toContainText("no se guarda");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Usa la calculadora de gastos");
  await expect(pagina.locator(".onboarding-tour-example")).toContainText("AC borra toda la expresión");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Distingue pagado y pendiente");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title"))
    .toHaveText("También puedes registrar un gasto ocasional");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour")).toHaveCount(0);
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("onboarding de categorías explica gastos recurrentes sin guardarlos", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const targetOculto = document.createElement("div");
    targetOculto.className = "money-tabs";
    targetOculto.hidden = true;
    targetOculto.style.cssText = "display:flex;width:100px;height:40px";
    document.body.prepend(targetOculto);
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progressStore = {
      load: async () => {},
      getTour: () => ({ status: "pending" }),
      startTour: () => {},
      completeTour: () => {},
      skipTour: () => {},
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: async (tab, subtab) => {
        const path = tab === "hoy" ? "/resumen" : `/${tab}`;
        if (location.pathname !== path) {
          history.pushState({ tab }, "", path);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
        await new Promise((resolve) => window.setTimeout(resolve, 150));
        if (subtab) document.querySelector(`[data-din-tab="${subtab}"]`)?.click();
      },
      getState: () => ({
        servicios: [],
        pacientes: [],
        citas: [],
        cobros: [],
        periodosFinancieros: [],
        categoriasGastos: [],
        otrosGastos: []
      }),
      progressStore
    });
    await window.__onboarding.init();
    await window.__onboarding.startTour("dinero-gastos", { force: true });
  });

  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Abre Gastos");
  await expect.poll(() => pagina.evaluate(() => {
    const target = document.querySelector(".money-navigation-row .money-tabs");
    const spotlight = document.querySelector(".onboarding-spotlight");
    if (!target || !spotlight) return false;
    const rect = target.getBoundingClientRect();
    return Math.abs(Number.parseFloat(spotlight.style.left) - rect.left + 6) < 1 &&
      Math.abs(Number.parseFloat(spotlight.style.top) - rect.top + 6) < 1;
  })).toBe(true);
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Gestiona categorías");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Nombre de categoría");
  for (const title of [
    "Cada cuánto se repite",
    "Tipo de gasto",
    "Así se guardaría la categoría",
    "Edita categorías con cuidado",
    "Programa gastos previsibles",
    "Revisa las programaciones"
  ]) {
    await pagina.locator(".onboarding-tour-controls .btn-primary").click();
    await expect(pagina.locator(".onboarding-tour-title")).toHaveText(title);
  }
  await expect(pagina.locator(".onboarding-tour-example")).toContainText("no se guarda");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Revisa gastos y pendientes");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour")).toHaveCount(0);
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("todos los recorridos muestran los pasos disponibles sin modificar datos", async ({ page: pagina, request: solicitud }, testInfo) => {
  testInfo.setTimeout(180000);
  const obtenerConteos = (estado) =>
    Object.fromEntries(
      [
        "servicios",
        "pacientes",
        "citas",
        "cobros",
        "periodosFinancieros",
        "categoriasGastos",
        "otrosGastos",
        "apartados"
      ].map((clave) => [clave, estado[clave]?.length || 0])
    );
  const leerConteosActuales = async () => {
    const response = await solicitud.get("/api/state");
    expect(response.ok()).toBeTruthy();
    return obtenerConteos((await response.json()).state);
  };
  const conteosIniciales = await leerConteosActuales();

  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const { state } = await fetch("/api/state", { cache: "no-store" }).then((response) =>
      response.json()
    );
    const progreso = new Map();
    const progressStore = {
      load: async () => {},
      getTour: (id) => progreso.get(id) || { status: "pending" },
      startTour: (id, version) => progreso.set(id, { status: "active", version }),
      completeTour: (id, version) => progreso.set(id, { status: "completed", version }),
      skipTour: (id, version) => progreso.set(id, { status: "skipped", version }),
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: async () => progreso.clear(),
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    const navigate = async (tab, subtab) => {
      const path = tab === "hoy" ? "/resumen" : `/${tab}`;
      if (location.pathname !== path) {
        history.pushState({ tab }, "", path);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }
      await new Promise((resolve) => window.setTimeout(resolve, 150));
      if (subtab) {
        const selector =
          tab === "agenda" ? `[data-ag-tab="${subtab}"]` : `[data-din-tab="${subtab}"]`;
        document.querySelector(selector)?.click();
        await new Promise((resolve) => window.setTimeout(resolve, 150));
      }
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate,
      getState: () => state,
      progressStore
    });
    await window.__onboarding.init();
    for (const tour of window.__onboarding.getTours()) {
      for (const step of tour.steps) step.timeout ||= 1500;
    }
  });

  const tours = await pagina.evaluate(() =>
    window.__onboarding.getTours().map(({ id, title, steps }) => ({
      id,
      title,
      steps: steps.map(({ title: stepTitle }) => stepTitle),
      openSelectors: steps
        .map(({ openSelector }) => openSelector)
        .filter(Boolean)
    }))
  );

  for (const tour of tours) {
    const objetivoNoDisponible = await pagina.evaluate((selectors) =>
      selectors.some((selector) => {
        const elemento = document.querySelector(selector);
        if (!elemento) return true;
        const rect = elemento.getBoundingClientRect();
        return elemento.disabled || rect.width === 0 || rect.height === 0;
      }),
    tour.openSelectors
    );
    if (objetivoNoDisponible) continue;
    await pagina.evaluate((tourId) => window.__onboarding.restartTour(tourId), tour.id);
    let previousStep = 0;
    for (let index = 0; index < tour.steps.length; index += 1) {
      await expect(
        pagina.locator(".onboarding-tour"),
        `El recorrido ${tour.id} debe mantener visible su ayuda`
      ).toBeVisible();
      const progressText = await pagina.locator(".onboarding-progress").textContent();
      const [, currentStepText, totalStepsText] = progressText.match(/^(\d+) de (\d+)$/) || [];
      const currentStep = Number(currentStepText);
      expect(Number(totalStepsText)).toBe(tour.steps.length);
      expect(currentStep).toBeGreaterThan(previousStep);
      await expect(pagina.locator(".onboarding-tour-title")).toHaveText(
        tour.steps[currentStep - 1]
      );
      previousStep = currentStep;
      await pagina.locator(".onboarding-tour-controls .btn-primary").click();
      if (currentStep === tour.steps.length) break;
    }
    await expect(pagina.locator(".onboarding-tour")).toHaveCount(0);
    await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
  }

  const conteosFinales = await leerConteosActuales();
  expect(conteosFinales).toEqual(conteosIniciales);
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("onboarding conserva los empty states originales", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progressStore = {
      load: async () => {},
      getTour: () => ({ status: "pending" }),
      startTour: () => {},
      completeTour: () => {},
      skipTour: () => {},
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: () => {},
      getState: () => ({ servicios: [], pacientes: [], citas: [], cobros: [], periodosFinancieros: [] }),
      progressStore
    });
    await window.__onboarding.init();
  });

  await expect(pagina.locator(".onboarding-empty-state-action")).toHaveCount(0);
  await pagina.locator('.nav-item[data-tab="historial"]').click();
  await expect(pagina.locator(".onboarding-empty-state-action")).toHaveCount(0);
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("los primeros pasos abren la práctica sin guardar los datos", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progressStore = {
      load: async () => {},
      getTour: () => ({ status: "pending" }),
      startTour: () => {},
      completeTour: () => {},
      skipTour: () => {},
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: async (tab, subtab) => {
        const path = tab === "hoy" ? "/resumen" : `/${tab}`;
        if (location.pathname !== path) {
          document.querySelector(`[data-tab="${tab}"]`)?.click();
          await new Promise((resolve) => {
            const deadline = Date.now() + 3000;
            const esperar = () => {
              if (location.pathname === path) resolve();
              else if (Date.now() >= deadline) resolve();
              else window.setTimeout(esperar, 50);
            };
            esperar();
          });
        }
        await new Promise((resolve) => window.setTimeout(resolve, 150));
        if (subtab) {
          document.querySelector(`[data-ag-tab="${subtab}"]`)?.click();
          await new Promise((resolve) => window.setTimeout(resolve, 150));
        }
      },
      getState: () => ({ servicios: [], pacientes: [], citas: [], cobros: [], periodosFinancieros: [] }),
      progressStore
    });
    await window.__onboarding.init();
  });

  await pagina.locator("#btnHeaderHelp").click();
  await mostrarTodosLosPasos(pagina);
  await pagina.locator(".onboarding-checklist-item")
    .filter({ hasText: "Agenda · Servicios" })
    .click();
  await expect(pagina).toHaveURL(/\/agenda$/);
  await expect(pagina.locator('[data-ag-tab="servicios"]')).toHaveAttribute("aria-selected", "true");
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Abre Servicios");
  await expect(pagina.locator(".onboarding-tour-practice-note"))
    .toContainText("no se guarda ningún dato");
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
  const botonAgregar = await pagina.locator("#btnAddServicio").boundingBox();
  expect(botonAgregar).not.toBeNull();
  await pagina.mouse.click(
    botonAgregar.x + botonAgregar.width / 2,
    botonAgregar.y + botonAgregar.height / 2
  );
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator("#modalBackdrop")).not.toHaveClass(/hidden/);
  await expect(pagina.locator("#srvNom")).toBeVisible();
  await expect(pagina.locator(".onboarding-tour-practice-note"))
    .toContainText("no se guarda ningún dato");
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("Primeros pasos 7 al 10 completa las transiciones sin salir abruptamente", async ({ page: pagina }) => {
  await pagina.setViewportSize({ width: 390, height: 844 });
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progreso = new Map();
    const progressStore = {
      load: async () => {},
      getTour: (id) => progreso.get(id) || { status: "pending" },
      startTour: (id, version) => progreso.set(id, { status: "active", version }),
      completeTour: (id, version) => progreso.set(id, { status: "completed", version }),
      skipTour: (id, version) => progreso.set(id, { status: "skipped", version }),
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: async (tab, subtab) => {
        const path = tab === "hoy" ? "/resumen" : `/${tab}`;
        if (location.pathname !== path) {
          history.pushState({ tab, subtab }, "", path);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
        if (subtab) {
          const selector = tab === "agenda"
            ? `[data-ag-tab="${subtab}"]`
            : `[data-din-tab="${subtab}"]`;
          await new Promise((resolve) => {
            const deadline = Date.now() + 8000;
            const esperar = () => {
              const control = document.querySelector(selector);
              if (control) {
                control.closest("details[data-mobile-disclosure]")?.setAttribute("open", "");
                if (control.getAttribute("aria-selected") !== "true") {
                  control.click();
                }
                window.setTimeout(resolve, 150);
                return;
              }
              if (Date.now() >= deadline) {
                resolve();
                return;
              }
              window.setTimeout(esperar, 50);
            };
            esperar();
          });
        }
      },
      getState: () => ({
        servicios: [],
        pacientes: [],
        citas: [],
        cobros: [],
        periodosFinancieros: [],
        categoriasGastos: [],
        otrosGastos: [],
        apartados: [{ id: "apa_diezmo", tipo: "porcentaje", valor: 10 }]
      }),
      progressStore
    });
    await window.__onboarding.init();
  });

  await pagina.locator('[data-tab="dinero"]').click();
  await expect(pagina).toHaveURL(/\/dinero$/);
  await pagina.locator(".money-navigation-row .mobile-navigation-disclosure summary").click();
  await pagina.locator('[data-din-tab="gastos"]').click();
  await expect(pagina.locator(".money-expenses")).toBeVisible();
  await pagina.locator("#btnHeaderHelp").click();
  await mostrarTodosLosPasos(pagina);
  await pagina.locator(".onboarding-checklist-item").nth(6).click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Abre Gastos");

  const recorridos = [
    { titulo: "Abre Gastos", pasos: 6 },
    { titulo: "Abre Apartados", pasos: 5 },
    { titulo: "Abre Apartados", pasos: 9 },
    { titulo: "Elige el período", pasos: 3 }
  ];
  for (const recorrido of recorridos) {
    await expect(pagina.locator(".onboarding-tour-title"))
      .toHaveText(recorrido.titulo, { timeout: 20000 });
    for (let paso = 1; paso <= recorrido.pasos; paso += 1) {
      await expect(pagina.locator(".onboarding-tour")).toBeVisible();
      await pagina.locator(".onboarding-tour-controls .btn-primary").click();
      if (paso < recorrido.pasos) {
        await expect(pagina.locator(".onboarding-progress"))
          .toHaveText(new RegExp(`^${paso + 1} de ${recorrido.pasos}$`));
      }
    }
  }
  await expect(pagina.locator(".onboarding-tour")).toHaveCount(0);
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("Primeros pasos avanza al siguiente recorrido y navega a su sección", async ({ page: pagina }) => {
  await pagina.setViewportSize({ width: 390, height: 844 });
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progreso = new Map();
    const progressStore = {
      load: async () => {},
      getTour: (id) => progreso.get(id) || { status: "pending" },
      startTour: (id, version) => progreso.set(id, { status: "active", version }),
      completeTour: (id, version) => progreso.set(id, { status: "completed", version }),
      skipTour: (id, version) => progreso.set(id, { status: "skipped", version }),
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: async () => progreso.clear(),
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: async (tab, subtab) => {
        const path = tab === "hoy" ? "/resumen" : `/${tab}`;
        if (location.pathname !== path) {
          history.pushState({ tab, subtab }, "", path);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
        await new Promise((resolve) => window.setTimeout(resolve, 150));
        if (subtab) {
          const selector = tab === "agenda"
            ? `[data-ag-tab="${subtab}"]`
            : `[data-din-tab="${subtab}"]`;
          document.querySelector(selector)?.click();
          await new Promise((resolve) => window.setTimeout(resolve, 150));
        }
      },
      getState: () => ({
        servicios: [],
        pacientes: [],
        citas: [],
        cobros: [],
        periodosFinancieros: [],
        categoriasGastos: [],
        otrosGastos: [],
        apartados: []
      }),
      progressStore
    });
    await window.__onboarding.init();
  });

  await pagina.locator("#btnHeaderHelp").click();
  await pagina.locator(".onboarding-checklist-item").first().click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Elige cada cuánto");
  for (const titulo of [
    "Cómo cambiar las fechas",
    "Cuándo volver al período anterior",
    "Ejemplo: configura una quincena"
  ]) {
    await pagina.locator(".onboarding-tour-controls .btn-primary").click();
    await expect(pagina.locator(".onboarding-tour-title")).toHaveText(titulo);
    if (titulo === "Cuándo volver al período anterior") {
      await expect(pagina.locator(".onboarding-tour-description"))
        .toContainText("junto a «Cambiar fechas»");
      await expect(pagina.locator(".onboarding-tour-example"))
        .toContainText("no tiene movimientos ni está cerrado");
    }
  }
  await expect(pagina.locator(".onboarding-tour-controls .btn-primary"))
    .toHaveText("Siguiente paso");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina).toHaveURL(/\/agenda$/);
  await expect(pagina.locator('[data-ag-tab="servicios"]')).toHaveAttribute("aria-selected", "true");
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Abre Servicios");
  await pagina.locator(".onboarding-tour-controls .btn-ghost").click();
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("el administrador conserva los diez primeros pasos en la aplicación principal", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progreso = new Map();
    const progressStore = {
      load: async () => {},
      getTour: (id) => progreso.get(id) || { status: "pending" },
      startTour: (id, version) => progreso.set(id, { status: "active", version }),
      completeTour: (id, version) => progreso.set(id, { status: "completed", version }),
      skipTour: (id, version) => progreso.set(id, { status: "skipped", version }),
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: async () => progreso.clear(),
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "admin",
      checklistEnabled: true,
      navigate: async (tab, subtab) => {
        const path = tab === "hoy" ? "/resumen" : `/${tab}`;
        if (location.pathname !== path) {
          history.pushState({ tab, subtab }, "", path);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
        await new Promise((resolve) => window.setTimeout(resolve, 150));
        if (subtab) {
          document.querySelector(`[data-ag-tab="${subtab}"]`)?.click();
          await new Promise((resolve) => window.setTimeout(resolve, 150));
        }
      },
      getState: () => ({
        servicios: [],
        pacientes: [],
        citas: [],
        cobros: [],
        periodosFinancieros: [],
        categoriasGastos: [],
        otrosGastos: [],
        apartados: []
      }),
      progressStore
    });
    await window.__onboarding.init();
  });

  await pagina.locator("#adminHelpButton").click();
  await expect(pagina.locator(".onboarding-checklist-item")).toHaveCount(10);
  await expect(pagina.locator(".onboarding-tour-card")).toHaveCount(25);
  const guidesView = pagina.locator(".onboarding-help-view-guides");
  const faqView = pagina.locator(".onboarding-help-view-faq");
  await expect(guidesView.locator(".onboarding-help-section")).toHaveCount(3);
  await expect(guidesView.locator("h3").nth(0)).toHaveText("Ayuda según lo que estás viendo");
  await expect(guidesView.locator("h3").nth(1)).toHaveText("Primeros pasos");
  await expect(guidesView.locator("h3").nth(2)).toHaveText("Guías paso a paso");
  const tourGroups = guidesView.locator(".onboarding-tour-group");
  await expect(tourGroups).toHaveCount(5);
  await expect(tourGroups.first()).toContainText(
    "Resumen y ajustes"
  );
  await expect(faqView).toBeHidden();
  await pagina.locator(".onboarding-help-tab").filter({ hasText: "Preguntas frecuentes" }).click();
  await expect(faqView.locator("h3")).toHaveText("Preguntas frecuentes");
  await expect(faqView.locator(".onboarding-faq-group")).toHaveCount(4);
  const toursDisponibles = await pagina.evaluate(() =>
    window.__onboarding.getTours().map(({ id }) => id)
  );
  expect(toursDisponibles).toContain("periodo-personalizado");
  expect(toursDisponibles).not.toContain("administracion");
  await pagina.locator(".onboarding-help-tab").filter({ hasText: "Guías paso a paso" }).click();
  await pagina.locator(".onboarding-checklist-item").first().click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Elige cada cuánto");
  for (const titulo of [
    "Cómo cambiar las fechas",
    "Cuándo volver al período anterior",
    "Ejemplo: configura una quincena"
  ]) {
    await pagina.locator(".onboarding-tour-controls .btn-primary").click();
    await expect(pagina.locator(".onboarding-tour-title")).toHaveText(titulo);
  }
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina).toHaveURL(/\/agenda$/);
  await expect(pagina.locator('[data-ag-tab="servicios"]')).toHaveAttribute("aria-selected", "true");
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Abre Servicios");
  await pagina.locator(".onboarding-tour-controls .btn-ghost").click();
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("el paso de ingresos completa el cambio a fuentes sin cerrar la práctica", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const estadosTours = new Map();
    const progressStore = {
      load: async () => {},
      getTour: (id) => ({ status: estadosTours.get(id) || "pending", version: 1 }),
      startTour: (id) => estadosTours.set(id, "active"),
      completeTour: (id) => estadosTours.set(id, "completed"),
      skipTour: () => {},
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: async (tab, subtab) => {
        const path = tab === "hoy" ? "/resumen" : `/${tab}`;
        if (location.pathname !== path) {
          history.pushState({ tab, subtab }, "", path);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
        if (subtab) {
          await new Promise((resolve) => {
            const deadline = Date.now() + 8000;
            const esperar = () => {
              const selector = tab === "agenda"
                ? `[data-ag-tab="${subtab}"]`
                : `[data-din-tab="${subtab}"]`;
              const control = document.querySelector(selector);
              if (control) {
                control.closest("details[data-mobile-disclosure]")?.setAttribute("open", "");
                if (control.getAttribute("aria-selected") !== "true") control.click();
                resolve();
                return;
              }
              if (Date.now() >= deadline) {
                resolve();
                return;
              }
              window.setTimeout(esperar, 50);
            };
            esperar();
          });
        }
      },
      getState: () => ({ cobros: [], fuentesIngresos: [] }),
      progressStore
    });
    await window.__onboarding.init();
  });

  await pagina.locator("#btnHeaderHelp").click();
  await mostrarTodosLosPasos(pagina);
  await pagina.locator(".onboarding-checklist-item")
    .filter({ hasText: "Dinero · Ingresos" })
    .click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Abre Ingresos");

  for (const titulo of [
    "Describe el ingreso",
    "Clasifica la fuente",
    "Fecha del ingreso",
    "Valor recibido",
    "Clasifica el medio de pago",
    "Origen o pagador",
    "Agrega observaciones si hacen falta",
    "Así se guardaría el ingreso",
    "Gestiona fuentes",
    "Nombre de la fuente"
  ]) {
    await pagina.locator(".onboarding-tour-controls .btn-primary").click();
    await expect(pagina.locator(".onboarding-tour-title")).toHaveText(titulo);
  }

  await expect(pagina.locator("#incomeSourceName")).toBeVisible();
  const estado = await pagina.evaluate(async () => {
    const response = await fetch("/api/state");
    const payload = await response.json();
    return {
      ingresos: payload.state.cobros.length,
      fuentes: (payload.state.fuentesIngresos || []).length
    };
  });
  expect(estado).toEqual({ ingresos: 0, fuentes: 0 });
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("el octavo paso permite revisar la configuración de diezmo", async ({ page: pagina }) => {
  await pagina.setViewportSize({ width: 390, height: 844 });
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progressStore = {
      load: async () => {},
      getTour: () => ({ status: "pending" }),
      startTour: () => {},
      completeTour: () => {},
      skipTour: () => {},
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: async (tab, subtab) => {
        const path = tab === "hoy" ? "/resumen" : `/${tab}`;
        if (location.pathname !== path) {
          history.pushState({ tab, subtab }, "", path);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
        if (subtab) {
          await new Promise((resolve) => {
            const deadline = Date.now() + 8000;
            const esperar = () => {
              const selector = tab === "agenda"
                ? `[data-ag-tab="${subtab}"]`
                : `[data-din-tab="${subtab}"]`;
              const control = document.querySelector(selector);
              if (control) {
                control.closest("details[data-mobile-disclosure]")?.setAttribute("open", "");
                if (control.getAttribute("aria-selected") !== "true") control.click();
                resolve();
                return;
              }
              if (Date.now() >= deadline) {
                resolve();
                return;
              }
              window.setTimeout(esperar, 50);
            };
            esperar();
          });
        }
      },
      getState: () => ({
        apartados: [{ id: "apa_diezmo", tipo: "porcentaje", valor: 10 }]
      }),
      progressStore
    });
    await window.__onboarding.init();
  });

  await pagina.locator("#btnHeaderHelp").click();
  await mostrarTodosLosPasos(pagina);
  await pagina.locator(".onboarding-checklist-item").nth(7).click();
  await expect(pagina).toHaveURL(/\/dinero$/);
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Abre Apartados");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Abre la regla de diezmo");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator("#modalBackdrop")).not.toHaveClass(/hidden/);
  await expect(pagina.locator("#apVal")).toBeVisible();
  await pagina.locator(".onboarding-tour-controls .btn-ghost").click();
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("el período personalizado se practica sin cambiar la configuración real", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const estadosTours = new Map();
    window.__periodoPractica = {
      config: { selectorGlobal: { modoPeriodo: "calendario" } },
      apartados: []
    };
    const progressStore = {
      load: async () => {},
      getTour: (id) => ({ status: estadosTours.get(id) || "pending", version: 1 }),
      startTour: (id) => estadosTours.set(id, "active"),
      completeTour: (id) => estadosTours.set(id, "completed"),
      skipTour: () => {},
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: (tab) => {
        const path = tab === "hoy" ? "/resumen" : `/${tab}`;
        if (location.pathname !== path) {
          history.pushState({ tab }, "", path);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
      },
      getState: () => window.__periodoPractica,
      progressStore
    });
    await window.__onboarding.init();
  });

  await pagina.locator("#btnHeaderHelp").click();
  await pagina.locator(".onboarding-checklist-item")
    .filter({ hasText: "Resumen · Elegir fechas del período" })
    .click();
  await expect(pagina).toHaveURL(/\/resumen$/);
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Elige cada cuánto");
  await expect(pagina.locator(".onboarding-tour-practice-note"))
    .toContainText("no se guarda ningún dato");
  const pestañaSemanal = await pagina.getByRole("tab", { name: "Semanal" }).boundingBox();
  expect(pestañaSemanal).not.toBeNull();
  await pagina.mouse.click(
    pestañaSemanal.x + pestañaSemanal.width / 2,
    pestañaSemanal.y + pestañaSemanal.height / 2
  );
  await expect(pagina.getByRole("tab", { name: "Mensual" })).toHaveAttribute("aria-selected", "true");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Cómo cambiar las fechas");
  const personalizar = await pagina.locator("[data-period-customize]").boundingBox();
  expect(personalizar).not.toBeNull();
  await pagina.mouse.click(
    personalizar.x + personalizar.width / 2,
    personalizar.y + personalizar.height / 2
  );
  await expect(pagina.locator(".period-config-dialog[open]")).toHaveCount(0);
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title"))
    .toHaveText("Cuándo volver al período anterior");
  await expect.poll(() => pagina.evaluate(() => {
    const restaurar = document.querySelector("[data-period-restore]");
    const acciones = restaurar?.getBoundingClientRect();
    const foco = document.querySelector(".onboarding-spotlight")?.getBoundingClientRect();
    return restaurar?.disabled && acciones && foco &&
      Math.abs(foco.left - (acciones.left - 6)) < 1 &&
      Math.abs(foco.width - (acciones.width + 12)) < 1;
  })).toBe(true);
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Ejemplo: configura una quincena");
  await expect(pagina.locator(".onboarding-tour-example"))
    .toContainText("Desde: 1 de diciembre · Hasta: 15 de diciembre (incluidos)");
  await expect(pagina.locator(".period-config-dialog[open]")).toHaveCount(0);
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina).toHaveURL(/\/agenda$/);
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Abre Servicios");
  expect(await pagina.evaluate(() => window.__periodoPractica.config.selectorGlobal.modoPeriodo))
    .toBe("calendario");
  const configuracionGuardada = await pagina.evaluate(async () => {
    const response = await fetch("/api/state");
    const payload = await response.json();
    return payload.state.config.selectorGlobal.modoPeriodo;
  });
  expect(configuracionGuardada).toBe("calendario");
  await pagina.locator(".onboarding-tour-controls .btn-ghost").click();
  await pagina.locator("#btnHeaderHelp").click();
  await expect(pagina.locator(".onboarding-checklist-status").first()).toHaveText("Guía completada");
  await expect(pagina.locator(".onboarding-progress-label"))
    .toContainText("1 de 10 pasos completados o configurados");
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("un primer paso completado queda practicado tras recargar", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    localStorage.removeItem("fisioclara_onboarding_v1:1:usuario");
    const respuesta = await fetch("/api/onboarding/progress", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    if (!respuesta.ok) throw new Error("No se pudo reiniciar el progreso de onboarding de prueba.");
  });
  await pagina.reload();

  const iniciarServicio = async () => pagina.evaluate(async () => {
    const { iniciarOnboarding } = await import("/src/onboarding/index.js");
    const navigate = async (tab, subtab) => {
      const path = tab === "hoy" ? "/resumen" : `/${tab}`;
      if (location.pathname !== path) {
        history.pushState({ tab, subtab }, "", path);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }
      await new Promise((resolve) => window.setTimeout(resolve, 150));
      if (subtab) {
        const selector = tab === "agenda"
          ? `[data-ag-tab="${subtab}"]`
          : `[data-din-tab="${subtab}"]`;
        document.querySelector(selector)?.click();
        await new Promise((resolve) => window.setTimeout(resolve, 150));
      }
    };
    window.__onboarding = await iniciarOnboarding({
      root: document.getElementById("onboardingRoot"),
      helpButton: document.getElementById("btnHeaderHelp"),
      userId: 1,
      role: "usuario",
      navigate,
      getState: () => ({
        servicios: [],
        pacientes: [],
        citas: [],
        cobros: [],
        periodosFinancieros: [],
        categoriasGastos: [],
        otrosGastos: [],
        apartados: []
      })
    });
  });

  await iniciarServicio();
  await pagina.getByRole("button", { name: "Recordármelo después" }).click();
  await pagina.evaluate(() => window.__onboarding.openHelp());
  await pagina.locator(".onboarding-checklist-item").first().click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Elige cada cuánto");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title"))
    .toHaveText("Cómo cambiar las fechas");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title"))
    .toHaveText("Cuándo volver al período anterior");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title"))
    .toHaveText("Ejemplo: configura una quincena");
  await pagina.locator(".onboarding-tour-controls .btn-primary").click();
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Abre Servicios");
  await pagina.evaluate(() => window.__onboarding.openHelp());
  await expect(pagina.locator(".onboarding-checklist-status").first()).toHaveText("Guía completada");
  await expect.poll(async () => pagina.evaluate(async () => {
    const respuesta = await fetch("/api/onboarding/progress");
    const { progress } = await respuesta.json();
    return progress?.tours?.["periodo-personalizado"]?.status;
  })).toBe("completed");

  await pagina.reload();
  await iniciarServicio();
  await pagina.evaluate(() => window.__onboarding.openHelp());
  await expect(pagina.locator(".onboarding-checklist-status").first()).toHaveText("Guía completada");
  await pagina.evaluate(() => window.__onboarding?.destroy());
});

prueba("cerrar el primer período inicia el flujo guiado completo", async ({ page: pagina }) => {
  await pagina.evaluate(async () => {
    const { crearOnboardingService } = await import(
      "/src/onboarding/core/onboarding-service.js"
    );
    const progressStore = {
      load: async () => {},
      getTour: () => ({ status: "pending" }),
      startTour: () => {},
      completeTour: () => {},
      skipTour: () => {},
      shouldShowWelcome: () => false,
      markWelcomeStarted: () => {},
      snoozeWelcome: () => {},
      dismissWelcome: () => {},
      getProgress: () => ({}),
      reset: () => {},
      dismissGuide: () => {},
      isGuideDismissed: () => false
    };
    window.__onboarding = crearOnboardingService({
      root: document.getElementById("onboardingRoot"),
      role: "usuario",
      navigate: async (tab, subtab) => {
        const path = tab === "hoy" ? "/resumen" : `/${tab}`;
        if (location.pathname !== path) {
          history.pushState({ tab, subtab }, "", path);
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
        await new Promise((resolve) => window.setTimeout(resolve, 150));
        if (subtab) {
          const selector = tab === "agenda"
            ? `[data-ag-tab="${subtab}"]`
            : tab === "dinero"
              ? `[data-din-tab="${subtab}"]`
              : null;
          if (selector) document.querySelector(selector)?.click();
          await new Promise((resolve) => window.setTimeout(resolve, 150));
        }
      },
      getState: () => ({ servicios: [], pacientes: [], citas: [], cobros: [], periodosFinancieros: [] }),
      progressStore
    });
    await window.__onboarding.init();
  });

  await pagina.locator("#btnHeaderHelp").click();
  await mostrarTodosLosPasos(pagina);
  await pagina.locator(".onboarding-checklist-item")
    .filter({ hasText: "Dinero · Cerrar un período" })
    .click();
  await expect(pagina).toHaveURL(/\/dinero$/);
  await expect(pagina.locator('[data-din-tab="resumen"]')).toHaveAttribute("aria-selected", "true");
  await expect(pagina.locator(".onboarding-tour-route")).toHaveText("Dinero · Análisis");
  await expect(pagina.locator(".onboarding-tour-title")).toHaveText("Elige el período");
  await expect(pagina.locator(".onboarding-tooltip")).toBeVisible();
  await pagina.evaluate(() => window.__onboarding?.destroy());
});
