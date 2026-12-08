// Bump this whenever a static image or shell reference changes so an older
// GitHub Pages/PWA cache cannot keep serving the aqua-only record label.
const CACHE_NAME = "shiori-music-player-v7-albums";
const CATALOG_PATH = new URL("./data/tracks.json", self.registration.scope).href;
// A new worker must not precache the previous catalog from the host's CDN.
const CATALOG_URL = CATALOG_PATH + "?release=album-preview-20261208";
const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css?v=album-preview-20261208",
  "./app.js?v=album-preview-20261208",
  "./config/site.json",
  CATALOG_URL,
  "./manifest.webmanifest",
  "./assets/images/shiori-icon.png?v=4",
  "./assets/images/akinada-logo.png",
  "./assets/images/optimized/cover-ran-no-hana.webp",
  "./assets/images/cover-ran-no-hana.jpeg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("shiori-music-player-") && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(self.location.origin)) return;
  if (request.url === CATALOG_PATH) {
    event.respondWith(caches.match(CATALOG_URL).then((cached) => cached || fetch(CATALOG_URL)));
    return;
  }
  const isMedia = request.destination === "audio" || request.destination === "image";
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && (isMedia || request.mode === "navigate")) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match("./index.html"));
    })
  );
});

