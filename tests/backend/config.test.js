import test from "node:test";
import assert from "node:assert/strict";
import { cargarConfiguracion } from "../../backend/src/config.js";

test("migration database URL defaults to the runtime URL and can be configured separately", () => {
  const original = process.env.DATABASE_MIGRATIONS_URL;
  try {
    delete process.env.DATABASE_MIGRATIONS_URL;
    assert.equal(
      cargarConfiguracion({ databaseUrl: "postgres://runtime" }).migrationDatabaseUrl,
      "postgres://runtime"
    );

    process.env.DATABASE_MIGRATIONS_URL = "postgres://migrations";
    assert.equal(
      cargarConfiguracion({ databaseUrl: "postgres://runtime" }).migrationDatabaseUrl,
      "postgres://migrations"
    );
  } finally {
    if (original === undefined) delete process.env.DATABASE_MIGRATIONS_URL;
    else process.env.DATABASE_MIGRATIONS_URL = original;
  }
});
test("Google authentication does not require an administrator email in environment configuration", () => {
  const originalAdmin = process.env.FISIOCLARA_ADMIN_EMAIL;
  const originalOwner = process.env.FISIOCLARA_ALLOWED_EMAIL;
  try {
    delete process.env.FISIOCLARA_ADMIN_EMAIL;
    delete process.env.FISIOCLARA_ALLOWED_EMAIL;
    const config = cargarConfiguracion();
    assert.equal(config.authRequired, true);
    assert.equal("adminGoogleEmail" in config, false);
  } finally {
    if (originalAdmin === undefined) delete process.env.FISIOCLARA_ADMIN_EMAIL;
    else process.env.FISIOCLARA_ADMIN_EMAIL = originalAdmin;
    if (originalOwner === undefined) delete process.env.FISIOCLARA_ALLOWED_EMAIL;
    else process.env.FISIOCLARA_ALLOWED_EMAIL = originalOwner;
  }
});
