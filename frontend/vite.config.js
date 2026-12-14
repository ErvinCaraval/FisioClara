import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";

const frontendRoot = path.dirname(fileURLToPath(import.meta.url));
const templateRoot = path.resolve(frontendRoot, "templates");
const backendRoot = path.resolve(frontendRoot, "../backend");
const envRoot = path.resolve(frontendRoot, "..");

function serveRawHtmlTemplates(request, response, next) {
  if (!request.url || (request.method !== "GET" && request.method !== "HEAD")) {
    next();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "https://localhost").pathname);
  } catch (error) {
    next(error);
    return;
  }

  const isHtmlFragment =
    pathname.startsWith("/templates/views/") || pathname.startsWith("/templates/modals/");
  if (!isHtmlFragment || !pathname.endsWith(".html")) {
    next();
    return;
  }

  const templatePath = path.resolve(frontendRoot, `.${pathname}`);
  if (!templatePath.startsWith(`${templateRoot}${path.sep}`)) {
    next();
    return;
  }

  try {
    const template = readFileSync(templatePath);
    response.statusCode = 200;
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.setHeader("Content-Length", template.length);
    response.end(request.method === "HEAD" ? undefined : template);
  } catch (error) {
    if (error.code === "ENOENT") {
      next();
      return;
    }
    next(error);
  }
}

function routeApplicationPages(mode) {
  function rewriteEntryRoute(request, next, preview) {
    if (!request.url) {
      next();
      return;
    }

    const url = new URL(request.url, "https://localhost");
    const viteInternalPath =
      url.pathname.startsWith("/@") || url.pathname.startsWith("/node_modules/");
    if (url.pathname === "/admin" || url.pathname === "/admin/") {
      request.url = `${preview ? "/admin.html" : "/templates/pages/admin.html"}${url.search}`;
    } else if (
      !viteInternalPath &&
      url.pathname !== "/api" &&
      !url.pathname.startsWith("/api/") &&
      (url.pathname === "/" || !path.extname(url.pathname))
    ) {
      request.url = `${preview ? "/index.html" : "/templates/pages/index.html"}${url.search}`;
    }

    next();
  }

  return {
    name: "fisioclara-application-pages",
    transformIndexHtml(html) {
      const transformedHtml = html
        .replace(
          '  <link rel="stylesheet" href="/assets/css/admin.css" />',
          '  <link rel="stylesheet" href="/assets/css/main.css?direct" />\n  <link rel="stylesheet" href="/assets/css/admin.css?direct" />'
        )
        .replace('href="/assets/css/main.css"', 'href="/assets/css/main.css?direct"');
      if (mode === "test") return transformedHtml;

      return {
        html: transformedHtml,
        tags: [
          {
            tag: "script",
            children:
              'if (location.hostname === "127.0.0.1") { const url = new URL(location.href); url.hostname = "localhost"; location.replace(url.href); }',
            injectTo: "head-prepend"
          }
        ]
      };
    },
    configureServer(server) {
      server.middlewares.use(serveRawHtmlTemplates);
      server.middlewares.use((request, _response, next) => rewriteEntryRoute(request, next, false));
    },
    configurePreviewServer(server) {
      server.middlewares.use((request, _response, next) => rewriteEntryRoute(request, next, true));
    }
  };
}

export default defineConfig(({ mode }) => {
  const backendEnv = loadEnv(mode, envRoot, ["HTTPS_KEY_FILE", "HTTPS_CERT_FILE", "PORT"]);
  const hasHttpsKey = Boolean(backendEnv.HTTPS_KEY_FILE);
  const hasHttpsCertificate = Boolean(backendEnv.HTTPS_CERT_FILE);
  if (hasHttpsKey !== hasHttpsCertificate) {
    throw new Error("HTTPS_KEY_FILE y HTTPS_CERT_FILE deben configurarse juntos en .env.development.");
  }

  const isTestMode = mode === "test";
  if (!isTestMode && !hasHttpsKey) {
    throw new Error(
      "El frontend requiere HTTPS. Configura HTTPS_KEY_FILE y HTTPS_CERT_FILE en .env.development."
    );
  }

  const usesHttps = !isTestMode;
  const backendPort = backendEnv.PORT || "4175";
  const proxyTarget =
    process.env.FISIOCLARA_API_PROXY_TARGET || `https://127.0.0.1:${backendPort}`;
  const localTls = usesHttps
    ? {
        key: readFileSync(path.resolve(backendRoot, backendEnv.HTTPS_KEY_FILE)),
        cert: readFileSync(path.resolve(backendRoot, backendEnv.HTTPS_CERT_FILE))
      }
    : undefined;
  const apiProxy = () => ({
    "/api": {
      target: proxyTarget,
      secure: !(usesHttps && !process.env.FISIOCLARA_API_PROXY_TARGET)
    }
  });

  return {
    root: frontendRoot,
    cacheDir: process.env.FISIOCLARA_VITE_CACHE_DIR || (isTestMode ? "/tmp/fisioclara-vite-cache" : undefined),
    plugins: [routeApplicationPages(mode)],
    server: {
      host: "127.0.0.1",
      port: 4173,
      strictPort: true,
      https: localTls,
      proxy: apiProxy()
    },
    preview: {
      host: "127.0.0.1",
      port: 4173,
      strictPort: true,
      https: localTls,
      proxy: apiProxy()
    }
  };
});
