// Pure data and terrain functions for the 1 km "Поля и лес" map.
export const HALF = 500;
export const FLAGS = [
  { id: 'A', name: 'Ферма', x: -235, z: -75 }, { id: 'B', name: 'Западная деревня', x: -136, z: 110 }, { id: 'C', name: 'Окопы', x: 0, z: 0 },
  { id: 'D', name: 'Мост', x: 152, z: -108 }, { id: 'E', name: 'Восточная деревня', x: 240, z: 72 }];
export const BASE = { 1: { x: -400, z: 40 }, 2: { x: 400, z: -40 } };
export const TOWERS = [[-318, -14, 0], [322, 30, 1]];
export const ROADS = [
  [[-500, 30], [-360, 20], [-262, -32], [-150, 20], [-60, 10], [0, 22], [70, 30], [170, 90], [240, 95], [360, 10], [500, -20]],
  [[-150, 20], [-150, 130], [-175, 260], [-160, 500]], [[0, 22], [20, -60], [95, -112], [170, -140], [300, -130], [400, -72], [500, -90]],
  [[95, -112], [60, -260], [80, -500]], [[240, 95], [250, 200], [210, 340], [240, 500]], [[-262, -32], [-275, -180], [-230, -500]]];
export const RIVER = [[205, -520], [172, -330], [140, -220], [126, -160], [122, -118], [135, -60], [150, -10], [124, 62], [142, 180], [100, 330], [130, 520]];
export const TRENCH = [
  [[-88, -62], [-79, -50], [-88, -36], [-76, -24], [-86, -8], [-75, 6], [-84, 24], [-72, 38], [-80, 58]], [[-76, -24], [-58, -30], [-47, -22], [-36, -30]], [[-72, 38], [-58, 32], [-46, 40], [-36, 34]],
  [[-58, 66], [-44, 56], [-28, 67], [-12, 55], [6, 67], [24, 56], [42, 67], [58, 54]], [[-12, 55], [-16, 44], [-8, 36]], [[-50, -66], [-34, -58], [-18, -69], [0, -60], [6, -72]],
  [[-36, -30], [-28, -15], [-16, -22], [-3, -15], [11, -23], [25, -14], [33, -1], [26, 12]]];
export const PATCH = [-105, -85, 75, 85]; // finely meshed rectangle that holds the trenches
const WOODS = [[-70, -175, 88, 46], [-345, -190, 70, 95], [52, 185, 72, 58], [-300, 210, 95, 72], [300, -245, 110, 72], [345, 225, 80, 105], [-95, -385, 120, 78], [10, 385, 80, 76], [-430, 330, 60, 110], [430, -330, 60, 110], [-400, -400, 80, 70], [400, 420, 90, 60], [170, -430, 30, 40], [-40, 130, 34, 22], [185, 10, 14, 40], [-205, -5, 16, 12], [62, -80, 22, 14]];
const cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const h2 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; }
const segd = (x, z, a, b) => { const X = b[0] - a[0], Z = b[1] - a[1], t = cl(((x - a[0]) * X + (z - a[1]) * Z) / (X * X + Z * Z), 0, 1); return Math.hypot(x - a[0] - X * t, z - a[1] - Z * t); };
const lined = (x, z, L) => { let d = 1e9; for (let i = 1; i < L.length; i++) d = Math.min(d, segd(x, z, L[i - 1], L[i])); return d; };
export const roadD = (x, z) => { let d = 1e9; for (const r of ROADS) for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i]; if (Math.min(a[0], b[0]) - 40 < x && Math.max(a[0], b[0]) + 40 > x && Math.min(a[1], b[1]) - 40 < z && Math.max(a[1], b[1]) + 40 > z) d = Math.min(d, segd(x, z, a, b)); } return d; };
const wob = (x, z) => 3.2 * Math.sin(z * .06) + 2 * Math.sin(z * .021 + x * .03);
export const riverD = (x, z) => x < 40 || x > 260 ? 200 : lined(x + wob(x, z), z, RIVER);
export const trenchD = (x, z) => { if (x < PATCH[0] || x > PATCH[2] || z < PATCH[1] || z > PATCH[3]) return 50; let d = 50; for (const t of TRENCH) for (let i = 1; i < t.length; i++) { const a = t[i - 1], b = t[i]; if (Math.min(a[0], b[0]) - 4 < x && Math.max(a[0], b[0]) + 4 > x && Math.min(a[1], b[1]) - 4 < z && Math.max(a[1], b[1]) + 4 > z) d = Math.min(d, segd(x, z, a, b)); } return d; };
export const PADS = [...FLAGS.map(f => ({ x: f.x, z: f.z, r: f.id === 'C' ? 50 : f.id === 'D' ? 30 : 42 })), { ...BASE[1], r: 42 }, { ...BASE[2], r: 42 }, ...TOWERS.map(t => ({ x: t[0], z: t[1], r: 7 }))];
export function woods(x, z) { let w = 0; for (const [a, b, r, s] of WOODS) { const X = (x - a) / r, Z = (z - b) / s, q = X * X + Z * Z; if (q < 1.6) w = Math.max(w, 1.12 - q + (noise(x * .045, z * .045) - .5) * .7); } return w; }
const craters = new Map(); let sd = 11; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
export const CR = [];
for (let i = 0; i < 95; i++) { const big = i > 62, x = big ? rn() * 560 - 280 : PATCH[0] + 8 + rn() * 164, z = big ? rn() * 420 - 210 : PATCH[1] + 8 + rn() * 154, r = big ? 4.5 + rn() * 3 : 1.5 + rn() * 2.6; if (Math.hypot(x, z) < 34 || roadD(x, z) < r + 4 || trenchD(x, z) < r + 1.5 || PADS.some((p, k) => k !== 2 && Math.hypot(x - p.x, z - p.z) < p.r) || riverD(x, z) < 20) continue; CR.push([x, z, r]); for (let a = Math.floor((x - r * 1.5) / 16); a <= Math.floor((x + r * 1.5) / 16); a++) for (let b = Math.floor((z - r * 1.5) / 16); b <= Math.floor((z + r * 1.5) / 16); b++) { const k = a * 1000 + b; craters.has(k) ? craters.get(k).push([x, z, r]) : craters.set(k, [[x, z, r]]); } }
function base(x, z) {
  let h = 17 * (noise(x * .0062 + 9, z * .0062 + 4) - .42) + 5 * (noise(x * .019, z * .019 + 7) - .5); for (const p of PADS) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 46) h *= sm(p.r, p.r + 46, d); }
  const rv = riverD(x, z); if (rv < 75) h *= sm(13, 75, rv);
  h += .35 * (noise(x * .11, z * .11) - .5) * sm(0, 1, Math.min(1, Math.abs(h) * .8));
  const e = Math.max(Math.abs(x), Math.abs(z)); return e > HALF - 6 ? h + Math.min(5, (e - HALF + 6) * .22) : h;
}
const GN = 281, G0 = -560, GS = 4, grid = new Float32Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) grid[i + j * GN] = base(G0 + i * GS, G0 + j * GS); // smooth ground, sampled once
export function height(x, z) {
  const u = (x - G0) / GS, v = (z - G0) / GS, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > GN - 2 || j > GN - 2) return base(x, z);
  const a = u - i, b = v - j, k = i + j * GN; let h = (grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + GN] * (1 - a) + grid[k + GN + 1] * a) * b;
  if (x > 80 && x < 215) { const rv = riverD(x, z); if (rv < 9.5) h -= 1.9 * (1 - sm(3.4, 9.5, rv)) * sm(3.3, 4.1, roadD(x, z)); }
  const t = trenchD(x, z); if (t < 2.6) h += (-1.62 * (1 - sm(1, 1.3, t)) + .3 * sm(1.15, 1.4, t) * (1 - sm(1.8, 2.6, t))) * sm(2.5, 6, roadD(x, z));
  const c = craters.get(Math.floor(x / 16) * 1000 + Math.floor(z / 16)); if (c) for (const [p, q, r] of c) { const d = Math.hypot(x - p, z - q) / r; if (d < 1.5) h += r * (-.34 * (1 - sm(0, 1, d)) + .09 * sm(.75, 1.02, d) * (1 - sm(1.02, 1.5, d))); }
  return h;
}
// what grows or lies here: grass, wheat, rape, plow, stubble, wood, road, dirt, bank
export function ground(x, z) {
  const r = roadD(x, z); if (r < 2.9) return 'road'; const v = riverD(x, z); if (v < 8.5) return 'bank'; if (trenchD(x, z) < 2.6) return 'dirt'; if (woods(x, z) > 0 && r > 6) return 'wood';
  for (let i = 0; i < 7; i++) { const p = PADS[i]; if (Math.hypot(x - p.x, z - p.z) < p.r + (i === 2 ? 26 : 5)) return i > 4 && Math.hypot(x - p.x, z - p.z) < 36 ? 'dirt' : 'grass'; }
  if (r < 6 || v < 20) return 'grass'; const u = x * .965 + z * .262, w = -x * .262 + z * .965, c = Math.floor(u / 118), o = w / 82 + (c & 1) * .45 + h2(c, 3) * .3, k = Math.floor(o), eu = (u / 118 - c) * 118, ew = (o - k) * 82; if (eu < 2.6 || eu > 115.4 || ew < 2.2 || ew > 79.8) return 'grass';
  return ['wheat', 'rape', 'plow', 'stubble', 'wheat', 'plow', 'grass', 'rape'][Math.floor(h2(c + 5, k + 9) * 8)];
}
