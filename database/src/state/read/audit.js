export function mapearAuditoriaEstado(audits) {
  return {
    auditoria: audits.rows.map((row) => ({
      id: row.id, fechaHora: row.fecha_hora, usuario: row.usuario, accion: row.accion,
      detalle: row.detalle, anterior: row.anterior, nuevo: row.nuevo
    }))
  };
}
