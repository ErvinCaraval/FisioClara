import { esValidoISOFecha } from "./dates.js";

/**
 * Suma el monto neto recibido (pagos menos devoluciones) asociado a una cita específica.
 * @param {object[]} cobros Lista de cobros registrados.
 * @param {string} citaIdentificador Identificador de la cita.
 * @returns {number} Monto neto cobrado para la cita.
 */
export function obtenerMontoRecibidoForCita(cobros, citaIdentificador) {
  return (cobros || []).reduce((total, pago) => {
    return total + (pago.citaId === citaIdentificador ? Number(pago.monto) || 0 : 0);
  }, 0);
}

/**
 * Calcula el saldo pendiente por cobrar de una cita sin bajar de cero.
 * @param {object|null} cita Cita evaluada.
 * @param {object[]} cobros Lista de cobros registrados.
 * @returns {number} Saldo pendiente en pesos.
 */
export function obtenerPendienteMonto(cita, cobros) {
  if (!cita) return 0;
  return Math.max(
    0,
    Math.round(Number(cita.valor) || 0) - obtenerMontoRecibidoForCita(cobros, cita.id)
  );
}

/**
 * Verifica si un registro de devolución corresponde a un cobro original determinado.
 * @param {object} devolucion Movimiento negativo marcado como devolución.
 * @param {string} pagoIdentificador Identificador del cobro original.
 * @returns {boolean} `true` si la devolución pertenece al cobro indicado.
 */
export function esDevolucionForPago(devolucion, pagoIdentificador) {
  return (
    devolucion.cobroOrigenId === pagoIdentificador ||
    (!devolucion.cobroOrigenId && devolucion.nota === `Devolución de ${pagoIdentificador}`)
  );
}

/**
 * Suma el monto total ya reembolsado sobre un cobro específico.
 * @param {object[]} cobros Lista completa de cobros y devoluciones.
 * @param {string} pagoIdentificador Identificador del cobro original.
 * @param {string} [excludeDevolucionIdentificador] Identificador de devolución a excluir en ediciones.
 * @returns {number} Total reembolsado en pesos positivos.
 */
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

/**
 * Calcula el saldo máximo que aún puede devolverse de un cobro existente.
 * @param {object|null} pago Registro del cobro original.
 * @param {object[]} cobros Lista completa de cobros y devoluciones.
 * @param {string} [excludeDevolucionIdentificador] Identificador de devolución a excluir.
 * @returns {number} Saldo reembolsable restante.
 */
export function obtenerRefundableMonto(pago, cobros, excludeDevolucionIdentificador) {
  if (!pago || pago.esDevolucion || Number(pago.monto) <= 0) return 0;
  return Math.max(
    0,
    Math.round(Number(pago.monto) - obtenerReembolsadoMonto(cobros, pago.id, excludeDevolucionIdentificador))
  );
}

/**
 * Construye un objeto de movimiento negativo que representa una devolución validada.
 * @param {object} pago Cobro original sobre el que se devuelve dinero.
 * @param {number|string} monto Monto positivo a devolver.
 * @param {string} fecha Fecha ISO de la devolución.
 * @param {string} identificador Nuevo identificador único para la devolución.
 * @param {object[]} cobros Lista existente de cobros para verificar límite reembolsable.
 * @returns {object|null} Movimiento de devolución o `null` si supera el límite o es inválido.
 */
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
    esDevolucion: true,
    ...(pago.origen ? { origen: pago.origen } : {}),
    ...(pago.fuenteIngresoId ? { fuenteIngresoId: pago.fuenteIngresoId } : {}),
    ...(pago.concepto ? { concepto: pago.concepto } : {})
  };

  return devolucion;
}
