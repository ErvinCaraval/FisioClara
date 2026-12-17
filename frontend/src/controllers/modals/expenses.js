import { GASTO_FREQUENCIES } from "../../config/constants.js";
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

/**
 * Abre el flujo rápido para registrar un gasto según la categoría seleccionada.
 * @param {object} [opciones] Opciones de período y callback (`onRender`, `periodContext`).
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

  const frecuenciaGroups = GASTO_FREQUENCIES.map((frecuencia) => {
    const categorias = estado.categoriasGastos
      .filter(
        (categoria) =>
          (GASTO_FREQUENCIES.includes(categoria.frecuencia) ? categoria.frecuencia : "Ocasional") === frecuencia
      )
      .map((categoria) => ({
        name: categoria.nombre,
        label: `${categoria.nombre} · ${categoria.tipo || "Sin clasificar"}`
      }));
    if (categorias.length === 0) return null;
    return {
      frequency: frecuencia,
      categories: categorias
    };
  }).filter(Boolean);

  abrirPanel(
    representarPlantilla("modal-expense-register", { frequencyGroups: frecuenciaGroups }),
    (panel, cerrar) => {
      const categoriaEl = panel.querySelector("#registroGastoCategoria");
      const camposEl = panel.querySelector("#registroGastoCampos");
      let limpiarEditorFormula = () => {};

      const representarCampos = (categoria) => {
        limpiarEditorFormula();
        if (!categoria) {
          camposEl.innerHTML = '<p class="field-help expense-category-prompt">Elige una categoría para completar el registro.</p>';
          return;
        }

        const configuracionCategoria = estado.categoriasGastos.find((elemento) => elemento.nombre === categoria);
        const frecuenciaInicial = GASTO_FREQUENCIES.includes(configuracionCategoria?.frecuencia)
          ? configuracionCategoria.frecuencia
          : "Ocasional";

        camposEl.innerHTML = representarPlantilla("modal-expense-register-category", {
          frequency: frecuenciaInicial,
          defaultDate: estado.meta.hoyISO,
          periodLabel: contextoPeriodo.etiqueta,
          isDaily: frecuenciaInicial === "Diario",
          maxDays: MAX_SERIES_DIAS,
          formulaExpression: ""
        });

        const diasEl = camposEl.querySelector("#registroGastoDias");
        const rangoEl = camposEl.querySelector("#registroGastoRango");
        const fechaEl = camposEl.querySelector("#registroGastoFecha");
        const valorCategoriaEl = camposEl.querySelector("#registroGastoValor");
        const editorFormula = configurarEditorFormulaGasto(camposEl, {
          almacen,
          inputMonto: valorCategoriaEl
        });
        limpiarEditorFormula = editorFormula.cleanup;

        const actualizarPeriodo = () => {
          if (!diasEl) return;
          const fechas = obtenerConsecutiveDates(fechaEl.value, diasEl.value);
          if (rangoEl) {
            rangoEl.textContent = fechas
              ? `${fechas.length} fechas · del ${formatearFechaCorto(fechas[0])} al ${formatearFechaCorto(
                  fechas[fechas.length - 1]
                )}`
              : `Elige entre 1 y ${MAX_SERIES_DIAS} días.`;
          }
        };

        diasEl?.addEventListener("input", actualizarPeriodo);
        fechaEl?.addEventListener("change", actualizarPeriodo);
        valorCategoriaEl?.addEventListener("input", actualizarPeriodo);
        actualizarPeriodo();

        camposEl.querySelector("#btnRegistrarCategoria")?.addEventListener("click", async () => {
          const fecha = fechaEl.value;
          if (!esValidoISOFecha(fecha)) {
            mostrarToast("Indica una fecha válida para el gasto");
            return;
          }
          const nota = camposEl.querySelector("#registroGastoNota").value.trim();

          const valor = leerEnteroSeguro(valorCategoriaEl.value);
          if (valor === null || valor <= 0) {
            mostrarToast("Ingresa un monto mayor a $0");
            return;
          }
          const fechas = frecuenciaInicial === "Diario" ? obtenerConsecutiveDates(fecha, diasEl.value) : [fecha];
          if (!fechas) {
            mostrarToast(`Elige entre 1 y ${MAX_SERIES_DIAS} días`);
            return;
          }
          if (fechas.length > 31) {
            const aceptado = await confirmarDialog({
              title: "Confirmar serie de gastos",
              message: `Se crearán ${fechas.length} gastos de "${categoria}". ¿Continuar?`,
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
              frecuencia: frecuenciaInicial,
              categoria,
              fecha: fechaDia,
              fechaOcurrencia: fechaDia,
              fechaPago: fechaDia,
              estadoPago: "pagado",
              valor,
              nota,
              ...(editorFormula.getSnapshot()
                ? { calculoFormula: editorFormula.getSnapshot() }
                : {})
            });
          });
          almacen.addAudit("Gasto registrado", `${categoria} · ${fechas.length} días`, "—", formatearCOP(valor * fechas.length));
          almacen.saveState();
          limpiarEditorFormula();
          cerrar();
          mostrarToast(`Gasto registrado por ${fechas.length} día(s)`);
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
 * @param {object} [opciones] Opciones de período y callback (`onRender`, `periodContext`).
 * @returns {Promise<void>}
 */
export async function abrirOtroGastoModal(gastoIdentificador, {
  onRender: alRepresentar = () => {},
  periodContext: contextoPeriodoPropio = null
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
      title: existente ? "Editar gasto" : "Registrar gasto",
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
      periodLabel: contextoPeriodo.etiqueta,
      periodClosed: periodoCerrado,
      defaultOccurrenceDate: existente?.fechaOcurrencia || existente?.fecha || estado.meta.hoyISO,
      defaultPaymentDate: existente?.fechaPago || existente?.fecha || estado.meta.hoyISO,
      paymentStatus: existente?.estadoPago || "pagado",
      paymentPaid: (existente?.estadoPago || "pagado") === "pagado",
      paymentPending: existente?.estadoPago === "pendiente",
      defaultAmount: existente ? existente.valor : "",
      isNew: !existente,
      hideDaysWrap: frecuenciaInicial !== "Diario",
      maxDays: MAX_SERIES_DIAS,
      defaultNote: existente?.nota || "",
      formulaExpression: existente?.calculoFormula?.expression || "",
      hasFormula: Boolean(existente?.calculoFormula),
      deleteHelp: "Al eliminarlo, se actualizarán los totales del período.",
      submitLabel: existente ? "Guardar cambios" : "Registrar gasto",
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
          mostrarToast("Ingresa un monto mayor a $0");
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
            `${payload.categoria} · ${fechas.length} días`,
            "—",
            formatearCOP(valor * fechas.length)
          );
        }

        almacen.saveState();
        editorFormula.cleanup();
        cerrar();
        mostrarToast(existente ? "Gasto guardado" : `Gasto registrado por ${createdCantidad} día(s)`);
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
export function abrirGastoRecurrenteModal(gastoRecurrenteId, { onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  estado.gastosRecurrentes ||= [];
  estado.otrosGastos ||= [];
  estado.categoriasGastos ||= [];
  const existente = estado.gastosRecurrentes.find((elemento) => elemento.id === gastoRecurrenteId);
  const categorias = estado.categoriasGastos;
  const frecuencias = GASTO_FREQUENCIES.filter((frecuencia) => frecuencia !== "Ocasional");

  if (!categorias.length) {
    mostrarToast("Crea una categoría de gastos antes de programar un gasto");
    return;
  }

  abrirPanel(
    representarPlantilla("modal-recurring-expense", {
      title: existente ? "Editar gasto programado" : "Programar gasto recurrente",
      categories: categorias.map((categoria) => ({
        id: categoria.id,
        name: categoria.nombre,
        selected: categoria.nombre === existente?.categoria
      })),
      frequencies: frecuencias.map((frecuencia) => ({
        name: frecuencia,
        selected: frecuencia === (existente?.frecuencia || "Mensual")
      })),
      types: ["fijo", "variable"].map((tipoImporte) => ({
        value: tipoImporte,
        label: tipoImporte === "fijo" ? "Monto fijo" : "Monto variable",
        selected: tipoImporte === (existente?.tipoImporte || "fijo")
      })),
      defaultName: existente?.nombre || "",
      defaultDescription: existente?.descripcion || "",
      defaultInterval: existente?.intervalo || 1,
      defaultAmount: existente?.valor || "",
      defaultStart: existente?.fechaInicio || estado.meta.hoyISO,
      defaultEnd: existente?.fechaFin || "",
      isEditing: Boolean(existente),
      submitLabel: existente ? "Guardar programación" : "Crear programación"
    }),
    (panel, cerrar) => {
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
        const fechaInicio = panel.querySelector("#gastoProgramadoInicio").value;
        const fechaFin = panel.querySelector("#gastoProgramadoFin").value || null;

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
          mostrarToast("Ingresa un monto mayor a $0");
          return;
        }
        if (!["fijo", "variable"].includes(tipoImporte)) {
          mostrarToast("Elige si el monto es fijo o variable");
          return;
        }
        if (!esValidoISOFecha(fechaInicio) || (fechaFin && !esValidoISOFecha(fechaFin))) {
          mostrarToast("Indica un rango de fechas válido");
          return;
        }
        if (fechaFin && fechaFin < fechaInicio) {
          mostrarToast("La fecha final no puede ser anterior a la fecha inicial");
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
          estado: existente?.estado || "activa"
        };
        if (existente) {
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
