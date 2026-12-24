import assert from "node:assert/strict";
import { test } from "node:test";
import { crearOnboardingProgressStore } from "../../frontend/src/onboarding/core/progress-store.js";

test("local onboarding progress is stored without remote requests", async () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value)
  };
  const api = {
    obtenerRemotoOnboardingProgreso: () => assert.fail("unexpected remote read"),
    guardarRemotoOnboardingProgreso: () => assert.fail("unexpected remote write"),
    eliminarRemotoOnboardingProgreso: () => assert.fail("unexpected remote delete")
  };
  const progressStore = crearOnboardingProgressStore({
    storage,
    api,
    userId: "local",
    role: "user",
    remoteSyncEnabled: false
  });

  await progressStore.load();
  progressStore.dismissWelcome();
  await progressStore.reset();

  assert.equal(progressStore.isLoaded(), true);
  assert.equal(progressStore.getProgress().welcome.status, "pending");
  assert.ok(values.has("fisioclara_onboarding_v1:local:user"));
});
