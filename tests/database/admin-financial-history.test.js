import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { crearBaseDatos } from "../../database/src/postgres.js";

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
