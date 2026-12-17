import { enRango } from "../calendar.js";

function obtenerMontoRecibidoForCita(cobros, citaIdentificador) {
  return (cobros || []).reduce((total, pago) => {
    return total + (pago.citaId === citaIdentificador ? Number(pago.monto) || 0 : 0);
  }, 0);
}

/**
 * Calcula métricas de citas realizadas, totales y saldo pendiente por cobrar dentro del rango.
 * @param {Object} estado Estado del usuario.
 * @param {string} inicioISO Inicio inclusivo `YYYY-MM-DD`.
 * @param {string} finISO Fin inclusivo `YYYY-MM-DD`.
 * @returns {{pendienteCobro: number, citasPendientesCobro: Array<Object>, citasCount: number, citasRealizadasCount: number}}
 */
export function calcularCitaMetricas(estado, inicioISO, finISO) {
  const citasPeriodo = (estado.citas || []).filter((cita) => enRango(cita.fecha, inicioISO, finISO));
  const citasRealizadas = citasPeriodo.filter((cita) => cita.estado === "realizada");
  const citasPendientesCobro = citasRealizadas
    .map((cita) => ({
      ...cita,
      saldoPendiente: Math.max(
        0,
        Math.round(Number(cita.valor) || 0) -
          obtenerMontoRecibidoForCita(estado.cobros, cita.id)
      )
    }))
    .filter((cita) => cita.saldoPendiente > 0);
  return {
    pendienteCobro: citasPendientesCobro.reduce((suma, cita) => suma + cita.saldoPendiente, 0),
    citasPendientesCobro,
    citasCount: citasPeriodo.length,
    citasRealizadasCount: citasRealizadas.length
  };
}
