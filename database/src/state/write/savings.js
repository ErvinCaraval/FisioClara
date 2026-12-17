import { alternativoIdentificador, optionalFecha } from "../mapping.js";

/**
 * Persiste apartados, diezmo, versiones de configuración, deducciones y entregas reales.
 * @param {import("pg").PoolClient} cliente Cliente PostgreSQL transaccional.
 * @param {Object} estado Estado de aplicación.
 * @returns {Promise<void>}
 * @throws {Error} Si una deducción referencia una configuración inexistente.
 */
export async function escribirAhorros(cliente, estado) {
  for (const [indice, elemento] of (estado.apartados || []).entries()) {
    const elementoIdentificador = alternativoIdentificador(elemento, "apartado", indice);
    const configuraciones = elemento.configuraciones || [];
    const configuracionIds = new Set(configuraciones.map(
      (configuracion, orden) =>
        alternativoIdentificador(configuracion, `${elementoIdentificador}_config`, orden)
    ));
    await cliente.query(
      `INSERT INTO apartados
         (id, sort_order, nombre, tipo, valor, base, destino, frecuencia, fecha_inicio,
          primera_aplicacion, fecha_fin, estado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        elementoIdentificador, indice, elemento.nombre, elemento.tipo || "porcentaje",
        Number(elemento.valor), elemento.base || "c", elemento.destino || "",
        elemento.frecuencia || "Mensual", optionalFecha(elemento.fechaInicio),
        optionalFecha(elemento.primeraAplicacion), optionalFecha(elemento.fechaFin), elemento.estado || "activa"
      ]
    );
    for (const [orden, configuracion] of configuraciones.entries()) {
      await cliente.query(
        `INSERT INTO configuraciones_apartado
           (id, apartado_id, sort_order, fecha_efectiva, tipo, valor, frecuencia, estado,
            fecha_inicio, primera_aplicacion, fecha_fin, base, destino)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          alternativoIdentificador(configuracion, `${elementoIdentificador}_config`, orden), elementoIdentificador, orden,
          optionalFecha(configuracion.fechaEfectiva), configuracion.tipo ?? null, configuracion.valor ?? null,
          configuracion.frecuencia ?? null, configuracion.estado ?? null, optionalFecha(configuracion.fechaInicio),
          optionalFecha(configuracion.primeraAplicacion), optionalFecha(configuracion.fechaFin),
          configuracion.base ?? null, configuracion.destino ?? null
        ]
      );
    }
    for (const [orden, deduccion] of (elemento.deducciones || []).entries()) {
      const sourceConfigurationId = deduccion.configuracionId ?? null;
      const isBaseConfiguration = sourceConfigurationId === elementoIdentificador;
      if (sourceConfigurationId && !isBaseConfiguration && !configuracionIds.has(sourceConfigurationId)) {
        throw new Error(`La deducción ${deduccion.id} referencia una configuración inexistente.`);
      }
      await cliente.query(
        `INSERT INTO deducciones_apartado
           (id, apartado_id, sort_order, estado, frecuencia, inicio, fin, fecha_calculo,
            porcentaje, tipo, valor_configurado, ingresos, gastos, ganancia_neta, monto,
            ganancia_real, configuracion_version_id, configuracion_es_base,
            movimientos_cobros, movimientos_gastos)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)`,
        [
          alternativoIdentificador(deduccion, `${elementoIdentificador}_deduction`, orden), elementoIdentificador, orden,
          deduccion.estado ?? null, deduccion.frecuencia ?? null, deduccion.inicio, deduccion.fin,
          optionalFecha(deduccion.fechaCalculo), deduccion.porcentaje ?? null, deduccion.tipo ?? null,
          deduccion.valorConfigurado ?? null, deduccion.ingresos ?? null, deduccion.gastos ?? null,
          deduccion.gananciaNeta ?? null, Number(deduccion.monto) || 0, deduccion.gananciaReal ?? null,
          isBaseConfiguration ? null : sourceConfigurationId, isBaseConfiguration,
          deduccion.movimientos?.cobrosCount ?? null, deduccion.movimientos?.gastosCount ?? null
        ]
      );
    }
    for (const [orden, entrega] of (elemento.entregas || []).entries()) {
      await cliente.query(
        `INSERT INTO entregas_apartado
           (id, apartado_id, sort_order, fecha, monto, periodo_id, nombre_regla_snapshot)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          alternativoIdentificador(entrega, `${elementoIdentificador}_delivery`, orden), elementoIdentificador, orden,
          entrega.fecha,
          Math.round(Number(entrega.monto) || 0),
          entrega.periodoId || null,
          entrega.nombreRegla || elemento.nombre
        ]
      );
    }
  }
}
