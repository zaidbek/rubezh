// Keeps the game on the device. VERSION and FILES are filled in by the server.
const VERSION = '__VERSION__', FILES = __FILES__;
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(VERSION); const L = [...FILES]; await Promise.all(Array.from({ length: 3 }, async () => { while (L.length) { const f = L.shift(); if (await c.match(f)) continue; for (let k = 0; ; k++) try { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); await c.put(f, r); break; } catch (x) { if (k > 4) throw x; await new Promise(d => setTimeout(d, 1500 * (k + 1))); } } })); await self.skipWaiting(); })()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/healthz' || u.pathname.endsWith('.apk')) return; // files to download never come from the copy
  if (u.pathname.startsWith('/site') || u.pathname.endsWith('.exe') || u.pathname === '/files.json') return;
  const page = e.request.mode === 'navigate', key = page ? '/play' : u.pathname; if (page && u.pathname !== '/play' && !(u.pathname === '/' && u.searchParams.has('app'))) return; // the page about the game always comes from the site
  e.respondWith((async () => (await (await caches.open(VERSION)).match(key)) || fetch(e.request))()); });
