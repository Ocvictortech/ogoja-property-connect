const OPC_CACHE_NAME = "opc-app-shell-v1";
const OPC_SHELL_FILES = [
  "/",
  "/index.html",
  "/opc-logo.svg",
  "/opc-favicon.svg",
  "/opc-icon-192.png",
  "/opc-icon-512.png",
  "/opc-icon-maskable-512.png",
  "/manifest.webmanifest"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(OPC_CACHE_NAME)
      .then(cache => cache.addAll(OPC_SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith("opc-app-shell-") && key !== OPC_CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache authentication, database, storage, or function traffic.
  if (/\/(auth|rest|storage|functions)\/v1\//.test(url.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(OPC_CACHE_NAME).then(cache => cache.put("/index.html", copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(OPC_CACHE_NAME);
          return (await cache.match(request)) ||
                 (await cache.match("/")) ||
                 (await cache.match("/index.html"));
        })
    );
    return;
  }

  if (OPC_SHELL_FILES.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then(cached => cached || fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(OPC_CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }))
    );
  }
});
