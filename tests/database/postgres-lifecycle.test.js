import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { crearBaseDatos } from "../../database/src/postgres.js";

const require = createRequire(new URL("../../database/package.json", import.meta.url));
const { Pool } = require("pg");

test("dropSchemaOnClose preserves a schema that existed before database initialization", async () => {
  const schema = `preserve_${randomUUID().replaceAll("-", "")}`;
  const administrator = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  let database;

  try {
    await administrator.query(`CREATE SCHEMA "${schema}"`);
    database = await crearBaseDatos(process.env.DATABASE_URL, {
      schema,
      dropSchemaOnClose: true
    });
    await database.close();
    database = null;

    const result = await administrator.query(
      "SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS schema_exists",
      [schema]
    );
    assert.equal(result.rows[0].schema_exists, true);
  } finally {
    await database?.close();
    await administrator.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await administrator.end();
  }
});

test("dropSchemaOnClose still removes a schema provisioned by this instance", async () => {
  const schema = `owned_${randomUUID().replaceAll("-", "")}`;
  const administrator = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  let database;

  try {
    database = await crearBaseDatos(process.env.DATABASE_URL, {
      schema,
      dropSchemaOnClose: true
    });
    await database.close();
    database = null;

    const result = await administrator.query(
      "SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS schema_exists",
      [schema]
    );
    assert.equal(result.rows[0].schema_exists, false);
  } finally {
    await database?.close();
    await administrator.end();
  }
});
