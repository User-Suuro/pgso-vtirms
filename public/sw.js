const CACHE_NAME = "pgso-vtirms-driver-v10";
const PRECACHE_URLS = [
  "/driver",
  "/driver/history",
  "/driver/profile",
  "/logo.svg",
  "/apple-touch-icon.png",
  "/web-app-manifest-192x192.png",
  "/web-app-manifest-512x512.png",
  "/web-app-manifest-maskable-192x192.png",
  "/web-app-manifest-maskable-512x512.png",
  "/favicon-96x96.png",
  "/manifest.webmanifest",
];

function getNormalizedDriverCacheKey(request, url) {
  const isSegmentPrefetch = request.headers.has("Next-Router-Segment-Prefetch");
  const isPrefetch =
    isSegmentPrefetch || request.headers.get("Next-Router-Prefetch") === "1";
  const isRsc =
    request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  const normalized = new URL(url.pathname, url.origin);
  if (isPrefetch) {
    normalized.searchParams.set("__sw_rsc_prefetch", "1");
  } else if (isRsc) {
    normalized.searchParams.set("__sw_rsc", "1");
  }
  return new Request(normalized.toString(), { method: "GET" });
}

async function warmStaticAssetsFromHtml(cache, htmlText, origin) {
  const matches = htmlText.match(/\/_next\/static\/[^"'\\<>\s)]+/g) || [];
  const uniqueUrls = Array.from(new Set(matches));
  await Promise.allSettled(
    uniqueUrls.map(async (assetPath) => {
      const assetUrl = new URL(assetPath, origin).toString();
      const existing = await cache.match(assetUrl);
      if (existing) return;
      const res = await fetch(assetUrl, { credentials: "same-origin" });
      if (res.ok) {
        await cache.put(assetUrl, res.clone());
      }
    })
  );
}

async function warmDriverRoutes(urls) {
  const cache = await caches.open(CACHE_NAME);
  const origin = self.location.origin;

  // Warm sequentially so concurrent dev/hotspot connections are not flooded on refresh
  for (const rawPath of urls) {
    const url = new URL(rawPath, origin);
    const htmlKey = new Request(url.toString(), { method: "GET" });
    try {
      const htmlRes = await fetch(url.toString(), {
        credentials: "same-origin",
      });
      if (htmlRes.ok) {
        const text = await htmlRes.clone().text();
        await cache.put(htmlKey, htmlRes);
        await warmStaticAssetsFromHtml(cache, text, origin);
      }
    } catch {
      // ignore transient network errors
    }

    try {
      const rscKeyUrl = new URL(url.pathname, origin);
      rscKeyUrl.searchParams.set("__sw_rsc", "1");
      const rscRes = await fetch(url.toString(), {
        credentials: "same-origin",
        headers: { RSC: "1" },
      });
      if (rscRes.ok) {
        await cache.put(new Request(rscKeyUrl.toString(), { method: "GET" }), rscRes);
      }
    } catch {
      // ignore transient network errors
    }
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          cache.add(new Request(url, { credentials: "same-origin" }))
        )
      );
    })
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
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data && data.type === "WARM_DRIVER_ROUTES" && Array.isArray(data.urls)) {
    const cleanUrls = data.urls.filter((u) => typeof u === "string");
    const task = warmDriverRoutes(cleanUrls).then(() => {
      if (event.ports && event.ports[0]) {
        event.ports[0].postMessage({ done: true, count: cleanUrls.length });
      }
    });
    event.waitUntil(task);
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname.startsWith("/api/files/") ||
    url.pathname.startsWith("/api/auth/")
  ) {
    return;
  }

  const isDriverRoute =
    url.pathname === "/driver" || url.pathname.startsWith("/driver/");
  const isBrandIcon =
    url.pathname === "/logo.svg" ||
    url.pathname === "/apple-touch-icon.png" ||
    url.pathname === "/web-app-manifest-192x192.png" ||
    url.pathname === "/web-app-manifest-512x512.png" ||
    url.pathname === "/web-app-manifest-maskable-192x192.png" ||
    url.pathname === "/web-app-manifest-maskable-512x512.png" ||
    url.pathname === "/favicon-96x96.png" ||
    url.pathname === "/manifest.webmanifest";
  const isStaticChunk = url.pathname.startsWith("/_next/static/");

  // Serve unchanging brand icons and PWA manifest cache-first to eliminate redundant transfers on refresh
  if (isBrandIcon) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  if (isStaticChunk) {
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
          const cached = await caches.match(request);
          if (cached) return cached;
          if (url.pathname.includes("hmr-client")) {
            return new Response("", {
              status: 200,
              headers: { "Content-Type": "application/javascript" },
            });
          }
          return new Response("Offline", { status: 503, statusText: "Offline" });
        })
    );
    return;
  }

  if (isDriverRoute) {
    const isRsc =
      request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
    const cacheKey = getNormalizedDriverCacheKey(request, url);

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(cacheKey);
          if (cached) return cached;
          if (!isRsc) {
            const fallback = await caches.match(
              new Request(`${url.origin}/driver`, { method: "GET" })
            );
            if (fallback) return fallback;
          }
          return new Response("Offline", { status: 503, statusText: "Offline" });
        })
    );
  }
});
