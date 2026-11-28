const cacheName='iv-eee-vault-2027-01';
const documents=['/documents/itinerary.pdf','/documents/train-fares.pdf'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const response=await fetch('/offline-assets.json',{cache:'reload'});
  const assets=await response.json();
  const cache=await caches.open(cacheName);
  await cache.addAll(['/',...assets,...documents,'/assets/icons.svg','/assets/leaflet.js','/assets/leaflet.css','/assets/iv-2026-mark.svg','/assets/dm-sans.woff2','/assets/instrument.woff2','/assets/plex.woff2']);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const cached=await cache.match(event.request);
    if(cached && event.request.mode!=='navigate') return cached;
    try{return await fetch(event.request);}catch(error){if(cached)return cached;throw error;}
  })());
});
