import { construirLimpioEstado } from "../../../database/src/postgres.js";
import { calcularServidorMetricas, conciliarDiezmoDeducciones } from "../finance.js";
import { evaluarFormulaGasto } from "../finance/expense-formula.js";
import { crearProyeccionesFinancieras } from "../finance/projections.js";
import { validarEstadoPayload } from "../validation.js";
import { validarConfiguracionPeriodo } from "../validation/structure.js";
import { validarOnboardingProgress } from "../validation/onboarding.js";
import { esAuthorized } from "../http/authorization.js";
import { leerJsonCuerpo } from "../http/request-body.js";
import { enviarJson } from "../http/response.js";
import { manejarAdminRutas } from "./admin.js";
import { manejarEliminarPeriodosCerrados } from "./closed-periods.js";
import { manejarCronRutas } from "./cron.js";
import { manejarRutasGoogleCalendar } from "./calendar.js";
import { validarCitasFueraDePeriodosCerrados } from "../period-appointments.js";

function errorSolicitud(mensaje, statusCode = 400) {
  const error = new Error(mensaje);
  error.statusCode = statusCode;
  return error;
}

function esFechaISOValida(fecha) {
  if (typeof fecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [year, month, day] = fecha.split("-").map(Number);
  if (year < 1) return false;
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.toISOString().slice(0, 10) === fecha;
}

/**
 * Enruta una solicitud `/api`, aplica autenticación/autorización y ejecuta el endpoint.
 * @param {{req: Object, res: Object, url: URL, db: Object, config: Object, auth: Object, procesarGastosRecurrentes?: Function}} opciones Contexto HTTP.
 * @returns {Promise<void>} Resuelve después de escribir la respuesta.
 * @throws {Error} Errores HTTP con `statusCode` y conflictos con `currentRevision`.
 * @sideeffect Lee o modifica PostgreSQL y puede registrar auditoría administrativa.
 */
export async function manejarApiSolicitud({
  req,
  res,
  url,
  db,
  config: configuracion,
  auth,
  procesarGastosRecurrentes
}) {
  const pathname = url.pathname;
  if (!pathname.startsWith("/api/")) return;

  if (pathname === "/api/health" && req.method === "GET") {
    await db.health();
    const deploymentSha = process.env.VERCEL_GIT_COMMIT_SHA;
    enviarJson(res, 200, {
      ok: true,
      storage: "postgresql",
      ...(deploymentSha ? { deploymentSha } : {})
    });
    return;
  }

  if (await manejarCronRutas({
    req,
    res,
    pathname,
    db,
    configuracion,
    procesarGastosRecurrentes
  })) return;

  if (pathname === "/api/calendar/google/callback" && req.method === "GET") {
    await manejarRutasGoogleCalendar({
      req,
      res,
      url,
      db,
      auth,
      configuracion
    });
    return;
  }

  if (await auth.handleRequest(req, res, url)) return;

  let sesion = null;
  if (configuracion.authRequired) {
    sesion = await auth.getSession(req);
    if (!sesion) {
      enviarJson(res, 401, { error: "Inicia sesión con tu cuenta de Google." });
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

  if (await manejarAdminRutas({ req, res, pathname, db, configuracion, sesion })) return;

  const dbUsuario = sesion ? db.forUser(sesion.userId) : db;
  if (await manejarRutasGoogleCalendar({
    req,
    res,
    url,
    db,
    dbUsuario,
    auth,
    sesion,
    configuracion
  })) return;
  const procesarGastosUsuario = procesarGastosRecurrentes
    ? () => procesarGastosRecurrentes(sesion?.userId)
    : null;

  if (pathname === "/api/onboarding/progress" && req.method === "GET") {
    const role = sesion?.role || "usuario";
    enviarJson(res, 200, await dbUsuario.readOnboardingProgress(role));
    return;
  }

  if (pathname === "/api/onboarding/progress" && req.method === "PUT") {
    const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
    if (
      !cuerpo ||
      typeof cuerpo !== "object" ||
      Array.isArray(cuerpo) ||
      Object.keys(cuerpo).some((clave) => !["progress", "expectedRevision"].includes(clave))
    ) {
      throw errorSolicitud("La solicitud de progreso de onboarding no es válida.");
    }
    const role = sesion?.role || "usuario";
    const userId = sesion?.userId || 1;
    const expectedRevision = cuerpo.expectedRevision ?? null;
    if (
      expectedRevision !== null &&
      (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)
    ) {
      throw errorSolicitud("La revisión esperada de onboarding no es válida.");
    }
    validarOnboardingProgress(cuerpo.progress, userId, role);
    enviarJson(
      res,
      200,
      await dbUsuario.writeOnboardingProgress(role, cuerpo.progress, expectedRevision)
    );
    return;
  }

  if (pathname === "/api/onboarding/progress" && req.method === "DELETE") {
    const role = sesion?.role || "usuario";
    enviarJson(res, 200, await dbUsuario.deleteOnboardingProgress(role));
    return;
  }

  if (pathname === "/api/state" && req.method === "GET") {
    const instantanea = procesarGastosUsuario
      ? await procesarGastosUsuario()
      : await dbUsuario.readState();
    enviarJson(res, 200, instantanea);
    return;
  }

  if (pathname === "/api/state" && req.method === "PUT") {
    const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
    const candidatoEstado = cuerpo?.state ?? cuerpo;
    const esperadoRevision = cuerpo?.expectedRevision ?? null;
    validarEstadoPayload(candidatoEstado);
    const instantaneaActual = typeof dbUsuario.readState === "function"
      ? await dbUsuario.readState()
      : null;
    validarCitasFueraDePeriodosCerrados(candidatoEstado, instantaneaActual?.state?.citas || []);
    const guardado = await dbUsuario.writeState(candidatoEstado, {
      expectedRevision: esperadoRevision,
      protectClosedPeriods: true,
      syncCalendarAppointments: true
    });
    const resultado = guardado.periodConfigurationOnly
      ? guardado
      : procesarGastosUsuario
        ? await procesarGastosUsuario()
        : guardado;
    enviarJson(res, 200, {
      revision: resultado.revision,
      updatedAt: resultado.updatedAt,
      state: resultado.state,
      ...(guardado.calendarSyncQueued > 0
        ? { calendarSyncQueued: guardado.calendarSyncQueued }
        : {})
    });
    return;
  }

  if (pathname === "/api/periods/closed/delete" && req.method === "POST") {
    await manejarEliminarPeriodosCerrados({ req, res, dbUsuario, configuracion });
    return;
  }

  if (pathname === "/api/backup/restore" && req.method === "POST") {
    const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
    const candidatoEstado = cuerpo?.state ?? cuerpo;
    validarEstadoPayload(candidatoEstado);
    const instantaneaActual = typeof dbUsuario.readState === "function"
      ? await dbUsuario.readState()
      : null;
    validarCitasFueraDePeriodosCerrados(candidatoEstado, instantaneaActual?.state?.citas || []);
    const guardado = await dbUsuario.writeState(candidatoEstado, {
      expectedRevision: null,
      syncCalendarAppointments: true
    });
    const resultado = procesarGastosUsuario
      ? await procesarGastosUsuario()
      : await dbUsuario.readState();
    enviarJson(res, 200, {
      revision: resultado.revision,
      updatedAt: resultado.updatedAt,
      state: resultado.state,
      ...(guardado.calendarSyncQueued > 0
        ? { calendarSyncQueued: guardado.calendarSyncQueued }
        : {})
    });
    return;
  }

  if (pathname === "/api/state/reset" && req.method === "POST") {
    const resultado = await dbUsuario.writeState(construirLimpioEstado(), {
      expectedRevision: null,
      syncCalendarAppointments: true
    });
    enviarJson(res, 200, resultado);
    return;
  }

  if (pathname === "/api/metrics" && req.method === "GET") {
    const instantanea = procesarGastosUsuario
      ? await procesarGastosUsuario()
      : await dbUsuario.readState();
    const { state: estado } = instantanea;
    if (url.searchParams.has("periodConfig") || url.searchParams.has("reference")) {
      throw errorSolicitud("Envía las fechas inicial y final del período ya resueltas por la interfaz.");
    }
    const inicio = url.searchParams.get("start") || estado.meta.hoyISO;
    const fin = url.searchParams.get("end") || estado.meta.hoyISO;
    const periodoSolicitado = url.searchParams.get("period");
    if (periodoSolicitado) {
      validarConfiguracionPeriodo({ opcion: periodoSolicitado }, "consulta de métricas");
    }
    const periodo = periodoSolicitado || null;
    const fechaCriterio = url.searchParams.get("basis") || "pago";
    const metricas = calcularServidorMetricas(estado, inicio, fin, periodo, fechaCriterio);
    enviarJson(res, 200, { metrics: metricas });
    return;
  }

  if (pathname === "/api/expenses/formula/preview" && req.method === "POST") {
    const cuerpo = await leerJsonCuerpo(req, configuracion.maxBodyBytes);
    if (
      !cuerpo ||
      typeof cuerpo !== "object" ||
      Array.isArray(cuerpo) ||
      Object.keys(cuerpo).some((clave) => !["expression", "variables"].includes(clave))
    ) {
      throw errorSolicitud("La solicitud de cálculo de gasto no es válida.");
    }
    const amount = evaluarFormulaGasto(cuerpo.expression, cuerpo.variables);
    enviarJson(res, 200, { amount });
    return;
  }

  if (pathname === "/api/finance/projections" && req.method === "GET") {
    const instantanea = await dbUsuario.readState();
    const textoPeriodos = url.searchParams.get("periods");
    const textoHorizonte = url.searchParams.get("horizon") || "3";
    const parametrosReferencia = [
      "referenceStart",
      "referenceEnd",
      "referenceOption",
      "referenceMode",
      "referenceInterval",
      "referenceAnchor",
      "weekStartDay"
    ];
    const hayReferencia = parametrosReferencia.some((parametro) => url.searchParams.has(parametro));
    const referenceStart = url.searchParams.get("referenceStart");
    const referenceEnd = url.searchParams.get("referenceEnd");
    const referenceOption = url.searchParams.get("referenceOption");
    const referenceMode = url.searchParams.get("referenceMode");
    const textoIntervaloReferencia = url.searchParams.get("referenceInterval");
    const referenceInterval = textoIntervaloReferencia === null ? "1" : textoIntervaloReferencia;
    const referenceAnchor = url.searchParams.get("referenceAnchor") || referenceStart;
    const weekStartDay = url.searchParams.get("weekStartDay");
    const opcionesPeriodo = new Set(["1d", "7d", "15d", "1m", "3m", "6m", "1y"]);
    if (
      [...url.searchParams.keys()].some((clave) =>
        !["periods", "horizon", ...parametrosReferencia].includes(clave)
      ) ||
      (textoPeriodos !== null && !/^[1-9]\d*$/.test(textoPeriodos)) ||
      !/^[1-9]\d*$/.test(textoHorizonte) ||
      (hayReferencia && (
        !esFechaISOValida(referenceStart) ||
        !esFechaISOValida(referenceEnd) ||
        referenceStart > referenceEnd ||
        !opcionesPeriodo.has(referenceOption) ||
        !["calendario", "anclado", "rango"].includes(referenceMode) ||
        !/^[1-9]\d*$/.test(referenceInterval) ||
        Number(referenceInterval) > 120 ||
        !esFechaISOValida(referenceAnchor) ||
        (weekStartDay !== null && (!/^[0-6]$/.test(weekStartDay)))
      ))
    ) {
      throw errorSolicitud("Los parámetros de la proyección no son válidos.");
    }
    const cantidadPeriodos = textoPeriodos === null ? undefined : Number(textoPeriodos);
    const referencia = hayReferencia
      ? {
        start: referenceStart,
        end: referenceEnd,
        option: referenceOption,
        mode: referenceMode,
        interval: Number(referenceInterval),
        anchor: referenceAnchor,
        ...(weekStartDay === null ? {} : { weekStartDay: Number(weekStartDay) })
      }
      : null;
    try {
      const proyecciones = crearProyeccionesFinancieras(
        instantanea.state,
        cantidadPeriodos,
        Number(textoHorizonte),
        referencia
      );
      enviarJson(res, 200, proyecciones);
    } catch (error) {
      if (error instanceof RangeError) throw errorSolicitud(error.message);
      throw error;
    }
    return;
  }

  if (pathname === "/api/tithe/reconcile" && req.method === "POST") {
    const instantanea = await dbUsuario.readState();
    const resultado = conciliarDiezmoDeducciones(instantanea.state, instantanea.state.meta.hoyISO);
    const guardado = resultado.added > 0
      ? await dbUsuario.writeState(instantanea.state, { expectedRevision: instantanea.revision })
      : instantanea;
    enviarJson(res, 200, { ...resultado, revision: guardado.revision, state: guardado.state });
    return;
  }

  enviarJson(res, 404, { error: "Endpoint no encontrado." });
}
