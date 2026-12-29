import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cargarEsquemaSql } from "./schema-loader.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationDirectorio = path.join(__dirname, "../migrations");
export const migrationVersions = [
  "20261208_remove_savings_goals_and_trips",
  "20261209_remove_predefined_expense_categories",
  "20261210_add_appointment_series",
  "20261211_normalize_persisted_state",
  "20261212_align_state_schema_version",
  "20261213_enforce_domain_constraints",
  "20261214_normalize_relational_links",
  "20261215_enforce_single_auth_session",
  "20261216_bind_auth_session_to_tab",
  "20261217_add_period_cadence",
  "20261218_enforce_tithe_amount_integrity",
  "20261219_period_settings_per_frequency",
  "20261220_remove_grouped_payments_and_projected_obligations",
  "20261221_reintroduce_recurring_expenses",
  "20261222_add_financial_period_closures",
  "20261223_link_savings_deliveries_to_closed_periods",
  "20261224_add_period_option_catalog",
  "20261225_link_auth_sessions_to_user",
  "20261226_enable_multiuser_google_tenants",
  "20261227_add_admin_user_approval",
  "20261228_add_admin_access_audit",
  "20261229_admin_bootstrap_and_role_management",
  "20261230_admin_setup_link_consumer",
  "20261231_period_customization_lock",
  "20270101_expense_formula_snapshots",
  "20270102_allow_anchor_in_exact_periods",
  "20270103_prevent_empty_financial_period_closures",
  "20270104_prevent_appointments_in_closed_periods",
  "20270105_bound_recurring_expenses_to_periods",
  "20270106_add_manual_income_sources",
  "20270107_normalize_period_configurations",
  "20270108_normalize_recurring_expense_occurrences",
  "20270109_normalize_payment_relations",
  "20270110_normalize_expense_formula_storage",
  "20270111_require_income_or_expense_for_period_closure",
  "20270112_add_onboarding_progress",
  "20270113_prevent_overlapping_closed_periods",
  "20270114_persist_period_customization_restore",
  "20270115_prevent_early_financial_period_closures",
  "20270116_preserve_appointments_with_closed_periods",
  "20270117_google_calendar_integration",
  "20270118_add_super_admin_role"
];
const migrations = await Promise.all(migrationVersions.map(async (version) => [
  version,
  await fs.readFile(path.join(migrationDirectorio, `${version}.sql`), "utf8")
]));

/**
 * Ejecuta las migraciones SQL pendientes de forma transaccional y protegida por lock.
 * @param {import("pg").Pool} grupoConexiones Pool con permisos DDL sobre el esquema destino.
 * @param {{schema?: string|null, initializeSchema?: boolean}} opciones Contexto del esquema.
 * @returns {Promise<void>} Resuelve cuando todas las migraciones han sido verificadas/aplicadas.
 * @throws {Error} Si el nombre del esquema es inválido o falla alguna sentencia SQL.
 * @sideeffect Crea el esquema si aplica, carga esquema base y registra versiones aplicadas.
 */
export async function ejecutarMigrations(grupoConexiones, { schema = null, initializeSchema = false } = {}) {
  if (schema && !/^fisioclara_usuario_[1-9]\d*_[a-f0-9]{16}$/.test(schema)) {
    throw new Error("El esquema de usuario PostgreSQL no es válido.");
  }
  const cliente = await grupoConexiones.connect();
  try {
    await cliente.query("BEGIN");
    await cliente.query(
      "SELECT pg_advisory_xact_lock(hashtext($1))",
      [schema ? `fisioclara_schema_migrations:${schema}` : "fisioclara_schema_migrations"]
    );
    if (schema) {
      await cliente.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
      await cliente.query(`SET LOCAL search_path TO "${schema}"`);
    }

    if (initializeSchema) {
      const schemaExists = await cliente.query(
        "SELECT to_regclass('app_schema_migrations') IS NOT NULL AS initialized"
      );
      if (!schemaExists.rows[0].initialized) {
        await cliente.query(await cargarEsquemaSql());
      }
    }

    await cliente.query(`
      CREATE TABLE IF NOT EXISTS app_schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    const aplicadasResultado = await cliente.query("SELECT version FROM app_schema_migrations");
    const versionesAplicadas = new Set(aplicadasResultado.rows.map((fila) => fila.version));
    for (const [version, sql] of migrations) {
      if (versionesAplicadas.has(version)) continue;
      await cliente.query(sql);
      await cliente.query("INSERT INTO app_schema_migrations (version) VALUES ($1)", [version]);
      versionesAplicadas.add(version);
    }
    await cliente.query("COMMIT");
  } catch (error) {
    await cliente.query("ROLLBACK");
    throw error;
  } finally {
    cliente.release();
  }
}
