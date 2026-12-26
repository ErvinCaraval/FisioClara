import { vincularCarousels, vincularTecladoActivation } from "../core/dom.js";
import { obtenerAlmacen } from "../core/store.js";
import { markCitaCompletado } from "../domain/appointments.js";
import { crearResumenModelo } from "../presenters/summary.js";
import { mostrarToast } from "../ui/toast.js";
import { representarResumenVista } from "../views/summary.js";
import { resolverPeriodoRango } from "../core/periods.js";
import {
  bloquearPersonalizacionPeriodo,
  obtenerBloqueoPersonalizacionPeriodo,
  obtenerContextoPeriodo,
  restaurarPersonalizacionPeriodo
} from "../core/financial-periods.js";
import {
  moverPeriodoConfigurado,
  notificarPeriodoSeleccionado,
  seleccionarOpcionPeriodo,
  vincularConfiguracionPeriodo
} from "../core/period-config.js";

/**
 * Crea el controlador de la vista Resumen, encargado de consultar métricas y manejar acciones rápidas.
 * @param {object} opciones Dependencias del controlador (`store`, `modals`, `navigate`, `onRender`).
 * @returns {{render: Function, bind: Function}} API del controlador de resumen.
 */
export function crearResumenControlador({ store: almacen = obtenerAlmacen(), modals, navigate: navegar, onRender: alRepresentar }) {
  async function cargarMetricas(inicio, fin, opcion) {
    if (typeof almacen.fetchMetrics !== "function") return null;
    try {
      return await almacen.fetchMetrics(inicio, fin, opcion);
    } catch (error) {
      console.error("No se pudieron cargar las métricas financieras:", error);
      return null;
    }
  }

  function actualizarMetricas(container, modelo) {
    const documento = container.ownerDocument || document;
    const actualizado = documento.createElement("div");
    actualizado.innerHTML = representarResumenVista(modelo);
    const regiones = [
      [".hero-label", "innerHTML"],
      [".hero-amount", "textContent"],
      [".hero-sub", "textContent"],
      [".hero-breakdown-rows", "innerHTML"],
      [".summary-stats", "innerHTML"],
      ["[data-summary-metrics-status]", "innerHTML"]
    ];
    for (const [selector, propiedad] of regiones) {
      const destino = container.querySelector(selector);
      const origen = actualizado.querySelector(selector);
      if (destino && origen) destino[propiedad] = origen[propiedad];
    }
    const tarjetaGanancia = container.querySelector(".hero-card");
    const tarjetaActualizada = actualizado.querySelector(".hero-card");
    if (tarjetaGanancia && tarjetaActualizada) {
      tarjetaGanancia.setAttribute(
        "aria-label",
        tarjetaActualizada.getAttribute("aria-label")
      );
    }
  }

  function representar(container, estado, esActualRepresentar = () => true) {
    const configuracion = estado.config.selectorGlobal;
    const referencia = configuracion.fechaReferencia || estado.meta.hoyISO;
    const rango = resolverPeriodoRango(configuracion, referencia);
    const puedeCargarMetricas = typeof almacen.fetchMetrics === "function";
    const modelo = crearResumenModelo(estado);
    modelo.metricsLoading = puedeCargarMetricas;
    modelo.metricsUnavailable = !puedeCargarMetricas;
    container.innerHTML = representarResumenVista(modelo);
    vincularCarousels(container);

    container.querySelectorAll("[data-hoy-per]").forEach((boton) => {
      boton.addEventListener("click", () => {
        seleccionarOpcionPeriodo(modelo.config, boton.getAttribute("data-hoy-per"));
        almacen.saveState({ notify: false });
        notificarPeriodoSeleccionado(
          modelo.config,
          modelo.config.fechaReferencia || estado.meta.hoyISO
        );
        alRepresentar();
      });
    });

    container.querySelectorAll("[data-period-step]").forEach((boton) => {
      boton.addEventListener("click", () => {
        const paso = boton.getAttribute("data-period-step");
        moverPeriodoConfigurado(modelo.config, modelo.config, modelo.range, paso, estado.meta.hoyISO);
        almacen.saveState({ notify: false });
        notificarPeriodoSeleccionado(
          modelo.config,
          modelo.config.fechaReferencia || estado.meta.hoyISO
        );
        alRepresentar();
      });
    });
    vincularConfiguracionPeriodo(container, modelo.config, {
      locked: Boolean(modelo.periodCustomizationLockMessage),
      onApply: ({ previousConfiguration } = {}) => {
        bloquearPersonalizacionPeriodo(estado, modelo.config, previousConfiguration);
        mostrarToast(
          obtenerBloqueoPersonalizacionPeriodo(estado, obtenerContextoPeriodo(estado)),
          { duration: 7000, variant: "period" }
        );
      },
      guardar: () => almacen.saveState({ notify: false }),
      representar: alRepresentar
    });
    container.querySelector("[data-period-restore]")?.addEventListener("click", () => {
      const vuelveAlAnterior = Boolean(estado.config.periodCustomizationPrevious);
      if (!restaurarPersonalizacionPeriodo(estado, obtenerContextoPeriodo(estado))) {
        mostrarToast("No puedes volver a las fechas anteriores: el período ya tiene movimientos o está cerrado.");
        alRepresentar();
        return;
      }
      almacen.saveState({ notify: false });
      mostrarToast(
        vuelveAlAnterior
          ? "Se restauró la configuración anterior del período."
          : "Se restableció el período de calendario.",
        {
        duration: 4500,
        variant: "period"
        }
      );
      alRepresentar();
    });
    container.querySelector("#btnHoyVerAgenda")?.addEventListener("click", () => {
      navegar("agenda", "citas");
    });

    container.querySelectorAll("[data-summary-complete]").forEach((boton) => {
      boton.addEventListener("click", (evento) => {
        evento.stopPropagation();
        const identificador = boton.getAttribute("data-summary-complete");
        const completado = markCitaCompletado(estado, identificador);
        if (!completado) return;
        const persona = estado.pacientes.find((p) => p.id === completado.appointment.pacienteId);
        almacen.addAudit(
          "Cita realizada",
          persona?.nombre || "Cliente",
          completado.previousStatus,
          "realizada"
        );
        almacen.saveState({ notify: false });
        mostrarToast("Cita marcada como realizada");
        alRepresentar();
      });
    });

    container.querySelectorAll("[data-summary-collect]").forEach((boton) => {
      boton.addEventListener("click", (evento) => {
        evento.stopPropagation();
        modals?.openIngresoModal(boton.getAttribute("data-summary-collect"), null);
      });
    });

    vincularTecladoActivation(container, "[data-summary-open-cita]", (el) => {
      modals?.openCitaModal(el.getAttribute("data-summary-open-cita"), estado.meta.hoyISO);
    });

    if (puedeCargarMetricas) {
      void cargarMetricas(rango.start, rango.end, configuracion.opcion).then((servidorMetricas) => {
        if (!esActualRepresentar()) return;
        const modeloActualizado = crearResumenModelo(estado, servidorMetricas);
        modeloActualizado.metricsUnavailable = !servidorMetricas;
        actualizarMetricas(container, modeloActualizado);
      });
    }
  }

  return { render: representar };
}
