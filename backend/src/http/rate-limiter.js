import { isIP } from "node:net";

/**
 * Crea un limitador de tasa por proceso con ventanas fijas.
 * Para límites compartidos entre instancias, la protección debe vivir en el gateway.
 */
export function crearLimitadorTasa({ maximo, ventanaMs, ahora = () => Date.now() }) {
  const solicitudes = new Map();
  return {
    permitir(clave) {
      const instante = ahora();
      let registro = solicitudes.get(clave);
      if (!registro || registro.reiniciaEn <= instante) {
        registro = { cuenta: 0, reiniciaEn: instante + ventanaMs };
      }
      registro.cuenta += 1;
      solicitudes.set(clave, registro);
      if (solicitudes.size > 10000) {
        for (const [claveRegistro, valor] of solicitudes) {
          if (valor.reiniciaEn <= instante) solicitudes.delete(claveRegistro);
        }
      }
      return {
        permitido: registro.cuenta <= maximo,
        reintentarEnSegundos: Math.max(1, Math.ceil((registro.reiniciaEn - instante) / 1000))
      };
    }
  };
}

/**
 * Resuelve la clave cliente; solo confía en X-Forwarded-For cuando el proxy está configurado como confiable.
 */
export function obtenerClaveCliente(req, { trustProxyHeaders = false } = {}) {
  const remoteAddress = req.socket?.remoteAddress || req.connection?.remoteAddress;
  if (trustProxyHeaders) {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string") {
      const forwardedAddresses = forwarded.split(",").map((address) => address.trim());
      const trustedAddress = forwardedAddresses.at(-1);
      if (trustedAddress && isIP(trustedAddress)) return trustedAddress;
    }
  }
  return remoteAddress || "desconocido";
}
