// Serves the game and passes messages between the players of one room. Nothing is stored.
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), { WebSocketServer } = require('ws');
const ROOT = path.join(__dirname, 'public'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.webmanifest': 'application/manifest+json; charset=utf-8', '.apk': 'application/vnd.android.package-archive' }, files = new Map();
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { walk(p); continue; } const e = path.extname(p); if (!TYPES[e]) continue; const raw = fs.readFileSync(p); files.set('/' + path.relative(ROOT, p).split(path.sep).join('/'), { raw, gz: /html|js/.test(e) ? zlib.gzipSync(raw) : null, type: TYPES[e], tag: '"' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"' }); } })(ROOT);
{ // the offline copy is renewed whenever any file changes
  const names = [...files.keys()].filter(f => f !== '/sw.js' && f !== '/index.html' && !f.endsWith('.apk')), v = crypto.createHash('sha1').update([...files].map(([k, f]) => k + f.tag).join()).digest('hex').slice(0, 12), f = files.get('/sw.js'), raw = Buffer.from(f.raw.toString().replace('__VERSION__', v).replace('__FILES__', JSON.stringify(['/', ...names])));
  files.set('/sw.js', { ...f, raw, gz: zlib.gzipSync(raw), tag: `"${v}"` });
}
const server = http.createServer((q, r) => {
  const u = q.url.split('?')[0], f = files.get(u === '/' ? '/index.html' : u); if (u === '/healthz') return r.end('ok'); if (!f || (q.method !== 'GET' && q.method !== 'HEAD')) { r.writeHead(404); return r.end('Not found'); }
  const h = { 'Content-Type': f.type, ETag: f.tag, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }; if (q.headers['if-none-match'] === f.tag) { r.writeHead(304, h); return r.end(); }
  if (u.endsWith('.apk')) h['Content-Disposition'] = 'attachment; filename="rubezh.apk"';
  const gz = f.gz && /gzip/.test(q.headers['accept-encoding'] || ''); if (gz) h['Content-Encoding'] = 'gzip'; h['Content-Length'] = (gz ? f.gz : f.raw).length; r.writeHead(200, h); r.end(q.method === 'HEAD' ? undefined : gz ? f.gz : f.raw);
});
const rooms = new Map(), MAXP = 12, MAXR = 300, wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192, perMessageDeflate: false });
wss.on('connection', (ws, q) => {
  const u = new URL(q.url, 'http://x'), name = u.searchParams.get('room') || ''; if (!/^rubezh-[a-z0-9]{5}$/.test(name) || (!rooms.has(name) && rooms.size >= MAXR)) return ws.close(4000);
  let R = rooms.get(name); if (!R) rooms.set(name, R = new Map()); if (R.size >= MAXP) return ws.close(4001);
  const id = crypto.randomBytes(9).toString('hex'); let last = '', n = 0, t0 = Date.now(); ws.alive = true; const all = s => { for (const [k, o] of R) if (k !== id && o.ws.readyState === 1 && o.ws.bufferedAmount < 262144) o.ws.send(s); };
  const meR = { ws, get last() { return last; } }; R.set(id, meR); ws.send(JSON.stringify({ id })); for (const [k, o] of R) if (k !== id && o.last) ws.send(o.last);
  ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => { });
  ws.on('message', (b, bin) => { if (bin) return; const t = Date.now(); if (t - t0 > 1000) { t0 = t; n = 0; } if (++n > 45) return; let d; try { d = JSON.parse(b.toString()); } catch { return; } if (!d || typeof d !== 'object' || Array.isArray(d)) return; last = JSON.stringify({ p: id, d }); all(last); });
  ws.on('close', () => { R.delete(id); all(JSON.stringify({ bye: id })); if (!R.size) rooms.delete(name); });
});
setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 25000);
server.listen(process.env.PORT || 3000, () => console.log('ready', files.size, 'files'));
