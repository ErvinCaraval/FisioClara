const ESTADOS_PENDIENTES = new Set(["programada", "confirmada"]);

export function obtenerCitasPendientesEnPeriodos(citas, periodosSeleccionados, periodosConservados = []) {
  return (citas || []).filter((cita) =>
    ESTADOS_PENDIENTES.has(cita.estado) &&
    periodosSeleccionados.some((periodo) => cita.fecha >= periodo.inicio && cita.fecha <= periodo.fin) &&
    !periodosConservados.some((periodo) => cita.fecha >= periodo.inicio && cita.fecha <= periodo.fin)
  );
}

export function eliminarCitasPendientesDePeriodos(estado, periodosSeleccionados) {
  const idsPeriodo = new Set(periodosSeleccionados.map((periodo) => periodo.id));
  const periodosConservados = (estado.periodosFinancieros || []).filter(
    (periodo) => periodo.estado === "cerrado" && !idsPeriodo.has(periodo.id)
  );
  const citasEliminadas = obtenerCitasPendientesEnPeriodos(
    estado.citas,
    periodosSeleccionados,
    periodosConservados
  );
  const idsCitaEliminados = new Set(citasEliminadas.map((cita) => cita.id));
  const seriesAjustadas = new Set(citasEliminadas.map((cita) => cita.serieId).filter(Boolean));

  estado.citas = (estado.citas || []).filter((cita) => !idsCitaEliminados.has(cita.id));

  for (const serieId of seriesAjustadas) {
    const miembros = estado.citas.filter((cita) => cita.serieId === serieId);
    if (miembros.length < 2) {
      miembros.forEach((cita) => delete cita.serieId);
      estado.seriesCitas = (estado.seriesCitas || []).filter((serie) => serie.id !== serieId);
      continue;
    }

    miembros.sort((primera, segunda) => primera.fecha.localeCompare(segunda.fecha));
    const serie = (estado.seriesCitas || []).find((elemento) => elemento.id === serieId);
    if (!serie) continue;
    serie.fechaInicio = miembros[0].fecha;
    if (serie.fin?.tipo === "cantidad") serie.fin.cantidad = miembros.length;
  }

  return [...idsCitaEliminados];
}
