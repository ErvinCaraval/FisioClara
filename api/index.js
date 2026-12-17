import manejarVercel from "../backend/src/vercel.js";

/**
 * Punto de entrada único de Vercel Serverless Functions para todas las rutas `/api/*`.
 * Delega completamente en `backend/src/vercel.js` respetando la arquitectura modular.
 * @param {import("node:http").IncomingMessage} req Solicitud HTTP.
 * @param {import("node:http").ServerResponse} res Respuesta HTTP.
 * @returns {Promise<void>}
 */
export default function handler(req, res) {
  return manejarVercel(req, res);
}
