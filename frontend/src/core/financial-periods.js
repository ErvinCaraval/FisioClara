import { moverPeriodoConfigurado } from "./period-config.js";
import {
  createFinancialPeriodId,
  formatearRangoEtiqueta,
  resolverPeriodoRango
} from "./periods.js";
import {
  buscarPeriodoCerradoSuperpuesto,
  eliminarCitasDePeriodosCerrados,
  movimientoPerteneceAlPeriodo,
  periodoTieneIngresosOGastos,
  periodoTieneMovimientosFinancieros
} from "../../../shared/financial-periods.js";

export {
  buscarPeriodoCerradoSuperpuesto,
  eliminarCitasDePeriodosCerrados,
  movimientoPerteneceAlPeriodo,
  periodoTieneIngresosOGastos,
  periodoTieneMovimientosFinancieros
};

/**
 * Construye el descriptor normalizado de un período financiero a partir de su configuración y rango.
 * @param {object} configuracion Selector de período (`opcion`, `modoPeriodo`).
 * @param {{start: string, end: string, label: string}} rango Rango de fechas resuelto.
 * @returns {{id: string, opcion: string, etiqueta: string, inicio: string, fin: string}} Contexto del período.
 */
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

/**
 * Obtiene el contexto de período activo o devuelve el proporcionado explícitamente.
 * @param {object} estado Estado actual de la aplicación.
 * @param {object|null} [contexto] Contexto explícito opcional.
 * @returns {{id: string, opcion: string, etiqueta: string, inicio: string, fin: string}} Contexto resultante.
 */
export function obtenerContextoPeriodo(estado, contexto = null) {
  if (contexto) return contexto;
  const configuracion = estado.config.selectorGlobal;
  const referencia = configuracion.fechaReferencia || estado.meta.hoyISO;
  return crearContextoPeriodo(configuracion, resolverPeriodoRango(configuracion, referencia));
}

/**
 * Fija el bloqueo de personalización de período mientras siga abierto el período indicado.
 * @param {object} estado Estado mutable de la aplicación.
 * @param {object} configuracion Configuración de período desde la cual se aplica el cambio.
 * @returns {string} Identificador del período bloqueado.
 */
export function bloquearPersonalizacionPeriodo(estado, configuracion, configuracionPrevia = null) {
  const referencia = estado.config.selectorGlobal.fechaReferencia || estado.meta.hoyISO;
  const rango = resolverPeriodoRango(configuracion, referencia);
  const contexto = crearContextoPeriodo(configuracion, rango);
  estado.config.periodCustomizationLock = contexto.id;
  estado.config.periodCustomizationPrevious = configuracionPrevia
    ? structuredClone(configuracionPrevia)
    : null;
  return contexto.id;
}

/**
 * Obtiene el rango asociado al bloqueo de personalización persistido.
 * @param {object} estado Estado de la aplicación.
 * @returns {{id: string, inicio: string, fin: string}|null} Rango bloqueado o `null`.
 */
export function obtenerPeriodoBloqueadoPersonalizacion(estado) {
  const id = estado.config?.periodCustomizationLock;
  const coincidencia = typeof id === "string"
    ? id.match(/^period_(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/)
    : null;
  if (!coincidencia) return null;
  return { id, inicio: coincidencia[1], fin: coincidencia[2] };
}

/**
 * Indica si puede deshacerse la personalización sin perder movimientos ni alterar un cierre.
 * @param {object} estado Estado de la aplicación.
 * @param {object} contexto Período actualmente visible.
 * @returns {boolean}
 */
export function puedeRestaurarPersonalizacionPeriodo(estado, contexto) {
  const bloqueado = obtenerPeriodoBloqueadoPersonalizacion(estado);
  if (!bloqueado || contexto?.id !== bloqueado.id) return false;
  if (estado.periodosFinancieros?.some(
    (periodo) => periodo.id === bloqueado.id && periodo.estado === "cerrado"
  )) return false;
  return !periodoTieneMovimientosFinancieros(estado, bloqueado);
}

/**
 * Restaura la selección anterior o, en bloqueos antiguos, vuelve a calendario si el período está vacío.
 * @param {object} estado Estado mutable de la aplicación.
 * @param {object} contexto Período actualmente visible.
 * @returns {boolean} `true` si la personalización se restauró.
 */
export function restaurarPersonalizacionPeriodo(estado, contexto) {
  if (!puedeRestaurarPersonalizacionPeriodo(estado, contexto)) return false;
  const anterior = estado.config.periodCustomizationPrevious;
  if (anterior) {
    estado.config.selectorGlobal = structuredClone(anterior);
  } else {
    const selectorActual = estado.config.selectorGlobal;
    const ajustesPorPeriodo = {
      ...(selectorActual.ajustesPorPeriodo || {}),
      [selectorActual.opcion]: {
        modoPeriodo: "calendario",
        intervalo: 1,
        fechaAncla: null,
        customStart: null,
        customEnd: null
      }
    };
    estado.config.selectorGlobal = {
      ...selectorActual,
      fechaReferencia: obtenerPeriodoBloqueadoPersonalizacion(estado).inicio,
      modoPeriodo: "calendario",
      intervalo: 1,
      fechaAncla: null,
      customStart: null,
      customEnd: null,
      ajustesPorPeriodo
    };
  }
  estado.config.periodCustomizationLock = null;
  estado.config.periodCustomizationPrevious = null;
  return true;
}

/**
 * Determina el motivo de bloqueo si no se permite personalizar el período actual.
 * @param {object} estado Estado de la aplicación.
 * @param {object} contexto Contexto del período actual.
 * @returns {string} Mensaje explicativo de bloqueo o cadena vacía si está permitido.
 */
export function obtenerBloqueoPersonalizacionPeriodo(estado, contexto) {
  const periodoBloqueado = obtenerPeriodoBloqueadoPersonalizacion(estado);
  if (periodoBloqueado) {
    const rango = ` (${formatearRangoEtiqueta(periodoBloqueado.inicio, periodoBloqueado.fin)})`;
    if (!periodoTieneIngresosOGastos(estado, periodoBloqueado)) {
      if (periodoTieneMovimientosFinancieros(estado, periodoBloqueado)) {
        return `El período${rango} necesita al menos un ingreso o gasto para cerrarse; revisa sus movimientos antes de cambiar el rango.`;
      }
      return `El período${rango} no se puede cerrar hasta registrar al menos un ingreso o un gasto. Puedes restablecer la selección si la personalización fue accidental.`;
    }
    return `Para reactivar la personalización, ve a Dinero > Proyección, selecciona y cierra el mismo período${rango}. El cierre archiva sus movimientos y no se puede deshacer.`;
  }
  if (estado.periodosFinancieros?.some(
    (periodo) => periodo.id === contexto?.id && periodo.estado === "cerrado"
  )) {
    return `Este período (${contexto.etiqueta}) ya está cerrado; selecciona un período abierto para personalizarlo.`;
  }
  return "";
}

/**
 * Libera el bloqueo de personalización cuando se cierra el período que lo originó.
 * @param {object} estado Estado mutable de la aplicación.
 * @param {string} periodoId Identificador del período cerrado.
 * @returns {boolean} `true` si se liberó el bloqueo.
 */
export function desbloquearPersonalizacionPeriodo(estado, periodoId) {
  if (estado.config?.periodCustomizationLock !== periodoId) return false;
  estado.config.periodCustomizationLock = null;
  estado.config.periodCustomizationPrevious = null;
  return true;
}

/**
 * Avanza el selector global ante períodos cerrados y libera bloqueos obsoletos.
 * @param {object} estado Estado mutable de la aplicación.
 * @param {{advance?: boolean}} [opciones] Controla si el selector también debe avanzar.
 * @returns {boolean} `true` si el selector cambió o se liberó un bloqueo obsoleto.
 */
export function avanzarPeriodoCerradoSeleccionado(estado, { advance = true } = {}) {
  const configuracion = estado.config?.selectorGlobal;
  const periodosCerrados = new Set(
    (estado.periodosFinancieros || [])
      .filter((periodo) => periodo.estado === "cerrado")
      .map((periodo) => periodo.id)
  );
  let cambioEstado = periodosCerrados.has(estado.config?.periodCustomizationLock)
    ? desbloquearPersonalizacionPeriodo(estado, estado.config.periodCustomizationLock)
    : false;
  if (!advance) return cambioEstado;

  const periodosVisitados = new Set();

  while (configuracion && periodosCerrados.size > periodosVisitados.size) {
    const referencia = configuracion.fechaReferencia || estado.meta.hoyISO;
    const rango = resolverPeriodoRango(configuracion, referencia);
    const contexto = crearContextoPeriodo(configuracion, rango);
    if (!periodosCerrados.has(contexto.id) || periodosVisitados.has(contexto.id)) break;
    periodosVisitados.add(contexto.id);
    moverPeriodoConfigurado(configuracion, configuracion, rango, "next", estado.meta.hoyISO);
    cambioEstado = true;
  }

  return cambioEstado;
}

/**
 * Garantiza que exista un registro de período financiero abierto para el contexto dado.
 * @param {object} estado Estado mutable de la aplicación.
 * @param {object} contexto Contexto del período a asegurar.
 * @returns {object|null} Registro del período abierto o `null` si ya está cerrado.
 */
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
