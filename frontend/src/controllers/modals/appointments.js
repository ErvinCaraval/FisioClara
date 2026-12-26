import { PAGO_METHODS } from "../../config/constants.js";
import { descargarICS } from "../../core/dom.js";
import { formatearCOP } from "../../core/formatters.js";
import { agregarDiasISO, formatearFechaCorto } from "../../core/periods.js";
import { obtenerAlmacen } from "../../core/store.js";
import { representarPlantilla } from "../../core/templates.js";
import { esValidoISOFecha } from "../../domain/dates.js";
import {
  obtenerCitaConflicts,
  obtenerCitaDuracion,
  obtenerCitaIntervalo,
  obtenerCitaPrecio,
  obtenerCitaSerieConflicts,
  obtenerCitaServicioIds,
  obtenerFinHora,
  obtenerServicioPrecio,
  obtenerRecurrenteCitaDates,
  MAX_RECURRENTE_CITAS,
  conciliarCitaSeries
} from "../../domain/appointments.js";
import { obtenerMontoRecibidoForCita, obtenerPendienteMonto } from "../../domain/payments.js";
import { abrirPanel } from "../../ui/modal.js";
import { mostrarToast } from "../../ui/toast.js";
import { guardarCita } from "./appointment-save.js";

const CITA_STATUSES = [
  { value: "programada", label: "Programada" },
  { value: "confirmada", label: "Confirmada" },
  { value: "realizada", label: "Realizada" },
  { value: "cancelada", label: "Cancelada" },
  { value: "no_asistio", label: "No asistió" }
];

const diasSemana = [
  { value: 1, label: "Lun" },
  { value: 2, label: "Mar" },
  { value: 3, label: "Mié" },
  { value: 4, label: "Jue" },
  { value: 5, label: "Vie" },
  { value: 6, label: "Sáb" },
  { value: 0, label: "Dom" }
];

function diaSemanaForFecha(fecha) {
  return new Date(`${fecha}T00:00:00Z`).getUTCDay();
}

function construirServicioOpcionesDatos(servicios, persona, seleccionadoServicioIds) {
  const seleccionadoIds = new Set(seleccionadoServicioIds);
  const permitidoIds = new Set([...(persona?.servicioIds || []), ...seleccionadoServicioIds]);
  const items = servicios
    .filter((servicio) => permitidoIds.has(servicio.id))
    .map((servicio) => ({
      id: servicio.id,
      checked: seleccionadoIds.has(servicio.id),
      name: servicio.nombre,
      priceFormatted: formatearCOP(obtenerServicioPrecio(servicio)),
      duration: servicio.duracionMin
    }));

  return {
    hasServices: items.length > 0,
    hasServiceCatalog: servicios.length > 0,
    services: items
  };
}

/**
 * Abre el modal para agendar una nueva cita o editar una existente (individual o en serie).
 * @param {string|null} citaIdentificador ID de la cita a editar o `null` para crear una nueva.
 * @param {string} [predeterminadoFecha] Fecha ISO inicial sugerida.
 * @param {{onRender?: Function, onCreatePerson?: Function|null}} [opciones]
 * @returns {void}
 */
export function abrirCitaModal(citaIdentificador, predeterminadoFecha, {
  onRender: alRepresentar = () => {},
  onCreatePerson: alCrearPersona = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const existente = citaIdentificador ? estado.citas.find((c) => c.id === citaIdentificador) : null;
  const existenteSeries = existente?.serieId
    ? estado.seriesCitas?.find((series) => series.id === existente.serieId)
    : null;
  const seriesCitaCantidad = existenteSeries
    ? estado.citas.filter((cita) => cita.serieId === existenteSeries.id).length
    : 0;
  const pac = existente ? estado.pacientes.find((p) => p.id === existente.pacienteId) : null;
  const fechaInicializar = existente ? existente.fecha : predeterminadoFecha || estado.meta.hoyISO;
  const activos = estado.pacientes.filter((p) => p.activo || (existente && p.id === existente.pacienteId));

  const pagosRecibidos = existente ? obtenerMontoRecibidoForCita(estado.cobros, existente.id) : 0;
  const saldoPendiente = existente ? obtenerPendienteMonto(existente, estado.cobros) : 0;
  const inicialServicioIds = existente
    ? obtenerCitaServicioIds(existente)
    : [activos[0]?.servicioIds?.[0]].filter(Boolean);
  const valorInicializar = existente ? existente.valor : obtenerCitaPrecio(estado.servicios, inicialServicioIds);
  const medioInicializar = PAGO_METHODS[0];
  const servicioOpciones = construirServicioOpcionesDatos(estado.servicios, pac || activos[0], inicialServicioIds);

  let confirmarDel = false;

  const html = representarPlantilla("modal-appointment", {
    title: existente ? "Editar cita" : "Nueva cita",
    hasPatients: activos.length > 0,
    patients: activos.map((p) => ({
      id: p.id,
      name: p.nombre,
      selected: (existente ? existente.pacienteId : activos[0]?.id) === p.id
    })),
    hasServices: servicioOpciones.hasServices,
    hasServiceCatalog: servicioOpciones.hasServiceCatalog,
    services: servicioOpciones.services,
    defaultDate: fechaInicializar,
    defaultRecurrenceEnd: agregarDiasISO(fechaInicializar, 28),
    weekdays: diasSemana.map((dia) => ({
      ...dia,
      selected: dia.value === diaSemanaForFecha(fechaInicializar)
    })),
    maxSeriesAppointments: MAX_RECURRENTE_CITAS,
    defaultStart: existente ? existente.inicio : "16:00",
    defaultValue: valorInicializar,
    valueHelp: existente
      ? "Se conserva el valor guardado. Cambiar los servicios recalcula el total."
      : "Se calcula con los servicios seleccionados; puedes ajustarlo para esta cita.",
    isEdit: Boolean(existente),
    hasSeries: Boolean(existenteSeries && seriesCitaCantidad > 1),
    seriesAppointmentCount: seriesCitaCantidad,
    statuses: CITA_STATUSES.map((st) => ({
      ...st,
      selected: existente?.estado === st.value
    })),
    paymentsReceivedFormatted: formatearCOP(Math.max(0, pagosRecibidos)),
    paymentBalanceFormatted: formatearCOP(saldoPendiente),
    paymentDateDefault: estado.meta.hoyISO,
    methods: PAGO_METHODS.map((nombre) => ({ name: nombre, selected: nombre === medioInicializar })),
    defaultPaymentAmount: valorInicializar,
    defaultPlace: existente ? existente.lugar : activos[0]?.direccion || "Domicilio",
    defaultNote: existente ? existente.nota || "" : "",
    submitLabel: existente ? "Guardar cambios" : "Agendar cita"
  });

  abrirPanel(html, (panel, cerrar) => {
    let esCobrada = false;
    let seleccionadoMedio = medioInicializar;
    let montoPagadoTouched = false;
    let servicioSeleccionTouched = false;
    let citaValorTouched = false;

    const establecerCobradaInterfaz = (flag) => {
      esCobrada = flag;
      panel.querySelectorAll("[data-cit-pago]").forEach((btn) => {
        const seleccionado = btn.getAttribute("data-cit-pago") === (flag ? "cobrada" : "pendiente");
        btn.classList.toggle("selected", seleccionado);
        btn.setAttribute("aria-pressed", String(seleccionado));
      });
      const adicional = panel.querySelector("#citPagoExtra");
      if (adicional) adicional.classList.toggle("hidden", !flag);
      if (flag && !montoPagadoTouched) {
        const payEl = panel.querySelector("#citMontoPagado");
        if (payEl) payEl.value = panel.querySelector("#citValor").value;
      }
      actualizarRecurrenciaFields();
    };

    const recurrenciaEl = panel.querySelector("#citRepetir");
    const recurrenciaFields = panel.querySelector("#citRecFields");
    const recurrenciaVistaPreviaEl = panel.querySelector("#citRecPreviewText");
    const recurrenciaFechaEl = panel.querySelector("#citFecha");
    const recurrenciaFinFechaEl = panel.querySelector("#citRecEndDate");
    let recurrenciaDiasSemanaTouched = false;
    const seleccionEstadoFechas = new Set();
    const seleccionPagoFechas = new Set();
    let alcanceFechasInicializado = false;

    const obtenerFechasRecurrencia = () => obtenerRecurrenteCitaDates({
      startDate: recurrenciaFechaEl?.value,
      intervalWeeks: panel.querySelector("#citRecInterval")?.value,
      weekdays: [...panel.querySelectorAll("[data-cit-weekday]:checked")].map((entrada) => entrada.value),
      endMode: panel.querySelector('input[name="citRecEnd"]:checked')?.value,
      count: panel.querySelector("#citRecCount")?.value,
      endDate: recurrenciaFinFechaEl?.value
    });

    const renderizarOpcionesFecha = (contenedor, fechas, seleccionadas) => {
      if (!contenedor) return;
      contenedor.innerHTML = representarPlantilla("modal-appointment-repeat-date-options", {
        dates: fechas.map((date) => ({
          date,
          label: formatearFechaCorto(date),
          checked: seleccionadas.has(date)
        }))
      });
    };

    const actualizarAlcancesRepeticion = (fechas) => {
      const disponibles = new Set(fechas);
      for (const seleccion of [seleccionEstadoFechas, seleccionPagoFechas]) {
        for (const fecha of seleccion) {
          if (!disponibles.has(fecha)) seleccion.delete(fecha);
        }
      }
      if (!alcanceFechasInicializado && fechas.length) {
        seleccionEstadoFechas.add(fechas[0]);
        seleccionPagoFechas.add(fechas[0]);
        alcanceFechasInicializado = true;
      }
      renderizarOpcionesFecha(panel.querySelector("#citRecStatusDates"), fechas, seleccionEstadoFechas);
      renderizarOpcionesFecha(panel.querySelector("#citRecPaymentDates"), fechas, seleccionPagoFechas);

      const estadoScope = panel.querySelector("#citRecStatusScope")?.value || "all";
      panel.querySelector("#citRecStatusDates")?.classList.toggle("hidden", estadoScope !== "selected");
      const paymentScope = panel.querySelector("#citRecPaymentScope")?.value || "first";
      panel.querySelector("#citRecPaymentDates")?.classList.toggle("hidden", paymentScope !== "selected");
    };

    const actualizarAyudaPagoRepetido = (fechas) => {
      const ayuda = panel.querySelector("#citRecPaymentHelp");
      if (!ayuda) return;
      const scope = panel.querySelector("#citRecPaymentScope")?.value || "first";
      if (!recurrenciaEl?.checked) {
        ayuda.textContent = "Este cobro se registra para esta cita.";
      } else if (scope === "first") {
        ayuda.textContent = "Se registrará un cobro únicamente para la primera cita.";
      } else if (scope === "all") {
        ayuda.textContent = `Se registrará un cobro por cada una de las ${fechas.length} citas.`;
      } else if (scope === "selected") {
        const selectedCount = seleccionPagoFechas.size;
        ayuda.textContent = `Se registrará un cobro por cada cita marcada (${selectedCount} seleccionadas).`;
      } else {
        ayuda.textContent = "No se registrará ningún cobro; las citas quedarán pendientes.";
      }
    };

    const estadoParaFecha = (fecha) => {
      const scope = panel.querySelector("#citRecStatusScope")?.value || "all";
      if (scope === "none" || (scope === "selected" && !seleccionEstadoFechas.has(fecha))) {
        return "programada";
      }
      return panel.querySelector("#citRecStatus")?.value || "programada";
    };

    const actualizarRecurrenciaVistaPrevia = () => {
      if (!recurrenciaVistaPreviaEl || !recurrenciaFechaEl) {
        comprobarConflicto();
        return;
      }
      const dates = obtenerFechasRecurrencia();
      actualizarAlcancesRepeticion(dates || []);
      if (!dates) {
        recurrenciaVistaPreviaEl.textContent =
          `Revisa los días y la fecha final. La serie debe tener al menos 2 citas y máximo ${MAX_RECURRENTE_CITAS}.`;
        actualizarAyudaPagoRepetido([]);
        comprobarConflicto();
        return;
      }
      const mostradoDates = dates.slice(0, 4).map(formatearFechaCorto);
      const moreDates = dates.length > mostradoDates.length ? ` y ${dates.length - mostradoDates.length} más` : "";
      recurrenciaVistaPreviaEl.textContent =
        `${dates.length} citas: ${mostradoDates.join(", ")}${moreDates}. ` +
        `La última será el ${formatearFechaCorto(dates[dates.length - 1])}.`;
      actualizarAyudaPagoRepetido(dates);
      comprobarConflicto();
    };

    const actualizarRecurrenciaFields = () => {
      const esRepeating = Boolean(recurrenciaEl?.checked);
      recurrenciaFields?.classList.toggle("hidden", !esRepeating);
      const finModo = panel.querySelector('input[name="citRecEnd"]:checked')?.value;
      const cantidadEntrada = panel.querySelector("#citRecCount");
      const finFechaEntrada = panel.querySelector("#citRecEndDate");
      if (cantidadEntrada) {
        cantidadEntrada.readOnly = finModo !== "count";
        cantidadEntrada.setAttribute("aria-disabled", String(finModo !== "count"));
      }
      if (finFechaEntrada) {
        finFechaEntrada.readOnly = finModo !== "date";
        finFechaEntrada.setAttribute("aria-disabled", String(finModo !== "date"));
      }
      if (esRepeating) {
        actualizarRecurrenciaVistaPrevia();
      } else {
        actualizarAlcancesRepeticion([]);
        actualizarAyudaPagoRepetido([]);
        comprobarConflicto();
      }
      const paymentSettings = panel.querySelector("#citRecPaymentSettings");
      paymentSettings?.classList.toggle("hidden", !(esRepeating && esCobrada));
    };

    recurrenciaEl?.addEventListener("change", actualizarRecurrenciaFields);
    recurrenciaFields?.addEventListener("input", actualizarRecurrenciaVistaPrevia);
    recurrenciaFields?.addEventListener("change", (evento) => {
      if (evento.target.matches("[data-cit-weekday]")) recurrenciaDiasSemanaTouched = true;
      actualizarRecurrenciaFields();
    });
    panel.querySelector("#citRecCount")?.addEventListener("focus", () => {
      const radio = panel.querySelector('input[name="citRecEnd"][value="count"]');
      if (radio && !radio.checked) {
        radio.checked = true;
        actualizarRecurrenciaFields();
      }
    });
    panel.querySelector("#citRecEndDate")?.addEventListener("focus", () => {
      const radio = panel.querySelector('input[name="citRecEnd"][value="date"]');
      if (radio && !radio.checked) {
        radio.checked = true;
        actualizarRecurrenciaFields();
      }
    });
    panel.querySelector("#citRecStatusScope")?.addEventListener("change", actualizarRecurrenciaVistaPrevia);
    panel.querySelector("#citRecStatus")?.addEventListener("change", actualizarRecurrenciaVistaPrevia);
    panel.querySelector("#citRecPaymentScope")?.addEventListener("change", actualizarRecurrenciaVistaPrevia);
    panel.querySelector("#citRecStatusDates")?.addEventListener("change", (evento) => {
      const entrada = evento.target.closest("[data-cit-repeat-date]");
      if (!entrada) return;
      if (entrada.checked) seleccionEstadoFechas.add(entrada.value);
      else seleccionEstadoFechas.delete(entrada.value);
      actualizarRecurrenciaVistaPrevia();
    });
    panel.querySelector("#citRecPaymentDates")?.addEventListener("change", (evento) => {
      const entrada = evento.target.closest("[data-cit-repeat-date]");
      if (!entrada) return;
      if (entrada.checked) seleccionPagoFechas.add(entrada.value);
      else seleccionPagoFechas.delete(entrada.value);
      actualizarAyudaPagoRepetido(obtenerFechasRecurrencia() || []);
    });

    panel.querySelectorAll("[data-cit-pago]").forEach((btn) => {
      btn.addEventListener("click", () => {
        establecerCobradaInterfaz(btn.getAttribute("data-cit-pago") === "cobrada");
      });
    });

    panel.querySelectorAll("[data-cit-medio]").forEach((btn) => {
      btn.addEventListener("click", () => {
        panel.querySelectorAll("[data-cit-medio]").forEach((x) => {
          x.classList.remove("selected");
          x.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("selected");
        btn.setAttribute("aria-pressed", "true");
        seleccionadoMedio = btn.getAttribute("data-cit-medio");
      });
    });

    panel.querySelector("#citMontoPagado")?.addEventListener("input", () => {
      montoPagadoTouched = true;
    });

    const obtenerSeleccionadoServicioIds = () =>
      [...panel.querySelectorAll("[data-cit-service]:checked")].map((entrada) =>
        entrada.getAttribute("data-cit-service")
      );

    const actualizarServicioResumen = () => {
      const servicioIds = obtenerSeleccionadoServicioIds();
      const duracion = obtenerCitaDuracion(estado.servicios, servicioIds);
      const tieneRemovedHistoricoServicio =
        existente &&
        obtenerCitaServicioIds(existente).some(
          (servicioIdentificador) => !estado.servicios.some((servicio) => servicio.id === servicioIdentificador)
        );
      panel.querySelector("#citDurationSummary").textContent = servicioIds.length
        ? `${servicioIds.length} ${servicioIds.length === 1 ? "servicio" : "servicios"} · ${duracion} minutos`
        : tieneRemovedHistoricoServicio
          ? "Un servicio anterior ya no está en el catálogo; se conserva el valor histórico."
          : "Selecciona uno o más servicios asignados a este paciente.";
    };

    const actualizarCitaQuote = () => {
      const servicioIds = obtenerSeleccionadoServicioIds();
      panel.querySelector("#citValor").value = obtenerCitaPrecio(estado.servicios, servicioIds);
      if (!montoPagadoTouched) {
        const pagoMonto = panel.querySelector("#citMontoPagado");
        if (pagoMonto) pagoMonto.value = panel.querySelector("#citValor").value;
      }
      actualizarServicioResumen();
    };

    const comprobarConflicto = () => {
      const f = panel.querySelector("#citFecha").value;
      const ini = panel.querySelector("#citInicio").value;
      const servicioIds = obtenerSeleccionadoServicioIds();
      const editAlcance = panel.querySelector("#citEditScope")?.value || "one";
      const destinoSerieCitas = existente?.serieId
        ? estado.citas.filter(
            (cita) =>
              cita.serieId === existente.serieId &&
              (editAlcance === "all" || (editAlcance === "future" && cita.fecha >= existente.fecha))
          )
        : [];
      const editedSeriesIds = existente?.serieId
        ? new Set(destinoSerieCitas.map((cita) => cita.id))
        : new Set([existente?.id].filter(Boolean));
      const citasAComprobar = estado.citas.filter((cita) => !editedSeriesIds.has(cita.id));
      const conservarExistenteDuracion = Boolean(
        existente && panel.querySelector("#citPac").value === existente.pacienteId && !servicioSeleccionTouched
      );
      const anteriorIntervalo = conservarExistenteDuracion
        ? obtenerCitaIntervalo(existente, estado.servicios)
        : null;
      const duracionObjetivo = anteriorIntervalo
        ? anteriorIntervalo.end - anteriorIntervalo.start
        : obtenerCitaDuracion(estado.servicios, servicioIds);
      const conservadoFin = anteriorIntervalo
        ? obtenerFinHora(ini, duracionObjetivo)
        : undefined;
      const finCalculado = conservadoFin ?? obtenerFinHora(ini, duracionObjetivo);
      const cuadro = panel.querySelector("#citConflictBox");
      if (ini && servicioIds.length > 0 && !finCalculado) {
        cuadro.textContent = "La cita termina después de la medianoche; ajusta la hora o los servicios.";
        cuadro.classList.remove("hidden");
        return;
      }
      const candidato = {
        fecha: f,
        inicio: ini,
        servicioIds,
        fin: conservadoFin,
        estado: panel.querySelector("#citEstado")?.value || existente?.estado || "programada"
      };
      let fechas = [f];
      if (recurrenciaEl?.checked) {
        fechas = obtenerFechasRecurrencia() || [];
      } else if (existente?.serieId && editAlcance !== "one" && esValidoISOFecha(f)) {
        const desplazamientoDias = Math.round(
          (Date.parse(`${f}T00:00:00Z`) - Date.parse(`${existente.fecha}T00:00:00Z`)) / 86_400_000
        );
        fechas = destinoSerieCitas.map((cita) => agregarDiasISO(cita.fecha, desplazamientoDias));
      }
      const esRevisionMultiple = recurrenciaEl?.checked || (existente?.serieId && editAlcance !== "one");
      const overlap = esRevisionMultiple
        ? obtenerCitaSerieConflicts(
            citasAComprobar,
            fechas,
            candidato,
            estado.servicios,
            recurrenciaEl?.checked ? estadoParaFecha : () => candidato.estado
          )
        : obtenerCitaConflicts(citasAComprobar, candidato, estado.servicios, existente?.id);
      if (overlap.length) {
        const fechasConflicto = [...new Set(overlap.map((conflicto) => conflicto.fecha))]
          .slice(0, 3)
          .map(formatearFechaCorto);
        cuadro.textContent = esRevisionMultiple
          ? `La serie se cruza con otras citas el ${fechasConflicto.join(", ")}${overlap.length > 3 ? ` y ${overlap.length - 3} más` : ""}.`
          : `Ese horario se cruza con otra cita del ${formatearFechaCorto(f)}.`;
        cuadro.classList.remove("hidden");
      } else {
        cuadro.classList.add("hidden");
      }
    };

    const actualizarEditAlcanceAyuda = () => {
      if (!existenteSeries) return;
      const alcance = panel.querySelector("#citEditScope")?.value || "one";
      const afectadoCantidad =
        alcance === "all"
          ? seriesCitaCantidad
          : alcance === "future"
            ? estado.citas.filter(
                (cita) =>
                  cita.serieId === existenteSeries.id && cita.fecha >= existente.fecha
              ).length
            : 1;
      const ayuda = panel.querySelector("#citEditScopeHelp");
      if (ayuda) {
        const etiqueta = afectadoCantidad === 1 ? "cita" : "citas";
        ayuda.textContent = `Se actualizarán ${afectadoCantidad} ${etiqueta}. Los pagos registrados no cambian.`;
      }
    };

    const seleccionarPacienteEnFormulario = (paciente) => {
      if (!paciente) return;
      const selectorPaciente = panel.querySelector("#citPac");
      if (!selectorPaciente) return;
      if (![...selectorPaciente.options].some((opt) => opt.value === paciente.id)) {
        const opcion = document.createElement("option");
        opcion.value = paciente.id;
        opcion.textContent = paciente.nombre;
        selectorPaciente.append(opcion);
      }
      selectorPaciente.classList.remove("hidden");
      selectorPaciente.closest(".field-group")?.querySelector(".callout-warn")?.remove();
      selectorPaciente.value = paciente.id;
      servicioSeleccionTouched = true;
      panel.querySelector("#citLugar").value = paciente.direccion || "Domicilio";
      const siguienteOpciones = construirServicioOpcionesDatos(
        estado.servicios,
        paciente,
        paciente.servicioIds?.slice(0, 1) || []
      );
      panel.querySelector("#citServices").innerHTML = representarPlantilla("modal-appointment-services", siguienteOpciones);
      actualizarCitaQuote();
      actualizarRecurrenciaVistaPrevia();
    };

    const abrirNuevoPersonaFlow = () => {
      if (alCrearPersona) {
        alCrearPersona((nuevoPaciente) => {
          seleccionarPacienteEnFormulario(nuevoPaciente);
        });
      }
    };

    panel.querySelector("#btnInlineNewPersona").addEventListener("click", abrirNuevoPersonaFlow);
    panel.querySelector("#btnModalCreateFirstPerson")?.addEventListener("click", abrirNuevoPersonaFlow);

    const estadoEl = panel.querySelector("#citEstado");
    const pagadoCancelarWarnEl = panel.querySelector("#citPaidCancelWarn");
    const sincronizacionCancelarWarning = () => {
      if (!estadoEl || !pagadoCancelarWarnEl) return;
      const esCancelado = estadoEl.value === "cancelada" || estadoEl.value === "no_asistio";
      pagadoCancelarWarnEl.classList.toggle("hidden", !(esCancelado && pagosRecibidos > 0));
    };
    estadoEl?.addEventListener("change", sincronizacionCancelarWarning);
    sincronizacionCancelarWarning();

    panel.querySelector("#citPac").addEventListener("change", (e) => {
      const p = estado.pacientes.find((x) => x.id === e.target.value);
      if (p) {
        servicioSeleccionTouched = true;
        panel.querySelector("#citLugar").value = p.direccion || "Domicilio";
        const siguienteOpciones = construirServicioOpcionesDatos(estado.servicios, p, p.servicioIds?.slice(0, 1) || []);
        panel.querySelector("#citServices").innerHTML = representarPlantilla("modal-appointment-services", siguienteOpciones);
        actualizarCitaQuote();
        actualizarRecurrenciaVistaPrevia();
      }
    });

    panel.querySelector("#citServices").addEventListener("change", (evento) => {
      if (!evento.target.matches("[data-cit-service]")) return;
      servicioSeleccionTouched = true;
      actualizarCitaQuote();
      actualizarRecurrenciaVistaPrevia();
    });

    panel.querySelector("#citValor").addEventListener("input", (e) => {
      citaValorTouched = true;
      const pagoMonto = panel.querySelector("#citMontoPagado");
      if (!montoPagadoTouched && pagoMonto) pagoMonto.value = e.target.value;
    });

    panel.querySelector("#citFecha").addEventListener("change", () => {
      if (!recurrenciaDiasSemanaTouched && esValidoISOFecha(recurrenciaFechaEl.value)) {
        const seleccionadoDiaSemana = diaSemanaForFecha(recurrenciaFechaEl.value);
        panel.querySelectorAll("[data-cit-weekday]").forEach((entrada) => {
          entrada.checked = Number(entrada.value) === seleccionadoDiaSemana;
        });
      }
      if (recurrenciaFinFechaEl && esValidoISOFecha(recurrenciaFechaEl.value) && recurrenciaFinFechaEl.value < recurrenciaFechaEl.value) {
        recurrenciaFinFechaEl.value = agregarDiasISO(recurrenciaFechaEl.value, 28);
      }
      actualizarRecurrenciaVistaPrevia();
    });
    panel.querySelector("#citInicio").addEventListener("change", actualizarRecurrenciaVistaPrevia);
    panel.querySelector("#citEditScope")?.addEventListener("change", () => {
      actualizarEditAlcanceAyuda();
      comprobarConflicto();
    });
    actualizarRecurrenciaFields();
    actualizarEditAlcanceAyuda();

    actualizarServicioResumen();
    comprobarConflicto();

    panel.querySelector("#btnGuardarCita").addEventListener("click", () =>
      guardarCita({
        sheet: panel,
        state: estado,
        existing: existente,
        close: cerrar,
        getSelectedServiceIds: obtenerSeleccionadoServicioIds,
        isPaid: esCobrada,
        selectedPaymentMethod: seleccionadoMedio,
        serviceSelectionTouched: servicioSeleccionTouched,
        appointmentValueTouched: citaValorTouched,
        store: almacen,
        onRender: alRepresentar
      })
    );

    panel.querySelector("#btnIcsCita")?.addEventListener("click", () => {
      descargarICS(existente, pac);
      mostrarToast("Archivo .ics descargado");
    });

    panel.querySelector("#btnEliminarCita")?.addEventListener("click", (e) => {
      if (!confirmarDel) {
        confirmarDel = true;
        e.target.textContent = "Confirmar eliminación";
        return;
      }
      estado.citas = estado.citas.filter((c) => c.id !== existente.id);
      conciliarCitaSeries(estado);
      almacen.addAudit("Cita eliminada", `${pac ? pac.nombre : ""} ${existente.fecha}`, existente.inicio, "Eliminada");
      almacen.saveState();
      cerrar();
      mostrarToast("Cita eliminada; los movimientos de dinero se conservaron");
      alRepresentar();
    });
  });
}
