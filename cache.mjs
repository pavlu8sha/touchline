import { writeFileSync } from "node:fs";
writeFileSync(
  "dist/sw.js",
  `const key="touchline-${Date.now()}";
const files=['./','.?studio=1','.?studio=1&lang=en','./index.html','./192.png','./512.png','./app.webmanifest'].map(x=>new URL(x,self.registration.scope).href);
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('touchline-')&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()));
self.onfetch=e=>{if(e.request.method==='GET'&&files.includes(e.request.url.split('#')[0]))e.respondWith(caches.open(key).then(c=>c.match(e.request.url.split('#')[0])).then(r=>r||fetch(e.request)))};
`,
);
