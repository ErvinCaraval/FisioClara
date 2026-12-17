import { GASTO_FREQUENCIES, GASTO_TYPES } from "../config/constants.js";

/**
 * Resuelve la frecuencia mostrada para un gasto tomando su propiedad explícita o la de su categoría.
 * @param {object} estado Estado de la aplicación.
 * @param {object} gasto Registro del gasto.
 * @returns {string} Frecuencia resuelta (`Diario`, `Semanal`, ..., o `Ocasional`).
 */
export function obtenerGastoFrecuencia(estado, gasto) {
  const guardadoFrecuencia = GASTO_FREQUENCIES.includes(gasto.frecuencia)
    ? gasto.frecuencia
    : null;
  const categoriaFrecuencia = estado.categoriasGastos?.find(
    (categoria) => categoria.nombre === gasto.categoria
  )?.frecuencia;
  const frecuencia = guardadoFrecuencia || categoriaFrecuencia;
  return GASTO_FREQUENCIES.includes(frecuencia) ? frecuencia : "Ocasional";
}

/**
 * Resuelve la clasificación del gasto (`Fijo`, `Variable`, etc.) desde el registro o su categoría.
 * @param {object} estado Estado de la aplicación.
 * @param {object} gasto Registro del gasto.
 * @returns {string} Tipo de gasto o `"Sin clasificar"`.
 */
export function obtenerGastoTipo(estado, gasto) {
  const guardadoTipo = GASTO_TYPES.includes(gasto.tipo) ? gasto.tipo : null;
  const categoriaTipo = estado.categoriasGastos?.find(
    (categoria) => categoria.nombre === gasto.categoria
  )?.tipo;
  const tipo = guardadoTipo || categoriaTipo;
  return GASTO_TYPES.includes(tipo) ? tipo : "Sin clasificar";
}
