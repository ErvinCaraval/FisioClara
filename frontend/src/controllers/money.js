import { MONEY_TABS } from "../config/constants.js";
import { vincularCarousels, vincularTecladoActivation, descargarBlob } from "../core/dom.js";
import { formatearCOP } from "../core/formatters.js";
import { obtenerAlmacen } from "../core/store.js";
import { construirFinanceCSV } from "../domain/reports.js";
import { crearMoneyModelo } from "../presenters/money.js";
import { mostrarToast } from "../ui/toast.js";
import { confirmarDialog } from "../ui/modal.js";
import {
  asegurarPeriodoAbierto,
  desbloquearPersonalizacionPeriodo,
  periodoTieneIngresosOGastos,
  movimientoPerteneceAlPeriodo
} from "../core/financial-periods.js";
import { representarMoneyVista } from "../views/money.js";
import { formatearFechaCorto, resolverPeriodoRango } from "../core/periods.js";
import {
  moverPeriodoConfigurado,
  notificarPeriodoSeleccionado,
  seleccionarOpcionPeriodo,
  mismosAjustesPorPeriodo
} from "../core/period-config.js";

/**
 * Crea el controlador de la vista Dinero para gestionar ingresos, gastos, apartados, proyecciones y cierres.
 * @param {object} opciones Dependencias del controlador (`store`, `modals`, `onRender`).
 * @returns {{render: Function, bind: Function}} API del controlador financiero.
 */
export function crearMoneyControlador({ store: almacen = obtenerAlmacen(), modals, onRender: alRepresentar }) {
  let activoSubPestana = "ingresos";
  let periodoOrigen = "global";
  let gastoFrecuencia = "Todos";
  let ingresoFiltro = "all";
  let cantidadPeriodosProyeccion = null;
  let horizonteProyeccion = 3;
  let solicitudProyeccionId = 0;

  function establecerSubPestana(pestana) {
    const siguiente = MONEY_TABS.includes(pestana) ? pestana : "ingresos";
    if (siguiente !== "proyecciones") solicitudProyeccionId += 1;
    activoSubPestana = siguiente;
  }

  function establecerPeriodoOrigen(origen) {
    periodoOrigen = origen === "propio" ? "propio" : "global";
  }

  function vincularPestanaNavegacion(container) {
    container.querySelectorAll("[data-din-tab]").forEach((boton) => {
      boton.addEventListener("click", () => {
        establecerSubPestana(boton.getAttribute("data-din-tab"));
        alRepresentar();
      });
    });
  }

  function vincularPeriodoActions(container, estado, modelo) {
    const periodoConfiguracion = modelo.config || modelo.info?.config;
    container.querySelectorAll("[data-period-option]").forEach((boton) => {
      boton.addEventListener("click", () => {
        seleccionarOpcionPeriodo(periodoConfiguracion, boton.getAttribute("data-period-option"));
        almacen.saveState({ notify: false });
        notificarPeriodoSeleccionado(
          periodoConfiguracion,
          estado.config.selectorGlobal.fechaReferencia || estado.meta.hoyISO
        );
        alRepresentar();
      });
    });
    container.querySelectorAll("[data-period-step]").forEach((boton) => {
      boton.addEventListener("click", () => {
        const paso = boton.getAttribute("data-period-step");
        moverPeriodoConfigurado(
          periodoConfiguracion || estado.config.selectorGlobal,
          estado.config.selectorGlobal,
          modelo.activeRange,
          paso,
          estado.meta.hoyISO
        );
        almacen.saveState({ notify: false });
        notificarPeriodoSeleccionado(
          periodoConfiguracion || estado.config.selectorGlobal,
          estado.config.selectorGlobal.fechaReferencia || estado.meta.hoyISO
        );
        alRepresentar();
      });
    });
    container.querySelector("[data-close-financial-period]")?.addEventListener("click", async () => {
      const contexto = modelo.periodContext;
      if (modelo.periodClosed) return;
      if (modelo.periodOverlap) {
        mostrarToast(
          `No se puede cerrar: el rango se cruza con el período cerrado ${formatearFechaCorto(modelo.periodOverlap.inicio)}–${formatearFechaCorto(modelo.periodOverlap.fin)}.`
        );
        return;
      }
      if (contexto.fin > estado.meta.hoyISO) {
        mostrarToast(
          `No se puede cerrar este período todavía. Termina el ${formatearFechaCorto(contexto.fin)}.`
        );
        return;
      }
      if (!periodoTieneIngresosOGastos(estado, contexto)) {
        mostrarToast("No se puede cerrar el período sin ingresos ni gastos. Registra al menos un ingreso o un gasto.");
        return;
      }
      const cobros = (estado.cobros || []).filter((pago) =>
        pago.periodoId === contexto.id ||
        (!pago.periodoId && pago.fecha >= contexto.inicio && pago.fecha <= contexto.fin)
      );
      const gastos = (estado.otrosGastos || []).filter((gasto) => {
        const fecha = gasto.estadoPago === "pendiente"
          ? gasto.fechaOcurrencia || gasto.fecha
          : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
        return gasto.periodoId === contexto.id ||
          (!gasto.periodoId && fecha >= contexto.inicio && fecha <= contexto.fin);
      });
      const aportes = (estado.apartados || []).flatMap((apartado) => apartado.entregas || [])
        .filter((entrega) => movimientoPerteneceAlPeriodo(entrega, contexto, entrega.fecha));
      const citasPeriodo = (estado.citas || []).filter(
        (cita) => cita.fecha >= contexto.inicio && cita.fecha <= contexto.fin
      );
      const cobrosPosteriores = cobros.filter((pago) => pago.fecha > estado.meta.hoyISO);
      const gastosPosteriores = gastos.filter((gasto) => {
        const fecha = gasto.estadoPago === "pendiente"
          ? gasto.fechaOcurrencia || gasto.fecha
          : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
        return fecha > estado.meta.hoyISO;
      });
      const aportesPosteriores = aportes.filter((aporte) => aporte.fecha > estado.meta.hoyISO);
      const ingresosPosteriores = cobrosPosteriores.reduce(
        (suma, pago) => suma + Number(pago.monto || 0),
        0
      );
      const gastosPagadosPosteriores = gastosPosteriores
        .filter((gasto) => gasto.estadoPago !== "pendiente")
        .reduce((suma, gasto) => suma + Number(gasto.valor || 0), 0);
      const mensajeRangoFuturo = contexto.fin > estado.meta.hoyISO
        ? `El rango termina el ${formatearFechaCorto(contexto.fin)}, después de hoy.`
        : "";
      const totalMovimientosPosteriores =
        cobrosPosteriores.length + gastosPosteriores.length + aportesPosteriores.length;
      const mensajeMovimientosFuturos = totalMovimientosPosteriores
        ? `Hay ${cobrosPosteriores.length} ingresos, ${gastosPosteriores.length} gastos y ${aportesPosteriores.length} aportes fechados después de hoy; se archivarán también. Ingresos netos: ${formatearCOP(ingresosPosteriores)}; gastos pagados: ${formatearCOP(gastosPagadosPosteriores)}.`
        : "";
      const aceptado = await confirmarDialog({
        title: "Guardar y cerrar este período",
        message: [
          `Se guardarán ${cobros.length} ingresos, ${gastos.length} gastos y ${aportes.length} aportes en ${contexto.etiqueta}.`,
          citasPeriodo.length
            ? `Se conservarán ${citasPeriodo.length} cita(s) asociada(s) en Agenda e historial; cerrar el período no las elimina.`
            : "No hay citas asociadas a este período.",
          mensajeRangoFuturo,
          mensajeMovimientosFuturos,
          "Después del cierre, los movimientos no se podrán editar ni eliminar. ¿Continuar?"
        ].filter(Boolean).join(" "),
        confirmLabel: "Sí, guardar y cerrar",
        danger: true
      });
      if (!aceptado) return;
      const periodo = asegurarPeriodoAbierto(estado, contexto);
      if (!periodo) {
        mostrarToast("Este período ya está cerrado.");
        alRepresentar();
        return;
      }
      for (const pago of cobros) {
        if (!pago.periodoId) pago.periodoId = periodo.id;
      }
      for (const gasto of gastos) {
        if (!gasto.periodoId) gasto.periodoId = periodo.id;
      }
      for (const apartado of estado.apartados || []) {
        if (apartado.id === "apa_diezmo") continue;
        for (const entrega of apartado.entregas || []) {
          if (entrega.fecha < periodo.inicio || entrega.fecha > periodo.fin) continue;
          if (!entrega.periodoId) entrega.periodoId = periodo.id;
          if (!entrega.nombreRegla) entrega.nombreRegla = apartado.nombre;
        }
      }
      periodo.estado = "cerrado";
      periodo.cerradoEn = new Date().toISOString();
      for (const programacion of estado.gastosRecurrentes || []) {
        if (programacion.periodoId === periodo.id) programacion.estado = "finalizada";
      }
      desbloquearPersonalizacionPeriodo(estado, periodo.id);
      almacen.addAudit(
        "Período financiero cerrado",
        contexto.etiqueta,
        "Abierto",
        `${cobros.length} ingresos · ${gastos.length} gastos · ${aportes.length} aportes · ${citasPeriodo.length} citas conservadas`
      );
      moverPeriodoConfigurado(
        periodoConfiguracion || estado.config.selectorGlobal,
        estado.config.selectorGlobal,
        modelo.activeRange,
        "next",
        estado.meta.hoyISO
      );
      almacen.saveState();
      let diezmoActualizado = false;
      let falloConciliacion = false;
      try {
        diezmoActualizado = typeof almacen.reconcileTithe === "function"
          ? await almacen.reconcileTithe()
          : false;
      } catch (error) {
        falloConciliacion = true;
        console.error("No se pudo conciliar el diezmo del período cerrado.", error);
      }
      mostrarToast(
        diezmoActualizado
          ? `${contexto.etiqueta} archivado; ${citasPeriodo.length} cita(s) conservada(s) en Agenda; cálculo del diezmo actualizado.`
          : falloConciliacion
            ? `${contexto.etiqueta} archivado; ${citasPeriodo.length} cita(s) conservada(s) en Agenda, pero no se pudo calcular el diezmo. Revisa la sincronización.`
            : `${contexto.etiqueta} archivado; ${citasPeriodo.length} cita(s) conservada(s) en Agenda; el diezmo se actualizará al sincronizar.`,
        { duration: 5000, variant: "period" }
      );
      alRepresentar();
    });
  }

  function vincularIngresoActions(container, modelo) {
    container.querySelector("#btnAddManualIncome")?.addEventListener("click", () =>
      modals.openManualIncomeModal(null, modelo.periodContext)
    );
    container.querySelector("#btnManageIncomeSources")?.addEventListener("click", () =>
      modals.openIncomeSourcesModal()
    );
    container.querySelector("#incomeOriginFilter")?.addEventListener("change", (evento) => {
      ingresoFiltro = evento.currentTarget.value;
      alRepresentar();
    });
    container.querySelectorAll("[data-cobrar-cita]").forEach((boton) => {
      boton.addEventListener("click", () =>
        modals.openIngresoModal(boton.getAttribute("data-cobrar-cita"), null, modelo.periodContext)
      );
    });
    vincularTecladoActivation(container, "[data-open-cita]", (row) =>
      modals.openCitaModal(row.getAttribute("data-open-cita"))
    );
    vincularTecladoActivation(container, "[data-edit-ingreso]", (row) => {
      const cobroId = row.getAttribute("data-edit-ingreso");
      const cobro = almacen.getState().cobros.find((elemento) => elemento.id === cobroId);
      if (cobro && !cobro.esDevolucion && (!cobro.citaId || cobro.origen === "manual" || cobro.fuenteIngresoId)) {
        modals.openManualIncomeModal(cobroId, modelo.periodContext);
        return;
      }
      modals.openIngresoModal(null, cobroId, modelo.periodContext);
    });
  }

  function vincularGastoActions(container, estado, modelo) {
    container.querySelectorAll("[data-period-scope]").forEach((boton) => {
      boton.addEventListener("click", () => {
        seleccionarOpcionPeriodo(estado.config.selectorGlobal, boton.getAttribute("data-period-scope"));
        almacen.saveState({ notify: false });
        alRepresentar();
      });
    });
    container.querySelector("#btnAddOtroGasto")?.addEventListener("click", () => {
      modals.openRegistrarGastoModal(modelo.periodContext);
    });
    container.querySelector("#btnProgramarGasto")?.addEventListener("click", () => {
      modals.openGastoRecurrenteModal(null, modelo.periodContext);
    });
    container.querySelector("#btnGestionarCategorias")?.addEventListener("click", () => {
      modals.openCategoriasGastosModal();
    });
    container.querySelector("[data-create-expense-category]")?.addEventListener("click", () => {
      modals.openExpenseCategoryModal((categoria) => {
        modals.openRegistrarGastoModal(modelo.periodContext, categoria);
      });
    });
    container.querySelectorAll("[data-edit-gasto-programado]").forEach((boton) => {
      boton.addEventListener("click", () => {
        modals.openGastoRecurrenteModal(
          boton.getAttribute("data-edit-gasto-programado"),
          modelo.periodContext
        );
      });
    });
    container.querySelectorAll("[data-toggle-gasto-programado]").forEach((boton) => {
      boton.addEventListener("click", () => {
        const programacion = (estado.gastosRecurrentes || []).find(
          (elemento) => elemento.id === boton.getAttribute("data-toggle-gasto-programado")
        );
        if (!programacion) return;
        programacion.estado = programacion.estado === "activa" ? "suspendida" : "activa";
        almacen.addAudit(
          programacion.estado === "activa" ? "Gasto recurrente reanudado" : "Gasto recurrente suspendido",
          programacion.nombre,
          programacion.estado === "activa" ? "Suspendida" : "Activa",
          programacion.estado === "activa" ? "Activa" : "Suspendida"
        );
        almacen.saveState();
        alRepresentar();
        mostrarToast(programacion.estado === "activa" ? "Programación reanudada" : "Programación suspendida");
      });
    });
    container.querySelectorAll("[data-edit-otro-gasto]").forEach((boton) => {
      boton.addEventListener("click", () =>
        modals.openOtroGastoModal(boton.getAttribute("data-edit-otro-gasto"), modelo.periodContext)
      );
    });
    container.querySelectorAll("[data-mark-otro-gasto-paid]").forEach((boton) => {
      boton.addEventListener("click", () =>
        modals.openOtroGastoModal(
          boton.getAttribute("data-mark-otro-gasto-paid"),
          modelo.periodContext,
          { initialPaymentStatus: "pagado" }
        )
      );
    });
    container.querySelectorAll("[data-otro-gasto-frecuencia]").forEach((boton) => {
      boton.addEventListener("click", () => {
        gastoFrecuencia = boton.getAttribute("data-otro-gasto-frecuencia");
        alRepresentar();
      });
    });
  }

  function vincularApartmentActions(container, modelo) {
    container.querySelector("#btnNewApartado")?.addEventListener("click", () => {
      modals.openApartadoModal(null, { periodContext: modelo.periodContext });
    });
    container.querySelectorAll("[data-edit-ap]").forEach((boton) => {
      boton.addEventListener("click", () =>
        modals.openApartadoModal(
          boton.getAttribute("data-edit-ap"),
          { periodContext: modelo.periodContext }
        )
      );
    });
    container.querySelectorAll("[data-record-ap]").forEach((boton) => {
      boton.addEventListener("click", () =>
        modals.openAporteApartadoModal(boton.getAttribute("data-record-ap"))
      );
    });
  }

  function vincularResumenActions(container, estado, modelo) {
    container.querySelector("#btnExportFinanceCsv")?.addEventListener("click", () => {
      const csv = construirFinanceCSV(
        estado,
        modelo.range,
        modelo.config.opcion,
        modelo.metrics,
        modelo.periodContext.id
      );
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      descargarBlob(blob, `fisioclara-informe-${modelo.range.start}-${modelo.range.end}.csv`);
      mostrarToast("Informe CSV descargado");
    });

    container.querySelector("#btnPrintFinanceReport")?.addEventListener("click", () => {
      const details = [...container.querySelectorAll(".analysis-details, .finance-report-details")];
      const estadoAnterior = details.map((elemento) => elemento.open);
      details.forEach((elemento) => {
        elemento.open = true;
      });
      document.body.classList.add("printing-finance-report");
      const limpiarImpresion = () => {
        document.body.classList.remove("printing-finance-report");
        details.forEach((elemento, indice) => {
          elemento.open = estadoAnterior[indice];
        });
      };
      window.addEventListener("afterprint", limpiarImpresion, { once: true });
      try {
        window.print();
      } catch (error) {
        window.removeEventListener("afterprint", limpiarImpresion);
        limpiarImpresion();
        console.error("No se pudo abrir la impresión del análisis:", error);
        mostrarToast("No se pudo preparar el PDF. Intenta usar la opción de impresión del navegador.");
      }
    });
  }

  function vincularProyeccionesActions(container, cantidadDisponible) {
    const slider = container.querySelector("#moneyProjectionPeriods");
    const etiqueta = container.querySelector("#moneyProjectionPeriodsLabel");
    slider?.addEventListener("input", () => {
      if (etiqueta) etiqueta.textContent = slider.value;
    });
    slider?.addEventListener("change", () => {
      cantidadPeriodosProyeccion = Number(slider.value);
      alRepresentar();
    });
    container.querySelector("#moneyProjectionHorizon")?.addEventListener("change", (event) => {
      horizonteProyeccion = Number(event.currentTarget.value);
      alRepresentar();
    });
    container.querySelector("[data-projection-go-analysis]")?.addEventListener("click", () => {
      establecerSubPestana("resumen");
      alRepresentar();
    });
    if (cantidadDisponible === 0) cantidadPeriodosProyeccion = 0;
  }

  function crearModeloProyecciones(estado, { cargando = false, resultado = null, error = null } = {}) {
    const opcionesModelo = {
      tab: "proyecciones",
      periodSource: periodoOrigen,
      expenseFrequency: gastoFrecuencia,
      projectionData: resultado,
      projectionPeriodCount: 0,
      projectionHorizon: horizonteProyeccion,
      projectionLoading: cargando,
      projectionError: error
    };
    const cantidadDisponible = crearMoneyModelo(estado, opcionesModelo).closedPeriodCount;
    if (cantidadDisponible === 0) {
      cantidadPeriodosProyeccion = 0;
    } else if (
      cantidadPeriodosProyeccion === null ||
      cantidadPeriodosProyeccion < 1 ||
      cantidadPeriodosProyeccion > cantidadDisponible
    ) {
      cantidadPeriodosProyeccion = cantidadDisponible;
    }
    return crearMoneyModelo(estado, {
      ...opcionesModelo,
      projectionPeriodCount: cantidadPeriodosProyeccion
    });
  }

  async function representarProyecciones(container, estado, esActualRepresentar) {
    const solicitudId = ++solicitudProyeccionId;
    const modeloInicial = crearModeloProyecciones(estado);
    const cantidadDisponible = modeloInicial.closedPeriodCount;
    const modeloCargando = crearModeloProyecciones(estado, { cargando: cantidadDisponible > 0 });
    container.innerHTML = representarMoneyVista(modeloCargando);
    vincularPestanaNavegacion(container);
    vincularPeriodoActions(container, estado, modeloCargando);
    vincularProyeccionesActions(container, cantidadDisponible);
    vincularCarousels(container);
    if (!cantidadDisponible || !esActualRepresentar()) return;

    let modeloRenderizado = modeloCargando;
    try {
      if (typeof almacen.fetchProjections !== "function") {
        throw new Error("Las proyecciones requieren conexión con el backend.");
      }
      const resultado = await almacen.fetchProjections(
        cantidadPeriodosProyeccion,
        horizonteProyeccion,
        modeloCargando.projectionReference
      );
      if (solicitudId !== solicitudProyeccionId || !esActualRepresentar()) return;
      modeloRenderizado = crearModeloProyecciones(estado, { resultado });
      container.innerHTML = representarMoneyVista(modeloRenderizado);
    } catch (error) {
      if (solicitudId !== solicitudProyeccionId || !esActualRepresentar()) return;
      modeloRenderizado = crearModeloProyecciones(estado, { error: error.message || "Error de conexión." });
      container.innerHTML = representarMoneyVista(modeloRenderizado);
    }
    vincularPestanaNavegacion(container);
    vincularPeriodoActions(container, estado, modeloRenderizado);
    vincularProyeccionesActions(container, cantidadDisponible);
    vincularCarousels(container);
  }

  async function cargarMetricas(inicio, fin, opcion) {
    if (typeof almacen.fetchMetrics !== "function") return null;
    try {
      return await almacen.fetchMetrics(inicio, fin, opcion);
    } catch (error) {
      console.error("No se pudieron cargar las métricas financieras:", error);
      return null;
    }
  }

  async function representar(container, estado, esActualRepresentar = () => true) {
    if (activoSubPestana === "proyecciones") {
      await representarProyecciones(container, estado, esActualRepresentar);
      return;
    }
    const obtenerRango = (moduloClave) => {
      const referenciaFecha = estado.config.selectorGlobal.fechaReferencia || estado.meta.hoyISO;
      if (moduloClave) {
        const moduloConfiguracion = estado.config.periodicidades?.[moduloClave];
        const globalConfiguracion = estado.config.selectorGlobal;
        const configuracionDiferente = moduloConfiguracion && (
          ["opcion", "modoPeriodo", "intervalo", "fechaAncla", "customStart", "customEnd"].some(
            (clave) => (moduloConfiguracion[clave] ?? null) !== (globalConfiguracion[clave] ?? null)
          ) ||
          !mismosAjustesPorPeriodo(moduloConfiguracion.ajustesPorPeriodo, globalConfiguracion.ajustesPorPeriodo)
        );
        const usarOwn = periodoOrigen === "propio" && Boolean(configuracionDiferente);
        const configuracion = usarOwn ? moduloConfiguracion : globalConfiguracion;
        return { range: resolverPeriodoRango(configuracion, referenciaFecha), option: configuracion.opcion, config: configuracion };
      }
      const configuracion = estado.config.selectorGlobal;
      return { range: resolverPeriodoRango(configuracion, referenciaFecha), option: configuracion.opcion, config: configuracion };
    };
    const periodo =
      activoSubPestana === "ingresos" ? obtenerRango("ingresos")
        : activoSubPestana === "apartados" ? obtenerRango("apartados")
          : obtenerRango();
    const { range: rango, option: opcion, config: configuracionPeriodo } = periodo;
    const servidorMetricas = await cargarMetricas(
      rango.start,
      rango.end,
      opcion
    );
    if (!esActualRepresentar()) return;
    const estadoActual = almacen.getState();
    let anteriorMetricas = null;
    if (activoSubPestana === "resumen") {
      anteriorMetricas = await cargarMetricas(rango.prevStart, rango.prevEnd, opcion);
      if (!esActualRepresentar()) return;
    }
    const modelo = crearMoneyModelo(estadoActual, {
      tab: activoSubPestana,
      periodSource: periodoOrigen,
      expenseFrequency: gastoFrecuencia,
      incomeFilter: ingresoFiltro,
      serverMetrics: servidorMetricas,
      previousMetrics: anteriorMetricas
    });
    modelo.metricsUnavailable = !servidorMetricas || (activoSubPestana === "resumen" && !anteriorMetricas);

    container.innerHTML = representarMoneyVista(modelo);

    vincularPestanaNavegacion(container);
    vincularPeriodoActions(container, estado, modelo);
    if (activoSubPestana === "ingresos") vincularIngresoActions(container, modelo);
    if (activoSubPestana === "gastos") vincularGastoActions(container, estado, modelo);
    if (activoSubPestana === "apartados") vincularApartmentActions(container, modelo);
    if (activoSubPestana === "resumen") vincularResumenActions(container, estado, modelo);

    vincularCarousels(container);
  }

  return {
    render: representar,
    setSubTab: establecerSubPestana,
    setPeriodSource: establecerPeriodoOrigen,
    getSubTab: () => activoSubPestana
  };
}
