import { csvCell } from "../core/formatters.js";
import { enRango } from "../core/periods.js";
import {
  obtenerGastoFrecuencia,
  obtenerGastoTipo
} from "./expense-display.js";
import { PERIODO_FRECUENCIA_POR_OPCION } from "../config/constants.js";
import { createFinancialPeriodId } from "../core/periods.js";

export function construirFinanceCSV(estado, rango, periodoOpcion = null, servidorMetricas = null, periodoId = null) {
  const idPeriodo = periodoId || createFinancialPeriodId(rango.start, rango.end);
  const activoFrecuencia = PERIODO_FRECUENCIA_POR_OPCION[periodoOpcion] || null;
  const metricas = servidorMetricas || {
    ingresos: 0,
    totalGastos: 0,
    gananciaAntesDiezmo: 0,
    diezmoMonto: 0,
    diezmoProvisional: 0,
    saldoDisponible: 0
  };
  const rows = [
    ["Informe financiero FisioClara"],
    ["Desde", rango.start],
    ["Hasta", rango.end],
    ["Frecuencia aplicada", activoFrecuencia || "Todas"],
    [],
    ["Resumen", "Monto (COP)"],
    ["Ingresos cobrados", metricas.ingresos],
    ["Gastos del período", metricas.totalGastos],
    ["Ganancia antes del diezmo", metricas.gananciaAntesDiezmo],
    ["Diezmo", metricas.diezmoMonto],
    ["Saldo después del diezmo", metricas.saldoDisponible],
    ["Diezmo provisional (estimado, no definitivo)", metricas.diezmoProvisional || 0],
    ...(metricas.diezmoProvisionalBaseMonto !== null && metricas.diezmoProvisionalBaseMonto !== undefined
      ? [["Base del diezmo provisional", metricas.diezmoProvisionalBaseMonto]]
      : []),
    ...(metricas.diezmoProvisionalInicio && metricas.diezmoProvisionalFin
      ? [["Intervalo del diezmo provisional", `${metricas.diezmoProvisionalInicio} a ${metricas.diezmoProvisionalFin}`]]
      : []),
    ["Saldo estimado después del diezmo", metricas.saldoEstimado ?? metricas.saldoDisponible],
    [],
    ["Ingresos proyectados", metricas.ingresosProyectados ?? metricas.ingresos],
    ["Gastos proyectados", metricas.gastosProyectados ?? metricas.totalGastos],
    ["Resultado proyectado antes del diezmo", metricas.resultadoProyectado ?? ""],
    [],
    ["Fecha", "Movimiento", "Detalle", "Frecuencia", "Clasificación", "Medio de pago", "Monto (COP)"]
  ];

  (estado.cobros || [])
    .filter((pago) =>
      pago.periodoId ? pago.periodoId === idPeriodo : enRango(pago.fecha, rango.start, rango.end)
    )
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .forEach((pago) => {
      rows.push([
        pago.fecha,
        pago.esDevolucion ? "Devolución" : "Ingreso",
        pago.citaId ? "Pago de cita" : "Ingreso",
        "",
        "",
        pago.medio || "",
        Math.round(Number(pago.monto) || 0)
      ]);
    });

  (estado.otrosGastos || [])
    .filter((gasto) => {
      const fecha = gasto.estadoPago === "pendiente"
        ? gasto.fechaOcurrencia || gasto.fecha
        : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
      return gasto.periodoId
        ? gasto.periodoId === idPeriodo
        : enRango(fecha, rango.start, rango.end);
    })
    .sort((a, b) => {
      const fechaA = a.estadoPago === "pendiente" ? a.fechaOcurrencia || a.fecha : a.fechaPago || a.fechaOcurrencia || a.fecha;
      const fechaB = b.estadoPago === "pendiente" ? b.fechaOcurrencia || b.fecha : b.fechaPago || b.fechaOcurrencia || b.fecha;
      return fechaA.localeCompare(fechaB);
    })
    .forEach((gasto) => {
      const fecha = gasto.estadoPago === "pendiente"
        ? gasto.fechaOcurrencia || gasto.fecha
        : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
      rows.push([
        fecha,
        gasto.estadoPago === "pendiente" ? "Gasto pendiente" : "Gasto",
        gasto.categoria || "Sin categoría",
        obtenerGastoFrecuencia(estado, gasto),
        obtenerGastoTipo(estado, gasto),
        "",
        -Math.round(Number(gasto.valor) || 0)
      ]);
    });

  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}
