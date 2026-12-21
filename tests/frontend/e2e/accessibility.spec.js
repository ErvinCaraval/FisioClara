import { createRequire } from "node:module";
import { expect } from "./playwright-api.js";
import { prueba, navegarA } from "./support.js";

const require = createRequire(new URL("../../../frontend/package.json", import.meta.url));
const AxeBuilder = require("@axe-core/playwright");
const ETIQUETAS_WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function verificarAccesibilidad(pagina, superficie) {
  const resultado = await new AxeBuilder({ page: pagina })
    .withTags(ETIQUETAS_WCAG)
    .analyze();
  expect(
    resultado.violations.map(({ id, impact, description, nodes }) => ({
      id,
      impact,
      description,
      elements: nodes.map(({ target, html, failureSummary }) => ({
        target,
        html,
        failureSummary
      }))
    })),
    `Violaciones WCAG en ${superficie}`
  ).toEqual([]);
}

prueba("Resumen cumple las reglas automatizadas WCAG 2.2 A/AA", async ({ page: pagina }) => {
  await verificarAccesibilidad(pagina, "Resumen");
});

prueba("Agenda y sus pestañas cumplen las reglas automatizadas WCAG 2.2 A/AA", async ({ page: pagina }) => {
  await navegarA(pagina, "agenda");
  for (const seccion of ["citas", "personas", "servicios"]) {
    await pagina.locator(`[data-ag-tab="${seccion}"]`).click();
    await verificarAccesibilidad(pagina, `Agenda / ${seccion}`);
  }
});

prueba("Dinero y sus pestañas cumplen las reglas automatizadas WCAG 2.2 A/AA", async ({ page: pagina }) => {
  await navegarA(pagina, "dinero");
  for (const seccion of ["ingresos", "gastos", "apartados", "resumen"]) {
    await pagina.locator(`[data-din-tab="${seccion}"]`).click();
    await verificarAccesibilidad(pagina, `Dinero / ${seccion}`);
  }
});

prueba("Historial cumple las reglas automatizadas WCAG 2.2 A/AA", async ({ page: pagina }) => {
  await navegarA(pagina, "historial");
  await verificarAccesibilidad(pagina, "Historial");
});

prueba("Los modales de cita y gasto cumplen las reglas automatizadas WCAG 2.2 A/AA", async ({ page: pagina }) => {
  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="citas"]').click();
  await pagina.locator("#btnNewCitaAgenda").click();
  await expect(pagina.locator(".modal-sheet")).toHaveCSS("opacity", "1");
  await verificarAccesibilidad(pagina, "Modal de cita");
  await pagina.locator("#modalBackdrop [data-close-modal]").click();

  await navegarA(pagina, "dinero");
  await pagina.locator('[data-din-tab="gastos"]').click();
  await pagina.locator("#btnGestionarCategorias").click();
  await pagina.locator("#btnNuevaCategoriaGasto").click();
  await pagina.locator("#nombreCategoriaGasto").fill("Categoría accesibilidad QA");
  await pagina.locator("#frecuenciaCategoriaGasto").selectOption({ label: "Mensual" });
  await pagina.locator("#tipoCategoriaGasto").selectOption({ label: "Trabajo" });
  await pagina.locator("#btnGuardarCategoriaGasto").click();
  await pagina.locator("#modalBackdrop [data-close-modal]").click();
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
  await pagina.locator("#btnAddOtroGasto").click();
  await expect(pagina.locator(".modal-sheet")).toHaveCSS("opacity", "1");
  await verificarAccesibilidad(pagina, "Modal de gasto");
});
