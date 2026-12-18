import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { crearBaseDatos } from "../../database/src/postgres.js";

const require = createRequire(new URL("../../database/package.json", import.meta.url));
const { Pool } = require("pg");

test("admin financial history returns only closed-period movements from the selected tenant", async () => {
  const schema = `admin_history_${randomUUID().replaceAll("-", "")}`;
  const database = await crearBaseDatos(process.env.DATABASE_URL, {
    schema,
    dropSchemaOnClose: true
  });

  try {
    const firstUser = await database.findOrCreateGoogleUser({
      googleSub: `history-test-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "History test one"
    });
    const selectedUser = await database.findOrCreateGoogleUser({
      googleSub: `history-test-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "History test two"
    });
    const tenant = database.forUser(selectedUser.id);
    const snapshot = await tenant.readState();
    const state = structuredClone(snapshot.state);
    state.periodosFinancieros = [
      {
        id: "closed-period",
        opcion: "1m",
        etiqueta: "Período cerrado",
        inicio: "2026-01-01",
        fin: "2026-01-31",
        estado: "cerrado",
        cerradoEn: "2026-02-01T12:00:00.000Z"
      },
      {
        id: "open-period",
        opcion: "1m",
        etiqueta: "Período abierto",
        inicio: "2026-02-01",
        fin: "2026-02-28",
        estado: "abierto",
        cerradoEn: null
      }
    ];
    state.cobros = [
      {
        id: "closed-payment",
        periodoId: "closed-period",
        fecha: "2026-01-12",
        monto: 250000,
        medio: "Efectivo",
        pagador: "Cliente",
        nota: "Ingreso archivado",
        esDevolucion: false
      },
      {
        id: "open-payment",
        periodoId: "open-period",
        fecha: "2026-02-12",
        monto: 100000,
        medio: "Efectivo",
        pagador: "Cliente",
        nota: "",
        esDevolucion: false
      }
    ];
    await tenant.writeState(state, { expectedRevision: snapshot.revision });

    const history = await tenant.readFinancialHistory();
    assert.deepEqual(Object.keys(history).sort(), [
      "apartados",
      "cobros",
      "otrosGastos",
      "periodosFinancieros"
    ]);
    assert.deepEqual(history.periodosFinancieros.map(({ id }) => id), ["closed-period"]);
    assert.deepEqual(history.cobros.map(({ id }) => id), ["closed-payment"]);
    assert.equal("pacientes" in history, false);
    assert.deepEqual(await database.forUser(firstUser.id).readFinancialHistory(), {
      periodosFinancieros: [],
      cobros: [],
      otrosGastos: [],
      apartados: []
    });
  } finally {
    await database.close();
  }
});

test("admin financial history is audited and rechecks the administrator inside the read transaction", async () => {
  const schema = `admin_history_auth_${randomUUID().replaceAll("-", "")}`;
  const database = await crearBaseDatos(process.env.DATABASE_URL, {
    schema,
    dropSchemaOnClose: true
  });
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    options: `-c search_path=${schema}`,
    max: 1
  });

  try {
    const admin = await database.findOrCreateGoogleUser({
      googleSub: `history-admin-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "History admin"
    });
    const target = await database.findOrCreateGoogleUser({
      googleSub: `history-target-${randomUUID()}`,
      email: `${randomUUID()}@example.com`,
      name: "History target"
    });
    await pool.query(
      "UPDATE usuarios SET rol = 'admin', estado_acceso = 'activo' WHERE id = $1",
      [admin.id]
    );
    await pool.query(
      "UPDATE usuarios SET estado_acceso = 'activo' WHERE id = $1",
      [target.id]
    );
    await database.forUser(target.id).readState();

    const history = await database.readAdminFinancialHistory(admin.id, target.id);
    assert.deepEqual(history, {
      hasData: true,
      state: {
        periodosFinancieros: [],
        cobros: [],
        otrosGastos: [],
        apartados: []
      }
    });
    const audit = await pool.query(
      `SELECT accion FROM auditoria_accesos_admin
       WHERE admin_usuario_id = $1 AND usuario_objetivo_id = $2`,
      [admin.id, target.id]
    );
    assert.deepEqual(audit.rows.map(({ accion }) => accion), ["consultar_datos"]);

    await pool.query("UPDATE usuarios SET rol = 'usuario' WHERE id = $1", [admin.id]);
    await assert.rejects(
      database.readAdminFinancialHistory(admin.id, target.id),
      { statusCode: 403 }
    );
    const auditAfterRevocation = await pool.query(
      `SELECT COUNT(*)::INTEGER AS count FROM auditoria_accesos_admin
       WHERE admin_usuario_id = $1 AND usuario_objetivo_id = $2`,
      [admin.id, target.id]
    );
    assert.equal(auditAfterRevocation.rows[0].count, 1);
  } finally {
    await pool.end();
    await database.close();
  }
});
