import { calcularMontoDiezmo, primeroDiezmoIntervalo, obtenerDiezmoConfiguracion } from "../tithe-config.js";
import { movimientoPerteneceAlRango, obtenerGastoFecha } from "./common.js";

/**
 * Calcula el diezmo definitivo (deducciones cerradas) y provisional (intervalo abierto en curso) del rango.
 * @param {Object} estado Estado del usuario.
 * @param {string} inicioISO Inicio inclusivo `YYYY-MM-DD`.
 * @param {string} finISO Fin inclusivo `YYYY-MM-DD`.
 * @param {"pago"|"ocurrencia"} fechaCriterio Criterio temporal para gastos del intervalo abierto.
 * @param {number} ingresos Ingresos totales del rango.
 * @param {number} totalGastos Gastos pagados totales del rango.
 * @param {string|null} [periodoId] ID del período consultado si existe.
 * @param {string|null} [frecuenciaPeriodo] Frecuencia del período financiero seleccionado.
 * @returns {Object} Métricas definitivas y provisionales de diezmo junto con saldos disponibles.
 */
export function calcularDiezmoMetricas(
  estado,
  inicioISO,
  finISO,
  fechaCriterio,
  ingresos,
  totalGastos,
  periodoId = null,
  frecuenciaPeriodo = null
) {
  const gananciaAntesDiezmo = ingresos - totalGastos;
  const diezmoObj = (estado.apartados || []).find(
    (elemento) => elemento.id === "apa_diezmo" || (elemento.nombre || "").trim().toLocaleLowerCase() === "diezmo"
  );
  const diezmoBase = Math.max(0, gananciaAntesDiezmo);
  const hoyISO = estado.meta?.hoyISO || finISO;
  const comoDeISO = finISO < hoyISO ? finISO : hoyISO;
  const activoDiezmoConfiguracion = diezmoObj ? obtenerDiezmoConfiguracion(diezmoObj, comoDeISO) : null;
  const frecuenciaRegla = activoDiezmoConfiguracion?.frecuencia || diezmoObj?.frecuencia || null;
  const diezmoFrecuencia = frecuenciaPeriodo || frecuenciaRegla;
  const fechaFinRegla = activoDiezmoConfiguracion?.fechaFin || diezmoObj?.fechaFin;
  const diezmoActiva = !diezmoObj ||
    (activoDiezmoConfiguracion?.estado === undefined || activoDiezmoConfiguracion.estado === "activa") &&
    (!fechaFinRegla || comoDeISO <= fechaFinRegla);
  const diezmoCorresponde = Boolean(diezmoObj && diezmoActiva);
  const diezmoDeducciones = Array.isArray(diezmoObj?.deducciones) ? diezmoObj.deducciones : [];
  const deduccionesSolapadas = diezmoDeducciones.filter(
    (deduccion) => deduccion.inicio <= finISO && deduccion.fin >= inicioISO
  );
  const deduccionesIncluidas = deduccionesSolapadas.filter(
    (deduccion) => deduccion.inicio >= inicioISO && deduccion.fin <= finISO
  );
  const diezmoDefinitivo = deduccionesIncluidas.reduce(
    (suma, deduccion) => suma + Math.round(Number(deduccion.monto) || 0),
    0
  );
  const periodoCerrado = Boolean(
    periodoId &&
      (estado.periodosFinancieros || []).some(
        (periodo) => periodo.id === periodoId && periodo.estado === "cerrado"
      )
  );
  let diezmoProvisional = 0;
  let diezmoProvisionalBaseMonto = null;
  let diezmoProvisionalInicio = null;
  let diezmoProvisionalFin = null;
  if (!periodoCerrado && diezmoObj && diezmoActiva && comoDeISO >= inicioISO) {
    const intervalo = frecuenciaPeriodo
      ? { start: inicioISO, end: finISO }
      : primeroDiezmoIntervalo(diezmoFrecuencia || "Mensual", comoDeISO);
    const intervaloEsAbrir = intervalo.end >= hoyISO;
    const configuradoInicio = frecuenciaPeriodo
      ? null
      : activoDiezmoConfiguracion?.fechaInicio || diezmoObj.fechaInicio;
    const intervaloInicio = [intervalo.start, configuradoInicio || intervalo.start, inicioISO].sort().at(-1);
    const finIntervalo = fechaFinRegla && fechaFinRegla < intervalo.end
      ? fechaFinRegla
      : intervalo.end;
    const estimarFin = [finISO, finIntervalo].sort()[0];
    const coveredPorConsulta = intervaloInicio <= estimarFin;
    const yaCerrado = deduccionesSolapadas.some(
      (deduccion) => frecuenciaPeriodo
        ? deduccion.inicio <= finIntervalo && deduccion.fin >= intervaloInicio
        : deduccion.inicio === intervaloInicio && deduccion.fin === finIntervalo
    );
    if (intervaloEsAbrir && coveredPorConsulta && !yaCerrado && intervaloInicio <= estimarFin) {
      const periodoActivoId = frecuenciaPeriodo ? periodoId : null;
      const intervaloIngreso = (estado.cobros || [])
        .filter((pago) =>
          movimientoPerteneceAlRango(
            pago,
            pago.fecha,
            intervaloInicio,
            estimarFin,
            periodoActivoId
          )
        )
        .reduce((suma, pago) => suma + Math.round(Number(pago.monto) || 0), 0);
      const intervaloGastos = (estado.otrosGastos || [])
        .filter((gasto) => {
          const fecha = obtenerGastoFecha(gasto, fechaCriterio);
          if (!fecha) return false;
          return movimientoPerteneceAlRango(
            gasto,
            fecha,
            intervaloInicio,
            estimarFin,
            periodoActivoId
          );
        })
        .reduce((suma, gasto) => suma + Math.round(Number(gasto.valor) || 0), 0);
      const intervaloNeto = intervaloIngreso - intervaloGastos;
      const configuracion = activoDiezmoConfiguracion || diezmoObj;
      const tipo = configuracion.tipo ?? diezmoObj.tipo;
      const valor = configuracion.valor ?? diezmoObj.valor;
      diezmoProvisional = calcularMontoDiezmo(intervaloNeto, tipo, valor);
      diezmoProvisionalBaseMonto = tipo === "porcentaje" ? Math.max(0, intervaloNeto) : null;
      diezmoProvisionalInicio = intervaloInicio;
      diezmoProvisionalFin = estimarFin;
    }
  }
  return {
    gananciaAntesDiezmo,
    diezmoReglaConfigurada: Boolean(diezmoObj),
    diezmoTipo: activoDiezmoConfiguracion?.tipo || diezmoObj?.tipo || null,
    diezmoPorcentaje: (activoDiezmoConfiguracion?.tipo || diezmoObj?.tipo) === "porcentaje"
      ? Number(activoDiezmoConfiguracion?.valor ?? diezmoObj?.valor ?? 0)
      : 0,
    diezmoBaseMonto: diezmoBase,
    diezmoMonto: diezmoDefinitivo,
    diezmoProvisional,
    diezmoProvisionalBaseMonto,
    diezmoProvisionalInicio,
    diezmoProvisionalFin,
    diezmoDefinitivo,
    deduccionesTithe: deduccionesSolapadas,
    diezmoFrecuencia,
    diezmoCorresponde,
    diezmoActiva,
    saldoDisponible: gananciaAntesDiezmo - diezmoDefinitivo,
    saldoEstimado: gananciaAntesDiezmo - diezmoDefinitivo - diezmoProvisional
  };
}
