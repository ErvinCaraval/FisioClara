import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractPlantilla } from "../src/core/templates.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

function hashContenido(contenido) {
  return crypto.createHash("sha256").update(contenido).digest("hex").slice(0, 10);
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,>~])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

async function paqueteCss() {
  const mainCssRuta = path.join(ROOT, "assets/css/main.css");
  const mainCss = await fs.readFile(mainCssRuta, "utf8");
  const imports = [...mainCss.matchAll(/@import\s+url\(["'](.+?)["']\);/g)].map((m) => m[1]);
  const parts = [];
  for (const rel of imports) {
    const archivoRuta = path.resolve(path.dirname(mainCssRuta), rel);
    parts.push(await fs.readFile(archivoRuta, "utf8"));
  }
  return minifyCss(parts.join("\n"));
}

async function paqueteAdminCss() {
  const cssBase = await paqueteCss();
  const cssAdmin = await fs.readFile(path.join(ROOT, "assets/css/admin.css"), "utf8");
  return minifyCss(`${cssBase}\n${cssAdmin}`);
}

async function collectTemplates() {
  const staticPaths = {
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

  const resultado = {};
  for (const [nombre, relRuta] of Object.entries(staticPaths)) {
    resultado[nombre] = await fs.readFile(path.join(ROOT, relRuta), "utf8");
  }

  const manifest = JSON.parse(await fs.readFile(path.join(ROOT, "templates/modals/manifest.json"), "utf8"));
  const archivoCache = new Map();
  for (const [nombre, elemento] of Object.entries(manifest)) {
    if (!archivoCache.has(elemento.path)) {
      archivoCache.set(elemento.path, await fs.readFile(path.join(ROOT, elemento.path), "utf8"));
    }
    resultado[nombre] = extractPlantilla(archivoCache.get(elemento.path), elemento.id, elemento.path);
  }

  return resultado;
}

function transformModulo(identificador, origen, resolverImport) {
  let codigo = origen;

  codigo = codigo.replace(/\bimport\(\s*["']([^"']+)["']\s*\)/g, (_, specRuta) =>
    `__import(${JSON.stringify(resolverImport(identificador, specRuta))})`
  );

  // Replace static namespace imports (import * as foo from "...")
  codigo = codigo.replace(
    /^import\s+\*\s+as\s+(\w+)\s+from\s*["']([^"']+)["'];?\s*$/gm,
    (_, localNombre, specRuta) => {
      const destinoIdentificador = resolverImport(identificador, specRuta);
      return `const ${localNombre} = __require(${JSON.stringify(destinoIdentificador)});`;
    }
  );

  // Replace static named import statements
  codigo = codigo.replace(
    /^import\s*\{([\s\S]*?)\}\s*from\s*["']([^"']+)["'];?\s*$/gm,
    (_, specifiers, specRuta) => {
      const destinoIdentificador = resolverImport(identificador, specRuta);
      const mapped = specifiers
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => {
          const aliasCoincidencia = /^(\w+)\s+as\s+(\w+)$/.exec(s);
          return aliasCoincidencia ? `${aliasCoincidencia[1]}: ${aliasCoincidencia[2]}` : s;
        })
        .join(", ");
      return `const { ${mapped} } = __require(${JSON.stringify(destinoIdentificador)});`;
    }
  );

  const exportedNames = [];
  codigo = codigo.replace(/^export\s+(async\s+)?function\s+(\w+)/gm, (_, asyncKw, fnNombre) => {
    exportedNames.push(fnNombre);
    return `${asyncKw || ""}function ${fnNombre}`;
  });

  codigo = codigo.replace(/^export\s+(const|let|var)\s+(\w+)/gm, (_, decl, varNombre) => {
    exportedNames.push(varNombre);
    return `${decl} ${varNombre}`;
  });

  codigo = codigo.replace(/^export\s*\{([\s\S]*?)\};?\s*$/gm, (_, specifiers) => {
    specifiers
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((s) => {
        const aliasCoincidencia = /^(\w+)\s+as\s+(\w+)$/.exec(s);
        exportedNames.push(aliasCoincidencia ? `${aliasCoincidencia[2]}: ${aliasCoincidencia[1]}` : s);
      });
    return "";
  });

  const exportarLines = exportedNames.map((entrada) => {
    if (entrada.includes(":")) {
      const [outNombre, localNombre] = entrada.split(":").map((s) => s.trim());
      return `__exports.${outNombre} = ${localNombre};`;
    }
    return `__exports.${entrada} = ${entrada};`;
  });

  return `${JSON.stringify(identificador)}(__require, __exports) {\n${codigo}\n${exportarLines.join("\n")}\n}`;
}

async function paqueteJs(entradaRelRuta, templatesMapear) {
  const visited = new Map();
  const orden = [];

  async function visit(absRuta) {
    const identificador = path.relative(ROOT, absRuta).replace(/\\/g, "/");
    if (visited.has(identificador)) return;
    visited.set(identificador, null);

    const origen = await fs.readFile(absRuta, "utf8");
    const importRegex = /^import\s+(?:\*\s+as\s+\w+|\{[\s\S]*?\})\s*from\s*["']([^"']+)["'];?\s*$/gm;
    let coincidencia;
    while ((coincidencia = importRegex.exec(origen))) {
      const depAbs = path.resolve(path.dirname(absRuta), coincidencia[1]);
      await visit(depAbs);
    }

    const dynamicImportRegex = /\bimport\(\s*["']([^"']+)["']\s*\)/g;
    while ((coincidencia = dynamicImportRegex.exec(origen))) {
      const depAbs = path.resolve(path.dirname(absRuta), coincidencia[1]);
      await visit(depAbs);
    }

    const transformed = transformModulo(identificador, origen, (desdeIdentificador, specRuta) => {
      const desdeAbs = path.join(ROOT, desdeIdentificador);
      const depAbs = path.resolve(path.dirname(desdeAbs), specRuta);
      return path.relative(ROOT, depAbs).replace(/\\/g, "/");
    });

    visited.set(identificador, transformed);
    orden.push(identificador);
  }

  const entradaAbs = path.join(ROOT, entradaRelRuta);
  await visit(entradaAbs);
  const entradaIdentificador = path.relative(ROOT, entradaAbs).replace(/\\/g, "/");
  const templatesIdentificador = "src/core/templates.js";

  const moduloEntries = orden.map((identificador) => visited.get(identificador)).join(",\n");

  return `(() => {
  const __factories = {
${moduloEntries}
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
  function __import(id) {
    return Promise.resolve().then(() => __require(id));
  }
  const __templates = __require(${JSON.stringify(templatesIdentificador)});
  __templates.registrarPrecompilado(${JSON.stringify(templatesMapear)});
  __require(${JSON.stringify(entradaIdentificador)});
})();
`;
}

function construirProductionServicioWorker(construirHash, precacheUrls) {
  return `const CACHE_NAME = "fisioclara-${construirHash}";
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;
  if (url.pathname === "/admin" || url.pathname === "/admin/" || url.pathname === "/admin.html") return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
`;
}

async function main() {
  await fs.rm(DIST, { recursive: true, force: true });
  await fs.mkdir(path.join(DIST, "assets/icons"), { recursive: true });

  const cssPaquete = await paqueteCss();
  const cssHash = hashContenido(cssPaquete);
  const cssRel = `assets/app.${cssHash}.css`;
  await fs.writeFile(path.join(DIST, cssRel), cssPaquete, "utf8");

  const adminCssPaquete = await paqueteAdminCss();
  const adminCssHash = hashContenido(adminCssPaquete);
  const adminCssRel = `assets/admin.${adminCssHash}.css`;
  await fs.writeFile(path.join(DIST, adminCssRel), adminCssPaquete, "utf8");

  const templatesMapear = await collectTemplates();
  const jsPaquete = await paqueteJs("src/main.js", templatesMapear);
  const jsHash = hashContenido(jsPaquete);
  const jsRel = `assets/app.${jsHash}.js`;
  const jsDistRuta = path.join(DIST, jsRel);
  await fs.writeFile(jsDistRuta, jsPaquete, "utf8");
  execFileSync(process.execPath, ["--check", jsDistRuta], { stdio: "pipe" });

  const adminJsPaquete = await paqueteJs("src/admin.js", {
    history: templatesMapear.history,
    adminUserActions: templatesMapear.adminUserActions,
    adminUserList: templatesMapear.adminUserList,
    adminUserDetail: templatesMapear.adminUserDetail
  });
  const adminJsHash = hashContenido(adminJsPaquete);
  const adminJsRel = `assets/admin.${adminJsHash}.js`;
  const adminJsDistRuta = path.join(DIST, adminJsRel);
  await fs.writeFile(adminJsDistRuta, adminJsPaquete, "utf8");
  execFileSync(process.execPath, ["--check", adminJsDistRuta], { stdio: "pipe" });

  await fs.copyFile(path.join(ROOT, "manifest.webmanifest"), path.join(DIST, "manifest.webmanifest"));
  await fs.copyFile(path.join(ROOT, "assets/icons/icon.svg"), path.join(DIST, "assets/icons/icon.svg"));

  const indiceOrigen = await fs.readFile(path.join(ROOT, "templates/pages/index.html"), "utf8");
  const distIndice = indiceOrigen
    .replace('href="/assets/css/main.css"', `href="/${cssRel}"`)
    .replace('<script type="module" src="/src/main.js"></script>', `<script defer src="/${jsRel}"></script>`);
  await fs.writeFile(path.join(DIST, "index.html"), distIndice, "utf8");

  const adminIndiceOrigen = await fs.readFile(path.join(ROOT, "templates/pages/admin.html"), "utf8");
  const adminIndice = adminIndiceOrigen
    .replace('href="/assets/css/admin.css"', `href="/${adminCssRel}"`)
    .replace('<script type="module" src="/src/admin.js"></script>', `<script defer src="/${adminJsRel}"></script>`);
  await fs.writeFile(path.join(DIST, "admin.html"), adminIndice, "utf8");

  const construirHash = hashContenido(cssHash + jsHash);
  const precacheUrls = [
    "./",
    "./index.html",
    "./manifest.webmanifest",
    "./assets/icons/icon.svg",
    `./${cssRel}`,
    `./${jsRel}`,
    `./${adminCssRel}`,
    `./${adminJsRel}`
  ];
  await fs.writeFile(path.join(DIST, "sw.js"), construirProductionServicioWorker(construirHash, precacheUrls), "utf8");

  console.log(`Build listo en dist/: ${cssRel}, ${jsRel}, sw.js (${construirHash})`);
}

main().catch((error) => {
  console.error("Build falló:", error);
  process.exitCode = 1;
});
