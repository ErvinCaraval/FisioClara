/**
 * Envía una respuesta JSON sin caché y con protección `X-Content-Type-Options`.
 * @param {import("node:http").ServerResponse} res Respuesta HTTP saliente.
 * @param {number} estadoCodigo Código de estado HTTP.
 * @param {any} cuerpo Payload serializable a JSON.
 * @returns {void}
 */
export function enviarJson(res, estadoCodigo, cuerpo) {
  const payload = JSON.stringify(cuerpo);
  res.writeHead(estadoCodigo, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(payload);
}
