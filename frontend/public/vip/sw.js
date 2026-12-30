/* Hawassa MESOB Customer VIP Ticket PWA Service Worker (Scope: /vip) */
const CACHE_NAME = "mesob-vip-pwa-shell-v3";
const STATIC_ASSETS = [
  "/vip-manifest.json",
  "/icons/vip-192.png?v=3",
  "/icons/vip-512.png?v=3",
  "/icons/splash_emblem.png",
  "/icons/hawasssa_mesob.png",
  "/icons/hawassa_mesob_circle_logo.png",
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
            .filter((k) => k.startsWith("mesob-vip-") && k !== CACHE_NAME)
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

  // STRICT SECURITY RULE: Never cache API calls, OTP/tracking responses, payment callbacks, or admin routes
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/admin") ||
    url.pathname.startsWith("/vip/payment") ||
    request.headers.get("accept") === "text/event-stream"
  ) {
    return;
  }

  // Navigation requests for /vip: Network-First so app updates are immediate, fallback to cached shell
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && url.pathname.startsWith("/vip")) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/vip", copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match("/vip"))
    );
    return;
  }

  // Static versioned assets (/assets/, /icons/, manifests): Cache-First with network refresh
  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/vip-manifest.json" ||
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
