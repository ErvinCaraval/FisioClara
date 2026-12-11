import { primeroDiezmoIntervalo, obtenerDiezmoConfiguracion } from "../tithe-config.js";
import { obtenerGastoFecha } from "./common.js";
import { enRango } from "../calendar.js";

export function calcularDiezmoMetricas(estado, inicioISO, finISO, fechaCriterio, ingresos, totalGastos) {
  const gananciaAntesDiezmo = ingresos - totalGastos;
  const diezmoObj = (estado.apartados || []).find(
    (elemento) => elemento.id === "apa_diezmo" || (elemento.nombre || "").trim().toLocaleLowerCase() === "diezmo"
  );
  const diezmoBase = Math.max(0, gananciaAntesDiezmo);
  const hoyISO = estado.meta?.hoyISO || finISO;
  const comoDeISO = finISO < hoyISO ? finISO : hoyISO;
  const activoDiezmoConfiguracion = diezmoObj ? obtenerDiezmoConfiguracion(diezmoObj, comoDeISO) : null;
  const diezmoFrecuencia = activoDiezmoConfiguracion?.frecuencia || diezmoObj?.frecuencia || null;
  const diezmoActiva = !diezmoObj || activoDiezmoConfiguracion?.estado === undefined || activoDiezmoConfiguracion.estado === "activa";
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
  if (diezmoObj && diezmoActiva && comoDeISO >= inicioISO) {
    const intervalo = primeroDiezmoIntervalo(diezmoFrecuencia || "Mensual", comoDeISO);
    const intervaloEsAbrir = intervalo.end >= hoyISO;
    const configuradoInicio = activoDiezmoConfiguracion?.fechaInicio || diezmoObj.fechaInicio;
    const intervaloInicio = !configuradoInicio || configuradoInicio <= intervalo.start
      ? intervalo.start
      : configuradoInicio;
    const estimarFin = [finISO, intervalo.end].sort()[0];
    const coveredPorConsulta = intervalo.start <= finISO && intervalo.end >= inicioISO;
    const yaCerrado = deduccionesSolapadas.some(
      (deduccion) => deduccion.inicio === intervaloInicio && deduccion.fin === intervalo.end
    );
    if (intervaloEsAbrir && coveredPorConsulta && !yaCerrado && intervaloInicio <= estimarFin) {
      const intervaloIngreso = (estado.cobros || [])
        .filter((pago) => enRango(pago.fecha, intervaloInicio, estimarFin))
        .reduce((suma, pago) => suma + Math.round(Number(pago.monto) || 0), 0);
      const intervaloGastos = (estado.otrosGastos || [])
        .filter((gasto) => {
          const fecha = obtenerGastoFecha(gasto, fechaCriterio);
          return fecha && enRango(fecha, intervaloInicio, estimarFin);
        })
        .reduce((suma, gasto) => suma + Math.round(Number(gasto.valor) || 0), 0);
      const intervaloNeto = intervaloIngreso - intervaloGastos;
      const configuracion = activoDiezmoConfiguracion || diezmoObj;
      const configuradoValor = Number(configuracion.valor ?? diezmoObj.valor) || 0;
      diezmoProvisional = intervaloNeto <= 0
        ? 0
        : configuracion.tipo === "porcentaje" || diezmoObj.tipo === "porcentaje"
          ? Math.round((intervaloNeto * configuradoValor) / 100)
          : Math.round(configuradoValor);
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
    diezmoDefinitivo,
    deduccionesTithe: deduccionesSolapadas,
    diezmoFrecuencia,
    diezmoCorresponde,
    diezmoActiva,
    saldoDisponible: gananciaAntesDiezmo - diezmoDefinitivo,
    saldoEstimado: gananciaAntesDiezmo - diezmoDefinitivo - diezmoProvisional
  };
}
