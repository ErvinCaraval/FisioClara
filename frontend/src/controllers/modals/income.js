import { PAGO_METHODS } from "../../config/constants.js";
import { formatearCOP } from "../../core/formatters.js";
import { asegurarPeriodoAbierto, obtenerContextoPeriodo } from "../../core/financial-periods.js";
import { obtenerAlmacen } from "../../core/store.js";
import { representarPlantilla } from "../../core/templates.js";
import { esValidoISOFecha } from "../../domain/dates.js";
import { leerEnteroSeguro } from "../../domain/validation.js";
import {
  crearDevolucion,
  obtenerPendienteMonto,
  obtenerRefundableMonto,
  obtenerReembolsadoMonto
} from "../../domain/payments.js";
import { abrirPanel } from "../../ui/modal.js";
import { mostrarToast } from "../../ui/toast.js";
import { representarContextoPeriodo } from "../../views/period-navigation.js";

/**
 * Abre el modal para registrar una devolución parcial o total sobre un cobro existente.
 * @param {string} cobroIdentificador Identificador del cobro original.
 * @param {object} [opciones] Opciones de período y callback (`onRender`, `periodContext`).
 * @returns {void}
 */
export function abrirDevolucionModal(cobroIdentificador, {
  onRender: alRepresentar = () => {},
  periodContext: contextoPeriodoPropio = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const orig = estado.cobros.find((c) => c.id === cobroIdentificador);
  if (!orig) return;
  const contextoPeriodo = obtenerContextoPeriodo(estado, contextoPeriodoPropio);
  if (estado.periodosFinancieros?.some(
    (periodo) => periodo.id === contextoPeriodo.id && periodo.estado === "cerrado"
  )) {
    mostrarToast("El período seleccionado está cerrado. Elige un período abierto para registrar la devolución.");
    return;
  }

  const maxDevolucion = obtenerRefundableMonto(orig, estado.cobros);
  if (maxDevolucion <= 0) {
    mostrarToast("Este cobro ya no tiene saldo disponible para devolver");
    return;
  }

  abrirPanel(
    representarPlantilla("modal-refund", {
      payer: orig.pagador,
      maxRefundFormatted: formatearCOP(maxDevolucion),
      periodAssignment: representarContextoPeriodo(contextoPeriodo.etiqueta, {
        title: "Período de la devolución",
        message: "La devolución quedará asociada a este período y no cierra el anterior."
      }),
      defaultDate: estado.meta.hoyISO >= contextoPeriodo.inicio && estado.meta.hoyISO <= contextoPeriodo.fin
        ? estado.meta.hoyISO
        : orig.fecha >= contextoPeriodo.inicio && orig.fecha <= contextoPeriodo.fin
          ? orig.fecha
          : contextoPeriodo.inicio,
      periodStart: contextoPeriodo.inicio,
      periodEnd: contextoPeriodo.fin,
      maxRefund: maxDevolucion
    }),
    (panel, cerrar) => {
      panel.querySelector("#btnGuardarDev").addEventListener("click", () => {
        const monto = leerEnteroSeguro(panel.querySelector("#devMonto").value);
        const fecha = panel.querySelector("#devFecha").value;
        const fechaEnPeriodo = fecha >= contextoPeriodo.inicio && fecha <= contextoPeriodo.fin;
        const devolucion = monto === null || !fechaEnPeriodo
          ? null
          : crearDevolucion(orig, monto, fecha, almacen.genId("dev"), estado.cobros);
        if (!devolucion || !esValidoISOFecha(fecha)) {
          mostrarToast("El valor supera el saldo disponible para devolver o la fecha no es válida");
          return;
        }
        const periodo = asegurarPeriodoAbierto(estado, contextoPeriodo);
        if (!periodo) {
          mostrarToast("El período seleccionado está cerrado. Elige un período abierto.");
          return;
        }
        devolucion.periodoId = periodo.id;
        estado.cobros.push(devolucion);
        almacen.addAudit("Devolución", orig.pagador, formatearCOP(orig.monto), `−${formatearCOP(monto)}`);
        almacen.saveState();
        cerrar();
        mostrarToast("Devolución registrada");
        alRepresentar();
      });
    }
  );
}

/**
 * Abre el modal para registrar o editar un ingreso o cobro asociado o independiente de una cita.
 * @param {string|null} citaIdentificador Identificador de la cita asociada, si aplica.
 * @param {string|null} cobroIdentificador Identificador del cobro a editar o `null` para crear uno nuevo.
 * @param {object} [opciones] Opciones del modal (`onRender`, `onOpenCita`, `periodContext`).
 * @returns {void}
 */
export function abrirIngresoModal(citaIdentificador, cobroIdentificador, {
  onRender: alRepresentar = () => {},
  onOpenCita: alAbrirCita = null,
  periodContext: contextoPeriodoPropio = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const existente = cobroIdentificador ? estado.cobros.find((c) => c.id === cobroIdentificador) : null;
  const contextoPeriodo = obtenerContextoPeriodo(estado, contextoPeriodoPropio);
  const periodoCerrado = Boolean(
    (existente && estado.periodosFinancieros?.some(
      (periodo) => periodo.id === existente.periodoId && periodo.estado === "cerrado"
    )) ||
    estado.periodosFinancieros?.some(
      (periodo) => periodo.id === contextoPeriodo.id && periodo.estado === "cerrado"
    )
  );
  if (!existente && estado.periodosFinancieros?.some(
    (periodo) => periodo.id === contextoPeriodo.id && periodo.estado === "cerrado"
  )) {
    mostrarToast("El período seleccionado está cerrado. Elige un período abierto para registrar el ingreso.");
    return;
  }
  const destinoCitaIdentificador = existente ? existente.citaId : citaIdentificador;
  const cita = destinoCitaIdentificador ? estado.citas.find((c) => c.id === destinoCitaIdentificador) : null;
  const pac = cita ? estado.pacientes.find((p) => p.id === cita.pacienteId) : null;
  const predeterminadoMonto = existente ? Math.abs(existente.monto) : cita ? obtenerPendienteMonto(cita, estado.cobros) : 110000;
  const predeterminadoFecha = existente
    ? existente.fecha
    : estado.meta.hoyISO >= contextoPeriodo.inicio && estado.meta.hoyISO <= contextoPeriodo.fin
      ? estado.meta.hoyISO
      : cita && cita.fecha >= contextoPeriodo.inicio && cita.fecha <= contextoPeriodo.fin
        ? cita.fecha
        : contextoPeriodo.inicio;
  const predeterminadoPagador = existente
    ? existente.pagador
    : pac
      ? pac.pagador === "El mismo paciente"
        ? pac.nombre
        : pac.pagador
      : "Cliente";
  const predeterminadoNota = existente ? existente.nota || "" : cita ? `Cita ${cita.inicio}` : "";

  const medios =
    existente && existente.medio && !PAGO_METHODS.includes(existente.medio)
      ? [existente.medio, ...PAGO_METHODS]
      : [...PAGO_METHODS];
  const inicialMedio = existente && existente.medio ? existente.medio : medios[0];
  const esDevolucion = Boolean(existente && existente.esDevolucion);
  const origenPago = esDevolucion
    ? estado.cobros.find(
        (pago) =>
          !pago.esDevolucion &&
          (pago.id === existente.cobroOrigenId ||
            (!existente.cobroOrigenId && existente.nota === `Devolución de ${pago.id}`))
      )
    : null;
  const tieneVinculadoRefunds = Boolean(
      existente && !esDevolucion && obtenerReembolsadoMonto(estado.cobros, existente.id) > 0
  );
  let confirmarDel = false;

  abrirPanel(
    representarPlantilla("modal-income", {
      title: esDevolucion ? "Editar devolución" : existente ? "Cobro de cita" : "Cobrar cita de Agenda",
      appointmentContext: cita
        ? {
            patientName: pac ? pac.nombre : "Paciente",
            date: cita.fecha,
            start: cita.inicio
          }
        : null,
      isRefund: esDevolucion,
      refundAmountFormatted: existente ? formatearCOP(existente.monto) : "",
      defaultDate: predeterminadoFecha,
      periodStart: contextoPeriodo.inicio,
      periodEnd: contextoPeriodo.fin,
      periodAssignment: representarContextoPeriodo(contextoPeriodo.etiqueta, {
        title: existente ? "Período del movimiento" : "Período de registro",
        message: existente
          ? "Al guardar, el movimiento seguirá asociado a este período."
          : "El ingreso quedará asociado a este período. No necesitas cerrar el anterior."
      }),
      periodClosed: periodoCerrado,
      amountLabel: esDevolucion ? "Valor devuelto (COP)" : "Valor recibido (COP)",
      defaultAmount: predeterminadoMonto,
      methods: medios.map((nombre) => ({ name: nombre, selected: nombre === inicialMedio })),
      defaultPayer: predeterminadoPagador,
      defaultNote: predeterminadoNota,
      submitLabel: existente ? "Guardar cambios" : "Confirmar cobro",
      isEdit: Boolean(existente),
      canRefund: Boolean(existente && !esDevolucion),
      canDelete: Boolean(existente && !tieneVinculadoRefunds && !periodoCerrado),
      deleteDisabledReason: periodoCerrado
        ? "Este movimiento pertenece a un período cerrado y no se puede modificar ni eliminar."
        : tieneVinculadoRefunds
          ? "No puedes borrar este cobro mientras tenga devoluciones asociadas."
          : "",
      deleteLabel: esDevolucion ? "Eliminar devolución" : "Eliminar cobro"
    }),
    (panel, cerrar) => {
      let seleccionadoMedio = inicialMedio;

      panel.querySelectorAll("[data-medio]").forEach((b) => {
        b.addEventListener("click", () => {
          panel.querySelectorAll("[data-medio]").forEach((x) => {
            x.classList.remove("selected");
            x.setAttribute("aria-pressed", "false");
          });
          b.classList.add("selected");
          b.setAttribute("aria-pressed", "true");
          seleccionadoMedio = b.getAttribute("data-medio");
        });
      });

      panel.querySelector("#btnVerCitaOrigen")?.addEventListener("click", () => {
        cerrar();
        if (alAbrirCita && cita) alAbrirCita(cita.id);
      });

      panel.querySelector("#btnGuardarCobro").addEventListener("click", () => {
        if (periodoCerrado) {
          mostrarToast("Este cobro pertenece a un período cerrado y no se puede modificar.");
          return;
        }
        const montoAbs = leerEnteroSeguro(panel.querySelector("#cobMonto").value);
        if (montoAbs === null || !Number.isSafeInteger(montoAbs) || montoAbs <= 0) {
          mostrarToast("Ingresa un valor mayor a $0");
          return;
        }
        const fecha = panel.querySelector("#cobFecha").value;
        if (
          !esValidoISOFecha(fecha) ||
          fecha < contextoPeriodo.inicio ||
          fecha > contextoPeriodo.fin
        ) {
          mostrarToast("La fecha debe estar dentro del período seleccionado.");
          return;
        }
        const pagador = panel.querySelector("#cobPagador").value.trim() || "Cliente";
        const nota = panel.querySelector("#cobNota").value.trim() || (esDevolucion ? "Devolución" : "Cita cobrada");
        const finalMonto = esDevolucion ? -montoAbs : montoAbs;

        const periodo = asegurarPeriodoAbierto(estado, contextoPeriodo);
        if (!periodo) {
          mostrarToast("El período seleccionado está cerrado. Elige un período abierto.");
          return;
        }

        if (existente) {
          if (esDevolucion) {
            const maxDevolucion = origenPago
              ? obtenerRefundableMonto(origenPago, estado.cobros, existente.id)
              : 0;
            if (!origenPago || montoAbs > maxDevolucion) {
              mostrarToast("El valor supera el saldo disponible para devolver de este cobro");
              return;
            }
            existente.cobroOrigenId = origenPago.id;
          } else if (montoAbs < obtenerReembolsadoMonto(estado.cobros, existente.id)) {
            mostrarToast("El cobro no puede quedar por debajo de las devoluciones ya registradas");
            return;
          }
          const anterior = formatearCOP(existente.monto);
          existente.fecha = fecha;
          existente.periodoId = periodo.id;
          if (!esDevolucion && existente.citaId) existente.origen = "cita";
          existente.monto = finalMonto;
          existente.medio = seleccionadoMedio;
          existente.pagador = pagador;
          existente.nota = nota;
          almacen.addAudit("Editar ingreso", `${pagador} (${seleccionadoMedio})`, anterior, formatearCOP(finalMonto));
          almacen.saveState();
          cerrar();
          mostrarToast("Cobro actualizado");
          alRepresentar();
          return;
        }

        estado.cobros.push({
          id: almacen.genId("cob"),
          citaId: cita ? cita.id : null,
          ...(cita ? { origen: "cita" } : {}),
          periodoId: periodo.id,
          fecha,
          monto: finalMonto,
          medio: seleccionadoMedio,
          pagador,
          nota,
          esDevolucion: false
        });

        almacen.addAudit("Cobro de cita", `${pagador} (${seleccionadoMedio})`, "—", formatearCOP(finalMonto));
        almacen.saveState();
        cerrar();
        mostrarToast(`Cobro ${formatearCOP(finalMonto)} sumado a Ingresos`);
        alRepresentar();
      });

      panel.querySelector("#btnDevCobro")?.addEventListener("click", () => {
        cerrar();
        abrirDevolucionModal(existente.id, {
          onRender: alRepresentar,
          periodContext: contextoPeriodo
        });
      });

      panel.querySelector("#btnDelCobro")?.addEventListener("click", (e) => {
        if (periodoCerrado) {
          mostrarToast("Este cobro pertenece a un período cerrado y no se puede eliminar.");
          return;
        }
        if (!esDevolucion && obtenerReembolsadoMonto(estado.cobros, existente.id) > 0) {
          mostrarToast("Este cobro tiene devoluciones vinculadas y no se puede eliminar");
          return;
        }
        if (!confirmarDel) {
          confirmarDel = true;
          e.target.textContent = "Confirmar eliminación";
          return;
        }
        estado.cobros = estado.cobros.filter((c) => c.id !== existente.id);
        almacen.addAudit("Cobro revertido", existente.pagador, formatearCOP(existente.monto), "Pendiente");
        almacen.saveState();
        cerrar();
        mostrarToast(esDevolucion ? "Devolución eliminada" : "Cobro eliminado del registro");
        alRepresentar();
      });
    }
  );
}
