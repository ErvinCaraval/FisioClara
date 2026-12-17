import test from "node:test";
import assert from "node:assert/strict";
import { crearProyeccionesFinancieras } from "../../backend/src/finance/projections.js";

function crearEstado(cantidades) {
  const periodosFinancieros = cantidades.map((_, indice) => {
    const inicio = new Date(Date.UTC(2026, indice, 1));
    const fin = new Date(Date.UTC(2026, indice + 1, 0));
    return {
      id: `period_${indice}`,
      inicio: inicio.toISOString().slice(0, 10),
      fin: fin.toISOString().slice(0, 10),
      estado: "cerrado"
    };
  });
  const cobros = [];
  const otrosGastos = [];
  cantidades.forEach(([ingresos, gastos], indice) => {
    cobros.push({ periodoId: `period_${indice}`, fecha: periodosFinancieros[indice].fin, monto: ingresos });
    otrosGastos.push({
      periodoId: `period_${indice}`,
      fechaPago: periodosFinancieros[indice].fin,
      estadoPago: "pagado",
      categoria: "Insumos",
      valor: gastos
    });
  });
  return { periodosFinancieros, cobros, otrosGastos };
}

test("projections return a cautious baseline for one closed period", () => {
  const result = crearProyeccionesFinancieras(crearEstado([[100000, 40000]]), 1, 2);

  assert.equal(result.trainingPeriodCount, 1);
  assert.equal(result.confidence, "Muy baja");
  assert.equal(result.forecasts.length, 2);
  assert.equal(result.forecasts[0].balance, 60000);
  assert.match(result.recommendations[0].detail, /un solo período/);
});

test("projections learn a trend from selected closed periods and exclude unpaid expenses", () => {
  const state = crearEstado([[100000, 40000], [120000, 50000], [140000, 60000]]);
  state.otrosGastos.push({
    periodoId: "period_2",
    fechaOcurrencia: "2026-03-20",
    estadoPago: "pendiente",
    categoria: "Arriendo",
    valor: 90000
  });

  const result = crearProyeccionesFinancieras(state, 3, 1);

  assert.equal(result.confidence, "Baja");
  assert.equal(result.historical[2].expenses, 60000);
  assert.ok(result.forecasts[0].ingresos > result.historical[2].income);
  assert.ok(result.forecasts[0].gastos > result.historical[2].expenses);
});

test("projections reject period counts outside the available closed history", () => {
  assert.throws(
    () => crearProyeccionesFinancieras(crearEstado([[100000, 40000]]), 2),
    /entre 1 y 1 períodos/
  );
  assert.throws(
    () => crearProyeccionesFinancieras({ periodosFinancieros: [] }, 1),
    /No hay períodos cerrados disponibles/
  );
});
