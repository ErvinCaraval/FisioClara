import { agregarDiasISO, PERIODO_FRECUENCIA_POR_OPCION } from "./calendar.js";
import { calcularServidorMetricas } from "./metrics.js";
import { calcularMontoDiezmo, primeroDiezmoIntervalo, obtenerDiezmoConfiguracion } from "./tithe-config.js";

/**
 * Genera deducciones definitivas de diezmo para períodos cerrados e intervalos vencidos aún sin conciliar.
 * @param {Object} estado Estado mutable del usuario.
 * @param {string} hoyISO Fecha actual `YYYY-MM-DD` en Bogotá.
 * @returns {{added: number, deductions: Array<Object>}} Cantidad agregada y lista actualizada de deducciones.
 */
export function conciliarDiezmoDeducciones(estado, hoyISO) {
  const diezmo = (estado.apartados || []).find(
    (a) => a.id === "apa_diezmo" || (a.nombre || "").trim().toLocaleLowerCase() === "diezmo"
  );
  if (!diezmo) return { added: 0, deductions: [] };
  const configurations = (Array.isArray(diezmo.configuraciones) ? diezmo.configuraciones : [])
    .filter((configuracion) => configuracion.fechaEfectiva)
    .sort((a, b) => a.fechaEfectiva.localeCompare(b.fechaEfectiva));
  let cursor = configurations[0]?.fechaEfectiva ||
    diezmo.primeraAplicacion ||
    diezmo.fechaInicio ||
    hoyISO;
  diezmo.deducciones = Array.isArray(diezmo.deducciones) ? diezmo.deducciones : [];
  const existenteIds = new Set(diezmo.deducciones.map((elemento) => elemento.id));
  let added = 0;
  let proteger = 0;
  const estadoPorFecha = {
    ...estado,
    cobros: (estado.cobros || []).map((pago) => {
      const pagoPorFecha = { ...pago };
      delete pagoPorFecha.periodoId;
      return pagoPorFecha;
    }),
    otrosGastos: (estado.otrosGastos || []).map((gasto) => {
      const gastoPorFecha = { ...gasto };
      delete gastoPorFecha.periodoId;
      return gastoPorFecha;
    })
  };

  function agregarDeduccion(inicio, fin, configuracion, frecuencia, opcionPeriodo) {
    if (inicio > fin) return;
    const identificador = `die_${diezmo.id}_${inicio}_${fin}`;
    if (existenteIds.has(identificador)) return;

    const periodoOpcion = opcionPeriodo ||
      Object.entries(PERIODO_FRECUENCIA_POR_OPCION)
        .find(([, opcionFrecuencia]) => opcionFrecuencia === frecuencia)?.[0] || "1m";
    const metricas = calcularServidorMetricas(estadoPorFecha, inicio, fin, periodoOpcion);
    const base = Math.max(0, metricas.gananciaAntesDiezmo);
    const configuracionTipo = configuracion.tipo || diezmo.tipo;
    const configuracionValor = configuracion.valor ?? diezmo.valor;
    const monto = calcularMontoDiezmo(base, configuracionTipo, configuracionValor);
    diezmo.deducciones.push({
      id: identificador,
      estado: "definitivo",
      frecuencia,
      inicio,
      fin,
      fechaCalculo: hoyISO,
      porcentaje: configuracionTipo === "porcentaje" ? Number(configuracionValor || 0) : null,
      tipo: configuracionTipo,
      valorConfigurado: Number(configuracionValor || 0),
      ingresos: metricas.ingresos,
      gastos: metricas.totalGastos,
      gananciaNeta: metricas.gananciaAntesDiezmo,
      monto,
      gananciaReal: metricas.gananciaAntesDiezmo - monto,
      configuracionId: configuracion.id || diezmo.id,
      movimientos: { cobrosCount: metricas.cobrosCount, gastosCount: metricas.gastosCount }
    });
    existenteIds.add(identificador);
    added += 1;
  }

  const periodosCerrados = (estado.periodosFinancieros || [])
    .filter((periodo) => periodo.estado === "cerrado")
    .map((periodo) => {
      const configuracion = obtenerDiezmoConfiguracion(diezmo, periodo.inicio);
      const frecuencia = configuracion.frecuencia || diezmo.frecuencia || "Mensual";
      const configuracionInicio = configuracion.primeraAplicacion ||
        configuracion.fechaInicio ||
        diezmo.primeraAplicacion ||
        diezmo.fechaInicio ||
        periodo.inicio;
      const inicio = [periodo.inicio, configuracionInicio].sort().at(-1);
      const fechaFin = configuracion.fechaFin || diezmo.fechaFin;
      const fin = fechaFin && fechaFin < periodo.fin ? fechaFin : periodo.fin;
      const opcionPeriodo = PERIODO_FRECUENCIA_POR_OPCION[periodo.opcion];
      const cambiosDurantePeriodo = configurations.some(
        (elemento) => elemento.fechaEfectiva > periodo.inicio && elemento.fechaEfectiva <= periodo.fin
      );
      if (
        !opcionPeriodo ||
        opcionPeriodo !== frecuencia ||
        (configuracion.estado && configuracion.estado !== "activa") ||
        cambiosDurantePeriodo ||
        inicio > fin ||
        (fechaFin && inicio > fechaFin)
      ) return null;
      return {
        inicio,
        fin,
        frecuencia,
        opcionPeriodo,
        configuracion,
        configuracionId: configuracion.id || diezmo.id,
        identificador: `die_${diezmo.id}_${inicio}_${fin}`
      };
    })
    .filter(Boolean);

  for (const periodo of periodosCerrados) {
    if (periodo.fin < hoyISO) continue;
    agregarDeduccion(
      periodo.inicio,
      periodo.fin,
      periodo.configuracion,
      periodo.frecuencia,
      periodo.opcionPeriodo
    );
  }

  const periodosConDeduccion = periodosCerrados.filter(
    (periodo) => existenteIds.has(periodo.identificador)
  );

  while (cursor < hoyISO && proteger++ < 3660) {
    const effectiveConfiguracion = obtenerDiezmoConfiguracion(diezmo, cursor);
    if (effectiveConfiguracion.estado && effectiveConfiguracion.estado !== "activa") {
      const siguienteConfiguracion = configurations.find((configuracion) => configuracion.fechaEfectiva > cursor);
      if (!siguienteConfiguracion) break;
      cursor = siguienteConfiguracion.fechaEfectiva;
      continue;
    }

    const fechaFin = effectiveConfiguracion.fechaFin || diezmo.fechaFin;
    if (fechaFin && cursor > fechaFin) {
      const siguienteConfiguracion = configurations.find((configuracion) => configuracion.fechaEfectiva > cursor);
      if (!siguienteConfiguracion) break;
      cursor = siguienteConfiguracion.fechaEfectiva;
      continue;
    }

    const frecuencia = effectiveConfiguracion.frecuencia || diezmo.frecuencia || "Mensual";
    const intervalo = primeroDiezmoIntervalo(frecuencia, cursor);
    const siguienteEffectiveFecha = configurations.find((configuracion) => configuracion.fechaEfectiva > cursor)?.fechaEfectiva;
    const versionFin = siguienteEffectiveFecha ? agregarDiasISO(siguienteEffectiveFecha, -1) : intervalo.end;
    const finConfiguracion = fechaFin && fechaFin < versionFin ? fechaFin : versionFin;
    const intervaloFin = finConfiguracion < intervalo.end ? finConfiguracion : intervalo.end;
    if (intervaloFin >= hoyISO) break;
    const configuradoInicio = effectiveConfiguracion.primeraAplicacion ||
      effectiveConfiguracion.fechaInicio ||
      diezmo.primeraAplicacion ||
      diezmo.fechaInicio ||
      cursor;
    const effectiveInicio = [intervalo.start, cursor, configuradoInicio].sort().at(-1);
    if (effectiveInicio <= intervaloFin) {
      let segmentos = [{ inicio: effectiveInicio, fin: intervaloFin }];
      for (const periodo of periodosConDeduccion) {
        if (
          periodo.frecuencia !== frecuencia ||
          periodo.configuracionId !== (effectiveConfiguracion.id || diezmo.id)
        ) continue;
        segmentos = segmentos.flatMap((segmento) => {
          if (periodo.inicio > segmento.fin || periodo.fin < segmento.inicio) return [segmento];
          const restantes = [];
          if (segmento.inicio < periodo.inicio) {
            restantes.push({
              inicio: segmento.inicio,
              fin: agregarDiasISO(periodo.inicio, -1)
            });
          }
          if (periodo.fin < segmento.fin) {
            restantes.push({
              inicio: agregarDiasISO(periodo.fin, 1),
              fin: segmento.fin
            });
          }
          return restantes;
        });
      }
      for (const segmento of segmentos) {
        agregarDeduccion(
          segmento.inicio,
          segmento.fin,
          effectiveConfiguracion,
          frecuencia
        );
      }
    }
    cursor = agregarDiasISO(intervaloFin, 1);
  }
  return { added, deductions: diezmo.deducciones };
}
