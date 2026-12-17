/**
 * Convierte las filas de la tabla `auditoria` al arreglo de auditoría del estado.
 * @param {{rows: Array<Object>}} audits Resultado de consulta PostgreSQL.
 * @returns {{auditoria: Array<Object>}} Colección de eventos auditados.
 */
export function mapearAuditoriaEstado(audits) {
  return {
    auditoria: audits.rows.map((row) => ({
      id: row.id, fechaHora: row.fecha_hora, usuario: row.usuario, accion: row.accion,
      detalle: row.detalle, anterior: row.anterior, nuevo: row.nuevo
    }))
  };
}
