import {
  verificar,
  verificarSoloKeys,
  verificarTexto,
  verificarImporte,
  esValidoISOFecha
} from "./primitives.js";
import { evaluarFormulaGasto } from "../finance/expense-formula.js";
import {
  frecuenciaGastoPermitida,
  generarFechasGastoEnRango
} from "../../../shared/expense-scheduling.js";

const FRECUENCIAS_GASTO = new Set([
  "Diario", "Semanal", "Quincenal", "Mensual", "Trimestral",
  "Semestral", "Anual", "Ocasional"
]);
const TIPOS_GASTO = new Set(["Trabajo", "Personal", "Sin clasificar"]);

/**
 * Valida categorías, programaciones recurrentes, gastos registrados e instantáneas de fórmula.
 * @param {Object} payload Estado completo a validar.
 * @returns {void}
 * @throws {Error} Error HTTP `400` si existen inconsistencias en categorías, montos o fórmulas.
 */
export function validarGastos(payload) {
  const categoriasPorNombre = new Set();
  const nombreCategoriaPorClave = new Map();
  for (const categoria of payload.categoriasGastos) {
    verificarTexto(categoria.id, "El id de la categoría de gasto", { requerido: true });
    verificarTexto(categoria.nombre, "El nombre de la categoría de gasto", { requerido: true });
    verificar(/\p{L}/u.test(categoria.nombre), "El nombre de la categoría de gasto debe incluir letras.");
    verificar(FRECUENCIAS_GASTO.has(categoria.frecuencia), `Frecuencia inválida en categoría "${categoria.nombre}".`);
    verificar(TIPOS_GASTO.has(categoria.tipo), `Tipo inválido en categoría "${categoria.nombre}".`);
    const clave = categoria.nombre.normalize("NFKC").trim().toLocaleLowerCase("es");
    verificar(!categoriasPorNombre.has(clave), `Hay categorías de gasto con el mismo nombre: ${categoria.nombre}.`);
    categoriasPorNombre.add(clave);
    nombreCategoriaPorClave.set(clave, categoria.nombre);
  }

  const gastosRecurrentesPorId = new Map();
  for (const gasto of payload.gastosRecurrentes) {
    verificarSoloKeys(
      gasto,
      new Set([
        "id", "nombre", "descripcion", "categoria", "frecuencia", "intervalo", "valor",
        "tipoImporte", "fechaInicio", "fechaFin", "periodoId", "estado", "ocurrencias"
      ]),
      "gastos programados"
    );
    verificarTexto(gasto.id, "El id del gasto programado", { requerido: true });
    verificarTexto(gasto.nombre, `El nombre del gasto programado ${gasto.id}`, { requerido: true });
    verificar(/\p{L}/u.test(gasto.nombre), `El nombre del gasto programado ${gasto.id} debe incluir letras.`);
    verificarTexto(gasto.descripcion, `La descripción del gasto programado ${gasto.id}`);
    verificarTexto(gasto.categoria, `La categoría del gasto programado ${gasto.id}`, { requerido: true });
    const categoriaNormalizada = gasto.categoria.normalize("NFKC").trim().toLocaleLowerCase("es");
    verificar(
      categoriasPorNombre.has(categoriaNormalizada),
      `La categoría del gasto programado ${gasto.id} no existe.`
    );
    verificar(
      gasto.categoria === nombreCategoriaPorClave.get(categoriaNormalizada),
      `La categoría del gasto programado ${gasto.id} debe coincidir exactamente con su categoría registrada.`
    );
    verificar(
      ["Diario", "Semanal", "Quincenal", "Mensual", "Trimestral", "Semestral", "Anual"].includes(gasto.frecuencia),
      `Frecuencia inválida en gasto programado ${gasto.id}.`
    );
    verificar(Number.isInteger(gasto.intervalo) && gasto.intervalo >= 1 && gasto.intervalo <= 365,
      `El intervalo del gasto programado ${gasto.id} debe estar entre 1 y 365.`);
    verificarImporte(gasto.valor, `El valor programado ${gasto.id}`, { minimo: 1 });
    verificar(["fijo", "variable"].includes(gasto.tipoImporte), `Tipo de importe inválido en gasto programado ${gasto.id}.`);
    verificar(esValidoISOFecha(gasto.fechaInicio), `Fecha inicial inválida en gasto programado ${gasto.id}.`);
    verificar(
      gasto.fechaFin === null || esValidoISOFecha(gasto.fechaFin),
      `Fecha final inválida en gasto programado ${gasto.id}.`
    );
    verificar(
      gasto.fechaFin === null || gasto.fechaFin >= gasto.fechaInicio,
      `La fecha final del gasto programado ${gasto.id} no puede ser anterior a la inicial.`
    );
    verificar(["activa", "suspendida", "finalizada"].includes(gasto.estado), `Estado inválido en gasto programado ${gasto.id}.`);
    let fechasProgramadas = null;
    if (gasto.periodoId !== undefined && gasto.periodoId !== null) {
      verificarTexto(gasto.periodoId, `El período del gasto programado ${gasto.id}`, { requerido: true });
      const periodo = (payload.periodosFinancieros || []).find((elemento) => elemento.id === gasto.periodoId);
      verificar(periodo, `El gasto programado ${gasto.id} referencia un período inexistente.`);
      verificar(
        periodo.estado === "abierto" || gasto.estado === "finalizada",
        `El gasto programado ${gasto.id} no puede permanecer activo en un período cerrado.`
      );
      verificar(
        gasto.fechaFin !== null,
        `El gasto programado ${gasto.id} debe tener una fecha final dentro de su período.`
      );
      verificar(
        gasto.fechaInicio >= periodo.inicio && gasto.fechaFin <= periodo.fin,
        `Las fechas del gasto programado ${gasto.id} deben estar dentro de su período principal.`
      );
      verificar(
        frecuenciaGastoPermitida(gasto.frecuencia, periodo.opcion),
        `La frecuencia del gasto programado ${gasto.id} excede la duración del período principal.`
      );
      const fechas = generarFechasGastoEnRango({
        inicio: gasto.fechaInicio,
        fin: gasto.fechaFin,
        frecuencia: gasto.frecuencia,
        intervalo: gasto.intervalo,
        maxOcurrencias: 366
      });
      verificar(fechas, `El rango del gasto programado ${gasto.id} no es válido.`);
      fechasProgramadas = new Set(fechas || []);
    }
    verificar(Array.isArray(gasto.ocurrencias), `Las ocurrencias de ${gasto.id} deben ser una lista.`);
    const fechasOcurrencia = new Set();
    for (const ocurrencia of gasto.ocurrencias) {
      verificarSoloKeys(ocurrencia, new Set(["fecha", "gastoId", "omitida"]), `ocurrencias de ${gasto.id}`);
      verificar(esValidoISOFecha(ocurrencia.fecha), `Fecha de ocurrencia inválida en gasto programado ${gasto.id}.`);
      verificar(!fechasOcurrencia.has(ocurrencia.fecha), `Ocurrencia duplicada en gasto programado ${gasto.id}.`);
      fechasOcurrencia.add(ocurrencia.fecha);
      verificar(typeof ocurrencia.omitida === "boolean", `Indicador de omisión inválido en gasto programado ${gasto.id}.`);
      verificar(
        (ocurrencia.omitida && (ocurrencia.gastoId === null || ocurrencia.gastoId === undefined)) ||
          (!ocurrencia.omitida && typeof ocurrencia.gastoId === "string" && ocurrencia.gastoId.trim().length > 0),
        `La ocurrencia ${ocurrencia.fecha} de ${gasto.id} debe estar vinculada a un gasto o marcada como omitida.`
      );
      if (fechasProgramadas) {
        verificar(
          fechasProgramadas.has(ocurrencia.fecha),
          `La ocurrencia ${ocurrencia.fecha} no corresponde a la frecuencia del gasto programado ${gasto.id}.`
        );
      }
    }
    gastosRecurrentesPorId.set(gasto.id, gasto);
  }

  const gastosPorId = new Map(payload.otrosGastos.map((gasto) => [gasto.id, gasto]));
  for (const gasto of payload.otrosGastos) {
    verificarSoloKeys(
      gasto,
      new Set([
        "id", "frecuencia", "categoria", "tipo", "fecha", "fechaOcurrencia",
        "fechaPago", "estadoPago", "valor", "nota", "recurrenteId", "fechaProgramada", "periodoId",
        "calculoFormula"
      ]),
      "gastos registrados"
    );
    if (gasto.id !== undefined) verificarTexto(gasto.id, "El id del gasto", { requerido: true });
    if (gasto.periodoId !== undefined && gasto.periodoId !== null) {
      verificarTexto(gasto.periodoId, `El período del gasto ${gasto.id || ""}`, { requerido: true });
    }
    if (gasto.categoria !== undefined) verificarTexto(gasto.categoria, "La categoría del gasto", { requerido: true });
    if (gasto.frecuencia !== undefined) {
      verificar(FRECUENCIAS_GASTO.has(gasto.frecuencia), `Frecuencia inválida en gasto ${gasto.id || ""}.`);
    }
    if (gasto.tipo !== undefined) verificar(TIPOS_GASTO.has(gasto.tipo), `Tipo inválido en gasto ${gasto.id || ""}.`);
    verificar(esValidoISOFecha(gasto.fecha), "Fecha inválida en gasto registrado.");
    if (gasto.fechaOcurrencia !== undefined) {
      verificar(esValidoISOFecha(gasto.fechaOcurrencia), "Fecha de ocurrencia inválida en gasto registrado.");
      verificar(
        gasto.fechaOcurrencia === gasto.fecha,
        `La fecha del gasto ${gasto.id || ""} debe coincidir con su fecha de ocurrencia.`
      );
    }
    if (gasto.periodoId !== undefined && gasto.periodoId !== null) {
      const periodo = (payload.periodosFinancieros || []).find(
        (elemento) => elemento.id === gasto.periodoId
      );
      verificar(periodo, `El gasto ${gasto.id || ""} referencia un período inexistente.`);
      verificar(
        (gasto.fechaOcurrencia || gasto.fecha) >= periodo.inicio &&
          (gasto.fechaOcurrencia || gasto.fecha) <= periodo.fin,
        `La fecha del gasto ${gasto.id || ""} debe estar dentro de su período financiero.`
      );
      if (gasto.frecuencia && gasto.frecuencia !== "Ocasional" && periodo) {
        verificar(
          frecuenciaGastoPermitida(gasto.frecuencia, periodo.opcion),
          `La frecuencia del gasto ${gasto.id || ""} excede la duración del período principal.`
        );
      }
    }
    verificarImporte(gasto.valor, "El valor del gasto", { minimo: 1 });
    if (gasto.calculoFormula !== undefined) {
      verificarSoloKeys(
        gasto.calculoFormula,
        new Set(["version", "expression", "variables"]),
        `fórmula del gasto ${gasto.id || ""}`
      );
      verificar(
        gasto.calculoFormula.version === 1,
        `La versión de la fórmula del gasto ${gasto.id || ""} no es compatible.`
      );
      let valorCalculado = null;
      try {
        valorCalculado = evaluarFormulaGasto(
          gasto.calculoFormula.expression,
          gasto.calculoFormula.variables
        );
      } catch (error) {
        verificar(false, `La fórmula del gasto ${gasto.id || ""} no es válida: ${error.message}`);
      }
      verificar(
        valorCalculado === gasto.valor,
        `El valor del gasto ${gasto.id || ""} no coincide con su fórmula.`
      );
    }
    if (gasto.nota !== undefined) verificarTexto(gasto.nota, `Nota del gasto ${gasto.id || ""}`);
    if (gasto.recurrenteId !== undefined || gasto.fechaProgramada !== undefined) {
      verificar(
        typeof gasto.recurrenteId === "string" && gasto.recurrenteId.trim().length > 0 &&
          esValidoISOFecha(gasto.fechaProgramada),
        `El vínculo de recurrencia del gasto ${gasto.id || ""} está incompleto.`
      );
      const recurrente = gastosRecurrentesPorId.get(gasto.recurrenteId);
      verificar(recurrente, `El gasto ${gasto.id || ""} referencia una programación inexistente.`);
      if (recurrente?.periodoId) {
        verificar(
          gasto.periodoId === recurrente.periodoId,
          `El gasto ${gasto.id || ""} debe conservar el período de su programación.`
        );
        verificar(
          gasto.fechaProgramada >= recurrente.fechaInicio &&
            gasto.fechaProgramada <= recurrente.fechaFin,
          `La ocurrencia del gasto ${gasto.id || ""} está fuera del período de su programación.`
        );
      }
      verificar(
        recurrente.ocurrencias.some((ocurrencia) =>
          ocurrencia.fecha === gasto.fechaProgramada && ocurrencia.gastoId === gasto.id && !ocurrencia.omitida
        ),
        `El gasto ${gasto.id || ""} no coincide con una ocurrencia registrada de su programación.`
      );
    }
    if (gasto.fechaPago !== undefined && gasto.fechaPago !== null && gasto.fechaPago !== "") {
      verificar(esValidoISOFecha(gasto.fechaPago), "Fecha de pago inválida en gasto registrado.");
    }
    if (gasto.estadoPago !== undefined) {
      verificar(["pagado", "pendiente"].includes(gasto.estadoPago), "Estado de pago inválido en gasto registrado.");
      if (gasto.estadoPago === "pagado") {
        verificar(
          esValidoISOFecha(gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha),
          "Todo gasto pagado debe tener una fecha de pago válida."
        );
      } else {
        verificar(
          gasto.fechaPago === undefined || gasto.fechaPago === null || gasto.fechaPago === "",
          "Un gasto pendiente no puede incluir fecha de pago."
        );
      }
    }

    for (const recurrente of payload.gastosRecurrentes) {
      for (const ocurrencia of recurrente.ocurrencias) {
        if (ocurrencia.omitida) continue;
        const gasto = gastosPorId.get(ocurrencia.gastoId);
        verificar(
          gasto && gasto.recurrenteId === recurrente.id && gasto.fechaProgramada === ocurrencia.fecha,
          `La ocurrencia ${ocurrencia.fecha} de ${recurrente.id} debe corresponder a un gasto registrado.`
        );
      }
    }
  }
}
