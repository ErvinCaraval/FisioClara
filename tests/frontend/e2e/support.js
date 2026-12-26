import { expect, prueba as base } from "./playwright-api.js";

export const prueba = base.extend({
  autoStartOnboarding: [true, { option: true }],
  appFailures: [
    async ({ autoStartOnboarding, page: pagina, request: solicitud }, usar) => {
      const failures = [];
      if (!autoStartOnboarding) {
        await pagina.addInitScript(() => {
          window.__FISIOCLARA_DISABLE_AUTO_ONBOARDING__ = true;
        });
      }
      const restablecer = await solicitud.post("/api/state/reset");
      expect(restablecer.ok()).toBeTruthy();
      pagina.on("pageerror", (error) => failures.push(`pageerror: ${error.message}`));
      pagina.on("response", (respuesta) => {
        const origenPagina = new URL(pagina.url()).origin;
        if (new URL(respuesta.url()).origin === origenPagina && respuesta.status() >= 500) {
          failures.push(`HTTP ${respuesta.status()}: ${respuesta.url()}`);
        }
      });
      await pagina.goto("/");
      await expect(pagina.locator("#appMain")).toContainText("Ganancia del período");
      await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
      await usar(failures);
      await pagina.waitForLoadState("networkidle");
      await expect(pagina.locator("#btnHeaderSync")).toHaveClass(/sync-pill-synced/);
      expect(failures).toEqual([]);
    },
    { auto: true }
  ]
});

export async function navegarA(pagina, pestana) {
  await pagina.locator(`.nav-item[data-tab="${pestana}"]`).click();
}

export async function leerRemotoEstado(solicitud) {
  const respuesta = await solicitud.get("/api/state");
  expect(respuesta.ok()).toBeTruthy();
  return respuesta.json();
}

export async function esperarForRemotoEstado(solicitud, predicate) {
  await expect.poll(
    async () => predicate((await leerRemotoEstado(solicitud)).state),
    { timeout: process.env.CI ? 60000 : 15000 }
  ).toBe(true);
  return (await leerRemotoEstado(solicitud)).state;
}

export async function crearPersona(pagina, nombre) {
  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="personas"]').click();
  await pagina.locator("#btnNewPersona").click();
  await pagina.locator("#npNom").fill(nombre);
  await pagina.locator("[data-person-service]").first().check();
  await pagina.locator("#btnSavePac").click();
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
}

export async function crearCita(pagina, {
  date: fecha,
  start: inicio = "16:00",
  recurrence: recurrencia = "single",
  value: valor
}) {
  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="citas"]').click();
  await pagina.locator("#btnNewCitaAgenda").click();
  await pagina.locator("#citFecha").fill(fecha);
  await pagina.locator("#citInicio").fill(inicio);
  if (valor !== undefined) await pagina.locator("#citValor").fill(String(valor));
  if (recurrencia !== "single") {
    await pagina.locator("#citRepetir").check();
    if (recurrencia === "weekly4") await pagina.locator("#citRecCount").fill("4");
  }
  await pagina.locator("#btnGuardarCita").click();
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
}

export async function registrarGasto(pagina, {
  category: categoria,
  date: fecha,
  endDate = fecha,
  amount: monto,
  note = "",
  paymentStatus = "pagado",
  paymentDate = fecha
}) {
  await pagina.locator("#btnAddOtroGasto").click();
  await pagina.locator("#registroGastoCategoria").selectOption({ label: categoria });
  await pagina.locator("#registroGastoDesde").fill(fecha);
  const fechaHasta = pagina.locator("#registroGastoHasta");
  if (await fechaHasta.isEnabled()) await fechaHasta.fill(endDate);
  await pagina.locator("#registroGastoValor").fill(String(monto));
  await pagina.locator("#registroGastoEstadoPago").selectOption(paymentStatus);
  if (paymentStatus === "pagado") {
    await pagina.locator("#registroGastoFechaPago").fill(paymentDate);
  } else {
    await expect(pagina.locator("#registroGastoFechaPago")).toBeDisabled();
  }
  await pagina.locator("#registroGastoNota").fill(note);
  await pagina.locator("#btnRegistrarCategoria").click();
  if (endDate !== fecha) {
    await expect(pagina.locator("#btnConfirmAccept")).toBeVisible();
    await pagina.locator("#btnConfirmAccept").click();
  }
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
}
