import test from "node:test";
import assert from "node:assert/strict";

import {
  MAX_RECURRENTE_CITAS,
  conciliarCitaSeries,
  horaAMinutos,
  markCitaCompletado,
  minutosAHora,
  obtenerCitaConflicts,
  obtenerCitaDates,
  obtenerCitaDuracion,
  obtenerCitaIntervalo,
  obtenerCitaPrecio,
  obtenerCitaSerieConflicts,
  obtenerCitaServicioIds,
  obtenerFinHora,
  obtenerCitasPendientesEnPeriodos,
  obtenerRecurrenteCitaDates,
  obtenerServicioDuracion,
  obtenerServicioPrecio,
} from "../../../frontend/src/domain/appointments.js";
import {
  obtenerConsecutiveDates,
  esValidoISOFecha
} from "../../../frontend/src/domain/dates.js";
import {
  obtenerPendienteMonto as obtenerSaldoCita,
  obtenerReembolsadoMonto,
  obtenerRefundableMonto,
  crearDevolucion,
  esDevolucionForPago
} from "../../../frontend/src/domain/payments.js";
import {
  esNombrePersonaValido,
  esTelefonoValido,
  leerEnteroSeguro,
  leerNumeroFinito
} from "../../../frontend/src/domain/validation.js";
import { obtenerGastoFrecuencia, obtenerGastoTipo } from "../../../frontend/src/domain/expense-display.js";
import { construirFinanceCSV } from "../../../frontend/src/domain/reports.js";
import { construirHistorialXLSX } from "../../../frontend/src/domain/history-export.js";
import {
  obtenerCitasEnPeriodosCerrados,
  periodoTieneIngresosOGastos,
  periodoTieneMovimientosFinancieros
} from "../../../shared/financial-periods.js";

const servicios = [
  { id: "srv_clinica", duracionMin: 45, valor: 50000, lugar: "Consultorio", recargoDomicilio: 9000 },
  { id: "srv_domicilio", duracionMin: 60, valor: 80000, lugar: "Domicilio", recargoDomicilio: 12000 }
];

test("fechas ISO, series consecutivas y límites de generación", () => {
  assert.equal(esValidoISOFecha("2024-02-29"), true);
  assert.equal(esValidoISOFecha("2025-02-29"), false);
  assert.equal(esValidoISOFecha("0000-01-01"), false);
  assert.deepEqual(obtenerConsecutiveDates("2024-02-28", 3), [
    "2024-02-28", "2024-02-29", "2024-03-01"
  ]);
  assert.equal(obtenerConsecutiveDates("2024-01-01", 0), null);
  assert.equal(obtenerConsecutiveDates("2024-01-01", 366), null);
  assert.equal(MAX_RECURRENTE_CITAS, 365);
});

test("horas, servicios y precios aplican duración y recargo domiciliario", () => {
  assert.equal(horaAMinutos("00:00"), 0);
  assert.equal(horaAMinutos("23:59"), 1439);
  assert.equal(horaAMinutos("24:00"), null);
  assert.equal(minutosAHora(0), "00:00");
  assert.equal(minutosAHora(1439), "23:59");
  assert.equal(minutosAHora(1440), null);
  assert.equal(obtenerFinHora("23:30", 30), null);
  assert.equal(obtenerFinHora("09:00", 45), "09:45");
  assert.equal(obtenerServicioDuracion(servicios, "missing"), 60);
  assert.equal(obtenerServicioPrecio(servicios[0]), 50000);
  assert.equal(obtenerServicioPrecio(servicios[1]), 92000);
  assert.deepEqual(obtenerCitaServicioIds({ servicioIds: ["a", "a", "", 4] }), ["a"]);
  assert.equal(obtenerCitaDuracion(servicios, ["srv_clinica", "srv_domicilio"]), 105);
  assert.equal(obtenerCitaPrecio(servicios, ["srv_clinica", "srv_domicilio"]), 142000);
});

test("generación de citas simples, diarias y semanales", () => {
  assert.deepEqual(obtenerCitaDates("single", "2026-03-31", 1), ["2026-03-31"]);
  assert.deepEqual(obtenerCitaDates("dailyN", "2024-02-28", 3), [
    "2024-02-28", "2024-02-29", "2024-03-01"
  ]);
  assert.deepEqual(obtenerCitaDates("weekly4", "2026-01-01", 4), [
    "2026-01-01", "2026-01-08", "2026-01-15", "2026-01-22"
  ]);
  assert.equal(obtenerCitaDates("invalid", "2026-01-01", 1).length, 0);
  assert.deepEqual(obtenerRecurrenteCitaDates({
    startDate: "2026-01-05",
    intervalWeeks: 1,
    weekdays: [1, 3],
    endMode: "count",
    count: 4
  }), ["2026-01-05", "2026-01-07", "2026-01-12", "2026-01-14"]);
  assert.equal(obtenerRecurrenteCitaDates({
    startDate: "2026-01-05",
    intervalWeeks: 0,
    weekdays: [1],
    endMode: "count",
    count: 4
  }), null);
});

test("intervalos detectan solapamientos reales, ignoran extremos y cancelaciones", () => {
  const citas = [
    { id: "c1", fecha: "2026-01-01", inicio: "09:00", fin: "10:00", estado: "programada" },
    { id: "c2", fecha: "2026-01-01", inicio: "10:00", fin: "11:00", estado: "confirmada" },
    { id: "c3", fecha: "2026-01-01", inicio: "11:00", fin: "12:00", estado: "cancelada" },
    { id: "c4", fecha: "2026-01-02", inicio: "09:30", fin: "10:30", estado: "programada" }
  ];
  assert.deepEqual(obtenerCitaIntervalo(citas[0], servicios), { start: 540, end: 600 });
  assert.equal(obtenerCitaConflicts(citas, {
    fecha: "2026-01-01", inicio: "09:30", fin: "10:30", estado: "programada"
  }, servicios).map(({ id }) => id).join(","), "c1,c2");
  assert.equal(obtenerCitaConflicts(citas, {
    fecha: "2026-01-01", inicio: "12:00", fin: "13:00", estado: "programada"
  }, servicios).length, 0);
  assert.equal(obtenerCitaConflicts(citas, {
    fecha: "2026-01-01", inicio: "09:30", fin: "10:30", estado: "cancelada"
  }, servicios).length, 0);
  assert.equal(obtenerCitaConflicts(citas, {
    fecha: "2026-01-01", inicio: "09:30", fin: "10:30", estado: "programada"
  }, servicios, "c1").length, 1);
});

test("series detectan duplicados, conflictos por fecha y concilian miembros", () => {
  const citas = [
    { id: "old", serieId: "serie1", fecha: "2026-01-01", inicio: "09:00", fin: "10:00", estado: "programada" },
    { id: "new", serieId: "serie1", fecha: "2026-01-08", inicio: "09:00", fin: "10:00", estado: "programada" },
    { id: "orphan", serieId: "deleted", fecha: "2026-01-15", inicio: "09:00", fin: "10:00", estado: "programada" }
  ];
  const conflictos = obtenerCitaSerieConflicts([], [
    "2026-01-01", "2026-01-01", "2026-01-08"
  ], { inicio: "09:00", fin: "10:00", estado: "programada" }, servicios);
  assert.equal(conflictos.length, 1);
  assert.equal(conflictos[0].appointment, null);
  const estado = {
    citas,
    seriesCitas: [{ id: "serie1", fechaInicio: "2025-12-01", fin: { tipo: "cantidad", cantidad: 8 } }]
  };
  conciliarCitaSeries(estado);
  assert.equal(estado.seriesCitas[0].fechaInicio, "2026-01-01");
  assert.equal(estado.seriesCitas[0].fin.cantidad, 2);
  assert.equal("serieId" in citas[2], false);
});

test("transición de estado de cita es idempotente y preserva estado previo", () => {
  const estado = { citas: [{ id: "c1", estado: "confirmada" }] };
  const cambio = markCitaCompletado(estado, "c1");
  assert.equal(cambio.previousStatus, "confirmada");
  assert.equal(cambio.appointment.estado, "realizada");
  assert.equal(markCitaCompletado(estado, "c1"), null);
  assert.equal(markCitaCompletado(estado, "missing"), null);
});

test("pagos y devoluciones respetan saldos y no permiten reembolsar de más", () => {
  const original = { id: "p1", citaId: "c1", monto: 10000, medio: "Efectivo", pagador: "QA" };
  const devolucion = {
    id: "d1", cobroOrigenId: "p1", monto: -2500, esDevolucion: true,
    citaId: "c1", nota: "Devolución de p1"
  };
  const cobros = [original, devolucion];
  assert.equal(obtenerSaldoCita({ id: "c1", valor: 12000 }, cobros), 4500);
  assert.equal(obtenerSaldoCita(null, cobros), 0);
  assert.equal(esDevolucionForPago(devolucion, "p1"), true);
  assert.equal(obtenerReembolsadoMonto(cobros, "p1"), 2500);
  assert.equal(obtenerReembolsadoMonto(cobros, "p1", "d1"), 0);
  assert.equal(obtenerRefundableMonto(original, cobros), 7500);
  assert.equal(obtenerRefundableMonto(devolucion, cobros), 0);
  assert.equal(crearDevolucion(original, 7500, "2026-04-01", "d2", cobros).monto, -7500);
  assert.equal(crearDevolucion(original, 7501, "2026-04-01", "d2", cobros), null);
  assert.equal(crearDevolucion(original, 1, "2026-02-30", "d2", cobros), null);
});

test("búsquedas de citas pendientes excluyen citas realizadas y rangos conservados", () => {
  const citas = [
    { id: "inside", fecha: "2026-01-10", estado: "programada" },
    { id: "done", fecha: "2026-01-11", estado: "realizada" },
    { id: "outside", fecha: "2026-02-01", estado: "confirmada" }
  ];
  const seleccion = [{ inicio: "2026-01-01", fin: "2026-01-31" }];
  assert.deepEqual(obtenerCitasPendientesEnPeriodos(citas, seleccion).map(({ id }) => id), ["inside"]);
  assert.deepEqual(obtenerCitasPendientesEnPeriodos(citas, seleccion, seleccion), []);
});

test("validadores de personas cubren unicode, teléfono, enteros y números", () => {
  assert.equal(esNombrePersonaValido("María José"), true);
  assert.equal(esNombrePersonaValido("123"), false);
  assert.equal(esNombrePersonaValido("Ana 2"), false);
  assert.equal(esTelefonoValido(""), true);
  assert.equal(esTelefonoValido("+57 (300) 123-4567"), true);
  assert.equal(esTelefonoValido("123"), false);
  assert.equal(esTelefonoValido("300ABC4567"), false);
  assert.equal(leerEnteroSeguro("9007199254740992"), null);
  assert.equal(leerEnteroSeguro("1.2"), null);
  assert.equal(leerNumeroFinito("1.25"), 1.25);
  assert.equal(leerNumeroFinito("NaN"), null);
});

test("clasificación de gastos usa valores guardados o cae a la categoría", () => {
  const estado = { categoriasGastos: [{ nombre: "Servicios", frecuencia: "Mensual", tipo: "Trabajo" }] };
  assert.equal(obtenerGastoFrecuencia(estado, { categoria: "Servicios" }), "Mensual");
  assert.equal(obtenerGastoTipo(estado, { categoria: "Servicios" }), "Trabajo");
  assert.equal(obtenerGastoFrecuencia(estado, { frecuencia: "Diario", categoria: "Servicios" }), "Diario");
  assert.equal(obtenerGastoTipo(estado, { tipo: "Personal", categoria: "Servicios" }), "Personal");
  assert.equal(obtenerGastoFrecuencia(estado, { categoria: "Otro" }), "Ocasional");
  assert.equal(obtenerGastoTipo(estado, { categoria: "Otro" }), "Sin clasificar");
});

test("CSV financiero filtra movimientos, rotula pagos y neutraliza fórmulas", () => {
  const csv = construirFinanceCSV({
    fuentesIngresos: [{ id: "f1", nombre: "Servicios" }],
    cobros: [
      { id: "p1", fecha: "2026-01-03", monto: 1200, fuenteIngresoId: "f1", concepto: "=1+1", medio: "Efectivo" },
      { id: "p2", fecha: "2026-02-01", monto: 999, concepto: "Fuera" }
    ],
    categoriasGastos: [{ nombre: "Arriendo", frecuencia: "Mensual", tipo: "Trabajo" }],
    otrosGastos: [{ id: "g1", categoria: "Arriendo", estadoPago: "pendiente", fechaOcurrencia: "2026-01-04", valor: 300 }]
  }, { start: "2026-01-01", end: "2026-01-31" }, "1m", {
    ingresos: 1200, totalGastos: 0, gananciaAntesDiezmo: 1200, diezmoMonto: 120,
    saldoDisponible: 1080, saldoEstimado: 1000, diezmoProvisional: 10,
    diezmoProvisionalBaseMonto: 100, diezmoProvisionalInicio: "2026-01-01",
    diezmoProvisionalFin: "2026-01-31", ingresosProyectados: 1300,
    gastosProyectados: 400, resultadoProyectado: 900
  });
  assert.match(csv, /^\uFEFF/);
  assert.match(csv, /' =1\+1|'\=1\+1/);
  assert.match(csv, /Gasto pendiente/);
  assert.doesNotMatch(csv, /Fuera/);
});

test("libro XLSX genera archivo ZIP con dos hojas y movimientos escapados", () => {
  const bytes = construirHistorialXLSX([{
    label: "Enero",
    start: "2026-01-01",
    end: "2026-01-31",
    closedOn: "2026-02-01",
    movementCount: 1,
    grossIncomeAmount: 100,
    refundAmount: 0,
    incomeAmount: 100,
    expenseAmount: 0,
    pendingExpenseAmount: 0,
    netAmount: 100,
    titheAmount: 10,
    titheDeliveredAmount: 0,
    tithePendingAmount: 10,
    ruleContributionAmount: 0,
    availableAfterSavingsAmount: 90,
    netAfterTitheAmount: 90,
    exportMovements: [{
      dateISO: "2026-01-02", type: "Ingreso", title: "Pago", detail: "<QA>",
      status: "pagado", amountNumber: 100, id: "pay1"
    }]
  }]);
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  const xmlText = new TextDecoder().decode(bytes);
  assert.match(xmlText, /Resumen de períodos/);
  assert.match(xmlText, /Movimientos/);
  assert.match(xmlText, /&lt;QA&gt;/);
});

test("financial period lookup honors assigned movements without mutating appointment history", () => {
  const periodo = { id: "period_2026-01-01_2026-01-31", inicio: "2026-01-01", fin: "2026-01-31" };
  const estado = {
    cobros: [{ id: "pay", periodoId: periodo.id, fecha: "2025-12-01" }],
    otrosGastos: [],
    apartados: [{ entregas: [{ id: "d", fecha: "2026-01-10" }] }],
    citas: [
      { id: "closed", fecha: "2026-01-05", serieId: "s" },
      { id: "open", fecha: "2026-02-01", serieId: "s" }
    ],
    seriesCitas: [{ id: "s", fechaInicio: "2026-01-01", fin: { tipo: "cantidad", cantidad: 2 } }]
  };
  assert.equal(periodoTieneIngresosOGastos(estado, periodo), true);
  assert.equal(periodoTieneMovimientosFinancieros(estado, periodo), true);
  assert.deepEqual(
    obtenerCitasEnPeriodosCerrados(estado.citas, [{ ...periodo, estado: "cerrado" }])
      .map(({ cita }) => cita.id),
    ["closed"]
  );
  assert.equal(estado.citas[0].serieId, "s");
  assert.equal(estado.seriesCitas.length, 1);
});
