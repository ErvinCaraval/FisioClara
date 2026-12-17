import { calcularMontoDiezmo, primeroDiezmoIntervalo, obtenerDiezmoConfiguracion } from "../tithe-config.js";
import { obtenerGastoFecha } from "./common.js";
import { enRango } from "../calendar.js";

/**
 * Calcula el diezmo definitivo (deducciones cerradas) y provisional (intervalo abierto en curso) del rango.
 * @param {Object} estado Estado del usuario.
 * @param {string} inicioISO Inicio inclusivo `YYYY-MM-DD`.
 * @param {string} finISO Fin inclusivo `YYYY-MM-DD`.
 * @param {"pago"|"ocurrencia"} fechaCriterio Criterio temporal para gastos del intervalo abierto.
 * @param {number} ingresos Ingresos totales del rango.
 * @param {number} totalGastos Gastos pagados totales del rango.
 * @param {string|null} [periodoId] ID del período consultado si existe.
 * @returns {Object} Métricas definitivas y provisionales de diezmo junto con saldos disponibles.
 */
export function calcularDiezmoMetricas(estado, inicioISO, finISO, fechaCriterio, ingresos, totalGastos, periodoId = null) {
  const gananciaAntesDiezmo = ingresos - totalGastos;
  const diezmoObj = (estado.apartados || []).find(
    (elemento) => elemento.id === "apa_diezmo" || (elemento.nombre || "").trim().toLocaleLowerCase() === "diezmo"
  );
  const diezmoBase = Math.max(0, gananciaAntesDiezmo);
  const hoyISO = estado.meta?.hoyISO || finISO;
  const comoDeISO = finISO < hoyISO ? finISO : hoyISO;
  const activoDiezmoConfiguracion = diezmoObj ? obtenerDiezmoConfiguracion(diezmoObj, comoDeISO) : null;
  const diezmoFrecuencia = activoDiezmoConfiguracion?.frecuencia || diezmoObj?.frecuencia || null;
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
  let diezmoProvisional = 0;
  let diezmoProvisionalBaseMonto = null;
  let diezmoProvisionalInicio = null;
  let diezmoProvisionalFin = null;
  if (diezmoObj && diezmoActiva && comoDeISO >= inicioISO) {
    const intervalo = primeroDiezmoIntervalo(diezmoFrecuencia || "Mensual", comoDeISO);
    const intervaloEsAbrir = intervalo.end >= hoyISO;
    const configuradoInicio = activoDiezmoConfiguracion?.fechaInicio || diezmoObj.fechaInicio;
    const intervaloInicio = [intervalo.start, configuradoInicio || intervalo.start, inicioISO].sort().at(-1);
    const finIntervalo = fechaFinRegla && fechaFinRegla < intervalo.end
      ? fechaFinRegla
      : intervalo.end;
    const estimarFin = [finISO, finIntervalo].sort()[0];
    const coveredPorConsulta = intervaloInicio <= estimarFin;
    const yaCerrado = deduccionesSolapadas.some(
      (deduccion) => deduccion.inicio === intervaloInicio && deduccion.fin === finIntervalo
    );
    if (intervaloEsAbrir && coveredPorConsulta && !yaCerrado && intervaloInicio <= estimarFin) {
      const intervaloIngreso = (estado.cobros || [])
        .filter((pago) => pago.fecha && enRango(pago.fecha, intervaloInicio, estimarFin))
        .reduce((suma, pago) => suma + Math.round(Number(pago.monto) || 0), 0);
      const intervaloGastos = (estado.otrosGastos || [])
        .filter((gasto) => {
          const fecha = obtenerGastoFecha(gasto, fechaCriterio);
          return fecha && enRango(fecha, intervaloInicio, estimarFin);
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
