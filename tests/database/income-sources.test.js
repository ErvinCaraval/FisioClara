import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { cargarEsquemaSql } from "../../database/src/schema-loader.js";
import { mapearFuentesIngresosEstado } from "../../database/src/state/read/income-sources.js";
import { mapearPagoEstado } from "../../database/src/state/read/payments.js";
import { escribirFuentesIngresos } from "../../database/src/state/write/income-sources.js";
import { escribirPagos } from "../../database/src/state/write/payments.js";

const require = createRequire(new URL("../../database/package.json", import.meta.url));
const { Pool } = require("pg");

test("income source and manual payment database mappings preserve source, origin, and concept", async () => {
  const fuenteCreada = new Date("2026-12-01T10:00:00.000Z");
  const fuentes = mapearFuentesIngresosEstado({
    rows: [{
      id: "source_freelance",
      nombre: "Trabajo independiente",
      descripcion: "",
      color: "#14b8a6",
      activa: true,
      creado_en: fuenteCreada
    }]
  }).fuentesIngresos;
  assert.deepEqual(fuentes[0], {
    id: "source_freelance",
    nombre: "Trabajo independiente",
    descripcion: "",
    color: "#14b8a6",
    activa: true,
    creadoEn: fuenteCreada.toISOString()
  });

  const pago = {
    id: "manual_1",
    citaId: null,
    origen: "manual",
    fuenteIngresoId: "source_freelance",
    concepto: "Asesoría",
    periodoId: "period_2026-12-01_2026-12-31",
    fecha: new Date("2026-12-03T00:00:00.000Z"),
    monto: "45000",
    medio: "Transferencia",
    pagador: "Cliente externo",
    nota: ""
  };
  const leido = mapearPagoEstado({
    payments: { rows: [{
      id: pago.id,
      periodo_id: pago.periodoId,
      cobro_origen_id: null,
      fecha: pago.fecha,
      monto: pago.monto,
      medio: pago.medio,
      pagador: pago.pagador,
      nota: pago.nota,
      origen: "manual",
      fuente_ingreso_id: "source_freelance",
      concepto: "Asesoría"
    }] },
    allocationsByPayment: new Map()
  }).cobros[0];
  assert.equal(leido.origen, "manual");
  assert.equal(leido.fuenteIngresoId, "source_freelance");
  assert.equal(leido.concepto, "Asesoría");

  const statements = [];
  const cliente = {
    async query(sql, values) {
      statements.push({ sql, values });
    }
  };
  await escribirFuentesIngresos(cliente, { fuentesIngresos: fuentes });
  await escribirPagos(cliente, {
    cobros: [{
      id: "manual_1",
      origen: "manual",
      fuenteIngresoId: "source_freelance",
      concepto: "Asesoría",
      periodoId: pago.periodoId,
      fecha: "2026-12-03",
      monto: 45000,
      medio: "Transferencia",
      pagador: "Cliente externo",
      nota: "",
      esDevolucion: false
    }]
  }, new Set());

  assert.match(statements[0].sql, /INSERT INTO fuentes_ingresos/);
  assert.match(statements[1].sql, /fuente_ingreso_id, concepto/);
  assert.equal(statements[1].values[9], "manual");
  assert.equal(statements[1].values[10], "source_freelance");
  assert.equal(statements[1].values[11], "Asesoría");
});

test("manual income migration upgrades a legacy payments schema", { skip: !process.env.DATABASE_URL }, async () => {
  const schema = `income_migration_${randomUUID().replaceAll("-", "")}`;
  const administrator = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    options: `-c search_path=${schema}`
  });

  try {
    await administrator.query(`CREATE SCHEMA "${schema}"`);
    await pool.query(await cargarEsquemaSql());
    await pool.query(`
      ALTER TABLE cobros
        DROP CONSTRAINT fk_cobros_fuente_ingreso,
        DROP CONSTRAINT ck_cobros_origen,
        DROP CONSTRAINT ck_cobros_manual_fuente,
        DROP COLUMN origen,
        DROP COLUMN fuente_ingreso_id,
        DROP COLUMN concepto;
      DROP TABLE fuentes_ingresos;
    `);
    const migration = await readFile(
      new URL("../../database/migrations/20270106_add_manual_income_sources.sql", import.meta.url),
      "utf8"
    );
    await pool.query(migration);

    const columns = await pool.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'cobros'`,
      [schema]
    );
    assert.ok(columns.rows.some((row) => row.column_name === "fuente_ingreso_id"));
    assert.ok(columns.rows.some((row) => row.column_name === "concepto"));
    const constraints = await pool.query(
      "SELECT conname FROM pg_constraint WHERE conrelid = 'cobros'::regclass"
    );
    for (const nombre of ["fk_cobros_fuente_ingreso", "ck_cobros_origen", "ck_cobros_manual_fuente"]) {
      assert.ok(constraints.rows.some((row) => row.conname === nombre), `missing ${nombre}`);
    }
  } finally {
    await pool.end();
    await administrator.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await administrator.end();
  }
});
