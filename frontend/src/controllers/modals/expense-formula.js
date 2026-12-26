import { formatearCOP } from "../../core/formatters.js";

function obtenerVariables(expression) {
  const variables = [];
  const patron = /[A-Za-z_][A-Za-z0-9_]*/g;
  for (const coincidencia of expression.matchAll(patron)) {
    const nombre = coincidencia[0];
    const siguiente = expression.slice(coincidencia.index + nombre.length).match(/^\s*/)?.[0].length || 0;
    if (
      ["porcentaje", "raiz"].includes(nombre) &&
      expression[coincidencia.index + nombre.length + siguiente] === "("
    ) {
      continue;
    }
    if (!variables.includes(nombre)) variables.push(nombre);
  }
  return variables;
}

/**
 * Configura el editor interactivo de fórmulas matemáticas dentro del modal de gastos.
 * @param {HTMLElement} panel Contenedor del modal activo.
 * @param {object} [opciones] Dependencias y estado inicial (`almacen`, `inputMonto`, `formulaInicial`).
 * @returns {{getSnapshot: Function, applyIfPending: Function, cleanup: Function}} Controles del editor de fórmulas.
 */
export function configurarEditorFormulaGasto(panel, { almacen, inputMonto, formulaInicial = null } = {}) {
  const expressionInput = panel.querySelector("#expenseFormulaExpression");
  const variablesContainer = panel.querySelector("#expenseFormulaVariables");
  const keypad = panel.querySelector("#expenseFormulaKeypad");
  const statusElement = panel.querySelector("#expenseFormulaStatus");
  const resultElement = panel.querySelector("#expenseFormulaResult");
  const applyButton = panel.querySelector("#expenseFormulaApply");
  if (
    !expressionInput ||
    !variablesContainer ||
    !keypad ||
    !statusElement ||
    !resultElement ||
    !applyButton ||
    !inputMonto
  ) {
    throw new Error("No se pudo inicializar la calculadora de gastos: faltan elementos del formulario.");
  }

  let variablesIniciales = formulaInicial?.variables || {};
  expressionInput.value = formulaInicial?.expression || "";
  let formulaAplicada = formulaInicial ? structuredClone(formulaInicial) : null;
  let montoFormula = formulaInicial ? Number(inputMonto.value) : null;
  let calculoConfirmado = Boolean(formulaInicial);
  let timer = null;
  let solicitudId = 0;

  function invalidarFormula(mensaje = "Aún no se ha aplicado una fórmula a este valor.") {
    formulaAplicada = null;
    montoFormula = null;
    calculoConfirmado = false;
    applyButton.disabled = true;
    resultElement.textContent = "";
    statusElement.textContent = mensaje;
    statusElement.dataset.state = "idle";
  }

  function capturarVariables(nombres) {
    const valores = {};
    for (const nombre of nombres) {
      const input = variablesContainer.querySelector(`[data-formula-variable="${nombre}"]`);
      if (!input || input.value.trim() === "") return null;
      const valor = Number(input.value);
      if (!Number.isFinite(valor) || valor < 0) return null;
      valores[nombre] = valor;
    }
    return valores;
  }

  function renderizarVariables() {
    const valores = { ...variablesIniciales };
    variablesContainer.querySelectorAll("[data-formula-variable]").forEach((input) => {
      if (input.value.trim() !== "") valores[input.dataset.formulaVariable] = Number(input.value);
    });
    const nombres = obtenerVariables(expressionInput.value);
    variablesContainer.replaceChildren();
    if (!nombres.length) {
      const ayuda = document.createElement("p");
      ayuda.className = "field-help";
      ayuda.textContent = "Usa nombres como cantidad, precio_unitario o transporte.";
      variablesContainer.append(ayuda);
      return;
    }

    for (const nombre of nombres) {
      const grupo = document.createElement("div");
      grupo.className = "field-group expense-formula-variable";
      const label = document.createElement("label");
      label.className = "field-label";
      label.textContent = nombre.replaceAll("_", " ");
      const input = document.createElement("input");
      input.id = `expenseFormulaVariable-${nombre}`;
      label.htmlFor = input.id;
      input.type = "number";
      input.min = "0";
      input.step = "any";
      input.inputMode = "decimal";
      input.className = "input-box num";
      input.autocomplete = "off";
      input.dataset.formulaVariable = nombre;
      input.placeholder = "0";
      if (Object.hasOwn(valores, nombre)) input.value = String(valores[nombre]);
      input.addEventListener("input", programarVistaPrevia);
      grupo.append(label, input);
      variablesContainer.append(grupo);
    }
  }

  async function calcularVistaPrevia() {
    const id = ++solicitudId;
    const expression = expressionInput.value.trim();
    const names = obtenerVariables(expression);
    const variables = capturarVariables(names);
    if (!expression) {
      invalidarFormula("Escribe una fórmula para obtener una vista previa.");
      return;
    }
    if (!variables) {
      invalidarFormula("Completa los valores de las variables para calcular.");
      return;
    }

    applyButton.disabled = true;
    statusElement.textContent = "Calculando…";
    statusElement.dataset.state = "pending";
    try {
      const resultado = await almacen.previewExpenseFormula(expression, variables);
      if (id !== solicitudId) return;
      formulaAplicada = { version: 1, expression, variables };
      montoFormula = resultado.amount;
      calculoConfirmado = false;
      resultElement.textContent = formatearCOP(resultado.amount);
      statusElement.textContent = "Vista previa validada por el backend.";
      statusElement.dataset.state = "success";
      applyButton.disabled = false;
    } catch (error) {
      if (id !== solicitudId) return;
      formulaAplicada = null;
      montoFormula = null;
      resultElement.textContent = "";
      statusElement.textContent = error.message || "No se pudo validar la fórmula.";
      statusElement.dataset.state = "error";
    }
  }

  function programarVistaPrevia() {
    if (timer) clearTimeout(timer);
    solicitudId += 1;
    invalidarFormula("Los cambios requieren una nueva vista previa.");
    timer = setTimeout(calcularVistaPrevia, 350);
  }

  expressionInput.addEventListener("input", () => {
    variablesIniciales = {};
    renderizarVariables();
    programarVistaPrevia();
  });
  keypad?.addEventListener("click", (event) => {
    const objetivo = event.target;
    if (!(objetivo instanceof Element)) return;
    const boton = objetivo.closest("button[data-formula-insert], button[data-formula-action]");
    if (!boton || !keypad.contains(boton)) return;

    const accion = boton.dataset.formulaAction;
    if (accion === "clear") {
      expressionInput.value = "";
      expressionInput.setSelectionRange(0, 0);
    } else if (accion === "backspace") {
      const inicio = expressionInput.selectionStart;
      const fin = expressionInput.selectionEnd;
      if (inicio === fin && inicio > 0) {
        expressionInput.setRangeText("", inicio - 1, fin, "end");
      } else if (inicio !== fin) {
        expressionInput.setRangeText("", inicio, fin, "end");
      } else {
        return;
      }
    } else {
      const inicio = expressionInput.selectionStart;
      const fin = expressionInput.selectionEnd;
      const texto = boton.dataset.formulaInsert || "";
      expressionInput.setRangeText(texto, inicio, fin, "end");
      const posicion = expressionInput.selectionStart - Number(boton.dataset.formulaCaretOffset || 0);
      expressionInput.setSelectionRange(posicion, posicion);
    }

    expressionInput.focus();
    expressionInput.dispatchEvent(new Event("input", { bubbles: true }));
  });
  inputMonto.addEventListener("input", () => {
    if (formulaAplicada && Number(inputMonto.value) !== montoFormula) {
      invalidarFormula("Se modificó el valor manualmente; no se guardará la fórmula anterior.");
    }
  });
  applyButton.addEventListener("click", () => {
    if (!formulaAplicada || montoFormula === null) return;
    inputMonto.value = String(montoFormula);
    calculoConfirmado = true;
    inputMonto.dispatchEvent(new Event("input", { bubbles: true }));
    statusElement.textContent = "Valor calculado y fórmula listos para guardar.";
    statusElement.dataset.state = "success";
  });

  renderizarVariables();
  if (formulaInicial) {
    resultElement.textContent = formatearCOP(montoFormula);
    applyButton.disabled = false;
    statusElement.textContent = "Fórmula guardada. Puedes cambiarla o aplicar una vista previa.";
    statusElement.dataset.state = "success";
  } else {
    statusElement.textContent = "Escribe una fórmula para obtener una vista previa del valor.";
    statusElement.dataset.state = "idle";
  }

  return {
    getSnapshot: () => formulaAplicada && calculoConfirmado && Number(inputMonto.value) === montoFormula
      ? structuredClone(formulaAplicada)
      : null,
    cleanup: () => {
      if (timer) clearTimeout(timer);
      solicitudId += 1;
    }
  };
}
