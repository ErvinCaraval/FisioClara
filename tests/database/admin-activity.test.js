import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { crearBaseDatos } from "../../database/src/postgres.js";

test("admin activity listing filters and pages records inside the requested user's schema", async () => {
  const schema = `admin_activity_${randomUUID().replaceAll("-", "")}`;
  const database = await crearBaseDatos(process.env.DATABASE_URL, {
    schema,
    dropSchemaOnClose: true
  });

  try {
    const firstUser = await database.findOrCreateGoogleUser({
      googleSub: `activity-test-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "Activity test one"
    });
    const selectedUser = await database.findOrCreateGoogleUser({
      googleSub: `activity-test-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "Activity test two"
    });
    await database.ensureUserState(selectedUser.id);

    const tenant = database.forUser(selectedUser.id);
    const snapshot = await tenant.readState();
    const state = structuredClone(snapshot.state);
    state.auditoria = [
      {
        id: "activity-new",
        fechaHora: "2026-12-12 10:00",
        usuario: "Titular",
        accion: "Crear cobro",
        detalle: "Cobro de prueba",
        anterior: "—",
        nuevo: "$25.000"
      },
      {
        id: "activity-old",
        fechaHora: "2026-12-11 10:00",
        usuario: "Titular",
        accion: "Crear cita",
        detalle: "Cita de prueba",
        anterior: "—",
        nuevo: "Agendada"
      }
    ];
    await tenant.writeState(state, { expectedRevision: snapshot.revision });

    const filtered = await tenant.listActivity({ page: 1, pageSize: 1, search: "cobro" });
    assert.equal(filtered.total, 1);
    assert.equal(filtered.entries[0].action, "Crear cobro");
    assert.equal(filtered.entries[0].detail, "Cobro de prueba");

    const secondPage = await tenant.listActivity({ page: 2, pageSize: 1, search: "" });
    assert.equal(secondPage.total, 2);
    assert.equal(secondPage.entries[0].action, "Crear cita");

    const otherTenant = await database.forUser(firstUser.id).readState();
    assert.deepEqual(otherTenant.state.auditoria, []);
  } finally {
    await database.close();
  }
});
