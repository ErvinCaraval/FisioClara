import { construirLimpioEstado } from "../../../database/src/postgres.js";
import { calcularServidorMetricas, conciliarDiezmoDeducciones } from "../finance.js";
import { validarEstadoPayload } from "../validation.js";
import { esAuthorized } from "../http/authorization.js";
import { leerJsonCuerpo } from "../http/request-body.js";
import { enviarJson } from "../http/response.js";

export async function manejarApiSolicitud({ req, res, url, db, config: configuracion, auth }) {
  const pathname = url.pathname;
  if (pathname.startsWith("/api/")) {
    if (await auth.handleRequest(req, res, url)) return;

    if (configuracion.authRequired) {
      const sesion = await auth.getSession(req);
      if (!sesion) {
        enviarJson(res, 401, { error: "Inicia sesión con la cuenta autorizada de Google." });
        return;
      }
      if (!auth.validateProtectedRequest(req, sesion)) {
        enviarJson(res, 403, { error: "La solicitud no superó la validación de seguridad." });
        return;
      }
    } else if (!esAuthorized(req, configuracion.accessKey)) {
      enviarJson(res, 401, { error: "Acceso no autorizado. Verifica la clave de acceso." });
      return;
    }

    if (pathname === "/api/health" && req.method === "GET") {
      await db.health();
      enviarJson(res, 200, { ok: true, storage: "postgresql" });
      return;
    }

    if (pathname === "/api/state" && req.method === "GET") {
      const instantanea = await db.readState();
      enviarJson(res, 200, instantanea);
      return;
    }

    if (pathname === "/api/state" && req.method === "PUT") {
      const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
      const candidatoEstado = cuerpo?.state ?? cuerpo;
      const esperadoRevision = cuerpo?.expectedRevision ?? null;
      validarEstadoPayload(candidatoEstado);
      const resultado = await db.writeState(candidatoEstado, { expectedRevision: esperadoRevision });
      enviarJson(res, 200, resultado);
      return;
    }

    if (pathname === "/api/backup/restore" && req.method === "POST") {
      const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
      const candidatoEstado = cuerpo?.state ?? cuerpo;
      validarEstadoPayload(candidatoEstado);
      const resultado = await db.writeState(candidatoEstado, { expectedRevision: null });
      enviarJson(res, 200, resultado);
      return;
    }

    if (pathname === "/api/state/reset" && req.method === "POST") {
      const resultado = await db.writeState(construirLimpioEstado(), { expectedRevision: null });
      enviarJson(res, 200, resultado);
      return;
    }

    if (pathname === "/api/metrics" && req.method === "GET") {
      const { state: estado } = await db.readState();
      const inicio = url.searchParams.get("start") || estado.meta.hoyISO;
      const fin = url.searchParams.get("end") || estado.meta.hoyISO;
      const periodo = url.searchParams.get("period") || null;
      const fechaCriterio = url.searchParams.get("basis") || "pago";
      const metricas = calcularServidorMetricas(estado, inicio, fin, periodo, fechaCriterio);
      enviarJson(res, 200, { metrics: metricas });
      return;
    }

    if (pathname === "/api/tithe/reconcile" && req.method === "POST") {
      const instantanea = await db.readState();
      const resultado = conciliarDiezmoDeducciones(instantanea.state, instantanea.state.meta.hoyISO);
      const guardado = await db.writeState(instantanea.state, { expectedRevision: instantanea.revision });
      enviarJson(res, 200, { ...resultado, revision: guardado.revision, state: guardado.state });
      return;
    }

    enviarJson(res, 404, { error: "Endpoint no encontrado." });
    return;
  }
}
