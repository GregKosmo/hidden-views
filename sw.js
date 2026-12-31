// Page files: fresh when there's signal, saved copy when there isn't (or it's slow). Map tiles: saved copy first.
const SHELL='shell-v1',TILES='tiles-v1';
const FILES=['./','app.css','app.js','data.js','leaflet.js','leaflet.css','images/layers.png','images/layers-2x.png','manifest.webmanifest','icon-180.png','icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(SHELL).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('shell-')&&n!=SHELL).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!='GET')return;
 if(u.host=='basemap.nationalmap.gov')e.respondWith(caches.open(TILES).then(async c=>{const hit=await c.match(u.href);if(hit)return hit;const r=await fetch(e.request);if(r.ok&&r.type=='cors')e.waitUntil(c.put(u.href,r.clone()));return r}));
 else if(u.origin==location.origin)e.respondWith(caches.open(SHELL).then(async c=>{
  const old=await c.match(e.request,{ignoreSearch:true}),net=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
  if(!old)return net;
  e.waitUntil(net.catch(()=>{}));
  return Promise.race([net.catch(()=>old),new Promise(r=>setTimeout(r,2500,old))])}));
});
