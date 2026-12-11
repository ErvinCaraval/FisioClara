import { agregarDiasISO, agregarMesesClamped, fechaEnMes, primeroRecurrenteOcurrencia, siguienteRecurrenteOcurrencia } from "./calendar.js";

export function generarServidorRecurrenteObligaciones(estado, inicioISO, finISO) {
  const obligaciones = [];
  for (const configuracion of estado.gastosRecurrentes || []) {
    const historial = (Array.isArray(configuracion.historial) ? configuracion.historial : [])
      .filter((entrada) => entrada.fechaEfectiva)
      .sort((a, b) => a.fechaEfectiva.localeCompare(b.fechaEfectiva));
    const versions = historial.map((entrada, indice) => ({
      start: entrada.fechaInicioAnterior || (indice === 0 ? configuracion.fechaInicio : historial[indice - 1].fechaEfectiva),
      end: agregarDiasISO(entrada.fechaEfectiva, -1),
      nombre: entrada.nombreAnterior || configuracion.nombre || configuracion.categoria,
      categoria: entrada.categoriaAnterior || configuracion.categoria,
      descripcion: entrada.descripcionAnterior ?? configuracion.descripcion ?? "",
      primeraOcurrencia: entrada.primeraOcurrenciaAnterior || entrada.fechaInicioAnterior || configuracion.fechaInicio,
      frecuencia: entrada.frecuenciaAnterior || configuracion.frecuencia,
      valor: entrada.valorAnterior ?? configuracion.valor,
      diaVencimiento: entrada.diaVencimientoAnterior ?? configuracion.diaVencimiento,
      tipoImporte: entrada.tipoImporteAnterior || configuracion.tipoImporte || "fijo",
      estado: entrada.estadoAnterior || "activa",
      fechaFin: entrada.fechaFinAnterior || null
    }));
    versions.push({
      start: historial.at(-1)?.fechaEfectiva || configuracion.fechaInicio,
      end: null,
      nombre: configuracion.nombre || configuracion.categoria,
      categoria: configuracion.categoria,
      descripcion: configuracion.descripcion || "",
      primeraOcurrencia: configuracion.primeraOcurrencia || configuracion.fechaInicio,
      frecuencia: configuracion.frecuencia,
      valor: configuracion.valor,
      diaVencimiento: configuracion.diaVencimiento,
      tipoImporte: configuracion.tipoImporte || "fijo",
      estado: configuracion.estado || "activa",
      fechaFin: configuracion.fechaFin || null
    });

    for (const version of versions) {
      if (version.estado !== "activa" || !version.start || version.start > finISO) continue;
      const versionFin = version.fechaFin && version.end
        ? (version.fechaFin < version.end ? version.fechaFin : version.end)
        : version.fechaFin || version.end;
      if (versionFin && versionFin < inicioISO) continue;
      const vencimientoDia = Number(version.diaVencimiento);
      const ocurrenciaAncla = version.primeraOcurrencia || version.start;
      let ocurrencia = primeroRecurrenteOcurrencia(
        version.frecuencia,
        ocurrenciaAncla,
        Number.isInteger(vencimientoDia) && vencimientoDia >= 1 && vencimientoDia <= 31 ? vencimientoDia : null
      );
      let proteger = 0;
      while (ocurrencia < version.start && proteger++ < 3660) {
        const siguiente = siguienteRecurrenteOcurrencia(version.frecuencia, ocurrencia, ocurrenciaAncla, vencimientoDia);
        if (!siguiente || siguiente <= ocurrencia) break;
        ocurrencia = siguiente;
      }
      while (ocurrencia <= finISO && proteger++ < 3660) {
        if (ocurrencia >= inicioISO && (!versionFin || ocurrencia <= versionFin)) {
          const obligacionIdentificador = `obg_${configuracion.id}_${ocurrencia}`;
          const realPagos = (estado.otrosGastos || []).filter(
            (gasto) =>
              gasto.obligacionId === obligacionIdentificador &&
              (gasto.estadoPago || "pagado") === "pagado"
          );
          const pagadoMonto = realPagos.reduce((suma, gasto) => suma + Math.round(Number(gasto.valor) || 0), 0);
          const programadoMonto = Math.round(Number(version.valor) || 0);
          obligaciones.push({
            id: obligacionIdentificador,
            configId: configuracion.id,
            nombre: version.nombre,
            categoria: version.categoria,
            descripcion: version.descripcion,
            frecuencia: version.frecuencia,
            fechaOcurrencia: ocurrencia,
            fechaVencimiento: ocurrencia,
            montoProgramado: programadoMonto,
            tipoImporte: version.tipoImporte,
            montoReal: pagadoMonto,
            saldoPendiente: Math.max(0, programadoMonto - pagadoMonto),
            estado: pagadoMonto >= programadoMonto ? "pagada" : pagadoMonto > 0 ? "parcial" : "pendiente"
          });
        }
        const siguiente = siguienteRecurrenteOcurrencia(version.frecuencia, ocurrencia, version.start, vencimientoDia);
        if (!siguiente || siguiente <= ocurrencia) break;
        ocurrencia = siguiente;
      }
    }
  }
  return obligaciones.sort((a, b) => a.fechaOcurrencia.localeCompare(b.fechaOcurrencia));
}
