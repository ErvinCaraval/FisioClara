import { isoFecha } from "../mapping.js";

export function mapearPagoEstado({ payments: pagos, allocationsByPayment: asignacionesPorPago }) {
  return {
    cobros: pagos.rows.map((row) => {
      const pagoAsignaciones = asignacionesPorPago.get(row.id) || [];
      const esAgrupadoPago = pagoAsignaciones.length > 0;
      const elemento = {
        id: row.id, citaId: row.cita_id || row.cita_id_snapshot, fecha: isoFecha(row.fecha),
        monto: Number(row.monto), medio: row.medio, pagador: row.pagador,
        nota: row.nota, esDevolucion: row.es_devolucion
      };
      if (row.cobro_origen_id) elemento.cobroOrigenId = row.cobro_origen_id;
      if (esAgrupadoPago) {
        elemento.asignaciones = pagoAsignaciones.map((asignacion) => ({
          citaId: asignacion.cita_id || asignacion.cita_id_snapshot, monto: Number(asignacion.monto)
        }));
      }
      return elemento;
    })
  };
}
