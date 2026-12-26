/* MZ offline cache. Only navigations fall back to the MZ app shell. */
const CACHE='clickgame-mz-shell-v2';
const CORE=['./','./MZclickgame.html','./index.html','./ending.html','./decimal.min.js'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('clickgame-mz-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET' || new URL(req.url).origin!==self.location.origin) return;
  event.respondWith(fetch(req).then(res=>{
    if(res && res.ok){const copy=res.clone();caches.open(CACHE).then(cache=>cache.put(req,copy)).catch(()=>{});}
    return res;
  }).catch(()=>caches.match(req).then(hit=>{
    if(hit) return hit;
    if(req.mode==='navigate') return caches.match('./MZclickgame.html');
    return new Response('',{status:504,statusText:'Offline resource not cached'});
  })));
});
