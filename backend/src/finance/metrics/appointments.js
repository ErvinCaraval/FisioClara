import { enRango } from "../calendar.js";

function obtenerMontoRecibidoForCita(cobros, citaIdentificador) {
  return (cobros || []).reduce((total, pago) => {
    if (Array.isArray(pago.asignaciones)) {
      return (
        total +
        pago.asignaciones
          .filter((asignacion) => asignacion.citaId === citaIdentificador)
          .reduce((allocated, asignacion) => allocated + (Number(asignacion.monto) || 0), 0)
      );
    }
    return total + (pago.citaId === citaIdentificador ? Number(pago.monto) || 0 : 0);
  }, 0);
}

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
