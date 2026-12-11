import { verificar, verificarSoloKeys, esSeguroMoneyMonto, esValidoISOFecha } from "./primitives.js";

export function validarPagos(payload) {
// Validar cobros y devoluciones
const pagosPorIdentificador = new Map(payload.cobros.map((c) => [c.id, c]));
const reembolsadoTotals = new Map();

for (const pago of payload.cobros) {
  verificarSoloKeys(
    pago,
    new Set([
      "id", "citaId", "cobroOrigenId", "asignaciones", "fecha", "monto",
      "medio", "pagador", "nota", "esDevolucion"
    ]),
    "cobros"
  );
  verificar(typeof pago.id === "string" && pago.id.trim(), "Todo cobro debe tener id.");
  verificar(esValidoISOFecha(pago.fecha), `Fecha inválida en cobro ${pago.id}.`);
  const monto = Math.round(Number(pago.monto));
  verificar(esSeguroMoneyMonto(pago.monto) && Number.isFinite(monto) && monto !== 0, `Monto inválido en cobro ${pago.id}.`);
  if (pago.asignaciones !== undefined) {
    verificar(
      Array.isArray(pago.asignaciones) &&
        pago.asignaciones.length > 0 &&
        pago.asignaciones.every((asignacion) => asignacion && typeof asignacion === "object" && !Array.isArray(asignacion)),
      `Asignaciones inválidas en cobro ${pago.id}.`
    );
    verificar(
      !pago.citaId || pago.citaId === pago.asignaciones[0]?.citaId,
      `La cita principal de un cobro agrupado debe coincidir con su primera asignación (${pago.id}).`
    );
    for (const asignacion of pago.asignaciones) {
      verificarSoloKeys(asignacion, new Set(["citaId", "monto"]), `asignación del cobro ${pago.id}`);
      verificar(
        typeof asignacion.citaId === "string" && asignacion.citaId.trim(),
        `Cita inválida en asignación del cobro ${pago.id}.`
      );
      verificar(
        esSeguroMoneyMonto(asignacion.monto) && Number(asignacion.monto) !== 0,
        `Monto inválido en asignación del cobro ${pago.id}.`
      );
    }
  }

  if (pago.esDevolucion) {
    verificar(monto < 0, `La devolución ${pago.id} debe tener monto negativo.`);
    if (pago.cobroOrigenId) {
      const origen = pagosPorIdentificador.get(pago.cobroOrigenId);
      verificar(origen && !origen.esDevolucion, `Cobro origen inválido en devolución ${pago.id}.`);
      const siguienteTotal = (reembolsadoTotals.get(origen.id) || 0) + Math.abs(monto);
      verificar(siguienteTotal <= Math.round(Number(origen.monto)), `Las devoluciones superan el cobro ${origen.id}.`);
      reembolsadoTotals.set(origen.id, siguienteTotal);
    }
  } else {
    verificar(monto > 0, `El cobro ${pago.id} debe ser positivo.`);
  }
}

}
