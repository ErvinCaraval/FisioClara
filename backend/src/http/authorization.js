/**
 * Verifica la clave opcional de acceso en modo desarrollo sin OAuth.
 * @param {import("node:http").IncomingMessage} req Solicitud HTTP entrante.
 * @param {string} accesoClave Clave esperada en cabecera `Authorization` o `x-fisioclara-key`.
 * @returns {boolean} `true` si no hay clave configurada o si coincide con la recibida.
 */
export function esAuthorized(req, accesoClave) {
  if (!accesoClave) return true;
  const autenticacionEncabezado = req.headers.authorization || "";
  const token = autenticacionEncabezado.startsWith("Bearer ") ? autenticacionEncabezado.slice(7).trim() : "";
  const encabezadoClave = req.headers["x-fisioclara-key"] || "";
  return token === accesoClave || encabezadoClave === accesoClave;
}
