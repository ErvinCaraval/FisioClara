/**
 * Valida que el nombre de una persona contenga al menos una letra y ningún dígito numérico.
 * @param {unknown} valor Nombre ingresado.
 * @returns {boolean} `true` si el nombre es válido.
 */
export function esNombrePersonaValido(valor) {
  return (
    typeof valor === "string" &&
    /\p{L}/u.test(valor) &&
    !/\p{N}/u.test(valor)
  );
}

/**
 * Valida un número telefónico opcional (vacío, `"Sin registrar"` o de 7 a 15 dígitos).
 * @param {unknown} valor Teléfono ingresado.
 * @returns {boolean} `true` si el formato es aceptado.
 */
export function esTelefonoValido(valor) {
  if (typeof valor !== "string") return false;
  if (valor.trim() === "" || valor === "Sin registrar") return true;
  const digitos = valor.replace(/[ ().+-]/g, "");
  return (
    /^\+?[0-9 ().-]+$/.test(valor) &&
    !valor.slice(1).includes("+") &&
    digitos.length >= 7 &&
    digitos.length <= 15
  );
}

/**
 * Convierte una cadena numérica a entero seguro (`Number.isSafeInteger`), o devuelve `null`.
 * @param {unknown} valor Texto a convertir.
 * @returns {number|null} Entero seguro o `null` si no es válido.
 */
export function leerEnteroSeguro(valor) {
  if (typeof valor !== "string" || valor.trim() === "") return null;
  const numero = Number(valor);
  return Number.isSafeInteger(numero) ? numero : null;
}

/**
 * Convierte una cadena numérica a número finito (`Number.isFinite`), o devuelve `null`.
 * @param {unknown} valor Texto a convertir.
 * @returns {number|null} Número finito o `null` si está vacío o no es numérico.
 */
export function leerNumeroFinito(valor) {
  if (typeof valor !== "string" || valor.trim() === "") return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}
