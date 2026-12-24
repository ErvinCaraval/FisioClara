function movimientoPerteneceAlPeriodo(movimiento, periodo, fecha) {
  if (movimiento.periodoId) return movimiento.periodoId === periodo.id;
  return Boolean(fecha && fecha >= periodo.inicio && fecha <= periodo.fin);
}

/**
 * Encuentra un período cerrado que comparte al menos un día con el rango indicado.
 * @param {Array<object>} periodos Períodos financieros existentes.
 * @param {{id: string, inicio: string, fin: string}} rango Rango inclusivo evaluado.
 * @returns {object|null} Período superpuesto o `null`.
 */
export function buscarPeriodoCerradoSuperpuesto(periodos, rango) {
  return (periodos || []).find((periodo) =>
    periodo.estado === "cerrado" &&
    periodo.id !== rango.id &&
    periodo.inicio <= rango.fin &&
    periodo.fin >= rango.inicio
  ) || null;
}

export function obtenerCitasEnPeriodosCerrados(citas, periodos) {
  const cerrados = (periodos || []).filter((periodo) => periodo.estado === "cerrado");
  return (citas || []).flatMap((cita) => {
    const periodo = cerrados.find(
      (elemento) => cita.fecha >= elemento.inicio && cita.fecha <= elemento.fin
    );
    return periodo ? [{ cita, periodo }] : [];
  });
}

/**
 * Determina si el período contiene al menos un ingreso o gasto asociado.
 * @param {object} estado Estado financiero normalizado de la aplicación.
 * @param {{id: string, inicio: string, fin: string}} periodo Rango inclusivo evaluado.
 * @returns {boolean} `true` si hay ingresos o gastos asociados.
 */
export function periodoTieneIngresosOGastos(estado, periodo) {
  const tieneCobros = (estado.cobros || []).some((cobro) =>
    movimientoPerteneceAlPeriodo(cobro, periodo, cobro.fecha)
  );
  const tieneGastos = (estado.otrosGastos || []).some((gasto) => {
    const fecha = gasto.estadoPago === "pendiente"
      ? gasto.fechaOcurrencia || gasto.fecha
      : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
    return movimientoPerteneceAlPeriodo(gasto, periodo, fecha);
  });
  return tieneCobros || tieneGastos;
}

/**
 * Determina si el período contiene al menos un cobro, gasto o aporte asociado.
 * @param {object} estado Estado financiero normalizado de la aplicación.
 * @param {{id: string, inicio: string, fin: string}} periodo Rango inclusivo evaluado.
 * @returns {boolean} `true` si hay un movimiento asociado al período.
 */
export function periodoTieneMovimientosFinancieros(estado, periodo) {
  const tieneAportes = (estado.apartados || []).some((apartado) =>
    (apartado.entregas || []).some((entrega) =>
      movimientoPerteneceAlPeriodo(entrega, periodo, entrega.fecha)
    )
  );
  return periodoTieneIngresosOGastos(estado, periodo) || tieneAportes;
}

export { movimientoPerteneceAlPeriodo };
