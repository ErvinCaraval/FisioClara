import { agregarDiasISO, formatearFechaCorto } from "../../core/periods.js";
import {
  asegurarPeriodoAbierto,
  buscarPeriodoCerradoSuperpuesto,
  obtenerContextoPeriodo
} from "../../core/financial-periods.js";
import { obtenerAlmacen } from "../../core/store.js";
import {
  obtenerCitaConflicts,
  obtenerCitaDuracion,
  obtenerCitaIntervalo,
  obtenerCitaServicioIds,
  obtenerCitaSerieConflicts,
  obtenerFinHora,
  obtenerRecurrenteCitaDates,
  MAX_RECURRENTE_CITAS,
  conciliarCitaSeries
} from "../../domain/appointments.js";
import { esValidoISOFecha } from "../../domain/dates.js";
import { leerEnteroSeguro } from "../../domain/validation.js";
import { confirmarDialog } from "../../ui/modal.js";
import { mostrarToast } from "../../ui/toast.js";

const DIA_MS = 24 * 60 * 60 * 1000;

function diasEntre(inicio, fin) {
  return Math.round((Date.parse(`${fin}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / DIA_MS);
}

function shiftDiaSemana(diaSemana, diaDesplazamiento) {
  return ((diaSemana + (diaDesplazamiento % 7)) % 7 + 7) % 7;
}

function validarFechasFueraDePeriodosCerrados(cambios, estado, toast) {
  for (const { fecha, fechaAnterior = null } of cambios) {
    if (fecha === fechaAnterior) continue;
    const periodo = buscarPeriodoCerradoSuperpuesto(estado.periodosFinancieros, {
      id: null,
      inicio: fecha,
      fin: fecha
    });
    if (!periodo) continue;
    toast(
      `No se puede guardar una cita el ${formatearFechaCorto(fecha)} porque pertenece al período cerrado "${periodo.etiqueta}". No se guardaron cambios.`
    );
    return false;
  }
  return true;
}

function actualizarSeriesForUnicoEdit(estado, seriesIdentificador) {
  conciliarCitaSeries(estado);
  const series = estado.seriesCitas?.find((elemento) => elemento.id === seriesIdentificador);
  if (!series) return;
  const members = estado.citas
    .filter((cita) => cita.serieId === seriesIdentificador)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (series.fin.tipo === "cantidad") series.fin.cantidad = members.length;
  series.fechaInicio = members[0].fecha;
}

/**
 * Valida y guarda una cita nueva, su serie recurrente o la edición de una cita/serie existente.
 * @param {Object} opciones Referencias al panel modal, estado, callbacks de cierre/render y tienda.
 * @returns {Promise<void>}
 */
export async function guardarCita({
  sheet: panel,
  state: estado,
  existing: existente,
  close: cerrar,
  getSelectedServiceIds: obtenerSeleccionadoServicioIds,
  isPaid: esPagado,
  selectedPaymentMethod: seleccionadoPagoMetodo,
  serviceSelectionTouched: servicioSeleccionTouched,
  appointmentValueTouched: citaValorTouched,
  store: almacen = obtenerAlmacen(),
  toast = mostrarToast,
  confirm: confirmar = confirmarDialog,
  onRender: alRepresentar = () => {}
}) {
  const pacienteIdentificador = panel.querySelector("#citPac").value;
  const checkedServicioIds = obtenerSeleccionadoServicioIds();
  const existenteServicioIds = existente ? obtenerCitaServicioIds(existente) : [];
  const conservarExistenteSeleccion = Boolean(
    existente && pacienteIdentificador === existente.pacienteId && !servicioSeleccionTouched
  );
  const servicioIds = conservarExistenteSeleccion ? existenteServicioIds : checkedServicioIds;
  const paciente = estado.pacientes.find((elemento) => elemento.id === pacienteIdentificador);
  const seleccionadoServicios = estado.servicios.filter((servicio) => servicioIds.includes(servicio.id));
  const fecha = panel.querySelector("#citFecha").value;
  const inicio = panel.querySelector("#citInicio").value;
  const valor =
    conservarExistenteSeleccion && !citaValorTouched
      ? Number(existente.valor)
      : leerEnteroSeguro(panel.querySelector("#citValor").value);
  const lugar = panel.querySelector("#citLugar").value.trim() || "Domicilio";
  const note = panel.querySelector("#citNota").value.trim();
  const pagadoMonto = leerEnteroSeguro(panel.querySelector("#citMontoPagado")?.value ?? "");
  const duracion = obtenerCitaDuracion(estado.servicios, servicioIds);
  const allServiciosDisponible = seleccionadoServicios.length === servicioIds.length;
  const anteriorIntervalo = conservarExistenteSeleccion
    ? obtenerCitaIntervalo(existente, estado.servicios)
    : null;
  const anteriorDuracion = anteriorIntervalo ? anteriorIntervalo.end - anteriorIntervalo.start : 0;
  const fin = conservarExistenteSeleccion
    ? obtenerFinHora(inicio, anteriorDuracion)
    : obtenerFinHora(inicio, duracion);

  if (!paciente) {
    toast("Selecciona o agrega un paciente antes de agendar");
    return;
  }

  const asignadoServicioIds = new Set(paciente.servicioIds || []);
  const historicoServicioIds = new Set(
    existente && pacienteIdentificador === existente.pacienteId ? obtenerCitaServicioIds(existente) : []
  );
  if (servicioIds.some((servicioIdentificador) => !asignadoServicioIds.has(servicioIdentificador) && !historicoServicioIds.has(servicioIdentificador))) {
    toast("El paciente no tiene asignado uno de los servicios seleccionados");
    return;
  }
  if (!servicioIds.length || (!allServiciosDisponible && !conservarExistenteSeleccion)) {
    toast(
      estado.servicios.length
        ? "Selecciona uno o más servicios válidos para este paciente"
        : "Crea un servicio en Agenda → Servicios antes de agendar la cita"
    );
    return;
  }
  if (!esValidoISOFecha(fecha) || !fin) {
    toast("Revisa la fecha, la hora y la duración de los servicios");
    return;
  }
  if (!Number.isSafeInteger(valor) || valor <= 0) {
    toast("El valor de la cita debe ser mayor a $0");
    return;
  }

  if (existente) {
    const estadoCita = panel.querySelector("#citEstado").value;
    const originalFecha = existente.fecha;
    const series = existente.serieId
      ? estado.seriesCitas?.find((elemento) => elemento.id === existente.serieId)
      : null;
    const originalSeries = series
      ? { ...series, diasSemana: [...series.diasSemana], fin: { ...series.fin } }
      : null;
    const editAlcance = series ? panel.querySelector("#citEditScope")?.value || "one" : "one";
    const seriesCitas = series
      ? estado.citas.filter((cita) => cita.serieId === series.id)
      : [];
    const destinoCitas =
      editAlcance === "all"
        ? [...seriesCitas].sort((a, b) => a.fecha.localeCompare(b.fecha))
        : editAlcance === "future"
          ? seriesCitas
                .filter((cita) => cita.fecha >= originalFecha)
              .sort((a, b) => a.fecha.localeCompare(b.fecha))
          : [existente];
    const destinoIds = new Set(destinoCitas.map((cita) => cita.id));
    const diaDesplazamiento = diasEntre(originalFecha, fecha);
    const updates = destinoCitas.map((cita) => ({
      appointment: cita,
      next: {
        pacienteId: pacienteIdentificador,
        servicioIds: servicioIds,
        fecha: agregarDiasISO(cita.fecha, diaDesplazamiento),
        inicio: inicio,
        fin: fin,
        valor: valor,
        lugar: lugar,
        nota: note,
        estado: estadoCita
      }
    }));
    if (!validarFechasFueraDePeriodosCerrados(
      updates.map(({ appointment: cita, next: siguiente }) => ({
        fecha: siguiente.fecha,
        fechaAnterior: cita.fecha
      })),
      estado,
      toast
    )) return;
    let citasAComprobar = estado.citas.filter((cita) => !destinoIds.has(cita.id));
    let tieneConflicto = false;
    for (const { appointment: cita, next: siguiente } of updates) {
      if (
        obtenerCitaConflicts(
          citasAComprobar,
          siguiente,
          estado.servicios,
          cita.id
        ).length
      ) {
        tieneConflicto = true;
        break;
      }
      citasAComprobar = [...citasAComprobar, { ...cita, ...siguiente }];
    }
    if (tieneConflicto) {
      toast("Ese horario se cruza con otra cita; revisa la agenda");
      return;
    }

    if (series && editAlcance !== "one" && updates.length > 1) {
      const aceptado = await confirmar({
        title: "Actualizar citas de la serie",
        message: `Se cambiarán ${updates.length} citas. Los pagos registrados se conservarán. ¿Quieres continuar?`,
        confirmLabel: `Actualizar ${updates.length} citas`
      });
      if (!aceptado) return;
    }

    const anterior = `${existente.fecha} ${existente.inicio} (${existente.estado})`;
    updates.forEach(({ appointment: cita, next: siguiente }) => {
      Object.assign(cita, siguiente);
      delete cita.servicioId;
    });

    if (series && editAlcance === "one") {
      delete existente.serieId;
      actualizarSeriesForUnicoEdit(estado, series.id);
    } else if (series && editAlcance === "all" && diaDesplazamiento !== 0) {
      series.fechaInicio = agregarDiasISO(series.fechaInicio, diaDesplazamiento);
      series.diasSemana = series.diasSemana.map((dia) => shiftDiaSemana(dia, diaDesplazamiento));
      if (series.fin.tipo === "fecha") {
        series.fin.fecha = agregarDiasISO(series.fin.fecha, diaDesplazamiento);
      }
    } else if (series && editAlcance === "future") {
      const anteriorCitas = seriesCitas.filter(
        (cita) => cita.fecha < originalFecha
      );
      if (anteriorCitas.length >= 2) {
        anteriorCitas.sort((a, b) => a.fecha.localeCompare(b.fecha));
        series.fechaInicio = anteriorCitas[0].fecha;
        if (series.fin.tipo === "cantidad") series.fin.cantidad = anteriorCitas.length;
        else series.fin.fecha = anteriorCitas[anteriorCitas.length - 1].fecha;
      } else {
        anteriorCitas.forEach((cita) => delete cita.serieId);
        estado.seriesCitas = estado.seriesCitas.filter((elemento) => elemento.id !== series.id);
      }

      if (updates.length >= 2) {
        const siguienteSeries = {
          ...originalSeries,
          id: almacen.genId("serie_cita"),
          fechaInicio: updates[0].next.fecha,
          diasSemana: originalSeries.diasSemana.map((dia) => shiftDiaSemana(dia, diaDesplazamiento)),
          fin: { ...originalSeries.fin }
        };
        if (siguienteSeries.fin.tipo === "cantidad") siguienteSeries.fin.cantidad = updates.length;
        else siguienteSeries.fin.fecha = agregarDiasISO(originalSeries.fin.fecha, diaDesplazamiento);
        updates.forEach(({ appointment: cita }) => {
          cita.serieId = siguienteSeries.id;
        });
        estado.seriesCitas.push(siguienteSeries);
      } else {
        updates.forEach(({ appointment: cita }) => delete cita.serieId);
      }
      conciliarCitaSeries(estado);
    }

    almacen.addAudit(
      series && updates.length > 1 ? "Serie de citas editada" : "Cita editada",
      paciente.nombre,
      anterior,
      `${fecha} ${inicio} (${estadoCita})`
    );
    almacen.saveState();
    cerrar();
    toast(
      updates.length > 1
        ? `Se actualizaron ${updates.length} citas; los pagos registrados no cambiaron`
        : "Cita actualizada; los pagos registrados no cambiaron"
    );
    alRepresentar();
    return;
  }

  const repeat = Boolean(panel.querySelector("#citRepetir")?.checked);
  const finModo = panel.querySelector('input[name="citRecEnd"]:checked')?.value || "count";
  const intervaloWeeks = Number(panel.querySelector("#citRecInterval")?.value || 1);
  const diasSemana = [...(panel.querySelectorAll?.("[data-cit-weekday]:checked") || [])].map((entrada) =>
    Number(entrada.value)
  );
  const solicitadoFinFecha = panel.querySelector("#citRecEndDate")?.value;
  const dates = repeat
    ? obtenerRecurrenteCitaDates({
        startDate: fecha,
        intervalWeeks: intervaloWeeks,
        weekdays: diasSemana,
        endMode: finModo,
        count: Number(panel.querySelector("#citRecCount")?.value),
        endDate: solicitadoFinFecha
      })
    : [fecha];
  if (repeat && !dates) {
    toast(`Revisa la frecuencia y el final de la serie. Puedes agendar entre 2 y ${MAX_RECURRENTE_CITAS} citas.`);
    return;
  }
  if (!dates?.length) {
    toast("No se pudieron generar las fechas de las citas");
    return;
  }
  if (!validarFechasFueraDePeriodosCerrados(
    dates.map((citaFecha) => ({ fecha: citaFecha })),
    estado,
    toast
  )) return;

  const obtenerFechasMarcadas = (selector) =>
    new Set(
      [...(panel.querySelectorAll?.(`${selector} [data-cit-repeat-date]:checked`) || [])]
        .map((entrada) => entrada.getAttribute?.("data-cit-repeat-date") || entrada.value)
        .filter(Boolean)
    );
  const estadoScope = repeat ? panel.querySelector("#citRecStatusScope")?.value || "all" : "none";
  const estadoSeleccionado = panel.querySelector("#citRecStatus")?.value || "programada";
  const estadoFechasMarcadas = obtenerFechasMarcadas("#citRecStatusDates");
  const estadoParaFecha = (citaFecha) =>
    repeat &&
    (estadoScope === "all" || (estadoScope === "selected" && estadoFechasMarcadas.has(citaFecha)))
      ? estadoSeleccionado
      : "programada";
  const conflicts = obtenerCitaSerieConflicts(
    estado.citas,
    dates,
    { fecha, inicio, servicioIds },
    estado.servicios,
    estadoParaFecha
  );

  if (conflicts.length) {
    const conflictoCuadro = panel.querySelector("#citConflictBox");
    const sampleDates = [...new Set(conflicts.slice(0, 3).map((conflicto) => formatearFechaCorto(conflicto.fecha)))].join(
      ", "
    );
    conflictoCuadro.textContent = `La duración del servicio se cruza con otra cita en ${sampleDates}${
      conflicts.length > 3 ? ` y ${conflicts.length - 3} cruces más` : ""
    }.`;
    conflictoCuadro.classList.remove("hidden");
    return;
  }

  const paymentScope = repeat ? panel.querySelector("#citRecPaymentScope")?.value || "first" : "all";
  const paymentDatesMarked = obtenerFechasMarcadas("#citRecPaymentDates");
  const paymentDates = !esPagado
    ? []
    : !repeat || paymentScope === "all"
      ? dates
      : paymentScope === "selected"
        ? dates.filter((citaFecha) => paymentDatesMarked.has(citaFecha))
        : paymentScope === "none"
          ? []
          : dates.slice(0, 1);
  const paymentDateSet = new Set(paymentDates);
  const pagoFecha = esPagado ? panel.querySelector("#citFechaCobro").value : null;
  if (paymentDates.length && (!esValidoISOFecha(pagoFecha) || pagadoMonto === null || pagadoMonto <= 0)) {
    toast("Indica una fecha real y un valor válido para el cobro");
    return;
  }

  if (dates.length > 31) {
    const aceptado = await confirmar({
      title: "Confirmar serie de citas",
      message: `Se crearán ${dates.length} citas a la misma hora. ¿Deseas continuar?`,
      confirmLabel: `Crear ${dates.length} citas`
    });
    if (!aceptado) return;
  }

  let periodoIdPago = null;
  if (paymentDates.length) {
    const contextoPeriodo = obtenerContextoPeriodo(estado);
    const periodo = asegurarPeriodoAbierto(estado, contextoPeriodo);
    if (!periodo) {
      toast("El período seleccionado está cerrado. Elige un período abierto para registrar el cobro.");
      return;
    }
    periodoIdPago = periodo.id;
  }

  const citaIdentificador = almacen.genId("cit");
  let seriesIdentificador = null;
  if (repeat) {
    seriesIdentificador = almacen.genId("serie_cita");
    estado.seriesCitas ||= [];
    estado.seriesCitas.push({
      id: seriesIdentificador,
      fechaInicio: fecha,
      frecuenciaSemanas: intervaloWeeks,
      diasSemana: diasSemana,
      fin:
        finModo === "count"
          ? { tipo: "cantidad", cantidad: dates.length }
          : { tipo: "fecha", fecha: solicitadoFinFecha }
    });
  }
  dates.forEach((citaFecha, indice) => {
    const cita = {
      id: `${citaIdentificador}_${indice + 1}`,
      ...(seriesIdentificador ? { serieId: seriesIdentificador } : {}),
      pacienteId: pacienteIdentificador,
      servicioIds: servicioIds,
      fecha: citaFecha,
      inicio: inicio,
      fin: fin,
      lugar: lugar,
      valor: valor,
      estado: estadoParaFecha(citaFecha),
      nota: note
    };
    estado.citas.push(cita);

    if (paymentDateSet.has(citaFecha)) {
      estado.cobros.push({
        id: almacen.genId("cob"),
        citaId: cita.id,
        ...(periodoIdPago ? { periodoId: periodoIdPago } : {}),
        fecha: pagoFecha,
        monto: pagadoMonto,
        medio: seleccionadoPagoMetodo,
        pagador: paciente.pagador === "El mismo paciente" ? paciente.nombre : paciente.pagador,
        nota: note || `Cita ${inicio}`,
        esDevolucion: false
      });
    }
  });

  almacen.addAudit(
    "Cita agendada",
    `${paciente.nombre}${dates.length > 1 ? ` (${dates.length} citas)` : ""}`,
    "—",
    `${fecha} ${inicio}${paymentDates.length ? ` · ${paymentDates.length} cobro(s)` : ""}`
  );
  almacen.saveState();
  cerrar();
  toast(
    dates.length > 1
      ? paymentDates.length
        ? `${dates.length} citas agendadas; cobros registrados para ${paymentDates.length}`
        : `${dates.length} citas agendadas`
      : paymentDates.length
        ? "Cita agendada e ingreso sumado en Dinero"
        : "Cita agendada y visible en Ingresos por cobrar"
  );
  alRepresentar();
}
