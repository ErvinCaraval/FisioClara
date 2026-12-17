import { alternativoIdentificador } from "../mapping.js";

/**
 * Persiste hasta las 500 entradas más recientes del historial de auditoría.
 * @param {import("pg").PoolClient} cliente Cliente PostgreSQL transaccional.
 * @param {Object} estado Estado de aplicación.
 * @returns {Promise<void>}
 */
export async function escribirAudits(cliente, estado) {
  for (const [indice, auditoria] of (estado.auditoria || []).slice(0, 500).entries()) {
    await cliente.query(
      `INSERT INTO auditoria (id, sort_order, fecha_hora, usuario, accion, detalle, anterior, nuevo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        alternativoIdentificador(auditoria, "auditoria", indice), indice, auditoria.fechaHora || "",
        auditoria.usuario || "Titular", auditoria.accion || "", auditoria.detalle || "",
        auditoria.anterior || "—", auditoria.nuevo || "—"
      ]
    );
  }
}
