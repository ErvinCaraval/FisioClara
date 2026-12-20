import test from "node:test";
import assert from "node:assert/strict";
import { escribirAhorros } from "../../database/src/state/write/savings.js";
import { mapearAhorrosEstado } from "../../database/src/state/read/savings.js";

test("tithe period frequency is persisted and restored for the rule and its version", async () => {
  const statements = [];
  const cliente = {
    query: async (sql, values) => {
      statements.push({ sql, values });
      return { rows: [] };
    }
  };
  await escribirAhorros(cliente, {
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: "porcentaje",
      valor: 10,
      frecuencia: "Semanal",
      estado: "activa",
      configuraciones: [{
        id: "tithe-weekly",
        fechaEfectiva: "2026-12-14",
        tipo: "porcentaje",
        valor: 10,
        frecuencia: "Semanal",
        estado: "activa"
      }]
    }]
  });

  const apartadosWrite = statements.find(({ sql }) => sql.includes("INSERT INTO apartados"));
  const versionWrite = statements.find(({ sql }) => sql.includes("INSERT INTO configuraciones_apartado"));
  assert.equal(apartadosWrite.values[7], "Semanal");
  assert.equal(versionWrite.values[6], "Semanal");

  const state = mapearAhorrosEstado({
    apartados: {
      rows: [{
        id: "apa_diezmo",
        nombre: "Diezmo",
        tipo: "porcentaje",
        valor: "10",
        base: "c",
        destino: "",
        frecuencia: "Semanal",
        estado: "activa"
      }]
    },
    configsByApartado: new Map([["apa_diezmo", [{
      id: "tithe-weekly",
      fecha_efectiva: "2026-12-14",
      tipo: "porcentaje",
      valor: "10",
      frecuencia: "Semanal",
      estado: "activa"
    }]]]),
    deductionsByApartado: new Map(),
    deliveriesByApartado: new Map()
  });

  assert.equal(state.apartados[0].frecuencia, "Semanal");
  assert.equal(state.apartados[0].configuraciones[0].frecuencia, "Semanal");
});
