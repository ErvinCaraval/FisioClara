import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { crearBaseDatos, obtenerHoyISO } from "../../database/src/postgres.js";
import { ejecutarMigrations, migrationVersions } from "../../database/src/migrations.js";
import { cargarEsquemaSql } from "../../database/src/schema-loader.js";

const require = createRequire(new URL("../../database/package.json", import.meta.url));
const pg = require("pg");
const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const esquemaFinalSql = await readFile(
  path.join(__dirname, "../../database/schema.sql"),
  "utf8"
);
const normalizationMigration = await readFile(
  path.join(__dirname, "../../database/migrations/20261211_normalize_persisted_state.sql"),
  "utf8"
);
const stateSchemaVersionMigration = await readFile(
  path.join(__dirname, "../../database/migrations/20261212_align_state_schema_version.sql"),
  "utf8"
);
const relationalNormalizationMigration = await readFile(
  path.join(__dirname, "../../database/migrations/20261214_normalize_relational_links.sql"),
  "utf8"
);
const savingsPeriodMigration = await readFile(
  path.join(__dirname, "../../database/migrations/20261223_link_savings_deliveries_to_closed_periods.sql"),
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

async function crearEsquemaObjetivoSinMigraciones() {
  const esquema = `schema_only_${randomUUID().replaceAll("-", "")}`;
  const administrador = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  await administrador.query(`CREATE SCHEMA "${esquema}"`);
  await administrador.end();

  const grupoConexiones = new Pool({
    connectionString: process.env.DATABASE_URL,
    options: `-c search_path=${esquema}`
  });
  try {
    await grupoConexiones.query(await cargarEsquemaSql());
    return {
      pool: grupoConexiones,
      async close() {
        await grupoConexiones.end();
        const limpieza = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
        try {
          await limpieza.query(`DROP SCHEMA IF EXISTS "${esquema}" CASCADE`);
        } finally {
          await limpieza.end();
        }
      }
    };
  } catch (error) {
    await grupoConexiones.end();
    const limpieza = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    try {
      await limpieza.query(`DROP SCHEMA IF EXISTS "${esquema}" CASCADE`);
    } finally {
      await limpieza.end();
    }
    throw error;
  }
}

async function crearEsquemaHastaMigracion(versionLimite) {
  const esquema = await crearEsquemaObjetivoSinMigraciones();
  for (const version of migrationVersions) {
    if (version >= versionLimite) break;
    const sql = await readFile(
      path.join(__dirname, `../../database/migrations/${version}.sql`),
      "utf8"
    );
    await esquema.pool.query(sql);
  }
  return esquema;
}

test("exact periods persist cadence anchors in all period configuration tables", async () => {
  const migrationVersion = "20270102_allow_anchor_in_exact_periods";
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaHastaMigracion(migrationVersion);
  try {
    const migration = await readFile(
      path.join(__dirname, `../../database/migrations/${migrationVersion}.sql`),
      "utf8"
    );
    await grupoConexiones.query(migration);
    await grupoConexiones.query(`
      INSERT INTO application_settings
        (id, tipo_empresa, selector_opcion, selector_fecha_referencia, period_mode, period_interval,
         period_anchor_date, period_custom_start, period_custom_end)
      VALUES (1, 'PN', '6m', '2027-01-05', 'rango', 1, '2027-01-05', '2027-01-05', '2027-07-04')
      ON CONFLICT (id) DO UPDATE SET
        selector_opcion = EXCLUDED.selector_opcion,
        selector_fecha_referencia = EXCLUDED.selector_fecha_referencia,
        period_mode = EXCLUDED.period_mode,
        period_interval = EXCLUDED.period_interval,
        period_anchor_date = EXCLUDED.period_anchor_date,
        period_custom_start = EXCLUDED.period_custom_start,
        period_custom_end = EXCLUDED.period_custom_end;
      INSERT INTO selector_period_configurations
        (period_option, period_mode, period_interval, period_anchor_date, period_custom_start, period_custom_end)
      VALUES ('6m', 'rango', 1, '2027-01-05', '2027-01-05', '2027-07-04')
      ON CONFLICT (period_option) DO UPDATE SET
        period_mode = EXCLUDED.period_mode,
        period_interval = EXCLUDED.period_interval,
        period_anchor_date = EXCLUDED.period_anchor_date,
        period_custom_start = EXCLUDED.period_custom_start,
        period_custom_end = EXCLUDED.period_custom_end;
      INSERT INTO periodicidades
        (module_key, nombre, opcion, estado, period_mode, period_interval,
         period_anchor_date, period_custom_start, period_custom_end)
      VALUES ('ingresos', 'Ingresos', '6m', 'activa', 'rango', 1, '2027-01-05', '2027-01-05', '2027-07-04')
      ON CONFLICT (module_key) DO UPDATE SET
        period_mode = EXCLUDED.period_mode,
        period_interval = EXCLUDED.period_interval,
        period_anchor_date = EXCLUDED.period_anchor_date,
        period_custom_start = EXCLUDED.period_custom_start,
        period_custom_end = EXCLUDED.period_custom_end;
      INSERT INTO periodicidad_period_configurations
        (module_key, period_option, period_mode, period_interval, period_anchor_date, period_custom_start, period_custom_end)
      VALUES ('ingresos', '6m', 'rango', 1, '2027-01-05', '2027-01-05', '2027-07-04')
      ON CONFLICT (module_key, period_option) DO UPDATE SET
        period_mode = EXCLUDED.period_mode,
        period_interval = EXCLUDED.period_interval,
        period_anchor_date = EXCLUDED.period_anchor_date,
        period_custom_start = EXCLUDED.period_custom_start,
        period_custom_end = EXCLUDED.period_custom_end;
    `);
  } finally {
    await cerrar();
  }
});

test("period configuration normalization keeps active values in per-option rows", async () => {
  const migrationVersion = "20270107_normalize_period_configurations";
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaHastaMigracion(migrationVersion);
  const migration = await readFile(
    path.join(__dirname, `../../database/migrations/${migrationVersion}.sql`),
    "utf8"
  );
  try {
    await grupoConexiones.query(`
      INSERT INTO application_settings
        (id, tipo_empresa, selector_opcion, selector_fecha_referencia, period_mode,
         period_interval, period_custom_start, period_custom_end)
      VALUES (1, 'PN', '3m', '2027-03-15', 'rango', 1, '2027-02-01', '2027-04-30');
      INSERT INTO selector_period_configurations
        (period_option, period_mode, period_interval, period_custom_start, period_custom_end)
      VALUES ('3m', 'rango', 1, '2027-02-01', '2027-04-30');
      INSERT INTO periodicidades
        (module_key, nombre, opcion, estado, period_mode, period_interval,
         period_custom_start, period_custom_end)
      VALUES ('ingresos', 'Ingresos', '3m', 'activa', 'rango', 1, '2027-02-01', '2027-04-30');
      INSERT INTO periodicidad_period_configurations
        (module_key, period_option, period_mode, period_interval, period_custom_start, period_custom_end)
      VALUES ('ingresos', '3m', 'rango', 1, '2027-02-01', '2027-04-30');
    `);
    await grupoConexiones.query(migration);

    const obsoleteColumns = await grupoConexiones.query(`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND table_name IN ('application_settings', 'periodicidades')
        AND column_name IN (
          'period_mode', 'period_interval', 'period_anchor_date',
          'period_custom_start', 'period_custom_end'
        )
    `);
    assert.deepEqual(obsoleteColumns.rows, []);
    const activeSettings = await grupoConexiones.query(
      `SELECT period_mode, period_custom_start::TEXT AS start, period_custom_end::TEXT AS end
       FROM selector_period_configurations WHERE period_option = '3m'`
    );
    assert.deepEqual(activeSettings.rows[0], {
      period_mode: "rango",
      start: "2027-02-01",
      end: "2027-04-30"
    });
    const activeModule = await grupoConexiones.query(
      `SELECT period_mode FROM periodicidad_period_configurations
       WHERE module_key = 'ingresos' AND period_option = '3m'`
    );
    assert.equal(activeModule.rows[0].period_mode, "rango");
  } finally {
    await cerrar();
  }
});

test("recurring expense occurrence normalization preserves existing links", async () => {
  const migrationVersion = "20270108_normalize_recurring_expense_occurrences";
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaHastaMigracion(migrationVersion);
  const migration = await readFile(
    path.join(__dirname, `../../database/migrations/${migrationVersion}.sql`),
    "utf8"
  );
  try {
    await grupoConexiones.query(`
      INSERT INTO periodos_financieros
        (id, opcion, etiqueta, fecha_inicio, fecha_fin, estado)
      VALUES ('period_occurrence', '1m', 'Marzo', '2027-03-01', '2027-03-31', 'abierto');
      INSERT INTO categorias_gastos (id, sort_order, nombre, frecuencia, tipo)
      VALUES ('category_occurrence', 0, 'Servicios', 'Mensual', 'Personal');
      INSERT INTO gastos_recurrentes
        (id, sort_order, nombre, categoria_id, periodo_id, frecuencia, valor_establecido,
         tipo_importe, fecha_inicio, estado)
      VALUES ('recurrence_test', 0, 'Internet', 'category_occurrence', 'period_occurrence',
              'Mensual', 1000, 'fijo', '2027-03-01', 'activa');
      INSERT INTO otros_gastos
        (id, sort_order, categoria_id, frecuencia, fecha_ocurrencia, fecha_pago, estado_pago,
         valor, gasto_recurrente_id, fecha_programada, nota)
      VALUES ('expense_occurrence', 0, 'category_occurrence', 'Mensual', '2027-03-04',
              '2027-03-04', 'pagado', 1000, 'recurrence_test', '2027-03-04', '');
      INSERT INTO gastos_recurrentes_ocurrencias
        (gasto_recurrente_id, fecha, gasto_id, omitida)
      VALUES ('recurrence_test', '2027-03-04', NULL, TRUE);
    `);
    await grupoConexiones.query(migration);
    const linkedOccurrence = await grupoConexiones.query(
      `SELECT gasto_id, omitida FROM gastos_recurrentes_ocurrencias
       WHERE gasto_recurrente_id = 'recurrence_test' AND fecha = '2027-03-04'`
    );
    assert.deepEqual(linkedOccurrence.rows[0], {
      gasto_id: "expense_occurrence",
      omitida: false
    });
    const removedColumns = await grupoConexiones.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'otros_gastos'
        AND column_name IN ('gasto_recurrente_id', 'fecha_programada')
    `);
    assert.deepEqual(removedColumns.rows, []);
  } finally {
    await cerrar();
  }
});

test("payment normalization preserves refunds and removes duplicated allocation amounts", async () => {
  const migrationVersion = "20270109_normalize_payment_relations";
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaHastaMigracion(migrationVersion);
  const migration = await readFile(
    path.join(__dirname, `../../database/migrations/${migrationVersion}.sql`),
    "utf8"
  );
  try {
    await grupoConexiones.query(`
      INSERT INTO cobros (id, sort_order, fecha, monto, medio, pagador, nota, es_devolucion)
      VALUES ('payment_source', 0, '2027-03-10', 10000, 'Efectivo', 'Cliente', '', FALSE);
      INSERT INTO asignaciones_cobro
        (cobro_id, cita_id_snapshot, sort_order, monto)
      VALUES ('payment_source', 'appointment_snapshot', 0, 10000);
    `);
    await grupoConexiones.query(
      `INSERT INTO cobros
         (id, sort_order, cobro_origen_id, fecha, monto, medio, pagador, nota, es_devolucion)
       VALUES ('payment_refund', 1, 'payment_source', '2027-03-11', -2000, 'Efectivo', 'Cliente', '', TRUE)`
    );
    await grupoConexiones.query(migration);

    const payments = await grupoConexiones.query(
      "SELECT id, monto, cobro_origen_id FROM cobros ORDER BY id"
    );
    assert.deepEqual(payments.rows, [
      { id: "payment_refund", monto: "-2000", cobro_origen_id: "payment_source" },
      { id: "payment_source", monto: "10000", cobro_origen_id: null }
    ]);
    const allocation = await grupoConexiones.query(
      "SELECT cobro_id, cita_id_snapshot FROM asignaciones_cobro"
    );
    assert.deepEqual(allocation.rows, [{
      cobro_id: "payment_source",
      cita_id_snapshot: "appointment_snapshot"
    }]);
  } finally {
    await cerrar();
  }
});

test("formula normalization migrates JSON snapshots into formula and variable relations", async () => {
  const migrationVersion = "20270110_normalize_expense_formula_storage";
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaHastaMigracion(migrationVersion);
  const migration = await readFile(
    path.join(__dirname, `../../database/migrations/${migrationVersion}.sql`),
    "utf8"
  );
  try {
    await grupoConexiones.query(`
      INSERT INTO categorias_gastos (id, sort_order, nombre, frecuencia, tipo)
      VALUES ('category_formula', 0, 'Insumos', 'Ocasional', 'Trabajo');
      INSERT INTO otros_gastos
        (id, sort_order, categoria_id, frecuencia, fecha_ocurrencia, fecha_pago,
         estado_pago, valor, calculo_formula, nota)
      VALUES ('expense_formula', 0, 'category_formula', 'Ocasional', '2027-03-10',
              '2027-03-10', 'pagado', 6000,
              '{"version":1,"expression":"cantidad * precio","variables":{"cantidad":2,"precio":3000}}',
              '');
    `);
    await grupoConexiones.query(migration);

    const formula = await grupoConexiones.query(
      "SELECT gasto_id, version, expresion FROM formulas_gasto"
    );
    assert.deepEqual(formula.rows[0], {
      gasto_id: "expense_formula",
      version: 1,
      expresion: "cantidad * precio"
    });
    const variables = await grupoConexiones.query(
      "SELECT nombre, valor::TEXT AS valor FROM variables_formula_gasto ORDER BY nombre"
    );
    assert.deepEqual(variables.rows, [
      { nombre: "cantidad", valor: "2" },
      { nombre: "precio", valor: "3000" }
    ]);
    const formulaColumn = await grupoConexiones.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'otros_gastos'
        AND column_name = 'calculo_formula'
    `);
    assert.deepEqual(formulaColumn.rows, []);
  } finally {
    await cerrar();
  }
});

test("savings delivery migration backfills unique periods and leaves ambiguous dates unlinked", async () => {
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaObjetivoSinMigraciones();

  try {
    await grupoConexiones.query("DROP INDEX idx_entregas_apartado_periodo");
    await grupoConexiones.query(
      "ALTER TABLE entregas_apartado DROP COLUMN periodo_id, DROP COLUMN nombre_regla_snapshot"
    );
    await grupoConexiones.query(
      `INSERT INTO periodos_financieros
         (id, opcion, etiqueta, fecha_inicio, fecha_fin, estado, cerrado_en)
       VALUES
         ('period_2027-03-03_2027-04-02', '1m', 'Marzo–abril', '2027-03-03', '2027-04-02', 'cerrado', NOW()),
         ('period_2027-04-02_2027-05-01', '1m', 'Abril–mayo', '2027-04-02', '2027-05-01', 'cerrado', NOW())`
    );
    await grupoConexiones.query(
      `INSERT INTO apartados
         (id, sort_order, nombre, tipo, valor, base, destino, frecuencia, estado)
       VALUES ('apa_ahorro', 0, 'Ahorro terapia', 'porcentaje', 20, 'd', 'Cuenta', 'Mensual', 'activa')`
    );
    await grupoConexiones.query(
      `INSERT INTO entregas_apartado (id, apartado_id, sort_order, fecha, monto)
       VALUES
         ('ent_unico', 'apa_ahorro', 0, '2027-03-19', 27000),
         ('ent_ambiguo', 'apa_ahorro', 1, '2027-04-02', 10000)`
    );

    await grupoConexiones.query(savingsPeriodMigration);

    const aportes = await grupoConexiones.query(
      `SELECT id, periodo_id, nombre_regla_snapshot
       FROM entregas_apartado ORDER BY sort_order`
    );
    assert.deepEqual(aportes.rows, [
      {
        id: "ent_unico",
        periodo_id: "period_2027-03-03_2027-04-02",
        nombre_regla_snapshot: "Ahorro terapia"
      },
      {
        id: "ent_ambiguo",
        periodo_id: null,
        nombre_regla_snapshot: "Ahorro terapia"
      }
    ]);
  } finally {
    await cerrar();
  }
});

test("Google-user migration invalidates legacy sessions and enforces one linked session", async () => {
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaObjetivoSinMigraciones();
  const sesionAnterior = createHash("sha256").update(randomUUID()).digest("hex");
  const sesionReciente = createHash("sha256").update(randomUUID()).digest("hex");

  try {
    await grupoConexiones.query(
      `INSERT INTO sesiones_autenticacion
         (token_hash, csrf_token, correo, nombre, creado_en, expira_en)
       VALUES
         ($1, $2, 'titular@example.com', 'Sesión anterior', NOW() - INTERVAL '2 minutes', NOW() + INTERVAL '1 hour'),
         ($3, $4, 'TITULAR@EXAMPLE.COM', 'Sesión reciente', NOW() - INTERVAL '1 minute', NOW() + INTERVAL '1 hour')`,
      [sesionAnterior, "a".repeat(43), sesionReciente, "b".repeat(43)]
    );

    await ejecutarMigrations(grupoConexiones);

    const sesiones = await grupoConexiones.query(
      "SELECT token_hash FROM sesiones_autenticacion"
    );
    assert.deepEqual(sesiones.rows, []);
    const columnas = await grupoConexiones.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = current_schema()
         AND table_name = 'sesiones_autenticacion'`
    );
    assert.ok(columnas.rows.some(({ column_name }) => column_name === "usuario_id"));
    assert.ok(columnas.rows.every(({ column_name }) => !["correo", "nombre"].includes(column_name)));
    await grupoConexiones.query(
      `INSERT INTO usuarios (id, correo_google, nombre)
       VALUES (1, 'titular@example.com', 'Titular')`
    );
    const tokenActual = createHash("sha256").update(randomUUID()).digest("hex");
    await grupoConexiones.query(
      `INSERT INTO sesiones_autenticacion
         (token_hash, csrf_token, usuario_id, expira_en, tab_id_hash)
       VALUES ($1, $2, 1, NOW() + INTERVAL '1 hour', $3)`,
      [tokenActual, "c".repeat(43), "d".repeat(64)]
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO sesiones_autenticacion
           (token_hash, csrf_token, usuario_id, expira_en, tab_id_hash)
         VALUES ($1, $2, 1, NOW() + INTERVAL '1 hour', $3)`,
        [createHash("sha256").update(randomUUID()).digest("hex"), "e".repeat(43), "f".repeat(64)]
      ),
      (error) => error.code === "23505"
    );
  } finally {
    await cerrar();
  }
});

test("Google account bootstrap links the existing owner to one stable Google identity", async () => {
  const { database, pool: grupoConexiones } = await crearPruebaBaseDatos();

  try {
    const usuario = await database.ensureAuthorizedGoogleUser("titular@example.com");
    const inicialDesactualizado = await database.ensureAuthorizedGoogleUser("otro@example.com");
    assert.equal(usuario.email, "titular@example.com");
    assert.equal(inicialDesactualizado.email, "titular@example.com");

    const identidadOriginal = await database.findOrCreateGoogleUser({
      googleSub: "google-sub-owner",
      email: "titular@example.com",
      name: "Titular"
    });
    const identidadRepetida = await database.findOrCreateGoogleUser({
      googleSub: "google-sub-owner",
      email: "titular.actualizado@example.com",
      name: "Titular actualizado"
    });
    assert.equal(identidadOriginal.id, usuario.id);
    assert.equal(identidadRepetida.id, usuario.id);
    assert.deepEqual(await database.getAuthorizedGoogleUser(), {
      id: usuario.id,
      email: "titular.actualizado@example.com",
      name: "Titular actualizado"
    });
    await assert.rejects(
      database.findOrCreateGoogleUser({
        googleSub: "different-google-sub",
        email: "titular.actualizado@example.com",
        name: "No autorizado"
      }),
      (error) => error.statusCode === 409
    );
  } finally {
    await grupoConexiones.end();
    await database.close();
  }
});

test("Google sign-ups remain pending until an administrator activates them, and blocking revokes sessions", async () => {
  const { database, pool: grupoConexiones } = await crearPruebaBaseDatos();
  try {
    const enlaceAdmin = await database.createInitialAdminSetupLink();
    const adminSetupTokenHash = createHash("sha256").update(enlaceAdmin.token).digest("hex");
    assert.equal(await database.validateInitialAdminSetupLink(adminSetupTokenHash), true);
    const admin = await database.findOrCreateGoogleUser({
      googleSub: "bootstrap-admin-sub",
      email: "admin@example.com",
      name: "Admin",
      adminSetupTokenHash
    });
    const enlaceConsumido = await grupoConexiones.query(
      `SELECT consumido_en, consumido_por_usuario_id
       FROM enlaces_configuracion_admin
       WHERE id = 1`
    );
    assert.ok(enlaceConsumido.rows[0].consumido_en);
    assert.equal(Number(enlaceConsumido.rows[0].consumido_por_usuario_id), admin.id);
    const relacionConsumidor = await grupoConexiones.query(
      `SELECT 1 FROM pg_constraint
       WHERE conname = 'fk_enlaces_configuracion_admin_usuario_consumidor'
         AND contype = 'f'
         AND conrelid = 'enlaces_configuracion_admin'::regclass
         AND confrelid = 'usuarios'::regclass`
    );
    assert.equal(relacionConsumidor.rowCount, 1);
    assert.equal(await database.validateInitialAdminSetupLink(adminSetupTokenHash), false);
    await assert.rejects(
      database.createInitialAdminSetupLink(),
      (error) => error.statusCode === 409
    );
    await assert.rejects(
      database.findOrCreateGoogleUser({
        googleSub: "replayed-setup-link",
        email: "replay@example.com",
        name: "Replay",
        adminSetupTokenHash
      }),
      (error) => error.code === "ADMIN_SETUP_LINK_INVALID"
    );
    const pending = await database.findOrCreateGoogleUser({
      googleSub: "pending-user-sub",
      email: "pending@example.com",
      name: "Pending User"
    });

    assert.deepEqual(
      { role: admin.role, status: admin.status },
      { role: "super_admin", status: "activo" }
    );
    assert.deepEqual(
      { role: pending.role, status: pending.status },
      { role: "usuario", status: "pendiente" }
    );
    assert.equal(await database.hasUserState(pending.id), false);
    assert.equal((await database.getGoogleUserById(pending.id)).email, pending.email);
    await assert.rejects(
      database.updateGoogleUserRole(pending.id, "admin", admin.id),
      (error) => error.statusCode === 409
    );
    await assert.rejects(
      database.createAuthSession({
        tokenHash: createHash("sha256").update(randomUUID()).digest("hex"),
        csrfToken: "c".repeat(43),
        userId: pending.id,
        name: pending.name,
        expiresAt: new Date(Date.now() + 60_000),
        tabIdHash: createHash("sha256").update(randomUUID()).digest("hex")
      }),
      (error) => error.statusCode === 403
    );

    const activated = await database.updateGoogleUserAccess(pending.id, "activo", admin.id);
    assert.equal(activated.status, "activo");
    assert.equal(await database.hasUserState(pending.id), true);
    const promoted = await database.updateGoogleUserRole(pending.id, "admin", admin.id);
    assert.equal(promoted.role, "admin");
    const demoted = await database.updateGoogleUserRole(pending.id, "usuario", admin.id);
    assert.equal(demoted.role, "usuario");
    const session = {
      tokenHash: createHash("sha256").update(randomUUID()).digest("hex"),
      tabIdHash: createHash("sha256").update(randomUUID()).digest("hex"),
      csrfToken: "d".repeat(43),
      userId: pending.id,
      name: pending.name,
      expiresAt: new Date(Date.now() + 60_000)
    };
    await database.createAuthSession(session);
    assert.ok(await database.getAuthSession(session.tokenHash, session.tabIdHash));

    const blocked = await database.updateGoogleUserAccess(pending.id, "bloqueado", admin.id);
    assert.equal(blocked.status, "bloqueado");
    assert.equal(await database.getAuthSession(session.tokenHash, session.tabIdHash), null);
    assert.deepEqual(
      await database.updateGoogleUserAccess(pending.id, "activo", admin.id).then(({ role, status }) => ({ role, status })),
      { role: "usuario", status: "activo" }
    );
    await database.logAdminAccess({
      adminId: admin.id,
      userId: pending.id,
      action: "consultar_datos"
    });
    const historial = await database.listAdminAccessHistory(pending.id);
    assert.ok(historial.some((registro) => registro.action === "consultar_datos"));
    assert.ok(historial.some((registro) => registro.action === "aprobar_usuario"));
    assert.ok(historial.some((registro) => registro.action === "bloquear_usuario"));
    assert.ok(historial.some((registro) => registro.action === "reactivar_usuario"));
    assert.ok(historial.some((registro) => registro.action === "promover_administrador"));
    assert.ok(historial.some((registro) => registro.action === "revocar_administrador"));
    await assert.rejects(
      database.updateGoogleUserRole(admin.id, "usuario", admin.id),
      (error) => error.statusCode === 409
    );
    await assert.rejects(
      database.updateGoogleUserAccess(admin.id, "bloqueado", admin.id),
      (error) => error.statusCode === 409
    );
  } finally {
    await grupoConexiones.end();
    await database.close();
  }
});

test("configured initial admin email activates only its account before any admin exists", async () => {
  const { database, pool: grupoConexiones } = await crearPruebaBaseDatos();
  try {
    const pending = await database.findOrCreateGoogleUser({
      googleSub: "configured-initial-admin-sub",
      email: "owner@example.com",
      name: "Owner"
    });
    const setupLink = await database.createInitialAdminSetupLink();
    const setupLinkHash = createHash("sha256").update(setupLink.token).digest("hex");

    const admin = await database.findOrCreateGoogleUser({
      googleSub: "configured-initial-admin-sub",
      email: "OWNER@example.com",
      name: "Owner",
      initialAdminEmail: " Owner@Example.com "
    });

    assert.deepEqual(
      { id: admin.id, role: admin.role, status: admin.status },
      { id: pending.id, role: "super_admin", status: "activo" }
    );
    assert.equal(await database.validateInitialAdminSetupLink(setupLinkHash), false);

    const other = await database.findOrCreateGoogleUser({
      googleSub: "other-first-admin-candidate",
      email: "other@example.com",
      name: "Other",
      initialAdminEmail: "other@example.com"
    });
    assert.deepEqual(
      { role: other.role, status: other.status },
      { role: "usuario", status: "pendiente" }
    );
    await assert.rejects(
      database.createInitialAdminSetupLink(),
      (error) => error.statusCode === 409
    );
    const savedAdmin = await database.getGoogleUserById(admin.id);
    assert.equal(savedAdmin.email, "owner@example.com");
    const setupLinkUse = await grupoConexiones.query(
      "SELECT consumido_por_usuario_id FROM enlaces_configuracion_admin WHERE id = 1"
    );
    assert.equal(Number(setupLinkUse.rows[0].consumido_por_usuario_id), admin.id);
  } finally {
    await grupoConexiones.end();
    await database.close();
  }
});

test("Google sign-ins replace prior sessions for the single authorized user, including concurrent logins", async () => {
  const { database, pool: grupoConexiones } = await crearPruebaBaseDatos();
  const crearSesion = (userId) => ({
    tokenHash: createHash("sha256").update(randomUUID()).digest("hex"),
    tabIdHash: createHash("sha256").update(randomUUID()).digest("hex"),
    csrfToken: "c".repeat(43),
    userId,
    name: "Titular",
    expiresAt: new Date(Date.now() + 60_000)
  });

  try {
    const usuario = await database.ensureAuthorizedGoogleUser("titular@example.com");
    const anterior = crearSesion(usuario.id);
    const actual = crearSesion(usuario.id);
    await database.createAuthSession(anterior);
    await database.createAuthSession(actual);

    assert.equal(await database.getAuthSession(anterior.tokenHash, anterior.tabIdHash), null);
    assert.ok(await database.getAuthSession(actual.tokenHash, actual.tabIdHash));

    const sesionesConcurrentes = [crearSesion(usuario.id), crearSesion(usuario.id)];
    await Promise.all(sesionesConcurrentes.map((sesion) => database.createAuthSession(sesion)));
    const sesionesActivas = await Promise.all(
      sesionesConcurrentes.map((sesion) => database.getAuthSession(sesion.tokenHash, sesion.tabIdHash))
    );

    assert.equal(sesionesActivas.filter(Boolean).length, 1);
    assert.equal(await database.getAuthSession(actual.tokenHash, actual.tabIdHash), null);

    const sesionHeredada = crearSesion(usuario.id);
    delete sesionHeredada.tabIdHash;
    await database.createAuthSession(sesionHeredada);
    const tabIdHashes = ["tab-id-reclamo", "otra-pestana"].map((id) =>
      createHash("sha256").update(id).digest("hex")
    );
    const reclamos = await Promise.all(
      tabIdHashes.map((tabIdHash) => database.getAuthSession(sesionHeredada.tokenHash, tabIdHash))
    );
    assert.equal(reclamos.filter(Boolean).length, 1);
    const otroReclamo = tabIdHashes.findIndex((_tabIdHash, indice) => !reclamos[indice]);
    assert.equal(await database.getAuthSession(sesionHeredada.tokenHash, tabIdHashes[otroReclamo]), null);
  } finally {
    await grupoConexiones.end();
    await database.close();
  }
});

test("Google identities map to independent PostgreSQL schemas without claiming unassigned owner data", async () => {
  const { database, pool: grupoConexiones } = await crearPruebaBaseDatos();

  try {
    const titular = await database.ensureAuthorizedGoogleUser("titular@example.com");
    const identidadTitular = await database.findOrCreateGoogleUser({
      googleSub: "google-sub-owner",
      email: "TITULAR@example.com",
      name: "Titular"
    });
    const usuarioNuevo = await database.findOrCreateGoogleUser({
      googleSub: "google-sub-new-user",
      email: "nuevo@example.com",
      name: "Usuario nuevo"
    });
    assert.equal(identidadTitular.id, titular.id);
    assert.ok(usuarioNuevo.id > titular.id);

    await database.ensureUserState(usuarioNuevo.id);
    const tenantNuevo = database.forUser(usuarioNuevo.id);
    const estadoTitular = await database.readState();
    const estadoNuevo = await tenantNuevo.readState();
    assert.equal(estadoNuevo.state.servicios[0].nombre, estadoTitular.state.servicios[0].nombre);

    const estadoNuevoActualizado = structuredClone(estadoNuevo.state);
    estadoNuevoActualizado.servicios[0].nombre = "Servicio del usuario nuevo";
    await tenantNuevo.writeState(estadoNuevoActualizado, {
      expectedRevision: estadoNuevo.revision
    });

    assert.equal((await tenantNuevo.readState()).state.servicios[0].nombre, "Servicio del usuario nuevo");
    assert.equal((await database.readState()).state.servicios[0].nombre, estadoTitular.state.servicios[0].nombre);
  } finally {
    await grupoConexiones.end();
    await database.close();
  }
});

test("final payment schema stores one optional appointment link and derives refunds from amount", async () => {
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaObjetivoSinMigraciones();
  try {
    await ejecutarMigrations(grupoConexiones);
    const columnas = await grupoConexiones.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = current_schema()
         AND ((table_name = 'cobros' AND column_name = 'es_devolucion')
           OR (table_name = 'asignaciones_cobro' AND column_name IN ('sort_order', 'monto')))`
    );
    assert.deepEqual(columnas.rows, []);

    const triggers = await grupoConexiones.query(
      `SELECT tgname FROM pg_trigger
       WHERE tgrelid = 'cobros'::regclass
         AND tgname = 'trg_cobros_allocation_integrity'
         AND NOT tgisinternal`
    );
    assert.equal(triggers.rowCount, 0);

    const cliente = await grupoConexiones.connect();
    let transaccionAbierta = false;
    try {
      await cliente.query("BEGIN");
      transaccionAbierta = true;
      await cliente.query(
        `INSERT INTO cobros
           (id, sort_order, fecha, monto, medio, pagador, nota)
         VALUES ('cobro_individual', 0, '2026-12-10', 1000, 'Efectivo', 'Cliente', '')`
      );
      await cliente.query(
        `INSERT INTO asignaciones_cobro
           (cobro_id, cita_id_snapshot)
         VALUES ('cobro_individual', 'cita_1')`
      );
      await cliente.query("COMMIT");
      transaccionAbierta = false;
      await assert.rejects(
        cliente.query(
          `INSERT INTO asignaciones_cobro (cobro_id, cita_id_snapshot)
           VALUES ('cobro_individual', 'cita_2')`
        ),
        (error) => error.code === "23505"
      );
      await assert.rejects(
        cliente.query(
          `INSERT INTO cobros
             (id, sort_order, fecha, monto, medio, pagador, nota)
           VALUES ('refund_without_origin', 1, '2026-12-10', -100, 'Efectivo', 'Cliente', '')`
        ),
        (error) => error.code === "23514"
      );
    } finally {
      if (transaccionAbierta) await cliente.query("ROLLBACK");
      cliente.release();
    }
  } finally {
    await cerrar();
  }
});

test("final recurring-expense schema stores occurrence links in one relation", async () => {
  const { database: baseDatos, pool: grupoConexiones } = await crearPruebaBaseDatos();
  try {
    const scheduledTable = await grupoConexiones.query(
      "SELECT to_regclass('gastos_recurrentes') AS scheduled, to_regclass('gastos_recurrentes_ocurrencias') AS occurrences"
    );
    assert.ok(scheduledTable.rows[0].scheduled);
    assert.ok(scheduledTable.rows[0].occurrences);

    const gastos = await grupoConexiones.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = 'otros_gastos'`
    );
    const columnasGasto = new Set(gastos.rows.map((row) => row.column_name));
    assert.equal(columnasGasto.has("gasto_recurrente_id"), false);
    assert.equal(columnasGasto.has("fecha_programada"), false);
    const ocurrencias = await grupoConexiones.query(
      "SELECT to_regclass('gastos_recurrentes_ocurrencias') AS table_name"
    );
    assert.ok(ocurrencias.rows[0].table_name);
    assert.equal(columnasGasto.has("obligacion_fecha"), false);

    const historial = await grupoConexiones.query(
      "SELECT to_regclass('historial_gastos_recurrentes') AS historial"
    );
    assert.equal(historial.rows[0].historial, null);
  } finally {
    await grupoConexiones.end();
    await baseDatos.close();
  }
});

test("grouped-payment migration splits amounts and rejects ambiguous refunds atomically", async () => {
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaObjetivoSinMigraciones();
  const migration = await readFile(
    path.join(__dirname, "../../database/migrations/20261220_remove_grouped_payments_and_projected_obligations.sql"),
    "utf8"
  );
  try {
    await grupoConexiones.query(
      `INSERT INTO categorias_gastos (id, sort_order, nombre, frecuencia, tipo)
       VALUES ('category_for_migration_test', 0, 'Pruebas', 'Mensual', 'Personal')`
    );
    await grupoConexiones.query(`
      INSERT INTO cobros
        (id, sort_order, fecha, monto, medio, pagador, nota, es_grupal)
      VALUES ('grouped_payment', 0, '2026-12-10', 100000, 'Efectivo', 'Cliente', '', TRUE);
      INSERT INTO asignaciones_cobro
        (cobro_id, cita_id_snapshot, sort_order, monto)
      VALUES
        ('grouped_payment', 'cita_1', 0, 40000),
        ('grouped_payment', 'cita_2', 1, 60000);
      INSERT INTO otros_gastos
        (id, sort_order, categoria_id, frecuencia, fecha_ocurrencia, estado_pago, valor, nota)
      VALUES ('recorded_expense', 0, 'category_for_migration_test', 'Mensual', '2026-12-10', 'pendiente', 5000, '');
    `);
    await grupoConexiones.query("SET CONSTRAINTS ALL IMMEDIATE");

    await grupoConexiones.query("BEGIN");
    try {
      await grupoConexiones.query(migration);
      await grupoConexiones.query("COMMIT");
    } catch (error) {
      await grupoConexiones.query("ROLLBACK");
      throw error;
    }

    const payments = await grupoConexiones.query(
      "SELECT id, monto FROM cobros ORDER BY id"
    );
    assert.deepEqual(payments.rows, [
      { id: "grouped_payment", monto: "40000" },
      { id: "grouped_payment_individual_2", monto: "60000" }
    ]);
    const allocationTotal = await grupoConexiones.query(
      "SELECT SUM(monto)::TEXT AS total FROM asignaciones_cobro"
    );
    assert.equal(allocationTotal.rows[0].total, "100000");
    const expense = await grupoConexiones.query(
      "SELECT id, valor, estado_pago FROM otros_gastos WHERE id = 'recorded_expense'"
    );
    assert.deepEqual(expense.rows[0], {
      id: "recorded_expense",
      valor: "5000",
      estado_pago: "pendiente"
    });

    const columns = await grupoConexiones.query(`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND ((table_name = 'cobros' AND column_name = 'es_grupal')
          OR (table_name = 'otros_gastos' AND column_name IN ('gasto_recurrente_id', 'obligacion_fecha')))
    `);
    assert.deepEqual(columns.rows, []);
  } finally {
    await cerrar();
  }
});

test("grouped-payment migration leaves receipts unchanged when a refund needs manual allocation", async () => {
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaObjetivoSinMigraciones();
  const migration = await readFile(
    path.join(__dirname, "../../database/migrations/20261220_remove_grouped_payments_and_projected_obligations.sql"),
    "utf8"
  );
  try {
    await grupoConexiones.query(`
      INSERT INTO cobros
        (id, sort_order, fecha, monto, medio, pagador, nota, es_devolucion, es_grupal)
      VALUES
        ('grouped_refund_source', 0, '2026-12-10', 100000, 'Efectivo', 'Cliente', '', FALSE, TRUE),
        ('refund_for_grouped_source', 1, '2026-12-11', -10000, 'Efectivo', 'Cliente', '', TRUE, FALSE);
      INSERT INTO asignaciones_cobro
        (cobro_id, cita_id_snapshot, sort_order, monto)
      VALUES
        ('grouped_refund_source', 'cita_1', 0, 40000),
        ('grouped_refund_source', 'cita_2', 1, 60000);
      UPDATE cobros
      SET cobro_origen_id = 'grouped_refund_source', es_grupal = FALSE
      WHERE id = 'refund_for_grouped_source';
    `);

    await grupoConexiones.query("BEGIN");
    await assert.rejects(
      grupoConexiones.query(migration),
      /No se pueden individualizar cobros grupales con devoluciones asociadas/
    );
    await grupoConexiones.query("ROLLBACK");
    const original = await grupoConexiones.query(
      "SELECT id, monto, es_grupal FROM cobros ORDER BY id"
    );
    assert.deepEqual(original.rows, [
      { id: "grouped_refund_source", monto: "100000", es_grupal: true },
      { id: "refund_for_grouped_source", monto: "-10000", es_grupal: false }
    ]);
  } finally {
    await cerrar();
  }
});

test("database rejects tithe deductions whose amount disagrees with their stored calculation base", async () => {
  const { database, pool: grupoConexiones } = await crearPruebaBaseDatos();
  try {
    await grupoConexiones.query(
      `INSERT INTO deducciones_apartado
         (id, apartado_id, sort_order, estado, frecuencia, inicio, fin, porcentaje, tipo,
          valor_configurado, ingresos, gastos, ganancia_neta, monto, ganancia_real,
          configuracion_es_base)
       VALUES
         ('deduccion_valida', 'apa_diezmo', 0, 'definitivo', 'Mensual',
          '2026-12-01', '2026-12-31', 10, 'porcentaje', 10, 100000, 0, 100000, 10000, 90000, TRUE)`
    );

    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO deducciones_apartado
           (id, apartado_id, sort_order, estado, frecuencia, inicio, fin, porcentaje, tipo,
            valor_configurado, ingresos, gastos, ganancia_neta, monto, ganancia_real,
            configuracion_es_base)
         VALUES
           ('deduccion_invalida', 'apa_diezmo', 1, 'definitivo', 'Mensual',
            '2027-01-01', '2027-01-31', 10, 'porcentaje', 10, 100000, 0, 100000, 9000, 91000, TRUE)`
      ),
      (error) => error.code === "23514"
    );
    await grupoConexiones.query(
      `INSERT INTO apartados
         (id, sort_order, nombre, tipo, valor, base, destino, frecuencia, estado)
       VALUES ('apa_diezmo_fijo_test', 1, 'Diezmo fijo', 'fijo', 7000, 'c', 'Diezmo', 'Mensual', 'activa')`
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO deducciones_apartado
           (id, apartado_id, sort_order, estado, frecuencia, inicio, fin, tipo, valor_configurado,
            ingresos, gastos, ganancia_neta, monto, ganancia_real, configuracion_es_base)
         VALUES
           ('deduccion_fija_invalida', 'apa_diezmo_fijo_test', 0, 'definitivo', 'Mensual',
            '2026-12-01', '2026-12-31', 'fijo', 7000, 100000, 0, 100000, 6000, 94000, TRUE)`
      ),
      (error) => error.code === "23514"
    );
  } finally {
    await grupoConexiones.end();
    await database.close();
  }
});

test("standalone schema.sql boots the final schema without rerunning migrations", async () => {
  const esquema = `schema_snapshot_${randomUUID().replaceAll("-", "")}`;
  const administrador = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  await administrador.query(`CREATE SCHEMA "${esquema}"`);
  await administrador.end();

  const grupoConexiones = new Pool({
    connectionString: process.env.DATABASE_URL,
    options: `-c search_path=${esquema}`
  });
  let baseDatos;
  let poolCerrado = false;
  try {
    await grupoConexiones.query(esquemaFinalSql);
    const historial = await grupoConexiones.query(
      "SELECT array_agg(version ORDER BY version) AS versions FROM app_schema_migrations"
    );
    assert.deepEqual(historial.rows[0].versions, migrationVersions);

    await grupoConexiones.end();
    poolCerrado = true;
    baseDatos = await crearBaseDatos(process.env.DATABASE_URL, {
      schema: esquema,
      dropSchemaOnClose: true
    });
    const instantanea = await baseDatos.readState();
    assert.equal(instantanea.state.meta.schemaVersion, 14);
    assert.equal(instantanea.state.pacientes.length, 0);
    assert.equal(instantanea.state.servicios.length, 1);
    assert.equal(instantanea.state.apartados.length, 1);
  } finally {
    if (baseDatos) {
      await baseDatos.close();
    } else if (!poolCerrado) {
      await grupoConexiones.end();
      const limpieza = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
      try {
        await limpieza.query(`DROP SCHEMA IF EXISTS "${esquema}" CASCADE`);
      } finally {
        await limpieza.end();
      }
    }
  }
});

test("period settings constraints reject incomplete and invalid custom configurations", async () => {
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaObjetivoSinMigraciones();
  try {
    await ejecutarMigrations(grupoConexiones);
    await grupoConexiones.query(
      `INSERT INTO selector_period_configurations
         (period_option, period_mode, period_interval, period_anchor_date)
       VALUES ('1m', 'anclado', 1, '2026-12-10')`
    );
    await assert.rejects(
      grupoConexiones.query(
        "UPDATE selector_period_configurations SET period_anchor_date = NULL WHERE period_option = '1m'"
      ),
      (error) => error.code === "23514"
    );
    await assert.rejects(
      grupoConexiones.query(
        "UPDATE selector_period_configurations SET period_interval = 0 WHERE period_option = '1m'"
      ),
      (error) => error.code === "23514"
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO selector_period_configurations
           (period_option, period_mode, period_interval, period_custom_start, period_custom_end)
         VALUES ('7d', 'rango', 1, '2026-12-10', '2026-12-09')`
      ),
      (error) => error.code === "23514"
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO application_settings
           (id, tipo_empresa, selector_opcion, selector_fecha_referencia)
         VALUES (1, 'PN', '7d', '2026-12-25')`
      ),
      (error) => error.code === "23503"
    );
    await grupoConexiones.query(
      `INSERT INTO selector_period_configurations
         (period_option, period_mode, period_interval, period_custom_start, period_custom_end)
       VALUES ('7d', 'rango', 1, '2026-12-10', '2026-12-16')`
    );
    await assert.rejects(
      grupoConexiones.query(
        `UPDATE selector_period_configurations
         SET period_custom_end = '2026-12-09'
         WHERE period_option = '7d'`
      ),
      (error) => error.code === "23514"
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO selector_period_configurations
           (period_option, period_mode, period_interval, period_anchor_date)
         VALUES ('1y', 'anclado', 0, '2026-01-01')`
      ),
      (error) => error.code === "23514"
    );
  } finally {
    await cerrar();
  }
});

test("period options use one catalog and all period fields reference it", async () => {
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaObjetivoSinMigraciones();
  try {
    await ejecutarMigrations(grupoConexiones);

    const opciones = await grupoConexiones.query(
      "SELECT codigo, etiqueta, orden FROM opciones_periodo ORDER BY orden"
    );
    assert.deepEqual(opciones.rows, [
      { codigo: "1d", etiqueta: "Diario", orden: 1 },
      { codigo: "7d", etiqueta: "Semanal", orden: 2 },
      { codigo: "15d", etiqueta: "Quincenal", orden: 3 },
      { codigo: "1m", etiqueta: "Mensual", orden: 4 },
      { codigo: "3m", etiqueta: "Trimestral", orden: 5 },
      { codigo: "6m", etiqueta: "Semestral", orden: 6 },
      { codigo: "1y", etiqueta: "Anual", orden: 7 }
    ]);

    const clavesForaneas = await grupoConexiones.query(
      `SELECT conname
       FROM pg_constraint
       WHERE contype = 'f'
         AND confrelid = 'opciones_periodo'::regclass
       ORDER BY conname`
    );
    assert.deepEqual(clavesForaneas.rows.map(({ conname }) => conname), [
      "fk_application_settings_opcion_periodo",
      "fk_periodicidad_period_configurations_opcion_periodo",
      "fk_periodicidades_opcion_periodo",
      "fk_periodos_financieros_opcion_periodo",
      "fk_selector_period_configurations_opcion_periodo",
      "period_customization_snapshots_period_option_fkey"
    ]);

    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO selector_period_configurations
           (period_option, period_mode, period_interval)
         VALUES ('2m', 'calendario', 1)`
      ),
      (error) => error.code === "23503"
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO periodos_financieros
           (id, opcion, etiqueta, fecha_inicio, fecha_fin, estado)
         VALUES ('invalid-period', '2m', 'Inválido', '2026-12-01', '2026-12-31', 'abierto')`
      ),
      (error) => error.code === "23503"
    );
  } finally {
    await cerrar();
  }
});

test("closed financial periods cannot overlap and customization recovery persists", async () => {
  const { database: baseDatos, pool: grupoConexiones } = await crearPruebaBaseDatos();
  const hoy = obtenerHoyISO();
  const inicioMes = `${hoy.slice(0, 7)}-01`;
  try {
    const periodoAnterior = await baseDatos.readState();
    const estadoConRespaldo = structuredClone(periodoAnterior.state);
    estadoConRespaldo.config.periodCustomizationPrevious =
      structuredClone(estadoConRespaldo.config.selectorGlobal);
    const guardado = await baseDatos.writeState(estadoConRespaldo, {
      expectedRevision: periodoAnterior.revision
    });
    assert.deepEqual(
      guardado.state.config.periodCustomizationPrevious,
      estadoConRespaldo.config.selectorGlobal
    );

    await grupoConexiones.query(
      `INSERT INTO periodos_financieros
         (id, opcion, etiqueta, fecha_inicio, fecha_fin, estado)
       VALUES ('period_month', '1m', 'Mes actual', $1, $2, 'abierto')`,
      [inicioMes, hoy]
    );
    await grupoConexiones.query(
      `INSERT INTO cobros
         (id, sort_order, periodo_id, fecha, monto, medio, pagador, nota)
       VALUES ('payment_month', 1, 'period_month', $1, 10000, 'Efectivo', 'Cliente', '')`,
      [hoy]
    );
    await grupoConexiones.query(
      `UPDATE periodos_financieros
       SET estado = 'cerrado', cerrado_en = NOW()
       WHERE id = 'period_month'`
    );
    await grupoConexiones.query(
      `INSERT INTO periodos_financieros
         (id, opcion, etiqueta, fecha_inicio, fecha_fin, estado)
       VALUES ('period_day', '1d', 'Hoy', $1, $1, 'abierto')`,
      [hoy]
    );
    await grupoConexiones.query(
      `INSERT INTO cobros
         (id, sort_order, periodo_id, fecha, monto, medio, pagador, nota)
       VALUES ('payment_day', 2, 'period_day', $1, 25000, 'Efectivo', 'Cliente', '')`,
      [hoy]
    );
    await assert.rejects(
      grupoConexiones.query(
        `UPDATE periodos_financieros
         SET estado = 'cerrado', cerrado_en = NOW()
         WHERE id = 'period_day'`
      ),
      (error) =>
        error.code === "23P01" &&
        error.constraint === "ex_periodos_financieros_no_overlap_closed"
    );
  } finally {
    await grupoConexiones.end();
    await baseDatos.close();
  }
});

test("period customization saves update only period settings and keep the rest of state intact", async () => {
  const { database: baseDatos, pool: grupoConexiones } = await crearPruebaBaseDatos();
  try {
    const inicial = await baseDatos.readState();
    const siguienteEstado = structuredClone(inicial.state);
    const opcion = siguienteEstado.config.selectorGlobal.opcion;
    const hoy = siguienteEstado.meta.hoyISO;
    const configuracionAnterior = structuredClone(siguienteEstado.config.selectorGlobal);
    siguienteEstado.config.selectorGlobal = {
      ...siguienteEstado.config.selectorGlobal,
      modoPeriodo: "rango",
      intervalo: 1,
      fechaAncla: hoy,
      fechaReferencia: hoy,
      customStart: hoy,
      customEnd: hoy,
      ajustesPorPeriodo: {
        ...(siguienteEstado.config.selectorGlobal.ajustesPorPeriodo || {}),
        [opcion]: {
          modoPeriodo: "rango",
          intervalo: 1,
          fechaAncla: hoy,
          customStart: hoy,
          customEnd: hoy
        }
      }
    };
    siguienteEstado.config.periodCustomizationLock = `period_${hoy}_${hoy}`;
    siguienteEstado.config.periodCustomizationPrevious = configuracionAnterior;

    const guardado = await baseDatos.writeState(siguienteEstado, {
      expectedRevision: inicial.revision,
      protectClosedPeriods: true
    });

    assert.equal(guardado.periodConfigurationOnly, true);
    assert.equal(guardado.revision, inicial.revision + 1);
    assert.equal(guardado.state.config.periodCustomizationLock, `period_${hoy}_${hoy}`);
    assert.equal(guardado.state.config.selectorGlobal.modoPeriodo, "rango");
    assert.ok(guardado.state.config.periodCustomizationPrevious);

    const persistido = await baseDatos.readState();
    assert.equal(persistido.revision, guardado.revision);
    assert.equal(persistido.state.config.selectorGlobal.customStart, hoy);
    assert.equal(persistido.state.config.selectorGlobal.customEnd, hoy);
    assert.deepEqual(persistido.state.categoriasGastos, inicial.state.categoriasGastos);
    assert.deepEqual(persistido.state.servicios, inicial.state.servicios);
    assert.deepEqual(persistido.state.citas, inicial.state.citas);
    assert.deepEqual(persistido.state.cobros, inicial.state.cobros);
    assert.deepEqual(persistido.state.otrosGastos, inicial.state.otrosGastos);
  } finally {
    await grupoConexiones.end();
    await baseDatos.close();
  }
});

test("new relational schemas default to the current application state version", async () => {
  const { database: baseDatos, pool: grupoConexiones } = await crearPruebaBaseDatos();
  try {
    const columna = await grupoConexiones.query(
      `SELECT column_default FROM information_schema.columns
       WHERE table_schema = current_schema()
         AND table_name = 'app_state_meta'
         AND column_name = 'state_schema_version'`
    );
    assert.equal(columna.rows[0].column_default, "14");

    await grupoConexiones.query(
      "UPDATE app_state_meta SET state_schema_version = 6 WHERE id = 1"
    );
    await grupoConexiones.query(stateSchemaVersionMigration);
    const instantanea = await baseDatos.readState();
    assert.equal(instantanea.state.meta.schemaVersion, 7);

    await grupoConexiones.query(
      "UPDATE app_state_meta SET state_schema_version = 8 WHERE id = 1"
    );
    await grupoConexiones.query(stateSchemaVersionMigration);
    const versionFutura = await grupoConexiones.query(
      "SELECT state_schema_version FROM app_state_meta WHERE id = 1"
    );
    assert.equal(versionFutura.rows[0].state_schema_version, 8);
  } finally {
    await grupoConexiones.end();
    await baseDatos.close();
  }
});

test("database constraints reject invalid domains, malformed phones, and unsafe numeric values", async () => {
  const { database: baseDatos, pool: grupoConexiones } = await crearPruebaBaseDatos();
  const fallaCheck = (error) => error.code === "23514";
  try {
    await assert.rejects(
      grupoConexiones.query("UPDATE application_settings SET tipo_empresa = 'invalid' WHERE id = 1"),
      fallaCheck
    );
    await assert.rejects(
      grupoConexiones.query("UPDATE servicios SET nombre = '12345' WHERE id = 'srv_dom'"),
      fallaCheck
    );
    await assert.rejects(
      grupoConexiones.query("UPDATE servicios SET valor = 9007199254740992 WHERE id = 'srv_dom'"),
      fallaCheck
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO categorias_gastos (id, sort_order, nombre, frecuencia, tipo)
         VALUES ('cat_invalid', 0, 'Comida', 'Cada tanto', 'Personal')`
      ),
      fallaCheck
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO pacientes (id, sort_order, nombre, iniciales, telefono, pagador, direccion, nota)
         VALUES ('pac_invalid', 0, 'Laura Pérez', 'LP', '300ABC4567', 'Laura Pérez', 'Casa', '')`
      ),
      fallaCheck
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO pacientes (id, sort_order, nombre, iniciales, telefono, pagador, direccion, nota)
         VALUES ('pac_invalid_name', 0, '12345', '12', '3001234567', 'Cliente', 'Casa', '')`
      ),
      fallaCheck
    );

    await grupoConexiones.query(
      `INSERT INTO categorias_gastos (id, sort_order, nombre, frecuencia, tipo)
       VALUES ('cat_unicode_1', 20, 'Café', 'Ocasional', 'Personal')`
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO categorias_gastos (id, sort_order, nombre, frecuencia, tipo)
         VALUES ('cat_unicode_2', 21, ' Café ', 'Ocasional', 'Personal')`
      ),
      (error) => error.code === "23505" && error.constraint === "uq_categorias_gastos_nombre_normalizado"
    );

    await grupoConexiones.query(
      `INSERT INTO pacientes (id, sort_order, nombre, iniciales, telefono, pagador, direccion, nota)
       VALUES ('pac_valid', 0, 'Laura Pérez', 'LP', '+57 (300) 123-4567', 'Laura Pérez', 'Casa', '')`
    );
    await grupoConexiones.query(
      `INSERT INTO citas (id, sort_order, paciente_id, fecha, inicio, lugar, valor, estado, nota)
       VALUES ('cit_valid', 0, 'pac_valid', '2026-12-10', '09:00', 'Casa', 1000, 'programada', '')`
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO cita_servicios (cita_id, servicio_id, servicio_id_snapshot, sort_order)
         VALUES ('cit_valid', 'srv_dom', 'different_service_snapshot', 0)`
      ),
      fallaCheck
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO citas (id, sort_order, paciente_id, fecha, inicio, lugar, valor, estado, nota)
         VALUES ('cit_invalid', 0, 'pac_valid', '2026-12-10', '09:00', 'Casa', 1000, 'pendiente', '')`
      ),
      fallaCheck
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO cobros (id, sort_order, fecha, monto, medio, pagador, nota)
         VALUES ('dev_invalid', 0, '2026-12-10', -500, 'Efectivo', 'Cliente', 'Devolución')`
      ),
      fallaCheck
    );

    await grupoConexiones.query(
      `INSERT INTO categorias_gastos (id, sort_order, nombre, frecuencia, tipo)
       VALUES ('cat_valid', 0, 'Comida', 'Ocasional', 'Personal')`
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO otros_gastos
           (id, sort_order, categoria_id, frecuencia, fecha_ocurrencia, fecha_pago, estado_pago, valor, nota)
         VALUES ('gas_invalid', 0, 'cat_valid', 'Ocasional', '2026-12-10', '2026-12-10', 'pendiente', 1000, '')`
      ),
      fallaCheck
    );
    await grupoConexiones.query(
      "INSERT INTO usuarios (id, correo_google, nombre) VALUES (1, 'titular@example.com', 'Titular')"
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO sesiones_autenticacion (token_hash, csrf_token, usuario_id, expira_en)
         VALUES (repeat('g', 64), repeat('b', 43), 1, NOW() + INTERVAL '1 hour')`
      ),
      fallaCheck
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO sesiones_autenticacion (token_hash, csrf_token, usuario_id, expira_en)
         VALUES (repeat('c', 64), 'csrf', 1, NOW() + INTERVAL '1 hour')`
      ),
      fallaCheck
    );
    await assert.rejects(
      grupoConexiones.query(
        `INSERT INTO auditoria (id, sort_order, fecha_hora, usuario, accion, detalle, anterior, nuevo)
         VALUES ('aud_invalid', 0, '2026-02-30 09:15', 'Titular', 'Edición', '', '', '')`
      ),
      (error) => ["23514", "22008"].includes(error.code)
    );
    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN");
      await cliente.query(
        `INSERT INTO cobros
           (id, sort_order, fecha, monto, medio, pagador, nota)
         VALUES ('cobro_asignacion_invalida', 1, '2026-12-10', 1000, 'Efectivo', 'Cliente', '')`
      );
      await cliente.query(
        `INSERT INTO asignaciones_cobro
           (cobro_id, cita_id, cita_id_snapshot)
         VALUES ('cobro_asignacion_invalida', 'cit_valid', 'cit_valid')`
      );
      await assert.rejects(
        cliente.query(
          `INSERT INTO asignaciones_cobro
             (cobro_id, cita_id_snapshot)
           VALUES ('cobro_asignacion_invalida', 'cit_valid_2')`
        ),
        (error) => error.code === "23505"
      );
    } finally {
      await cliente.query("ROLLBACK");
      cliente.release();
    }
  } finally {
    await grupoConexiones.end();
    await baseDatos.close();
  }
});

test("the database requires income or expense for period closures", async () => {
  const { database: baseDatos, pool: grupoConexiones } = await crearPruebaBaseDatos();
  const cliente = await grupoConexiones.connect();
  const periodo = {
    id: "period_2026-01-01_2026-01-31",
    opcion: "1m",
    etiqueta: "Enero 2026",
    inicio: "2026-01-01",
    fin: "2026-01-31"
  };
  const periodos = [
    periodo,
    {
      id: "period_2026-02-01_2026-02-28",
      opcion: "1m",
      etiqueta: "Febrero 2026",
      inicio: "2026-02-01",
      fin: "2026-02-28"
    },
    {
      id: "period_2026-03-01_2026-03-31",
      opcion: "1m",
      etiqueta: "Marzo 2026",
      inicio: "2026-03-01",
      fin: "2026-03-31"
    }
  ];
  try {
    await cliente.query("BEGIN");
    await cliente.query(
      `INSERT INTO periodos_financieros
         (id, opcion, etiqueta, fecha_inicio, fecha_fin, estado, cerrado_en)
       VALUES ($1, $2, $3, $4, $5, 'cerrado', NOW())`,
      [periodo.id, periodo.opcion, periodo.etiqueta, periodo.inicio, periodo.fin]
    );
    await assert.rejects(
      cliente.query("COMMIT"),
      (error) =>
        error.code === "23514" &&
        error.constraint === "ck_periodos_financieros_nonempty_close"
    );
    await cliente.query("ROLLBACK");

    await cliente.query("BEGIN");
    const periodoSoloAportes = periodos[2];
    await cliente.query(
      `INSERT INTO periodos_financieros
         (id, opcion, etiqueta, fecha_inicio, fecha_fin, estado, cerrado_en)
       VALUES ($1, $2, $3, $4, $5, 'cerrado', NOW())`,
      [
        periodoSoloAportes.id,
        periodoSoloAportes.opcion,
        periodoSoloAportes.etiqueta,
        periodoSoloAportes.inicio,
        periodoSoloAportes.fin
      ]
    );
    await cliente.query(
      `INSERT INTO entregas_apartado
         (id, apartado_id, sort_order, fecha, monto, periodo_id, nombre_regla_snapshot)
       VALUES ('aporte_periodo_sin_ingreso_gasto', 'apa_diezmo', 0,
               '2026-03-15', 1000, $1, 'Diezmo')`,
      [periodoSoloAportes.id]
    );
    await assert.rejects(
      cliente.query("COMMIT"),
      (error) =>
        error.code === "23514" &&
        error.constraint === "ck_periodos_financieros_nonempty_close"
    );
    await cliente.query("ROLLBACK");

    await cliente.query("BEGIN");
    for (const periodoValido of periodos) {
      await cliente.query(
        `INSERT INTO periodos_financieros
           (id, opcion, etiqueta, fecha_inicio, fecha_fin, estado, cerrado_en)
         VALUES ($1, $2, $3, $4, $5, 'cerrado', NOW())`,
        [
          periodoValido.id,
          periodoValido.opcion,
          periodoValido.etiqueta,
          periodoValido.inicio,
          periodoValido.fin
        ]
      );
    }
    await cliente.query(
      `INSERT INTO cobros
         (id, sort_order, periodo_id, fecha, monto, medio, pagador, nota)
       VALUES ('cobro_periodo_valido', 0, $1, '2026-01-15', 25000, 'Efectivo', 'Cliente', '')`,
      [periodo.id]
    );
    await cliente.query(
      `INSERT INTO cobros
         (id, sort_order, periodo_id, fecha, monto, medio, pagador, nota)
       VALUES ('cobro_periodo_tercero', 1, $1, '2026-03-15', 5000, 'Efectivo', 'Cliente', '')`,
      [periodos[2].id]
    );
    await cliente.query(
      `INSERT INTO categorias_gastos (id, sort_order, nombre, frecuencia, tipo)
       VALUES ('categoria_periodo_test', 0, 'Servicios', 'Ocasional', 'Personal')`
    );
    await cliente.query(
      `INSERT INTO otros_gastos
         (id, sort_order, periodo_id, categoria_id, frecuencia, fecha_ocurrencia,
          fecha_pago, estado_pago, valor, nota)
       VALUES
         ('gasto_periodo_valido', 0, $1, 'categoria_periodo_test', 'Ocasional',
          '2026-02-15', '2026-02-15', 'pagado', 1000, '')`,
      [periodos[1].id]
    );
    await cliente.query(
      `INSERT INTO otros_gastos
         (id, sort_order, periodo_id, categoria_id, frecuencia, fecha_ocurrencia,
          fecha_pago, estado_pago, valor, nota)
       VALUES
         ('gasto_pendiente_periodo_valido', 1, $1, 'categoria_periodo_test', 'Ocasional',
          '2026-01-20', NULL, 'pendiente', 1000, '')`,
      [periodo.id]
    );
    await cliente.query(
      `INSERT INTO entregas_apartado
         (id, apartado_id, sort_order, fecha, monto, periodo_id, nombre_regla_snapshot)
       VALUES ('aporte_periodo_valido', 'apa_diezmo', 0, '2026-03-15', 1000, $1, 'Diezmo')`,
      [periodos[2].id]
    );
    await cliente.query("COMMIT");

    await cliente.query(
      `INSERT INTO pacientes
         (id, sort_order, nombre, iniciales, telefono, pagador, direccion, nota, activo)
       VALUES ('pac_citas_cerradas', 1, 'Paciente', 'P', '', 'Paciente', '', '', TRUE)`
    );
    await assert.rejects(
      cliente.query(
        `INSERT INTO citas
           (id, sort_order, paciente_id, fecha, inicio, lugar, valor, estado, nota)
         VALUES ('cita_periodo_cerrado', 1, 'pac_citas_cerradas', '2026-01-15',
                 '09:00', 'Consultorio', 50000, 'programada', '')`
      ),
      (error) =>
        error.code === "23514" &&
        error.constraint === "ck_citas_closed_period"
    );
    await cliente.query(
      `INSERT INTO citas
         (id, sort_order, paciente_id, fecha, inicio, lugar, valor, estado, nota)
       VALUES ('cita_fuera_periodo_cerrado', 2, 'pac_citas_cerradas', '2026-04-15',
               '09:00', 'Consultorio', 50000, 'programada', '')`
    );
    await assert.rejects(
      cliente.query(
        "UPDATE citas SET fecha = '2026-01-15' WHERE id = 'cita_fuera_periodo_cerrado'"
      ),
      (error) =>
        error.code === "23514" &&
        error.constraint === "ck_citas_closed_period"
    );

    const instantanea = await baseDatos.readState();
    const estadoSiguiente = structuredClone(instantanea.state);
    estadoSiguiente.meta.hoyISO = "2026-01-02";
    const periodoApertura = {
      id: "period_2026-04-01_2026-04-30",
      opcion: "1m",
      etiqueta: "Abril 2026",
      inicio: "2026-04-01",
      fin: "2026-04-30",
      estado: "abierto",
      cerradoEn: null
    };
    estadoSiguiente.periodosFinancieros.push(periodoApertura);
    estadoSiguiente.citas.push({
      id: "cita_periodo_a_cerrar",
      pacienteId: "pac_citas_cerradas",
      fecha: "2026-04-20",
      inicio: "10:00",
      valor: 50000,
      estado: "programada",
      servicioIds: []
    });
    estadoSiguiente.cobros.push({
      id: "cobro_periodo_a_cerrar",
      fecha: "2026-04-20",
      monto: 25000,
      medio: "Efectivo",
      pagador: "Cliente",
      nota: "",
      esDevolucion: false,
      periodoId: periodoApertura.id
    });
    estadoSiguiente.otrosGastos.find(
      (gasto) => gasto.id === "gasto_pendiente_periodo_valido"
    ).fechaPago = null;
    const estadoAbierto = await baseDatos.writeState(estadoSiguiente, {
      expectedRevision: instantanea.revision
    });

    const estadoCerrado = structuredClone(estadoAbierto.state);
    estadoCerrado.periodosFinancieros.find(
      (periodoActual) => periodoActual.id === periodoApertura.id
    ).estado = "cerrado";
    estadoCerrado.periodosFinancieros.find(
      (periodoActual) => periodoActual.id === periodoApertura.id
    ).cerradoEn = "2026-05-01T00:00:00.000Z";
    const cierre = await baseDatos.writeState(estadoCerrado, {
      expectedRevision: estadoAbierto.revision
    });
    const estadoConCitaActualizada = structuredClone(cierre.state);
    estadoConCitaActualizada.citas.find(
      (cita) => cita.id === "cita_periodo_a_cerrar"
    ).estado = "realizada";
    const citaPersistida = await baseDatos.writeState(estadoConCitaActualizada, {
      expectedRevision: cierre.revision
    });
    assert.deepEqual(
      citaPersistida.state.citas.find((cita) => cita.id === "cita_periodo_a_cerrar"),
      estadoConCitaActualizada.citas.find((cita) => cita.id === "cita_periodo_a_cerrar")
    );

    const estadoConCitaNuevaCerrada = structuredClone(citaPersistida.state);
    estadoConCitaNuevaCerrada.citas.push({
      id: "cita_nueva_periodo_cerrado",
      pacienteId: "pac_citas_cerradas",
      fecha: "2026-04-25",
      inicio: "11:00",
      valor: 50000,
      estado: "programada",
      servicioIds: []
    });
    await assert.rejects(
      baseDatos.writeState(estadoConCitaNuevaCerrada, {
        expectedRevision: citaPersistida.revision
      }),
      (error) => error.statusCode === 409 && error.code === "APPOINTMENT_IN_CLOSED_PERIOD"
    );
    const citaConservada = (await baseDatos.readState()).state.citas.find(
      (cita) => cita.id === "cita_periodo_a_cerrar"
    );
    assert.equal(citaConservada.fecha, "2026-04-20");
    assert.equal(citaConservada.estado, "realizada");

    test("the database rejects closing a financial period before its end date", async () => {
      const { database: baseDatos, pool: grupoConexiones } = await crearPruebaBaseDatos();
      const hoy = obtenerHoyISO();
      const mananaDate = new Date(`${hoy}T00:00:00Z`);
      mananaDate.setUTCDate(mananaDate.getUTCDate() + 1);
      const manana = mananaDate.toISOString().slice(0, 10);
      const id = `period_${manana}_${manana}`;

      try {
        const instantanea = await baseDatos.readState();
        const estadoSiguiente = structuredClone(instantanea.state);
        estadoSiguiente.periodosFinancieros.push({
          id,
          opcion: "1d",
          etiqueta: "Mañana",
          inicio: manana,
          fin: manana,
          estado: "cerrado",
          cerradoEn: new Date().toISOString()
        });
        await assert.rejects(
          baseDatos.writeState(estadoSiguiente, { expectedRevision: instantanea.revision }),
          (error) => error.statusCode === 409 && error.code === "FUTURE_FINANCIAL_PERIOD"
        );

        await assert.rejects(
          grupoConexiones.query(
            `INSERT INTO periodos_financieros
               (id, opcion, etiqueta, fecha_inicio, fecha_fin, estado, cerrado_en)
             VALUES ($1, '1d', 'Mañana', $2, $2, 'cerrado', NOW())`,
            [id, manana]
          ),
          (error) =>
            error.code === "23514" &&
            error.constraint === "ck_periodos_financieros_close_after_end"
        );
      } finally {
        await grupoConexiones.end();
        await baseDatos.close();
      }
    });
    const persistido = await baseDatos.readState();
    assert.ok(persistido.state.periodosFinancieros.every((elemento) => elemento.estado === "cerrado"));
    assert.equal(persistido.state.cobros[0].periodoId, periodos[0].id);
    assert.equal(persistido.state.otrosGastos[0].periodoId, periodos[1].id);
    assert.equal(persistido.state.apartados[0].entregas[0].periodoId, periodos[2].id);
  } finally {
    cliente.release();
    await grupoConexiones.end();
    await baseDatos.close();
  }
});

test("relational migration preserves legacy payment links and canonical expense occurrence dates", async () => {
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaHastaMigracion(
    "20261214_normalize_relational_links"
  );
  try {
    await grupoConexiones.query(`
      INSERT INTO pacientes (id, sort_order, nombre, iniciales, telefono, pagador, direccion, nota)
      VALUES
        ('pac_link_1', 0, 'Laura Pérez', 'LP', '3001234567', 'Laura Pérez', 'Casa', ''),
        ('pac_link_2', 1, 'Ana Ríos', 'AR', '3001234568', 'Ana Ríos', 'Casa', '');
      INSERT INTO citas (id, sort_order, paciente_id, fecha, inicio, lugar, valor, estado, nota)
      VALUES
        ('cit_link_1', 0, 'pac_link_1', '2026-12-10', '09:00', 'Casa', 1000, 'programada', ''),
        ('cit_link_2', 1, 'pac_link_2', '2026-12-10', '10:00', 'Casa', 1000, 'programada', '');
    `);
    await grupoConexiones.query(`
      DROP TRIGGER trg_cobros_allocation_integrity ON cobros;
      DROP TRIGGER trg_asignaciones_cobro_integrity ON asignaciones_cobro;
      ALTER TABLE cobros
        DROP COLUMN es_grupal,
        ADD COLUMN cita_id TEXT REFERENCES citas(id) ON DELETE SET NULL,
        ADD COLUMN cita_id_snapshot TEXT,
        ADD COLUMN es_grupal BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE deducciones_apartado ADD COLUMN configuracion_id TEXT;
      ALTER TABLE otros_gastos ADD COLUMN fecha DATE;
      ALTER TABLE otros_gastos ALTER COLUMN fecha_ocurrencia DROP NOT NULL;
      INSERT INTO cobros
        (id, sort_order, cita_id, cita_id_snapshot, fecha, monto, medio, pagador, nota, es_devolucion, es_grupal)
      VALUES
        ('cobro_single_legacy', 0, 'cit_link_1', 'cit_link_1', '2026-12-10', 1000, 'Efectivo', 'Laura Pérez', '', FALSE, FALSE),
        ('cobro_group_legacy', 1, 'cit_link_1', 'cit_link_1', '2026-12-10', 1500, 'Efectivo', 'Cliente', '', FALSE, TRUE);
      INSERT INTO asignaciones_cobro
        (cobro_id, cita_id, cita_id_snapshot, sort_order, monto)
      VALUES
        ('cobro_group_legacy', 'cit_link_1', 'cit_link_1', 0, 700),
        ('cobro_group_legacy', 'cit_link_2', 'cit_link_2', 1, 800);
      INSERT INTO categorias_gastos (id, sort_order, nombre, frecuencia, tipo)
      VALUES ('cat_date_legacy', 0, 'Servicios', 'Mensual', 'Personal');
      INSERT INTO otros_gastos
        (id, sort_order, categoria_id, frecuencia, fecha, fecha_ocurrencia, fecha_pago,
         estado_pago, valor, nota)
      VALUES ('gasto_date_legacy', 0, 'cat_date_legacy', 'Ocasional', '2026-12-09', NULL,
              '2026-12-10', 'pagado', 1000, '');
      INSERT INTO apartados
        (id, sort_order, nombre, tipo, valor, base, destino, frecuencia, estado)
      VALUES ('apa_config_migration', 1, 'Ahorro histórico', 'porcentaje', 10, 'c', '', 'Mensual', 'activa');
      INSERT INTO configuraciones_apartado
        (id, apartado_id, sort_order, fecha_efectiva, tipo, valor)
      VALUES ('cfg_config_migration', 'apa_config_migration', 0, '2026-02-01', 'porcentaje', 12);
      INSERT INTO deducciones_apartado
        (id, apartado_id, sort_order, inicio, fin, monto, configuracion_id)
      VALUES
        ('deduction_version_migration', 'apa_config_migration', 0, '2026-02-01', '2026-02-28', 12, 'cfg_config_migration'),
        ('deduction_base_migration', 'apa_config_migration', 1, '2026-01-01', '2026-01-31', 10, 'apa_config_migration');
    `);
    await grupoConexiones.query("BEGIN");
    try {
      await grupoConexiones.query(relationalNormalizationMigration);
      await grupoConexiones.query("COMMIT");
    } catch (error) {
      await grupoConexiones.query("ROLLBACK");
      throw error;
    }

    const cobros = await grupoConexiones.query(
      `SELECT id, es_grupal FROM cobros ORDER BY id`
    );
    assert.deepEqual(cobros.rows, [
      { id: "cobro_group_legacy", es_grupal: true },
      { id: "cobro_single_legacy", es_grupal: false }
    ]);
    const gasto = await grupoConexiones.query(
      "SELECT fecha_ocurrencia::TEXT AS fecha_ocurrencia FROM otros_gastos WHERE id = 'gasto_date_legacy'"
    );
    assert.equal(gasto.rows[0].fecha_ocurrencia, "2026-12-09");
    const deducciones = await grupoConexiones.query(
      `SELECT id, configuracion_version_id, configuracion_es_base
       FROM deducciones_apartado WHERE apartado_id = 'apa_config_migration' ORDER BY sort_order`
    );
    assert.deepEqual(deducciones.rows, [
      {
        id: "deduction_version_migration",
        configuracion_version_id: "cfg_config_migration",
        configuracion_es_base: false
      },
      {
        id: "deduction_base_migration",
        configuracion_version_id: null,
        configuracion_es_base: true
      }
    ]);

    const legacyColumns = await grupoConexiones.query(`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND ((table_name = 'cobros' AND column_name IN ('cita_id', 'cita_id_snapshot'))
          OR (table_name = 'otros_gastos' AND column_name = 'fecha')
          OR (table_name = 'deducciones_apartado' AND column_name = 'configuracion_id'))
    `);
    assert.deepEqual(legacyColumns.rows, []);
  } finally {
    await cerrar();
  }
});

test("relational migration refuses to discard unresolved savings-configuration references", async () => {
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaHastaMigracion(
    "20261214_normalize_relational_links"
  );
  try {
    await grupoConexiones.query(`
      ALTER TABLE deducciones_apartado ADD COLUMN configuracion_id TEXT;
      INSERT INTO apartados
        (id, sort_order, nombre, tipo, valor, base, destino, frecuencia, estado)
      VALUES ('apa_orphan_migration', 1, 'Ahorro histórico', 'porcentaje', 10, 'c', '', 'Mensual', 'activa');
      INSERT INTO deducciones_apartado
        (id, apartado_id, sort_order, inicio, fin, monto, configuracion_id)
      VALUES ('deduction_orphan_migration', 'apa_orphan_migration', 0,
              '2026-01-01', '2026-01-31', 10, 'missing_configuration');
    `);
    await grupoConexiones.query("BEGIN");
    await assert.rejects(
      grupoConexiones.query(relationalNormalizationMigration),
      /ids de configuración sin apartado o versión histórica/
    );
    await grupoConexiones.query("ROLLBACK");

    const referenciaPreservada = await grupoConexiones.query(
      "SELECT configuracion_id FROM deducciones_apartado WHERE id = 'deduction_orphan_migration'"
    );
    assert.equal(referenciaPreservada.rows[0].configuracion_id, "missing_configuration");
  } finally {
    await cerrar();
  }
});

test("normalization migration preserves known legacy values and removes JSON columns", async () => {
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaObjetivoSinMigraciones();
  try {
    await grupoConexiones.query(`
      INSERT INTO app_state_meta (id, revision, updated_at) VALUES (1, 1, NOW());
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
      ALTER TABLE cobros
        ADD COLUMN cita_id TEXT REFERENCES citas(id) ON DELETE SET NULL,
        ADD COLUMN cita_id_snapshot TEXT,
        DROP COLUMN es_grupal;
      ALTER TABLE cobros ADD COLUMN es_grupal BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE otros_gastos ADD COLUMN fecha DATE;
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
    assert.deepEqual(jsonColumnas.rows, [{
      table_name: "otros_gastos",
      column_name: "calculo_formula"
    }]);

    const removedTables = await grupoConexiones.query(
      `SELECT to_regclass(format('%I.%I', current_schema(), table_name)) AS name
       FROM unnest(ARRAY['meta_attributes', 'recordatorios', 'obligaciones']) AS table_name`
    );
    assert(removedTables.rows.every((row) => row.name === null));
  } finally {
    await cerrar();
  }
});

test("normalization migration refuses to discard unknown metadata atomically", async () => {
  const { pool: grupoConexiones, close: cerrar } = await crearEsquemaObjetivoSinMigraciones();
  try {
    await grupoConexiones.query(`
      INSERT INTO app_state_meta (id, revision, updated_at) VALUES (1, 1, NOW());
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
    await cerrar();
  }
});
