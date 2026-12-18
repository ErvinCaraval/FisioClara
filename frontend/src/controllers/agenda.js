import { AGENDA_TABS } from "../config/constants.js";
import { vincularCarousels, vincularTecladoActivation } from "../core/dom.js";
import { obtenerAlmacen } from "../core/store.js";
import { markCitaCompletado } from "../domain/appointments.js";
import { crearAgendaModelo } from "../presenters/agenda.js";
import { mostrarToast } from "../ui/toast.js";
import { representarAgendaVista } from "../views/agenda.js";
import {
  moverPeriodoConfigurado,
  notificarPeriodoSeleccionado,
  seleccionarOpcionPeriodo
} from "../core/period-config.js";

/**
 * Crea el controlador de la sección Agenda (citas, personas y servicios).
 * @param {{store?: Object, modals: Object, onRender: Function}} opciones
 * @returns {{render: Function, setAgendaTab: Function, getHeaderMeta: Function}}
 */
export function crearAgendaControlador({ store: almacen = obtenerAlmacen(), modals, onRender: alRepresentar }) {
  let agendaPestana = "citas";
  let personaBuscar = "";
  let estadoFiltrar = "todas";

  function establecerAgendaPestana(pestana) {
    agendaPestana = AGENDA_TABS.includes(pestana) ? pestana : "citas";
  }

  function obtenerEncabezadoMeta() {
    const subtitles = {
      citas: "Agenda · Gestión de citas",
      personas: "Agenda · Personas y clientes",
      servicios: "Agenda · Servicios y tarifas"
    };
    return {
      title: "Agenda",
      subtitle: subtitles[agendaPestana] || subtitles.citas,
      canGoBack: false
    };
  }

  function representar(container, estado) {
    const selector = estado.config.selectorGlobal;
    const vistaModo = selector.opcion || "7d";
    const seleccionadoFecha = selector.fechaReferencia || estado.meta.hoyISO;
    const modelo = crearAgendaModelo(estado, {
      tab: agendaPestana,
      viewMode: vistaModo,
      selectedDate: seleccionadoFecha,
      personSearch: personaBuscar,
      estadoFiltrar
    });

    container.innerHTML = representarAgendaVista(modelo);

    container.querySelectorAll("[data-ag-tab]").forEach((boton) => {
      boton.addEventListener("click", () => {
        establecerAgendaPestana(boton.getAttribute("data-ag-tab"));
        alRepresentar();
      });
    });

    if (agendaPestana === "servicios") {
      container.querySelector("#btnAddServicio")?.addEventListener("click", () => {
        modals.openServicioModal(null);
      });
      container.querySelectorAll("[data-edit-srv]").forEach((boton) => {
        boton.addEventListener("click", () => modals.openServicioModal(boton.getAttribute("data-edit-srv")));
      });
      return;
    }

    if (agendaPestana === "personas") {
      container.querySelector("#agPacSearch")?.addEventListener("input", (evento) => {
        const desplazarTop = container.scrollTop;
        const selStart = evento.target.selectionStart;
        const selEnd = evento.target.selectionEnd;
        personaBuscar = evento.target.value;
        representar(container, estado);
        container.scrollTop = desplazarTop;
        const entrada = container.querySelector("#agPacSearch");
        if (entrada) {
          entrada.focus({ preventScroll: true });
          const start = typeof selStart === "number" ? Math.min(selStart, personaBuscar.length) : personaBuscar.length;
          const end = typeof selEnd === "number" ? Math.min(selEnd, personaBuscar.length) : start;
          entrada.setSelectionRange(start, end);
        }
      });

      container.querySelector("#btnNewPersona")?.addEventListener("click", () => {
        modals.openPersonaModal(null);
      });
      container.querySelectorAll("[data-edit-persona]").forEach((elemento) => {
        elemento.addEventListener("click", () =>
          modals.openPersonaModal(elemento.getAttribute("data-edit-persona"))
        );
      });
      container.querySelectorAll("[data-del-persona]").forEach((boton) => {
        boton.addEventListener("click", () =>
          modals.openConfirmDeletePersonaModal(boton.getAttribute("data-del-persona"))
        );
      });
      return;
    }

    container.querySelectorAll("[data-agenda-view]").forEach((boton) => {
      boton.addEventListener("click", () => {
        seleccionarOpcionPeriodo(selector, boton.getAttribute("data-agenda-view"));
        almacen.saveState({ notify: false });
        notificarPeriodoSeleccionado(selector, selector.fechaReferencia || estado.meta.hoyISO);
        representar(container, estado);
      });
    });

    container.querySelectorAll("[data-agenda-status-filter]").forEach((boton) => {
      boton.addEventListener("click", () => {
        estadoFiltrar = boton.getAttribute("data-agenda-status-filter");
        representar(container, estado);
      });
    });
    container.querySelectorAll("[data-period-step]").forEach((boton) => {
      boton.addEventListener("click", () => {
        moverPeriodoConfigurado(
          modelo.periodConfig,
          selector,
          modelo.range,
          boton.getAttribute("data-period-step"),
          estado.meta.hoyISO
        );
        almacen.saveState({ notify: false });
        notificarPeriodoSeleccionado(selector, selector.fechaReferencia || estado.meta.hoyISO);
        representar(container, estado);
      });
    });
    container.querySelector("#btnNewCitaAgenda")?.addEventListener("click", () => {
      modals.openCitaModal(null, seleccionadoFecha);
    });

    container.querySelectorAll("[data-agenda-complete]").forEach((boton) => {
      boton.addEventListener("click", (evento) => {
        evento.stopPropagation();
        const completado = markCitaCompletado(estado, boton.getAttribute("data-agenda-complete"));
        if (!completado) return;
        const persona = estado.pacientes.find((p) => p.id === completado.appointment.pacienteId);
        almacen.addAudit("Cita realizada", persona?.nombre || "Cliente", completado.previousStatus, "realizada");
        almacen.saveState({ notify: false });
        mostrarToast("Cita marcada como realizada");
        representar(container, estado);
      });
    });

    container.querySelectorAll("[data-agenda-collect]").forEach((boton) => {
      boton.addEventListener("click", (evento) => {
        evento.stopPropagation();
        modals.openIngresoModal(boton.getAttribute("data-agenda-collect"), null);
      });
    });

    vincularTecladoActivation(container, "[data-edit-cita]", (elemento) => {
      modals.openCitaModal(elemento.getAttribute("data-edit-cita"), seleccionadoFecha);
    });
    container.querySelectorAll("button[data-edit-cita]").forEach((boton) => {
      boton.addEventListener("click", () =>
        modals.openCitaModal(boton.getAttribute("data-edit-cita"), seleccionadoFecha)
      );
    });

    vincularCarousels(container);
  }

  return {
    render: representar,
    setAgendaTab: establecerAgendaPestana,
    getHeaderMeta: obtenerEncabezadoMeta
  };
}
