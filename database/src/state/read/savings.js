import { isoFecha } from "../mapping.js";

/**
 * Mapea apartados, diezmo, versiones de configuración, deducciones y entregas.
 * @param {{apartados: Object, configsByApartado: Map, deductionsByApartado: Map, deliveriesByApartado: Map}} datos
 * @returns {{apartados: Array<Object>}} Reglas de apartados y su historial.
 */
export function mapearAhorrosEstado({
  apartados,
  configsByApartado: configsPorApartado,
  deductionsByApartado: deduccionesPorApartado,
  deliveriesByApartado: deliveriesPorApartado
}) {
  return {
    apartados: apartados.rows.map((row) => ({
      id: row.id, nombre: row.nombre, tipo: row.tipo, valor: Number(row.valor), base: row.base,
      destino: row.destino, frecuencia: row.frecuencia,
      ...(row.fecha_inicio ? { fechaInicio: isoFecha(row.fecha_inicio) } : {}),
      ...(row.primera_aplicacion ? { primeraAplicacion: isoFecha(row.primera_aplicacion) } : {}),
      ...(row.fecha_fin ? { fechaFin: isoFecha(row.fecha_fin) } : {}),
      estado: row.estado,
      configuraciones: (configsPorApartado.get(row.id) || []).map((elemento) => ({
        ...(elemento.id ? { id: elemento.id } : {}),
        ...(elemento.fecha_efectiva ? { fechaEfectiva: isoFecha(elemento.fecha_efectiva) } : {}),
        ...(elemento.tipo ? { tipo: elemento.tipo } : {}),
        ...(elemento.valor !== null ? { valor: Number(elemento.valor) } : {}),
        ...(elemento.frecuencia ? { frecuencia: elemento.frecuencia } : {}),
        ...(elemento.estado ? { estado: elemento.estado } : {}),
        ...(elemento.fecha_inicio ? { fechaInicio: isoFecha(elemento.fecha_inicio) } : {}),
        ...(elemento.primera_aplicacion ? { primeraAplicacion: isoFecha(elemento.primera_aplicacion) } : {}),
        ...(elemento.fecha_fin ? { fechaFin: isoFecha(elemento.fecha_fin) } : {}),
        ...(elemento.base ? { base: elemento.base } : {}),
        ...(elemento.destino ? { destino: elemento.destino } : {})
      })),
      deducciones: (deduccionesPorApartado.get(row.id) || []).map((elemento) => ({
        id: elemento.id,
        ...(elemento.estado ? { estado: elemento.estado } : {}),
        ...(elemento.frecuencia ? { frecuencia: elemento.frecuencia } : {}),
        inicio: isoFecha(elemento.inicio),
        fin: isoFecha(elemento.fin),
        ...(elemento.fecha_calculo ? { fechaCalculo: isoFecha(elemento.fecha_calculo) } : {}),
        porcentaje: elemento.porcentaje === null ? null : Number(elemento.porcentaje),
        ...(elemento.tipo ? { tipo: elemento.tipo } : {}),
        ...(elemento.valor_configurado !== null ? { valorConfigurado: Number(elemento.valor_configurado) } : {}),
        ...(elemento.ingresos !== null ? { ingresos: Number(elemento.ingresos) } : {}),
        ...(elemento.gastos !== null ? { gastos: Number(elemento.gastos) } : {}),
        ...(elemento.ganancia_neta !== null ? { gananciaNeta: Number(elemento.ganancia_neta) } : {}),
        monto: Number(elemento.monto),
        ...(elemento.ganancia_real !== null ? { gananciaReal: Number(elemento.ganancia_real) } : {}),
        ...(elemento.configuracion_version_id
          ? { configuracionId: elemento.configuracion_version_id }
          : elemento.configuracion_es_base
            ? { configuracionId: row.id }
            : {}),
        ...(elemento.movimientos_cobros !== null || elemento.movimientos_gastos !== null
          ? { movimientos: {
            ...(elemento.movimientos_cobros !== null ? { cobrosCount: elemento.movimientos_cobros } : {}),
            ...(elemento.movimientos_gastos !== null ? { gastosCount: elemento.movimientos_gastos } : {})
          } }
          : {})
      })),
      entregas: (deliveriesPorApartado.get(row.id) || []).map((elemento) => ({
        id: elemento.id,
        fecha: isoFecha(elemento.fecha),
        monto: Number(elemento.monto),
        ...(elemento.periodo_id ? { periodoId: elemento.periodo_id } : {}),
        nombreRegla: elemento.nombre_regla_snapshot
      }))
    }))
  };
}
