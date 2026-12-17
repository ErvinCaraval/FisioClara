import { isoFecha } from "../mapping.js";

/**
 * Mapea categorías de gastos, servicios y pacientes con sus servicios asignados.
 * @param {{categories: Object, services: Object, patients: Object, patientsById: Map}} datos
 * @returns {{categoriasGastos: Array<Object>, servicios: Array<Object>, pacientes: Array<Object>}} Catálogos base.
 */
export function mapearCatalogEstado({ categories: categorias, services: servicios, patients: pacientes, patientsById: pacientesPorIdentificador }) {
  return {
    categoriasGastos: categorias.rows.filter((row) => !row.es_personalizada).map((row) => ({
      id: row.id, nombre: row.nombre, frecuencia: row.frecuencia, tipo: row.tipo
    })),
    servicios: servicios.rows.map((row) => ({
      id: row.id, nombre: row.nombre, duracionMin: row.duracion_min, valor: Number(row.valor),
      recargoDomicilio: Number(row.recargo_domicilio), lugar: row.lugar
    })),
    pacientes: pacientes.rows.map((row) => ({
      id: row.id, nombre: row.nombre, iniciales: row.iniciales, telefono: row.telefono,
      pagador: row.pagador, direccion: row.direccion, nota: row.nota, activo: row.activo,
      ...(row.fecha_autorizacion ? { fechaAutorizacion: isoFecha(row.fecha_autorizacion) } : {}),
      servicioIds: (pacientesPorIdentificador.get(row.id) || []).map((vinculo) => vinculo.servicio_id)
    }))
  };
}
