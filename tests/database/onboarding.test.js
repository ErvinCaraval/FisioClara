import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { crearBaseDatos } from "../../database/src/postgres.js";

function progresoValido(userId, role) {
  return {
    schemaVersion: 1,
    userId,
    role,
    welcome: {
      status: "pending",
      snoozedUntil: null,
      updatedAt: null
    },
    tours: {},
    guides: {},
    checklist: {},
    updatedAt: null
  };
}

test("onboarding progress is isolated per user and role with optimistic revisions", async () => {
  const schema = `onboarding_${randomUUID().replaceAll("-", "")}`;
  const database = await crearBaseDatos(process.env.DATABASE_URL, {
    schema,
    dropSchemaOnClose: true
  });

  try {
    const first = await database.findOrCreateGoogleUser({
      googleSub: `onboarding-first-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "Onboarding first"
    });
    const second = await database.findOrCreateGoogleUser({
      googleSub: `onboarding-second-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "Onboarding second"
    });
    const tenant = database.forUser(first.id);
    const otherTenant = database.forUser(second.id);

    assert.deepEqual(await tenant.readOnboardingProgress("usuario"), {
      progress: null,
      revision: 0,
      updatedAt: null
    });

    const initial = progresoValido(first.id, "usuario");
    const saved = await tenant.writeOnboardingProgress("usuario", initial, null);
    assert.equal(saved.revision, 1);

    const updated = structuredClone(initial);
    updated.welcome.status = "started";
    const savedAgain = await tenant.writeOnboardingProgress("usuario", updated, 1);
    assert.equal(savedAgain.revision, 2);

    await assert.rejects(
      tenant.writeOnboardingProgress("usuario", updated, 1),
      (error) => error.statusCode === 409 && error.currentRevision === 2
    );

    const admin = progresoValido(first.id, "admin");
    const adminSaved = await tenant.writeOnboardingProgress("admin", admin, null);
    assert.equal(adminSaved.revision, 1);

    assert.deepEqual(await otherTenant.readOnboardingProgress("usuario"), {
      progress: null,
      revision: 0,
      updatedAt: null
    });

    assert.deepEqual(await tenant.deleteOnboardingProgress("usuario"), {
      progress: null,
      revision: 0,
      updatedAt: null
    });
    assert.deepEqual(await tenant.readOnboardingProgress("usuario"), {
      progress: null,
      revision: 0,
      updatedAt: null
    });
  } finally {
    await database.close();
  }
});
