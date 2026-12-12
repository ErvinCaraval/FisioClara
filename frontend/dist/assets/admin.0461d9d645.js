(() => {
  const __factories = {
"src/core/api.js"(__require, __exports) {
const PREDETERMINADO_TIEMPOESPERA_MS = 3500;
const PATRON_ID_PESTANA = /^[A-Za-z0-9_-]{32,64}$/;
let tokenCsrf = null;
let idPestana = null;

function establecerTokenCsrf(token) {
  tokenCsrf = typeof token === "string" ? token : null;
}

function establecerIdPestana(id) {
  if (typeof id !== "string" || !PATRON_ID_PESTANA.test(id)) {
    throw new Error("El identificador de esta pestaña no es válido.");
  }
  idPestana = id;
}

async function solicitudJson(url, opciones = {}, tiempoEsperaMs = PREDETERMINADO_TIEMPOESPERA_MS) {
  if (typeof fetch !== "function") {
    throw new Error("Fetch no disponible en este entorno.");
  }
  const controlador = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controlador ? setTimeout(() => controlador.abort(), tiempoEsperaMs) : null;

  try {
    const respuesta = await fetch(url, {
      ...opciones,
      headers: {
        "Content-Type": "application/json",
        ...(opciones.headers || {}),
        ...(idPestana ? { "X-Fisioclara-Tab-ID": idPestana } : {}),
        ...(tokenCsrf && ["POST", "PUT", "PATCH", "DELETE"].includes((opciones.method || "GET").toUpperCase())
          ? { "X-CSRF-Token": tokenCsrf }
          : {})
      },
      signal: controlador ? controlador.signal : undefined
    });

    const texto = await respuesta.text();
    const datos = texto ? JSON.parse(texto) : {};
    if (!respuesta.ok) {
      const error = new Error(datos.error || `Error HTTP ${respuesta.status}`);
      error.status = respuesta.status;
      error.data = datos;
      if (respuesta.status === 401 && typeof window !== "undefined") {
        window.location.replace(window.location.pathname === "/admin" ? "/admin" : "/");
      }
      throw error;
    }
    return datos;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function comprobarSalud() {
  try {
    const datos = await solicitudJson("./api/health", { method: "GET" }, 1800);
    return Boolean(datos?.ok);
  } catch {
    return false;
  }
}

function obtenerRemotoEstado() {
  return solicitudJson("./api/state", { method: "GET" });
}

function enviarRemotoEstado(estado, esperadoRevision) {
  return solicitudJson("./api/state", {
    method: "PUT",
    body: JSON.stringify({ state: estado, expectedRevision: esperadoRevision })
  });
}

function eliminarRemotoPeriodosCerrados(ids, esperadoRevision) {
  return solicitudJson("./api/periods/closed/delete", {
    method: "POST",
    body: JSON.stringify({ ids, expectedRevision: esperadoRevision })
  });
}

function restaurarRemotoRespaldo(estado) {
  return solicitudJson("./api/backup/restore", {
    method: "POST",
    body: JSON.stringify({ state: estado })
  });
}

function restablecerRemotoEstado() {
  return solicitudJson("./api/state/reset", { method: "POST", body: "{}" });
}

function conciliarRemotoDiezmo() {
  return solicitudJson("./api/tithe/reconcile", { method: "POST", body: "{}" });
}

function obtenerRemotoMetricas(inicio, fin, periodo = null, criterio = "pago") {
  const params = new URLSearchParams({ start: inicio, end: fin });
  if (periodo) params.set("period", periodo);
  if (criterio) params.set("basis", criterio);
  return solicitudJson(`./api/metrics?${params.toString()}`, { method: "GET" });
}

function cerrarSesion() {
  return solicitudJson("./api/auth/logout", { method: "POST", body: "{}" });
}

function obtenerUsuariosAdmin() {
  return solicitudJson("./api/admin/users", { method: "GET" });
}

function actualizarEstadoUsuarioAdmin(userId, status) {
  return solicitudJson(`./api/admin/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify({ status })
  });
}

function eliminarUsuarioAdmin(userId) {
  return solicitudJson(`./api/admin/users/${encodeURIComponent(userId)}`, {
    method: "DELETE"
  });
}

function obtenerHistorialFinancieroUsuarioAdmin(userId) {
  return solicitudJson(
    `./api/admin/users/${encodeURIComponent(userId)}/financial-history`,
    { method: "GET" },
    15_000
  );
}


__exports.establecerTokenCsrf = establecerTokenCsrf;
__exports.establecerIdPestana = establecerIdPestana;
__exports.comprobarSalud = comprobarSalud;
__exports.obtenerRemotoEstado = obtenerRemotoEstado;
__exports.enviarRemotoEstado = enviarRemotoEstado;
__exports.eliminarRemotoPeriodosCerrados = eliminarRemotoPeriodosCerrados;
__exports.restaurarRemotoRespaldo = restaurarRemotoRespaldo;
__exports.restablecerRemotoEstado = restablecerRemotoEstado;
__exports.conciliarRemotoDiezmo = conciliarRemotoDiezmo;
__exports.obtenerRemotoMetricas = obtenerRemotoMetricas;
__exports.cerrarSesion = cerrarSesion;
__exports.obtenerUsuariosAdmin = obtenerUsuariosAdmin;
__exports.actualizarEstadoUsuarioAdmin = actualizarEstadoUsuarioAdmin;
__exports.eliminarUsuarioAdmin = eliminarUsuarioAdmin;
__exports.obtenerHistorialFinancieroUsuarioAdmin = obtenerHistorialFinancieroUsuarioAdmin;
__exports.checkHealth = comprobarSalud;
__exports.fetchRemoteState = obtenerRemotoEstado;
__exports.pushRemoteState = enviarRemotoEstado;
__exports.deleteRemoteClosedPeriods = eliminarRemotoPeriodosCerrados;
__exports.restoreRemoteBackup = restaurarRemotoRespaldo;
__exports.resetRemoteState = restablecerRemotoEstado;
__exports.reconcileRemoteTithe = conciliarRemotoDiezmo;
__exports.fetchRemoteMetrics = obtenerRemotoMetricas;
},
"src/core/templates.js"(__require, __exports) {
const PLANTILLA_VERSION = "13";

const STATIC_PLANTILLA_PATHS = {
  summary: "templates/views/summary.html",
  agenda: "templates/views/agenda.html",
  money: "templates/views/money.html",
  history: "templates/views/history.html",
  periodNavigation: "templates/views/period-navigation.html",
  periodCustomization: "templates/views/period-customization.html",
  agendaPeriodNavigation: "templates/views/agenda-period-navigation.html",
  periodCarousel: "templates/views/period-carousel.html",
  expenseScopeCarousel: "templates/views/expense-scope-carousel.html",
  iconSun: "templates/icons/sun.svg",
  iconMoon: "templates/icons/moon.svg",
  iconChevronLeft: "templates/icons/chevron-left.svg",
  iconChevronRight: "templates/icons/chevron-right.svg"
};

const templates = new Map();

function escapeHtml(valor) {
  return String(valor == null ? "" : valor)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolverValor(clave, scopes) {
  if (clave === ".") return scopes[0];
  const ruta = clave.split(".");
  for (const alcance of scopes) {
    let valor = alcance;
    for (const parte of ruta) {
      valor = valor == null ? undefined : valor[parte];
    }
    if (valor !== undefined) return valor;
  }
  return undefined;
}

function buscarSectionLimites(plantilla, inicio, esperadoCerrar) {
  const tokenPattern = /{{{[\s\S]*?}}}|{{[\s\S]*?}}/g;
  tokenPattern.lastIndex = inicio;
  const stack = [esperadoCerrar];
  let coincidencia;

  while ((coincidencia = tokenPattern.exec(plantilla))) {
    const crudoToken = coincidencia[0];
    const esCrudo = crudoToken.startsWith("{{{");
    const token = crudoToken.slice(esCrudo ? 3 : 2, esCrudo ? -3 : -2).trim();

    if (token.startsWith("#") || token.startsWith("^")) {
      stack.push(token.slice(1).trim());
    } else if (token.startsWith("/")) {
      const cierreClave = token.slice(1).trim();
      const top = stack.pop();
      if (cierreClave !== top) {
        throw new Error(`Unexpected template closing tag: ${token}`);
      }
      if (stack.length === 0) {
        return { innerEnd: coincidencia.index, outerEnd: tokenPattern.lastIndex };
      }
    }
  }

  throw new Error(`Missing template closing tag: ${esperadoCerrar}`);
}

function analizar(plantilla, scopes) {
  const tokenPattern = /{{{[\s\S]*?}}}|{{[\s\S]*?}}/g;
  let cursor = 0;
  let html = "";
  let coincidencia;

  while ((coincidencia = tokenPattern.exec(plantilla))) {
    html += plantilla.slice(cursor, coincidencia.index);
    cursor = tokenPattern.lastIndex;
    const crudoToken = coincidencia[0];
    const esCrudo = crudoToken.startsWith("{{{");
    const token = crudoToken.slice(esCrudo ? 3 : 2, esCrudo ? -3 : -2).trim();

    if (token.startsWith("/")) {
      throw new Error(`Unexpected template closing tag: ${token}`);
    }

    if (token.startsWith("#")) {
      const clave = token.slice(1).trim();
      const limites = buscarSectionLimites(plantilla, cursor, clave);
      const innerPlantilla = plantilla.slice(cursor, limites.innerEnd);
      const valor = resolverValor(clave, scopes);

      if (Array.isArray(valor)) {
        html += valor.map((elemento) => analizar(innerPlantilla, [elemento, ...scopes])).join("");
      } else if (valor && typeof valor === "object") {
        html += analizar(innerPlantilla, [valor, ...scopes]);
      } else if (valor) {
        html += analizar(innerPlantilla, scopes);
      }

      cursor = limites.outerEnd;
      tokenPattern.lastIndex = cursor;
    } else if (token.startsWith("^")) {
      const clave = token.slice(1).trim();
      const limites = buscarSectionLimites(plantilla, cursor, clave);
      const innerPlantilla = plantilla.slice(cursor, limites.innerEnd);
      const valor = resolverValor(clave, scopes);

      if (!valor || (Array.isArray(valor) && valor.length === 0)) {
        html += analizar(innerPlantilla, scopes);
      }

      cursor = limites.outerEnd;
      tokenPattern.lastIndex = cursor;
    } else if (esCrudo) {
      html += String(resolverValor(token, scopes) ?? "");
    } else {
      html += escapeHtml(resolverValor(token, scopes));
    }
  }

  html += plantilla.slice(cursor);
  return html;
}

function extractPlantilla(origen, nombre, url = "") {
  const openingTag = `<template id="${nombre}">`;
  const inicio = origen.indexOf(openingTag);
  if (inicio < 0) throw new Error(`Template "${nombre}" is missing from ${url}`);
  const contenidoInicio = inicio + openingTag.length;
  const fin = origen.indexOf("</template>", contenidoInicio);
  if (fin < 0) throw new Error(`Template "${nombre}" is not closed in ${url}`);
  return origen.slice(contenidoInicio, fin);
}

function registrarPrecompilado(precompiladoMapear) {
  Object.entries(precompiladoMapear || {}).forEach(([nombre, origen]) => {
    templates.set(nombre, origen);
  });
}

function tienePrecompiladoTemplates() {
  return templates.size > 0;
}

async function cargarTemplates({ forceReload: forzarReload = false } = {}) {
  if (!forzarReload && templates.size > 0) return;

  const baseURI = typeof document !== "undefined" ? document.baseURI : "http://localhost/";
  const manifestUrl = new URL("templates/modals/manifest.json", baseURI);
  manifestUrl.searchParams.set("v", PLANTILLA_VERSION);

  const manifestRespuesta = await fetch(manifestUrl);
  if (!manifestRespuesta.ok) {
    throw new Error(`Failed to load modal template manifest ${manifestUrl}: HTTP ${manifestRespuesta.status}`);
  }
  const modalTemplates = await manifestRespuesta.json();
  const modalPaths = [...new Set(Object.values(modalTemplates).map((elemento) => elemento.path))];

  const [staticTemplates, modalSources] = await Promise.all([
    Promise.all(
      Object.entries(STATIC_PLANTILLA_PATHS).map(async ([nombre, ruta]) => {
        const url = new URL(ruta, baseURI);
        url.searchParams.set("v", PLANTILLA_VERSION);
        const respuesta = await fetch(url);
        if (!respuesta.ok) throw new Error(`Failed to load HTML template ${url}: HTTP ${respuesta.status}`);
        return [nombre, await respuesta.text()];
      })
    ),
    Promise.all(
      modalPaths.map(async (ruta) => {
        const url = new URL(ruta, baseURI);
        url.searchParams.set("v", PLANTILLA_VERSION);
        const respuesta = await fetch(url);
        if (!respuesta.ok) throw new Error(`Failed to load modal templates ${url}: HTTP ${respuesta.status}`);
        return [ruta, { url, source: await respuesta.text() }];
      })
    )
  ]);

  const modalSourcesPorRuta = new Map(modalSources);
  const loaded = [
    ...staticTemplates,
    ...Object.entries(modalTemplates).map(([nombre, elemento]) => {
      const origen = modalSourcesPorRuta.get(elemento.path);
      if (!origen) throw new Error(`Modal template source "${elemento.path}" was not loaded`);
      return [nombre, extractPlantilla(origen.source, elemento.id, origen.url)];
    })
  ];

  loaded.forEach(([nombre, plantilla]) => templates.set(nombre, plantilla));
}

function representarPlantilla(nombre, datos = {}) {
  const plantilla = templates.get(nombre);
  if (plantilla === undefined) throw new Error(`HTML template "${nombre}" has not been loaded`);
  return analizar(plantilla, [datos]);
}

__exports.escapeHtml = escapeHtml;
__exports.extractPlantilla = extractPlantilla;
__exports.registrarPrecompilado = registrarPrecompilado;
__exports.tienePrecompiladoTemplates = tienePrecompiladoTemplates;
__exports.cargarTemplates = cargarTemplates;
__exports.representarPlantilla = representarPlantilla;
},
"src/config/constants.js"(__require, __exports) {
const ALMACENAMIENTO_CLAVE = "fisioclara_proto_v10";
const TEMA_ALMACENAMIENTO_CLAVE = "fisioclara_theme";
const DEMO_DATOS_VERSION = 6;
const ESTADO_ESQUEMA_VERSION = 12;
const TIMEZONE = "America/Bogota";

const NAV_TABS = Object.freeze({
  hoy: "Resumen general",
  agenda: "Agenda",
  dinero: "Dinero",
  historial: "Historial"
});

const AGENDA_TABS = Object.freeze(["citas", "personas", "servicios"]);
const MONEY_TABS = Object.freeze(["ingresos", "gastos", "apartados", "resumen"]);

const MONEY_PESTANA_LABELS = Object.freeze({
  ingresos: "Ingresos",
  gastos: "Gastos",
  apartados: "Apartados",
  resumen: "Análisis"
});

const PAGO_METHODS = Object.freeze([
  "Nequi",
  "Daviplata",
  "Cuenta bancaria",
  "Efectivo"
]);

const GASTO_TYPES = Object.freeze(["Trabajo", "Personal", "Sin clasificar"]);

const GASTO_FREQUENCIES = Object.freeze([
  "Diario",
  "Semanal",
  "Quincenal",
  "Mensual",
  "Trimestral",
  "Semestral",
  "Anual",
  "Ocasional"
]);

const PERIODO_OPCIONES = Object.freeze([
  { id: "1d", label: "Diario", short: "Diario" },
  { id: "7d", label: "Semanal", short: "Semanal" },
  { id: "15d", label: "Quincenal", short: "Quincenal" },
  { id: "1m", label: "Mensual", short: "Mensual" },
  { id: "3m", label: "Trimestral", short: "Trimestral" },
  { id: "6m", label: "Semestral", short: "Semestral" },
  { id: "1y", label: "Anual", short: "Anual" }
]);

const PERIODO_CONTEXTO_LABELS = Object.freeze({
  "1d": "hoy",
  "7d": "esta semana",
  "15d": "esta quincena",
  "1m": "este mes",
  "3m": "este trimestre",
  "6m": "este semestre",
  "1y": "este año"
});

const PERIODO_FRECUENCIA_POR_OPCION = Object.freeze({
  "1d": "Diario",
  "7d": "Semanal",
  "15d": "Quincenal",
  "1m": "Mensual",
  "3m": "Trimestral",
  "6m": "Semestral",
  "1y": "Anual"
});


__exports.ALMACENAMIENTO_CLAVE = ALMACENAMIENTO_CLAVE;
__exports.TEMA_ALMACENAMIENTO_CLAVE = TEMA_ALMACENAMIENTO_CLAVE;
__exports.DEMO_DATOS_VERSION = DEMO_DATOS_VERSION;
__exports.ESTADO_ESQUEMA_VERSION = ESTADO_ESQUEMA_VERSION;
__exports.TIMEZONE = TIMEZONE;
__exports.NAV_TABS = NAV_TABS;
__exports.AGENDA_TABS = AGENDA_TABS;
__exports.MONEY_TABS = MONEY_TABS;
__exports.MONEY_PESTANA_LABELS = MONEY_PESTANA_LABELS;
__exports.PAGO_METHODS = PAGO_METHODS;
__exports.GASTO_TYPES = GASTO_TYPES;
__exports.GASTO_FREQUENCIES = GASTO_FREQUENCIES;
__exports.PERIODO_OPCIONES = PERIODO_OPCIONES;
__exports.PERIODO_CONTEXTO_LABELS = PERIODO_CONTEXTO_LABELS;
__exports.PERIODO_FRECUENCIA_POR_OPCION = PERIODO_FRECUENCIA_POR_OPCION;
},
"src/core/formatters.js"(__require, __exports) {
const { TIMEZONE } = __require("src/config/constants.js");
function formatearCOP(monto) {
  const rounded = Math.round(monto || 0);
  const signo = rounded < 0 ? "-" : "";
  const abs = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${signo}$${abs}`;
}

function formatearHoySubtitle(iso) {
  const [ano, mes, dia] = iso.split("-").map(Number);
  const fecha = new Date(Date.UTC(ano, mes - 1, dia, 12));
  const etiqueta = new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TIMEZONE
  }).format(fecha);
  return `${etiqueta.charAt(0).toUpperCase()}${etiqueta.slice(1)} · Resumen`;
}

function normalizarTextoClave(valor) {
  return String(valor || "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function csvCell(valor) {
  const texto = typeof valor === "number" ? String(valor) : String(valor ?? "");
  const seguroTexto = typeof valor === "number" || !/^[=+\-@\t\r]/.test(texto) ? texto : `'${texto}`;
  return `"${seguroTexto.replace(/"/g, '""')}"`;
}

__exports.formatearCOP = formatearCOP;
__exports.formatearHoySubtitle = formatearHoySubtitle;
__exports.normalizarTextoClave = normalizarTextoClave;
__exports.csvCell = csvCell;
},
"src/core/period-range.js"(__require, __exports) {
const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MONTHS_PER_OPTION = Object.freeze({ "1m": 1, "3m": 3, "6m": 6, "1y": 12 });

function parseISODate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month, day };
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function utcDate(year, monthIndex, day) {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, monthIndex, day);
  return date;
}

function toISO(year, month, day) {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

function daysInMonth(year, month) {
  return utcDate(year, month, 0).getUTCDate();
}

function addDaysISO(iso, delta) {
  const { year, month, day } = parseISODate(iso);
  const date = utcDate(year, month - 1, day + delta);
  return toISO(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function differenceDaysISO(startISO, endISO) {
  const start = parseISODate(startISO);
  const end = parseISODate(endISO);
  return Math.round(
    (utcDate(end.year, end.month - 1, end.day).getTime() -
      utcDate(start.year, start.month - 1, start.day).getTime()) / 86400000
  );
}

function addMonthsClampedISO(anchorISO, months, anchorDayOverride) {
  const { year, month, day } = parseISODate(anchorISO);
  const anchorDay = anchorDayOverride || day;
  const totalMonths = year * 12 + month - 1 + months;
  const destinationYear = Math.floor(totalMonths / 12);
  const destinationMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return toISO(destinationYear, destinationMonth, Math.min(anchorDay, daysInMonth(destinationYear, destinationMonth)));
}

function formatDateShort(iso) {
  const { year, month, day } = parseISODate(iso);
  return `${day} ${MONTHS_SHORT[month - 1]} ${year}`;
}

function formatRangeLabel(startISO, endISO) {
  if (startISO === endISO) return formatDateShort(startISO);
  const start = parseISODate(startISO);
  const end = parseISODate(endISO);
  if (start.year === end.year && start.month === end.month) {
    return `${start.day} al ${end.day} ${MONTHS_SHORT[start.month - 1]} ${start.year}`;
  }
  if (start.year === end.year) {
    return `${start.day} ${MONTHS_SHORT[start.month - 1]} al ${end.day} ${MONTHS_SHORT[end.month - 1]} ${start.year}`;
  }
  return `${formatDateShort(startISO)} al ${formatDateShort(endISO)}`;
}

function buildRange(start, nextStart, reference, mode, interval, previousStart, nextEnd) {
  const end = addDaysISO(nextStart, -1);
  return {
    start,
    end,
    prevStart: previousStart || addDaysISO(start, -differenceDaysISO(start, nextStart)),
    prevEnd: addDaysISO(start, -1),
    nextStart,
    nextEnd: nextEnd || addDaysISO(addDaysISO(nextStart, differenceDaysISO(start, nextStart)), -1),
    isInProgress: reference >= start && reference <= end,
    label: formatRangeLabel(start, end),
    mode,
    interval
  };
}

function buildCalendarMonthRange(start, nextStart, reference, months) {
  const previousStart = addMonthsClampedISO(start, -months, 1);
  const nextBoundary = addMonthsClampedISO(start, months * 2, 1);
  return buildRange(
    start,
    nextStart,
    reference,
    "calendario",
    1,
    previousStart,
    addDaysISO(nextBoundary, -1)
  );
}

function resolveCalendarPeriod(option, reference, weekStartDay) {
  const { year, month, day } = parseISODate(reference);

  if (option === "1d") {
    return buildRange(reference, addDaysISO(reference, 1), reference, "calendario", 1);
  }
  if (option === "7d") {
    const weekday = utcDate(year, month - 1, day).getUTCDay();
    const firstWeekday = Number.isInteger(weekStartDay) && weekStartDay >= 0 && weekStartDay <= 6
      ? weekStartDay
      : 1;
    const start = addDaysISO(reference, -((weekday - firstWeekday + 7) % 7));
    return buildRange(start, addDaysISO(start, 7), reference, "calendario", 1);
  }
  if (option === "15d") {
    const start = day <= 15 ? toISO(year, month, 1) : toISO(year, month, 16);
    const nextStart = day <= 15
      ? toISO(year, month, 16)
      : toISO(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, 1);
    const previousStart = day <= 15
      ? toISO(month === 1 ? year - 1 : year, month === 1 ? 12 : month, 16)
      : toISO(year, month, 1);
    const end = addDaysISO(nextStart, -1);
    const nextEnd = Number(nextStart.slice(-2)) === 1
      ? toISO(Number(nextStart.slice(0, 4)), Number(nextStart.slice(5, 7)), 15)
      : toISO(year, month, daysInMonth(year, month));
    return {
      ...buildRange(start, nextStart, reference, "calendario", 1, previousStart, nextEnd),
      end,
      label: formatRangeLabel(start, end)
    };
  }
  if (option === "1m") {
    const start = toISO(year, month, 1);
    const nextStart = month === 12 ? toISO(year + 1, 1, 1) : toISO(year, month + 1, 1);
    return buildCalendarMonthRange(start, nextStart, reference, 1);
  }
  if (option === "3m" || option === "6m") {
    const months = Number(option[0]);
    const firstMonth = Math.floor((month - 1) / months) * months + 1;
    const start = toISO(year, firstMonth, 1);
    const nextStart = addMonthsClampedISO(start, months, 1);
    return buildCalendarMonthRange(start, nextStart, reference, months);
  }
  const start = toISO(year, 1, 1);
  return buildCalendarMonthRange(start, toISO(year + 1, 1, 1), reference, 12);
}

function resolveAnchoredPeriod(config, reference) {
  const option = config.opcion || "1m";
  const interval = config.intervalo || 1;
  const anchor = config.fechaAncla;
  if (option === "1d" || option === "7d" || option === "15d") {
    const daysPerCycle = option === "1d" ? interval : option === "7d" ? 7 * interval : 15 * interval;
    const index = Math.floor(differenceDaysISO(anchor, reference) / daysPerCycle);
    const start = addDaysISO(anchor, index * daysPerCycle);
    return buildRange(start, addDaysISO(start, daysPerCycle), reference, "anclado", interval);
  }

  const monthsPerCycle = MONTHS_PER_OPTION[option];
  if (!monthsPerCycle) throw new RangeError("La frecuencia del período anclado no es válida.");
  const anchorParts = parseISODate(anchor);
  const referenceParts = parseISODate(reference);
  const monthDifference = (referenceParts.year - anchorParts.year) * 12 + referenceParts.month - anchorParts.month;
  let index = Math.floor(monthDifference / (monthsPerCycle * interval));
  const boundary = (cycleIndex) =>
    addMonthsClampedISO(anchor, cycleIndex * monthsPerCycle * interval, anchorParts.day);
  while (boundary(index) > reference) index -= 1;
  while (boundary(index + 1) <= reference) index += 1;
  return buildRange(
    boundary(index),
    boundary(index + 1),
    reference,
    "anclado",
    interval,
    boundary(index - 1),
    addDaysISO(boundary(index + 2), -1)
  );
}

function resolvePeriodRange(config = {}, referenceISO) {
  const reference = referenceISO || config.fechaReferencia;
  if (!reference) throw new TypeError("Se requiere una fecha de referencia válida para calcular el período.");

  const mode = config.modoPeriodo || (config.opcion === "custom" ? "rango" : "calendario");
  const interval = Number.isInteger(config.intervalo) ? config.intervalo : 1;

  if (mode === "rango") {
    const start = config.customStart;
    const end = config.customEnd;
    if (!start || !end || start > end) {
      throw new RangeError("El rango personalizado debe tener inicio y fin válidos, con inicio anterior o igual al fin.");
    }
    const length = differenceDaysISO(start, end) + 1;
    const nextStart = addDaysISO(end, 1);
    return {
      start,
      end,
      prevStart: addDaysISO(start, -length),
      prevEnd: addDaysISO(start, -1),
      nextStart,
      nextEnd: addDaysISO(nextStart, length - 1),
      isInProgress: reference >= start && reference <= end,
      label: formatRangeLabel(start, end),
      mode,
      interval: 1
    };
  }

  if (mode === "anclado") {
    if (!config.fechaAncla || !Number.isInteger(interval) || interval < 1) {
      throw new RangeError("El período anclado requiere una frecuencia positiva y una fecha ancla válida.");
    }
    return resolveAnchoredPeriod({ ...config, intervalo: interval }, reference);
  }

  return resolveCalendarPeriod(config.opcion || "1m", reference, config.weekStartDay);
}

function createFinancialPeriodId(startISO, endISO) {
  return `period_${startISO}_${endISO}`;
}

__exports.addDaysISO = addDaysISO;
__exports.differenceDaysISO = differenceDaysISO;
__exports.addMonthsClampedISO = addMonthsClampedISO;
__exports.resolvePeriodRange = resolvePeriodRange;
__exports.createFinancialPeriodId = createFinancialPeriodId;
},
"src/core/periods.js"(__require, __exports) {
const { PERIODO_OPCIONES, TIMEZONE } = __require("src/config/constants.js");
const { createFinancialPeriodId, resolvePeriodRange } = __require("src/core/period-range.js");

const MESES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];


function obtenerHoyISO(ahora = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(ahora);
  const values = Object.fromEntries(parts.map((parte) => [parte.type, parte.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function obtenerActualHoraBogota(ahora = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(ahora);
  const values = Object.fromEntries(parts.map((parte) => [parte.type, parte.value]));
  return `${values.hour}:${values.minute}`;
}

function analizarFecha(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function fechaUTC(y, indiceMes, d) {
  const fecha = new Date(0);
  fecha.setUTCHours(0, 0, 0, 0);
  fecha.setUTCFullYear(y, indiceMes, d);
  return fecha;
}

function aISO(y, m, d) {
  return `${String(y).padStart(4, "0")}-${pad2(m)}-${pad2(d)}`;
}

function diasEnMes(y, m) {
  return fechaUTC(y, m, 0).getUTCDate();
}

function agregarDiasISO(iso, delta) {
  const { y, m, d } = analizarFecha(iso);
  const dt = fechaUTC(y, m - 1, d + delta);
  return aISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function diferenciaDiasISO(inicioISO, finISO) {
  const a = analizarFecha(inicioISO);
  const b = analizarFecha(finISO);
  const msA = fechaUTC(a.y, a.m - 1, a.d).getTime();
  const msB = fechaUTC(b.y, b.m - 1, b.d).getTime();
  return Math.round((msB - msA) / 86400000);
}

/**
 * Suma meses conservando el día ancla original (clamping para 28/29/30/31).
 */
function agregarMesesClamped(anclaISO, mesesAAgregar, anclaDiaSobrescribir) {
  const { y, m, d } = analizarFecha(anclaISO);
  const anclaDia = anclaDiaSobrescribir || d;
  const totalMeses = y * 12 + (m - 1) + mesesAAgregar;
  const destinoY = Math.floor(totalMeses / 12);
  const destinoM = (totalMeses % 12) + 1;
  const maxD = diasEnMes(destinoY, destinoM);
  return aISO(destinoY, destinoM, Math.min(anclaDia, maxD));
}

function formatearFechaCorto(iso) {
  if (!iso) return "";
  const { y, m, d } = analizarFecha(iso);
  return `${d} ${MESES_CORTO[m - 1]} ${y}`;
}

function formatearRangoEtiqueta(inicioISO, finISO) {
  if (inicioISO === finISO) return formatearFechaCorto(inicioISO);
  const a = analizarFecha(inicioISO);
  const b = analizarFecha(finISO);
  if (a.y === b.y && a.m === b.m) {
    return `${a.d} al ${b.d} ${MESES_CORTO[a.m - 1]} ${a.y}`;
  }
  if (a.y === b.y) {
    return `${a.d} ${MESES_CORTO[a.m - 1]} al ${b.d} ${MESES_CORTO[b.m - 1]} ${a.y}`;
  }
  return `${formatearFechaCorto(inicioISO)} al ${formatearFechaCorto(finISO)}`;
}

/**
 * Dado una configuración de periodicidad y una fecha de referencia (refISO),
 * retorna { start, end, label, prevStart, prevEnd, isInProgress, nextStart }.
 */
function resolverPeriodoRango(configuracion, refISO) {
  const ref = refISO || obtenerHoyISO();
  return resolvePeriodRange(configuracion, ref);
}

function enRango(fechaISO, inicioISO, finISO) {
  return fechaISO >= inicioISO && fechaISO <= finISO;
}

__exports.obtenerHoyISO = obtenerHoyISO;
__exports.obtenerActualHoraBogota = obtenerActualHoraBogota;
__exports.agregarDiasISO = agregarDiasISO;
__exports.diferenciaDiasISO = diferenciaDiasISO;
__exports.agregarMesesClamped = agregarMesesClamped;
__exports.formatearFechaCorto = formatearFechaCorto;
__exports.formatearRangoEtiqueta = formatearRangoEtiqueta;
__exports.resolverPeriodoRango = resolverPeriodoRango;
__exports.enRango = enRango;
__exports.createFinancialPeriodId = createFinancialPeriodId;
__exports.PERIODO_OPCIONES = PERIODO_OPCIONES;
__exports.PERIOD_OPTIONS = PERIODO_OPCIONES;
},
"src/core/dom.js"(__require, __exports) {
const { representarPlantilla } = __require("src/core/templates.js");
let activoCarouselArrastrar = null;
let arrastrarInitialized = false;
const pestanaTecladoRoots = new WeakSet();

function descargarBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const vinculo = document.createElement("a");
  vinculo.href = url;
  vinculo.download = filename;
  document.body.append(vinculo);
  vinculo.click();
  vinculo.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function descargarICS(cita, persona) {
  const fecha = cita.fecha.replace(/-/g, "");
  const inicio = `${cita.inicio.replace(":", "")}00`;
  const fin = `${cita.fin.replace(":", "")}00`;
  const resumen = `Cita fisio · ${persona ? persona.iniciales : "Cliente"}`;
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FisioClara//PWA//ES",
    "BEGIN:VEVENT",
    `UID:${cita.id}@fisioclara.local`,
    `DTSTART;TZID=America/Bogota:${fecha}T${inicio}`,
    `DTEND;TZID=America/Bogota:${fecha}T${fin}`,
    `SUMMARY:${resumen}`,
    `LOCATION:${cita.lugar}`,
    "DESCRIPTION:Evento generado sin datos clinicos (Ley 1581).",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const suffix = persona ? persona.iniciales.replace(/\./g, "") : "cli";
  descargarBlob(blob, `cita-${cita.fecha}-${suffix}.ics`);
}

function inicializarCarouselGlobalArrastrar() {
  if (arrastrarInitialized) return;
  arrastrarInitialized = true;

  window.addEventListener("mousemove", (e) => {
    if (!activoCarouselArrastrar) return;
    const dx = e.pageX - activoCarouselArrastrar.startX;
    if (Math.abs(dx) > 12) activoCarouselArrastrar.moved = true;
    activoCarouselArrastrar.track.scrollLeft = activoCarouselArrastrar.startScroll - dx;
  });

  window.addEventListener("mouseup", () => {
    if (activoCarouselArrastrar) {
      const arrastrarRef = activoCarouselArrastrar;
      activoCarouselArrastrar = null;
      if (arrastrarRef.moved) {
        setTimeout(() => {
          arrastrarRef.moved = false;
        }, 0);
      }
    }
  });
}

function vincularCarousels(root) {
  (root || document).querySelectorAll("[data-carousel]").forEach((shell) => {
    const rastrear = shell.querySelector(".carousel-track");
    const prevBtn = shell.querySelector("[data-car-prev]");
    const siguienteBtn = shell.querySelector("[data-car-next]");
    if (!rastrear || rastrear.dataset.bound === "1") return;
    rastrear.dataset.bound = "1";

    if (prevBtn) prevBtn.innerHTML = representarPlantilla("iconChevronLeft", {});
    if (siguienteBtn) siguienteBtn.innerHTML = representarPlantilla("iconChevronRight", {});

    const actualizarArrows = () => {
      const maxDesplazar = Math.max(0, rastrear.scrollWidth - rastrear.clientWidth);
      const tieneDesbordamiento = maxDesplazar > 2;
      const enInicio = rastrear.scrollLeft <= 2;
      const enFin = rastrear.scrollLeft >= maxDesplazar - 2;
      if (prevBtn) {
        prevBtn.disabled = enInicio;
        prevBtn.style.visibility = tieneDesbordamiento && !enInicio ? "visible" : "hidden";
      }
      if (siguienteBtn) {
        siguienteBtn.disabled = enFin;
        siguienteBtn.style.visibility = tieneDesbordamiento && !enFin ? "visible" : "hidden";
      }
    };

    const activoElemento = rastrear.querySelector(".active, .selected");
    if (activoElemento) {
      const destinoLeft = activoElemento.offsetLeft - rastrear.clientWidth / 2 + activoElemento.offsetWidth / 2;
      rastrear.scrollLeft = Math.max(0, destinoLeft);
    }

    actualizarArrows();
    requestAnimationFrame(actualizarArrows);
    setTimeout(actualizarArrows, 80);

    const desplazarOneOpcion = (direccion) => {
      const opciones = [...rastrear.querySelectorAll(".pill-tab, .chip-opt")];
      const primeroVisibleIndice = opciones.findIndex(
        (opcion) => opcion.offsetLeft + opcion.offsetWidth > rastrear.scrollLeft + 2
      );
      const destino = opciones[primeroVisibleIndice + direccion];
      if (destino) rastrear.scrollTo({ left: destino.offsetLeft, behavior: "smooth" });
    };

    prevBtn?.addEventListener("click", () => desplazarOneOpcion(-1));
    siguienteBtn?.addEventListener("click", () => desplazarOneOpcion(1));
    rastrear.addEventListener("scroll", actualizarArrows, { passive: true });

    rastrear.addEventListener(
      "wheel",
      (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          rastrear.scrollLeft += e.deltaY;
        }
      },
      { passive: false }
    );

    let fueMovido = false;
    rastrear.addEventListener("mousedown", (e) => {
      fueMovido = false;
      activoCarouselArrastrar = {
        track: rastrear,
        startX: e.pageX,
        startScroll: rastrear.scrollLeft,
        get moved() {
          return fueMovido;
        },
        set moved(v) {
          fueMovido = v;
        }
      };
    });

    rastrear.addEventListener(
      "click",
      (e) => {
        if (fueMovido) {
          e.preventDefault();
          e.stopPropagation();
          fueMovido = false;
        }
      },
      true
    );
  });
}

function vincularPestanaTecladoNavegacion(root = document) {
  if (pestanaTecladoRoots.has(root)) return;
  pestanaTecladoRoots.add(root);

  root.addEventListener("keydown", (evento) => {
    const actualPestana = evento.target.closest?.('[role="tab"]');
    const tablist = actualPestana?.closest('[role="tablist"]');
    if (!actualPestana || !tablist) return;

    const tabs = [...tablist.querySelectorAll('[role="tab"]:not([disabled])')];
    const actualIndice = tabs.indexOf(actualPestana);
    if (actualIndice < 0 || tabs.length < 2) return;

    const vertical = tablist.getAttribute("aria-orientation") === "vertical";
    let siguienteIndice;
    if (evento.key === "Home") siguienteIndice = 0;
    else if (evento.key === "End") siguienteIndice = tabs.length - 1;
    else if (!vertical && evento.key === "ArrowRight") siguienteIndice = (actualIndice + 1) % tabs.length;
    else if (!vertical && evento.key === "ArrowLeft") siguienteIndice = (actualIndice - 1 + tabs.length) % tabs.length;
    else if (vertical && evento.key === "ArrowDown") siguienteIndice = (actualIndice + 1) % tabs.length;
    else if (vertical && evento.key === "ArrowUp") siguienteIndice = (actualIndice - 1 + tabs.length) % tabs.length;
    else return;

    evento.preventDefault();
    tabs[siguienteIndice].focus();
    tabs[siguienteIndice].click();
  });
}

function vincularTecladoActivation(root, selector, manejador) {
  root.querySelectorAll(selector).forEach((el) => {
    el.addEventListener("click", (evento) => {
      if (evento.target.closest("button, a, input, select, textarea")) return;
      manejador(el, evento);
    });
    el.addEventListener("keydown", (evento) => {
      if (evento.target !== el) return;
      if (evento.key === "Enter" || evento.key === " ") {
        evento.preventDefault();
        manejador(el, evento);
      }
    });
  });
}

__exports.descargarBlob = descargarBlob;
__exports.descargarICS = descargarICS;
__exports.inicializarCarouselGlobalArrastrar = inicializarCarouselGlobalArrastrar;
__exports.vincularCarousels = vincularCarousels;
__exports.vincularPestanaTecladoNavegacion = vincularPestanaTecladoNavegacion;
__exports.vincularTecladoActivation = vincularTecladoActivation;
},
"src/domain/dates.js"(__require, __exports) {
const { agregarDiasISO } = __require("src/core/periods.js");
const MAX_SERIES_DIAS = 365;

function esValidoISOFecha(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split("-").map(Number);
  if (ano < 1) return false;
  const fecha = new Date(Date.UTC(ano, mes - 1, dia));
  fecha.setUTCFullYear(ano);
  return fecha.getUTCFullYear() === ano && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

function obtenerConsecutiveDates(inicioFecha, diaCantidad) {
  const cantidad = Number(diaCantidad);
  if (!esValidoISOFecha(inicioFecha) || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_SERIES_DIAS) {
    return null;
  }

  return Array.from({ length: cantidad }, (_, indice) => agregarDiasISO(inicioFecha, indice));
}

__exports.esValidoISOFecha = esValidoISOFecha;
__exports.obtenerConsecutiveDates = obtenerConsecutiveDates;
__exports.MAX_SERIES_DIAS = MAX_SERIES_DIAS;
},
"src/core/migrations.js"(__require, __exports) {
const { DEMO_DATOS_VERSION, GASTO_FREQUENCIES, GASTO_TYPES, ESTADO_ESQUEMA_VERSION, PERIODO_OPCIONES } = __require("src/config/constants.js");
const { obtenerHoyISO } = __require("src/core/periods.js");
const { esValidoISOFecha } = __require("src/domain/dates.js");
function construirLimpioEstado(hoyISO = obtenerHoyISO()) {
  return {
    categoriasGastos: [],
    gastosRecurrentes: [],
    meta: {
      hoyISO: hoyISO,
      demoDataVersion: DEMO_DATOS_VERSION,
      schemaVersion: ESTADO_ESQUEMA_VERSION
    },
    config: {
      tipoEmpresa: "PN",
      recordatorios: [],
      selectorGlobal: {
        opcion: "1m",
        fechaReferencia: hoyISO,
        modoPeriodo: "calendario",
        intervalo: 1,
        fechaAncla: null,
        customStart: null,
        customEnd: null,
        ajustesPorPeriodo: {}
      },
      periodicidades: {
        ingresos: { nombre: "Ingresos", opcion: "1m", estado: "activa", modoPeriodo: "calendario", intervalo: 1, fechaAncla: null, customStart: null, customEnd: null, ajustesPorPeriodo: {} },
        gastos: { nombre: "Gastos", opcion: "1m", estado: "activa", modoPeriodo: "calendario", intervalo: 1, fechaAncla: null, customStart: null, customEnd: null, ajustesPorPeriodo: {} },
        apartados: { nombre: "Apartados y diezmo", opcion: "1m", estado: "activa", modoPeriodo: "calendario", intervalo: 1, fechaAncla: null, customStart: null, customEnd: null, ajustesPorPeriodo: {} },
        resumen: { nombre: "Resumen financiero", opcion: "1m", estado: "activa", modoPeriodo: "calendario", intervalo: 1, fechaAncla: null, customStart: null, customEnd: null, ajustesPorPeriodo: {} }
      }
    },
    servicios: [
      {
        id: "srv_dom",
        nombre: "Fisioterapia a domicilio",
        duracionMin: 60,
        valor: 80000,
        recargoDomicilio: 0,
        lugar: "Domicilio"
      }
    ],
    pacientes: [],
    citas: [],
    seriesCitas: [],
    cobros: [],
    otrosGastos: [],
    periodosFinancieros: [],
    apartados: [
      {
        id: "apa_diezmo",
        nombre: "Diezmo",
        tipo: "porcentaje",
        valor: 10,
        base: "c",
        destino: "Diezmo",
        frecuencia: "Mensual",
        fechaInicio: hoyISO,
        primeraAplicacion: hoyISO,
        fechaFin: null,
        estado: "activa",
        configuraciones: [],
        deducciones: [],
        entregas: []
      }
    ],
    auditoria: []
  };
}

function individualizarCobros(cobros) {
  const identificadores = new Set(cobros.map((cobro) => cobro.id).filter(Boolean));
  const filasPorCobro = new Map();
  const citaIdsPorCobro = new Map();

  function nuevoIdentificador(base, indice) {
    let identificador = `${base}_individual_${indice + 1}`;
    let sufijo = 1;
    while (identificadores.has(identificador)) identificador = `${base}_individual_${indice + 1}_${++sufijo}`;
    identificadores.add(identificador);
    return identificador;
  }

  function copiarSinAsignaciones(pago) {
    const copia = { ...pago };
    delete copia.asignaciones;
    return copia;
  }

  for (const cobro of cobros.filter((elemento) => !elemento.esDevolucion)) {
    const asignaciones = Array.isArray(cobro.asignaciones) ? cobro.asignaciones : [];
    const movimientos = asignaciones.length
      ? asignaciones.map((asignacion) => ({ citaId: asignacion.citaId, monto: asignacion.monto }))
      : [{ citaId: cobro.citaId || null, monto: cobro.monto }];
    const filas = movimientos.map((movimiento, indice) => {
      return {
        ...copiarSinAsignaciones(cobro),
        id: indice === 0 ? cobro.id : nuevoIdentificador(cobro.id, indice),
        citaId: movimiento.citaId || null,
        monto: movimiento.monto
      };
    });
    filasPorCobro.set(cobro.id, filas);
    citaIdsPorCobro.set(cobro.id, new Map(filas.map((fila) => [fila.citaId, fila.id])));
  }

  for (const devolucion of cobros.filter((elemento) => elemento.esDevolucion)) {
    const origenId = devolucion.cobroOrigenId ||
      (typeof devolucion.nota === "string" && devolucion.nota.startsWith("Devolución de ")
        ? devolucion.nota.slice("Devolución de ".length)
        : null);
    const origen = filasPorCobro.get(origenId) || [];
    const citasDevolucion = citaIdsPorCobro.get(origenId);
    const asignaciones = Array.isArray(devolucion.asignaciones) ? devolucion.asignaciones : [];
    const movimientos = asignaciones.length
      ? asignaciones.map((asignacion) => ({ citaId: asignacion.citaId, monto: asignacion.monto }))
      : [{ citaId: devolucion.citaId || null, monto: devolucion.monto }];
    if (origen.length > 1 && movimientos.some((movimiento) => !movimiento.citaId)) {
      throw new TypeError(`No se puede individualizar la devolución ${devolucion.id}: falta identificar la cita.`);
    }

    const filas = movimientos.map((movimiento, indice) => {
      const origenIndividual = origen.length > 1
        ? citasDevolucion?.get(movimiento.citaId)
        : origen[0]?.id || origenId;
      if (origen.length > 1 && !origenIndividual) {
        throw new TypeError(`No se puede individualizar la devolución ${devolucion.id}: la cita no corresponde al cobro.`);
      }
      return {
        ...copiarSinAsignaciones(devolucion),
        id: indice === 0 ? devolucion.id : nuevoIdentificador(devolucion.id, indice),
        citaId: movimiento.citaId || null,
        monto: movimiento.monto,
        ...(origenIndividual ? { cobroOrigenId: origenIndividual } : {})
      };
    });
    filasPorCobro.set(devolucion.id, filas);
  }

  return cobros.flatMap((cobro) => filasPorCobro.get(cobro.id) || [cobro]);
}

function normalizarEstado(guardado, hoyISO = obtenerHoyISO()) {
  const defaults = construirLimpioEstado(hoyISO);
  const normalized = {
    ...defaults,
    ...guardado,
    meta: {
      ...defaults.meta,
      ...(guardado.meta || {}),
      hoyISO: hoyISO,
      schemaVersion: ESTADO_ESQUEMA_VERSION
    },
    config: {
      ...defaults.config,
      ...(guardado.config || {}),
      recordatorios: Array.isArray(guardado.config?.recordatorios) ? guardado.config.recordatorios : [],
      selectorGlobal: {
        ...defaults.config.selectorGlobal,
        ...(guardado.config?.selectorGlobal || {})
      },
      periodicidades: {
        ...defaults.config.periodicidades,
        ...(guardado.config?.periodicidades || {})
      }
    }
  };
  delete normalized.gastos;
  delete normalized.metasAhorro;
  delete normalized.obligaciones;
  delete normalized.config.periodicidades.obligaciones;
  if (normalized.config.periodicidades.gastos?.nombre === "Viajes") {
    normalized.config.periodicidades.gastos.nombre = "Gastos";
  }

  [
    "servicios",
    "pacientes",
    "citas",
    "seriesCitas",
    "cobros",
    "otrosGastos",
    "periodosFinancieros",
    "gastosRecurrentes",
    "auditoria"
  ].forEach((clave) => {
    if (!Array.isArray(normalized[clave])) normalized[clave] = defaults[clave];
  });
  normalized.periodosFinancieros = normalized.periodosFinancieros.filter(
    (periodo) => periodo && typeof periodo === "object" && !Array.isArray(periodo)
  );

  const guardadoCategorias = Array.isArray(guardado.categoriasGastos)
    ? guardado.categoriasGastos
    : defaults.categoriasGastos;
  normalized.categoriasGastos = guardadoCategorias.filter(
    (categoria) =>
      typeof categoria.id !== "string" ||
      !categoria.id.startsWith("cat_") ||
      categoria.id.startsWith("cat_gas_")
  );
  normalized.apartados = Array.isArray(guardado.apartados) ? guardado.apartados : [];
  normalized.apartados.forEach((apartado) => {
    if (!Array.isArray(apartado.entregas)) apartado.entregas = [];
  });
  normalized.gastosRecurrentes.forEach((gasto) => {
    if (!Array.isArray(gasto.ocurrencias)) gasto.ocurrencias = [];
    if (!Number.isInteger(gasto.intervalo) || gasto.intervalo < 1) gasto.intervalo = 1;
    if (!["fijo", "variable"].includes(gasto.tipoImporte)) gasto.tipoImporte = "fijo";
    if (!["activa", "suspendida", "finalizada"].includes(gasto.estado)) gasto.estado = "activa";
    if (gasto.fechaFin === undefined) gasto.fechaFin = null;
    if (gasto.descripcion === undefined) gasto.descripcion = "";
  });
  const servicioIds = new Set(normalized.servicios.map((servicio) => servicio.id));
  normalized.pacientes.forEach((persona) => {
    if (!Array.isArray(persona.servicioIds) || (!persona.servicioIds.length && "tarifa" in persona)) {
      const anteriorRate = Number(persona.tarifa);
      const coincidenteServicio = normalized.servicios.find((servicio) => Number(servicio.valor) === anteriorRate);
      const alternativoServicio = coincidenteServicio || normalized.servicios[0];
      persona.servicioIds = alternativoServicio ? [alternativoServicio.id] : [];
    }
    persona.servicioIds = [...new Set(persona.servicioIds.filter((identificador) => servicioIds.has(identificador)))];
    delete persona.tarifa;
  });

  normalized.citas.forEach((cita) => {
    if (!Array.isArray(cita.servicioIds) || (!cita.servicioIds.length && cita.servicioId)) {
      cita.servicioIds = cita.servicioId ? [cita.servicioId] : [];
    }
    cita.servicioIds = [...new Set(cita.servicioIds.filter((identificador) => typeof identificador === "string" && identificador))];
    delete cita.servicioId;
  });
  normalized.cobros = individualizarCobros(normalized.cobros);

  const diezmoRegla = normalized.apartados.find(
    (apartado) => apartado.id === "apa_diezmo" || (apartado.nombre || "").trim().toLowerCase() === "diezmo"
  );
  if (!diezmoRegla) {
    normalized.apartados.unshift({ ...defaults.apartados[0], entregas: [] });
  } else {
    Object.assign(diezmoRegla, {
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: diezmoRegla.tipo === "fijo" ? "fijo" : "porcentaje",
      valor: Number(diezmoRegla.valor) > 0 ? Number(diezmoRegla.valor) : 10,
      base: diezmoRegla.base === "a" ? "a" : "c",
      destino: diezmoRegla.destino || "Diezmo",
      frecuencia: GASTO_FREQUENCIES.includes(diezmoRegla.frecuencia) ? diezmoRegla.frecuencia : "Mensual",
      fechaInicio: diezmoRegla.fechaInicio || hoyISO,
      primeraAplicacion: diezmoRegla.primeraAplicacion || hoyISO,
      fechaFin: diezmoRegla.fechaFin || null,
      estado: ["activa", "suspendida", "finalizada"].includes(diezmoRegla.estado) ? diezmoRegla.estado : "activa"
    });
    if (!Array.isArray(diezmoRegla.entregas)) diezmoRegla.entregas = [];
    if (!Array.isArray(diezmoRegla.configuraciones)) diezmoRegla.configuraciones = [];
    if (!Array.isArray(diezmoRegla.deducciones)) diezmoRegla.deducciones = [];
  }

  const periodoConfigs = [
    normalized.config.selectorGlobal,
    ...Object.values(normalized.config.periodicidades)
  ];
  periodoConfigs.forEach((periodoConfiguracion) => {
    if (!periodoConfiguracion || typeof periodoConfiguracion !== "object") return;
    delete periodoConfiguracion.modalidad;
    delete periodoConfiguracion.fechaInicio;
    if (!["calendario", "anclado", "rango"].includes(periodoConfiguracion.modoPeriodo)) {
      periodoConfiguracion.modoPeriodo = "calendario";
    }
    if (
      !Number.isInteger(periodoConfiguracion.intervalo) ||
      periodoConfiguracion.intervalo < 1 ||
      periodoConfiguracion.intervalo > 32767
    ) {
      periodoConfiguracion.intervalo = 1;
    }
    if (periodoConfiguracion.modoPeriodo === "anclado" && !esValidoISOFecha(periodoConfiguracion.fechaAncla)) {
      periodoConfiguracion.modoPeriodo = "calendario";
    }
    if (
      periodoConfiguracion.modoPeriodo === "rango" &&
      (!esValidoISOFecha(periodoConfiguracion.customStart) ||
        !esValidoISOFecha(periodoConfiguracion.customEnd) ||
        periodoConfiguracion.customStart > periodoConfiguracion.customEnd)
    ) {
      periodoConfiguracion.modoPeriodo = "calendario";
    }
    if (periodoConfiguracion.modoPeriodo !== "anclado") periodoConfiguracion.fechaAncla = null;
    if (periodoConfiguracion.modoPeriodo !== "rango") {
      periodoConfiguracion.customStart = null;
      periodoConfiguracion.customEnd = null;
    }
    const ajustesGuardados =
      periodoConfiguracion.ajustesPorPeriodo &&
      typeof periodoConfiguracion.ajustesPorPeriodo === "object" &&
      !Array.isArray(periodoConfiguracion.ajustesPorPeriodo)
        ? periodoConfiguracion.ajustesPorPeriodo
        : {};
    const ajustesNormalizados = {};
    for (const [opcion, ajuste] of Object.entries(ajustesGuardados)) {
      if (!PERIODO_OPCIONES.some((elemento) => elemento.id === opcion)) continue;
      if (!ajuste || typeof ajuste !== "object" || Array.isArray(ajuste)) continue;
      const modo = ["calendario", "anclado", "rango"].includes(ajuste.modoPeriodo)
        ? ajuste.modoPeriodo
        : "calendario";
      const intervalo =
        Number.isInteger(ajuste.intervalo) && ajuste.intervalo >= 1 && ajuste.intervalo <= 32767
          ? ajuste.intervalo
          : 1;
      const anclaValida = esValidoISOFecha(ajuste.fechaAncla);
      const rangoValido =
        esValidoISOFecha(ajuste.customStart) &&
        esValidoISOFecha(ajuste.customEnd) &&
        ajuste.customStart <= ajuste.customEnd;
      const modoValido =
        (modo === "anclado" && !anclaValida) || (modo === "rango" && !rangoValido)
          ? "calendario"
          : modo;
      ajustesNormalizados[opcion] = {
        modoPeriodo: modoValido,
        intervalo,
        fechaAncla: modoValido === "anclado" ? ajuste.fechaAncla : null,
        customStart: modoValido === "rango" ? ajuste.customStart : null,
        customEnd: modoValido === "rango" ? ajuste.customEnd : null
      };
    }
    if (
      periodoConfiguracion.modoPeriodo !== "calendario" &&
      PERIODO_OPCIONES.some((elemento) => elemento.id === periodoConfiguracion.opcion) &&
      !ajustesNormalizados[periodoConfiguracion.opcion]
    ) {
      const { modoPeriodo, intervalo, fechaAncla, customStart, customEnd } = periodoConfiguracion;
      ajustesNormalizados[periodoConfiguracion.opcion] = {
        modoPeriodo,
        intervalo,
        fechaAncla,
        customStart,
        customEnd
      };
    }
    periodoConfiguracion.ajustesPorPeriodo = ajustesNormalizados;
  });

  let categoriasCambiado = normalized.categoriasGastos.length !== guardadoCategorias.length;
  normalized.categoriasGastos.forEach((categoria) => {
    if (!GASTO_FREQUENCIES.includes(categoria.frecuencia)) {
      categoria.frecuencia = "Ocasional";
      categoriasCambiado = true;
    }
    if (!GASTO_TYPES.includes(categoria.tipo)) {
      categoria.tipo = "Sin clasificar";
      categoriasCambiado = true;
    }
  });

  const frecuenciaPorCategoria = new Map(
    normalized.categoriasGastos.map((categoria) => [categoria.nombre, categoria.frecuencia])
  );
  normalized.otrosGastos.forEach((gasto) => {
    delete gasto.obligacionId;
    const categoriaFrecuencia = frecuenciaPorCategoria.get(gasto.categoria);
    const frecuencia = GASTO_FREQUENCIES.includes(gasto.frecuencia)
      ? gasto.frecuencia
      : GASTO_FREQUENCIES.includes(categoriaFrecuencia)
        ? categoriaFrecuencia
        : "Ocasional";
    if (gasto.frecuencia !== frecuencia) {
      gasto.frecuencia = frecuencia;
      categoriasCambiado = true;
    }
    gasto.fechaOcurrencia = gasto.fechaOcurrencia || gasto.fecha;
    gasto.estadoPago = gasto.estadoPago === "pendiente" ? "pendiente" : "pagado";
    if (gasto.estadoPago === "pagado") {
      gasto.fechaPago = gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
    } else {
      gasto.fechaPago = null;
    }
  });

  return { state: normalized, categoriesChanged: categoriasCambiado };
}

function esEstadoEfectivamenteVacio(estado) {
  return (
    (estado.categoriasGastos?.length || 0) === 0 &&
    (estado.pacientes?.length || 0) === 0 &&
    (estado.citas?.length || 0) === 0 &&
    (estado.cobros?.length || 0) === 0 &&
    (estado.otrosGastos?.length || 0) === 0 &&
    (estado.periodosFinancieros?.length || 0) === 0 &&
    (estado.auditoria?.length || 0) === 0 &&
    (estado.servicios?.length || 0) <= 1 &&
    (estado.apartados?.length || 0) <= 1
  );
}

function validarRespaldo(guardado, hoyISO = obtenerHoyISO()) {
  if (!guardado || typeof guardado !== "object" || Array.isArray(guardado)) {
    throw new TypeError("El respaldo debe contener un objeto JSON válido.");
  }

  const requeridoArrays = [
    "servicios",
    "pacientes",
    "citas",
    "cobros",
    "otrosGastos",
    "categoriasGastos",
    "apartados",
    "auditoria"
  ];
  for (const clave of requeridoArrays) {
    if (
      !Array.isArray(guardado[clave]) ||
      guardado[clave].some((elemento) => !elemento || typeof elemento !== "object" || Array.isArray(elemento))
    ) {
      throw new TypeError(`El respaldo no contiene una lista válida de ${clave}.`);
    }
  }
  return normalizarEstado(guardado, hoyISO).state;
}

__exports.construirLimpioEstado = construirLimpioEstado;
__exports.normalizarEstado = normalizarEstado;
__exports.esEstadoEfectivamenteVacio = esEstadoEfectivamenteVacio;
__exports.validarRespaldo = validarRespaldo;
},
"src/core/storage.js"(__require, __exports) {
function crearMemoriaAlmacenamiento() {
  const datos = new Map();
  return {
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, valor) => {
      datos.set(clave, String(valor));
    }
  };
}

function obtenerNavegadorAlmacenamiento() {
  try {
    if (typeof globalThis.localStorage !== "undefined") {
      return globalThis.localStorage;
    }
  } catch {
    // Acceso bloqueado por configuración de privacidad del navegador.
  }
  return crearMemoriaAlmacenamiento();
}

__exports.crearMemoriaAlmacenamiento = crearMemoriaAlmacenamiento;
__exports.obtenerNavegadorAlmacenamiento = obtenerNavegadorAlmacenamiento;
},
"src/core/store.js"(__require, __exports) {
const { ALMACENAMIENTO_CLAVE } = __require("src/config/constants.js");
const predeterminadoApi = __require("src/core/api.js");
const { construirLimpioEstado, esEstadoEfectivamenteVacio, normalizarEstado, validarRespaldo: validarRespaldoDatos } = __require("src/core/migrations.js");
const { obtenerActualHoraBogota, obtenerHoyISO } = __require("src/core/periods.js");
const { obtenerNavegadorAlmacenamiento } = __require("src/core/storage.js");
function crearAlmacen({
  storage: almacenamiento = obtenerNavegadorAlmacenamiento(),
  api = predeterminadoApi,
  onError: alError = null,
  nowProvider: ahoraProvider = obtenerHoyISO,
  userId = null
} = {}) {
  const claveAlmacenamiento = Number.isSafeInteger(userId) && userId > 1
    ? `${ALMACENAMIENTO_CLAVE}:usuario:${userId}`
    : ALMACENAMIENTO_CLAVE;
  let persistenciaError = null;
  let ilegibleAlmacenamiento = false;
  let servidorEnabled = false;
  let remotoRevision = null;
  let ultimoSyncedEstado = null;
  let metricasQueue = Promise.resolve();
  let sincronizacionEstado = "local"; // "local" | "syncing" | "synced" | "offline" | "error"
  let sincronizacionMensaje = "Guardado en este dispositivo";
  let sincronizacionEnFlight = false;
  let sincronizacionQueued = false;
  let sincronizacionPromesa = null;
  let remotoQueue = Promise.resolve();

  const listeners = new Set();
  const sincronizacionListeners = new Set();

  function establecerSincronizacionEstado(estado, mensaje) {
    sincronizacionEstado = estado;
    sincronizacionMensaje = mensaje;
    sincronizacionListeners.forEach((oyente) => oyente({ status: sincronizacionEstado, message: sincronizacionMensaje, revision: remotoRevision }));
  }

  function informarPersistenciaError(mensaje, error, notificar = true) {
    persistenciaError = { message: mensaje, cause: error };
    console.error(mensaje, error);
    if (notificar && typeof alError === "function") {
      alError(mensaje, error);
    }
  }

  function persistirEstado(siguienteEstado, permitirIlegible = false, notificar = true) {
    if (ilegibleAlmacenamiento && !permitirIlegible) {
      const error = new Error("No se sobrescribieron los datos guardados porque no pudieron leerse.");
      informarPersistenciaError(error.message, persistenciaError?.cause || error, notificar);
      if (notificar) throw error;
      return false;
    }

    try {
      almacenamiento.setItem(claveAlmacenamiento, JSON.stringify(siguienteEstado));
      persistenciaError = null;
      ilegibleAlmacenamiento = false;
      return true;
    } catch (error) {
      informarPersistenciaError("No se pudieron guardar los cambios en este navegador.", error, notificar);
      if (notificar) throw error;
      return false;
    }
  }

  function cargarEstado() {
    const hoyISO = ahoraProvider();
    let crudo;
    try {
      crudo = almacenamiento.getItem(claveAlmacenamiento);
    } catch (error) {
      ilegibleAlmacenamiento = true;
      informarPersistenciaError(
        "No se pudo leer el almacenamiento local; no se sobrescribirán datos existentes.",
        error,
        false
      );
      return construirLimpioEstado(hoyISO);
    }

    if (!crudo) {
      const limpioEstado = construirLimpioEstado(hoyISO);
      persistirEstado(limpioEstado, true, false);
      return limpioEstado;
    }

    let guardado;
    try {
      guardado = JSON.parse(crudo);
      if (!guardado || typeof guardado !== "object" || Array.isArray(guardado)) {
        throw new TypeError("El estado guardado no es un objeto válido.");
      }
    } catch (error) {
      ilegibleAlmacenamiento = true;
      informarPersistenciaError(
        "Los datos guardados están dañados; no se sobrescribirán automáticamente.",
        error,
        false
      );
      return construirLimpioEstado(hoyISO);
    }

    const resultado = normalizarEstado(guardado, hoyISO);
    if (JSON.stringify(resultado.state) !== crudo || resultado.categoriesChanged) {
      persistirEstado(resultado.state, false, false);
    }
    return resultado.state;
  }

  let estado = cargarEstado();

  function notificarListeners() {
    listeners.forEach((oyente) => oyente(estado));
  }

  function aplicarEstadoConfirmado(resultado, estadoEnviado) {
    if (!resultado?.state || typeof resultado.state !== "object") {
      ultimoSyncedEstado = estadoEnviado;
      return;
    }

    const estadoSinCambiosDuranteEnvio = JSON.stringify(estado) === estadoEnviado;
    const gastosExistentes = new Map(estado.otrosGastos.map((gasto) => [gasto.id, gasto]));
    let cambio = false;
    for (const gasto of resultado.state.otrosGastos || []) {
      const gastoLocal = gastosExistentes.get(gasto.id);
      if (
        gastoLocal &&
        gastoLocal.tipo === undefined &&
        gasto.tipo &&
        gastoLocal.categoria === gasto.categoria
      ) {
        gastoLocal.tipo = gasto.tipo;
        cambio = true;
      } else if (gasto.recurrenteId && !gastoLocal) {
        estado.otrosGastos.push(gasto);
        gastosExistentes.set(gasto.id, gasto);
        cambio = true;
      }
    }

    const apartadosExistentes = new Map(estado.apartados.map((apartado) => [apartado.id, apartado]));
    for (const apartadoConfirmado of resultado.state.apartados || []) {
      const apartado = apartadosExistentes.get(apartadoConfirmado.id);
      if (!apartado) continue;
      const entregasPorId = new Map((apartado.entregas || []).map((entrega) => [entrega.id, entrega]));
      for (const entregaConfirmada of apartadoConfirmado.entregas || []) {
        const entrega = entregasPorId.get(entregaConfirmada.id);
        if (!entrega) continue;
        if (!entrega.nombreRegla && entregaConfirmada.nombreRegla) {
          entrega.nombreRegla = entregaConfirmada.nombreRegla;
          cambio = true;
        }
        if (!entrega.periodoId && entregaConfirmada.periodoId) {
          entrega.periodoId = entregaConfirmada.periodoId;
          cambio = true;
        }
      }
    }

    if (!estadoSinCambiosDuranteEnvio) {
      ultimoSyncedEstado = estadoEnviado;
      if (cambio) {
        persistirEstado(estado, true, false);
        notificarListeners();
      }
      return;
    }

    const programacionesPorId = new Map(
      estado.gastosRecurrentes.map((programacion) => [programacion.id, programacion])
    );
    for (const programacionConfirmada of resultado.state.gastosRecurrentes || []) {
      const programacion = programacionesPorId.get(programacionConfirmada.id);
      if (!programacion) continue;

      const ocurrencias = new Map(
        (programacion.ocurrencias || []).map((ocurrencia) => [ocurrencia.fecha, ocurrencia])
      );
      let cambioOcurrencias = false;
      for (const ocurrencia of programacionConfirmada.ocurrencias || []) {
        const anterior = ocurrencias.get(ocurrencia.fecha);
        if (JSON.stringify(anterior) !== JSON.stringify(ocurrencia)) {
          ocurrencias.set(ocurrencia.fecha, ocurrencia);
          cambioOcurrencias = true;
          cambio = true;
        }
      }
      if (cambioOcurrencias) programacion.ocurrencias = [...ocurrencias.values()];
    }

    ultimoSyncedEstado = JSON.stringify(estado);
    if (cambio) {
      persistirEstado(estado, true, false);
      notificarListeners();
    }
  }

  function encolarRemotoOperacion(operacion) {
    const solicitud = remotoQueue.then(operacion);
    remotoQueue = solicitud.then(() => undefined, () => undefined);
    return solicitud;
  }

  async function enviarEstadoRemoto(estadoInstantanea) {
    const enviarEstado = () => api.pushRemoteState(JSON.parse(estadoInstantanea), remotoRevision);
    let resultado;
    try {
      resultado = await enviarEstado();
    } catch (error) {
      if (error.status !== 409 || error.data?.currentRevision === undefined) throw error;
      const masReciente = await api.fetchRemoteState();
      remotoRevision = masReciente.revision;
      resultado = await enviarEstado();
    }
    remotoRevision = resultado.revision;
    aplicarEstadoConfirmado(resultado, estadoInstantanea);
  }

  async function flushRemotoSincronizacion() {
    if (!servidorEnabled) return false;
    if (sincronizacionEnFlight) {
      sincronizacionQueued = true;
      if (sincronizacionPromesa) await sincronizacionPromesa;
      return sincronizacionEstado === "synced";
    }

    sincronizacionEnFlight = true;
    sincronizacionPromesa = (async () => {
      do {
        sincronizacionQueued = false;
        establecerSincronizacionEstado("syncing", "Guardando en base de datos...");
        try {
          await encolarRemotoOperacion(async () => {
            await enviarEstadoRemoto(JSON.stringify(estado));
          });
          establecerSincronizacionEstado("synced", "Sincronizado");
        } catch (error) {
          if (error.status && error.status >= 400 && error.status < 500) {
            establecerSincronizacionEstado("error", error.message || "Validación rechazada por servidor");
            if (typeof alError === "function") alError(error.message);
          } else {
            establecerSincronizacionEstado("offline", "Sin conexión · Guardado localmente");
          }
          break;
        }
      }
      while (sincronizacionQueued);
    })();

    try {
      await sincronizacionPromesa;
    } finally {
      sincronizacionEnFlight = false;
      sincronizacionPromesa = null;
    }
    return sincronizacionEstado === "synced";
  }

  async function conciliarDiezmoRemoto() {
    if (!servidorEnabled || typeof api.reconcileRemoteTithe !== "function") return false;
    if (!(await flushRemotoSincronizacion())) return false;

    return encolarRemotoOperacion(async () => {
      const estadoInstantanea = JSON.stringify(estado);
      if (estadoInstantanea !== ultimoSyncedEstado) {
        await enviarEstadoRemoto(estadoInstantanea);
      }

      const resultado = await api.reconcileRemoteTithe();
      if (!resultado?.state || typeof resultado.state !== "object") {
        throw new Error("La conciliación del diezmo no devolvió un estado válido.");
      }
      remotoRevision = resultado.revision;

      const diezmoLocal = estado.apartados.find(
        (apartado) => apartado.id === "apa_diezmo" ||
          (apartado.nombre || "").trim().toLocaleLowerCase() === "diezmo"
      );
      const diezmoRemoto = (resultado.state.apartados || []).find(
        (apartado) => apartado.id === "apa_diezmo" ||
          (apartado.nombre || "").trim().toLocaleLowerCase() === "diezmo"
      );
      let cambio = false;
      if (diezmoLocal && diezmoRemoto) {
        const deducciones = new Map(
          (diezmoLocal.deducciones || []).map((deduccion) => [deduccion.id, deduccion])
        );
        for (const deduccion of diezmoRemoto.deducciones || []) {
          if (JSON.stringify(deducciones.get(deduccion.id)) !== JSON.stringify(deduccion)) {
            deducciones.set(deduccion.id, deduccion);
            cambio = true;
          }
        }
        if (cambio) diezmoLocal.deducciones = [...deducciones.values()];
      }

      if (cambio) {
        persistirEstado(estado, true);
        notificarListeners();
      }
      ultimoSyncedEstado = JSON.stringify(estado);
      return true;
    });
  }

  async function eliminarPeriodosCerrados(ids) {
    if (!servidorEnabled || typeof api.deleteRemoteClosedPeriods !== "function") {
      throw new Error("Conecta la base de datos para eliminar períodos cerrados de forma segura.");
    }
    if (!Array.isArray(ids) || !ids.length || ids.some((id) => typeof id !== "string" || !id)) {
      throw new Error("Selecciona al menos un período cerrado válido.");
    }
    if (!(await flushRemotoSincronizacion())) {
      throw new Error("No se pudo sincronizar el historial. Revisa la conexión e inténtalo de nuevo.");
    }

    return encolarRemotoOperacion(async () => {
      const estadoEnviado = JSON.stringify(estado);
      if (estadoEnviado !== ultimoSyncedEstado) await enviarEstadoRemoto(estadoEnviado);
      const instantaneaEnviada = JSON.parse(estadoEnviado);
      const resultado = await api.deleteRemoteClosedPeriods(ids, remotoRevision);
      if (!resultado?.state || typeof resultado.state !== "object") {
        throw new Error("El servidor no devolvió el historial actualizado tras eliminar períodos.");
      }

      remotoRevision = resultado.revision;
      const estadoServidor = normalizarEstado(resultado.state, ahoraProvider()).state;
      if (JSON.stringify(estado) === estadoEnviado) {
        estado = estadoServidor;
      } else {
        const idsEliminados = new Set(resultado.deletedPeriodIds || ids);
        const periodosEliminados = instantaneaEnviada.periodosFinancieros.filter(
          (periodo) => idsEliminados.has(periodo.id)
        );
        estado = normalizarEstado(estado, ahoraProvider()).state;
        estado.periodosFinancieros = estado.periodosFinancieros.filter(
          (periodo) => !idsEliminados.has(periodo.id)
        );
        estado.cobros = estado.cobros.filter((pago) => !idsEliminados.has(pago.periodoId));
        estado.otrosGastos = estado.otrosGastos.filter((gasto) => !idsEliminados.has(gasto.periodoId));
        const diezmo = estado.apartados.find(
          (apartado) =>
            apartado.id === "apa_diezmo" ||
            (apartado.nombre || "").trim().toLocaleLowerCase() === "diezmo"
        );
        if (Array.isArray(diezmo?.deducciones)) {
          diezmo.deducciones = diezmo.deducciones.filter(
            (deduccion) =>
              !periodosEliminados.some(
                (periodo) => deduccion.inicio >= periodo.inicio && deduccion.fin <= periodo.fin
              )
          );
        }
        const auditoriasEnviadas = new Set(instantaneaEnviada.auditoria.map((registro) => registro.id));
        const auditoriasNuevas = estadoServidor.auditoria.filter(
          (registro) => !auditoriasEnviadas.has(registro.id)
        );
        estado.auditoria.unshift(...auditoriasNuevas);
      }

      ultimoSyncedEstado = JSON.stringify(estadoServidor);
      persistirEstado(estado, true);
      notificarListeners();
      establecerSincronizacionEstado("synced", "Sincronizado");
      if (JSON.stringify(estado) !== ultimoSyncedEstado) void flushRemotoSincronizacion();
      return resultado;
    });
  }

  async function obtenerMetricas(inicio, fin, periodo = null) {
    if (!servidorEnabled || typeof api.fetchRemoteMetrics !== "function") return null;
    const solicitud = metricasQueue.then(async () => {
      try {
        return await encolarRemotoOperacion(async () => {
          const actualEstado = JSON.stringify(estado);
          if (actualEstado !== ultimoSyncedEstado) {
            const estadoInstantanea = JSON.parse(actualEstado);
            try {
              const synced = await api.pushRemoteState(estadoInstantanea, remotoRevision);
              remotoRevision = synced.revision;
            } catch (error) {
              if (error.status !== 409 || error.data?.currentRevision === undefined) throw error;
              const masReciente = await api.fetchRemoteState();
              remotoRevision = masReciente.revision;
              const synced = await api.pushRemoteState(estadoInstantanea, remotoRevision);
              remotoRevision = synced.revision;
            }
            ultimoSyncedEstado = actualEstado;
          }
          const resultado = await api.fetchRemoteMetrics(inicio, fin, periodo);
          return resultado.metrics;
        });
      } catch (error) {
        if (error.status && error.status >= 400 && error.status < 500) {
          establecerSincronizacionEstado("error", error.message || "El servidor rechazó la consulta financiera");
        } else {
          establecerSincronizacionEstado("offline", "Sin conexión · Cifras financieras no disponibles");
        }
        throw error;
      }
    });
    metricasQueue = solicitud.then(() => undefined, () => undefined);
    return solicitud;
  }

  async function inicializarRemotoSincronizacion() {
    if (!api || typeof api.checkHealth !== "function") return false;
    const healthy = await api.checkHealth();
    if (!healthy) {
      servidorEnabled = false;
      establecerSincronizacionEstado("local", "Modo local");
      return false;
    }

    servidorEnabled = true;
    establecerSincronizacionEstado("syncing", "Conectando base de datos...");

    try {
      const remoto = await api.fetchRemoteState();
      remotoRevision = remoto.revision;

      if (remoto.isEmpty && !esEstadoEfectivamenteVacio(estado)) {
        const estadoInstantanea = JSON.stringify(estado);
        const pushed = await api.pushRemoteState(JSON.parse(estadoInstantanea), remotoRevision);
        remotoRevision = pushed.revision;
        aplicarEstadoConfirmado(pushed, estadoInstantanea);
        establecerSincronizacionEstado("synced", "Sincronizado");
      } else if (!remoto.isEmpty) {
        estado = normalizarEstado(remoto.state, ahoraProvider()).state;
        ultimoSyncedEstado = JSON.stringify(estado);
        persistirEstado(estado, true, false);
        establecerSincronizacionEstado("synced", "Sincronizado");
        notificarListeners();
      } else {
        ultimoSyncedEstado = JSON.stringify(estado);
        establecerSincronizacionEstado("synced", "Sincronizado");
      }
      if (typeof api.reconcileRemoteTithe === "function") {
        try {
          const reconciled = await api.reconcileRemoteTithe();
          remotoRevision = reconciled.revision;
          estado = normalizarEstado(reconciled.state, ahoraProvider()).state;
          ultimoSyncedEstado = JSON.stringify(estado);
          persistirEstado(estado, true, false);
          notificarListeners();
        } catch (error) {
          console.warn("No se pudieron reconciliar los diezmos:", error);
        }
      }
      return true;
    } catch (error) {
      establecerSincronizacionEstado("offline", "Sin conexión · Guardado localmente");
      console.warn("No se pudo sincronizar al iniciar:", error);
      return false;
    }
  }

  function suscribir(oyente) {
    listeners.add(oyente);
    return () => listeners.delete(oyente);
  }

  function suscribirSincronizacion(oyente) {
    sincronizacionListeners.add(oyente);
    return () => sincronizacionListeners.delete(oyente);
  }

  function obtenerEstado() {
    return estado;
  }

  function guardarEstado({ notify: notificar = true } = {}) {
    persistirEstado(estado, false, true);
    if (notificar) notificarListeners();
    if (servidorEnabled) {
      void flushRemotoSincronizacion();
    }
  }

  function actualizar(mutator, { audit: auditoria = null, notify: notificar = true } = {}) {
    mutator(estado);
    if (auditoria) {
      agregarAuditoria(auditoria.accion, auditoria.detalle, auditoria.anterior, auditoria.nuevo);
    }
    guardarEstado({ notify: notificar });
    return estado;
  }

  function restablecerALimpioEstado() {
    estado = construirLimpioEstado(ahoraProvider());
    persistirEstado(estado, true);
    notificarListeners();
    if (servidorEnabled) {
      establecerSincronizacionEstado("syncing", "Reiniciando base de datos...");
      void encolarRemotoOperacion(() => api.resetRemoteState())
        .then((res) => {
          remotoRevision = res.revision;
          establecerSincronizacionEstado("synced", "Sincronizado");
        })
        .catch(() => establecerSincronizacionEstado("offline", "Sin conexión · Guardado localmente"));
    }
    return estado;
  }

  function validarRespaldo(guardado) {
    return validarRespaldoDatos(guardado, ahoraProvider());
  }

  function restaurarRespaldo(guardado) {
    const restoredEstado = validarRespaldo(guardado);
    persistirEstado(restoredEstado, true);
    estado = restoredEstado;
    notificarListeners();
    if (servidorEnabled) {
      establecerSincronizacionEstado("syncing", "Restaurando en base de datos...");
      void encolarRemotoOperacion(() => api.restoreRemoteBackup(restoredEstado))
        .then((res) => {
          remotoRevision = res.revision;
          establecerSincronizacionEstado("synced", "Sincronizado");
        })
        .catch(() => establecerSincronizacionEstado("offline", "Sin conexión · Guardado localmente"));
    }
    return estado;
  }

  function agregarAuditoria(accion, detalle, anterior, nuevo) {
    estado.auditoria.unshift({
      id: `aud_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      fechaHora: `${estado.meta.hoyISO} ${obtenerActualHoraBogota()}`,
      usuario: "Titular",
      accion,
      detalle,
      anterior: anterior || "—",
      nuevo: nuevo || "—"
    });
  }

  function genIdentificador(prefix) {
    return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  }

  return {
    getState: obtenerEstado,
    subscribe: suscribir,
    subscribeSync: suscribirSincronizacion,
    initRemoteSync: inicializarRemotoSincronizacion,
    fetchMetrics: obtenerMetricas,
    retrySync: flushRemotoSincronizacion,
    reconcileTithe: conciliarDiezmoRemoto,
    deleteClosedPeriods: eliminarPeriodosCerrados,
    getSyncInfo: () => ({ status: sincronizacionEstado, message: sincronizacionMensaje, revision: remotoRevision, backendEnabled: servidorEnabled }),
    saveState: guardarEstado,
    update: actualizar,
    resetToCleanState: restablecerALimpioEstado,
    validateBackup: validarRespaldo,
    restoreBackup: restaurarRespaldo,
    addAudit: agregarAuditoria,
    genId: genIdentificador,
    getPersistenceError: () => persistenciaError
  };
}

let predeterminadoAlmacen = null;

function obtenerAlmacen() {
  if (!predeterminadoAlmacen) {
    predeterminadoAlmacen = crearAlmacen();
  }
  return predeterminadoAlmacen;
}

function establecerPredeterminadoAlmacen(instancia) {
  predeterminadoAlmacen = instancia;
}

__exports.crearAlmacen = crearAlmacen;
__exports.obtenerAlmacen = obtenerAlmacen;
__exports.establecerPredeterminadoAlmacen = establecerPredeterminadoAlmacen;
},
"src/domain/history-export.js"(__require, __exports) {
const ENCODER = new TextEncoder();
const CRC32_TABLE = new Uint32Array(256);

for (let index = 0; index < CRC32_TABLE.length; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  CRC32_TABLE[index] = value >>> 0;
}

function escaparXML(valor) {
  const validoXML = [...String(valor ?? "")]
    .filter((caracter) => {
      const codigo = caracter.codePointAt(0);
      return codigo === 0x09 || codigo === 0x0a || codigo === 0x0d ||
        (codigo >= 0x20 && codigo <= 0xd7ff) ||
        (codigo >= 0xe000 && codigo <= 0xfffd) ||
        (codigo >= 0x10000 && codigo <= 0x10ffff);
    })
    .join("");
  return validoXML
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function columnaExcel(numero) {
  let columna = "";
  let valor = numero;
  while (valor > 0) {
    const resto = (valor - 1) % 26;
    columna = String.fromCharCode(65 + resto) + columna;
    valor = Math.floor((valor - 1) / 26);
  }
  return columna;
}

function crearCelda(valor, fila, columna, estilosNumericos = new Set()) {
  if (valor === null || valor === undefined || valor === "") return "";
  const referencia = `${columnaExcel(columna + 1)}${fila}`;
  if (typeof valor === "number" && Number.isFinite(valor)) {
    const estilo = estilosNumericos.has(columna) ? ' s="3"' : "";
    return `<c r="${referencia}"${estilo}><v>${valor}</v></c>`;
  }
  return `<c r="${referencia}" t="inlineStr"><is><t xml:space="preserve">${escaparXML(valor)}</t></is></c>`;
}

function crearHojaXML({ filas, anchos, columnasMoneda = [] }) {
  const moneda = new Set(columnasMoneda);
  const filasXML = filas.map((fila, indice) => {
    const numeroFila = indice + 1;
    const estiloFila = indice === 0 ? 2 : indice === 3 ? 1 : 0;
    const celdas = fila.map((valor, columna) => {
      const celda = crearCelda(valor, numeroFila, columna, moneda);
      if (!celda || estiloFila === 0) return celda;
      return celda.replace("<c ", `<c s="${estiloFila}" `).replace(/ s="3"/, "");
    }).join("");
    return `<row r="${numeroFila}">${celdas}</row>`;
  }).join("");
  const columnasXML = anchos.map((ancho, indice) =>
    `<col min="${indice + 1}" max="${indice + 1}" width="${ancho}" customWidth="1"/>`
  ).join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${columnasXML}</cols>
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="18"/>
  <sheetData>${filasXML}</sheetData>
  <autoFilter ref="A4:${columnaExcel(filas[3]?.length || 1)}${filas.length}"/>
</worksheet>`;
}

function crearFilasResumen(periodos) {
  return [
    ["Historial financiero · FisioClara"],
    ["Períodos incluidos", periodos.length],
    [],
    [
      "Período",
      "Inicio",
      "Fin",
      "Fecha de cierre",
      "Movimientos",
      "Ingresos brutos (COP)",
      "Devoluciones (COP)",
      "Ingresos netos (COP)",
      "Gastos pagados (COP)",
      "Gastos pendientes (COP)",
      "Saldo antes del diezmo (COP)",
      "Diezmo registrado (COP)",
      "Diezmo entregado (COP)",
      "Diezmo pendiente (COP)",
      "Aportes a reglas automáticas (COP)",
      "Disponible después del diezmo y aportes (COP)",
      "Saldo después del diezmo (COP)"
    ],
    ...periodos.map((periodo) => [
      periodo.label,
      periodo.start,
      periodo.end,
      periodo.closedOn,
      periodo.movementCount,
      periodo.grossIncomeAmount,
      periodo.refundAmount,
      periodo.incomeAmount,
      periodo.expenseAmount,
      periodo.pendingExpenseAmount,
      periodo.netAmount,
      periodo.titheAmount,
      periodo.titheDeliveredAmount,
      periodo.tithePendingAmount,
      periodo.ruleContributionAmount,
      periodo.availableAfterSavingsAmount,
      periodo.netAfterTitheAmount
    ])
  ];
}

function crearFilasMovimientos(periodos) {
  const filas = [
    ["Movimientos archivados · FisioClara"],
    ["Períodos incluidos", periodos.length],
    [],
    ["Período", "Inicio", "Fin", "Fecha", "Tipo", "Movimiento", "Detalle", "Estado", "Monto (COP)", "ID"]
  ];
  for (const periodo of periodos) {
    for (const movimiento of periodo.exportMovements) {
      filas.push([
        periodo.label,
        periodo.start,
        periodo.end,
        movimiento.dateISO,
        movimiento.type,
        movimiento.title,
        movimiento.detail,
        movimiento.status,
        movimiento.amountNumber,
        movimiento.id
      ]);
    }
  }
  return filas;
}

function crearEstilosXML() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0;[Red]-#,##0"/></numFmts>
  <fonts count="3">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><color rgb="FFFFFFFF"/><sz val="10"/><name val="Calibri"/></font>
    <font><b/><color rgb="FF17324D"/><sz val="16"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF176B72"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left/><right/><top/><bottom style="thin"><color rgb="FFD7E1E8"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="4">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

function calcularCRC32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC32_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function crearZIP(archivos) {
  const entradasLocales = [];
  const entradasCentrales = [];
  let offset = 0;

  for (const [ruta, contenido] of archivos) {
    const nombre = ENCODER.encode(ruta);
    const bytes = typeof contenido === "string" ? ENCODER.encode(contenido) : contenido;
    const crc = calcularCRC32(bytes);
    const local = new Uint8Array(30 + nombre.length + bytes.length);
    const vistaLocal = new DataView(local.buffer);
    vistaLocal.setUint32(0, 0x04034b50, true);
    vistaLocal.setUint16(4, 20, true);
    vistaLocal.setUint16(6, 0x0800, true);
    vistaLocal.setUint16(8, 0, true);
    vistaLocal.setUint16(10, 0, true);
    vistaLocal.setUint16(12, 0x0021, true);
    vistaLocal.setUint32(14, crc, true);
    vistaLocal.setUint32(18, bytes.length, true);
    vistaLocal.setUint32(22, bytes.length, true);
    vistaLocal.setUint16(26, nombre.length, true);
    vistaLocal.setUint16(28, 0, true);
    local.set(nombre, 30);
    local.set(bytes, 30 + nombre.length);
    entradasLocales.push(local);

    const central = new Uint8Array(46 + nombre.length);
    const vistaCentral = new DataView(central.buffer);
    vistaCentral.setUint32(0, 0x02014b50, true);
    vistaCentral.setUint16(4, 20, true);
    vistaCentral.setUint16(6, 20, true);
    vistaCentral.setUint16(8, 0x0800, true);
    vistaCentral.setUint16(10, 0, true);
    vistaCentral.setUint16(12, 0, true);
    vistaCentral.setUint16(14, 0x0021, true);
    vistaCentral.setUint32(16, crc, true);
    vistaCentral.setUint32(20, bytes.length, true);
    vistaCentral.setUint32(24, bytes.length, true);
    vistaCentral.setUint16(28, nombre.length, true);
    vistaCentral.setUint16(30, 0, true);
    vistaCentral.setUint16(32, 0, true);
    vistaCentral.setUint16(34, 0, true);
    vistaCentral.setUint16(36, 0, true);
    vistaCentral.setUint32(38, 0, true);
    vistaCentral.setUint32(42, offset, true);
    central.set(nombre, 46);
    entradasCentrales.push(central);
    offset += local.length;
  }

  const tamanoCentral = entradasCentrales.reduce((total, entrada) => total + entrada.length, 0);
  const cierre = new Uint8Array(22);
  const vistaCierre = new DataView(cierre.buffer);
  vistaCierre.setUint32(0, 0x06054b50, true);
  vistaCierre.setUint16(4, 0, true);
  vistaCierre.setUint16(6, 0, true);
  vistaCierre.setUint16(8, entradasCentrales.length, true);
  vistaCierre.setUint16(10, entradasCentrales.length, true);
  vistaCierre.setUint32(12, tamanoCentral, true);
  vistaCierre.setUint32(16, offset, true);
  vistaCierre.setUint16(20, 0, true);

  const total = offset + tamanoCentral + cierre.length;
  const resultado = new Uint8Array(total);
  let cursor = 0;
  for (const entrada of entradasLocales) {
    resultado.set(entrada, cursor);
    cursor += entrada.length;
  }
  for (const entrada of entradasCentrales) {
    resultado.set(entrada, cursor);
    cursor += entrada.length;
  }
  resultado.set(cierre, cursor);
  return resultado;
}

function construirHistorialXLSX(periodos) {
  const hojas = [
    {
      nombre: "Resumen de períodos",
      filas: crearFilasResumen(periodos),
      anchos: [32, 13, 13, 16, 13, 20, 19, 20, 20, 22, 24, 21, 21, 20, 24, 31, 25],
      columnasMoneda: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]
    },
    {
      nombre: "Movimientos",
      filas: crearFilasMovimientos(periodos),
      anchos: [32, 13, 13, 13, 18, 24, 48, 18, 18, 24],
      columnasMoneda: [8]
    }
  ];
  const libro = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${hojas.map((hoja, indice) => `<sheet name="${escaparXML(hoja.nombre)}" sheetId="${indice + 1}" r:id="rId${indice + 1}"/>`).join("")}</sheets>
</workbook>`;
  const relaciones = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${hojas.map((_, indice) => `<Relationship Id="rId${indice + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${indice + 1}.xml"/>`).join("")}
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
  const archivos = [
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${hojas.map((_, indice) => `<Override PartName="/xl/worksheets/sheet${indice + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`],
    ["xl/workbook.xml", libro],
    ["xl/_rels/workbook.xml.rels", relaciones],
    ["xl/styles.xml", crearEstilosXML()],
    ...hojas.map((hoja, indice) => [
      `xl/worksheets/sheet${indice + 1}.xml`,
      crearHojaXML(hoja)
    ])
  ];

  return crearZIP(archivos);
}

__exports.construirHistorialXLSX = construirHistorialXLSX;
},
"src/domain/expense-display.js"(__require, __exports) {
const { GASTO_FREQUENCIES, GASTO_TYPES } = __require("src/config/constants.js");
function obtenerGastoFrecuencia(estado, gasto) {
  const guardadoFrecuencia = GASTO_FREQUENCIES.includes(gasto.frecuencia)
    ? gasto.frecuencia
    : null;
  const categoriaFrecuencia = estado.categoriasGastos?.find(
    (categoria) => categoria.nombre === gasto.categoria
  )?.frecuencia;
  const frecuencia = guardadoFrecuencia || categoriaFrecuencia;
  return GASTO_FREQUENCIES.includes(frecuencia) ? frecuencia : "Ocasional";
}

function obtenerGastoTipo(estado, gasto) {
  const guardadoTipo = GASTO_TYPES.includes(gasto.tipo) ? gasto.tipo : null;
  const categoriaTipo = estado.categoriasGastos?.find(
    (categoria) => categoria.nombre === gasto.categoria
  )?.tipo;
  const tipo = guardadoTipo || categoriaTipo;
  return GASTO_TYPES.includes(tipo) ? tipo : "Sin clasificar";
}

__exports.obtenerGastoFrecuencia = obtenerGastoFrecuencia;
__exports.obtenerGastoTipo = obtenerGastoTipo;
},
"src/ui/modal.js"(__require, __exports) {
const { vincularCarousels } = __require("src/core/dom.js");
const { representarPlantilla } = __require("src/core/templates.js");
const ENFOCABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])"
].join(", ");

let activoLimpieza = null;

function obtenerEnfocableElements(container) {
  return [...container.querySelectorAll(ENFOCABLE_SELECTOR)].filter(
    (el) => el.offsetParent !== null || el === document.activeElement
  );
}

function abrirPanel(html, alMount) {
  if (typeof activoLimpieza === "function") {
    activoLimpieza();
    activoLimpieza = null;
  }

  const backdrop = document.getElementById("modalBackdrop");
  const panel = document.getElementById("modalSheet");
  const anteriorEnfoque = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  panel.innerHTML = html;
  backdrop.classList.remove("hidden");

  const heading = panel.querySelector(".modal-head h3");
  if (heading) {
    if (!heading.id) heading.id = "modalDialogTitle";
    backdrop.setAttribute("aria-labelledby", heading.id);
  } else {
    backdrop.removeAttribute("aria-labelledby");
  }

  let cerrado = false;
  const cerrar = () => {
    if (cerrado) return;
    cerrado = true;
    document.removeEventListener("keydown", manejarKeydown);
    backdrop.onclick = null;
    backdrop.classList.add("hidden");
    panel.innerHTML = "";
    activoLimpieza = null;
    if (anteriorEnfoque && typeof anteriorEnfoque.focus === "function" && document.contains(anteriorEnfoque)) {
      anteriorEnfoque.focus();
    }
  };

  const manejarKeydown = (evento) => {
    if (evento.key === "Escape") {
      evento.preventDefault();
      cerrar();
      return;
    }
    if (evento.key !== "Tab") return;

    const focusables = obtenerEnfocableElements(panel);
    if (focusables.length === 0) {
      evento.preventDefault();
      return;
    }
    const primero = focusables[0];
    const ultimo = focusables[focusables.length - 1];
    if (evento.shiftKey && document.activeElement === primero) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primero.focus();
    }
  };

  activoLimpieza = () => {
    document.removeEventListener("keydown", manejarKeydown);
    backdrop.onclick = null;
  };

  document.addEventListener("keydown", manejarKeydown);
  panel.querySelectorAll("[data-close-modal]").forEach((boton) => {
    boton.addEventListener("click", cerrar);
  });
  backdrop.onclick = (evento) => {
    if (evento.target === backdrop) cerrar();
  };

  if (alMount) alMount(panel, cerrar);
  vincularCarousels(panel);

  requestAnimationFrame(() => {
    if (cerrado) return;
    const focusables = obtenerEnfocableElements(panel);
    const preferred = panel.querySelector("input, select, textarea") || focusables[0] || panel;
    if (preferred && typeof preferred.focus === "function") {
      preferred.focus();
    }
  });

  return cerrar;
}

function confirmarDialog({
  title: titulo = "Confirmar acción",
  message: mensaje,
  confirmLabel: confirmarEtiqueta = "Continuar",
  cancelLabel: cancelarEtiqueta = "Cancelar",
  danger: peligro = false
}) {
  return new Promise((resolver) => {
    let liquidado = false;
    const finish = (valor) => {
      if (liquidado) return;
      liquidado = true;
      resolver(valor);
    };

    const html = representarPlantilla("modal-confirm", {
      title: titulo,
      message: mensaje,
      confirmLabel: confirmarEtiqueta,
      cancelLabel: cancelarEtiqueta,
      confirmButtonClass: peligro ? "btn-danger-soft" : "btn-primary"
    });

    const cerrar = abrirPanel(html, (panel, cerrarPanel) => {
      panel.querySelector("#btnConfirmAccept")?.addEventListener("click", () => {
        finish(true);
        cerrarPanel();
      });
      panel.querySelector("#btnConfirmCancel")?.addEventListener("click", () => {
        finish(false);
        cerrarPanel();
      });
      panel.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => finish(false));
      });
    });

    const backdrop = document.getElementById("modalBackdrop");
    const origClick = backdrop?.onclick;
    if (backdrop) {
      backdrop.onclick = (evento) => {
        if (evento.target === backdrop) {
          finish(false);
        }
        origClick?.(evento);
      };
    }

    // Si el modal se cierra por Escape antes de resolver, aseguramos resolve(false).
    const alEscape = (evento) => {
      if (evento.key === "Escape") {
        finish(false);
        document.removeEventListener("keydown", alEscape);
      }
    };
    document.addEventListener("keydown", alEscape, { once: true });
    void cerrar;
  });
}

__exports.abrirPanel = abrirPanel;
__exports.confirmarDialog = confirmarDialog;
},
"src/ui/toast.js"(__require, __exports) {
let toastTimer = null;

function mostrarToast(mensaje) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = mensaje;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2500);
}

__exports.mostrarToast = mostrarToast;
},
"src/controllers/history.js"(__require, __exports) {
const { PERIODO_OPCIONES } = __require("src/config/constants.js");
const { formatearCOP } = __require("src/core/formatters.js");
const { formatearFechaCorto, obtenerHoyISO } = __require("src/core/periods.js");
const { descargarBlob } = __require("src/core/dom.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { construirHistorialXLSX } = __require("src/domain/history-export.js");
const { obtenerGastoTipo } = __require("src/domain/expense-display.js");
const { representarPlantilla } = __require("src/core/templates.js");
const { confirmarDialog } = __require("src/ui/modal.js");
const { mostrarToast } = __require("src/ui/toast.js");
function obtenerFechaEfectivaGasto(gasto) {
  return gasto.estadoPago === "pendiente"
    ? gasto.fechaOcurrencia || gasto.fecha
    : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
}

function crearHistorialControlador({
  store = obtenerAlmacen(),
  confirm = confirmarDialog,
  notify = mostrarToast,
  readOnly = false
} = {}) {
  function representar(container, estado) {
    const diezmo = (estado.apartados || []).find(
      (apartado) => apartado.id === "apa_diezmo" ||
        (apartado.nombre || "").trim().toLocaleLowerCase() === "diezmo"
    );
    const periodosCerrados = (estado.periodosFinancieros || [])
      .filter((periodo) => periodo.estado === "cerrado");
    const periodos = periodosCerrados
      .sort((primero, segundo) => segundo.inicio.localeCompare(primero.inicio))
      .map((periodo) => {
        const cobros = (estado.cobros || [])
          .filter((pago) => pago.periodoId === periodo.id)
          .sort((primero, segundo) => segundo.fecha.localeCompare(primero.fecha));
        const gastos = (estado.otrosGastos || [])
          .filter((gasto) => gasto.periodoId === periodo.id)
          .sort((primero, segundo) =>
            obtenerFechaEfectivaGasto(segundo).localeCompare(obtenerFechaEfectivaGasto(primero))
          );
        const ingresosBrutos = cobros
          .filter((pago) => !pago.esDevolucion && Number(pago.monto) > 0)
          .reduce((suma, pago) => suma + Number(pago.monto || 0), 0);
        const devoluciones = cobros
          .filter((pago) => pago.esDevolucion || Number(pago.monto) < 0)
          .reduce((suma, pago) => suma + Math.abs(Number(pago.monto || 0)), 0);
        const ingresosTotal = cobros.reduce((suma, pago) => suma + Number(pago.monto || 0), 0);
        const gastosPagados = gastos
          .filter((gasto) => gasto.estadoPago !== "pendiente")
          .reduce((suma, gasto) => suma + Number(gasto.valor || 0), 0);
        const gastosPendientes = gastos
          .filter((gasto) => gasto.estadoPago === "pendiente")
          .reduce((suma, gasto) => suma + Number(gasto.valor || 0), 0);
        const diezmoCalculado = (diezmo?.deducciones || [])
          .filter((deduccion) => deduccion.inicio >= periodo.inicio && deduccion.fin <= periodo.fin)
          .reduce((suma, deduccion) => suma + Number(deduccion.monto || 0), 0);
        const diezmoEntregado = (diezmo?.entregas || [])
          .filter((entrega) => entrega.fecha >= periodo.inicio && entrega.fecha <= periodo.fin)
          .reduce((suma, entrega) => suma + Number(entrega.monto || 0), 0);
        const diezmoPendiente = Math.max(0, diezmoCalculado - diezmoEntregado);
        const aportesReglas = (estado.apartados || [])
          .filter((apartado) => apartado.id !== diezmo?.id)
          .flatMap((apartado) => (apartado.entregas || [])
            .filter((entrega) => {
              if (entrega.periodoId) return entrega.periodoId === periodo.id;
              const coincidencias = periodosCerrados.filter(
                (periodoCerrado) =>
                  entrega.fecha >= periodoCerrado.inicio && entrega.fecha <= periodoCerrado.fin
              );
              return coincidencias.length === 1 && coincidencias[0].id === periodo.id;
            })
            .map((entrega) => ({
              id: entrega.id,
              dateISO: entrega.fecha,
              date: formatearFechaCorto(entrega.fecha),
              ruleName: entrega.nombreRegla || apartado.nombre || "Apartado",
              amount: formatearCOP(entrega.monto),
              amountNumber: Number(entrega.monto || 0)
            })));
        const aportesReglasTotal = aportesReglas.reduce(
          (suma, aporte) => suma + aporte.amountNumber,
          0
        );
        const fechaCierreISO = periodo.cerradoEn
          ? obtenerHoyISO(new Date(periodo.cerradoEn))
          : null;
        const cobrosPosterioresAlCierre = fechaCierreISO
          ? cobros.filter((pago) => pago.fecha > fechaCierreISO)
          : [];
        const gastosPosterioresAlCierre = fechaCierreISO
          ? gastos.filter((gasto) => obtenerFechaEfectivaGasto(gasto) > fechaCierreISO)
          : [];
        const ingresosPosterioresAlCierre = cobrosPosterioresAlCierre.reduce(
          (suma, pago) => suma + Number(pago.monto || 0),
          0
        );
        const gastosPagadosPosterioresAlCierre = gastosPosterioresAlCierre
          .filter((gasto) => gasto.estadoPago !== "pendiente")
          .reduce((suma, gasto) => suma + Number(gasto.valor || 0), 0);
        const gastosPendientesPosterioresAlCierre = gastosPosterioresAlCierre
          .filter((gasto) => gasto.estadoPago === "pendiente")
          .reduce((suma, gasto) => suma + Number(gasto.valor || 0), 0);
        const saldoNeto = ingresosTotal - gastosPagados;
        const saldoDespuesDiezmo = saldoNeto - diezmoCalculado;
        const saldoDisponibleDespuesAportes = saldoDespuesDiezmo - aportesReglasTotal;
        const escalaGrafica = Math.max(
          Math.abs(ingresosTotal),
          Math.abs(gastosPagados),
          Math.abs(saldoNeto),
          Math.abs(diezmoCalculado),
          Math.abs(saldoDespuesDiezmo),
          1
        );
        const tipoPeriodo = PERIODO_OPCIONES.find((opcion) => opcion.id === periodo.opcion)?.label || "Período";
        const movements = [
          ...cobros.map((pago) => ({
            id: pago.id,
            sortDate: pago.fecha,
            dateISO: pago.fecha,
            date: formatearFechaCorto(pago.fecha),
            title: pago.esDevolucion ? "Devolución" : "Ingreso",
            detail: [pago.pagador, pago.medio, pago.nota].filter(Boolean).join(" · "),
            amount: formatearCOP(pago.monto),
            amountNumber: Number(pago.monto || 0),
            type: "Ingreso",
            status: pago.esDevolucion || Number(pago.monto) < 0 ? "Devolución" : "Recibido",
            amountClass: pago.monto < 0 ? "val-rose" : "val-primary"
          })),
          ...gastos.map((gasto) => ({
            id: gasto.id,
            sortDate: obtenerFechaEfectivaGasto(gasto),
            dateISO: obtenerFechaEfectivaGasto(gasto),
            date: formatearFechaCorto(obtenerFechaEfectivaGasto(gasto)),
            title: gasto.categoria || "Gasto",
            detail: [
              obtenerGastoTipo(estado, gasto),
              gasto.estadoPago === "pendiente" ? "Pendiente de pago" : "Pagado",
              gasto.nota
            ].filter(Boolean).join(" · "),
            amount: `− ${formatearCOP(gasto.valor)}`,
            amountNumber: -Math.abs(Number(gasto.valor || 0)),
            type: "Gasto",
            status: gasto.estadoPago === "pendiente" ? "Pendiente de pago" : "Pagado",
            amountClass: "val-rose"
          }))
        ].sort((primero, segundo) => segundo.sortDate.localeCompare(primero.sortDate));
        const exportMovements = [
          ...movements,
          ...aportesReglas.map((aporte) => ({
            id: aporte.id,
            sortDate: aporte.dateISO,
            dateISO: aporte.dateISO,
            date: aporte.date,
            title: aporte.ruleName,
            detail: "Aporte registrado a regla automática",
            amount: aporte.amount,
            amountNumber: aporte.amountNumber,
            type: "Aporte de ahorro",
            status: "Aportado",
            amountClass: "val-green"
          }))
        ].sort((primero, segundo) => segundo.sortDate.localeCompare(primero.sortDate));
        const chartBars = [
          {
            label: "Ingresos netos",
            value: ingresosTotal,
            className: ingresosTotal < 0 ? "is-negative" : "is-income"
          },
          { label: "Gastos pagados", value: gastosPagados, className: "is-expense" },
          {
            label: "Saldo antes de apartados",
            value: saldoNeto,
            className: saldoNeto < 0 ? "is-negative" : "is-balance"
          },
          {
            label: "Diezmo registrado",
            value: -diezmoCalculado,
            className: "is-expense"
          },
          {
            label: "Saldo después del diezmo",
            value: saldoDespuesDiezmo,
            className: saldoDespuesDiezmo < 0 ? "is-negative" : "is-balance"
          }
        ].map((barra) => ({
          ...barra,
          valueLabel: formatearCOP(barra.value),
          width: Math.round(Math.abs(barra.value) / escalaGrafica * 100)
        }));

        return {
          id: periodo.id,
          label: periodo.etiqueta,
          start: periodo.inicio,
          end: periodo.fin,
          closedOn: periodo.cerradoEn || "",
          type: periodo.etiqueta.startsWith("Personalizado") ? "Personalizado" : tipoPeriodo,
          range: `${formatearFechaCorto(periodo.inicio)} – ${formatearFechaCorto(periodo.fin)}`,
          closedAt: periodo.cerradoEn ? new Date(periodo.cerradoEn).toLocaleString("es-CO") : "",
          incomeTotal: formatearCOP(ingresosTotal),
          grossIncomeTotal: formatearCOP(ingresosBrutos),
          refundTotal: formatearCOP(devoluciones),
          expensesTotal: formatearCOP(gastosPagados),
          pendingTotal: gastosPendientes ? formatearCOP(gastosPendientes) : "",
          netTotal: formatearCOP(saldoNeto),
          titheTotal: formatearCOP(diezmoCalculado),
          titheDeliveredTotal: formatearCOP(diezmoEntregado),
          tithePendingTotal: formatearCOP(diezmoPendiente),
          hasTitheActivity: diezmoCalculado > 0 || diezmoEntregado > 0,
          hasRuleContributions: aportesReglas.length > 0,
          ruleContributions: aportesReglas,
          ruleContributionTotal: formatearCOP(aportesReglasTotal),
          ruleContributionAmount: aportesReglasTotal,
          hasAvailableAfterSavings: aportesReglas.length > 0,
          availableAfterSavingsTotal: formatearCOP(saldoDisponibleDespuesAportes),
          availableAfterSavingsAmount: saldoDisponibleDespuesAportes,
          netAfterTitheTotal: formatearCOP(saldoDespuesDiezmo),
          netAfterTitheAmount: saldoDespuesDiezmo,
          tithePendingAmount: diezmoPendiente,
          incomeAmount: ingresosTotal,
          grossIncomeAmount: ingresosBrutos,
          refundAmount: devoluciones,
          expenseAmount: gastosPagados,
          pendingExpenseAmount: gastosPendientes,
          netAmount: saldoNeto,
          titheAmount: diezmoCalculado,
          titheDeliveredAmount: diezmoEntregado,
          tithePendingAmount: diezmoPendiente,
          movementCount: movements.length,
          movementCountLabel: `${movements.length} ${movements.length === 1 ? "movimiento" : "movimientos"}`,
          hasMovementsAfterClose: cobrosPosterioresAlCierre.length + gastosPosterioresAlCierre.length > 0,
          postCloseMovementCountLabel: `${
            cobrosPosterioresAlCierre.length + gastosPosterioresAlCierre.length
          } ${
            cobrosPosterioresAlCierre.length + gastosPosterioresAlCierre.length === 1
              ? "movimiento tiene"
              : "movimientos tienen"
          } fecha posterior al cierre`,
          closedDate: fechaCierreISO ? formatearFechaCorto(fechaCierreISO) : "",
          postCloseIncomeTotal: formatearCOP(ingresosPosterioresAlCierre),
          postCloseExpensesTotal: formatearCOP(gastosPagadosPosterioresAlCierre),
          postClosePendingTotal: gastosPendientesPosterioresAlCierre
            ? formatearCOP(gastosPendientesPosterioresAlCierre)
            : "",
          postCloseNetTotal: formatearCOP(
            ingresosPosterioresAlCierre - gastosPagadosPosterioresAlCierre
          ),
          hasMovements: movements.length > 0,
          movements,
          exportMovements,
          chartBars
        };
      });

    const resumen = periodos.reduce((acumulado, periodo) => ({
      movimientos: acumulado.movimientos + periodo.movementCount,
      ingresos: acumulado.ingresos + periodo.incomeAmount,
      ingresosBrutos: acumulado.ingresosBrutos + periodo.grossIncomeAmount,
      devoluciones: acumulado.devoluciones + periodo.refundAmount,
      gastos: acumulado.gastos + periodo.expenseAmount,
      saldo: acumulado.saldo + periodo.netAmount,
      saldoDespuesDiezmo: acumulado.saldoDespuesDiezmo + periodo.netAfterTitheAmount,
      aportesReglas: acumulado.aportesReglas + periodo.ruleContributionAmount,
      diezmoPendiente: acumulado.diezmoPendiente + periodo.tithePendingAmount
    }), {
      movimientos: 0,
      ingresos: 0,
      ingresosBrutos: 0,
      devoluciones: 0,
      gastos: 0,
      saldo: 0,
      saldoDespuesDiezmo: 0,
      aportesReglas: 0,
      diezmoPendiente: 0
    });

    container.innerHTML = representarPlantilla("history", {
      hasPeriods: periodos.length > 0,
      periods: periodos,
      closedPeriodCount: periodos.length,
      movementCount: resumen.movimientos,
      movementSummaryLabel: `${resumen.movimientos} ${
        resumen.movimientos === 1 ? "movimiento archivado" : "movimientos archivados"
      }`,
      incomeTotal: formatearCOP(resumen.ingresos),
      grossIncomeTotal: formatearCOP(resumen.ingresosBrutos),
      refundTotal: formatearCOP(resumen.devoluciones),
      expensesTotal: formatearCOP(resumen.gastos),
      netTotal: formatearCOP(resumen.saldo),
      netAfterTitheTotal: formatearCOP(resumen.saldoDespuesDiezmo),
      ruleContributionTotal: formatearCOP(resumen.aportesReglas),
      tithePendingTotal: formatearCOP(resumen.diezmoPendiente),
      adminReadOnly: readOnly
    });

    if (readOnly) return;

    async function confirmarEliminacion(ids) {
      const seleccionados = periodos.filter((periodo) => ids.includes(periodo.id));
      const idsSeleccionados = new Set(ids);
      const cobros = (estado.cobros || []).filter((pago) => idsSeleccionados.has(pago.periodoId)).length;
      const gastos = (estado.otrosGastos || []).filter((gasto) => idsSeleccionados.has(gasto.periodoId)).length;
      const aportes = (estado.apartados || []).reduce(
        (total, apartado) => total + (apartado.entregas || []).filter(
          (entrega) => idsSeleccionados.has(entrega.periodoId)
        ).length,
        0
      );
      const esEliminacionCompleta = ids.length === periodos.length;
      try {
        const aceptado = await confirm({
          title: esEliminacionCompleta ? "Eliminar todo el historial cerrado" : "Eliminar período cerrado",
          message: `Se eliminarán permanentemente ${seleccionados.length} período(s), ${cobros} cobro(s) y ${gastos} gasto(s) asignados. Esta acción no se puede deshacer. Los pacientes, las citas y las entregas de diezmo no se eliminarán. ${aportes} aporte(s) a reglas se conservarán, pero se desvincularán del historial eliminado.`,
          confirmLabel: "Eliminar permanentemente",
          danger: true
        });
        if (!aceptado) return;

        const resultado = await store.deleteClosedPeriods(ids);
        const eliminados = resultado.deletedPeriodIds?.length || ids.length;
        notify(`${eliminados} período(s) y sus movimientos fueron eliminados.`);
      } catch (error) {
        notify(error.message || "No se pudieron eliminar los períodos. Inténtalo de nuevo.");
      }
    }

    container.querySelector?.("[data-history-delete-all]")?.addEventListener("click", () => {
      return confirmarEliminacion(periodos.map((periodo) => periodo.id));
    });

    (container.querySelectorAll?.("[data-history-delete]") || []).forEach((boton) => {
      boton.addEventListener("click", () => {
        const periodId = boton.getAttribute("data-history-delete");
        if (periodId) return confirmarEliminacion([periodId]);
      });
    });

    (container.querySelectorAll?.("[data-history-export-xlsx]") || []).forEach((boton) => {
      boton.addEventListener("click", () => {
        const periodId = boton.getAttribute("data-history-export-xlsx");
        const esHistorialCompleto = periodId === "all";
        const seleccionados = periodId && !esHistorialCompleto
          ? periodos.filter((periodo) => periodo.id === periodId)
          : periodos;
        if (!seleccionados.length) return;
        const contenido = construirHistorialXLSX(seleccionados);
        const periodo = !esHistorialCompleto && seleccionados.length === 1 ? seleccionados[0] : null;
        const nombre = periodo
          ? `fisioclara-historial-${periodo.start}-${periodo.end}.xlsx`
          : `fisioclara-historial-completo-${obtenerHoyISO()}.xlsx`;
        descargarBlob(
          new Blob([contenido], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          }),
          nombre
        );
      });
    });

    (container.querySelectorAll?.("[data-history-print]") || []).forEach((boton) => {
      boton.addEventListener("click", () => {
        const periodId = boton.getAttribute("data-history-print");
        const esHistorialCompleto = periodId === "all";
        const printTarget = periodId && !esHistorialCompleto
          ? [...container.querySelectorAll(".history-period-card")].find(
              (card) => card.getAttribute("data-history-period-id") === periodId
            )
          : null;
        if (periodId && !esHistorialCompleto && !printTarget) return;
        const details = [...container.querySelectorAll(".history-movement-details")];
        const previousDetailsState = details.map((elemento) => elemento.open);
        details.forEach((elemento) => {
          const tarjeta = elemento.closest(".history-period-card");
          elemento.open = esHistorialCompleto || tarjeta === printTarget;
        });
        if (printTarget) printTarget.classList.add("history-print-target");
        document.body.classList.add("printing-history-report");
        document.body.classList.toggle("printing-history-single-period", Boolean(periodId && !esHistorialCompleto));

        const limpiarImpresion = () => {
          document.body.classList.remove("printing-history-report");
          document.body.classList.remove("printing-history-single-period");
          printTarget?.classList.remove("history-print-target");
          details.forEach((elemento, indice) => {
            elemento.open = previousDetailsState[indice];
          });
        };
        window.addEventListener("afterprint", limpiarImpresion, { once: true });
        try {
          window.print();
        } catch (error) {
          window.removeEventListener("afterprint", limpiarImpresion);
          limpiarImpresion();
          console.error("No se pudo abrir la impresión del historial:", error);
          mostrarToast("No se pudo preparar el PDF. Intenta usar la opción de impresión del navegador.");
        }
      });
    });
  }

  return { render: representar };
}

__exports.crearHistorialControlador = crearHistorialControlador;
},
"src/admin.js"(__require, __exports) {
const { actualizarEstadoUsuarioAdmin, cerrarSesion, eliminarUsuarioAdmin, establecerIdPestana, establecerTokenCsrf, obtenerHistorialFinancieroUsuarioAdmin, obtenerUsuariosAdmin } = __require("src/core/api.js");
const { escapeHtml } = __require("src/core/templates.js");
const { crearHistorialControlador } = __require("src/controllers/history.js");
const ID_PESTANA_CLAVE = "fisioclara-tab-id";
const ID_PESTANA_PATTERN = /^[A-Za-z0-9_-]{32,64}$/;
const ETIQUETAS_ESTADO = { pendiente: "Pendiente", activo: "Activo", bloqueado: "Suspendido" };
const ETIQUETAS_ROL = { admin: "Administrador", usuario: "Usuario" };

let usuarios = [];
let userIdSeleccionado = null;
let solicitudSeleccion = 0;
let canalSesion = null;
const historialSoloLectura = crearHistorialControlador({ store: {}, readOnly: true });

function representarHistorialUsuario(estado) {
  const contenedor = { innerHTML: "" };
  historialSoloLectura.render(contenedor, estado);
  return contenedor.innerHTML;
}

function obtenerIdPestana() {
  let id = window.sessionStorage.getItem(ID_PESTANA_CLAVE);
  if (typeof id !== "string" || !ID_PESTANA_PATTERN.test(id)) {
    if (typeof window.crypto?.randomUUID !== "function") {
      throw new Error("Este navegador no permite crear una sesión segura para la pestaña.");
    }
    id = window.crypto.randomUUID().replaceAll("-", "");
    window.sessionStorage.setItem(ID_PESTANA_CLAVE, id);
  }
  return id;
}

function mostrarToast(mensaje) {
  const toast = document.getElementById("adminToast");
  if (!toast) return;
  toast.textContent = mensaje;
  toast.classList.remove("hidden");
  window.clearTimeout(mostrarToast.temporizador);
  mostrarToast.temporizador = window.setTimeout(() => toast.classList.add("hidden"), 3500);
}

function etiquetasAccion(status, isSelf, userId, role) {
  const controlAcceso = isSelf
    ? '<span class="admin-self-label">Tu cuenta</span>'
    : status === "pendiente"
      ? `<button type="button" class="btn-sm btn-primary btn-compact" data-admin-status="activo" data-admin-user-id="${userId}">Permitir acceso</button>
         <button type="button" class="btn-sm btn-danger-soft btn-compact" data-admin-status="bloqueado" data-admin-user-id="${userId}">Suspender</button>`
      : status === "activo"
        ? `<button type="button" class="btn-sm btn-danger-soft btn-compact" data-admin-status="bloqueado" data-admin-user-id="${userId}">Suspender</button>`
        : status === "bloqueado"
          ? `<button type="button" class="btn-sm btn-primary btn-compact" data-admin-status="activo" data-admin-user-id="${userId}">Permitir acceso</button>`
          : "";
  const controlEliminacion = !isSelf && role === "usuario"
    ? `<button type="button" class="btn-sm btn-danger-soft btn-compact" data-admin-delete data-admin-user-id="${userId}">Eliminar cuenta</button>`
    : "";
  return `${controlAcceso}${controlEliminacion}`;
}

function representarListaUsuarios(lista, usuarioActualId) {
  const filtro = document.getElementById("adminUserSearch")?.value.trim().toLocaleLowerCase("es-CO") || "";
  const filtrados = lista.filter((usuario) =>
    `${usuario.name} ${usuario.email}`.toLocaleLowerCase("es-CO").includes(filtro)
  );
  const cantidad = document.getElementById("adminUsersCount");
  if (cantidad) {
    const pendientes = lista.filter((usuario) => usuario.status === "pendiente").length;
    cantidad.textContent = `${lista.length} cuentas · ${pendientes} pendientes`;
  }
  const contenedor = document.getElementById("adminUserList");
  if (!contenedor) return;
  if (filtrados.length === 0) {
    contenedor.innerHTML = `<p class="admin-muted">${lista.length ? "No hay coincidencias." : "Aún no hay cuentas registradas."}</p>`;
    return;
  }
  contenedor.innerHTML = `
    <div class="admin-user-cards">
      ${filtrados.map((usuario) => `
        <article class="admin-user-card ${usuario.id === userIdSeleccionado ? "is-selected" : ""}">
          <div class="admin-user-card-heading">
            <button type="button" class="admin-user-select" data-admin-select="${usuario.id}" aria-current="${usuario.id === userIdSeleccionado ? "true" : "false"}">
              <span class="admin-user-name">${escapeHtml(usuario.name)}</span>
              <span class="admin-user-email">${escapeHtml(usuario.email)}</span>
            </button>
            <span class="admin-status admin-status-${escapeHtml(usuario.status)}">${escapeHtml(ETIQUETAS_ESTADO[usuario.status] || "Desconocido")}</span>
          </div>
          <div class="admin-user-card-footer">
            <span class="admin-role">${escapeHtml(ETIQUETAS_ROL[usuario.role] || "Usuario")}</span>
            <div class="admin-user-actions">${etiquetasAccion(
              usuario.status,
              usuario.id === usuarioActualId,
              usuario.id,
              usuario.role
            )}</div>
          </div>
        </article>
      `).join("")}
    </div>`;
}

async function seleccionarUsuario(userId, usuarioActualId) {
  userIdSeleccionado = userId;
  const solicitudActual = ++solicitudSeleccion;
  representarListaUsuarios(usuarios, usuarioActualId);
  const detalle = document.getElementById("adminUserDetail");
  if (!detalle) return;
  detalle.innerHTML = '<p class="admin-muted" role="status">Cargando historial financiero…</p>';
  try {
    const resultado = await obtenerHistorialFinancieroUsuarioAdmin(userId);
    if (solicitudActual !== solicitudSeleccion) return;
    if (!resultado.hasData) {
      detalle.innerHTML = '<p class="admin-muted">El historial estará disponible cuando la cuenta tenga acceso activo.</p>';
      return;
    }
    detalle.innerHTML = `
      <section class="admin-history-section" aria-label="Historial financiero">
        ${representarHistorialUsuario(resultado.state)}
      </section>`;
  } catch (error) {
    if (solicitudActual !== solicitudSeleccion) return;
    detalle.innerHTML = `<p class="admin-error" role="alert">${escapeHtml(error.message || "No se pudo cargar el historial financiero.")}</p>`;
  }
}

async function cargarUsuarios(usuarioActualId) {
  const contenedor = document.getElementById("adminUserList");
  if (contenedor) contenedor.innerHTML = '<p class="admin-muted" role="status">Cargando usuarios…</p>';
  try {
    const respuesta = await obtenerUsuariosAdmin();
    usuarios = respuesta.users || [];
    representarListaUsuarios(usuarios, usuarioActualId);
  } catch (error) {
    if (contenedor) {
      contenedor.innerHTML = `<p class="admin-error" role="alert">${escapeHtml(error.message || "No se pudieron cargar los usuarios.")}</p>`;
    }
  }
}

function enlazarPanel(usuarioActualId) {
  const userList = document.getElementById("adminUserList");
  userList?.addEventListener("click", async (evento) => {
    const seleccionar = evento.target.closest("[data-admin-select]");
    if (seleccionar) {
      await seleccionarUsuario(Number(seleccionar.dataset.adminSelect), usuarioActualId);
      return;
    }
    const eliminar = evento.target.closest("[data-admin-delete]");
    if (eliminar) {
      const userId = Number(eliminar.dataset.adminUserId);
      const usuario = usuarios.find((elemento) => elemento.id === userId);
      if (!Number.isSafeInteger(userId) || !usuario) return;
      const confirmar = window.confirm(
        `Eliminar la cuenta de ${usuario.name} y todos sus datos financieros y registros asociados. Esta acción es permanente y no se puede deshacer.`
      );
      if (!confirmar) return;
      eliminar.disabled = true;
      try {
        await eliminarUsuarioAdmin(userId);
        if (userIdSeleccionado === userId) {
          userIdSeleccionado = null;
          const detalle = document.getElementById("adminUserDetail");
          if (detalle) {
            detalle.innerHTML = `
              <div class="admin-empty-state">
                <span class="admin-empty-icon" aria-hidden="true">⌕</span>
                <h2>Selecciona una cuenta</h2>
                <p>Podrás revisar únicamente su historial de movimientos.</p>
              </div>`;
          }
        }
        await cargarUsuarios(usuarioActualId);
        mostrarToast("La cuenta y todos sus datos fueron eliminados.");
      } catch (error) {
        eliminar.disabled = false;
        mostrarToast(error.message || "No se pudo eliminar la cuenta.");
      }
      return;
    }
    const action = evento.target.closest("[data-admin-status]");
    if (!action) return;
    const userId = Number(action.dataset.adminUserId);
    if (!Number.isSafeInteger(userId)) return;
    const status = action.dataset.adminStatus;
    if (status === "bloqueado" && !window.confirm("¿Suspender esta cuenta? Se cerrarán sus sesiones activas.")) return;
    action.disabled = true;
    try {
      await actualizarEstadoUsuarioAdmin(userId, status);
      await cargarUsuarios(usuarioActualId);
      if (userIdSeleccionado === userId) await seleccionarUsuario(userId, usuarioActualId);
      mostrarToast(status === "activo" ? "Acceso permitido." : "Acceso suspendido y sesiones revocadas.");
    } catch (error) {
      action.disabled = false;
      mostrarToast(error.message || "No se pudo actualizar el acceso.");
    }
  });
  document.getElementById("adminRefreshUsers")?.addEventListener("click", () => void cargarUsuarios(usuarioActualId));
  document.getElementById("adminUserSearch")?.addEventListener("input", () =>
    representarListaUsuarios(usuarios, usuarioActualId)
  );
  document.getElementById("adminLogout")?.addEventListener("click", async (evento) => {
    const button = evento.currentTarget;
    button.disabled = true;
    try {
      await cerrarSesion();
      window.location.replace("/admin");
    } catch (error) {
      button.disabled = false;
      mostrarToast(error.message || "No se pudo cerrar la sesión.");
    }
  });
  void cargarUsuarios(usuarioActualId);
}

async function iniciarPortalAdmin() {
  const login = document.getElementById("adminLogin");
  const denied = document.getElementById("adminDenied");
  const dashboard = document.getElementById("adminDashboard");
  const loginMessage = document.getElementById("adminAuthMessage");
  const setupMessage = document.getElementById("adminLoginSetup");
  const loginButton = document.getElementById("adminGoogleLogin");
  const logoutButton = document.getElementById("adminLogout");
  const params = new URLSearchParams(window.location.search);
  const authMessages = {
    pending: "Tu cuenta está pendiente de aprobación.",
    blocked: "Esta cuenta está bloqueada. Contacta al administrador.",
    denied: "Google no pudo verificar la identidad de la cuenta.",
    cancelled: "Cancelaste el inicio de sesión con Google.",
    error: "No se pudo completar el inicio de sesión. Inténtalo de nuevo."
  };
  if (loginMessage) loginMessage.textContent = authMessages[params.get("auth")] || "";
  if (params.has("auth")) window.history.replaceState(null, "", "/admin");

  try {
    const tabId = obtenerIdPestana();
    establecerIdPestana(tabId);
    const loginUrl = new URL("/api/auth/google", window.location.origin);
    loginUrl.searchParams.set("returnTo", "/admin");
    loginUrl.searchParams.set("tabId", tabId);
    if (loginButton) loginButton.href = `${loginUrl.pathname}${loginUrl.search}`;
    const response = await fetch("/api/auth/session", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "X-Fisioclara-Tab-ID": tabId }
    });
    const session = await response.json();
    if (!response.ok) throw new Error(session.error || "No se pudo verificar la sesión.");
    if (!session.configured) {
      if (loginButton) loginButton.classList.add("hidden");
      if (setupMessage) {
        setupMessage.textContent = "El acceso con Google no está configurado en el servidor.";
        setupMessage.classList.remove("hidden");
      }
      login?.classList.remove("hidden");
      return;
    }
    if (!session.authenticated) {
      login?.classList.remove("hidden");
      return;
    }
    establecerTokenCsrf(session.csrfToken);
    logoutButton?.classList.remove("hidden");
    if (session.role !== "admin") {
      denied?.classList.remove("hidden");
      return;
    }
    if (!Number.isSafeInteger(session.userId) || session.userId < 1) {
      throw new Error("La sesión no contiene una identidad de usuario válida.");
    }
    dashboard?.classList.remove("hidden");
    if (typeof BroadcastChannel === "function") {
      canalSesion?.close();
      canalSesion = new BroadcastChannel("fisioclara-session");
      canalSesion.postMessage({ type: "active-tab", tabId });
    }
    enlazarPanel(session.userId);
  } catch (error) {
    if (loginMessage) {
      loginMessage.textContent = error.message || "No se pudo cargar la consola administrativa.";
      login?.classList.remove("hidden");
    }
  }
}

if (typeof document !== "undefined") {
  void iniciarPortalAdmin();
}


__exports.representarHistorialUsuario = representarHistorialUsuario;
__exports.etiquetasAccion = etiquetasAccion;
}
  };
  const __cache = new Map();
  function __require(id) {
    if (__cache.has(id)) return __cache.get(id);
    const exports = {};
    __cache.set(id, exports);
    const factory = __factories[id];
    if (!factory) throw new Error("Missing bundled module: " + id);
    factory(__require, exports);
    return exports;
  }
  const __templates = __require("src/core/templates.js");
  __templates.registrarPrecompilado({"history":"<div class=\"history-page\">\n  <section class=\"view-heading\">\n    {{#adminReadOnly}}\n    <div>\n      <span class=\"view-eyebrow\">HISTORIAL DEL ESPACIO</span>\n      <h3>Historial de movimientos</h3>\n      <p>Resumen financiero y movimientos de la cuenta seleccionada. Vista administrativa de solo lectura.</p>\n    </div>\n    {{/adminReadOnly}}\n    {{^adminReadOnly}}\n    <div>\n      <span class=\"view-eyebrow\">PERÍODOS CERRADOS</span>\n      <h3>Historial de movimientos</h3>\n      <p>Consulta movimientos, saldos, diezmo y aportes a reglas automáticas por período. Descarga cada período o todo el historial en PDF y Excel.</p>\n    </div>\n    {{/adminReadOnly}}\n  </section>\n  {{#hasPeriods}}\n  {{^adminReadOnly}}\n  <div class=\"callout callout-info\">Los períodos cerrados están protegidos. Puedes eliminar uno o todo el historial; la operación elimina sus cobros y gastos asignados, pero conserva y desvincula los aportes a reglas automáticas.</div>\n  <section class=\"history-export-panel\" aria-label=\"Descargar historial completo\">\n    <div class=\"history-export-copy\">\n      <span class=\"view-eyebrow\">DESCARGAS</span>\n      <strong>Guarda una copia de tu historial</strong>\n      <p>Incluye los resúmenes, gráficos y movimientos archivados.</p>\n    </div>\n    <div class=\"history-actions\" role=\"group\" aria-label=\"Formatos del historial completo\">\n      <button type=\"button\" class=\"btn-sm btn-soft\" data-history-print=\"all\">Guardar historial completo como PDF</button>\n      <button type=\"button\" class=\"btn-sm btn-primary\" data-history-export-xlsx=\"all\">Descargar historial completo en Excel</button>\n      <button type=\"button\" class=\"btn-sm btn-danger-soft\" data-history-delete-all>Eliminar todos los períodos</button>\n    </div>\n    <p class=\"history-export-hint\">Para el PDF, selecciona «Guardar como PDF» en el diálogo de impresión.</p>\n  </section>\n  {{/adminReadOnly}}\n  <section class=\"history-overview\" aria-label=\"Resumen de períodos cerrados\">\n    <article class=\"card history-overview-card\">\n      <span>Períodos guardados</span>\n      <strong>{{closedPeriodCount}}</strong>\n      <small>{{movementSummaryLabel}}</small>\n    </article>\n    <article class=\"card history-overview-card\">\n      <span>Ingresos netos</span>\n      <strong class=\"val-primary num\">{{incomeTotal}}</strong>\n      <small>Brutos {{grossIncomeTotal}} · devoluciones {{refundTotal}}</small>\n    </article>\n    <article class=\"card history-overview-card\">\n      <span>Gastos pagados</span>\n      <strong class=\"val-rose num\">{{expensesTotal}}</strong>\n      <small>En períodos cerrados</small>\n    </article>\n    <article class=\"card history-overview-card\">\n      <span>Saldo después del diezmo</span>\n      <strong class=\"num\">{{netAfterTitheTotal}}</strong>\n      <small>Ingresos netos menos gastos y diezmo registrado</small>\n    </article>\n    <article class=\"card history-overview-card\">\n      <span>Diezmo pendiente de entregar</span>\n      <strong class=\"num val-rose\">{{tithePendingTotal}}</strong>\n      <small>Deducciones registradas menos entregas</small>\n    </article>\n  </section>\n  <section class=\"history-period-list\" aria-label=\"Historial de períodos financieros\">\n    {{#periods}}\n    <article class=\"card history-period-card\" data-history-period-id=\"{{id}}\">\n      <header class=\"history-period-summary\">\n        <div>\n          <span class=\"badge badge-indigo\">{{type}}</span>\n          <h4>{{label}}</h4>\n          <span class=\"section-subtitle\">{{range}} · Cerrado {{closedAt}}</span>\n        </div>\n        <div class=\"history-period-totals\">\n          <span>{{movementCountLabel}}</span>\n          <strong class=\"num\">Saldo después del diezmo {{netAfterTitheTotal}}</strong>\n          {{#hasAvailableAfterSavings}}\n          <strong class=\"num history-period-available\">Disponible después del diezmo y ahorro aportado {{availableAfterSavingsTotal}}</strong>\n          {{/hasAvailableAfterSavings}}\n          {{^adminReadOnly}}\n          <div class=\"history-period-actions\" role=\"group\" aria-label=\"Acciones para {{label}}\">\n            <button type=\"button\" class=\"btn-sm btn-soft\" data-history-print=\"{{id}}\">Guardar PDF</button>\n            <button type=\"button\" class=\"btn-sm btn-soft\" data-history-export-xlsx=\"{{id}}\">Descargar Excel</button>\n            <button type=\"button\" class=\"btn-sm btn-danger-soft\" data-history-delete=\"{{id}}\">Eliminar período</button>\n          </div>\n          {{/adminReadOnly}}\n        </div>\n      </header>\n      <figure class=\"history-chart\" aria-label=\"Gráfico de ingresos, gastos y saldo de {{label}}\">\n        <figcaption>Comparación financiera</figcaption>\n        {{#chartBars}}\n        <div class=\"history-chart-row\">\n          <span class=\"history-chart-label\">{{label}}</span>\n          <div\n            class=\"history-chart-track\"\n            role=\"meter\"\n            aria-label=\"{{label}}\"\n            aria-valuemin=\"0\"\n            aria-valuemax=\"100\"\n            aria-valuenow=\"{{width}}\"\n            aria-valuetext=\"{{valueLabel}}\"\n          >\n            <span class=\"history-chart-bar {{className}}\" style=\"width: {{width}}%\"></span>\n          </div>\n          <strong class=\"history-chart-value num\">{{valueLabel}}</strong>\n        </div>\n        {{/chartBars}}\n      </figure>\n      {{#pendingTotal}}\n      <p class=\"history-period-pending\">Gastos pendientes (no restados): <strong class=\"num\">{{pendingTotal}}</strong></p>\n      {{/pendingTotal}}\n      {{#hasTitheActivity}}\n      <p class=\"history-period-tithe\">\n        Diezmo registrado: <strong class=\"num\">{{titheTotal}}</strong> ·\n        entregado: <strong class=\"num\">{{titheDeliveredTotal}}</strong> ·\n        pendiente de entregar: <strong class=\"num\">{{tithePendingTotal}}</strong> ·\n        saldo después del diezmo: <strong class=\"num\">{{netAfterTitheTotal}}</strong>.\n      </p>\n      {{/hasTitheActivity}}\n      {{#hasRuleContributions}}\n      <section class=\"history-period-savings\" aria-label=\"Aportes a reglas automáticas de {{label}}\">\n        <div class=\"history-period-savings-heading\">\n          <strong>Aportes a reglas automáticas</strong>\n          <strong class=\"num\">Total aportado {{ruleContributionTotal}}</strong>\n        </div>\n        {{#ruleContributions}}\n        <div class=\"history-period-savings-row\">\n          <span>{{ruleName}} · {{date}}</span>\n          <strong class=\"num\">{{amount}}</strong>\n        </div>\n        {{/ruleContributions}}\n      </section>\n      {{/hasRuleContributions}}\n      {{#hasMovementsAfterClose}}\n      <p class=\"history-period-after-close\">\n        <strong>{{postCloseMovementCountLabel}} ({{closedDate}}).</strong>\n        Ingresos netos: <strong class=\"num\">{{postCloseIncomeTotal}}</strong> ·\n        gastos pagados: <strong class=\"num\">{{postCloseExpensesTotal}}</strong> ·\n        saldo: <strong class=\"num\">{{postCloseNetTotal}}</strong>.\n        {{#postClosePendingTotal}}\n        Gastos pendientes (no restados): <strong class=\"num\">{{postClosePendingTotal}}</strong>.\n        {{/postClosePendingTotal}}\n      </p>\n      {{/hasMovementsAfterClose}}\n      <details class=\"history-movement-details\">\n        <summary>Ver {{movementCountLabel}}</summary>\n        <div class=\"money-list-card\">\n        {{#hasMovements}}\n          {{#movements}}\n          <div class=\"tx-row\">\n            <div>\n              <div class=\"tx-title\">{{title}}</div>\n              <div class=\"tx-sub\">{{date}}{{#detail}} · {{detail}}{{/detail}}</div>\n            </div>\n            <div class=\"tx-amount num {{amountClass}}\">{{amount}}</div>\n          </div>\n          {{/movements}}\n        {{/hasMovements}}\n        {{^hasMovements}}<p class=\"expense-empty\">El período se cerró sin movimientos registrados.</p>{{/hasMovements}}\n        </div>\n      </details>\n    </article>\n    {{/periods}}\n  </section>\n  {{/hasPeriods}}\n  {{^hasPeriods}}\n  <div class=\"empty-state\">\n    <span class=\"empty-state-icon\" aria-hidden=\"true\">◷</span>\n    <div>\n      <h4>Aún no hay períodos cerrados</h4>\n      {{#adminReadOnly}}\n      <p>Este espacio todavía no tiene períodos financieros cerrados.</p>\n      {{/adminReadOnly}}\n      {{^adminReadOnly}}\n      <p>Ve a Dinero, selecciona el período que quieras guardar y elige «Cerrar y guardar período».</p>\n      {{/adminReadOnly}}\n    </div>\n  </div>\n  {{/hasPeriods}}\n</div>\n"});
  __require("src/admin.js");
})();
