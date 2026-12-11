import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationDirectorio = path.join(__dirname, "../migrations");
const migrationVersions = [
  "20261208_remove_savings_goals_and_trips",
  "20261209_remove_predefined_expense_categories",
  "20261210_add_appointment_series",
  "20261211_normalize_persisted_state"
];
const migrations = await Promise.all(migrationVersions.map(async (version) => [
  version,
  await fs.readFile(path.join(migrationDirectorio, `${version}.sql`), "utf8")
]));

export async function ejecutarMigrations(grupoConexiones) {
  const cliente = await grupoConexiones.connect();
  try {
    await cliente.query("BEGIN");
    await cliente.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["fisioclara_schema_migrations"]);
    await cliente.query(`
      CREATE TABLE IF NOT EXISTS app_schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    for (const [version, sql] of migrations) {
      const existente = await cliente.query(
        "SELECT version FROM app_schema_migrations WHERE version = $1",
        [version]
      );
      if (existente.rowCount) continue;
      await cliente.query(sql);
      await cliente.query("INSERT INTO app_schema_migrations (version) VALUES ($1)", [version]);
    }
    await cliente.query("COMMIT");
  } catch (error) {
    await cliente.query("ROLLBACK");
    throw error;
  } finally {
    cliente.release();
  }
}
