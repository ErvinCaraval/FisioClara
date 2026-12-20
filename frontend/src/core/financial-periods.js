import { moverPeriodoConfigurado } from "./period-config.js";
import {
  createFinancialPeriodId,
  formatearRangoEtiqueta,
  resolverPeriodoRango
} from "./periods.js";
import {
  eliminarCitasDePeriodosCerrados,
  movimientoPerteneceAlPeriodo,
  periodoTieneIngresosOGastos,
  periodoTieneMovimientosFinancieros
} from "../../../shared/financial-periods.js";

export {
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
export function bloquearPersonalizacionPeriodo(estado, configuracion) {
  const referencia = estado.config.selectorGlobal.fechaReferencia || estado.meta.hoyISO;
  const rango = resolverPeriodoRango(configuracion, referencia);
  const contexto = crearContextoPeriodo(configuracion, rango);
  estado.config.periodCustomizationLock = contexto.id;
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
      return `El período${rango} no se puede cerrar hasta registrar al menos un ingreso o un gasto.`;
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
