const CACHE_NAME = "pgso-vtirms-driver-v1";
const PRECACHE_URLS = [
  "/driver",
  "/driver/history",
  "/driver/profile",
  "/logo.svg",
  "/manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        PRECACHE_URLS.map((url) => cache.add(new Request(url, { credentials: "same-origin" })))
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache private encrypted file streams or Next server action calls
  if (url.pathname.startsWith("/api/files/")) return;

  const isDriverRoute =
    url.pathname === "/driver" || url.pathname.startsWith("/driver/");
  const isStaticAsset =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/logo.svg" ||
    url.pathname === "/manifest.webmanifest";

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  if (isDriverRoute || request.mode === "navigate") {
    if (!isDriverRoute) return;
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const exact = await caches.match(request);
          if (exact) return exact;
          const fallback = await caches.match("/driver");
          if (fallback) return fallback;
          return new Response("Offline", { status: 503, statusText: "Offline" });
        })
    );
  }
});
