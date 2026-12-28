import {
  GASTO_FREQUENCIES,
  PERIODO_FRECUENCIA_POR_OPCION
} from "../../config/constants.js";
import { formatearCOP } from "../../core/formatters.js";
import { formatearFechaCorto } from "../../core/periods.js";
import { asegurarPeriodoAbierto, obtenerContextoPeriodo } from "../../core/financial-periods.js";
import { obtenerAlmacen } from "../../core/store.js";
import { representarPlantilla } from "../../core/templates.js";
import {
  obtenerConsecutiveDates,
  esValidoISOFecha,
  MAX_SERIES_DIAS
} from "../../domain/dates.js";
import { leerEnteroSeguro } from "../../domain/validation.js";
import { confirmarDialog, abrirPanel } from "../../ui/modal.js";
import { mostrarToast } from "../../ui/toast.js";
import { configurarEditorFormulaGasto } from "./expense-formula.js";
import { representarContextoPeriodo } from "../../views/period-navigation.js";
import {
  frecuenciaGastoPermitida,
  generarFechasGastoEnRango
} from "../../../../shared/expense-scheduling.js";
import { crearCategoriaModals } from "./categories.js";

function generarFechasRegistroGasto({ inicio, fin, frecuencia }) {
  if (frecuencia === "Ocasional") {
    return esValidoISOFecha(inicio) && inicio === fin ? [inicio] : null;
  }
  return generarFechasGastoEnRango({ inicio, fin, frecuencia });
}

function abrirCreadorCategoriaConContexto() {
  const modals = crearCategoriaModals({
    sheetOpener: (html, alMount, opciones = {}) =>
      abrirPanel(html, alMount, { ...opciones, stack: true }),
  });
  modals.openCategoriaGastoEditor(null);
}

function agruparCategoriasGasto(categorias) {
  return GASTO_FREQUENCIES.map((frecuencia) => {
    const opciones = categorias
      .filter((categoria) =>
        (GASTO_FREQUENCIES.includes(categoria.frecuencia) ? categoria.frecuencia : "Ocasional") === frecuencia
      )
      .map((categoria) => ({
        id: categoria.id,
        name: categoria.nombre,
        label: `${categoria.nombre} · ${categoria.tipo || "Sin clasificar"}`
      }));
    return opciones.length ? { frequency: frecuencia, categories: opciones } : null;
  }).filter(Boolean);
}

function obtenerFrecuenciasPermitidas(contextoPeriodo, incluirOcasional = true) {
  return GASTO_FREQUENCIES.filter((frecuencia) =>
    (incluirOcasional && frecuencia === "Ocasional") ||
    frecuenciaGastoPermitida(frecuencia, contextoPeriodo.opcion)
  );
}

/**
 * Abre el flujo rápido para registrar un gasto según la categoría seleccionada.
 * @param {object} [opciones] Opciones de período y callback.
 * @returns {void}
 */
export function abrirRegistrarGastoModal({
  onRender: alRepresentar = () => {},
  periodContext: contextoPeriodoPropio = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const contextoPeriodo = obtenerContextoPeriodo(estado, contextoPeriodoPropio);
  if (estado.periodosFinancieros?.some(
    (periodo) => periodo.id === contextoPeriodo.id && periodo.estado === "cerrado"
  )) {
    mostrarToast("El período seleccionado está cerrado. Elige un período abierto para registrar el gasto.");
    return;
  }
  estado.otrosGastos = estado.otrosGastos || [];
  estado.categoriasGastos = estado.categoriasGastos || [];

  const frequencyGroups = agruparCategoriasGasto(estado.categoriasGastos);

  abrirPanel(
    representarPlantilla("modal-expense-register", {
      frequencyGroups,
      periodAssignment: representarContextoPeriodo(contextoPeriodo.etiqueta, {
        message: "El gasto quedará asociado a este período. No necesitas cerrar el anterior."
      })
    }),
    (panel, cerrar) => {
      const categoriaEl = panel.querySelector("#registroGastoCategoria");
      const camposEl = panel.querySelector("#registroGastoCampos");
      let limpiarEditorFormula = () => {};

      panel.querySelector("#btnCrearCategoriaDesdeGasto")?.addEventListener("click", () => {
        abrirCreadorCategoriaConContexto();
      });

      const representarCampos = (categoria) => {
        limpiarEditorFormula();
        if (!categoria) {
          camposEl.innerHTML = '<p class="field-help expense-category-prompt">Selecciona una categoría.</p>';
          return;
        }

        const configuracionCategoria = estado.categoriasGastos.find((elemento) => elemento.nombre === categoria);
        const frecuenciaInicial = GASTO_FREQUENCIES.includes(configuracionCategoria?.frecuencia)
          ? configuracionCategoria.frecuencia
          : PERIODO_FRECUENCIA_POR_OPCION[contextoPeriodo.opcion] || "Mensual";
        const frecuenciasPermitidas = obtenerFrecuenciasPermitidas(contextoPeriodo);
        const frecuenciaInicialPermitida = frecuenciasPermitidas.includes(frecuenciaInicial)
          ? frecuenciaInicial
          : PERIODO_FRECUENCIA_POR_OPCION[contextoPeriodo.opcion] || frecuenciasPermitidas.at(-1);
        const fechaPredeterminada = estado.meta.hoyISO >= contextoPeriodo.inicio &&
          estado.meta.hoyISO <= contextoPeriodo.fin
          ? estado.meta.hoyISO
          : contextoPeriodo.inicio;
        const fechaFinPredeterminada = frecuenciaInicialPermitida === "Ocasional"
          ? fechaPredeterminada
          : contextoPeriodo.fin;
        const fechasPredeterminadas = generarFechasRegistroGasto({
          inicio: fechaPredeterminada,
          fin: fechaFinPredeterminada,
          frecuencia: frecuenciaInicialPermitida
        });
        const estadoPagoPredeterminado = fechasPredeterminadas?.some(
          (fecha) => fecha > estado.meta.hoyISO
        )
          ? "pendiente"
          : "pagado";

        camposEl.innerHTML = representarPlantilla("modal-expense-register-category", {
          frequencies: frecuenciasPermitidas.map((frecuencia) => ({
            name: frecuencia,
            selected: frecuencia === frecuenciaInicialPermitida
          })),
          defaultStart: fechaPredeterminada,
          defaultEnd: fechaFinPredeterminada,
          defaultPaymentDate: estado.meta.hoyISO,
          paymentPaid: estadoPagoPredeterminado === "pagado",
          paymentPending: estadoPagoPredeterminado === "pendiente",
          minDate: contextoPeriodo.inicio,
          maxDate: contextoPeriodo.fin,
          formulaExpression: ""
        });

        const desdeEl = camposEl.querySelector("#registroGastoDesde");
        const hastaEl = camposEl.querySelector("#registroGastoHasta");
        const frecuenciaEl = camposEl.querySelector("#registroGastoFrecuencia");
        const rangoEl = camposEl.querySelector("#registroGastoRango");
        const valorCategoriaEl = camposEl.querySelector("#registroGastoValor");
        const estadoPagoEl = camposEl.querySelector("#registroGastoEstadoPago");
        const fechaPagoEl = camposEl.querySelector("#registroGastoFechaPago");
        const fechaPagoWrapEl = camposEl.querySelector("#registroGastoFechaPagoWrap");
        const registrarEl = camposEl.querySelector("#btnRegistrarCategoria");
        let ultimaFechaFinNoOcasional = frecuenciaEl.value === "Ocasional"
          ? contextoPeriodo.fin
          : hastaEl.value;
        let frecuenciaAnterior = frecuenciaEl.value;
        const editorFormula = configurarEditorFormulaGasto(camposEl, {
          almacen,
          inputMonto: valorCategoriaEl
        });
        limpiarEditorFormula = editorFormula.cleanup;

        const actualizarEstadoPago = () => {
          const pagado = estadoPagoEl.value === "pagado";
          fechaPagoWrapEl.classList.toggle("hidden", !pagado);
          fechaPagoEl.disabled = !pagado;
          fechaPagoEl.required = pagado;
        };

        const actualizarPeriodo = () => {
          const esOcasional = frecuenciaEl.value === "Ocasional";
          hastaEl.disabled = esOcasional;
          if (esOcasional) hastaEl.value = desdeEl.value;
          desdeEl.max = hastaEl.value || contextoPeriodo.fin;
          hastaEl.min = desdeEl.value || contextoPeriodo.inicio;
          const fechas = generarFechasRegistroGasto({
            inicio: desdeEl.value,
            fin: hastaEl.value,
            frecuencia: frecuenciaEl.value
          });
          const valor = leerEnteroSeguro(valorCategoriaEl.value);
          if (rangoEl) {
            if (!fechas) {
              rangoEl.textContent = "Revisa las fechas del período y la frecuencia seleccionada.";
            } else {
              const cantidad = fechas.length;
              const estadoTexto = cantidad === 1
                ? (estadoPagoEl.value === "pendiente" ? "pendiente" : "pagado")
                : (estadoPagoEl.value === "pendiente" ? "pendientes" : "pagados");
              const montoTexto = valor !== null && valor > 0
                ? ` · ${formatearCOP(valor)} c/u · total ${formatearCOP(valor * cantidad)}`
                : " · falta el valor";
              rangoEl.textContent = `${cantidad} ${cantidad === 1 ? "gasto" : "gastos"} ${estadoTexto} · ${formatearFechaCorto(
                fechas[0]
              )}–${formatearFechaCorto(fechas.at(-1))}${montoTexto}`;
            }
          }
          registrarEl.textContent = fechas?.length > 1
            ? `Registrar ${fechas.length} gastos`
            : "Registrar gasto";
        };

        desdeEl?.addEventListener("change", actualizarPeriodo);
        hastaEl?.addEventListener("change", actualizarPeriodo);
        frecuenciaEl?.addEventListener("change", () => {
          if (frecuenciaEl.value === "Ocasional") {
            if (frecuenciaAnterior !== "Ocasional") {
              ultimaFechaFinNoOcasional = hastaEl.value;
            }
            hastaEl.value = desdeEl.value;
          } else if (frecuenciaAnterior === "Ocasional") {
            hastaEl.value = ultimaFechaFinNoOcasional >= desdeEl.value
              ? ultimaFechaFinNoOcasional
              : contextoPeriodo.fin;
          }
          frecuenciaAnterior = frecuenciaEl.value;
          actualizarPeriodo();
        });
        valorCategoriaEl?.addEventListener("input", actualizarPeriodo);
        estadoPagoEl?.addEventListener("change", actualizarPeriodo);
        estadoPagoEl?.addEventListener("change", actualizarEstadoPago);
        actualizarEstadoPago();
        actualizarPeriodo();

        camposEl.querySelector("#btnRegistrarCategoria")?.addEventListener("click", async () => {
          const desde = desdeEl.value;
          const hasta = hastaEl.value;
          const frecuencia = frecuenciaEl.value;
          if (!esValidoISOFecha(desde) || !esValidoISOFecha(hasta) || desde > hasta) {
            mostrarToast("Indica un rango Desde/Hasta válido para el gasto");
            return;
          }
          if (desde < contextoPeriodo.inicio || hasta > contextoPeriodo.fin) {
            mostrarToast("El rango del gasto debe permanecer dentro del período financiero seleccionado.");
            return;
          }
          if (frecuencia !== "Ocasional" && !frecuenciaGastoPermitida(frecuencia, contextoPeriodo.opcion)) {
            mostrarToast("La frecuencia seleccionada excede la duración del período principal.");
            return;
          }
          const nota = camposEl.querySelector("#registroGastoNota").value.trim();

          const valor = leerEnteroSeguro(valorCategoriaEl.value);
          if (valor === null || valor <= 0) {
            mostrarToast("Ingresa un valor mayor a $0");
            return;
          }
          const fechas = generarFechasRegistroGasto({ inicio: desde, fin: hasta, frecuencia });
          if (!fechas) {
            mostrarToast("El rango produce demasiadas fechas o no es válido.");
            return;
          }
          const estadoPago = estadoPagoEl.value;
          const fechaPago = fechaPagoEl.value;
          if (!["pagado", "pendiente"].includes(estadoPago)) {
            mostrarToast("Elige un estado de pago válido.");
            return;
          }
          if (estadoPago === "pagado" && !esValidoISOFecha(fechaPago)) {
            mostrarToast("Indica una fecha de pago válida.");
            return;
          }
          if (fechas.length > 1) {
            const aceptado = await confirmarDialog({
              title: "Confirmar serie de gastos",
              message: `Se crearán ${fechas.length} gastos ${estadoPago === "pagado" ? "pagados" : "pendientes"} de "${categoria}" por un total de ${formatearCOP(valor * fechas.length)}. ¿Continuar?`,
              confirmLabel: `Registrar ${fechas.length} gastos`
            });
            if (!aceptado) return;
          }
          const serieIdentificador = almacen.genId("otro_gas");
          const periodo = asegurarPeriodoAbierto(estado, contextoPeriodo);
          if (!periodo) {
            mostrarToast("El período seleccionado está cerrado. Elige un período abierto.");
            return;
          }
          fechas.forEach((fechaDia, indice) => {
            estado.otrosGastos.push({
              id: `${serieIdentificador}_${indice + 1}`,
              periodoId: periodo.id,
              frecuencia,
              categoria,
              fecha: fechaDia,
              fechaOcurrencia: fechaDia,
              fechaPago: estadoPago === "pagado" ? fechaPago : null,
              estadoPago,
              valor,
              nota,
              ...(editorFormula.getSnapshot()
                ? { calculoFormula: editorFormula.getSnapshot() }
                : {})
            });
          });
          almacen.addAudit(
            "Gasto registrado",
            `${categoria} · ${fechas.length} ocurrencia(s) · ${estadoPago}`,
            "—",
            formatearCOP(valor * fechas.length)
          );
          almacen.saveState();
          limpiarEditorFormula();
          cerrar();
          mostrarToast(
            `Gasto registrado por ${fechas.length} ocurrencia(s)${estadoPago === "pendiente" ? " pendiente(s) de pago" : ""}`
          );
          alRepresentar();
        });
      };

      categoriaEl.addEventListener("change", () => representarCampos(categoriaEl.value));
    }
  );
}

/**
 * Abre el modal para crear o editar un gasto manual o calculado por fórmula.
 * @param {string|null} gastoIdentificador Identificador del gasto a editar o `null` para uno nuevo.
 * @param {object} [opciones] Opciones de período, callback y estado de pago inicial.
 * @returns {Promise<void>}
 */
export async function abrirOtroGastoModal(gastoIdentificador, {
  onRender: alRepresentar = () => {},
  periodContext: contextoPeriodoPropio = null,
  initialPaymentStatus = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  estado.otrosGastos = estado.otrosGastos || [];
  estado.categoriasGastos = estado.categoriasGastos || [];
  const existente = gastoIdentificador ? estado.otrosGastos.find((g) => g.id === gastoIdentificador) : null;
  const contextoPeriodo = obtenerContextoPeriodo(estado, contextoPeriodoPropio);
  const periodoCerrado = Boolean(existente && estado.periodosFinancieros?.some(
    (periodo) => periodo.id === existente.periodoId && periodo.estado === "cerrado"
  ));
  if (!existente && estado.periodosFinancieros?.some(
    (periodo) => periodo.id === contextoPeriodo.id && periodo.estado === "cerrado"
  )) {
    mostrarToast("El período seleccionado está cerrado. Elige un período abierto para registrar el gasto.");
    return;
  }
  const categorias = estado.categoriasGastos;
  const periodoGastoExistente = existente?.periodoId
    ? estado.periodosFinancieros?.find((periodo) => periodo.id === existente.periodoId)
    : null;
  const contextoGastoExistente = periodoGastoExistente
    ? { ...contextoPeriodo, ...periodoGastoExistente }
    : contextoPeriodo;
  const categoriaInicial = existente?.categoria || categorias[0]?.nombre || "";
  const tieneExistenteCategoria = categorias.some((elemento) => elemento.nombre === existente?.categoria);
  const formularioCategorias = existente && !tieneExistenteCategoria
    ? [
      ...categorias,
      {
        nombre: existente.categoria,
        tipo: "Categoría eliminada",
        archived: true
      }
    ]
    : categorias;
  const frecuenciaCategoria = (nombre) => {
    const frecuencia = categorias.find((elemento) => elemento.nombre === nombre)?.frecuencia;
    if (GASTO_FREQUENCIES.includes(frecuencia)) return frecuencia;
    return existente?.categoria === nombre && GASTO_FREQUENCIES.includes(existente.frecuencia)
      ? existente.frecuencia
      : "Ocasional";
  };
  const frecuenciaInicial = frecuenciaCategoria(categoriaInicial);
  let confirmarDel = false;

  abrirPanel(
    representarPlantilla("modal-other-expense", {
      title: initialPaymentStatus === "pagado" && existente?.estadoPago === "pendiente"
        ? "Marcar gasto como pagado"
        : existente ? "Editar gasto" : "Registrar gasto",
      initialFrequency: frecuenciaInicial,
      categories: formularioCategorias.map((elemento) => ({
        name: elemento.nombre,
        selected: elemento.nombre === categoriaInicial,
        label: elemento.archived
          ? `${elemento.nombre} · Categoría eliminada (histórica)`
          : `${elemento.nombre} · ${elemento.tipo || "Sin clasificar"}`
      })),
      hasCategories: categorias.length > 0,
      hasCategoryOption: formularioCategorias.length > 0,
      defaultDate: existente?.fecha || estado.meta.hoyISO,
      periodAssignment: representarContextoPeriodo(contextoGastoExistente.etiqueta, {
        title: existente ? "Período del gasto" : "Período de registro",
        message: existente
          ? "Al guardar, el gasto seguirá asociado a este período."
          : "El gasto quedará asociado a este período. No necesitas cerrar el anterior."
      }),
      periodClosed: periodoCerrado,
      defaultOccurrenceDate: existente?.fechaOcurrencia || existente?.fecha || estado.meta.hoyISO,
      defaultPaymentDate: initialPaymentStatus === "pagado" && existente?.estadoPago === "pendiente"
        ? estado.meta.hoyISO
        : existente?.fechaPago || existente?.fecha || estado.meta.hoyISO,
      minDate: contextoGastoExistente.inicio,
      maxDate: contextoGastoExistente.fin,
      paymentStatus: initialPaymentStatus === "pagado"
        ? "pagado"
        : existente?.estadoPago || "pagado",
      paymentPaid: initialPaymentStatus === "pagado" || (existente?.estadoPago || "pagado") === "pagado",
      paymentPending: initialPaymentStatus !== "pagado" && existente?.estadoPago === "pendiente",
      defaultAmount: existente ? existente.valor : "",
      isNew: !existente,
      hideDaysWrap: frecuenciaInicial !== "Diario",
      maxDays: MAX_SERIES_DIAS,
      defaultNote: existente?.nota || "",
      formulaExpression: existente?.calculoFormula?.expression || "",
      hasFormula: Boolean(existente?.calculoFormula),
      deleteHelp: "Al eliminarlo, se actualizarán los totales del período.",
      submitLabel: initialPaymentStatus === "pagado" && existente?.estadoPago === "pendiente"
        ? "Confirmar pago"
        : existente ? "Guardar cambios" : "Registrar gasto",
      isEdit: Boolean(existente)
    }),
    (panel, cerrar) => {
      const categoriaEl = panel.querySelector("#otroGastoCategoria");
      const frecuenciaEl = panel.querySelector("#otroGastoFrecuencia");
      const diasWrapEl = panel.querySelector("#otroGastoDiasWrap");
      const diasEl = panel.querySelector("#otroGastoDias");
      const diasVistaPreviaEl = panel.querySelector("#otroGastoDiasPreview");
      const ocurrenciaFechaEl = panel.querySelector("#otroGastoFecha");
      const pagoFechaEl = panel.querySelector("#otroGastoFechaPago");
      const pagoEstadoEl = panel.querySelector("#otroGastoEstadoPago");
      const pagoFechaCampo = panel.querySelector("#otroGastoFechaPagoWrap");
      const editorFormula = configurarEditorFormulaGasto(panel, {
        almacen,
        inputMonto: panel.querySelector("#otroGastoValor"),
        formulaInicial: existente?.calculoFormula || null
      });

      panel.querySelector("#btnCrearCategoriaDesdeGasto")?.addEventListener("click", () => {
        abrirCreadorCategoriaConContexto();
      });

      const actualizarPagoFields = () => {
        const esPagado = pagoEstadoEl.value === "pagado";
        pagoFechaCampo.classList.toggle("hidden", !esPagado);
        pagoFechaEl.disabled = !esPagado;
        if (esPagado && !pagoFechaEl.value) pagoFechaEl.value = ocurrenciaFechaEl.value;
      };

      const actualizarDias = () => {
        if (!diasWrapEl || !diasEl || !diasVistaPreviaEl) return;
        const esDiario = frecuenciaCategoria(categoriaEl.value) === "Diario";
        diasWrapEl.classList.toggle("hidden", !esDiario);
        const fechas = obtenerConsecutiveDates(panel.querySelector("#otroGastoFecha").value, diasEl.value);
        const valor = leerEnteroSeguro(panel.querySelector("#otroGastoValor").value);
        diasVistaPreviaEl.textContent = fechas
          ? `${fechas.length} gastos · del ${formatearFechaCorto(fechas[0])} al ${formatearFechaCorto(
              fechas[fechas.length - 1]
            )} · total ${formatearCOP(valor * fechas.length)}`
          : `Elige entre 1 y ${MAX_SERIES_DIAS} días.`;
      };

      categoriaEl.addEventListener("change", () => {
        frecuenciaEl.textContent = frecuenciaCategoria(categoriaEl.value);
        actualizarDias();
      });
      pagoEstadoEl.addEventListener("change", actualizarPagoFields);
      actualizarPagoFields();
      diasEl?.addEventListener("input", actualizarDias);
      panel.querySelector("#otroGastoFecha").addEventListener("change", actualizarDias);
      panel.querySelector("#otroGastoValor").addEventListener("input", actualizarDias);
      actualizarDias();

      panel.querySelector("#btnGuardarOtroGasto").addEventListener("click", async () => {
        if (periodoCerrado) {
          mostrarToast("Este gasto pertenece a un período cerrado y no se puede modificar.");
          return;
        }
        const valor = leerEnteroSeguro(panel.querySelector("#otroGastoValor").value);
        if (valor === null || valor <= 0) {
          mostrarToast("Ingresa un valor mayor a $0");
          return;
        }
        if (!categoriaEl.value) {
          mostrarToast("Crea una categoría antes de registrar el gasto");
          return;
        }
        const fecha = panel.querySelector("#otroGastoFecha").value;
        if (!esValidoISOFecha(fecha)) {
          mostrarToast("Indica una fecha válida para el gasto");
          return;
        }
        if (fecha < contextoGastoExistente.inicio || fecha > contextoGastoExistente.fin) {
          mostrarToast("La fecha del gasto debe permanecer dentro de su período financiero.");
          return;
        }
        const estadoPago = pagoEstadoEl.value;
        const fechaPago = pagoFechaEl.value;
        if (estadoPago === "pagado" && !esValidoISOFecha(fechaPago)) {
          mostrarToast("Indica una fecha válida para el pago");
          return;
        }
        const payload = {
          frecuencia: frecuenciaCategoria(categoriaEl.value),
          categoria: categoriaEl.value,
          fecha,
          fechaOcurrencia: fecha,
          fechaPago: estadoPago === "pagado" ? fechaPago : null,
          estadoPago,
          valor,
          nota: panel.querySelector("#otroGastoNota").value.trim()
        };
        const calculoFormula = editorFormula.getSnapshot();
        if (calculoFormula) payload.calculoFormula = calculoFormula;

        let createdCantidad = 1;
        if (existente) {
          const anterior = formatearCOP(existente.valor);
          if (!calculoFormula) delete existente.calculoFormula;
          Object.assign(existente, payload);
          almacen.addAudit("Editar gasto", payload.categoria, anterior, formatearCOP(valor));
        } else {
          const fechas =
            frecuenciaCategoria(categoriaEl.value) === "Diario"
              ? obtenerConsecutiveDates(payload.fecha, diasEl?.value)
              : [payload.fecha];
          if (!fechas) {
            mostrarToast(`Elige entre 1 y ${MAX_SERIES_DIAS} días`);
            return;
          }
          if (fechas.length > 31) {
            const aceptado = await confirmarDialog({
              title: "Confirmar serie de gastos",
              message: `Se crearán ${fechas.length} gastos de "${payload.categoria}". ¿Continuar?`,
              confirmLabel: `Registrar ${fechas.length} gastos`
            });
            if (!aceptado) return;
          }
          createdCantidad = fechas.length;
          const periodo = asegurarPeriodoAbierto(estado, contextoPeriodo);
          if (!periodo) {
            mostrarToast("El período seleccionado está cerrado. Elige un período abierto.");
            return;
          }
          const serieIdentificador = almacen.genId("otro_gas");
          fechas.forEach((fechaDia, indice) => {
            estado.otrosGastos.push({
              id: `${serieIdentificador}_${indice + 1}`,
              periodoId: periodo.id,
              ...payload,
              fecha: fechaDia,
              fechaOcurrencia: fechaDia,
              fechaPago: estadoPago === "pagado" ? fechaDia : null
            });
          });
          almacen.addAudit(
            "Gasto registrado",
            `${payload.categoria} · ${fechas.length} ocurrencia(s)`,
            "—",
            formatearCOP(valor * fechas.length)
          );
        }

        almacen.saveState();
        editorFormula.cleanup();
        cerrar();
        mostrarToast(existente ? "Gasto guardado" : `Gasto registrado por ${createdCantidad} ocurrencia(s)`);
        alRepresentar();
      });

      panel.querySelector("#btnEliminarOtroGasto")?.addEventListener("click", (e) => {
        if (periodoCerrado) {
          mostrarToast("Este gasto pertenece a un período cerrado y no se puede eliminar.");
          return;
        }
        if (!confirmarDel) {
          confirmarDel = true;
          e.target.textContent = "Confirmar eliminación";
          return;
        }
        estado.otrosGastos = estado.otrosGastos.filter((g) => g.id !== existente.id);
        const programacion = (estado.gastosRecurrentes || []).find(
          (elemento) => elemento.id === existente.recurrenteId
        );
        if (programacion) {
          const ocurrencia = programacion.ocurrencias.find(
            (elemento) => elemento.fecha === existente.fechaProgramada && elemento.gastoId === existente.id
          );
          if (ocurrencia) {
            ocurrencia.gastoId = null;
            ocurrencia.omitida = true;
          }
        }
        almacen.addAudit("Eliminar gasto", existente.categoria, formatearCOP(existente.valor), "Eliminado");
        almacen.saveState();
        editorFormula.cleanup();
        cerrar();
        mostrarToast("Gasto eliminado");
        alRepresentar();
      });
    }
  );
}

/**
 * Abre el modal para programar, editar o eliminar un gasto recurrente periódico.
 * @param {string|null} gastoRecurrenteId Identificador de la plantilla recurrente o `null` para crear una.
 * @param {object} [opciones] Opciones del modal (`onRender`).
 * @returns {void}
 */
export function abrirGastoRecurrenteModal(gastoRecurrenteId, {
  onRender: alRepresentar = () => {},
  periodContext: contextoPeriodoPropio = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  estado.gastosRecurrentes ||= [];
  estado.otrosGastos ||= [];
  estado.categoriasGastos ||= [];
  const existente = estado.gastosRecurrentes.find((elemento) => elemento.id === gastoRecurrenteId);
  const categorias = estado.categoriasGastos;
  const contextoActivo = obtenerContextoPeriodo(estado, contextoPeriodoPropio);
  const periodoExistente = existente?.periodoId
    ? estado.periodosFinancieros?.find((periodo) => periodo.id === existente.periodoId)
    : null;
  if (existente?.periodoId && !periodoExistente) {
    mostrarToast("No se encontró el período vinculado a esta programación.");
    return;
  }
  const contextoPeriodo = periodoExistente
    ? {
      id: periodoExistente.id,
      opcion: periodoExistente.opcion,
      inicio: periodoExistente.inicio,
      fin: periodoExistente.fin,
      etiqueta: periodoExistente.etiqueta || contextoActivo.etiqueta
    }
    : contextoActivo;
  if (estado.periodosFinancieros?.some(
    (periodo) => periodo.id === contextoPeriodo.id && periodo.estado === "cerrado"
  )) {
    mostrarToast("El período seleccionado está cerrado. Elige un período abierto para programar gastos.");
    return;
  }
  const frecuencias = obtenerFrecuenciasPermitidas(contextoPeriodo, false);
  const categoriaPredeterminada =
    categorias.find((categoria) => categoria.nombre === existente?.categoria) || categorias[0];
  const frecuenciaCategoria = GASTO_FREQUENCIES.includes(categoriaPredeterminada?.frecuencia)
    ? categoriaPredeterminada.frecuencia
    : PERIODO_FRECUENCIA_POR_OPCION[contextoPeriodo.opcion];
  const frecuenciaPredeterminada = frecuencias.includes(existente?.frecuencia)
    ? existente.frecuencia
    : frecuencias.includes(frecuenciaCategoria)
      ? frecuenciaCategoria
      : PERIODO_FRECUENCIA_POR_OPCION[contextoPeriodo.opcion] || frecuencias.at(-1);
  const fechaInicioExistente = existente?.fechaInicio;
  const fechaFinExistente = existente?.fechaFin;
  const usarFechasExistentes = fechaInicioExistente >= contextoPeriodo.inicio &&
    fechaInicioExistente <= contextoPeriodo.fin &&
    fechaFinExistente >= fechaInicioExistente &&
    fechaFinExistente <= contextoPeriodo.fin;
  const fechaInicioPredeterminada = estado.meta.hoyISO >= contextoPeriodo.inicio &&
    estado.meta.hoyISO <= contextoPeriodo.fin
    ? estado.meta.hoyISO
    : contextoPeriodo.inicio;

  if (!categorias.length) {
    mostrarToast("Crea una categoría de gastos antes de programar un gasto");
    return;
  }

  abrirPanel(
    representarPlantilla("modal-recurring-expense", {
      title: existente ? "Editar gasto programado" : "Programar gasto recurrente",
      categoryGroups: agruparCategoriasGasto(categorias).map((grupo) => ({
        ...grupo,
        categories: grupo.categories.map((categoria) => ({
          ...categoria,
          selected: categoria.name === (existente?.categoria || categoriaPredeterminada?.nombre)
        }))
      })),
      frequencies: frecuencias.map((frecuencia) => ({
        name: frecuencia,
        label: frecuencia,
        selected: frecuencia === frecuenciaPredeterminada
      })).concat({
        name: "Ocasional",
        label: "Ocasional",
        disabled: true
      }),
      types: ["fijo", "variable"].map((tipoImporte) => ({
        value: tipoImporte,
        label: tipoImporte === "fijo" ? "Valor fijo" : "Valor variable",
        selected: tipoImporte === (existente?.tipoImporte || "fijo")
      })),
      defaultName: existente?.nombre || "",
      defaultDescription: existente?.descripcion || "",
      defaultInterval: existente?.intervalo || 1,
      defaultAmount: existente?.valor || "",
      defaultStart: usarFechasExistentes ? fechaInicioExistente : fechaInicioPredeterminada,
      defaultEnd: usarFechasExistentes ? fechaFinExistente : contextoPeriodo.fin,
      minDate: contextoPeriodo.inicio,
      maxDate: contextoPeriodo.fin,
      periodAssignment: representarContextoPeriodo(contextoPeriodo.etiqueta, {
        title: "Período de la programación",
        message: "La programación usará este período; crearla no cierra el anterior."
      }),
      isEditing: Boolean(existente),
      submitLabel: existente ? "Guardar programación" : "Crear programación"
    }),
    (panel, cerrar) => {
      const categoriaEl = panel.querySelector("#gastoProgramadoCategoria");
      const inicioEl = panel.querySelector("#gastoProgramadoInicio");
      const finEl = panel.querySelector("#gastoProgramadoFin");
      const frecuenciaEl = panel.querySelector("#gastoProgramadoFrecuencia");
      const intervaloEl = panel.querySelector("#gastoProgramadoIntervalo");
      const previewEl = panel.querySelector("#gastoProgramadoVistaPrevia");
      const valorEl = panel.querySelector("#gastoProgramadoValor");
      const tipoImporteEl = panel.querySelector("#gastoProgramadoTipoImporte");
      const editorFormula = configurarEditorFormulaGasto(panel, {
        almacen,
        inputMonto: valorEl
      });
      panel.querySelector("[data-close-modal]")?.addEventListener(
        "click",
        editorFormula.cleanup,
        { once: true }
      );
      const actualizarVistaPrevia = () => {
        inicioEl.max = finEl.value || contextoPeriodo.fin;
        finEl.min = inicioEl.value || contextoPeriodo.inicio;
        const fechas = generarFechasGastoEnRango({
          inicio: inicioEl.value,
          fin: finEl.value,
          frecuencia: frecuenciaEl.value,
          intervalo: Number(intervaloEl.value)
        });
        const valor = leerEnteroSeguro(valorEl.value);
        if (!fechas) {
          previewEl.textContent = "Revisa fechas y frecuencia.";
        } else {
          const montoTexto = valor !== null && valor > 0
            ? ` · ${formatearCOP(valor)} c/u · total ${tipoImporteEl.value === "variable" ? "estimado " : ""}${formatearCOP(valor * fechas.length)}`
            : "";
          const cantidad = `${fechas.length} ${fechas.length === 1 ? "fecha" : "fechas"}`;
          previewEl.textContent = `${cantidad} · ${formatearFechaCorto(fechas[0])}–${formatearFechaCorto(
            fechas.at(-1)
          )}${montoTexto}`;
        }
      };
      categoriaEl.addEventListener("change", () => {
        const categoria = categorias.find((elemento) => elemento.id === categoriaEl.value);
        const frecuencia = GASTO_FREQUENCIES.includes(categoria?.frecuencia)
          ? categoria.frecuencia
          : null;
        if (frecuencia && frecuencias.includes(frecuencia)) frecuenciaEl.value = frecuencia;
        actualizarVistaPrevia();
      });
      [inicioEl, finEl, frecuenciaEl, intervaloEl, tipoImporteEl].forEach((elemento) =>
        elemento.addEventListener("change", actualizarVistaPrevia)
      );
      valorEl.addEventListener("input", actualizarVistaPrevia);
      actualizarVistaPrevia();

      panel.querySelector("#btnGuardarGastoProgramado").addEventListener("click", () => {
        const nombre = panel.querySelector("#gastoProgramadoNombre").value.trim();
        const descripcion = panel.querySelector("#gastoProgramadoDescripcion").value.trim();
        const categoria = categorias.find(
          (elemento) => elemento.id === panel.querySelector("#gastoProgramadoCategoria").value
        );
        const frecuencia = panel.querySelector("#gastoProgramadoFrecuencia").value;
        const intervalo = Number(panel.querySelector("#gastoProgramadoIntervalo").value);
        const valor = leerEnteroSeguro(panel.querySelector("#gastoProgramadoValor").value);
        const tipoImporte = panel.querySelector("#gastoProgramadoTipoImporte").value;
        const fechaInicio = inicioEl.value;
        const fechaFin = finEl.value;

        if (!nombre || !/\p{L}/u.test(nombre)) {
          mostrarToast("Escribe un nombre válido para el gasto programado");
          return;
        }
        if (!categoria) {
          mostrarToast("Elige una categoría válida");
          return;
        }
        if (!frecuencias.includes(frecuencia)) {
          mostrarToast("Elige una frecuencia válida");
          return;
        }
        if (!Number.isInteger(intervalo) || intervalo < 1 || intervalo > 365) {
          mostrarToast("El intervalo debe estar entre 1 y 365");
          return;
        }
        if (valor === null || valor <= 0) {
          mostrarToast("Ingresa un valor mayor a $0");
          return;
        }
        if (!["fijo", "variable"].includes(tipoImporte)) {
          mostrarToast("Elige si el valor es fijo o variable");
          return;
        }
        if (!esValidoISOFecha(fechaInicio) || !esValidoISOFecha(fechaFin)) {
          mostrarToast("Indica un rango de fechas válido");
          return;
        }
        if (fechaInicio < contextoPeriodo.inicio || fechaFin > contextoPeriodo.fin) {
          mostrarToast("Las fechas deben permanecer dentro del período financiero seleccionado.");
          return;
        }
        if (fechaFin < fechaInicio) {
          mostrarToast("La fecha final no puede ser anterior a la fecha inicial");
          return;
        }
        if (!frecuenciaGastoPermitida(frecuencia, contextoPeriodo.opcion)) {
          mostrarToast("La frecuencia seleccionada excede la duración del período principal.");
          return;
        }
        const fechasProgramadas = generarFechasGastoEnRango({
          inicio: fechaInicio,
          fin: fechaFin,
          frecuencia,
          intervalo
        });
        if (!fechasProgramadas) {
          mostrarToast("El rango produce demasiadas ocurrencias o no es válido.");
          return;
        }
        const periodo = asegurarPeriodoAbierto(estado, contextoPeriodo);
        if (!periodo) {
          mostrarToast("El período seleccionado está cerrado. Elige un período abierto.");
          return;
        }

        const payload = {
          nombre,
          descripcion,
          categoria: categoria.nombre,
          frecuencia,
          intervalo,
          valor,
          tipoImporte,
          fechaInicio,
          fechaFin,
          periodoId: periodo.id,
          estado: existente?.estado || "activa"
        };
        if (existente) {
          if (!existente.periodoId) {
            for (const gasto of estado.otrosGastos) {
              if (gasto.recurrenteId !== existente.id) continue;
              delete gasto.recurrenteId;
              delete gasto.fechaProgramada;
            }
            existente.ocurrencias = existente.ocurrencias.map((ocurrencia) => ({
              ...ocurrencia,
              gastoId: null,
              omitida: true
            }));
          }
          const fechasPermitidas = new Set(fechasProgramadas);
          for (const gasto of estado.otrosGastos) {
            if (gasto.recurrenteId !== existente.id || fechasPermitidas.has(gasto.fechaProgramada)) continue;
            delete gasto.recurrenteId;
            delete gasto.fechaProgramada;
          }
          existente.ocurrencias = existente.ocurrencias.map((ocurrencia) =>
            fechasPermitidas.has(ocurrencia.fecha)
              ? ocurrencia
              : { ...ocurrencia, gastoId: null, omitida: true }
          );
          const anterior = `${existente.nombre} · ${existente.frecuencia}`;
          Object.assign(existente, payload);
          almacen.addAudit("Gasto programado actualizado", nombre, anterior, `${frecuencia} · ${valor}`);
        } else {
          estado.gastosRecurrentes.push({
            id: almacen.genId("gasto_rec"),
            ...payload,
            ocurrencias: []
          });
          almacen.addAudit("Gasto recurrente programado", nombre, "—", `${frecuencia} · ${valor}`);
        }
        editorFormula.cleanup();
        almacen.saveState();
        cerrar();
        mostrarToast(existente ? "Programación actualizada" : "Gasto recurrente programado");
        alRepresentar();
      });

      panel.querySelector("#btnEliminarGastoProgramado")?.addEventListener("click", async () => {
        const aceptado = await confirmarDialog({
          title: "Eliminar programación",
          message: "Se detendrán las próximas repeticiones. Los gastos que ya se generaron se conservarán.",
          confirmLabel: "Eliminar programación"
        });
        if (!aceptado) return;
        editorFormula.cleanup();
        estado.otrosGastos.forEach((gasto) => {
          if (gasto.recurrenteId !== existente.id) return;
          delete gasto.recurrenteId;
          delete gasto.fechaProgramada;
        });
        estado.gastosRecurrentes = estado.gastosRecurrentes.filter(
          (elemento) => elemento.id !== existente.id
        );
        almacen.addAudit("Programación de gasto eliminada", existente.nombre, "Activa", "Eliminada");
        almacen.saveState();
        cerrar();
        mostrarToast("Programación eliminada; los gastos anteriores se conservaron");
        alRepresentar();
      });
    }
  );
}
