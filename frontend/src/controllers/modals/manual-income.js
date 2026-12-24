import { PAGO_METHODS } from "../../config/constants.js";
import { formatearCOP } from "../../core/formatters.js";
import { asegurarPeriodoAbierto, obtenerContextoPeriodo } from "../../core/financial-periods.js";
import { obtenerAlmacen } from "../../core/store.js";
import { representarPlantilla } from "../../core/templates.js";
import { esValidoISOFecha } from "../../domain/dates.js";
import { leerEnteroSeguro } from "../../domain/validation.js";
import { obtenerReembolsadoMonto } from "../../domain/payments.js";
import { abrirPanel } from "../../ui/modal.js";
import { mostrarToast } from "../../ui/toast.js";
import { representarContextoPeriodo } from "../../views/period-navigation.js";
import { abrirDevolucionModal } from "./income.js";
import { abrirFuentesIngresosModal } from "./income-sources.js";

/**
 * Abre el formulario para crear o editar un ingreso manual.
 * @param {string|null} cobroIdentificador Ingreso a editar, si aplica.
 * @param {{onRender?: Function, periodContext?: object|null}} opciones Contexto del modal.
 * @returns {void}
 */
export function abrirIngresoManualModal(cobroIdentificador = null, {
  onRender: alRepresentar = () => {},
  periodContext: contextoPeriodoPropio = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const existente = cobroIdentificador
    ? estado.cobros.find((cobro) => cobro.id === cobroIdentificador)
    : null;
  const contextoPeriodo = obtenerContextoPeriodo(estado, contextoPeriodoPropio);
  const periodoCerrado = Boolean(
    (existente && estado.periodosFinancieros?.some(
      (periodo) => periodo.id === existente.periodoId && periodo.estado === "cerrado"
    )) ||
    estado.periodosFinancieros?.some(
      (periodo) => periodo.id === contextoPeriodo.id && periodo.estado === "cerrado"
    )
  );
  if (!existente && periodoCerrado) {
    mostrarToast("El período seleccionado está cerrado. Elige un período abierto para registrar el ingreso.");
    return;
  }
  if (existente?.esDevolucion || existente?.citaId) {
    mostrarToast("Este movimiento no es un ingreso manual editable.");
    return;
  }

  estado.fuentesIngresos ||= [];
  const metodos = existente?.medio && !PAGO_METHODS.includes(existente.medio)
    ? [existente.medio, ...PAGO_METHODS]
    : [...PAGO_METHODS];
  const metodoInicial = existente?.medio || metodos[0];
  const sources = estado.fuentesIngresos
    .filter((fuente) => fuente.activa || fuente.id === existente?.fuenteIngresoId)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
    .map((fuente) => ({
      id: fuente.id,
      name: fuente.nombre,
      inactive: !fuente.activa,
      selected: fuente.id === existente?.fuenteIngresoId
    }));
  let confirmarEliminar = false;

  abrirPanel(
    representarPlantilla("modal-manual-income", {
      title: existente ? "Editar ingreso manual" : "Registrar ingreso",
      periodClosed: periodoCerrado,
      sources,
      hasSources: sources.length > 0,
      concept: existente?.concepto || "",
      date: existente?.fecha || estado.meta.hoyISO,
      amount: existente ? Math.abs(existente.monto) : "",
      periodAssignment: representarContextoPeriodo(contextoPeriodo.etiqueta, {
        title: existente ? "Período del ingreso" : "Período de registro",
        message: existente
          ? "Al guardar, el ingreso seguirá asociado a este período."
          : "El ingreso quedará asociado a este período. No necesitas cerrar el anterior."
      }),
      methods: metodos.map((nombre) => ({ name: nombre, selected: nombre === metodoInicial })),
      payer: existente?.pagador === "Cliente" ? "" : existente?.pagador || "",
      note: existente?.nota || "",
      periodStart: contextoPeriodo.inicio,
      periodEnd: contextoPeriodo.fin,
      submitLabel: existente ? "Guardar cambios" : "Registrar ingreso",
      isEdit: Boolean(existente),
      canRefund: Boolean(existente && !periodoCerrado && existente.monto > obtenerReembolsadoMonto(estado.cobros, existente.id)),
      canDelete: Boolean(
        existente &&
        !periodoCerrado &&
        obtenerReembolsadoMonto(estado.cobros, existente.id) === 0
      ),
      deleteDisabledReason: periodoCerrado
        ? "Este ingreso pertenece a un período cerrado."
        : "No puedes eliminar un ingreso con devoluciones asociadas."
    }),
    (panel, cerrar) => {
      let metodoSeleccionado = metodoInicial;
      panel.querySelectorAll("[data-manual-income-method]").forEach((boton) => {
        boton.addEventListener("click", () => {
          panel.querySelectorAll("[data-manual-income-method]").forEach((opcion) => {
            opcion.classList.remove("selected");
            opcion.setAttribute("aria-pressed", "false");
          });
          boton.classList.add("selected");
          boton.setAttribute("aria-pressed", "true");
          metodoSeleccionado = boton.getAttribute("data-manual-income-method");
        });
      });

      panel.querySelector("#btnManageIncomeSources")?.addEventListener("click", () => {
        abrirFuentesIngresosModal({
          stack: true,
          onRender: alRepresentar,
          onSourceSaved: (fuente) => {
            const selector = panel.querySelector("#manualIncomeSource");
            if (!selector) return;
            let opcion = [...selector.options].find((item) => item.value === fuente.id);
            if (!opcion) {
              opcion = document.createElement("option");
              opcion.value = fuente.id;
              selector.append(opcion);
            }
            opcion.textContent = fuente.nombre;
            selector.value = fuente.id;
          }
        });
      });

      panel.querySelector("#btnSaveManualIncome").addEventListener("click", () => {
        if (periodoCerrado) {
          mostrarToast("Este período está cerrado y no se puede modificar.");
          return;
        }
        const fuenteId = panel.querySelector("#manualIncomeSource").value;
        const fuente = estado.fuentesIngresos.find((elemento) => elemento.id === fuenteId);
        if (!fuente || (!fuente.activa && fuente.id !== existente?.fuenteIngresoId)) {
          mostrarToast("Selecciona una fuente de ingresos activa.");
          return;
        }
        const concepto = panel.querySelector("#manualIncomeConcept").value.trim();
        if (!concepto || concepto.length > 160) {
          mostrarToast("Escribe un concepto de hasta 160 caracteres.");
          return;
        }
        const monto = leerEnteroSeguro(panel.querySelector("#manualIncomeAmount").value);
        if (monto === null || !Number.isSafeInteger(monto) || monto <= 0) {
          mostrarToast("Ingresa un importe mayor a $0.");
          return;
        }
        const fecha = panel.querySelector("#manualIncomeDate").value;
        if (
          !esValidoISOFecha(fecha) ||
          fecha < contextoPeriodo.inicio ||
          fecha > contextoPeriodo.fin
        ) {
          mostrarToast("La fecha debe estar dentro del período seleccionado.");
          return;
        }

        const periodo = asegurarPeriodoAbierto(estado, contextoPeriodo);
        if (!periodo) {
          mostrarToast("El período seleccionado está cerrado. Elige un período abierto.");
          return;
        }
        const pagador = panel.querySelector("#manualIncomePayer").value.trim() || "Cliente";
        const nota = panel.querySelector("#manualIncomeNote").value.trim();
        if (existente) {
          if (monto < obtenerReembolsadoMonto(estado.cobros, existente.id)) {
            mostrarToast("El ingreso no puede quedar por debajo de las devoluciones registradas.");
            return;
          }
          const montoAnterior = existente.monto;
          Object.assign(existente, {
            citaId: null,
            origen: "manual",
            fuenteIngresoId: fuente.id,
            concepto,
            periodoId: periodo.id,
            fecha,
            monto,
            medio: metodoSeleccionado,
            pagador,
            nota,
            esDevolucion: false
          });
          almacen.addAudit(
            "Editar ingreso manual",
            `${concepto} · ${fuente.nombre}`,
            formatearCOP(montoAnterior),
            formatearCOP(monto)
          );
          almacen.saveState();
          cerrar();
          mostrarToast("Ingreso actualizado");
          alRepresentar();
          return;
        }
        const pago = {
          id: almacen.genId("ingreso"),
          citaId: null,
          origen: "manual",
          fuenteIngresoId: fuente.id,
          concepto,
          periodoId: periodo.id,
          fecha,
          monto,
          medio: metodoSeleccionado,
          pagador,
          nota,
          esDevolucion: false
        };
        estado.cobros.push(pago);
        almacen.addAudit("Registrar ingreso manual", `${concepto} · ${fuente.nombre}`, "—", formatearCOP(monto));
        almacen.saveState();
        cerrar();
        mostrarToast(`${formatearCOP(monto)} sumados a Ingresos`);
        alRepresentar();
      });

      panel.querySelector("#btnRefundManualIncome")?.addEventListener("click", () => {
        cerrar();
        abrirDevolucionModal(existente.id, {
          onRender: alRepresentar,
          periodContext: contextoPeriodo
        });
      });
      panel.querySelector("#btnDeleteManualIncome")?.addEventListener("click", (evento) => {
        if (periodoCerrado || obtenerReembolsadoMonto(estado.cobros, existente.id) > 0) return;
        if (!confirmarEliminar) {
          confirmarEliminar = true;
          evento.currentTarget.textContent = "Confirmar eliminación";
          return;
        }
        estado.cobros = estado.cobros.filter((pago) => pago.id !== existente.id);
        almacen.addAudit("Eliminar ingreso manual", existente.concepto || existente.pagador, formatearCOP(existente.monto), "Eliminado");
        almacen.saveState();
        cerrar();
        mostrarToast("Ingreso eliminado");
        alRepresentar();
      });
    }
  );
}
