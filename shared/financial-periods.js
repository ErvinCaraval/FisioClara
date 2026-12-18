function movimientoPerteneceAlPeriodo(movimiento, periodo, fecha) {
  if (movimiento.periodoId) return movimiento.periodoId === periodo.id;
  return Boolean(fecha && fecha >= periodo.inicio && fecha <= periodo.fin);
}

/**
 * Determina si ell período contiene al menos un cobro, gasto o aporte asociado.
 * @param {object} estado Estado financiero normalizado de la aplicación.
 * @param {{id: string, inicio: string, fin: string}} periodo Rango inclusivo evaluado.
 * @returns {boolean} `true` si hay un movimiento asociado al período.
 */
export function periodoTieneMovimientosFinancieros(estado, periodo) {
  const tieneCobros = (estado.cobros || []).some((cobro) =>
    movimientoPerteneceAlPeriodo(cobro, periodo, cobro.fecha)
  );
  const tieneGastos = (estado.otrosGastos || []).some((gasto) => {
    const fecha = gasto.estadoPago === "pendiente"
      ? gasto.fechaOcurrencia || gasto.fecha
      : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
    return movimientoPerteneceAlPeriodo(gasto, periodo, fecha);
  });
  const tieneAportes = (estado.apartados || []).some((apartado) =>
    (apartado.entregas || []).some((entrega) =>
      movimientoPerteneceAlPeriodo(entrega, periodo, entrega.fecha)
    )
  );
  return tieneCobros || tieneGastos || tieneAportes;
}

export { movimientoPerteneceAlPeriodo };
