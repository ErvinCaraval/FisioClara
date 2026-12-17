import { agregarDiasISO } from "../core/periods.js";
import { obtenerConsecutiveDates, esValidoISOFecha } from "./dates.js";

const ESTADOS_CITA_PENDIENTES = new Set(["programada", "confirmada"]);

/**
 * Filtra citas pendientes (`programada`/`confirmada`) dentro de períodos seleccionados y fuera de otros cerrados.
 * @param {Array<Object>} citas Lista de citas.
 * @param {Array<Object>} periodosSeleccionados Períodos cerrados a evaluar.
 * @param {Array<Object>} [periodosConservados] Períodos cerrados que se mantienen.
 * @returns {Array<Object>}
 */
export function obtenerCitasPendientesEnPeriodos(citas, periodosSeleccionados, periodosConservados = []) {
  return (citas || []).filter((cita) =>
    ESTADOS_CITA_PENDIENTES.has(cita.estado) &&
    periodosSeleccionados.some((periodo) => cita.fecha >= periodo.inicio && cita.fecha <= periodo.fin) &&
    !periodosConservados.some((periodo) => cita.fecha >= periodo.inicio && cita.fecha <= periodo.fin)
  );
}

/**
 * Convierte una hora `HH:MM` a minutos desde medianoche.
 * @param {string} valor Cadena horaria.
 * @returns {number|null}
 */
export function horaAMinutos(valor) {
  const coincidencia = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(valor || ""));
  return coincidencia ? Number(coincidencia[1]) * 60 + Number(coincidencia[2]) : null;
}

/**
 * Convierte minutos desde medianoche (0–1439) al formato `HH:MM`.
 * @param {number} valor Minutos enteros.
 * @returns {string|null}
 */
export function minutosAHora(valor) {
  if (!Number.isInteger(valor) || valor < 0 || valor >= 24 * 60) return null;
  return `${String(Math.floor(valor / 60)).padStart(2, "0")}:${String(valor % 60).padStart(2, "0")}`;
}

/**
 * Calcula la hora de finalización de una cita validando que no exceda el mismo día (`< 24:00`).
 * @param {string} inicio Hora inicial `HH:MM`.
 * @param {number} duracionMinutos Duración total en minutos.
 * @returns {string|null} Hora final `HH:MM` o `null` si cruza la medianoche o es inválida.
 */
export function obtenerFinHora(inicio, duracionMinutos) {
  const inicioMinutos = horaAMinutos(inicio);
  const duracion = Number(duracionMinutos);
  if (inicioMinutos === null || !Number.isInteger(duracion) || duracion <= 0) return null;
  return minutosAHora(inicioMinutos + duracion);
}

/**
 * Obtiene la duración en minutos de un servicio o retorna `60` por defecto si fue eliminado.
 * @param {Array<Object>} servicios Catálogo de servicios.
 * @param {string} servicioIdentificador ID del servicio.
 * @returns {number}
 */
export function obtenerServicioDuracion(servicios, servicioIdentificador) {
  const servicio = (servicios || []).find((elemento) => elemento.id === servicioIdentificador);
  const duracion = Number(servicio?.duracionMin);
  return Number.isInteger(duracion) && duracion > 0 ? duracion : 60;
}

/**
 * Extrae los IDs únicos de servicios asignados a una cita o arreglo.
 * @param {Object|Array<string>} citaOrIds Cita o lista de IDs.
 * @returns {Array<string>}
 */
export function obtenerCitaServicioIds(citaOrIds) {
  if (Array.isArray(citaOrIds)) {
    return [...new Set(citaOrIds.filter((identificador) => typeof identificador === "string" && identificador))];
  }
  if (Array.isArray(citaOrIds?.servicioIds)) {
    return obtenerCitaServicioIds(citaOrIds.servicioIds);
  }
  return citaOrIds?.servicioId ? [citaOrIds.servicioId] : [];
}

/**
 * Suma la duración total en minutos de los servicios seleccionados para una cita.
 * @param {Array<Object>} servicios Catálogo de servicios.
 * @param {Object|Array<string>} citaOrIds Cita o lista de IDs de servicio.
 * @returns {number}
 */
export function obtenerCitaDuracion(servicios, citaOrIds) {
  return obtenerCitaServicioIds(citaOrIds).reduce(
    (total, servicioIdentificador) => total + obtenerServicioDuracion(servicios, servicioIdentificador),
    0
  );
}

/**
 * Calcula el precio efectivo de un servicio aplicando recargo solo si su lugar es domicilio.
 * @param {Object} servicio Registro del servicio.
 * @returns {number}
 */
export function obtenerServicioPrecio(servicio) {
  const valor = Number(servicio?.valor);
  if (!Number.isFinite(valor) || valor <= 0) return 0;
  const esDomicilioServicio = /domicilio/i.test(String(servicio.lugar || ""));
  const surcharge = esDomicilioServicio ? Math.max(0, Number(servicio.recargoDomicilio) || 0) : 0;
  return Math.round(valor + surcharge);
}

/**
 * Calcula el valor total de una cita sumando los precios efectivos de sus servicios.
 * @param {Array<Object>} servicios Catálogo de servicios.
 * @param {Object|Array<string>} citaOrIds Cita o lista de IDs de servicio.
 * @returns {number}
 */
export function obtenerCitaPrecio(servicios, citaOrIds) {
  const seleccionadoIds = new Set(obtenerCitaServicioIds(citaOrIds));
  return (servicios || []).reduce(
    (total, servicio) => total + (seleccionadoIds.has(servicio.id) ? obtenerServicioPrecio(servicio) : 0),
    0
  );
}

/**
 * Genera fechas de citas para modos predefinidos (`single`, `dailyN`, `weekly4`, `lmv4`).
 * @param {string} modo Modo de generación.
 * @param {string} inicioFecha Fecha base `YYYY-MM-DD`.
 * @param {number} diaCantidad Cantidad de días para `dailyN`.
 * @returns {Array<string>}
 */
export function obtenerCitaDates(modo, inicioFecha, diaCantidad) {
  if (modo === "single") return [inicioFecha];
  if (modo === "dailyN") return obtenerConsecutiveDates(inicioFecha, diaCantidad);

  const dates = [];
  if (modo === "weekly4") {
    for (let semana = 0; semana < 4; semana++) dates.push(agregarDiasISO(inicioFecha, semana * 7));
    return dates;
  }
  if (modo === "lmv4") {
    for (let dia = 0; dia < 28; dia++) {
      const fecha = agregarDiasISO(inicioFecha, dia);
      const [ano, mes, diaDeMes] = fecha.split("-").map(Number);
      const diaSemana = new Date(Date.UTC(ano, mes - 1, diaDeMes)).getUTCDay();
      if (diaSemana === 1 || diaSemana === 3 || diaSemana === 5) dates.push(fecha);
    }
  }
  return dates;
}

export const MAX_RECURRENTE_CITAS = 365;

/**
 * Genera fechas válidas de una serie recurrente semanal dentro del límite de 365 citas.
 * @param {{startDate: string, intervalWeeks: number, weekdays: Array<number|string>, endMode: "count"|"date", count?: number, endDate?: string}} opciones
 * @returns {Array<string>|null} Lista de fechas ISO (mínimo 2) o `null` si los parámetros no son válidos.
 */
export function obtenerRecurrenteCitaDates({
  startDate: inicioFecha,
  intervalWeeks: intervaloWeeks,
  weekdays: diasSemana,
  endMode: finModo,
  count: cantidad,
  endDate: finFecha
}) {
  const intervalo = Number(intervaloWeeks);
  const seleccionadoDias = [...new Set((diasSemana || []).map(Number))];
  if (
    !esValidoISOFecha(inicioFecha) ||
    !Number.isInteger(intervalo) ||
    intervalo < 1 ||
    intervalo > 4 ||
    !seleccionadoDias.length ||
    seleccionadoDias.some((dia) => !Number.isInteger(dia) || dia < 0 || dia > 6) ||
    !["count", "date"].includes(finModo)
  ) {
    return null;
  }
  if (finModo === "count" && (!Number.isInteger(Number(cantidad)) || Number(cantidad) < 2)) return null;
  if (finModo === "date" && (!esValidoISOFecha(finFecha) || finFecha < inicioFecha)) {
    return null;
  }

  const inicioDiaSemana = new Date(`${inicioFecha}T00:00:00Z`).getUTCDay();
  const semanaInicio = agregarDiasISO(inicioFecha, -((inicioDiaSemana + 6) % 7));
  const dates = [];
  for (let diaDesplazamiento = 0; diaDesplazamiento <= MAX_RECURRENTE_CITAS * intervalo * 7; diaDesplazamiento++) {
    const fecha = agregarDiasISO(inicioFecha, diaDesplazamiento);
    if (finModo === "date" && fecha > finFecha) break;
    const diaSemana = new Date(`${fecha}T00:00:00Z`).getUTCDay();
    const semanaDesplazamiento = Math.floor((Date.parse(`${fecha}T00:00:00Z`) - Date.parse(`${semanaInicio}T00:00:00Z`)) / 604800000);
    if (diaDesplazamiento === 0 || (semanaDesplazamiento % intervalo === 0 && seleccionadoDias.includes(diaSemana))) {
      dates.push(fecha);
      if (dates.length > MAX_RECURRENTE_CITAS) return null;
      if (finModo === "count" && dates.length === Number(cantidad)) return dates;
    }
  }

  return finModo === "date" && dates.length >= 2 ? dates : null;
}

/**
 * Depura las series de citas eliminando series con menos de 2 miembros y actualizando inicio/fin.
 * @param {Object} estado Estado mutable de la aplicación.
 * @returns {void}
 */
export function conciliarCitaSeries(estado) {
  const seriesPorIdentificador = new Map((estado.seriesCitas || []).map((series) => [series.id, series]));
  const membersPorSeries = new Map();
  for (const cita of estado.citas || []) {
    if (!cita.serieId) continue;
    if (!seriesPorIdentificador.has(cita.serieId)) {
      delete cita.serieId;
      continue;
    }
    const members = membersPorSeries.get(cita.serieId) || [];
    members.push(cita);
    membersPorSeries.set(cita.serieId, members);
  }

  estado.seriesCitas = (estado.seriesCitas || []).filter((series) => {
    const members = membersPorSeries.get(series.id) || [];
    if (members.length < 2) {
      members.forEach((cita) => delete cita.serieId);
      return false;
    }
    members.sort((a, b) => a.fecha.localeCompare(b.fecha));
    series.fechaInicio = members[0].fecha;
    if (series.fin?.tipo === "cantidad") series.fin.cantidad = members.length;
    else if (series.fin?.tipo === "fecha") series.fin.fecha = members[members.length - 1].fecha;
    return true;
  });
}

/**
 * Obtiene el intervalo `[start, end]` en minutos de una cita dentro del mismo día.
 * @param {Object} cita Cita a evaluar.
 * @param {Array<Object>} servicios Catálogo de servicios.
 * @returns {{start: number, end: number}|null}
 */
export function obtenerCitaIntervalo(cita, servicios) {
  const inicio = horaAMinutos(cita?.inicio);
  if (inicio === null) return null;

  const almacenadoFin = horaAMinutos(cita.fin);
  const fin =
    almacenadoFin !== null && almacenadoFin > inicio
      ? almacenadoFin
      : inicio + obtenerCitaDuracion(servicios, cita);

  return fin <= 24 * 60 ? { start: inicio, end: fin } : null;
}

/**
 * Encuentra citas activas que se solapan con la fecha y horario del candidato.
 * @param {Array<Object>} citas Citas existentes.
 * @param {Object} candidato Cita candidata.
 * @param {Array<Object>} servicios Catálogo de servicios.
 * @param {string|null} [ignorarIdentificador] ID de cita a excluir de la comparación.
 * @returns {Array<Object>}
 */
export function obtenerCitaConflicts(citas, candidato, servicios, ignorarIdentificador) {
  if (["cancelada", "no_asistio"].includes(candidato?.estado)) return [];
  const servicioIds = obtenerCitaServicioIds(candidato);
  const allServiciosDisponible = servicioIds.every((servicioIdentificador) =>
    (servicios || []).some((servicio) => servicio.id === servicioIdentificador)
  );
  const duracion = obtenerCitaDuracion(servicios, servicioIds);
  const candidatoInicio = horaAMinutos(candidato?.inicio);
  const almacenadoFin = horaAMinutos(candidato?.fin);
  const tieneAlmacenadoIntervalo = candidatoInicio !== null && almacenadoFin !== null && almacenadoFin > candidatoInicio;
  const fin = tieneAlmacenadoIntervalo
    ? candidato.fin
    : servicioIds.length && allServiciosDisponible
      ? obtenerFinHora(candidato?.inicio, duracion)
      : candidato?.fin;
  const candidatoIntervalo = obtenerCitaIntervalo({ ...candidato, fin: fin }, servicios);
  if (!candidatoIntervalo || !candidato?.fecha) return [];

  return (citas || []).filter((cita) => {
    if (
      cita.id === ignorarIdentificador ||
      cita.fecha !== candidato.fecha ||
      cita.estado === "cancelada" ||
      cita.estado === "no_asistio"
    ) {
      return false;
    }

    const intervalo = obtenerCitaIntervalo(cita, servicios);
    return intervalo && candidatoIntervalo.start < intervalo.end && intervalo.start < candidatoIntervalo.end;
  });
}

/**
 * Evalúa conflictos horarios y duplicados de fecha para toda una serie de citas.
 * @param {Array<Object>} citas Citas existentes.
 * @param {Array<string>} fechas Fechas candidatas.
 * @param {Object} candidato Plantilla de horario y servicios.
 * @param {Array<Object>} servicios Catálogo de servicios.
 * @param {Function} [estadoParaFecha] Resolutor de estado por fecha.
 * @returns {Array<{fecha: string, appointment: Object|null}>}
 */
export function obtenerCitaSerieConflicts(citas, fechas, candidato, servicios, estadoParaFecha = () => candidato.estado) {
  const fechasActivas = new Set();
  const conflictos = [];

  for (const fecha of fechas || []) {
    const estado = estadoParaFecha(fecha);
    if (["cancelada", "no_asistio"].includes(estado)) continue;

    if (fechasActivas.has(fecha)) {
      conflictos.push({ fecha, appointment: null });
      continue;
    }
    fechasActivas.add(fecha);

    for (const appointment of obtenerCitaConflicts(
      citas,
      { ...candidato, fecha, estado },
      servicios
    )) {
      conflictos.push({ fecha, appointment });
    }
  }

  return conflictos;
}

/**
 * Marca una cita pendiente o confirmada como `realizada` si aún no lo está.
 * @param {Object} estado Estado mutable de la aplicación.
 * @param {string} citaIdentificador ID de la cita.
 * @returns {{appointment: Object, previousStatus: string}|null}
 */
export function markCitaCompletado(estado, citaIdentificador) {
  const cita = (estado.citas || []).find((elemento) => elemento.id === citaIdentificador);
  if (!cita || cita.estado === "realizada") return null;
  const anteriorEstado = cita.estado;
  cita.estado = "realizada";
  return { appointment: cita, previousStatus: anteriorEstado };
}

