/* Puerto Lobos PWA – Service Worker (predictable, GitHub Pages friendly)
   Strategy:
   - Cache app shell (index, css, js, manifest, icons) with versioned cache name
   - Network-first for data/*.json (falls back to cache)
   - No aggressive caching for remote tiles or third-party libs
*/
const VERSION = "v1.21.1-clima-prep";
const SHELL_CACHE = `pl-shell-${VERSION}`;
const DATA_CACHE = `pl-data-${VERSION}`;

const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./assets/mi_puerto_lobos.jpg",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./data/species.json",
  "./data/tides.json",
  "./data/anp_polygon.geojson",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => {
      if (!k.includes(VERSION)) return caches.delete(k);
    }));
    await self.clients.claim();
  })());
});

async function networkFirst(request, cacheName) {
  try {
    const res = await fetch(request, { cache: "no-store" });
    const cache = await caches.open(cacheName);
    cache.put(request, res.clone());
    return res;
  } catch (e) {
    const cached = await caches.match(request);
    return cached || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) return;

  // Data files: network-first
  if (url.pathname.includes("/data/")) {
    event.respondWith(networkFirst(event.request, DATA_CACHE));
    return;
  }

  // App shell: cache-first
  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;
    const res = await fetch(event.request);
    const cache = await caches.open(SHELL_CACHE);
    cache.put(event.request, res.clone());
    return res;
  })());
});

// Let the page request an update
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
