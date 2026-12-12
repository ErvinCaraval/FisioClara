import fs from "node:fs/promises";
import path from "node:path";
import { enviarJson } from "./response.js";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

const SOURCE_ENTRY_PAGES = new Map([
  ["/index.html", "pages/index.html"],
  ["/admin.html", "pages/admin.html"]
]);

async function rutaExiste(archivoRuta) {
  try {
    await fs.access(archivoRuta);
    return true;
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    throw error;
  }
}

export async function servirStatic(res, staticDir, pathname) {
  const normalizedRuta = pathname === "/" ? "/index.html" : pathname;
  const decodificado = decodeURIComponent(normalizedRuta);
  const destino = path.resolve(staticDir, `.${decodificado}`);
  const rootResolved = path.resolve(staticDir);

  if (destino !== rootResolved && !destino.startsWith(`${rootResolved}${path.sep}`)) {
    enviarJson(res, 403, { error: "Ruta no permitida." });
    return;
  }

  let archivoRuta = destino;
  try {
    const stat = await fs.stat(archivoRuta);
    if (stat.isDirectory()) {
      archivoRuta = path.join(archivoRuta, "index.html");
    }
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    const paginaFuente = SOURCE_ENTRY_PAGES.get(decodificado);
    if (paginaFuente) {
      archivoRuta = path.resolve(rootResolved, paginaFuente);
    } else if (path.extname(decodificado)) {
      enviarJson(res, 404, { error: "Archivo no encontrado." });
      return;
    } else {
      const indiceRaiz = path.join(rootResolved, "index.html");
      archivoRuta = await rutaExiste(indiceRaiz)
        ? indiceRaiz
        : path.join(rootResolved, SOURCE_ENTRY_PAGES.get("/index.html"));
    }
  }

  try {
    const contenido = await fs.readFile(archivoRuta);
    const ext = path.extname(archivoRuta).toLowerCase();
    const contenidoTipo = MIME_TYPES[ext] || "application/octet-stream";
    const esInmutableAsset = /\.[a-f0-9]{10}\.(js|css)$/.test(archivoRuta);

    res.writeHead(200, {
      "Content-Type": contenidoTipo,
      "Cache-Control": esInmutableAsset ? "public, max-age=31536000, immutable" : "no-cache",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(contenido);
  } catch {
    enviarJson(res, 404, { error: "Archivo no encontrado." });
  }
}
