import { alternativoIdentificador } from "../mapping.js";

/**
 * Persiste las fuentes dinámicas de ingresos.
 * @param {import("pg").PoolClient} cliente Cliente PostgreSQL transaccional.
 * @param {Object} estado Estado de aplicación.
 * @returns {Promise<void>}
 */
export async function escribirFuentesIngresos(cliente, estado) {
  for (const [indice, fuente] of (estado.fuentesIngresos || []).entries()) {
    await cliente.query(
      `INSERT INTO fuentes_ingresos
         (id, sort_order, nombre, descripcion, color, activa, creado_en)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        alternativoIdentificador(fuente, "fuente_ingreso", indice),
        indice,
        fuente.nombre,
        fuente.descripcion || "",
        fuente.color,
        fuente.activa !== false,
        fuente.creadoEn
      ]
    );
  }
}
