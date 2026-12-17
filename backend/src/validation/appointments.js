import {
  verificar,
  verificarSoloKeys,
  verificarTexto,
  verificarImporte,
  esValidoISOFecha,
  horaAMinutos
} from "./primitives.js";

function fechaPerteneceASerie(series, fechaISO) {
  if (fechaISO < series.fechaInicio || (series.fin.tipo === "fecha" && fechaISO > series.fin.fecha)) return false;
  const [ano, mes, dia] = series.fechaInicio.split("-").map(Number);
  const [anoFecha, mesFecha, diaFecha] = fechaISO.split("-").map(Number);
  const inicio = new Date(0);
  inicio.setUTCFullYear(ano, mes - 1, dia);
  inicio.setUTCHours(0, 0, 0, 0);
  const fecha = new Date(0);
  fecha.setUTCFullYear(anoFecha, mesFecha - 1, diaFecha);
  fecha.setUTCHours(0, 0, 0, 0);
  const desplazamiento = Math.round((fecha.getTime() - inicio.getTime()) / 86400000);
  if (desplazamiento < 0 || desplazamiento > 365 * series.frecuenciaSemanas * 7) return false;
  if (desplazamiento === 0) return true;
  const semanaDesdeInicio = Math.floor(((inicio.getUTCDay() + 6) % 7 + desplazamiento) / 7);
  return (
    semanaDesdeInicio % series.frecuenciaSemanas === 0 &&
    series.diasSemana.includes(fecha.getUTCDay())
  );
}

/**
 * Valida series recurrentes y citas, incluyendo horarios, integridad de referencias y no solapamiento.
 * @param {Object} payload Estado completo a validar.
 * @param {Set<string>} pacienteIds IDs válidos de pacientes.
 * @param {Set<string>} citaSeriesIds IDs válidos de series de citas.
 * @returns {void}
 * @throws {Error} Error HTTP `400` si alguna serie o cita incumple las reglas de dominio.
 */
export function validarCitas(payload, pacienteIds, citaSeriesIds) {
  const citaSeries = payload.seriesCitas || [];
  const duracionPorServicio = new Map(
    payload.servicios.map((servicio) => [servicio.id, servicio.duracionMin])
  );
// Validar citas y detectar superposiciones activas
const activoPorFecha = new Map();
for (const cita of payload.citas) {
  verificarSoloKeys(
    cita,
    new Set([
      "id", "pacienteId", "serieId", "servicioIds", "fecha", "inicio", "fin",
      "lugar", "valor", "estado", "nota"
    ]),
    "citas"
  );
  verificarTexto(cita.id, "El id de la cita", { requerido: true });
  verificarTexto(cita.pacienteId, `El paciente de la cita ${cita.id}`, { requerido: true });
  verificar(pacienteIds.has(cita.pacienteId), `Paciente inexistente en cita ${cita.id}: ${cita.pacienteId}.`);
  if (cita.serieId !== undefined && cita.serieId !== null) {
    verificar(
      typeof cita.serieId === "string" && citaSeriesIds.has(cita.serieId),
      `La serie de citas no existe para la cita ${cita.id}.`
    );
  }
  verificar(
    cita.servicioIds === undefined || Array.isArray(cita.servicioIds),
    `Lista de servicios inválida en cita ${cita.id}.`
  );
  verificar(
    new Set(cita.servicioIds || []).size === (cita.servicioIds || []).length,
    `Hay servicios duplicados en cita ${cita.id}.`
  );
  for (const servicioIdentificador of cita.servicioIds || []) {
    verificar(typeof servicioIdentificador === "string" && servicioIdentificador.trim(), `Id de servicio inválido en cita ${cita.id}.`);
  }
  verificar(esValidoISOFecha(cita.fecha), `Fecha inválida en cita ${cita.id}.`);
  const inicioMinimo = horaAMinutos(cita.inicio);
  verificar(inicioMinimo !== null, `Hora de inicio inválida en cita ${cita.id}.`);
  const finMinimo = horaAMinutos(cita.fin);
  verificar(
    cita.fin === undefined || cita.fin === null || cita.fin === "" || finMinimo !== null,
    `Hora final inválida en cita ${cita.id}.`
  );
  if (finMinimo !== null) {
    verificar(finMinimo > inicioMinimo, `La hora final debe ser mayor a la inicial en cita ${cita.id}.`);
  }
  verificarImporte(cita.valor, `Valor de cita ${cita.id}`, { minimo: 0 });
  verificar(
    ["programada", "confirmada", "realizada", "cancelada", "no_asistio"].includes(cita.estado),
    `Estado inválido en cita ${cita.id}.`
  );
  if (cita.lugar !== undefined) verificarTexto(cita.lugar, `Lugar de cita ${cita.id}`);
  if (cita.nota !== undefined) verificarTexto(cita.nota, `Nota de cita ${cita.id}`);

  if (cita.estado !== "cancelada" && cita.estado !== "no_asistio") {
    const duracionServicios = (cita.servicioIds || []).reduce(
      (total, servicioIdentificador) => total + (duracionPorServicio.get(servicioIdentificador) || 60),
      0
    );
    const intervaloFin =
      finMinimo !== null && finMinimo > inicioMinimo ? finMinimo : inicioMinimo + (duracionServicios || 60);
    const lista = activoPorFecha.get(cita.fecha) || [];
    for (const prev of lista) {
      if (inicioMinimo < prev.end && prev.start < intervaloFin) {
        verificar(false, `Conflicto de horario el ${cita.fecha} entre cita ${prev.id} y ${cita.id}.`);
      }
    }
    lista.push({ id: cita.id, start: inicioMinimo, end: intervaloFin });
    activoPorFecha.set(cita.fecha, lista);
  }
}

const seriesCitas = new Map();
for (const series of citaSeries) {
  verificarSoloKeys(
    series,
    new Set(["id", "fechaInicio", "frecuenciaSemanas", "diasSemana", "fin"]),
    "series de citas"
  );
  verificar(series.fin && typeof series.fin === "object" && !Array.isArray(series.fin), `La finalización de la serie ${series.id} no es válida.`);
  verificarSoloKeys(series.fin, new Set(["tipo", "cantidad", "fecha"]), `finalización de serie ${series.id}`);
  verificarTexto(series.id, "El id de la serie de citas", { requerido: true });
  verificar(esValidoISOFecha(series.fechaInicio), `Fecha inicial inválida en serie ${series.id}.`);
  verificar(
    Number.isInteger(series.frecuenciaSemanas) &&
      series.frecuenciaSemanas >= 1 &&
      series.frecuenciaSemanas <= 4,
    `La frecuencia de la serie ${series.id} debe estar entre 1 y 4 semanas.`
  );
  verificar(
    Array.isArray(series.diasSemana) &&
      series.diasSemana.length > 0 &&
      series.diasSemana.every((dia) => Number.isInteger(dia) && dia >= 0 && dia <= 6) &&
      new Set(series.diasSemana).size === series.diasSemana.length,
    `Los días de la semana no son válidos en la serie ${series.id}.`
  );
  verificar(series.fin && typeof series.fin === "object" && !Array.isArray(series.fin), `La finalización de la serie ${series.id} no es válida.`);
  if (series.fin.tipo === "cantidad") {
    verificar(
      Number.isInteger(series.fin.cantidad) &&
        series.fin.cantidad >= 2 &&
        series.fin.cantidad <= 365,
      `La cantidad de citas de la serie ${series.id} debe estar entre 2 y 365.`
    );
  } else {
    verificar(
      series.fin.tipo === "fecha" &&
        esValidoISOFecha(series.fin.fecha) &&
        series.fin.fecha >= series.fechaInicio,
      `La fecha final de la serie ${series.id} no es válida.`
    );
  }
  seriesCitas.set(series.id, []);
}
for (const cita of payload.citas) {
  if (cita.serieId) seriesCitas.get(cita.serieId)?.push(cita);
}
for (const series of citaSeries) {
  const citas = seriesCitas.get(series.id) || [];
  verificar(citas.length >= 2, `La serie ${series.id} debe tener por lo menos dos citas.`);
  verificar(citas.length <= 365, `La serie ${series.id} no puede exceder 365 citas.`);
  if (series.fin.tipo === "cantidad") {
    verificar(citas.length === series.fin.cantidad, `La cantidad de citas no coincide con la serie ${series.id}.`);
  }
  verificar(
    citas.every((cita) => fechaPerteneceASerie(series, cita.fecha)),
    `Hay citas en fechas que no corresponden a la serie ${series.id}.`
  );
}

}
