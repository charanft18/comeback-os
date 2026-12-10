/* ==========================================================================
   COMEBACK OS v5.0 GLOBAL TITANIUM — sw.js
   Hybrid Offline-First Service Worker (Cache-First Shell + Network-First API)
   ========================================================================== */
const CACHE_NAME = "comeback-os-v5.0.0";
const API_CACHE = "comeback-os-api-v5.0.0";

const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./data.js",
  "./storage.js",
  "./studio.js",
  "./pro.js",
  "./app.js",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== API_CACHE)
          .map((oldKey) => caches.delete(oldKey))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Network-First with JSON cache fallback for Open Library & Dev.to APIs
  if (url.hostname.includes("openlibrary.org") || url.hostname.includes("dev.to")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(API_CACHE).then((c) => c.put(req, clone));
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Cache-First with background refresh for same-origin App Shell
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const networkFetch = fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, clone));
            }
            return res;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
  }
});
