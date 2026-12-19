import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { construirLimpioEstado, crearBaseDatos } from "../../database/src/postgres.js";

test("expense formula snapshots survive PostgreSQL state round trips", async () => {
  const database = await crearBaseDatos(process.env.DATABASE_URL, {
    schema: `formula_${randomUUID().replaceAll("-", "")}`,
    dropSchemaOnClose: true
  });
  const formula = {
    version: 1,
    expression: "cantidad * precio",
    variables: { cantidad: 3, precio: 12000 }
  };
  try {
    const state = construirLimpioEstado("2026-12-17");
    state.categoriasGastos.push({
      id: "cat_gas_formula",
      nombre: "Insumos",
      frecuencia: "Ocasional",
      tipo: "Trabajo",
      esPersonalizada: true
    });
    state.otrosGastos.push({
      id: "expense_formula",
      frecuencia: "Ocasional",
      categoria: "Insumos",
      tipo: "Trabajo",
      fecha: "2026-12-17",
      fechaOcurrencia: "2026-12-17",
      fechaPago: "2026-12-17",
      estadoPago: "pagado",
      valor: 36000,
      nota: "",
      calculoFormula: formula
    });
    state.otrosGastos.push({
      id: "expense_occurrence_payment_date",
      frecuencia: "Ocasional",
      categoria: "Insumos",
      tipo: "Trabajo",
      fechaOcurrencia: "2026-12-16",
      estadoPago: "pagado",
      valor: 1000,
      nota: ""
    });

    await database.writeState(state);
    const saved = await database.readState();

    assert.deepEqual(saved.state.otrosGastos[0].calculoFormula, formula);
    assert.equal(saved.state.otrosGastos[1].fechaPago, "2026-12-16");
  } finally {
    await database.close();
  }
});
