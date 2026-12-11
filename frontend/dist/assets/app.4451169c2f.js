(() => {
  const __factories = {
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
        window.location.replace("/");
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

function iniciarCambioCuentaGoogle(email) {
  return solicitudJson("./api/auth/google/change", {
    method: "POST",
    body: JSON.stringify({ email })
  });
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
__exports.iniciarCambioCuentaGoogle = iniciarCambioCuentaGoogle;
__exports.checkHealth = comprobarSalud;
__exports.fetchRemoteState = obtenerRemotoEstado;
__exports.pushRemoteState = enviarRemotoEstado;
__exports.deleteRemoteClosedPeriods = eliminarRemotoPeriodosCerrados;
__exports.restoreRemoteBackup = restaurarRemotoRespaldo;
__exports.resetRemoteState = restablecerRemotoEstado;
__exports.reconcileRemoteTithe = conciliarRemotoDiezmo;
__exports.fetchRemoteMetrics = obtenerRemotoMetricas;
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
  nowProvider: ahoraProvider = obtenerHoyISO
} = {}) {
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
      almacenamiento.setItem(ALMACENAMIENTO_CLAVE, JSON.stringify(siguienteEstado));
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
      crudo = almacenamiento.getItem(ALMACENAMIENTO_CLAVE);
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
"src/domain/appointments.js"(__require, __exports) {
const { agregarDiasISO } = __require("src/core/periods.js");
const { obtenerConsecutiveDates, esValidoISOFecha } = __require("src/domain/dates.js");
function horaAMinutos(valor) {
  const coincidencia = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(valor || ""));
  return coincidencia ? Number(coincidencia[1]) * 60 + Number(coincidencia[2]) : null;
}

function minutosAHora(valor) {
  if (!Number.isInteger(valor) || valor < 0 || valor >= 24 * 60) return null;
  return `${String(Math.floor(valor / 60)).padStart(2, "0")}:${String(valor % 60).padStart(2, "0")}`;
}

function obtenerFinHora(inicio, duracionMinutos) {
  const inicioMinutos = horaAMinutos(inicio);
  const duracion = Number(duracionMinutos);
  if (inicioMinutos === null || !Number.isInteger(duracion) || duracion <= 0) return null;
  return minutosAHora(inicioMinutos + duracion);
}

function obtenerServicioDuracion(servicios, servicioIdentificador) {
  const servicio = (servicios || []).find((elemento) => elemento.id === servicioIdentificador);
  const duracion = Number(servicio?.duracionMin);
  return Number.isInteger(duracion) && duracion > 0 ? duracion : 60;
}

function obtenerCitaServicioIds(citaOrIds) {
  if (Array.isArray(citaOrIds)) {
    return [...new Set(citaOrIds.filter((identificador) => typeof identificador === "string" && identificador))];
  }
  if (Array.isArray(citaOrIds?.servicioIds)) {
    return obtenerCitaServicioIds(citaOrIds.servicioIds);
  }
  return citaOrIds?.servicioId ? [citaOrIds.servicioId] : [];
}

function obtenerCitaDuracion(servicios, citaOrIds) {
  return obtenerCitaServicioIds(citaOrIds).reduce(
    (total, servicioIdentificador) => total + obtenerServicioDuracion(servicios, servicioIdentificador),
    0
  );
}

function obtenerServicioPrecio(servicio) {
  const valor = Number(servicio?.valor);
  if (!Number.isFinite(valor) || valor <= 0) return 0;
  const esDomicilioServicio = /domicilio/i.test(String(servicio.lugar || ""));
  const surcharge = esDomicilioServicio ? Math.max(0, Number(servicio.recargoDomicilio) || 0) : 0;
  return Math.round(valor + surcharge);
}

function obtenerCitaPrecio(servicios, citaOrIds) {
  const seleccionadoIds = new Set(obtenerCitaServicioIds(citaOrIds));
  return (servicios || []).reduce(
    (total, servicio) => total + (seleccionadoIds.has(servicio.id) ? obtenerServicioPrecio(servicio) : 0),
    0
  );
}

function obtenerCitaDates(modo, inicioFecha, diaCantidad) {
  if (modo === "single") return [inicioFecha];
  if (modo === "dailyN") return obtenerConsecutiveDates(inicioFecha, diaCantidad);

  const dates = [];
  if (modo === "weekly4") {
    for (let semana = 0; semana < 4; semana++) dates.push(agregarDiasISO(inicioFecha, semana * 7));
    return dates;
  }
  if (modo === "lmv4") {
    for (let dia = 0; dia < 28; dia++) {
      const fecha = agregarDiasISO(inicioFecha, dia);
      const [ano, mes, diaDeMes] = fecha.split("-").map(Number);
      const diaSemana = new Date(Date.UTC(ano, mes - 1, diaDeMes)).getUTCDay();
      if (diaSemana === 1 || diaSemana === 3 || diaSemana === 5) dates.push(fecha);
    }
  }
  return dates;
}

const MAX_RECURRENTE_CITAS = 365;

function obtenerRecurrenteCitaDates({
  startDate: inicioFecha,
  intervalWeeks: intervaloWeeks,
  weekdays: diasSemana,
  endMode: finModo,
  count: cantidad,
  endDate: finFecha
}) {
  const intervalo = Number(intervaloWeeks);
  const seleccionadoDias = [...new Set((diasSemana || []).map(Number))];
  if (
    !esValidoISOFecha(inicioFecha) ||
    !Number.isInteger(intervalo) ||
    intervalo < 1 ||
    intervalo > 4 ||
    !seleccionadoDias.length ||
    seleccionadoDias.some((dia) => !Number.isInteger(dia) || dia < 0 || dia > 6) ||
    !["count", "date"].includes(finModo)
  ) {
    return null;
  }
  if (finModo === "count" && (!Number.isInteger(Number(cantidad)) || Number(cantidad) < 2)) return null;
  if (finModo === "date" && (!esValidoISOFecha(finFecha) || finFecha < inicioFecha)) {
    return null;
  }

  const inicioDiaSemana = new Date(`${inicioFecha}T00:00:00Z`).getUTCDay();
  const semanaInicio = agregarDiasISO(inicioFecha, -((inicioDiaSemana + 6) % 7));
  const dates = [];
  for (let diaDesplazamiento = 0; diaDesplazamiento <= MAX_RECURRENTE_CITAS * intervalo * 7; diaDesplazamiento++) {
    const fecha = agregarDiasISO(inicioFecha, diaDesplazamiento);
    if (finModo === "date" && fecha > finFecha) break;
    const diaSemana = new Date(`${fecha}T00:00:00Z`).getUTCDay();
    const semanaDesplazamiento = Math.floor((Date.parse(`${fecha}T00:00:00Z`) - Date.parse(`${semanaInicio}T00:00:00Z`)) / 604800000);
    if (diaDesplazamiento === 0 || (semanaDesplazamiento % intervalo === 0 && seleccionadoDias.includes(diaSemana))) {
      dates.push(fecha);
      if (dates.length > MAX_RECURRENTE_CITAS) return null;
      if (finModo === "count" && dates.length === Number(cantidad)) return dates;
    }
  }

  return finModo === "date" && dates.length >= 2 ? dates : null;
}

function conciliarCitaSeries(estado) {
  const seriesPorIdentificador = new Map((estado.seriesCitas || []).map((series) => [series.id, series]));
  const membersPorSeries = new Map();
  for (const cita of estado.citas || []) {
    if (!cita.serieId) continue;
    if (!seriesPorIdentificador.has(cita.serieId)) {
      delete cita.serieId;
      continue;
    }
    const members = membersPorSeries.get(cita.serieId) || [];
    members.push(cita);
    membersPorSeries.set(cita.serieId, members);
  }

  estado.seriesCitas = (estado.seriesCitas || []).filter((series) => {
    const members = membersPorSeries.get(series.id) || [];
    if (members.length < 2) {
      members.forEach((cita) => delete cita.serieId);
      return false;
    }
    members.sort((a, b) => a.fecha.localeCompare(b.fecha));
    series.fechaInicio = members[0].fecha;
    if (series.fin?.tipo === "cantidad") series.fin.cantidad = members.length;
    return true;
  });
}

function obtenerCitaIntervalo(cita, servicios) {
  const inicio = horaAMinutos(cita?.inicio);
  if (inicio === null) return null;

  const almacenadoFin = horaAMinutos(cita.fin);
  const fin =
    almacenadoFin !== null && almacenadoFin > inicio
      ? almacenadoFin
      : inicio + obtenerCitaDuracion(servicios, cita);

  return fin <= 24 * 60 ? { start: inicio, end: fin } : null;
}

function obtenerCitaConflicts(citas, candidato, servicios, ignorarIdentificador) {
  const servicioIds = obtenerCitaServicioIds(candidato);
  const allServiciosDisponible = servicioIds.every((servicioIdentificador) =>
    (servicios || []).some((servicio) => servicio.id === servicioIdentificador)
  );
  const duracion = obtenerCitaDuracion(servicios, servicioIds);
  const candidatoInicio = horaAMinutos(candidato?.inicio);
  const almacenadoFin = horaAMinutos(candidato?.fin);
  const tieneAlmacenadoIntervalo = candidatoInicio !== null && almacenadoFin !== null && almacenadoFin > candidatoInicio;
  const fin = tieneAlmacenadoIntervalo
    ? candidato.fin
    : servicioIds.length && allServiciosDisponible
      ? obtenerFinHora(candidato?.inicio, duracion)
      : candidato?.fin;
  const candidatoIntervalo = obtenerCitaIntervalo({ ...candidato, fin: fin }, servicios);
  if (!candidatoIntervalo || !candidato?.fecha) return [];

  return (citas || []).filter((cita) => {
    if (
      cita.id === ignorarIdentificador ||
      cita.fecha !== candidato.fecha ||
      cita.estado === "cancelada" ||
      cita.estado === "no_asistio"
    ) {
      return false;
    }

    const intervalo = obtenerCitaIntervalo(cita, servicios);
    return intervalo && candidatoIntervalo.start < intervalo.end && intervalo.start < candidatoIntervalo.end;
  });
}

function markCitaCompletado(estado, citaIdentificador) {
  const cita = (estado.citas || []).find((elemento) => elemento.id === citaIdentificador);
  if (!cita || cita.estado === "realizada") return null;
  const anteriorEstado = cita.estado;
  cita.estado = "realizada";
  return { appointment: cita, previousStatus: anteriorEstado };
}


__exports.horaAMinutos = horaAMinutos;
__exports.minutosAHora = minutosAHora;
__exports.obtenerFinHora = obtenerFinHora;
__exports.obtenerServicioDuracion = obtenerServicioDuracion;
__exports.obtenerCitaServicioIds = obtenerCitaServicioIds;
__exports.obtenerCitaDuracion = obtenerCitaDuracion;
__exports.obtenerServicioPrecio = obtenerServicioPrecio;
__exports.obtenerCitaPrecio = obtenerCitaPrecio;
__exports.obtenerCitaDates = obtenerCitaDates;
__exports.obtenerRecurrenteCitaDates = obtenerRecurrenteCitaDates;
__exports.conciliarCitaSeries = conciliarCitaSeries;
__exports.obtenerCitaIntervalo = obtenerCitaIntervalo;
__exports.obtenerCitaConflicts = obtenerCitaConflicts;
__exports.markCitaCompletado = markCitaCompletado;
__exports.MAX_RECURRENTE_CITAS = MAX_RECURRENTE_CITAS;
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
"src/domain/payments.js"(__require, __exports) {
const { esValidoISOFecha } = __require("src/domain/dates.js");
function obtenerMontoRecibidoForCita(cobros, citaIdentificador) {
  return (cobros || []).reduce((total, pago) => {
    return total + (pago.citaId === citaIdentificador ? Number(pago.monto) || 0 : 0);
  }, 0);
}

function obtenerPendienteMonto(cita, cobros) {
  if (!cita) return 0;
  return Math.max(
    0,
    Math.round(Number(cita.valor) || 0) - obtenerMontoRecibidoForCita(cobros, cita.id)
  );
}

function esDevolucionForPago(devolucion, pagoIdentificador) {
  return (
    devolucion.cobroOrigenId === pagoIdentificador ||
    (!devolucion.cobroOrigenId && devolucion.nota === `Devolución de ${pagoIdentificador}`)
  );
}

function obtenerReembolsadoMonto(cobros, pagoIdentificador, excludeDevolucionIdentificador) {
  return (cobros || [])
    .filter(
      (pago) =>
        pago.esDevolucion &&
        pago.id !== excludeDevolucionIdentificador &&
        esDevolucionForPago(pago, pagoIdentificador)
    )
    .reduce((total, devolucion) => total + Math.abs(Number(devolucion.monto) || 0), 0);
}

function obtenerRefundableMonto(pago, cobros, excludeDevolucionIdentificador) {
  if (!pago || pago.esDevolucion || Number(pago.monto) <= 0) return 0;
  return Math.max(
    0,
    Math.round(Number(pago.monto) - obtenerReembolsadoMonto(cobros, pago.id, excludeDevolucionIdentificador))
  );
}

function crearDevolucion(pago, monto, fecha, identificador, cobros) {
  const devolucionMonto = Math.round(Number(monto) || 0);
  if (
    !pago ||
    !String(identificador || "").trim() ||
    !esValidoISOFecha(fecha) ||
    devolucionMonto <= 0 ||
    devolucionMonto > obtenerRefundableMonto(pago, cobros)
  ) {
    return null;
  }

  const devolucion = {
    id: identificador,
    citaId: pago.citaId || null,
    cobroOrigenId: pago.id,
    fecha: fecha,
    monto: -devolucionMonto,
    medio: pago.medio,
    pagador: pago.pagador,
    nota: `Devolución de ${pago.id}`,
    esDevolucion: true
  };

  return devolucion;
}

__exports.obtenerMontoRecibidoForCita = obtenerMontoRecibidoForCita;
__exports.obtenerPendienteMonto = obtenerPendienteMonto;
__exports.esDevolucionForPago = esDevolucionForPago;
__exports.obtenerReembolsadoMonto = obtenerReembolsadoMonto;
__exports.obtenerRefundableMonto = obtenerRefundableMonto;
__exports.crearDevolucion = crearDevolucion;
},
"src/presenters/summary.js"(__require, __exports) {
const { PERIODO_CONTEXTO_LABELS, PERIODO_OPCIONES, TIMEZONE } = __require("src/config/constants.js");
const { formatearCOP } = __require("src/core/formatters.js");
const { resolverPeriodoRango } = __require("src/core/periods.js");
const { obtenerCitaServicioIds } = __require("src/domain/appointments.js");
const { obtenerMontoRecibidoForCita, obtenerPendienteMonto } = __require("src/domain/payments.js");
function formatearDiaHeading(iso, hoyISO) {
  const [ano, mes, dia] = iso.split("-").map(Number);
  const fecha = new Date(Date.UTC(ano, mes - 1, dia, 12));
  const etiqueta = new Intl.DateTimeFormat("es-CO", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: TIMEZONE
  }).format(fecha);
  const limpio = `${etiqueta.charAt(0).toUpperCase()}${etiqueta.slice(1)}`;
  return iso === hoyISO ? `Hoy · ${limpio}` : limpio;
}

function crearResumenModelo(estado, servidorMetricas = null) {
  const configuracion = estado.config.selectorGlobal;
  const hoyISO = estado.meta.hoyISO;
  const referenciaFecha = configuracion.fechaReferencia || hoyISO;
  const rango = resolverPeriodoRango(configuracion, referenciaFecha);
  const hoyEnPeriodo = hoyISO >= rango.start && hoyISO <= rango.end;
  const metricas = servidorMetricas || {
    ingresos: 0,
    totalGastos: 0,
    gananciaAntesDiezmo: 0,
    diezmoReglaConfigurada: false,
    diezmoTipo: null,
    diezmoPorcentaje: 0,
    diezmoBaseMonto: 0,
    diezmoMonto: 0,
    saldoDisponible: 0,
    pendienteCobro: 0,
    citasPendientesCobro: []
  };
  const seleccionadoOpcion =
    PERIODO_OPCIONES.find((opcion) => opcion.id === configuracion.opcion) ||
    PERIODO_OPCIONES.find((opcion) => opcion.id === "1m");

  const hoyCitas = (estado.citas || [])
    .filter(
      (cita) =>
        hoyEnPeriodo &&
        cita.fecha === hoyISO &&
        cita.estado !== "cancelada" &&
        cita.estado !== "no_asistio"
    )
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
    .map((cita) => {
      const persona = (estado.pacientes || []).find((p) => p.id === cita.pacienteId);
      const servicioNames = obtenerCitaServicioIds(cita)
        .map((identificador) => (estado.servicios || []).find((s) => s.id === identificador)?.nombre)
        .filter(Boolean)
        .join(" · ");
      const recibido = obtenerMontoRecibidoForCita(estado.cobros, cita.id);
      const saldo = obtenerPendienteMonto(cita, estado.cobros);
      return {
        id: cita.id,
        start: cita.inicio,
        end: cita.fin || "",
        personName: persona ? persona.nombre : "Cliente",
        place: cita.lugar || "Domicilio",
        serviceSummary: servicioNames || "Sesión",
        valueFormatted: formatearCOP(cita.valor),
        status: cita.estado,
        canComplete: cita.estado === "programada" || cita.estado === "confirmada",
        canCollect: cita.estado === "realizada" && saldo > 0,
        isPaid: saldo === 0 && recibido > 0,
        balanceFormatted: formatearCOP(saldo)
      };
    });

  return {
    periodOptions: PERIODO_OPCIONES,
    config: configuracion,
    range: rango,
    todayISO: hoyISO,
    showTodayButton: hoyISO < rango.start || hoyISO > rango.end,
    selectedOption: seleccionadoOpcion,
    contextLabel: PERIODO_CONTEXTO_LABELS[seleccionadoOpcion.id] || seleccionadoOpcion.label,
    metrics: metricas,
    todayAppointments: hoyCitas,
    todayOutsidePeriod: !hoyEnPeriodo,
    formatCOP: formatearCOP
  };
}

__exports.formatearDiaHeading = formatearDiaHeading;
__exports.crearResumenModelo = crearResumenModelo;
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
"src/core/period-config.js"(__require, __exports) {
const { esValidoISOFecha } = __require("src/domain/dates.js");
const { PERIODO_OPCIONES } = __require("src/config/constants.js");
const { agregarDiasISO, diferenciaDiasISO } = __require("src/core/periods.js");
const { representarPlantilla } = __require("src/core/templates.js");
const { mostrarToast } = __require("src/ui/toast.js");
const CONFIGURACION_CALENDARIO = Object.freeze({
  modoPeriodo: "calendario",
  intervalo: 1,
  fechaAncla: null,
  customStart: null,
  customEnd: null
});

function seleccionarOpcionPeriodo(configuracion, opcion) {
  if (!PERIODO_OPCIONES.some((elemento) => elemento.id === opcion)) return false;
  guardarAjustePeriodo(configuracion);
  configuracion.opcion = opcion;
  const ajuste = configuracion.ajustesPorPeriodo?.[opcion];
  Object.assign(configuracion, ajuste || CONFIGURACION_CALENDARIO);
  if (configuracion.modoPeriodo === "rango") {
    configuracion.fechaReferencia = configuracion.customStart;
  }
  return true;
}

function guardarAjustePeriodo(configuracion) {
  if (!PERIODO_OPCIONES.some((elemento) => elemento.id === configuracion.opcion)) return;
  if (
    !configuracion.ajustesPorPeriodo ||
    typeof configuracion.ajustesPorPeriodo !== "object" ||
    Array.isArray(configuracion.ajustesPorPeriodo)
  ) {
    configuracion.ajustesPorPeriodo = {};
  }
  configuracion.ajustesPorPeriodo[configuracion.opcion] = {
    modoPeriodo: configuracion.modoPeriodo || "calendario",
    intervalo: Number(configuracion.intervalo) || 1,
    fechaAncla: configuracion.fechaAncla || null,
    customStart: configuracion.customStart || null,
    customEnd: configuracion.customEnd || null
  };
}

function mismosAjustesPorPeriodo(primero = {}, segundo = {}) {
  return PERIODO_OPCIONES.every(({ id }) => {
    const ajustePrimero = primero[id];
    const ajusteSegundo = segundo[id];
    if (!ajustePrimero || !ajusteSegundo) return !ajustePrimero && !ajusteSegundo;
    return ["modoPeriodo", "intervalo", "fechaAncla", "customStart", "customEnd"].every(
      (clave) => (ajustePrimero[clave] ?? null) === (ajusteSegundo[clave] ?? null)
    );
  });
}

function representarPersonalizacionPeriodo(configuracion = {}) {
  const opcion = PERIODO_OPCIONES.find((elemento) => elemento.id === configuracion.opcion);
  return representarPlantilla("periodCustomization", {
    optionLabel: opcion?.label || "período",
    calendarMode: (configuracion.modoPeriodo || "calendario") === "calendario",
    anchoredMode: configuracion.modoPeriodo === "anclado",
    rangeMode: configuracion.modoPeriodo === "rango",
    interval: configuracion.intervalo || 1,
    anchorDate: configuracion.fechaAncla || "",
    rangeStart: configuracion.customStart || "",
    rangeEnd: configuracion.customEnd || ""
  });
}

function vincularConfiguracionPeriodo(container, configuracion, { guardar, representar }) {
  const abrirBtn = container.querySelector("[data-period-customize]");
  const cerrarBtns = container.querySelectorAll("[data-period-cancel]");
  const panel = container.querySelector("[data-period-config-panel]");
  const modoEl = container.querySelector("[data-period-mode]");
  const rangoAnclado = container.querySelector("[data-period-anchored-fields]");
  const rangoExacto = container.querySelector("[data-period-range-fields]");
  const guardarBtn = container.querySelector("[data-period-apply]");
  if (!abrirBtn || !panel || !modoEl || !rangoAnclado || !rangoExacto || !guardarBtn) return;

  abrirBtn.addEventListener("click", () => {
    if (panel.open) return;
    panel.showModal();
    abrirBtn.setAttribute("aria-expanded", "true");
    modoEl.focus();
  });
  const cancelar = () => {
    if (panel.open) panel.close();
    abrirBtn.setAttribute("aria-expanded", "false");
    representar();
    container.querySelector("[data-period-customize]")?.focus();
  };
  cerrarBtns.forEach((boton) => boton.addEventListener("click", cancelar));
  panel.addEventListener("close", () => abrirBtn.setAttribute("aria-expanded", "false"));
  panel.addEventListener("cancel", (evento) => {
    evento.preventDefault();
    cancelar();
  });
  panel.addEventListener("click", (evento) => {
    if (evento.target === panel) cancelar();
  });

  const actualizarVisibilidad = () => {
    rangoAnclado.hidden = modoEl.value !== "anclado";
    rangoExacto.hidden = modoEl.value !== "rango";
  };
  modoEl.addEventListener("change", actualizarVisibilidad);
  actualizarVisibilidad();

  guardarBtn.addEventListener("click", () => {
    const modo = modoEl.value;
    if (modo === "anclado") {
      const intervalo = Number(container.querySelector("[data-period-interval]")?.value);
      const fechaAncla = container.querySelector("[data-period-anchor]")?.value;
      if (!Number.isInteger(intervalo) || intervalo < 1 || intervalo > 32767 || !esValidoISOFecha(fechaAncla)) {
        mostrarToast("Indica una frecuencia positiva y una fecha ancla válida.");
        return;
      }
      Object.assign(configuracion, {
        modoPeriodo: "anclado",
        intervalo,
        fechaAncla,
        customStart: null,
        customEnd: null
      });
    } else if (modo === "rango") {
      const customStart = container.querySelector("[data-period-start]")?.value;
      const customEnd = container.querySelector("[data-period-end]")?.value;
      if (!esValidoISOFecha(customStart) || !esValidoISOFecha(customEnd) || customStart > customEnd) {
        mostrarToast("Indica un rango válido: la fecha inicial debe ser anterior o igual a la final.");
        return;
      }
      Object.assign(configuracion, {
        modoPeriodo: "rango",
        intervalo: 1,
        fechaAncla: null,
        customStart,
        customEnd
      });
      configuracion.fechaReferencia = customStart;
    } else {
      Object.assign(configuracion, {
        modoPeriodo: "calendario",
        intervalo: 1,
        fechaAncla: null,
        customStart: null,
        customEnd: null
      });
    }
    guardarAjustePeriodo(configuracion);
    guardar();
    representar();
  });
}

function moverPeriodoConfigurado(configuracion, configuracionReferencia, rango, paso, hoyISO) {
  if (configuracion.modoPeriodo === "rango") {
    const longitud = diferenciaDiasISO(configuracion.customStart, configuracion.customEnd) + 1;
    if (paso === "today") {
      configuracion.customStart = hoyISO;
      configuracion.customEnd = agregarDiasISO(hoyISO, longitud - 1);
    } else if (paso === "prev") {
      configuracion.customStart = rango.prevStart;
      configuracion.customEnd = rango.prevEnd;
    } else {
      configuracion.customStart = rango.nextStart;
      configuracion.customEnd = rango.nextEnd;
    }
    configuracionReferencia.fechaReferencia = configuracion.customStart;
    guardarAjustePeriodo(configuracion);
    return;
  }
  configuracionReferencia.fechaReferencia =
    paso === "today" ? hoyISO : paso === "prev" ? rango.prevStart : rango.nextStart;
}

__exports.seleccionarOpcionPeriodo = seleccionarOpcionPeriodo;
__exports.guardarAjustePeriodo = guardarAjustePeriodo;
__exports.mismosAjustesPorPeriodo = mismosAjustesPorPeriodo;
__exports.representarPersonalizacionPeriodo = representarPersonalizacionPeriodo;
__exports.vincularConfiguracionPeriodo = vincularConfiguracionPeriodo;
__exports.moverPeriodoConfigurado = moverPeriodoConfigurado;
},
"src/presenters/agenda.js"(__require, __exports) {
const { PERIODO_OPCIONES } = __require("src/config/constants.js");
const { formatearCOP } = __require("src/core/formatters.js");
const { formatearFechaCorto, resolverPeriodoRango } = __require("src/core/periods.js");
const { obtenerCitaServicioIds, obtenerServicioPrecio } = __require("src/domain/appointments.js");
const { obtenerMontoRecibidoForCita, obtenerPendienteMonto } = __require("src/domain/payments.js");
const { formatearDiaHeading } = __require("src/presenters/summary.js");
const { representarPersonalizacionPeriodo } = __require("src/core/period-config.js");
const ESTADO_FILTRAR_OPCIONES = [
  { id: "todas", label: "Todas" },
  { id: "pendientes", label: "Por atender" },
  { id: "realizadas", label: "Realizadas" },
  { id: "por_cobrar", label: "Por cobrar" }
];

function crearAgendaModelo(estado, { tab: pestana, viewMode: vistaModo, selectedDate: seleccionadoFecha, personSearch: personaBuscar, estadoFiltrar = "todas" }) {
  const hoyISO = estado.meta.hoyISO;
  const counts = {
    citas: estado.citas.length,
    personas: estado.pacientes.length,
    servicios: estado.servicios.length
  };

  if (pestana === "servicios") {
    return { tab: pestana, counts, services: estado.servicios, formatCOP: formatearCOP };
  }

  if (pestana === "personas") {
    const consulta = (personaBuscar || "").toLowerCase();
    const personas = estado.pacientes
      .filter(
        (persona) =>
          persona.nombre.toLowerCase().includes(consulta) ||
          (persona.direccion || "").toLowerCase().includes(consulta) ||
          (persona.telefono || "").includes(personaBuscar || "")
      )
      .map((persona) => {
        const citaCantidad = estado.citas.filter((cita) => cita.pacienteId === persona.id).length;
        const asignadoServicios = (persona.servicioIds || [])
          .map((servicioIdentificador) => estado.servicios.find((servicio) => servicio.id === servicioIdentificador))
          .filter(Boolean)
          .map((servicio) => `${servicio.nombre} ${formatearCOP(obtenerServicioPrecio(servicio))}`);
        return {
          person: persona,
          appointmentCount: citaCantidad,
          serviceSummary: asignadoServicios.length ? asignadoServicios.join(" · ") : "Sin servicios asignados"
        };
      });

    return { tab: pestana, counts, people: personas, search: personaBuscar || "" };
  }

  const refFecha = seleccionadoFecha || estado.config?.selectorGlobal?.fechaReferencia || hoyISO;
  const activoModo = vistaModo || estado.config?.selectorGlobal?.opcion || "7d";
  const periodoConfiguracion = estado.config?.selectorGlobal || { opcion: activoModo };
  const rango = resolverPeriodoRango({ ...periodoConfiguracion, opcion: activoModo }, refFecha);
  const seleccionadoPeriodoOpcion = PERIODO_OPCIONES.find((opt) => opt.id === activoModo) || PERIODO_OPCIONES[1];
  const mappedCitas = estado.citas
    .filter((cita) => cita.fecha >= rango.start && cita.fecha <= rango.end)
    .sort((a, b) => (a.fecha + a.inicio).localeCompare(b.fecha + b.inicio))
    .map((cita) => {
      const persona = estado.pacientes.find((elemento) => elemento.id === cita.pacienteId);
      const servicioIds = obtenerCitaServicioIds(cita);
      const servicioResumen = servicioIds
        .map((servicioIdentificador) => estado.servicios.find((servicio) => servicio.id === servicioIdentificador)?.nombre || "Servicio eliminado")
        .join(" · ");
      const pagoRecibido = obtenerMontoRecibidoForCita(estado.cobros, cita.id);
      const pagoSaldo = obtenerPendienteMonto(cita, estado.cobros);
      return {
        appointment: cita,
        personName: persona ? persona.nombre : "Cliente",
        serviceSummary: servicioResumen,
        paymentReceived: pagoRecibido,
        paymentBalance: pagoSaldo,
        dayLabel: formatearDiaHeading(cita.fecha, hoyISO)
      };
    });

  const filtradoCitas = mappedCitas.filter((elemento) => {
    const st = elemento.appointment.estado;
    if (estadoFiltrar === "pendientes") return st === "programada" || st === "confirmada";
    if (estadoFiltrar === "realizadas") return st === "realizada";
    if (estadoFiltrar === "por_cobrar") return st === "realizada" && elemento.paymentBalance > 0;
    return true;
  });

  return {
    tab: pestana,
    counts,
    appointments: filtradoCitas,
    totalInRange: mappedCitas.length,
    statusFilter: estadoFiltrar,
    statusFilters: ESTADO_FILTRAR_OPCIONES.map((opt) => ({ ...opt, active: opt.id === estadoFiltrar })),
    periodOptions: PERIODO_OPCIONES,
    periodCustomization: representarPersonalizacionPeriodo(periodoConfiguracion),
    viewMode: activoModo,
    periodLabel: seleccionadoPeriodoOpcion?.label || "",
    periodConfig: periodoConfiguracion,
    range: rango,
    showTodayButton: hoyISO < rango.start || hoyISO > rango.end,
    formatDateShort: formatearFechaCorto,
    formatCOP: formatearCOP
  };
}

__exports.crearAgendaModelo = crearAgendaModelo;
},
"src/views/period-navigation.js"(__require, __exports) {
const { representarPlantilla } = __require("src/core/templates.js");
function representarNavegacionPeriodo(rango, configuracion = {}, mostrarHoyBoton = false, ariaLabel = "Navegación del período") {
  return representarPlantilla("periodNavigation", {
    ariaLabel,
    label: rango.label,
    showTodayButton: mostrarHoyBoton
  });
}

__exports.representarNavegacionPeriodo = representarNavegacionPeriodo;
},
"src/views/agenda.js"(__require, __exports) {
const { representarPlantilla } = __require("src/core/templates.js");
const { representarNavegacionPeriodo } = __require("src/views/period-navigation.js");
function mapearCitaRow(modelo, { appointment: cita, personName: personaNombre, serviceSummary: servicioResumen, paymentReceived: pagoRecibido, paymentBalance: pagoSaldo }) {
  const estado = cita.estado;
  const estadoInsigniaClass =
    estado === "realizada"
      ? "badge-green"
      : estado === "confirmada"
        ? "badge-teal"
        : estado === "programada"
          ? "badge-indigo"
          : "badge-slate";
  const esDimmed = estado === "cancelada" || estado === "no_asistio";
  const tienePago = pagoRecibido > 0;
  return {
    id: cita.id,
    fecha: cita.fecha,
    start: cita.inicio,
    dateLabel:
      modelo.viewMode === "1d"
        ? cita.fin
        : modelo.formatDateShort(cita.fecha).slice(0, 6),
    personName: personaNombre,
    serviceSummary: servicioResumen,
    place: cita.lugar,
    value: modelo.formatCOP(cita.valor),
    hasPayment: tienePago,
    paymentBadgeClass: pagoSaldo > 0 ? "badge-teal" : "badge-green",
    paymentStatus: pagoSaldo > 0 ? `Abono ${modelo.formatCOP(pagoRecibido)}` : "Cobrada",
    badgeClass: estadoInsigniaClass,
    status: estado.replace("_", " "),
    dimmed: esDimmed,
    canComplete: estado === "programada" || estado === "confirmada",
    canCollect: estado === "realizada" && pagoSaldo > 0,
    balanceFormatted: modelo.formatCOP(pagoSaldo)
  };
}

function representarAgendaVista(modelo) {
  const tabs = [
    { id: "citas", label: "Citas", count: modelo.counts.citas },
    { id: "personas", label: "Personas", count: modelo.counts.personas },
    { id: "servicios", label: "Servicios", count: modelo.counts.servicios }
  ].map((pestana) => ({ ...pestana, active: modelo.tab === pestana.id }));

  const citas = modelo.appointments || [];
  const fechaGrupoMapear = new Map();
  citas.forEach((elemento) => {
    const clave = elemento.appointment.fecha;
    if (!fechaGrupoMapear.has(clave)) {
      fechaGrupoMapear.set(clave, {
        date: clave,
        dayLabel: elemento.dayLabel || modelo.formatDateShort?.(clave) || clave,
        items: []
      });
    }
    fechaGrupoMapear.get(clave).items.push(mapearCitaRow(modelo, elemento));
  });

  const fechaGroups = [...fechaGrupoMapear.values()].map((grupo) => ({
    ...grupo,
    countLabel: `${grupo.items.length} ${grupo.items.length === 1 ? "cita" : "citas"}`
  }));

  const vista = {
    tabs,
    showServices: modelo.tab === "servicios",
    showPeople: modelo.tab === "personas",
    showAppointments: modelo.tab === "citas",
    serviceCount: modelo.services?.length || 0,
    peopleCount: modelo.counts.personas,
    services: (modelo.services || []).map((servicio) => ({
      id: servicio.id,
      nombre: servicio.nombre,
      duracion: servicio.duracionMin,
      lugar: servicio.lugar,
      valor: modelo.formatCOP(servicio.valor),
      hasSurcharge: Boolean(servicio.recargoDomicilio),
      surcharge: modelo.formatCOP(servicio.recargoDomicilio)
    })),
    search: modelo.search || "",
    people: (modelo.people || []).map(({ person: persona, appointmentCount: citaCantidad, serviceSummary: servicioResumen }) => ({
      id: persona.id,
      initials: persona.iniciales,
      name: persona.nombre,
      contact: [persona.telefono, persona.direccion].filter(Boolean).join(" · ") || "Sin datos de contacto",
      serviceSummary: servicioResumen,
      appointmentCount: citaCantidad,
      appointmentCountLabel: `${citaCantidad} ${citaCantidad === 1 ? "cita" : "citas"}`,
      inactive: !persona.activo
    })),
    hasPeople: Boolean(modelo.people?.length),
    hasPeopleRecords: modelo.counts.personas > 0,
    periodOptions: (modelo.periodOptions || []).map((opcion) => ({
      ...opcion,
      active: modelo.viewMode === opcion.id
    })),
    periodCustomization: modelo.periodCustomization || "",
    statusFilters: modelo.statusFilters || [],
    hasStatusFilters: Boolean(modelo.statusFilters?.length),
    periodLabel: modelo.periodLabel || "",
    filteredCountLabel: `${citas.length} ${citas.length === 1 ? "cita" : "citas"}`,
    rangeLabel: modelo.range?.label || "",
    periodNavigation: modelo.range
      ? representarNavegacionPeriodo(
          modelo.range,
          modelo.periodConfig,
          Boolean(modelo.showTodayButton),
          "Navegación del período de citas"
        )
      : "",
    hasAppointments: citas.length > 0,
    hasAnyInRange: (modelo.totalInRange ?? citas.length) > 0,
    showGroupHeaders: modelo.viewMode !== "1d",
    dateGroups: fechaGroups
  };

  return representarPlantilla("agenda", vista);
}

__exports.representarAgendaVista = representarAgendaVista;
},
"src/controllers/agenda.js"(__require, __exports) {
const { AGENDA_TABS } = __require("src/config/constants.js");
const { vincularCarousels, vincularTecladoActivation } = __require("src/core/dom.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { markCitaCompletado } = __require("src/domain/appointments.js");
const { crearAgendaModelo } = __require("src/presenters/agenda.js");
const { mostrarToast } = __require("src/ui/toast.js");
const { representarAgendaVista } = __require("src/views/agenda.js");
const { moverPeriodoConfigurado, seleccionarOpcionPeriodo, vincularConfiguracionPeriodo } = __require("src/core/period-config.js");
function crearAgendaControlador({ store: almacen = obtenerAlmacen(), modals, onRender: alRepresentar }) {
  let agendaPestana = "citas";
  let personaBuscar = "";
  let estadoFiltrar = "todas";

  function establecerAgendaPestana(pestana) {
    agendaPestana = AGENDA_TABS.includes(pestana) ? pestana : "citas";
  }

  function obtenerEncabezadoMeta() {
    const subtitles = {
      citas: "Agenda · Gestión de citas",
      personas: "Agenda · Personas y clientes",
      servicios: "Agenda · Servicios y tarifas"
    };
    return {
      title: "Agenda",
      subtitle: subtitles[agendaPestana] || subtitles.citas,
      canGoBack: false
    };
  }

  function representar(container, estado) {
    const selector = estado.config.selectorGlobal;
    const vistaModo = selector.opcion || "7d";
    const seleccionadoFecha = selector.fechaReferencia || estado.meta.hoyISO;
    const modelo = crearAgendaModelo(estado, {
      tab: agendaPestana,
      viewMode: vistaModo,
      selectedDate: seleccionadoFecha,
      personSearch: personaBuscar,
      estadoFiltrar
    });

    container.innerHTML = representarAgendaVista(modelo);

    container.querySelectorAll("[data-ag-tab]").forEach((boton) => {
      boton.addEventListener("click", () => {
        establecerAgendaPestana(boton.getAttribute("data-ag-tab"));
        alRepresentar();
      });
    });

    if (agendaPestana === "servicios") {
      container.querySelector("#btnAddServicio")?.addEventListener("click", () => {
        modals.openServicioModal(null);
      });
      container.querySelectorAll("[data-edit-srv]").forEach((boton) => {
        boton.addEventListener("click", () => modals.openServicioModal(boton.getAttribute("data-edit-srv")));
      });
      return;
    }

    if (agendaPestana === "personas") {
      container.querySelector("#agPacSearch")?.addEventListener("input", (evento) => {
        const desplazarTop = container.scrollTop;
        personaBuscar = evento.target.value;
        representar(container, estado);
        container.scrollTop = desplazarTop;
        const entrada = container.querySelector("#agPacSearch");
        if (entrada) {
          entrada.focus();
          entrada.setSelectionRange(personaBuscar.length, personaBuscar.length);
        }
      });

      container.querySelector("#btnNewPersona")?.addEventListener("click", () => {
        modals.openPersonaModal(null);
      });
      container.querySelectorAll("[data-edit-persona]").forEach((elemento) => {
        elemento.addEventListener("click", () =>
          modals.openPersonaModal(elemento.getAttribute("data-edit-persona"))
        );
      });
      container.querySelectorAll("[data-del-persona]").forEach((boton) => {
        boton.addEventListener("click", () =>
          modals.openConfirmDeletePersonaModal(boton.getAttribute("data-del-persona"))
        );
      });
      return;
    }

    container.querySelectorAll("[data-agenda-view]").forEach((boton) => {
      boton.addEventListener("click", () => {
        seleccionarOpcionPeriodo(selector, boton.getAttribute("data-agenda-view"));
        almacen.saveState({ notify: false });
        representar(container, estado);
      });
    });

    container.querySelectorAll("[data-agenda-status-filter]").forEach((boton) => {
      boton.addEventListener("click", () => {
        estadoFiltrar = boton.getAttribute("data-agenda-status-filter");
        representar(container, estado);
      });
    });
    container.querySelectorAll("[data-period-step]").forEach((boton) => {
      boton.addEventListener("click", () => {
        moverPeriodoConfigurado(
          modelo.periodConfig,
          selector,
          modelo.range,
          boton.getAttribute("data-period-step"),
          estado.meta.hoyISO
        );
        almacen.saveState({ notify: false });
        representar(container, estado);
      });
    });
    vincularConfiguracionPeriodo(container, modelo.periodConfig, {
      guardar: () => almacen.saveState({ notify: false }),
      representar: () => representar(container, estado)
    });
    container.querySelector("#btnNewCitaAgenda")?.addEventListener("click", () => {
      modals.openCitaModal(null, seleccionadoFecha);
    });

    container.querySelectorAll("[data-agenda-complete]").forEach((boton) => {
      boton.addEventListener("click", (evento) => {
        evento.stopPropagation();
        const completado = markCitaCompletado(estado, boton.getAttribute("data-agenda-complete"));
        if (!completado) return;
        const persona = estado.pacientes.find((p) => p.id === completado.appointment.pacienteId);
        almacen.addAudit("Cita realizada", persona?.nombre || "Cliente", completado.previousStatus, "realizada");
        almacen.saveState({ notify: false });
        mostrarToast("Cita marcada como realizada");
        representar(container, estado);
      });
    });

    container.querySelectorAll("[data-agenda-collect]").forEach((boton) => {
      boton.addEventListener("click", (evento) => {
        evento.stopPropagation();
        modals.openIngresoModal(boton.getAttribute("data-agenda-collect"), null);
      });
    });

    vincularTecladoActivation(container, "[data-edit-cita]", (elemento) => {
      modals.openCitaModal(elemento.getAttribute("data-edit-cita"), seleccionadoFecha);
    });
    container.querySelectorAll("button[data-edit-cita]").forEach((boton) => {
      boton.addEventListener("click", () =>
        modals.openCitaModal(boton.getAttribute("data-edit-cita"), seleccionadoFecha)
      );
    });

    vincularCarousels(container);
  }

  return {
    render: representar,
    setAgendaTab: establecerAgendaPestana,
    getHeaderMeta: obtenerEncabezadoMeta
  };
}

__exports.crearAgendaControlador = crearAgendaControlador;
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
"src/core/financial-periods.js"(__require, __exports) {
const { moverPeriodoConfigurado } = __require("src/core/period-config.js");
const { createFinancialPeriodId, resolverPeriodoRango } = __require("src/core/periods.js");
function crearContextoPeriodo(configuracion, rango) {
  const opcion = configuracion.opcion || "1m";
  return {
    id: createFinancialPeriodId(rango.start, rango.end),
    opcion,
    etiqueta: configuracion.modoPeriodo === "rango" ? `Personalizado · ${rango.label}` : rango.label,
    inicio: rango.start,
    fin: rango.end
  };
}

function obtenerContextoPeriodo(estado, contexto = null) {
  if (contexto) return contexto;
  const configuracion = estado.config.selectorGlobal;
  const referencia = configuracion.fechaReferencia || estado.meta.hoyISO;
  return crearContextoPeriodo(configuracion, resolverPeriodoRango(configuracion, referencia));
}

function avanzarPeriodoCerradoSeleccionado(estado) {
  const configuracion = estado.config?.selectorGlobal;
  const periodosCerrados = new Set(
    (estado.periodosFinancieros || [])
      .filter((periodo) => periodo.estado === "cerrado")
      .map((periodo) => periodo.id)
  );
  const periodosVisitados = new Set();
  let avanzo = false;

  while (configuracion && periodosCerrados.size > periodosVisitados.size) {
    const referencia = configuracion.fechaReferencia || estado.meta.hoyISO;
    const rango = resolverPeriodoRango(configuracion, referencia);
    const contexto = crearContextoPeriodo(configuracion, rango);
    if (!periodosCerrados.has(contexto.id) || periodosVisitados.has(contexto.id)) break;
    periodosVisitados.add(contexto.id);
    moverPeriodoConfigurado(configuracion, configuracion, rango, "next", estado.meta.hoyISO);
    avanzo = true;
  }

  return avanzo;
}

function asegurarPeriodoAbierto(estado, contexto) {
  estado.periodosFinancieros ||= [];
  let periodo = estado.periodosFinancieros.find((elemento) => elemento.id === contexto.id);
  if (periodo?.estado === "cerrado") return null;
  if (!periodo) {
    periodo = {
      ...contexto,
      estado: "abierto",
      cerradoEn: null
    };
    estado.periodosFinancieros.push(periodo);
  }
  return periodo;
}

function movimientoPerteneceAlPeriodo(movimiento, contexto, fecha) {
  if (movimiento.periodoId) return movimiento.periodoId === contexto.id;
  return Boolean(fecha && fecha >= contexto.inicio && fecha <= contexto.fin);
}

__exports.crearContextoPeriodo = crearContextoPeriodo;
__exports.obtenerContextoPeriodo = obtenerContextoPeriodo;
__exports.avanzarPeriodoCerradoSeleccionado = avanzarPeriodoCerradoSeleccionado;
__exports.asegurarPeriodoAbierto = asegurarPeriodoAbierto;
__exports.movimientoPerteneceAlPeriodo = movimientoPerteneceAlPeriodo;
},
"src/domain/validation.js"(__require, __exports) {
function esNombrePersonaValido(valor) {
  return (
    typeof valor === "string" &&
    /\p{L}/u.test(valor) &&
    !/\p{N}/u.test(valor)
  );
}

function esTelefonoValido(valor) {
  if (typeof valor !== "string") return false;
  if (valor.trim() === "" || valor === "Sin registrar") return true;
  const digitos = valor.replace(/[ ().+-]/g, "");
  return (
    /^\+?[0-9 ().-]+$/.test(valor) &&
    !valor.slice(1).includes("+") &&
    digitos.length >= 7 &&
    digitos.length <= 15
  );
}

function leerEnteroSeguro(valor) {
  if (typeof valor !== "string" || valor.trim() === "") return null;
  const numero = Number(valor);
  return Number.isSafeInteger(numero) ? numero : null;
}

function leerNumeroFinito(valor) {
  if (typeof valor !== "string" || valor.trim() === "") return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

__exports.esNombrePersonaValido = esNombrePersonaValido;
__exports.esTelefonoValido = esTelefonoValido;
__exports.leerEnteroSeguro = leerEnteroSeguro;
__exports.leerNumeroFinito = leerNumeroFinito;
},
"src/controllers/modals/appointment-save.js"(__require, __exports) {
const { agregarDiasISO, formatearFechaCorto } = __require("src/core/periods.js");
const { asegurarPeriodoAbierto, obtenerContextoPeriodo } = __require("src/core/financial-periods.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { obtenerCitaConflicts, obtenerCitaDuracion, obtenerCitaIntervalo, obtenerCitaServicioIds, obtenerFinHora, obtenerRecurrenteCitaDates, MAX_RECURRENTE_CITAS, conciliarCitaSeries } = __require("src/domain/appointments.js");
const { esValidoISOFecha } = __require("src/domain/dates.js");
const { leerEnteroSeguro } = __require("src/domain/validation.js");
const { confirmarDialog } = __require("src/ui/modal.js");
const { mostrarToast } = __require("src/ui/toast.js");
const DIA_MS = 24 * 60 * 60 * 1000;

function diasEntre(inicio, fin) {
  return Math.round((Date.parse(`${fin}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / DIA_MS);
}

function shiftDiaSemana(diaSemana, diaDesplazamiento) {
  return ((diaSemana + (diaDesplazamiento % 7)) % 7 + 7) % 7;
}

function actualizarSeriesForUnicoEdit(estado, seriesIdentificador) {
  conciliarCitaSeries(estado);
  const series = estado.seriesCitas?.find((elemento) => elemento.id === seriesIdentificador);
  if (!series) return;
  const members = estado.citas
    .filter((cita) => cita.serieId === seriesIdentificador)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (series.fin.tipo === "cantidad") series.fin.cantidad = members.length;
  series.fechaInicio = members[0].fecha;
}

async function guardarCita({
  sheet: panel,
  state: estado,
  existing: existente,
  close: cerrar,
  getSelectedServiceIds: obtenerSeleccionadoServicioIds,
  isPaid: esPagado,
  selectedPaymentMethod: seleccionadoPagoMetodo,
  serviceSelectionTouched: servicioSeleccionTouched,
  appointmentValueTouched: citaValorTouched,
  store: almacen = obtenerAlmacen(),
  toast = mostrarToast,
  confirm: confirmar = confirmarDialog,
  onRender: alRepresentar = () => {}
}) {
  const pacienteIdentificador = panel.querySelector("#citPac").value;
  const checkedServicioIds = obtenerSeleccionadoServicioIds();
  const existenteServicioIds = existente ? obtenerCitaServicioIds(existente) : [];
  const conservarExistenteSeleccion = Boolean(
    existente && pacienteIdentificador === existente.pacienteId && !servicioSeleccionTouched
  );
  const servicioIds = conservarExistenteSeleccion ? existenteServicioIds : checkedServicioIds;
  const paciente = estado.pacientes.find((elemento) => elemento.id === pacienteIdentificador);
  const seleccionadoServicios = estado.servicios.filter((servicio) => servicioIds.includes(servicio.id));
  const fecha = panel.querySelector("#citFecha").value;
  const inicio = panel.querySelector("#citInicio").value;
  const valor =
    conservarExistenteSeleccion && !citaValorTouched
      ? Number(existente.valor)
      : leerEnteroSeguro(panel.querySelector("#citValor").value);
  const lugar = panel.querySelector("#citLugar").value.trim() || "Domicilio";
  const note = panel.querySelector("#citNota").value.trim();
  const pagadoMonto = leerEnteroSeguro(panel.querySelector("#citMontoPagado")?.value ?? "");
  const duracion = obtenerCitaDuracion(estado.servicios, servicioIds);
  const allServiciosDisponible = seleccionadoServicios.length === servicioIds.length;
  const anteriorIntervalo = conservarExistenteSeleccion
    ? obtenerCitaIntervalo(existente, estado.servicios)
    : null;
  const anteriorDuracion = anteriorIntervalo ? anteriorIntervalo.end - anteriorIntervalo.start : 0;
  const fin = conservarExistenteSeleccion
    ? obtenerFinHora(inicio, anteriorDuracion)
    : obtenerFinHora(inicio, duracion);

  if (!paciente) {
    toast("Selecciona o agrega un paciente antes de agendar");
    return;
  }

  const asignadoServicioIds = new Set(paciente.servicioIds || []);
  const historicoServicioIds = new Set(
    existente && pacienteIdentificador === existente.pacienteId ? obtenerCitaServicioIds(existente) : []
  );
  if (servicioIds.some((servicioIdentificador) => !asignadoServicioIds.has(servicioIdentificador) && !historicoServicioIds.has(servicioIdentificador))) {
    toast("El paciente no tiene asignado uno de los servicios seleccionados");
    return;
  }
  if (!servicioIds.length || (!allServiciosDisponible && !conservarExistenteSeleccion)) {
    toast(
      estado.servicios.length
        ? "Selecciona uno o más servicios válidos para esta persona"
        : "Crea un servicio en Agenda → Servicios antes de agendar la cita"
    );
    return;
  }
  if (!esValidoISOFecha(fecha) || !fin) {
    toast("Revisa la fecha, la hora y la duración de los servicios");
    return;
  }
  if (!Number.isSafeInteger(valor) || valor <= 0) {
    toast("El valor de la cita debe ser mayor a $0");
    return;
  }

  if (existente) {
    const estadoCita = panel.querySelector("#citEstado").value;
    const originalFecha = existente.fecha;
    const series = existente.serieId
      ? estado.seriesCitas?.find((elemento) => elemento.id === existente.serieId)
      : null;
    const originalSeries = series
      ? { ...series, diasSemana: [...series.diasSemana], fin: { ...series.fin } }
      : null;
    const editAlcance = series ? panel.querySelector("#citEditScope")?.value || "one" : "one";
    const seriesCitas = series
      ? estado.citas.filter((cita) => cita.serieId === series.id)
      : [];
    const destinoCitas =
      editAlcance === "all"
        ? [...seriesCitas].sort((a, b) => a.fecha.localeCompare(b.fecha))
        : editAlcance === "future"
          ? seriesCitas
                .filter((cita) => cita.fecha >= originalFecha)
              .sort((a, b) => a.fecha.localeCompare(b.fecha))
          : [existente];
    const destinoIds = new Set(destinoCitas.map((cita) => cita.id));
    const diaDesplazamiento = diasEntre(originalFecha, fecha);
    const updates = destinoCitas.map((cita) => ({
      appointment: cita,
      next: {
        pacienteId: pacienteIdentificador,
        servicioIds: servicioIds,
        fecha: agregarDiasISO(cita.fecha, diaDesplazamiento),
        inicio: inicio,
        fin: fin,
        valor: valor,
        lugar: lugar,
        nota: note,
        estado: estadoCita
      }
    }));
    let citasAComprobar = estado.citas.filter((cita) => !destinoIds.has(cita.id));
    let tieneConflicto = false;
    for (const { appointment: cita, next: siguiente } of updates) {
      if (
        obtenerCitaConflicts(
          citasAComprobar,
          siguiente,
          estado.servicios,
          cita.id
        ).length
      ) {
        tieneConflicto = true;
        break;
      }
      citasAComprobar = [...citasAComprobar, { ...cita, ...siguiente }];
    }
    if (tieneConflicto) {
      toast("Ese horario se cruza con otra cita; revisa la agenda");
      return;
    }

    if (series && editAlcance !== "one" && updates.length > 1) {
      const aceptado = await confirmar({
        title: "Actualizar citas de la serie",
        message: `Se cambiarán ${updates.length} citas. Los pagos registrados se conservarán. ¿Quieres continuar?`,
        confirmLabel: `Actualizar ${updates.length} citas`
      });
      if (!aceptado) return;
    }

    const anterior = `${existente.fecha} ${existente.inicio} (${existente.estado})`;
    updates.forEach(({ appointment: cita, next: siguiente }) => {
      Object.assign(cita, siguiente);
      delete cita.servicioId;
    });

    if (series && editAlcance === "one") {
      delete existente.serieId;
      actualizarSeriesForUnicoEdit(estado, series.id);
    } else if (series && editAlcance === "all" && diaDesplazamiento !== 0) {
      series.fechaInicio = agregarDiasISO(series.fechaInicio, diaDesplazamiento);
      series.diasSemana = series.diasSemana.map((dia) => shiftDiaSemana(dia, diaDesplazamiento));
      if (series.fin.tipo === "fecha") {
        series.fin.fecha = agregarDiasISO(series.fin.fecha, diaDesplazamiento);
      }
    } else if (series && editAlcance === "future") {
      const anteriorCitas = seriesCitas.filter(
        (cita) => cita.fecha < originalFecha
      );
      if (anteriorCitas.length >= 2) {
        anteriorCitas.sort((a, b) => a.fecha.localeCompare(b.fecha));
        series.fechaInicio = anteriorCitas[0].fecha;
        if (series.fin.tipo === "cantidad") series.fin.cantidad = anteriorCitas.length;
        else series.fin.fecha = anteriorCitas[anteriorCitas.length - 1].fecha;
      } else {
        anteriorCitas.forEach((cita) => delete cita.serieId);
        estado.seriesCitas = estado.seriesCitas.filter((elemento) => elemento.id !== series.id);
      }

      if (updates.length >= 2) {
        const siguienteSeries = {
          ...originalSeries,
          id: almacen.genId("serie_cita"),
          fechaInicio: updates[0].next.fecha,
          diasSemana: originalSeries.diasSemana.map((dia) => shiftDiaSemana(dia, diaDesplazamiento)),
          fin: { ...originalSeries.fin }
        };
        if (siguienteSeries.fin.tipo === "cantidad") siguienteSeries.fin.cantidad = updates.length;
        else siguienteSeries.fin.fecha = agregarDiasISO(originalSeries.fin.fecha, diaDesplazamiento);
        updates.forEach(({ appointment: cita }) => {
          cita.serieId = siguienteSeries.id;
        });
        estado.seriesCitas.push(siguienteSeries);
      } else {
        updates.forEach(({ appointment: cita }) => delete cita.serieId);
      }
      conciliarCitaSeries(estado);
    }

    almacen.addAudit(
      series && editAlcance !== "one" ? "Serie de citas editada" : "Cita editada",
      paciente.nombre,
      anterior,
      `${fecha} ${inicio} (${estadoCita})`
    );
    almacen.saveState();
    cerrar();
    toast(
      updates.length > 1
        ? `Se actualizaron ${updates.length} citas; los pagos registrados no cambiaron`
        : "Cita actualizada; los pagos registrados no cambiaron"
    );
    alRepresentar();
    return;
  }

  const repeat = Boolean(panel.querySelector("#citRepetir")?.checked);
  const finModo = panel.querySelector('input[name="citRecEnd"]:checked')?.value || "count";
  const intervaloWeeks = Number(panel.querySelector("#citRecInterval")?.value || 1);
  const diasSemana = [...(panel.querySelectorAll?.("[data-cit-weekday]:checked") || [])].map((entrada) =>
    Number(entrada.value)
  );
  const solicitadoFinFecha = panel.querySelector("#citRecEndDate")?.value;
  const dates = repeat
    ? obtenerRecurrenteCitaDates({
        startDate: fecha,
        intervalWeeks: intervaloWeeks,
        weekdays: diasSemana,
        endMode: finModo,
        count: Number(panel.querySelector("#citRecCount")?.value),
        endDate: solicitadoFinFecha
      })
    : [fecha];
  if (repeat && !dates) {
    toast(`Revisa la frecuencia y el final de la serie. Puedes agendar entre 2 y ${MAX_RECURRENTE_CITAS} citas.`);
    return;
  }
  if (!dates?.length) {
    toast("No se pudieron generar las fechas de las citas");
    return;
  }

  const conflicts = dates.flatMap((citaFecha) =>
    obtenerCitaConflicts(
      estado.citas,
      { fecha: citaFecha, inicio: inicio, servicioIds: servicioIds },
      estado.servicios
    ).map((conflictingCita) => ({ fecha: citaFecha, appointment: conflictingCita }))
  );

  if (conflicts.length) {
    const conflictoCuadro = panel.querySelector("#citConflictBox");
    const sampleDates = [...new Set(conflicts.slice(0, 3).map((conflicto) => formatearFechaCorto(conflicto.fecha)))].join(
      ", "
    );
    conflictoCuadro.textContent = `La duración del servicio se cruza con otra cita en ${sampleDates}${
      conflicts.length > 3 ? ` y ${conflicts.length - 3} cruces más` : ""
    }.`;
    conflictoCuadro.classList.remove("hidden");
    return;
  }

  const pagoFecha = esPagado ? panel.querySelector("#citFechaCobro").value : null;
  if (esPagado && (!esValidoISOFecha(pagoFecha) || pagadoMonto === null || pagadoMonto <= 0)) {
    toast("Indica una fecha real y un monto válido para el cobro");
    return;
  }

  if (dates.length > 31) {
    const aceptado = await confirmar({
      title: "Confirmar serie de citas",
      message: `Se crearán ${dates.length} citas a la misma hora. ¿Deseas continuar?`,
      confirmLabel: `Crear ${dates.length} citas`
    });
    if (!aceptado) return;
  }

  let periodoIdPago = null;
  if (esPagado) {
    const contextoPeriodo = obtenerContextoPeriodo(estado);
    const periodo = asegurarPeriodoAbierto(estado, contextoPeriodo);
    if (!periodo) {
      toast("El período seleccionado está cerrado. Elige un período abierto para registrar el cobro.");
      return;
    }
    periodoIdPago = periodo.id;
  }

  const citaIdentificador = almacen.genId("cit");
  let seriesIdentificador = null;
  if (repeat) {
    seriesIdentificador = almacen.genId("serie_cita");
    estado.seriesCitas ||= [];
    estado.seriesCitas.push({
      id: seriesIdentificador,
      fechaInicio: fecha,
      frecuenciaSemanas: intervaloWeeks,
      diasSemana: diasSemana,
      fin:
        finModo === "count"
          ? { tipo: "cantidad", cantidad: dates.length }
          : { tipo: "fecha", fecha: solicitadoFinFecha }
    });
  }
  dates.forEach((citaFecha, indice) => {
    const cita = {
      id: `${citaIdentificador}_${indice + 1}`,
      ...(seriesIdentificador ? { serieId: seriesIdentificador } : {}),
      pacienteId: pacienteIdentificador,
      servicioIds: servicioIds,
      fecha: citaFecha,
      inicio: inicio,
      fin: fin,
      lugar: lugar,
      valor: valor,
      estado: "programada",
      nota: note
    };
    estado.citas.push(cita);

    if (indice === 0 && esPagado) {
      estado.cobros.push({
        id: almacen.genId("cob"),
        citaId: cita.id,
        ...(periodoIdPago ? { periodoId: periodoIdPago } : {}),
        fecha: pagoFecha,
        monto: pagadoMonto,
        medio: seleccionadoPagoMetodo,
        pagador: paciente.pagador === "El mismo paciente" ? paciente.nombre : paciente.pagador,
        nota: note || `Cita ${inicio}`,
        esDevolucion: false
      });
    }
  });

  almacen.addAudit(
    "Cita agendada",
    `${paciente.nombre}${dates.length > 1 ? ` (${dates.length} citas)` : ""}`,
    "—",
    `${fecha} ${inicio}${esPagado ? " · Cobrada" : ""}`
  );
  almacen.saveState();
  cerrar();
  toast(
    dates.length > 1
      ? `${dates.length} citas agendadas`
      : esPagado
        ? "Cita agendada e ingreso sumado en Dinero"
        : "Cita agendada y visible en Ingresos por cobrar"
  );
  alRepresentar();
}

__exports.guardarCita = guardarCita;
},
"src/controllers/modals/appointments.js"(__require, __exports) {
const { PAGO_METHODS } = __require("src/config/constants.js");
const { descargarICS } = __require("src/core/dom.js");
const { formatearCOP } = __require("src/core/formatters.js");
const { agregarDiasISO, formatearFechaCorto } = __require("src/core/periods.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { representarPlantilla } = __require("src/core/templates.js");
const { obtenerCitaConflicts, obtenerCitaDuracion, obtenerCitaIntervalo, obtenerCitaPrecio, obtenerCitaServicioIds, obtenerFinHora, obtenerServicioPrecio, obtenerRecurrenteCitaDates, MAX_RECURRENTE_CITAS, conciliarCitaSeries } = __require("src/domain/appointments.js");
const { obtenerMontoRecibidoForCita, obtenerPendienteMonto } = __require("src/domain/payments.js");
const { abrirPanel } = __require("src/ui/modal.js");
const { mostrarToast } = __require("src/ui/toast.js");
const { guardarCita } = __require("src/controllers/modals/appointment-save.js");
const CITA_STATUSES = [
  { value: "programada", label: "Programada" },
  { value: "confirmada", label: "Confirmada" },
  { value: "realizada", label: "Realizada" },
  { value: "cancelada", label: "Cancelada" },
  { value: "no_asistio", label: "No asistió" }
];

const diasSemana = [
  { value: 1, label: "Lun" },
  { value: 2, label: "Mar" },
  { value: 3, label: "Mié" },
  { value: 4, label: "Jue" },
  { value: 5, label: "Vie" },
  { value: 6, label: "Sáb" },
  { value: 0, label: "Dom" }
];

function diaSemanaForFecha(fecha) {
  return new Date(`${fecha}T00:00:00Z`).getUTCDay();
}

function construirServicioOpcionesDatos(servicios, persona, seleccionadoServicioIds) {
  const seleccionadoIds = new Set(seleccionadoServicioIds);
  const permitidoIds = new Set([...(persona?.servicioIds || []), ...seleccionadoServicioIds]);
  const items = servicios
    .filter((servicio) => permitidoIds.has(servicio.id))
    .map((servicio) => ({
      id: servicio.id,
      checked: seleccionadoIds.has(servicio.id),
      name: servicio.nombre,
      priceFormatted: formatearCOP(obtenerServicioPrecio(servicio)),
      duration: servicio.duracionMin
    }));

  return {
    hasServices: items.length > 0,
    hasServiceCatalog: servicios.length > 0,
    services: items
  };
}

function abrirCitaModal(citaIdentificador, predeterminadoFecha, {
  onRender: alRepresentar = () => {},
  onCreatePerson: alCrearPersona = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const existente = citaIdentificador ? estado.citas.find((c) => c.id === citaIdentificador) : null;
  const existenteSeries = existente?.serieId
    ? estado.seriesCitas?.find((series) => series.id === existente.serieId)
    : null;
  const seriesCitaCantidad = existenteSeries
    ? estado.citas.filter((cita) => cita.serieId === existenteSeries.id).length
    : 0;
  const pac = existente ? estado.pacientes.find((p) => p.id === existente.pacienteId) : null;
  const fechaInicializar = existente ? existente.fecha : predeterminadoFecha || estado.meta.hoyISO;
  const activos = estado.pacientes.filter((p) => p.activo || (existente && p.id === existente.pacienteId));

  const pagosRecibidos = existente ? obtenerMontoRecibidoForCita(estado.cobros, existente.id) : 0;
  const saldoPendiente = existente ? obtenerPendienteMonto(existente, estado.cobros) : 0;
  const inicialServicioIds = existente
    ? obtenerCitaServicioIds(existente)
    : [activos[0]?.servicioIds?.[0]].filter(Boolean);
  const valorInicializar = existente ? existente.valor : obtenerCitaPrecio(estado.servicios, inicialServicioIds);
  const medioInicializar = PAGO_METHODS[0];
  const servicioOpciones = construirServicioOpcionesDatos(estado.servicios, pac || activos[0], inicialServicioIds);

  let confirmarDel = false;

  const html = representarPlantilla("modal-appointment", {
    title: existente ? "Editar cita" : "Nueva cita",
    hasPatients: activos.length > 0,
    patients: activos.map((p) => ({
      id: p.id,
      name: p.nombre,
      selected: (existente ? existente.pacienteId : activos[0]?.id) === p.id
    })),
    hasServices: servicioOpciones.hasServices,
    hasServiceCatalog: servicioOpciones.hasServiceCatalog,
    services: servicioOpciones.services,
    defaultDate: fechaInicializar,
    defaultRecurrenceEnd: agregarDiasISO(fechaInicializar, 28),
    weekdays: diasSemana.map((dia) => ({
      ...dia,
      selected: dia.value === diaSemanaForFecha(fechaInicializar)
    })),
    maxSeriesAppointments: MAX_RECURRENTE_CITAS,
    defaultStart: existente ? existente.inicio : "16:00",
    defaultValue: valorInicializar,
    valueHelp: existente
      ? "Se conserva el valor guardado. Cambiar los servicios recalcula el total."
      : "Se calcula con los servicios seleccionados; puedes ajustarlo para esta cita.",
    isEdit: Boolean(existente),
    hasSeries: Boolean(existenteSeries && seriesCitaCantidad > 1),
    seriesAppointmentCount: seriesCitaCantidad,
    statuses: CITA_STATUSES.map((st) => ({
      ...st,
      selected: existente?.estado === st.value
    })),
    paymentsReceivedFormatted: formatearCOP(Math.max(0, pagosRecibidos)),
    paymentBalanceFormatted: formatearCOP(saldoPendiente),
    paymentDateDefault: estado.meta.hoyISO,
    methods: PAGO_METHODS.map((nombre) => ({ name: nombre, selected: nombre === medioInicializar })),
    defaultPaymentAmount: valorInicializar,
    defaultPlace: existente ? existente.lugar : activos[0]?.direccion || "Domicilio",
    defaultNote: existente ? existente.nota || "" : "",
    submitLabel: existente ? "Guardar cambios" : "Agendar cita"
  });

  abrirPanel(html, (panel, cerrar) => {
    let esCobrada = false;
    let seleccionadoMedio = medioInicializar;
    let montoPagadoTouched = false;
    let servicioSeleccionTouched = false;
    let citaValorTouched = false;

    const establecerCobradaInterfaz = (flag) => {
      esCobrada = flag;
      panel.querySelectorAll("[data-cit-pago]").forEach((btn) => {
        btn.classList.toggle("selected", btn.getAttribute("data-cit-pago") === (flag ? "cobrada" : "pendiente"));
      });
      const adicional = panel.querySelector("#citPagoExtra");
      if (adicional) adicional.classList.toggle("hidden", !flag);
      if (flag && !montoPagadoTouched) {
        const payEl = panel.querySelector("#citMontoPagado");
        if (payEl) payEl.value = panel.querySelector("#citValor").value;
      }
    };

    const recurrenciaEl = panel.querySelector("#citRepetir");
    const recurrenciaFields = panel.querySelector("#citRecFields");
    const recurrenciaVistaPreviaEl = panel.querySelector("#citRecPreviewText");
    const recurrenciaFechaEl = panel.querySelector("#citFecha");
    const recurrenciaFinFechaEl = panel.querySelector("#citRecEndDate");
    let recurrenciaDiasSemanaTouched = false;

    const actualizarRecurrenciaVistaPrevia = () => {
      if (!recurrenciaVistaPreviaEl || !recurrenciaFechaEl) return;
      const finModo = panel.querySelector('input[name="citRecEnd"]:checked')?.value;
      const dates = obtenerRecurrenteCitaDates({
        startDate: recurrenciaFechaEl.value,
        intervalWeeks: panel.querySelector("#citRecInterval")?.value,
        weekdays: [...panel.querySelectorAll("[data-cit-weekday]:checked")].map((entrada) => entrada.value),
        endMode: finModo,
        count: panel.querySelector("#citRecCount")?.value,
        endDate: recurrenciaFinFechaEl?.value
      });
      if (!dates) {
        recurrenciaVistaPreviaEl.textContent =
          `Revisa los días y la fecha final. La serie debe tener al menos 2 citas y máximo ${MAX_RECURRENTE_CITAS}.`;
        return;
      }
      const mostradoDates = dates.slice(0, 4).map(formatearFechaCorto);
      const moreDates = dates.length > mostradoDates.length ? ` y ${dates.length - mostradoDates.length} más` : "";
      recurrenciaVistaPreviaEl.textContent =
        `${dates.length} citas: ${mostradoDates.join(", ")}${moreDates}. ` +
        `La última será el ${formatearFechaCorto(dates[dates.length - 1])}.`;
    };

    const actualizarRecurrenciaFields = () => {
      const esRepeating = Boolean(recurrenciaEl?.checked);
      recurrenciaFields?.classList.toggle("hidden", !esRepeating);
      const finModo = panel.querySelector('input[name="citRecEnd"]:checked')?.value;
      const cantidadEntrada = panel.querySelector("#citRecCount");
      const finFechaEntrada = panel.querySelector("#citRecEndDate");
      if (cantidadEntrada) cantidadEntrada.disabled = finModo !== "count";
      if (finFechaEntrada) finFechaEntrada.disabled = finModo !== "date";
      if (esRepeating) actualizarRecurrenciaVistaPrevia();
    };

    recurrenciaEl?.addEventListener("change", actualizarRecurrenciaFields);
    recurrenciaFields?.addEventListener("input", actualizarRecurrenciaVistaPrevia);
    recurrenciaFields?.addEventListener("change", (evento) => {
      if (evento.target.matches("[data-cit-weekday]")) recurrenciaDiasSemanaTouched = true;
      actualizarRecurrenciaFields();
    });

    panel.querySelectorAll("[data-cit-pago]").forEach((btn) => {
      btn.addEventListener("click", () => {
        establecerCobradaInterfaz(btn.getAttribute("data-cit-pago") === "cobrada");
      });
    });

    panel.querySelectorAll("[data-cit-medio]").forEach((btn) => {
      btn.addEventListener("click", () => {
        panel.querySelectorAll("[data-cit-medio]").forEach((x) => x.classList.remove("selected"));
        btn.classList.add("selected");
        seleccionadoMedio = btn.getAttribute("data-cit-medio");
      });
    });

    panel.querySelector("#citMontoPagado")?.addEventListener("input", () => {
      montoPagadoTouched = true;
    });

    const obtenerSeleccionadoServicioIds = () =>
      [...panel.querySelectorAll("[data-cit-service]:checked")].map((entrada) =>
        entrada.getAttribute("data-cit-service")
      );

    const actualizarServicioResumen = () => {
      const servicioIds = obtenerSeleccionadoServicioIds();
      const duracion = obtenerCitaDuracion(estado.servicios, servicioIds);
      const tieneRemovedHistoricoServicio =
        existente &&
        obtenerCitaServicioIds(existente).some(
          (servicioIdentificador) => !estado.servicios.some((servicio) => servicio.id === servicioIdentificador)
        );
      panel.querySelector("#citDurationSummary").textContent = servicioIds.length
        ? `${servicioIds.length} ${servicioIds.length === 1 ? "servicio" : "servicios"} · ${duracion} minutos`
        : tieneRemovedHistoricoServicio
          ? "Un servicio anterior ya no está en el catálogo; se conserva el valor histórico."
          : "Selecciona uno o más servicios asignados a esta persona.";
    };

    const actualizarCitaQuote = () => {
      const servicioIds = obtenerSeleccionadoServicioIds();
      panel.querySelector("#citValor").value = obtenerCitaPrecio(estado.servicios, servicioIds);
      if (!montoPagadoTouched) {
        const pagoMonto = panel.querySelector("#citMontoPagado");
        if (pagoMonto) pagoMonto.value = panel.querySelector("#citValor").value;
      }
      actualizarServicioResumen();
    };

    const comprobarConflicto = () => {
      const f = panel.querySelector("#citFecha").value;
      const ini = panel.querySelector("#citInicio").value;
      const servicioIds = obtenerSeleccionadoServicioIds();
      const editAlcance = panel.querySelector("#citEditScope")?.value || "one";
      const editedSeriesIds = existente?.serieId
        ? new Set(
            estado.citas
              .filter(
                (cita) =>
                  cita.serieId === existente.serieId &&
                  (editAlcance === "all" || (editAlcance === "future" && cita.fecha >= existente.fecha))
              )
              .map((cita) => cita.id)
          )
        : new Set([existente?.id].filter(Boolean));
      const citasAComprobar = estado.citas.filter((cita) => !editedSeriesIds.has(cita.id));
      const conservarExistenteDuracion = Boolean(
        existente && panel.querySelector("#citPac").value === existente.pacienteId && !servicioSeleccionTouched
      );
      const anteriorIntervalo = conservarExistenteDuracion
        ? obtenerCitaIntervalo(existente, estado.servicios)
        : null;
      const conservadoFin = anteriorIntervalo
        ? obtenerFinHora(ini, anteriorIntervalo.end - anteriorIntervalo.start)
        : undefined;
      const overlap = obtenerCitaConflicts(
        citasAComprobar,
        { fecha: f, inicio: ini, servicioIds: servicioIds, fin: conservadoFin },
        estado.servicios,
        existente?.id
      );
      const cuadro = panel.querySelector("#citConflictBox");
      if (overlap.length) {
        cuadro.textContent = `Ese horario se cruza con otra cita del ${formatearFechaCorto(f)}.`;
        cuadro.classList.remove("hidden");
      } else {
        cuadro.classList.add("hidden");
      }
    };

    const actualizarEditAlcanceAyuda = () => {
      if (!existenteSeries) return;
      const alcance = panel.querySelector("#citEditScope")?.value || "one";
      const afectadoCantidad =
        alcance === "all"
          ? seriesCitaCantidad
          : alcance === "future"
            ? estado.citas.filter(
                (cita) =>
                  cita.serieId === existenteSeries.id && cita.fecha >= existente.fecha
              ).length
            : 1;
      const ayuda = panel.querySelector("#citEditScopeHelp");
      if (ayuda) {
        const etiqueta = afectadoCantidad === 1 ? "cita" : "citas";
        ayuda.textContent = `Se actualizarán ${afectadoCantidad} ${etiqueta}. Los pagos registrados no cambian.`;
      }
    };

    const abrirNuevoPersonaFlow = () => {
      if (alCrearPersona) {
        alCrearPersona(() => abrirCitaModal(citaIdentificador, predeterminadoFecha, { onRender: alRepresentar, onCreatePerson: alCrearPersona }));
      }
    };

    panel.querySelector("#btnInlineNewPersona").addEventListener("click", abrirNuevoPersonaFlow);
    panel.querySelector("#btnModalCreateFirstPerson")?.addEventListener("click", abrirNuevoPersonaFlow);

    const estadoEl = panel.querySelector("#citEstado");
    const pagadoCancelarWarnEl = panel.querySelector("#citPaidCancelWarn");
    const sincronizacionCancelarWarning = () => {
      if (!estadoEl || !pagadoCancelarWarnEl) return;
      const esCancelado = estadoEl.value === "cancelada" || estadoEl.value === "no_asistio";
      pagadoCancelarWarnEl.classList.toggle("hidden", !(esCancelado && pagosRecibidos > 0));
    };
    estadoEl?.addEventListener("change", sincronizacionCancelarWarning);
    sincronizacionCancelarWarning();

    panel.querySelector("#citPac").addEventListener("change", (e) => {
      const p = estado.pacientes.find((x) => x.id === e.target.value);
      if (p) {
        servicioSeleccionTouched = true;
        panel.querySelector("#citLugar").value = p.direccion || "Domicilio";
        const siguienteOpciones = construirServicioOpcionesDatos(estado.servicios, p, p.servicioIds?.slice(0, 1) || []);
        panel.querySelector("#citServices").innerHTML = representarPlantilla("modal-appointment-services", siguienteOpciones);
        actualizarCitaQuote();
        comprobarConflicto();
      }
    });

    panel.querySelector("#citServices").addEventListener("change", (evento) => {
      if (!evento.target.matches("[data-cit-service]")) return;
      servicioSeleccionTouched = true;
      actualizarCitaQuote();
      comprobarConflicto();
    });

    panel.querySelector("#citValor").addEventListener("input", (e) => {
      citaValorTouched = true;
      const pagoMonto = panel.querySelector("#citMontoPagado");
      if (!montoPagadoTouched && pagoMonto) pagoMonto.value = e.target.value;
    });

    panel.querySelector("#citFecha").addEventListener("change", () => {
      if (!recurrenciaDiasSemanaTouched) {
        const seleccionadoDiaSemana = diaSemanaForFecha(recurrenciaFechaEl.value);
        panel.querySelectorAll("[data-cit-weekday]").forEach((entrada) => {
          entrada.checked = Number(entrada.value) === seleccionadoDiaSemana;
        });
      }
      if (recurrenciaFinFechaEl && recurrenciaFinFechaEl.value < recurrenciaFechaEl.value) {
        recurrenciaFinFechaEl.value = agregarDiasISO(recurrenciaFechaEl.value, 28);
      }
      comprobarConflicto();
      actualizarRecurrenciaVistaPrevia();
    });
    panel.querySelector("#citInicio").addEventListener("change", comprobarConflicto);
    panel.querySelector("#citEditScope")?.addEventListener("change", () => {
      actualizarEditAlcanceAyuda();
      comprobarConflicto();
    });
    actualizarRecurrenciaFields();
    actualizarEditAlcanceAyuda();

    actualizarServicioResumen();
    comprobarConflicto();

    panel.querySelector("#btnGuardarCita").addEventListener("click", () =>
      guardarCita({
        sheet: panel,
        state: estado,
        existing: existente,
        close: cerrar,
        getSelectedServiceIds: obtenerSeleccionadoServicioIds,
        isPaid: esCobrada,
        selectedPaymentMethod: seleccionadoMedio,
        serviceSelectionTouched: servicioSeleccionTouched,
        appointmentValueTouched: citaValorTouched,
        store: almacen,
        onRender: alRepresentar
      })
    );

    panel.querySelector("#btnIcsCita")?.addEventListener("click", () => {
      descargarICS(existente, pac);
      mostrarToast("Archivo .ics descargado");
    });

    panel.querySelector("#btnEliminarCita")?.addEventListener("click", (e) => {
      if (!confirmarDel) {
        confirmarDel = true;
        e.target.textContent = "Confirmar eliminación";
        return;
      }
      estado.citas = estado.citas.filter((c) => c.id !== existente.id);
      conciliarCitaSeries(estado);
      almacen.addAudit("Cita eliminada", `${pac ? pac.nombre : ""} ${existente.fecha}`, existente.inicio, "Eliminada");
      almacen.saveState();
      cerrar();
      mostrarToast("Cita eliminada; los movimientos de dinero se conservaron");
      alRepresentar();
    });
  });
}

__exports.abrirCitaModal = abrirCitaModal;
},
"src/controllers/modals/backup.js"(__require, __exports) {
const { descargarBlob } = __require("src/core/dom.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { representarPlantilla } = __require("src/core/templates.js");
const { confirmarDialog, abrirPanel } = __require("src/ui/modal.js");
const { mostrarToast } = __require("src/ui/toast.js");
function abrirRespaldoModal({ onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();

  abrirPanel(representarPlantilla("modal-backup", {}), (panel, cerrar) => {
    panel.querySelector("#btnModalExportJson").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(estado, null, 2)], { type: "application/json" });
      descargarBlob(blob, `fisioclara-respaldo-${estado.meta.hoyISO}.json`);
      cerrar();
      mostrarToast("Respaldo descargado");
    });

    let respaldoARestaurar = null;
    let respaldoLeerIdentificador = 0;
    const archivoEntrada = panel.querySelector("#backupFile");
    const estadoVisual = panel.querySelector("#backupStatus");
    const restaurarBoton = panel.querySelector("#btnModalRestoreJson");

    archivoEntrada.addEventListener("change", () => {
      const actualLeerIdentificador = ++respaldoLeerIdentificador;
      respaldoARestaurar = null;
      restaurarBoton.disabled = true;
      const archivo = archivoEntrada.files?.[0];
      if (!archivo) {
        estadoVisual.textContent = "Aún no has seleccionado un archivo.";
        return;
      }

      const reader = new FileReader();
      reader.addEventListener("load", () => {
        if (actualLeerIdentificador !== respaldoLeerIdentificador) return;
        try {
          const analizado = JSON.parse(String(reader.result || ""));
          respaldoARestaurar = almacen.validateBackup(analizado);
          estadoVisual.textContent = [
            "Respaldo válido:",
            `${respaldoARestaurar.pacientes.length} pacientes`,
            `${respaldoARestaurar.citas.length} citas`,
            `${respaldoARestaurar.cobros.length} cobros`,
            `${respaldoARestaurar.otrosGastos.length} gastos`
          ].join(" · ");
          restaurarBoton.disabled = false;
        } catch (error) {
          estadoVisual.textContent = `No se puede restaurar este archivo: ${error.message}`;
        }
      });
      reader.addEventListener("error", () => {
        if (actualLeerIdentificador !== respaldoLeerIdentificador) return;
        estadoVisual.textContent = `No se pudo leer el archivo: ${reader.error?.message || "error de lectura"}`;
      });
      reader.readAsText(archivo);
    });

    restaurarBoton.addEventListener("click", async () => {
      if (!respaldoARestaurar) return;
      const aceptado = await confirmarDialog({
        title: "Restaurar respaldo",
        message: "Los datos actuales de este dispositivo serán reemplazados por el respaldo seleccionado. ¿Continuar?",
        confirmLabel: "Sí, restaurar",
        danger: true
      });
      if (!aceptado) {
        abrirRespaldoModal({ onRender: alRepresentar });
        return;
      }
      try {
        almacen.restoreBackup(respaldoARestaurar);
      } catch (error) {
        mostrarToast(`No se pudo restaurar el respaldo: ${error.message}`);
        return;
      }
      mostrarToast("Respaldo restaurado");
      alRepresentar();
    });

    panel.querySelector("#btnModalResetData").addEventListener("click", async () => {
      const aceptado = await confirmarDialog({
        title: "Restablecer datos",
        message:
          "Se borrarán todos los datos guardados, incluidas personas, citas, cobros, gastos, categorías y servicios personalizados. Se restaurarán los catálogos iniciales y la regla estándar de diezmo. ¿Continuar?",
        confirmLabel: "Sí, restablecer todo",
        danger: true
      });
      if (!aceptado) {
        abrirRespaldoModal({ onRender: alRepresentar });
        return;
      }
      almacen.resetToCleanState();
      mostrarToast("Datos registrados borrados");
      alRepresentar();
    });
  });
}

__exports.abrirRespaldoModal = abrirRespaldoModal;
},
"src/controllers/modals/categories.js"(__require, __exports) {
const { GASTO_FREQUENCIES, GASTO_TYPES } = __require("src/config/constants.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { representarPlantilla } = __require("src/core/templates.js");
const { abrirPanel } = __require("src/ui/modal.js");
const { mostrarToast } = __require("src/ui/toast.js");
function crearCategoriaModals({
  store: almacen = obtenerAlmacen(),
  sheetOpener: panelOpener = abrirPanel,
  templateRenderer: plantillaRenderer = representarPlantilla,
  toast = mostrarToast,
  onRender: alRepresentar = () => {}
} = {}) {
  function abrirCategoriaGastoEditor(existente) {
    const estado = almacen.getState();

    panelOpener(
      plantillaRenderer("modal-expense-category-editor", {
        title: existente ? "Editar categoría" : "Crear categoría",
        name: existente?.nombre || "",
        frequencies: GASTO_FREQUENCIES.map((etiqueta) => ({
          label: etiqueta,
          selected: etiqueta === (existente?.frecuencia || "Diario")
        })),
        types: GASTO_TYPES.map((etiqueta) => ({
          label: etiqueta,
          selected: etiqueta === (existente?.tipo || "Sin clasificar")
        })),
        submitLabel: existente ? "Actualizar categoría" : "Crear categoría"
      }),
      (panel, cerrar) => {
        panel.querySelector("#btnGuardarCategoriaGasto").addEventListener("click", () => {
          const nombre = panel.querySelector("#nombreCategoriaGasto").value.trim();
          const frecuencia = panel.querySelector("#frecuenciaCategoriaGasto").value;
          const tipo = panel.querySelector("#tipoCategoriaGasto").value;

          if (!nombre) {
            toast("Escribe un nombre para la categoría");
            return;
          }
          if (!GASTO_TYPES.includes(tipo)) {
            toast("Elige si la categoría es de trabajo o personal");
            return;
          }
          const duplicada = estado.categoriasGastos.some(
            (elemento) =>
              elemento.id !== existente?.id &&
              elemento.nombre.trim().toLocaleLowerCase() === nombre.toLocaleLowerCase()
          );
          if (duplicada) {
            toast("Ya existe una categoría con ese nombre");
            return;
          }

          if (existente) {
            const anterior = existente.nombre;
            (estado.otrosGastos || []).forEach((gasto) => {
              if (gasto.categoria === anterior) gasto.categoria = nombre;
            });
            (estado.gastosRecurrentes || []).forEach((gasto) => {
              if (gasto.categoria === anterior) gasto.categoria = nombre;
            });
            existente.nombre = nombre;
            existente.frecuencia = frecuencia;
            existente.tipo = tipo;
            almacen.addAudit("Categoría actualizada", nombre, anterior, `${frecuencia} · ${tipo}`);
          } else {
            estado.categoriasGastos.push({
              id: almacen.genId("cat_gas"),
              nombre,
              frecuencia,
              tipo
            });
            almacen.addAudit("Categoría creada", nombre, "—", `${frecuencia} · ${tipo}`);
          }

          almacen.saveState();
          cerrar();
          alRepresentar();
          toast(existente ? "Categoría actualizada" : "Categoría creada");
          abrirCategoriasGastosModal();
        });
      }
    );
  }

  function abrirCategoriasGastosModal() {
    const estado = almacen.getState();
    estado.categoriasGastos = estado.categoriasGastos || [];
    let confirmarEliminarIdentificador = null;

    const groups = GASTO_FREQUENCIES.map((frecuencia) => {
      const categorias = estado.categoriasGastos.filter((categoria) => categoria.frecuencia === frecuencia);
      if (!categorias.length) return null;

      return {
        frequency: frecuencia,
        count: categorias.length,
        categories: categorias.map((categoria) => {
          const usageCantidad = (estado.otrosGastos || []).filter(
            (gasto) => gasto.categoria === categoria.nombre
          ).length;
          const recurringCantidad = (estado.gastosRecurrentes || []).filter(
            (gasto) => gasto.categoria === categoria.nombre
          ).length;
          return {
            id: categoria.id,
            name: categoria.nombre,
            type: categoria.tipo || "Sin clasificar",
            usageCount: usageCantidad,
            recurringCount: recurringCantidad,
            hasUsage: usageCantidad > 0 || recurringCantidad > 0,
            deleteHint: usageCantidad > 0 || recurringCantidad > 0
              ? "Los registros se conservarán; elimina sus programaciones antes de borrar la categoría."
              : ""
          };
        })
      };
    }).filter(Boolean);

    panelOpener(
      plantillaRenderer("modal-expense-categories", {
        countLabel: `${estado.categoriasGastos.length} ${
          estado.categoriasGastos.length === 1 ? "categoría" : "categorías"
        }`,
        hasGroups: groups.length > 0,
        groups
      }),
      (panel, cerrar) => {
        panel.querySelector("#btnNuevaCategoriaGasto").addEventListener("click", () => {
          cerrar();
          abrirCategoriaGastoEditor(null);
        });

        panel.querySelectorAll("[data-edit-categoria-gasto]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const categoria = estado.categoriasGastos.find(
              (elemento) => elemento.id === btn.getAttribute("data-edit-categoria-gasto")
            );
            if (!categoria) return;
            cerrar();
            abrirCategoriaGastoEditor(categoria);
          });
        });

        panel.querySelectorAll("[data-delete-categoria-gasto]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const categoriaIdentificador = btn.getAttribute("data-delete-categoria-gasto");
            const categoria = estado.categoriasGastos.find((elemento) => elemento.id === categoriaIdentificador);
            if (!categoria) return;
            const gastosRelacionados = (estado.otrosGastos || []).filter(
              (gasto) => gasto.categoria === categoria.nombre
            );
            const programacionesRelacionadas = (estado.gastosRecurrentes || []).filter(
              (gasto) => gasto.categoria === categoria.nombre
            );
            if (programacionesRelacionadas.length) {
              toast("Elimina o cambia de categoría las programaciones antes de borrar esta categoría");
              return;
            }
            if (confirmarEliminarIdentificador !== categoriaIdentificador) {
              confirmarEliminarIdentificador = categoriaIdentificador;
              btn.textContent = "Confirmar eliminación";
              return;
            }
            estado.categoriasGastos = estado.categoriasGastos.filter((elemento) => elemento.id !== categoriaIdentificador);
            almacen.addAudit("Categoría eliminada", categoria.nombre, "Activa", "Eliminada");
            almacen.saveState();
            cerrar();
            toast(
              gastosRelacionados.length
                ? "Categoría eliminada. Los gastos registrados se conservaron."
                : "Categoría eliminada"
            );
            abrirCategoriasGastosModal();
          });
        });
      }
    );
  }

  return {
    openCategoriasGastosModal: abrirCategoriasGastosModal,
    openCategoriaGastoEditor: abrirCategoriaGastoEditor
  };
}

function abrirCategoriasGastosModal({ onRender: alRepresentar = () => {} } = {}) {
  return crearCategoriaModals({ onRender: alRepresentar }).openCategoriasGastosModal();
}

function abrirCategoriaGastoEditor(existente, { onRender: alRepresentar = () => {} } = {}) {
  return crearCategoriaModals({ onRender: alRepresentar }).openCategoriaGastoEditor(existente);
}

__exports.crearCategoriaModals = crearCategoriaModals;
__exports.abrirCategoriasGastosModal = abrirCategoriasGastosModal;
__exports.abrirCategoriaGastoEditor = abrirCategoriaGastoEditor;
},
"src/controllers/modals/expenses.js"(__require, __exports) {
const { GASTO_FREQUENCIES } = __require("src/config/constants.js");
const { formatearCOP } = __require("src/core/formatters.js");
const { formatearFechaCorto } = __require("src/core/periods.js");
const { asegurarPeriodoAbierto, obtenerContextoPeriodo } = __require("src/core/financial-periods.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { representarPlantilla } = __require("src/core/templates.js");
const { obtenerConsecutiveDates, esValidoISOFecha, MAX_SERIES_DIAS } = __require("src/domain/dates.js");
const { leerEnteroSeguro } = __require("src/domain/validation.js");
const { confirmarDialog, abrirPanel } = __require("src/ui/modal.js");
const { mostrarToast } = __require("src/ui/toast.js");
function abrirRegistrarGastoModal({
  onRender: alRepresentar = () => {},
  periodContext: contextoPeriodoPropio = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const contextoPeriodo = obtenerContextoPeriodo(estado, contextoPeriodoPropio);
  if (estado.periodosFinancieros?.some(
    (periodo) => periodo.id === contextoPeriodo.id && periodo.estado === "cerrado"
  )) {
    mostrarToast("El período seleccionado está cerrado. Elige un período abierto para registrar el gasto.");
    return;
  }
  estado.otrosGastos = estado.otrosGastos || [];
  estado.categoriasGastos = estado.categoriasGastos || [];

  const frecuenciaGroups = GASTO_FREQUENCIES.map((frecuencia) => {
    const categorias = estado.categoriasGastos
      .filter(
        (categoria) =>
          (GASTO_FREQUENCIES.includes(categoria.frecuencia) ? categoria.frecuencia : "Ocasional") === frecuencia
      )
      .map((categoria) => ({
        name: categoria.nombre,
        label: `${categoria.nombre} · ${categoria.tipo || "Sin clasificar"}`
      }));
    if (categorias.length === 0) return null;
    return {
      frequency: frecuencia,
      categories: categorias
    };
  }).filter(Boolean);

  abrirPanel(
    representarPlantilla("modal-expense-register", { frequencyGroups: frecuenciaGroups }),
    (panel, cerrar) => {
      const categoriaEl = panel.querySelector("#registroGastoCategoria");
      const camposEl = panel.querySelector("#registroGastoCampos");

      const representarCampos = (categoria) => {
        if (!categoria) {
          camposEl.innerHTML = '<p class="callout callout-info">Elige una categoría para completar el registro.</p>';
          return;
        }

        const configuracionCategoria = estado.categoriasGastos.find((elemento) => elemento.nombre === categoria);
        const frecuenciaInicial = GASTO_FREQUENCIES.includes(configuracionCategoria?.frecuencia)
          ? configuracionCategoria.frecuencia
          : "Ocasional";

        camposEl.innerHTML = representarPlantilla("modal-expense-register-category", {
          frequency: frecuenciaInicial,
          defaultDate: estado.meta.hoyISO,
          periodLabel: contextoPeriodo.etiqueta,
          isDaily: frecuenciaInicial === "Diario",
          maxDays: MAX_SERIES_DIAS
        });

        const diasEl = camposEl.querySelector("#registroGastoDias");
        const rangoEl = camposEl.querySelector("#registroGastoRango");
        const fechaEl = camposEl.querySelector("#registroGastoFecha");
        const valorCategoriaEl = camposEl.querySelector("#registroGastoValor");

        const actualizarPeriodo = () => {
          if (!diasEl) return;
          const fechas = obtenerConsecutiveDates(fechaEl.value, diasEl.value);
          if (rangoEl) {
            rangoEl.textContent = fechas
              ? `${fechas.length} fechas · del ${formatearFechaCorto(fechas[0])} al ${formatearFechaCorto(
                  fechas[fechas.length - 1]
                )}`
              : `Elige entre 1 y ${MAX_SERIES_DIAS} días.`;
          }
        };

        diasEl?.addEventListener("input", actualizarPeriodo);
        fechaEl?.addEventListener("change", actualizarPeriodo);
        valorCategoriaEl?.addEventListener("input", actualizarPeriodo);
        actualizarPeriodo();

        camposEl.querySelector("#btnRegistrarCategoria")?.addEventListener("click", async () => {
          const fecha = fechaEl.value;
          if (!esValidoISOFecha(fecha)) {
            mostrarToast("Indica una fecha válida para el gasto");
            return;
          }
          const nota = camposEl.querySelector("#registroGastoNota").value.trim();

          const valor = leerEnteroSeguro(valorCategoriaEl.value);
          if (valor === null || valor <= 0) {
            mostrarToast("Ingresa un monto mayor a $0");
            return;
          }
          const fechas = frecuenciaInicial === "Diario" ? obtenerConsecutiveDates(fecha, diasEl.value) : [fecha];
          if (!fechas) {
            mostrarToast(`Elige entre 1 y ${MAX_SERIES_DIAS} días`);
            return;
          }
          if (fechas.length > 31) {
            const aceptado = await confirmarDialog({
              title: "Confirmar serie de gastos",
              message: `Se crearán ${fechas.length} gastos de "${categoria}". ¿Continuar?`,
              confirmLabel: `Registrar ${fechas.length} gastos`
            });
            if (!aceptado) return;
          }
          const serieIdentificador = almacen.genId("otro_gas");
          const periodo = asegurarPeriodoAbierto(estado, contextoPeriodo);
          if (!periodo) {
            mostrarToast("El período seleccionado está cerrado. Elige un período abierto.");
            return;
          }
          fechas.forEach((fechaDia, indice) => {
            estado.otrosGastos.push({
              id: `${serieIdentificador}_${indice + 1}`,
              periodoId: periodo.id,
              frecuencia: frecuenciaInicial,
              categoria,
              fecha: fechaDia,
              fechaOcurrencia: fechaDia,
              fechaPago: fechaDia,
              estadoPago: "pagado",
              valor,
              nota
            });
          });
          almacen.addAudit("Gasto registrado", `${categoria} · ${fechas.length} días`, "—", formatearCOP(valor * fechas.length));
          almacen.saveState();
          cerrar();
          mostrarToast(`Gasto registrado por ${fechas.length} día(s)`);
          alRepresentar();
        });
      };

      categoriaEl.addEventListener("change", () => representarCampos(categoriaEl.value));
    }
  );
}

async function abrirOtroGastoModal(gastoIdentificador, {
  onRender: alRepresentar = () => {},
  periodContext: contextoPeriodoPropio = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  estado.otrosGastos = estado.otrosGastos || [];
  estado.categoriasGastos = estado.categoriasGastos || [];
  const existente = gastoIdentificador ? estado.otrosGastos.find((g) => g.id === gastoIdentificador) : null;
  const contextoPeriodo = obtenerContextoPeriodo(estado, contextoPeriodoPropio);
  const periodoCerrado = Boolean(existente && estado.periodosFinancieros?.some(
    (periodo) => periodo.id === existente.periodoId && periodo.estado === "cerrado"
  ));
  if (!existente && estado.periodosFinancieros?.some(
    (periodo) => periodo.id === contextoPeriodo.id && periodo.estado === "cerrado"
  )) {
    mostrarToast("El período seleccionado está cerrado. Elige un período abierto para registrar el gasto.");
    return;
  }
  const categorias = estado.categoriasGastos;
  const categoriaInicial = existente?.categoria || categorias[0]?.nombre || "";
  const tieneExistenteCategoria = categorias.some((elemento) => elemento.nombre === existente?.categoria);
  const formularioCategorias = existente && !tieneExistenteCategoria
    ? [
      ...categorias,
      {
        nombre: existente.categoria,
        tipo: "Categoría eliminada",
        archived: true
      }
    ]
    : categorias;
  const frecuenciaCategoria = (nombre) => {
    const frecuencia = categorias.find((elemento) => elemento.nombre === nombre)?.frecuencia;
    if (GASTO_FREQUENCIES.includes(frecuencia)) return frecuencia;
    return existente?.categoria === nombre && GASTO_FREQUENCIES.includes(existente.frecuencia)
      ? existente.frecuencia
      : "Ocasional";
  };
  const frecuenciaInicial = frecuenciaCategoria(categoriaInicial);
  let confirmarDel = false;

  abrirPanel(
    representarPlantilla("modal-other-expense", {
      title: existente ? "Editar gasto" : "Registrar gasto",
      initialFrequency: frecuenciaInicial,
      categories: formularioCategorias.map((elemento) => ({
        name: elemento.nombre,
        selected: elemento.nombre === categoriaInicial,
        label: elemento.archived
          ? `${elemento.nombre} · Categoría eliminada (histórica)`
          : `${elemento.nombre} · ${elemento.tipo || "Sin clasificar"}`
      })),
      hasCategories: categorias.length > 0,
      hasCategoryOption: formularioCategorias.length > 0,
      defaultDate: existente?.fecha || estado.meta.hoyISO,
      periodLabel: contextoPeriodo.etiqueta,
      periodClosed: periodoCerrado,
      defaultOccurrenceDate: existente?.fechaOcurrencia || existente?.fecha || estado.meta.hoyISO,
      defaultPaymentDate: existente?.fechaPago || existente?.fecha || estado.meta.hoyISO,
      paymentStatus: existente?.estadoPago || "pagado",
      paymentPaid: (existente?.estadoPago || "pagado") === "pagado",
      paymentPending: existente?.estadoPago === "pendiente",
      defaultAmount: existente ? existente.valor : "",
      isNew: !existente,
      hideDaysWrap: frecuenciaInicial !== "Diario",
      maxDays: MAX_SERIES_DIAS,
      defaultNote: existente?.nota || "",
      deleteHelp: "Al eliminarlo, se actualizarán los totales del período.",
      submitLabel: existente ? "Guardar cambios" : "Registrar gasto",
      isEdit: Boolean(existente)
    }),
    (panel, cerrar) => {
      const categoriaEl = panel.querySelector("#otroGastoCategoria");
      const frecuenciaEl = panel.querySelector("#otroGastoFrecuencia");
      const diasWrapEl = panel.querySelector("#otroGastoDiasWrap");
      const diasEl = panel.querySelector("#otroGastoDias");
      const diasVistaPreviaEl = panel.querySelector("#otroGastoDiasPreview");
      const ocurrenciaFechaEl = panel.querySelector("#otroGastoFecha");
      const pagoFechaEl = panel.querySelector("#otroGastoFechaPago");
      const pagoEstadoEl = panel.querySelector("#otroGastoEstadoPago");
      const pagoFechaCampo = panel.querySelector("#otroGastoFechaPagoWrap");

      const actualizarPagoFields = () => {
        const esPagado = pagoEstadoEl.value === "pagado";
        pagoFechaCampo.classList.toggle("hidden", !esPagado);
        pagoFechaEl.disabled = !esPagado;
        if (esPagado && !pagoFechaEl.value) pagoFechaEl.value = ocurrenciaFechaEl.value;
      };

      const actualizarDias = () => {
        if (!diasWrapEl || !diasEl || !diasVistaPreviaEl) return;
        const esDiario = frecuenciaCategoria(categoriaEl.value) === "Diario";
        diasWrapEl.classList.toggle("hidden", !esDiario);
        const fechas = obtenerConsecutiveDates(panel.querySelector("#otroGastoFecha").value, diasEl.value);
        const valor = leerEnteroSeguro(panel.querySelector("#otroGastoValor").value);
        diasVistaPreviaEl.textContent = fechas
          ? `${fechas.length} gastos · del ${formatearFechaCorto(fechas[0])} al ${formatearFechaCorto(
              fechas[fechas.length - 1]
            )} · total ${formatearCOP(valor * fechas.length)}`
          : `Elige entre 1 y ${MAX_SERIES_DIAS} días.`;
      };

      categoriaEl.addEventListener("change", () => {
        frecuenciaEl.textContent = frecuenciaCategoria(categoriaEl.value);
        actualizarDias();
      });
      pagoEstadoEl.addEventListener("change", actualizarPagoFields);
      actualizarPagoFields();
      diasEl?.addEventListener("input", actualizarDias);
      panel.querySelector("#otroGastoFecha").addEventListener("change", actualizarDias);
      panel.querySelector("#otroGastoValor").addEventListener("input", actualizarDias);
      actualizarDias();

      panel.querySelector("#btnGuardarOtroGasto").addEventListener("click", async () => {
        if (periodoCerrado) {
          mostrarToast("Este gasto pertenece a un período cerrado y no se puede modificar.");
          return;
        }
        const valor = leerEnteroSeguro(panel.querySelector("#otroGastoValor").value);
        if (valor === null || valor <= 0) {
          mostrarToast("Ingresa un monto mayor a $0");
          return;
        }
        if (!categoriaEl.value) {
          mostrarToast("Crea una categoría antes de registrar el gasto");
          return;
        }
        const fecha = panel.querySelector("#otroGastoFecha").value;
        if (!esValidoISOFecha(fecha)) {
          mostrarToast("Indica una fecha válida para el gasto");
          return;
        }
        const estadoPago = pagoEstadoEl.value;
        const fechaPago = pagoFechaEl.value;
        if (estadoPago === "pagado" && !esValidoISOFecha(fechaPago)) {
          mostrarToast("Indica una fecha válida para el pago");
          return;
        }
        const payload = {
          frecuencia: frecuenciaCategoria(categoriaEl.value),
          categoria: categoriaEl.value,
          fecha,
          fechaOcurrencia: fecha,
          fechaPago: estadoPago === "pagado" ? fechaPago : null,
          estadoPago,
          valor,
          nota: panel.querySelector("#otroGastoNota").value.trim()
        };

        let createdCantidad = 1;
        if (existente) {
          const anterior = formatearCOP(existente.valor);
          Object.assign(existente, payload);
          almacen.addAudit("Editar gasto", payload.categoria, anterior, formatearCOP(valor));
        } else {
          const fechas =
            frecuenciaCategoria(categoriaEl.value) === "Diario"
              ? obtenerConsecutiveDates(payload.fecha, diasEl?.value)
              : [payload.fecha];
          if (!fechas) {
            mostrarToast(`Elige entre 1 y ${MAX_SERIES_DIAS} días`);
            return;
          }
          if (fechas.length > 31) {
            const aceptado = await confirmarDialog({
              title: "Confirmar serie de gastos",
              message: `Se crearán ${fechas.length} gastos de "${payload.categoria}". ¿Continuar?`,
              confirmLabel: `Registrar ${fechas.length} gastos`
            });
            if (!aceptado) return;
          }
          createdCantidad = fechas.length;
          const periodo = asegurarPeriodoAbierto(estado, contextoPeriodo);
          if (!periodo) {
            mostrarToast("El período seleccionado está cerrado. Elige un período abierto.");
            return;
          }
          const serieIdentificador = almacen.genId("otro_gas");
          fechas.forEach((fechaDia, indice) => {
            estado.otrosGastos.push({
              id: `${serieIdentificador}_${indice + 1}`,
              periodoId: periodo.id,
              ...payload,
              fecha: fechaDia,
              fechaOcurrencia: fechaDia,
              fechaPago: estadoPago === "pagado" ? fechaDia : null
            });
          });
          almacen.addAudit(
            "Gasto registrado",
            `${payload.categoria} · ${fechas.length} días`,
            "—",
            formatearCOP(valor * fechas.length)
          );
        }

        almacen.saveState();
        cerrar();
        mostrarToast(existente ? "Gasto guardado" : `Gasto registrado por ${createdCantidad} día(s)`);
        alRepresentar();
      });

      panel.querySelector("#btnEliminarOtroGasto")?.addEventListener("click", (e) => {
        if (periodoCerrado) {
          mostrarToast("Este gasto pertenece a un período cerrado y no se puede eliminar.");
          return;
        }
        if (!confirmarDel) {
          confirmarDel = true;
          e.target.textContent = "Confirmar eliminación";
          return;
        }
        estado.otrosGastos = estado.otrosGastos.filter((g) => g.id !== existente.id);
        const programacion = (estado.gastosRecurrentes || []).find(
          (elemento) => elemento.id === existente.recurrenteId
        );
        if (programacion) {
          const ocurrencia = programacion.ocurrencias.find(
            (elemento) => elemento.fecha === existente.fechaProgramada && elemento.gastoId === existente.id
          );
          if (ocurrencia) {
            ocurrencia.gastoId = null;
            ocurrencia.omitida = true;
          }
        }
        almacen.addAudit("Eliminar gasto", existente.categoria, formatearCOP(existente.valor), "Eliminado");
        almacen.saveState();
        cerrar();
        mostrarToast("Gasto eliminado");
        alRepresentar();
      });
    }
  );
}

function abrirGastoRecurrenteModal(gastoRecurrenteId, { onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  estado.gastosRecurrentes ||= [];
  estado.otrosGastos ||= [];
  estado.categoriasGastos ||= [];
  const existente = estado.gastosRecurrentes.find((elemento) => elemento.id === gastoRecurrenteId);
  const categorias = estado.categoriasGastos;
  const frecuencias = GASTO_FREQUENCIES.filter((frecuencia) => frecuencia !== "Ocasional");

  if (!categorias.length) {
    mostrarToast("Crea una categoría de gastos antes de programar un gasto");
    return;
  }

  abrirPanel(
    representarPlantilla("modal-recurring-expense", {
      title: existente ? "Editar gasto programado" : "Programar gasto recurrente",
      categories: categorias.map((categoria) => ({
        id: categoria.id,
        name: categoria.nombre,
        selected: categoria.nombre === existente?.categoria
      })),
      frequencies: frecuencias.map((frecuencia) => ({
        name: frecuencia,
        selected: frecuencia === (existente?.frecuencia || "Mensual")
      })),
      types: ["fijo", "variable"].map((tipoImporte) => ({
        value: tipoImporte,
        label: tipoImporte === "fijo" ? "Monto fijo" : "Monto variable",
        selected: tipoImporte === (existente?.tipoImporte || "fijo")
      })),
      defaultName: existente?.nombre || "",
      defaultDescription: existente?.descripcion || "",
      defaultInterval: existente?.intervalo || 1,
      defaultAmount: existente?.valor || "",
      defaultStart: existente?.fechaInicio || estado.meta.hoyISO,
      defaultEnd: existente?.fechaFin || "",
      isEditing: Boolean(existente),
      submitLabel: existente ? "Guardar programación" : "Crear programación"
    }),
    (panel, cerrar) => {
      panel.querySelector("#btnGuardarGastoProgramado").addEventListener("click", () => {
        const nombre = panel.querySelector("#gastoProgramadoNombre").value.trim();
        const descripcion = panel.querySelector("#gastoProgramadoDescripcion").value.trim();
        const categoria = categorias.find(
          (elemento) => elemento.id === panel.querySelector("#gastoProgramadoCategoria").value
        );
        const frecuencia = panel.querySelector("#gastoProgramadoFrecuencia").value;
        const intervalo = Number(panel.querySelector("#gastoProgramadoIntervalo").value);
        const valor = leerEnteroSeguro(panel.querySelector("#gastoProgramadoValor").value);
        const tipoImporte = panel.querySelector("#gastoProgramadoTipoImporte").value;
        const fechaInicio = panel.querySelector("#gastoProgramadoInicio").value;
        const fechaFin = panel.querySelector("#gastoProgramadoFin").value || null;

        if (!nombre || !/\p{L}/u.test(nombre)) {
          mostrarToast("Escribe un nombre válido para el gasto programado");
          return;
        }
        if (!categoria) {
          mostrarToast("Elige una categoría válida");
          return;
        }
        if (!frecuencias.includes(frecuencia)) {
          mostrarToast("Elige una frecuencia válida");
          return;
        }
        if (!Number.isInteger(intervalo) || intervalo < 1 || intervalo > 365) {
          mostrarToast("El intervalo debe estar entre 1 y 365");
          return;
        }
        if (valor === null || valor <= 0) {
          mostrarToast("Ingresa un monto mayor a $0");
          return;
        }
        if (!["fijo", "variable"].includes(tipoImporte)) {
          mostrarToast("Elige si el monto es fijo o variable");
          return;
        }
        if (!esValidoISOFecha(fechaInicio) || (fechaFin && !esValidoISOFecha(fechaFin))) {
          mostrarToast("Indica un rango de fechas válido");
          return;
        }
        if (fechaFin && fechaFin < fechaInicio) {
          mostrarToast("La fecha final no puede ser anterior a la fecha inicial");
          return;
        }

        const payload = {
          nombre,
          descripcion,
          categoria: categoria.nombre,
          frecuencia,
          intervalo,
          valor,
          tipoImporte,
          fechaInicio,
          fechaFin,
          estado: existente?.estado || "activa"
        };
        if (existente) {
          const anterior = `${existente.nombre} · ${existente.frecuencia}`;
          Object.assign(existente, payload);
          almacen.addAudit("Gasto programado actualizado", nombre, anterior, `${frecuencia} · ${valor}`);
        } else {
          estado.gastosRecurrentes.push({
            id: almacen.genId("gasto_rec"),
            ...payload,
            ocurrencias: []
          });
          almacen.addAudit("Gasto recurrente programado", nombre, "—", `${frecuencia} · ${valor}`);
        }
        almacen.saveState();
        cerrar();
        mostrarToast(existente ? "Programación actualizada" : "Gasto recurrente programado");
        alRepresentar();
      });

      panel.querySelector("#btnEliminarGastoProgramado")?.addEventListener("click", async () => {
        const aceptado = await confirmarDialog({
          title: "Eliminar programación",
          message: "Se detendrán las próximas repeticiones. Los gastos que ya se generaron se conservarán.",
          confirmLabel: "Eliminar programación"
        });
        if (!aceptado) return;
        estado.otrosGastos.forEach((gasto) => {
          if (gasto.recurrenteId !== existente.id) return;
          delete gasto.recurrenteId;
          delete gasto.fechaProgramada;
        });
        estado.gastosRecurrentes = estado.gastosRecurrentes.filter(
          (elemento) => elemento.id !== existente.id
        );
        almacen.addAudit("Programación de gasto eliminada", existente.nombre, "Activa", "Eliminada");
        almacen.saveState();
        cerrar();
        mostrarToast("Programación eliminada; los gastos anteriores se conservaron");
        alRepresentar();
      });
    }
  );
}

__exports.abrirRegistrarGastoModal = abrirRegistrarGastoModal;
__exports.abrirOtroGastoModal = abrirOtroGastoModal;
__exports.abrirGastoRecurrenteModal = abrirGastoRecurrenteModal;
},
"src/controllers/modals/income.js"(__require, __exports) {
const { PAGO_METHODS } = __require("src/config/constants.js");
const { formatearCOP } = __require("src/core/formatters.js");
const { asegurarPeriodoAbierto, obtenerContextoPeriodo } = __require("src/core/financial-periods.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { representarPlantilla } = __require("src/core/templates.js");
const { esValidoISOFecha } = __require("src/domain/dates.js");
const { leerEnteroSeguro } = __require("src/domain/validation.js");
const { crearDevolucion, obtenerPendienteMonto, obtenerRefundableMonto, obtenerReembolsadoMonto } = __require("src/domain/payments.js");
const { abrirPanel } = __require("src/ui/modal.js");
const { mostrarToast } = __require("src/ui/toast.js");
function abrirDevolucionModal(cobroIdentificador, {
  onRender: alRepresentar = () => {},
  periodContext: contextoPeriodoPropio = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const orig = estado.cobros.find((c) => c.id === cobroIdentificador);
  if (!orig) return;
  const contextoPeriodo = obtenerContextoPeriodo(estado, contextoPeriodoPropio);
  if (estado.periodosFinancieros?.some(
    (periodo) => periodo.id === contextoPeriodo.id && periodo.estado === "cerrado"
  )) {
    mostrarToast("El período seleccionado está cerrado. Elige un período abierto para registrar la devolución.");
    return;
  }

  const maxDevolucion = obtenerRefundableMonto(orig, estado.cobros);
  if (maxDevolucion <= 0) {
    mostrarToast("Este cobro ya no tiene saldo disponible para devolver");
    return;
  }

  abrirPanel(
    representarPlantilla("modal-refund", {
      payer: orig.pagador,
      maxRefundFormatted: formatearCOP(maxDevolucion),
      periodLabel: contextoPeriodo.etiqueta,
      defaultDate: estado.meta.hoyISO,
      maxRefund: maxDevolucion
    }),
    (panel, cerrar) => {
      panel.querySelector("#btnGuardarDev").addEventListener("click", () => {
        const monto = leerEnteroSeguro(panel.querySelector("#devMonto").value);
        const fecha = panel.querySelector("#devFecha").value;
        const devolucion = monto === null ? null : crearDevolucion(orig, monto, fecha, almacen.genId("dev"), estado.cobros);
        if (!devolucion || !esValidoISOFecha(fecha)) {
          mostrarToast("El monto supera lo reembolsable o la fecha no es válida");
          return;
        }
        const periodo = asegurarPeriodoAbierto(estado, contextoPeriodo);
        if (!periodo) {
          mostrarToast("El período seleccionado está cerrado. Elige un período abierto.");
          return;
        }
        devolucion.periodoId = periodo.id;
        estado.cobros.push(devolucion);
        almacen.addAudit("Devolución", orig.pagador, formatearCOP(orig.monto), `−${formatearCOP(monto)}`);
        almacen.saveState();
        cerrar();
        mostrarToast("Devolución registrada");
        alRepresentar();
      });
    }
  );
}

function abrirIngresoModal(citaIdentificador, cobroIdentificador, {
  onRender: alRepresentar = () => {},
  onOpenCita: alAbrirCita = null,
  periodContext: contextoPeriodoPropio = null
} = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const existente = cobroIdentificador ? estado.cobros.find((c) => c.id === cobroIdentificador) : null;
  const contextoPeriodo = obtenerContextoPeriodo(estado, contextoPeriodoPropio);
  const periodoCerrado = Boolean(existente && estado.periodosFinancieros?.some(
    (periodo) => periodo.id === existente.periodoId && periodo.estado === "cerrado"
  ));
  if (!existente && estado.periodosFinancieros?.some(
    (periodo) => periodo.id === contextoPeriodo.id && periodo.estado === "cerrado"
  )) {
    mostrarToast("El período seleccionado está cerrado. Elige un período abierto para registrar el ingreso.");
    return;
  }
  const destinoCitaIdentificador = existente ? existente.citaId : citaIdentificador;
  const cita = destinoCitaIdentificador ? estado.citas.find((c) => c.id === destinoCitaIdentificador) : null;
  const pac = cita ? estado.pacientes.find((p) => p.id === cita.pacienteId) : null;
  const predeterminadoMonto = existente ? Math.abs(existente.monto) : cita ? obtenerPendienteMonto(cita, estado.cobros) : 110000;
  const predeterminadoFecha = existente ? existente.fecha : estado.meta.hoyISO;
  const predeterminadoPagador = existente
    ? existente.pagador
    : pac
      ? pac.pagador === "El mismo paciente"
        ? pac.nombre
        : pac.pagador
      : "Cliente";
  const predeterminadoNota = existente ? existente.nota || "" : cita ? `Cita ${cita.inicio}` : "";

  const medios =
    existente && existente.medio && !PAGO_METHODS.includes(existente.medio)
      ? [existente.medio, ...PAGO_METHODS]
      : [...PAGO_METHODS];
  const inicialMedio = existente && existente.medio ? existente.medio : medios[0];
  const esDevolucion = Boolean(existente && existente.esDevolucion);
  const origenPago = esDevolucion
    ? estado.cobros.find(
        (pago) =>
          !pago.esDevolucion &&
          (pago.id === existente.cobroOrigenId ||
            (!existente.cobroOrigenId && existente.nota === `Devolución de ${pago.id}`))
      )
    : null;
  const tieneVinculadoRefunds = Boolean(
      existente && !esDevolucion && obtenerReembolsadoMonto(estado.cobros, existente.id) > 0
  );
  let confirmarDel = false;

  abrirPanel(
    representarPlantilla("modal-income", {
      title: esDevolucion ? "Editar devolución" : existente ? "Cobro de cita" : "Cobrar cita de Agenda",
      appointmentContext: cita
        ? {
            patientName: pac ? pac.nombre : "Cliente",
            date: cita.fecha,
            start: cita.inicio
          }
        : null,
      isRefund: esDevolucion,
      refundAmountFormatted: existente ? formatearCOP(existente.monto) : "",
      defaultDate: predeterminadoFecha,
      periodLabel: contextoPeriodo.etiqueta,
      periodClosed: periodoCerrado,
      amountLabel: esDevolucion ? "Monto devuelto (COP)" : "Monto recibido (COP)",
      defaultAmount: predeterminadoMonto,
      methods: medios.map((nombre) => ({ name: nombre, selected: nombre === inicialMedio })),
      defaultPayer: predeterminadoPagador,
      defaultNote: predeterminadoNota,
      submitLabel: existente ? "Guardar cambios" : "Confirmar cobro",
      isEdit: Boolean(existente),
      canRefund: Boolean(existente && !esDevolucion),
      canDelete: Boolean(existente && !tieneVinculadoRefunds && !periodoCerrado),
      deleteDisabledReason: periodoCerrado
        ? "Este movimiento pertenece a un período cerrado y no se puede modificar ni eliminar."
        : tieneVinculadoRefunds
          ? "No puedes borrar este cobro mientras tenga devoluciones asociadas."
          : "",
      deleteLabel: esDevolucion ? "Eliminar devolución" : "Eliminar cobro"
    }),
    (panel, cerrar) => {
      let seleccionadoMedio = inicialMedio;

      panel.querySelectorAll("[data-medio]").forEach((b) => {
        b.addEventListener("click", () => {
          panel.querySelectorAll("[data-medio]").forEach((x) => x.classList.remove("selected"));
          b.classList.add("selected");
          seleccionadoMedio = b.getAttribute("data-medio");
        });
      });

      panel.querySelector("#btnVerCitaOrigen")?.addEventListener("click", () => {
        cerrar();
        if (alAbrirCita && cita) alAbrirCita(cita.id);
      });

      panel.querySelector("#btnGuardarCobro").addEventListener("click", () => {
        if (periodoCerrado) {
          mostrarToast("Este cobro pertenece a un período cerrado y no se puede modificar.");
          return;
        }
        const montoAbs = leerEnteroSeguro(panel.querySelector("#cobMonto").value);
        if (montoAbs === null || !Number.isSafeInteger(montoAbs) || montoAbs <= 0) {
          mostrarToast("Ingresa un monto mayor a $0");
          return;
        }
        const fecha = panel.querySelector("#cobFecha").value;
        if (!esValidoISOFecha(fecha)) {
          mostrarToast("Indica una fecha válida para el movimiento");
          return;
        }
        const pagador = panel.querySelector("#cobPagador").value.trim() || "Cliente";
        const nota = panel.querySelector("#cobNota").value.trim() || (esDevolucion ? "Devolución" : "Cita cobrada");
        const finalMonto = esDevolucion ? -montoAbs : montoAbs;

        if (existente) {
          if (esDevolucion) {
            const maxDevolucion = origenPago
              ? obtenerRefundableMonto(origenPago, estado.cobros, existente.id)
              : 0;
            if (!origenPago || montoAbs > maxDevolucion) {
              mostrarToast("El monto supera el saldo reembolsable de este cobro");
              return;
            }
            existente.cobroOrigenId = origenPago.id;
          } else if (montoAbs < obtenerReembolsadoMonto(estado.cobros, existente.id)) {
            mostrarToast("El cobro no puede quedar por debajo de las devoluciones ya registradas");
            return;
          }
          const anterior = formatearCOP(existente.monto);
          existente.fecha = fecha;
          existente.monto = finalMonto;
          existente.medio = seleccionadoMedio;
          existente.pagador = pagador;
          existente.nota = nota;
          almacen.addAudit("Editar ingreso", `${pagador} (${seleccionadoMedio})`, anterior, formatearCOP(finalMonto));
          almacen.saveState();
          cerrar();
          mostrarToast("Cobro actualizado");
          alRepresentar();
          return;
        }

        const periodo = asegurarPeriodoAbierto(estado, contextoPeriodo);
        if (!periodo) {
          mostrarToast("El período seleccionado está cerrado. Elige un período abierto.");
          return;
        }
        estado.cobros.push({
          id: almacen.genId("cob"),
          citaId: cita ? cita.id : null,
          periodoId: periodo.id,
          fecha,
          monto: finalMonto,
          medio: seleccionadoMedio,
          pagador,
          nota,
          esDevolucion: false
        });

        almacen.addAudit("Cobro de cita", `${pagador} (${seleccionadoMedio})`, "—", formatearCOP(finalMonto));
        almacen.saveState();
        cerrar();
        mostrarToast(`Cobro ${formatearCOP(finalMonto)} sumado a Ingresos`);
        alRepresentar();
      });

      panel.querySelector("#btnDevCobro")?.addEventListener("click", () => {
        cerrar();
        abrirDevolucionModal(existente.id, {
          onRender: alRepresentar,
          periodContext: contextoPeriodo
        });
      });

      panel.querySelector("#btnDelCobro")?.addEventListener("click", (e) => {
        if (periodoCerrado) {
          mostrarToast("Este cobro pertenece a un período cerrado y no se puede eliminar.");
          return;
        }
        if (!esDevolucion && obtenerReembolsadoMonto(estado.cobros, existente.id) > 0) {
          mostrarToast("Este cobro tiene devoluciones vinculadas y no se puede eliminar");
          return;
        }
        if (!confirmarDel) {
          confirmarDel = true;
          e.target.textContent = "Confirmar eliminación";
          return;
        }
        estado.cobros = estado.cobros.filter((c) => c.id !== existente.id);
        almacen.addAudit("Cobro revertido", existente.pagador, formatearCOP(existente.monto), "Pendiente");
        almacen.saveState();
        cerrar();
        mostrarToast(esDevolucion ? "Devolución eliminada" : "Cobro eliminado del registro");
        alRepresentar();
      });
    }
  );
}

__exports.abrirDevolucionModal = abrirDevolucionModal;
__exports.abrirIngresoModal = abrirIngresoModal;
},
"src/controllers/modals/people.js"(__require, __exports) {
const { formatearCOP } = __require("src/core/formatters.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { representarPlantilla } = __require("src/core/templates.js");
const { obtenerServicioPrecio, conciliarCitaSeries } = __require("src/domain/appointments.js");
const { esNombrePersonaValido, esTelefonoValido } = __require("src/domain/validation.js");
const { abrirPanel } = __require("src/ui/modal.js");
const { mostrarToast } = __require("src/ui/toast.js");
function abrirPersonaModal(personaIdentificador, alGuardadoRetrollamada, { onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const existente = personaIdentificador ? estado.pacientes.find((persona) => persona.id === personaIdentificador) : null;
  const asignadoServicioIds = new Set(existente?.servicioIds || []);

  const servicios = estado.servicios.map((servicio) => ({
    id: servicio.id,
    checked: asignadoServicioIds.has(servicio.id),
    name: servicio.nombre,
    priceFormatted: formatearCOP(obtenerServicioPrecio(servicio)),
    duration: servicio.duracionMin
  }));

  let confirmarDel = false;

  abrirPanel(
    representarPlantilla("modal-person", {
      title: existente ? "Editar paciente" : "Nuevo paciente",
      name: existente ? existente.nombre : "",
      initials: existente ? existente.iniciales : "",
      hasServices: servicios.length > 0,
      services: servicios,
      phone: existente ? existente.telefono : "",
      payer: existente ? existente.pagador : "El mismo paciente",
      address: existente ? existente.direccion : "",
      note: existente ? existente.nota : "",
      isEdit: Boolean(existente),
      isActive: existente ? existente.activo : true,
      submitLabel: existente ? "Guardar cambios" : "Guardar persona"
    }),
    (panel, cerrar) => {
      let esActivo = existente ? existente.activo : true;
      panel.querySelector("#npActivo")?.addEventListener("click", (evento) => {
        esActivo = !esActivo;
        evento.target.classList.toggle("on", esActivo);
        evento.target.setAttribute("aria-checked", esActivo ? "true" : "false");
      });

      panel.querySelector("#btnSavePac").addEventListener("click", () => {
        const nombre = panel.querySelector("#npNom").value.trim();
        if (!esNombrePersonaValido(nombre)) {
          mostrarToast("Escribe un nombre válido sin números");
          return;
        }
        const telefono = panel.querySelector("#npTel").value.trim();
        if (!esTelefonoValido(telefono)) {
          mostrarToast("Escribe un teléfono válido o déjalo vacío");
          return;
        }
        const servicioIds = [...panel.querySelectorAll("[data-person-service]:checked")]
          .map((entrada) => entrada.getAttribute("data-person-service"))
          .filter((servicioIdentificador) => estado.servicios.some((servicio) => servicio.id === servicioIdentificador));
        if (estado.servicios.length > 0 && !servicioIds.length) {
          mostrarToast("Asigna al menos un servicio a esta persona");
          return;
        }
        const payload = {
          nombre: nombre,
          iniciales: panel.querySelector("#npIni").value.trim() || nombre.slice(0, 2).toUpperCase(),
          telefono: telefono || "Sin registrar",
          pagador: panel.querySelector("#npPag").value.trim() || "El mismo paciente",
          servicioIds: servicioIds,
          direccion: panel.querySelector("#npDir").value.trim() || "Domicilio",
          nota: panel.querySelector("#npNota").value.trim(),
          activo: esActivo
        };
        if (existente) {
          Object.assign(existente, payload);
          almacen.addAudit("Persona editada", nombre, "—", "Actualizada");
        } else {
          estado.pacientes.push({
            id: almacen.genId("pac"),
            fechaAutorizacion: estado.meta.hoyISO,
            ...payload
          });
          almacen.addAudit("Persona creada", nombre, "—", "Activa");
        }
        almacen.saveState();
        cerrar();
        mostrarToast("Paciente guardado");
        if (alGuardadoRetrollamada) alGuardadoRetrollamada();
        else alRepresentar();
      });

      panel.querySelector("#btnDeletePac")?.addEventListener("click", (evento) => {
        if (!confirmarDel) {
          confirmarDel = true;
          evento.target.textContent = "Confirmar eliminación definitiva";
          return;
        }
        estado.pacientes = estado.pacientes.filter((persona) => persona.id !== existente.id);
        estado.citas = estado.citas.filter((cita) => cita.pacienteId !== existente.id);
        conciliarCitaSeries(estado);
        almacen.addAudit("Persona eliminada", existente.nombre, "Activa", "Eliminada");
        almacen.saveState();
        cerrar();
        mostrarToast("Persona y sus citas eliminadas");
        alRepresentar();
      });
    }
  );
}

function abrirConfirmarEliminarPersonaModal(personaIdentificador, { onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const persona = estado.pacientes.find((elemento) => elemento.id === personaIdentificador);
  if (!persona) return;
  const citaCantidad = estado.citas.filter((cita) => cita.pacienteId === persona.id).length;

  abrirPanel(
    representarPlantilla("modal-person-delete-confirm", {
      name: persona.nombre,
      appointmentCount: citaCantidad
    }),
    (panel, cerrar) => {
      panel.querySelector("#btnConfDelPac").addEventListener("click", () => {
        estado.pacientes = estado.pacientes.filter((elemento) => elemento.id !== persona.id);
        estado.citas = estado.citas.filter((cita) => cita.pacienteId !== persona.id);
        conciliarCitaSeries(estado);
        almacen.addAudit("Persona eliminada", persona.nombre, `${citaCantidad} citas`, "Eliminada");
        almacen.saveState();
        cerrar();
        mostrarToast("Registro eliminado");
        alRepresentar();
      });
    }
  );
}

__exports.abrirPersonaModal = abrirPersonaModal;
__exports.abrirConfirmarEliminarPersonaModal = abrirConfirmarEliminarPersonaModal;
},
"src/controllers/modals/savings.js"(__require, __exports) {
const { formatearCOP, normalizarTextoClave } = __require("src/core/formatters.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { representarPlantilla } = __require("src/core/templates.js");
const { esValidoISOFecha } = __require("src/domain/dates.js");
const { leerEnteroSeguro, leerNumeroFinito } = __require("src/domain/validation.js");
const { abrirPanel } = __require("src/ui/modal.js");
const { mostrarToast } = __require("src/ui/toast.js");
function abrirApartadoModal(apIdentificador, { onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const existente = apIdentificador ? estado.apartados.find((a) => a.id === apIdentificador) : null;
  const esDiezmo = Boolean(existente && existente.id === "apa_diezmo");
  let confirmarDel = false;

  abrirPanel(
    representarPlantilla("modal-apartado", {
      title: existente ? "Editar apartado" : "Crear apartado",
      isNew: !existente,
      name: existente ? existente.nombre : "",
      value: existente ? existente.valor : 5,
      destination: existente ? existente.destino || "" : "Bolsillo personal",
      frequency: existente?.frecuencia || "Mensual",
      titheStart: existente?.fechaInicio || estado.meta.hoyISO,
      titheFirst: existente?.primeraAplicacion || estado.meta.hoyISO,
      submitLabel: existente ? "Guardar cambios" : "Crear apartado",
      canDelete: Boolean(existente && !esDiezmo),
      isTithe: esDiezmo
    }),
    (panel, cerrar) => {
      const tipoEl = panel.querySelector("#apTipo");
      const valorEl = panel.querySelector("#apVal");
      const baseEl = panel.querySelector("#apBase");
      const baseGrupo = panel.querySelector("#apBaseGroup");
      const frecuenciaEl = panel.querySelector("#apFrecuencia");
      const diezmoInicioEl = panel.querySelector("#apTitheStart");
      const diezmoPrimeroEl = panel.querySelector("#apTitheFirst");
      const diezmoEstadoEl = panel.querySelector("#apTitheStatus");

      if (existente) {
        tipoEl.value = existente.tipo || "porcentaje";
        if (baseEl) baseEl.value = existente.base || "c";
        if (frecuenciaEl) frecuenciaEl.value = existente.frecuencia || "Mensual";
        if (diezmoEstadoEl) diezmoEstadoEl.value = existente.estado || "activa";
      }

      const sincronizacionBaseVisibility = () => {
        baseGrupo?.classList.toggle("hidden", tipoEl.value === "fijo");
        valorEl.max = tipoEl.value === "porcentaje" ? "100" : "";
        valorEl.min = tipoEl.value === "porcentaje" ? "0" : "1";
        valorEl.step = tipoEl.value === "porcentaje" ? "any" : "1000";
      };
      sincronizacionBaseVisibility();
      tipoEl.addEventListener("change", sincronizacionBaseVisibility);

      panel.querySelector("#btnSaveAp").addEventListener("click", () => {
        const nombre = panel.querySelector("#apNom").value.trim();
        const tipo = tipoEl.value;
        const valor = tipo === "porcentaje"
          ? leerNumeroFinito(valorEl.value)
          : leerEnteroSeguro(valorEl.value);
        const base = baseEl?.value || existente?.base || "c";
        const destino = panel.querySelector("#apDestino").value.trim() || "Bolsillo personal";
        const frecuencia = esDiezmo ? (frecuenciaEl?.value || "Mensual") : existente?.frecuencia;

        if (!nombre) {
          mostrarToast("Escribe un nombre para el apartado");
          return;
        }
        if (valor === null || valor <= 0) {
          mostrarToast("Ingresa un valor mayor a 0");
          return;
        }
        if (!["porcentaje", "fijo"].includes(tipo) || (tipo === "porcentaje" && valor > 100)) {
          mostrarToast("El porcentaje debe ser mayor a 0 y no superar el 100%");
          return;
        }

        const nombreNormalizado = normalizarTextoClave(nombre);
        const duplicado = estado.apartados.some(
          (apartado) =>
            apartado.id !== existente?.id && normalizarTextoClave(apartado.nombre) === nombreNormalizado
        );
        if (duplicado) {
          mostrarToast("Ya existe un apartado con ese nombre");
          return;
        }

        if (existente) {
          const anteriorDiezmoConfiguracion = esDiezmo ? {
            tipo: existente.tipo,
            valor: existente.valor,
            frecuencia: existente.frecuencia,
            fechaInicio: existente.fechaInicio,
            primeraAplicacion: existente.primeraAplicacion,
            estado: existente.estado
          } : null;
          existente.nombre = nombre;
          existente.tipo = tipo;
          existente.valor = valor;
          existente.base = base;
          existente.destino = destino;
          if (esDiezmo) {
            existente.tipo = tipo;
            existente.valor = valor;
            existente.frecuencia = frecuencia;
            existente.fechaInicio = diezmoInicioEl?.value || existente.fechaInicio || estado.meta.hoyISO;
            existente.primeraAplicacion = diezmoPrimeroEl?.value || existente.primeraAplicacion || estado.meta.hoyISO;
            existente.estado = diezmoEstadoEl?.value || "activa";
            existente.configuraciones = Array.isArray(existente.configuraciones) ? existente.configuraciones : [];
            existente.configuraciones.push({
              id: almacen.genId("titcfg"),
              fechaEfectiva: anteriorDiezmoConfiguracion.fechaInicio || estado.meta.hoyISO,
              tipo: anteriorDiezmoConfiguracion.tipo,
              valor: anteriorDiezmoConfiguracion.valor,
              frecuencia: anteriorDiezmoConfiguracion.frecuencia,
              fechaInicio: anteriorDiezmoConfiguracion.fechaInicio,
              primeraAplicacion: anteriorDiezmoConfiguracion.primeraAplicacion,
              estado: anteriorDiezmoConfiguracion.estado
            });
            existente.configuraciones.push({
              id: almacen.genId("titcfg_new"),
              fechaEfectiva: estado.meta.hoyISO,
              tipo,
              valor,
              frecuencia,
              estado: existente.estado
            });
          }
          almacen.addAudit("Editar apartado", nombre, "—", tipo === "porcentaje" ? `${valor}%` : formatearCOP(valor));
          almacen.saveState();
          cerrar();
          mostrarToast("Apartado actualizado");
          alRepresentar();
          return;
        }

        estado.apartados.push({
          id: almacen.genId("apa"),
          nombre,
          tipo,
          valor,
          base,
          destino,
          entregas: []
        });
        almacen.addAudit("Crear apartado", nombre, "—", tipo === "porcentaje" ? `${valor}%` : formatearCOP(valor));
        almacen.saveState();
        cerrar();
        mostrarToast("Apartado creado");
        alRepresentar();
      });

      panel.querySelector("#btnDelAp")?.addEventListener("click", (e) => {
        if (!confirmarDel) {
          confirmarDel = true;
          e.target.textContent = "Confirmar eliminación";
          return;
        }
        estado.apartados = estado.apartados.filter((a) => a.id !== existente.id);
        almacen.addAudit("Eliminar apartado", existente.nombre, "Activo", "Eliminado");
        almacen.saveState();
        cerrar();
        mostrarToast("Apartado eliminado");
        alRepresentar();
      });
    }
  );
}

function abrirAporteApartadoModal(apIdentificador, { onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const apartado = estado.apartados.find((elemento) => elemento.id === apIdentificador);
  if (!apartado) return;

  abrirPanel(
    representarPlantilla("modal-aporte-apartado", {
      name: apartado.nombre,
      defaultDate: estado.meta.hoyISO
    }),
    (panel, cerrar) => {
      panel.querySelector("#btnGuardarAporte").addEventListener("click", () => {
        const fecha = panel.querySelector("#aporteFecha").value;
        const monto = leerEnteroSeguro(panel.querySelector("#aporteMonto").value);
        if (!esValidoISOFecha(fecha) || monto === null || monto <= 0) {
          mostrarToast("Indica una fecha válida y un monto mayor a $0");
          return;
        }

        apartado.entregas = Array.isArray(apartado.entregas) ? apartado.entregas : [];
        const duplicated = apartado.entregas.some((entrega) =>
          entrega.fecha === fecha && Math.round(Number(entrega.monto) || 0) === monto
        );
        if (duplicated) {
          mostrarToast("Ese aporte ya fue registrado");
          return;
        }
        const periodosCoincidentes = (estado.periodosFinancieros || []).filter(
          (periodo) =>
            periodo.estado === "cerrado" &&
            fecha >= periodo.inicio &&
            fecha <= periodo.fin
        );
        apartado.entregas.push({
          id: almacen.genId("ent"),
          fecha,
          monto,
          ...(periodosCoincidentes.length === 1
            ? { periodoId: periodosCoincidentes[0].id }
            : {}),
          nombreRegla: apartado.nombre
        });
        almacen.addAudit("Aporte a apartado", apartado.nombre, "—", formatearCOP(monto));
        almacen.saveState();
        cerrar();
        mostrarToast("Aporte real registrado");
        alRepresentar();
      });
    }
  );
}


__exports.abrirApartadoModal = abrirApartadoModal;
__exports.abrirAporteApartadoModal = abrirAporteApartadoModal;
},
"src/controllers/modals/services.js"(__require, __exports) {
const { formatearCOP } = __require("src/core/formatters.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { representarPlantilla } = __require("src/core/templates.js");
const { leerEnteroSeguro } = __require("src/domain/validation.js");
const { abrirPanel } = __require("src/ui/modal.js");
const { mostrarToast } = __require("src/ui/toast.js");
function abrirServicioModal(servicioIdentificador, { onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const existente = servicioIdentificador ? estado.servicios.find((s) => s.id === servicioIdentificador) : null;
  let confirmarDel = false;

  abrirPanel(
    representarPlantilla("modal-service", {
      title: existente ? "Editar servicio" : "Nuevo servicio",
      name: existente ? existente.nombre : "",
      price: existente ? existente.valor : 110000,
      surcharge: existente ? existente.recargoDomicilio || 0 : 0,
      duration: existente ? existente.duracionMin : 60,
      place: existente ? existente.lugar : "Domicilio",
      isEditing: Boolean(existente),
      canDelete: Boolean(existente)
    }),
    (panel, cerrar) => {
      panel.querySelector("#btnSaveSrv").addEventListener("click", () => {
        const nombre = panel.querySelector("#srvNom").value.trim();
        const duracionMinimo = leerEnteroSeguro(panel.querySelector("#srvDur").value);
        const valor = leerEnteroSeguro(panel.querySelector("#srvVal").value);
        const rawRecargo = panel.querySelector("#srvDom").value;
        const recargoDomicilio = rawRecargo.trim() ? leerEnteroSeguro(rawRecargo) : 0;
        if (!nombre || !/\p{L}/u.test(nombre)) {
          mostrarToast("Escribe el nombre del servicio");
          return;
        }
        if (!Number.isInteger(duracionMinimo) || duracionMinimo < 1 || duracionMinimo > 1439) {
          mostrarToast("La duración debe estar entre 1 y 1.439 minutos");
          return;
        }
        if (valor === null || valor <= 0 || recargoDomicilio === null || recargoDomicilio < 0) {
          mostrarToast("El valor debe ser mayor a $0 y el recargo no puede ser negativo");
          return;
        }
        const payload = {
          nombre,
          duracionMin: duracionMinimo,
          valor,
          recargoDomicilio,
          lugar: panel.querySelector("#srvLug").value.trim() || "Domicilio"
        };
        if (existente) {
          const prev = `${existente.nombre} (${formatearCOP(existente.valor)})`;
          Object.assign(existente, payload);
          almacen.addAudit("Servicio editado", nombre, prev, formatearCOP(valor));
        } else {
          estado.servicios.push({ id: almacen.genId("srv"), ...payload });
          almacen.addAudit("Servicio creado", nombre, "—", formatearCOP(valor));
        }
        almacen.saveState();
        cerrar();
        mostrarToast("Servicio guardado");
        alRepresentar();
      });

      panel.querySelector("#btnDelSrv")?.addEventListener("click", (e) => {
        if (!confirmarDel) {
          confirmarDel = true;
          e.target.textContent = "Confirmar eliminación";
          return;
        }
        estado.servicios = estado.servicios.filter((s) => s.id !== existente.id);
        estado.pacientes.forEach((persona) => {
          persona.servicioIds = (persona.servicioIds || []).filter((identificador) => identificador !== existente.id);
        });
        almacen.addAudit("Servicio eliminado", existente.nombre, formatearCOP(existente.valor), "Eliminado");
        almacen.saveState();
        cerrar();
        mostrarToast("Servicio eliminado");
        alRepresentar();
      });
    }
  );
}

__exports.abrirServicioModal = abrirServicioModal;
},
"src/controllers/modals/index.js"(__require, __exports) {
const { abrirCitaModal } = __require("src/controllers/modals/appointments.js");
const { abrirRespaldoModal: abrirRespaldoPanel } = __require("src/controllers/modals/backup.js");
const { abrirCategoriasGastosModal: abrirCategoriaManagerModal } = __require("src/controllers/modals/categories.js");
const { abrirGastoRecurrenteModal, abrirOtroGastoModal, abrirRegistrarGastoModal } = __require("src/controllers/modals/expenses.js");
const { abrirDevolucionModal, abrirIngresoModal: abrirIngresoPanel } = __require("src/controllers/modals/income.js");
const { abrirConfirmarEliminarPersonaModal, abrirPersonaModal } = __require("src/controllers/modals/people.js");
const { abrirApartadoModal: abrirAhorrosReglaModal, abrirAporteApartadoModal: abrirAhorrosReglaContributionModal } = __require("src/controllers/modals/savings.js");
const { abrirServicioModal } = __require("src/controllers/modals/services.js");
function crearModalActions({ onRender: alRepresentar }) {
  const abrirPersona = (personaIdentificador, alGuardadoRetrollamada) =>
    abrirPersonaModal(personaIdentificador, alGuardadoRetrollamada, { onRender: alRepresentar });

  const abrirCita = (citaIdentificador, predeterminadoFecha) =>
    abrirCitaModal(citaIdentificador, predeterminadoFecha, {
      onRender: alRepresentar,
      onCreatePerson: (despuesGuardar) => abrirPersona(null, despuesGuardar)
    });

  return {
    openCitaModal: abrirCita,
    openPersonaModal: abrirPersona,
    openConfirmDeletePersonaModal: (identificador) => abrirConfirmarEliminarPersonaModal(identificador, { onRender: alRepresentar }),
    openServicioModal: (identificador) => abrirServicioModal(identificador, { onRender: alRepresentar }),
    openIngresoModal: (citaIdentificador, cobroIdentificador, periodContext = null) =>
      abrirIngresoPanel(citaIdentificador, cobroIdentificador, {
        onRender: alRepresentar,
        periodContext,
        onOpenCita: (destinoCitaIdentificador) => abrirCita(destinoCitaIdentificador)
      }),
    openDevolucionModal: (cobroIdentificador) => abrirDevolucionModal(cobroIdentificador, { onRender: alRepresentar }),
    openRegistrarGastoModal: (periodContext = null) =>
      abrirRegistrarGastoModal({ onRender: alRepresentar, periodContext }),
    openOtroGastoModal: (identificador, periodContext = null) =>
      abrirOtroGastoModal(identificador, { onRender: alRepresentar, periodContext }),
    openGastoRecurrenteModal: (identificador) => abrirGastoRecurrenteModal(identificador, { onRender: alRepresentar }),
    openCategoriasGastosModal: () => abrirCategoriaManagerModal({ onRender: alRepresentar }),
    openApartadoModal: (identificador) => abrirAhorrosReglaModal(identificador, { onRender: alRepresentar }),
    openAporteApartadoModal: (identificador) => abrirAhorrosReglaContributionModal(identificador, { onRender: alRepresentar }),
    openBackupModal: () => abrirRespaldoPanel({ onRender: alRepresentar })
  };
}

__exports.crearModalActions = crearModalActions;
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
"src/domain/reports.js"(__require, __exports) {
const { csvCell } = __require("src/core/formatters.js");
const { enRango } = __require("src/core/periods.js");
const { obtenerGastoFrecuencia, obtenerGastoTipo } = __require("src/domain/expense-display.js");
const { PERIODO_FRECUENCIA_POR_OPCION } = __require("src/config/constants.js");
const { createFinancialPeriodId } = __require("src/core/periods.js");
function construirFinanceCSV(estado, rango, periodoOpcion = null, servidorMetricas = null, periodoId = null) {
  const idPeriodo = periodoId || createFinancialPeriodId(rango.start, rango.end);
  const activoFrecuencia = PERIODO_FRECUENCIA_POR_OPCION[periodoOpcion] || null;
  const metricas = servidorMetricas || {
    ingresos: 0,
    totalGastos: 0,
    gananciaAntesDiezmo: 0,
    diezmoMonto: 0,
    diezmoProvisional: 0,
    saldoDisponible: 0
  };
  const rows = [
    ["Informe financiero FisioClara"],
    ["Desde", rango.start],
    ["Hasta", rango.end],
    ["Frecuencia aplicada", activoFrecuencia || "Todas"],
    [],
    ["Resumen", "Monto (COP)"],
    ["Ingresos cobrados", metricas.ingresos],
    ["Gastos del período", metricas.totalGastos],
    ["Ganancia antes del diezmo", metricas.gananciaAntesDiezmo],
    ["Diezmo", metricas.diezmoMonto],
    ["Saldo después del diezmo", metricas.saldoDisponible],
    ["Diezmo provisional (estimado, no definitivo)", metricas.diezmoProvisional || 0],
    ...(metricas.diezmoProvisionalBaseMonto !== null && metricas.diezmoProvisionalBaseMonto !== undefined
      ? [["Base del diezmo provisional", metricas.diezmoProvisionalBaseMonto]]
      : []),
    ...(metricas.diezmoProvisionalInicio && metricas.diezmoProvisionalFin
      ? [["Intervalo del diezmo provisional", `${metricas.diezmoProvisionalInicio} a ${metricas.diezmoProvisionalFin}`]]
      : []),
    ["Saldo estimado después del diezmo", metricas.saldoEstimado ?? metricas.saldoDisponible],
    [],
    ["Ingresos proyectados", metricas.ingresosProyectados ?? metricas.ingresos],
    ["Gastos proyectados", metricas.gastosProyectados ?? metricas.totalGastos],
    ["Resultado proyectado antes del diezmo", metricas.resultadoProyectado ?? ""],
    [],
    ["Fecha", "Movimiento", "Detalle", "Frecuencia", "Clasificación", "Medio de pago", "Monto (COP)"]
  ];

  (estado.cobros || [])
    .filter((pago) =>
      pago.periodoId ? pago.periodoId === idPeriodo : enRango(pago.fecha, rango.start, rango.end)
    )
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .forEach((pago) => {
      rows.push([
        pago.fecha,
        pago.esDevolucion ? "Devolución" : "Ingreso",
        pago.citaId ? "Pago de cita" : "Ingreso",
        "",
        "",
        pago.medio || "",
        Math.round(Number(pago.monto) || 0)
      ]);
    });

  (estado.otrosGastos || [])
    .filter((gasto) => {
      const fecha = gasto.estadoPago === "pendiente"
        ? gasto.fechaOcurrencia || gasto.fecha
        : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
      return gasto.periodoId
        ? gasto.periodoId === idPeriodo
        : enRango(fecha, rango.start, rango.end);
    })
    .sort((a, b) => {
      const fechaA = a.estadoPago === "pendiente" ? a.fechaOcurrencia || a.fecha : a.fechaPago || a.fechaOcurrencia || a.fecha;
      const fechaB = b.estadoPago === "pendiente" ? b.fechaOcurrencia || b.fecha : b.fechaPago || b.fechaOcurrencia || b.fecha;
      return fechaA.localeCompare(fechaB);
    })
    .forEach((gasto) => {
      const fecha = gasto.estadoPago === "pendiente"
        ? gasto.fechaOcurrencia || gasto.fecha
        : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
      rows.push([
        fecha,
        gasto.estadoPago === "pendiente" ? "Gasto pendiente" : "Gasto",
        gasto.categoria || "Sin categoría",
        obtenerGastoFrecuencia(estado, gasto),
        obtenerGastoTipo(estado, gasto),
        "",
        -Math.round(Number(gasto.valor) || 0)
      ]);
    });

  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}

__exports.construirFinanceCSV = construirFinanceCSV;
},
"src/presenters/money.js"(__require, __exports) {
const { GASTO_FREQUENCIES, PERIODO_FRECUENCIA_POR_OPCION, PERIODO_OPCIONES } = __require("src/config/constants.js");
const { formatearCOP } = __require("src/core/formatters.js");
const { diferenciaDiasISO, formatearFechaCorto, resolverPeriodoRango } = __require("src/core/periods.js");
const { obtenerCitaServicioIds } = __require("src/domain/appointments.js");
const { obtenerGastoFrecuencia, obtenerGastoTipo } = __require("src/domain/expense-display.js");
const { obtenerMontoRecibidoForCita } = __require("src/domain/payments.js");
const { mismosAjustesPorPeriodo } = __require("src/core/period-config.js");
const { crearContextoPeriodo, movimientoPerteneceAlPeriodo } = __require("src/core/financial-periods.js");
function crearRangoResolver(estado, periodoOrigen) {
  const referenciaFecha = estado.config.selectorGlobal.fechaReferencia || estado.meta.hoyISO;

  return function obtenerActivoRango(modClave) {
    const moduloConfiguracion = estado.config.periodicidades?.[modClave];
    const globalConfiguracion = estado.config.selectorGlobal;
    const clavesConfiguracion = [
      "opcion",
      "modoPeriodo",
      "intervalo",
      "fechaAncla",
      "customStart",
      "customEnd"
    ];
    const sameConfiguracion =
      moduloConfiguracion &&
      clavesConfiguracion.every(
        (clave) => (moduloConfiguracion[clave] ?? null) === (globalConfiguracion[clave] ?? null)
      ) &&
      mismosAjustesPorPeriodo(
        moduloConfiguracion?.ajustesPorPeriodo,
        globalConfiguracion.ajustesPorPeriodo
      );
    const usarOwn = periodoOrigen === "propio" && moduloConfiguracion && !sameConfiguracion;
    const configuracion = usarOwn ? moduloConfiguracion : globalConfiguracion;

    return {
      config: configuracion,
      range: resolverPeriodoRango(configuracion, referenciaFecha),
      isOwn: Boolean(usarOwn),
      hasDifferentOwn: Boolean(moduloConfiguracion && !sameConfiguracion),
      ownLabel: moduloConfiguracion ? moduloConfiguracion.opcion : ""
    };
  };
}

function crearIngresoModelo(estado, obtenerActivoRango, servidorMetricas) {
  const informacion = obtenerActivoRango("ingresos");
  const contextoPeriodo = crearContextoPeriodo(informacion.config, informacion.range);
  const cobros = (estado.cobros || [])
    .filter((pago) => movimientoPerteneceAlPeriodo(pago, contextoPeriodo, pago.fecha))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  const metricas = servidorMetricas || {
    ingresos: 0,
    ingresosPorMedio: [],
    pendienteCobro: 0,
    citasPendientesCobro: [],
    cobrosCount: 0,
    activeFrequency: null
  };
  const citasPendientes = [...metricas.citasPendientesCobro]
    .sort((a, b) => (a.fecha + a.inicio).localeCompare(b.fecha + b.inicio))
    .map((cita) => {
      const servicioResumen = obtenerCitaServicioIds(cita)
        .map((identificador) => (estado.servicios || []).find((s) => s.id === identificador)?.nombre)
        .filter(Boolean)
        .join(" · ");
      const recibido = obtenerMontoRecibidoForCita(estado.cobros, cita.id);
      return {
        ...cita,
        personName:
          (estado.pacientes || []).find((persona) => persona.id === cita.pacienteId)?.nombre || "Cliente",
        serviceSummary: servicioResumen,
        received: recibido
      };
    });

  return {
    tab: "ingresos",
    info: informacion,
    periodContext: contextoPeriodo,
    cobros,
    metrics: metricas,
    citasPendientes
  };
}

function crearGastoModelo(estado, frecuencia, servidorMetricas) {
  const configuracion = estado.config.selectorGlobal;
  const rango = resolverPeriodoRango(configuracion, configuracion.fechaReferencia || estado.meta.hoyISO);
  const contextoPeriodo = crearContextoPeriodo(configuracion, rango);
  const otroGastos = (estado.otrosGastos || [])
    .filter((gasto) => {
      const fecha = gasto.estadoPago === "pendiente"
        ? gasto.fechaOcurrencia || gasto.fecha
        : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
      return movimientoPerteneceAlPeriodo(gasto, contextoPeriodo, fecha);
    })
    .filter((gasto) => frecuencia === "Todos" || obtenerGastoFrecuencia(estado, gasto) === frecuencia)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  const movimientos = otroGastos.map((gasto) => ({
      id: gasto.id,
      date: gasto.estadoPago === "pendiente"
        ? gasto.fechaOcurrencia || gasto.fecha
        : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha,
      value: gasto.valor,
      title: gasto.categoria,
      frequency: obtenerGastoFrecuencia(estado, gasto),
      expenseType: obtenerGastoTipo(estado, gasto),
      paymentStatus: gasto.estadoPago || "pagado",
      detail: gasto.nota || ""
    })).sort((a, b) => b.date.localeCompare(a.date));
  const unidadesFrecuencia = {
    Diario: "día(s)",
    Semanal: "semana(s)",
    Quincenal: "quincena(s)",
    Mensual: "mes(es)",
    Trimestral: "trimestre(s)",
    Semestral: "semestre(s)",
    Anual: "año(s)"
  };
  const programaciones = (estado.gastosRecurrentes || [])
    .map((programacion) => ({
      id: programacion.id,
      name: programacion.nombre,
      category: programacion.categoria,
      cadence: `Cada ${programacion.intervalo} ${unidadesFrecuencia[programacion.frecuencia]}`,
      amount: formatearCOP(programacion.valor),
      amountType: programacion.tipoImporte === "variable" ? "Monto variable" : "Monto fijo",
      dateRange: `${formatearFechaCorto(programacion.fechaInicio)}${
        programacion.fechaFin ? ` – ${formatearFechaCorto(programacion.fechaFin)}` : " · Sin fecha final"
      }`,
      status: programacion.estado,
      statusLabel: programacion.estado === "activa"
        ? "Activa"
        : programacion.estado === "suspendida" ? "Suspendida" : "Finalizada",
      statusClass: programacion.estado === "activa" ? "badge-green" : "badge-indigo",
      toggleLabel: programacion.estado === "activa" ? "Suspender" : "Reanudar",
      canToggle: programacion.estado !== "finalizada",
      occurrenceCount: (programacion.ocurrencias || []).filter((ocurrencia) => !ocurrencia.omitida).length
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  const periodoFrecuencia = PERIODO_FRECUENCIA_POR_OPCION[configuracion.opcion] || null;
  const periodoMatchedMetricas = servidorMetricas || {
    totalGastos: 0,
    gastosPorFrecuencia: {},
    gastosPorCategoriaYFrecuencia: {},
    gastosPorTipoYFrecuencia: {},
    totalGastosPendientes: 0
  };
  const gastosPendientes = periodoMatchedMetricas.totalGastosPendientes || 0;
  const frecuenciaTotals = periodoMatchedMetricas.gastosPorFrecuencia || {};
  const categoriaTotals = periodoMatchedMetricas.gastosPorCategoriaYFrecuencia || {};
  const tipoTotals = frecuencia === "Todos"
    ? { Trabajo: periodoMatchedMetricas.totalGastosTrabajo || 0, Personal: periodoMatchedMetricas.totalGastosPersonales || 0, "Sin clasificar": periodoMatchedMetricas.totalGastosSinClasificar || 0 }
    : periodoMatchedMetricas.gastosPorTipoYFrecuencia?.[frecuencia] || { Trabajo: 0, Personal: 0, "Sin clasificar": 0 };
  const seleccionadoCategorias = frecuencia === "Todos"
    ? periodoMatchedMetricas.gastosPorCategoria || {}
    : categoriaTotals[frecuencia] || {};
  const total = frecuencia === "Todos"
    ? periodoMatchedMetricas.totalGastos || 0
    : frecuenciaTotals[frecuencia] || 0;
  return {
    tab: "gastos",
    config: configuracion,
    range: rango,
    periodContext: contextoPeriodo,
    scopeOptions: PERIODO_OPCIONES,
    scope: configuracion.opcion,
    periodFrequency: periodoFrecuencia,
    periodMatchedTotal: periodoMatchedMetricas.totalGastos,
    frequency: frecuencia,
    frequencyOptions: ["Todos", ...GASTO_FREQUENCIES],
    total,
    typeSummary: Object.entries(tipoTotals).map(([etiqueta, monto]) => ({
      label: etiqueta,
      amount: formatearCOP(monto)
    })),
    categoryTotals: Object.entries(seleccionadoCategorias).sort(([a], [b]) => a.localeCompare(b, "es")),
    movements: movimientos,
    scheduledExpenses: programaciones,
    hasScheduledExpenses: programaciones.length > 0,
    emptyMovements:
      frecuencia === "Todos"
        ? `No hay gastos registrados en ${rango.label}.`
        : `No hay gastos de frecuencia ${frecuencia.toLowerCase()} en ${rango.label}.`,
    hasPendingExpenses: gastosPendientes > 0,
    pendingExpenses: formatearCOP(gastosPendientes)
  };
}

function crearApartmentsModelo(estado, obtenerActivoRango, servidorMetricas) {
  const informacion = obtenerActivoRango("apartados");
  const metricas = servidorMetricas || {
    ingresos: 0,
    totalGastos: 0,
    gananciaAntesDiezmo: 0,
    diezmoReglaConfigurada: false,
    diezmoTipo: null,
    diezmoPorcentaje: 0,
    diezmoBaseMonto: 0,
    diezmoMonto: 0,
    saldoDisponible: 0,
    saldoTrasApartados: 0,
    apartadosDetalle: [],
    apartadosTotal: 0,
    apartadosPendientes: 0
  };
  const diezmo = (estado.apartados || []).find(
    (elemento) => elemento.id === "apa_diezmo" || (elemento.nombre || "").trim().toLocaleLowerCase() === "diezmo"
  );
  const diezmoConfiguracion = diezmo
    ? {
        id: diezmo.id,
        name: diezmo.nombre || "Diezmo",
        value: diezmo.tipo === "porcentaje" ? `${diezmo.valor}%` : formatearCOP(diezmo.valor),
        frequency: diezmo.frecuencia || "Mensual",
        status: diezmo.estado || "activa"
      }
    : null;
  const diezmoDeducciones = (diezmo?.deducciones || [])
    .filter((elemento) => elemento.inicio <= informacion.range.end && elemento.fin >= informacion.range.start)
    .sort((a, b) => b.inicio.localeCompare(a.inicio))
    .map((elemento) => ({
      id: elemento.id,
      range: `${formatearFechaCorto(elemento.inicio)} – ${formatearFechaCorto(elemento.fin)}`,
      status: elemento.estado || "definitivo",
      amount: formatearCOP(elemento.monto),
      base: formatearCOP(elemento.gananciaNeta),
      percentage: elemento.porcentaje === null ? "Monto fijo" : `${elemento.porcentaje}%`
    }));

  return {
    tab: "apartados",
    info: informacion,
    metrics: metricas,
    titheConfiguration: diezmoConfiguracion,
    titheDeductions: diezmoDeducciones,
    hasTitheDeductions: diezmoDeducciones.length > 0,
    otherApartmentsTotal: metricas.apartadosTotal
  };
}

function crearAnalisisModelo(estado, servidorMetricas, anteriorMetricas) {
  const configuracion = estado.config.selectorGlobal;
  const rango = resolverPeriodoRango(configuracion, configuracion.fechaReferencia || estado.meta.hoyISO);
  const metricas = servidorMetricas || {
    ingresos: 0,
    totalGastos: 0,
    totalGastosTrabajo: 0,
    totalGastosPersonales: 0,
    totalGastosSinClasificar: 0,
    diezmoMonto: 0,
    diezmoProvisional: 0,
    diezmoReglaConfigurada: false,
    diezmoTipo: null,
    diezmoPorcentaje: 0,
    diezmoBaseMonto: 0,
    saldoDisponible: 0,
    gananciaAntesDiezmo: 0,
    resultadoReal: 0,
    resultadoProyectado: 0,
    ingresosProyectados: 0,
    gastosProyectados: 0,
    ingresosPorMedio: [],
    cobrosCount: 0,
    pendienteCobro: 0,
    citasPendientesCobro: [],
    citasCount: 0,
    citasRealizadasCount: 0,
    activeFrequency: null
  };
  const anterior = anteriorMetricas || { ingresos: 0 };
  const totalDias = Math.max(1, diferenciaDiasISO(rango.start, rango.end) + 1);
  const esEnProgress = estado.meta.hoyISO >= rango.start && estado.meta.hoyISO <= rango.end;
  const transcurridoDias = esEnProgress ? Math.max(1, diferenciaDiasISO(rango.start, estado.meta.hoyISO) + 1) : totalDias;
  const ingresoDiferencia = metricas.ingresos - anterior.ingresos;
  const comparacionEtiqueta =
    esEnProgress && transcurridoDias < totalDias
      ? `En curso · día ${transcurridoDias} de ${totalDias}`
      : anterior.ingresos > 0
      ? `${ingresoDiferencia >= 0 ? "+" : ""}${Math.round((ingresoDiferencia / anterior.ingresos) * 100)}% vs. anterior`
        : "Sin base previa";

  const maxBarra = Math.max(
    1,
    metricas.ingresos,
    metricas.totalGastos,
    Math.max(0, metricas.diezmoMonto + (metricas.diezmoProvisional || 0)),
    Math.max(0, metricas.saldoEstimado ?? metricas.saldoDisponible)
  );
  const barraHeight = (valor) => Math.max(8, Math.round((Math.max(0, valor) / maxBarra) * 82));

  return {
    tab: "resumen",
    config: configuracion,
    range: rango,
    metrics: metricas,
    comparisonLabel: comparacionEtiqueta,
    barHeight: {
      income: barraHeight(metricas.ingresos),
      expenses: barraHeight(metricas.totalGastos),
      tithe: barraHeight(metricas.diezmoMonto + (metricas.diezmoProvisional || 0)),
      available: barraHeight(metricas.saldoEstimado ?? metricas.saldoDisponible)
    }
  };
}

function crearMoneyModelo(estado, {
  tab: pestana,
  periodSource: periodoOrigen,
  expenseFrequency: gastoFrecuencia,
  serverMetrics: servidorMetricas = null,
  previousMetrics: anteriorMetricas = null
}) {
  const obtenerActivoRango = crearRangoResolver(estado, periodoOrigen);
  const modelo =
    pestana === "ingresos"
      ? crearIngresoModelo(estado, obtenerActivoRango, servidorMetricas)
      : pestana === "gastos"
        ? crearGastoModelo(estado, gastoFrecuencia, servidorMetricas)
        : pestana === "apartados"
          ? crearApartmentsModelo(estado, obtenerActivoRango, servidorMetricas)
          : crearAnalisisModelo(estado, servidorMetricas, anteriorMetricas);

  const configuracionPeriodo = modelo.config || modelo.info.config;
  const rangoPeriodo = modelo.range || modelo.info.range;
  modelo.periodContext ||= crearContextoPeriodo(configuracionPeriodo, rangoPeriodo);
  modelo.periodClosed = estado.periodosFinancieros?.some(
    (periodo) => periodo.id === modelo.periodContext.id && periodo.estado === "cerrado"
  ) || false;
  modelo.activeRange = modelo.range || modelo.info.range;
  modelo.showTodayButton = estado.meta.hoyISO < modelo.activeRange.start || estado.meta.hoyISO > modelo.activeRange.end;
  modelo.periodOptions = PERIODO_OPCIONES;
  modelo.formatCOP = formatearCOP;
  modelo.formatDateShort = formatearFechaCorto;
  return modelo;
}

__exports.crearMoneyModelo = crearMoneyModelo;
},
"src/views/money.js"(__require, __exports) {
const { MONEY_PESTANA_LABELS } = __require("src/config/constants.js");
const { formatearFechaCorto } = __require("src/core/periods.js");
const { representarPlantilla } = __require("src/core/templates.js");
const { representarPersonalizacionPeriodo } = __require("src/core/period-config.js");
const { representarNavegacionPeriodo } = __require("src/views/period-navigation.js");
function periodoNavegacion(rango, configuracion, mostrarHoyBoton = false) {
  return representarNavegacionPeriodo(rango, configuracion, mostrarHoyBoton, "Navegación del período");
}

function controlCierrePeriodo(modelo) {
  return modelo.periodClosed
    ? '<div class="callout callout-info period-close-status">Período cerrado · <a href="/historial">Ver historial</a></div>'
    : '<button type="button" class="btn-sm btn-soft period-close-button" data-close-financial-period>Cerrar y guardar período</button>';
}

function periodoCarousel(configuracion, section, opciones) {
  return representarPlantilla("periodCarousel", {
    section,
    periodCustomization: representarPersonalizacionPeriodo(configuracion),
    options: opciones.map((opcion) => ({
      ...opcion,
      active: configuracion.opcion === opcion.id
    }))
  });
}

function formatearCompactoGraficaEtiqueta(monto, formatearCOP) {
  const abs = Math.abs(Math.round(monto || 0));
  if (abs === 0) return "$0";
  if (abs >= 1000000) return `${monto < 0 ? "-" : ""}$${(abs / 1000000).toFixed(1).replace(".0", "")}M`;
  if (abs >= 10000) return `${monto < 0 ? "-" : ""}$${Math.round(abs / 1000)}k`;
  return formatearCOP(monto);
}

function representarIngreso(modelo) {
  const {
    info: informacion,
    showTodayButton: mostrarHoyBoton,
    metrics: metricas,
    citasPendientes,
    cobros,
    formatCOP: formatearCOP,
    formatDateShort: formatearFechaCorto,
    periodOptions: periodoOpciones
  } = modelo;

  const pagoMethodsBreakdown = (metricas.ingresosPorMedio || []).map((elemento) => ({
    method: elemento.method,
    totalFormatted: formatearCOP(elemento.total),
    countLabel: `${elemento.count} ${elemento.count === 1 ? "mov." : "movs."}`,
    hasMoney: elemento.total > 0
  }));

  return {
    periodCarousel: periodoCarousel(informacion.config, "Ingresos", periodoOpciones),
    periodNavigation: periodoNavegacion(informacion.range, informacion.config, mostrarHoyBoton),
    periodCloseControl: controlCierrePeriodo(modelo),
    incomeTotal: formatearCOP(metricas.ingresos),
    paymentCount: `${cobros.length} ${cobros.length === 1 ? "cobro recibido" : "cobros recibidos"}`,
    paymentCountNumber: cobros.length,
    paymentMethodsBreakdown: pagoMethodsBreakdown,
    hasMethodBreakdown: pagoMethodsBreakdown.length > 0,
    pendingTotal: formatearCOP(metricas.pendienteCobro),
    pendingCount: citasPendientes.length,
    hasPending: citasPendientes.length > 0,
    pendingRows: citasPendientes.map((cita) => ({
      id: cita.id,
      personName: cita.personName,
      status: cita.estado,
      date: formatearFechaCorto(cita.fecha),
      start: cita.inicio,
      place: cita.lugar,
      serviceSummary: cita.serviceSummary || "",
      hasPartialPayment: cita.received > 0,
      receivedFormatted: formatearCOP(cita.received),
      balance: formatearCOP(cita.saldoPendiente)
    })),
    hasPayments: cobros.length > 0,
    payments: cobros.map((pago) => ({
      id: pago.id,
      payer: pago.pagador,
      isRefund: Boolean(pago.esDevolucion),
      isAppointmentPayment: !pago.esDevolucion && Boolean(pago.citaId),
      date: formatearFechaCorto(pago.fecha),
      method: pago.medio,
      note: pago.nota || "",
      amountClass: pago.monto < 0 ? "val-rose" : "val-primary",
      amountLabel: `${pago.monto >= 0 ? "+" : ""}${formatearCOP(pago.monto)}`
    })),
    rangeLabel: informacion.range.label
  };
}

function representarGastos(modelo) {
  const {
    scopeOptions: alcanceOpciones,
    scope: alcance,
    config: configuracion,
    range: rango,
    showTodayButton: mostrarHoyBoton,
    periodFrequency: periodoFrecuencia,
    periodMatchedTotal: periodoMatchedTotal,
    frequency: frecuencia,
    frequencyOptions: frecuenciaOpciones,
    total,
    categoryTotals: categoriaTotals,
    typeSummary: tipoResumen,
    movements: movimientos,
    hasPendingExpenses,
    pendingExpenses,
    emptyMovements: vacioMovimientos,
    scheduledExpenses: programaciones,
    hasScheduledExpenses: tieneGastosProgramados,
    formatCOP: formatearCOP,
    formatDateShort: formatearFechaCorto
  } = modelo;

  const breakdownRows = [];
  categoriaTotals.forEach(([etiqueta, monto]) => breakdownRows.push({ label: etiqueta, amount: formatearCOP(monto) }));

  return {
    scopeCarousel: representarPlantilla("expenseScopeCarousel", {
      periodCustomization: representarPersonalizacionPeriodo(configuracion),
      options: alcanceOpciones.map((opcion) => ({ ...opcion, active: alcance === opcion.id }))
    }),
    periodNavigation: periodoNavegacion(rango, configuracion, mostrarHoyBoton),
    periodCloseControl: controlCierrePeriodo(modelo),
    expenseSummaryLabel: frecuencia === "Todos" ? "Total real del período" : `Subtotal por frecuencia · ${frecuencia}`,
    expenseSummaryNote: periodoFrecuencia
      ? `Los resultados reales incluyen los gastos pagados correspondientes a este período (${formatearCOP(periodoMatchedTotal)}).`
      : "El filtro por frecuencia cambia el subtotal mostrado.",
    expenseTotal: formatearCOP(total),
    breakdownRows,
    typeSummary: tipoResumen,
    hasBreakdown: breakdownRows.length > 0,
    rangeLabel: rango.label,
    movementCount: movimientos.length,
    frequencyOptions: frecuenciaOpciones.map((etiqueta) => ({ label: etiqueta, active: frecuencia === etiqueta })),
    hasMovements: movimientos.length > 0,
    hasPendingExpenses,
    pendingExpenses,
    hasScheduledExpenses: tieneGastosProgramados,
    scheduledExpenseCount: programaciones.length,
    scheduledExpenses: programaciones.map((programacion) => ({
      ...programacion,
      recurrenceSummary: `${programacion.cadence} · ${programacion.dateRange}`,
      occurrenceSummary: `${programacion.occurrenceCount} ${
        programacion.occurrenceCount === 1 ? "gasto generado" : "gastos generados"
      }`
    })),
    movements: movimientos.map((movimiento) => ({
      id: movimiento.id,
      title: movimiento.title,
      badgeClass: "badge-indigo",
      frequency: movimiento.frequency,
      expenseType: movimiento.expenseType || "Trabajo",
      isPending: movimiento.paymentStatus === "pendiente",
      date: formatearFechaCorto(movimiento.date),
      detail: movimiento.detail,
      value: formatearCOP(movimiento.value)
    })),
    emptyMovements: vacioMovimientos
  };
}

function representarApartments(modelo) {
  const {
    info: informacion,
    showTodayButton: mostrarHoyBoton,
    metrics: metricas,
    otherApartmentsTotal: otroApartmentsTotal,
    titheConfiguration: diezmoConfiguracion,
    formatCOP: formatearCOP,
    periodOptions: periodoOpciones,
    titheDeductions: diezmoDeducciones,
    hasTitheDeductions: tieneDiezmoDeducciones
  } = modelo;
  const freqEtiqueta = metricas.activeFrequency || "del período";
  const provisionalDiezmo = Number(metricas.diezmoProvisional) || 0;
  const tieneProvisionalDiezmo = provisionalDiezmo > 0;
  const saldoEstimado = metricas.saldoEstimado ?? metricas.saldoDisponible;
  const provisionalIntervalo = metricas.diezmoProvisionalInicio && metricas.diezmoProvisionalFin
    ? `${formatearFechaCorto(metricas.diezmoProvisionalInicio)}–${formatearFechaCorto(metricas.diezmoProvisionalFin)}`
    : "";
  const provisionalBase = metricas.diezmoTipo === "porcentaje" && Number.isFinite(metricas.diezmoProvisionalBaseMonto)
    ? `${metricas.diezmoPorcentaje}% de ganancia ${formatearCOP(metricas.diezmoProvisionalBaseMonto)}`
    : "monto fijo configurado";
  const resumenRows = [
    { label: "Ingresos cobrados (Agenda)", value: formatearCOP(metricas.ingresos), valueClass: "val-primary", rowClass: "" },
    { label: `− Gastos del período (${freqEtiqueta})`, value: `− ${formatearCOP(metricas.totalGastos)}`, valueClass: "val-rose", rowClass: "" },
    { label: "= Ganancia antes del diezmo", value: formatearCOP(metricas.gananciaAntesDiezmo), valueClass: "", rowClass: "" },
    {
      label: `− ${tieneProvisionalDiezmo ? "Diezmo definitivo" : `Diezmo${
        metricas.diezmoReglaConfigurada
          ? ` (${metricas.diezmoTipo === "porcentaje" ? `${metricas.diezmoPorcentaje}%` : "monto fijo"})`
          : " (sin regla)"
      }`}`,
      value: `− ${formatearCOP(metricas.diezmoMonto)}`,
      valueClass: "val-indigo",
      rowClass: "apartments-summary-row-divider"
    },
    ...(tieneProvisionalDiezmo
      ? [{
          label: `− Diezmo provisional (estimado, aún no definitivo) · ${provisionalBase}${provisionalIntervalo ? ` · ${provisionalIntervalo}` : ""}`,
          value: `− ${formatearCOP(provisionalDiezmo)}`,
          valueClass: "val-indigo",
          rowClass: ""
        }]
      : []),
    {
      label: `= Ganancia ${tieneProvisionalDiezmo ? "estimada" : "neta"} después del diezmo`,
      value: formatearCOP(saldoEstimado),
      valueClass: "",
      rowClass: "apartments-summary-row-divider"
    },
    { label: "− Otros apartados", value: `− ${formatearCOP(otroApartmentsTotal)}`, valueClass: "val-indigo", rowClass: "" },
  ];

  return {
    periodCarousel: periodoCarousel(informacion.config, "Apartados", periodoOpciones),
    periodNavigation: periodoNavegacion(informacion.range, informacion.config, mostrarHoyBoton),
    periodCloseControl: controlCierrePeriodo(modelo),
    apartmentCallout: metricas.diezmoReglaConfigurada
      ? `el diezmo se calcula con la regla configurada (${metricas.diezmoTipo === "porcentaje" ? `${metricas.diezmoPorcentaje}%` : "monto fijo"}) sobre los ingresos menos los gastos del período con frecuencia ${freqEtiqueta}.`
      : `no hay una regla de diezmo configurada. Crea una regla para que se calcule después de restar los gastos con frecuencia ${freqEtiqueta}.`,
    apartmentSummaryRows: resumenRows,
    availableAfterApartments: formatearCOP(metricas.saldoTrasApartados),
    plannedApartments: formatearCOP(metricas.apartadosTotal),
    pendingApartments: formatearCOP(metricas.apartadosPendientes),
    availableBalance: formatearCOP(saldoEstimado),
    hasTitheConfiguration: Boolean(diezmoConfiguracion),
    titheConfigurationValue: diezmoConfiguracion?.value || "Sin configurar",
    titheConfigurationMeta: diezmoConfiguracion
      ? `${diezmoConfiguracion.frequency} · ${diezmoConfiguracion.status}`
      : "Configura el porcentaje y la frecuencia de aplicación",
    titheDeductions: diezmoDeducciones,
    hasTitheDeductions: tieneDiezmoDeducciones,
    ruleCount: metricas.apartadosDetalle.length,
    hasRules: metricas.apartadosDetalle.length > 0,
    rules: metricas.apartadosDetalle.map((apartment) => {
      const baseEtiqueta =
        apartment.base === "d"
          ? `sobre ganancia después del diezmo (${formatearCOP(apartment.baseMonto)})`
          : apartment.base === "c" || apartment.base === "b"
            ? `sobre ganancia antes del diezmo (${formatearCOP(apartment.baseMonto)})`
            : `sobre ingresos brutos (${formatearCOP(apartment.baseMonto)})`;
      const percent =
        apartment.debia > 0
          ? Math.min(100, Math.round((apartment.entregado / apartment.debia) * 100))
          : apartment.entregado > 0
            ? 100
            : 0;
      const esUpAFecha = apartment.falta === 0 && (apartment.debia > 0 || apartment.entregado > 0);
      return {
        id: apartment.id,
        name: apartment.nombre,
        destination: apartment.destino,
        ruleValue: apartment.tipo === "porcentaje" ? `${apartment.valor}%` : formatearCOP(apartment.valor),
        due: formatearCOP(apartment.debia),
        formula:
          apartment.tipo === "porcentaje"
            ? `${apartment.valor} % ${baseEtiqueta}`
            : `Monto fijo del período (${formatearCOP(apartment.valor)})`,
        delivered: formatearCOP(apartment.entregado),
        remaining: formatearCOP(apartment.falta),
        percent,
        progressLabel: `${percent}% separado`,
        progressStyle: `width:${percent}%`,
        statusLabel: esUpAFecha ? "Al día ✓" : apartment.debia > 0 ? "Por separar" : "Sin monto aún",
        statusBadgeClass: esUpAFecha ? "badge-green" : "badge-indigo"
      };
    })
  };
}

function representarAnalisis(modelo) {
  const { config: configuracion, range: rango, showTodayButton: mostrarHoyBoton, metrics: metricas, comparisonLabel: comparacionEtiqueta, barHeight: barraHeight, formatCOP: formatearCOP, periodOptions: periodoOpciones } = modelo;
  const provisionalDiezmo = Number(metricas.diezmoProvisional) || 0;
  const diezmoTotal = metricas.diezmoMonto + provisionalDiezmo;
  const saldoEstimado = metricas.saldoEstimado ?? metricas.saldoDisponible;
  const provisionalIntervalo = metricas.diezmoProvisionalInicio && metricas.diezmoProvisionalFin
    ? `${formatearFechaCorto(metricas.diezmoProvisionalInicio)}–${formatearFechaCorto(metricas.diezmoProvisionalFin)}`
    : "";
  const provisionalBase = metricas.diezmoTipo === "porcentaje" && Number.isFinite(metricas.diezmoProvisionalBaseMonto)
    ? `${metricas.diezmoPorcentaje}% de ganancia ${formatearCOP(metricas.diezmoProvisionalBaseMonto)}`
    : "monto fijo configurado";
  const diezmoEtiqueta = !metricas.diezmoReglaConfigurada
    ? "Sin regla"
    : metricas.diezmoTipo === "porcentaje"
      ? `Diezmo ${metricas.diezmoPorcentaje}%`
      : "Diezmo";

  const barraValues = [
    {
      x: 28,
      textX: 49,
      height: barraHeight.income,
      label: "Ingresos",
      valueLabel: formatearCompactoGraficaEtiqueta(metricas.ingresos, formatearCOP),
      color: "var(--primary)"
    },
    {
      x: 104,
      textX: 125,
      height: barraHeight.expenses,
      label: "Gastos",
      valueLabel: formatearCompactoGraficaEtiqueta(metricas.totalGastos, formatearCOP),
      color: "var(--rose)"
    },
    {
      x: 180,
      textX: 201,
      height: barraHeight.tithe,
      label: provisionalDiezmo > 0 ? "Diezmo est." : diezmoEtiqueta,
      valueLabel: formatearCompactoGraficaEtiqueta(diezmoTotal, formatearCOP),
      color: "var(--indigo)"
    },
    {
      x: 256,
      textX: 277,
      height: barraHeight.available,
      label: provisionalDiezmo > 0 ? "Estimado" : "Disponible",
      valueLabel: formatearCompactoGraficaEtiqueta(saldoEstimado, formatearCOP),
      color: "var(--green)"
    }
  ].map((barra) => ({
    ...barra,
    y: 96 - barra.height,
    valueY: 96 - barra.height - 5
  }));

  const metodoHint = (metricas.ingresosPorMedio || [])
    .filter((m) => m.total !== 0)
    .map((m) => `${m.method} ${formatearCOP(m.total)}`)
    .join(" · ");

  const freqEtiqueta = metricas.activeFrequency || "del período";
  const indicators = [
    {
      name: "Ingresos del período",
      value: formatearCOP(metricas.ingresos),
      valueClass: "val-primary",
      hint: metodoHint || `${metricas.cobrosCount} cobros recibidos`
    },
    {
      name: `Gastos (${freqEtiqueta})`,
      value: formatearCOP(metricas.totalGastos),
      valueClass: "val-rose",
      hint: `Trabajo ${formatearCOP(metricas.totalGastosTrabajo)} · Personal ${formatearCOP(metricas.totalGastosPersonales)} · Sin clasificar ${formatearCOP(metricas.totalGastosSinClasificar)}`
    },
    {
      name: "Ganancia antes del diezmo",
      value: formatearCOP(metricas.gananciaAntesDiezmo),
      hint: `Ingresos cobrados − gastos (${freqEtiqueta})`
    },
    {
      name: "Resultado real antes del diezmo",
      value: formatearCOP(metricas.resultadoReal ?? metricas.gananciaAntesDiezmo),
      valueClass: "val-primary",
      hint: "Solo cobros recibidos y gastos efectivamente pagados"
    },
    {
      name: "Proyección antes del diezmo",
      value: formatearCOP(metricas.resultadoProyectado),
      valueClass: "val-indigo",
      hint: `${formatearCOP(metricas.ingresosProyectados)} recibidos y por cobrar − ${formatearCOP(metricas.gastosProyectados)} pagados y registrados pendientes de pago`
    },
    {
      name: !metricas.diezmoReglaConfigurada
        ? "Diezmo (sin regla)"
        : metricas.diezmoTipo === "porcentaje"
          ? `Diezmo definitivo (${metricas.diezmoPorcentaje}%)`
          : "Diezmo definitivo (monto fijo)",
      value: formatearCOP(metricas.diezmoMonto),
      valueClass: "val-indigo",
      hint: !metricas.diezmoReglaConfigurada
        ? "Configura una regla en Apartados para calcularlo"
        : metricas.diezmoTipo === "porcentaje"
          ? `${metricas.diezmoPorcentaje}% sobre la ganancia de los intervalos cerrados (${formatearCOP(metricas.diezmoBaseMonto)})`
          : `Monto fijo de los intervalos cerrados (${formatearCOP(metricas.diezmoMonto)})`
    },
    ...(provisionalDiezmo > 0
      ? [{
          name: "Diezmo provisional (estimado, aún no definitivo)",
          value: formatearCOP(provisionalDiezmo),
          valueClass: "val-indigo",
          hint: `Estimación ${metricas.diezmoFrecuencia || "del intervalo abierto"}${provisionalIntervalo ? ` ${provisionalIntervalo}` : ""}: ${provisionalBase}`
        }]
      : []),
    {
      name: "Citas pendientes",
      value: formatearCOP(metricas.pendienteCobro),
      hint: `${metricas.citasPendientesCobro.length} por cobrar en Agenda`
    },
    {
      name: "Citas realizadas",
      value: metricas.citasRealizadasCount,
      hint: `De ${metricas.citasCount} en el período`
    },
    {
      name: `Ganancia ${provisionalDiezmo > 0 ? "estimada" : "neta"} después del diezmo`,
      value: formatearCOP(saldoEstimado),
      valueClass: "val-primary",
      wide: true,
      hint: `Ganancia antes del diezmo (${formatearCOP(metricas.gananciaAntesDiezmo)}) − ${
        !metricas.diezmoReglaConfigurada
          ? "diezmo sin regla"
          : metricas.diezmoTipo === "porcentaje"
            ? `Diezmo ${metricas.diezmoPorcentaje}%`
            : "Diezmo fijo"
      } (${formatearCOP(metricas.diezmoMonto)})${
        provisionalDiezmo > 0 ? ` − provisional (${formatearCOP(provisionalDiezmo)})` : ""
      }`
    }
  ];

  return {
    periodCarousel: periodoCarousel(configuracion, "Análisis", periodoOpciones),
    periodNavigation: periodoNavegacion(rango, configuracion, mostrarHoyBoton),
    periodCloseControl: controlCierrePeriodo(modelo),
    comparisonLabel: comparacionEtiqueta,
    hasComparisonData: metricas.ingresos > 0 || metricas.totalGastos > 0,
    bars: barraValues,
    indicators: indicators.map((elemento) => ({
      ...elemento,
      valueClass: elemento.valueClass || ""
    }))
  };
}

function representarMoneyVista(modelo) {
  const labels = MONEY_PESTANA_LABELS;
  const tabs = Object.entries(labels).map(([identificador, etiqueta]) => ({
    id: identificador,
    label: etiqueta,
    active: modelo.tab === identificador
  }));

  const vista = {
    tabs,
    metricsUnavailable: Boolean(modelo.metricsUnavailable),
    showIncome: modelo.tab === "ingresos",
    showExpenses: modelo.tab === "gastos",
    showApartments: modelo.tab === "apartados",
    showSummary: modelo.tab === "resumen"
  };

  Object.assign(
    vista,
    modelo.tab === "ingresos"
      ? representarIngreso(modelo)
      : modelo.tab === "gastos"
        ? representarGastos(modelo)
        : modelo.tab === "apartados"
          ? representarApartments(modelo)
          : representarAnalisis(modelo)
  );

  return representarPlantilla("money", vista);
}

__exports.representarMoneyVista = representarMoneyVista;
},
"src/controllers/money.js"(__require, __exports) {
const { MONEY_TABS } = __require("src/config/constants.js");
const { vincularCarousels, vincularTecladoActivation, descargarBlob } = __require("src/core/dom.js");
const { formatearCOP } = __require("src/core/formatters.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { construirFinanceCSV } = __require("src/domain/reports.js");
const { crearMoneyModelo } = __require("src/presenters/money.js");
const { mostrarToast } = __require("src/ui/toast.js");
const { confirmarDialog } = __require("src/ui/modal.js");
const { asegurarPeriodoAbierto } = __require("src/core/financial-periods.js");
const { representarMoneyVista } = __require("src/views/money.js");
const { formatearFechaCorto, resolverPeriodoRango } = __require("src/core/periods.js");
const { moverPeriodoConfigurado, seleccionarOpcionPeriodo, mismosAjustesPorPeriodo, vincularConfiguracionPeriodo } = __require("src/core/period-config.js");
function crearMoneyControlador({ store: almacen = obtenerAlmacen(), modals, onRender: alRepresentar }) {
  let activoSubPestana = "ingresos";
  let periodoOrigen = "global";
  let gastoFrecuencia = "Todos";

  function establecerSubPestana(pestana) {
    activoSubPestana = MONEY_TABS.includes(pestana) ? pestana : "ingresos";
  }

  function establecerPeriodoOrigen(origen) {
    periodoOrigen = origen === "propio" ? "propio" : "global";
  }

  function vincularPestanaNavegacion(container) {
    container.querySelectorAll("[data-din-tab]").forEach((boton) => {
      boton.addEventListener("click", () => {
        establecerSubPestana(boton.getAttribute("data-din-tab"));
        alRepresentar();
      });
    });
  }

  function vincularPeriodoActions(container, estado, modelo) {
    const periodoConfiguracion = modelo.config || modelo.info?.config;
    container.querySelectorAll("[data-period-option]").forEach((boton) => {
      boton.addEventListener("click", () => {
        seleccionarOpcionPeriodo(periodoConfiguracion, boton.getAttribute("data-period-option"));
        almacen.saveState({ notify: false });
        alRepresentar();
      });
    });
    container.querySelectorAll("[data-period-step]").forEach((boton) => {
      boton.addEventListener("click", () => {
        const paso = boton.getAttribute("data-period-step");
        moverPeriodoConfigurado(
          periodoConfiguracion || estado.config.selectorGlobal,
          estado.config.selectorGlobal,
          modelo.activeRange,
          paso,
          estado.meta.hoyISO
        );
        almacen.saveState({ notify: false });
        alRepresentar();
      });
    });
    if (periodoConfiguracion) {
      vincularConfiguracionPeriodo(container, periodoConfiguracion, {
        guardar: () => almacen.saveState({ notify: false }),
        representar: alRepresentar
      });
    }
    container.querySelector("[data-close-financial-period]")?.addEventListener("click", async () => {
      const contexto = modelo.periodContext;
      if (modelo.periodClosed) return;
      const cobros = (estado.cobros || []).filter((pago) =>
        pago.periodoId === contexto.id ||
        (!pago.periodoId && pago.fecha >= contexto.inicio && pago.fecha <= contexto.fin)
      );
      const gastos = (estado.otrosGastos || []).filter((gasto) => {
        const fecha = gasto.estadoPago === "pendiente"
          ? gasto.fechaOcurrencia || gasto.fecha
          : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
        return gasto.periodoId === contexto.id ||
          (!gasto.periodoId && fecha >= contexto.inicio && fecha <= contexto.fin);
      });
      const cobrosPosteriores = cobros.filter((pago) => pago.fecha > estado.meta.hoyISO);
      const gastosPosteriores = gastos.filter((gasto) => {
        const fecha = gasto.estadoPago === "pendiente"
          ? gasto.fechaOcurrencia || gasto.fecha
          : gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
        return fecha > estado.meta.hoyISO;
      });
      const ingresosPosteriores = cobrosPosteriores.reduce(
        (suma, pago) => suma + Number(pago.monto || 0),
        0
      );
      const gastosPagadosPosteriores = gastosPosteriores
        .filter((gasto) => gasto.estadoPago !== "pendiente")
        .reduce((suma, gasto) => suma + Number(gasto.valor || 0), 0);
      const mensajeRangoFuturo = contexto.fin > estado.meta.hoyISO
        ? `El rango termina el ${formatearFechaCorto(contexto.fin)}, después de hoy.`
        : "";
      const totalMovimientosPosteriores = cobrosPosteriores.length + gastosPosteriores.length;
      const mensajeMovimientosFuturos = totalMovimientosPosteriores
        ? `Hay ${cobrosPosteriores.length} ingresos y ${gastosPosteriores.length} gastos fechados después de hoy; se archivarán también. Ingresos netos: ${formatearCOP(ingresosPosteriores)}; gastos pagados: ${formatearCOP(gastosPagadosPosteriores)}.`
        : "";
      const aceptado = await confirmarDialog({
        title: "Cerrar período financiero",
        message: [
          `Se guardarán ${cobros.length} ingresos y ${gastos.length} gastos en ${contexto.etiqueta}.`,
          mensajeRangoFuturo,
          mensajeMovimientosFuturos,
          "Después del cierre, los movimientos no se podrán editar ni eliminar. ¿Continuar?"
        ].filter(Boolean).join(" "),
        confirmLabel: "Cerrar período",
        danger: true
      });
      if (!aceptado) return;
      const periodo = asegurarPeriodoAbierto(estado, contexto);
      if (!periodo) {
        mostrarToast("Este período ya está cerrado.");
        alRepresentar();
        return;
      }
      for (const pago of cobros) {
        if (!pago.periodoId) pago.periodoId = periodo.id;
      }
      for (const gasto of gastos) {
        if (!gasto.periodoId) gasto.periodoId = periodo.id;
      }
      for (const apartado of estado.apartados || []) {
        if (apartado.id === "apa_diezmo") continue;
        for (const entrega of apartado.entregas || []) {
          if (entrega.fecha < periodo.inicio || entrega.fecha > periodo.fin) continue;
          if (!entrega.periodoId) entrega.periodoId = periodo.id;
          if (!entrega.nombreRegla) entrega.nombreRegla = apartado.nombre;
        }
      }
      periodo.estado = "cerrado";
      periodo.cerradoEn = new Date().toISOString();
      almacen.addAudit(
        "Período financiero cerrado",
        contexto.etiqueta,
        "Abierto",
        `${cobros.length} ingresos · ${gastos.length} gastos`
      );
      moverPeriodoConfigurado(
        periodoConfiguracion || estado.config.selectorGlobal,
        estado.config.selectorGlobal,
        modelo.activeRange,
        "next",
        estado.meta.hoyISO
      );
      almacen.saveState();
      let diezmoActualizado = false;
      let falloConciliacion = false;
      try {
        diezmoActualizado = typeof almacen.reconcileTithe === "function"
          ? await almacen.reconcileTithe()
          : false;
      } catch (error) {
        falloConciliacion = true;
        console.error("No se pudo conciliar el diezmo del período cerrado.", error);
      }
      mostrarToast(
        diezmoActualizado
          ? "Período archivado; cálculo del diezmo actualizado."
          : falloConciliacion
            ? "Período archivado, pero no se pudo calcular el diezmo. Revisa la sincronización."
            : "Período archivado; el diezmo se actualizará al sincronizar."
      );
      alRepresentar();
    });
  }

  function vincularIngresoActions(container, modelo) {
    container.querySelectorAll("[data-cobrar-cita]").forEach((boton) => {
      boton.addEventListener("click", () =>
        modals.openIngresoModal(boton.getAttribute("data-cobrar-cita"), null, modelo.periodContext)
      );
    });
    vincularTecladoActivation(container, "[data-open-cita]", (row) =>
      modals.openCitaModal(row.getAttribute("data-open-cita"))
    );
    vincularTecladoActivation(container, "[data-edit-ingreso]", (row) =>
      modals.openIngresoModal(null, row.getAttribute("data-edit-ingreso"), modelo.periodContext)
    );
  }

  function vincularGastoActions(container, estado, modelo) {
    container.querySelectorAll("[data-period-scope]").forEach((boton) => {
      boton.addEventListener("click", () => {
        seleccionarOpcionPeriodo(estado.config.selectorGlobal, boton.getAttribute("data-period-scope"));
        almacen.saveState({ notify: false });
        alRepresentar();
      });
    });
    container.querySelector("#btnAddOtroGasto")?.addEventListener("click", () => {
      modals.openRegistrarGastoModal(modelo.periodContext);
    });
    container.querySelector("#btnProgramarGasto")?.addEventListener("click", () => {
      modals.openGastoRecurrenteModal(null);
    });
    container.querySelector("#btnGestionarCategorias")?.addEventListener("click", () => {
      modals.openCategoriasGastosModal();
    });
    container.querySelectorAll("[data-edit-gasto-programado]").forEach((boton) => {
      boton.addEventListener("click", () => {
        modals.openGastoRecurrenteModal(boton.getAttribute("data-edit-gasto-programado"));
      });
    });
    container.querySelectorAll("[data-toggle-gasto-programado]").forEach((boton) => {
      boton.addEventListener("click", () => {
        const programacion = (estado.gastosRecurrentes || []).find(
          (elemento) => elemento.id === boton.getAttribute("data-toggle-gasto-programado")
        );
        if (!programacion) return;
        programacion.estado = programacion.estado === "activa" ? "suspendida" : "activa";
        almacen.addAudit(
          programacion.estado === "activa" ? "Gasto recurrente reanudado" : "Gasto recurrente suspendido",
          programacion.nombre,
          programacion.estado === "activa" ? "Suspendida" : "Activa",
          programacion.estado === "activa" ? "Activa" : "Suspendida"
        );
        almacen.saveState();
        alRepresentar();
        mostrarToast(programacion.estado === "activa" ? "Programación reanudada" : "Programación suspendida");
      });
    });
    vincularTecladoActivation(container, "[data-edit-otro-gasto]", (row) =>
      modals.openOtroGastoModal(row.getAttribute("data-edit-otro-gasto"), modelo.periodContext)
    );
    container.querySelectorAll("[data-otro-gasto-frecuencia]").forEach((boton) => {
      boton.addEventListener("click", () => {
        gastoFrecuencia = boton.getAttribute("data-otro-gasto-frecuencia");
        alRepresentar();
      });
    });
  }

  function vincularApartmentActions(container) {
    container.querySelector("#btnNewApartado")?.addEventListener("click", () => {
      modals.openApartadoModal(null);
    });
    container.querySelectorAll("[data-edit-ap]").forEach((boton) => {
      boton.addEventListener("click", () => modals.openApartadoModal(boton.getAttribute("data-edit-ap")));
    });
    container.querySelectorAll("[data-record-ap]").forEach((boton) => {
      boton.addEventListener("click", () =>
        modals.openAporteApartadoModal(boton.getAttribute("data-record-ap"))
      );
    });
  }

  function vincularResumenActions(container, estado, modelo) {
    container.querySelector("#btnExportFinanceCsv")?.addEventListener("click", () => {
      const csv = construirFinanceCSV(
        estado,
        modelo.range,
        modelo.config.opcion,
        modelo.metrics,
        modelo.periodContext.id
      );
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      descargarBlob(blob, `fisioclara-informe-${modelo.range.start}-${modelo.range.end}.csv`);
      mostrarToast("Informe CSV descargado");
    });

    container.querySelector("#btnPrintFinanceReport")?.addEventListener("click", () => {
      document.body.classList.add("printing-finance-report");
      window.addEventListener(
        "afterprint",
        () => document.body.classList.remove("printing-finance-report"),
        { once: true }
      );
      window.print();
    });
  }

  async function cargarMetricas(inicio, fin, opcion) {
    if (typeof almacen.fetchMetrics !== "function") return null;
    try {
      return await almacen.fetchMetrics(inicio, fin, opcion);
    } catch (error) {
      console.error("No se pudieron cargar las métricas financieras:", error);
      return null;
    }
  }

  async function representar(container, estado, esActualRepresentar = () => true) {
    const obtenerRango = (moduloClave) => {
      const referenciaFecha = estado.config.selectorGlobal.fechaReferencia || estado.meta.hoyISO;
      if (moduloClave) {
        const moduloConfiguracion = estado.config.periodicidades?.[moduloClave];
        const globalConfiguracion = estado.config.selectorGlobal;
        const configuracionDiferente = moduloConfiguracion && (
          ["opcion", "modoPeriodo", "intervalo", "fechaAncla", "customStart", "customEnd"].some(
            (clave) => (moduloConfiguracion[clave] ?? null) !== (globalConfiguracion[clave] ?? null)
          ) ||
          !mismosAjustesPorPeriodo(moduloConfiguracion.ajustesPorPeriodo, globalConfiguracion.ajustesPorPeriodo)
        );
        const usarOwn = periodoOrigen === "propio" && Boolean(configuracionDiferente);
        const configuracion = usarOwn ? moduloConfiguracion : globalConfiguracion;
        return { range: resolverPeriodoRango(configuracion, referenciaFecha), option: configuracion.opcion, config: configuracion };
      }
      const configuracion = estado.config.selectorGlobal;
      return { range: resolverPeriodoRango(configuracion, referenciaFecha), option: configuracion.opcion, config: configuracion };
    };
    const periodo =
      activoSubPestana === "ingresos" ? obtenerRango("ingresos")
        : activoSubPestana === "apartados" ? obtenerRango("apartados")
          : obtenerRango();
    const { range: rango, option: opcion, config: configuracionPeriodo } = periodo;
    const servidorMetricas = await cargarMetricas(
      rango.start,
      rango.end,
      opcion
    );
    if (!esActualRepresentar()) return;
    const estadoActual = almacen.getState();
    let anteriorMetricas = null;
    if (activoSubPestana === "resumen") {
      anteriorMetricas = await cargarMetricas(rango.prevStart, rango.prevEnd, opcion);
      if (!esActualRepresentar()) return;
    }
    const modelo = crearMoneyModelo(estadoActual, {
      tab: activoSubPestana,
      periodSource: periodoOrigen,
      expenseFrequency: gastoFrecuencia,
      serverMetrics: servidorMetricas,
      previousMetrics: anteriorMetricas
    });
    modelo.metricsUnavailable = !servidorMetricas || (activoSubPestana === "resumen" && !anteriorMetricas);

    container.innerHTML = representarMoneyVista(modelo);

    vincularPestanaNavegacion(container);
    vincularPeriodoActions(container, estado, modelo);
    if (activoSubPestana === "ingresos") vincularIngresoActions(container, modelo);
    if (activoSubPestana === "gastos") vincularGastoActions(container, estado, modelo);
    if (activoSubPestana === "apartados") vincularApartmentActions(container);
    if (activoSubPestana === "resumen") vincularResumenActions(container, estado, modelo);

    vincularCarousels(container);
  }

  return {
    render: representar,
    setSubTab: establecerSubPestana,
    setPeriodSource: establecerPeriodoOrigen,
    getSubTab: () => activoSubPestana
  };
}

__exports.crearMoneyControlador = crearMoneyControlador;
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
  notify = mostrarToast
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
      tithePendingTotal: formatearCOP(resumen.diezmoPendiente)
    });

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
"src/views/summary.js"(__require, __exports) {
const { PERIODO_CONTEXTO_LABELS } = __require("src/config/constants.js");
const { formatearFechaCorto } = __require("src/core/periods.js");
const { representarPlantilla } = __require("src/core/templates.js");
const { representarPersonalizacionPeriodo } = __require("src/core/period-config.js");
const { representarNavegacionPeriodo } = __require("src/views/period-navigation.js");
function representarResumenVista({
  periodOptions: periodoOpciones,
  config: configuracion,
  range: rango,
  showTodayButton: mostrarHoyBoton = false,
  selectedOption: seleccionadoOpcion,
  metrics: metricas,
  metricsUnavailable: metricasUnavailable = false,
  todayAppointments: hoyCitas = [],
  todayOutsidePeriod: hoyFueraDelPeriodo = false,
  formatCOP: formatearCOP
}) {
  const contextoEtiqueta = PERIODO_CONTEXTO_LABELS[seleccionadoOpcion.id] || seleccionadoOpcion.label;
  const provisionalDiezmo = Number(metricas.diezmoProvisional) || 0;
  const tieneProvisionalDiezmo = provisionalDiezmo > 0;
  const saldoEstimado = metricas.saldoEstimado ?? metricas.saldoDisponible;
  const provisionalIntervalo = metricas.diezmoProvisionalInicio && metricas.diezmoProvisionalFin
    ? `${formatearFechaCorto(metricas.diezmoProvisionalInicio)}–${formatearFechaCorto(metricas.diezmoProvisionalFin)}`
    : "";
  const provisionalBase = metricas.diezmoTipo === "porcentaje" && Number.isFinite(metricas.diezmoProvisionalBaseMonto)
    ? `${metricas.diezmoPorcentaje}% de ${formatearCOP(metricas.diezmoProvisionalBaseMonto)}`
    : "monto fijo configurado";
  const diezmoEtiqueta = !metricas.diezmoReglaConfigurada
    ? "Diezmo (sin regla configurada)"
    : metricas.diezmoTipo === "porcentaje"
      ? `Diezmo (${metricas.diezmoPorcentaje}% de ${formatearCOP(metricas.diezmoBaseMonto)})`
      : "Diezmo (monto fijo)";

  return representarPlantilla("summary", {
    metricsUnavailable: metricasUnavailable,
    periodOptions: periodoOpciones.map((opcion) => ({ ...opcion, active: configuracion.opcion === opcion.id })),
    periodCustomization: representarPersonalizacionPeriodo(configuracion),
    periodNavigation: representarNavegacionPeriodo(
      rango,
      configuracion,
      mostrarHoyBoton,
      "Navegación del período del resumen general"
    ),
    contextLabel: contextoEtiqueta,
    selectedOptionLabel: seleccionadoOpcion.label,
    heroTitle: tieneProvisionalDiezmo ? "Ganancia estimada después del diezmo" : "Ganancia neta",
    saldoDisponible: formatearCOP(saldoEstimado),
    heroDescription: tieneProvisionalDiezmo
      ? `El diezmo provisional de ${formatearCOP(provisionalDiezmo)} aplica ${provisionalBase} al intervalo ${metricas.diezmoFrecuencia || "configurado"}${provisionalIntervalo ? ` (${provisionalIntervalo})` : ""}; se confirmará al cierre.`
      : metricas.diezmoReglaConfigurada
      ? `Se descuentan los gastos registrados en el período con frecuencia ${seleccionadoOpcion.label}. El diezmo (${metricas.diezmoTipo === "porcentaje" ? `${metricas.diezmoPorcentaje}%` : "monto fijo"}) se calcula sobre la ganancia resultante.`
      : `Se descuentan los gastos registrados en el período con frecuencia ${seleccionadoOpcion.label}. No hay una regla de diezmo configurada.`,
    breakdownRows: [
      { label: `1. Ingresos de ${contextoEtiqueta}`, value: formatearCOP(metricas.ingresos), strong: true },
      { label: `2. − Gastos del período (${seleccionadoOpcion.label})`, value: `− ${formatearCOP(metricas.totalGastos)}` },
      { label: "3. = Ganancia antes del diezmo", value: formatearCOP(metricas.gananciaAntesDiezmo), strong: true },
      { label: `4. − ${tieneProvisionalDiezmo ? "Diezmo definitivo (intervalos cerrados)" : diezmoEtiqueta}`, value: `− ${formatearCOP(metricas.diezmoMonto)}` },
      ...(tieneProvisionalDiezmo
        ? [{ label: `5. − Diezmo provisional (estimado, aún no definitivo) · ${provisionalBase}${provisionalIntervalo ? ` · ${provisionalIntervalo}` : ""}`, value: `− ${formatearCOP(provisionalDiezmo)}` }]
        : []),
      {
        label: `${tieneProvisionalDiezmo ? "6. = Ganancia estimada" : "5. = Ganancia neta"} después del diezmo`,
        value: formatearCOP(saldoEstimado),
        strong: true,
        total: true
      }
    ],
    summaryStats: [
      {
        icon: "↗",
        tone: "summary-stat-income",
        label: "Ingresos recibidos",
        value: formatearCOP(metricas.ingresos),
        detail: `${metricas.cobrosCount} ${metricas.cobrosCount === 1 ? "cobro" : "cobros"} en el período`
      },
      {
        icon: "−",
        tone: "summary-stat-expense",
        label: `Gastos (${seleccionadoOpcion.label})`,
        value: formatearCOP(metricas.totalGastos),
        detail: `Categorías con frecuencia ${seleccionadoOpcion.label}`
      },
      {
        icon: "✓",
        tone: "summary-stat-appointments",
        label: "Citas realizadas",
        value: `${metricas.citasRealizadasCount} / ${metricas.citasCount}`,
        detail: "Atendidas de las citas del período"
      },
      {
        icon: "$",
        tone: "summary-stat-pending",
        label: "Pendiente por cobrar",
        value: formatearCOP(metricas.pendienteCobro),
        detail: `${metricas.citasPendientesCobro.length} citas con saldo pendiente`
      }
    ],
    hasTodayAppointments: hoyCitas.length > 0,
    todayOutsidePeriod: hoyFueraDelPeriodo,
    todayAppointmentsCount: hoyCitas.length,
    todayAppointments: hoyCitas.map((elemento) => ({
      ...elemento,
      statusBadgeClass: elemento.status === "realizada" ? "badge-green" : elemento.status === "confirmada" ? "badge-teal" : "badge-indigo"
    }))
  });
}

__exports.representarResumenVista = representarResumenVista;
},
"src/controllers/summary.js"(__require, __exports) {
const { vincularCarousels, vincularTecladoActivation } = __require("src/core/dom.js");
const { obtenerAlmacen } = __require("src/core/store.js");
const { markCitaCompletado } = __require("src/domain/appointments.js");
const { crearResumenModelo } = __require("src/presenters/summary.js");
const { mostrarToast } = __require("src/ui/toast.js");
const { representarResumenVista } = __require("src/views/summary.js");
const { resolverPeriodoRango } = __require("src/core/periods.js");
const { moverPeriodoConfigurado, seleccionarOpcionPeriodo, vincularConfiguracionPeriodo } = __require("src/core/period-config.js");
function crearResumenControlador({ store: almacen = obtenerAlmacen(), modals, navigate: navegar, onRender: alRepresentar }) {
  async function cargarMetricas(inicio, fin, opcion) {
    if (typeof almacen.fetchMetrics !== "function") return null;
    try {
      return await almacen.fetchMetrics(inicio, fin, opcion);
    } catch (error) {
      console.error("No se pudieron cargar las métricas financieras:", error);
      return null;
    }
  }

  async function representar(container, estado, esActualRepresentar = () => true) {
    const configuracion = estado.config.selectorGlobal;
    const referencia = configuracion.fechaReferencia || estado.meta.hoyISO;
    const rango = resolverPeriodoRango(configuracion, referencia);
    const servidorMetricas = await cargarMetricas(rango.start, rango.end, configuracion.opcion);
    if (!esActualRepresentar()) return;
    const modelo = crearResumenModelo(estado, servidorMetricas);
    modelo.metricsUnavailable = !servidorMetricas;
    container.innerHTML = representarResumenVista(modelo);
    vincularCarousels(container);

    container.querySelectorAll("[data-hoy-per]").forEach((boton) => {
      boton.addEventListener("click", () => {
        seleccionarOpcionPeriodo(modelo.config, boton.getAttribute("data-hoy-per"));
        almacen.saveState({ notify: false });
        alRepresentar();
      });
    });

    container.querySelectorAll("[data-period-step]").forEach((boton) => {
      boton.addEventListener("click", () => {
        const paso = boton.getAttribute("data-period-step");
        moverPeriodoConfigurado(modelo.config, modelo.config, modelo.range, paso, estado.meta.hoyISO);
        almacen.saveState({ notify: false });
        alRepresentar();
      });
    });
    vincularConfiguracionPeriodo(container, modelo.config, {
      guardar: () => almacen.saveState({ notify: false }),
      representar: alRepresentar
    });

    container.querySelector("#btnHoyVerAgenda")?.addEventListener("click", () => {
      navegar("agenda", "citas");
    });

    container.querySelectorAll("[data-summary-complete]").forEach((boton) => {
      boton.addEventListener("click", (evento) => {
        evento.stopPropagation();
        const identificador = boton.getAttribute("data-summary-complete");
        const completado = markCitaCompletado(estado, identificador);
        if (!completado) return;
        const persona = estado.pacientes.find((p) => p.id === completado.appointment.pacienteId);
        almacen.addAudit(
          "Cita realizada",
          persona?.nombre || "Cliente",
          completado.previousStatus,
          "realizada"
        );
        almacen.saveState({ notify: false });
        mostrarToast("Cita marcada como realizada");
        alRepresentar();
      });
    });

    container.querySelectorAll("[data-summary-collect]").forEach((boton) => {
      boton.addEventListener("click", (evento) => {
        evento.stopPropagation();
        modals?.openIngresoModal(boton.getAttribute("data-summary-collect"), null);
      });
    });

    vincularTecladoActivation(container, "[data-summary-open-cita]", (el) => {
      modals?.openCitaModal(el.getAttribute("data-summary-open-cita"), estado.meta.hoyISO);
    });
  }

  return { render: representar };
}

__exports.crearResumenControlador = crearResumenControlador;
},
"src/core/router.js"(__require, __exports) {
const { NAV_TABS } = __require("src/config/constants.js");
const RUTAS_PESTANAS = Object.freeze({
  hoy: "/resumen",
  agenda: "/agenda",
  dinero: "/dinero",
  historial: "/historial"
});

const PESTANAS_RUTAS = Object.freeze(
  Object.fromEntries([
    ...Object.entries(RUTAS_PESTANAS).map(([pestana, ruta]) => [ruta, pestana]),
    ["/", "hoy"]
  ])
);

function obtenerPestanaDesdeRuta(ruta) {
  return PESTANAS_RUTAS[ruta] || null;
}

function crearRouter({ onNavigate: alNavegar, windowObject = globalThis.window } = {}) {
  if (!windowObject?.history || !windowObject.location) {
    throw new Error("El router necesita un objeto de ventana con historial y ubicación.");
  }

  let actualPestana = obtenerPestanaDesdeRuta(windowObject.location.pathname) || "hoy";

  if (windowObject.location.pathname !== RUTAS_PESTANAS[actualPestana]) {
    windowObject.history.replaceState({ tab: actualPestana }, "", RUTAS_PESTANAS[actualPestana]);
  }

  function notificarNavegacion(pestana, sub) {
    if (typeof alNavegar === "function") {
      alNavegar({ tab: pestana, sub });
    }
  }

  function obtenerActualPestana() {
    return actualPestana;
  }

  function navegar(pestana, sub) {
    actualPestana = NAV_TABS[pestana] ? pestana : "hoy";
    const ruta = RUTAS_PESTANAS[actualPestana];
    if (windowObject.location.pathname !== ruta) {
      windowObject.history.pushState({ tab: actualPestana }, "", ruta);
    }
    notificarNavegacion(actualPestana, sub);
  }

  function restaurarDesdeHistorial() {
    const pestana = obtenerPestanaDesdeRuta(windowObject.location.pathname);
    if (pestana) {
      actualPestana = pestana;
    } else {
      actualPestana = "hoy";
    }
    if (windowObject.location.pathname !== RUTAS_PESTANAS[actualPestana]) {
      windowObject.history.replaceState({ tab: actualPestana }, "", RUTAS_PESTANAS[actualPestana]);
    }
    notificarNavegacion(actualPestana);
  }

  windowObject.addEventListener("popstate", restaurarDesdeHistorial);

  return {
    getCurrentTab: obtenerActualPestana,
    navigate: navegar,
    destroy: () => windowObject.removeEventListener("popstate", restaurarDesdeHistorial)
  };
}

__exports.crearRouter = crearRouter;
},
"src/core/theme.js"(__require, __exports) {
const { TEMA_ALMACENAMIENTO_CLAVE } = __require("src/config/constants.js");
const { representarPlantilla } = __require("src/core/templates.js");
function aplicarTema(tema) {
  const resolved = tema === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", resolved);

  const meta = document.getElementById("metaThemeColor");
  if (meta) meta.setAttribute("content", resolved === "dark" ? "#101716" : "#08776C");

  document.querySelectorAll(".theme-icon-slot").forEach((bloque) => {
    bloque.innerHTML = representarPlantilla(resolved === "dark" ? "iconSun" : "iconMoon", {});
  });

  try {
    localStorage.setItem(TEMA_ALMACENAMIENTO_CLAVE, resolved);
  } catch {
    // Almacenamiento no disponible.
  }

  return resolved;
}

function inicializarTema() {
  let guardado = null;
  try {
    guardado = localStorage.getItem(TEMA_ALMACENAMIENTO_CLAVE);
  } catch {
    // Ignorar error de acceso.
  }
  if (!guardado && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    guardado = "dark";
  }
  return aplicarTema(guardado || "light");
}

function toggleTema(alNotificar) {
  const actual = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  const siguiente = actual === "dark" ? "light" : "dark";
  aplicarTema(siguiente);
  if (typeof alNotificar === "function") {
    alNotificar(siguiente === "dark" ? "Modo oscuro activado" : "Modo claro activado");
  }
  return siguiente;
}

__exports.aplicarTema = aplicarTema;
__exports.inicializarTema = inicializarTema;
__exports.toggleTema = toggleTema;
},
"src/main.js"(__require, __exports) {
const { MONEY_PESTANA_LABELS, NAV_TABS } = __require("src/config/constants.js");
const { crearAgendaControlador } = __require("src/controllers/agenda.js");
const { crearModalActions } = __require("src/controllers/modals/index.js");
const { crearMoneyControlador } = __require("src/controllers/money.js");
const { crearHistorialControlador } = __require("src/controllers/history.js");
const { crearResumenControlador } = __require("src/controllers/summary.js");
const { vincularPestanaTecladoNavegacion, inicializarCarouselGlobalArrastrar } = __require("src/core/dom.js");
const { cerrarSesion, establecerIdPestana, establecerTokenCsrf, iniciarCambioCuentaGoogle } = __require("src/core/api.js");
const { formatearHoySubtitle } = __require("src/core/formatters.js");
const { crearRouter } = __require("src/core/router.js");
const { crearAlmacen, establecerPredeterminadoAlmacen } = __require("src/core/store.js");
const { avanzarPeriodoCerradoSeleccionado } = __require("src/core/financial-periods.js");
const { cargarTemplates, escapeHtml } = __require("src/core/templates.js");
const { inicializarTema, toggleTema } = __require("src/core/theme.js");
const { mostrarToast } = __require("src/ui/toast.js");
const { abrirPanel } = __require("src/ui/modal.js");
let canalSesionPestana = null;

function registrarServicioWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  if (
    window.location.protocol !== "https:" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
  ) {
    return;
  }
  navigator.serviceWorker.register("./sw.js").catch((error) => {
    console.warn("No se pudo registrar el Service Worker:", error);
  });
}

function setupGlobalErrorLimite() {
  window.addEventListener("error", (evento) => {
    console.error("Error inesperado en la aplicación:", evento.error || evento.message);
  });
  window.addEventListener("unhandledrejection", (evento) => {
    console.error("Promesa rechazada sin manejar:", evento.reason);
  });
}

function obtenerIdPestana() {
  const clave = "fisioclara-tab-id";
  const patron = /^[A-Za-z0-9_-]{32,64}$/;
  let id = window.sessionStorage.getItem(clave);
  if (typeof id !== "string" || !patron.test(id)) {
    if (typeof window.crypto?.randomUUID !== "function") {
      throw new Error("Este navegador no permite crear una sesión segura para la pestaña.");
    }
    id = window.crypto.randomUUID().replaceAll("-", "");
    window.sessionStorage.setItem(clave, id);
  }
  return id;
}

function anunciarPestanaActiva(idPestana, elementosAuth) {
  if (typeof BroadcastChannel !== "function") return;
  canalSesionPestana?.close();
  canalSesionPestana = new BroadcastChannel("fisioclara-session");
  canalSesionPestana.addEventListener("message", (evento) => {
    if (evento.data?.type !== "active-tab" || evento.data.tabId === idPestana) return;
    establecerTokenCsrf(null);
    elementosAuth.applicationRoot?.classList.add("hidden");
    elementosAuth.authGate?.classList.remove("hidden");
    if (elementosAuth.loginMessage) {
      elementosAuth.loginMessage.textContent =
        "La sesión se trasladó a otra pestaña. Inicia sesión aquí de nuevo si quieres continuar en esta.";
    }
  });
  canalSesionPestana.postMessage({ type: "active-tab", tabId: idPestana });
}

function actualizarSincronizacionInsignia({ status: estado, message: mensaje }) {
  const pill = document.getElementById("btnHeaderSync");
  if (!pill) return;
  const etiqueta = pill.querySelector(".sync-label");
  const cortoLabels = {
    local: "Local",
    syncing: "Guardando...",
    synced: "En línea",
    offline: "Sin red",
    error: "Reintentar"
  };
  pill.className = `sync-pill sync-pill-${estado}`;
  pill.title = mensaje;
  pill.setAttribute("aria-label", mensaje);
  if (etiqueta) etiqueta.textContent = cortoLabels[estado] || "Local";
}

async function bootstrapAplicacion() {
  setupGlobalErrorLimite();

  const authGate = document.getElementById("authGate");
  const loginMessage = document.getElementById("loginMessage");
  const loginSetupMessage = document.getElementById("loginSetupMessage");
  const googleLoginButton = document.getElementById("googleLoginButton");
  const applicationRoot = document.getElementById("applicationRoot");
  let idPestana;
  try {
    idPestana = obtenerIdPestana();
    establecerIdPestana(idPestana);
  } catch (error) {
    if (loginMessage) {
      loginMessage.textContent = error.message || "No se pudo identificar esta pestaña de forma segura.";
    }
    authGate?.classList.remove("hidden");
    applicationRoot?.classList.add("hidden");
    return;
  }
  if (googleLoginButton) {
    const loginUrl = new URL("/api/auth/google", window.location.origin);
    loginUrl.searchParams.set("returnTo", window.location.pathname);
    loginUrl.searchParams.set("tabId", idPestana);
    googleLoginButton.href = `${loginUrl.pathname}${loginUrl.search}`;
  }
  const authErrors = {
    denied: "Esta cuenta de Google no está autorizada para acceder a FisioClara.",
    cancelled: "Cancelaste el inicio de sesión con Google.",
    "account-changed": "La cuenta autorizada se cambió y verificó correctamente.",
    "same-account": "Seleccionaste la cuenta que ya estaba autorizada.",
    "email-mismatch": "Verificaste una cuenta diferente a la que indicaste en FisioClara.",
    "change-expired": "La sesión para cambiar la cuenta venció. Inténtalo de nuevo.",
    error: "No se pudo completar el inicio de sesión. Inténtalo de nuevo."
  };
  const authError = new URLSearchParams(window.location.search).get("auth");
  if (authError && authErrors[authError] && loginMessage) {
    loginMessage.textContent = authErrors[authError];
    window.history.replaceState(null, "", window.location.pathname);
  }

  try {
    const respuesta = await fetch("./api/auth/session", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "X-Fisioclara-Tab-ID": idPestana }
    });
    const sesion = await respuesta.json();
    if (!respuesta.ok) throw new Error(sesion.error || "No se pudo verificar la sesión.");
    if (!sesion.authenticated) {
      authGate?.classList.remove("hidden");
      if (!sesion.configured) {
        googleLoginButton?.classList.add("hidden");
        if (loginSetupMessage) {
          loginSetupMessage.textContent =
            "El acceso con Google aún no está configurado en el servidor. Configura las credenciales OAuth y el correo autorizado para habilitar el inicio de sesión.";
          loginSetupMessage.classList.remove("hidden");
        }
      }
      return;
    }
    establecerTokenCsrf(sesion.csrfToken);
    authGate?.classList.add("hidden");
    applicationRoot?.classList.remove("hidden");
    anunciarPestanaActiva(idPestana, { authGate, applicationRoot, loginMessage });
    if (authError && authErrors[authError]) mostrarToast(authErrors[authError]);
    const changeAccountButton = document.getElementById("btnChangeGoogleAccount");
    if (sesion.email) {
      changeAccountButton?.classList.remove("hidden");
      if (changeAccountButton) {
        changeAccountButton.title = `Cuenta actual: ${sesion.email}. Verifica otra cuenta Google para cambiarla.`;
      }
    }
    changeAccountButton?.addEventListener("click", async () => {
      abrirPanel(`
        <div class="modal-head">
          <div class="account-settings-heading">
            <span class="account-settings-heading-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="8" r="3.5"></circle>
                <path d="M5.5 19c.8-3.2 3-5 6.5-5s5.7 1.8 6.5 5"></path>
              </svg>
            </span>
            <div>
              <h3 id="accountSettingsTitle">Acceso a la aplicación</h3>
              <p>Administra la cuenta Google autorizada</p>
            </div>
          </div>
          <button type="button" class="modal-close" data-close-modal aria-label="Cerrar">×</button>
        </div>
        <form id="accountSettingsForm" class="account-settings-form">
          <section class="account-current-card">
            <div class="account-current-icon" aria-hidden="true">G</div>
            <div class="account-current-copy">
              <span>Cuenta actual</span>
              <strong id="currentAuthorizedEmail">${escapeHtml(sesion.email || "")}</strong>
            </div>
            <span class="account-status">
              <span aria-hidden="true"></span>
              Activa
            </span>
          </section>

          <div class="account-settings-divider"></div>

          <div class="field-group">
            <label class="field-label" for="authorizedGoogleEmail">Nueva cuenta autorizada</label>
            <input id="authorizedGoogleEmail" name="email" type="email"
              class="input-box" autocomplete="email" autocapitalize="none"
              spellcheck="false" placeholder="nombre@gmail.com" required>
            <p class="field-help">Introduce el correo exacto que quieres autorizar.</p>
          </div>

          <div class="account-verification-note">
            <span class="account-verification-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M12 3l7 3v5c0 4.6-2.8 8.2-7 10-4.2-1.8-7-5.4-7-10V6l7-3z"></path>
                <path d="M9 12l2 2 4-4"></path>
              </svg>
            </span>
            <p>
              <strong>Verificación segura</strong>
              Te enviaremos a Google para confirmar que eres dueño de esa cuenta.
            </p>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-sm btn-ghost" data-close-modal>Cancelar</button>
            <button type="submit" class="btn-sm btn-primary" id="btnSaveAuthorizedAccount">
              <span>Verificar y cambiar</span>
            </button>
          </div>
        </form>
      `, (panel, cerrarPanel) => {
        const form = panel.querySelector("#accountSettingsForm");
        form?.addEventListener("submit", async (event) => {
          event.preventDefault();
          const submitButton = panel.querySelector("#btnSaveAuthorizedAccount");
          const submitLabel = submitButton.querySelector("span");
          submitButton.disabled = true;
          submitButton.classList.add("is-loading");
          submitLabel.textContent = "Verificando...";
          try {
            const email = panel.querySelector("#authorizedGoogleEmail").value;
            const respuesta = await iniciarCambioCuentaGoogle(email);
            const destino = new URL(respuesta.authorizationUrl);
            if (destino.protocol !== "https:" || destino.hostname !== "accounts.google.com") {
              throw new Error("Google devolvió una dirección de autorización no válida.");
            }
            cerrarPanel();
            window.location.assign(destino.toString());
          } catch (error) {
            submitButton.disabled = false;
            submitButton.classList.remove("is-loading");
            submitLabel.textContent = "Verificar y cambiar";
            mostrarToast(error.message || "No se pudo iniciar el cambio de cuenta.");
          }
        });
      });
    });
    const logoutButton = document.getElementById("btnLogout");
    logoutButton?.addEventListener("click", async () => {
      logoutButton.disabled = true;
      try {
        await cerrarSesion();
        window.location.replace("/");
      } catch (error) {
        logoutButton.disabled = false;
        mostrarToast(error.message || "No se pudo cerrar la sesión.");
      }
    });
  } catch (error) {
    if (loginMessage) loginMessage.textContent = error.message || "No se pudo verificar tu sesión.";
    authGate?.classList.remove("hidden");
    return;
  }

  try {
    await cargarTemplates();
  } catch (error) {
    console.error("No se pudieron cargar las plantillas HTML.", error);
    const main = document.getElementById("appMain");
    if (main) {
      main.textContent =
        "No se pudieron cargar las plantillas de la aplicación. Recarga la página o revisa que los archivos estén disponibles.";
    }
    return;
  }

  const almacen = crearAlmacen({
    onError: (mensaje) => mostrarToast(mensaje)
  });
  establecerPredeterminadoAlmacen(almacen);

  let actualAtrasManejador = null;
  let controllers = null;
  let router = null;
  let representarGeneration = 0;

  function representar() {
    const generation = ++representarGeneration;
    const esActualRepresentar = () => generation === representarGeneration;
    const estado = almacen.getState();
    if (avanzarPeriodoCerradoSeleccionado(estado)) {
      almacen.saveState({ notify: false });
    }
    const actualPestana = router.getCurrentTab();
    const main = document.getElementById("appMain");
    const tituloEl = document.getElementById("headerTitle");
    const subEl = document.getElementById("headerSubtitle");
    const atrasBtn = document.getElementById("btnHeaderBack");

    let encabezadoMeta = {
      title: NAV_TABS[actualPestana] || "Resumen general",
      subtitle: formatearHoySubtitle(estado.meta.hoyISO),
      canGoBack: false
    };

    if (actualPestana === "agenda") {
      encabezadoMeta = controllers.agenda.getHeaderMeta();
    } else if (actualPestana === "dinero") {
      encabezadoMeta.subtitle = `Dinero · ${MONEY_PESTANA_LABELS[controllers.money.getSubTab()] || ""}`;
    } else if (actualPestana === "historial") {
      encabezadoMeta.subtitle = "Períodos financieros cerrados";
    }

    if (tituloEl) tituloEl.textContent = encabezadoMeta.title;
    if (subEl) subEl.textContent = encabezadoMeta.subtitle;
    actualAtrasManejador = encabezadoMeta.canGoBack ? encabezadoMeta.onBack : null;
    if (atrasBtn) atrasBtn.classList.toggle("hidden", !encabezadoMeta.canGoBack);

    document.querySelectorAll(".nav-item").forEach((b) => {
      const activo = b.getAttribute("data-tab") === actualPestana;
      b.classList.toggle("active", activo);
      if (activo) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });

    const controladorClave = {
      hoy: "summary",
      agenda: "agenda",
      dinero: "money",
      historial: "history"
    }[actualPestana];
    const enfocadoPestana = document.activeElement instanceof HTMLElement
      ? document.activeElement.closest('[role="tab"]')
      : null;
    const enfocadoPestanaListaEtiqueta = enfocadoPestana?.closest('[role="tablist"]')?.getAttribute("aria-label");
    const enfocadoPestanaEtiqueta = enfocadoPestana?.textContent?.trim();
    main.setAttribute("aria-busy", "true");
    if (main.childElementCount === 0) {
      const cargando = document.createElement("div");
      const indicator = document.createElement("span");
      const etiqueta = document.createElement("span");
      cargando.className = "loading-state";
      cargando.setAttribute("role", "status");
      indicator.className = "loading-state-indicator";
      indicator.setAttribute("aria-hidden", "true");
      etiqueta.textContent = "Cargando tus datos…";
      cargando.append(indicator, etiqueta);
      main.append(cargando);
    }
    Promise.resolve(controllers[controladorClave]?.render(main, estado, esActualRepresentar))
      .then(() => {
        if (!esActualRepresentar()) return;
        main.removeAttribute("aria-busy");
        if (!enfocadoPestanaListaEtiqueta || !enfocadoPestanaEtiqueta) return;
        const tablist = [...main.querySelectorAll('[role="tablist"]')].find(
          (elemento) => elemento.getAttribute("aria-label") === enfocadoPestanaListaEtiqueta
        );
        const actualizadoPestana = [...(tablist?.querySelectorAll('[role="tab"]') || [])].find(
          (elemento) => elemento.textContent?.trim() === enfocadoPestanaEtiqueta
        );
        actualizadoPestana?.focus({ preventScroll: true });
      })
      .catch((error) => {
        console.error("No se pudo completar el render de la vista.", error);
        if (!esActualRepresentar()) return;
        main.removeAttribute("aria-busy");
        const errorEstado = document.createElement("section");
        errorEstado.className = "view-error";
        errorEstado.setAttribute("role", "alert");
        const mensaje = document.createElement("p");
        mensaje.textContent = "No pudimos cargar esta sección. Comprueba tu conexión e inténtalo de nuevo.";
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "btn-sm btn-primary";
        retry.textContent = "Reintentar";
        retry.addEventListener("click", representar);
        errorEstado.append(mensaje, retry);
        main.replaceChildren(errorEstado);
      });
  }

  const modals = crearModalActions({ onRender: representar });

  router = crearRouter({
    onNavigate: ({ tab: pestana, sub }) => {
      if (pestana === "dinero" && sub) controllers.money.setSubTab(sub);
      if (pestana === "agenda" && sub) controllers.agenda.setAgendaTab(sub);
      const main = document.getElementById("appMain");
      if (main) main.scrollTop = 0;
      representar();
    }
  });

  const moneyControlador = crearMoneyControlador({ store: almacen, modals, onRender: representar });
  const agendaControlador = crearAgendaControlador({ store: almacen, modals, onRender: representar });
  const resumenControlador = crearResumenControlador({
    store: almacen,
    modals,
    navigate: router.navigate,
    onRender: representar
  });
  const historialControlador = crearHistorialControlador();

  controllers = {
    summary: resumenControlador,
    agenda: agendaControlador,
    money: moneyControlador,
    history: historialControlador
  };

  almacen.subscribe(() => representar());
  almacen.subscribeSync(actualizarSincronizacionInsignia);

  inicializarTema();
  inicializarCarouselGlobalArrastrar();
  vincularPestanaTecladoNavegacion(document);

  document.querySelectorAll(".nav-item").forEach((link) => {
    link.addEventListener("click", (evento) => {
      if (
        evento.button !== 0 ||
        evento.metaKey ||
        evento.ctrlKey ||
        evento.shiftKey ||
        evento.altKey
      ) {
        return;
      }
      evento.preventDefault();
      router.navigate(link.getAttribute("data-tab"));
    });
  });

  document.getElementById("btnHeaderBack")?.addEventListener("click", () => {
    if (actualAtrasManejador) {
      const fn = actualAtrasManejador;
      actualAtrasManejador = null;
      fn();
    }
  });

  document.getElementById("btnHeaderSync")?.addEventListener("click", () => {
    const informacion = almacen.getSyncInfo();
    if (!informacion.backendEnabled) {
      void almacen.initRemoteSync().then((conectado) => {
        mostrarToast(conectado ? "Conectado con la base de datos" : "Trabajando en modo local (sin servidor)");
      });
    } else if (informacion.status === "offline" || informacion.status === "error") {
      void almacen.retrySync();
    } else {
      mostrarToast(informacion.message);
    }
  });

  document.getElementById("btnHeaderTheme")?.addEventListener("click", () => toggleTema(mostrarToast));
  document.getElementById("btnHeaderBackup")?.addEventListener("click", () => modals.openBackupModal());

  window.addEventListener("online", () => {
    const informacion = almacen.getSyncInfo();
    if (informacion.backendEnabled) void almacen.retrySync();
  });

  representar();

  const persistenciaError = almacen.getPersistenceError();
  if (persistenciaError) mostrarToast(persistenciaError.message);

  registrarServicioWorker();
  void almacen.initRemoteSync();
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", bootstrapAplicacion);
}

__exports.bootstrapAplicacion = bootstrapAplicacion;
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
  __templates.registrarPrecompilado({"summary":"<div class=\"summary-page\">\n  {{#metricsUnavailable}}\n  <div class=\"callout callout-info\" role=\"status\">No se pudieron cargar las métricas del backend. Los valores financieros mostrados como $0 son provisionales y no representan resultados reales.</div>\n  {{/metricsUnavailable}}\n  <div class=\"summary-toolbar period-controls-panel\">\n    <div class=\"control-group period-options-control\">\n      <span class=\"control-group-label\">Período del resumen</span>\n      <div class=\"period-options-row\">\n        <div class=\"carousel-shell\" data-carousel>\n          <button type=\"button\" class=\"carousel-arrow\" data-car-prev aria-label=\"Ver períodos anteriores\"></button>\n          <div class=\"carousel-track\" role=\"tablist\" aria-label=\"Período financiero\">\n            {{#periodOptions}}\n            <button type=\"button\" role=\"tab\" aria-selected=\"{{#active}}true{{/active}}{{^active}}false{{/active}}\" class=\"pill-tab {{#active}}active{{/active}}\" data-hoy-per=\"{{id}}\">{{label}}</button>\n            {{/periodOptions}}\n          </div>\n          <button type=\"button\" class=\"carousel-arrow\" data-car-next aria-label=\"Ver períodos siguientes\"></button>\n        </div>\n        {{{periodCustomization}}}\n      </div>\n    </div>\n    <div class=\"summary-period-controls\">\n      {{{periodNavigation}}}\n    </div>\n  </div>\n\n  <section class=\"hero-card\" aria-label=\"{{heroTitle}} del período\">\n    <div class=\"hero-overview\">\n      <span class=\"hero-label\">{{heroTitle}} {{contextLabel}} <span class=\"hero-period\">· {{selectedOptionLabel}}</span></span>\n      <div class=\"hero-amount num\">{{saldoDisponible}}</div>\n      <p class=\"hero-sub\">{{heroDescription}}</p>\n    </div>\n    <details class=\"hero-breakdown\" aria-label=\"Cómo se calcula la ganancia\">\n      <summary class=\"hero-breakdown-toggle\">\n        <span class=\"hero-breakdown-title\">Así se calcula tu ganancia</span>\n        <span class=\"hero-breakdown-chevron\" aria-hidden=\"true\">⌄</span>\n      </summary>\n      <div class=\"hero-breakdown-rows\">\n      {{#breakdownRows}}\n      <div class=\"breakdown-row {{#total}}total{{/total}}\">\n        <span>{{label}}</span>\n        {{#strong}}<strong class=\"num\">{{value}}</strong>{{/strong}}\n        {{^strong}}<span class=\"num\">{{value}}</span>{{/strong}}\n      </div>\n      {{/breakdownRows}}\n      </div>\n    </details>\n  </section>\n\n  <section class=\"summary-stats\" aria-label=\"Indicadores del período\">\n    {{#summaryStats}}\n    <article class=\"summary-stat-card {{tone}}\">\n      <div class=\"summary-stat-top\">\n        <span class=\"summary-stat-icon\" aria-hidden=\"true\">{{icon}}</span>\n        <span class=\"summary-stat-label\">{{label}}</span>\n      </div>\n      <strong class=\"summary-stat-value num\">{{value}}</strong>\n      <span class=\"summary-stat-detail\">{{detail}}</span>\n    </article>\n    {{/summaryStats}}\n  </section>\n\n  <section class=\"summary-today-section\" aria-label=\"Agenda de hoy\">\n    <div class=\"section-head\">\n      <h3>Hoy en tu agenda ({{todayAppointmentsCount}})</h3>\n      <button type=\"button\" class=\"link-btn\" id=\"btnHoyVerAgenda\">Ver agenda completa →</button>\n    </div>\n    {{#hasTodayAppointments}}\n    <div class=\"list-stack\">\n      {{#todayAppointments}}\n      <article class=\"cita-row-card appointment-card\" data-summary-open-cita=\"{{id}}\" role=\"button\" tabindex=\"0\" aria-label=\"Ver cita de {{personName}}\">\n        <div class=\"time-pill\"><strong class=\"num\">{{start}}</strong><span>{{end}}</span></div>\n        <div class=\"cita-info\">\n          <div class=\"cita-name\">{{personName}}</div>\n          <div class=\"cita-subline\">{{place}} · {{serviceSummary}} · <span class=\"num\">{{valueFormatted}}</span></div>\n        </div>\n        <div class=\"appointment-status\">\n          <span class=\"badge {{statusBadgeClass}}\">{{status}}</span>\n          {{#canComplete}}\n          <button type=\"button\" class=\"btn-sm btn-soft btn-compact\" data-summary-complete=\"{{id}}\">✓ Realizada</button>\n          {{/canComplete}}\n          {{#canCollect}}\n          <button type=\"button\" class=\"btn-sm btn-primary btn-compact\" data-summary-collect=\"{{id}}\">Cobrar {{balanceFormatted}}</button>\n          {{/canCollect}}\n          {{#isPaid}}\n          <span class=\"badge badge-green\">Cobrada</span>\n          {{/isPaid}}\n        </div>\n      </article>\n      {{/todayAppointments}}\n    </div>\n    {{/hasTodayAppointments}}\n    {{^hasTodayAppointments}}\n    <div class=\"empty-state\">\n      <span class=\"empty-state-icon\" aria-hidden=\"true\">✓</span>\n      {{#todayOutsidePeriod}}\n      <div>\n        <h4>Hoy no pertenece a este período</h4>\n        <p>Las citas de hoy se mostrarán cuando el período seleccionado incluya esta fecha.</p>\n      </div>\n      {{/todayOutsidePeriod}}\n      {{^todayOutsidePeriod}}\n      <div>\n        <h4>Sin citas activas para hoy</h4>\n        <p>Puedes agendar nuevas atenciones desde la sección <strong>Agenda</strong>.</p>\n      </div>\n      {{/todayOutsidePeriod}}\n    </div>\n    {{/hasTodayAppointments}}\n  </section>\n</div>\n","agenda":"<div class=\"agenda-page\">\n  <div class=\"seg-tabs agenda-tabs\" role=\"tablist\" aria-label=\"Secciones de agenda\">\n    {{#tabs}}<button type=\"button\" role=\"tab\" aria-selected=\"{{#active}}true{{/active}}{{^active}}false{{/active}}\" class=\"seg-tab {{#active}}active{{/active}}\" data-ag-tab=\"{{id}}\">{{label}}<span>{{count}}</span></button>{{/tabs}}\n  </div>\n\n  {{#showServices}}\n  <section class=\"agenda-section agenda-services\">\n    <div class=\"view-section-heading\">\n      <div>\n        <span class=\"view-eyebrow\">CATÁLOGO PROFESIONAL</span>\n        <h3>Servicios y tarifas</h3>\n        <p>Define qué ofreces y cuánto dura cada atención. Las citas agendadas conservan su valor.</p>\n      </div>\n      <button type=\"button\" class=\"btn-sm btn-primary\" id=\"btnAddServicio\"><span aria-hidden=\"true\">＋</span> Crear servicio</button>\n    </div>\n    <div class=\"callout callout-info service-note\">\n      <span class=\"service-note-icon\" aria-hidden=\"true\">i</span>\n      <span>Al actualizar una tarifa, solo se aplica a las nuevas citas.</span>\n    </div>\n    {{#serviceCount}}\n    <div class=\"service-grid\">\n      {{#services}}\n      <button type=\"button\" class=\"service-card\" data-edit-srv=\"{{id}}\">\n        <span class=\"service-card-top\">\n          <span class=\"service-card-icon\" aria-hidden=\"true\">\n            <svg viewBox=\"0 0 24 24\"><path d=\"M12 21s-7-4.4-7-10a4.2 4.2 0 0 1 7-3.1A4.2 4.2 0 0 1 19 11c0 5.6-7 10-7 10Z\"></path><path d=\"M8 12h2l1.2-2.2 1.6 4.4 1.1-2.2H16\"></path></svg>\n          </span>\n          <span class=\"service-card-price num\">{{valor}}</span>\n        </span>\n        <span class=\"service-card-name\">{{nombre}}</span>\n        <span class=\"service-card-details\">\n          <span>{{duracion}} min</span>\n          <span>{{lugar}}</span>\n        </span>\n        {{#hasSurcharge}}<span class=\"service-card-surcharge\">+{{surcharge}} por domicilio</span>{{/hasSurcharge}}\n        <span class=\"service-card-edit\">Editar servicio <span aria-hidden=\"true\">→</span></span>\n      </button>\n      {{/services}}\n    </div>\n    {{/serviceCount}}\n    {{^serviceCount}}\n    <div class=\"empty-state\">\n      <span class=\"empty-state-icon\" aria-hidden=\"true\">\n        <svg viewBox=\"0 0 24 24\"><path d=\"M12 21s-7-4.4-7-10a4.2 4.2 0 0 1 7-3.1A4.2 4.2 0 0 1 19 11c0 5.6-7 10-7 10Z\"></path><path d=\"M8 12h2l1.2-2.2 1.6 4.4 1.1-2.2H16\"></path></svg>\n      </span>\n      <div><h4>Aún no tienes servicios</h4><p>Crea tu primer servicio para definir tarifas y poder agendar citas.</p></div>\n    </div>\n    {{/serviceCount}}\n  </section>\n  {{/showServices}}\n\n  {{#showPeople}}\n  <section class=\"agenda-section agenda-people\">\n    <div class=\"people-toolbar\">\n      <div class=\"view-section-heading\">\n        <div>\n          <span class=\"view-eyebrow\">DIRECTORIO</span>\n          <h3>Personas</h3>\n          <p>Consulta sus datos, servicios asignados y citas anteriores.</p>\n        </div>\n      </div>\n      <div class=\"people-search-actions\">\n        <label class=\"search-field\" aria-label=\"Buscar persona\">\n          <svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"11\" cy=\"11\" r=\"7\"></circle><path d=\"m16 16 4 4\"></path></svg>\n          <input type=\"search\" id=\"agPacSearch\" class=\"input-box\" placeholder=\"Nombre, teléfono o dirección\" value=\"{{search}}\" />\n        </label>\n        <button type=\"button\" class=\"btn-sm btn-primary\" id=\"btnNewPersona\"><span aria-hidden=\"true\">＋</span> Añadir persona</button>\n      </div>\n    </div>\n    {{#hasPeople}}\n    <div class=\"people-grid\">\n      {{#people}}\n      <article class=\"person-card {{#inactive}}person-card-inactive{{/inactive}}\">\n        <button type=\"button\" class=\"person-card-main\" data-edit-persona=\"{{id}}\">\n          <span class=\"person-avatar\">{{initials}}</span>\n          <span class=\"person-card-copy\">\n            <span class=\"person-name-row\">\n              <strong>{{name}}</strong>\n              {{#inactive}}<span class=\"person-inactive-badge\">Inactiva</span>{{/inactive}}\n            </span>\n            <span class=\"person-contact\">{{contact}}</span>\n            <span class=\"person-services\">Servicios: {{serviceSummary}}</span>\n            <span class=\"person-appointments\">{{appointmentCountLabel}}</span>\n          </span>\n        </button>\n        <div class=\"person-card-actions\">\n          <button type=\"button\" class=\"btn-sm btn-soft\" data-edit-persona=\"{{id}}\">Editar</button>\n          <button type=\"button\" class=\"btn-sm btn-danger-soft\" data-del-persona=\"{{id}}\" title=\"Eliminar persona\" aria-label=\"Eliminar {{name}}\">Eliminar</button>\n        </div>\n      </article>\n      {{/people}}\n    </div>\n    {{/hasPeople}}\n    {{^hasPeople}}\n    <div class=\"empty-state\">\n      <span class=\"empty-state-icon\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"8\" r=\"4\"></circle><path d=\"M4.5 21a7.5 7.5 0 0 1 15 0\"></path></svg></span>\n      {{#hasPeopleRecords}}\n      <div><h4>No encontramos resultados</h4><p>Prueba con otro nombre, teléfono o dirección.</p></div>\n      {{/hasPeopleRecords}}\n      {{^hasPeopleRecords}}\n      <div><h4>Aún no tienes personas</h4><p>Agrega a tus pacientes para asignarles servicios y organizar sus citas.</p></div>\n      {{/hasPeopleRecords}}\n    </div>\n    {{/hasPeople}}\n  </section>\n  {{/showPeople}}\n\n  {{#showAppointments}}\n  <section class=\"agenda-section agenda-appointments\">\n    <div class=\"appointments-heading\">\n      <div class=\"view-section-heading\">\n        <div>\n          <span class=\"view-eyebrow\">PLANIFICACIÓN</span>\n          <h3>Agenda de citas</h3>\n          <p>Organiza tus atenciones, márcalas como realizadas o registra su cobro en un toque.</p>\n        </div>\n      </div>\n      <button type=\"button\" class=\"btn-sm btn-primary appointment-create-action\" id=\"btnNewCitaAgenda\"><span aria-hidden=\"true\">＋</span> Nueva cita</button>\n    </div>\n    <div class=\"agenda-appointments-toolbar period-controls-panel\">\n      <div class=\"control-group period-options-control\">\n        <span class=\"control-group-label\">Ver citas por período</span>\n        <div class=\"period-options-row\">\n          <div class=\"carousel-shell\" data-carousel>\n            <button type=\"button\" class=\"carousel-arrow\" data-car-prev aria-label=\"Ver vistas anteriores\"></button>\n            <div class=\"carousel-track\" role=\"tablist\" aria-label=\"Período de citas\">\n              {{#periodOptions}}<button type=\"button\" role=\"tab\" aria-selected=\"{{#active}}true{{/active}}{{^active}}false{{/active}}\" class=\"pill-tab {{#active}}active{{/active}}\" data-agenda-view=\"{{id}}\">{{label}}</button>{{/periodOptions}}\n            </div>\n            <button type=\"button\" class=\"carousel-arrow\" data-car-next aria-label=\"Ver vistas siguientes\"></button>\n          </div>\n          {{{periodCustomization}}}\n        </div>\n      </div>\n      {{{periodNavigation}}}\n    </div>\n    {{#hasStatusFilters}}\n    <div class=\"agenda-toolbar-footer\">\n      <div class=\"agenda-status-filters\" role=\"tablist\" aria-label=\"Filtrar citas por estado\">\n        {{#statusFilters}}\n        <button type=\"button\" role=\"tab\" aria-selected=\"{{#active}}true{{/active}}{{^active}}false{{/active}}\" class=\"pill-tab {{#active}}active{{/active}}\" data-agenda-status-filter=\"{{id}}\">{{label}}</button>\n        {{/statusFilters}}\n      </div>\n      <div class=\"agenda-toolbar-summary\">\n        <span class=\"agenda-period-summary\">{{filteredCountLabel}} · {{periodLabel}} ({{rangeLabel}})</span>\n      </div>\n    </div>\n    {{/hasStatusFilters}}\n    {{#hasAppointments}}\n    <div class=\"appointment-groups\">\n      {{#dateGroups}}\n      <div class=\"appointment-day-group\">\n        {{#showGroupHeaders}}\n        <div class=\"appointment-day-header\">\n          <strong>{{dayLabel}}</strong>\n          <span>{{countLabel}}</span>\n        </div>\n        {{/showGroupHeaders}}\n        <div class=\"appointment-list\">\n          {{#items}}\n          <article class=\"cita-row-card appointment-card {{#dimmed}}dimmed{{/dimmed}}\">\n            <div class=\"time-pill\"><strong class=\"num\">{{start}}</strong><span>{{dateLabel}}</span></div>\n            <div class=\"cita-info\" data-edit-cita=\"{{id}}\" role=\"button\" tabindex=\"0\" aria-label=\"Editar cita de {{personName}}\">\n              <div class=\"cita-name\">{{personName}}</div>\n              <div class=\"cita-subline\">{{place}} · {{serviceSummary}} · <span class=\"num\">{{value}}</span></div>\n            </div>\n            <div class=\"appointment-status\">\n              <span class=\"badge {{badgeClass}}\">{{status}}</span>\n              {{#hasPayment}}<span class=\"badge {{paymentBadgeClass}}\">{{paymentStatus}}</span>{{/hasPayment}}\n              {{#canComplete}}\n              <button type=\"button\" class=\"btn-sm btn-soft btn-compact\" data-agenda-complete=\"{{id}}\" title=\"Marcar cita como realizada\">✓ Realizada</button>\n              {{/canComplete}}\n              {{#canCollect}}\n              <button type=\"button\" class=\"btn-sm btn-primary btn-compact\" data-agenda-collect=\"{{id}}\" title=\"Registrar pago pendiente\">$ Cobrar</button>\n              {{/canCollect}}\n            </div>\n            <button type=\"button\" class=\"dots-btn\" data-edit-cita=\"{{id}}\" aria-label=\"Editar o eliminar cita\">···</button>\n          </article>\n          {{/items}}\n        </div>\n      </div>\n      {{/dateGroups}}\n    </div>\n    {{/hasAppointments}}\n    {{^hasAppointments}}\n    <div class=\"empty-state appointment-empty\">\n      <span class=\"empty-state-icon\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"></rect><path d=\"M16 3v4M8 3v4M3 10h18\"></path></svg></span>\n      {{#hasAnyInRange}}\n      <div><h4>No hay citas con ese filtro</h4><p>Prueba cambiando el filtro de estado arriba para ver todas tus citas en {{rangeLabel}}.</p></div>\n      {{/hasAnyInRange}}\n      {{^hasAnyInRange}}\n      <div><h4>Tu agenda está despejada</h4><p>No hay citas en {{rangeLabel}}. Crea una nueva atención para verla aquí.</p></div>\n      {{/hasAnyInRange}}\n    </div>\n    {{/hasAppointments}}\n  </section>\n  {{/showAppointments}}\n</div>\n","money":"<div class=\"money-page\">\n  <div class=\"seg-tabs money-tabs\" role=\"tablist\" aria-label=\"Secciones de dinero\">\n    {{#tabs}}<button type=\"button\" role=\"tab\" aria-selected=\"{{#active}}true{{/active}}{{^active}}false{{/active}}\" class=\"seg-tab {{#active}}active{{/active}}\" data-din-tab=\"{{id}}\">{{label}}</button>{{/tabs}}\n  </div>\n  {{#metricsUnavailable}}\n  <div class=\"callout callout-info\" role=\"status\">No se pudieron cargar las métricas del backend. Los valores financieros mostrados como $0 son provisionales y no representan resultados reales.</div>\n  {{/metricsUnavailable}}\n\n  {{#showIncome}}\n  <section class=\"money-section money-income\">\n    <div class=\"money-view-heading\">\n      <div>\n        <span class=\"view-eyebrow\">MOVIMIENTOS DE ENTRADA</span>\n        <h3>Ingresos</h3>\n        <p>Consulta los cobros recibidos por medio de pago y el dinero que aún está pendiente de tus citas.</p>\n      </div>\n    </div>\n    <div class=\"income-period-controls period-controls-panel\">\n      {{{periodCarousel}}}{{{periodNavigation}}}{{{periodCloseControl}}}\n    </div>\n    <div class=\"income-overview\">\n      <div class=\"income-total-card\">\n        <span class=\"income-total-icon\" aria-hidden=\"true\">$</span>\n        <div class=\"income-total-copy\">\n          <span class=\"income-total-label\">Ingresos recibidos</span>\n          <strong class=\"income-total-value num\">{{incomeTotal}}</strong>\n          <span class=\"income-total-meta\">{{paymentCount}} en este período</span>\n        </div>\n      </div>\n      <div class=\"callout callout-info income-guidance\">\n        <span class=\"income-guidance-icon\" aria-hidden=\"true\">i</span>\n        <span>Los ingresos se registran al cobrar tus citas. Cada movimiento queda vinculado a su atención y saldo pendiente.</span>\n      </div>\n    </div>\n    {{#hasMethodBreakdown}}\n    <section class=\"income-methods-card card\" aria-label=\"Ingresos por medio de pago\">\n      <div class=\"section-head\">\n        <h3>Por medio de pago</h3>\n        <span class=\"section-subtitle\">Dónde entró el dinero del período</span>\n      </div>\n      <div class=\"income-methods-grid\">\n        {{#paymentMethodsBreakdown}}\n        <div class=\"income-method-tile {{#hasMoney}}has-money{{/hasMoney}}\">\n          <span class=\"income-method-name\">{{method}}</span>\n          <strong class=\"income-method-val num\">{{totalFormatted}}</strong>\n          <span class=\"income-method-count\">{{countLabel}}</span>\n        </div>\n        {{/paymentMethodsBreakdown}}\n      </div>\n    </section>\n    {{/hasMethodBreakdown}}\n    {{#hasPending}}\n    <section class=\"income-pending\">\n      <div class=\"section-head\">\n        <div class=\"section-head-title-group\">\n          <h3>Citas pendientes de cobro</h3>\n          <span class=\"section-count\">{{pendingCount}}</span>\n        </div>\n      </div>\n      <div class=\"card money-list-card\">\n        {{#pendingRows}}\n        <div class=\"tx-row\">\n          <div class=\"tx-row-interactive\" data-open-cita=\"{{id}}\" role=\"button\" tabindex=\"0\" aria-label=\"Ver cita de {{personName}}\">\n            <div class=\"tx-title\">{{personName}} <span class=\"badge badge-indigo\">{{status}}</span></div>\n            <div class=\"tx-sub\">{{date}} · {{start}} · {{place}}{{#serviceSummary}} · {{serviceSummary}}{{/serviceSummary}}{{#hasPartialPayment}} · Abonado {{receivedFormatted}}{{/hasPartialPayment}}</div>\n          </div>\n          <div class=\"tx-pending-actions\">\n            <span class=\"num tx-pending-balance\">{{balance}}</span>\n            <button type=\"button\" class=\"btn-sm btn-primary btn-compact\" data-cobrar-cita=\"{{id}}\">Cobrar saldo</button>\n          </div>\n        </div>\n        {{/pendingRows}}\n      </div>\n    </section>\n    {{/hasPending}}\n    <section class=\"income-payments\">\n      <div class=\"section-head\"><h3>Cobros recibidos</h3><span class=\"section-count\">{{paymentCountNumber}}</span></div>\n      <div class=\"card money-list-card\">\n        {{#hasPayments}}\n          {{#payments}}\n          <div class=\"tx-row tx-row-clickable\" data-edit-ingreso=\"{{id}}\" role=\"button\" tabindex=\"0\" aria-label=\"Editar cobro de {{payer}}\">\n            <div>\n              <div class=\"tx-title\">{{payer}}\n                {{#isRefund}}<span class=\"badge badge-rose\">Devolución</span>{{/isRefund}}\n                {{#isAppointmentPayment}}<span class=\"badge badge-teal\">Cita</span>{{/isAppointmentPayment}}\n              </div>\n              <div class=\"tx-sub\">{{date}} · {{method}}{{#note}} · {{note}}{{/note}}</div>\n            </div>\n            <div class=\"tx-amount num {{amountClass}}\">{{amountLabel}}</div>\n          </div>\n          {{/payments}}\n        {{/hasPayments}}\n        {{^hasPayments}}\n        <div class=\"empty-state money-empty-state\">\n          <span class=\"empty-state-icon\" aria-hidden=\"true\">↗</span>\n          <div><h4>Aún no hay cobros</h4><p>Los pagos registrados desde tus citas aparecerán aquí en {{rangeLabel}}.</p></div>\n        </div>\n        {{/hasPayments}}\n      </div>\n    </section>\n  </section>\n  {{/showIncome}}\n\n  {{#showExpenses}}\n  <section class=\"money-section money-expenses\">\n    <div class=\"money-view-heading\">\n      <div>\n        <span class=\"view-eyebrow\">CONTROL DE SALIDAS</span>\n        <h3>Gastos</h3>\n        <p>Registra gastos y revisa cuánto representan en el período.</p>\n      </div>\n      <div class=\"expense-actions\">\n        <button type=\"button\" class=\"btn-sm btn-primary\" id=\"btnAddOtroGasto\">+ Registrar gasto</button>\n        <button type=\"button\" class=\"btn-sm btn-soft\" id=\"btnProgramarGasto\">Programar gasto</button>\n        <button type=\"button\" class=\"btn-sm btn-ghost\" id=\"btnGestionarCategorias\">Categorías</button>\n      </div>\n    </div>\n    <div class=\"money-period-controls period-controls-panel\">\n      {{{scopeCarousel}}}{{{periodNavigation}}}{{{periodCloseControl}}}\n    </div>\n    <section class=\"card expense-summary\">\n      <div class=\"expense-summary-label\">{{expenseSummaryLabel}}</div>\n      <div class=\"expense-summary-total num\">{{expenseTotal}}</div>\n      <div class=\"expense-breakdown\">\n        {{#hasBreakdown}}\n          {{#breakdownRows}}<div class=\"expense-breakdown-item\"><span>{{label}}</span><strong class=\"num\">{{amount}}</strong></div>{{/breakdownRows}}\n        {{/hasBreakdown}}\n        {{^hasBreakdown}}<div class=\"expense-empty\">No hay gastos para esta frecuencia en {{rangeLabel}}.</div>{{/hasBreakdown}}\n      </div>\n      <div class=\"expense-type-breakdown\">\n        <span class=\"control-group-label\">Por tipo de gasto (con el filtro actual)</span>\n        {{#typeSummary}}<div class=\"expense-breakdown-item\"><span>{{label}}</span><strong class=\"num\">{{amount}}</strong></div>{{/typeSummary}}\n      </div>\n      <p>{{expenseSummaryNote}}</p>\n    </section>\n    {{#hasPendingExpenses}}\n    <div class=\"callout callout-info\">Gastos registrados pendientes de pago en el período: <strong class=\"num\">{{pendingExpenses}}</strong>. No están incluidos en el total real.</div>\n    {{/hasPendingExpenses}}\n    <section class=\"expense-schedules\">\n      <div class=\"section-head\">\n        <div>\n          <h3>Gastos recurrentes</h3>\n          <span class=\"expense-filter-note\">Cada gasto aparece como pendiente cuando llega su fecha; no se proyectan cargos futuros.</span>\n        </div>\n        <span class=\"section-count\">{{scheduledExpenseCount}}</span>\n      </div>\n      <div class=\"card expense-movement-list\">\n        {{#hasScheduledExpenses}}\n          {{#scheduledExpenses}}\n          <div class=\"tx-row expense-schedule-row\">\n            <div class=\"expense-movement-info\">\n              <div class=\"tx-title\">{{name}} <span class=\"badge {{statusClass}}\">{{statusLabel}}</span></div>\n              <div class=\"tx-sub\">{{category}} · {{recurrenceSummary}} · {{amountType}} · {{amount}} · {{occurrenceSummary}}</div>\n            </div>\n            <div class=\"expense-schedule-actions\">\n              <button type=\"button\" class=\"btn-sm btn-soft\" data-edit-gasto-programado=\"{{id}}\">Editar</button>\n              {{#canToggle}}<button type=\"button\" class=\"btn-sm btn-ghost\" data-toggle-gasto-programado=\"{{id}}\">{{toggleLabel}}</button>{{/canToggle}}\n            </div>\n          </div>\n          {{/scheduledExpenses}}\n        {{/hasScheduledExpenses}}\n        {{^hasScheduledExpenses}}\n          <p class=\"expense-empty\">Aún no hay gastos programados.</p>\n        {{/hasScheduledExpenses}}\n      </div>\n    </section>\n    <section class=\"expense-movements\">\n      <div class=\"section-head\">\n        <div>\n          <h3>Movimientos ({{movementCount}})</h3>\n          <span class=\"expense-filter-note\">Los pagos reales usan su fecha de pago; los gastos pendientes usan su fecha de ocurrencia. El filtro de frecuencia muestra un subtotal.</span>\n        </div>\n      </div>\n      <div class=\"control-group expense-frequency-filter\">\n        <span class=\"control-group-label\">Filtrar por frecuencia de categoría</span>\n        <div class=\"carousel-shell\" data-carousel>\n          <button type=\"button\" class=\"carousel-arrow\" data-car-prev aria-label=\"Ver frecuencias anteriores\"></button>\n          <div class=\"carousel-track\" role=\"tablist\" aria-label=\"Filtrar movimientos por frecuencia\">\n            {{#frequencyOptions}}<button type=\"button\" class=\"pill-tab {{#active}}active{{/active}}\" data-otro-gasto-frecuencia=\"{{label}}\">{{label}}</button>{{/frequencyOptions}}\n          </div>\n          <button type=\"button\" class=\"carousel-arrow\" data-car-next aria-label=\"Ver frecuencias siguientes\"></button>\n        </div>\n      </div>\n      <div class=\"card expense-movement-list\">\n        {{#hasMovements}}\n          {{#movements}}\n          <div class=\"tx-row expense-movement-row\" data-edit-otro-gasto=\"{{id}}\" role=\"button\" tabindex=\"0\" aria-label=\"Editar gasto {{title}}\">\n            <div class=\"expense-movement-info\">\n              <div class=\"tx-title\">{{title}} <span class=\"badge {{badgeClass}}\">{{frequency}}</span> <span class=\"badge badge-indigo\">{{expenseType}}</span>{{#isPending}} <span class=\"badge badge-rose\">Pendiente</span>{{/isPending}}</div>\n              <div class=\"tx-sub\">{{date}}{{#detail}} · {{detail}}{{/detail}}</div>\n            </div>\n            <div class=\"tx-amount num val-rose\">− {{value}}</div>\n          </div>\n          {{/movements}}\n        {{/hasMovements}}\n        {{^hasMovements}}<p class=\"expense-empty\">{{emptyMovements}}</p>{{/hasMovements}}\n      </div>\n    </section>\n  </section>\n  {{/showExpenses}}\n\n  {{#showApartments}}\n  <section class=\"money-section money-apartments\">\n    <div class=\"money-view-heading\">\n      <div>\n        <span class=\"view-eyebrow\">PLANIFICACIÓN FINANCIERA</span>\n        <h3>Apartados</h3>\n        <p>Organiza el dinero que quieres reservar y revisa cuánto falta por separar.</p>\n      </div>\n    </div>\n    <div class=\"money-period-controls period-controls-panel\">\n      {{{periodCarousel}}}{{{periodNavigation}}}{{{periodCloseControl}}}\n    </div>\n    <div class=\"apartments-overview\">\n      <div class=\"callout callout-info\"><strong>Cálculo automático:</strong> {{apartmentCallout}}</div>\n      <div class=\"card apartments-summary-card\">\n        <div class=\"apartments-balance\">\n          <div class=\"apartments-balance-copy\">\n            <span class=\"apartments-balance-label\">Saldo libre estimado</span>\n            <strong class=\"apartments-balance-value num\">{{availableAfterApartments}}</strong>\n            <span class=\"apartments-balance-caption\">Después de aplicar gastos y reglas en este período</span>\n          </div>\n          <span class=\"apartments-balance-icon\" aria-hidden=\"true\">$</span>\n        </div>\n        <div class=\"apartments-quick-stats\">\n          <div><span>Programado</span><strong class=\"num\">{{plannedApartments}}</strong></div>\n          <div><span>Por separar</span><strong class=\"num\">{{pendingApartments}}</strong></div>\n        </div>\n        <details class=\"apartments-calculation\">\n          <summary class=\"apartments-summary-title\">Ver cómo se calcula</summary>\n          <div class=\"apartments-summary-list\">\n            {{#apartmentSummaryRows}}\n            <div class=\"apartments-summary-row {{rowClass}}\"><span>{{label}}</span><span class=\"num {{valueClass}}\">{{value}}</span></div>\n            {{/apartmentSummaryRows}}\n          </div>\n        </details>\n        <div class=\"apartments-summary-footnote\">En <strong>Resumen general</strong> se muestra el saldo estimado después de gastos y diezmo ({{availableBalance}}). Los aportes registrados abajo reflejan dinero efectivamente separado o entregado.</div>\n      </div>\n    </div>\n    <section class=\"apartments-rules\">\n      <div class=\"section-head\">\n        <div><h3>Reglas automáticas</h3><span class=\"section-subtitle\">Aportes calculados para el período</span></div>\n        <div class=\"apartments-heading-actions\"><span class=\"section-count\">{{ruleCount}}</span><button type=\"button\" class=\"btn-sm btn-primary\" id=\"btnNewApartado\"><span aria-hidden=\"true\">＋</span> Nueva regla</button></div>\n      </div>\n      {{#hasRules}}\n      <div class=\"list-stack\">\n        {{#rules}}\n        <div class=\"card rule-card\">\n          <div class=\"rule-card-head\">\n            <div>\n              <div class=\"rule-card-title-row\"><strong>{{name}}</strong><span class=\"badge {{statusBadgeClass}}\">{{statusLabel}}</span></div>\n              <div class=\"rule-card-meta\">{{ruleValue}} · Destino: {{destination}}</div>\n            </div>\n            <div class=\"rule-card-amount\"><span>A separar</span><strong class=\"num val-indigo rule-card-due\">{{due}}</strong></div>\n          </div>\n          <div class=\"rule-card-progressbar\" role=\"progressbar\" aria-label=\"Progreso de {{name}}\" aria-valuenow=\"{{percent}}\" aria-valuemin=\"0\" aria-valuemax=\"100\">\n            <span style=\"{{progressStyle}}\"></span>\n          </div>\n          <div class=\"rule-card-formula\"><strong>Cálculo aplicado:</strong> {{formula}} = <strong class=\"num\">{{due}}</strong></div>\n          <div class=\"rule-card-progress\"><span>{{progressLabel}}</span><span>Separado: <strong class=\"num\">{{delivered}}</strong> · Falta: <strong class=\"num\">{{remaining}}</strong></span></div>\n          <div class=\"rule-card-actions\">\n            <button type=\"button\" class=\"btn-sm btn-soft\" data-record-ap=\"{{id}}\">Registrar aporte</button>\n            <button type=\"button\" class=\"btn-sm btn-ghost\" data-edit-ap=\"{{id}}\">Configurar regla</button>\n          </div>\n        </div>\n        {{/rules}}\n      </div>\n      {{/hasRules}}\n      {{^hasRules}}\n      <div class=\"empty-state\">\n        <span class=\"empty-state-icon\" aria-hidden=\"true\">◇</span>\n        <div><h4>Aún no tienes reglas de ahorro</h4><p>Crea una regla para calcular cuánto separar en cada período.</p></div>\n      </div>\n      {{/hasRules}}\n    </section>\n    <section class=\"apartments-rules apartments-tithe\">\n      <div class=\"section-head\">\n        <div>\n          <h3>Diezmo configurable e historial</h3>\n          <span class=\"section-subtitle\">Configuración: {{titheConfigurationValue}} · {{titheConfigurationMeta}}</span>\n          <span class=\"section-subtitle\">Deducciones definitivas cerradas que corresponden al período consultado</span>\n        </div>\n        <button type=\"button\" class=\"btn-sm btn-soft\" data-edit-ap=\"apa_diezmo\">Configurar diezmo</button>\n      </div>\n      {{#hasTitheDeductions}}\n      <div class=\"list-stack\">\n        {{#titheDeductions}}\n        <div class=\"card rule-card\">\n          <div class=\"rule-card-head\">\n            <div>\n              <strong>Diezmo {{percentage}}</strong>\n              <div class=\"rule-card-meta\">{{range}} · {{status}}</div>\n            </div>\n            <div class=\"rule-card-amount\"><span>Deducción</span><strong class=\"num val-indigo rule-card-due\">{{amount}}</strong></div>\n          </div>\n          <div class=\"rule-card-formula\">Ganancia neta utilizada: <strong class=\"num\">{{base}}</strong></div>\n        </div>\n        {{/titheDeductions}}\n      </div>\n      {{/hasTitheDeductions}}\n      {{^hasTitheDeductions}}\n      <div class=\"empty-state\"><div><h4>No hay deducciones definitivas en este período</h4><p>Las estimaciones provisionales se muestran por separado y no se registran como historial.</p></div></div>\n      {{/hasTitheDeductions}}\n    </section>\n  </section>\n  {{/showApartments}}\n\n  {{#showSummary}}\n  <section class=\"money-section money-summary\">\n    <div class=\"money-view-heading\">\n      <div>\n        <span class=\"view-eyebrow\">ANÁLISIS DEL PERÍODO</span>\n        <h3>Análisis financiero</h3>\n        <p>Compara ingresos, gastos y saldo; descarga el detalle financiero o guarda este resumen como PDF.</p>\n      </div>\n      <div class=\"expense-actions money-report-actions\">\n        <button type=\"button\" class=\"btn-sm btn-soft\" id=\"btnExportFinanceCsv\">Descargar informe CSV</button>\n        <button type=\"button\" class=\"btn-sm btn-primary\" id=\"btnPrintFinanceReport\">Imprimir / Guardar PDF</button>\n      </div>\n    </div>\n    <div class=\"money-period-controls period-controls-panel\">\n      {{{periodCarousel}}}{{{periodNavigation}}}{{{periodCloseControl}}}\n    </div>\n    <div class=\"card money-chart-card\">\n      <div class=\"chart-card-heading\">\n        <div>\n          <h4>Comparativa del período</h4>\n          <span>Valores en pesos colombianos</span>\n        </div>\n        <div class=\"chart-heading-meta\">\n          <span class=\"badge badge-teal comparison-badge\">{{comparisonLabel}}</span>\n          <span class=\"chart-legend\"><i></i> Monto</span>\n        </div>\n      </div>\n      <svg class=\"money-chart-svg\" viewBox=\"0 0 320 120\" role=\"img\" aria-label=\"Gráfico financiero\">\n        <line x1=\"10\" y1=\"96\" x2=\"310\" y2=\"96\" stroke=\"var(--border-strong)\" stroke-width=\"1\"/>\n        {{#bars}}\n        <text x=\"{{textX}}\" y=\"{{valueY}}\" text-anchor=\"middle\" font-size=\"9\" font-weight=\"700\" fill=\"var(--text-muted)\">{{valueLabel}}</text>\n        <rect x=\"{{x}}\" y=\"{{y}}\" width=\"42\" height=\"{{height}}\" rx=\"8\" fill=\"{{color}}\"/>\n        <text x=\"{{textX}}\" y=\"112\" text-anchor=\"middle\" font-size=\"10\" fill=\"var(--text-light)\">{{label}}</text>\n        {{/bars}}\n      </svg>\n      {{^hasComparisonData}}<p class=\"chart-empty-note\">Cuando registres ingresos o gastos, aquí podrás comparar los valores del período.</p>{{/hasComparisonData}}\n    </div>\n    <div class=\"ind-grid\">\n      {{#indicators}}\n      <div class=\"ind-card {{#wide}}span-2{{/wide}}\">\n        <div class=\"ind-name\">{{name}}</div>\n        <div class=\"ind-val num {{valueClass}}\">{{value}}</div>\n        <div class=\"ind-hint\">{{hint}}</div>\n      </div>\n      {{/indicators}}\n    </div>\n  </section>\n  {{/showSummary}}\n</div>\n","history":"<div class=\"history-page\">\n  <section class=\"view-heading\">\n    <div>\n      <span class=\"view-eyebrow\">PERÍODOS CERRADOS</span>\n      <h3>Historial de movimientos</h3>\n      <p>Consulta movimientos, saldos, diezmo y aportes a reglas automáticas por período. Descarga cada período o todo el historial en PDF y Excel.</p>\n    </div>\n  </section>\n  {{#hasPeriods}}\n  <div class=\"callout callout-info\">Los períodos cerrados están protegidos. Puedes eliminar uno o todo el historial; la operación elimina sus cobros y gastos asignados, pero conserva y desvincula los aportes a reglas automáticas.</div>\n  <section class=\"history-export-panel\" aria-label=\"Descargar historial completo\">\n    <div class=\"history-export-copy\">\n      <span class=\"view-eyebrow\">DESCARGAS</span>\n      <strong>Guarda una copia de tu historial</strong>\n      <p>Incluye los resúmenes, gráficos y movimientos archivados.</p>\n    </div>\n    <div class=\"history-actions\" role=\"group\" aria-label=\"Formatos del historial completo\">\n      <button type=\"button\" class=\"btn-sm btn-soft\" data-history-print=\"all\">Guardar historial completo como PDF</button>\n      <button type=\"button\" class=\"btn-sm btn-primary\" data-history-export-xlsx=\"all\">Descargar historial completo en Excel</button>\n      <button type=\"button\" class=\"btn-sm btn-danger-soft\" data-history-delete-all>Eliminar todos los períodos</button>\n    </div>\n    <p class=\"history-export-hint\">Para el PDF, selecciona «Guardar como PDF» en el diálogo de impresión.</p>\n  </section>\n  <section class=\"history-overview\" aria-label=\"Resumen de períodos cerrados\">\n    <article class=\"card history-overview-card\">\n      <span>Períodos guardados</span>\n      <strong>{{closedPeriodCount}}</strong>\n      <small>{{movementSummaryLabel}}</small>\n    </article>\n    <article class=\"card history-overview-card\">\n      <span>Ingresos netos</span>\n      <strong class=\"val-primary num\">{{incomeTotal}}</strong>\n      <small>Brutos {{grossIncomeTotal}} · devoluciones {{refundTotal}}</small>\n    </article>\n    <article class=\"card history-overview-card\">\n      <span>Gastos pagados</span>\n      <strong class=\"val-rose num\">{{expensesTotal}}</strong>\n      <small>En períodos cerrados</small>\n    </article>\n    <article class=\"card history-overview-card\">\n      <span>Saldo después del diezmo</span>\n      <strong class=\"num\">{{netAfterTitheTotal}}</strong>\n      <small>Ingresos netos menos gastos y diezmo registrado</small>\n    </article>\n    <article class=\"card history-overview-card\">\n      <span>Diezmo pendiente de entregar</span>\n      <strong class=\"num val-rose\">{{tithePendingTotal}}</strong>\n      <small>Deducciones registradas menos entregas</small>\n    </article>\n  </section>\n  <section class=\"history-period-list\" aria-label=\"Historial de períodos financieros\">\n    {{#periods}}\n    <article class=\"card history-period-card\" data-history-period-id=\"{{id}}\">\n      <header class=\"history-period-summary\">\n        <div>\n          <span class=\"badge badge-indigo\">{{type}}</span>\n          <h4>{{label}}</h4>\n          <span class=\"section-subtitle\">{{range}} · Cerrado {{closedAt}}</span>\n        </div>\n        <div class=\"history-period-totals\">\n          <span>{{movementCountLabel}}</span>\n          <strong class=\"num\">Saldo después del diezmo {{netAfterTitheTotal}}</strong>\n          {{#hasAvailableAfterSavings}}\n          <strong class=\"num history-period-available\">Disponible después del diezmo y ahorro aportado {{availableAfterSavingsTotal}}</strong>\n          {{/hasAvailableAfterSavings}}\n          <div class=\"history-period-actions\" role=\"group\" aria-label=\"Acciones para {{label}}\">\n            <button type=\"button\" class=\"btn-sm btn-soft\" data-history-print=\"{{id}}\">Guardar PDF</button>\n            <button type=\"button\" class=\"btn-sm btn-soft\" data-history-export-xlsx=\"{{id}}\">Descargar Excel</button>\n            <button type=\"button\" class=\"btn-sm btn-danger-soft\" data-history-delete=\"{{id}}\">Eliminar período</button>\n          </div>\n        </div>\n      </header>\n      <figure class=\"history-chart\" aria-label=\"Gráfico de ingresos, gastos y saldo de {{label}}\">\n        <figcaption>Comparación financiera</figcaption>\n        {{#chartBars}}\n        <div class=\"history-chart-row\">\n          <span class=\"history-chart-label\">{{label}}</span>\n          <div\n            class=\"history-chart-track\"\n            role=\"meter\"\n            aria-label=\"{{label}}\"\n            aria-valuemin=\"0\"\n            aria-valuemax=\"100\"\n            aria-valuenow=\"{{width}}\"\n            aria-valuetext=\"{{valueLabel}}\"\n          >\n            <span class=\"history-chart-bar {{className}}\" style=\"width: {{width}}%\"></span>\n          </div>\n          <strong class=\"history-chart-value num\">{{valueLabel}}</strong>\n        </div>\n        {{/chartBars}}\n      </figure>\n      {{#pendingTotal}}\n      <p class=\"history-period-pending\">Gastos pendientes (no restados): <strong class=\"num\">{{pendingTotal}}</strong></p>\n      {{/pendingTotal}}\n      {{#hasTitheActivity}}\n      <p class=\"history-period-tithe\">\n        Diezmo registrado: <strong class=\"num\">{{titheTotal}}</strong> ·\n        entregado: <strong class=\"num\">{{titheDeliveredTotal}}</strong> ·\n        pendiente de entregar: <strong class=\"num\">{{tithePendingTotal}}</strong> ·\n        saldo después del diezmo: <strong class=\"num\">{{netAfterTitheTotal}}</strong>.\n      </p>\n      {{/hasTitheActivity}}\n      {{#hasRuleContributions}}\n      <section class=\"history-period-savings\" aria-label=\"Aportes a reglas automáticas de {{label}}\">\n        <div class=\"history-period-savings-heading\">\n          <strong>Aportes a reglas automáticas</strong>\n          <strong class=\"num\">Total aportado {{ruleContributionTotal}}</strong>\n        </div>\n        {{#ruleContributions}}\n        <div class=\"history-period-savings-row\">\n          <span>{{ruleName}} · {{date}}</span>\n          <strong class=\"num\">{{amount}}</strong>\n        </div>\n        {{/ruleContributions}}\n      </section>\n      {{/hasRuleContributions}}\n      {{#hasMovementsAfterClose}}\n      <p class=\"history-period-after-close\">\n        <strong>{{postCloseMovementCountLabel}} ({{closedDate}}).</strong>\n        Ingresos netos: <strong class=\"num\">{{postCloseIncomeTotal}}</strong> ·\n        gastos pagados: <strong class=\"num\">{{postCloseExpensesTotal}}</strong> ·\n        saldo: <strong class=\"num\">{{postCloseNetTotal}}</strong>.\n        {{#postClosePendingTotal}}\n        Gastos pendientes (no restados): <strong class=\"num\">{{postClosePendingTotal}}</strong>.\n        {{/postClosePendingTotal}}\n      </p>\n      {{/hasMovementsAfterClose}}\n      <details class=\"history-movement-details\">\n        <summary>Ver {{movementCountLabel}}</summary>\n        <div class=\"money-list-card\">\n        {{#hasMovements}}\n          {{#movements}}\n          <div class=\"tx-row\">\n            <div>\n              <div class=\"tx-title\">{{title}}</div>\n              <div class=\"tx-sub\">{{date}}{{#detail}} · {{detail}}{{/detail}}</div>\n            </div>\n            <div class=\"tx-amount num {{amountClass}}\">{{amount}}</div>\n          </div>\n          {{/movements}}\n        {{/hasMovements}}\n        {{^hasMovements}}<p class=\"expense-empty\">El período se cerró sin movimientos registrados.</p>{{/hasMovements}}\n        </div>\n      </details>\n    </article>\n    {{/periods}}\n  </section>\n  {{/hasPeriods}}\n  {{^hasPeriods}}\n  <div class=\"empty-state\">\n    <span class=\"empty-state-icon\" aria-hidden=\"true\">◷</span>\n    <div>\n      <h4>Aún no hay períodos cerrados</h4>\n      <p>Ve a Dinero, selecciona el período que quieras guardar y elige «Cerrar y guardar período».</p>\n    </div>\n  </div>\n  {{/hasPeriods}}\n</div>\n","periodNavigation":"<div class=\"period-navigation-shell\">\n  <div class=\"period-navigation {{#showTodayButton}}period-navigation-with-today{{/showTodayButton}}\" aria-label=\"{{ariaLabel}}\">\n    <button type=\"button\" class=\"btn-sm btn-ghost\" data-period-step=\"prev\" aria-label=\"Período anterior\">\n      <svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"m15 18-6-6 6-6\"></path></svg>\n    </button>\n    <span class=\"period-navigation-label\">{{label}}</span>\n    {{#showTodayButton}}<button type=\"button\" class=\"btn-sm btn-soft period-today-btn\" data-period-step=\"today\" aria-label=\"Volver al período actual\">Hoy</button>{{/showTodayButton}}\n    <button type=\"button\" class=\"btn-sm btn-ghost\" data-period-step=\"next\" aria-label=\"Período siguiente\">\n      <svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"m9 18 6-6-6-6\"></path></svg>\n    </button>\n  </div>\n</div>\n","periodCustomization":"<div class=\"period-customize\">\n  <button type=\"button\" class=\"btn-sm btn-soft period-customize-trigger\" data-period-customize aria-expanded=\"false\">\n    Personalizar período\n  </button>\n  <dialog class=\"period-config-dialog\" data-period-config-panel aria-modal=\"true\" aria-labelledby=\"periodConfigTitle\">\n    <section class=\"period-config\">\n      <header class=\"period-config-header\">\n        <div>\n          <span class=\"period-config-eyebrow\">AJUSTES DEL PERÍODO</span>\n          <h3 id=\"periodConfigTitle\">Personalizar período {{optionLabel}}</h3>\n        </div>\n        <button type=\"button\" class=\"period-config-close\" data-period-cancel aria-label=\"Cerrar personalización\">\n          <span aria-hidden=\"true\">×</span>\n        </button>\n      </header>\n      <p class=\"period-config-intro\">Elige cómo quieres delimitar esta frecuencia. El ajuste se guarda solo para esta opción.</p>\n      <div class=\"period-config-body\">\n        <label class=\"field-group\">\n          <span class=\"field-label\">Tipo de período</span>\n          <select class=\"input-box\" data-period-mode>\n            <option value=\"calendario\" {{#calendarMode}}selected{{/calendarMode}}>Período de calendario</option>\n            <option value=\"anclado\" {{#anchoredMode}}selected{{/anchoredMode}}>Ciclo desde una fecha elegida</option>\n            <option value=\"rango\" {{#rangeMode}}selected{{/rangeMode}}>Rango exacto</option>\n          </select>\n        </label>\n        <div class=\"period-config-fields\" data-period-anchored-fields>\n          <label class=\"field-group\">\n            <span class=\"field-label\">Repetir cada</span>\n            <input type=\"number\" class=\"input-box num\" data-period-interval min=\"1\" max=\"32767\" step=\"1\" value=\"{{interval}}\" />\n          </label>\n          <label class=\"field-group\">\n            <span class=\"field-label\">Fecha de inicio</span>\n            <input type=\"date\" class=\"input-box\" data-period-anchor value=\"{{anchorDate}}\" />\n          </label>\n          <p class=\"field-help\">Los ciclos consecutivos no se solapan: el siguiente comienza el día posterior al anterior.</p>\n        </div>\n        <div class=\"period-config-fields\" data-period-range-fields>\n          <label class=\"field-group\">\n            <span class=\"field-label\">Desde (incluida)</span>\n            <input type=\"date\" class=\"input-box\" data-period-start value=\"{{rangeStart}}\" />\n          </label>\n          <label class=\"field-group\">\n            <span class=\"field-label\">Hasta (incluida)</span>\n            <input type=\"date\" class=\"input-box\" data-period-end value=\"{{rangeEnd}}\" />\n          </label>\n        </div>\n      </div>\n      <footer class=\"period-config-actions\">\n        <button type=\"button\" class=\"btn-sm btn-ghost\" data-period-cancel>Cancelar</button>\n        <button type=\"button\" class=\"btn-sm btn-primary\" data-period-apply>Aplicar período</button>\n      </footer>\n    </section>\n  </dialog>\n</div>\n","agendaPeriodNavigation":"<div class=\"period-navigation {{#showTodayButton}}period-navigation-with-today{{/showTodayButton}}\" aria-label=\"Navegación del período de citas\">\n  <button type=\"button\" class=\"btn-sm btn-ghost\" id=\"btnPrevRange\" aria-label=\"Período anterior\">◀</button>\n  <span class=\"period-navigation-label\">{{label}}</span>\n  {{#showTodayButton}}<button type=\"button\" class=\"btn-sm btn-soft period-today-btn\" id=\"btnTodayRange\" aria-label=\"Ir a hoy\">Hoy</button>{{/showTodayButton}}\n  <button type=\"button\" class=\"btn-sm btn-ghost\" id=\"btnNextRange\" aria-label=\"Período siguiente\">▶</button>\n</div>\n","periodCarousel":"<div class=\"control-group period-options-control\">\n  <span class=\"control-group-label\">Período</span>\n  <div class=\"period-options-row\">\n    <div class=\"carousel-shell\" data-carousel>\n      <button type=\"button\" class=\"carousel-arrow\" data-car-prev aria-label=\"Ver períodos anteriores\"></button>\n      <div class=\"carousel-track\" role=\"tablist\" aria-label=\"Período de {{section}}\">\n        {{#options}}\n        <button type=\"button\" role=\"tab\" aria-selected=\"{{#active}}true{{/active}}{{^active}}false{{/active}}\" class=\"pill-tab {{#active}}active{{/active}}\" data-period-option=\"{{id}}\">{{label}}</button>\n        {{/options}}\n      </div>\n      <button type=\"button\" class=\"carousel-arrow\" data-car-next aria-label=\"Ver períodos siguientes\"></button>\n    </div>\n  </div>\n  <div class=\"period-customize-row\">\n    {{{periodCustomization}}}\n  </div>\n</div>\n","expenseScopeCarousel":"<div class=\"control-group period-options-control\">\n  <span class=\"control-group-label\">Período de los gastos</span>\n  <div class=\"period-options-row\">\n    <div class=\"carousel-shell\" data-carousel>\n      <button type=\"button\" class=\"carousel-arrow\" data-car-prev aria-label=\"Ver períodos anteriores\"></button>\n      <div class=\"carousel-track\" role=\"tablist\" aria-label=\"Período de gastos\">\n        {{#options}}\n        <button type=\"button\" role=\"tab\" aria-selected=\"{{#active}}true{{/active}}{{^active}}false{{/active}}\" class=\"pill-tab {{#active}}active{{/active}}\" data-period-scope=\"{{id}}\">{{label}}</button>\n        {{/options}}\n      </div>\n      <button type=\"button\" class=\"carousel-arrow\" data-car-next aria-label=\"Ver períodos siguientes\"></button>\n    </div>\n  </div>\n  <div class=\"period-customize-row\">\n    {{{periodCustomization}}}\n  </div>\n</div>\n","iconSun":"<svg viewBox=\"0 0 24 24\" width=\"17\" height=\"17\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l1.41 1.41\"/></svg>\n","iconMoon":"<svg viewBox=\"0 0 24 24\" width=\"17\" height=\"17\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z\"/></svg>\n","iconChevronLeft":"<svg viewBox=\"0 0 24 24\" width=\"14\" height=\"14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><polyline points=\"15 18 9 12 15 6\"/></svg>\n","iconChevronRight":"<svg viewBox=\"0 0 24 24\" width=\"14\" height=\"14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><polyline points=\"9 18 15 12 9 6\"/></svg>\n","modal-appointment":"\n  <div class=\"modal-head\">\n    <h3>{{title}}</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n\n  <div class=\"field-group\">\n    <div class=\"field-label-row\">\n      <label class=\"field-label\" for=\"citPac\">Paciente</label>\n      <button type=\"button\" class=\"link-btn link-btn-compact\" id=\"btnInlineNewPersona\">+ Agregar paciente</button>\n    </div>\n    {{#hasPatients}}\n    <select id=\"citPac\" class=\"input-box\">\n      {{#patients}}\n      <option value=\"{{id}}\" {{#selected}}selected{{/selected}}>{{name}}</option>\n      {{/patients}}\n    </select>\n    {{/hasPatients}}\n    {{^hasPatients}}\n    <div class=\"callout callout-warn callout-row\">\n      <span>Aún no tienes pacientes registrados.</span>\n      <button type=\"button\" class=\"btn-sm btn-primary btn-compact\" id=\"btnModalCreateFirstPerson\">+ Agregar primer paciente</button>\n    </div>\n    <select id=\"citPac\" class=\"input-box hidden\"></select>\n    {{/hasPatients}}\n  </div>\n\n  <div class=\"field-group\">\n    <span class=\"field-label\">Servicios</span>\n    <div id=\"citServices\" class=\"service-choice-list\">\n      {{#hasServices}}\n        {{#services}}\n        <label class=\"service-choice\">\n          <input type=\"checkbox\" data-cit-service=\"{{id}}\" {{#checked}}checked{{/checked}} />\n          <span class=\"service-choice-copy\">\n            <strong>{{name}}</strong>\n            <span>{{priceFormatted}} · {{duration}} min</span>\n          </span>\n        </label>\n        {{/services}}\n      {{/hasServices}}\n      {{^hasServices}}\n        {{#hasServiceCatalog}}\n        <p class=\"service-choice-empty\">No hay servicios asignados a esta persona. Asígnale uno desde su ficha.</p>\n        {{/hasServiceCatalog}}\n        {{^hasServiceCatalog}}\n        <p class=\"service-choice-empty\">Aún no tienes servicios. Crea uno en Agenda → Servicios para poder agendar citas.</p>\n        {{/hasServiceCatalog}}\n      {{/hasServices}}\n    </div>\n    <span class=\"field-help\" id=\"citDurationSummary\"></span>\n  </div>\n\n  <div class=\"form-grid-2 appointment-date-time\">\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"citFecha\">Fecha</label>\n      <input type=\"date\" id=\"citFecha\" class=\"input-box\" value=\"{{defaultDate}}\" />\n    </div>\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"citInicio\">Hora</label>\n      <input type=\"time\" id=\"citInicio\" class=\"input-box\" value=\"{{defaultStart}}\" />\n    </div>\n  </div>\n\n  <div class=\"form-grid-2\">\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"citValor\">Valor de la cita (COP)</label>\n      <input type=\"number\" id=\"citValor\" class=\"input-box num\" value=\"{{defaultValue}}\" step=\"5000\" />\n      <span class=\"field-help\">{{valueHelp}}</span>\n    </div>\n    {{#isEdit}}\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"citEstado\">Estado</label>\n      <select id=\"citEstado\" class=\"input-box\">\n        {{#statuses}}\n        <option value=\"{{value}}\" {{#selected}}selected{{/selected}}>{{label}}</option>\n        {{/statuses}}\n      </select>\n    </div>\n    {{/isEdit}}\n    {{^isEdit}}\n    <div class=\"field-group recurrence-field\">\n      <label class=\"recurrence-toggle\" for=\"citRepetir\">\n        <input type=\"checkbox\" id=\"citRepetir\" />\n        <span class=\"recurrence-toggle-copy\">\n          <strong>Repetir esta cita</strong>\n          <span>Úsalo para dejar varias sesiones agendadas de una vez.</span>\n        </span>\n      </label>\n      <div class=\"recurrence-panel hidden\" id=\"citRecFields\">\n        <div class=\"form-grid-2\">\n          <div class=\"field-group\">\n            <label class=\"field-label\" for=\"citRecInterval\">Frecuencia</label>\n            <select id=\"citRecInterval\" class=\"input-box\">\n              <option value=\"1\">Cada semana</option>\n              <option value=\"2\">Cada 2 semanas</option>\n              <option value=\"3\">Cada 3 semanas</option>\n              <option value=\"4\">Cada 4 semanas</option>\n            </select>\n          </div>\n          <div class=\"field-group\">\n            <span class=\"field-label\">Días de la semana</span>\n            <div class=\"weekday-picker\" role=\"group\" aria-label=\"Días de la semana para las citas\">\n              {{#weekdays}}\n              <label class=\"weekday-choice\">\n                <input type=\"checkbox\" data-cit-weekday value=\"{{value}}\" {{#selected}}checked{{/selected}} />\n                <span>{{label}}</span>\n              </label>\n              {{/weekdays}}\n            </div>\n          </div>\n        </div>\n        <span class=\"field-help\">La fecha que elegiste siempre queda incluida. Puedes marcar otros días.</span>\n        <div class=\"field-group\">\n          <span class=\"field-label\">¿Cuándo termina?</span>\n          <label class=\"recurrence-end-choice\" id=\"citRecCountWrap\">\n            <input type=\"radio\" name=\"citRecEnd\" value=\"count\" checked />\n            <span>Después de</span>\n            <input type=\"number\" id=\"citRecCount\" class=\"input-box recurrence-count\" min=\"2\" max=\"{{maxSeriesAppointments}}\" value=\"4\" aria-label=\"Cantidad de citas\" />\n            <span>citas</span>\n          </label>\n          <label class=\"recurrence-end-choice\" id=\"citRecEndDateWrap\">\n            <input type=\"radio\" name=\"citRecEnd\" value=\"date\" />\n            <span>Hasta el</span>\n            <input type=\"date\" id=\"citRecEndDate\" class=\"input-box recurrence-end-date\" value=\"{{defaultRecurrenceEnd}}\" aria-label=\"Fecha en que termina la serie\" />\n          </label>\n          <span class=\"field-help\">Puedes agendar hasta 365 citas por serie.</span>\n        </div>\n        <div class=\"recurrence-preview\" id=\"citRecPreview\" role=\"status\" aria-live=\"polite\">\n          <strong>Así quedaría tu agenda</strong>\n          <span id=\"citRecPreviewText\"></span>\n        </div>\n      </div>\n    </div>\n    {{/isEdit}}\n  </div>\n\n  {{#isEdit}}\n  <div class=\"callout callout-info\">\n    <strong>Pagos recibidos:</strong> {{paymentsReceivedFormatted}} ·\n    <strong>Saldo de la cita:</strong> {{paymentBalanceFormatted}}.\n    Los cambios en la cita no modifican los pagos registrados.\n  </div>\n  {{#hasSeries}}\n  <div class=\"field-group series-edit-field\">\n    <label class=\"field-label\" for=\"citEditScope\">¿A cuáles citas aplicar los cambios?</label>\n    <select id=\"citEditScope\" class=\"input-box\">\n      <option value=\"one\">Solo esta cita</option>\n      <option value=\"future\">Esta y las siguientes</option>\n      <option value=\"all\">Todas las citas de la serie</option>\n    </select>\n    <span class=\"field-help\" id=\"citEditScopeHelp\">Esta serie tiene {{seriesAppointmentCount}} citas.</span>\n  </div>\n  {{/hasSeries}}\n  {{/isEdit}}\n\n  {{^isEdit}}\n  <div class=\"field-group modal-payment-box\">\n    <span class=\"field-label\">Pago de la cita</span>\n    <div class=\"chip-select\" id=\"citPagoChips\">\n      <button type=\"button\" class=\"chip-opt selected\" data-cit-pago=\"pendiente\">Pendiente por cobrar</button>\n      <button type=\"button\" class=\"chip-opt\" data-cit-pago=\"cobrada\">Ya cobrada ✓</button>\n    </div>\n    <div id=\"citPagoExtra\" class=\"modal-payment-extra hidden\">\n      <div class=\"field-group\">\n        <label class=\"field-label\" for=\"citFechaCobro\">Fecha real de cobro</label>\n        <input type=\"date\" id=\"citFechaCobro\" class=\"input-box\" value=\"{{paymentDateDefault}}\" />\n      </div>\n      <div class=\"field-group\">\n        <span class=\"field-label\">Tipo de pago</span>\n        <div class=\"chip-select\">\n          {{#methods}}\n          <button type=\"button\" class=\"chip-opt {{#selected}}selected{{/selected}}\" data-cit-medio=\"{{name}}\">{{name}}</button>\n          {{/methods}}\n        </div>\n      </div>\n      <div class=\"field-group\">\n        <label class=\"field-label\" for=\"citMontoPagado\">Monto recibido (COP)</label>\n        <input type=\"number\" id=\"citMontoPagado\" class=\"input-box num\" value=\"{{defaultPaymentAmount}}\" min=\"1\" step=\"1000\" />\n      </div>\n      <span class=\"field-help\">Este pago se registra para la primera cita agendada.</span>\n    </div>\n  </div>\n  {{/isEdit}}\n\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"citLugar\">Lugar / Dirección</label>\n    <input type=\"text\" id=\"citLugar\" class=\"input-box\" value=\"{{defaultPlace}}\" />\n  </div>\n\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"citNota\">Nota para la agenda (opcional)</label>\n    <input type=\"text\" id=\"citNota\" class=\"input-box\" value=\"{{defaultNote}}\" placeholder=\"Sin diagnósticos ni datos clínicos\" />\n  </div>\n\n  <div id=\"citConflictBox\" class=\"callout callout-warn hidden\" role=\"alert\"></div>\n  <div id=\"citPaidCancelWarn\" class=\"callout callout-warn hidden\" role=\"status\">\n    Esta cita ya tiene pagos registrados ({{paymentsReceivedFormatted}}). Si devolviste el dinero al cancelar, registra la devolución en Dinero.\n  </div>\n\n  <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnGuardarCita\">{{submitLabel}}</button>\n\n  {{#isEdit}}\n  <button type=\"button\" class=\"btn-sm btn-ghost btn-full\" id=\"btnIcsCita\">\n    <svg aria-hidden=\"true\" viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"></rect><path d=\"M16 3v4M8 3v4M3 10h18\"></path></svg>\n    Descargar cita para tu calendario\n  </button>\n  <button type=\"button\" class=\"btn-sm btn-danger-soft btn-full\" id=\"btnEliminarCita\">Eliminar cita</button>\n  {{#hasSeries}}\n  <span class=\"field-help\">Eliminar cita afecta solo a esta fecha de la serie.</span>\n  {{/hasSeries}}\n  <span class=\"field-help\">Al eliminarla, los cobros ya registrados se conservan.</span>\n  {{/isEdit}}\n","modal-appointment-services":"\n  {{#hasServices}}\n    {{#services}}\n    <label class=\"service-choice\">\n      <input type=\"checkbox\" data-cit-service=\"{{id}}\" {{#checked}}checked{{/checked}} />\n      <span class=\"service-choice-copy\">\n        <strong>{{name}}</strong>\n        <span>{{priceFormatted}} · {{duration}} min</span>\n      </span>\n    </label>\n    {{/services}}\n  {{/hasServices}}\n  {{^hasServices}}\n    {{#hasServiceCatalog}}\n    <p class=\"service-choice-empty\">No hay servicios asignados a esta persona. Asígnale uno desde su ficha.</p>\n    {{/hasServiceCatalog}}\n    {{^hasServiceCatalog}}\n    <p class=\"service-choice-empty\">Aún no tienes servicios. Crea uno en Agenda → Servicios para poder agendar citas.</p>\n    {{/hasServiceCatalog}}\n  {{/hasServices}}\n","modal-person":"\n  <div class=\"modal-head\">\n    <h3>{{title}}</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  <div class=\"callout callout-warn\">Solo datos administrativos. Sin diagnósticos ni datos clínicos (Ley 1581).</div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"npNom\">Nombre completo o alias</label>\n    <input type=\"text\" id=\"npNom\" class=\"input-box\" value=\"{{name}}\" placeholder=\"Ej. Laura Pérez\" required />\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"npIni\">Iniciales</label>\n    <input type=\"text\" id=\"npIni\" class=\"input-box\" value=\"{{initials}}\" placeholder=\"L.P.\" maxlength=\"6\" />\n  </div>\n  <div class=\"field-group\">\n    <span class=\"field-label\">Servicios que recibe</span>\n    <div class=\"service-choice-list\" id=\"npServices\">\n      {{#hasServices}}\n        {{#services}}\n        <label class=\"service-choice\">\n          <input type=\"checkbox\" data-person-service=\"{{id}}\" {{#checked}}checked{{/checked}} />\n          <span class=\"service-choice-copy\">\n            <strong>{{name}}</strong>\n            <span>{{priceFormatted}} · {{duration}} min</span>\n          </span>\n        </label>\n        {{/services}}\n      {{/hasServices}}\n      {{^hasServices}}\n        {{#hasServiceCatalog}}\n        <p class=\"service-choice-empty\">No hay servicios asignados a esta persona. Asígnale uno desde su ficha.</p>\n        {{/hasServiceCatalog}}\n        {{^hasServiceCatalog}}\n        <p class=\"service-choice-empty\">Aún no tienes servicios. Puedes guardar esta persona sin asignarle uno y hacerlo más adelante.</p>\n        {{/hasServiceCatalog}}\n      {{/hasServices}}\n    </div>\n    <span class=\"field-help\">El precio de cada servicio se toma de su ficha y se actualiza al cambiarla.</span>\n  </div>\n  <div class=\"form-grid-2\">\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"npTel\">Teléfono</label>\n      <input type=\"tel\" id=\"npTel\" class=\"input-box\" value=\"{{phone}}\" placeholder=\"310 555 0000\" />\n    </div>\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"npPag\">Pagador habitual</label>\n      <input type=\"text\" id=\"npPag\" class=\"input-box\" value=\"{{payer}}\" />\n    </div>\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"npDir\">Dirección frecuente</label>\n    <input type=\"text\" id=\"npDir\" class=\"input-box\" value=\"{{address}}\" placeholder=\"Barrio / dirección\" />\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"npNota\">Nota administrativa</label>\n    <input type=\"text\" id=\"npNota\" class=\"input-box\" value=\"{{note}}\" placeholder=\"Ej. Portería pide cédula\" />\n  </div>\n  {{#isEdit}}\n  <div class=\"switch-row\">\n    <strong class=\"switch-label\">Persona activa</strong>\n    <button type=\"button\" class=\"toggle-btn {{#isActive}}on{{/isActive}}\" id=\"npActivo\" role=\"switch\" aria-checked=\"{{#isActive}}true{{/isActive}}{{^isActive}}false{{/isActive}}\" aria-label=\"Persona activa\"></button>\n  </div>\n  {{/isEdit}}\n  <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnSavePac\">{{submitLabel}}</button>\n  {{#isEdit}}\n  <button type=\"button\" class=\"btn-sm btn-danger-soft btn-full\" id=\"btnDeletePac\">Eliminar persona</button>\n  {{/isEdit}}\n","modal-person-delete-confirm":"\n  <div class=\"modal-head\">\n    <h3>Eliminar persona</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  <div class=\"callout callout-warn\">\n    ¿Seguro que deseas eliminar a <strong>{{name}}</strong>? También se eliminarán sus <strong>{{appointmentCount}}</strong> citas asociadas. Los ingresos históricos ya cobrados no se pierden.\n  </div>\n  <button type=\"button\" class=\"btn-sm btn-danger-soft btn-full\" id=\"btnConfDelPac\">Sí, eliminar registro</button>\n","modal-backup":"\n  <div class=\"modal-head\">\n    <h3>Respaldos y datos</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  <div class=\"callout callout-info\">\n    Descarga una copia, o selecciona un respaldo para revisar su contenido antes de reemplazar los datos guardados en este dispositivo.\n  </div>\n  <div class=\"modal-stack\">\n    <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnModalExportJson\">Exportar respaldo JSON</button>\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"backupFile\">Restaurar desde un respaldo JSON</label>\n      <input type=\"file\" id=\"backupFile\" class=\"input-box\" accept=\".json,application/json\" />\n    </div>\n    <div id=\"backupStatus\" class=\"callout callout-info\" role=\"status\" aria-live=\"polite\">Aún no has seleccionado un archivo.</div>\n    <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnModalRestoreJson\" disabled>Restaurar respaldo</button>\n    <button type=\"button\" class=\"btn-sm btn-danger-soft btn-full\" id=\"btnModalResetData\">Restablecer datos</button>\n  </div>\n","modal-confirm":"\n  <div class=\"modal-head\">\n    <h3>{{title}}</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  <div class=\"callout callout-warn\">{{message}}</div>\n  <div class=\"modal-action-row\">\n    <button type=\"button\" class=\"btn-sm btn-ghost flex-1\" id=\"btnConfirmCancel\">{{cancelLabel}}</button>\n    <button type=\"button\" class=\"btn-sm {{confirmButtonClass}} flex-1\" id=\"btnConfirmAccept\">{{confirmLabel}}</button>\n  </div>\n","modal-expense-register":"\n  <div class=\"modal-head\">\n    <h3>Registrar gasto</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"registroGastoCategoria\">Categoría</label>\n    <select id=\"registroGastoCategoria\" class=\"input-box\">\n      <option value=\"\">Elige una categoría</option>\n      {{#frequencyGroups}}\n      <optgroup label=\"{{frequency}}\">\n        {{#categories}}\n        <option value=\"{{name}}\">{{label}}</option>\n        {{/categories}}\n      </optgroup>\n      {{/frequencyGroups}}\n    </select>\n    <span class=\"field-help\">Las categorías están agrupadas por frecuencia.</span>\n  </div>\n  <div id=\"registroGastoCampos\">\n    <p class=\"callout callout-info\">Elige una categoría para completar el registro.</p>\n  </div>\n","modal-expense-register-category":"\n  <div class=\"callout callout-info\">Se guardará en el período financiero {{periodLabel}}.</div>\n  <div class=\"field-group\">\n    <span class=\"field-label\">Frecuencia de la categoría</span>\n    <div class=\"input-box\" aria-readonly=\"true\">{{frequency}}</div>\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"registroGastoFecha\">Fecha de compra o pago</label>\n    <input type=\"date\" id=\"registroGastoFecha\" class=\"input-box\" value=\"{{defaultDate}}\" />\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"registroGastoValor\">Monto (COP)</label>\n    <input type=\"number\" id=\"registroGastoValor\" class=\"input-box num\" min=\"1\" step=\"1000\" placeholder=\"Ej. 25.000\" />\n  </div>\n  {{#isDaily}}\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"registroGastoDias\">¿Cuántos días consecutivos?</label>\n    <input type=\"number\" id=\"registroGastoDias\" class=\"input-box num\" value=\"1\" min=\"1\" max=\"{{maxDays}}\" step=\"1\" />\n    <span class=\"field-help\">Se registrará el mismo gasto en cada fecha, incluyendo fines de semana.</span>\n    <span class=\"field-help\" id=\"registroGastoRango\"></span>\n  </div>\n  {{/isDaily}}\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"registroGastoNota\">Nota (opcional)</label>\n    <input type=\"text\" id=\"registroGastoNota\" class=\"input-box\" placeholder=\"Detalle del gasto\" />\n  </div>\n  <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnRegistrarCategoria\">Registrar gasto</button>\n","modal-other-expense":"\n  <div class=\"modal-head\">\n    <h3>{{title}}</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  <div class=\"field-group\">\n    <span class=\"field-label\">Frecuencia de la categoría</span>\n    <div id=\"otroGastoFrecuencia\" class=\"input-box\" aria-readonly=\"true\">{{initialFrequency}}</div>\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"otroGastoCategoria\">Categoría</label>\n    <select id=\"otroGastoCategoria\" class=\"input-box\">\n      {{^hasCategoryOption}}<option value=\"\">No hay categorías disponibles</option>{{/hasCategoryOption}}\n      {{#categories}}\n      <option value=\"{{name}}\" {{#selected}}selected{{/selected}}>{{label}}</option>\n      {{/categories}}\n    </select>\n    {{#isNew}}\n      {{^hasCategories}}<span class=\"field-help\">Crea una categoría en Gastos → Categorías antes de registrar un gasto.</span>{{/hasCategories}}\n    {{/isNew}}\n  </div>\n  <div class=\"form-grid-2\">\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"otroGastoFecha\">Fecha de ocurrencia</label>\n      <input type=\"date\" id=\"otroGastoFecha\" class=\"input-box\" value=\"{{defaultOccurrenceDate}}\" />\n    </div>\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"otroGastoValor\">Monto (COP)</label>\n      <input type=\"number\" id=\"otroGastoValor\" class=\"input-box num\" value=\"{{defaultAmount}}\" min=\"1\" step=\"1000\" placeholder=\"Ej. 25.000\" />\n    </div>\n  </div>\n  <div class=\"form-grid-2\">\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"otroGastoEstadoPago\">Estado del pago</label>\n      <select id=\"otroGastoEstadoPago\" class=\"input-box\">\n        <option value=\"pagado\" {{#paymentPaid}}selected{{/paymentPaid}}>Pagado</option>\n        <option value=\"pendiente\" {{#paymentPending}}selected{{/paymentPending}}>Pendiente</option>\n      </select>\n    </div>\n    <div class=\"field-group\" id=\"otroGastoFechaPagoWrap\">\n      <label class=\"field-label\" for=\"otroGastoFechaPago\">Fecha de pago</label>\n      <input type=\"date\" id=\"otroGastoFechaPago\" class=\"input-box\" value=\"{{defaultPaymentDate}}\" />\n    </div>\n  </div>\n  {{#isNew}}\n  <div class=\"field-group {{#hideDaysWrap}}hidden{{/hideDaysWrap}}\" id=\"otroGastoDiasWrap\">\n    <label class=\"field-label\" for=\"otroGastoDias\">¿Cuántos días consecutivos?</label>\n    <input type=\"number\" id=\"otroGastoDias\" class=\"input-box num\" value=\"1\" min=\"1\" max=\"{{maxDays}}\" step=\"1\" />\n    <span class=\"field-help\">Disponible solo para categorías diarias. Se registrará un gasto en cada fecha, incluyendo fines de semana.</span>\n    <span class=\"field-help\" id=\"otroGastoDiasPreview\"></span>\n  </div>\n  {{/isNew}}\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"otroGastoNota\">Nota (opcional)</label>\n    <input type=\"text\" id=\"otroGastoNota\" class=\"input-box\" value=\"{{defaultNote}}\" placeholder=\"Ej. Almuerzo, aceite o cambio de cerradura\" />\n  </div>\n  <div class=\"callout callout-info\">\n    La ganancia se calcula restando a los ingresos los gastos registrados cuya frecuencia de categoría coincide con el período seleccionado. El diezmo usa la regla configurable definida en Apartados.\n  </div>\n  <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnGuardarOtroGasto\">{{submitLabel}}</button>\n  {{#isEdit}}\n  {{#periodClosed}}<div class=\"callout callout-warn\">Este gasto pertenece a un período cerrado. No se puede editar ni eliminar.</div>{{/periodClosed}}\n  {{^periodClosed}}<div class=\"callout callout-info\">Se guardará en el período financiero {{periodLabel}}.</div>{{/periodClosed}}\n  <p class=\"field-help\">{{deleteHelp}}</p>\n  <button type=\"button\" class=\"btn-sm btn-danger-soft btn-full\" id=\"btnEliminarOtroGasto\" {{#periodClosed}}disabled{{/periodClosed}}>Eliminar gasto</button>\n  {{/isEdit}}\n  {{^isEdit}}\n  <div class=\"callout callout-info\">Se guardará en el período financiero {{periodLabel}}.</div>\n  {{/isEdit}}\n","modal-recurring-expense":"\n  <div class=\"modal-head\">\n    <h3>{{title}}</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"gastoProgramadoNombre\">Nombre de la programación</label>\n    <input type=\"text\" id=\"gastoProgramadoNombre\" class=\"input-box\" maxlength=\"80\" value=\"{{defaultName}}\" placeholder=\"Ej. Arriendo del consultorio\" />\n  </div>\n  <div class=\"form-grid-2\">\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"gastoProgramadoCategoria\">Categoría</label>\n      <select id=\"gastoProgramadoCategoria\" class=\"input-box\">\n        {{#categories}}<option value=\"{{id}}\" {{#selected}}selected{{/selected}}>{{name}}</option>{{/categories}}\n      </select>\n    </div>\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"gastoProgramadoFrecuencia\">Repetir cada</label>\n      <select id=\"gastoProgramadoFrecuencia\" class=\"input-box\">\n        {{#frequencies}}<option {{#selected}}selected{{/selected}}>{{name}}</option>{{/frequencies}}\n      </select>\n    </div>\n  </div>\n  <div class=\"form-grid-2\">\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"gastoProgramadoIntervalo\">Intervalo</label>\n      <input type=\"number\" id=\"gastoProgramadoIntervalo\" class=\"input-box num\" min=\"1\" max=\"365\" step=\"1\" value=\"{{defaultInterval}}\" />\n      <span class=\"field-help\">Por ejemplo, cada 2 semanas.</span>\n    </div>\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"gastoProgramadoTipoImporte\">Tipo de monto</label>\n      <select id=\"gastoProgramadoTipoImporte\" class=\"input-box\">\n        {{#types}}<option value=\"{{value}}\" {{#selected}}selected{{/selected}}>{{label}}</option>{{/types}}\n      </select>\n    </div>\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"gastoProgramadoValor\">Monto de referencia (COP)</label>\n    <input type=\"number\" id=\"gastoProgramadoValor\" class=\"input-box num\" min=\"1\" step=\"1000\" value=\"{{defaultAmount}}\" placeholder=\"Ej. 250.000\" />\n    <span class=\"field-help\">Si el monto es variable, podrás ajustarlo en cada gasto generado.</span>\n  </div>\n  <div class=\"form-grid-2\">\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"gastoProgramadoInicio\">Fecha del primer gasto</label>\n      <input type=\"date\" id=\"gastoProgramadoInicio\" class=\"input-box\" value=\"{{defaultStart}}\" />\n    </div>\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"gastoProgramadoFin\">Repetir hasta (opcional)</label>\n      <input type=\"date\" id=\"gastoProgramadoFin\" class=\"input-box\" value=\"{{defaultEnd}}\" />\n    </div>\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"gastoProgramadoDescripcion\">Nota (opcional)</label>\n    <input type=\"text\" id=\"gastoProgramadoDescripcion\" class=\"input-box\" maxlength=\"200\" value=\"{{defaultDescription}}\" placeholder=\"Detalle para identificar el gasto\" />\n  </div>\n  <div class=\"callout callout-info\">\n    Los gastos se generan como pendientes al llegar cada fecha programada. Las fechas futuras no se agregan antes ni cuentan como gastos reales.\n  </div>\n  <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnGuardarGastoProgramado\">{{submitLabel}}</button>\n  {{#isEditing}}\n  <button type=\"button\" class=\"btn-sm btn-danger-soft btn-full\" id=\"btnEliminarGastoProgramado\">Eliminar programación</button>\n  {{/isEditing}}\n","modal-expense-categories":"\n  <div class=\"modal-head category-manager-head\">\n    <div>\n      <h3>Mis categorías de gastos</h3>\n      <span class=\"category-manager-count\">{{countLabel}}</span>\n    </div>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  <p class=\"category-manager-description\">\n  Los gastos registrados se conservan con su categoría histórica.\n  </p>\n  <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnNuevaCategoriaGasto\">+ Crear categoría</button>\n  <div class=\"category-manager-list\">\n    {{#hasGroups}}\n      {{#groups}}\n      <section class=\"category-frequency-group\">\n        <div class=\"category-frequency-heading\">\n          <h4>{{frequency}}</h4>\n          <span>{{count}}</span>\n        </div>\n        <div class=\"category-card-list\">\n          {{#categories}}\n          <article class=\"category-card\">\n            <div class=\"category-card-info\">\n              <strong class=\"category-card-name\">{{name}}</strong>\n              <span class=\"badge badge-indigo\">{{type}}</span>\n              <span class=\"category-card-usage\">{{usageCount}} gastos registrados · {{recurringCount}} programaciones</span>\n              {{#hasUsage}}<span class=\"category-card-usage\">{{deleteHint}}</span>{{/hasUsage}}\n            </div>\n            <div class=\"category-card-actions\">\n              <button type=\"button\" class=\"btn-sm btn-soft\" data-edit-categoria-gasto=\"{{id}}\">Editar</button>\n              <button type=\"button\" class=\"btn-sm btn-danger-soft\" data-delete-categoria-gasto=\"{{id}}\">Eliminar</button>\n            </div>\n          </article>\n          {{/categories}}\n        </div>\n      </section>\n      {{/groups}}\n    {{/hasGroups}}\n    {{^hasGroups}}\n    <div class=\"category-empty-state\">Aún no tienes categorías. Crea la primera para organizar tus gastos.</div>\n    {{/hasGroups}}\n  </div>\n","modal-expense-category-editor":"\n  <div class=\"modal-head\">\n    <h3>{{title}}</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"nombreCategoriaGasto\">Nombre</label>\n    <input type=\"text\" id=\"nombreCategoriaGasto\" class=\"input-box\" maxlength=\"50\" value=\"{{name}}\" placeholder=\"Ej. Insumos de consulta\" />\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"frecuenciaCategoriaGasto\">Frecuencia de la categoría</label>\n    <select id=\"frecuenciaCategoriaGasto\" class=\"input-box\">\n      {{#frequencies}}\n      <option {{#selected}}selected{{/selected}}>{{label}}</option>\n      {{/frequencies}}\n    </select>\n    <span class=\"field-help\">Esta frecuencia se aplica a todos los gastos de la categoría.</span>\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"tipoCategoriaGasto\">Tipo de gasto</label>\n    <select id=\"tipoCategoriaGasto\" class=\"input-box\">\n      {{#types}}\n      <option {{#selected}}selected{{/selected}}>{{label}}</option>\n      {{/types}}\n    </select>\n    <span class=\"field-help\">Todos los gastos de esta categoría compartirán este tipo.</span>\n  </div>\n  <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnGuardarCategoriaGasto\">{{submitLabel}}</button>\n","modal-income":"\n  <div class=\"modal-head\">\n    <h3>{{title}}</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  {{#appointmentContext}}\n  <div class=\"callout callout-info callout-row\">\n    <span><strong>{{patientName}}</strong> · {{date}} {{start}}</span>\n    <button type=\"button\" class=\"link-btn link-btn-compact\" id=\"btnVerCitaOrigen\">Ver cita →</button>\n  </div>\n  {{/appointmentContext}}\n  {{#isRefund}}\n  <div class=\"callout callout-warn\">Este movimiento es una devolución ({{refundAmountFormatted}}).</div>\n  {{/isRefund}}\n  {{#periodClosed}}\n  <div class=\"callout callout-warn\">Este movimiento pertenece a un período cerrado. No se puede editar ni eliminar.</div>\n  {{/periodClosed}}\n  {{^periodClosed}}\n  {{^isEdit}}\n  <div class=\"callout callout-info\">Se guardará en el período financiero {{periodLabel}}.</div>\n  {{/isEdit}}\n  {{/periodClosed}}\n  <div class=\"form-grid-2\">\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"cobFecha\">Fecha de cobro</label>\n      <input type=\"date\" id=\"cobFecha\" class=\"input-box\" value=\"{{defaultDate}}\" />\n    </div>\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"cobMonto\">{{amountLabel}}</label>\n      <input type=\"number\" id=\"cobMonto\" class=\"input-box num\" value=\"{{defaultAmount}}\" min=\"1000\" step=\"1000\" />\n    </div>\n  </div>\n  <div class=\"field-group\">\n    <span class=\"field-label\">Tipo de pago</span>\n    <div class=\"chip-select\">\n      {{#methods}}\n      <button type=\"button\" class=\"chip-opt {{#selected}}selected{{/selected}}\" data-medio=\"{{name}}\">{{name}}</button>\n      {{/methods}}\n    </div>\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"cobPagador\">Quién pagó</label>\n    <input type=\"text\" id=\"cobPagador\" class=\"input-box\" value=\"{{defaultPayer}}\" />\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"cobNota\">Nota (opcional)</label>\n    <input type=\"text\" id=\"cobNota\" class=\"input-box\" value=\"{{defaultNote}}\" placeholder=\"Ej. Paquete o sesión\" />\n  </div>\n  <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnGuardarCobro\" {{#periodClosed}}disabled{{/periodClosed}}>{{submitLabel}}</button>\n  {{#isEdit}}\n  <div class=\"modal-action-row modal-action-spaced\">\n    {{#canRefund}}\n    <button type=\"button\" class=\"btn-sm btn-ghost flex-1\" id=\"btnDevCobro\">Registrar devolución</button>\n    {{/canRefund}}\n    {{#canDelete}}\n    <button type=\"button\" class=\"btn-sm btn-danger-soft flex-1\" id=\"btnDelCobro\">{{deleteLabel}}</button>\n    {{/canDelete}}\n    {{^canDelete}}\n    <button type=\"button\" class=\"btn-sm btn-danger-soft flex-1\" id=\"btnDelCobro\" disabled aria-describedby=\"income-delete-help\">{{deleteLabel}}</button>\n    {{/canDelete}}\n  </div>\n  {{^canDelete}}\n  <p class=\"field-help\" id=\"income-delete-help\">{{deleteDisabledReason}}</p>\n  {{/canDelete}}\n  {{/isEdit}}\n","modal-refund":"\n  <div class=\"modal-head\">\n    <h3>Devolución</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  <div class=\"callout callout-warn\">\n    Se registra un movimiento negativo vinculado a <strong>{{payer}}</strong>. Disponible para devolver: <strong>{{maxRefundFormatted}}</strong>.\n  </div>\n  <div class=\"callout callout-info\">La devolución se guardará en el período financiero {{periodLabel}}.</div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"devFecha\">Fecha real de devolución</label>\n    <input type=\"date\" id=\"devFecha\" class=\"input-box\" value=\"{{defaultDate}}\" />\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"devMonto\">Monto a devolver (COP)</label>\n    <input type=\"number\" id=\"devMonto\" class=\"input-box num\" value=\"{{maxRefund}}\" max=\"{{maxRefund}}\" min=\"1\" step=\"1\" />\n  </div>\n  <button type=\"button\" class=\"btn-sm btn-danger-soft btn-full\" id=\"btnGuardarDev\">Confirmar devolución</button>\n","modal-apartado":"\n  <div class=\"modal-head\">\n    <h3>{{title}}</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  {{#isNew}}\n  <div class=\"callout callout-info\">Define cuánto dinero quieres separar en cada período y sobre qué base calcularlo.</div>\n  {{/isNew}}\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"apNom\">Nombre</label>\n    <input type=\"text\" id=\"apNom\" class=\"input-box\" value=\"{{name}}\" placeholder=\"Ej. Ahorro equipo nuevo\" />\n  </div>\n  <div class=\"form-grid-2\">\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"apTipo\">Tipo de cálculo</label>\n      <select id=\"apTipo\" class=\"input-box\">\n        <option value=\"porcentaje\">Porcentaje (%)</option>\n        <option value=\"fijo\">Monto fijo (COP)</option>\n      </select>\n    </div>\n    {{#isTithe}}\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"apFrecuencia\">¿Con qué frecuencia se calcula?</label>\n      <select id=\"apFrecuencia\" class=\"input-box\">\n        <option value=\"Diario\">Diario</option>\n        <option value=\"Semanal\">Semanal</option>\n        <option value=\"Quincenal\">Quincenal</option>\n        <option value=\"Mensual\">Mensual</option>\n        <option value=\"Trimestral\">Trimestral</option>\n        <option value=\"Semestral\">Semestral</option>\n        <option value=\"Anual\">Anual</option>\n      </select>\n    </div>\n    <div class=\"form-grid-2\">\n      <div class=\"field-group\">\n        <label class=\"field-label\" for=\"apTitheStart\">Fecha de inicio</label>\n        <input type=\"date\" id=\"apTitheStart\" class=\"input-box\" value=\"{{titheStart}}\" />\n      </div>\n      <div class=\"field-group\">\n        <label class=\"field-label\" for=\"apTitheFirst\">Primera aplicación</label>\n        <input type=\"date\" id=\"apTitheFirst\" class=\"input-box\" value=\"{{titheFirst}}\" />\n      </div>\n    </div>\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"apTitheStatus\">Estado</label>\n      <select id=\"apTitheStatus\" class=\"input-box\">\n        <option value=\"activa\">Activa</option>\n        <option value=\"suspendida\">Suspendida</option>\n        <option value=\"finalizada\">Finalizada</option>\n      </select>\n    </div>\n    {{/isTithe}}\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"apVal\">Valor</label>\n      <input type=\"number\" id=\"apVal\" class=\"input-box num\" value=\"{{value}}\" min=\"1\" />\n    </div>\n  </div>\n  {{^isTithe}}\n  <div class=\"field-group\" id=\"apBaseGroup\">\n    <label class=\"field-label\" for=\"apBase\">¿Sobre qué dinero se calcula?</label>\n    <select id=\"apBase\" class=\"input-box\">\n      <option value=\"c\">Ganancia después de gastos (antes del diezmo)</option>\n      <option value=\"d\">Ganancia después de gastos y diezmo (estimado si el período sigue abierto)</option>\n      <option value=\"a\">Ingresos brutos (sin restar costos)</option>\n    </select>\n  </div>\n  {{/isTithe}}\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"apDestino\">¿Dónde lo guardas o a quién lo entregas?</label>\n    <input type=\"text\" id=\"apDestino\" class=\"input-box\" value=\"{{destination}}\" placeholder=\"Ej. Cuenta ahorro, Bolsillo impuestos\" />\n  </div>\n  <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnSaveAp\">{{submitLabel}}</button>\n  {{#canDelete}}\n  <p class=\"field-help modal-action-spaced\">Al eliminarlo, también se borrarán los aportes que registraste para este apartado.</p>\n  <button type=\"button\" class=\"btn-sm btn-danger-soft btn-full\" id=\"btnDelAp\">Eliminar apartado</button>\n  {{/canDelete}}\n  {{#isTithe}}\n  <button type=\"button\" class=\"btn-sm btn-danger-soft btn-full modal-action-spaced\" id=\"btnDelAp\" disabled aria-describedby=\"tithe-delete-help\">Eliminar apartado</button>\n  <p class=\"field-help\" id=\"tithe-delete-help\">El diezmo se usa en los cálculos del Resumen y no se puede borrar. Para dejar de calcularlo, cambia su estado a “Finalizada”.</p>\n  {{/isTithe}}\n","modal-aporte-apartado":"\n  <div class=\"modal-head\">\n    <h3>Registrar aporte</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  <div class=\"callout callout-info\">\n    Registra el dinero que realmente guardaste o entregaste para <strong>{{name}}</strong>. Este movimiento no se registra como un gasto adicional.\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"aporteFecha\">Fecha real del aporte</label>\n    <input type=\"date\" id=\"aporteFecha\" class=\"input-box\" value=\"{{defaultDate}}\" />\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"aporteMonto\">Monto (COP)</label>\n    <input type=\"number\" id=\"aporteMonto\" class=\"input-box num\" min=\"1\" step=\"1000\" placeholder=\"Ej. 25.000\" />\n  </div>\n  <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnGuardarAporte\">Guardar aporte</button>\n","modal-service":"\n  <div class=\"modal-head\">\n    <h3>{{title}}</h3>\n    <button type=\"button\" class=\"modal-close\" data-close-modal aria-label=\"Cerrar\">×</button>\n  </div>\n  <div class=\"field-group\">\n    <label class=\"field-label\" for=\"srvNom\">Nombre del servicio</label>\n    <input type=\"text\" id=\"srvNom\" class=\"input-box\" value=\"{{name}}\" placeholder=\"Ej. Terapia respiratoria\" />\n  </div>\n  <div class=\"form-grid-2\">\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"srvVal\">Valor base (COP)</label>\n      <input type=\"number\" id=\"srvVal\" class=\"input-box num\" value=\"{{price}}\" min=\"1\" step=\"5000\" />\n    </div>\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"srvDom\">Recargo domicilio</label>\n      <input type=\"number\" id=\"srvDom\" class=\"input-box num\" value=\"{{surcharge}}\" min=\"0\" step=\"2000\" />\n    </div>\n  </div>\n  <div class=\"form-grid-2\">\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"srvDur\">Duración (min)</label>\n      <input type=\"number\" id=\"srvDur\" class=\"input-box num\" value=\"{{duration}}\" min=\"1\" max=\"1439\" step=\"10\" />\n    </div>\n    <div class=\"field-group\">\n      <label class=\"field-label\" for=\"srvLug\">Lugar habitual</label>\n      <input type=\"text\" id=\"srvLug\" class=\"input-box\" value=\"{{place}}\" />\n    </div>\n  </div>\n  <button type=\"button\" class=\"btn-sm btn-primary btn-full\" id=\"btnSaveSrv\">Guardar servicio</button>\n  {{#isEditing}}\n    <p class=\"field-help\">Al eliminarlo, se quitará de las personas asignadas. Las citas anteriores conservarán su fecha y valor.</p>\n    <button type=\"button\" class=\"btn-sm btn-danger-soft btn-full\" id=\"btnDelSrv\">Eliminar servicio</button>\n  {{/isEditing}}\n"});
  __require("src/main.js");
})();
