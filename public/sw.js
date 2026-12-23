// Keeps the game on the device. VERSION and FILES are filled in by the server.
const VERSION = '__VERSION__', FILES = __FILES__;
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(VERSION); const L = [...FILES]; await Promise.all(Array.from({ length: 6 }, async () => { while (L.length) { const f = L.shift(), r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f); await c.put(f, r); } })); await self.skipWaiting(); })()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/healthz') return; const page = e.request.mode === 'navigate', key = page ? '/' : u.pathname;
  e.respondWith((async () => (await (await caches.open(VERSION)).match(key)) || fetch(e.request))()); });
