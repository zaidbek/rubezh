// Keeps the game on the device. VERSION and FILES are filled in by the server.
const VERSION = '__VERSION__', FILES = __FILES__, OK = '/__ok'; // FILES: [path, sum]
const full = async k => { const r = await (await caches.open(k)).match(OK); return r ? r.json() : null; };
const ask = ms => new Promise((y, n) => { const t = setTimeout(n, ms); fetch('/version', { cache: 'no-store' }).then(r => r.ok ? r.text() : n()).then(v => { clearTimeout(t); y(v); }, n); });
// A new version takes over at once and the page comes from the site; the copy for playing without the internet is gathered afterwards.
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
let filling = null;
function fill() { return filling ||= (async () => { if (await full(VERSION)) return; const c = await caches.open(VERSION), have = Object.fromEntries((await Promise.all((await caches.keys()).map(async k => [k, await full(k)]))).filter(q => q[1])), L = [...FILES];
  await Promise.all(Array.from({ length: 3 }, async () => { while (L.length) { const [f, h] = L.shift(); if (await c.match(f)) continue; const k = Object.keys(have).find(k => have[k][f] === h), o = k && await (await caches.open(k)).match(f); if (o) { await c.put(f, o); continue; } for (let n = 0; ; n++) try { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); await c.put(f, r); break; } catch (x) { if (n > 4) throw x; await new Promise(d => setTimeout(d, 1500 * (n + 1))); } } }));
  if (await ask(20000) !== VERSION) { await caches.delete(VERSION); return; } // the site changed while the files were coming
  await c.put(OK, new Response(JSON.stringify(Object.fromEntries(FILES)))); for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k); })().finally(() => { filling = null; }); }
self.addEventListener('message', e => { if (e.data === 'fill') e.waitUntil(fill().catch(() => { })); });
// Which copy to play from: ours if the site still has the same version or cannot be reached, otherwise straight from the site.
let from = null;
const choose = async () => { if (await full(VERSION)) { try { return await ask(3500) === VERSION ? VERSION : ''; } catch { return VERSION; } } try { await ask(15000); return ''; } catch { for (const k of await caches.keys()) if (await full(k)) return k; return ''; } };
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/healthz' || u.pathname === '/version' || u.pathname.endsWith('.apk')) return; // files to download never come from the copy
  if (u.pathname.startsWith('/site') || u.pathname.endsWith('.exe') || u.pathname === '/files.json') return;
  const page = e.request.mode === 'navigate', key = page ? '/play' : u.pathname; if (page && u.pathname !== '/play' && !(u.pathname === '/' && u.searchParams.has('app'))) return; // the page about the game always comes from the site
  if (page || !from) from = choose(); const f = from;
  e.respondWith((async () => { const k = await f, r = k && await (await caches.open(k)).match(key); return r || fetch(e.request, page ? { cache: 'no-cache' } : undefined); })()); });
