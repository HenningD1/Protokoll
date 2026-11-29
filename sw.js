// Protokoll-App – Service Worker für den Offline-Modus
// App-Dateien: erst Netz (damit Updates ankommen), sonst Speicher.
// Bibliothek und Rechenkern von cdn.jsdelivr.net sowie Schriften: erst Speicher, sonst Netz (Adressen sind versioniert).
// Modelldateien speichert die Spracherkennung selbst im Browser („transformers-cache“).
const V='protokoll-offline-v1';
const SHELL=['./','./index.html','./asr-worker.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('protokoll-offline-')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin===self.location.origin){
    if(url.pathname.includes('/models/'))return; // Modell: übernimmt die Spracherkennung selbst
    e.respondWith(fetch(req).then(res=>{if(res.ok){const cl=res.clone();caches.open(V).then(c=>c.put(req,cl))}return res})
      .catch(()=>caches.match(req,{ignoreSearch:true}).then(r=>r||(req.mode==='navigate'?caches.match('./index.html'):undefined)).then(r=>r||new Response('Offline',{status:503}))));
    return;
  }
  if(url.hostname==='cdn.jsdelivr.net'||url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com'){
    e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{if(res.ok||res.type==='opaque'){const cl=res.clone();caches.open(V).then(c=>c.put(req,cl))}return res})));
  }
});
