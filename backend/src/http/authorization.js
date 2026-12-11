export function esAuthorized(req, accesoClave) {
  if (!accesoClave) return true;
  const autenticacionEncabezado = req.headers.authorization || "";
  const token = autenticacionEncabezado.startsWith("Bearer ") ? autenticacionEncabezado.slice(7).trim() : "";
  const encabezadoClave = req.headers["x-fisioclara-key"] || "";
  return token === accesoClave || encabezadoClave === accesoClave;
}
