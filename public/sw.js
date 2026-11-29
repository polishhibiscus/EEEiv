const cacheName='iv-eee-bluehour-2027-01';
const documents=['/documents/itinerary.pdf','/documents/train-fares.pdf'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const response=await fetch('/offline-assets.json',{cache:'reload'});
  const assets=await response.json();
  const cache=await caches.open(cacheName);
  await cache.addAll(['/',...assets,...documents,'/assets/viaduct.webp','/assets/blue-hour-poster.webp','/assets/blue-marble.webp','/assets/night-sky.webp','/assets/himalaya.webp','/assets/routes.json','/assets/natural-earth.json','/assets/icons.svg','/assets/leaflet.js','/assets/leaflet.css','/assets/iv-2026-mark.svg','/assets/dm-sans.woff2','/assets/instrument.woff2','/assets/plex.woff2']);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys()){if(key.startsWith('iv-eee-')&&key!==cacheName)await caches.delete(key);}await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const cached=await cache.match(event.request, {ignoreVary:true});
    if(cached && event.request.mode!=='navigate') return cached;
    try{return await fetch(event.request);}catch(error){if(cached)return cached;throw error;}
  })());
});
