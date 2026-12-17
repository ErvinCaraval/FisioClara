import { leerJsonCuerpo } from "../http/request-body.js";
import { enviarJson } from "../http/response.js";

function crearErrorSolicitud(mensaje, statusCode = 400) {
  const error = new Error(mensaje);
  error.statusCode = statusCode;
  return error;
}

/**
 * Enruta y ejecuta las operaciones administrativas bajo `/api/admin/*`.
 * @param {{req: Object, res: Object, pathname: string, db: Object, configuracion: Object, sesion: Object|null}} contexto
 * @returns {Promise<boolean>} `true` si la ruta pertenecía al bloque administrativo y fue respondida.
 * @throws {Error} Errores HTTP de validación (`400`) o conflicto/permisos.
 * @sideeffect Consulta o modifica usuarios y registra accesos administrativos en PostgreSQL.
 */
export async function manejarAdminRutas({ req, res, pathname, db, configuracion, sesion }) {
  if (!pathname.startsWith("/api/admin/")) return false;
  if (!sesion) {
    enviarJson(res, 401, { error: "Inicia sesión con una cuenta de administrador." });
    return true;
  }
  if (sesion.role !== "admin") {
    enviarJson(res, 403, { error: "No tienes permisos para administrar usuarios." });
    return true;
  }

  if (pathname === "/api/admin/users" && req.method === "GET") {
    enviarJson(res, 200, { users: await db.listGoogleUsers() });
    return true;
  }

  const historialFinancieroMatch = pathname.match(
    /^\/api\/admin\/users\/(\d+)\/financial-history$/
  );
  if (historialFinancieroMatch && req.method === "GET") {
    const userId = Number(historialFinancieroMatch[1]);
    if (!Number.isSafeInteger(userId)) {
      throw crearErrorSolicitud("El usuario indicado no es válido.");
    }
    const user = await db.getGoogleUserById(userId);
    if (!user) {
      enviarJson(res, 404, { error: "No se encontró el usuario solicitado." });
      return true;
    }
    if (user.status === "pendiente") {
      enviarJson(res, 200, { hasData: false, state: null });
      return true;
    }
    await db.logAdminAccess({
      adminId: sesion.userId,
      userId,
      action: "consultar_datos"
    });
    const historial = await db.forUser(userId).readFinancialHistory();
    enviarJson(res, 200, { hasData: true, state: historial });
    return true;
  }

  const rolMatch = pathname.match(/^\/api\/admin\/users\/(\d+)\/role$/);
  if (rolMatch && req.method === "PATCH") {
    const userId = Number(rolMatch[1]);
    const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
    if (
      !Number.isSafeInteger(userId) ||
      !cuerpo ||
      typeof cuerpo !== "object" ||
      Array.isArray(cuerpo) ||
      Object.keys(cuerpo).length !== 1 ||
      !["admin", "usuario"].includes(cuerpo.role)
    ) {
      throw crearErrorSolicitud("El rol solicitado no es válido.");
    }
    const user = await db.updateGoogleUserRole(userId, cuerpo.role, sesion.userId);
    if (!user) {
      enviarJson(res, 404, { error: "No se encontró el usuario solicitado." });
      return true;
    }
    enviarJson(res, 200, { user });
    return true;
  }

  const usuarioMatch = pathname.match(/^\/api\/admin\/users\/(\d+)$/);
  if (usuarioMatch && req.method === "DELETE") {
    const userId = Number(usuarioMatch[1]);
    if (!Number.isSafeInteger(userId)) {
      throw crearErrorSolicitud("El usuario indicado no es válido.");
    }
    const result = await db.deleteGoogleUser(userId, sesion.userId);
    if (!result) {
      enviarJson(res, 404, { error: "No se encontró el usuario solicitado." });
      return true;
    }
    enviarJson(res, 200, { deleted: true });
    return true;
  }

  if (usuarioMatch && req.method === "PATCH") {
    const userId = Number(usuarioMatch[1]);
    const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
    if (
      !Number.isSafeInteger(userId) ||
      !cuerpo ||
      typeof cuerpo !== "object" ||
      Array.isArray(cuerpo) ||
      Object.keys(cuerpo).length !== 1 ||
      !["activo", "bloqueado"].includes(cuerpo.status)
    ) {
      throw crearErrorSolicitud("El estado de acceso solicitado no es válido.");
    }
    const user = await db.updateGoogleUserAccess(userId, cuerpo.status, sesion.userId);
    if (!user) {
      enviarJson(res, 404, { error: "No se encontró el usuario solicitado." });
      return true;
    }
    enviarJson(res, 200, { user });
    return true;
  }

  enviarJson(res, 404, { error: "Endpoint de administración no encontrado." });
  return true;
}
