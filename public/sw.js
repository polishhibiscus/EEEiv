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

  // HTML names the current release's hashed scripts. Revalidate it before
  // starting the app so a returning visitor never mixes two online builds.
  if (event.request.mode === 'navigate') {
    const network = fetch(event.request, { cache: 'no-cache' });
    const cache = caches.open(cacheName);
    event.waitUntil(network.then(response => {
      if (!response.ok) return;
      const copy = response.clone();
      return cache.then(store => store.put(event.request, copy));
    }).catch(() => {}));
    event.respondWith(network.catch(async error => {
      const offline = await (await cache).match(event.request);
      if (offline) return offline;
      throw error;
    }));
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
