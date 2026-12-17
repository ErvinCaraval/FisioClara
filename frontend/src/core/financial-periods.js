import { moverPeriodoConfigurado } from "./period-config.js";
import { createFinancialPeriodId, resolverPeriodoRango } from "./periods.js";

export function crearContextoPeriodo(configuracion, rango) {
  const opcion = configuracion.opcion || "1m";
  return {
    id: createFinancialPeriodId(rango.start, rango.end),
    opcion,
    etiqueta: configuracion.modoPeriodo === "rango" ? `Personalizado · ${rango.label}` : rango.label,
    inicio: rango.start,
    fin: rango.end
  };
}

export function obtenerContextoPeriodo(estado, contexto = null) {
  if (contexto) return contexto;
  const configuracion = estado.config.selectorGlobal;
  const referencia = configuracion.fechaReferencia || estado.meta.hoyISO;
  return crearContextoPeriodo(configuracion, resolverPeriodoRango(configuracion, referencia));
}

export function bloquearPersonalizacionPeriodo(estado, configuracion) {
  const referencia = estado.config.selectorGlobal.fechaReferencia || estado.meta.hoyISO;
  const rango = resolverPeriodoRango(configuracion, referencia);
  const contexto = crearContextoPeriodo(configuracion, rango);
  estado.config.periodCustomizationLock = contexto.id;
  return contexto.id;
}

export function obtenerBloqueoPersonalizacionPeriodo(estado, contexto) {
  if (estado.config?.periodCustomizationLock) {
    return "Personalización pausada hasta cerrar el período en el que se aplicó.";
  }
  if (estado.periodosFinancieros?.some(
    (periodo) => periodo.id === contexto?.id && periodo.estado === "cerrado"
  )) {
    return "Este período ya está cerrado; cambia a uno abierto para personalizarlo.";
  }
  return "";
}

export function desbloquearPersonalizacionPeriodo(estado, periodoId) {
  if (estado.config?.periodCustomizationLock !== periodoId) return false;
  estado.config.periodCustomizationLock = null;
  return true;
}

export function avanzarPeriodoCerradoSeleccionado(estado) {
  const configuracion = estado.config?.selectorGlobal;
  const periodosCerrados = new Set(
    (estado.periodosFinancieros || [])
      .filter((periodo) => periodo.estado === "cerrado")
      .map((periodo) => periodo.id)
  );
  const periodosVisitados = new Set();
  let avanzo = false;

  while (configuracion && periodosCerrados.size > periodosVisitados.size) {
    const referencia = configuracion.fechaReferencia || estado.meta.hoyISO;
    const rango = resolverPeriodoRango(configuracion, referencia);
    const contexto = crearContextoPeriodo(configuracion, rango);
    if (!periodosCerrados.has(contexto.id) || periodosVisitados.has(contexto.id)) break;
    periodosVisitados.add(contexto.id);
    moverPeriodoConfigurado(configuracion, configuracion, rango, "next", estado.meta.hoyISO);
    avanzo = true;
  }

  return avanzo;
}

export function asegurarPeriodoAbierto(estado, contexto) {
  estado.periodosFinancieros ||= [];
  let periodo = estado.periodosFinancieros.find((elemento) => elemento.id === contexto.id);
  if (periodo?.estado === "cerrado") return null;
  if (!periodo) {
    periodo = {
      ...contexto,
      estado: "abierto",
      cerradoEn: null
    };
    estado.periodosFinancieros.push(periodo);
  }
  return periodo;
}

export function movimientoPerteneceAlPeriodo(movimiento, contexto, fecha) {
  if (movimiento.periodoId) return movimiento.periodoId === contexto.id;
  return Boolean(fecha && fecha >= contexto.inicio && fecha <= contexto.fin);
}
