export function crearMemoriaAlmacenamiento() {
  const datos = new Map();
  return {
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, valor) => {
      datos.set(clave, String(valor));
    }
  };
}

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
