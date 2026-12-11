export function esNombrePersonaValido(valor) {
  return (
    typeof valor === "string" &&
    /\p{L}/u.test(valor) &&
    !/\p{N}/u.test(valor)
  );
}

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

export function leerEnteroSeguro(valor) {
  if (typeof valor !== "string" || valor.trim() === "") return null;
  const numero = Number(valor);
  return Number.isSafeInteger(numero) ? numero : null;
}

export function leerNumeroFinito(valor) {
  if (typeof valor !== "string" || valor.trim() === "") return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}
