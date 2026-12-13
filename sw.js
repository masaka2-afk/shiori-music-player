// Keep this release in sync with the script, stylesheet and catalog URLs.
const RELEASE = "emaki2-20261213";
const CACHE_NAME = "shiori-music-player-" + RELEASE;
const CATALOG_PATH = new URL("./data/tracks.json", self.registration.scope).href;
// A new worker must not precache the previous catalog from the host's CDN.
const CATALOG_URL = CATALOG_PATH + "?release=" + RELEASE;
const APP_SHELL = [
  "./style.css?v=" + RELEASE,
  "./app.js?v=" + RELEASE,
  "./config/site.json",
  CATALOG_URL,
  "./manifest.webmanifest",
  "./assets/images/shiori-icon.png?v=4",
  "./assets/images/akinada-logo.png",
  "./assets/images/optimized/cover-ran-no-hana.webp",
  "./assets/images/cover-ran-no-hana.jpeg",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Avoid saving an old index from the CDN under the new cache name.
    const page = await fetch("./index.html?v=" + RELEASE, {cache: "reload"});
    if (!page.ok) throw new Error("Player shell unavailable");
    await cache.addAll(APP_SHELL);
    await cache.put("./index.html", page.clone());
    await cache.put("./", page);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("shiori-music-player-") && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  if (request.url === CATALOG_PATH) {
    event.respondWith(caches.match(CATALOG_URL).then((cached) => cached || fetch(CATALOG_URL)));
    return;
  }
  const isMedia = request.destination === "audio" || request.destination === "image";
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.status === 200 && (isMedia || request.mode === "navigate")) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(() => request.mode === "navigate" ? caches.match("./index.html") : Response.error());
    })
  );
});

