import test from "node:test";
import assert from "node:assert/strict";
import { csvCell } from "../../frontend/src/core/formatters.js";
import { resolverPeriodoRango } from "../../frontend/src/core/periods.js";
import { registrarPrecompilado, representarPlantilla } from "../../frontend/src/core/templates.js";
import { construirFinanceCSV } from "../../frontend/src/domain/reports.js";

test("resolvePeriodRange computes calendar bounds for all periodicities", () => {
  assert.deepEqual(
    { start: resolverPeriodoRango({ opcion: "1d" }, "2026-12-05").start, end: resolverPeriodoRango({ opcion: "1d" }, "2026-12-05").end },
    { start: "2026-12-05", end: "2026-12-05" }
  );

  const semana = resolverPeriodoRango({ opcion: "7d" }, "2026-12-05"); // Saturday
  assert.equal(semana.start, "2026-11-30");
  assert.equal(semana.end, "2026-12-06");

  const quincenal1 = resolverPeriodoRango({ opcion: "15d" }, "2026-12-10");
  assert.equal(quincenal1.start, "2026-12-01");
  assert.equal(quincenal1.end, "2026-12-15");

  const quincenal2 = resolverPeriodoRango({ opcion: "15d" }, "2026-02-20");
  assert.equal(quincenal2.start, "2026-02-16");
  assert.equal(quincenal2.end, "2026-02-28");

  const quarter = resolverPeriodoRango({ opcion: "3m" }, "2026-11-12");
  assert.equal(quarter.start, "2026-10-01");
  assert.equal(quarter.end, "2026-12-31");

  const semester = resolverPeriodoRango({ opcion: "6m" }, "2026-08-01");
  assert.equal(semester.start, "2026-07-01");
  assert.equal(semester.end, "2026-12-31");

  const ano = resolverPeriodoRango({ opcion: "1y" }, "2026-05-05");
  assert.equal(ano.start, "2026-01-01");
  assert.equal(ano.end, "2026-12-31");
});

test("template engine handles nested sections, inverted sections, and auto-escaping", () => {
  registrarPrecompilado({
    nestedSample:
      "{{#groups}}<div>{{title}}:{{#items}}[{{name}}]{{/items}}{{^items}}empty{{/items}}</div>{{/groups}}"
  });

  const html = representarPlantilla("nestedSample", {
    groups: [
      { title: "A", items: [{ name: "<b>1</b>" }, { name: "2" }] },
      { title: "B", items: [] }
    ]
  });

  assert.equal(html, "<div>A:[&lt;b&gt;1&lt;/b&gt;][2]</div><div>B:empty</div>");
});

test("csvCell neutralizes spreadsheet formula injection", () => {
  assert.equal(csvCell("=CMD()"), `"'=CMD()"`);
  assert.equal(csvCell("+SUM(A1)"), `"'+SUM(A1)"`);
  assert.equal(csvCell("-1+1"), `"'-1+1"`);
  assert.equal(csvCell("@evil"), `"'@evil"`);
  assert.equal(csvCell(-15000), `"-15000"`);
});

test("buildFinanceCsv outputs UTF-8 BOM, summary metrics, and dated movements", () => {
  const estado = {
    citas: [],
    cobros: [{ id: "c1", citaId: "cit1", fecha: "2026-12-03", monto: 100000, medio: "Nequi" }],
    otrosGastos: [{ id: "o1", fecha: "2026-12-05", categoria: "Alimentación", valor: 10000 }],
    categoriasGastos: [{ nombre: "Alimentación", frecuencia: "Diario", tipo: "Personal" }],
    apartados: [{ id: "apa_diezmo", nombre: "Diezmo", tipo: "porcentaje", valor: 10, base: "c", entregas: [] }]
  };

  const servidorMetricas = {
    ingresos: 100000,
    totalGastos: 10000,
    gananciaAntesDiezmo: 90000,
    diezmoMonto: 9000,
    diezmoProvisional: 3000,
    saldoDisponible: 81000,
    saldoEstimado: 78000
  };
  const csv = construirFinanceCSV(estado, { start: "2026-12-01", end: "2026-12-31" }, null, servidorMetricas);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.match(csv, /"Ingresos cobrados","100000"/);
  assert.match(csv, /"Gastos del período","10000"/);
  assert.match(csv, /"Ganancia antes del diezmo","90000"/);
  assert.match(csv, /"Diezmo","9000"/);
  assert.match(csv, /"Saldo después del diezmo","81000"/);
  assert.match(csv, /"Diezmo provisional \(estimado, no definitivo\)","3000"/);
  assert.match(csv, /"Saldo estimado después del diezmo","78000"/);
  assert.match(csv, /"2026-12-03","Ingreso","Pago de cita","","","Nequi","100000"/);
  assert.match(csv, /"2026-12-05","Gasto","Alimentación","Diario","Personal","","-10000"/);
  assert.doesNotMatch(csv, /Transporte/);

  const mensualCSV = construirFinanceCSV(estado, { start: "2026-12-01", end: "2026-12-31" }, "1m", servidorMetricas);
  assert.match(mensualCSV, /"Frecuencia aplicada","Mensual"/);
  assert.match(mensualCSV, /"Gastos del período","10000"/);
});
