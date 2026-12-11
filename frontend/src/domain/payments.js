import { esValidoISOFecha } from "./dates.js";

export function obtenerMontoRecibidoForCita(cobros, citaIdentificador) {
  return (cobros || []).reduce((total, pago) => {
    return total + (pago.citaId === citaIdentificador ? Number(pago.monto) || 0 : 0);
  }, 0);
}

export function obtenerPendienteMonto(cita, cobros) {
  if (!cita) return 0;
  return Math.max(
    0,
    Math.round(Number(cita.valor) || 0) - obtenerMontoRecibidoForCita(cobros, cita.id)
  );
}

export function esDevolucionForPago(devolucion, pagoIdentificador) {
  return (
    devolucion.cobroOrigenId === pagoIdentificador ||
    (!devolucion.cobroOrigenId && devolucion.nota === `Devolución de ${pagoIdentificador}`)
  );
}

export function obtenerReembolsadoMonto(cobros, pagoIdentificador, excludeDevolucionIdentificador) {
  return (cobros || [])
    .filter(
      (pago) =>
        pago.esDevolucion &&
        pago.id !== excludeDevolucionIdentificador &&
        esDevolucionForPago(pago, pagoIdentificador)
    )
    .reduce((total, devolucion) => total + Math.abs(Number(devolucion.monto) || 0), 0);
}

export function obtenerRefundableMonto(pago, cobros, excludeDevolucionIdentificador) {
  if (!pago || pago.esDevolucion || Number(pago.monto) <= 0) return 0;
  return Math.max(
    0,
    Math.round(Number(pago.monto) - obtenerReembolsadoMonto(cobros, pago.id, excludeDevolucionIdentificador))
  );
}

export function crearDevolucion(pago, monto, fecha, identificador, cobros) {
  const devolucionMonto = Math.round(Number(monto) || 0);
  if (
    !pago ||
    !String(identificador || "").trim() ||
    !esValidoISOFecha(fecha) ||
    devolucionMonto <= 0 ||
    devolucionMonto > obtenerRefundableMonto(pago, cobros)
  ) {
    return null;
  }

  const devolucion = {
    id: identificador,
    citaId: pago.citaId || null,
    cobroOrigenId: pago.id,
    fecha: fecha,
    monto: -devolucionMonto,
    medio: pago.medio,
    pagador: pago.pagador,
    nota: `Devolución de ${pago.id}`,
    esDevolucion: true
  };

  return devolucion;
}
