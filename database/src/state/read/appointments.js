import { isoFecha } from "../mapping.js";

export function mapearCitaEstado({
  appointmentSeries: citaSeries,
  weekdaysBySeries: diasSemanaPorSeries,
  appointments: citas,
  servicesByAppointment: serviciosPorCita
}) {
  return {
    seriesCitas: citaSeries.rows.map((row) => ({
      id: row.id,
      fechaInicio: isoFecha(row.fecha_inicio),
      frecuenciaSemanas: row.frecuencia_semanas,
      diasSemana: (diasSemanaPorSeries.get(row.id) || []).map((dia) => dia.dia_semana),
      fin: row.fin_tipo === "cantidad"
        ? { tipo: "cantidad", cantidad: row.fin_cantidad }
        : { tipo: "fecha", fecha: isoFecha(row.fin_fecha) }
    })),
    citas: citas.rows.map((row) => ({
      id: row.id, pacienteId: row.paciente_id,
      ...(row.serie_id ? { serieId: row.serie_id } : {}),
      servicioIds: (serviciosPorCita.get(row.id) || []).map((vinculo) => vinculo.servicio_id || vinculo.servicio_id_snapshot),
      fecha: isoFecha(row.fecha),
      inicio: String(row.inicio).slice(0, 5),
      fin: row.fin ? String(row.fin).slice(0, 5) : "",
      lugar: row.lugar, valor: Number(row.valor), estado: row.estado, nota: row.nota
    }))
  };
}
