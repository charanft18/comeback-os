/* ==========================================================================
   COMEBACK OS v5.0 GLOBAL TITANIUM — sw.js
   Production-Grade Offline-First PWA Service Worker:
   - Versioned Dual-Tier Cache Architecture (Static App Shell + Runtime API Cache)
   - Atomic Precache Installation & Automatic Orphan Cache Pruning
   - Navigation Fallback to index.html for Deep-Link / Standalone PWA Launches
   - Network-First with Offline Fallback for Live Open Library & Dev.to Feeds
   - Stale-While-Revalidate for Core Titanium Assets (HTML, CSS, JS, Manifest)
   - Push & Local Notification Click Handlers for Live Session Alarms
   - Client Message Bus (SKIP_WAITING, CLEAR_RUNTIME_CACHE, GET_CACHE_STATS)
   ========================================================================== */

const SW_VERSION = "5.0.0-titanium";
const STATIC_CACHE = `comeback-os-static-${SW_VERSION}`;
const RUNTIME_CACHE = `comeback-os-runtime-${SW_VERSION}`;

const CORE_SHELL_ASSETS = [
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

const EXTERNAL_API_HOSTS = [
  "openlibrary.org",
  "dev.to"
];

/* --------------------------------------------------------------------------
   1. INSTALL — Precache Complete App Shell Atomically
   -------------------------------------------------------------------------- */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(CORE_SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

/* --------------------------------------------------------------------------
   2. ACTIVATE — Purge Outdated Cache Buckets & Claim Clients Immediately
   -------------------------------------------------------------------------- */
self.addEventListener("activate", (event) => {
  const validCaches = new Set([STATIC_CACHE, RUNTIME_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((name) => {
            if (!validCaches.has(name)) {
              return caches.delete(name);
            }
            return Promise.resolve();
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

/* --------------------------------------------------------------------------
   3. FETCH — Multi-Strategy Routing (Navigation, Core Shell, External APIs)
   -------------------------------------------------------------------------- */
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Strategy A: Top-Level HTML Navigation (Offline Standalone PWA Resilience)
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const copy = networkRes.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put("./index.html", copy));
          }
          return networkRes;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Strategy B: Same-Origin Core Assets (Stale-While-Revalidate)
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const networkPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const responseClone = networkResponse.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, responseClone));
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || networkPromise;
      })
    );
    return;
  }

  // Strategy C: External Knowledge APIs (Open Library & Dev.to Network-First + Cache)
  if (EXTERNAL_API_HOSTS.some((host) => url.hostname.includes(host))) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        })
        .catch(() =>
          caches.match(request).then((cachedApi) => {
            if (cachedApi) return cachedApi;
            return new Response(
              JSON.stringify({ offline: true, docs: [], error: "Offline mode active" }),
              {
                status: 200,
                headers: { "Content-Type": "application/json" }
              }
            );
          })
        )
    );
  }
});

/* --------------------------------------------------------------------------
   4. NOTIFICATION CLICK — Focus Existing OS Window or Open Active Session
   -------------------------------------------------------------------------- */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow("./index.html");
      }
      return undefined;
    })
  );
});

/* --------------------------------------------------------------------------
   5. MESSAGE BUS — Diagnostics, Cache Inspection & Instant Update Control
   -------------------------------------------------------------------------- */
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (data.type === "CLEAR_RUNTIME_CACHE") {
    caches.delete(RUNTIME_CACHE).then(() => {
      if (event.ports && event.ports[0]) {
        event.ports[0].postMessage({ cleared: true });
      }
    });
    return;
  }

  if (data.type === "GET_CACHE_STATS") {
    Promise.all([
      caches.open(STATIC_CACHE).then((c) => c.keys()),
      caches.open(RUNTIME_CACHE).then((c) => c.keys())
    ]).then(([staticKeys, runtimeKeys]) => {
      if (event.ports && event.ports[0]) {
        event.ports[0].postMessage({
          version: SW_VERSION,
          staticCount: staticKeys.length,
          runtimeCount: runtimeKeys.length
        });
      }
    });
  }
});
