import { GASTO_FREQUENCIES, GASTO_TYPES } from "../config/constants.js";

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

export function obtenerGastoTipo(estado, gasto) {
  const guardadoTipo = GASTO_TYPES.includes(gasto.tipo) ? gasto.tipo : null;
  const categoriaTipo = estado.categoriasGastos?.find(
    (categoria) => categoria.nombre === gasto.categoria
  )?.tipo;
  const tipo = guardadoTipo || categoriaTipo;
  return GASTO_TYPES.includes(tipo) ? tipo : "Sin clasificar";
}
