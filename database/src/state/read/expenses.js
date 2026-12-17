import { isoFecha } from "../mapping.js";

/**
 * Convierte gastos registrados y programaciones recurrentes con sus ocurrencias.
 * @param {{otherExpenses: Object, recurringExpenses: Object, recurringOccurrences: Object}} datos
 * @returns {{otrosGastos: Array<Object>, gastosRecurrentes: Array<Object>}} Colecciones de gastos.
 */
export function mapearGastoEstado({
  otherExpenses: otroGastos,
  recurringExpenses: gastosRecurrentes,
  recurringOccurrences: ocurrenciasRecurrentes
}) {
  const ocurrenciasPorGastoRecurrente = new Map();
  for (const row of ocurrenciasRecurrentes.rows) {
    const ocurrencias = ocurrenciasPorGastoRecurrente.get(row.gasto_recurrente_id) || [];
    ocurrencias.push({
      fecha: isoFecha(row.fecha),
      gastoId: row.gasto_id,
      omitida: Boolean(row.omitida || !row.gasto_id)
    });
    ocurrenciasPorGastoRecurrente.set(row.gasto_recurrente_id, ocurrencias);
  }

  return {
    otrosGastos: otroGastos.rows.map((row) => ({
      id: row.id, frecuencia: row.frecuencia, categoria: row.categoria_nombre,
      tipo: row.categoria_tipo,
      ...(row.periodo_id ? { periodoId: row.periodo_id } : {}),
      fecha: isoFecha(row.fecha_ocurrencia),
      fechaOcurrencia: isoFecha(row.fecha_ocurrencia),
      ...(row.fecha_pago ? { fechaPago: isoFecha(row.fecha_pago) } : {}),
      ...(row.gasto_recurrente_id ? {
        recurrenteId: row.gasto_recurrente_id,
        fechaProgramada: isoFecha(row.fecha_programada)
      } : {}),
      estadoPago: row.estado_pago, valor: Number(row.valor),
      ...(row.calculo_formula ? { calculoFormula: row.calculo_formula } : {}),
      nota: row.nota
    })),
    gastosRecurrentes: gastosRecurrentes.rows.map((row) => ({
      id: row.id,
      nombre: row.nombre,
      descripcion: row.descripcion,
      categoria: row.categoria_nombre,
      frecuencia: row.frecuencia,
      intervalo: Number(row.intervalo),
      valor: Number(row.valor_establecido),
      tipoImporte: row.tipo_importe,
      fechaInicio: isoFecha(row.fecha_inicio),
      fechaFin: row.fecha_fin ? isoFecha(row.fecha_fin) : null,
      estado: row.estado,
      ocurrencias: ocurrenciasPorGastoRecurrente.get(row.id) || []
    }))
  };
}
