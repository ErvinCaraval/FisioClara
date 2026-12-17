import { movimientoPerteneceAlRango } from "./common.js";

/**
 * Agrega cobros netos y desglose por medio de pago dentro del rango o período.
 * @param {Object} estado Estado del usuario.
 * @param {string} inicioISO Inicio inclusivo `YYYY-MM-DD`.
 * @param {string} finISO Fin inclusivo `YYYY-MM-DD`.
 * @param {string|null} [periodoId] ID del período consultado si existe.
 * @returns {{cobrosPeriodo: Array<Object>, ingresos: number, ingresosPorMedio: Array<Object>}}
 */
export function calcularIngresoMetricas(estado, inicioISO, finISO, periodoId = null) {
  const cobrosPeriodo = (estado.cobros || []).filter((pago) =>
    movimientoPerteneceAlRango(pago, pago.fecha, inicioISO, finISO, periodoId)
  );
  const ingresos = cobrosPeriodo.reduce((suma, pago) => suma + Math.round(pago.monto || 0), 0);
  const pagoMetodoMapear = new Map();
  for (const pago of cobrosPeriodo) {
    const metodo = pago.medio || "Efectivo";
    const entrada = pagoMetodoMapear.get(metodo) || { method: metodo, total: 0, count: 0 };
    entrada.total += Math.round(Number(pago.monto) || 0);
    entrada.count += 1;
    pagoMetodoMapear.set(metodo, entrada);
  }
  return {
    cobrosPeriodo,
    ingresos,
    ingresosPorMedio: [...pagoMetodoMapear.values()]
  };
}
