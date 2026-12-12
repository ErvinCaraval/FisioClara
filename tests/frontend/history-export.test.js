import test from "node:test";
import assert from "node:assert/strict";
import { construirHistorialXLSX } from "../../frontend/src/domain/history-export.js";

function leerEntradasZIP(archivo) {
  const entradas = new Map();
  const vista = new DataView(archivo.buffer, archivo.byteOffset, archivo.byteLength);
  const decoder = new TextDecoder();
  let offset = 0;
  while (offset + 4 <= archivo.length && vista.getUint32(offset, true) === 0x04034b50) {
    const longitudNombre = vista.getUint16(offset + 26, true);
    const longitudExtra = vista.getUint16(offset + 28, true);
    const longitudContenido = vista.getUint32(offset + 18, true);
    const inicioNombre = offset + 30;
    const nombre = decoder.decode(archivo.subarray(inicioNombre, inicioNombre + longitudNombre));
    const inicioContenido = inicioNombre + longitudNombre + longitudExtra;
    entradas.set(nombre, decoder.decode(archivo.subarray(inicioContenido, inicioContenido + longitudContenido)));
    offset = inicioContenido + longitudContenido;
  }
  return entradas;
}

function crearPeriodo({ id, label, amount, movimientoId }) {
  return {
    id,
    label,
    start: "2027-02-02",
    end: "2027-03-02",
    closedOn: "2027-03-03T03:00:00.000Z",
    movementCount: 1,
    grossIncomeAmount: amount,
    refundAmount: 0,
    incomeAmount: amount,
    expenseAmount: 0,
    pendingExpenseAmount: 0,
    netAmount: amount,
    titheAmount: amount / 10,
    titheDeliveredAmount: 0,
    tithePendingAmount: amount / 10,
    netAfterTitheAmount: amount * 0.9,
    availableAfterSavingsAmount: amount * 0.9,
    exportMovements: [{
      id: movimientoId,
      dateISO: "2027-02-10",
      type: "Ingreso",
      title: "Sesión & evaluación",
      detail: "Paciente \u0001 <Demo> · Efectivo",
      status: "Recibido",
      amountNumber: amount
    }]
  };
}

test("history workbook includes all period summaries and complete movement details", () => {
  const periodos = [
    crearPeriodo({ id: "p2", label: "Marzo & abril", amount: 125000, movimientoId: "m2" }),
    crearPeriodo({ id: "p1", label: "Febrero", amount: 100000, movimientoId: "m1" })
  ];
  const archivo = construirHistorialXLSX(periodos);
  const entradas = leerEntradasZIP(archivo);

  assert.equal(archivo[0], 0x50);
  assert.equal(archivo[1], 0x4b);
  assert.ok(entradas.has("[Content_Types].xml"));
  assert.ok(entradas.has("xl/workbook.xml"));
  assert.ok(entradas.has("xl/styles.xml"));
  assert.match(entradas.get("xl/workbook.xml"), /Resumen de períodos/);
  assert.match(entradas.get("xl/workbook.xml"), /Movimientos/);
  assert.match(entradas.get("xl/worksheets/sheet1.xml"), /Marzo &amp; abril/);
  assert.match(entradas.get("xl/worksheets/sheet1.xml"), /Diezmo pendiente \(COP\)/);
  assert.match(entradas.get("xl/worksheets/sheet1.xml"), /Saldo después del diezmo \(COP\)/);
  assert.match(entradas.get("xl/worksheets/sheet2.xml"), /Sesión &amp; evaluación/);
  assert.match(entradas.get("xl/worksheets/sheet2.xml"), /Paciente\s*&lt;Demo&gt; · Efectivo/);
  assert.doesNotMatch(entradas.get("xl/worksheets/sheet2.xml"), /\u0001/);
  assert.match(entradas.get("xl/worksheets/sheet2.xml"), /m1/);
  assert.match(entradas.get("xl/worksheets/sheet2.xml"), /m2/);
});

test("history workbook exports savings contributions without adding them to movement totals", () => {
  const periodo = crearPeriodo({
    id: "p1",
    label: "Período de prueba",
    amount: 240000,
    movimientoId: "m1"
  });
  periodo.ruleContributionAmount = 27000;
  periodo.availableAfterSavingsAmount = 108000;
  periodo.exportMovements.push({
    id: "delivery-1",
    dateISO: "2027-04-02",
    type: "Aporte de ahorro",
    title: "Ahorro para equipo de terapia",
    detail: "Aporte registrado a regla automática",
    status: "Aportado",
    amountNumber: 27000
  });
  const entradas = leerEntradasZIP(construirHistorialXLSX([periodo]));

  assert.match(entradas.get("xl/worksheets/sheet1.xml"), /Aportes a reglas automáticas \(COP\)/);
  assert.match(entradas.get("xl/worksheets/sheet1.xml"), /Disponible después del diezmo y aportes \(COP\)/);
  assert.match(entradas.get("xl/worksheets/sheet1.xml"), /108000/);
  assert.match(entradas.get("xl/worksheets/sheet1.xml"), /27000/);
  assert.match(entradas.get("xl/worksheets/sheet2.xml"), /Aporte de ahorro/);
  assert.match(entradas.get("xl/worksheets/sheet2.xml"), /Ahorro para equipo de terapia/);
  assert.equal(periodo.movementCount, 1);
});

test("period-only workbook limits both sheets to the selected archived period", () => {
  const periodo = crearPeriodo({
    id: "p1",
    label: "Febrero",
    amount: 100000,
    movimientoId: "m1"
  });
  const entradas = leerEntradasZIP(construirHistorialXLSX([periodo]));

  assert.match(entradas.get("xl/worksheets/sheet1.xml"), /Febrero/);
  assert.doesNotMatch(entradas.get("xl/worksheets/sheet1.xml"), /Otro período/);
  assert.match(entradas.get("xl/worksheets/sheet2.xml"), /m1/);
  assert.doesNotMatch(entradas.get("xl/worksheets/sheet2.xml"), /m2/);
});
