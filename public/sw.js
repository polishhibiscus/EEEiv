const cacheName='iv-eee-fieldbook-2027-03';
const documents=['/documents/itinerary.pdf','/documents/train-fares.pdf'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(documents);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key!==cacheName).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName), cached=await cache.match(event.request);
    if(event.request.mode === 'navigate') {
      try { const response = await fetch(event.request); if(response.ok) cache.put(event.request,response.clone()); return response; }
      catch(error) { if(cached) return cached; throw error; }
    }
    if(cached)return cached;
    const response=await fetch(event.request);
    if(response.ok)cache.put(event.request,response.clone());
    return response;
  })());
});
