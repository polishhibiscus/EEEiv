const cacheName = 'iv-eee-fieldbook-2027-04';
const immutablePrefixes = ['/build/', '/journey/panoramas/'];
const longLivedPrefixes = ['/assets/', '/documents/'];

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname === '/sw.js') return;

  // Navigation requests: serve cached shell immediately if available and refresh in background.
  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(event.request);
      const network = fetch(event.request).then(response => {
        if (response.ok) cache.put(event.request, response.clone());
        return response;
      });
      if (cached) {
        event.waitUntil(network.catch(() => {}));
        return cached;
      }
      return network;
    })());
    return;
  }

  // Immutable hashed bundles, panoramas, static assets, and opened PDFs: cache-first to minimize Vercel transfer.
  if (
    immutablePrefixes.some(p => url.pathname.startsWith(p)) ||
    longLivedPrefixes.some(p => url.pathname.startsWith(p))
  ) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const response = await fetch(event.request);
      if (response.ok) cache.put(event.request, response.clone());
      return response;
    })());
  }
});
