import { csvCell } from "../core/formatters.js";
import { enRango } from "../core/periods.js";
import {
  obtenerGastoFrecuencia,
  obtenerGastoTipo
} from "./expense-display.js";
import { PERIODO_FRECUENCIA_POR_OPCION } from "../config/constants.js";
import { createFinancialPeriodId } from "../core/periods.js";

/**
 * Construye el reporte CSV UTF-8 (con BOM) de resumen financiero y movimientos del rango.
 * @param {Object} estado Estado completo de la aplicación.
 * @param {{start: string, end: string}} rango Rango de fechas consultado.
 * @param {string|null} [periodoOpcion] Opción de período aplicada.
 * @param {Object|null} [servidorMetricas] Métricas calculadas por el servidor.
 * @param {string|null} [periodoId] Identificador explícito del período.
 * @returns {string} Contenido CSV listo para descarga.
 */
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
    ["Fecha", "Movimiento", "Detalle", "Origen", "Fuente", "Concepto", "Frecuencia", "Clasificación", "Medio de pago", "Monto (COP)"]
  ];
  const fuentesIngresos = new Map(
    (estado.fuentesIngresos || []).map((fuente) => [fuente.id, fuente.nombre])
  );

  (estado.cobros || [])
    .filter((pago) =>
      pago.periodoId ? pago.periodoId === idPeriodo : enRango(pago.fecha, rango.start, rango.end)
    )
    .sort((a, b) => (a.fecha || "").localeCompare(b.fecha || ""))
    .forEach((pago) => {
      const esDevolucion = Boolean(pago.esDevolucion || Number(pago.monto) < 0);
      const esCita = Boolean(pago.citaId || pago.origen === "cita");
      const detalle = [pago.pagador, pago.nota].filter(Boolean).join(" · ") || (esCita ? "Pago de cita" : "Ingreso");
      rows.push([
        pago.fecha || "",
        esDevolucion ? "Devolución" : esCita ? "Ingreso de cita" : "Ingreso manual",
        detalle,
        esCita ? "Cita" : "Manual",
        fuentesIngresos.get(pago.fuenteIngresoId) || "",
        pago.concepto || "",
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
      const fechaA = (a.estadoPago === "pendiente" ? a.fechaOcurrencia || a.fecha : a.fechaPago || a.fechaOcurrencia || a.fecha) || "";
      const fechaB = (b.estadoPago === "pendiente" ? b.fechaOcurrencia || b.fecha : b.fechaPago || b.fechaOcurrencia || b.fecha) || "";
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
        "Gasto",
        "",
        "",
        obtenerGastoFrecuencia(estado, gasto),
        obtenerGastoTipo(estado, gasto),
        "",
        -Math.round(Number(gasto.valor) || 0)
      ]);
    });

  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}
