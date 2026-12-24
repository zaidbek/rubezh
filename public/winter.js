// Pure data and terrain functions for the 10 km winter map: a city of 10 x 10 blocks in the middle of snowy country.
export const HALF = 500, WORLD = 5000, STEP = 80, EDGE = 400, START = [0, 200];
export const FLAGS = [
  { id: 'A', name: 'Западный двор', x: -200, z: -120 }, { id: 'B', name: 'Школьный двор', x: -120, z: 200 }, { id: 'C', name: 'Окопы', x: 0, z: 0 },
  { id: 'D', name: 'Рынок', x: 120, z: -200 }, { id: 'E', name: 'Восточный двор', x: 200, z: 120 }];
export const BASE = { 1: { x: -450, z: 0 }, 2: { x: 450, z: 0 } };
export const TOWERS = [[-360, 120, 0], [360, -120, 1]];
export const ROADS = [], RIVER = [], CR = [];
export const TRENCH = [
  [[-50, -70], [-40, -58], [-51, -45], [-39, -31], [-50, -17], [-40, -3], [-51, 11], [-39, 25], [-50, 39], [-40, 53], [-49, 68]], [[50, -68], [39, -53], [50, -39], [40, -25], [51, -11], [39, 3], [50, 17], [40, 31], [51, 45], [39, 58], [50, 70]],
  [[-40, -3], [-28, -12], [-16, -2], [-8, -13], [6, -8], [17, -16], [28, -5], [39, 3]], [[-39, 25], [-26, 34], [-12, 26], [2, 36], [16, 27], [28, 37], [40, 31]], [[-39, -31], [-24, -40], [-10, -32], [4, -43], [20, -34], [40, -25]], [[2, 36], [8, 22], [0, 10], [6, -8]], [[-10, -32], [-16, -18], [-16, -2]],
  // trenches in four yards
  [[-275, 122], [-262, 114], [-248, 124], [-234, 115], [-222, 122], [-208, 114]].map(([x, z]) => [x - 38, z]), [[-33, -4], [-20, 5], [-7, -5], [7, 4], [20, -5], [33, 3]].map(([x, z]) => [x - 40, z - 280]),
  [[-33, 4], [-20, -5], [-7, 5], [7, -4], [20, 5], [33, -3]].map(([x, z]) => [x + 40, z + 280]), [[-33, 4], [-20, -5], [-7, 5], [7, -4], [20, 5], [33, -3]].map(([x, z]) => [x + 280, z - 120])];
export const PATCHES = [[-76, -76, 76, 76], ...TRENCH.slice(7).map(t => [Math.min(...t.map(p => p[0])) - 4, Math.min(...t.map(p => p[1])) - 4, Math.max(...t.map(p => p[0])) + 4, Math.max(...t.map(p => p[1])) + 4])];
export const FARMS = [[1500, 90, 'x'], [2900, -95, 'x'], [-1400, -90, 'x'], [-3100, 95, 'x'], [90, 1300, 'z'], [-95, 2700, 'z'], [-90, -1600, 'z'], [95, -3300, 'z']].map(([x, z, a]) => ({ x, z, a, r: 75 }));
export const PADS = [...FLAGS.map(f => ({ x: f.x, z: f.z, r: f.id === 'C' ? 40 : 30 })), { ...BASE[1], r: 42 }, { ...BASE[2], r: 42 }, ...TOWERS.map(t => ({ x: t[0], z: t[1], r: 7 }))];
const cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const h2 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; }
// what stands on each block: c = part of the trench park, flag, tower, then a: two long houses, b: two panel houses, d: one house and a yard, p: park, g: garages, t: trench
export const BLOCKS = [];
for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
  const x = -360 + i * 80, z = -360 + j * 80, r = h2(i + 3, j + 11); let t = r < .26 ? 'a' : r < .5 ? 'b' : r < .74 ? 'd' : r < .87 ? 'p' : 'g'; const f = FLAGS.find(f => f.x === x && f.z === z);
  if (i > 3 && i < 6 && j > 3 && j < 6) t = 'c'; else if (f) t = 'flag'; else if (TOWERS.some(q => q[0] === x && q[1] === z)) t = 'tower'; else if (TRENCH.slice(7).some(q => Math.abs(q[2][0] - x) < 40 && Math.abs(q[2][1] - z) < 40)) t = 't';
  BLOCKS.push({ i, j, x, z, t, r: h2(i + 17, j + 5), f });
}
export function roadD(x, z) { // distance to the middle of the nearest street
  const X = Math.abs(x), Z = Math.abs(z); if (X > EDGE + 40 || Z > EDGE + 40) return Math.min(Z, X);
  let d = 1e9; const gx = cl(Math.round((x + EDGE) / STEP), 0, 10), gz = cl(Math.round((z + EDGE) / STEP), 0, 10);
  for (let k = gx - 1; k <= gx + 1; k++) if (k >= 0 && k <= 10) { const L = Math.abs(x + EDGE - k * STEP), o = Math.max(0, Z - EDGE); d = Math.min(d, k === 5 && Z < STEP ? Math.hypot(L, STEP - Z) : Math.hypot(L, k === 5 ? 0 : o)); }
  for (let k = gz - 1; k <= gz + 1; k++) if (k >= 0 && k <= 10) { const L = Math.abs(z + EDGE - k * STEP), o = Math.max(0, X - EDGE); d = Math.min(d, k === 5 && X < STEP ? Math.hypot(L, STEP - X) : Math.hypot(L, k === 5 ? 0 : o)); }
  return d;
}
export const riverD = () => 200;
const segd = (x, z, a, b) => { const X = b[0] - a[0], Z = b[1] - a[1], t = cl(((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z), 0, 1); return Math.hypot(x - a[0] - X * t, z - a[1] - Z * t); };
export const inPatch = (x, z) => { for (const p of PATCHES) if (x > p[0] && x < p[2] && z > p[1] && z < p[3]) return true; return false; };
export const trenchD = (x, z) => { if (!inPatch(x, z)) return 50; let d = 50; for (const t of TRENCH) for (let i = 1; i < t.length; i++) { const a = t[i - 1], b = t[i]; if (Math.min(a[0], b[0]) - 4 < x && Math.max(a[0], b[0]) + 4 > x && Math.min(a[1], b[1]) - 4 < z && Math.max(a[1], b[1]) + 4 > z) d = Math.min(d, segd(x, z, a, b)); } return d; };
export const fine = (x0, z0, s) => PATCHES.some(p => p[0] < x0 + s && p[2] > x0 && p[1] < z0 + s && p[3] > z0);
let sd = 11; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, craters = new Map();
for (let i = 0; i < 60; i++) { const mid = i < 34, x = mid ? rn() * 136 - 68 : rn() * 780 - 390, z = mid ? rn() * 136 - 68 : rn() * 780 - 390, r = 1.5 + rn() * (mid ? 2.6 : 1.4); if (Math.hypot(x, z) < 9 || roadD(x, z) < (mid ? 9 : 7 + r) || trenchD(x, z) < r + 1.6 || (!mid && !['p', 't'].includes(BLOCKS.find(b => Math.abs(b.x - x) <= 40 && Math.abs(b.z - z) <= 40)?.t))) continue; CR.push([x, z, r]); for (let a = Math.floor((x - r * 1.5) / 16); a <= Math.floor((x + r * 1.5) / 16); a++) for (let b = Math.floor((z - r * 1.5) / 16); b <= Math.floor((z + r * 1.5) / 16); b++) { const k = a * 1000 + b; craters.has(k) ? craters.get(k).push([x, z, r]) : craters.set(k, [[x, z, r]]); } }
// open country: a grid of 20 m triangles, worked out once per corner; the picture uses the same triangles
export const LS = 20; const LN = 521, L0 = -5200, lat = new Float32Array(LN * LN).fill(NaN);
const hills = (x, z) => 95 * (noise(x * .0011 + 3, z * .0011 + 8) - .38) + 34 * (noise(x * .0042, z * .0042 + 5) - .5) + 7 * (noise(x * .017 + 2, z * .017) - .5);
function open(x, z) {
  const X = Math.abs(x), Z = Math.abs(z), e = Math.max(X, Z); let h = hills(x, z); const q = Math.min(X, Z); if (q < 110) h = h * sm(18, 110, q) + (X < Z ? .8 * hills(0, z) : .8 * hills(x, 0)) * (1 - sm(18, 110, q));
  for (const p of FARMS) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 90) { const y = p.a === 'x' ? .8 * hills(p.x, 0) : .8 * hills(0, p.z); h = y + (h - y) * sm(p.r, p.r + 90, d) * 1; } }
  return h * sm(520, 900, e) + sm(4300, 5200, e) * 160;
}
export function corner(i, j) { const k = i + j * LN; if (i < 0 || j < 0 || i >= LN || j >= LN) return open(L0 + i * LS, L0 + j * LS); const v = lat[k]; return v === v ? v : lat[k] = open(L0 + i * LS, L0 + j * LS); }
export function height(x, z) {
  if (Math.abs(x) > 500 || Math.abs(z) > 500) { const u = (x - L0) / LS, v = (z - L0) / LS, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; if (a + b < 1) { const h = corner(i, j); return h + a * (corner(i + 1, j) - h) + b * (corner(i, j + 1) - h); } const h = corner(i + 1, j + 1); return h + (1 - a) * (corner(i, j + 1) - h) + (1 - b) * (corner(i + 1, j) - h); }
  let h = 0; const X = Math.abs(x), Z = Math.abs(z); if (X < 74 && Z < 74) h = 1.5 * (noise(x * .05 + 4, z * .05) - .45) * (1 - sm(56, 74, Math.max(X, Z))) * sm(6, 20, Math.hypot(x, z));
  const t = trenchD(x, z); if (t < 2.6) h += -1.62 * (1 - sm(1, 1.3, t)) + .3 * sm(1.15, 1.4, t) * (1 - sm(1.8, 2.6, t));
  const c = craters.get(Math.floor(x / 16) * 1000 + Math.floor(z / 16)); if (c) for (const [p, q, r] of c) { const d = Math.hypot(x - p, z - q) / r; if (d < 1.5) h += r * (-.34 * (1 - sm(0, 1, d)) + .09 * sm(.75, 1.02, d) * (1 - sm(1.02, 1.5, d))); }
  return h;
}
export function woods(x, z) { const e = Math.max(Math.abs(x), Math.abs(z)); if (e < 520) return 0; if (Math.min(Math.abs(x), Math.abs(z)) < 16 || FARMS.some(f => Math.hypot(x - f.x, z - f.z) < f.r)) return 0; return (noise(x * .0052 + 20, z * .0052 + 9) - .5) * 2.4 + .1; }
export function ground(x, z) { if (Math.abs(x) > 500 || Math.abs(z) > 500) return 'snow'; const r = roadD(x, z); return r < 4.6 ? 'road' : trenchD(x, z) < 2.6 ? 'dirt' : 'snow'; }
