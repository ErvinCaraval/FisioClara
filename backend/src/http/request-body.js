/**
 * Lee y analiza un cuerpo JSON HTTP respetando un límite máximo de bytes.
 * @param {import("node:http").IncomingMessage} req Flujo de solicitud HTTP.
 * @param {number} maxBytes Tamaño máximo permitido en bytes.
 * @returns {Promise<any>} Objeto JSON analizado.
 * @throws {Error} Errores HTTP `413` si excede el tamaño o `400` si está vacío/malformado.
 */
export async function leerJsonCuerpo(req, maxBytes) {
  const chunks = [];
  let total = 0;

  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      const error = new Error("El cuerpo de la petición excede el tamaño máximo permitido.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  const crudo = Buffer.concat(chunks).toString("utf8").trim();
  if (!crudo) {
    const error = new Error("Se esperaba un cuerpo JSON válido.");
    error.statusCode = 400;
    throw error;
  }

  try {
    return JSON.parse(crudo);
  } catch {
    const error = new Error("JSON malformado.");
    error.statusCode = 400;
    throw error;
  }
}
