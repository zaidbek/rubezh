// Pure data and terrain for the 120 km "Фронт" map: a town with a metro station in the middle of an autumn steppe. The place is invented.
export const HALF = 500, WORLD = 60000, START = [0, -48], CEN = [1, 1];
export const FLAGS = [
  { id: 'A', name: 'Посадка', x: -245, z: -120 }, { id: 'B', name: 'Село', x: -205, z: 135 }, { id: 'C', name: 'Метро', x: 1, z: 1 },
  { id: 'D', name: 'Завод', x: 190, z: -150 }, { id: 'E', name: 'Элеватор', x: 250, z: 140 }];
export const BASE = { 1: { x: -450, z: 0 }, 2: { x: 450, z: 0 } };
export const TOWERS = [[-372, 96, 0], [372, -96, 1]];
export const ROADS = [
  [[-500, 0], [-390, 0], [-290, -34], [-170, -50], [0, -48], [150, -56], [280, -30], [390, 0], [500, 0]],
  [[-170, -50], [-186, 40], [-176, 110], [-205, 190], [-120, 320], [0, 430], [0, 500]], [[0, -48], [-8, -200], [0, -360], [0, -500]],
  [[150, -56], [182, 40], [226, 110], [230, 190], [130, 330], [0, 430]], [[-186, 40], [-80, 60], [80, 60], [182, 40]], [[150, -56], [168, -120], [172, -200]], [[-170, -50], [-215, -92], [-300, -150]]];
export const RIVER = [];
export const TRENCH = [
  [[-104, -196], [-95, -182], [-106, -166], [-96, -150], [-107, -134], [-97, -118], [-106, -102], [-96, -88], [-104, -74]], [[-100, -24], [-108, -12], [-98, 2], [-108, 16], [-99, 30], [-106, 42]], [[-104, 78], [-95, 94], [-107, 110], [-97, 126], [-106, 142], [-96, 158], [-104, 176]],
  [[106, -190], [97, -176], [108, -160], [98, -144], [109, -128], [99, -112], [107, -98], [98, -84]], [[102, -26], [110, -12], [100, 2], [110, 16], [101, 30], [108, 40]], [[106, 80], [97, 96], [109, 112], [99, 128], [108, 144], [98, 160], [106, 178]],
  [[-106, -166], [-120, -172], [-134, -164], [-148, -174]], [[-107, 110], [-120, 104], [-132, 112]], [[108, -160], [122, -168], [136, -160]], [[109, 112], [122, 118], [136, 108], [150, 116]],
  [[-286, -138], [-272, -128], [-258, -139], [-243, -129], [-228, -140], [-214, -130], [-202, -138]], [[-243, -129], [-248, -114], [-238, -102]]];
export const PATCHES = [...TRENCH.map(t => [Math.min(...t.map(p => p[0])) - 4, Math.min(...t.map(p => p[1])) - 4, Math.max(...t.map(p => p[0])) + 4, Math.max(...t.map(p => p[1])) + 4]), [-54, -6, -30, 8], [32, -6, 56, 8], [-172, -12, -146, 1], [146, 1, 172, 14]];
const cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const h2 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; }

/* ---------- under the ground: rooms with a floor and a ceiling, and open ramps that lead down to them ---------- */
export const ROOMS = [
  { n: 'plat', x0: -33, z0: -3, x1: 35, z1: 5, f: -7, c: -1.2 }, { n: 'pit', x0: -33, z0: -8, x1: 35, z1: -3, f: -8, c: -1.2 }, { n: 'pit', x0: -33, z0: 5, x1: 35, z1: 10, f: -8, c: -1.2 },
  { n: 'tun', x0: -150, z0: -7.7, x1: -33, z1: -3.3, f: -8, c: -3.2 }, { n: 'tun', x0: 35, z0: 5.3, x1: 150, z1: 9.7, f: -8, c: -3.2 }, { n: 'dead', x0: 35, z0: -7.7, x1: 88, z1: -3.3, f: -8, c: -3.2 }, { n: 'dead', x0: -86, z0: 5.3, x1: -33, z1: 9.7, f: -8, c: -3.2 },
  { n: 'cor', x0: -101.2, z0: -14, x1: -98.6, z1: -7.7, f: -8, c: -5.3 }, { n: 'bunk', x0: -108, z0: -25, x1: -92, z1: -14, f: -8, c: -4.7 }, { n: 'cor', x0: 98.6, z0: 9.7, x1: 101.2, z1: 16, f: -8, c: -5.3 }, { n: 'store', x0: 92, z0: 16, x1: 108, z1: 27, f: -8, c: -4.7 }];
export const RAMPS = [ // low = the end that meets the room
  { x0: -49, z0: -1.5, x1: -33, z1: 3.5, low: 1, y: -7, c: -1.2 }, { x0: 35, z0: -1.5, x1: 51, z1: 3.5, low: 0, y: -7, c: -1.2 }, { x0: -168, z0: -7.7, x1: -150, z1: -3.3, low: 1, y: -8, c: -3.2 }, { x0: 150, z0: 5.3, x1: 168, z1: 9.7, low: 0, y: -8, c: -3.2 }];
export const under = (x, z) => { if (x < -150.5 || x > 150.5 || z < -25.5 || z > 27.5) return null; for (const r of ROOMS) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r.f; return null; };
const ramp = (x, z) => { if (Math.abs(x) < 32 || Math.abs(x) > 169 || z < -8 || z > 10) return null; for (const r of RAMPS) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) { const t = (x - r.x0) / (r.x1 - r.x0); return r.y * (r.low ? t : 1 - t); } return null; };
export const hole = (x, z) => { if (Math.abs(x) < 31 || Math.abs(x) > 170 || z < -10 || z > 12) return false; for (const r of RAMPS) if (x > r.x0 - (r.low ? -.2 : .2) && x < r.x1 + (r.low ? .2 : -.2) && z > r.z0 - .3 && z < r.z1 + .3) return true; return false; };
const inHall = (x, z, m) => x > -33 - m && x < 35 + m && z > -8 - m && z < 10 + m;
export const floorAt = (x, z) => x >= -33 && x <= 35 && z >= -3 && z <= 5 ? -7 : height(x, z); // the level on which the soldiers of the computer walk
export const seam = (x, z) => inHall(x, z, 1.8) && !(z > -2.6 && z < 4.6 && x > -32.6 && x < 34.6) && !(z > -1.2 && z < 3.2); // no way for them here
export const PADS = [...FLAGS.map(f => ({ x: f.x, z: f.z, r: f.id === 'C' ? 62 : 44 })), { ...BASE[1], r: 42 }, { ...BASE[2], r: 42 }, ...TOWERS.map(t => ({ x: t[0], z: t[1], r: 7 }))];

const segd = (x, z, a, b) => { const X = b[0] - a[0], Z = b[1] - a[1], t = cl(((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z), 0, 1); return Math.hypot(x - a[0] - X * t, z - a[1] - Z * t); };
export function roadD(x, z) {
  const X = Math.abs(x), Z = Math.abs(z); if (X > 540 || Z > 540) return lineD(x, z); let d = 1e9; for (const r of ROADS) for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i]; if (Math.min(a[0], b[0]) - 40 < x && Math.max(a[0], b[0]) + 40 > x && Math.min(a[1], b[1]) - 40 < z && Math.max(a[1], b[1]) + 40 > z) d = Math.min(d, segd(x, z, a, b)); } return d; }
export const riverD = () => 200;
export const inPatch = (x, z) => { for (const p of PATCHES) if (x > p[0] && x < p[2] && z > p[1] && z < p[3]) return true; return false; };
export const trenchD = (x, z) => { if (!inPatch(x, z)) return 50; let d = 50; for (const t of TRENCH) for (let i = 1; i < t.length; i++) { const a = t[i - 1], b = t[i]; if (Math.min(a[0], b[0]) - 4 < x && Math.max(a[0], b[0]) + 4 > x && Math.min(a[1], b[1]) - 4 < z && Math.max(a[1], b[1]) + 4 > z) d = Math.min(d, segd(x, z, a, b)); } return d; };
export const fine = (x0, z0, s) => PATCHES.some(p => p[0] < x0 + s && p[2] > x0 && p[1] < z0 + s && p[3] > z0);
export const CR = []; let sd = 23; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, craters = new Map();
for (let i = 0; i < 230; i++) { const big = i % 9 === 0, x = rn() * 620 - 310, z = rn() * 460 - 230, r = big ? 4 + rn() * 2.6 : 1.3 + rn() * 2.2; if (roadD(x, z) < r + 3.6 || trenchD(x, z) < r + 1.6 || Math.abs(x) < 175 && z > -34 && z < 36 && (Math.abs(x) < 60 || z > -16 && z < 18) || FLAGS.some(f => Math.hypot(x - f.x, z - f.z) < 15)) continue; CR.push([x, z, r]); for (let a = Math.floor((x - r * 1.5) / 16); a <= Math.floor((x + r * 1.5) / 16); a++) for (let b = Math.floor((z - r * 1.5) / 16); b <= Math.floor((z + r * 1.5) / 16); b++) { const k = a * 1000 + b; craters.has(k) ? craters.get(k).push([x, z, r]) : craters.set(k, [[x, z, r]]); } }

/* ---------- the open country: 120 by 120 km on a grid of 20 m triangles, worked out in squares only where somebody is ---------- */
export const LS = 20, LN = 6061, L0 = -60600, RS = 20000; // RS = main roads lie every 20 km, five each way
const line = v => { const k = Math.round(v / RS); return (k < -2 ? -2 : k > 2 ? 2 : k) * RS; };
export function lineD(x, z) { return Math.min(Math.abs(x - line(x)), Math.abs(z - line(z))); }
const NAMES = ['Заречный', 'Светлогорье', 'Каменный Брод', 'Дальний', 'Вишнёвка', 'Степной', 'Новый Мост', 'Ясная Поляна', 'Рудник', 'Озёрное', 'Белый Яр', 'Полевой', 'Красный Лог', 'Песчаное', 'Старый Хутор', 'Высокое', 'Тихая Балка', 'Кленовый', 'Ветровка', 'Соляной', 'Кирпичный', 'Глубокое', 'Ольховка', 'Рассвет'];
export const TOWNS = [], AIR = [[10000, 0], [-10000, 0], [30000, 20000], [-30000, -20000], [30000, -40000], [-30000, 40000], [50000, 0], [-50000, 0]].map(([x, z], i) => ({ x, z: z + 300, ly: z, a: 'air', r: 640, name: 'Аэродром ' + (i + 1) }));
for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i || j) TOWNS.push({ x: i * RS, z: j * RS, a: 'town', r: 236, name: NAMES[TOWNS.length] });
const FA = [...TOWNS, ...AIR], busy = (x, z, m) => TOWNS.some(t => Math.hypot(x - t.x, z - t.z) < 900 + m) || AIR.some(t => Math.hypot(x - t.x, z - t.z) < 900 + m);
for (const a of ['x', 'z']) for (let l = -2; l <= 2; l++) for (const s of [1, -1]) for (let d = 1250, k = 0; d < 57500; d += 1700 + h2(k + l * 9, a === 'x' ? 3 : 7) * 1500, k++) { const o = l * RS + (k & 1 ? 92 : -92) * (h2(k + 5, s + 9 + l) < .5 ? 1 : -1), f = a === 'x' ? { x: d * s, z: o, a, l: l * RS, r: 80 } : { x: o, z: d * s, a, l: l * RS, r: 80 }; if (!busy(f.x, f.z, 0)) FA.push(f); }
for (let i = -28; i <= 28; i++) for (let j = -28; j <= 28; j++) if (i && j && h2(i * 3 + 40, j * 5 + 17) < .2) { const f = { x: i * 2000 + (h2(i, j + 50) - .5) * 900, z: j * 2000 + (h2(j, i + 80) - .5) * 900, a: 'f', r: 85 }; if (lineD(f.x, f.z) > 320 && Math.abs(f.x - 330) > 120 && !busy(f.x, f.z, 0)) FA.push(f); }
export const FARMS = FA;
const farmCell = new Map(); FA.forEach(p => { const n = Math.ceil((p.r + 90) / 200); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const k = (Math.floor(p.x / 200) + a) * 1000 + Math.floor(p.z / 200) + b; farmCell.has(k) ? farmCell.get(k).push(p) : farmCell.set(k, [p]); } });
const NONE = [], farmsAt = (x, z) => farmCell.get(Math.floor(x / 200) * 1000 + Math.floor(z / 200)) || NONE;
export const nearAir = (x, z) => AIR.reduce((m, a) => Math.hypot(a.x - x, a.z - z) < Math.hypot(m.x - x, m.z - z) ? a : m);
const hills = (x, z) => 62 * (noise(x * .0006 + 3, z * .0006 + 8) - .42) + 20 * (noise(x * .0027, z * .0027 + 5) - .5) + 3.4 * (noise(x * .012 + 2, z * .012) - .5);
for (const p of FA) p.y = p.a === 'x' ? hills(p.x, p.l) : p.a === 'z' ? hills(p.l, p.z) : p.a === 'air' ? hills(p.x, p.ly) : hills(p.x, p.z);
function open(x, z) {
  const e = Math.max(Math.abs(x), Math.abs(z)), lx = line(x), lz = line(z), dx = Math.abs(x - lx), dz = Math.abs(z - lz), q = Math.min(dx, dz); let h = hills(x, z); if (q < 110) { const w = sm(18, 110, q); h = h * w + (dx < dz ? hills(lx, z) : hills(x, lz)) * (1 - w); }
  for (const p of farmsAt(x, z)) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 90) h = p.y + (h - p.y) * sm(p.r, p.r + 90, d); }
  return h * sm(520, 1000, e) + sm(58800, 60200, e) * 120;
}
const lat = new Map(); let latK = -1, latC = null; // squares of 64 by 64 corners
export function corner(i, j) { if (i < 0 || j < 0 || i >= LN || j >= LN) return open(L0 + i * LS, L0 + j * LS); const c = (i >> 6) * 128 + (j >> 6); if (c !== latK) { latK = c; latC = lat.get(c); if (!latC) { if (lat.size > 1400) lat.clear(); lat.set(c, latC = new Float32Array(4096).fill(NaN)); } } const k = (i & 63) + (j & 63) * 64, v = latC[k]; return v === v ? v : latC[k] = open(L0 + i * LS, L0 + j * LS); }
const core = (x, z) => { let h = 7 * (noise(x * .009 + 9, z * .009 + 4) - .45) + 1.5 * (noise(x * .04, z * .04 + 7) - .5); for (const p of PADS) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 40) h *= sm(p.r, p.r + 40, d); } const a = Math.hypot(Math.max(0, Math.abs(x) - 175), z - 1); if (a < 70) h *= sm(30, 70, a); return h * (1 - sm(450, 500, Math.max(Math.abs(x), Math.abs(z)))); };
const GN = 261, G0 = -520, grid = new Float32Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) grid[i + j * GN] = core(G0 + i * 4, G0 + j * 4);
export function height(x, z) {
  if (Math.abs(x) > 500 || Math.abs(z) > 500) { const u = (x - L0) / LS, v = (z - L0) / LS, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; if (a + b < 1) { const h = corner(i, j); return h + a * (corner(i + 1, j) - h) + b * (corner(i, j + 1) - h); } const h = corner(i + 1, j + 1); return h + (1 - a) * (corner(i, j + 1) - h) + (1 - b) * (corner(i + 1, j) - h); }
  const q = ramp(x, z); if (q !== null) return q; const u = (x - G0) / 4, v = (z - G0) / 4, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = i + j * GN; let h = (grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + GN] * (1 - a) + grid[k + GN + 1] * a) * b;
  const t = trenchD(x, z); if (t < 2.6) h += (-1.62 * (1 - sm(1, 1.3, t)) + .3 * sm(1.15, 1.4, t) * (1 - sm(1.8, 2.6, t))) * sm(3.4, 7, roadD(x, z));
  const c = craters.get(Math.floor(x / 16) * 1000 + Math.floor(z / 16)); if (c) for (const [p, q, r] of c) { const d = Math.hypot(x - p, z - q) / r; if (d < 1.5) h += r * (-.34 * (1 - sm(0, 1, d)) + .09 * sm(.75, 1.02, d) * (1 - sm(1.02, 1.5, d))); }
  return h;
}
/* ---------- fields, tree belts between them, small woods ---------- */
export const FX = 640, FZ = 900, WIND = [0, 0]; // size of one field
export const fieldKind = (x, z) => { let h = (Math.imul(Math.floor(x / FX) + 1000, 73856093) ^ Math.imul(Math.floor(z / FZ) + 1000, 19349663)) >>> 0; h = (h ^ h >>> 13) >>> 0; return (h >>> 3) % 4; }; // 0 ploughed, 1 stubble, 2 winter wheat, 3 fallow
export const woods = (x, z) => { const e = Math.max(Math.abs(x), Math.abs(z)); if (e < 520 || lineD(x, z) < 16) return 0; return noise(x * .0021 + 20, z * .0021 + 9) > .77 ? 1 : 0; };
export function trees(i, j, T) { // what grows on one square of T metres: [kind, x, z, size, turn]
  const x0 = i * T, z0 = j * T, L = []; if (Math.max(Math.abs(x0 + T / 2), Math.abs(z0 + T / 2)) < 520) return L; const ok = (x, z) => lineD(x, z) > 15 && !farmsAt(x, z).some(f => Math.hypot(x - f.x, z - f.z) < f.r - 6), put = (x, z, a, b) => { if (ok(x, z)) L.push([a < .56 ? 'bare' : a < .72 ? 'wide' : a < .84 ? 'oak' : a < .95 ? 'bush' : 'fir', x, z, .7 + b * .55, a * 60]); };
  if (woods(x0 + T / 2, z0 + T / 2)) { for (let n = 0; n < 17; n++) put(x0 + h2(i * 13 + n, j * 7 + 1) * T, z0 + h2(i * 5 + 3, j * 17 + n) * T, h2(n + i, j * 3 + n * 5), h2(n, i + j)); return L; }
  const gx = Math.round((x0 + T / 2) / FX) * FX, gz = Math.round((z0 + T / 2) / FZ) * FZ; // belts stand on the borders of the fields
  if (gx >= x0 && gx < x0 + T && h2(gx / FX, 77) < .8 && noise(gx * .01, z0 * .008) > .27) for (let n = 0; n < 20; n++) put(gx - 5 + (n % 3) * 5 + h2(i + n, j * 3) * 2, z0 + (n + h2(n, i * 7 + j)) * T / 20, h2(n + i * 3, j * 5 + n), h2(n * 7, i + j));
  if (gz >= z0 && gz < z0 + T && h2(gz / FZ, 33) < .8 && noise(x0 * .008, gz * .01) > .27) for (let n = 0; n < 20; n++) put(x0 + (n + h2(n, i * 7 + j)) * T / 20, gz - 5 + (n % 3) * 5 + h2(i + n, j * 3) * 2, h2(n + i * 3, j * 5 + n), h2(n * 7, i + j));
  if (!L.length && h2(i * 3, j * 9) > .985) put(x0 + 20, z0 + 20, .1, .8); return L;
}
export function ground(x, z) { const r = roadD(x, z); if (r < 3.6) return 'road'; if (Math.abs(x) > 500 || Math.abs(z) > 500) { const a = AIR.find(a => Math.abs(x - a.x) < 600 && Math.abs(z - a.z) < 20); return a ? 'road' : 'dirt'; } return trenchD(x, z) < 2.6 ? 'dirt' : noise(x * .03, z * .03) > .5 ? 'grass' : 'dirt'; }
