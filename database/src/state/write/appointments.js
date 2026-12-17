import { alternativoIdentificador } from "../mapping.js";

/**
 * Persiste series de citas, días semanales, citas y servicios vinculados.
 * @param {import("pg").PoolClient} cliente Cliente PostgreSQL transaccional.
 * @param {Object} estado Estado de aplicación.
 * @param {Set<string>} servicioIds Catálogo vigente de IDs de servicios.
 * @returns {Promise<Set<string>>} Conjunto de IDs de citas persistidas.
 */
export async function escribirCitas(cliente, estado, servicioIds) {
  const citaIds = new Set((estado.citas || []).map((cita) => cita.id));
  for (const series of estado.seriesCitas || []) {
    await cliente.query(
      `INSERT INTO series_citas
         (id, fecha_inicio, frecuencia_semanas, fin_tipo, fin_cantidad, fin_fecha)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        series.id, series.fechaInicio, series.frecuenciaSemanas, series.fin.tipo,
        series.fin.tipo === "cantidad" ? series.fin.cantidad : null,
        series.fin.tipo === "fecha" ? series.fin.fecha : null
      ]
    );
    for (const diaSemana of series.diasSemana) {
      await cliente.query(
        "INSERT INTO serie_cita_dias (serie_id, dia_semana) VALUES ($1, $2)",
        [series.id, diaSemana]
      );
    }
  }
  for (const [indice, cita] of (estado.citas || []).entries()) {
    const citaIdentificador = alternativoIdentificador(cita, "cita", indice);
    await cliente.query(
      `INSERT INTO citas
         (id, sort_order, paciente_id, serie_id, fecha, inicio, fin, lugar, valor, estado, nota)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        citaIdentificador, indice, cita.pacienteId || "", cita.serieId || null,
        cita.fecha, cita.inicio, cita.fin || null,
        cita.lugar || "Domicilio", Math.round(Number(cita.valor) || 0),
        cita.estado || "programada", cita.nota || ""
      ]
    );
    for (const [servicioOrden, servicioIdentificador] of (cita.servicioIds || []).entries()) {
      await cliente.query(
        `INSERT INTO cita_servicios
           (cita_id, servicio_id, servicio_id_snapshot, sort_order)
         VALUES ($1, $2, $3, $4)`,
        [citaIdentificador, servicioIds.has(servicioIdentificador) ? servicioIdentificador : null, servicioIdentificador, servicioOrden]
      );
    }
  }
  return citaIds;
}
