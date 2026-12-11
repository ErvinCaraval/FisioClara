import { agregarDiasISO, PERIODO_FRECUENCIA_POR_OPCION } from "./calendar.js";
import { calcularServidorMetricas } from "./metrics.js";
import { primeroDiezmoIntervalo, obtenerDiezmoConfiguracion } from "./tithe-config.js";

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

  while (cursor < hoyISO && proteger++ < 3660) {
    const effectiveConfiguracion = obtenerDiezmoConfiguracion(diezmo, cursor);
    if (effectiveConfiguracion.estado && effectiveConfiguracion.estado !== "activa") {
      const siguienteConfiguracion = configurations.find((configuracion) => configuracion.fechaEfectiva > cursor);
      if (!siguienteConfiguracion) break;
      cursor = siguienteConfiguracion.fechaEfectiva;
      continue;
    }

    const frecuencia = effectiveConfiguracion.frecuencia || diezmo.frecuencia || "Mensual";
    const intervalo = primeroDiezmoIntervalo(frecuencia, cursor);
    const siguienteEffectiveFecha = configurations.find((configuracion) => configuracion.fechaEfectiva > cursor)?.fechaEfectiva;
    const versionFin = siguienteEffectiveFecha ? agregarDiasISO(siguienteEffectiveFecha, -1) : intervalo.end;
    const intervaloFin = versionFin < intervalo.end ? versionFin : intervalo.end;
    if (intervaloFin >= hoyISO) break;
    const configuradoInicio = effectiveConfiguracion.primeraAplicacion ||
      effectiveConfiguracion.fechaInicio ||
      diezmo.primeraAplicacion ||
      diezmo.fechaInicio ||
      cursor;
    const effectiveInicio = [intervalo.start, cursor, configuradoInicio].sort().at(-1);
    if (effectiveInicio <= intervaloFin) {
      const identificador = `die_${diezmo.id}_${effectiveInicio}_${intervaloFin}`;
      if (!existenteIds.has(identificador)) {
        const periodoOpcion = Object.entries(PERIODO_FRECUENCIA_POR_OPCION)
          .find(([, opcionFrecuencia]) => opcionFrecuencia === frecuencia)?.[0] || "1m";
        const metricas = calcularServidorMetricas(estado, effectiveInicio, intervaloFin, periodoOpcion);
        const base = Math.max(0, metricas.gananciaAntesDiezmo);
        const configuracionTipo = effectiveConfiguracion.tipo || diezmo.tipo;
        const configuracionValor = effectiveConfiguracion.valor ?? diezmo.valor;
        const monto = configuracionTipo === "porcentaje"
          ? Math.round((base * Number(configuracionValor || 0)) / 100)
          : Math.round(Number(configuracionValor || 0));
        diezmo.deducciones.push({
          id: identificador,
          estado: "definitivo",
          frecuencia: frecuencia,
          inicio: effectiveInicio,
          fin: intervaloFin,
          fechaCalculo: hoyISO,
          porcentaje: configuracionTipo === "porcentaje" ? Number(configuracionValor || 0) : null,
          tipo: configuracionTipo,
          valorConfigurado: Number(configuracionValor || 0),
          ingresos: metricas.ingresos,
          gastos: metricas.totalGastos,
          gananciaNeta: metricas.gananciaAntesDiezmo,
          monto,
          gananciaReal: metricas.gananciaAntesDiezmo - monto,
          configuracionId: effectiveConfiguracion.id || diezmo.id,
          movimientos: { cobrosCount: metricas.cobrosCount, gastosCount: metricas.gastosCount }
        });
        existenteIds.add(identificador);
        added += 1;
      }
    }
    cursor = agregarDiasISO(intervaloFin, 1);
  }
  return { added, deductions: diezmo.deducciones };
}
