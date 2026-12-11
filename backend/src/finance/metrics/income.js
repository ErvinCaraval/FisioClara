import { enRango } from "../calendar.js";

export function calcularIngresoMetricas(estado, inicioISO, finISO) {
  const cobrosPeriodo = (estado.cobros || []).filter((pago) => enRango(pago.fecha, inicioISO, finISO));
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
