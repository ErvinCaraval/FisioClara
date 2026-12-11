import { alternativoIdentificador } from "../mapping.js";

export async function escribirPagos(cliente, estado, citaIds) {
  for (const [indice, pago] of (estado.cobros || []).entries()) {
    const esAgrupadoPago = Array.isArray(pago.asignaciones);
    await cliente.query(
      `INSERT INTO cobros
         (id, sort_order, cita_id, cita_id_snapshot, fecha, monto, medio, pagador, nota, es_devolucion)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        alternativoIdentificador(pago, "cobro", indice), indice,
        !esAgrupadoPago && citaIds.has(pago.citaId) ? pago.citaId : null,
        !esAgrupadoPago ? pago.citaId || null : null, pago.fecha,
        Math.round(Number(pago.monto) || 0), pago.medio || "Efectivo",
        pago.pagador || "Cliente", pago.nota || "", Boolean(pago.esDevolucion)
      ]
    );
  }
  for (const pago of estado.cobros || []) {
    if (pago.cobroOrigenId) {
      await cliente.query("UPDATE cobros SET cobro_origen_id = $1 WHERE id = $2", [
        pago.cobroOrigenId, pago.id
      ]);
    }
    for (const [asignacionOrden, asignacion] of (pago.asignaciones || []).entries()) {
      await cliente.query(
        `INSERT INTO asignaciones_cobro
           (cobro_id, cita_id, cita_id_snapshot, sort_order, monto)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          pago.id, citaIds.has(asignacion.citaId) ? asignacion.citaId : null,
          asignacion.citaId, asignacionOrden, Math.round(Number(asignacion.monto) || 0)
        ]
      );
    }
  }
}
