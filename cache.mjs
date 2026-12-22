import { existsSync, readdirSync, writeFileSync } from "node:fs";
/* Assets carry a hash in their names, so an unchanged one moves from the old
   cache to the new one without a download. The previous cache stays for pages
   that are still open on the last release and have yet to load a part of it. */
const assets = existsSync("dist/assets")
  ? readdirSync("dist/assets").map((f) => "./assets/" + f)
  : [];
writeFileSync(
  "dist/sw.js",
  `const key="touchline-${Date.now()}";
const at=x=>new URL(x,self.registration.scope).href;
const page=at('./');
const fresh=['./','./192.png','./512.png','./app.webmanifest'].map(at);
const assets=${JSON.stringify(assets)}.map(at);
const ours=async()=>(await caches.keys()).filter(k=>k.startsWith('touchline-'));
const kept=async u=>{for(const k of (await ours()).reverse()){const r=await(await caches.open(k)).match(u);if(r)return r}};
self.oninstall=e=>e.waitUntil((async()=>{const c=await caches.open(key);await c.addAll(fresh.map(u=>new Request(u,{cache:'reload'})));await Promise.all(assets.map(async u=>{const r=await kept(u);if(r)await c.put(u,r);else await c.add(u)}));await self.skipWaiting()})());
self.onactivate=e=>e.waitUntil((async()=>{const old=(await ours()).filter(k=>k!==key);await Promise.all(old.slice(0,-1).map(k=>caches.delete(k)));await clients.claim()})());
self.onfetch=e=>{if(e.request.method!=='GET')return;const u=e.request.url.split(/[?#]/)[0];if(u===page||u===at('./index.html'))e.respondWith(caches.open(key).then(c=>c.match(page)).then(r=>r||fetch(e.request)));else if(fresh.includes(u)||u.startsWith(at('./assets/')))e.respondWith(kept(u).then(r=>r||fetch(e.request)))};
`,
);
