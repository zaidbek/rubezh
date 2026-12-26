// The 200 by 200 km "Альпы" map: the real relief of the western Alps and of the plain at their foot (NASA SRTM, public domain), real towns (GeoNames, CC BY 4.0).
// The airbase in the middle, where the battle is, is invented.
export const HALF = 500, WORLD = 100000, START = [0, 34], CEN = [0, 12];
export const FLAGS = [
  { id: 'A', name: 'Городок', x: -232, z: -166 }, { id: 'B', name: 'Радар', x: -205, z: 146 }, { id: 'C', name: 'Вышка', x: 0, z: 14 },
  { id: 'D', name: 'Ангары', x: 205, z: -166 }, { id: 'E', name: 'Топливо', x: 238, z: 142 }];
export const BASE = { 1: { x: -450, z: 0 }, 2: { x: 450, z: 0 } };
export const TOWERS = [[-372, 96, 0], [372, -96, 1]];
export const RUN = { z: -62, w: 17, l: 338 }; // the runway of the battlefield
export const ROADS = [
  [[-500, 0], [-390, 0], [-280, 8], [-120, 24], [0, 38], [120, 24], [280, 8], [390, 0], [500, 0]],
  [[-390, 0], [-376, -84], [-310, -138], [-232, -146], [-120, -152], [0, -146], [110, -150], [205, -146], [310, -138], [376, -84], [390, 0]],
  [[0, -146], [6, -280], [0, -500]],
  [[-120, 24], [-158, 84], [-190, 126], [-182, 214], [-70, 286], [0, 300], [0, 500]], [[120, 24], [176, 80], [222, 122], [226, 214], [84, 286], [0, 300]],
  [[-280, 8], [-286, 80], [-252, 140], [-190, 126]], [[280, 8], [300, 80], [286, 128], [222, 122]]];
export const RIVER = [];
const zig = (x, z0, z1) => { const L = []; for (let z = z0, i = 0; z <= z1; z += 15, i++) L.push([x + (i & 1 ? 5 : -5), z]); return L; };
export const TRENCH = [zig(-98, 56, 206), zig(98, 56, 206), zig(-98, -224, -164), zig(98, -224, -164), zig(-92, -138, -96), zig(92, -138, -96),
  [[-270, 186], [-256, 196], [-242, 185], [-228, 195], [-214, 185]], [[-242, 185], [-246, 172], [-238, 162]], [[262, 188], [276, 178], [290, 189], [304, 179]], [[-103, 101], [-118, 95], [-130, 103]], [[103, 101], [118, 95], [130, 103]],
  [[-300, -196], [-288, -206], [-274, -195], [-260, -205]], [[150, -210], [164, -220], [178, -209], [192, -219]]];
export const PATCHES = TRENCH.map(t => [Math.min(...t.map(p => p[0])) - 4, Math.min(...t.map(p => p[1])) - 4, Math.max(...t.map(p => p[0])) + 4, Math.max(...t.map(p => p[1])) + 4]);
const cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const h2 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; }
export const ROOMS = [], RAMPS = [], under = () => null, hole = () => false, seam = () => false, floorAt = (x, z) => height(x, z);
export const PADS = [...FLAGS.map(f => ({ x: f.x, z: f.z, r: f.id === 'C' ? 50 : 46 })), { ...BASE[1], r: 42 }, { ...BASE[2], r: 42 }, ...TOWERS.map(t => ({ x: t[0], z: t[1], r: 7 }))];
const segd = (x, z, a, b) => { const X = b[0] - a[0], Z = b[1] - a[1], t = cl(((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z), 0, 1); return Math.hypot(x - a[0] - X * t, z - a[1] - Z * t); };
export function roadD(x, z) {
  const X = Math.abs(x), Z = Math.abs(z); if (X > 540 || Z > 540) return lineD(x, z); let d = 1e9; for (const r of ROADS) for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i]; if (Math.min(a[0], b[0]) - 40 < x && Math.max(a[0], b[0]) + 40 > x && Math.min(a[1], b[1]) - 40 < z && Math.max(a[1], b[1]) + 40 > z) d = Math.min(d, segd(x, z, a, b)); }
  return Math.min(d, 99);
}
export const riverD = () => 200;
export const hard = (x, z, m = 0) => Math.abs(z - RUN.z) < RUN.w + m && Math.abs(x) < RUN.l + m || Math.abs(x) < 120 + m && z > -50 - m && z < -14 + m || Math.abs(x - 205) < 72 + m && z < -70 + m && z > -138 - m; // concrete
export const inPatch = (x, z) => { for (const p of PATCHES) if (x > p[0] && x < p[2] && z > p[1] && z < p[3]) return true; return false; };
export const trenchD = (x, z) => { if (!inPatch(x, z)) return 50; let d = 50; for (const t of TRENCH) for (let i = 1; i < t.length; i++) { const a = t[i - 1], b = t[i]; if (Math.min(a[0], b[0]) - 4 < x && Math.max(a[0], b[0]) + 4 > x && Math.min(a[1], b[1]) - 4 < z && Math.max(a[1], b[1]) + 4 > z) d = Math.min(d, segd(x, z, a, b)); } return d; };
export const fine = (x0, z0, s) => PATCHES.some(p => p[0] < x0 + s && p[2] > x0 && p[1] < z0 + s && p[3] > z0);
export const CR = []; let sd = 41; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, craters = new Map();
for (let i = 0; i < 170; i++) { const big = i % 9 === 0, x = rn() * 640 - 320, z = rn() * 480 - 240, r = big ? 4 + rn() * 2.4 : 1.3 + rn() * 2; if (roadD(x, z) < r + 3.6 || trenchD(x, z) < r + 1.6 || hard(x, z, r + 2) || FLAGS.some(f => Math.hypot(x - f.x, z - f.z) < 34) || CR.some(c => Math.hypot(x - c[0], z - c[1]) < c[2] + r + 1)) continue; const c = [x, z, r]; CR.push(c); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (Math.floor(x / 16) + a) * 1000 + Math.floor(z / 16) + b; craters.has(k) ? craters.get(k).push(c) : craters.set(k, [c]); } }

/* ---------- the country: heights and forests come from one picture, towns, roads and rivers from one list ---------- */
export const LS = 20, LN = 10061, L0 = -100600, RS = 0, FX = 640, FZ = 900, TOWNS = [], AIR = [], FARMS = [], ZONES = [], HQ = { 1: 1, 2: 1 }, NEAR = { road: [], riv: [] };
export let N = 2, H0 = 0, HT = new Float32Array(4), FO = new Uint8Array(4), PX = 1e5, D = { roads: [], riv: [] };
const wanted = (() => { try { const s = JSON.parse(localStorage.rubezh || '{}'); return s.v !== 12 || s.map === 'alps'; } catch { return true; } })();
const at = (a, i, j) => a[(j < 0 ? 0 : j >= N ? N - 1 : j) * N + (i < 0 ? 0 : i >= N ? N - 1 : i)];
const cub = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
export function relief(x, z) { // smooth heights between the points of the survey
  const u = (x - L0 + 0) / PX - .5, v = (z - L0) / PX - .5, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, r = q => cub(at(HT, i - 1, q), at(HT, i, q), at(HT, i + 1, q), at(HT, i + 2, q), s); return cub(r(j - 1), r(j), r(j + 1), r(j + 2), t) - H0;
}
export const rough = (x, z) => { const u = (x - L0) / PX - .5, v = (z - L0) / PX - .5, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j; return (at(HT, i, j) * (1 - s) + at(HT, i + 1, j) * s) * (1 - t) + (at(HT, i, j + 1) * (1 - s) + at(HT, i + 1, j + 1) * s) * t - H0; };
export const wood = (x, z) => { const u = (x - L0) / PX - .5, v = (z - L0) / PX - .5, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j; return (at(FO, i, j) * (1 - s) + at(FO, i + 1, j) * s) * (1 - t) + (at(FO, i, j + 1) * (1 - s) + at(FO, i + 1, j + 1) * s) * t; };
const ridge = (x, z) => 1 - Math.abs(noise(x, z) * 2 - 1);
export const crag = (x, z) => { const y = rough(x, z) + H0; if (y < 600) return 0; const a = rough(x - 90, z) - rough(x + 90, z), b = rough(x, z - 90) - rough(x, z + 90), w = sm(.2, .62, Math.hypot(a, b) / 180) * sm(600, 1700, y); return w && w * (62 * (ridge(x * .0036 + z * .0012, z * .0036 - x * .0012) - .62) + 22 * (ridge(x * .0105 + 7, z * .0105) - .6)); }; // rocks that the survey is too coarse for
const hills = (x, z) => { const h = relief(x, z); if (h < .05 - H0) return -H0; return h + crag(x, z) + 3.2 * (noise(x * .012 + 2, z * .012) - .5) + 9 * (noise(x * .004, z * .004 + 5) - .5) * sm(150, 900, h + H0 - 150); };
const GR = 200, segs = [new Map(), new Map()], put = (M, s, m) => { const x0 = Math.floor((Math.min(s[0], s[3]) - m) / GR), x1 = Math.floor((Math.max(s[0], s[3]) + m) / GR), z0 = Math.floor((Math.min(s[1], s[4]) - m) / GR), z1 = Math.floor((Math.max(s[1], s[4]) + m) / GR); for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) { const k = a * 2000 + b; M.has(k) ? M.get(k).push(s) : M.set(k, [s]); } };
const hit = [0, 0, 0]; function nearSeg(M, x, z) { const L = M.get(Math.floor(x / GR) * 2000 + Math.floor(z / GR)); hit[0] = 999; if (!L) return hit; let d2 = 1e6; for (const s of L) { const X = s[3] - s[0], Z = s[4] - s[1], t = cl(((x - s[0]) * X + (z - s[1]) * Z) / (X * X + Z * Z || 1), 0, 1), a = x - s[0] - X * t, b = z - s[1] - Z * t, q = a * a + b * b; if (q < d2) { d2 = q; hit[1] = s[2] + (s[5] - s[2]) * t; hit[2] = s[6]; } } hit[0] = Math.sqrt(d2); return hit; }
export const lineD = (x, z) => nearSeg(segs[0], x, z)[0];
export const waterD = (x, z) => { const q = nearSeg(segs[1], x, z); return q[0] - q[2] / 2; };
function profile(P, down) { // points every 50 m with heights of their own, much smoother than the hills
  const L = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 50)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const t = k / n; L.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * t]); } }
  for (let q = 0; q < 2; q++) { const C = L.map(p => [p[0], p[1]]); for (let i = 1; i < L.length - 1; i++) { const w = Math.min(2, i, L.length - 1 - i); let x = 0, z = 0; for (let k = -w; k <= w; k++) { x += C[i + k][0]; z += C[i + k][1]; } L[i][0] = x / (2 * w + 1); L[i][1] = z / (2 * w + 1); } }
  let Y = L.map(p => rough(p[0], p[1])); const n = L.length; for (let q = 0; q < 3; q++) { const S = [0]; for (const y of Y) S.push(S[S.length - 1] + y); Y = Y.map((y, i) => { const w = Math.min(4, i, n - 1 - i); return (S[i + w + 1] - S[i - w]) / (2 * w + 1); }); } if (down) for (let i = 1; i < n; i++) Y[i] = Math.min(Y[i], Y[i - 1]); L.forEach((p, i) => { p[2] = Y[i]; }); return L;
}
if (wanted) {
  const [im, d] = await Promise.all([fetch('m/alps.webp').then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })), fetch('m/alps.json').then(r => r.json())]); D = d; N = d.n; H0 = d.h0; PX = d.s / d.n; HT = new Float32Array(N * N); FO = new Uint8Array(N * N);
  { const S = 512, c = document.createElement('canvas'); c.width = N; c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), up = new Int32Array(N + 1); for (let y = 0; y < N; y += S) { g.globalCompositeOperation = 'copy'; g.drawImage(im, 0, -y); const q = g.getImageData(0, 0, N, S).data; for (let j = 0; j < S; j++) { let l = 0, ul = 0; for (let i = 0; i < N; i++) { const k = (j * N + i) * 4, z = q[k + 1] << 8 | q[k], e = z & 1 ? -(z + 1) / 2 : z / 2, u = up[i + 1], v = e + l + u - ul; ul = u; l = v; up[i + 1] = v; const o = (y + j) * N + i; HT[o] = v / 2; FO[o] = q[k + 2] === 255 ? 0 : q[k + 2]; } } } im.close?.(); }
  d.roads = [...d.roads, ...ROADS.filter(r => 0)].map(r => profile(r)); d.riv = d.riv.map(r => profile(r, 1)); const add = (M, L, w, m) => { for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; put(M, [a[0], a[1], a[2], b[0], b[1], b[2], w || (a[3] + b[3]) / 2], m); } };
  for (const r of d.roads) add(segs[0], r, 7, 100); for (const r of d.riv) add(segs[1], r, 0, 100);
  for (const [name, x, z] of d.towns) TOWNS.push({ x, z, a: 'town', r: 236, name }); for (const [n, x, z] of d.air) AIR.push({ x, z, a: 'air', r: 640, name: 'Аэродром ' + n });
  FARMS.push(...TOWNS, ...AIR); d.vil.forEach(([x, z, f, name], i) => FARMS.push({ x, z, a: f ? i & 1 ? 'x' : 'z' : 'f', r: 80, name }));
  // the points of the great war: the airbase in the middle, every town and every airfield; the two armies start from the towns in the opposite corners
  ZONES.push({ x: 0, z: 0, name: 'Авиабаза', a: 'core', links: [] }); for (const p of [...TOWNS, ...AIR]) ZONES.push({ x: p.x, z: p.z, name: p.name, a: p.a, links: [], own: p }); for (const R of [7200, 5600]) for (const p of FARMS) if (p.r === 80 && p.name && p.a !== 'f' && lineD(p.x, p.z) < 160 && ZONES.every(q => Math.hypot(q.x - p.x, q.z - p.z) > R && q.name !== p.name)) ZONES.push({ x: p.x, z: p.z, name: p.name, a: 'vil', links: [], own: p });
  for (const [t, sx, sz] of [[1, -1, 1], [2, 1, -1]]) { let b = 1; for (let i = 1; i <= TOWNS.length; i++) if (ZONES[i].x * sx + ZONES[i].z * sz > ZONES[b].x * sx + ZONES[b].z * sz) b = i; HQ[t] = b; const Z = ZONES[b], y0 = rough(Z.x, Z.z); let bd = 1e9; for (const [ux, uz, q] of [[-1, 0, 0], [1, 0, 2], [0, -1, 1], [0, 1, 3]]) { const x = Z.x + ux * 385, z = Z.z + uz * 385; let c = nearSeg(segs[1], x, z)[0] < 130 ? 90 : 0; for (const [a, b] of [[0, 0], [80, 0], [-80, 0], [0, 80], [0, -80]]) c += Math.abs(rough(x + a, z + b) - y0); if (c < bd) { bd = c; Z.camp = { x, z, ux: -ux, uz: -uz, q }; } } FARMS.push({ x: Z.camp.x, z: Z.camp.z, a: 'camp', r: 122, y: cl(rough(Z.camp.x, Z.camp.z), y0 - 14, y0 + 14) }); }
  for (const p of FARMS) p.y ??= p.a === 'air' ? (rough(p.x - 500, p.z) + rough(p.x, p.z) + rough(p.x + 500, p.z)) / 3 : p.a === 'town' ? (rough(p.x, p.z) * 2 + rough(p.x - 120, p.z) + rough(p.x + 120, p.z) + rough(p.x, p.z - 120) + rough(p.x, p.z + 120)) / 6 : rough(p.x, p.z);
}
const farmCell = new Map(); FARMS.forEach(p => { const n = Math.ceil((p.r + 130) / 200); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const k = (Math.floor(p.x / 200) + a) * 2000 + Math.floor(p.z / 200) + b; farmCell.has(k) ? farmCell.get(k).push(p) : farmCell.set(k, [p]); } });
const NONE = [], farmsAt = (x, z) => farmCell.get(Math.floor(x / 200) * 2000 + Math.floor(z / 200)) || NONE, farmD = (p, x, z) => p.a === 'air' ? Math.hypot(Math.max(0, Math.abs(x - p.x) - 620), Math.max(0, Math.abs(z - p.z + 45) - 90)) : Math.hypot(x - p.x, z - p.z) - p.r; // how far from the levelled ground
const NOWHERE = { x: 9e5, z: 9e5 }; export const nearAir = (x, z) => AIR.reduce((m, a) => Math.hypot(a.x - x, a.z - z) < Math.hypot(m.x - x, m.z - z) ? a : m, NOWHERE), nearTown = (x, z) => TOWNS.reduce((m, a) => Math.hypot(a.x - x, a.z - z) < Math.hypot(m.x - x, m.z - z) ? a : m, NOWHERE);
function open(x, z) {
  const e = Math.max(Math.abs(x), Math.abs(z)); if (e < 505) return 0; let h = hills(x, z); { const q = nearSeg(segs[1], x, z); if (q[0] < 100) h = q[1] - .8 + (h - q[1] + .8) * sm(q[2] / 2 + 8, q[2] / 2 + 75, q[0]); }
  for (const p of farmsAt(x, z)) { const d = farmD(p, x, z); if (d < 120) h = p.y + (h - p.y) * sm(0, 120, d); }
  { const q = nearSeg(segs[0], x, z); if (q[0] < 90) { let y = q[1]; for (const p of farmsAt(x, z)) { const d = farmD(p, x, z); if (d < 120) y = p.y + (y - p.y) * sm(0, 120, d); } h = y + (h - y) * sm(16, 90, q[0]); } }
  return h * sm(520, 1000, e);
}
const lat = new Map(); let latK = -1, latC = null; // squares of 64 by 64 corners
export function corner(i, j) { if (i < 0 || j < 0 || i >= LN || j >= LN) return open(L0 + i * LS, L0 + j * LS); const c = (i >> 6) * 256 + (j >> 6); if (c !== latK) { latK = c; latC = lat.get(c); if (!latC) { if (lat.size > 1400) lat.clear(); lat.set(c, latC = new Float32Array(4096).fill(NaN)); } } const k = (i & 63) + (j & 63) * 64, v = latC[k]; return v === v ? v : latC[k] = open(L0 + i * LS, L0 + j * LS); }
const core = (x, z) => { let h = 8 * (noise(x * .009 + 4, z * .009 + 9) - .45) + 1.5 * (noise(x * .04, z * .04 + 7) - .5); for (const p of PADS) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 40) h *= sm(p.r, p.r + 40, d); } for (const [cx, cz, w, d] of [[0, RUN.z, RUN.l + 8, RUN.w + 8], [0, 0, 175, 45], [205, -104, 80, 42]]) { const a = Math.hypot(Math.max(0, Math.abs(x - cx) - w), Math.max(0, Math.abs(z - cz) - d)); if (a < 50) h *= sm(6, 50, a); } return h * (1 - sm(450, 500, Math.max(Math.abs(x), Math.abs(z)))); };
const GN = 261, G0 = -520, grid = new Float32Array(GN * GN); if (wanted) for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) grid[i + j * GN] = core(G0 + i * 4, G0 + j * 4);
export function height(x, z) {
  if (Math.abs(x) > 500 || Math.abs(z) > 500) { const u = (x - L0) / LS, v = (z - L0) / LS, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; if (a + b < 1) { const h = corner(i, j); return h + a * (corner(i + 1, j) - h) + b * (corner(i, j + 1) - h); } const h = corner(i + 1, j + 1); return h + (1 - a) * (corner(i, j + 1) - h) + (1 - b) * (corner(i + 1, j) - h); }
  const u = (x - G0) / 4, v = (z - G0) / 4, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = i + j * GN; let h = (grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + GN] * (1 - a) + grid[k + GN + 1] * a) * b;
  const t = trenchD(x, z); if (t < 2.6) h += (-1.62 * (1 - sm(1, 1.3, t)) + .3 * sm(1.15, 1.4, t) * (1 - sm(1.8, 2.6, t))) * sm(3.4, 7, roadD(x, z));
  const c = craters.get(Math.floor(x / 16) * 1000 + Math.floor(z / 16)); if (c) for (const [p, q, r] of c) { const d = Math.hypot(x - p, z - q) / r; if (d < 1.5) h += r * (-.34 * (1 - sm(0, 1, d)) + .09 * sm(.75, 1.02, d) * (1 - sm(1.02, 1.5, d))); }
  return h;
}
/* ---------- what grows and lies on the ground ---------- */
export const fieldKind = (x, z) => { let h = (Math.imul(Math.floor(x / FX) + 1000, 73856093) ^ Math.imul(Math.floor(z / FZ) + 1000, 19349663)) >>> 0; h = (h ^ h >>> 13) >>> 0; return (h >>> 3) % 4; }; // 0 ripe wheat, 1 mown meadow, 2 green corn, 3 clover
export const tilt = (x, z) => { const i = Math.round((x - L0) / LS), j = Math.round((z - L0) / LS); return Math.hypot(corner(i + 1, j) - corner(i - 1, j), corner(i, j + 1) - corner(i, j - 1)) / (2 * LS); };
export const plain = (x, z) => tilt(x, z) < .1 && height(x, z) + H0 < 750;
export const woods = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 520 && wood(x, z) > 100 && lineD(x, z) > 16 ? 1 : 0;
export function trees(i, j, T) { // what grows on one square of T metres: [kind, x, z, size, turn]
  const x0 = i * T, z0 = j * T, L = [], cx = x0 + T / 2, cz = z0 + T / 2; if (Math.max(Math.abs(cx), Math.abs(cz)) < 520) return L; const alt = rough(cx, cz) + H0, fir = sm(500, 1300, alt), ok = (x, z) => lineD(x, z) > 15 && waterD(x, z) > 12 && !farmsAt(x, z).some(f => farmD(f, x, z) < -6 && (f.a !== 'town' || f.r)), put = (x, z, a, b) => { if (ok(x, z)) L.push([a < fir ? 'fir' : (a = (a - fir) / (1 - fir + .001)) < .5 ? 'bare' : a < .72 ? 'wide' : a < .88 ? 'oak' : 'bush', x, z, (.75 + b * .6) * (1 - .3 * sm(1500, 2100, alt)), a * 60 + b * 9]); };
  if (alt < .6) return L; if (wood(cx, cz) > 100) { for (let n = 0; n < 15; n++) put(x0 + h2(i * 13 + n, j * 7 + 1) * T, z0 + h2(i * 5 + 3, j * 17 + n) * T, h2(n + i, j * 3 + n * 5), h2(n, i + j)); return L; }
  if (alt < 750) { const gx = Math.round(cx / FX) * FX, gz = Math.round(cz / FZ) * FZ; // rows of trees stand on the borders of some fields
    if (gx >= x0 && gx < x0 + T && h2(gx / FX, 77) < .5 && noise(gx * .01, z0 * .006) > .42) for (let n = 0; n < 9; n++) put(gx + (h2(i + n, j * 3) - .5) * 4, z0 + (n + h2(n, i * 7 + j) * .6) * T / 9, .2 * (1 - fir) + fir + .15, h2(n * 7, i + j));
    if (gz >= z0 && gz < z0 + T && h2(gz / FZ, 33) < .5 && noise(x0 * .006, gz * .01) > .42) for (let n = 0; n < 9; n++) put(x0 + (n + h2(n, i * 7 + j) * .6) * T / 9, gz + (h2(i + n, j * 3) - .5) * 4, h2(n + i * 3, j * 5 + n), h2(n * 7, i + j)); }
  if (!L.length && alt < 2050 && h2(i * 3, j * 9) > .95) put(x0 + 20, z0 + 20, h2(j, i), .8); return L;
}
export function ground(x, z) {
  if (Math.abs(x) <= 500 && Math.abs(z) <= 500) { if (roadD(x, z) < 3.8 || hard(x, z)) return 'road'; if (trenchD(x, z) < 2.6) return 'dirt'; for (const p of FLAGS) if (Math.hypot(x - p.x, z - p.z) < (p.id === 'B' ? 14 : 30)) return 'dirt'; return 'grass'; }
  if (lineD(x, z) < 6) return 'road'; if (waterD(x, z) < 3) return 'water'; const a = farmsAt(x, z); for (const f of a) { const d = farmD(f, x, z); if (f.a === 'air' ? Math.abs(x - f.x) < 606 && Math.abs(z - f.z) < 25 : f.a === 'town' ? d < -20 : d < -45) return 'road'; }
  const h = height(x, z) + H0, t = tilt(x, z); if (h > 2350 || t > .75 || h < 1) return 'dirt'; if (wood(x, z) > 100) return 'wood'; if (t < .1 && h < 750 && Math.max(Math.abs(x), Math.abs(z)) > 640) { const k = fieldKind(x, z), u = x - Math.floor(x / FX) * FX, v = z - Math.floor(z / FZ) * FZ, e = Math.min(u, FX - u, v, FZ - v); if (e > 13 && k === 0) return 'wheat'; if (e > 13 && k === 1) return 'stubble'; } return 'grass';
}
// pieces of the roads and rivers near a place, for drawing: lists of points [x, z, height, width]
export function lines(which, x, z, R) { const O = []; for (const L of which ? D.riv : D.roads) { let c = null; for (const p of L) { if (Math.abs(p[0] - x) < R && Math.abs(p[1] - z) < R) (c ||= (O.push([]), O[O.length - 1])).push(p); else c = null; } } return O; }

/* ---------- ways along the roads from one point to the next ---------- */
let RG = null; function roadGraph() { // every fifty metres of road is a knot; ends of roads are tied to the roads they touch
  const X = [], Z = [], A = [], cell = new Map(), key = (x, z) => Math.floor(x / 200) * 2000 + Math.floor(z / 200), ends = []; for (const L of D.roads) { L.forEach((p, i) => { const k = X.length; X.push(p[0]); Z.push(p[1]); A.push([]); if (i) { A[k].push(k - 1); A[k - 1].push(k); } const c = key(p[0], p[1]); cell.has(c) ? cell.get(c).push(k) : cell.set(c, [k]); if (!i || i === L.length - 1) ends.push([k, L]); }); }
  const near = (x, z, R, no) => { let b = -1, bd = R; const r = Math.ceil(R / 200); for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) for (const k of cell.get((Math.floor(x / 200) + a) * 2000 + Math.floor(z / 200) + c) || []) { if (no && no(k)) continue; const d = Math.hypot(X[k] - x, Z[k] - z); if (d < bd) { bd = d; b = k; } } return b; };
  for (const [k] of ends) for (let n = 0; n < 3; n++) { const seen = new Set([k, ...A[k]]); for (let g = 0; g < 6; g++) for (const q of [...seen]) for (const e of A[q]) seen.add(e); const o = near(X[k], Z[k], 260, q => seen.has(q)); if (o < 0) break; A[k].push(o); A[o].push(k); }
  return RG = { X, Z, A, near };
}
export function warLinks() { // which points are neighbours by road, and how far they are: every knot of road belongs to the nearest point
  const { X, Z, A, near } = RG || roadGraph(), n = X.length, D0 = new Float64Array(n).fill(1e12), W = new Int32Array(n).fill(-1), B = [], push = (k, d) => { (B[Math.floor(d / 50)] ||= []).push(k); }; ZONES.forEach((q, i) => { const k = near(q.x, q.z, 9000); if (k < 0) return; const d = Math.hypot(X[k] - q.x, Z[k] - q.z); q.k = k; if (d < D0[k]) { D0[k] = d; W[k] = i; push(k, d); } });
  for (let b = 0; b < B.length; b++) for (let q = 0; B[b] && q < B[b].length; q++) { const k = B[b][q]; if (Math.floor(D0[k] / 50) < b) continue; for (const m of A[k]) { const d = D0[k] + Math.hypot(X[m] - X[k], Z[m] - Z[k]); if (d < D0[m] - 1e-6) { D0[m] = d; W[m] = W[k]; push(m, d); } } }
  const L = new Map(), put2 = (i, j, d) => { if (i === j || i < 0 || j < 0) return; const k = Math.min(i, j) * 1000 + Math.max(i, j); if (d < (L.get(k) ?? 1e12)) L.set(k, d); }; for (let k = 0; k < n; k++) for (const m of A[k]) if (W[k] !== W[m]) put2(W[k], W[m], D0[k] + D0[m] + Math.hypot(X[m] - X[k], Z[m] - Z[k]));
  ZONES.forEach((q, i) => { if (q.k !== undefined && W[q.k] !== i) put2(i, W[q.k], D0[q.k] + Math.hypot(X[q.k] - q.x, Z[q.k] - q.z)); }); for (const [k, d] of L) { const i = Math.floor(k / 1000), j = k % 1000; ZONES[i].links.push(j); ZONES[j].links.push(i); (ZONES[i].len ||= {})[j] = d; (ZONES[j].len ||= {})[i] = d; }
  for (;;) { // every point has to be reachable
    const seen = new Set([HQ[1]]), Q = [HQ[1]]; while (Q.length) for (const j of ZONES[Q.pop()].links) if (!seen.has(j)) { seen.add(j); Q.push(j); } if (seen.size === ZONES.length) break; let b = null, bd = 1e12; ZONES.forEach((q, i) => { if (!seen.has(i)) for (const j of seen) { const d = Math.hypot(q.x - ZONES[j].x, q.z - ZONES[j].z); if (d < bd) { bd = d; b = [i, j]; } } }); const [i, j] = b; ZONES[i].links.push(j); ZONES[j].links.push(i); (ZONES[i].len ||= {})[j] = bd; (ZONES[j].len ||= {})[i] = bd; }
}
const LP = new Map(); export function linkPath(i, j) { // points of the way from zone i to zone j
  const K = i < j ? i * 1000 + j : j * 1000 + i; let P = LP.get(K); if (!P) {
    const { X, Z, A, near } = RG || roadGraph(), a = ZONES[Math.min(i, j)], b = ZONES[Math.max(i, j)], s = a.k ?? near(a.x, a.z, 9000), e = b.k ?? near(b.x, b.z, 9000); P = [[a.x, a.z]]; if (s >= 0 && e >= 0) { const G = new Map([[s, 0]]), F = new Map(), H = [[Math.hypot(X[s] - X[e], Z[s] - Z[e]), s]], done = new Set(); let ok = false; const push = v => { H.push(v); let c = H.length - 1; while (c) { const p = (c - 1) >> 1; if (H[p][0] <= H[c][0]) break; [H[p], H[c]] = [H[c], H[p]]; c = p; } }, pop = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let c = 0; for (;;) { let m = c; for (const q of [2 * c + 1, 2 * c + 2]) if (q < H.length && H[q][0] < H[m][0]) m = q; if (m === c) break; [H[m], H[c]] = [H[c], H[m]]; c = m; } } return t; };
      while (H.length) { const k = pop()[1]; if (k === e) { ok = true; break; } if (done.has(k)) continue; done.add(k); if (done.size > 60000) break; for (const n of A[k]) { const g = G.get(k) + Math.hypot(X[n] - X[k], Z[n] - Z[k]); if (g < (G.get(n) ?? 1e12)) { G.set(n, g); F.set(n, k); push([g + Math.hypot(X[n] - X[e], Z[n] - Z[e]), n]); } } } if (ok) { const R = []; for (let k = e; k !== undefined; k = F.get(k)) R.push([X[k], Z[k]]); P.push(...R.reverse()); } } P.push([b.x, b.z]); LP.set(K, P); }
  return i < j ? P : [...P].reverse();
}
if (wanted) warLinks();
