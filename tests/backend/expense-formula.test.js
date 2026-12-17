import test from "node:test";
import assert from "node:assert/strict";
import { evaluarFormulaGasto } from "../../backend/src/finance/expense-formula.js";
import { construirLimpioEstado } from "../../database/src/postgres.js";
import { validarEstadoPayload } from "../../backend/src/validation.js";

test("expense formulas support arithmetic, parentheses, variables, and percentages", () => {
  const amount = evaluarFormulaGasto(
    "(cantidad * precio_unitario) + transporte + porcentaje(cantidad * precio_unitario, iva)",
    { cantidad: 3, precio_unitario: 12000, transporte: 5000, iva: 19 }
  );

  assert.equal(amount, 47840);
});

test("expense formulas respect operator precedence and round to whole pesos", () => {
  assert.equal(evaluarFormulaGasto("2 + 2.5 * 3", {}), 10);
  assert.equal(evaluarFormulaGasto("(2.5 * 3)", {}), 8);
  assert.equal(evaluarFormulaGasto("2 × 3 ÷ 2", {}), 3);
});

test("expense formulas support scientific powers, square roots, and unary precedence", () => {
  assert.equal(evaluarFormulaGasto("raiz(area) + base^exponente", {
    area: 81,
    base: 2,
    exponente: 3
  }), 17);
  assert.equal(evaluarFormulaGasto("2^3^2", {}), 512);
  assert.equal(evaluarFormulaGasto("-3^2 + 10", {}), 1);
  assert.equal(evaluarFormulaGasto("(−3)^2", {}), 9);
  assert.throws(() => evaluarFormulaGasto("raiz(-1) + 2", {}), /raíz cuadrada de un número negativo/);
});

test("expense formulas reject unsafe expressions and invalid inputs", () => {
  assert.throws(() => evaluarFormulaGasto("costo / cantidad", { costo: 10, cantidad: 0 }), /dividir entre cero/);
  assert.throws(() => evaluarFormulaGasto("costo + faltante", { costo: 10 }), /Falta ingresar/);
  assert.throws(() => evaluarFormulaGasto("costo + 1", { costo: 10, extra: 1 }), /no se utiliza/);
  assert.throws(() => evaluarFormulaGasto("eval(1)", {}), /no está permitida/);
  assert.throws(() => evaluarFormulaGasto("costo - descuento", { costo: 10, descuento: 10 }), /mayor a \$0/);
});

test("saved expense formula snapshots must match the persisted amount", () => {
  const state = construirLimpioEstado("2026-12-17");
  state.categoriasGastos.push({
    id: "cat_gas_formula",
    nombre: "Insumos",
    frecuencia: "Ocasional",
    tipo: "Trabajo"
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
    valor: 3000,
    nota: "",
    calculoFormula: {
      version: 1,
      expression: "cantidad * precio",
      variables: { cantidad: 3, precio: 1000 }
    }
  });

  assert.doesNotThrow(() => validarEstadoPayload(state));
  state.otrosGastos[0].valor = 3001;
  assert.throws(() => validarEstadoPayload(state), /no coincide con su fórmula/);
});
