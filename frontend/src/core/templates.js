const PLANTILLA_VERSION = "30";

const STATIC_PLANTILLA_PATHS = {
  summary: "templates/views/summary.html",
  agenda: "templates/views/agenda.html",
  money: "templates/views/money.html",
  history: "templates/views/history.html",
  periodNavigation: "templates/views/period-navigation.html",
  periodAssignment: "templates/views/period-assignment.html",
  periodCustomization: "templates/views/period-customization.html",
  agendaPeriodNavigation: "templates/views/agenda-period-navigation.html",
  periodCarousel: "templates/views/period-carousel.html",
  expenseScopeCarousel: "templates/views/expense-scope-carousel.html",
  adminUserActions: "templates/views/admin-user-actions.html",
  adminUserList: "templates/views/admin-user-list.html",
  adminUserDetail: "templates/views/admin-user-detail.html",
  iconSun: "templates/icons/sun.svg",
  iconMoon: "templates/icons/moon.svg",
  iconChevronLeft: "templates/icons/chevron-left.svg",
  iconChevronRight: "templates/icons/chevron-right.svg"
};

const templates = new Map();

/**
 * Escapa caracteres HTML reservados para prevenir inyección al renderizar plantillas.
 * @param {unknown} valor Valor a escapar.
 * @returns {string} Cadena segura para HTML.
 */
export function escapeHtml(valor) {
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

/**
 * Extrae el contenido interno de un bloque `<template id="...">` desde un documento fuente.
 * @param {string} origen HTML fuente que contiene la plantilla.
 * @param {string} nombre Identificador de la plantilla.
 * @param {string} [url] URL de origen para contextualizar errores.
 * @returns {string} Cuerpo interno de la plantilla.
 */
export function extractPlantilla(origen, nombre, url = "") {
  const openingTag = `<template id="${nombre}">`;
  const inicio = origen.indexOf(openingTag);
  if (inicio < 0) throw new Error(`Template "${nombre}" is missing from ${url}`);
  const contenidoInicio = inicio + openingTag.length;
  const fin = origen.indexOf("</template>", contenidoInicio);
  if (fin < 0) throw new Error(`Template "${nombre}" is not closed in ${url}`);
  return origen.slice(contenidoInicio, fin);
}

/**
 * Registra en caché un diccionario de plantillas precompiladas para evitar peticiones en tiempo de ejecución.
 * @param {Record<string, string>} precompiladoMapear Mapa nombre -> HTML de plantilla.
 * @returns {void}
 */
export function registrarPrecompilado(precompiladoMapear) {
  Object.entries(precompiladoMapear || {}).forEach(([nombre, origen]) => {
    templates.set(nombre, origen);
  });
}

/**
 * Indica si existen plantillas cargadas o precompiladas en memoria.
 * @returns {boolean} `true` cuando el registro de plantillas no está vacío.
 */
export function tienePrecompiladoTemplates() {
  return templates.size > 0;
}

/**
 * Carga y registra todas las plantillas estáticas y de modales desde el manifiesto del frontend.
 * @param {object} [opciones] Opciones de carga (`forceReload`).
 * @returns {Promise<void>} Promesa resuelta al finalizar la carga.
 */
export async function cargarTemplates({ forceReload: forzarReload = false } = {}) {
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

/**
 * Renderiza una plantilla registrada interpolando variables, condicionales y listas.
 * @param {string} nombre Clave de la plantilla en caché.
 * @param {object} [datos] Modelo de datos a interpolar.
 * @returns {string} HTML renderizado.
 */
export function representarPlantilla(nombre, datos = {}) {
  const plantilla = templates.get(nombre);
  if (plantilla === undefined) throw new Error(`HTML template "${nombre}" has not been loaded`);
  return analizar(plantilla, [datos]);
}
