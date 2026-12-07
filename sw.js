const prefix='meu-dinheiro:'+self.registration.scope+':';
const cacheName=prefix+'1';
const files=['./','./index.html','./style.css','./config.js','./app.js','./store.js','./cloud.js','./manifest.json','./icons/apple.png','./icons/icon-192.png','./icons/icon-512.png'];
const own=new Set(files.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);await cache.addAll(files.map(f=>new Request(f,{cache:'reload'})));await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||!own.has(event.request.url))return;
  event.respondWith((async()=>{const cache=await caches.open(cacheName);return await cache.match(event.request)||fetch(event.request)})());
});

