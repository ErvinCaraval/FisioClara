import test from "node:test";
import assert from "node:assert/strict";
import { cargarConfiguracion } from "../../backend/src/config.js";

test("migration database URL defaults to the runtime URL and can be configured separately", () => {
  const original = process.env.DATABASE_MIGRATIONS_URL;
  const originalUnpooled = process.env.DATABASE_URL_UNPOOLED;
  try {
    delete process.env.DATABASE_MIGRATIONS_URL;
    delete process.env.DATABASE_URL_UNPOOLED;
    assert.equal(
      cargarConfiguracion({ databaseUrl: "postgres://runtime" }).migrationDatabaseUrl,
      "postgres://runtime"
    );
    process.env.DATABASE_MIGRATIONS_URL = "";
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
    if (originalUnpooled === undefined) delete process.env.DATABASE_URL_UNPOOLED;
    else process.env.DATABASE_URL_UNPOOLED = originalUnpooled;
  }
});

test("Neon unpooled URL is preferred for migrations when no explicit override is set", () => {
  const originalMigrationsUrl = process.env.DATABASE_MIGRATIONS_URL;
  const originalUnpooled = process.env.DATABASE_URL_UNPOOLED;
  try {
    delete process.env.DATABASE_MIGRATIONS_URL;
    process.env.DATABASE_URL_UNPOOLED = "postgres://neon-direct";
    assert.equal(cargarConfiguracion().migrationDatabaseUrl, "postgres://neon-direct");
    assert.equal(
      cargarConfiguracion({ databaseUrl: "postgres://explicit-runtime" }).migrationDatabaseUrl,
      "postgres://explicit-runtime"
    );

    process.env.DATABASE_MIGRATIONS_URL = "postgres://explicit-migrations";
    assert.equal(cargarConfiguracion().migrationDatabaseUrl, "postgres://explicit-migrations");
  } finally {
    if (originalMigrationsUrl === undefined) delete process.env.DATABASE_MIGRATIONS_URL;
    else process.env.DATABASE_MIGRATIONS_URL = originalMigrationsUrl;
    if (originalUnpooled === undefined) delete process.env.DATABASE_URL_UNPOOLED;
    else process.env.DATABASE_URL_UNPOOLED = originalUnpooled;
  }
});
test("Google authentication allows an optional initial administrator email", () => {
  const originalInitialAdmin = process.env.FISIOCLARA_INITIAL_ADMIN_EMAIL;
  const originalOwner = process.env.FISIOCLARA_ALLOWED_EMAIL;
  try {
    delete process.env.FISIOCLARA_INITIAL_ADMIN_EMAIL;
    delete process.env.FISIOCLARA_ALLOWED_EMAIL;
    const config = cargarConfiguracion();
    assert.equal(config.authRequired, true);
    assert.equal(config.initialAdminEmail, "");

    process.env.FISIOCLARA_INITIAL_ADMIN_EMAIL = " Admin@Example.com ";
    assert.equal(cargarConfiguracion().initialAdminEmail, "admin@example.com");
    process.env.FISIOCLARA_INITIAL_ADMIN_EMAIL = "invalid-email";
    assert.throws(() => cargarConfiguracion(), /FISIOCLARA_INITIAL_ADMIN_EMAIL/);
  } finally {
    if (originalInitialAdmin === undefined) delete process.env.FISIOCLARA_INITIAL_ADMIN_EMAIL;
    else process.env.FISIOCLARA_INITIAL_ADMIN_EMAIL = originalInitialAdmin;
    if (originalOwner === undefined) delete process.env.FISIOCLARA_ALLOWED_EMAIL;
    else process.env.FISIOCLARA_ALLOWED_EMAIL = originalOwner;
  }
});
