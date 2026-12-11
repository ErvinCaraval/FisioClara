import { alternativoIdentificador, optionalFecha, separarObligacionIdentificador } from "../mapping.js";

export async function escribirGastos(cliente, estado, categoriaIdentificadorFor) {
  for (const [indice, recurrente] of (estado.gastosRecurrentes || []).entries()) {
    const recurrenteIdentificador = alternativoIdentificador(recurrente, "recurrente", indice);
    const categoriaIdentificador = await categoriaIdentificadorFor(recurrente.categoria, recurrente.tipo);
    await cliente.query(
      `INSERT INTO gastos_recurrentes
         (id, sort_order, nombre, descripcion, categoria_id, frecuencia, valor_establecido,
          tipo_importe, fecha_inicio, primera_ocurrencia, fecha_fin, dia_vencimiento, estado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        recurrenteIdentificador, indice, recurrente.nombre || recurrente.categoria || "Gasto recurrente",
        recurrente.descripcion || "", categoriaIdentificador, recurrente.frecuencia || "Mensual",
        Math.round(Number(recurrente.valor) || Number(recurrente.valorEstablecido) || 0),
        recurrente.tipoImporte || "fijo", recurrente.fechaInicio,
        recurrente.primeraOcurrencia || recurrente.fechaInicio,
        optionalFecha(recurrente.fechaFin),
        recurrente.diaVencimiento === undefined ? null : Math.round(Number(recurrente.diaVencimiento) || 0),
        recurrente.estado || "activa"
      ]
    );
    for (const [historialOrden, entrada] of (recurrente.historial || []).entries()) {
      await cliente.query(
        `INSERT INTO historial_gastos_recurrentes
           (gasto_recurrente_id, sort_order, fecha_efectiva, fecha_inicio_anterior,
            primera_ocurrencia_anterior, fecha_fin_anterior, valor_anterior,
            frecuencia_anterior, estado_anterior, dia_vencimiento_anterior,
            nombre_anterior, categoria_anterior, descripcion_anterior, tipo_importe_anterior)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          recurrenteIdentificador, historialOrden, entrada.fechaEfectiva,
          optionalFecha(entrada.fechaInicioAnterior), optionalFecha(entrada.primeraOcurrenciaAnterior),
          optionalFecha(entrada.fechaFinAnterior), entrada.valorAnterior ?? null,
          entrada.frecuenciaAnterior ?? null, entrada.estadoAnterior ?? null,
          entrada.diaVencimientoAnterior ?? null, entrada.nombreAnterior ?? null,
          entrada.categoriaAnterior ?? null, entrada.descripcionAnterior ?? null,
          entrada.tipoImporteAnterior ?? null
        ]
      );
    }
  }

  for (const [indice, gasto] of (estado.otrosGastos || []).entries()) {
    const categoriaIdentificador = await categoriaIdentificadorFor(gasto.categoria, gasto.tipo);
    const pagadoEstado = gasto.estadoPago || "pagado";
    const obligacion = separarObligacionIdentificador(gasto.obligacionId);
    await cliente.query(
      `INSERT INTO otros_gastos
         (id, sort_order, categoria_id, frecuencia, fecha, fecha_ocurrencia, fecha_pago,
          estado_pago, valor, gasto_recurrente_id, obligacion_fecha, nota)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        alternativoIdentificador(gasto, "otro_gasto", indice), indice, categoriaIdentificador,
        gasto.frecuencia || "Ocasional", gasto.fecha,
        optionalFecha(gasto.fechaOcurrencia || gasto.fecha),
        pagadoEstado === "pendiente" ? null : optionalFecha(gasto.fechaPago || gasto.fecha),
        pagadoEstado, Math.round(Number(gasto.valor) || 0), obligacion.recurringId,
        optionalFecha(obligacion.occurrenceDate),
        gasto.nota || ""
      ]
    );
  }
}
