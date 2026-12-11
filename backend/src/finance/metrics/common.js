import { enRango } from "../calendar.js";

export function obtenerGastoFrecuencia(estado, gasto) {
  const guardadoFrecuencia = ["Diario", "Semanal", "Quincenal", "Mensual", "Trimestral", "Semestral", "Anual", "Ocasional"].includes(gasto.frecuencia)
    ? gasto.frecuencia
    : null;
  const categoriaFrecuencia = (estado.categoriasGastos || []).find(
    (categoria) => categoria.nombre === gasto.categoria
  )?.frecuencia;
  return guardadoFrecuencia || categoriaFrecuencia || "Ocasional";
}

export function obtenerGastoFecha(gasto, fechaCriterio) {
  if ((gasto.estadoPago || "pagado") !== "pagado") return null;
  return fechaCriterio === "ocurrencia"
    ? gasto.fechaOcurrencia || gasto.fecha
    : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
}

export function obtenerGastoMetricasEnRango(estado, inicioISO, finISO, fechaCriterio) {
  return (estado.otrosGastos || []).filter((gasto) => {
    const fecha = obtenerGastoFecha(gasto, fechaCriterio);
    return fecha && enRango(fecha, inicioISO, finISO);
  });
}
