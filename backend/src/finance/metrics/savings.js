import { movimientoPerteneceAlRango } from "./common.js";

/**
 * Calcula metas esperadas, entregas reales y saldo restante por regla de ahorro (excluyendo diezmo).
 * @param {Object} estado Estado del usuario.
 * @param {string} inicioISO Inicio inclusivo `YYYY-MM-DD`.
 * @param {string} finISO Fin inclusivo `YYYY-MM-DD`.
 * @param {number} saldoEstimado Ganancia neta estimada después del diezmo.
 * @param {number} gananciaAntesDiezmo Ganancia antes de aplicar diezmo.
 * @param {number} ingresos Ingresos netos del período.
 * @param {string|null} [periodoId] ID del período consultado si existe.
 * @returns {{apartadosDetalle: Array<Object>, apartadosTotal: number, apartadosPendientes: number, saldoTrasApartados: number}}
 */
export function calcularAhorrosMetricas(
  estado,
  inicioISO,
  finISO,
  saldoEstimado,
  gananciaAntesDiezmo,
  ingresos,
  periodoId = null
) {
  const apartadosDetalle = (estado.apartados || [])
    .filter((elemento) => elemento.id !== "apa_diezmo" && (elemento.nombre || "").trim().toLocaleLowerCase() !== "diezmo")
    .map((elemento) => {
      const baseMonto = elemento.base === "d"
        ? Math.max(0, saldoEstimado)
        : elemento.base === "b" || elemento.base === "c"
          ? Math.max(0, gananciaAntesDiezmo)
          : ingresos;
      const debia = elemento.tipo === "porcentaje"
        ? Math.round((baseMonto * Number(elemento.valor || 0)) / 100)
        : Math.round(Number(elemento.valor || 0));
      const entregado = (elemento.entregas || [])
        .filter((entrega) =>
          movimientoPerteneceAlRango(entrega, entrega.fecha, inicioISO, finISO, periodoId)
        )
        .reduce((suma, entrega) => suma + Math.round(Number(entrega.monto) || 0), 0);
      return {
        id: elemento.id,
        nombre: elemento.nombre,
        tipo: elemento.tipo,
        valor: Number(elemento.valor || 0),
        base: elemento.base,
        destino: elemento.destino,
        frecuencia: elemento.frecuencia,
        estado: elemento.estado,
        baseMonto,
        debia,
        entregado,
        falta: Math.max(0, debia - entregado)
      };
    });
  const apartadosTotal = apartadosDetalle.reduce((suma, elemento) => suma + elemento.debia, 0);
  const apartadosPendientes = apartadosDetalle.reduce((suma, elemento) => suma + elemento.falta, 0);
  return {
    apartadosDetalle,
    apartadosTotal,
    apartadosPendientes,
    saldoTrasApartados: saldoEstimado - apartadosTotal
  };
}
