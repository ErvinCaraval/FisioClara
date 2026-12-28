import { PERIODO_OPCIONES } from "../config/constants.js";
import { formatearCOP } from "../core/formatters.js";
import { formatearFechaCorto, obtenerHoyISO } from "../core/periods.js";
import { descargarBlob } from "../core/dom.js";
import { obtenerAlmacen } from "../core/store.js";
import { construirHistorialXLSX } from "../domain/history-export.js";
import { obtenerGastoTipo } from "../domain/expense-display.js";
import { representarPlantilla } from "../core/templates.js";
import { confirmarDialog } from "../ui/modal.js";
import { mostrarToast } from "../ui/toast.js";

function obtenerFechaEfectivaGasto(gasto) {
  return gasto.estadoPago === "pendiente"
    ? gasto.fechaOcurrencia || gasto.fecha
    : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
}

/**
 * Crea el controlador de Historial de períodos cerrados (normal o de solo lectura para admin).
 * @param {{store?: Object, confirm?: Function, notify?: Function, readOnly?: boolean, navigate?: Function}} [opciones]
 * @returns {{render: Function}}
 */
export function crearHistorialControlador({
  store = obtenerAlmacen(),
  confirm = confirmarDialog,
  notify = mostrarToast,
  readOnly = false,
  navigate
} = {}) {
  function representar(container, estado) {
    const diezmo = (estado.apartados || []).find(
      (apartado) => apartado.id === "apa_diezmo" ||
        (apartado.nombre || "").trim().toLocaleLowerCase() === "diezmo"
    );
    const periodosCerrados = (estado.periodosFinancieros || [])
      .filter((periodo) => periodo.estado === "cerrado");
    const nombresFuentesIngresos = new Map(
      (estado.fuentesIngresos || []).map((fuente) => [fuente.id, fuente.nombre])
    );
    const periodos = periodosCerrados
      .sort((primero, segundo) => segundo.inicio.localeCompare(primero.inicio))
      .map((periodo) => {
        const entregaPerteneceAlPeriodo = (entrega) => {
          if (entrega.periodoId) return entrega.periodoId === periodo.id;
          const coincidencias = periodosCerrados.filter(
            (periodoCerrado) =>
              entrega.fecha >= periodoCerrado.inicio && entrega.fecha <= periodoCerrado.fin
          );
          return coincidencias.length === 1 && coincidencias[0].id === periodo.id;
        };
        const cobros = (estado.cobros || [])
          .filter((pago) => pago.periodoId === periodo.id)
          .sort((primero, segundo) => segundo.fecha.localeCompare(primero.fecha));
        const gastos = (estado.otrosGastos || [])
          .filter((gasto) => gasto.periodoId === periodo.id)
          .sort((primero, segundo) =>
            obtenerFechaEfectivaGasto(segundo).localeCompare(obtenerFechaEfectivaGasto(primero))
          );
        const ingresosBrutos = cobros
          .filter((pago) => !pago.esDevolucion && Number(pago.monto) > 0)
          .reduce((suma, pago) => suma + Number(pago.monto || 0), 0);
        const devoluciones = cobros
          .filter((pago) => pago.esDevolucion || Number(pago.monto) < 0)
          .reduce((suma, pago) => suma + Math.abs(Number(pago.monto || 0)), 0);
        const ingresosTotal = cobros.reduce((suma, pago) => suma + Number(pago.monto || 0), 0);
        const gastosPagados = gastos
          .filter((gasto) => gasto.estadoPago !== "pendiente")
          .reduce((suma, gasto) => suma + Number(gasto.valor || 0), 0);
        const gastosPendientes = gastos
          .filter((gasto) => gasto.estadoPago === "pendiente")
          .reduce((suma, gasto) => suma + Number(gasto.valor || 0), 0);
        const diezmoCalculado = (diezmo?.deducciones || [])
          .filter((deduccion) => deduccion.inicio >= periodo.inicio && deduccion.fin <= periodo.fin)
          .reduce((suma, deduccion) => suma + Number(deduccion.monto || 0), 0);
        const diezmoEntregado = (diezmo?.entregas || [])
          .filter(entregaPerteneceAlPeriodo)
          .reduce((suma, entrega) => suma + Number(entrega.monto || 0), 0);
        const entregasDiezmo = (diezmo?.entregas || [])
          .filter(entregaPerteneceAlPeriodo)
          .map((entrega) => ({
            id: entrega.id,
            sortDate: entrega.fecha,
            dateISO: entrega.fecha,
            date: formatearFechaCorto(entrega.fecha),
            title: "Entrega de diezmo",
            detail: [entrega.destino || diezmo.destino, entrega.medio, entrega.nota]
              .filter(Boolean)
              .join(" · "),
            amount: `− ${formatearCOP(entrega.monto)}`,
            amountNumber: -Math.abs(Number(entrega.monto || 0)),
            type: "Diezmo entregado",
            status: "Entregado",
            amountClass: "val-indigo"
          }));
        const diezmoPendiente = Math.max(0, diezmoCalculado - diezmoEntregado);
        const aportesReglas = (estado.apartados || [])
          .filter((apartado) => apartado.id !== diezmo?.id)
          .flatMap((apartado) => (apartado.entregas || [])
            .filter(entregaPerteneceAlPeriodo)
            .map((entrega) => ({
              id: entrega.id,
              dateISO: entrega.fecha,
              date: formatearFechaCorto(entrega.fecha),
              ruleName: entrega.nombreRegla || apartado.nombre || "Apartado",
              amount: formatearCOP(entrega.monto),
              amountNumber: Number(entrega.monto || 0)
            })));
        const aportesReglasTotal = aportesReglas.reduce(
          (suma, aporte) => suma + aporte.amountNumber,
          0
        );
        const fechaCierreISO = periodo.cerradoEn
          ? obtenerHoyISO(new Date(periodo.cerradoEn))
          : null;
        const cobrosPosterioresAlCierre = fechaCierreISO
          ? cobros.filter((pago) => pago.fecha > fechaCierreISO)
          : [];
        const gastosPosterioresAlCierre = fechaCierreISO
          ? gastos.filter((gasto) => obtenerFechaEfectivaGasto(gasto) > fechaCierreISO)
          : [];
        const ingresosPosterioresAlCierre = cobrosPosterioresAlCierre.reduce(
          (suma, pago) => suma + Number(pago.monto || 0),
          0
        );
        const gastosPagadosPosterioresAlCierre = gastosPosterioresAlCierre
          .filter((gasto) => gasto.estadoPago !== "pendiente")
          .reduce((suma, gasto) => suma + Number(gasto.valor || 0), 0);
        const gastosPendientesPosterioresAlCierre = gastosPosterioresAlCierre
          .filter((gasto) => gasto.estadoPago === "pendiente")
          .reduce((suma, gasto) => suma + Number(gasto.valor || 0), 0);
        const saldoNeto = ingresosTotal - gastosPagados;
        const saldoDespuesDiezmo = saldoNeto - diezmoCalculado;
        const saldoDisponibleDespuesAportes = saldoDespuesDiezmo - aportesReglasTotal;
        const escalaGrafica = Math.max(
          Math.abs(ingresosTotal),
          Math.abs(gastosPagados),
          Math.abs(saldoNeto),
          Math.abs(diezmoCalculado),
          Math.abs(saldoDespuesDiezmo),
          1
        );
        const tipoPeriodo = PERIODO_OPCIONES.find((opcion) => opcion.id === periodo.opcion)?.label || "Período";
        const movements = [
          ...cobros.map((pago) => {
            const monto = Number(pago.monto || 0);
            const esDevolucion = Boolean(pago.esDevolucion || monto < 0);
            const montoFirmado = esDevolucion ? -Math.abs(monto) : monto;
            return {
              id: pago.id,
              sortDate: pago.fecha,
              dateISO: pago.fecha,
              date: formatearFechaCorto(pago.fecha),
              title: esDevolucion
                ? "Devolución"
                : pago.origen === "manual" ? "Ingreso manual" : "Ingreso",
              detail: [
                pago.origen === "manual" ? pago.concepto : pago.pagador,
                nombresFuentesIngresos.get(pago.fuenteIngresoId),
                pago.medio,
                pago.nota
              ].filter(Boolean).join(" · "),
              amount: formatearCOP(montoFirmado),
              amountNumber: montoFirmado,
              type: esDevolucion ? "Devolución" : "Ingreso",
              status: esDevolucion ? "Devolución" : "Recibido",
              amountClass: esDevolucion ? "val-rose" : "val-primary"
            };
          }),
          ...gastos.map((gasto) => ({
            id: gasto.id,
            sortDate: obtenerFechaEfectivaGasto(gasto),
            dateISO: obtenerFechaEfectivaGasto(gasto),
            date: formatearFechaCorto(obtenerFechaEfectivaGasto(gasto)),
            title: gasto.categoria || "Gasto",
            detail: [
              obtenerGastoTipo(estado, gasto),
              gasto.estadoPago === "pendiente" ? "Pendiente de pago" : "Pagado",
              gasto.nota
            ].filter(Boolean).join(" · "),
            amount: `− ${formatearCOP(gasto.valor)}`,
            amountNumber: -Math.abs(Number(gasto.valor || 0)),
            type: "Gasto",
            status: gasto.estadoPago === "pendiente" ? "Pendiente de pago" : "Pagado",
            amountClass: "val-rose"
          })),
          ...entregasDiezmo,
          ...aportesReglas.map((aporte) => ({
            id: aporte.id,
            sortDate: aporte.dateISO,
            dateISO: aporte.dateISO,
            date: aporte.date,
            title: `Aporte: ${aporte.ruleName}`,
            detail: "Transferencia registrada a regla de ahorro",
            amount: `− ${aporte.amount}`,
            amountNumber: -Math.abs(aporte.amountNumber),
            type: "Aporte de ahorro",
            status: "Aportado",
            amountClass: "val-indigo"
          }))
        ].sort((primero, segundo) => segundo.sortDate.localeCompare(primero.sortDate));
        const exportMovements = movements;
        const chartBars = [
          {
            label: "Ingresos netos",
            value: ingresosTotal,
            className: ingresosTotal < 0 ? "is-negative" : "is-income"
          },
          { label: "Gastos pagados", value: gastosPagados, className: "is-expense" },
          {
            label: "Saldo antes de apartados",
            value: saldoNeto,
            className: saldoNeto < 0 ? "is-negative" : "is-balance"
          },
          {
            label: "Diezmo registrado",
            value: -diezmoCalculado,
            className: "is-expense"
          },
          {
            label: "Saldo después del diezmo",
            value: saldoDespuesDiezmo,
            className: saldoDespuesDiezmo < 0 ? "is-negative" : "is-balance"
          }
        ].map((barra) => ({
          ...barra,
          valueLabel: formatearCOP(barra.value),
          width: Math.round(Math.abs(barra.value) / escalaGrafica * 100)
        }));

        return {
          id: periodo.id,
          label: periodo.etiqueta,
          start: periodo.inicio,
          end: periodo.fin,
          closedOn: periodo.cerradoEn || "",
          type: periodo.etiqueta.startsWith("Personalizado") ? "Personalizado" : tipoPeriodo,
          range: `${formatearFechaCorto(periodo.inicio)} – ${formatearFechaCorto(periodo.fin)}`,
          closedAt: periodo.cerradoEn ? new Date(periodo.cerradoEn).toLocaleString("es-CO") : "",
          incomeTotal: formatearCOP(ingresosTotal),
          grossIncomeTotal: formatearCOP(ingresosBrutos),
          refundTotal: formatearCOP(devoluciones),
          expensesTotal: formatearCOP(gastosPagados),
          pendingTotal: gastosPendientes ? formatearCOP(gastosPendientes) : "",
          netTotal: formatearCOP(saldoNeto),
          titheTotal: formatearCOP(diezmoCalculado),
          titheDeliveredTotal: formatearCOP(diezmoEntregado),
          tithePendingTotal: formatearCOP(diezmoPendiente),
          hasTitheActivity: diezmoCalculado > 0 || diezmoEntregado > 0,
          hasRuleContributions: aportesReglas.length > 0,
          ruleContributions: aportesReglas,
          ruleContributionTotal: formatearCOP(aportesReglasTotal),
          ruleContributionAmount: aportesReglasTotal,
          hasAvailableAfterSavings: aportesReglas.length > 0,
          availableAfterSavingsTotal: formatearCOP(saldoDisponibleDespuesAportes),
          availableAfterSavingsAmount: saldoDisponibleDespuesAportes,
          netAfterTitheTotal: formatearCOP(saldoDespuesDiezmo),
          netAfterTitheAmount: saldoDespuesDiezmo,
          incomeAmount: ingresosTotal,
          grossIncomeAmount: ingresosBrutos,
          refundAmount: devoluciones,
          expenseAmount: gastosPagados,
          pendingExpenseAmount: gastosPendientes,
          netAmount: saldoNeto,
          titheAmount: diezmoCalculado,
          titheDeliveredAmount: diezmoEntregado,
          tithePendingAmount: diezmoPendiente,
          movementCount: movements.length,
          movementCountLabel: `${movements.length} ${movements.length === 1 ? "movimiento" : "movimientos"}`,
          hasMovementsAfterClose: cobrosPosterioresAlCierre.length + gastosPosterioresAlCierre.length > 0,
          postCloseMovementCountLabel: `${
            cobrosPosterioresAlCierre.length + gastosPosterioresAlCierre.length
          } ${
            cobrosPosterioresAlCierre.length + gastosPosterioresAlCierre.length === 1
              ? "movimiento tiene"
              : "movimientos tienen"
          } fecha posterior al cierre`,
          closedDate: fechaCierreISO ? formatearFechaCorto(fechaCierreISO) : "",
          postCloseIncomeTotal: formatearCOP(ingresosPosterioresAlCierre),
          postCloseExpensesTotal: formatearCOP(gastosPagadosPosterioresAlCierre),
          postClosePendingTotal: gastosPendientesPosterioresAlCierre
            ? formatearCOP(gastosPendientesPosterioresAlCierre)
            : "",
          postCloseNetTotal: formatearCOP(
            ingresosPosterioresAlCierre - gastosPagadosPosterioresAlCierre
          ),
          hasMovements: movements.length > 0,
          movements,
          exportMovements,
          chartBars
        };
      });

    const resumen = periodos.reduce((acumulado, periodo) => ({
      movimientos: acumulado.movimientos + periodo.movementCount,
      ingresos: acumulado.ingresos + periodo.incomeAmount,
      ingresosBrutos: acumulado.ingresosBrutos + periodo.grossIncomeAmount,
      devoluciones: acumulado.devoluciones + periodo.refundAmount,
      gastos: acumulado.gastos + periodo.expenseAmount,
      saldo: acumulado.saldo + periodo.netAmount,
      saldoDespuesDiezmo: acumulado.saldoDespuesDiezmo + periodo.netAfterTitheAmount,
      aportesReglas: acumulado.aportesReglas + periodo.ruleContributionAmount,
      diezmoPendiente: acumulado.diezmoPendiente + periodo.tithePendingAmount
    }), {
      movimientos: 0,
      ingresos: 0,
      ingresosBrutos: 0,
      devoluciones: 0,
      gastos: 0,
      saldo: 0,
      saldoDespuesDiezmo: 0,
      aportesReglas: 0,
      diezmoPendiente: 0
    });

    container.innerHTML = representarPlantilla("history", {
      hasPeriods: periodos.length > 0,
      canNavigateToAnalysis: !readOnly && typeof navigate === "function",
      periods: periodos,
      closedPeriodCount: periodos.length,
      movementCount: resumen.movimientos,
      movementSummaryLabel: `${resumen.movimientos} ${
        resumen.movimientos === 1 ? "movimiento archivado" : "movimientos archivados"
      }`,
      incomeTotal: formatearCOP(resumen.ingresos),
      grossIncomeTotal: formatearCOP(resumen.ingresosBrutos),
      refundTotal: formatearCOP(resumen.devoluciones),
      expensesTotal: formatearCOP(resumen.gastos),
      netTotal: formatearCOP(resumen.saldo),
      netAfterTitheTotal: formatearCOP(resumen.saldoDespuesDiezmo),
      ruleContributionTotal: formatearCOP(resumen.aportesReglas),
      tithePendingTotal: formatearCOP(resumen.diezmoPendiente),
      adminReadOnly: readOnly
    });

    container.querySelector?.("[data-history-go-analysis]")?.addEventListener("click", () => {
      navigate("dinero", "resumen");
    });

    if (readOnly) return;

    let eliminandoPeriodos = false;
    async function confirmarEliminacion(ids) {
      if (eliminandoPeriodos) return;
      eliminandoPeriodos = true;
      const seleccionados = periodos.filter((periodo) => ids.includes(periodo.id));
      const idsSeleccionados = new Set(ids);
      const periodosOriginalesSeleccionados = periodosCerrados.filter((periodo) =>
        idsSeleccionados.has(periodo.id)
      );
      const cobros = (estado.cobros || []).filter((pago) => idsSeleccionados.has(pago.periodoId)).length;
      const gastos = (estado.otrosGastos || []).filter((gasto) => idsSeleccionados.has(gasto.periodoId)).length;
      const citasConservadas = (estado.citas || []).filter((cita) =>
        periodosOriginalesSeleccionados.some(
          (periodo) => cita.fecha >= periodo.inicio && cita.fecha <= periodo.fin
        )
      ).length;
      const aportes = (estado.apartados || []).reduce(
        (total, apartado) => total + (apartado.entregas || []).filter(
          (entrega) => idsSeleccionados.has(entrega.periodoId)
        ).length,
        0
      );
      const esEliminacionCompleta = periodos.length > 1 && ids.length === periodos.length;
      try {
        const aceptado = await confirm({
          title: esEliminacionCompleta ? "Eliminar todo el historial cerrado" : "Eliminar período cerrado",
          message: `Se eliminarán permanentemente ${seleccionados.length} período(s), ${cobros} cobro(s) y ${gastos} gasto(s). Las ${citasConservadas} cita(s) de Agenda e historial se conservarán, incluso si están pendientes; quitar el cierre financiero no borra el historial de atenciones. Esta acción no se puede deshacer. Los pacientes y las entregas de diezmo no se eliminarán; las deducciones de diezmo dentro del rango eliminado sí se limpiarán. ${aportes} aporte(s) a reglas se conservarán, pero se desvincularán del historial eliminado.`,
          confirmLabel: "Eliminar permanentemente",
          danger: true
        });
        if (!aceptado) return;

        const resultado = await store.deleteClosedPeriods(ids);
        const eliminados = resultado.deletedPeriodIds?.length || ids.length;
        const citasConservadasEnServidor = resultado.preservedAppointmentCount ?? citasConservadas;
        notify(`${eliminados} período(s) y sus movimientos financieros fueron eliminados; se conservaron ${citasConservadasEnServidor} cita(s) de Agenda.`);
      } catch (error) {
        notify(error.message || "No se pudieron eliminar los períodos. Inténtalo de nuevo.");
      } finally {
        eliminandoPeriodos = false;
      }
    }

    container.querySelector?.("[data-history-delete-all]")?.addEventListener("click", () => {
      return confirmarEliminacion(periodos.map((periodo) => periodo.id));
    });

    (container.querySelectorAll?.("[data-history-delete]") || []).forEach((boton) => {
      boton.addEventListener("click", () => {
        const periodId = boton.getAttribute("data-history-delete");
        if (periodId) return confirmarEliminacion([periodId]);
      });
    });

    (container.querySelectorAll?.("[data-history-export-xlsx]") || []).forEach((boton) => {
      boton.addEventListener("click", () => {
        const periodId = boton.getAttribute("data-history-export-xlsx");
        const esHistorialCompleto = periodId === "all";
        const seleccionados = periodId && !esHistorialCompleto
          ? periodos.filter((periodo) => periodo.id === periodId)
          : periodos;
        if (!seleccionados.length) return;
        const contenido = construirHistorialXLSX(seleccionados);
        const periodo = !esHistorialCompleto && seleccionados.length === 1 ? seleccionados[0] : null;
        const nombre = periodo
          ? `fisioclara-historial-${periodo.start}-${periodo.end}.xlsx`
          : `fisioclara-historial-completo-${obtenerHoyISO()}.xlsx`;
        descargarBlob(
          new Blob([contenido], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          }),
          nombre
        );
      });
    });

    (container.querySelectorAll?.("[data-history-print]") || []).forEach((boton) => {
      boton.addEventListener("click", () => {
        const periodId = boton.getAttribute("data-history-print");
        const esHistorialCompleto = periodId === "all";
        const printTarget = periodId && !esHistorialCompleto
          ? [...container.querySelectorAll(".history-period-card")].find(
              (card) => card.getAttribute("data-history-period-id") === periodId
            )
          : null;
        if (periodId && !esHistorialCompleto && !printTarget) return;
        const details = [...container.querySelectorAll(".history-movement-details")];
        const previousDetailsState = details.map((elemento) => elemento.open);
        details.forEach((elemento) => {
          const tarjeta = elemento.closest(".history-period-card");
          elemento.open = esHistorialCompleto || tarjeta === printTarget;
        });
        if (printTarget) printTarget.classList.add("history-print-target");
        document.body.classList.add("printing-history-report");
        document.body.classList.toggle("printing-history-single-period", Boolean(periodId && !esHistorialCompleto));

        let limpiado = false;
        const mediaImpresion = typeof window.matchMedia === "function" ? window.matchMedia("print") : null;
        const onMediaChange = (evento) => {
          if (!evento.matches) limpiarImpresion();
        };
        const limpiarImpresion = () => {
          if (limpiado) return;
          limpiado = true;
          window.removeEventListener("afterprint", limpiarImpresion);
          mediaImpresion?.removeEventListener?.("change", onMediaChange);
          document.body.classList.remove("printing-history-report");
          document.body.classList.remove("printing-history-single-period");
          printTarget?.classList.remove("history-print-target");
          details.forEach((elemento, indice) => {
            elemento.open = previousDetailsState[indice];
          });
        };
        window.addEventListener("afterprint", limpiarImpresion, { once: true });
        mediaImpresion?.addEventListener?.("change", onMediaChange);
        try {
          window.print();
        } catch (error) {
          limpiarImpresion();
          console.error("No se pudo abrir la impresión del historial:", error);
          notify("No se pudo preparar el PDF. Intenta usar la opción de impresión del navegador.");
        }
      });
    });
  }

  return { render: representar };
}
