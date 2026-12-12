import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { crearBaseDatos } from "../../database/src/postgres.js";

test("admin deletion permanently removes a regular user, sessions, and tenant data", async () => {
  const schema = `admin_delete_${randomUUID().replaceAll("-", "")}`;
  const database = await crearBaseDatos(process.env.DATABASE_URL, {
    schema,
    dropSchemaOnClose: true
  });

  try {
    const enlaceAdmin = await database.createInitialAdminSetupLink();
    const admin = await database.findOrCreateGoogleUser({
      googleSub: `delete-admin-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "Deletion admin",
      adminSetupTokenHash: createHash("sha256").update(enlaceAdmin.token).digest("hex")
    });
    const user = await database.findOrCreateGoogleUser({
      googleSub: `delete-user-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "Deletion user"
    });
    const otherAdmin = await database.findOrCreateGoogleUser({
      googleSub: `delete-admin-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "Other admin"
    });
    await database.updateGoogleUserAccess(user.id, "activo", admin.id);
    await database.updateGoogleUserAccess(otherAdmin.id, "activo", admin.id);
    await database.updateGoogleUserRole(otherAdmin.id, "admin", admin.id);

    const session = {
      tokenHash: createHash("sha256").update(randomUUID()).digest("hex"),
      tabIdHash: createHash("sha256").update(randomUUID()).digest("hex"),
      csrfToken: "d".repeat(43),
      userId: user.id,
      name: user.name,
      expiresAt: new Date(Date.now() + 60_000)
    };
    await database.createAuthSession(session);
    await database.logAdminAccess({
      adminId: admin.id,
      userId: user.id,
      action: "consultar_datos"
    });
    assert.equal(await database.hasUserState(user.id), true);

    const deleted = await database.deleteGoogleUser(user.id, admin.id);

    assert.deepEqual(deleted, { id: user.id, deleted: true });
    assert.equal(await database.getGoogleUserById(user.id), null);
    assert.equal(await database.hasUserState(user.id), false);
    assert.equal(await database.getAuthSession(session.tokenHash, session.tabIdHash), null);
    assert.deepEqual(await database.listAdminAccessHistory(user.id), []);
    await assert.rejects(
      database.deleteGoogleUser(admin.id, admin.id),
      (error) => error.statusCode === 409
    );
    await assert.rejects(
      database.deleteGoogleUser(admin.id, otherAdmin.id),
      (error) => error.statusCode === 409
    );
    await assert.rejects(
      database.deleteGoogleUser(otherAdmin.id, admin.id),
      (error) => error.statusCode === 409
    );
  } finally {
    await database.close();
  }
});
