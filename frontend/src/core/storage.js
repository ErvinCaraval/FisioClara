/**
 * Crea un almacenamiento en memoria compatible con la interfaz básica de `Storage`.
 * @returns {{getItem: Function, setItem: Function}} Instancia de almacenamiento en memoria.
 */
export function crearMemoriaAlmacenamiento() {
  const datos = new Map();
  return {
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, valor) => {
      datos.set(clave, String(valor));
    }
  };
}

/**
 * Obtiene `localStorage` del navegador o recurre a un respaldo seguro en memoria si está bloqueado.
 * @returns {Storage|{getItem: Function, setItem: Function}} Proveedor de almacenamiento disponible.
 */
export function obtenerNavegadorAlmacenamiento() {
  try {
    if (typeof globalThis.localStorage !== "undefined") {
      return globalThis.localStorage;
    }
  } catch {
    // Acceso bloqueado por configuración de privacidad del navegador.
  }
  return crearMemoriaAlmacenamiento();
}
