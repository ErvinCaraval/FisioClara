/**
 * Mapea fuentes de ingresos persistidas a la estructura del estado.
 * @param {{rows: Array<Object>}} fuentes Filas ordenadas de `fuentes_ingresos`.
 * @returns {{fuentesIngresos: Array<Object>}} Fuentes disponibles y su estado.
 */
export function mapearFuentesIngresosEstado(fuentes) {
  return {
    fuentesIngresos: fuentes.rows.map((row) => ({
      id: row.id,
      nombre: row.nombre,
      descripcion: row.descripcion,
      color: row.color,
      activa: row.activa,
      creadoEn: row.creado_en.toISOString()
    }))
  };
}
