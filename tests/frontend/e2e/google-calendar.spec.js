import { expect } from "./playwright-api.js";
import { prueba } from "./support.js";

prueba("cierra el modal de Google Calendar después de actualizar el estado", async ({ page: pagina }) => {
  await pagina.route("**/api/calendar/google/status", async (ruta) => {
    await new Promise((resolver) => setTimeout(resolver, 50));
    await ruta.fulfill({
      json: {
        configured: false,
        connected: false
      }
    });
  });

  await pagina.locator("#btnHeaderCalendar").click();
  await expect(pagina.locator("#modalSheet .calendar-unavailable")).toBeVisible();
  await pagina.locator("#modalSheet [data-close-modal]").click();
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
});
