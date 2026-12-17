const cacheName = "cinehub-mobile-offline-v3";
const offlinePage = "/mobile/offline.html";
const mobileRoute = /^\/mobile(?:\/|$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.add(offlinePage)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("cinehub-mobile-offline-") && key !== cacheName)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.mode !== "navigate" || event.request.method !== "GET" ||
    url.origin !== self.location.origin || !mobileRoute.test(url.pathname)) return;

  event.respondWith(fetch(event.request).catch(async () => (
    (await caches.match(offlinePage, { cacheName })) || new Response("CineHub is offline.", { status: 503 })
  )));
});
