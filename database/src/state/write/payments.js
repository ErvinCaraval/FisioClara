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
  function valoresPago(pago, indice, esDevolucion) {
    return [
      alternativoIdentificador(pago, "cobro", indice),
      indice,
      pago.periodoId || null,
      esDevolucion ? (pago.cobroOrigenId ?? origenLegadoDevolucion(pago)) : null,
      pago.fecha,
      Math.round(Number(pago.monto) || 0),
      pago.medio || "Efectivo",
      pago.pagador || "Cliente",
      pago.nota || "",
      pago.origen || null,
      pago.fuenteIngresoId || null,
      pago.concepto || ""
    ];
  }
  for (const [indice, pago] of pagos.entries()) {
    if (pago.esDevolucion) continue;
    await cliente.query(
      `INSERT INTO cobros
         (id, sort_order, periodo_id, cobro_origen_id, fecha, monto, medio, pagador, nota,
          origen, fuente_ingreso_id, concepto)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      valoresPago(pago, indice, false)
    );
  }
  for (const [indice, pago] of pagos.entries()) {
    if (!pago.esDevolucion) continue;
    const origenId = pago.cobroOrigenId ?? origenLegadoDevolucion(pago);
    await cliente.query(
      `INSERT INTO cobros
         (id, sort_order, periodo_id, cobro_origen_id, fecha, monto, medio, pagador, nota,
          origen, fuente_ingreso_id, concepto)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      valoresPago({ ...pago, cobroOrigenId: pago.cobroOrigenId ?? origenId }, indice, true)
    );
  }
  for (const [indice, pago] of pagos.entries()) {
    if (pago.citaId) {
      await cliente.query(
        `INSERT INTO asignaciones_cobro
           (cobro_id, cita_id, cita_id_snapshot)
         VALUES ($1, $2, $3)`,
        [
          alternativoIdentificador(pago, "cobro", indice),
          citaIds.has(pago.citaId) ? pago.citaId : null,
          pago.citaId
        ]
      );
    }
  }
}
