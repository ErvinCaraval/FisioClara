import { expect } from "./playwright-api.js";
import { prueba, navegarA, leerRemotoEstado, esperarForRemotoEstado } from "./support.js";

prueba("creates, edits and deletes a service with persisted pricing and duration", async ({ page: pagina, request: solicitud }) => {
  const esperarSincronizacion = () => expect(pagina.locator("#btnHeaderSync")).toHaveClass(
    /sync-pill-synced/,
    { timeout: process.env.CI ? 60000 : 15000 }
  );

  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="servicios"]').click();
  await pagina.locator("#btnAddServicio").click();
  await pagina.locator("#srvNom").fill("Terapia Playwright");
  await pagina.locator("#srvVal").fill("95000");
  await pagina.locator("#srvDom").fill("12000");
  await pagina.locator("#srvDur").fill("45");
  await pagina.locator("#srvLug").fill("Consultorio");
  await pagina.locator("#btnSaveSrv").click();
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
  await esperarSincronizacion();

  const created = await esperarForRemotoEstado(solicitud, (estado) =>
    estado.servicios.some((servicio) => servicio.nombre === "Terapia Playwright")
  );
  const servicio = created.servicios.find((elemento) => elemento.nombre === "Terapia Playwright");
  expect(servicio).toMatchObject({
    valor: 95000,
    recargoDomicilio: 12000,
    duracionMin: 45,
    lugar: "Consultorio"
  });

  await pagina.locator(`[data-edit-srv="${servicio.id}"]`).click();
  await pagina.locator("#srvVal").fill("105000");
  await pagina.locator("#btnSaveSrv").click();
  await esperarSincronizacion();
  const actualizado = await esperarForRemotoEstado(solicitud, (estado) =>
    estado.servicios.find((elemento) => elemento.id === servicio.id)?.valor === 105000
  );
  expect(actualizado.servicios.find((elemento) => elemento.id === servicio.id)?.valor).toBe(105000);

  await pagina.locator(`[data-edit-srv="${servicio.id}"]`).click();
  await pagina.locator("#btnDelSrv").click();
  await pagina.locator("#btnDelSrv").click();
  await esperarSincronizacion();
  await expect.poll(async () => {
    const estado = await leerRemotoEstado(solicitud);
    return estado.state.servicios.some((elemento) => elemento.id === servicio.id);
  }).toBe(false);
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);

  const restante = await leerRemotoEstado(solicitud);
  expect(restante.state.servicios).toHaveLength(1);

  await pagina.locator('[data-ag-tab="personas"]').click();
  await pagina.locator("#btnNewPersona").click();
  await pagina.locator("#npNom").fill("Paciente con servicio");
  await pagina.locator(`[data-person-service="${restante.state.servicios[0].id}"]`).check();
  await pagina.locator("#btnSavePac").click();
  await esperarSincronizacion();
  const pacienteEstado = await esperarForRemotoEstado(solicitud, (estado) =>
    estado.pacientes.some((paciente) => paciente.nombre === "Paciente con servicio")
  );
  const paciente = pacienteEstado.pacientes.find((elemento) => elemento.nombre === "Paciente con servicio");
  expect(paciente.servicioIds).toContain(restante.state.servicios[0].id);

  await pagina.locator('[data-ag-tab="servicios"]').click();
  await pagina.locator(`[data-edit-srv="${restante.state.servicios[0].id}"]`).click();
  await expect(pagina.locator("#btnDelSrv")).toBeEnabled();
  await pagina.locator("#btnDelSrv").click();
  await expect(pagina.locator("#btnDelSrv")).toContainText("Confirmar eliminación");
  await pagina.locator("#btnDelSrv").click();
  await esperarSincronizacion();

  await expect.poll(async () => {
    const estado = await leerRemotoEstado(solicitud);
    return estado.state.servicios.length === 0 && estado.state.pacientes[0]?.servicioIds.length === 0;
  }).toBe(true);
  const vacioCatalog = await leerRemotoEstado(solicitud);
  expect(vacioCatalog.isEmpty).toBe(false);
  await expect(pagina.locator(".agenda-services .empty-state")).toContainText("Aún no tienes servicios");

  await pagina.locator('[data-ag-tab="personas"]').click();
  await pagina.locator(`[data-edit-persona="${paciente.id}"]`).first().click();
  await expect(pagina.locator("#npServices")).toContainText("Puedes guardar este paciente sin asignarle uno");
  await pagina.locator("#btnSavePac").click();
  await esperarSincronizacion();
  await expect(pagina.locator("#modalBackdrop")).toHaveClass(/hidden/);
});

prueba("validates, searches, edits and deletes patient records", async ({ page: pagina, request: solicitud }) => {
  await navegarA(pagina, "agenda");
  await pagina.locator('[data-ag-tab="personas"]').click();
  await expect(pagina.getByRole("tab", { name: /Pacientes/ })).toBeVisible();
  await expect(pagina.getByRole("heading", { name: "Pacientes", exact: true })).toBeVisible();
  await pagina.locator("#btnNewPersona").click();

  await pagina.locator("#npNom").fill("12345");
  await pagina.locator("#btnSavePac").click();
  await expect(pagina.locator("#toast")).toContainText("nombre válido");
  expect((await leerRemotoEstado(solicitud)).state.pacientes.some((persona) => persona.nombre === "Paciente Ejemplo")).toBe(false);

  await pagina.locator("#npNom").fill("Paciente Ejemplo");
  await pagina.locator("#btnSavePac").click();
  await expect(pagina.locator("#toast")).toContainText("Asigna al menos un servicio");
  await expect(pagina.locator("#modalBackdrop")).not.toHaveClass(/hidden/);

  await pagina.locator("[data-person-service]").first().check();
  await pagina.locator("#npTel").fill("300ABC4567");
  await pagina.locator("#btnSavePac").click();
  await expect(pagina.locator("#toast")).toContainText("teléfono válido");
  expect((await leerRemotoEstado(solicitud)).state.pacientes.some((persona) => persona.nombre === "Paciente Ejemplo")).toBe(false);

  await pagina.locator("#npTel").fill("3001234567");
  await pagina.locator("#npDir").fill("Bogotá");
  await pagina.locator("#btnSavePac").click();

  const created = await esperarForRemotoEstado(solicitud, (estado) =>
    estado.pacientes.some((persona) => persona.nombre === "Paciente Ejemplo")
  );
  const persona = created.pacientes.find((elemento) => elemento.nombre === "Paciente Ejemplo");
  expect(persona.servicioIds).toContain(created.servicios[0].id);
  await expect(pagina.locator(`[data-edit-persona="${persona.id}"]`).first()).toBeVisible();

  await pagina.locator("#agPacSearch").fill("Paciente Ejemplo");
  await expect(pagina.locator(`[data-edit-persona="${persona.id}"]`).first()).toBeVisible();
  await pagina.locator("#agPacSearch").fill("No existe");
  await expect(pagina.getByText("No encontramos resultados", { exact: false })).toBeVisible();
  await pagina.locator("#agPacSearch").fill("");

  await pagina.locator(`[data-edit-persona="${persona.id}"]`).first().click();
  await expect(pagina.locator("#patient-delete-help"))
    .toContainText("Los ingresos históricos ya cobrados se conservan");
  await expect(pagina.locator("#btnDeletePac"))
    .toHaveAttribute("aria-describedby", "patient-delete-help");
  await pagina.locator("#npNom").fill("Paciente Ejemplo editado");
  await pagina.locator("#npActivo").click();
  await pagina.locator("#btnSavePac").click();
  const actualizado = await esperarForRemotoEstado(solicitud, (estado) =>
    estado.pacientes.some((elemento) => elemento.id === persona.id && elemento.nombre === "Paciente Ejemplo editado")
  );
  expect(actualizado.pacientes.find((elemento) => elemento.id === persona.id).activo).toBe(false);

  await pagina.locator(`[data-del-persona="${persona.id}"]`).click();
  await expect(pagina.locator("#modalBackdrop")).toContainText("Eliminar paciente");
  await expect(pagina.locator("#modalBackdrop"))
    .toContainText("Los ingresos históricos ya cobrados se conservan");
  await expect(pagina.locator("#btnConfDelPac")).toBeVisible();
  await pagina.locator("#btnConfDelPac").click();
  await expect.poll(async () => {
    const estado = await leerRemotoEstado(solicitud);
    return estado.state.pacientes.some((elemento) => elemento.id === persona.id);
  }).toBe(false);
});
