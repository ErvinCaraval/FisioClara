import { isoFecha } from "../mapping.js";

export function mapearGastoEstado({ otherExpenses: otroGastos, recurringExpenses: recurrenteGastos, historyByRecurring: historialPorRecurrente }) {
  return {
    otrosGastos: otroGastos.rows.map((row) => ({
      id: row.id, frecuencia: row.frecuencia, categoria: row.categoria_nombre,
      tipo: row.categoria_tipo,
      fecha: isoFecha(row.fecha_ocurrencia || row.fecha),
      fechaOcurrencia: isoFecha(row.fecha_ocurrencia || row.fecha),
      ...(row.fecha_pago ? { fechaPago: isoFecha(row.fecha_pago) } : {}),
      estadoPago: row.estado_pago, valor: Number(row.valor),
      ...(row.gasto_recurrente_id && row.obligacion_fecha
        ? { obligacionId: `obg_${row.gasto_recurrente_id}_${isoFecha(row.obligacion_fecha)}` }
        : {}),
      nota: row.nota
    })),
    gastosRecurrentes: recurrenteGastos.rows.map((row) => ({
      id: row.id, nombre: row.nombre, descripcion: row.descripcion,
      categoria: row.categoria_nombre, tipo: row.categoria_tipo, frecuencia: row.frecuencia,
      valor: Number(row.valor_establecido), tipoImporte: row.tipo_importe,
      fechaInicio: isoFecha(row.fecha_inicio),
      primeraOcurrencia: isoFecha(row.primera_ocurrencia || row.fecha_inicio),
      ...(row.fecha_fin ? { fechaFin: isoFecha(row.fecha_fin) } : {}),
      ...(row.dia_vencimiento !== null ? { diaVencimiento: row.dia_vencimiento } : {}),
      estado: row.estado,
      historial: (historialPorRecurrente.get(row.id) || []).map((entrada) => ({
        fechaEfectiva: isoFecha(entrada.fecha_efectiva),
        ...(entrada.fecha_inicio_anterior ? { fechaInicioAnterior: isoFecha(entrada.fecha_inicio_anterior) } : {}),
        ...(entrada.primera_ocurrencia_anterior ? { primeraOcurrenciaAnterior: isoFecha(entrada.primera_ocurrencia_anterior) } : {}),
        ...(entrada.fecha_fin_anterior ? { fechaFinAnterior: isoFecha(entrada.fecha_fin_anterior) } : {}),
        ...(entrada.valor_anterior !== null ? { valorAnterior: Number(entrada.valor_anterior) } : {}),
        ...(entrada.frecuencia_anterior ? { frecuenciaAnterior: entrada.frecuencia_anterior } : {}),
        ...(entrada.estado_anterior ? { estadoAnterior: entrada.estado_anterior } : {}),
        ...(entrada.dia_vencimiento_anterior !== null ? { diaVencimientoAnterior: entrada.dia_vencimiento_anterior } : {}),
        ...(entrada.nombre_anterior !== null ? { nombreAnterior: entrada.nombre_anterior } : {}),
        ...(entrada.categoria_anterior !== null ? { categoriaAnterior: entrada.categoria_anterior } : {}),
        ...(entrada.descripcion_anterior !== null ? { descripcionAnterior: entrada.descripcion_anterior } : {}),
        ...(entrada.tipo_importe_anterior !== null ? { tipoImporteAnterior: entrada.tipo_importe_anterior } : {})
      }))
    }))
  };
}
