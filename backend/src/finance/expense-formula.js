const MAX_EXPRESSION_LENGTH = 512;
const MAX_TOKEN_COUNT = 256;
const MAX_VARIABLE_COUNT = 24;
const RESERVED_IDENTIFIERS = new Set(["porcentaje", "raiz", "constructor", "prototype", "__proto__"]);

function errorFormula(mensaje) {
  const error = new Error(mensaje);
  error.statusCode = 400;
  return error;
}

function tokenizarFormula(expression) {
  if (typeof expression !== "string" || !expression.trim() || expression.length > MAX_EXPRESSION_LENGTH) {
    throw errorFormula(`La fórmula debe contener entre 1 y ${MAX_EXPRESSION_LENGTH} caracteres.`);
  }

  const tokens = [];
  let cursor = 0;
  while (cursor < expression.length) {
    const caracter = expression[cursor];
    if (/\s/.test(caracter)) {
      cursor += 1;
      continue;
    }

    const resto = expression.slice(cursor);
    const numero = resto.match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
    if (numero) {
      const valor = Number(numero[0]);
      if (!Number.isFinite(valor)) throw errorFormula("La fórmula contiene un número inválido.");
      tokens.push({ type: "number", value: valor });
      cursor += numero[0].length;
    } else {
      const identificador = resto.match(/^[A-Za-z_][A-Za-z0-9_]*/);
      if (identificador) {
        tokens.push({ type: "identifier", value: identificador[0] });
        cursor += identificador[0].length;
      } else if ("+-*/^(),−×÷".includes(caracter)) {
        const operador = caracter === "−" ? "-" : caracter === "×" ? "*" : caracter === "÷" ? "/" : caracter;
        tokens.push({ type: operador, value: operador });
        cursor += 1;
      } else {
        throw errorFormula(`Carácter no permitido en la fórmula: "${caracter}".`);
      }
    }

    if (tokens.length > MAX_TOKEN_COUNT) {
      throw errorFormula(`La fórmula supera el límite de ${MAX_TOKEN_COUNT} elementos.`);
    }
  }
  return tokens;
}

function analizarFormula(tokens) {
  let posicion = 0;
  let profundidad = 0;
  const variablesUsadas = new Set();
  const actual = () => tokens[posicion];
  const consumir = (esperado) => {
    if (actual()?.type !== esperado) {
      throw errorFormula(`Se esperaba "${esperado}" en la fórmula.`);
    }
    return tokens[posicion++];
  };

  function expresion() {
    let nodo = multiplicacion();
    while (actual()?.type === "+" || actual()?.type === "-") {
      const operador = tokens[posicion++].type;
      nodo = { type: "binary", operator: operador, left: nodo, right: multiplicacion() };
    }
    return nodo;
  }

  function multiplicacion() {
    let nodo = unario();
    while (actual()?.type === "*" || actual()?.type === "/") {
      const operador = tokens[posicion++].type;
      nodo = { type: "binary", operator: operador, left: nodo, right: unario() };
    }
    return nodo;
  }

  function unario() {
    if (actual()?.type === "+" || actual()?.type === "-") {
      const operador = tokens[posicion++].type;
      return { type: "unary", operator: operador, value: unario() };
    }
    return potencia();
  }

  function potencia() {
    let nodo = primario();
    if (actual()?.type === "^") {
      posicion += 1;
      nodo = { type: "binary", operator: "^", left: nodo, right: unario() };
    }
    return nodo;
  }

  function primario() {
    if (++profundidad > 32) throw errorFormula("La fórmula tiene demasiados niveles de paréntesis.");
    const token = actual();
    let nodo;
    if (token?.type === "number") {
      posicion += 1;
      nodo = { type: "number", value: token.value };
    } else if (token?.type === "identifier") {
      posicion += 1;
      if (actual()?.type === "(") {
        if (token.value === "raiz") {
          consumir("(");
          const radicando = expresion();
          consumir(")");
          nodo = { type: "squareRoot", value: radicando };
        } else if (token.value === "porcentaje") {
          consumir("(");
          const base = expresion();
          consumir(",");
          const tasa = expresion();
          consumir(")");
          nodo = { type: "percentage", base, rate: tasa };
        } else {
          throw errorFormula(`La función "${token.value}" no está permitida.`);
        }
      } else {
        if (RESERVED_IDENTIFIERS.has(token.value)) {
          throw errorFormula(`El nombre "${token.value}" está reservado.`);
        }
        variablesUsadas.add(token.value);
        nodo = { type: "variable", name: token.value };
      }
    } else if (token?.type === "(") {
      posicion += 1;
      nodo = expresion();
      consumir(")");
    } else {
      throw errorFormula("La fórmula está incompleta o tiene una operación inválida.");
    }
    profundidad -= 1;
    return nodo;
  }

  const ast = expresion();
  if (posicion !== tokens.length) throw errorFormula("Hay elementos adicionales al final de la fórmula.");
  if (variablesUsadas.size > MAX_VARIABLE_COUNT) {
    throw errorFormula(`La fórmula admite hasta ${MAX_VARIABLE_COUNT} variables.`);
  }
  return { ast, variablesUsadas };
}

function evaluarNodo(nodo, variables) {
  if (nodo.type === "number") return nodo.value;
  if (nodo.type === "variable") {
    if (!Object.hasOwn(variables, nodo.name)) {
      throw errorFormula(`Falta ingresar el valor de "${nodo.name}".`);
    }
    return variables[nodo.name];
  }
  if (nodo.type === "squareRoot") {
    const radicando = evaluarNodo(nodo.value, variables);
    if (radicando < 0) throw errorFormula("No se puede calcular la raíz cuadrada de un número negativo.");
    return Math.sqrt(radicando);
  }
  if (nodo.type === "unary") {
    const valor = evaluarNodo(nodo.value, variables);
    return nodo.operator === "-" ? -valor : valor;
  }

  const izquierdo = nodo.type === "percentage"
    ? evaluarNodo(nodo.base, variables)
    : evaluarNodo(nodo.left, variables);
  const derecho = nodo.type === "percentage"
    ? evaluarNodo(nodo.rate, variables)
    : evaluarNodo(nodo.right, variables);
  if (nodo.type === "percentage") return izquierdo * derecho / 100;
  if (nodo.operator === "+") return izquierdo + derecho;
  if (nodo.operator === "-") return izquierdo - derecho;
  if (nodo.operator === "*") return izquierdo * derecho;
  if (nodo.operator === "^") return izquierdo ** derecho;
  if (derecho === 0) throw errorFormula("No se puede dividir entre cero.");
  return izquierdo / derecho;
}

/**
 * Valida y evalúa de forma segura una expresión aritmética con variables para gastos.
 * Soporta `+`, `-`, `*`, `/`, `^`, paréntesis, `raiz(x)` y `porcentaje(base, tasa)`.
 * @param {string} expression Expresión textual de la fórmula.
 * @param {Record<string, number>} variables Mapa de variables no negativas requeridas por la fórmula.
 * @returns {number} Importe entero redondeado en pesos (> 0).
 * @throws {Error} Error HTTP `400` si la sintaxis, variables o resultado son inválidos.
 */
export function evaluarFormulaGasto(expression, variables) {
  if (!variables || typeof variables !== "object" || Array.isArray(variables)) {
    throw errorFormula("Las variables de la fórmula deben ser un objeto.");
  }
  const tokens = tokenizarFormula(expression);
  const { ast, variablesUsadas } = analizarFormula(tokens);
  const nombresRecibidos = Object.keys(variables);
  if (nombresRecibidos.length > MAX_VARIABLE_COUNT) {
    throw errorFormula(`La fórmula admite hasta ${MAX_VARIABLE_COUNT} variables.`);
  }
  for (const nombre of nombresRecibidos) {
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,31}$/.test(nombre) || RESERVED_IDENTIFIERS.has(nombre)) {
      throw errorFormula(`El nombre de variable "${nombre}" no es válido.`);
    }
    if (!variablesUsadas.has(nombre)) {
      throw errorFormula(`La variable "${nombre}" no se utiliza en la fórmula.`);
    }
    const valor = variables[nombre];
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0 || valor > Number.MAX_SAFE_INTEGER) {
      throw errorFormula(`El valor de "${nombre}" debe ser un número válido y no negativo.`);
    }
  }
  for (const nombre of variablesUsadas) {
    if (!Object.hasOwn(variables, nombre)) {
      throw errorFormula(`Falta ingresar el valor de "${nombre}".`);
    }
  }

  const resultado = evaluarNodo(ast, variables);
  if (!Number.isFinite(resultado) || Math.abs(resultado) > Number.MAX_SAFE_INTEGER) {
    throw errorFormula("El cálculo supera el límite seguro de importes.");
  }
  const valor = Math.round(resultado);
  if (valor <= 0) throw errorFormula("La fórmula debe dar un monto mayor a $0.");
  return valor;
}
