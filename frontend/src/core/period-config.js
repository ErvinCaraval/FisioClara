import { esValidoISOFecha } from "../domain/dates.js";
import { PERIODO_OPCIONES } from "../config/constants.js";
import { agregarDiasISO, diferenciaDiasISO } from "./periods.js";
import { representarPlantilla } from "./templates.js";
import { mostrarToast } from "../ui/toast.js";

const CONFIGURACION_CALENDARIO = Object.freeze({
  modoPeriodo: "calendario",
  intervalo: 1,
  fechaAncla: null,
  customStart: null,
  customEnd: null
});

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

export function representarPersonalizacionPeriodo(configuracion = {}, { locked = false, lockMessage = "" } = {}) {
  const opcion = PERIODO_OPCIONES.find((elemento) => elemento.id === configuracion.opcion);
  return representarPlantilla("periodCustomization", {
    optionLabel: opcion?.label || "período",
    locked,
    lockMessage,
    calendarMode: (configuracion.modoPeriodo || "calendario") === "calendario",
    anchoredMode: configuracion.modoPeriodo === "anclado",
    rangeMode: configuracion.modoPeriodo === "rango",
    interval: configuracion.intervalo || 1,
    anchorDate: configuracion.fechaAncla || "",
    rangeStart: configuracion.customStart || "",
    rangeEnd: configuracion.customEnd || ""
  });
}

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
  };
  modoEl.addEventListener("change", actualizarVisibilidad);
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
