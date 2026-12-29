import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registrarPrecompilado, representarPlantilla } from "../../frontend/src/core/templates.js";
import { etiquetasAccion, representarHistorialUsuario } from "../../frontend/src/admin.js";

registrarPrecompilado({
  history: readFileSync(new URL("../../frontend/templates/views/history.html", import.meta.url), "utf8"),
  adminUserActions: readFileSync(new URL("../../frontend/templates/views/admin-user-actions.html", import.meta.url), "utf8"),
  adminUserList: readFileSync(new URL("../../frontend/templates/views/admin-user-list.html", import.meta.url), "utf8")
});

test("admin access controls are visible and distinguish permission from suspension", () => {
  const pendingActions = etiquetasAccion("pendiente", false, 8, "usuario");
  const activeActions = etiquetasAccion("activo", false, 8, "usuario");
  const suspendedActions = etiquetasAccion("bloqueado", false, 8, "usuario");
  const ownActions = etiquetasAccion("activo", true, 7, "admin");
  const administratorActions = etiquetasAccion("activo", false, 9, "admin", "super_admin");
  const regularAdministratorActions = etiquetasAccion("activo", false, 9, "admin", "admin");

  assert.match(pendingActions, /Permitir acceso/);
  assert.match(pendingActions, /Suspender/);
  assert.match(pendingActions, /Eliminar cuenta/);
  assert.doesNotMatch(pendingActions, /Hacer administrador/);
  assert.match(activeActions, /Suspender/);
  assert.match(activeActions, /Hacer administrador/);
  assert.match(suspendedActions, /Permitir acceso/);
  assert.match(ownActions, /Tu cuenta/);
  assert.doesNotMatch(ownActions, /data-admin-status/);
  assert.doesNotMatch(ownActions, /data-admin-role/);
  assert.match(administratorActions, /Quitar administrador/);
  assert.doesNotMatch(administratorActions, /data-admin-delete/);
  assert.doesNotMatch(regularAdministratorActions, /Quitar administrador/);
});

test("super admin actions distinguish super administrators and standard accounts", () => {
  const superAdminActions = etiquetasAccion("activo", false, 12, "super_admin", "super_admin");
  const standardActions = etiquetasAccion("activo", false, 13, "usuario", "super_admin");

  assert.match(superAdminActions, /Quitar super administrador/);
  assert.doesNotMatch(superAdminActions, /data-admin-delete/);
  assert.match(standardActions, /Hacer super administrador/);
  assert.match(standardActions, /data-admin-delete/);
});

test("admin destructive confirmations use the shared dialog system", () => {
  const source = readFileSync(new URL("../../frontend/src/admin.js", import.meta.url), "utf8");
  assert.match(source, /confirmarDialog/);
  assert.doesNotMatch(source, /window\.confirm/);
});

test("admin page provides the shared confirmation dialog mount points", () => {
  const html = readFileSync(new URL("../../frontend/templates/pages/admin.html", import.meta.url), "utf8");
  assert.match(html, /id="modalBackdrop"/);
  assert.match(html, /id="modalSheet"/);
});

test("admin build precompiles the shared confirmation dialog template", () => {
  const build = readFileSync(new URL("../../frontend/scripts/build.mjs", import.meta.url), "utf8");
  const adminTemplates = build.match(
    /const adminJsPaquete = await paqueteJs\("src\/admin\.js",\s*({[\s\S]*?})\s*\);/
  )?.[1] || "";

  assert.match(adminTemplates, /["']modal-confirm["']:\s*templatesMapear\["modal-confirm"\]/);
});

test("the authenticated user name remains visible on narrow screens", () => {
  const css = readFileSync(new URL("../../frontend/assets/css/responsive.css", import.meta.url), "utf8");
  const narrowRule = css.match(/@media \(max-width: 420px\)[\s\S]*?@media \(max-width: 359px\)/)?.[0] || "";

  assert.match(narrowRule, /\.header-user-name\s*{[\s\S]*?grid-column:/);
  assert.doesNotMatch(narrowRule, /\.header-user-name\s*{[\s\S]*?display:\s*none/);
  assert.match(narrowRule, /\.header-badges\s*{[\s\S]*?grid-template-rows:\s*44px\s+auto/);
  assert.match(narrowRule, /#btnHeaderSync\s*{[\s\S]*?grid-row:\s*1/);
  assert.match(narrowRule, /#btnLogout\s*{[\s\S]*?grid-row:\s*1/);
});

test("admin user list escapes account data while rendering access actions", () => {
  const list = representarPlantilla("adminUserList", {
    hasUsers: true,
    users: [{
      id: 8,
      name: "<script>alert(1)</script>",
      email: "private@example.com",
      isSelected: true,
      ariaCurrent: "true",
      statusClass: "admin-status-activo",
      statusLabel: "Activo",
      roleLabel: "Usuario",
      actions: etiquetasAccion("activo", false, 8, "usuario")
    }]
  });

  assert.match(list, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(list, /data-admin-status="bloqueado"/);
  assert.match(list, /data-admin-delete/);
  assert.doesNotMatch(list, /<script>/);
});

test("admin renders only the selected account's read-only movement history", () => {
  const historial = representarHistorialUsuario({
    meta: { correo: "private@example.com" },
    pacientes: [{ nombre: "No mostrar" }],
    auditoria: [{ accion: "No mostrar" }],
    periodosFinancieros: [{
      id: "period_2026-01-01_2026-01-31",
      opcion: "1m",
      etiqueta: "Enero 2026",
      inicio: "2026-01-01",
      fin: "2026-01-31",
      estado: "cerrado",
      cerradoEn: "2026-02-01T00:00:00.000Z"
    }],
    cobros: [{
      id: "payment-1",
      periodoId: "period_2026-01-01_2026-01-31",
      fecha: "2026-01-12",
      monto: 250000,
      pagador: "<script>alert(1)</script>"
    }],
    otrosGastos: [],
    apartados: []
  });

  assert.match(historial, /Historial de movimientos/);
  assert.match(historial, /Enero 2026/);
  assert.match(historial, /Comparación financiera/);
  assert.match(historial, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(historial, /Información general|Actividad del espacio|Consultas de administración/);
  assert.doesNotMatch(historial, /private@example\.com|No mostrar/);
  assert.doesNotMatch(historial, /data-history-(?:print|export-xlsx|delete)/);
});
