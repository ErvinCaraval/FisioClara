import test from "node:test";
import assert from "node:assert/strict";
import { cargarConfiguracion } from "../../backend/src/config.js";

test("migration database URL defaults to the runtime URL and can be configured separately", () => {
  const original = process.env.DATABASE_MIGRATIONS_URL;
  try {
    delete process.env.DATABASE_MIGRATIONS_URL;
    assert.equal(
      cargarConfiguracion({ databaseUrl: "postgres://runtime", adminGoogleEmail: "admin@example.com" }).migrationDatabaseUrl,
      "postgres://runtime"
    );

    process.env.DATABASE_MIGRATIONS_URL = "postgres://migrations";
    assert.equal(
      cargarConfiguracion({ databaseUrl: "postgres://runtime", adminGoogleEmail: "admin@example.com" }).migrationDatabaseUrl,
      "postgres://migrations"
    );
  } finally {
    if (original === undefined) delete process.env.DATABASE_MIGRATIONS_URL;
    else process.env.DATABASE_MIGRATIONS_URL = original;
  }
});

test("initial administrator email defaults to the data owner and can be explicitly overridden", () => {
  const originalAdmin = process.env.FISIOCLARA_ADMIN_EMAIL;
  const originalOwner = process.env.FISIOCLARA_ALLOWED_EMAIL;
  try {
    delete process.env.FISIOCLARA_ADMIN_EMAIL;
    process.env.FISIOCLARA_ALLOWED_EMAIL = "Titular@example.com";
    assert.equal(cargarConfiguracion().adminGoogleEmail, "titular@example.com");
    assert.equal(
      cargarConfiguracion({ adminGoogleEmail: "Admin@example.com" }).adminGoogleEmail,
      "admin@example.com"
    );
  } finally {
    if (originalAdmin === undefined) delete process.env.FISIOCLARA_ADMIN_EMAIL;
    else process.env.FISIOCLARA_ADMIN_EMAIL = originalAdmin;
    if (originalOwner === undefined) delete process.env.FISIOCLARA_ALLOWED_EMAIL;
    else process.env.FISIOCLARA_ALLOWED_EMAIL = originalOwner;
  }
});

test("Google authentication requires an administrator bootstrap email", () => {
  const originalAdmin = process.env.FISIOCLARA_ADMIN_EMAIL;
  const originalOwner = process.env.FISIOCLARA_ALLOWED_EMAIL;
  try {
    delete process.env.FISIOCLARA_ADMIN_EMAIL;
    delete process.env.FISIOCLARA_ALLOWED_EMAIL;
    assert.throws(
      () => cargarConfiguracion(),
      /designar al administrador inicial/
    );
    assert.equal(
      cargarConfiguracion({ authRequired: false }).authRequired,
      false
    );
  } finally {
    if (originalAdmin === undefined) delete process.env.FISIOCLARA_ADMIN_EMAIL;
    else process.env.FISIOCLARA_ADMIN_EMAIL = originalAdmin;
    if (originalOwner === undefined) delete process.env.FISIOCLARA_ALLOWED_EMAIL;
    else process.env.FISIOCLARA_ALLOWED_EMAIL = originalOwner;
  }
});
