import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";

import { esAuthorized } from "../../../backend/src/http/authorization.js";
import { crearErrorPublico } from "../../../backend/src/http/errors.js";
import { leerJsonCuerpo } from "../../../backend/src/http/request-body.js";
import { evaluarFormulaGasto } from "../../../backend/src/finance/expense-formula.js";
import { verificarImporte, verificarNumero, verificarSoloKeys, verificarUnicoIds } from "../../../backend/src/validation/primitives.js";
import { validarConfiguracionPeriodo } from "../../../backend/src/validation/structure.js";
import { validarEstadoPayload } from "../../../backend/src/validation.js";
import { calcularServidorMetricas } from "../../../backend/src/finance/metrics.js";
import { construirLimpioEstado } from "../../../database/src/state/defaults.js";
import {
  agregarDiasISO,
  agregarMesesClamped,
  enRango,
  primeroRecurrenteOcurrencia,
  siguienteRecurrenteOcurrencia
} from "../../../backend/src/finance/calendar.js";
import {
  calcularMontoDiezmo,
  obtenerDiezmoConfiguracion,
  primeroDiezmoIntervalo
} from "../../../backend/src/finance/tithe-config.js";
import { pronosticarSerie, nivelConfiabilidad, medianaHistorica } from "../../../backend/src/finance/projections/statistics.js";
import { frecuenciaGastoPermitida, generarFechasGastoEnRango } from "../../../shared/expense-scheduling.js";
import { validarBaseDatosQa, validarEntornoQa } from "../helpers/database-safety.js";

function requestWithBody(body) {
  return Readable.from(body === null ? [] : [Buffer.from(body)]);
}

test("autorización API respeta bearer, clave dedicada y clave vacía", () => {
  assert.equal(esAuthorized({ headers: {} }, ""), true);
  assert.equal(esAuthorized({ headers: { authorization: "Bearer secret" } }, "secret"), true);
  assert.equal(esAuthorized({ headers: { "x-fisioclara-key": "secret" } }, "secret"), true);
  assert.equal(esAuthorized({ headers: { authorization: "Basic secret" } }, "secret"), false);
  assert.equal(esAuthorized({ headers: { authorization: "Bearer wrong" } }, "secret"), false);
});

test("errores HTTP no filtran detalles internos y exponen revisión solo en conflicto", () => {
  assert.deepEqual(crearErrorPublico({ statusCode: 404, message: "No existe" }), {
    statusCode: 404, body: { error: "No existe" }
  });
  assert.deepEqual(crearErrorPublico({ statusCode: 500, message: "secreto" }), {
    statusCode: 500, body: { error: "Error interno del servidor." }
  });
  assert.deepEqual(crearErrorPublico({ statusCode: 409, message: "conflicto", currentRevision: 9 }), {
    statusCode: 409, body: { error: "conflicto", currentRevision: 9 }
  });
  assert.equal(crearErrorPublico({ statusCode: 200, message: "error" }).statusCode, 500);
});

test("parser JSON acepta objeto y rechaza vacío, JSON inválido y tamaño excedido", async () => {
  assert.deepEqual(await leerJsonCuerpo(requestWithBody('{"ok":true}'), 64), { ok: true });
  await assert.rejects(() => leerJsonCuerpo(requestWithBody(null), 64), { statusCode: 400 });
  await assert.rejects(() => leerJsonCuerpo(requestWithBody("{"), 64), { statusCode: 400 });
  await assert.rejects(() => leerJsonCuerpo(requestWithBody('"'.repeat(20)), 10), { statusCode: 413 });
});

test("primitivas de validación reconocen límites, propiedades y duplicados", () => {
  assert.equal(verificarNumero(0, "valor", { minimo: 0, maximo: 10 }), undefined);
  assert.throws(() => verificarNumero(Infinity, "valor"), { statusCode: 400 });
  assert.equal(verificarImporte(Number.MAX_SAFE_INTEGER, "importe"), undefined);
  assert.throws(() => verificarImporte(1.1, "importe"), { statusCode: 400 });
  assert.equal(verificarSoloKeys({ a: true }, new Set(["a"]), "payload"), undefined);
  assert.throws(() => verificarSoloKeys({ otro: true }, new Set(["a"]), "payload"), { statusCode: 400 });
  assert.throws(() => verificarUnicoIds([{ id: "x" }, { id: "x" }], "items"), { statusCode: 400 });
  assert.equal(verificarUnicoIds([{ id: null }, {}], "items"), undefined);
});

test("fórmulas de gastos respetan precedencia, variables y límites aritméticos", () => {
  assert.equal(evaluarFormulaGasto("2 + cantidad * precio", {
    cantidad: 3,
    precio: 10
  }), 32);
  assert.equal(evaluarFormulaGasto("raiz(81) + porcentaje(200, 10)", {}), 29);
  assert.equal(evaluarFormulaGasto("2 ^ 3", {}), 8);
  assert.throws(() => evaluarFormulaGasto("precio + 1", {}), { statusCode: 400 });
  assert.throws(() => evaluarFormulaGasto("1 / 0", {}), { statusCode: 400 });
  assert.throws(() => evaluarFormulaGasto("raiz(-1)", {}), { statusCode: 400 });
  assert.throws(() => evaluarFormulaGasto("constructor", { constructor: 1 }), { statusCode: 400 });
  assert.throws(() => evaluarFormulaGasto("1 + 1", { extra: 1 }), { statusCode: 400 });
});

test("validación del estado permite estado limpio y rechaza mutaciones estructurales inválidas", () => {
  const estado = construirLimpioEstado("2026-03-01");
  assert.equal(validarEstadoPayload(estado), estado);

  const unknown = structuredClone(estado);
  unknown.extra = true;
  assert.throws(() => validarEstadoPayload(unknown), { statusCode: 400 });

  const wrongList = structuredClone(estado);
  wrongList.citas = {};
  assert.throws(() => validarEstadoPayload(wrongList), { statusCode: 400 });

  const badReminder = structuredClone(estado);
  badReminder.config.recordatorios = [{ id: "r1" }];
  assert.throws(() => validarEstadoPayload(badReminder), { statusCode: 400 });
});

test("configuración de períodos valida calendarios, anclas y rangos exactos", () => {
  assert.equal(validarConfiguracionPeriodo({ opcion: "1m", modoPeriodo: "calendario" }).opcion, "1m");
  assert.equal(validarConfiguracionPeriodo({
    opcion: "7d", modoPeriodo: "anclado", intervalo: 2, fechaAncla: "2026-01-05"
  }).intervalo, 2);
  assert.equal(validarConfiguracionPeriodo({
    opcion: "1m", modoPeriodo: "rango", customStart: "2026-01-01", customEnd: "2026-02-01"
  }).customEnd, "2026-02-01");
  assert.throws(() => validarConfiguracionPeriodo({
    opcion: "1d", modoPeriodo: "anclado", intervalo: 0, fechaAncla: "2026-01-01"
  }), { statusCode: 400 });
  assert.throws(() => validarConfiguracionPeriodo({
    modoPeriodo: "rango", customStart: "2026-02-02", customEnd: "2026-02-01"
  }), { statusCode: 400 });
  assert.throws(() => validarConfiguracionPeriodo({ opcion: "custom" }), { statusCode: 400 });
});

test("calendario financiero conserva días bisiestos y frecuencias naturales", () => {
  assert.equal(agregarDiasISO("2024-02-28", 1), "2024-02-29");
  assert.equal(agregarDiasISO("2026-12-31", 1), "2027-01-01");
  assert.equal(agregarMesesClamped("2024-01-31", 1), "2024-02-29");
  assert.equal(enRango("2026-01-31", "2026-01-01", "2026-01-31"), true);
  assert.equal(primeroRecurrenteOcurrencia("Mensual", "2026-01-31", 31), "2026-01-31");
  assert.equal(siguienteRecurrenteOcurrencia("Mensual", "2026-01-31", "2026-01-31", 31), "2026-02-28");
  assert.equal(primeroRecurrenteOcurrencia("Quincenal", "2026-01-10", null), "2026-01-16");
});

test("intervalos de diezmo calculan semanas, quincenas, semestres y años bisiestos", () => {
  assert.deepEqual(primeroDiezmoIntervalo("Diario", "2024-02-29"), {
    start: "2024-02-29", end: "2024-02-29"
  });
  assert.deepEqual(primeroDiezmoIntervalo("Semanal", "2026-01-04"), {
    start: "2025-12-29", end: "2026-01-04"
  });
  assert.deepEqual(primeroDiezmoIntervalo("Quincenal", "2024-02-29"), {
    start: "2024-02-16", end: "2024-02-29"
  });
  assert.deepEqual(primeroDiezmoIntervalo("Semestral", "2026-08-01"), {
    start: "2026-07-01", end: "2026-12-31"
  });
  assert.equal(calcularMontoDiezmo(10001, "porcentaje", 10), 1000);
  assert.equal(calcularMontoDiezmo(-500, "porcentaje", 10), 0);
  assert.equal(calcularMontoDiezmo(0, "fijo", 25.6), 26);
  assert.equal(calcularMontoDiezmo(100, "unknown", 10), 0);
});

test("métricas financieras distinguen fecha de pago, ocurrencia, saldo pendiente y método", () => {
  const estado = construirLimpioEstado("2026-01-15");
  const periodoId = "period_2026-01-01_2026-01-31";
  estado.periodosFinancieros.push({
    id: periodoId,
    inicio: "2026-01-01",
    fin: "2026-01-31",
    estado: "abierto"
  });
  const diezmo = estado.apartados[0];
  diezmo.fechaInicio = "2026-01-01";
  diezmo.primeraAplicacion = "2026-01-01";
  estado.categoriasGastos.push({
    id: "cat_gas_trabajo",
    nombre: "Material clínico",
    frecuencia: "Mensual",
    tipo: "Trabajo"
  });
  estado.cobros.push(
    { id: "pay1", citaId: "c1", fecha: "2026-01-05", monto: 1000, medio: "Efectivo" },
    { id: "refund1", citaId: "c1", fecha: "2026-01-10", monto: -100, medio: "Nequi", esDevolucion: true },
    { id: "outside", fecha: "2026-02-01", monto: 9000, medio: "Efectivo" },
    { id: "other-period", fecha: "2026-01-12", monto: 5000, periodoId: "other", medio: "Efectivo" }
  );
  estado.otrosGastos.push(
    {
      id: "paid-on-time",
      categoria: "Material clínico",
      fechaOcurrencia: "2026-01-02",
      fechaPago: "2026-01-08",
      valor: 100,
      frecuencia: "Mensual",
      estadoPago: "pagado"
    },
    {
      id: "paid-later",
      categoria: "Material clínico",
      fechaOcurrencia: "2026-01-12",
      fechaPago: "2026-02-02",
      valor: 200,
      frecuencia: "Mensual",
      estadoPago: "pagado"
    },
    {
      id: "pending",
      periodoId,
      categoria: "Material clínico",
      fechaOcurrencia: "2026-01-13",
      valor: 50,
      frecuencia: "Mensual",
      estadoPago: "pendiente"
    }
  );
  estado.citas.push(
    { id: "c1", fecha: "2026-01-05", valor: 2000, estado: "realizada" },
    { id: "c2", fecha: "2026-01-06", valor: 5000, estado: "programada" },
    { id: "outside-cita", fecha: "2026-02-01", valor: 9000, estado: "realizada" }
  );

  const byPaymentDate = calcularServidorMetricas(
    estado, "2026-01-01", "2026-01-31", "1m", "pago"
  );
  assert.equal(byPaymentDate.activeFrequency, "Mensual");
  assert.equal(byPaymentDate.ingresos, 900);
  assert.equal(byPaymentDate.totalGastos, 100);
  assert.equal(byPaymentDate.totalGastosPendientes, 50);
  assert.equal(byPaymentDate.totalGastosTrabajo, 100);
  assert.equal(byPaymentDate.gastosPorFrecuencia.Mensual, 100);
  assert.equal(byPaymentDate.citasCount, 2);
  assert.equal(byPaymentDate.citasRealizadasCount, 1);
  assert.equal(byPaymentDate.pendienteCobro, 1100);
  assert.equal(byPaymentDate.ingresosProyectados, 2000);
  assert.equal(byPaymentDate.gastosProyectados, 150);
  assert.equal(byPaymentDate.diezmoProvisional, 80);
  assert.equal(byPaymentDate.resultadoProyectado, 1850);
  assert.deepEqual(byPaymentDate.ingresosPorMedio, [
    { method: "Efectivo", total: 1000, count: 1 },
    { method: "Nequi", total: -100, count: 1 }
  ]);

  const byOccurrenceDate = calcularServidorMetricas(
    estado, "2026-01-01", "2026-01-31", "1m", "ocurrencia"
  );
  assert.equal(byOccurrenceDate.totalGastos, 300);
  assert.equal(byOccurrenceDate.gastosCount, 2);
  assert.equal(byOccurrenceDate.gastosPorCategoria["Material clínico"], 300);
  assert.equal(byOccurrenceDate.diezmoProvisional, 60);
  assert.throws(
    () => calcularServidorMetricas(estado, "2026-02-01", "2026-01-01"),
    { statusCode: 400 }
  );
  assert.throws(
    () => calcularServidorMetricas(estado, "2026-01-01", "2026-01-31", null, "recognized"),
    { statusCode: 400 }
  );
});

test("métricas de período cerrado incluyen deducción definitiva y no crean estimado provisional", () => {
  const estado = construirLimpioEstado("2026-02-10");
  const id = "period_2026-01-01_2026-01-31";
  estado.periodosFinancieros.push({
    id,
    inicio: "2026-01-01",
    fin: "2026-01-31",
    estado: "cerrado"
  });
  estado.cobros.push({ id: "pay", fecha: "2026-01-10", monto: 1000 });
  estado.apartados[0].fechaInicio = "2026-01-01";
  estado.apartados[0].deducciones.push({
    id: "deduction",
    inicio: "2026-01-01",
    fin: "2026-01-31",
    monto: 100
  });

  const metrics = calcularServidorMetricas(estado, "2026-01-01", "2026-01-31", "1m");
  assert.equal(metrics.diezmoMonto, 100);
  assert.equal(metrics.diezmoDefinitivo, 100);
  assert.equal(metrics.diezmoProvisional, 0);
  assert.equal(metrics.saldoDisponible, 900);
  assert.equal(metrics.saldoEstimado, 900);
});

test("regla histórica de diezmo elige la última configuración efectiva", () => {
  const tithe = {
    tipo: "fijo",
    valor: 10,
    configuraciones: [
      { fechaEfectiva: "2026-03-01", tipo: "porcentaje", valor: 8 },
      { fechaEfectiva: "2026-04-01", tipo: "porcentaje", valor: 12 }
    ]
  };
  assert.equal(obtenerDiezmoConfiguracion(tithe, "2026-02-28"), tithe);
  assert.equal(obtenerDiezmoConfiguracion(tithe, "2026-03-15").valor, 8);
  assert.equal(obtenerDiezmoConfiguracion(tithe, "2026-04-01").valor, 12);
});

test("pronóstico valida rango, produce horizontes no negativos y cuantifica confianza", () => {
  assert.throws(() => pronosticarSerie([], 1, 30), RangeError);
  assert.throws(() => pronosticarSerie([1], 0, 30), RangeError);
  assert.throws(() => pronosticarSerie([1], 1, 0), RangeError);
  const stable = pronosticarSerie([100, 100, 100, 100, 100], 3, 30);
  assert.equal(stable.forecasts.length, 3);
  assert.ok(stable.forecasts.every(({ value, minimum, maximum }) =>
    value >= 0 && minimum <= value && maximum >= value
  ));
  assert.equal(medianaHistorica([1, 8, 3]), 3);
  assert.equal(medianaHistorica([1, 8, 3, 5]), 4);
  assert.equal(nivelConfiabilidad(2, 0), "Muy baja");
  assert.equal(nivelConfiabilidad(8, 0), "Alta");
  assert.equal(nivelConfiabilidad(8, 0.9), "Media");
});

test("programación de gastos valida cadencias y genera fechas acotadas", () => {
  assert.equal(frecuenciaGastoPermitida("Diario", "1m"), true);
  assert.equal(frecuenciaGastoPermitida("Mensual", "7d"), false);
  assert.equal(frecuenciaGastoPermitida("invalid", "1m"), false);
  assert.deepEqual(generarFechasGastoEnRango({
    inicio: "2024-02-28", fin: "2024-03-01", frecuencia: "Diario"
  }), ["2024-02-28", "2024-02-29", "2024-03-01"]);
  assert.deepEqual(generarFechasGastoEnRango({
    inicio: "2026-01-31", fin: "2026-03-31", frecuencia: "Mensual"
  }), ["2026-01-31", "2026-02-28", "2026-03-31"]);
  assert.equal(generarFechasGastoEnRango({
    inicio: "2026-01-01", fin: "2026-01-10", frecuencia: "Diario", maxOcurrencias: 3
  }), null);
});

test("seguridad QA solo permite PostgreSQL local con nombre inequívoco de test", () => {
  assert.equal(validarBaseDatosQa("postgresql:///fisioclara_local_development?host=/var/run/postgresql"), true);
  assert.equal(validarBaseDatosQa("postgresql://qa:qa@127.0.0.1:5432/fisioclara_test"), true);
  assert.equal(validarEntornoQa(
    "postgresql://qa:qa@localhost:5432/app_qa",
    "postgresql://qa:qa@localhost:5432/app_qa_migrations"
  ), undefined);
  assert.throws(() => validarBaseDatosQa("postgresql://db.example.com:5432/production"));
  assert.throws(() => validarBaseDatosQa("postgresql://localhost:5432/fisioclara"));
  assert.throws(() => validarBaseDatosQa("postgresql:///fisioclara_qa?host=remote.example.com"));
  assert.throws(() => validarBaseDatosQa("postgresql://localhost/fisioclara_qa?hostaddr=203.0.113.1"));
  assert.throws(() => validarBaseDatosQa("not-a-url"));
  assert.throws(() => validarEntornoQa(
    "postgresql://localhost:5432/fisioclara_test",
    "postgresql://remote.example.com:5432/fisioclara_test"
  ));
});
