import { randomUUID } from "node:crypto";
import { obtenerHoyISO } from "../../../database/src/state/defaults.js";
import { generarFechasGastoEnRango } from "../../../shared/expense-scheduling.js";
import { siguienteRecurrenteOcurrencia } from "./calendar.js";

const MAX_CATCH_UP_OCCURRENCES = 366;

function siguienteFecha(gasto, fecha) {
  return siguienteRecurrenteOcurrencia(
    gasto.frecuencia,
    fecha,
    gasto.fechaInicio,
    null,
    "anclado",
    gasto.intervalo
  );
}

/**
 * Materializa en `otrosGastos` las ocurrencias vencidas de programaciones recurrentes hasta `fechaHoy`.
 * @param {Object} estado Estado mutable del usuario.
 * @param {string} fechaHoy Fecha límite `YYYY-MM-DD`.
 * @returns {{changed: boolean, createdCount: number}} Indica si hubo cambios y cuántos gastos se crearon.
 */
export function materializarGastosRecurrentes(estado, fechaHoy) {
  let creados = 0;
  let changed = false;
  for (const programacion of estado.gastosRecurrentes || []) {
    const ocurrencias = programacion.ocurrencias || (programacion.ocurrencias = []);
    const periodo = programacion.periodoId
      ? (estado.periodosFinancieros || []).find((elemento) => elemento.id === programacion.periodoId)
      : null;
    if (programacion.periodoId && !periodo) {
      throw new Error(`No existe el período de la programación ${programacion.nombre}.`);
    }
    if (periodo?.estado === "cerrado") continue;

    if (programacion.periodoId) {
      const fechasProgramadas = generarFechasGastoEnRango({
        inicio: programacion.fechaInicio,
        fin: programacion.fechaFin,
        frecuencia: programacion.frecuencia,
        intervalo: programacion.intervalo,
        maxOcurrencias: MAX_CATCH_UP_OCCURRENCES
      });
      if (!fechasProgramadas) {
        throw new Error(`El rango de la programación ${programacion.nombre} no es válido.`);
      }

      const fechasProcesadas = new Set(ocurrencias.map((ocurrencia) => ocurrencia.fecha));
      for (const fecha of fechasProgramadas) {
        if (fecha > fechaHoy) break;
        if (fechasProcesadas.has(fecha)) continue;

        if (programacion.estado === "activa") {
          const categoria = (estado.categoriasGastos || []).find(
            (elemento) => elemento.nombre === programacion.categoria
          );
          if (!categoria) {
            throw new Error(`No existe la categoría de la programación ${programacion.nombre}.`);
          }
          const gastoId = `gasto_programado_${randomUUID()}`;
          estado.otrosGastos.push({
            id: gastoId,
            periodoId: programacion.periodoId,
            frecuencia: programacion.frecuencia,
            categoria: categoria.nombre,
            tipo: categoria.tipo,
            fecha,
            fechaOcurrencia: fecha,
            fechaPago: null,
            estadoPago: "pendiente",
            valor: programacion.valor,
            nota: programacion.descripcion || `Programado: ${programacion.nombre}`,
            recurrenteId: programacion.id,
            fechaProgramada: fecha
          });
          ocurrencias.push({ fecha, gastoId, omitida: false });
          creados += 1;
          changed = true;
        } else {
          ocurrencias.push({ fecha, gastoId: null, omitida: true });
          changed = true;
        }
        fechasProcesadas.add(fecha);
      }
      continue;
    }

    const fechasProcesadas = new Set(ocurrencias.map((ocurrencia) => ocurrencia.fecha));
    const ultimaFechaProcesada = [...fechasProcesadas].sort().at(-1);
    let fecha = ultimaFechaProcesada
      ? siguienteFecha(programacion, ultimaFechaProcesada)
      : programacion.fechaInicio;
    let visitas = 0;

    while (
      fecha &&
      fecha <= fechaHoy &&
      (!programacion.fechaFin || fecha <= programacion.fechaFin)
    ) {
      if (++visitas > MAX_CATCH_UP_OCCURRENCES) break;

      if (!fechasProcesadas.has(fecha)) {
        if (programacion.estado === "activa") {
          const categoria = (estado.categoriasGastos || []).find(
            (elemento) => elemento.nombre === programacion.categoria
          );
          if (!categoria) {
            throw new Error(`No existe la categoría de la programación ${programacion.nombre}.`);
          }
          const gastoId = `gasto_programado_${randomUUID()}`;
          estado.otrosGastos.push({
            id: gastoId,
            frecuencia: categoria.frecuencia,
            categoria: categoria.nombre,
            tipo: categoria.tipo,
            fecha,
            fechaOcurrencia: fecha,
            fechaPago: null,
            estadoPago: "pendiente",
            valor: programacion.valor,
            nota: programacion.descripcion || `Programado: ${programacion.nombre}`,
            recurrenteId: programacion.id,
            fechaProgramada: fecha
          });
          ocurrencias.push({ fecha, gastoId, omitida: false });
          creados += 1;
          changed = true;
        } else {
          ocurrencias.push({ fecha, gastoId: null, omitida: true });
          changed = true;
        }
        fechasProcesadas.add(fecha);
      }

      fecha = siguienteFecha(programacion, fecha);
    }
  }
  return { changed, createdCount: creados };
}

/**
 * Crea un procesador serializado por usuario que materializa gastos recurrentes en PostgreSQL con reintentos ante conflictos `409`.
 * @param {Object} db Adaptador PostgreSQL.
 * @param {{fechaHoy?: Function}} [opciones] Proveedor opcional de fecha actual para pruebas.
 * @returns {Function} Función asíncrona `(userId?: number|null) => Promise<Object>` que retorna la instantánea actualizada.
 */
export function crearProcesadorGastosRecurrentes(db, { fechaHoy = obtenerHoyISO } = {}) {
  const enCursoPorUsuario = new Map();

  async function procesarUnaVez(userId) {
    const baseDatosUsuario = userId === null ? db : db.forUser(userId);
    for (let intento = 0; intento < 3; intento += 1) {
      const instantanea = await baseDatosUsuario.readState();
      const resultado = materializarGastosRecurrentes(instantanea.state, fechaHoy());
      if (!resultado.changed) return instantanea;
      try {
        await baseDatosUsuario.writeState(instantanea.state, { expectedRevision: instantanea.revision });
        return await baseDatosUsuario.readState();
      } catch (error) {
        if (error.statusCode !== 409 || intento === 2) throw error;
      }
    }
    throw new Error("No se pudieron guardar los gastos recurrentes después de varios conflictos.");
  }

  return async function procesarGastosRecurrentes(userId = null) {
    const clave = userId ?? "predeterminado";
    const procesoAnterior = enCursoPorUsuario.get(clave) || Promise.resolve();
    const proceso = procesoAnterior.then(() => procesarUnaVez(userId));
    const cola = proceso.then(() => undefined, () => undefined);
    enCursoPorUsuario.set(clave, cola);
    try {
      return await proceso;
    } finally {
      if (enCursoPorUsuario.get(clave) === cola) enCursoPorUsuario.delete(clave);
    }
  };
}

/**
 * Ejecuta el procesamiento de gastos recurrentes para todos los usuarios activos registrados (o el esquema base si no hay usuarios).
 * @param {Object} db Adaptador PostgreSQL.
 * @param {Function} procesarGastosRecurrentes Procesador por usuario retornado por `crearProcesadorGastosRecurrentes`.
 * @returns {Promise<number>} Cantidad de espacios de usuario procesados.
 */
export async function procesarGastosRecurrentesTodos(db, procesarGastosRecurrentes) {
  const usuarios = await db.listGoogleUsers();
  if (usuarios.length === 0) {
    await procesarGastosRecurrentes();
    return 1;
  }
  let procesados = 0;
  for (const usuario of usuarios) {
    if (usuario.status === "activo") {
      await procesarGastosRecurrentes(usuario.id);
      procesados += 1;
    }
  }
  return procesados;
}
