const CACHE_NOMBRE = "fisioclara-dev-v2";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/icons/icon.svg"
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(CACHE_NOMBRE).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((clave) => clave !== CACHE_NOMBRE).map((clave) => caches.delete(clave)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evento) => {
  const { request: solicitud } = evento;
  if (solicitud.method !== "GET") return;

  const url = new URL(solicitud.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  if (solicitud.mode === "navigate") {
    evento.respondWith(
      fetch(solicitud)
        .then((respuesta) => {
          const copy = respuesta.clone();
          caches.open(CACHE_NOMBRE).then((cache) => cache.put("./index.html", copy));
          return respuesta;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  evento.respondWith(
    caches.match(solicitud).then((cached) => {
      const networkObtener = fetch(solicitud)
        .then((respuesta) => {
          if (respuesta && respuesta.ok) {
            const copy = respuesta.clone();
            caches.open(CACHE_NOMBRE).then((cache) => cache.put(solicitud, copy));
          }
          return respuesta;
        })
        .catch(() => cached);

      return cached || networkObtener;
    })
  );
});
