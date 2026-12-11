import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { crearBaseDatos } from "../../database/src/postgres.js";

const require = createRequire(new URL("../../database/package.json", import.meta.url));
const pg = require("pg");
const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const normalizationMigration = await readFile(
  path.join(__dirname, "../../database/migrations/20261211_normalize_persisted_state.sql"),
  "utf8"
);

async function crearPruebaBaseDatos() {
  const esquema = `normalization_${randomUUID().replaceAll("-", "")}`;
  const baseDatos = await crearBaseDatos(process.env.DATABASE_URL, {
    schema: esquema,
    dropSchemaOnClose: true
  });
  const grupoConexiones = new Pool({
    connectionString: process.env.DATABASE_URL,
    options: `-c search_path=${esquema}`
  });
  return { database: baseDatos, pool: grupoConexiones };
}

test("normalization migration preserves known legacy values and removes JSON columns", async () => {
  const { database: baseDatos, pool: grupoConexiones } = await crearPruebaBaseDatos();
  try {
    await grupoConexiones.query(`
      CREATE TABLE meta_attributes (meta_key TEXT PRIMARY KEY, meta_value JSONB NOT NULL);
      INSERT INTO meta_attributes VALUES ('demoDataVersion', '8'), ('schemaVersion', '9');
      ALTER TABLE application_settings
        ADD COLUMN extra JSONB NOT NULL DEFAULT '{}'::jsonb,
        ADD COLUMN selector_extra JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE periodicidades ADD COLUMN extra JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE series_citas ADD COLUMN regla JSONB;
      ALTER TABLE historial_gastos_recurrentes ADD COLUMN extra JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE configuraciones_apartado ADD COLUMN extra JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE deducciones_apartado ADD COLUMN extra JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE cobros ADD COLUMN es_grupal BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE otros_gastos ADD COLUMN obligacion_id TEXT;
      CREATE TABLE recordatorios (id TEXT PRIMARY KEY, sort_order INTEGER NOT NULL, payload JSONB NOT NULL);
      CREATE TABLE obligaciones (id TEXT PRIMARY KEY, sort_order INTEGER NOT NULL, payload JSONB NOT NULL);
    `);

    await grupoConexiones.query(`
      INSERT INTO categorias_gastos (id, sort_order, nombre, frecuencia, tipo)
      VALUES ('cat_test', 0, 'Pruebas', 'Mensual', 'Personal');
      INSERT INTO gastos_recurrentes
        (id, sort_order, nombre, categoria_id, frecuencia, valor_establecido, tipo_importe,
         fecha_inicio, primera_ocurrencia, estado)
      VALUES
        ('rec_test', 0, 'Servicio anterior', 'cat_test', 'Mensual', 1000, 'fijo',
         '2026-01-01', '2026-01-01', 'activa');
      INSERT INTO historial_gastos_recurrentes
        (gasto_recurrente_id, sort_order, fecha_efectiva, extra)
      VALUES
        ('rec_test', 0, '2026-02-01',
         '{\"nombreAnterior\":\"Nombre anterior\",\"categoriaAnterior\":\"Casa\",\"descripcionAnterior\":\"\",\"tipoImporteAnterior\":\"variable\"}');
      INSERT INTO series_citas
        (id, fecha_inicio, frecuencia_semanas, fin_tipo, fin_cantidad, fin_fecha, regla)
      VALUES
        ('serie_test', '2026-01-05', 1, 'cantidad', 2, NULL,
         '{\"fechaInicio\":\"2026-01-05\",\"frecuenciaSemanas\":2,\"diasSemana\":[1,4],\"fin\":{\"tipo\":\"cantidad\",\"cantidad\":2}}');
      INSERT INTO serie_cita_dias (serie_id, dia_semana)
      VALUES ('serie_test', 1), ('serie_test', 4);
      INSERT INTO cobros
        (id, sort_order, cita_id_snapshot, es_grupal, fecha, monto, medio, pagador, nota)
      VALUES
        ('cobro_test', 0, 'cita_hist_test', TRUE, '2026-02-01', 1000, 'Efectivo', 'Pruebas', '');
      INSERT INTO asignaciones_cobro
        (cobro_id, cita_id_snapshot, sort_order, monto)
      VALUES
        ('cobro_test', 'cita_hist_test', 0, 1000);
      INSERT INTO otros_gastos
        (id, sort_order, categoria_id, frecuencia, fecha, fecha_ocurrencia, fecha_pago,
         estado_pago, valor, obligacion_id, nota)
      VALUES
        ('gasto_obligacion_test', 0, 'cat_test', 'Mensual', '2026-03-01',
         '2026-03-01', '2026-03-01', 'pagado', 1000, 'obg_rec_test_2026-03-01', '');
    `);

    await grupoConexiones.query("BEGIN");
    try {
      await grupoConexiones.query(normalizationMigration);
      await grupoConexiones.query("COMMIT");
    } catch (error) {
      await grupoConexiones.query("ROLLBACK");
      throw error;
    }

    const meta = await grupoConexiones.query(
      "SELECT demo_data_version, state_schema_version FROM app_state_meta WHERE id = 1"
    );
    assert.deepEqual(meta.rows[0], { demo_data_version: 8, state_schema_version: 9 });

    const diasSemana = await grupoConexiones.query(
      "SELECT dia_semana FROM serie_cita_dias WHERE serie_id = 'serie_test' ORDER BY dia_semana"
    );
    assert.deepEqual(diasSemana.rows.map((row) => row.dia_semana), [1, 4]);

    const historial = await grupoConexiones.query(`
      SELECT nombre_anterior, categoria_anterior, descripcion_anterior, tipo_importe_anterior
      FROM historial_gastos_recurrentes WHERE gasto_recurrente_id = 'rec_test'
    `);
    assert.deepEqual(historial.rows[0], {
      nombre_anterior: "Nombre anterior",
      categoria_anterior: "Casa",
      descripcion_anterior: "",
      tipo_importe_anterior: "variable"
    });

    const vinculadoGasto = await grupoConexiones.query(`
      SELECT gasto_recurrente_id, obligacion_fecha::TEXT AS obligacion_fecha
      FROM otros_gastos WHERE id = 'gasto_obligacion_test'
    `);
    assert.deepEqual(vinculadoGasto.rows[0], {
      gasto_recurrente_id: "rec_test",
      obligacion_fecha: "2026-03-01"
    });

    const pagoColumnas = await grupoConexiones.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'cobros'
        AND column_name = 'es_grupal'
    `);
    assert.deepEqual(pagoColumnas.rows, []);
    const obligacionColumnas = await grupoConexiones.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'otros_gastos'
        AND column_name = 'obligacion_id'
    `);
    assert.deepEqual(obligacionColumnas.rows, []);

    const jsonColumnas = await grupoConexiones.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND data_type IN ('json', 'jsonb')
       ORDER BY table_name, column_name`
    );
    assert.deepEqual(jsonColumnas.rows, []);

    const removedTables = await grupoConexiones.query(
      `SELECT to_regclass(format('%I.%I', current_schema(), table_name)) AS name
       FROM unnest(ARRAY['meta_attributes', 'recordatorios', 'obligaciones']) AS table_name`
    );
    assert(removedTables.rows.every((row) => row.name === null));
  } finally {
    await grupoConexiones.end();
    await baseDatos.close();
  }
});

test("normalization migration refuses to discard unknown metadata atomically", async () => {
  const { database: baseDatos, pool: grupoConexiones } = await crearPruebaBaseDatos();
  try {
    await grupoConexiones.query(`
      CREATE TABLE meta_attributes (meta_key TEXT PRIMARY KEY, meta_value JSONB NOT NULL);
      INSERT INTO meta_attributes VALUES ('unmappedField', '\"preserve me\"');
    `);
    await grupoConexiones.query("BEGIN");
    await assert.rejects(grupoConexiones.query(normalizationMigration), /claves o valores no reconocidos/);
    await grupoConexiones.query("ROLLBACK");

    const resultado = await grupoConexiones.query(`
      SELECT
        (SELECT demo_data_version FROM app_state_meta WHERE id = 1) AS demo_data_version,
        to_regclass(format('%I.%I', current_schema(), 'meta_attributes')) IS NOT NULL AS metadata_table_exists
    `);
    assert.deepEqual(resultado.rows[0], {
      demo_data_version: 6,
      metadata_table_exists: true
    });
  } finally {
    await grupoConexiones.end();
    await baseDatos.close();
  }
});
