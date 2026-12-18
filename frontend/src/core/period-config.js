import { esValidoISOFecha } from "../domain/dates.js";
import { PERIODO_OPCIONES } from "../config/constants.js";
import { agregarDiasISO, diferenciaDiasISO, obtenerHoyISO, resolverPeriodoRango } from "./periods.js";
import { representarPlantilla } from "./templates.js";
import { mostrarToast } from "../ui/toast.js";

const CONFIGURACION_CALENDARIO = Object.freeze({
  modoPeriodo: "calendario",
  intervalo: 1,
  fechaAncla: null,
  customStart: null,
  customEnd: null
});

/**
 * Cambia la opción de duración del período y restaura sus ajustes guardados por opción.
 * @param {object} configuracion Configuración mutable del selector de período.
 * @param {string} opcion Identificador de opción (`7d`, `15d`, `1m`, `3m`, `1y`).
 * @returns {boolean} `true` si la opción es válida y fue aplicada.
 */
export function seleccionarOpcionPeriodo(configuracion, opcion) {
  if (!PERIODO_OPCIONES.some((elemento) => elemento.id === opcion)) return false;
  guardarAjustePeriodo(configuracion);
  configuracion.opcion = opcion;
  const ajuste = configuracion.ajustesPorPeriodo?.[opcion];
  Object.assign(configuracion, ajuste || CONFIGURACION_CALENDARIO);
  if (configuracion.modoPeriodo === "rango") {
    configuracion.fechaReferencia = configuracion.customStart;
  }
  return true;
}

/**
 * Persiste los ajustes actuales del selector dentro de `ajustesPorPeriodo[opcion]`.
 * @param {object} configuracion Configuración mutable del selector de período.
 * @returns {void}
 */
export function guardarAjustePeriodo(configuracion) {
  if (!PERIODO_OPCIONES.some((elemento) => elemento.id === configuracion.opcion)) return;
  if (
    !configuracion.ajustesPorPeriodo ||
    typeof configuracion.ajustesPorPeriodo !== "object" ||
    Array.isArray(configuracion.ajustesPorPeriodo)
  ) {
    configuracion.ajustesPorPeriodo = {};
  }
  configuracion.ajustesPorPeriodo[configuracion.opcion] = {
    modoPeriodo: configuracion.modoPeriodo || "calendario",
    intervalo: Number(configuracion.intervalo) || 1,
    fechaAncla: configuracion.fechaAncla || null,
    customStart: configuracion.customStart || null,
    customEnd: configuracion.customEnd || null
  };
}

/**
 * Compara dos mapas de ajustes por opción de período para detectar diferencias de configuración.
 * @param {object} [primero] Primer mapa `ajustesPorPeriodo`.
 * @param {object} [segundo] Segundo mapa `ajustesPorPeriodo`.
 * @returns {boolean} `true` si ambas configuraciones son equivalentes.
 */
export function mismosAjustesPorPeriodo(primero = {}, segundo = {}) {
  return PERIODO_OPCIONES.every(({ id }) => {
    const ajustePrimero = primero[id];
    const ajusteSegundo = segundo[id];
    if (!ajustePrimero || !ajusteSegundo) return !ajustePrimero && !ajusteSegundo;
    return ["modoPeriodo", "intervalo", "fechaAncla", "customStart", "customEnd"].every(
      (clave) => (ajustePrimero[clave] ?? null) === (ajusteSegundo[clave] ?? null)
    );
  });
}

/**
 * Renderiza el diálogo de personalización de período con los valores actuales y estado de bloqueo.
 * @param {object} [configuracion] Configuración activa del selector.
 * @param {object} [opciones] Estado de bloqueo y fecha de referencia del período.
 * @returns {string} HTML del diálogo modal de personalización.
 */
export function representarPersonalizacionPeriodo(
  configuracion = {},
  { locked = false, lockMessage = "", referenceISO } = {}
) {
  const opcion = PERIODO_OPCIONES.find((elemento) => elemento.id === configuracion.opcion);
  const rangoInicial = obtenerRangoCalendarioPersonalizado(
    configuracion,
    configuracion.fechaReferencia || referenceISO || obtenerHoyISO()
  );
  return representarPlantilla("periodCustomization", {
    optionLabel: opcion?.label || "período",
    locked,
    lockMessage,
    calendarMode: (configuracion.modoPeriodo || "calendario") === "calendario",
    anchoredMode: configuracion.modoPeriodo === "anclado",
    rangeMode: configuracion.modoPeriodo === "rango",
    interval: configuracion.intervalo || 1,
    anchorDate: configuracion.fechaAncla || "",
    rangeStart: configuracion.customStart || rangoInicial.start,
    rangeEnd: configuracion.customEnd || rangoInicial.end
  });
}

/**
 * Obtiene el rango calendario natural para iniciar una personalización exacta vacía.
 * La selección sigue siendo inclusiva y puede extenderse más allá de esos límites sugeridos.
 * @param {object} configuracion Configuración activa (`opcion`, `weekStartDay`).
 * @param {string} referenciaISO Fecha desde la que resolver el período.
 * @returns {{start: string, end: string}} Límites naturales del período seleccionado.
 */
export function obtenerRangoCalendarioPersonalizado(configuracion = {}, referenciaISO) {
  const rango = resolverPeriodoRango({
    opcion: configuracion.opcion,
    modoPeriodo: "calendario",
    weekStartDay: configuracion.weekStartDay
  }, referenciaISO || configuracion.fechaReferencia || obtenerHoyISO());
  return { start: rango.start, end: rango.end };
}

/**
 * Vincula los eventos del diálogo modal de personalización de período (calendario, anclado y rango).
 * @param {HTMLElement} container Contenedor raíz de la vista actual.
 * @param {object} configuracion Configuración de período a modificar.
 * @param {object} opciones Callbacks (`guardar`, `representar`, `locked`, `onApply`).
 * @returns {void}
 */
export function vincularConfiguracionPeriodo(
  container,
  configuracion,
  { guardar, representar, locked = false, onApply = () => {} }
) {
  const abrirBtn = container.querySelector("[data-period-customize]");
  const cerrarBtns = container.querySelectorAll("[data-period-cancel]");
  const panel = container.querySelector("[data-period-config-panel]");
  const modoEl = container.querySelector("[data-period-mode]");
  const rangoAnclado = container.querySelector("[data-period-anchored-fields]");
  const rangoExacto = container.querySelector("[data-period-range-fields]");
  const inicioExacto = container.querySelector("[data-period-start]");
  const finExacto = container.querySelector("[data-period-end]");
  const guardarBtn = container.querySelector("[data-period-apply]");
  if (!abrirBtn || !panel || !modoEl || !rangoAnclado || !rangoExacto || !guardarBtn) return;

  if (locked) {
    abrirBtn.disabled = true;
    abrirBtn.setAttribute("aria-disabled", "true");
  }

  abrirBtn.addEventListener("click", () => {
    if (locked) return;
    if (panel.open) return;
    panel.showModal();
    abrirBtn.setAttribute("aria-expanded", "true");
    modoEl.focus();
  });
  const cancelar = () => {
    if (panel.open) panel.close();
    abrirBtn.setAttribute("aria-expanded", "false");
    representar();
    container.querySelector("[data-period-customize]")?.focus();
  };
  cerrarBtns.forEach((boton) => boton.addEventListener("click", cancelar));
  panel.addEventListener("close", () => abrirBtn.setAttribute("aria-expanded", "false"));
  panel.addEventListener("cancel", (evento) => {
    evento.preventDefault();
    cancelar();
  });
  panel.addEventListener("click", (evento) => {
    if (evento.target === panel) cancelar();
  });

  const actualizarVisibilidad = () => {
    rangoAnclado.hidden = modoEl.value !== "anclado";
    rangoExacto.hidden = modoEl.value !== "rango";
    if (modoEl.value === "rango" && inicioExacto && finExacto) {
      const rangoInicial = obtenerRangoCalendarioPersonalizado(configuracion);
      inicioExacto.value ||= rangoInicial.start;
      finExacto.value ||= rangoInicial.end;
    }
    actualizarLimitesRango();
  };
  const actualizarLimitesRango = () => {
    if (!inicioExacto || !finExacto) return;
    if (modoEl.value !== "rango") {
      inicioExacto.max = "";
      finExacto.min = "";
      inicioExacto.setCustomValidity?.("");
      finExacto.setCustomValidity?.("");
      return;
    }
    const inicio = inicioExacto.value;
    const fin = finExacto.value;
    inicioExacto.max = fin;
    finExacto.min = inicio;
    const esValido = !inicio || !fin || inicio <= fin;
    inicioExacto.setCustomValidity?.(esValido ? "" : "La fecha inicial debe ser anterior o igual a la final.");
    finExacto.setCustomValidity?.(esValido ? "" : "La fecha final debe ser posterior o igual a la inicial.");
  };
  modoEl.addEventListener("change", actualizarVisibilidad);
  inicioExacto?.addEventListener("input", actualizarLimitesRango);
  finExacto?.addEventListener("input", actualizarLimitesRango);
  actualizarVisibilidad();

  guardarBtn.addEventListener("click", () => {
    const modo = modoEl.value;
    if (modo === "anclado") {
      const intervalo = Number(container.querySelector("[data-period-interval]")?.value);
      const fechaAncla = container.querySelector("[data-period-anchor]")?.value;
      if (!Number.isInteger(intervalo) || intervalo < 1 || intervalo > 32767 || !esValidoISOFecha(fechaAncla)) {
        mostrarToast("Indica una frecuencia positiva y una fecha ancla válida.");
        return;
      }
      Object.assign(configuracion, {
        modoPeriodo: "anclado",
        intervalo,
        fechaAncla,
        customStart: null,
        customEnd: null
      });
    } else if (modo === "rango") {
      const customStart = container.querySelector("[data-period-start]")?.value;
      const customEnd = container.querySelector("[data-period-end]")?.value;
      if (!esValidoISOFecha(customStart) || !esValidoISOFecha(customEnd) || customStart > customEnd) {
        mostrarToast("Indica un rango válido: la fecha inicial debe ser anterior o igual a la final.");
        return;
      }
      Object.assign(configuracion, {
        modoPeriodo: "rango",
        intervalo: 1,
        fechaAncla: null,
        customStart,
        customEnd
      });
      configuracion.fechaReferencia = customStart;
    } else {
      Object.assign(configuracion, {
        modoPeriodo: "calendario",
        intervalo: 1,
        fechaAncla: null,
        customStart: null,
        customEnd: null
      });
    }
    guardarAjustePeriodo(configuracion);
    onApply();
    guardar();
    representar();
  });
}

/**
 * Desplaza el selector de período al bloque anterior, siguiente o actual (`today`).
 * @param {object} configuracion Configuración del selector desplazado.
 * @param {object} configuracionReferencia Configuración donde se actualiza `fechaReferencia`.
 * @param {object} rango Rango actual resuelto con límites `prev*` y `next*`.
 * @param {string} paso Dirección del desplazamiento (`prev`, `next` o `today`).
 * @param {string} hoyISO Fecha actual ISO (`YYYY-MM-DD`).
 * @returns {void}
 */
export function moverPeriodoConfigurado(configuracion, configuracionReferencia, rango, paso, hoyISO) {
  if (configuracion.modoPeriodo === "rango") {
    const longitud = diferenciaDiasISO(configuracion.customStart, configuracion.customEnd) + 1;
    if (paso === "today") {
      configuracion.customStart = hoyISO;
      configuracion.customEnd = agregarDiasISO(hoyISO, longitud - 1);
    } else if (paso === "prev") {
      configuracion.customStart = rango.prevStart;
      configuracion.customEnd = rango.prevEnd;
    } else {
      configuracion.customStart = rango.nextStart;
      configuracion.customEnd = rango.nextEnd;
    }
    configuracionReferencia.fechaReferencia = configuracion.customStart;
    guardarAjustePeriodo(configuracion);
    return;
  }
  configuracionReferencia.fechaReferencia =
    paso === "today" ? hoyISO : paso === "prev" ? rango.prevStart : rango.nextStart;
}
