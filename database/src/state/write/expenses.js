import { alternativoIdentificador, optionalFecha } from "../mapping.js";

/**
 * Persiste programaciones de gastos recurrentes.
 * @param {import("pg").PoolClient} cliente Cliente PostgreSQL transaccional.
 * @param {Object} estado Estado de aplicación.
 * @param {Function} categoriaIdentificadorFor Resolutor asíncrono de ID de categoría por nombre.
 * @returns {Promise<void>}
 */
export async function escribirGastosRecurrentes(cliente, estado, categoriaIdentificadorFor) {
  for (const [indice, gasto] of (estado.gastosRecurrentes || []).entries()) {
    const categoriaIdentificador = await categoriaIdentificadorFor(gasto.categoria);
    await cliente.query(
      `INSERT INTO gastos_recurrentes
         (id, sort_order, nombre, descripcion, categoria_id, frecuencia, intervalo,
          valor_establecido, tipo_importe, fecha_inicio, fecha_fin, estado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        gasto.id, indice, gasto.nombre, gasto.descripcion || "", categoriaIdentificador,
        gasto.frecuencia, gasto.intervalo, Math.round(Number(gasto.valor)),
        gasto.tipoImporte || "fijo", gasto.fechaInicio, optionalFecha(gasto.fechaFin), gasto.estado
      ]
    );
  }
}

/**
 * Persiste gastos individuales, su estado de pago y la instantánea de fórmula si existe.
 * @param {import("pg").PoolClient} cliente Cliente PostgreSQL transaccional.
 * @param {Object} estado Estado de aplicación.
 * @param {Function} categoriaIdentificadorFor Resolutor asíncrono de ID de categoría por nombre/tipo.
 * @returns {Promise<void>}
 */
export async function escribirGastos(cliente, estado, categoriaIdentificadorFor) {
  for (const [indice, gasto] of (estado.otrosGastos || []).entries()) {
    const categoriaIdentificador = await categoriaIdentificadorFor(gasto.categoria, gasto.tipo);
    const pagadoEstado = gasto.estadoPago || "pagado";
    await cliente.query(
      `INSERT INTO otros_gastos
         (id, sort_order, periodo_id, categoria_id, frecuencia, fecha_ocurrencia, fecha_pago,
          estado_pago, valor, nota, gasto_recurrente_id, fecha_programada, calculo_formula)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        alternativoIdentificador(gasto, "otro_gasto", indice), indice, gasto.periodoId || null, categoriaIdentificador,
        gasto.frecuencia || "Ocasional", optionalFecha(gasto.fechaOcurrencia || gasto.fecha),
        pagadoEstado === "pendiente" ? null : optionalFecha(gasto.fechaPago || gasto.fecha),
        pagadoEstado, Math.round(Number(gasto.valor) || 0), gasto.nota || "",
        gasto.recurrenteId || null, optionalFecha(gasto.fechaProgramada),
        gasto.calculoFormula ? JSON.stringify(gasto.calculoFormula) : null
      ]
    );
  }
}

/**
 * Persiste el registro de ocurrencias generadas u omitidas por cada gasto recurrente.
 * @param {import("pg").PoolClient} cliente Cliente PostgreSQL transaccional.
 * @param {Object} estado Estado de aplicación.
 * @returns {Promise<void>}
 */
export async function escribirOcurrenciasGastosRecurrentes(cliente, estado) {
  for (const gasto of estado.gastosRecurrentes || []) {
    for (const ocurrencia of gasto.ocurrencias || []) {
      await cliente.query(
        `INSERT INTO gastos_recurrentes_ocurrencias
           (gasto_recurrente_id, fecha, gasto_id, omitida)
         VALUES ($1, $2, $3, $4)`,
        [gasto.id, ocurrencia.fecha, ocurrencia.gastoId || null, Boolean(ocurrencia.omitida)]
      );
    }
  }
}
