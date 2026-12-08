const CACHE="rachunek-v13",SHELL=["./","index.html","app.js","parser.js","assistant.js","manifest.json","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  const url=new URL(e.request.url),cdn=url.hostname==="cdn.jsdelivr.net";
  if(!cdn&&url.origin!==location.origin)return;
  const net=()=>fetch(e.request,cdn?{}:{cache:"no-cache"}).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}return r});
  e.respondWith(cdn?caches.match(e.request).then(h=>h||net()):net().catch(()=>caches.match(e.request)));
});
