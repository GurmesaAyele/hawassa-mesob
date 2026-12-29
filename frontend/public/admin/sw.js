/* Hawassa MESOB Administrative PWA Service Worker (Scope: /admin) */
const CACHE_NAME = "mesob-admin-pwa-shell-v1";
const STATIC_ASSETS = [
  "/admin-manifest.json",
  "/icons/admin-192.png",
  "/icons/admin-512.png",
  "/favicon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("mesob-admin-") && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // STRICT SECURITY RULE: NEVER cache API requests, auth/session payloads, private citizen/ticket data, or SSE streams
  if (
    url.pathname.startsWith("/api/") ||
    request.headers.get("authorization") ||
    request.headers.get("accept") === "text/event-stream"
  ) {
    return;
  }

  // Only serve non-sensitive static assets from cache (navigation & authenticated shells always go to network first)
  if (request.mode === "navigate") {
    event.respondWith(fetch(request));
    return;
  }

  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/admin-manifest.json" ||
    url.pathname === "/favicon.png"
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return res;
        });
      })
    );
  }
});
