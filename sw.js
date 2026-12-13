const CACHE = "tiknation-shell-v59";
const CORE = ["./", "./index.html", "./styles.css", "./manifest.json"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const path = url.pathname.toLowerCase();
  if (url.origin !== self.location.origin) return;

  const isHtml = request.mode === "navigate" ||
    path.endsWith("/index.html") ||
    path.endsWith("/tiknation/") ||
    path.endsWith("/tiknation");
  const isAppScript = path.endsWith("/app.js") || path.endsWith("/holovision.js") ||
    path.endsWith("/supabase-config.js");

  const isStylesheet = path.endsWith("/styles.css");

  // Always check the deployed stylesheet first so visual updates cannot be
  // hidden behind an older cache entry. Keep a cached copy for offline use.
  if (isStylesheet) {
    event.respondWith(
      fetch(request, { cache: "no-store" })
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then(cached => cached || caches.match("./styles.css")))
    );
    return;
  }

  if (isHtml || isAppScript) {
    event.respondWith(
      fetch(request, { cache: "no-store" })
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then(cached => cached || caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match("./index.html"));
    })
  );
});
