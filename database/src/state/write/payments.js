import { alternativoIdentificador } from "../mapping.js";

function origenLegadoDevolucion(pago) {
  const prefijo = "Devolución de ";
  return typeof pago.nota === "string" && pago.nota.startsWith(prefijo)
    ? pago.nota.slice(prefijo.length)
    : null;
}

/**
 * Persiste cobros, devoluciones vinculadas y sus asignaciones a citas.
 * @param {import("pg").PoolClient} cliente Cliente PostgreSQL transaccional.
 * @param {Object} estado Estado de aplicación.
 * @param {Set<string>} citaIds Conjunto de IDs de citas existentes.
 * @returns {Promise<void>}
 */
export async function escribirPagos(cliente, estado, citaIds) {
  const pagos = estado.cobros || [];
  for (const [indice, pago] of pagos.entries()) {
    if (pago.esDevolucion) continue;
    await cliente.query(
      `INSERT INTO cobros
         (id, sort_order, periodo_id, cobro_origen_id, fecha, monto, medio, pagador, nota, es_devolucion)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        alternativoIdentificador(pago, "cobro", indice), indice,
        pago.periodoId || null, null, pago.fecha,
        Math.round(Number(pago.monto) || 0), pago.medio || "Efectivo",
        pago.pagador || "Cliente", pago.nota || "", false
      ]
    );
  }
  for (const [indice, pago] of pagos.entries()) {
    if (!pago.esDevolucion) continue;
    const origenId = pago.cobroOrigenId ?? origenLegadoDevolucion(pago);
    await cliente.query(
      `INSERT INTO cobros
         (id, sort_order, periodo_id, cobro_origen_id, fecha, monto, medio, pagador, nota, es_devolucion)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        alternativoIdentificador(pago, "cobro", indice), indice,
        pago.periodoId || null, origenId, pago.fecha, Math.round(Number(pago.monto) || 0), pago.medio || "Efectivo",
        pago.pagador || "Cliente", pago.nota || "", true
      ]
    );
  }
  for (const [indice, pago] of pagos.entries()) {
    if (pago.citaId) {
      await cliente.query(
        `INSERT INTO asignaciones_cobro
           (cobro_id, cita_id, cita_id_snapshot, sort_order, monto)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          alternativoIdentificador(pago, "cobro", indice),
          citaIds.has(pago.citaId) ? pago.citaId : null,
          pago.citaId, 0, Math.round(Number(pago.monto) || 0)
        ]
      );
    }
  }
}
