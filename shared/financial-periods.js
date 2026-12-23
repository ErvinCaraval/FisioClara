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

/**
 * Elimina todas las citas dentro de períodos cerrados y reconcilia sus series.
 * @param {object} estado Estado mutable de la aplicación.
 * @param {Array<object>} periodosCerrados Períodos cerrados cuyos rangos deben quedar sin citas.
 * @returns {Array<string>} Identificadores de las citas eliminadas.
 */
export function eliminarCitasDePeriodosCerrados(estado, periodosCerrados) {
  const periodos = (periodosCerrados || []).filter((periodo) => periodo.estado === "cerrado");
  const citasEliminadas = (estado.citas || []).filter((cita) =>
    periodos.some((periodo) => cita.fecha >= periodo.inicio && cita.fecha <= periodo.fin)
  );
  const idsEliminados = new Set(citasEliminadas.map((cita) => cita.id));
  estado.citas = (estado.citas || []).filter((cita) => !idsEliminados.has(cita.id));

  const seriesPorId = new Map((estado.seriesCitas || []).map((serie) => [serie.id, serie]));
  const miembrosPorSerie = new Map();
  for (const cita of estado.citas || []) {
    if (!cita.serieId) continue;
    if (!seriesPorId.has(cita.serieId)) {
      delete cita.serieId;
      continue;
    }
    const miembros = miembrosPorSerie.get(cita.serieId) || [];
    miembros.push(cita);
    miembrosPorSerie.set(cita.serieId, miembros);
  }

  estado.seriesCitas = (estado.seriesCitas || []).filter((serie) => {
    const miembros = miembrosPorSerie.get(serie.id) || [];
    if (miembros.length < 2) {
      miembros.forEach((cita) => delete cita.serieId);
      return false;
    }
    miembros.sort((primera, segunda) => primera.fecha.localeCompare(segunda.fecha));
    serie.fechaInicio = miembros[0].fecha;
    if (serie.fin?.tipo === "cantidad") serie.fin.cantidad = miembros.length;
    else if (serie.fin?.tipo === "fecha") serie.fin.fecha = miembros[miembros.length - 1].fecha;
    return true;
  });

  return [...idsEliminados];
}

export { movimientoPerteneceAlPeriodo };
