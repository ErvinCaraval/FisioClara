import { isoFecha } from "../mapping.js";

/**
 * Mapea cobros, devoluciones y su cita vinculada desde PostgreSQL.
 * @param {{payments: Object, allocationsByPayment: Map}} datos
 * @returns {{cobros: Array<Object>}} Lista de cobros del estado.
 */
export function mapearPagoEstado({ payments: pagos, allocationsByPayment: asignacionesPorPago }) {
  return {
    cobros: pagos.rows.map((row) => {
      const pagoAsignaciones = asignacionesPorPago.get(row.id) || [];
      const elemento = {
        id: row.id,
        citaId: pagoAsignaciones[0]?.cita_id || pagoAsignaciones[0]?.cita_id_snapshot || null,
        ...(row.periodo_id ? { periodoId: row.periodo_id } : {}),
        fecha: isoFecha(row.fecha),
        monto: Number(row.monto), medio: row.medio, pagador: row.pagador,
        nota: row.nota, esDevolucion: Number(row.monto) < 0
      };
      if (row.origen) elemento.origen = row.origen;
      if (row.fuente_ingreso_id) elemento.fuenteIngresoId = row.fuente_ingreso_id;
      if (row.concepto) elemento.concepto = row.concepto;
      if (row.cobro_origen_id) elemento.cobroOrigenId = row.cobro_origen_id;
      return elemento;
    })
  };
}
