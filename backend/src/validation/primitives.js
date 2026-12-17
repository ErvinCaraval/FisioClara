const HORA_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Comprueba si una cadena representa una fecha gregoriana válida en formato `YYYY-MM-DD` (año >= 1).
 * @param {any} valor Valor a validar.
 * @returns {boolean}
 */
export function esValidoISOFecha(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split("-").map(Number);
  if (ano < 1) return false;
  const fecha = new Date(Date.UTC(ano, mes - 1, dia));
  fecha.setUTCFullYear(ano);
  return fecha.getUTCFullYear() === ano && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/**
 * Convierte una hora `HH:MM` (24h) a minutos desde medianoche.
 * @param {any} valor Cadena horaria.
 * @returns {number|null} Minutos totales o `null` si el formato es inválido.
 */
export function horaAMinutos(valor) {
  const coincidencia = HORA_PATTERN.exec(String(valor || ""));
  return coincidencia ? Number(coincidencia[1]) * 60 + Number(coincidencia[2]) : null;
}

/**
 * Lanza un error HTTP `400` si la condición evaluada es falsa.
 * @param {any} condition Condición requerida.
 * @param {string} mensaje Mensaje descriptivo del error.
 * @returns {void}
 * @throws {Error} Error con `statusCode = 400`.
 */
export function verificar(condition, mensaje) {
  if (!condition) {
    const error = new Error(mensaje);
    error.statusCode = 400;
    throw error;
  }
}

/**
 * Valida que un objeto no contenga propiedades fuera de la lista blanca permitida.
 * @param {Object} valor Objeto inspeccionado.
 * @param {Set<string>} permitidoKeys Claves permitidas.
 * @param {string} etiqueta Nombre del bloque para mensajes de error.
 * @returns {void}
 * @throws {Error} Error HTTP `400` si aparece una clave no soportada.
 */
export function verificarSoloKeys(valor, permitidoKeys, etiqueta) {
  for (const clave of Object.keys(valor)) {
    verificar(permitidoKeys.has(clave), `Campo no soportado en ${etiqueta}: ${clave}.`);
  }
}

/**
 * Valida que un valor sea texto sin caracteres nulos y, opcionalmente, no vacío.
 * @param {any} valor Valor a validar.
 * @param {string} etiqueta Nombre del campo.
 * @param {{requerido?: boolean}} [opciones]
 * @returns {void}
 */
export function verificarTexto(valor, etiqueta, { requerido = false } = {}) {
  verificar(typeof valor === "string" && !valor.includes("\0"), `${etiqueta} debe ser texto válido.`);
  if (requerido) verificar(valor.trim().length > 0, `${etiqueta} es obligatorio.`);
}

/**
 * Valida que un valor sea estrictamente booleano.
 * @param {any} valor Valor a validar.
 * @param {string} etiqueta Nombre del campo.
 * @returns {void}
 */
export function verificarBooleano(valor, etiqueta) {
  verificar(typeof valor === "boolean", `${etiqueta} debe ser booleano.`);
}

/**
 * Valida que un valor sea un número finito dentro del rango `[minimo, maximo]`.
 * @param {any} valor Valor a validar.
 * @param {string} etiqueta Nombre del campo.
 * @param {{minimo?: number, maximo?: number}} [opciones]
 * @returns {void}
 */
export function verificarNumero(valor, etiqueta, { minimo = -Infinity, maximo = Infinity } = {}) {
  const rango =
    minimo === -Infinity && maximo === Infinity
      ? "finito"
      : `mayor o igual a ${minimo}${maximo === Infinity ? "" : ` y menor o igual a ${maximo}`}`;
  verificar(typeof valor === "number" && Number.isFinite(valor) && valor >= minimo && valor <= maximo, `${etiqueta} debe ser un número ${rango}.`);
}

/**
 * Valida que un importe monetario sea un entero seguro dentro de los límites indicados.
 * @param {any} valor Importe en pesos.
 * @param {string} etiqueta Nombre del campo.
 * @param {{minimo?: number, maximo?: number}} [opciones]
 * @returns {void}
 */
export function verificarImporte(valor, etiqueta, { minimo = Number.MIN_SAFE_INTEGER, maximo = Number.MAX_SAFE_INTEGER } = {}) {
  verificar(
    typeof valor === "number" &&
      Number.isSafeInteger(valor) &&
      valor >= minimo &&
      valor <= maximo,
    `${etiqueta} debe ser un importe entero seguro entre ${minimo} y ${maximo}.`
  );
}

/**
 * Determina si un valor es un entero seguro de JavaScript para montos monetarios.
 * @param {any} valor Valor a comprobar.
 * @returns {boolean}
 */
export function esSeguroMoneyMonto(valor) {
  return typeof valor === "number" && Number.isSafeInteger(valor);
}

/**
 * Verifica que no existan identificadores `id` repetidos dentro de una colección.
 * @param {Array<Object>} items Colección de registros.
 * @param {string} etiqueta Nombre de la colección para mensajes de error.
 * @returns {void}
 */
export function verificarUnicoIds(items, etiqueta) {
  const ids = new Set();
  for (const elemento of items) {
    if (!elemento.id) continue;
    verificar(!ids.has(elemento.id), `Hay ids duplicados en ${etiqueta}: ${elemento.id}.`);
    ids.add(elemento.id);
  }
}
