import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as FIELD from './field.js';
import * as WINTER from './winter.js';
import * as FRONTM from './front.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let seed = 7;
const srnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };   // map layout: same every time
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/* ---------- models (built from the Sketchfab files credited in the menu) ---------- */
const YA = { sdk: null, pl: null, ad: false, last: performance.now(), on: !!self.RUBEZH_YA, cloud: 0 };
if (YA.on) try {
  YA.sdk = await Promise.race([self.YaGames.init(), new Promise((_, no) => setTimeout(() => no(new Error('sdk timeout')), 12000))]); document.documentElement.lang = ['ru', 'be', 'kk', 'uk', 'uz'].includes(YA.sdk.environment?.i18n?.lang) ? YA.sdk.environment.i18n.lang : 'ru'; // the game itself is in Russian only
  await Promise.race([(async () => { YA.pl = await YA.sdk.getPlayer(); const d = await YA.pl.getData(), L = (() => { try { return JSON.parse(localStorage.rubezh || '{}'); } catch { return {}; } })(); if (d?.xp > (L.xp || 0)) localStorage.rubezh = JSON.stringify({ ...L, xp: d.xp, paint: d.paint }); })(), new Promise(f => setTimeout(f, 4000))]);
} catch (e) { console.info('portal', e?.message || e); }
const saved = (() => { try { return JSON.parse(localStorage.rubezh || '{}'); } catch { return {}; } })();
if (saved.v !== 11) saved.map = 'front'; // show the new map once to returning players
const MAPS = { front: 'Фронт 120×120 км', winter: 'Зимний город', field: 'Поля и лес', desert: 'Пустыня', steppe: 'Степь' }, MAP = MAPS[saved.map] ? saved.map : 'field', SAND = MAP === 'desert', SNOW = MAP === 'winter', FRONT = MAP === 'front', OPEN = SNOW || FRONT, BIG = MAP === 'field' || OPEN, FM = FRONT ? FRONTM : SNOW ? WINTER : FIELD; let lowY = 0, flatY = 0, capS = null;
const NET = { on: false, host: false, guest: false, slot: 0, replay: 0 };
const GEOM = {}, TEX = {}, KIT = {}, SRF = {};
{
  const jobs = [], total = 27 + (FRONT ? 10 : SNOW ? 6 : BIG ? 4 : 0); let done = 0; const tickLoad = x => { $('go').textContent = `Загрузка ${Math.round(++done / total * 100)}%`; return x; };
  for (const f of ['weapons', 'soldier', 'tank', 'props', 'view', 'heli', 'car', 'lod', 'kit', 'fire']) jobs.push(fetch(`m/${f}.json`).then(r => r.json()).then(t => new GLTFLoader().parseAsync(Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer, '')).then(g => { g.scene.traverse(o => {
    if (!o.isMesh) return; const a = o.geometry.attributes, g2 = new THREE.BufferGeometry(); g2.setIndex(o.geometry.index); g2.setAttribute('position', a.position); g2.setAttribute('normal', a.normal);
    if (a._u) g2.setAttribute('uv', a._u); if (a._c) g2.setAttribute('color', a._c); if (a._j) { g2.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(a._j.array), 4)); g2.setAttribute('skinWeight', a._w); } GEOM[o.name] = g2; }); tickLoad(); }));
  for (const f of ['soldier.jpg', 'tank_a.jpg', 'tank_b.jpg', 'tank_c.jpg', 'tank_d.jpg', 'box.jpg', 'fence.png', 'stair.jpg', 'tower.jpg', 'heli_body.jpg', 'heli_in1.jpg', 'heli_in2.jpg', 'medbag.jpg', 'ammobox.jpg', 'molotov.jpg']) jobs.push(new THREE.TextureLoader().loadAsync('m/' + f).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; TEX[f.split('.')[0]] = t; tickLoad(); }));
  jobs.push(fetch('m/surf.bin').then(q => q.arrayBuffer()).then(async b => { // twelve kinds of surface and a few pictures
    const hl = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))), u = new Uint8Array(b.slice(4 + hl)); { let x = 0x5A17C0DE; for (let i = 0; i < u.length; i += 4) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; u[i] ^= x & 255; u[i + 1] ^= x >>> 8 & 255; u[i + 2] ^= x >>> 16 & 255; u[i + 3] ^= x >>> 24; } }
    const im1 = {}; await Promise.all(Object.keys(H.f).map(async k => { const [a, n] = H.f[k]; im1[k] = await createImageBitmap(new Blob([u.subarray(a, a + n)], { type: 'image/webp' }), { colorSpaceConversion: 'none' }); })); Object.assign(SRF, im1); SRF.ax = H.ax; const im = im1.det;
    const S = matchMedia('(pointer:coarse)').matches ? 256 : 512, N = 12, d = new Uint8Array(S * S * 4 * N), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
    for (let i = 0; i < N; i++) { g.drawImage(im, i % 4 * 512, (i / 4 | 0) * 512, 512, 512, 0, 0, S, S); const q = g.getImageData(0, 0, S, S).data; for (let k = 1; k < q.length; k += 4) q[k] = 255 - q[k]; d.set(q, i * S * S * 4); g.drawImage(im1.chr, i % 4 * 512, (i / 4 | 0) * 512, 512, 512, 0, 0, S, S); const w = g.getImageData(0, 0, S, S).data; for (let k = 0; k < w.length; k += 4) d[i * S * S * 4 + k + 3] = w[k]; } im1.det.close(); im1.chr.close();
    const t = TEX.detail = new THREE.DataArrayTexture(d, S, S, N); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; tickLoad(); }));
  jobs.push(fetch('m/guns.bin').then(r => r.arrayBuffer()).then(b => { // weapons: whole numbers on disk, metres in memory
    const hl = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))), at0 = Math.ceil((4 + hl) / 4) * 4;
    for (const k in H) { const h = H[k], g = new THREE.BufferGeometry(), P = new Uint16Array(b, at0 + h.at, h.n * 3), f = new Float32Array(h.n * 3); let o = at0 + h.at + Math.ceil(h.n * 6 / 4) * 4; for (let i = 0; i < f.length; i++) f[i] = P[i] * h.s + h.lo[i % 3]; g.setAttribute('position', new THREE.BufferAttribute(f, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, o, h.n * 4), 4, true)); { const q = new Int8Array(h.n * 3), z = new Int8Array(b, o, h.n * 4); for (let i = 0; i < h.n; i++) { q[i * 3] = z[i * 4]; q[i * 3 + 1] = z[i * 4 + 1]; q[i * 3 + 2] = z[i * 4 + 2]; } g.setAttribute('normal', new THREE.BufferAttribute(q, 3, true)); } o += h.n * 4;
      if (h.uv) { g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b.slice(o, o + h.n * 4)), 2, true)); o += h.n * 4; } if (h.c) { const q = new Uint8Array(b, o, h.n * 4), c = new Float32Array(h.n * 3); for (let i = 0; i < h.n; i++) for (let j = 0; j < 3; j++) c[i * 3 + j] = (q[i * 4 + j] / 255) ** 2.2; g.setAttribute('color', new THREE.BufferAttribute(c, 3)); o += h.n * 4; }
      g.setIndex(new THREE.BufferAttribute(h.big ? new Uint32Array(b.slice(o, o + h.i * 4)) : new Uint16Array(b.slice(o, o + h.i * 2)), 1)); GEOM[k] = g; } tickLoad(); }));
  jobs.push(fetch('m/tower.json').then(r => r.json()).then(j => { GEOM.towerSolids = j; }));
  if (OPEN) {
    for (const k of ['soviet', 'panel', 'bunker']) jobs.push(fetch(`m/${k}.json`).then(r => r.json()).then(j => { j.bin = Uint8Array.from(atob(j.bin), c => c.charCodeAt(0)); KIT[k] = j; tickLoad(); })); jobs.push(fetch('m/war.json').then(r => r.json()).then(j => { KIT.war = j; tickLoad(); }));
    jobs.push(new THREE.TextureLoader().loadAsync('m/snowtree.webp').then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; TEX.snowtree = t; tickLoad(); }));
    jobs.push(new THREE.ImageLoader().loadAsync('m/city.webp').then(im => { // 31 pictures become one layered texture
      const S = matchMedia('(pointer:coarse)').matches ? 256 : 512, N = 31, d = new Uint8Array(S * S * 4 * N), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
      for (let i = 0; i < N; i++) { g.clearRect(0, 0, S, S); g.drawImage(im, i % 6 * 512, (i / 6 | 0) * 512, 512, 512, 0, 0, S, S); const p = g.getImageData(0, 0, S, S).data; for (let y = 0; y < S; y++) d.set(p.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), (i * S + y) * S * 4); }
      const t = TEX.city = new THREE.DataArrayTexture(d, S, S, N); t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; tickLoad(); }));
  } if (BIG && !SNOW) { // bought-in buildings for the big map
    const pic = f => new THREE.TextureLoader().loadAsync('m/' + f).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; });
    jobs.push(pic('field.jpg').then(t => { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 16; TEX.field = t; tickLoad(); }));
    for (const k of ['shop', 'cot', 'barn']) jobs.push(fetch(`m/${k}.json`).then(r => r.json()).then(async j => {
      const u = Uint8Array.from(atob(j.bin), c => c.charCodeAt(0)); let at = 0; j.parts = [];
      for (const q of j.mats) { const rd = (T, c, sz) => { const a = new T(u.slice(at, at + q.n * c * sz).buffer); at += q.n * c * sz; return a; }; j.parts.push({ p: rd(Int16Array, 3, 2), n: rd(Int8Array, 3, 1), u: rd(Float32Array, 2, 4) }); }
      await Promise.all(j.mats.map((q, i) => pic(q.tex).then(t => { TEX[`${k}_${i}`] = t; }))); delete j.bin; KIT[k] = j; tickLoad(); }));
  }
  try { await Promise.all(jobs); } catch (e) { $('go').textContent = 'Модели не загрузились. Обновите страницу'; throw e; }
}

/* ---------- world data ---------- */
const HALF = BIG ? FM.HALF : 112, WORLD = OPEN ? FM.WORLD : HALF;
const FLAGS = BIG ? FM.FLAGS.map(f => ({ ...f, r: 18, own: 0, cap: 0 })) : [
  { id: 'A', name: SAND ? 'Оазис' : 'Ферма', x: -42, z: 52, r: 13, own: 0, cap: 0 },
  { id: 'B', name: SAND ? 'Старый город' : 'Посёлок', x: 0, z: -4, r: 13, own: 0, cap: 0 },
  { id: 'C', name: SAND ? 'Форт' : 'Склад', x: 42, z: -56, r: 13, own: 0, cap: 0 }];
const RUINS = SAND ? [[-14, 78], [34, 26], [-32, -42], [70, -34], [-68, 34], [10, 48], [0, -52]] : [];
const MID = FLAGS[BIG ? 2 : 1];
const BASE = BIG ? FM.BASE : { 1: { x: -96, z: -14 }, 2: { x: 96, z: 14 } };
const TOWERS = BIG ? FM.TOWERS : [[-60, -40, 0], [60, 40, 1]];
const PADS = BIG ? FM.PADS : [...FLAGS.map(f => ({ x: f.x, z: f.z, r: SAND ? 31 : 27 })), { ...BASE[1], r: 35 }, { ...BASE[2], r: 35 }, ...TOWERS.map(t => ({ x: t[0], z: t[1], r: 7 })), ...RUINS.map(t => ({ x: t[0], z: t[1], r: 8 }))];
const crest = (t, k = .66) => { t -= Math.floor(t); return t < k ? smooth(0, k, t) : 1 - smooth(k, 1, t); }; // long windward slope, short lee side
function dunes(x, z) { const w = Math.sin(z * .029 + 1) * .32 + Math.sin(x * .017 + z * .041) * .2; return 5.2 * crest(x * .0185 + z * .0092 + w) * (.55 + .45 * Math.sin(z * .037 + x * .013 + 2)) + 1.5 * crest(x * .043 - z * .03 + w * 1.7 + .3, .6) - 1.4; }
function height(x, z, y) { // y = where the thing is now; deep under the town it stands on the floor of the metro
  if (flatY) return 0; if (FRONT && (lowY || y < -2)) { const u = FM.under(x, z); if (u !== null && (lowY || y < FM.height(x, z) - 1.2)) return u; }
  if (BIG) return FM.height(x, z);
  if (SAND) { let h = dunes(x, z); for (const p of PADS) h *= smooth(p.r, p.r + 15, Math.hypot(x - p.x, z - p.z)); const e = Math.max(Math.abs(x), Math.abs(z)), q = Math.hypot(x, z); return h + (e > HALF - 4 ? Math.min(8, (e - HALF + 4) ** 1.3 * .4) : 0) + (q > 165 ? smooth(165, 360, q) * (10 + 26 * crest(x * .0052 + z * .0031 + Math.sin(z * .006) * .3)) : 0); }
  let h = 2.6 * Math.sin(x * .045 + 1.3) * Math.cos(z * .052) + 1.5 * Math.sin(x * .021 - z * .083 + 2) + .5 * Math.sin(x * .16) * Math.sin(z * .14);
  for (const p of PADS) h *= smooth(p.r, p.r + 17, Math.hypot(x - p.x, z - p.z));
  const e = Math.max(Math.abs(x), Math.abs(z));
  return h + (e > HALF - 4 ? Math.min(9, (e - HALF + 4) ** 1.35 * .4) : 0);
}

/* ---------- renderer and scene ---------- */
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const gpuName = (() => { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return String(e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL) || ''); })(), weakGpu = matchMedia('(pointer:coarse)').matches && navigator.maxTouchPoints > 0 || /intel|uhd|iris|vega|radeon\(tm\) graphics|swiftshader|llvmpipe|microsoft basic/i.test(gpuName);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = weakGpu ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
if (weakGpu) { const C = THREE.ShaderChunk, a = C.shadowmap_pars_fragment.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), b = C.shadowmap_pars_fragment.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'); // four looks into the shadow picture instead of seventeen
  if (a > 0 && b > a) C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, a) + `#if defined( SHADOWMAP_TYPE_PCF )
vec2 sT=vec2(1.)/shadowMapSize,sU=shadowCoord.xy*shadowMapSize-.5,sF=fract(sU),sB=(floor(sU)+.5)*sT;
shadow=mix(mix(texture2DCompare(shadowMap,sB,shadowCoord.z),texture2DCompare(shadowMap,sB+vec2(sT.x,0.),shadowCoord.z),sF.x),mix(texture2DCompare(shadowMap,sB+vec2(0.,sT.y),shadowCoord.z),texture2DCompare(shadowMap,sB+sT,shadowCoord.z),sF.x),sF.y);
` + C.shadowmap_pars_fragment.slice(b); }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.autoClear = false;
const isTouch = matchMedia('(pointer:coarse)').matches && navigator.maxTouchPoints > 0;
const LOW = new Map(), FULL = new Map(); for (const k in GEOM) if (k.endsWith('_l') && GEOM[k.slice(0, -2)]) { LOW.set(GEOM[k.slice(0, -2)], GEOM[k]); FULL.set(GEOM[k], GEOM[k.slice(0, -2)]); }
const GFX = { low: { name: 'Низкая', ratio: 1.5, shadow: 0, far: 520, near: 30, crop: 3, every: 1, lod: 9, aa: 0, props: 200 }, mid: { name: 'Средняя', ratio: 1.75, shadow: 1024, far: 800, near: 45, crop: 4, every: 2, lod: 15, aa: 4, props: 300 }, high: { name: 'Высокая', ratio: isTouch ? 2.25 : 1.75, shadow: 2048, far: 0, near: 60, crop: 5, every: 1, lod: 22, aa: 4, props: 380 } };
if (weakGpu && !isTouch) { Object.assign(GFX.high, { shadow: 1024, every: 2, lod: 14, near: 42, props: 280 }); Object.assign(GFX.mid, { every: 3, lod: 11, near: 36, props: 210 }); } // built-in cards: the same surfaces, simpler models from afar
let gfx = GFX[saved.gfx] ? saved.gfx : GFX[saved.autoQ] ? saved.autoQ : isTouch ? 'mid' : 'high', auto = !GFX[saved.gfx], Q = GFX[gfx], shTick = 0; const dpr = () => devicePixelRatio || 1;
let ratio = Math.min(dpr(), Q.ratio);
const scene = new THREE.Scene();
{ const draw = renderer.renderBufferDirect; renderer.renderBufferDirect = function (c, sc, g, m, o, gr) { return draw.call(this, c, sc, m.isMeshDepthMaterial && !gr && LOW.get(g) || g, m, o, gr); }; }
function warm() { const s = new THREE.Scene(), t = new THREE.WebGLRenderTarget(4, 4), m = new THREE.MeshBasicMaterial(), c = new THREE.PerspectiveCamera(); for (const g of LOW.values()) { const q = new THREE.Mesh(g, m); q.frustumCulled = false; s.add(q); } if (FRONT) for (const k in STAND) for (const [g] of STAND[k].L) { const q = new THREE.Mesh(g, m); q.frustumCulled = false; s.add(q); } renderer.setRenderTarget(t); renderer.render(s, c); renderer.setRenderTarget(null); t.dispose(); m.dispose(); } // the simple models have to be in the video memory before the first shadow
const HAZE = new THREE.Color(FRONT ? '#e6e9ea' : SNOW ? '#d3dde8' : BIG ? '#cfdbe2' : SAND ? '#dcc6bf' : '#e3ad84');
scene.fog = new THREE.Fog(HAZE, SNOW ? 60 : BIG ? 90 : SAND ? 60 : 80, BIG ? 1000 : SAND ? 560 : 620);
const camera = new THREE.PerspectiveCamera(72, 1, .08, BIG ? 1900 : 1200);
camera.rotation.order = 'YXZ';
const gunScene = new THREE.Scene();
const gunCam = new THREE.PerspectiveCamera(56, 1, .09, 10);
const SUN = (SNOW ? V(-.62, .5, .46) : FRONT ? V(-.6, .56, .4) : BIG ? V(-.55, .72, .42) : V(-.62, .42, .5)).normalize();
const sun = new THREE.DirectionalLight(FRONT ? '#fff0d8' : SNOW ? '#ffe9cf' : BIG ? '#fff0d6' : SAND ? '#ffdfb4' : '#ffd3a0', FRONT ? 2.55 : SNOW ? 2.75 : BIG ? 3.2 : SAND ? 3.7 : 3.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 220 });
sun.shadow.bias = -.0006; sun.shadow.normalBias = .05;
scene.add(sun, sun.target, new THREE.HemisphereLight(FRONT ? '#dfe4e8' : BIG ? '#cfe2f5' : SAND ? '#b7bfe4' : '#a9c4e0', FRONT ? '#7d7263' : SNOW ? '#aab4c4' : BIG ? '#7a7748' : SAND ? '#a8835a' : '#8a6240', FRONT ? 1.42 : SNOW ? 1.22 : BIG ? 1.25 : SAND ? 1.35 : 1.7));
const gunSun = new THREE.DirectionalLight('#ffdcb4', 2.6); gunSun.position.set(-2, 3, 2);
const gunHemi = new THREE.HemisphereLight('#c5d6ea', '#80583a', 1.7); gunScene.add(gunSun, gunHemi);
/* the scene is drawn into its own picture, which may be smaller than the screen, and is then enlarged with sharpening */
const viewRT = new THREE.WebGLRenderTarget(4, 4, { samples: 4 }); viewRT.isXRRenderTarget = true; viewRT.texture.colorSpace = THREE.SRGBColorSpace; viewRT.texture.internalFormat = 'RGBA8'; viewRT.texture.generateMipmaps = false; // the flag makes three.js finish colours here, as it does for the screen
const postM = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: viewRT.texture }, q: { value: new THREE.Vector2() }, k: { value: .5 }, aa: { value: 0 } },
  vertexShader: 'in vec3 position;out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `precision highp float;uniform sampler2D t;uniform vec2 q;uniform float k,aa;in vec2 v;out vec4 o;
float L(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){vec3 c=texture(t,v).rgb,a=texture(t,v+vec2(0.,-q.y)).rgb,b=texture(t,v+vec2(-q.x,0.)).rgb,d=texture(t,v+vec2(q.x,0.)).rgb,e=texture(t,v+vec2(0.,q.y)).rgb;
  if(aa>.5){float n=L(a),w=L(b),x=L(d),s=L(e),m=L(c),hi=max(m,max(max(n,s),max(w,x))),lo=min(m,min(min(n,s),min(w,x)));if(hi-lo>max(.04,hi*.13)){vec2 g=vec2(-(n+w)+(s+x),(n+x)-(w+s));g=vec2(s-n,w-x);g/=min(abs(g.x),abs(g.y))+.05;g=clamp(g,-6.,6.)*q;vec3 y=.5*(texture(t,v+g*-.1667).rgb+texture(t,v+g*.1667).rgb),z=y*.5+.25*(texture(t,v-g*.5).rgb+texture(t,v+g*.5).rgb);float l=L(z);c=l<lo||l>hi?y:z;o=vec4(c,1.);return;}}
  vec3 mn=min(c,min(min(a,b),min(d,e))),mx=max(c,max(max(a,b),max(d,e))),A=sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(1e-4)),0.,1.)),w=-A*(k*.2);o=vec4(clamp((c+(a+b+d+e)*w)/(1.+4.*w),0.,1.),1.);}` });
const postS = new THREE.Scene(), postC = new THREE.Camera(); { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new THREE.Mesh(g, postM); m.frustumCulled = false; postS.add(m); }
const outRatio = () => Math.min(dpr(), isTouch ? 2 : 2), minRatio = () => Math.min(Q.ratio, dpr(), (isTouch ? 400 : 540) / innerHeight);
const fitRatio = () => { const top = Math.min(dpr(), Q.ratio), full = innerWidth * innerHeight * top * top; return Math.max(minRatio(), weakGpu && full > 8.2e5 ? top * Math.sqrt(8.2e5 / full) : top); };
function resize() {
  renderer.setPixelRatio(outRatio()); renderer.setSize(innerWidth, innerHeight, false); const w = Math.max(8, Math.round(innerWidth * ratio)), h = Math.max(8, Math.round(innerHeight * ratio)), sm = weakGpu ? 0 : Q.aa || 0; if (viewRT.samples !== sm) { viewRT.dispose(); viewRT.samples = sm; } viewRT.setSize(w, h); postM.uniforms.q.value.set(1 / w, 1 / h); postM.uniforms.aa.value = sm ? 0 : 1; postM.uniforms.k.value = ratio < outRatio() * .97 ? .85 : .35;
  camera.aspect = gunCam.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix(); gunCam.updateProjectionMatrix();
}
addEventListener('resize', () => { ratio = fitRatio(); resize(); });
function setGfx(k) { // change quality on the fly
  gfx = k; Q = GFX[k]; detU.uDetK.value = isTouch ? k === 'low' ? 0 : 1 : k === 'low' || weakGpu ? 1 : 2; fxOn = isTouch && k === 'low' ? 0 : 1; if (litter[0]) for (const m of litter) m.visible = fxOn; ratio = fitRatio(); sun.castShadow = Q.shadow > 0; if (Q.shadow && sun.shadow.mapSize.x !== Q.shadow) { sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; } const w = Q.shadow === 1024 ? 36 : 48; Object.assign(sun.shadow.camera, { left: -w, right: w, top: w, bottom: -w }); sun.shadow.camera.updateProjectionMatrix(); renderer.shadowMap.autoUpdate = Q.every === 1; renderer.shadowMap.needsUpdate = true;
  if (BIG) { camera.far = Q.far || 1900; scene.fog.near = Q.far ? Q.far * .12 : SNOW ? 60 : 90; scene.fog.far = Q.far ? Q.far * .97 : 1000; sky.scale.setScalar(Q.far ? Q.far * .9 / 1700 : 1); RT = Q.crop; uF.value = RT * TL + 1; for (const s of tiles.values()) cropMesh.instanceMatrix.array.fill(0, s * TN * TN * 16, (s + 1) * TN * TN * 16); tiles.clear(); const n = (2 * RT + 1) ** 2; slots.length = 0; for (let i = n; i--;) slots.push(i); cropMesh.count = n * TN * TN; cropMesh.instanceMatrix.needsUpdate = true; } resize();
}

const sky = new THREE.Mesh(new THREE.SphereGeometry(BIG ? 1700 : 700, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { s: { value: SUN } },
  vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 s;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*n(p);p*=2.1;a*=.5;}return r;}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);
  vec3 c=mix(${FRONT ? 'vec3(.585,.605,.61),vec3(.36,.41,.47)' : SNOW ? 'vec3(.80,.85,.90),vec3(.42,.55,.72)' : BIG ? 'vec3(.80,.87,.91),vec3(.25,.45,.74)' : SAND ? 'vec3(.87,.76,.75),vec3(.40,.47,.74)' : 'vec3(.89,.68,.52),vec3(.36,.52,.68)'},pow(smoothstep(0.,.75,y),.6));
  float q=max(dot(v,s),0.);c+=vec3(1.,.6,.3)*pow(q,9.)*.4+vec3(1.,.9,.7)*smoothstep(.9988,.9994,q);
  float k=smoothstep(${FRONT ? '.34,.7' : '.48,.78'},fb(v.xz/(y+.13)*1.3));c=mix(c,${FRONT ? 'mix(vec3(.74,.745,.74),vec3(.50,.52,.545),smoothstep(.62,.95,fb(v.xz/(y+.13)*1.3+9.)))' : BIG ? 'vec3(.97,.97,.96)' : 'mix(vec3(.96,.8,.68),vec3(1.,.93,.84),q)'},k*smoothstep(.02,.22,y)*${SAND ? '.3' : '.8'});
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` })); sky.renderOrder = 3; scene.add(sky);

/* ---------- fine relief: twelve surfaces from m/detail.webp laid over everything near the eye ---------- */
if (FRONT) THREE.ShaderChunk.lights_fragment_end += `/*ug*/
{vec3 wq=cameraPosition-transpose(mat3(viewMatrix))*vViewPosition;if(wq.y<-3.&&wq.y>-9.&&abs(wq.x)<150.&&wq.z>-26.&&wq.z<28.&&(wq.x>-33.&&wq.x<35.||wq.z<-3.2||wq.z>5.2)){float dy=max(exp(-(wq.x+33.)/6.),exp(-(35.-wq.x)/6.))*step(-33.,wq.x)*step(wq.x,35.);reflectedLight.indirectDiffuse*=mix(vec3(.31,.29,.26),vec3(1.),clamp(dy,0.,1.)*.7);reflectedLight.indirectSpecular*=.25;}}`; // everything that stands in the metro gets the light of the metro
const SURF = { snow: 0, asphalt: 1, earth: 2, grass: 3, gravel: 4, sand: 5, concrete: 6, plaster: 7, wood: 8, metal: 9, cloth: 10, flake: 11 };
const detU = { uDet: { value: TEX.detail }, uDetK: { value: 2 }, uDust: { value: new THREE.Color(SNOW ? '#dfe7f0' : FRONT ? '#7d6c54' : BIG ? '#8f7f62' : SAND ? '#d2ad7b' : '#a98a5e') }, uMud: { value: new THREE.Color(SNOW ? '#6f6a66' : BIG ? '#5a4631' : SAND ? '#b98f5e' : '#6d5236') } };
{ const C = THREE.ShaderChunk; C.common += '\n#ifdef DET_OBJ\nvarying vec3 vDp,vDn;\n#endif\n'; C.begin_vertex += '\n#ifdef DET_OBJ\nvDp=position;vDn=normal;\n#endif\n';
  C.bumpmap_pars_fragment += `
#ifdef DET
precision highp sampler2DArray;
uniform sampler2DArray uDet;uniform float uDetK;uniform vec3 uDust,uMud;
#ifdef DET_CITY
vec2 cityB=vec2(0.);
#endif
const vec3 dAx[12]=vec3[12](${SRF.ax.map(a => `vec3(${a.map(v => v.toFixed(4)).join()})`).join()});
vec4 dtex(float l,vec2 u,vec2 a,vec2 b,float s){return textureGrad(uDet,vec3(u*s,l),a*s,b*s);}
vec3 dbump(vec3 p,vec3 N,vec2 g,vec2 ux,vec2 uy,float fd){vec3 q0=dFdx(p),q1=dFdy(p);vec3 a=cross(q1,N),b=cross(N,q0);vec3 T=a*ux.x+b*uy.x,B=a*ux.y+b*uy.y;float d=max(dot(T,T),dot(B,B));float s=d==0.?0.:fd*inversesqrt(d);return normalize(N+T*(g.x*s)+B*(g.y*s));}
vec3 hbump(vec3 p,vec3 N,vec2 h,float fd){vec3 x=dFdx(p),y=dFdy(p),a=cross(y,N),b=cross(N,x);float d=dot(x,a)*fd;return normalize(abs(d)*N-sign(d)*(h.x*a+h.y*b));}
#endif
`;
  C.normal_fragment_maps += `
#ifdef DET
if(uDetK>0.){
  float dd=length(vViewPosition);mat3 Vt=transpose(mat3(viewMatrix));
  #ifdef DET_OBJ
  vec3 dp=vDp,dn=normalize(vDn);
  #else
  vec3 dp=cameraPosition-Vt*vViewPosition,dn=Vt*normal;
  #endif
  vec3 px=dFdx(dp),py=dFdy(dp),an=abs(dn);vec2 uv,ux,uy;
  if(an.y>an.x&&an.y>an.z){uv=dp.xz;ux=px.xz;uy=py.xz;}else if(an.x>an.z){uv=dp.zy;ux=px.zy;uy=py.zy;}else{uv=dp.xy;ux=px.xy;uy=py.xy;}
  float f1=1.-smoothstep(DET_F*.4,DET_F,dd),f2=uDetK>1.?1.-smoothstep(DET_F*.07,DET_F*.26,dd):0.;vec2 g=vec2(0.);float tn=0.;vec3 hu=vec3(0.);
  #ifdef DET_GRD
  vec3 bc=pow(max(diffuseColor.rgb,vec3(0.)),vec3(.4545));float mx=max(bc.r,max(bc.g,bc.b)),mn=min(bc.r,min(bc.g,bc.b)),st=(mx-mn)/max(mx,.01);vec4 w;vec4 id;
  #if DET_GRD==1
  float sn=smoothstep(.66,.8,mx);w=vec4(sn,(1.-sn)*(1.-smoothstep(.09,.2,st)),0.,0.);w.z=1.-w.x-w.y;id=vec4(0.,1.,2.,2.);
  #elif DET_GRD==2
  float gr=smoothstep(-.015,.035,bc.g-bc.r),gy=(1.-gr)*(1.-smoothstep(.1,.2,st));w=vec4(gr,gy,1.-gr-gy,0.);id=vec4(3.,4.,2.,2.);
  #elif DET_GRD==3
  w=vec4(1.,0.,0.,0.);id=vec4(5.);
  #else
  float gr=smoothstep(.35,.6,texture(uDet,vec3(dp.xz*.021,2.)).b);w=vec4(gr,1.-gr,0.,0.);id=vec4(2.,3.,2.,2.);
  #endif
  if(f1>0.)for(int i=0;i<3;i++){float k=w[i];if(k<.03)continue;vec4 a=dtex(id[i],uv,ux,uy,DET_S);g+=(a.xy-.5)*k*f1*2.2;tn+=(a.z-.5)*k*f1;hu+=dAx[int(id[i])]*(a.w-.5)*2.*k*f1;if(f2>0.){a=dtex(id[i],uv.yx+.37,ux.yx,uy.yx,DET_S*3.7);g+=(a.yx-.5)*k*f2*2.;tn+=(a.z-.5)*k*f2*.6;}}
  if(DET_GRD==1){tn*=1.-.68*w.x;g*=1.-.3*w.x;}
  { float far=texture(uDet,vec3(dp.xz*.017+.2,2.)).b-.5;diffuseColor.rgb*=1.+far*.3; }
  #else
  if(f1>0.){vec4 a=dtex(DET_L,uv,ux,uy,DET_S);g=(a.xy-.5)*f1*2.;tn=(a.z-.5)*f1;hu=dAx[int(DET_L)]*(a.w-.5)*2.*f1;if(f2>0.){a=dtex(DET_L,uv.yx+.37,ux.yx,uy.yx,DET_S*3.7);g+=(a.yx-.5)*f2*1.5;tn+=(a.z-.5)*f2*.5;}}
  #endif
  #ifdef DET_CITY
  if(f1>0.){normal=hbump(-vViewPosition,normal,cityB*f1,faceDirection);if(an.y<.5){vec2 q=an.x>an.z?dp.zy:dp.xy;float s1=textureLod(uDet,vec3(q.y*.045,q.x*.5,8.),0.).b,s2=texture(uDet,vec3(q*.13,7.)).b;diffuseColor.rgb*=1.-f1*(.3*smoothstep(.52,.8,s1)*smoothstep(.35,.6,s2));float lo=1.-smoothstep(.1,.75+s2,vSn.x);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.53,.5),lo*.75*f1);}}
  #endif
  if(f1>0.){normal=dbump(-vViewPosition,normal,g*DET_K,ux,uy,faceDirection);diffuseColor.rgb*=(1.+tn*DET_C)*max(vec3(1.)+hu,vec3(.2));roughnessFactor=clamp(roughnessFactor-tn*.35,.08,1.);}
  #ifdef DET_DUST
  { vec3 wn=Vt*nonPerturbedNormal;float up=smoothstep(.45,.95,wn.y),q=texture(uDet,vec3(uv*.6*DET_S,7.)).b*.6+texture(uDet,vec3(uv*2.7*DET_S+.4,2.)).b*.6;float du=clamp(up*smoothstep(.35,.75,q)+up*.25,0.,1.)*DET_DUST;diffuseColor.rgb=mix(diffuseColor.rgb,uDust*(.72+.5*q*.8),du);roughnessFactor=mix(roughnessFactor,1.,du);
    #ifdef DET_MUD
    float mu=(1.-smoothstep(.15,DET_MUD,dp.y))*smoothstep(.42,.66,q+(DET_MUD-dp.y)*.12);diffuseColor.rgb=mix(diffuseColor.rgb,uMud*(.7+.6*q),mu*.8);roughnessFactor=mix(roughnessFactor,1.,mu);
    #endif
  }
  #endif
}
#endif
`; }
const flt = v => { const s = String(v); return /[.e]/.test(s) ? s : s + '.'; };
function detail(m, layer, o = {}) { // o: size of a tile in metres, depth, tone, how far it is seen, dust, mud line, own = moves with the object
  const d = m.defines ||= {}; Object.assign(d, { DET: '', DET_L: flt(SURF[layer] ?? 6), DET_S: flt(1 / (o.m || 1.6)), DET_K: flt(o.k ?? 1), DET_C: flt(o.c ?? .9), DET_F: flt(o.f ?? 40) }); if (o.own) d.DET_OBJ = ''; if (o.dust) d.DET_DUST = flt(o.dust); if (o.mud) d.DET_MUD = flt(o.mud); if (o.city) d.DET_CITY = ''; if (o.grd) d.DET_GRD = o.grd;
  const prev = m.onBeforeCompile, key = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey : () => prev.toString(); m.onBeforeCompile = (sh, r) => { Object.assign(sh.uniforms, detU); prev.call(m, sh, r); }; m.customProgramCacheKey = () => key() + '|det'; return m;
}
const bump = (m, k) => { if (!isTouch && m.map) { m.bumpMap = m.map; m.bumpScale = k; } return m; };
/* the sky mirrored in metal, glass and water */
let skyEnv = null; function mirror(m, k, metal) { if (isTouch) return m; if (!skyEnv) { const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), sky.material), g = new THREE.Mesh(new THREE.CircleGeometry(39, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: SNOW ? '#9ba5b2' : BIG ? '#55583a' : '#8d6f4c' })); g.position.y = -4; s.add(q, g); const p = new THREE.PMREMGenerator(renderer), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; skyEnv = p.fromScene(s, .02, .1, 60).texture; renderer.toneMapping = tm; p.dispose(); } m.envMap = skyEnv; m.envMapIntensity = k; if (metal !== undefined) m.metalness = metal; return m; }

/* ---------- textures ---------- */
function tex(size, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const speck = (g, s, n, lo, hi, m = 3) => { for (let i = 0; i < n; i++) { const v = lo + srnd() * (hi - lo) | 0; g.fillStyle = `rgba(${v},${v},${v},.22)`; g.fillRect(srnd() * s, srnd() * s, 1 + srnd() * m, 1 + srnd() * m); } };
const fill = (g, s, c) => { g.fillStyle = c; g.fillRect(0, 0, s, s); };
const T = {
  ground: tex(1024, (g, s) => { g.drawImage(SAND ? SRF.sand : SRF.earth, 0, 0, s, s); if (!SAND) for (let i = 0; i < 5200; i++) { g.strokeStyle = `rgba(${srnd() < .5 ? '120,112,78' : '250,246,214'},.3)`; const x = srnd() * s, y = srnd() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + srnd() * 14 - 7, y - srnd() * 18); g.stroke(); } }, SAND ? 62 : 60),
  plaster: tex(512, (g, s) => {
    g.drawImage(SRF.plaster, 0, 0, s, s);
    for (let k = 0; k < (SAND ? 3 : 5); k++) {
      const X = srnd() * s, Y = srnd() * s, R = 26 + srnd() * 45; g.save(); g.beginPath();
      for (let a = 0; a < 6.3; a += .4) g.lineTo(X + Math.cos(a) * R * (.6 + srnd() * .6), Y + Math.sin(a) * R * (.6 + srnd() * .6)); g.clip();
      g.drawImage(SRF.brick, X - 160, Y - 160, 320, 320); if (SAND) { g.fillStyle = 'rgba(214,190,158,.55)'; g.fillRect(X - 160, Y - 160, 320, 320); } g.lineWidth = 7; g.strokeStyle = 'rgba(40,30,24,.45)'; g.stroke(); g.restore();
    }
    g.strokeStyle = 'rgba(70,60,50,.35)'; for (let k = 0; k < 8; k++) { let x = srnd() * s, y = srnd() * s; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 8; i++) g.lineTo(x += srnd() * 26 - 13, y += srnd() * 22); g.stroke(); }
  }),
  concrete: tex(512, (g, s) => { g.drawImage(SRF.concrete, 0, 0, s, s); g.strokeStyle = 'rgba(60,55,50,.45)'; g.lineWidth = 4; g.strokeRect(0, 0, s, s); }),
  wood: tex(256, (g, s) => { for (let i = 0; i < 6; i++) { const v = 185 + srnd() * 55; g.fillStyle = `rgb(${v | 0},${v * .88 | 0},${v * .72 | 0})`; g.fillRect(0, i * s / 6, s, s / 6 - 2); g.fillStyle = 'rgba(50,30,15,.7)'; g.fillRect(0, (i + 1) * s / 6 - 2, s, 2); for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(70,45,20,.16)'; g.fillRect(srnd() * s, i * s / 6 + srnd() * s / 6, 30 + srnd() * 120, 1); } } }),
  metal: tex(256, (g, s) => { for (let x = 0; x < s; x++) { const v = 195 + 48 * Math.sin(x / s * Math.PI * 2 * 8); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, s); } for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(140,70,30,${srnd() * .35})`; g.fillRect(srnd() * s, srnd() * s, 3 + srnd() * 9, 10 + srnd() * 50); } g.globalCompositeOperation = 'multiply'; g.globalAlpha = .65; g.drawImage(SRF.rust, 0, 0, s, s); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }),
  tile: tex(256, (g, s) => { fill(g, s, '#5a2f22'); for (let y = 0; y < 8; y++) for (let x = -1; x < 9; x++) { const v = .8 + srnd() * .35, X = x * 32 + (y & 1) * 16, Y = y * 32; g.fillStyle = `rgb(${178 * v | 0},${92 * v | 0},${66 * v | 0})`; g.beginPath(); g.moveTo(X + 1, Y - 6); g.lineTo(X + 31, Y - 6); g.lineTo(X + 31, Y + 20); g.quadraticCurveTo(X + 16, Y + 34, X + 1, Y + 20); g.fill(); g.strokeStyle = 'rgba(40,16,10,.55)'; g.lineWidth = 2; g.stroke(); } speck(g, s, 1500, 40, 200, 3); }),
  stone: tex(512, (g, s) => { fill(g, s, '#8d8577'); for (let y = 0; y < 16; y++) { let x = -(srnd() * 40); while (x < s) { const w = 34 + srnd() * 46, v = 150 + srnd() * 62; g.fillStyle = `rgb(${v | 0},${v * .95 | 0},${v * .85 | 0})`; g.beginPath(); g.roundRect(x + 2, y * 32 + 2, w - 4, 28, 7); g.fill(); x += w; } } speck(g, s, 9000, 60, 230, 4); }),
  sack: tex(128, (g, s) => { fill(g, s, '#ddd2bb'); for (let i = 0; i < s; i += 3) { g.fillStyle = 'rgba(80,60,30,.2)'; g.fillRect(i, 0, 1, s); g.fillRect(0, i, s, 1); } })
};
const mat = (map, o = {}) => new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .92, ...o });
const M = { plaster: mat(T.plaster), concrete: mat(T.concrete), wood: mat(T.wood), metal: mat(T.metal, { roughness: .6, metalness: .25 }), sack: mat(T.sack), plain: mat(null), leaf: mat(null, { side: THREE.DoubleSide }), crate: mat(TEX.box), tower: mat(TEX.tower), stair: mat(TEX.stair), fence: mat(TEX.fence, { side: THREE.DoubleSide, alphaTest: .35 }), tile: mat(T.tile), stone: mat(T.stone) };
for (const k in KIT) KIT[k].mats?.forEach((q, i) => { M[`${k}_${i}`] = detail(bump(mat(TEX[`${k}_${i}`], { side: THREE.DoubleSide, alphaTest: q.tex.endsWith('png') ? .4 : 0 }), 1.6), k === 'shop' ? 'plaster' : 'wood', { m: 1.1, k: .7, c: .55, f: 34, dust: .3 }); });
for (const [k, l, m, kk, c, b, dust] of [['plaster', 'plaster', 1.5, 1.1, .8, 1.5, .55], ['concrete', 'concrete', 1.7, 1.2, .9, 1, .6], ['wood', 'wood', .8, 1, .8, 1.2, .5], ['metal', 'flake', 1.6, .8, .5, 1, .45], ['sack', 'cloth', .3, .7, .7, 1.5, .6], ['plain', 'concrete', 1.1, .8, .5, 0, .55], ['crate', 'wood', .7, .9, .7, 1.6, .6], ['tower', 'flake', 1.4, .8, .45, 1.2, .4], ['stair', 'concrete', 1, .9, .6, 1.2, .5], ['tile', 'concrete', .7, .8, .6, 1.4, .5], ['stone', 'concrete', 1.3, 1.1, .7, 1.8, .5]]) { bump(M[k], b); detail(M[k], l, { m, k: kk, c, f: 36, dust: SNOW ? dust * 1.25 : dust * .7 }); }

/* ---------- geometry batches ---------- */
class Batch {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  geom(g, m, color, uv) {
    g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m);
    const c = new THREE.Color(color), n = g.attributes.position.count, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv?.array;
    for (let i = 0; i < n * 3; i++) { this.p.push(P[i]); this.n.push(N[i]); }
    for (let i = 0; i < n; i++) { this.c.push(c.r, c.g, c.b); uv ? this.u.push(...uv(i, U, P)) : this.u.push(U ? U[i * 2] : 0, U ? U[i * 2 + 1] : 0); }
    return this;
  }
  box(x, y, z, w, h, d, color = '#fff', rx = 0, ry = 0, rz = 0, s = .4) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
    const S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    return this.geom(new THREE.BoxGeometry(w, h, d), m, color, (i, U, P) => { const k = i / 6 | 0, f = S[k]; if (!rx && !ry && !rz) { const X = P[i * 3], Y = P[i * 3 + 1], Z = P[i * 3 + 2]; return [[-Z, Y], [Z, Y], [X, -Z], [X, Z], [X, Y], [-X, Y]][k].map(q => q * s); } return [U[i * 2] * f[0] * s, U[i * 2 + 1] * f[1] * s]; });
  }
  cyl(x, y, z, r0, r1, h, color = '#fff', rx = 0, ry = 0, rz = 0, seg = 12) {
    return this.geom(new THREE.CylinderGeometry(r0, r1, h, seg), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), color);
  }
  ball(x, y, z, r, color, sx = 1, sy = 1, sz = 1) {
    return this.geom(new THREE.SphereGeometry(r, r > .3 && r < .4 ? 9 : 12, r > .3 && r < .4 ? 6 : 8), new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z), color);
  }
  build() {
    const g = new THREE.BufferGeometry();
    for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    return g;
  }
}
const B = Object.fromEntries(Object.keys(M).map(k => [k, new Batch()]));

/* ---------- solids: axis-aligned boxes for collision and bullets ---------- */
let lensActive = false, tick = 0;
const solids = [], hash = new Map(), HC = 8;
function solid(x0, y0, z0, x1, y1, z1, kind = 'stone') {
  const b = { x0, y0, z0, x1, y1, z1, kind, q: 0 }; if (capS) { capS.push(b); return b; } solids.push(b);
  for (let i = Math.floor(x0 / HC); i <= Math.floor(x1 / HC); i++) for (let j = Math.floor(z0 / HC); j <= Math.floor(z1 / HC); j++) { const k = i * 4096 + j; hash.has(k) ? hash.get(k).push(b) : hash.set(k, [b]); }
  return b;
}
let building = null;
const track = (m, f) => { const a = B[m].p.length; f(); return [m, a, B[m].p.length - a]; }; // remembers which vertices belong to a breakable piece
function chunk(m, x, y, z, w, h, d, color) { const vr = track(m, () => B[m].box(x, y + h / 2, z, w, h, d, color)), b = solid(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, m === 'metal' ? 'metal' : m === 'wood' ? 'wood' : 'stone'); b.vr = [vr]; b.color = color; if (building) { b.house = building; building.parts.push(b); } return b; }
function block(m, x, y, z, w, h, d, color, kind) { // y is the bottom
  B[m].box(x, y + h / 2, z, w, h, d, color);
  return solid(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, kind || (m === 'metal' ? 'metal' : m === 'wood' ? 'wood' : 'stone'));
}
// a wall along x (ax=0) or z (ax=1); holes: [centre, width, bottom, top]
function wall(m, ax, cx, cz, len, h, y, holes, color, t = .3) {
  const seg = (a, b, lo, hi) => { if (b - a < .02 || hi - lo < .02) return; const n = Math.ceil((b - a) / 1.1), k = Math.ceil((hi - lo) / 1.15), L = (b - a) / n, H = (hi - lo) / k; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const c = a + (i + .5) * L, q = y + lo + j * H; ax ? chunk(m, cx, q, cz + c, t, H, L, color) : chunk(m, cx + c, q, cz, L, H, t, color); } };
  let at = -len / 2;
  for (const [c, w, lo, hi] of holes.sort((a, b) => a[0] - b[0])) { seg(at, c - w / 2, 0, h); seg(c - w / 2, c + w / 2, 0, lo); seg(c - w / 2, c + w / 2, hi, h); at = c + w / 2; }
  seg(at, len / 2, 0, h);
}
const door = c => [c, 1.7, 0, 2.3], win = c => [c, 1.3, 1, 2.1];
const houses = [], ROOFC = SAND ? '#d0b185' : '#b3a796';
function house(x, z, w, d, o) {
  const { color = '#fff', m = 'plaster', h = 3.2, n = [], s = [], e = [], we = [], roof = 'flat', stairs } = o;
  building = { parts: [], x, z, w, d, h, extra: [] }; houses.push(building);
  B.concrete.box(x, .03, z, w + .5, .14, d + .5, '#a99a88');
  wall(m, 0, x, z - d / 2, w, h, 0, n, color); wall(m, 0, x, z + d / 2, w, h, 0, s, color);
  wall(m, 1, x - w / 2, z, d, h, 0, we, color); wall(m, 1, x + w / 2, z, d, h, 0, e, color);
  building.walls = building.parts.length; { const W = w + .5, D = d + .5, n = Math.round(W / 1.25), k = Math.round(D / 1.25); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) chunk('concrete', x - W / 2 + (i + .5) * W / n, h, z - D / 2 + (j + .5) * D / k, W / n, .25, D / k, ROOFC); }
  if (roof === 'gable') {
    const rh = 2.1, hw = w / 2 + .6, hd = d / 2 + .5, a = Math.atan2(rh, hd), L = Math.hypot(rh, hd);
    const RM = BIG ? 'tile' : 'metal', m0 = B[RM].p.length, w0 = B.wood.p.length; for (const k of [-1, 1]) B[RM].box(x, h + .25 + rh / 2, z + k * hd / 2, hw * 2, .1, L, BIG ? '#a89c94' : '#a8553c', k * a);
    for (const k of [-1, 1]) for (let i = 0; i < 6; i++) { const yy = rh * (i + .5) / 6; B.wood.box(x + k * w / 2, h + .25 + yy, z, .14, rh / 6, (hd - .4) * 2 * (1 - (i + .5) / 6), '#8d6b4c'); }
    const b = solid(x - hw, h + .25, z - hd * .55, x + hw, h + 1.3, z + hd * .55, 'wood'); b.vr = [[RM, m0, B[RM].p.length - m0], ['wood', w0, B.wood.p.length - w0]]; b.color = '#a8553c'; building.extra.push(b);
  } else if (roof === 'flat') {
    const y = h + .25, W = w + .5, D = d + .5;
    const gap = stairs ? [[stairs.at, 1.6, 0, .8]] : [];
    wall(m, 0, x, z - D / 2, W, .8, y, stairs?.side === 'n' ? gap : [], color, .2); wall(m, 0, x, z + D / 2, W, .8, y, stairs?.side === 's' ? gap : [], color, .2);
    wall(m, 1, x - W / 2, z, D, .8, y, [], color, .2); wall(m, 1, x + W / 2, z, D, .8, y, [], color, .2);
    if (stairs) { const k = stairs.side === 'n' ? -1 : 1, st = y / 8; for (let i = 0; i < 8; i++) block('concrete', x + stairs.at, 0, z + k * (D / 2 + .25 + (7 - i) * .5), 1.5, st * (i + 1), .5, '#a89c8c'); }
  }
  building = null;
}
const place = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(sx, sy, sz));
const copy = (batch, name, m) => batch.geom(GEOM[name].clone(), m, '#fff');
function crate(x, z, s = 1.2, y) { y ??= height(x, z) - .05; const vr = track('crate', () => copy(B.crate, 'box', place(x, y, z, Math.floor(srnd() * 4) * Math.PI / 2, s, s, s))), b = solid(x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2, 'wood'); b.vr = [vr]; b.soft = true; b.color = '#b08a5a'; }
function fence(x, z, ax) { const y = height(x, z); const vr = track('fence', () => copy(B.fence, 'fence', place(x, y, z, ax ? Math.PI / 2 : 0))), b = solid(x - (ax ? .1 : 1.32), y, z - (ax ? 1.32 : .1), x + (ax ? .1 : 1.32), y + 2.6, z + (ax ? 1.32 : .1), 'metal'); b.vr = [vr]; b.soft = true; b.color = '#7a7672'; }
function tower(x, z, flip) { const y = height(x, z), m = place(x, y, z, flip ? Math.PI : 0); copy(B.tower, 'tower', m); copy(B.stair, 'stair', m); for (const b of GEOM.towerSolids) flip ? solid(x - b[3], y + b[1], z - b[5], x - b[0], y + b[4], z - b[2], 'wood') : solid(x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5], 'wood'); }
function container(x, z, ax, color, y) {
  y ??= height(x, z) - .1; const w = ax ? 2.5 : 6.2, d = ax ? 6.2 : 2.5; block('metal', x, y, z, w, 2.6, d, color);
  for (const a of [-1, 1]) for (const b of [-1, 1]) B.metal.box(x + a * w / 2, y + 1.3, z + b * d / 2, .16, 2.66, .16, '#5a4a42');
}
function bags(x, z, ax, n = 5) {
  const y = height(x, z), L = n * .62, w = ax ? .6 : L, d = ax ? L : .6, s0 = B.sack.p.length, sb = solid(x - w / 2, y - .2, z - d / 2, x + w / 2, y + 1.02, z + d / 2, 'dirt');
  for (let r = 0; r < 4; r++) for (let i = 0; i < n - (r & 1 ? 1 : 0); i++) { const o = (i - (n - (r & 1 ? 2 : 1)) / 2) * .62; B.sack.ball(x + (ax ? 0 : o), y + .13 + r * .25, z + (ax ? o : 0), .34, ['#b89c6c', '#ab8f60', '#c2a878'][(i + r) % 3], ax ? .85 : 1, .46, ax ? 1 : .85); }
  sb.vr = [['sack', s0, B.sack.p.length - s0]]; sb.color = '#b89c6c';
}
const barrels = [];
function barrel(x, z) { const y = height(x, z), g = new Batch().cyl(0, .45, 0, .3, .3, .9, '#b8372a').cyl(0, .3, 0, .315, .315, .05, '#7d2018').cyl(0, .62, 0, .315, .315, .05, '#7d2018').build(); const o = new THREE.Mesh(g, M.plain); o.position.set(x, y, z); o.castShadow = true; scene.add(o); const b = solid(x - .3, y, z - .3, x + .3, y + .9, z + .3, 'barrel'); b.barrel = { o, x, y, z, hp: 40, box: b }; barrels.push(b.barrel); }
function barrier(x, z, ax) { const y = height(x, z) - .05; const w = ax ? .5 : 2.6, d = ax ? 2.6 : .5; solid(x - w / 2, y, z - d / 2, x + w / 2, y + 1, z + d / 2); B.concrete.box(x, y + .18, z, ax ? .7 : 2.6, .36, ax ? 2.6 : .7, '#c9c1b4').box(x, y + .62, z, ax ? .34 : 2.6, .8, ax ? 2.6 : .34, '#d3cbbe'); }
function truck(x, z, ax) { // burnt-out lorry
  const y = height(x, z), m = new THREE.Matrix4().makeRotationY(ax ? Math.PI / 2 : 0).setPosition(x, y, z), b = new Batch();
  b.box(0, .85, 0, 6, .25, 2.1, '#3d302a').box(-2.2, 1.7, 0, 1.6, 1.6, 2.1, '#57402f').box(-2.3, 2.1, 0, 1.45, .6, 2.14, '#17110f').box(.9, 1.35, 1, 4, .8, .08, '#6b4a34').box(.9, 1.35, -1, 4, .8, .08, '#6b4a34').box(2.9, 1.35, 0, .08, .8, 2, '#5b3d2b').box(-3.05, 1.1, 0, .15, .5, 2.1, '#2b211d');
  for (const X of [-2.1, 1, 2.2]) for (const Z of [-.95, .95]) b.cyl(X, .5, Z, .5, .5, .32, '#1c1716', Math.PI / 2);
  B.plain.geom(b.build(), m, '#fff'); const s = B.plain.c, src = b.c; for (let i = 0; i < src.length; i++) s[s.length - src.length + i] = src[i];
  const w = ax ? 2.1 : 6, d = ax ? 6 : 2.1; solid(x - w / 2, y, z - d / 2, x + w / 2, y + 1.7, z + d / 2, 'metal'); }
const trunks = [];
function tree(x, z, s) {
  const y = height(x, z) - .2, lean = srnd() * .08; B.wood.cyl(x, y + 2.2 * s, z, .1 * s, .2 * s, 4.6 * s, '#7c6450', lean, 0, lean, 7);
  solid(x - .22, y, z - .22, x + .22, y + 4 * s, z + .22, 'wood'); trunks.push([x, z, s]);
  for (let i = 0; i < 9; i++) { const a = srnd() * 6.3, r = srnd() * 1.4 * s, g = new THREE.IcosahedronGeometry((.75 + srnd() * .65) * s, 1), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const f = .82 + .36 * Math.abs(Math.sin(P.getX(k) * 9 + P.getY(k) * 13 + P.getZ(k) * 7)); P.setXYZ(k, P.getX(k) * f, P.getY(k) * f * .8, P.getZ(k) * f); } g.computeVertexNormals(); B.leaf.geom(g, new THREE.Matrix4().setPosition(x + Math.cos(a) * r, y + (3.4 + srnd() * 2) * s, z + Math.sin(a) * r), ['#8a8a3c', '#a4893a', '#767f3a', '#b98a3a'][srnd() * 4 | 0]); }
}
function rock(x, z, s) { const y = height(x, z), g = new THREE.IcosahedronGeometry(s, 1), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const f = .8 + .3 * Math.sin(P.getX(k) * 5 / s + P.getZ(k) * 4 / s + x); P.setXYZ(k, P.getX(k) * f * 1.15, P.getY(k) * f * .85, P.getZ(k) * f); } g.computeVertexNormals(); B.concrete.geom(g, new THREE.Matrix4().setPosition(x, y + s * .25, z), SAND ? '#b8946a' : '#a08a78'); solid(x - s * .85, y - 1, z - s * .75, x + s * .85, y + s * .9, z + s * .75); }

/* ---------- desert pieces ---------- */
const MUD = ['#e0bf90', '#d3ad7c', '#e8cda3', '#c9a276', '#dcb98c'];
const spare = (b, m, f, c) => { const vr = track(m, f), q = solid(0, -90, 0, .01, -89.9, .01, 'wood'); q.vr = [vr]; q.color = c; b.extra.push(q); }; // decoration that falls with its house
function adobe(x, z, w, d, o) {
  house(x, z, w, d, { color: MUD[srnd() * 5 | 0], ...o }); const b = houses[houses.length - 1], h = b.h;
  spare(b, 'wood', () => { const n = Math.round(w / 1.3); for (let i = 0; i < n; i++) B.wood.cyl(x - w / 2 + (i + .5) * w / n, h - .28, z, .085, .085, d + 1.3, '#7a5a3a', Math.PI / 2, 0, 0, 7); }, '#7a5a3a');
  if (o.dome) spare(b, 'plain', () => { B.plain.geom(new THREE.SphereGeometry(o.dome, 20, 9, 0, 6.2832, 0, 1.5708), new THREE.Matrix4().setPosition(x, h + .2, z), '#e6cda6'); B.plain.cyl(x, h + .2 + o.dome + .25, z, .03, .09, .6, '#cda97c'); }, '#e6cda6');
}
function palm(x, z, s = 1) {
  const y = height(x, z) - .3, H = (5 + srnd() * 2.4) * s, a = srnd() * 6.283, lean = .5 + srnd() * 1.3, at0 = t => [x + Math.cos(a) * lean * t * t, y + H * t, z + Math.sin(a) * lean * t * t], N = 9;
  for (let i = 0; i < N; i++) { const p = at0(i / N), q = at0((i + 1) / N), v = V(q[0] - p[0], q[1] - p[1], q[2] - p[2]), L = v.length(); B.wood.geom(new THREE.CylinderGeometry(.2 * s * (1.12 - i * .035), .15 * s * (1.12 - i * .035), L, 8), new THREE.Matrix4().compose(V((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize()), V(1, 1, 1)), i & 1 ? '#8f7250' : '#7b6042'); }
  solid(x - .2, y, z - .2, x + .2, y + H * .7, z + .2, 'wood'); trunks.push([x, z, s * .8]); const [tx, ty, tz] = at0(1), P = [], C = ['#6f7a3a', '#86883f', '#5f6d36', '#94904a'];
  for (let f = 0; f < 15; f++) {
    const b = f / 15 * 6.283 + srnd() * .3, up = f % 3 === 0 ? 1.05 : f % 3 === 1 ? .55 : .1, L = (2.5 + srnd() * .8) * s, c = Math.cos(b), n = Math.sin(b), pt = t => V(tx + c * L * t * (1 - .12 * t), ty + L * (up * t - (.75 + up * .55) * t * t), tz + n * L * t * (1 - .12 * t)), pos = [];
    for (let i = 0; i < 13; i++) { const t = .07 + i / 13 * .93, p = pt(t), q = pt(Math.min(1, t + .05)), w = .52 * s * Math.sin(Math.min(1, t * 1.25 + .12) * 2.6) + .1, e = pt(Math.min(1.08, t + .16)); for (const k of [-1, 1]) pos.push(p.x, p.y, p.z, q.x, q.y, q.z, e.x - n * w * k, e.y - w * .42, e.z + c * w * k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) { if (nn.getY(i) < 0) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); } B.leaf.geom(g, null, C[srnd() * 4 | 0]);
  }
  for (let i = 0; i < 5; i++) B.plain.ball(tx + Math.cos(i * 1.26) * .22 * s, ty - .2 * s, tz + Math.sin(i * 1.26) * .22 * s, .13 * s, '#a5672c', 1, 1.5, 1);
}
function stall(x, z, ax, c) { const y = height(x, z), w = ax ? 2.2 : 3.4, d = ax ? 3.4 : 2.2; for (const a of [-1, 1]) for (const b of [-1, 1]) B.wood.cyl(x + a * w / 2, y + 1.2, z + b * d / 2, .05, .05, 2.4 + (ax ? a : b) * .3, '#7a5a3a', 0, 0, 0, 6); for (let i = 0; i < 5; i++) { const o = (i - 2) / 5; B.leaf.box(x + (ax ? 0 : o * (w + .5)), y + 2.42, z + (ax ? o * (d + .5) : 0), ax ? w + .6 : (w + .5) / 5, .03, ax ? (d + .5) / 5 : d + .6, i & 1 ? '#e9dcc0' : c, ax ? 0 : -.13, 0, ax ? .13 : 0); } block('wood', x, y, z, ax ? .9 : w * .85, .85, ax ? d * .85 : .9, '#a07b4e'); for (let i = 0; i < 4; i++) B.plain.ball(x + (ax ? srnd() * .5 - .25 : (i - 1.5) * .65), y + .93, z + (ax ? (i - 1.5) * .65 : srnd() * .5 - .25), .17, ['#c8742c', '#a83a24', '#d6b04a', '#7d8a3c'][i], 1, .8, 1); }
function ruin(x, z, w = 8, d = 7) { // roofless shell with a ragged top
  const c = MUD[srnd() * 5 | 0], side = (ax, cx, cz, L) => { const n = Math.round(L / 1.05), gap = srnd() * n | 0; for (let i = 0; i < n; i++) { if (Math.abs(i - gap) < 1.2) continue; const k = Math.max(1, Math.round(1 + 1.2 * Math.sin(i * 1.3 + x) + srnd() * 1.6)); for (let j = 0; j < k; j++) { const o = -L / 2 + (i + .5) * L / n; ax ? chunk('plaster', cx, j * 1.02, cz + o, .4, 1.02, L / n, c) : chunk('plaster', cx + o, j * 1.02, cz, L / n, 1.02, .4, c); } } };
  side(0, x, z - d / 2, w); side(0, x, z + d / 2, w); side(1, x - w / 2, z, d); side(1, x + w / 2, z, d); for (let i = 0; i < 9; i++) { const a = srnd() * 6.3, q = srnd() * 5; B.plaster.box(x + Math.cos(a) * q, .12, z + Math.sin(a) * q, .3 + srnd() * .5, .3, .3 + srnd() * .4, c, srnd(), srnd() * 3, srnd()); }
}
function desertMap() {
  { const { x, z } = FLAGS[0]; // oasis
    const w = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(6.4, 1, 4.6), new THREE.MeshStandardMaterial({ color: '#2f7476', roughness: .06, metalness: .35 })); w.position.set(x + 7, .06, z - 7); w.receiveShadow = true; scene.add(w);
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; B.concrete.ball(x + 7 + Math.cos(a) * 6.5, .05, z - 7 + Math.sin(a) * 4.7, .4 + srnd() * .25, '#c2a47c', 1.2, .6, 1); }
    adobe(x - 14, z - 5, 9, 7, { e: [door(1), win(-2)], n: [win(-2), win(2)], s: [win(0)], we: [door(-1)], stairs: { side: 's', at: -2.5 } }); adobe(x + 12, z + 12, 10, 8, { h: 3.5, we: [door(0)], n: [win(-3), door(1.5)], s: [win(2)], e: [win(0)], dome: 2.2 }); adobe(x - 8, z + 17, 8, 6, { n: [door(-1.5), win(2)], e: [win(0)], we: [win(0)], s: [win(0)] }); adobe(x + 21, z - 4, 6, 6, { we: [door(0)], s: [win(0)], n: [win(0)] });
    for (const [a, b, c] of [[-1, -9, 1.1], [1.5, -13, .95], [7, -13.5, 1.15], [13.5, -12, 1], [15, -6.5, 1.1], [12.5, -1.5, .9], [2, -2.5, .85], [-5, 9, 1], [4, 9, 1.1], [-18, 6, 1], [-6, -17, 1], [20, 4, 1.05], [-21, -12, 1.1], [3, 21, 1]]) palm(x + a, z + b, c);
    stall(x - 6, z + 2, 1, '#b5452c'); stall(x + 3, z + 6.5, 0, '#2f6f86'); for (const [a, b] of [[-3, -5], [5, 1.5], [-7, -10]]) crate(x + a, z + b, 1.3); bags(x - 2, z + 5, 0); bags(x - 9, z + 6.5, 1); bags(x + 3, z - 18, 0); barrel(x - 8, z - 1); barrel(x + 6, z + 15); truck(x - 3, z - 23, 0); }
  { const { x, z } = FLAGS[1]; // old town
    adobe(x - 15, z - 12, 9, 8, { e: [door(1.5), win(-2)], s: [door(-1), win(2.5)], n: [win(0)], we: [win(0)], stairs: { side: 'n', at: 3 } }); adobe(x + 14, z - 12, 8, 9, { we: [door(0), win(-3)], s: [win(0)], e: [win(1)], n: [door(1)], h: 3.7, dome: 2.4 }); adobe(x - 14, z + 13, 10, 7, { e: [door(0)], n: [win(-3), win(0)], we: [door(1)], s: [win(2)] }); adobe(x + 14, z + 12, 9, 8, { we: [door(-1), win(2)], n: [door(2)], e: [win(0)], s: [win(0)], stairs: { side: 's', at: -2.5 } });
    adobe(x - .5, z - 24, 8, 6, { s: [door(1), win(-2)], n: [win(0)], e: [door(0)], we: [win(0)] }); adobe(x + 1, z + 25, 9, 6, { n: [door(-2), win(1.5)], s: [win(0)], e: [win(0)], we: [door(0)], h: 3.6 }); adobe(x + 27, z + .5, 6, 8, { we: [door(1.5), win(-2)], n: [win(0)], s: [win(0)], e: [door(-1)] }); adobe(x - 27, z + 1, 6, 8, { e: [door(-1.5), win(2)], n: [win(0)], s: [win(0)], we: [door(1)], dome: 1.9 });
    adobe(x + 23.5, z - 21, 4, 4, { h: 6.6, s: [door(0), [0, .9, 4.4, 5.6]], n: [[0, .9, 4.4, 5.6]], e: [[0, .9, 4.4, 5.6]], we: [[0, .9, 4.4, 5.6]], dome: 1.5 }); // minaret-like watch tower
    wall('plaster', 0, x + 1, z - 16.5, 7, 2.2, 0, [[0, 2.4, 0, 2.2]], MUD[1]); wall('plaster', 1, x - 7.5, z + 8, 4, 1.7, 0, [[-.5, 1, .8, 1.7]], MUD[3]); wall('plaster', 1, x + 21, z + 10, 6, 2, 0, [], MUD[0]);
    B.concrete.cyl(x, .45, z + 3, 1.5, 1.6, .9, '#c9ac82', 0, 0, 0, 20).cyl(x, .86, z + 3, 1.2, 1.2, .1, '#2b2a28', 0, 0, 0, 20); for (const k of [-1, 1]) B.wood.cyl(x + k * 1.4, 1.5, z + 3, .08, .08, 2.6, '#7a5a3a', 0, 0, 0, 7); B.wood.cyl(x, 2.7, z + 3, .1, .1, 3.2, '#7a5a3a', 0, 0, Math.PI / 2, 8); B.wood.cyl(x, 2.7, z + 3, .24, .24, .8, '#8f6e48', 0, 0, Math.PI / 2, 10); solid(x - 1.5, 0, z + 1.5, x + 1.5, .95, z + 4.5);
    stall(x - 6.5, z - 5.5, 1, '#b5452c'); stall(x + 7, z + 4, 1, '#c98b2e'); stall(x + 3, z - 9.5, 0, '#2f6f86'); stall(x - 4, z + 11, 0, '#7f3b56'); bags(x + 6, z - 3.5, 1); bags(x - 6, z + 2.5, 1); bags(x + 2, z + 8.5, 0); crate(x - 3, z - 11, 1.3); crate(x + 8.3, z + 9.5, 1.2); barrel(x + 9, z - 5); barrel(x - 9.3, z - 3); truck(x - 9, z + 21, 0); for (const [a, b] of [[-8, -19], [9, 19], [21, -9], [-21, 10], [-20, -20]]) palm(x + a, z + b); }
  { const { x, z } = FLAGS[2], c = '#d6b283'; // fort
    const gate = q => [q, 5.4, 0, 5]; wall('plaster', 0, x, z - 18, 38, 4, 0, [gate(-6), [13, 2.4, 0, 5]], c, .7); wall('plaster', 0, x, z + 18, 38, 4, 0, [gate(3), [-14, 2, 1, 5]], c, .7); wall('plaster', 1, x - 19, z, 36, 4, 0, [gate(1)], c, .7); wall('plaster', 1, x + 19, z, 36, 4, 0, [gate(-4), [12, 2.2, .9, 5]], c, .7);
    for (const a of [-1, 1]) for (const b of [-1, 1]) adobe(x + a * 19, z + b * 18, 4.6, 4.6, { h: 5.8, color: c, [b < 0 ? 's' : 'n']: [door(0), [0, .9, 3.8, 5]], [b < 0 ? 'n' : 's']: [[0, .9, 3.8, 5]], e: [[0, .9, 3.8, 5]], we: [[0, .9, 3.8, 5]] });
    adobe(x + 10.5, z - 9.5, 11, 8, { h: 4, color: '#dcbd8f', we: [door(1)], s: [door(-2.5), win(2.5)], n: [win(-2), win(2)], e: [win(0)], stairs: { side: 's', at: 4 } }); adobe(x - 11, z + 10, 8, 7, { n: [door(1), win(-2)], e: [door(-1)], s: [win(0)], we: [win(0)], dome: 2.1 });
    container(x - 12, z - 10, 0, '#c08a4a'); container(x + 12, z + 9, 1, '#8d7a5a'); for (const [a, b] of [[-6, -4], [6, 5], [-4, 7], [3, -8], [-14, -4]]) crate(x + a, z + b, 1.35); crate(x + 6, z + 6.4, 1.1); bags(x + 1, z + 5, 0); bags(x - 6, z + 1, 1); bags(x + 7, z - 1, 1); barrel(x + 5, z - 4); barrel(x - 8, z + 4); barrel(x + 14, z + 1); barrier(x - 6, z - 24, 0); barrier(x - 25, z + 2, 1); }
  for (const [x, z] of RUINS) { ruin(x, z, 6 + srnd() * 3, 6 + srnd() * 2); if (srnd() < .7) palm(x + 6.5, z - 5); crate(x + 1, z + .5, 1.2); }
}

/* ---------- countryside map: buildings ---------- */
function kit(name, x, z, rot = 0, hp = .6) { // a downloaded building, cut into breakable cells; rot = quarter turns
  const K = KIT[name], y0 = height(x, z), c = [1, 0, -1, 0][rot], n = [0, 1, 0, -1][rot], X = (a, b) => a * c + b * n, Z = (a, b) => b * c - a * n; let w = 0, d = 0, hh = 0;
  const H = { parts: [], extra: [], x, z, kit: name }; houses.push(H); const low = [], high = [];
  for (const [R, boxes] of K.cells) {
    const vr = R.map(([m, at, cnt]) => { const q = K.parts[m], b = B[`${name}_${m}`], a = b.p.length; for (let i = at; i < at + cnt; i++) { const px = q.p[i * 3] / 1000, py = q.p[i * 3 + 1] / 1000, pz = q.p[i * 3 + 2] / 1000, nx = q.n[i * 3] / 127, nz = q.n[i * 3 + 2] / 127; b.p.push(x + X(px, pz), y0 + py, z + Z(px, pz)); b.n.push(X(nx, nz), q.n[i * 3 + 1] / 127, Z(nx, nz)); b.u.push(q.u[i * 2], q.u[i * 2 + 1]); b.c.push(1, 1, 1); } return [`${name}_${m}`, a, cnt * 3]; });
    const S = boxes.map(b => { const x0 = X(b[0], b[2]), x1 = X(b[3], b[5]), z0 = Z(b[0], b[2]), z1 = Z(b[3], b[5]); w = Math.max(w, Math.abs(x0) * 2, Math.abs(x1) * 2); d = Math.max(d, Math.abs(z0) * 2, Math.abs(z1) * 2); hh = Math.max(hh, b[4]); const s = solid(x + Math.min(x0, x1), y0 + b[1], z + Math.min(z0, z1), x + Math.max(x0, x1), y0 + b[4], z + Math.max(z0, z1), 'wood'); s.vr = []; s.color = name === 'barn' ? '#7c3024' : '#8d7f6c'; s.house = H; return s; });
    if (!S.length) S.push(Object.assign(solid(x, -90, z, x + .01, -89.9, z + .01, 'wood'), { color: '#8d7f6c', house: H })); S[0].vr = vr; if (S.length > 1) for (const s of S) s.kin = S;
    const my = Math.max(...S.map(s => s.y1)) - y0; (my > .5 && Math.min(...S.map(s => s.y0)) - y0 < 2.4 ? low : high).push(S[0]);
  }
  H.parts = low; H.walls = low.length; H.extra = high; H.w = w; H.d = d; H.h = hh;
}
const WIN = '#a58a6c', SH = ['#7fa886', '#b07a60', '#7d9cbd', '#b8a274'];
function cottage(x, z, w, d, o) { // brick house with tiled roof, window frames, shutters and a furnished room
  house(x, z, w, d, { roof: 'gable', ...o }); const b = houses[houses.length - 1], sc = SH[srnd() * 4 | 0];
  const frames = (ax, px, pz, dir, L) => { for (const [c, W, lo, hi] of L) { const at = (u, v, t, sx, sy, col) => ax ? B.wood.box(px + t * dir, v, pz + c + u, .1, sy, sx, col) : B.wood.box(px + c + u, v, pz + t * dir, sx, sy, .1, col), H = hi - lo, m = (lo + hi) / 2;
    spare(b, 'wood', () => { at(-W / 2, m, .04, .12, H, WIN); at(W / 2, m, .04, .12, H, WIN); at(0, hi, .04, W + .2, .14, WIN); if (lo > .3) { at(0, lo - .02, .1, W + .3, .1, '#a89880'); at(0, m, 0, .05, H, '#d9d0c0'); for (const k of [-1, 1]) at(k * (W / 2 + .36), m, .13, .6, H + .06, sc); } }, WIN); } };
  frames(0, x, z - d / 2 - .15, -1, o.n || []); frames(0, x, z + d / 2 + .15, 1, o.s || []); frames(1, x - w / 2 - .15, z, -1, o.we || []); frames(1, x + w / 2 + .15, z, 1, o.e || []);
  spare(b, 'wood', () => { B.wood.box(x, .115, z, w - .3, .04, d - .3, '#a98c68'); for (let i = 0; i < 3; i++) B.wood.box(x + (i - 1) * w * .3, 3.08, z, .16, .2, d - .3, '#6b4f38'); }, '#a98c68');
  spare(b, 'stone', () => { B.stone.box(x + w * .28, 4.9, z + .6, .8, 2.7, .8, '#b98a74', 0, 0, 0, .5); B.stone.box(x, .22, z - d / 2 - .06, w + .3, .44, .32, '#cfc6b8', 0, 0, 0, .3); }, '#a08070');
  const f = o.fx ?? 1, q = o.fz ?? 1, put = (m, X, Y, Z, W, H, D, c) => { const s = chunk(m, x + X * f, Y, z + Z * q, W, H, D, c); s.soft = true; return s; }; // furniture stands away from the doors
  const X = w / 2 - .75, Z = d / 2 - .75; put('wood', X, .12, -Z + .4, 1, .5, 2, '#8a6a48'); B.sack.box(x + X * f, .68, z + (-Z + .4) * q, .95, .14, 1.9, '#d8d2c4'); put('wood', -X, .12, -Z, .6, 1.9, 1.2, '#75573c'); put('wood', 0, .75, 0, 1.5, .08, .9, '#a27e55'); for (const k of [-1, 1]) for (const l of [-1, 1]) B.wood.box(x + k * .65, .44, z + l * .35, .08, .64, .08, '#75573c'); put('stone', X, .12, Z, .9, 1, .9, '#c9b8a8'); B.metal.cyl(x + X * f, 2.2, z + Z * q, .09, .09, 2.2, '#4a4440');
}
function church(x, z) {
  house(x, z, 9, 16, { m: 'stone', color: '#e2dccf', h: 5.4, roof: 'none', s: [[0, 2.2, 0, 3]], n: [[0, 1.8, 0, 2.6]], e: [[-5, 1.1, 1.6, 4.2], [-1.6, 1.1, 1.6, 4.2], [1.8, 1.1, 1.6, 4.2], [5.2, 1.1, 1.6, 4.2]], we: [[-5, 1.1, 1.6, 4.2], [-1.6, 1.1, 1.6, 4.2], [1.8, 1.1, 1.6, 4.2], [5.2, 1.7, 0, 2.4]] });
  const b = houses[houses.length - 1], rh = 4, hw = 5, L = Math.hypot(rh, hw), a = Math.atan2(rh, hw);
  spare(b, 'tile', () => { for (const k of [-1, 1]) B.tile.box(x + k * hw / 2, 5.65 + rh / 2, z, L, .14, 17, '#9c918b', 0, 0, -k * a); }, '#a8553c'); spare(b, 'stone', () => { for (const k of [-1, 1]) for (let i = 0; i < 8; i++) B.stone.box(x, 5.65 + rh * (i + .5) / 8, z + k * 8, 9.4 * (1 - (i + .5) / 8), rh / 8, .3, '#ddd6c8'); }, '#cfc6b8');
  for (let i = 0; i < 4; i++) for (const k of [-1, 1]) { chunk('wood', x + k * 2.2, .12, z - 3.5 + i * 2, 2.6, .5, .5, '#7a5a3c').soft = true; B.wood.box(x + k * 2.2, .85, z - 3.25 + i * 2, 2.6, .7, .07, '#7a5a3c'); } chunk('stone', x, .1, z - 6.2, 2, 1.05, .9, '#e6e0d4');
  const tz = z + 10.6; house(x, tz, 5, 5, { m: 'stone', color: '#dcd5c6', h: 12, roof: 'none', s: [[0, 1.8, 0, 2.7], [0, .01, 8, 8.01]].slice(0, 1), n: [[0, 1.8, 0, 2.7]], e: [[0, 1.2, 8.6, 10.8]], we: [[0, 1.2, 8.6, 10.8]] }); const t = houses[houses.length - 1];
  spare(t, 'tile', () => B.tile.geom(new THREE.ConeGeometry(4, 7.5, 4).rotateY(Math.PI / 4), new THREE.Matrix4().setPosition(x, 16, tz), '#8f8a92'), '#6f6a72'); spare(t, 'metal', () => { B.metal.box(x, 20.6, tz, .1, 1.8, .1, '#3a3836').box(x, 20.8, tz, .9, .1, .1, '#3a3836'); for (const k of [-1, 1]) { B.plain.cyl(x, 7.2, tz + k * 2.67, .95, .95, .06, '#efe9da', Math.PI / 2, 0, 0, 24); B.plain.box(x, 7.5, tz + k * 2.72, .07, .7, .04, '#222').box(x + .22, 7.2, tz + k * 2.72, .5, .07, .04, '#222'); } }, '#444');
}
function bunker(x, z, w, d, o) { // low concrete box half sunk into the ground, with firing slits
  const y = height(x, z), t = .5, h = 2.5, side = (ax, cx, cz, L, hole) => { const put = (a, b, lo, hi) => { if (b - a < .05) return; const W = b - a, c = (a + b) / 2; block('concrete', ax ? cx : cx + c, y + lo, ax ? cz + c : cz, ax ? t : W, hi - lo, ax ? W : t, '#b9b4a6'); }; if (!hole) return put(-L / 2, L / 2, -.4, h); const [c, W, lo, hi] = hole; put(-L / 2, c - W / 2, -.4, h); put(c + W / 2, L / 2, -.4, h); if (lo > .2) put(c - W / 2, c + W / 2, -.4, lo); put(c - W / 2, c + W / 2, hi, h); };
  const slit = L => [0, L * .55, 1.15, 1.6]; side(0, x, z - d / 2, w, o === 'n' ? [0, 1.5, 0, 2.2] : slit(w)); side(0, x, z + d / 2, w, o === 's' ? [0, 1.5, 0, 2.2] : slit(w)); side(1, x - w / 2, z, d, o === 'w' ? [0, 1.5, 0, 2.2] : slit(d)); side(1, x + w / 2, z, d, o === 'e' ? [0, 1.5, 0, 2.2] : slit(d)); block('concrete', x, y + h, z, w + 1.1, .55, d + 1.1, '#aaa595'); }
function plankfence(x0, z0, x1, z1) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 1.9), a = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), y = height(x, z), W = L / n, vr = track('wood', () => { for (const k of [.45, .85]) B.wood.box(x, y + k, z, W, .13, .04, '#a08c70', 0, a, (srnd() - .5) * .05); B.wood.box(x - Math.cos(a) * W / 2, y + .5, z + Math.sin(a) * W / 2, .12, 1.15, .12, '#7d6a50', 0, a); }), hx = Math.abs(Math.cos(a)) * W / 2 + .06, hz = Math.abs(Math.sin(a)) * W / 2 + .06, b = solid(x - hx, y, z - hz, x + hx, y + .95, z + hz, 'wood'); b.vr = [vr]; b.soft = true; b.color = '#a08c70'; } }
function stonewall(x0, z0, x1, z1, h = 1.1) { const ax = Math.abs(z1 - z0) > Math.abs(x1 - x0), L = ax ? z1 - z0 : x1 - x0, n = Math.max(1, Math.round(Math.abs(L) / 1.4)); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), H = h * (.85 + srnd() * .25), W = Math.abs(L) / n; chunk('stone', x, height(x, z) - .15, z, ax ? .45 : W, H + .15, ax ? W : .45, '#cbc3b2'); } }
function bale(x, z) { const y = height(x, z), a = srnd() * 3.1, s = track('sack', () => { B.sack.cyl(x, y + .72, z, .78, .78, 1.3, '#d9bb62', Math.PI / 2, a, 0, 16); }), b = solid(x - .72, y, z - .72, x + .72, y + 1.45, z + .72, 'dirt'); b.vr = [s]; b.color = '#d9bb62'; b.soft = true; }
function stack(x, z) { const y = height(x, z); const s = track('sack', () => { B.sack.geom(new THREE.SphereGeometry(1.7, 12, 8), new THREE.Matrix4().makeScale(1, 1.25, 1).setPosition(x, y + .7, z), '#c9aa58'); }), b = solid(x - 1.2, y, z - 1.2, x + 1.2, y + 2.3, z + 1.2, 'dirt'); b.vr = [s]; b.color = '#c9aa58'; b.soft = true; }
function hedgehog(x, z) { const y = height(x, z) + .55, a = srnd() * 3; for (const [p, q, r] of [[.6, a, .75], [-.6, a + 2.1, .75], [.2, a + 1, -.75]]) B.metal.box(x, y, z, .14, 2, .14, '#6b4e3e', p, q, r); solid(x - .5, y - .5, z - .5, x + .5, y + .5, z + .5, 'metal'); }
function wire(x0, z0, x1, z1) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 2.2), a = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), y = height(x, z); B.wood.cyl(x, y + .5, z, .04, .05, 1.2, '#5d4a38', srnd() * .3 - .15, 0, srnd() * .3 - .15, 5); if (i < n) for (let k = 0; k < 4; k++) B.metal.box(x + (x1 - x0) / n / 2, height(x + (x1 - x0) / n / 2, z + (z1 - z0) / n / 2) + .2 + k * .25, z + (z1 - z0) / n / 2, L / n, .018, .018, '#6b5a50', srnd(), a, (srnd() - .5) * .22); } }
function pole(x, z, nx, nz) { const y = height(x, z); B.wood.cyl(x, y + 3.6, z, .09, .14, 7.4, '#6b5844', 0, 0, 0, 7); const a = nx === undefined ? 0 : Math.atan2(-(nz - z), nx - x); B.wood.box(x, y + 6.7, z, .1, .12, 1.7, '#6b5844', 0, a); solid(x - .13, y, z - .13, x + .13, y + 7, z + .13, 'wood'); if (nx !== undefined) { const y2 = height(nx, nz), D = Math.hypot(nx - x, nz - z); for (const k of [-.7, .7]) for (let i = 0; i < 6; i++) { const t = (i + .5) / 6, f = u => lerp(y, y2, u) + 6.8 - Math.sin(Math.PI * u) * .9, p = f(i / 6), q = f((i + 1) / 6); B.metal.box(lerp(x, nx, t) + Math.sin(a) * k, (p + q) / 2, lerp(z, nz, t) + Math.cos(a) * k, D / 6, .022, .022, '#2c2a28', 0, a, Math.atan2(q - p, D / 6)); } } }
function sign(x, z, a) { const y = height(x, z); B.wood.cyl(x, y + 1.2, z, .05, .06, 2.4, '#6b5844', 0, 0, 0, 6); for (const [k, q] of [[2.1, a], [1.75, a + 1.9]]) B.wood.box(x + Math.cos(q) * .45, y + k, z - Math.sin(q) * .45, 1.1, .26, .05, '#cdb88f', 0, q); }
function well(x, z) { B.stone.cyl(x, .45, z, 1.05, 1.1, .95, '#c9c0b0', 0, 0, 0, 16).cyl(x, .9, z, .8, .8, .1, '#1d2422', 0, 0, 0, 16); for (const k of [-1, 1]) B.wood.box(x + k * .95, 1.6, z, .13, 1.7, .13, '#6b4f38'); for (const k of [-1, 1]) B.tile.box(x, 2.65, z + k * .45, 2.5, .07, 1.1, '#e8dcd4', k * .6); B.wood.cyl(x, 1.9, z, .1, .1, 1.8, '#7a5a3a', 0, 0, Math.PI / 2, 8); solid(x - 1, 0, z - 1, x + 1, .95, z + 1); }
function cart(x, z, a = 0) { const y = height(x, z), b = new Batch(); b.box(0, .85, 0, 2.6, .1, 1.3, '#8a6b4a').box(0, 1.1, .65, 2.6, .45, .06, '#7a5c3e').box(0, 1.1, -.65, 2.6, .45, .06, '#7a5c3e').box(2, .7, .4, 1.7, .08, .08, '#6b4f38', 0, 0, .2).box(2, .7, -.4, 1.7, .08, .08, '#6b4f38', 0, 0, .2); for (const k of [-1, 1]) b.cyl(-.2, .55, k * .8, .55, .55, .08, '#5b4532', Math.PI / 2, 0, 0, 14); const s = B.wood.c.length; B.wood.geom(b.build(), new THREE.Matrix4().makeRotationY(a).setPosition(x, y, z), '#fff'); for (let i = 0; i < b.c.length; i++) B.wood.c[s + i] = b.c[i]; const w = Math.abs(Math.cos(a)) > .7 ? 1.4 : .8; solid(x - w, y, z - (2.2 - w), x + w, y + 1.3, z + (2.2 - w), 'wood'); }
const riverLine = []; if (BIG) for (let i = 1; i < FM.RIVER.length; i++) { const a = FM.RIVER[i - 1], b = FM.RIVER[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = lerp(a[0], b[0], k / n), z = lerp(a[1], b[1], k / n); riverLine.push([x - 3.2 * Math.sin(z * .06) - 2 * Math.sin(z * .021 + x * .03), z]); } }

function fieldMap() {
  { const { x, z } = FLAGS[0]; // farm
    kit('barn', x - 17, z - 8, 0); kit('barn', x + 20, z + 14, 1); cottage(x + 9, z - 22, 11, 8, { color: '#f1e4cc', s: [door(1), win(-3)], n: [win(-2.5), win(2.5)], e: [win(0)], we: [door(-1)] }); kit('cot', x - 5, z + 24, 2); cottage(x + 24, z - 8, 7, 7, { color: '#d9b79a', we: [door(0)], n: [win(0)], s: [win(0)], e: [win(0)] });
    for (const [a, b] of [[-4, 9], [-2.2, 9.6], [-3, 11], [8, 5], [10, 4], [-8, -14], [6, -8]]) bale(x + a, z + b); cart(x + 5, z + 9, .3); crate(x - 6, z - 5, 1.2); crate(x + 5, z - 13, 1.3); barrel(x + 15, z - 16); barrel(x - 12, z + 3); truck(x - 2, z - 15, 0); bags(x + 3, z + 4, 0); bags(x - 5, z + 2, 1); bags(x + 9, z - 3, 1);
    plankfence(x - 24, z + 32, x + 14, z + 34); plankfence(x + 32, z - 26, x + 34, z + 6); plankfence(x - 6, z - 34, x + 26, z - 33); well(x + 1.5, z - 7.5); }
  { const { x, z } = FLAGS[1]; // west village: the road runs along x - 14
    kit('shop', x - 29, z + 3, 0); cottage(x - 28, z - 20, 10, 8, { color: '#efd8b4', e: [door(1.5), win(-2)], s: [win(0)], n: [win(2)], we: [win(0)], fx: -1 }); cottage(x - 28, z + 24, 10, 8, { color: '#dfd9cc', e: [door(-1), win(2.2)], n: [door(1)], s: [win(0)], we: [win(0)], fx: -1, fz: 1 });
    cottage(x + 1, z - 27, 10, 8, { color: '#e8c9a6', s: [door(-1.5), win(2)], we: [door(1)], n: [win(0)], e: [win(0)] }); church(x + 25, z - 4); cottage(x - 2, z + 25, 9, 8, { color: '#cfd4c6', n: [door(1), win(-2)], e: [door(-1)], s: [win(0)], we: [win(0)], fz: -1 }); kit('cot', x + 17, z + 26, 2);
    stonewall(x - 8, z - 18, x - 8, z - 9); stonewall(x + 10, z - 24, x + 18, z - 24); stonewall(x + 6, z + 16, x + 14, z + 16); stonewall(x - 21, z - 13, x - 21, z - 7); well(x + 8, z - 9); cart(x - 5, z + 12, 1.2); truck(x + 9, z + 8, 1); bags(x + 5, z + 3, 1); bags(x - 6, z - 4, 1); bags(x + 1, z + 8, 0); bags(x - 1, z - 10, 0); crate(x - 7, z + 6, 1.2); crate(x + 11, z - 2, 1.3); barrel(x - 19.5, z + 13); barrel(x + 13, z + 19); plankfence(x + 30, z + 14, x + 34, z + 28); bale(x + 12, z + 32); bale(x + 10.5, z + 33); }
  { const { x, z } = FLAGS[4]; // east village: the road passes south of the square
    cottage(x - 24, z + 1, 9, 8, { color: '#f0dcc0', e: [door(0), win(2.6)], n: [win(0)], s: [win(0)], we: [win(0)], fx: -1 }); cottage(x - 21, z - 22, 10, 8, { color: '#d8bba0', s: [door(1), win(-2.5)], e: [door(0)], n: [win(0)], we: [win(0)], fz: -1 }); kit('shop', x + 3, z - 29, 3); cottage(x + 24, z - 20, 9, 9, { color: '#d5d8ca', we: [door(1), win(-2)], s: [win(0)], n: [win(0)], e: [win(0)] });
    cottage(x - 18, z + 36, 10, 8, { color: '#e9cfa8', n: [door(1), win(-2.5)], e: [door(-1)], s: [win(0)], we: [win(0)], fz: -1 }); kit('barn', x + 21, z + 29, 1); kit('cot', x + 23, z - 3, 1);
    stonewall(x - 14, z - 10, x - 14, z - 2); stonewall(x - 10, z + 14, x - 1, z + 14); stonewall(x + 12, z + 20, x + 19, z + 20); well(x - 8, z - 9); cart(x + 9, z - 13, 0); truck(x - 6, z + 8, 0); bags(x + 5, z + 5, 1); bags(x - 6, z + 1, 1); bags(x + 1, z - 7, 0); crate(x + 9, z + 3, 1.3); crate(x + 10.4, z + 3.2, 1); barrel(x + 13, z + 8); bale(x + 10, z + 36); bale(x + 8.4, z + 35.2); bale(x + 12, z + 35); plankfence(x - 34, z + 29, x - 33, z + 40); }
  { const { x, z } = FLAGS[2]; // trench line
    bunker(x + 3, z + 5, 6, 4.4, 's'); bunker(x - 24, z + 3, 5, 5, 'e'); bunker(x + 24, z - 34, 6, 5, 's'); ruin(x + 38, z + 14, 9, 7); ruin(x - 34, z - 46, 8, 8); ruin(x + 20, z + 42, 8, 7); truck(x - 16, z - 6, 1); truck(x + 34, z - 22, 0); for (const [a, b, c] of [[-8, -7, 0], [9, -9, 0], [-13, 10, 1], [14, 5, 1], [30, 8, 1], [-30, 14, 0], [16, 34, 0], [-20, 34, 0]]) bags(x + a, z + b, c, 6);
    for (const [a, b] of [[-46, 6], [-49, 12], [-44, 14], [44, -8], [47, -13], [42, 0], [-52, -4], [50, 6]]) hedgehog(x + a, z + b); wire(x - 98, z - 60, x - 96, z - 6); wire(x - 97, z + 4, x - 94, z + 7); wire(x - 95, z + 27, x - 93, z + 60); wire(x - 52, z + 76, x + 4, z + 77); wire(x + 10, z + 77, x + 52, z + 74); for (const [a, b] of [[-10, 16], [6, 12], [18, -8], [-4, -9]]) crate(x + a, z + b, 1.2); barrel(x + 12, z + 10);
    for (const L of FM.TRENCH) for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], [bx, bz] = L[i], D = Math.hypot(bx - ax, bz - az), n = Math.floor(D / 1.25), a = Math.atan2(-(bz - az), bx - ax), nx = -(bz - az) / D, nz = (bx - ax) / D; for (let k = 1; k < n; k++) { const t = (k + .5) / n, X = lerp(ax, bx, t), Z = lerp(az, bz, t); if (FM.roadD(X, Z) < 6.2) continue; const y = height(X, Z); B.wood.box(X, y + .04, Z, 1.15, .06, .62, k & 1 ? '#8d7557' : '#7c664a', 0, a, (srnd() - .5) * .04); for (const s of [-1, 1]) { const px = X + nx * .84 * s, pz = Z + nz * .84 * s; if (FM.TRENCH.some(M => M !== L && M.some((q, j) => j && ((m, o) => { const U = o[0] - m[0], W = o[1] - m[1], u = clamp(((px - m[0]) * U + (pz - m[1]) * W) / (U * U + W * W), 0, 1); return Math.hypot(px - m[0] - U * u, pz - m[1] - W * u) < 1.3; })(M[j - 1], q)))) continue; B.wood.box(px, y + .66, pz, 1.22, 1.3, .06, ['#84694c', '#745b41', '#92775a'][(k + i) % 3], s * -.1 * 0, a, (srnd() - .5) * .03); if (srnd() < .3) { const s0 = B.sack.p.length; for (let u = -1; u < 2; u++) B.sack.ball(X + nx * 1.55 * s + Math.cos(a) * u * .6, height(X + nx * 1.55 * s, Z + nz * 1.55 * s) + .12, Z + nz * 1.55 * s - Math.sin(a) * u * .6, .34, ['#b89c6c', '#ab8f60', '#c2a878'][u + 1], 1, .5, .85); } } } } }
  { const { x, z } = FLAGS[3]; // bridge
    bunker(x - 8, z - 9, 6, 5, 'e'); cottage(x + 15, z - 7, 9, 8, { color: '#e3cdaa', we: [door(1), win(-2)], s: [door(0)], n: [win(0)], e: [win(0)] }); kit('cot', x + 8, z + 17, 2); for (const [a, b, c] of [[-4, 4, 0], [5, -5, 1], [-10, 1, 1], [3, 8, 0], [-16, -13, 1]]) bags(x + a, z + b, c, 6); crate(x + 6, z + 3, 1.3); crate(x - 5, z + 9, 1.2); barrel(x + 8, z - 13); truck(x + 1, z - 15, 0); hedgehog(x - 13, z - 17); hedgehog(x - 60, z + 1); bags(x - 58, z + 6, 1, 6); }
  for (const [cx, cz, a] of [[riverAt(-122), -122.5, Math.atan2(28, 75)], [riverAt(63), 63, Math.atan2(-60, 100)]]) { // stone bridges
    const c = Math.cos(a), n = Math.sin(a); for (let i = -9; i <= 9; i++) for (const s of [-1, 1]) { const x = cx + c * i * 1.15 + n * s * 3.75, z = cz - n * i * 1.15 + c * s * 3.75; B.stone.box(x, -.35, z, 1.18, 2.7, .5, '#cfc7b6', 0, a, 0, .5); B.stone.box(x, 1.04, z, 1.2, .14, .62, '#ddd6c6', 0, a); solid(x - .45, -2, z - .45, x + .45, 1.1, z + .45); } for (const s of [-1, 1]) B.plain.box(cx + n * s * 4.02, -.95, cz + c * s * 4.02, 5, 1.1, .06, '#1a1f1f', 0, a); }
  for (const L of FM.ROADS.slice(0, 5)) for (let i = 1, last = null, k = 0; i < L.length; i++) { const [ax, az] = L[i - 1], [bx, bz] = L[i], D = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(D / 34)), ox = -(bz - az) / D * 6.4, oz = (bx - ax) / D * 6.4; for (let q = 0; q < n; q++) { const x = lerp(ax, bx, (q + .5) / n) + ox, z = lerp(az, bz, (q + .5) / n) + oz; if (Math.abs(x) > 480 || FM.riverD(x, z) < 11 || FM.trenchD(x, z) < 4 || overlap(x, height(x, z) + .1, z, .6, height(x, z) + 7, () => true) || Math.hypot(x, z) < 60) { last = null; continue; } if (last) pole(last[0], last[1], x, z); last = [x, z]; } if (last && i === L.length - 1) pole(...last); }
  sign(-157, 27, .2); sign(8, 28, -1); sign(88, -104, .5); sign(233, 101, .4); sign(-255, -26, 2.4);
  for (const [x, z, a] of [[-205, -8, 0], [-60, 20, 1], [60, 38, 1], [195, 104, 0], [320, 32, 1], [-320, 12, 1], [60, -92, 0], [205, -128, 1], [-150, 60, 0], [-262, -110, 0]]) { bags(x, z + (a ? 6 : 0), a, 6); barrier(x + (a ? 0 : 5), z, a); }
  truck(-190, 9, 0); truck(292, 58, 1); truck(98, 52, 0); truck(-340, 12, 0); cart(-155, 210, 1.4); cart(330, -118, .2); cart(-268, -140, 1.5);
  let i = 0, g = 0; while (i < 130 && g++ < 6000) { const x = srnd() * 900 - 450, z = srnd() * 900 - 450, k = FM.ground(x, z); if (k === 'stubble' && !near(x, z, 3)) { srnd() < .72 ? bale(x, z) : stack(x, z); i++; } }
  i = g = 0; while (i < 70 && g++ < 3000) { const x = srnd() * 900 - 450, z = srnd() * 900 - 450, k = FM.ground(x, z); if ((k === 'wood' || k === 'bank') && FM.riverD(x, z) > 4 && !near(x, z, 3)) { rock(x, z, .6 + srnd() * 1.2); i++; } }
  forest();
}
const near = (x, z, r) => { const y = height(x, z); return overlap(x, y - 1, z, r, y + 4, () => true) || PADS.some((p, i) => i !== 2 && Math.hypot(x - p.x, z - p.z) < p.r * .5) || FM.trenchD(x, z) < 3; };
const riverAt = z => { let b = riverLine[0]; for (const p of riverLine) if (Math.abs(p[1] - z) < Math.abs(b[1] - z)) b = p; return b[0]; };

/* ---------- countryside map: trees ---------- */
const woodsC = [], lands = [], blocks = [], pieces = []; let treeM;
function leafTex() { // one picture: broad leaves, spruce branch, bark
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const leaf = (x, y, a, s, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, s, s * .5, 0, 0, 7); g.fill(); g.restore(); };
  g.strokeStyle = '#54432f'; for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283; g.lineWidth = 5; g.beginPath(); g.moveTo(256, 256); g.quadraticCurveTo(256 + Math.cos(a) * 90, 256 + Math.sin(a) * 90 - 20, 256 + Math.cos(a + .2) * 190, 256 + Math.sin(a + .2) * 190); g.stroke(); }
  for (let i = 0; i < 1900; i++) { const a = srnd() * 6.283, r = Math.sqrt(srnd()) * (188 + 28 * Math.sin(a * 7)), v = .62 + srnd() * .5, k = srnd(); leaf(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, srnd() * 6, 7 + srnd() * 7, `rgb(${(92 + k * 40) * v | 0},${(122 + k * 22) * v | 0},${46 * v | 0})`); }
  for (let i = 0; i < 60; i++) { const y = 20 + i / 60 * 470, w = 24 + 158 * (i / 60) ** .8 * (.86 + .14 * Math.sin(i * 2.1)); for (const s of [-1, 1]) for (let k = 0; k < 26; k++) { const t = srnd(), v = .55 + srnd() * .55; g.strokeStyle = `rgb(${84 * v | 0},${112 * v | 0},${66 * v | 0})`; g.lineWidth = 2.6; const x = 712 + s * w * t; g.beginPath(); g.moveTo(x, y + t * 16); g.lineTo(x + s * (10 + srnd() * 14), y + t * 16 + 8 + srnd() * 14); g.stroke(); } }
  for (let x = 940; x < 1024; x++) { const v = 78 + 38 * Math.sin(x * .7) + srnd() * 30; g.fillStyle = `rgb(${v | 0},${v * .84 | 0},${v * .66 | 0})`; g.fillRect(x, 0, 1, 512); } for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(30,22,16,${srnd() * .5})`; g.fillRect(940 + srnd() * 84, srnd() * 512, 2 + srnd() * 5, 12 + srnd() * 40); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function treeGeo(pine, n) {
  const b = new Batch(), H = pine ? 11 : 8; b.geom(new THREE.CylinderGeometry(pine ? .05 : .1, pine ? .2 : .24, pine ? 9 : 5.4, 6, 1, true), new THREE.Matrix4().setPosition(0, pine ? 4.4 : 2.6, 0), '#fff', (i, U) => [.925 + U[i * 2] * .07, U[i * 2 + 1] * 2 % 1]);
  const card = (m, u0, u1) => { const g = new THREE.PlaneGeometry(1, 1).toNonIndexed(), a = b.p.length; b.geom(g, m, '#fff', (i, U) => [lerp(u0, u1, U[i * 2]), U[i * 2 + 1]]); for (let i = a; i < b.p.length; i += 3) { const v = V(b.p[i], (b.p[i + 1] - H * .55) * .7 + 2.6, b.p[i + 2]).normalize(); b.n[i] = v.x; b.n[i + 1] = v.y; b.n[i + 2] = v.z; } };
  const E = (x, y, z, rx, ry, rz, s, s2 = s) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(s, s2, s));
  if (pine) for (let i = 0; i < n; i++) card(E(0, 6.3, 0, 0, i / n * Math.PI, 0, 5.4, 10.8), .486, .907);
  else for (let i = 0; i < n; i++) { const t = (i + .5) / n, a = i * 2.4, r = Math.sin(Math.PI * (t * .8 + .15)) * 1.55, y = 3.6 + t * 4.2; card(E(Math.cos(a) * r, y, Math.sin(a) * r, (srnd() - .5) * 1.1, a + 1.2, (srnd() - .5) * .6, n > 14 ? 3.1 : 4), .02, .48); }
  if (pine && n > 3) for (let i = 0; i < 7; i++) { const t = i / 7, s = 4.8 * (1 - t) + .7; card(E(0, 2.5 + t * 7.6, 0, -Math.PI / 2 + .08, i * 1.3, 0, s, s), .486, .907); }
  return b.build();
}
function forest() {
  treeM = new THREE.MeshStandardMaterial({ map: leafTex(), vertexColors: false, side: THREE.DoubleSide, alphaTest: .42, roughness: 1 }); treeM.emissiveMap = treeM.map; treeM.emissive = new THREE.Color('#ffffff'); treeM.emissiveIntensity = .13; const G = [[treeGeo(0, 22), treeGeo(0, 8)], [treeGeo(1, 5), treeGeo(1, 2)]], CH = 62.5, cells = new Map();
  const add = (x, z, pine, s) => { const k = Math.floor(x / CH) * 100 + Math.floor(z / CH) + (pine ? .5 : 0); (cells.get(k) || cells.set(k, []).get(k)).push([x, height(x, z) - .15, z, s, srnd() * 6.283]); };
  for (let j = -250; j < 250; j += 3) for (let i = -250; i < 250; i += 3) { const x = (i + .5 + Math.floor(srnd() * 3) - 1) * 2 + (srnd() - .5) * 1.3, z = (j + .5 + Math.floor(srnd() * 3) - 1) * 2 + (srnd() - .5) * 1.3, w = FM.woods(x, z); if (w <= .02 || Math.abs(x) > 494 || Math.abs(z) > 494) continue; const e = w < .25; if (srnd() > (e ? .8 : .72) || FM.roadD(x, z) < 6.5 || FM.riverD(x, z) < 9 || near(x, z, .5)) continue; add(x, z, noise01(x, z) > .52, .75 + srnd() * .55); }
  let i = 0, g = 0; while (i < 260 && g++ < 9000) { const x = srnd() * 960 - 480, z = srnd() * 960 - 480, r = FM.roadD(x, z), v = FM.riverD(x, z), k = FM.ground(x, z); if (k !== 'grass' && k !== 'bank') continue; if (!((r > 5.5 && r < 9) || (v > 9 && v < 18) || srnd() < .35) || r < 5.5 || v < 9 || near(x, z, 3.2)) continue; add(x, z, srnd() < .12, .7 + srnd() * .5); i++; }
  for (let k = 0; k < 900; k++) { const a = srnd() * 4 | 0, u = srnd() * 1240 - 620, d = 512 + srnd() * 110, x = a < 2 ? u : a === 2 ? d : -d, z = a > 1 ? u : a ? d : -d; if (FM.noise(x * .012 + 5, z * .012) > .5) add(x, z, srnd() < .4, .9 + srnd() * .5); }
  const o = new THREE.Object3D(), col = new THREE.Color(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const [k, L] of cells) { const pine = Math.abs(k % 1) === .5, ms = G[pine ? 1 : 0].map((geo, lod) => { const m = new THREE.InstancedMesh(geo, treeM, L.length); m.castShadow = m.receiveShadow = !lod; scene.add(m); return m; }), mats = []; let cx = 0, cz = 0;
    L.forEach(([x, y, z, s, r], n) => { o.position.set(x, y, z); o.rotation.set(0, r, 0); o.scale.set(s, s * (.9 + (r % 1) * .25), s); o.updateMatrix(); mats.push(o.matrix.clone()); col.setHSL(pine ? .28 + (r % .3) * .1 : .2 + (r % 1) * .07, .16, pine ? .9 : .66 + (r * 7 % 1) * .16); for (const m of ms) { m.setMatrixAt(n, o.matrix); m.setColorAt(n, col); } cx += x / L.length; cz += z / L.length;
      if (Math.abs(x) < 498 && Math.abs(z) < 498) { const b = solid(x - .2, y, z - .2, x + .2, y + 5 * s, z + .2, 'wood'); b.vr = []; b.soft = true; b.color = '#6f7a3a'; b.tree = on => { for (const m of ms) { m.setMatrixAt(n, on ? mats[n] : zero); m.instanceMatrix.needsUpdate = true; } }; trunks.push([x, z, 1.1]); } });
    for (const m of ms) m.computeBoundingSphere(); woodsC.push({ ms, x: cx, z: cz }); }
}
const noise01 = (x, z) => FM.noise(x * .02 + 31, z * .02 + 7);

/* ---------- countryside map: ground, water, crops ---------- */
const uT = { value: 0 }; const uF = { value: 46 }; let cropM, cropMesh, cropKind; const slots = [], tiles = new Map(), TL = 9, TN = 15; let RT = 5;
function fieldGround() {
  const det = tex(256, (g, s) => { fill(g, s, '#bdbdbd'); speck(g, s, 9000, 60, 255, 3); for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(${srnd() < .5 ? '40,40,40' : '255,255,255'},.25)`; const x = srnd() * s, y = srnd() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + srnd() * 12 - 6, y + srnd() * 12 - 6); g.stroke(); } }); det.colorSpace = THREE.NoColorSpace;
  const gm = new THREE.MeshStandardMaterial({ map: TEX.field, roughness: 1 }), grd = SNOW ? 1 : 2; gm.onBeforeCompile = sh => { sh.uniforms.det = { value: det }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;uniform sampler2D det;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat d1=texture2D(det,vWp.xz*.46).r,d2=texture2D(det,vWp.xz*.071+.3).r,dd=length(vWp-cameraPosition);diffuseColor.rgb*=mix(1.,.45+d1*.76,.85*exp(-dd*.018))*(.6+d2*.55);'); };
  detail(gm, 'earth', { m: 2.1, k: SNOW ? 1.9 : 1.7, c: SNOW ? 1.05 : 1.15, f: 60, grd });
  const T0 = 50; for (let a = -10; a < 10; a++) for (let b = -10; b < 10; b++) {
    const x0 = a * T0, z0 = b * T0, fine = OPEN ? FM.fine(x0, z0, T0) : a > -3 && a < 2 && b > -3 && b < 2, wet = !OPEN && x0 + T0 > 80 && x0 < 200, n = fine ? 80 : wet ? 34 : 20, P = [], U = [], N = [], I = [], st = T0 / n, e = fine ? .3 : .8;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { let x = x0 + i * st, z = z0 + j * st; if (fine) { const t = FM.trenchD(x, z); if (t > .36 && t < 1.8) { const w = (t < 1.15 ? 1 : 1.34) - t; let gx = FM.trenchD(x + .04, z) - FM.trenchD(x - .04, z), gz = FM.trenchD(x, z + .04) - FM.trenchD(x, z - .04); const L = Math.hypot(gx, gz); if (L > .05) { x += gx / L * w; z += gz / L * w; } } } const y = height(x, z); P.push(x, y, z); U.push((x + 500) / 1000, 1 - (z + 500) / 1000); const q = V(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); N.push(q.x, q.y, q.z); if (i < n && j < n && !(FRONT && fine && [[0, 0], [st, 0], [0, st], [st, st]].some(q => FM.hole(x0 + i * st + q[0], z0 + j * st + q[1])))) { const k = i + j * (n + 1); I.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } }
    const I2 = []; for (let j = 0; j < n; j += 2) for (let i = 0; i < n; i += 2) { const k = i + j * (n + 1), w = 2 * (n + 1); if (FRONT && fine && [0, 1, 2].some(a => [0, 1, 2].some(b => FM.hole(x0 + (i + a) * st, z0 + (j + b) * st)))) continue; I2.push(k, k + w, k + 2, k + 2, k + w, k + w + 2); } const full = I.length;
    for (const [f, inv] of [[i => i, 0], [i => n * (n + 1) + i, 1], [i => i * (n + 1), 1], [i => i * (n + 1) + n, 0]]) { const s = P.length / 3; for (let i = 0; i <= n; i++) { const k = f(i); P.push(P[k * 3], P[k * 3 + 1] - .7, P[k * 3 + 2]); U.push(U[k * 2], U[k * 2 + 1]); N.push(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]); if (i < n) { const c = f(i), d = f(i + 1), p = s + i, q = s + i + 1; inv ? I.push(c, p, d, d, p, q) : I.push(c, d, p, d, q, p); } } } // skirts hide seams
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = new THREE.Mesh(g, gm); m.receiveShadow = true; m.renderOrder = 1; scene.add(m); const g2 = new THREE.BufferGeometry(); for (const t in g.attributes) g2.setAttribute(t, g.attributes[t]); g2.setIndex(I2.concat(I.slice(full))); lands.push({ m, hi: g, lo: g2, x: x0 + 25, z: z0 + 25 });
  }
  const K = new Map(); for (const l of lands) { l.m.matrixAutoUpdate = false; const k = Math.floor(l.x / 200) + ',' + Math.floor(l.z / 200); (K.get(k) || K.set(k, []).get(k)).push(l); }
  for (const [k, L] of K) { let n = 0, q = 0; for (const l of L) { n += l.lo.attributes.position.count; q += l.lo.index.count; } const g = new THREE.BufferGeometry(), I = new Uint32Array(q); let a = 0, b = 0; for (const [t, c] of [['position', 3], ['normal', 3], ['uv', 2]]) { const F = new Float32Array(n * c); let o = 0; for (const l of L) { F.set(l.lo.attributes[t].array, o); o += l.lo.attributes[t].array.length; } g.setAttribute(t, new THREE.BufferAttribute(F, c)); } for (const l of L) { const x = l.lo.index.array; for (let i = 0; i < x.length; i++) I[b++] = x[i] + a; a += l.lo.attributes.position.count; }
    g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, gm); m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 1; scene.add(m); const [i, j] = k.split(',').map(Number); blocks.push({ m, L, x: i * 200 + 100, z: j * 200 + 100 }); }
  if (OPEN) winterGround(det); else { const g = new THREE.PlaneGeometry(3400, 3400, 136, 136).rotateX(-Math.PI / 2), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), e = Math.max(Math.abs(x), Math.abs(z)), q = Math.hypot(x, z); P.setY(i, e < 495 ? -30 : height(x, z) + (e < 505 ? -.15 : 0) + smooth(750, 1500, q) * (30 + 60 * FM.noise(x * .003, z * .003))); U.setXY(i, (x + 500) / 1000, 1 - (z + 500) / 1000); } g.computeVertexNormals(); scene.add(new THREE.Mesh(g, gm)); }
  if (!OPEN) { const P = [], I = [], U = []; riverLine.forEach(([x, z], i) => { const a = riverLine[Math.max(0, i - 1)], b = riverLine[Math.min(riverLine.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * 8.2, nz = (b[0] - a[0]) / L * 8.2; P.push(x + nx, -.82, z + nz, x - nx, -.82, z - nz); U.push(0, i * .6, 1, i * .6); if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const w = mirror(new THREE.MeshStandardMaterial({ color: '#4d6a68', roughness: .12, metalness: .1, transparent: true, opacity: .86, side: THREE.DoubleSide }), .6); w.onBeforeCompile = sh => { sh.uniforms.uT = uT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;uniform float uT;').replace('#include <normal_fragment_maps>', 'vec2 q=vWp.xz;float t=uT;vec3 wn=normalize(vec3(sin(q.x*2.1+t*1.3)*.05+sin(q.y*3.3-t*1.9+q.x)*.05,1.,sin(q.y*1.7+t*2.2)*.06+sin(q.x*3.9+q.y*2.3+t)*.04));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);').replace('#include <opaque_fragment>', 'float fr=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);outgoingLight=mix(outgoingLight,vec3(.62,.74,.84),fr*.42);diffuseColor.a=mix(.8,.97,fr);\n#include <opaque_fragment>'); };
    const m = new THREE.Mesh(g, w); m.receiveShadow = true; scene.add(m); }
  // crops and grass near the viewer: grass, wheat, rape, fern, dry weeds
  const c = document.createElement('canvas'); c.width = 1280; c.height = 256; const g = c.getContext('2d'); for (let k = 0; k < 5; k++) { const X = k * 256, line = (x0, y0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(X + x0, y0); g.quadraticCurveTo(X + x0, (y0 + y1) / 2, X + x1, y1); g.stroke(); };
    const n = [70, 30, 24, 0, 26][k]; for (let i = 0; i < n; i++) { const x = 16 + srnd() * 224, lean = (srnd() - .5) * 60, v = .7 + srnd() * .5, C = (a, b, d) => `rgb(${a * v | 0},${b * v | 0},${d * v | 0})`; if (k === 0) line(x, 256, clamp(x + lean, 6, 250), 256 - 90 - srnd() * 130, 3.4, C(112, 134, 60)); if (k === 4) line(x, 256, clamp(x + lean, 6, 250), 256 - 60 - srnd() * 130, 2.6, C(176, 156, 96));
      if (k === 1) { const tx = clamp(x + lean * .5, 12, 244), ty = 26 + srnd() * 46; line(x, 256, tx, ty, 3, C(196, 164, 92)); g.fillStyle = C(196, 160, 86); for (let q = 0; q < 7; q++) for (const s of [-1, 1]) { g.beginPath(); g.ellipse(X + tx + s * 3.4, ty + q * 6 - 6, 3.4, 5.4, s * .5, 0, 7); g.fill(); } line(tx, ty, clamp(tx + lean * .2, 4, 252), ty - 22, 1.2, C(222, 190, 120)); }
      if (k === 2) { const tx = clamp(x + lean * .4, 16, 240), ty = 22 + srnd() * 60; line(x, 256, tx, ty, 3.6, C(104, 128, 58)); for (let q = 0; q < 24; q++) { g.fillStyle = C(...(srnd() < .3 ? [128, 138, 56] : [196, 172, 44])); g.beginPath(); g.arc(X + clamp(tx + (srnd() - .5) * 40, 5, 251), ty + srnd() * 74 - 12, 2 + srnd() * 2.8, 0, 7); g.fill(); } } }
    if (k === 3) for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + (i - 5) * .24, L = 150 + srnd() * 70, v = .7 + srnd() * .4; for (let q = 0; q < 26; q++) { const t = q / 26, x = 128 + Math.cos(a) * L * t * .75, y = 250 + Math.sin(a) * L * t + t * t * 46, w = 26 * (1 - t) * Math.min(1, t * 5 + .2); g.strokeStyle = `rgb(${84 * v | 0},${112 * v | 0},${48 * v | 0})`; g.lineWidth = 4; g.beginPath(); g.moveTo(X + clamp(x - w, 4, 252), y + 5); g.lineTo(X + x, y); g.lineTo(X + clamp(x + w, 4, 252), y + 5); g.stroke(); } } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const q = new Batch(); for (let i = 0; i < 2; i++) { const p = new THREE.PlaneGeometry(1, 1, 1, 1).toNonIndexed(); q.geom(p, new THREE.Matrix4().makeRotationY(i * 1.57 + .3).multiply(new THREE.Matrix4().makeTranslation(0, .5, 0)), '#fff'); } for (let i = 0; i < q.n.length; i += 3) { q.n[i] = 0; q.n[i + 1] = 1; q.n[i + 2] = 0; }
  const N = 121 * TN * TN; cropM = new THREE.MeshStandardMaterial({ map: t, alphaTest: .38, side: THREE.DoubleSide, roughness: 1 }); cropM.onBeforeCompile = sh => { sh.uniforms.uT = uT; sh.uniforms.uF = uF; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind;uniform float uT,uF;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x=(vMapUv.x*.98+.01+kind)/5.;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 ip=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;transformed.x+=position.y*(.09*sin(uT*1.7+ip.x*.35+ip.z*.22)+.04*sin(uT*4.1+ip.x*1.9));transformed*=1.-smoothstep(uF-10.,uF,distance(ip.xz,cameraPosition.xz));'); sh.fragmentShader = sh.fragmentShader.replace('vec3 normal = normalize( vNormal );', ''); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);'); };
  const geo = q.build(); cropKind = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); cropKind.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('kind', cropKind); cropMesh = new THREE.InstancedMesh(geo, cropM, N); cropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); cropMesh.instanceMatrix.array.fill(0); cropMesh.frustumCulled = false; cropMesh.receiveShadow = true; cropMesh.visible = !OPEN; scene.add(cropMesh); for (let i = 0; i < 121; i++) slots.push(i);
}
const KINDS = { grass: 0, bank: 0, wheat: 1, rape: 2, wood: 3, stubble: 4, plow: 4 };
function crops(p) { // plant tiles around the viewer, a few per frame
  if (OPEN) return winterView(p);
  uT.value = now; for (const w of woodsC) { const n = Math.hypot(w.x - p.x, w.z - p.z) < Q.near; w.ms[0].visible = n; w.ms[1].visible = !n; }
  const ci = Math.floor(p.x / TL), cj = Math.floor(p.z / TL); for (const [k, s] of tiles) { const i = Math.round(k / 1000), j = k - i * 1000; if (Math.abs(i - ci) > RT || Math.abs(j - cj) > RT) { tiles.delete(k); slots.push(s); cropMesh.instanceMatrix.array.fill(0, s * TN * TN * 16, (s + 1) * TN * TN * 16); up(s); } }
  let done = 0; for (let r = 0; r <= RT && done < 3; r++) for (let i = ci - r; i <= ci + r && done < 3; i++) for (let j = cj - r; j <= cj + r && done < 3; j++) { if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue; const k = i * 1000 + j; if (tiles.has(k) || !slots.length) continue; const s = slots.pop(); tiles.set(k, s); plant(i, j, s); up(s); done++; }
}
const up = s => { const n = TN * TN; for (const [a, c] of [[cropMesh.instanceMatrix, 16], [cropKind, 1]]) { a.addUpdateRange?.(s * n * c, n * c); a.needsUpdate = true; } };
function plant(i, j, s) {
  const M4 = cropMesh.instanceMatrix.array, st = TL / TN; let n = s * TN * TN; for (let a = 0; a < TN; a++) for (let b = 0; b < TN; b++, n++) {
    const h = Math.sin((i * TN + a) * 12.9898 + (j * TN + b) * 78.233) * 43758.5453, r = h - Math.floor(h), r2 = r * 97 % 1, r3 = r * 311 % 1, x = (i * TN + a + r) * st, z = (j * TN + b + r2) * st, o = n * 16, k = Math.abs(x) < 520 && Math.abs(z) < 520 ? FM.ground(x, z) : 'grass'; let K = KINDS[k], q = 0; if (K !== undefined) { q = [.34, 1.02, 1.12, .6, .42][K] * (.8 + r3 * .4); if (k === 'grass' && FM.noise(x * .08, z * .08) > .62) q *= 1.7; if (k === 'plow' && r3 > .06) q = 0; if (k === 'wood') { if (r3 > .4) { K = 4; q *= r3 > .7 ? 0 : .6; } } if (k === 'stubble') q *= .6; if (k === 'bank' && FM.riverD(x, z) < 7.2) q = 0; }
    const y = q ? height(x, z) : 0; if (q && (K === 1 || K === 2 ? FM.CR.some(c => Math.hypot(x - c[0], z - c[1]) < c[2] * 1.3) : 0)) q = 0; if (q && houses.some(b => Math.abs(x - b.x) < b.w / 2 + .1 && Math.abs(z - b.z) < b.d / 2 + .1)) q = 0; if (q && overlap(x, y - .1, z, .12, y + .5, b => !b.tree)) q = 0; const w = q ? (K === 1 || K === 2 ? .95 : K === 3 ? .95 : .62) * (.85 + r2 * .4) : 0, c = Math.cos(r * 6.283) * w, d = Math.sin(r * 6.283) * w;
    M4[o] = c; M4[o + 1] = 0; M4[o + 2] = -d; M4[o + 3] = 0; M4[o + 4] = 0; M4[o + 5] = q; M4[o + 6] = 0; M4[o + 7] = 0; M4[o + 8] = d; M4[o + 9] = 0; M4[o + 10] = c; M4[o + 11] = 0; M4[o + 12] = x; M4[o + 13] = y - .03; M4[o + 14] = z; M4[o + 15] = 1; cropKind.array[n] = K || 0;
  }
}

/* ---------- winter city: real multi-storey houses, kept once in memory and placed many times ---------- */
const CITY = [], CK = {}, HPAINT = FRONT ? ['#6d8296', '#a89460', '#7c8d76', '#9a7660'] : ['#4d83c4', '#c8a43c', '#4f9a68', '#b9673f'], GC = 2.4; let cityT = 0;
function cityKind(name, o) {
  const K = KIT[name], u = K.bin, get = (at, n) => { const p = new Int16Array(u.slice(at, at + n * 6).buffer), q = new Int8Array(u.slice(at + n * 6, at + n * 10).buffer), t = new Float32Array(u.slice(at + n * 10, at + n * 18).buffer), P = new Float32Array(n * 3), N = new Float32Array(n * 3), L = new Float32Array(n); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = p[i * 3 + k] / 1000; N[i * 3 + k] = q[i * 4 + k] / 127; } L[i] = q[i * 4 + 3]; } return { P, N, L, T: t }; };
  const mk = g => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(g.P, 3)); q.setAttribute('normal', new THREE.BufferAttribute(g.N, 3)); q.setAttribute('tuv', new THREE.BufferAttribute(g.T, 2)); q.setAttribute('layer', new THREE.BufferAttribute(g.L, 1)); q.boundingSphere = new THREE.Sphere(V(0, K.size[1] / 2, 0), Math.hypot(...K.size) / 2 + 1); return q; };
  const near = get(0, K.n), far = get(K.n * 18, K.nf), [bx, bz, y0, y1] = o.core, box = new THREE.BoxGeometry(bx * 2, y1 - y0, bz * 2).translate(0, (y0 + y1) / 2, 0).toNonIndexed(), n = box.attributes.position.count, cat = (a, b) => { const r = new Float32Array(a.length + b.length); r.set(a); r.set(b, a.length); return r; }; // the far version is a shell round a dark core
  { const ar = new Float32Array(K.nf / 3); for (let i = 0; i < ar.length; i++) { const a = i * 9, p = far.P, ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2], vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2]; ar[i] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); } const od = [...ar.keys()].sort((a, b) => ar[b] - ar[a]), mv = (A, k) => { const R = new Float32Array(A.length); od.forEach((o, i) => R.set(A.subarray(o * 3 * k, o * 3 * k + 3 * k), i * 3 * k)); return R; }; far.P = mv(far.P, 3); far.N = mv(far.N, 3); far.T = mv(far.T, 2); far.L = mv(far.L, 1); } // big faces first, so that a distant house can stop early
  const F = { P: cat(box.attributes.position.array, far.P), N: cat(box.attributes.normal.array, far.N), T: cat(new Float32Array(n * 2), far.T), L: cat(new Float32Array(n).fill(23), far.L) };
  const made = [], rot = r => made[r] ||= (() => { // collision boxes for each quarter turn, in a small 3D grid
    const c = [1, 0, -1, 0][r], s = [0, 1, 0, -1][r], W = r & 1 ? K.size[2] : K.size[0], D = r & 1 ? K.size[0] : K.size[2], bs = [], cell = [], cb = new Float32Array(K.cells.length * 6);
    K.cells.forEach(([, , B], i) => { const m = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const b of B) { const xa = b[0] * c + b[2] * s, xb = b[3] * c + b[5] * s, za = b[2] * c - b[0] * s, zb = b[5] * c - b[3] * s, q = [Math.min(xa, xb), b[1], Math.min(za, zb), Math.max(xa, xb), b[4], Math.max(za, zb)]; bs.push(...q); cell.push(i); for (let k = 0; k < 3; k++) { m[k] = Math.min(m[k], q[k]); m[k + 3] = Math.max(m[k + 3], q[k + 3]); } } cb.set(m, i * 6); });
    const x0 = -W / 2 - .3, z0 = -D / 2 - .3, nx = Math.ceil((W + .6) / GC), ny = Math.ceil((K.size[1] + .6) / GC), nz = Math.ceil((D + .6) / GC), G = Array.from({ length: nx * ny * nz }, () => []), at = (v, o, n) => clamp(Math.floor((v - o) / GC), 0, n - 1);
    for (let i = 0; i < cell.length; i++) for (let a = at(bs[i * 6], x0, nx); a <= at(bs[i * 6 + 3], x0, nx); a++) for (let b = at(bs[i * 6 + 1], -.3, ny); b <= at(bs[i * 6 + 4], -.3, ny); b++) for (let e = at(bs[i * 6 + 2], z0, nz); e <= at(bs[i * 6 + 5], z0, nz); e++) G[a + nx * (b + ny * e)].push(i);
    return { W, D, B: Float32Array.from(bs), cell: Uint16Array.from(cell), cb, x0, z0, nx, ny, nz, G: G.map(g => Uint16Array.from(g)), st: new Uint32Array(cell.length), c, s }; })();
  const f1 = mk(F), f2 = mk(F); for (const k of ['position', 'normal', 'tuv', 'layer']) f2.setAttribute(k, f1.attributes[k]); f2.setDrawRange(0, n + Math.round(K.nf / 3 * (o.keep || .3)) * 3);
  return CK[name] = { name, geo: mk(near), far: f1, far2: f2, K, rot, roof: o.roof, posts: K.posts, col: o.col, sink: o.sink || 0, tri: K.n / 3 };
}
let cityN = 0;
function cityMat(roof, paint, tint) { if (FRONT) roof = 1e9;
  const m = new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide, color: tint }); const pc = new THREE.Color(paint); m.onBeforeCompile = sh => { sh.uniforms.arr = { value: TEX.city }; sh.uniforms.paint = { value: pc }; sh.uniforms.roof = { value: roof };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 tuv;attribute float layer;varying vec3 vTl;varying vec2 vSn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTl=vec3(tuv,layer);vSn=vec2(position.y,normal.y);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray arr;uniform vec3 paint;uniform float roof;varying vec3 vTl;varying vec2 vSn;').replace('#include <map_fragment>', 'float ly=floor(vTl.z+.5);if(ly>22.5&&ly<23.5)diffuseColor.rgb=vec3(.035,.04,.05);else{vec4 tx=texture(arr,vec3(vTl.xy,ly));if(tx.a<.4)discard;if(ly>9.5&&ly<10.5)tx.rgb=paint*(.35+dot(tx.rgb,vec3(1.3)));diffuseColor.rgb*=tx.rgb;if(uDetK>1.){vec2 cx=dFdx(vTl.xy),cy=dFdy(vTl.xy);float k0=dot(tx.rgb,vec3(.333));cityB=vec2(dot(texture(arr,vec3(vTl.xy+cx,ly)).rgb,vec3(.333))-k0,dot(texture(arr,vec3(vTl.xy+cy,ly)).rgb,vec3(.333))-k0)*.035;}}if(vSn.x>roof&&vSn.y>.7)diffuseColor.rgb=vec3(.84,.88,.93);'); }; m.customProgramCacheKey = () => 'city'; return detail(m, 'concrete', { m: 1.25, k: .85, c: .6, f: 42, city: true, dust: .5 });
}
const cityMats = {};
function tower4(name, x, z, r = 0, paint = 0) { // place a house: r = quarter turns
  const k = CK[name], R = k.rot(r), y = height(x, z) - (k.sink || 0), key = name + paint, m = new THREE.Mesh(k.far, cityMats[key] ||= cityMat(k.roof, HPAINT[paint % 4], k.col[paint % k.col.length])); m.position.set(x, y, z); m.rotation.y = r * Math.PI / 2; m.castShadow = m.receiveShadow = true; m.updateMatrixWorld(); m.matrixAutoUpdate = false; (FRONT && Math.max(Math.abs(x), Math.abs(z)) > 600 ? cityGroup(x, z) : scene).add(m);
  const H = { city: true, kind: k, R, r, x, y, z, w: R.W, d: R.D, h: k.K.size[1], mesh: m, dead: null, n: 0, bays: null, id: CITY.length, parts: [], extra: [], walls: 1, down: true }; CITY.push(H); const p = solid(x - R.W / 2 - .3, y - .1, z - R.D / 2 - .3, x + R.W / 2 + .3, y + H.h + .2, z + R.D / 2 + .3, 'stone'); p.city = H; p.house = H; return H;
}
const CB = {}, cityBox = (H, i) => { const R = H.R, B = R.B, a = i * 6; return { x0: H.x + B[a], y0: H.y + B[a + 1], z0: H.z + B[a + 2], x1: H.x + B[a + 3], y1: H.y + B[a + 4], z1: H.z + B[a + 5], kind: 'stone', house: H, piece: R.cell[i] }; };
function cityOverlap(H, x, y0, z, r, y1, cb) {
  if (r < .4) r *= .62; // men can turn sideways in a narrow doorway
  const R = H.R, X = x - H.x, Z = z - H.z, Y0 = y0 - H.y, Y1 = y1 - H.y, st = ++cityN, B = R.B, a0 = Math.max(0, Math.floor((X - r - R.x0) / GC)), a1 = Math.min(R.nx - 1, Math.floor((X + r - R.x0) / GC)), b0 = Math.max(0, Math.floor((Y0 + .3) / GC)), b1 = Math.min(R.ny - 1, Math.floor((Y1 + .3) / GC)), c0 = Math.max(0, Math.floor((Z - r - R.z0) / GC)), c1 = Math.min(R.nz - 1, Math.floor((Z + r - R.z0) / GC));
  for (let a = a0; a <= a1; a++) for (let c = c0; c <= c1; c++) for (let b = b0; b <= b1; b++) for (const i of R.G[a + R.nx * (b + R.ny * c)]) { if (R.st[i] === st) continue; R.st[i] = st; const o = i * 6; if (X + r > B[o] && X - r < B[o + 3] && Z + r > B[o + 2] && Z - r < B[o + 5] && Y1 > B[o + 1] && Y0 < B[o + 4] && !(H.dead && H.dead[R.cell[i]]) && cb(cityBox(H, i))) return true; }
  return false;
}
function cityRay(H, o, d, max) { // walk through the small grid of one house
  const R = H.R, B = R.B, O = [o.x - H.x, o.y - H.y, o.z - H.z], Dn = [d.x, d.y, d.z], lo = [R.x0, -.3, R.z0], N = [R.nx, R.ny, R.nz], at = [0, 0, 0], step = [0, 0, 0], tn = [0, 0, 0], td = [0, 0, 0]; let t0 = 0, t1 = max;
  for (let k = 0; k < 3; k++) { const hi = lo[k] + N[k] * GC; if (Math.abs(Dn[k]) < 1e-9) { if (O[k] < lo[k] || O[k] > hi) return null; continue; } let a = (lo[k] - O[k]) / Dn[k], b = (hi - O[k]) / Dn[k]; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; } if (t0 > t1) return null;
  for (let k = 0; k < 3; k++) { at[k] = clamp(Math.floor((O[k] + Dn[k] * t0 - lo[k]) / GC), 0, N[k] - 1); step[k] = Dn[k] > 0 ? 1 : -1; td[k] = Math.abs(Dn[k]) < 1e-9 ? 1e9 : GC / Math.abs(Dn[k]); tn[k] = Math.abs(Dn[k]) < 1e-9 ? 1e9 : (lo[k] + (at[k] + (step[k] > 0 ? 1 : 0)) * GC - O[k]) / Dn[k]; }
  const st = ++cityN; let best = max, bi = -1, ax = 0; for (let g = 0; g < 60; g++) {
    for (const i of R.G[at[0] + R.nx * (at[1] + R.ny * at[2])]) { if (R.st[i] === st) continue; R.st[i] = st; if (H.dead && H.dead[R.cell[i]]) continue; const q = i * 6; let a0 = 0, a1 = best, A = -1; for (let k = 0; k < 3; k++) { const v = Dn[k], l = B[q + k], h = B[q + 3 + k]; if (v < 1e-9 && v > -1e-9) { if (O[k] < l || O[k] > h) { a1 = -1; break; } continue; } let a = (l - O[k]) / v, b = (h - O[k]) / v; if (a > b) { const w = a; a = b; b = w; } if (a > a0) { a0 = a; A = k; } if (b < a1) a1 = b; if (a0 > a1) break; } if (a0 <= a1 && a1 >= 0 && A >= 0 && a0 < best) { best = a0; bi = i; ax = A; } }
    const k = tn[0] < tn[1] ? tn[0] < tn[2] ? 0 : 2 : tn[1] < tn[2] ? 1 : 2, t = tn[k]; if (t > best || t > t1) break; at[k] += step[k]; if (at[k] < 0 || at[k] >= N[k]) break; tn[k] += td[k]; }
  return bi < 0 ? null : { t: best, box: cityBox(H, bi), n: V(ax === 0 ? -Math.sign(d.x) : 0, ax === 1 ? -Math.sign(d.y) : 0, ax === 2 ? -Math.sign(d.z) : 0) };
}
const cityBroken = new Set();
function cityBreak(H, p, r, n = 3) { // knock out the pieces within r of p; the storeys above fall when too little is left under them
  const R = H.R, X = p.x - H.x, Y = p.y - H.y, Z = p.z - H.z, C = H.kind.K.cells, cut = []; if (X < R.x0 - r || X > -R.x0 + r || Z < R.z0 - r || Z > -R.z0 + r || Y > H.h + r) return 0;
  for (let i = 0; i < C.length; i++) { const q = i * 6, b = R.cb; if (b[q] > 1e8 || H.dead?.[i]) continue; if (Math.hypot(X - clamp(X, b[q], b[q + 3]), Y - clamp(Y, b[q + 1], b[q + 4]), Z - clamp(Z, b[q + 2], b[q + 5])) < r) cut.push(i); }
  if (!cut.length) return 0; if (!H.dead) { H.dead = new Uint8Array(C.length); cityBroken.add(H); const g = H.kind.geo.clone(); g.setAttribute('position', new THREE.BufferAttribute(H.kind.geo.attributes.position.array.slice(), 3)); for (const k of ['normal', 'tuv', 'layer']) g.setAttribute(k, H.kind.geo.attributes[k]); g.boundingSphere = H.kind.geo.boundingSphere; H.own = g; H.mesh.geometry = g; H.bays = new Map(); H.bn = [Math.max(1, Math.round(R.W / 9.5)), Math.max(1, Math.round(R.D / 9.5))]; C.forEach((c, i) => { const b = R.cb, q = i * 6; if (b[q] > 1e8) return; const k = clamp(Math.floor(((b[q] + b[q + 3]) / 2 / R.W + .5) * H.bn[0]), 0, H.bn[0] - 1) * 10 + clamp(Math.floor(((b[q + 2] + b[q + 5]) / 2 / R.D + .5) * H.bn[1]), 0, H.bn[1] - 1), y = (b[q + 1] + b[q + 4]) / 2, B = H.bays.get(k) || H.bays.set(k, { low: [], all: [] }).get(k); B.all.push(i); if (y > 1.4 && y < 4.4) B.low.push(i); H.bk ||= []; H.bk[i] = k; }); }
  const at = H.own.attributes.position, kill = (i, m) => { H.dead[i] = 1; const [a, c] = C[i]; at.array.fill(-30, a * 3, (a + c) * 3); at.addUpdateRange?.(a * 3, c * 3); const b = R.cb, q = i * 6; for (let k = 0; k < m; k++) { const s = V(H.x + rnd(b[q], b[q + 3]), H.y + rnd(b[q + 1], b[q + 4]), H.z + rnd(b[q + 2], b[q + 5])), v = s.clone().sub(p).normalize().multiplyScalar(rnd(1, 4)); v.y += rnd(0, 2.5); bit(s, v, pick(['#a7a29a', '#8d857b', '#c9c5bd']), rnd(.18, .5)); } };
  for (const i of cut) kill(i, n); const c = V(p.x, p.y, p.z); for (let i = 0; i < 4; i++) puff(c, V(rnd(-1.6, 1.6), rnd(.2, 1.4), rnd(-1.6, 1.6)), '#b9b4ab', rnd(1, 1.9), rnd(1.6, 3.2), 1, 0, .6);
  for (const k of new Set(cut.map(i => H.bk[i]))) { const B = H.bays.get(k); if (B.gone || B.low.length < 4 || B.low.filter(i => H.dead[i]).length / B.low.length < .42) continue; B.gone = true; let j = 0; for (const i of B.all) if (!H.dead[i] && R.cb[i * 6 + 1] > 1.2) kill(i, j++ % 4 === 0 ? 1 : 0); const bw = R.W / H.bn[0], bd = R.D / H.bn[1], wx = H.x - R.W / 2 + ((k / 10 | 0) + .5) * bw, wz = H.z - R.D / 2 + (k % 10 + .5) * bd; if (!NET.quiet) { for (let i = 0; i < 40; i++) puff(V(wx + rnd(-5, 5), H.y + rnd(.3, H.h), wz + rnd(-5, 5)), V(rnd(-2.4, 2.4), rnd(-.6, 1.4), rnd(-2.4, 2.4)), pick(['#c2bdb4', '#a59f96', '#d8d5cf']), rnd(2, 3.6), rnd(3, 6), 1, 0, .7); sfx('collapse', V(wx, 2, wz), 1.5, { ref: 34, echo: .2, rate: .9 }); shake = Math.max(shake, clamp(1.3 - Math.hypot(wx - camera.position.x, wz - camera.position.z) / 55, 0, 1)); }
    if (!NET.guest) for (const s of soldiers) if (s.alive && !s.veh && Math.abs(s.pos.x - wx) < bw / 2 && Math.abs(s.pos.z - wz) < bd / 2 && s.pos.y < H.y + H.h + 2) hurt(s, 90, null, 'Обвал'); }
  at.needsUpdate = true; return cut.length;
}
function cityRepair() { for (const H of cityBroken) { H.dead = null; H.own.dispose(); H.own = null; H.mesh.geometry = H.kind.geo; } cityBroken.clear(); if (FRONT) frontRuins(); }
function cityLod(p, z) { if (FRONT) farTick(p); const L = (gfx === 'low' ? 30 : gfx === 'mid' ? 46 : 64) * z; for (const H of CITY) { const D = Math.hypot(Math.max(0, Math.abs(p.x - H.x) - H.w / 2), Math.max(0, Math.abs(p.z - H.z) - H.d / 2)); H.mesh.visible = D < Math.min(camera.far, 1080); if (!H.own && H.mesh.visible) H.mesh.geometry = D < L ? H.kind.geo : D < 130 * z ? H.kind.far : H.kind.far2; } }

/* snow-covered trees: two crossed pictures each, all kinds in one picture */
const PLANT = { fir: [0, .375, .375, .625, 5, 8.4], bare: [.375, .375, .3125, .625, 4.6, 9.4], wide: [.6875, .625, .3125, .375, 8, 9], oak: [0, 0, .5, .375, 12, 9], bush: [.6875, .4297, .3125, .1953, 2.6, 1.5] }, plantCells = new Map(), plants = []; let plantG, plantM, wildMesh, wildAt = '';
function plantInit() {
  const b = new Batch(); for (let i = 0; i < 3; i++) b.geom(new THREE.PlaneGeometry(1, 1).toNonIndexed(), new THREE.Matrix4().makeRotationY(i * Math.PI / 3).multiply(new THREE.Matrix4().makeTranslation(0, .5, 0)), '#fff'); for (let i = 0; i < b.n.length; i += 3) { b.n[i] = b.p[i] * .5; b.n[i + 1] = .86; b.n[i + 2] = b.p[i + 2] * .5; }
  plantG = b.build(); plantM = new THREE.MeshStandardMaterial({ map: TEX.snowtree, alphaTest: .36, side: THREE.DoubleSide, roughness: 1 }); plantM.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 rect;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=rect.xy+vec2(uv.x,uv.y)*rect.zw;'); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(!gl_FrontFacing)normal=-normal;'); };
}
function plantMesh(n) { const g = plantG.clone(), r = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('rect', r); const m = new THREE.InstancedMesh(g, plantM, n); m.rect = r; return m; }
const PTINT = { fir: new THREE.Color('#4d5a3a'), bare: new THREE.Color('#6a5846'), wide: new THREE.Color('#6f5a42'), oak: new THREE.Color('#7d6038'), bush: new THREE.Color('#8a7448') }, PO = new THREE.Object3D(), setPlant = (m, i, k, x, y, z, s, a) => { const q = PLANT[k]; PO.position.set(x, y - .08, z); PO.rotation.set(0, a, 0); PO.scale.set(q[4] * s, q[5] * s, q[4] * s); PO.updateMatrix(); m.setMatrixAt(i, PO.matrix); m.rect.setXYZW(i, q[0], q[1], q[2], q[3]); if (FRONT) m.setColorAt(i, PTINT[k]); };
function plant1(k, x, z, s = 1) { const c = Math.floor(x / 125) + ',' + Math.floor(z / 125); (plantCells.get(c) || plantCells.set(c, []).get(c)).push([k, x, height(x, z), z, s, srnd() * 6.283]); trunks.push([x, z, k === 'bush' ? .3 : .8]); }
function plantBuild() { for (const L of plantCells.values()) { const m = plantMesh(L.length); m.castShadow = true; L.forEach(([k, x, y, z, s, a], i) => { setPlant(m, i, k, x, y, z, s, a); if (k === 'bush') return; const b = solid(x - .2, y, z - .2, x + .2, y + 5 * s, z + .2, 'wood'), M0 = PO.matrix.clone(), O = new THREE.Matrix4().makeScale(0, 0, 0); b.vr = []; b.soft = true; b.color = '#8f8a80'; b.tree = on => { m.setMatrixAt(i, on ? M0 : O); m.instanceMatrix.needsUpdate = true; }; }); m.computeBoundingSphere(); scene.add(m); } }
const wildTile = new Map(), WT = 50; // forest outside the city, made round the viewer
function wild(i, j) { const k = i * 4096 + j; let L = wildTile.get(k); if (L) return L; if (FM.trees) { L = FM.trees(i, j, WT).map(([q, x, z, s, a]) => [q, x, height(x, z), z, s, a]); wildTile.set(k, L); return L; } L = []; const x0 = i * WT, z0 = j * WT; if (FM.woods(x0 + 25, z0 + 25) > -.35) for (let n = 0; n < 11; n++) { const a = FM.h2(i * 13 + n, j * 7 + 1), b = FM.h2(i * 5 + 3, j * 17 + n), x = x0 + a * WT, z = z0 + b * WT, w = FM.woods(x, z), r = FM.h2(n + i, j * 3 + n * 5); if (w < r * .75) { if (r > .985 && w !== 0) L.push(['wide', x, height(x, z), z, .8 + a * .4, a * 6]); continue; } L.push([r < .5 || w > .5 ? 'fir' : r < .62 ? 'bare' : r < .68 ? 'bush' : 'fir', x, height(x, z), z, .8 + b * .75, a * 6]); } wildTile.set(k, L); return L; }
const wildSolid = new Set(), uAir = { value: new THREE.Vector2() }; let farMesh, farAt = [1e9, 1e9];
function winterView(p) {
  uT.value = now; snowM.uniforms.t.value = now; snowM.uniforms.c.value.copy(p); snowP.position.copy(p); if ((snowC = (snowC || 0) - 1) < 0) { snowC = 18; snowIn = castWorld(p, V(0, 1, 0), 24) ? 1 : 0; } snowM.uniforms.a.value = lerp(snowM.uniforms.a.value, snowIn ? 0 : .85, .06);
  if (Math.hypot(p.x - farAt[0], p.z - farAt[1]) > 240) farGround(Math.round(p.x / 100) * 100, Math.round(p.z / 100) * 100);
  const i0 = Math.floor(p.x / WT), j0 = Math.floor(p.z / WT), key = i0 + ',' + j0 + gfx; if (key === wildAt) return; wildAt = key; const R = Math.min(Q.far || 900, 900), n = Math.ceil(R / WT); let c = 0; const mx = wildMesh.instanceMatrix.count, ox = FRONT ? i0 * WT : 0, oz = FRONT ? j0 * WT : 0; wildMesh.position.set(ox, 0, oz);
  for (let r = 0; r <= n && c < mx; r++) for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) { if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || (Math.abs(i * WT + 25) < 500 && Math.abs(j * WT + 25) < 500)) continue; for (const [k, x, y, z, s, a] of wild(i, j)) { if (c >= mx) break; setPlant(wildMesh, c++, k, x - ox, y, z - oz, s, a); } if (r < 3 && !wildSolid.has(i * 4096 + j)) { wildSolid.add(i * 4096 + j); for (const [k, x, y, z, s] of wild(i, j)) if (k !== 'bush') solid(x - .2, y - .5, z - .2, x + .2, y + 5 * s, z + .2, 'wood'); } }
  wildMesh.count = c; wildMesh.instanceMatrix.needsUpdate = true; wildMesh.rect.needsUpdate = true; if (wildMesh.instanceColor) wildMesh.instanceColor.needsUpdate = true; if (wildTile.size > 9000) wildTile.clear();
}
let snowP, snowM, snowC = 0, snowIn = 0;
function farGround(cx, cz) { // the open country as one sheet that follows the viewer; its corners always sit on the same 20 m grid
  farAt = [cx, cz]; const n = 176, S = FM.LS, L0 = FM.L0 ?? -5200, i0 = Math.round((cx - L0) / S) - n / 2, j0 = Math.round((cz - L0) / S) - n / 2, P = farMesh.geometry.attributes.position, N = farMesh.geometry.attributes.normal; let k = 0;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) { const a = i0 + i, b = j0 + j, x = a * S + L0, z = b * S + L0, h = FM.corner(a, b); P.setXYZ(k, x - (FRONT ? cx : 0), Math.abs(x) < 499 && Math.abs(z) < 499 ? (FRONT ? -60 : -4) : h - .02, z - (FRONT ? cz : 0)); const dx = FM.corner(a - 1, b) - FM.corner(a + 1, b), dz = FM.corner(a, b - 1) - FM.corner(a, b + 1), L = Math.hypot(dx, 2 * S, dz); N.setXYZ(k, dx / L, 2 * S / L, dz / L); }
  P.needsUpdate = N.needsUpdate = true; farMesh.geometry.boundingSphere = new THREE.Sphere(V(FRONT ? 0 : cx, 0, FRONT ? 0 : cz), 2600); if (FRONT) { farMesh.position.set(cx, 0, cz); farMesh.updateMatrixWorld(); const a = FM.nearAir(cx, cz); uAir.value.set(a.x, a.z); }
}
function winterGround(det) {
  const gm = new THREE.MeshStandardMaterial({ color: '#e9eff6', roughness: 1 }); gm.onBeforeCompile = sh => { sh.uniforms.det = { value: det }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvWp=${FRONT ? '(modelMatrix*vec4(position,1.)).xyz' : 'position'};`); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;uniform sampler2D det;').replace('#include <map_fragment>', 'float d1=texture2D(det,vWp.xz*.21).r,d2=texture2D(det,vWp.xz*.013).r,dd=length(vWp-cameraPosition);diffuseColor.rgb*=mix(1.,.8+d1*.27,exp(-dd*.02))*(.86+d2*.19);'); };
  detail(gm, 'snow', { m: 2.1, k: 1.9, c: 1.05, f: 60, grd: 1 });
  if (FRONT) { const h0 = gm.onBeforeCompile; gm.color.set('#fff'); gm.onBeforeCompile = sh => { h0(sh); sh.uniforms.uAir = uAir; sh.fragmentShader = sh.fragmentShader.replace('uniform sampler2D det;', 'uniform sampler2D det;uniform vec2 uAir;'); sh.fragmentShader = sh.fragmentShader.replace('float d1=texture2D(det,vWp.xz*.21).r', `vec2 fc=floor(vWp.xz/vec2(${flt(FM.FX)},${flt(FM.FZ)})),fp=vWp.xz-fc*vec2(${flt(FM.FX)},${flt(FM.FZ)}),fe=min(fp,vec2(${flt(FM.FX)},${flt(FM.FZ)})-fp);
uint fh=uint(int(fc.x)+1000)*73856093u^uint(int(fc.y)+1000)*19349663u;fh=fh^(fh>>13);int fk=int((fh>>3)%4u);vec3 fcol=fk==0?vec3(.357,.29,.227):fk==1?vec3(.627,.549,.376):fk==2?vec3(.375,.388,.27):vec3(.502,.459,.31);
float fd=distance(vWp,cameraPosition);if(fk==0)fcol*=1.-.2*sin(vWp.x*4.2)*exp(-fd*.02);if(fk==1)fcol*=1.-.1*sin(vWp.x*7.5)*exp(-fd*.035);float eb=min(fe.x,fe.y);fcol=mix(vec3(.46,.42,.29),fcol,smoothstep(9.,13.,eb));fcol=mix(fcol,vec3(.47,.4,.3),smoothstep(1.7,1.1,abs(eb-17.)));fcol*=.86+.3*texture2D(det,vWp.xz*.0021).r;
vec2 nl=clamp(floor(vWp.xz/20000.+.5),-2.,2.)*20000.,rd=abs(vWp.xz-nl);float tw=step(1.,abs(nl.x)+abs(nl.y)),rr=min(rd.x,rd.y);fcol=mix(fcol,vec3(.455,.425,.38)*(.8+.4*texture2D(det,vWp.xz*.031).r),smoothstep(225.,150.,length(rd))*tw*.9);
if(tw>.5){if(rd.y<93.5)rr=min(rr,abs(rd.x-90.));if(rd.x<93.5)rr=min(rr,abs(rd.y-90.));}
vec2 ar=vWp.xz-uAir,aa=abs(ar);if(aa.x<604.&&aa.y<24.||aa.x<130.&&ar.y<-20.&&ar.y>-66.||abs(aa.x-0.)<9.&&ar.y<-60.&&ar.y>-300.){fcol=vec3(.56,.55,.53)*(.86+.2*texture2D(det,vWp.xz*.05).r);vec2 jt=abs(fract(ar/6.)-.5);fcol*=1.-.22*smoothstep(.484,.5,max(jt.x,jt.y))*exp(-fd*.02);if(aa.y<24.&&aa.y>20.)fcol*=.8;if(aa.y<.45&&fract(ar.x/40.)<.55&&aa.x<590.)fcol=vec3(.86);if(aa.x>560.&&aa.x<590.&&aa.y<17.&&fract(ar.y/3.4)<.5)fcol=vec3(.86);}
fcol=mix(vec3(.47,.43,.35),fcol,smoothstep(4.8,6.6,rr));if(rr<3.7)fcol=mix(vec3(.4,.392,.38)*(.88+.22*texture2D(det,vWp.xz*.11).r),fcol,smoothstep(3.3,3.7,rr));{float al=rd.x<rd.y?vWp.z:vWp.x;fcol=mix(fcol,vec3(.74,.73,.69),smoothstep(.1,.07,min(rd.x,rd.y))*step(fract(al/9.),.4)*exp(-fd*.012));}diffuseColor.rgb*=pow(fcol,vec3(2.2));
float d1=texture2D(det,vWp.xz*.21).r`); }; detail(gm, 'earth', { m: 2.1, k: 1.7, c: 1.15, f: 60, grd: 2 }); }
  { const n = 176, g = new THREE.BufferGeometry(), I = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = i + j * (n + 1), w = n + 1; I.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) ** 2 * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((n + 1) ** 2 * 3), 3)); g.setIndex(I); farMesh = new THREE.Mesh(g, gm); farMesh.receiveShadow = true; scene.add(farMesh); farGround(0, 0); }
  const rm = detail(new THREE.MeshStandardMaterial({ color: FRONT ? '#6d6a64' : '#9aa0a8', roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 'asphalt', { m: 2.1, k: 1.8, f: 60 }); for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) for (let a = 500; a < (FRONT ? 0 : FM.WORLD - 100); a += 440) { // roads out of the city
    const P = [], N = [], I = [], n = 44; for (let i = 0; i <= n; i++) { const d = (a + i * 10) * s; for (const w of [-4.4, -1.5, 1.5, 4.4]) { const x = ax ? w : d, z = ax ? d : w; P.push(x, height(x, z) + .07, z); N.push(0, 1, 0); } if (i) { const k = i * 4; for (let q = 0; q < 3; q++) { const A = k - 4 + q, B = k - 3 + q, C = k + q, D = k + 1 + q; I.push(A, B, C, B, D, C); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const m = new THREE.Mesh(g, rm); m.material.side = THREE.DoubleSide; m.receiveShadow = true; g.computeBoundingSphere(); pieces.push({ m, b: g.boundingSphere, k: 3 }); scene.add(m); }
  wildMesh = plantMesh(isTouch ? 2600 : 6500); wildMesh.frustumCulled = false; wildMesh.count = 0; scene.add(wildMesh);
  { const n = isTouch ? 900 : 2200, g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = srnd(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); // falling snow
    snowM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, a: { value: .85 }, c: { value: V() }, k: { value: 900 } }, vertexShader: 'uniform float t,k;uniform vec3 c;varying float f;void main(){vec3 S=vec3(34.,18.,34.),q=position*S;q.y-=t*(1.3+position.x*.9);q.x+=t*.7+sin(t*.8+position.z*40.)*.5;q.z+=sin(t*.6+position.x*50.)*.6;q=mod(q-c,S)-S*.5;vec4 p=viewMatrix*vec4(q+c,1.);f=1.-smoothstep(9.,17.,length(q));gl_PointSize=clamp(k*.032/max(-p.z,.3),1.2,14.);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float a;varying float f;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(1.,1.,1.,a*f*(1.-d*1.7));}' }); snowP = new THREE.Points(g, snowM); snowP.frustumCulled = false; scene.add(snowP); snowP.visible = SNOW; }
}
function cityPicture() { // the ground seen from above: snow, streets with tracks, yards, footpaths
  const S = isTouch ? 1536 : 2048, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / 1000, X = v => (v + 500) * k, R = (x0, z0, x1, z1, col) => { g.fillStyle = col; g.fillRect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k); };
  g.fillStyle = '#e8eef5'; g.fillRect(0, 0, S, S); for (let i = 0; i < 5200; i++) { const v = srnd(); g.fillStyle = v < .5 ? 'rgba(196,208,224,.16)' : 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(srnd() * S, srnd() * S, (2 + srnd() * 16) * k * 2, (1 + srnd() * 7) * k * 2, srnd() * 3, 0, 7); g.fill(); }
  const st = (a, z0, z1, ax) => { const r = (w0, w1, col) => ax ? R(z0, a + w0, z1, a + w1, col) : R(a + w0, z0, a + w1, z1, col); r(-7.4, 7.4, '#cfd5dc'); r(-6.9, -4.7, '#b9bfc6'); r(4.7, 6.9, '#b9bfc6'); r(-4.4, 4.4, '#8b9097'); for (const w of [-2.9, -1.3, 1.3, 2.9]) r(w - .35, w + .35, '#62676e'); r(-.35, .35, '#c4cad1'); };
  for (let i = 0; i <= 10; i++) for (const ax of [0, 1]) { const a = -400 + i * 80; if (i === 5) { st(a, -407, -78, ax); st(a, 78, 407, ax); } else st(a, -407, 407, ax); } for (const s of [-1, 1]) for (const ax of [0, 1]) st(0, s < 0 ? -500 : 400, s < 0 ? -400 : 500, ax);
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) if (i !== 5 || j !== 5) { const a = -400 + i * 80, b = -400 + j * 80; R(a - 4.4, b - 4.4, a + 4.4, b + 4.4, '#8b9097'); }
  for (let i = 0; i < 9000; i++) { const a = -400 + (srnd() * 11 | 0) * 80 + (srnd() - .5) * 9, b = srnd() * 814 - 407; g.fillStyle = srnd() < .5 ? 'rgba(225,232,240,.5)' : 'rgba(70,72,78,.25)'; const [x, z] = srnd() < .5 ? [a, b] : [b, a]; if (FM.roadD(x, z) > 5) continue; g.fillRect(X(x), X(z), (.4 + srnd() * 2) * k, (.4 + srnd() * 2) * k); }
  for (const t of [1, 2]) { const b = BASE[t]; g.fillStyle = 'rgba(130,128,126,.5)'; g.beginPath(); g.arc(X(b.x), X(b.z), 34 * k, 0, 7); g.fill(); } for (const H of CITY) if (Math.abs(H.x) < 500) { g.fillStyle = '#c3cad2'; g.fillRect(X(H.x - H.w / 2 - 2), X(H.z - H.d / 2 - 2), (H.w + 4) * k, (H.d + 4) * k); }
  g.lineCap = g.lineJoin = 'round'; const path = (L, w, col) => { g.strokeStyle = col; g.lineWidth = w * k; g.beginPath(); L.forEach(([x, z], i) => i ? g.lineTo(X(x), X(z)) : g.moveTo(X(x), X(z))); g.stroke(); }; for (const b of FM.BLOCKS) if (b.t !== 'c') { path([[b.x - 38, b.z], [b.x + 38, b.z]], 2.6, '#b7bdc5'); path([[b.x, b.z - 38], [b.x, b.z + 38]], 2.6, '#b7bdc5'); }
  for (const t of FM.TRENCH) { path(t, 5.4, '#a79c90'); path(t, 3, '#6d5f52'); } for (const [x, z, r] of FM.CR) { const q = g.createRadialGradient(X(x), X(z), 0, X(x), X(z), r * 1.7 * k); q.addColorStop(0, 'rgba(60,52,48,.95)'); q.addColorStop(.55, 'rgba(84,74,68,.75)'); q.addColorStop(1, 'rgba(120,112,106,0)'); g.fillStyle = q; g.beginPath(); g.arc(X(x), X(z), r * 1.7 * k, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return TEX.field = t;
}
const propL = { hog: [], hesco: [], wire: [], lamp: [] };
const prop = (k, x, y, z, a, sc = 1) => propL[k].push(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)), V(sc, sc, sc)));
function propBuild() { const M0 = cityMat(1e9, '#ffffff', '#ffffff'), M1 = cityMat(1.2, '#ffffff', '#ffffff'); for (const k in propL) { const q = KIT.war[k], n = q.n, u = Uint8Array.from(atob(q.bin), c => c.charCodeAt(0)), p = new Int16Array(u.slice(0, n * 6).buffer), o = new Int8Array(u.slice(n * 6, n * 10).buffer), g = new THREE.BufferGeometry(), N = new Float32Array(n * 3), L = new Float32Array(n); for (let i = 0; i < n; i++) { L[i] = o[i * 4 + 3]; for (let c = 0; c < 3; c++) N[i * 3 + c] = o[i * 4 + c] / 127; }
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, v => v / 1000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('layer', new THREE.BufferAttribute(L, 1)); g.setAttribute('tuv', new THREE.BufferAttribute(new Float32Array(u.slice(n * 10, n * 18).buffer), 2));
  const cells = new Map(); for (const m of propL[k]) { const c = Math.floor(m.elements[12] / 200) + ',' + Math.floor(m.elements[14] / 200); (cells.get(c) || cells.set(c, []).get(c)).push(m); } for (const A of cells.values()) { const m = new THREE.InstancedMesh(g, k === 'hesco' ? M1 : M0, A.length); A.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); pieces.push({ m, b: m.boundingSphere, k: k === 'lamp' ? 1.3 : .5 }); scene.add(m); } } }
function lamp(x, z, a) { const y = height(x, z); prop('lamp', x, y, z, a - Math.PI / 2); solid(x - .12, y, z - .12, x + .12, y + 7, z + .12, 'metal'); }
function hog(x, z) { const y = height(x, z); prop('hog', x, y - .04, z, srnd() * 6.283); solid(x - .5, y, z - .5, x + .5, y + 1.1, z + .5, 'metal'); }
function hesco(x, z, ax, n = 4) { for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.32, X = x + (ax ? 0 : o), Z = z + (ax ? o : 0), y = height(X, Z); prop('hesco', X, y - .06, Z, (srnd() * 4 | 0) * Math.PI / 2 + (srnd() - .5) * .08); solid(X - .68, y - .1, Z - .68, X + .68, y + 1.24, Z + .68, 'dirt'); } }
function wireRow(x0, z0, x1, z1) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 3.4)), a = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), y = height(x, z); prop('wire', x, y - .03, z, a); const w = Math.abs(Math.cos(a)) * 1.6 + .35, d = Math.abs(Math.sin(a)) * 1.6 + .35; solid(x - w, y, z - d, x + w, y + .9, z + d, 'metal'); } }
const pill = (x, z, w, d, o) => tower4('bunker', x, z, { e: 0, n: 1, w: 2, s: 3 }[o]);
function drift(x, z, s) { const y = height(x, z), g = new THREE.SphereGeometry(s, 9, 5, 0, 6.2832, 0, 1.45); B.plain.geom(g, new THREE.Matrix4().compose(V(x, y - s * .06, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, srnd() * 6, 0)), V(1.25, .5, .9)), '#eef3f9'); }
function trenchBoards() {
  for (const L of FM.TRENCH) for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], [bx, bz] = L[i], D = Math.hypot(bx - ax, bz - az), n = Math.floor(D / 1.25), a = Math.atan2(-(bz - az), bx - ax), nx = -(bz - az) / D, nz = (bx - ax) / D; for (let k = 0; k < n; k++) { const t = (k + .5) / n, X = lerp(ax, bx, t), Z = lerp(az, bz, t), y = height(X, Z); B.wood.box(X, y + .04, Z, 1.15, .06, .62, k & 1 ? '#8d7557' : '#7c664a', 0, a, (srnd() - .5) * .04); if (k === 0 || k === n - 1) continue; for (const s of [-1, 1]) { const px = X + nx * .84 * s, pz = Z + nz * .84 * s; if (FM.TRENCH.some(M => M !== L && M.some((q, j) => j && ((m, o) => { const U = o[0] - m[0], W = o[1] - m[1], u = clamp(((px - m[0]) * U + (pz - m[1]) * W) / (U * U + W * W), 0, 1); return Math.hypot(px - m[0] - U * u, pz - m[1] - W * u) < 1.3; })(M[j - 1], q)))) continue; B.wood.box(px, y + .66, pz, 1.22, 1.3, .06, ['#84694c', '#745b41', '#92775a'][(k + i) % 3], 0, a, (srnd() - .5) * .03); if (srnd() < .4) for (let u = -1; u < 2; u++) B.sack.ball(X + nx * 1.55 * s + Math.cos(a) * u * .6, height(X + nx * 1.55 * s, Z + nz * 1.55 * s) + .12, Z + nz * 1.55 * s - Math.sin(a) * u * .6, .34, ['#b89c6c', '#ab8f60', FRONT ? '#a08558' : '#e6ebf0'][u + 1], 1, .5, .85); } } }
}
const cityTidy = () => { for (const k in CK) { delete CK[k].K.bin; for (const c of CK[k].K.cells) c.length = 2; } KIT.war = {}; };
function winterMap() {
  cityKind('soviet', { core: [13.7, 7.1, 1.3, 13.2], roof: 13.55, col: ['#ffffff', '#f0ece4'] }); cityKind('panel', { core: [4.4, 12.6, 1, 16.4], roof: 16.75, col: ['#ffffff', '#d9d4d0', '#ffe9d6'] }); cityKind('bunker', { core: [.1, .1, .1, .2], roof: 4.3, sink: 2.1, col: ['#ffffff'] }); plantInit();
  const T4 = tower4; for (const b of FM.BLOCKS) { const { x, z, t, r } = b, q = r * 4 | 0, two = r * 97 % 1; let trees = 3;
    if (t === 'a') { T4('soviet', x, z - 22, 0, q); T4('soviet', x, z + 22, 2, q); bags(x - 6, z + 2, 0); crate(x + 5, z - 3, 1.3); if (two > .5) truck(x + 9, z + 4, 0); }
    else if (t === 'b') { T4('panel', x - 23, z, 0, q % 3); T4('panel', x + 23, z, 2, q % 3); bags(x, z - 12, 0, 6); hog(x + 3, z + 9); if (two > .6) truck(x - 4, z + 14, 1); barrel(x + 6, z - 3); }
    else if (t === 'd') { two > .5 ? T4('soviet', x + 2, z - 20, 0, q) : T4('panel', x + 23, z, 2, q % 3); const X = two > .5 ? x : x - 14, Z = two > .5 ? z + 16 : z; container(X - 7, Z + 6, 0, '#6d7f8c'); crate(X + 5, Z - 3, 1.3); crate(X + 6.4, Z - 2.7, 1); bags(X, Z, r > .5 ? 1 : 0, 6); barrier(X + 8, Z + 8, 0); trees = 5; }
    else if (t === 'p') { trees = 26; bags(x + 4, z + 3, 0); bags(x - 6, z - 5, 1); B.concrete.cyl(x, .5, z, 1.6, 1.9, 1, '#c5c9ce', 0, 0, 0, 20).box(x, 2.4, z, .9, 2.8, .9, '#b3b8be'); solid(x - 1.4, 0, z - 1.4, x + 1.4, 1, z + 1.4); solid(x - .45, 1, z - .45, x + .45, 3.8, z + .45); }
    else if (t === 'g') { for (let i = 0; i < 5; i++) { container(x - 22 + i * 11, z - 20, 1, ['#8a5a44', '#5f7480', '#6e7a5a', '#8b8f94', '#7b5d6b'][i]); if (i !== 2) container(x - 22 + i * 11, z + 20, 1, ['#66727c', '#8a6a4a', '', '#5d6b52', '#87705a'][i]); } truck(x - 8, z, 0); truck(x + 14, z + 4, 1); crate(x + 2, z - 6, 1.35); crate(x - 16, z + 5, 1.3); barrel(x + 5, z + 6); barrel(x + 6, z + 6.8); trees = 2; }
    else if (t === 't') { const n = FM.TRENCH.slice(7).find(q => Math.abs(q[2][0] - x) < 40 && Math.abs(q[2][1] - z) < 40), dz = n[2][1] > z ? -1 : 1; T4('soviet', x, z + 23 * (Math.abs(n[2][1] - z) < 7 ? 1 : dz), Math.abs(n[2][1] - z) < 7 ? 2 : dz > 0 ? 2 : 0, q); pill(x + 26, z - 18, 6, 5, 's'); hog(x - 24, z - 14); hog(x - 20, z - 17); wireRow(x - 34, z - 10, x + 14, z - 11); trees = 4; }
    else if (t === 'tower') { bags(x + 8, z, 1, 6); bags(x - 8, z + 3, 1, 6); trees = 10; crate(x + 5, z + 7, 1.3); }
    else if (t === 'flag') { const s = b.x < 0 ? 1 : -1; if (b.f.id === 'D') { T4('panel', x - 27, z, 0, 1); T4('soviet', x + 13, z - 24, 0, 3); for (const [a, c, k] of [[-6, 10, '#b5452c'], [2, 14, '#2f6f86'], [12, 9, '#c98b2e'], [6, -6, '#4f8a5a']]) stall(x + a, z + c, 0, k); } else { T4('soviet', x, z - 24, 0, q + 1); T4('panel', x + 27 * s, z + 12, s > 0 ? 2 : 0, q % 3); container(x - 22 * s, z + 12, 1, '#5f7480'); container(x - 18 * s, z + 24, 0, '#8a5a44'); }
      bags(x + 7, z + 4, 1, 6); bags(x - 7, z + 1, 1, 6); bags(x + 1, z + 9, 0, 6); bags(x - 2, z - 7, 0, 6); crate(x - 4, z + 5, 1.3); crate(x + 5, z - 4, 1.2); barrier(x - 11, z + 7, 1); barrel(x + 10, z - 6); truck(x - 3, z + 19, 0); trees = 3; }
    for (let i = 0, g = 0; i < trees && g < trees * 9; g++) { const X = x + srnd() * 62 - 31, Z = z + srnd() * 62 - 31; if (near(X, Z, 1.4) || Math.hypot(X - x, Z - z) < 5 || (b.f && Math.hypot(X - x, Z - z) < 16)) continue; const v = srnd(); plant1(t === 'c' ? 'bare' : v < .45 ? 'fir' : v < .62 ? 'bare' : v < .72 ? 'wide' : v < .8 ? 'oak' : 'bush', X, Z, .75 + srnd() * .4); i++; } for (let i = 0; i < 5; i++) { const X = x + srnd() * 66 - 33, Z = z + srnd() * 66 - 33; if (!near(X, Z, 1.8) && t !== 'c') drift(X, Z, .7 + srnd() * 1.3); } }
  { pill(-6, 12, 6, 5, 'n'); pill(-62, 0, 5, 6, 'e'); pill(62, 0, 5, 6, 'w'); pill(20, -56, 6, 5, 's'); pill(-20, 54, 6, 5, 'n'); truck(-22, 10, 1); truck(24, 8, 0); truck(8, -58, 0); for (const [a, b, c] of [[-10, 3, 1], [11, 4, 1], [3, -26, 0], [-4, 46, 0], [-28, -22, 0], [28, 14, 0], [60, 24, 1], [-60, -26, 1]]) bags(a, b, c, 6); for (const [a, b] of [[-60, 14], [-63, 20], [-58, 26], [60, -14], [64, -20], [58, -28], [-8, -66], [2, -68], [10, 64], [-2, 66]]) hog(a, b); wireRow(-68, -66, -66, -14); wireRow(-67, 28, -65, 68); wireRow(68, 14, 66, 66); wireRow(67, -66, 65, -30); wireRow(-30, 70, 30, 69); wireRow(-28, -72, 30, -71); for (const [a, b] of [[-30, 5], [31, -10], [8, 14], [-14, -26]]) crate(a, b, 1.2); barrel(14, 18); for (let i = 0, g = 0; i < 16 && g < 400; g++) { const X = srnd() * 140 - 70, Z = srnd() * 140 - 70; if (near(X, Z, 1.6) || Math.hypot(X, Z) < 18) continue; plant1(srnd() < .7 ? 'bare' : 'wide', X, Z, .7 + srnd() * .4); i++; } }
  trenchBoards(); for (let i = 0; i <= 10; i++) for (let j = 0; j < 20; j++) { const a = -400 + i * 80, b = -380 + j * 40; for (const ax of [0, 1]) { const s = (i + j) & 1 ? 1 : -1, x = ax ? b : a + 5.6 * s, z = ax ? a + 5.6 * s : b; if (i === 5 && Math.abs(b) < 84 || Math.abs(FM.roadD(x, z) - 5.6) > .1 || overlap(x, .2, z, .5, 7, () => true)) continue; lamp(x, z, ax ? (s > 0 ? Math.PI / 2 : -Math.PI / 2) : (s > 0 ? Math.PI : 0)); } }
  for (const [x, z, a] of [[-240, -44, 0], [-160, 44, 1], [160, -44, 1], [240, 44, 0], [-80, -200, 1], [80, 200, 1], [-320, 160, 1], [320, -160, 1], [0, 240, 0], [0, -240, 0], [-84, 120, 0], [84, -120, 0]]) { const u = a ? 0 : 1; bags(x + (u ? 0 : 5.4), z + (u ? 5.4 : 0), a, 5); }
  for (const f of FM.FARMS) { const o = f.a === 'x' ? [[-30, 0, 'panel', 1], [18, 10, 'soviet', 0]] : [[0, -28, 'panel', 0], [8, 18, 'soviet', 1]]; o.forEach(([a, b, k, r], i) => T4(k, f.x + a, f.z + b, r, (i + Math.abs(f.x)) % 3)); container(f.x - 4, f.z - 14, 0, '#5f7480'); bags(f.x + 4, f.z - 8, 0); crate(f.x + 2, f.z - 12, 1.3); truck(f.x + 12, f.z - 16, 0); }
  hesco(-430, 14, 1, 5); hesco(-430, -14, 1, 5); hesco(430, 14, 1, 5); hesco(430, -14, 1, 5); for (const [x, z, a] of [[-216, -112, 1], [-184, -128, 1], [-104, 210, 1], [106, -190, 1], [186, 110, 1], [216, 130, 1], [-66, -10, 1], [66, 10, 1], [0, -30, 0], [12, 48, 0]]) if (!near(x, z, 1)) hesco(x, z, a, 4);
  propBuild(); plantBuild(); cityPicture(); cityTidy();
}

/* ---------- "Фронт": the metro under the town. Its light is worked out once and kept in the corners of the walls ---------- */
const UGL = { conc: 0, brick: 1, tile: 2, rust: 3, earth: 4, floor: 5, train: 6, wood: 7 }, UGD = [], UGS = { hall: [], w: [], e: [] };
const ugStuff = { p: [], n: [], u: [], l: [], b: [] }; let ugMeshes = [], ugK = 0, ugBlink = [];
function ugPictures() {
  const S = isTouch ? 256 : 512, N = 8, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(S * S * 4 * N), k = S / 512;
  const put = (i, f) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; f(); const q = g.getImageData(0, 0, S, S).data; for (let y = 0; y < S; y++) d.set(q.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), (i * S + y) * S * 4); };
  const im = (n, col, al = .4) => { if (SRF[n]) g.drawImage(SRF[n], 0, 0, S, S); else { g.fillStyle = '#999'; g.fillRect(0, 0, S, S); } if (col) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = al; g.fillStyle = col; g.fillRect(0, 0, S, S); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } };
  const dirt = (n, col) => { for (let i = 0; i < n; i++) { const x = srnd() * S, y = srnd() * S * .5, h = (30 + srnd() * 190) * k, q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x, y, (3 + srnd() * 14) * k, h); } };
  put(0, () => { im('concrete', '#b8b2a6', .7); dirt(26, 'rgba(52,44,36,.3)'); g.strokeStyle = 'rgba(40,36,32,.5)'; g.lineWidth = 3 * k; g.strokeRect(0, 0, S, S); for (const x of [.25, .75]) for (const y of [.25, .75]) { g.fillStyle = 'rgba(30,26,22,.55)'; g.beginPath(); g.arc(x * S, y * S, 5 * k, 0, 7); g.fill(); } });
  put(1, () => { g.filter = 'saturate(.42) brightness(.92)'; im('brick', '#b9a99a', .6); g.filter = 'none'; dirt(18, 'rgba(30,24,20,.3)'); });
  put(2, () => { im('plaster', '#e9e2cf', .8); const n = 8, w = S / n; for (let y = 0; y < n * 2; y++) for (let x = -1; x < n; x++) { const X = x * w + (y & 1) * w / 2, Y = y * w / 2, v = srnd(); g.fillStyle = v < .025 ? 'rgba(120,108,92,.7)' : v < .5 ? `rgba(255,252,240,${srnd() * .22})` : `rgba(120,108,88,${srnd() * .2})`; g.fillRect(X, Y, w, w / 2); g.strokeStyle = 'rgba(66,58,48,.75)'; g.lineWidth = 2.4 * k; g.strokeRect(X, Y, w, w / 2); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(X + 3 * k, Y + 3 * k); g.lineTo(X + w - 3 * k, Y + 3 * k); g.stroke(); } dirt(22, 'rgba(70,52,34,.34)'); });
  put(3, () => im('rust', '#8a6c58', .85)); put(4, () => im('earth', '#8d8274', .8));
  put(5, () => { im('concrete', '#8e8880', .9); const n = 4, w = S / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) & 1 ? 'rgba(48,42,40,.42)' : 'rgba(196,184,164,.16)'; g.fillRect(x * w, y * w, w, w); g.strokeStyle = 'rgba(24,20,18,.6)'; g.lineWidth = 2 * k; g.strokeRect(x * w, y * w, w, w); } for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(20,16,14,${srnd() * .16})`; g.beginPath(); g.ellipse(srnd() * S, srnd() * S, (4 + srnd() * 40) * k, (3 + srnd() * 18) * k, srnd() * 3, 0, 7); g.fill(); } });
  put(6, () => { im('rust', '#8294a2', 1); g.globalAlpha = .55; g.fillStyle = '#51687a'; g.fillRect(0, 0, S, S); g.globalAlpha = 1; dirt(34, 'rgba(94,54,30,.42)'); g.strokeStyle = 'rgba(16,24,34,.4)'; g.lineWidth = 2 * k; for (let x = 0; x <= 4; x++) { g.beginPath(); g.moveTo(x * S / 4, 0); g.lineTo(x * S / 4, S); g.stroke(); } });
  put(7, () => { for (let y = 0; y < 6; y++) { const v = .7 + srnd() * .4; g.fillStyle = `rgb(${128 * v | 0},${98 * v | 0},${66 * v | 0})`; g.fillRect(0, y * S / 6, S, S / 6 - 3 * k); for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(40,26,14,.16)'; g.fillRect(srnd() * S, y * S / 6 + srnd() * S / 6, (40 + srnd() * 200) * k, 1.5 * k); } } dirt(8, 'rgba(20,14,10,.3)'); });
  const t = new THREE.DataArrayTexture(d, S, S, N); t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function ugLight(x, y, z, nx, ny, nz, L, out) { let r = .020, g = .021, b = .026; for (const l of L) { const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, q = dx * dx + dy * dy + dz * dz; if (q > l[7]) continue; const D = Math.sqrt(q) + .01, f = Math.max(0, .34 + .66 * (dx * nx + dy * ny + dz * nz) / D) * l[6] / (1 + q * .16) * (1 - q / l[7]); r += l[3] * f; g += l[4] * f; b += l[5] * f; } out[0] = r; out[1] = g; out[2] = b; }
const ugC = [0, 0, 0];
// a flat piece of wall: corner o, directions a and b with their lengths, the picture and its size in metres
function ugQuad(o, a, A, b, B2, lay, sc, L, ao = 1, glow = 0) {
  if (A < .01 || B2 < .01) return; const S = ugStuff, n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], st = glow ? 9 : 1.35, na = Math.max(1, Math.min(90, Math.ceil(A / st))), nb = Math.max(1, Math.min(40, Math.ceil(B2 / st))), W = [];
  for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const u = A * i / na, v = B2 * j / nb, x = o[0] + a[0] * u + b[0] * v, y = o[1] + a[1] * u + b[1] * v, z = o[2] + a[2] * u + b[2] * v; if (glow) { ugC[0] = glow[0]; ugC[1] = glow[1]; ugC[2] = glow[2]; } else { ugLight(x + n[0] * .06, y + n[1] * .06, z + n[2] * .06, n[0], n[1], n[2], L, ugC); if (ao) { const e = Math.min(1, .62 + Math.min(u, A - u) * .5) * Math.min(1, .62 + Math.min(v, B2 - v) * .5); ugC[0] *= e; ugC[1] *= e; ugC[2] *= e; } } const h = Math.abs(n[1]) > .5; W.push([x, y, z, (h ? x : Math.abs(n[0]) > .5 ? z : x) / sc, (h ? z : y) / sc, ugC[0], ugC[1], ugC[2]]); }
  for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const k = i + j * (na + 1), w = na + 1; for (const q of [k, k + 1, k + w, k + 1, k + w + 1, k + w]) { const t = W[q]; S.p.push(t[0], t[1], t[2]); S.n.push(n[0], n[1], n[2]); S.u.push(t[3], t[4]); S.l.push(lay); S.b.push(t[5], t[6], t[7]); } }
}
function ugBox(x0, y0, z0, x1, y1, z1, lay, sc, L, hard = 'metal', glow = 0) {
  const X = x1 - x0, Y = y1 - y0, Z = z1 - z0; ugQuad([x0, y1, z1], [1, 0, 0], X, [0, 0, -1], Z, lay, sc, L, 0, glow); ugQuad([x0, y0, z0], [1, 0, 0], X, [0, 0, 1], Z, lay, sc, L, 0, glow);
  ugQuad([x0, y0, z1], [1, 0, 0], X, [0, 1, 0], Y, lay, sc, L, 0, glow); ugQuad([x1, y0, z0], [-1, 0, 0], X, [0, 1, 0], Y, lay, sc, L, 0, glow); ugQuad([x1, y0, z1], [0, 0, -1], Z, [0, 1, 0], Y, lay, sc, L, 0, glow); ugQuad([x0, y0, z0], [0, 0, 1], Z, [0, 1, 0], Y, lay, sc, L, 0, glow);
  if (hard) solid(x0, y0, z0, x1, y1, z1, hard);
}
let ugMat; function ugFlush() { // everything gathered so far becomes one mesh
  const S = ugStuff; if (!S.p.length) return; const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', S.p, 3], ['normal', S.n, 3], ['uv', S.u, 2], ['lay', S.l, 1], ['bake', S.b, 3]]) { g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); a.length = 0; }
  g.computeBoundingSphere(); const m = new THREE.Mesh(g, ugMat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); ugMeshes.push(m); return m;
}
function ugBuild() {
  const arr = ugPictures(); ugMat = detail(new THREE.MeshStandardMaterial({ roughness: .9 }), 'concrete', { m: 1.3, k: .8, c: .6, f: 26 }); const h0 = ugMat.onBeforeCompile;
  ugMat.onBeforeCompile = (sh, r) => { h0(sh, r); sh.uniforms.arr = { value: arr }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float lay;attribute vec3 bake;varying vec3 vTl,vBk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTl=vec3(uv,lay);vBk=bake;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray arr;varying vec3 vTl,vBk;').replace('#include <map_fragment>', 'diffuseColor.rgb*=texture(arr,vec3(vTl.xy,floor(vTl.z+.5))).rgb;').replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0')).replace('#include <lights_fragment_end>', THREE.ShaderChunk.lights_fragment_end.split('/*ug*/')[0] + '\nreflectedLight.indirectDiffuse=diffuseColor.rgb*vBk*(.82+.36*dot(normal,normalize(vNormal)));reflectedLight.indirectSpecular=vec3(0.);'); }; ugMat.customProgramCacheKey = () => 'metro';
  const R = FM.ROOMS, RP = FM.RAMPS, EPS = .36, lamps = new Map(); const lamp1 = (room, x, y, z, c, k, far = 15) => { const l = [x, y, z, ...c, k, far * far]; for (const q of [].concat(room)) (lamps.get(q) || lamps.set(q, []).get(q)).push(l); };
  const warm = [1, .74, .44], cold = [.72, .9, 1], red = [1, .16, .09], day = [.86, .92, 1], hall = [R[0], R[1], R[2]], fix = [];
  for (let i = 0; i < 9; i++) { const x = -29 + i * 7.5, on = [1, 1, 0, 1, 1, 0, 1, .4, 1][i]; for (const z of [-1.4, 3.4]) { fix.push([x, z, -1.2, on ? 1 : 0, cold]); if (on) lamp1(hall, x, -1.7, z, cold, .95 * on, 13); } }
  lamp1(hall, -33, -3.4, 1, day, 5, 16); lamp1(hall, 35, -3.4, 1, day, 5, 16);
  for (const [r, a, b] of [[R[3], -146, -36], [R[4], 38, 148], [R[5], 38, 84], [R[6], -82, -36]]) { const z = (r.z0 + r.z1) / 2; for (let x = a, i = 0; x < b; x += 13, i++) { const c = i % 4 === 2 ? red : warm, on = i % 5 !== 3; fix.push([x, r.z0 + .12, -3.9, on ? 2 : 3, c]); if (on) lamp1(r, x, -4, r.z0 + .5, c, c === red ? 1.1 : 1.25, 14); } }
  lamp1(R[3], -150, -5, -5.5, day, 4.4, 17); lamp1(R[4], 150, -5, 7.5, day, 4.4, 17); lamp1([R[7]], -99.9, -5.7, -11, red, .8, 10); lamp1([R[9]], 99.9, -5.7, 13, red, .8, 10); for (const [r, x, z] of [[R[8], -103, -19.5], [R[8], -96, -19.5], [R[10], 97, 21.5], [R[10], 104, 21.5]]) { lamp1(r, x, -5.3, z, warm, 1.25, 12); fix.push([x, z, -4.7, 4, warm]); }
  // walls, floors and ceilings; an opening is left wherever another room or a ramp touches this one
  const touch = r => [...R.filter(q => q !== r), ...RP.map(q => ({ x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1, f: q.y, c: q.c, ramp: 1 }))];
  for (const r of R) {
    const L = lamps.get(r) || [], isH = hall.includes(r), wl = isH ? UGL.tile : r.n === 'cor' || r.n === 'bunk' || r.n === 'store' ? UGL.brick : UGL.conc, ws = isH ? 1.9 : wl === UGL.brick ? 2.2 : 2.6, fl = r.n === 'plat' ? UGL.floor : r.n === 'bunk' || r.n === 'store' || r.n === 'cor' ? UGL.conc : UGL.earth, W = r.x1 - r.x0, D = r.z1 - r.z0;
    ugQuad([r.x0, r.f, r.z1], [1, 0, 0], W, [0, 0, -1], D, fl, fl === UGL.floor ? 2.4 : 2.8, L, isH ? 0 : 1); ugQuad([r.x0, r.c, r.z0], [1, 0, 0], W, [0, 0, 1], D, UGL.conc, 3, L, isH ? 0 : 1); solid(r.x0 - .5, r.c, r.z0 - .5, r.x1 + .5, isH ? -.12 : Math.min(-1.95, r.c + 1.4), r.z1 + .5, 'concrete');
    for (const [ax, at, s] of [['x', r.x0, 1], ['x', r.x1, -1], ['z', r.z0, 1], ['z', r.z1, -1]]) { const lo = ax === 'x' ? r.z0 : r.x0, hi = ax === 'x' ? r.z1 : r.x1, T = touch(r).filter(q => ax === 'x' ? Math.abs((s > 0 ? q.x1 : q.x0) - at) < EPS && q.z1 > lo && q.z0 < hi : Math.abs((s > 0 ? q.z1 : q.z0) - at) < EPS && q.x1 > lo && q.x0 < hi).map(q => ({ a: Math.max(lo, ax === 'x' ? q.z0 : q.x0), b: Math.min(hi, ax === 'x' ? q.z1 : q.x1), f: q.f, c: q.c })).sort((p, q) => p.a - q.a);
      const seg = (a, b, f, c) => { if (b - a < .02 || c - f < .02) return; // the visible side looks into the room
        const y = f, h = c - f; if (ax === 'x') s > 0 ? ugQuad([at, y, b], [0, 0, -1], b - a, [0, 1, 0], h, wl, ws, L) : ugQuad([at, y, a], [0, 0, 1], b - a, [0, 1, 0], h, wl, ws, L); else s > 0 ? ugQuad([a, y, at], [1, 0, 0], b - a, [0, 1, 0], h, wl, ws, L) : ugQuad([b, y, at], [-1, 0, 0], b - a, [0, 1, 0], h, wl, ws, L);
        const o = at - s * .5, m0 = Math.min(at, o), m1 = Math.max(at, o); ax === 'x' ? solid(m0, f - .1, a, m1, c + .05, b, 'concrete') : solid(a, f - .1, m0, b, c + .05, m1, 'concrete'); };
      let p = lo; for (const t of T) { seg(p, t.a, r.f, r.c); seg(t.a, t.b, r.f, Math.max(r.f, t.f)); seg(t.a, t.b, Math.min(r.c, t.c), r.c); p = t.b; } seg(p, hi, r.f, r.c); }
  }
  ugFlush();
  // ramps in the open: steps, side walls, the lintel over the way in
  for (const q of RP) { const D = q.z1 - q.z0, W = q.x1 - q.x0, n = Math.round(-q.y / .25), sun = [[q.low ? q.x0 : q.x1, 4, (q.z0 + q.z1) / 2, 1.1, 1.08, 1, 3.2, 900], [(q.x0 + q.x1) / 2, 3, (q.z0 + q.z1) / 2, 1, 1, .98, 2.2, 900], [q.low ? q.x1 + 3 : q.x0 - 3, q.y + 3.4, (q.z0 + q.z1) / 2, .8, .85, .9, 2.4, 700]];
    for (let i = 0; i < n; i++) { const w = W / n, X = q.low ? q.x0 + i * w : q.x1 - (i + 1) * w, y = q.y * (i + .5) / n; ugQuad([X, y, q.z1], [1, 0, 0], w, [0, 0, -1], D, UGL.conc, 2.4, sun, 0); if (i) q.low ? ugQuad([X, y, q.z1], [0, 0, -1], D, [0, 1, 0], -q.y / n, UGL.conc, 2.4, sun, 0) : ugQuad([X + w, y, q.z0], [0, 0, 1], D, [0, 1, 0], -q.y / n, UGL.conc, 2.4, sun, 0); }
    ugQuad([q.x0, q.y - .3, q.z0], [1, 0, 0], W, [0, 1, 0], -q.y + .3, UGL.tile, 1.9, sun, 0); ugQuad([q.x1, q.y - .3, q.z1], [-1, 0, 0], W, [0, 1, 0], -q.y + .3, UGL.tile, 1.9, sun, 0);
    const X = q.low ? q.x1 : q.x0; q.low ? ugQuad([X, q.c, q.z0], [0, 0, 1], D, [0, 1, 0], -q.c, UGL.tile, 1.9, sun, 0) : ugQuad([X, q.c, q.z1], [0, 0, -1], D, [0, 1, 0], -q.c, UGL.tile, 1.9, sun, 0);
    const K = '#b9b2a6'; for (const z of [q.z0 - .35, q.z1 + .35]) { B.concrete.box((q.x0 + q.x1) / 2, .32, z, W + 1.4, 1.1, .7, K); solid(q.x0 - .7, q.y, Math.min(z - .35, z), q.x1 + .7, .87, Math.max(z + .35, z), 'concrete'); }
    { const x = X + (q.low ? .35 : -.35); B.concrete.box(x, .32, (q.z0 + q.z1) / 2, .7, 1.1, D + 1.4, K); solid(x - .35, q.c, q.z0 - .7, x + .35, .87, q.z1 + .7, 'concrete'); B.concrete.box((q.x0 + q.x1) / 2 + (q.low ? 5.4 : -5.4), 3.05, (q.z0 + q.z1) / 2, 7, .22, D + 2, '#8f8a80'); for (const a of [-3.2, 3.2]) for (const z of [q.z0 - .35, q.z1 + .35]) B.metal.box((q.x0 + q.x1) / 2 + (q.low ? 5.4 : -5.4) + a, 1.9, z, .16, 2.3, .16, '#6d6a66'); solid((q.x0 + q.x1) / 2 + (q.low ? 5.4 : -5.4) - 3.5, 2.94, q.z0 - 1, (q.x0 + q.x1) / 2 + (q.low ? 5.4 : -5.4) + 3.5, 3.16, q.z1 + 1, 'concrete'); }
    for (const z of [q.z0 + .55, q.z1 - .55]) { const x = q.low ? q.x0 - .2 : q.x1 + .2; B.concrete.box(x, .5, z, 1, 1.1, 1.05, '#a8a196'); solid(x - .5, -.1, z - .52, x + .5, 1.05, z + .52, 'concrete'); } // no way for cars
    { const xs = q.low ? [q.x0 - .8, q.x1 + .9] : [q.x0 - .9, q.x1 + .8]; B.concrete.box((xs[0] + xs[1]) / 2, -.16, q.z0 - .9, xs[1] - xs[0], .36, 1.5, '#a59e92').box((xs[0] + xs[1]) / 2, -.16, q.z1 + .9, xs[1] - xs[0], .36, 1.5, '#a59e92').box(q.low ? q.x0 - .55 : q.x1 + .55, -.165, (q.z0 + q.z1) / 2, 1.1, .36, D + 2, '#a59e92'); }
  }
  ugFlush();
  const HL = lamps.get(R[0]);
  for (let x = -28; x <= 32; x += 7.5) for (const z of [-2.45, 4.45]) { ugBox(x - .42, -7, z - .42, x + .42, -1.2, z + .42, UGL.tile, 1.9, HL, 'concrete'); ugBox(x - .52, -7, z - .52, x + .52, -6.75, z + .52, UGL.conc, 2, HL, null); }
  for (const [x, z, y, k, c] of fix) { const g = k === 1 ? [3.2, 3.6, 3.9] : k === 2 || k === 4 ? c.map(v => v * 3.4) : [.05, .05, .06]; if (k === 0 || k === 1) ugBox(x - 1.1, y - .14, z - .1, x + 1.1, y - .04, z + .1, 0, 1, HL, null, g); else if (k === 4) ugBox(x - .6, y - .12, z - .1, x + .6, y - .02, z + .1, 0, 1, HL, null, g); else ugBox(x - .22, y - .1, z, x + .22, y + .1, z + .16, 0, 1, HL, null, g); }
  for (const [r0, z] of [[-150, -5.5], [35, 7.5]]) for (const o of [-.76, .76]) { const a = r0, b = r0 + (r0 < 0 ? 185 : 115); for (let x = a; x < b; x += 20) ugBox(x, -8, z + o - .05, Math.min(b, x + 20), -7.84, z + o + .05, UGL.rust, 1.5, x < -33 ? lamps.get(R[3]) : x < 35 ? HL : lamps.get(R[4]), null); } for (const o of [-.76, .76]) { for (let x = -33; x < 88; x += 20) ugBox(x, -8, -5.5 + o - .05, Math.min(88, x + 20), -7.84, -5.5 + o + .05, UGL.rust, 1.5, x < 35 ? HL : lamps.get(R[5]), null); for (let x = -86; x < 35; x += 20) ugBox(x, -8, 7.5 + o - .05, Math.min(35, x + 20), -7.84, 7.5 + o + .05, UGL.rust, 1.5, x < -33 ? lamps.get(R[6]) : HL, null); }
  for (const [a, b, z, r] of [[-150, -33, -5.5, R[3]], [35, 150, 7.5, R[4]], [35, 84, -5.5, R[5]], [-82, -33, 7.5, R[6]]]) { const L = lamps.get(r); for (let x = a + 1; x < b; x += 1.6) ugBox(x - .12, -8, z - 1.3, x + .12, -7.93, z + 1.3, UGL.wood, 1.4, L, null); for (let x = a + 8; x < b; x += 9) { ugBox(x - .2, -8, z - 2.2, x + .2, -3.2, z - 1.95, UGL.conc, 2, L, null); ugBox(x - .2, -8, z + 1.95, x + .2, -3.2, z + 2.2, UGL.conc, 2, L, null); ugBox(x - .2, -3.45, z - 2.2, x + .2, -3.2, z + 2.2, UGL.conc, 2, L, null); } for (const y of [-5.2, -5.45, -5.7]) ugBox(a, y, z + 2.02, b, y + .07, z + 2.12, UGL.rust, 2, L, null); }
  ugFlush();
  // trains: open cars that can be entered from the platform
  const car = (x, z, s, open) => { const L = HL, l = 9.2, z0 = z - 1.4, z1 = z + 1.4, y0 = -7.02, y1 = -3.9, zp = s > 0 ? z1 : z0, zf = s > 0 ? z0 : z1, wall = (x0, x1, y0, y1, zz, k = UGL.train) => { const t = zz === zp ? [zp - (s > 0 ? .1 : 0), zp + (s > 0 ? 0 : .1)] : [zf - (s > 0 ? 0 : .1), zf + (s > 0 ? .1 : 0)]; ugBox(x0, y0, t[0], x1, y1, t[1], k, 2.4, L, 'metal'); };
    ugBox(x - l, y0 - .16, z0, x + l, y0, z1, UGL.conc, 2, L); ugBox(x - l, y1, z0, x + l, y1 + .16, z1, UGL.train, 2.4, L); ugBox(x - l, y1 + .16, z0 + .3, x + l, y1 + .3, z1 - .3, UGL.rust, 2.4, L); ugBox(x - l + .6, -7.9, z0 + .4, x + l - .6, y0 - .16, z1 - .4, UGL.rust, 2, L);
    const D = [-6, 0, 6]; let p = -l; for (const d of [...D, 99]) { const b = d === 99 ? l : d - .75; for (const zz of [zp, zf]) { wall(x + p, x + b, y0, y0 + 1.05, zz); wall(x + p, x + b, y1 - .55, y1, zz); wall(x + p, x + p + .16, y0 + 1.05, y1 - .55, zz); wall(x + b - .16, x + b, y0 + 1.05, y1 - .55, zz); } if (d === 99) break; if (!open) wall(x + d - .75, x + d + .75, y0, y1, zp, UGL.rust); else ugBox(x + d - .75, y1 - .5, Math.min(zp, zp - s * .1), x + d + .75, y1, Math.max(zp, zp - s * .1), UGL.train, 2.4, L); wall(x + d - .75, x + d + .75, y0, y1, zf, UGL.rust); p = d + .75; }
    for (const e of [-1, 1]) ugBox(x + e * (l - .08) - .08, y0, z0, x + e * (l - .08) + .08, y1, z1, UGL.train, 2.4, L); for (const a of [-3, 3]) ugBox(x + a - 1.7, y0, zf + s * .12, x + a + 1.7, y0 + .45, zf + s * .55, UGL.wood, 1.2, L, 'wood'); ugBox(x - l + .5, y1 - .05, z - .06, x + l - .5, y1 - .01, z + .06, 0, 1, L, null, open ? [1.6, 1.5, 1.2] : [.06, .06, .07]); };
  car(-20, -4.75, 1, true); car(-.6, -4.75, 1, true); car(18.8, -4.75, 1, false); car(22, 6.75, -1, true); car(2.6, 6.75, -1, false);
  for (const x of [-32.4, 34.4]) for (const [z0, z1] of [[-8, -3.3], [5.3, 10]]) for (let i = 0; i < 2; i++) { const s = x < 0 ? 1 : -1; ugBox(Math.min(x, x + s * (1 - i * .5)), -8, z0 + .1, Math.max(x, x + s * (1 - i * .5)), -8 + (i + 1) * .34, z1 - .1, UGL.conc, 2, HL, 'concrete'); }
  // rubble that closes the two dead tunnels
  for (const [x, z, s, r] of [[86, -5.5, -1, R[5]], [-84, 7.5, 1, R[6]]]) for (let i = 0; i < 26; i++) { const a = srnd() * 7, h = srnd() * Math.max(.4, 4.4 - a * .75), q = .4 + srnd() * .9; const X = x + s * a, Z = z + (srnd() - .5) * 3.4; ugBox(X - q / 2, -8, Z - q / 2, X + q / 2, -8 + Math.max(.25, h), Z + q / 2, i % 3 ? UGL.conc : UGL.brick, 1.7, lamps.get(r), 'concrete'); }
  // rooms
  { const L = lamps.get(R[8]); for (const x of [-106.8, -103.4, -96.6, -93.2]) for (const y of [-7.55, -6.3]) { ugBox(x - .5, y, -24.6, x + .5, y + .12, -22.5, UGL.wood, 1.2, L, 'wood'); if (y < -7) for (const a of [-.46, .46]) for (const z of [-24.55, -22.55]) ugBox(x + a - .04, -8, z - .04, x + a + .04, -5.9, z + .04, UGL.rust, 1, L, null); } ugBox(-101.3, -7.2, -21, -98.7, -7.1, -19.6, UGL.wood, 1.3, L, 'wood'); for (const [a, b] of [[-101.2, -20.9], [-98.8, -20.9], [-101.2, -19.7], [-98.8, -19.7]]) ugBox(a - .05, -8, b - .05, a + .05, -7.2, b + .05, UGL.wood, 1, L, null); }
  { const L = lamps.get(R[10]); for (const z of [19, 22.5, 26]) for (const x0 of [92.4, 101.5]) { for (const y of [-7.6, -6.5, -5.5]) ugBox(x0, y, z - .45, x0 + 5.6, y + .08, z + .25, UGL.rust, 1.6, L, y < -7 ? 'metal' : null); for (const a of [.05, 2.8, 5.55]) ugBox(x0 + a - .05, -8, z - .4, x0 + a + .05, -5.1, z + .2, UGL.rust, 1, L, null); for (let i = 0; i < 7; i++) { const x = x0 + .5 + i * .76, h = .3 + srnd() * .4, y = [-7.52, -6.42][i & 1]; ugBox(x - .28, y, z - .3, x + .28, y + h, z + .15, UGL.wood, .9, L, null); } } }
  ugFlush();
  const sign = (t, x, y, z, ry, w = 5.4, h = .9, col = '#23405c') => { const c = document.createElement('canvas'); c.width = 768; c.height = 128; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 768, 128); g.strokeStyle = '#e8e2d2'; g.lineWidth = 6; g.strokeRect(8, 8, 752, 112); g.fillStyle = '#f3eee0'; g.font = '64px "Russo One",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 384, 68); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(60,40,26,${srnd() * .3})`; g.fillRect(srnd() * 768, srnd() * 128, srnd() * 60, 2 + srnd() * 5); } const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: T, color: '#8d8d8d' })); m.position.set(x, y, z); m.rotation.y = ry; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); ugMeshes.push(m); };
  for (const x of [-16, 18]) { sign('ЦЕНТРАЛЬНАЯ', x, -2.6, -7.95, 0); sign('ЦЕНТРАЛЬНАЯ', x, -2.6, 9.95, Math.PI); } sign('ВЫХОД В ГОРОД', -32.93, -1.62, 1, Math.PI / 2, 4, .66, '#2c5a3a'); sign('ВЫХОД В ГОРОД', 34.93, -1.62, 1, -Math.PI / 2, 4, .66, '#2c5a3a');
  for (const q of RP.slice(0, 2)) { const x = (q.x0 + q.x1) / 2 + (q.low ? 5.4 - 3.56 : -5.4 + 3.56); sign('М  ЦЕНТРАЛЬНАЯ', x, 3.05, 1, q.low ? -Math.PI / 2 : Math.PI / 2, 5, .8, '#a8322a'); }
  lowY = 1; for (const [x, z, a] of [[-12, .2, 1], [14, 1.9, 1], [-22, 3.2, 0], [25, -1.4, 0]]) bags(x, z, a, 5); for (const [x, z, s] of [[-7, 3.4, 1.2], [-5.7, 3.6, 1], [8, -1.6, 1.25], [19, 3.3, 1.2], [-17, -1.7, 1.1]]) crate(x, z, s); for (const [x, z, s] of [[-105.6, -16, 1.2], [-104.2, -15.8, 1], [94, 24.6, 1], [106.6, 17.4, 1.2], [-120, -6.7, 1.2], [118, 8.8, 1.2], [70, 6.4, 1.1], [-64, -4.3, 1.1]]) crate(x, z, s); bags(-75, -6.2, 1, 4); bags(80, 8.2, 1, 4); lowY = 0;
}
const ugDay = x => Math.max(Math.exp(-(x + 33) / 6), Math.exp(-(35 - x) / 6)); // how much daylight still reaches this place on the platform
function ugView(dt) { // the light on the player's own hands and weapon, and how far one has to see
  const c = camera.position, u = FM.under(c.x, c.z), inn = u !== null && c.y < -2.2 && c.y > u - .5, e = Math.abs(c.x) < 36 ? ugDay(c.x) : Math.exp(-(150 - Math.abs(c.x)) / 8); ugK = lerp(ugK, inn ? 1 - .8 * clamp(e, 0, 1) : 0, 1 - Math.exp(-5 * dt)); gunSun.intensity = lerp(2.6, .22, ugK); gunHemi.intensity = lerp(1.7, .62, ugK);
  const far = inn && ugK > .55 ? 175 : Q.far || 1900; if (camera.far !== far) { camera.far = far; camera.updateProjectionMatrix(); sky.scale.setScalar(far < 1900 ? far * .9 / 1700 : 1); } if (echo) echo.gain.value = inn ? 2.4 : 1; const near = Math.hypot(Math.max(0, Math.abs(c.x) - 170), c.z) < (c.y < -2 ? 400 : 190); for (const m of ugMeshes) m.visible = near;
}

/* ---------- "Фронт": the town, the villages and the country round it ---------- */
function shed(x, z, w, d, h) { // a burnt-out factory hall: frame, torn walls, half of a roof
  for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) { const X = x - w / 2 + i * w / 6, Z = z + s * d / 2; B.concrete.box(X, h / 2, Z, .6, h, .6, '#a39c90'); solid(X - .3, 0, Z - .3, X + .3, h, Z + .3, 'concrete'); }
  for (let i = 0; i <= 6; i++) { const X = x - w / 2 + i * w / 6; B.metal.box(X, h + .25, z, .3, .5, d, '#7a5a48'); if (i < 6 && (i * 7 + 2) % 5 < 3) { B.metal.box(X + w / 12, h + .6, z - d / 4, w / 6, .1, d / 2, '#7b6a5e'); solid(X, h + .5, z - d / 2, X + w / 6, h + .68, z, 'metal'); } }
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const X = x - w / 2 + (i + .5) * w / 6, Z = z + s * d / 2, H = [h * .8, 1.3, 0, h * .55, h * .9, 1][(i + (s > 0 ? 2 : 0)) % 6]; if (H < .1) continue; B.concrete.box(X, H / 2, Z, w / 6 - .6, H, .35, i & 1 ? '#b6a893' : '#a89e90'); solid(X - w / 12 + .3, 0, Z - .18, X + w / 12 - .3, H, Z + .18, 'concrete'); }
  for (const s of [-1, 1]) for (const [a, b, H] of [[-d / 2 + d * .16, d * .28, h * .85], [d / 2 - d * .16, d * .28, h * .6]]) { const X = x + s * w / 2, Z = z + a; B.concrete.box(X, H / 2, Z, .35, H, b, '#ada291'); solid(X - .18, 0, Z - b / 2, X + .18, H, Z + b / 2, 'concrete'); }
}
function chimney(x, z, h, r = 1.5) { B.concrete.cyl(x, h / 2, z, r * .72, r, h, '#a0705c', 0, 0, 0, 16); for (const y of [.55, .8, .95]) B.concrete.cyl(x, h * y, z, r * (1 - .28 * y) + .08, r * (1 - .28 * y) + .08, .5, '#d7cfc4', 0, 0, 0, 16); solid(x - r * .8, 0, z - r * .8, x + r * .8, h, z + r * .8, 'concrete'); }
function silo(x, z, r, h, c) { B.concrete.cyl(x, h / 2, z, r, r, h, c, 0, 0, 0, 22); B.metal.cyl(x, h + .9, z, .5, r + .12, 1.8, '#8c857c', 0, 0, 0, 22); solid(x - r * .92, 0, z - r * .55, x + r * .92, h, z + r * .55, 'concrete'); solid(x - r * .55, 0, z - r * .92, x + r * .55, h, z + r * .92, 'concrete'); solid(x - r * .74, 0, z - r * .74, x + r * .74, h, z + r * .74, 'concrete'); }
function wagon(x, z, c, half) { const L = 6.4; B.metal.box(x, 1, z, L * 2, .3, 2.7, '#4c443e'); for (const a of [-4.6, -3.4, 3.4, 4.6]) for (const b of [-.75, .75]) B.metal.cyl(x + a, .48, z + b, .46, .46, .16, '#3b3531', Math.PI / 2, 0, 0, 12); const H = half ? 1.3 : 2.7; for (const s of [-1, 1]) { B.metal.box(x, 1.15 + H / 2, z + s * 1.33, L * 2, H, .08, c); B.metal.box(x + s * L, 1.15 + H / 2, z, .08, H, 2.7, c); for (let i = 0; i < 6; i++) B.metal.box(x - L + 1.1 + i * 2.12, 1.15 + H / 2, z + s * 1.4, .12, H, .1, '#5a4a40'); } if (!half) B.metal.box(x, 1.2 + H, z, L * 2 + .1, .12, 2.8, '#6f625a'); solid(x - L, .3, z - 1.4, x + L, 1.15 + H, z + 1.4, 'metal'); }
function dugout(x, z) { // logs and earth laid over a piece of trench
  const y = 0, h = height(x + 3, z); for (let i = 0; i < 8; i++) { const Z = z - 1.75 + i * .5; B.wood.cyl(x, h + .52, Z, .17, .17, 4.6, i & 1 ? '#6f563c' : '#7d6245', 0, 0, Math.PI / 2, 8); } B.sack.box(x, h + .84, z, 4.4, .36, 4.1, '#7b6a50', .02, 0, -.02); solid(x - 2.3, h + .36, z - 1.95, x + 2.3, h + 1, z + 1.95, 'wood'); for (const s of [-1, 1]) for (const e of [-1, 0, 1]) B.sack.ball(x + s * 2.1, h + .3, z + e * 1.3, .36, '#a78f62', .9, .6, 1.5); }
const pylonAt = []; function pylons() { // a power line across the whole country
  const q = new Batch(), c = '#7d8287'; for (const s of [-1, 1]) for (const t of [-1, 1]) q.geom(new THREE.CylinderGeometry(.09, .16, 25, 5).translate(0, 12.5, 0), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-t * .062, 0, s * .062)).setPosition(s * 1.7, 0, t * 1.7), c); for (let i = 1; i < 8; i++) { const w = 1.7 * (1 - i / 9) * 2; q.box(0, i * 3, 0, w, .08, .08, c).box(0, i * 3, 0, .08, .08, w, c).box(0, i * 3 - 1.4, .85 * (1 - i / 9) * 2, w * 1.25, .07, .07, c, 0, 0, i & 1 ? .9 : -.9).box(0, i * 3 - 1.4, -.85 * (1 - i / 9) * 2, w * 1.25, .07, .07, c, 0, 0, i & 1 ? -.9 : .9); } for (const [y, w] of [[19, 9], [22, 7]]) q.box(0, y, 0, w, .22, .3, c); for (const X of [-4.3, 4.3, -3.3, 3.3]) q.box(X, Math.abs(X) > 4 ? 18.3 : 21.3, 0, .1, 1.3, .1, '#5a4638'); const n1 = q.p.length / 3;
  const st = 260; for (const X of [-4.3, 4.3, -3.3, 3.3]) { const Y = Math.abs(X) > 4 ? 17.7 : 20.7; for (let i = 0; i < 10; i++) { const f = t => Y - 26 * t * (1 - t), a = i / 10, b = (i + 1) / 10, L = Math.hypot(st / 10, f(b) - f(a)); q.box(X, (f(a) + f(b)) / 2, (a + b) / 2 * st, .045, .045, L, '#2d2c2c', -Math.atan2(f(b) - f(a), st / 10)); } }
  const g = q.build(), m = M.plain, A = []; for (let z = -59000; z < 58700; z += st) { if (Math.abs(z + st / 2) < 560) continue; const x = 330, y0 = height(x, z), y1 = height(x, z + st), e = new THREE.Matrix4().set(1, 0, 0, x, 0, 1, (y1 - y0) / st, y0, 0, 0, 1, z, 0, 0, 0, 1); A.push(e); solid(x - 1.8, y0 - 1, z - 1.8, x + 1.8, y0 + 25, z + 1.8, 'metal'); }
  for (let i = 0; i < A.length; i += 3) { const L = A.slice(i, i + 3), o = new THREE.InstancedMesh(g, m, L.length), z0 = L[0].elements[14]; L.forEach((e, k) => { e.elements[12] -= 330; e.elements[14] -= z0; o.setMatrixAt(k, e); }); o.position.set(330, 0, z0); o.updateMatrixWorld(); o.matrixAutoUpdate = false; o.castShadow = false; o.computeBoundingSphere(); const b = o.boundingSphere.clone(); b.center.add(o.position); pieces.push({ m: o, b, k: 2.6 }); scene.add(o); }
}
function frontPicture() { // the ground of the middle square kilometre seen from above
  const S = isTouch ? 1536 : 2048, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / 1000, X = v => (v + 500) * k, F = ['#5b4a3a', '#a08c60', '#5f6345', '#80754f'];
  for (const a of [-1, 0]) for (const b of [-1, 0]) { g.fillStyle = F[FM.fieldKind(a * 320 + 1, b * 450 + 1)]; g.fillRect(X(a * 500), X(b * 500), 500 * k + 1, 500 * k + 1); }
  for (let i = 0; i < 7000; i++) { const v = srnd(); g.fillStyle = v < .4 ? 'rgba(92,76,56,.13)' : v < .75 ? 'rgba(128,118,82,.13)' : 'rgba(88,92,56,.15)'; g.beginPath(); g.ellipse(srnd() * S, srnd() * S, (2 + srnd() * 20) * k * 2, (1 + srnd() * 8) * k * 2, srnd() * 3, 0, 7); g.fill(); }
  g.lineCap = g.lineJoin = 'round'; const path = (L, w, col) => { g.strokeStyle = col; g.lineWidth = w * k; g.beginPath(); L.forEach(([x, z], i) => i ? g.lineTo(X(x), X(z)) : g.moveTo(X(x), X(z))); g.stroke(); }, blot = (x, z, r, col) => { const q = g.createRadialGradient(X(x), X(z), 0, X(x), X(z), r * k); q.addColorStop(0, col); q.addColorStop(.7, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(X(x), X(z), r * k, 0, 7); g.fill(); };
  for (const f of FLAGS) blot(f.x, f.z, f.id === 'C' ? 96 : 52, f.id === 'C' || f.id === 'D' || f.id === 'E' ? 'rgba(112,104,94,.75)' : 'rgba(104,88,66,.6)'); for (const t of [1, 2]) blot(BASE[t].x, BASE[t].z, 42, 'rgba(98,86,70,.85)'); for (const s of [-1, 1]) { g.fillStyle = 'rgba(88,72,54,.42)'; g.fillRect(X(s * 102 - 22), X(-210), 44 * k, 400 * k); }
  for (const H of CITY) if (Math.abs(H.x) < 500 && Math.abs(H.z) < 500) { g.fillStyle = 'rgba(126,119,110,.9)'; g.fillRect(X(H.x - H.w / 2 - 3), X(H.z - H.d / 2 - 3), (H.w + 6) * k, (H.d + 6) * k); }
  for (const r of FM.ROADS) path(r, 9.5, 'rgba(96,84,68,.6)'); FM.ROADS.forEach((r, i) => path(r, 6.6, i > 4 ? '#7c6d58' : '#74716c')); FM.ROADS.forEach((r, i) => { if (i < 5) { path(r, 4.6, '#67645f'); path(r, 2.2, '#706d68'); } else { path(r, 4, '#64553f'); path(r, 2, '#7f7059'); } });
  g.fillStyle = '#8b867d'; g.fillRect(X(-58), X(-16), 118 * k, 34 * k); for (let i = 0; i < 5200; i++) { const x = srnd() * 700 - 350, z = srnd() * 500 - 250; g.fillStyle = srnd() < .5 ? 'rgba(58,48,38,.28)' : 'rgba(150,140,122,.25)'; g.fillRect(X(x), X(z), (.4 + srnd() * 2.2) * k, (.4 + srnd() * 2.2) * k); }
  for (const t of FM.TRENCH) { path(t, 6.4, '#6f5c44'); path(t, 3, '#4c3e2f'); } for (const [x, z, r] of FM.CR) { const q = g.createRadialGradient(X(x), X(z), 0, X(x), X(z), r * 1.8 * k); q.addColorStop(0, 'rgba(38,32,27,.95)'); q.addColorStop(.55, 'rgba(66,54,42,.8)'); q.addColorStop(1, 'rgba(90,76,58,0)'); g.fillStyle = q; g.beginPath(); g.arc(X(x), X(z), r * 1.8 * k, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return TEX.field = t;
}
/* ---------- small things of the far towns, villages and airfields: one model for each kind, put out when the player comes near ---------- */
const STAND = {}, KEEP = {
  farm0: () => { container(-4, -14, 0, '#5f7480'); truck(13, -18, 0); bags(4, -6, 0); crate(2, -10, 1.3); barrier(-14, 24, 0); }, farm1: () => { container(-4, -14, 1, '#8a5a44'); truck(20, -20, 1); bags(4, -6, 0); crate(1, -9, 1.3); crate(2.4, -9.2, 1); silo(36, -22, 2.6, 8, '#a79d8f'); }, farm2: () => { container(-6, -15, 0, '#6e7a5a'); container(-6, -20, 0, '#5f7480'); bags(5, -7, 1); truck(24, -16, 0); crate(3, -12, 1.2); },
  yard: () => { shed(18, 12, 22, 13, 5.5); silo(38, 4, 2.8, 9, '#a39a8e'); silo(38, 11, 2.8, 9, '#b0a698'); container(2, -16, 0, '#8a5a44'); truck(-10, -20, 0); bags(4, -7, 0); },
  town0: () => { for (const [x, z, a] of [[-14, 2, 1], [47, 1.5, 0], [2, -50, 1], [92, 46, 1], [-88, -40, 1]]) truck(x, z, a); for (const [x, z, a, c] of [[48, 48, 0, '#5f7480'], [48, 52, 0, '#8a5a44'], [-50, 46, 1, '#6e7a5a'], [-46, -50, 0, '#7b5d6b'], [50, -48, 1, '#8b8f94']]) container(x, z, a, c); for (const [x, z, a] of [[6, 9, 0], [-7, -9, 1], [9, -7, 1], [-9, 7, 0], [30, 4.5, 0], [-32, -4.6, 0], [4.6, 36, 1], [-4.6, -30, 1]]) bags(x, z, a, 6); for (const [x, z, a] of [[-24, 5, 0], [24, -5, 0], [5, 24, 1], [-5, -70, 1], [70, 5, 0]]) barrier(x, z, a); for (const [x, z] of [[44, 46], [-46, 52], [54, -44], [-52, -46], [12, 44]]) crate(x, z, 1.25); for (const [x, z, c] of [[14, 40, '#b5452c'], [19, 40, '#2f6f86'], [24, 40, '#c98b2e']]) stall(x, z, 0, c); },
  town1: () => { shed(-50, 48, 20, 14, 6); chimney(-36, 50, 24, 1.3); for (const [x, z, a] of [[16, -2, 1], [-60, 2, 0], [-2, 62, 1], [60, 92, 0], [-40, -89, 0]]) truck(x, z, a); for (const [x, z, a, c] of [[50, 47, 1, '#8a5a44'], [45, -50, 0, '#5f7480'], [45, -46, 0, '#6e7a5a'], [-48, -48, 1, '#5f7480']]) container(x, z, a, c); for (const [x, z, a] of [[7, 8, 1], [-8, -7, 0], [8, -9, 0], [-7, 9, 1], [36, -4.5, 0], [-28, 4.6, 0]]) bags(x, z, a, 6); for (const [x, z, a] of [[26, 5, 0], [-26, -5, 0], [-5, 30, 1], [5, -28, 1]]) barrier(x, z, a); for (const [x, z] of [[53, 44], [-44, 44], [48, -42], [-53, -44]]) crate(x, z, 1.3); },
  air: () => { shed(-78, -78, 44, 26, 9); shed(-22, -78, 44, 26, 9); B.concrete.box(34, 7, -76, 7, 14, 7, '#b3aa9c').box(34, 15.6, -76, 9.4, .4, 9.4, '#8b8478').box(34, 18.6, -76, 9.4, .4, 9.4, '#8b8478').box(34, 17.1, -76, 8.4, 2.8, 8.4, '#26343d'); solid(30.5, 0, -79.5, 37.5, 18.8, -72.5, 'concrete'); for (const x of [58, 67, 76]) silo(x, -84, 3.4, 7, '#c4bdb0'); for (const [x, z, a, c] of [[50, -60, 0, '#5f7480'], [58, -60, 0, '#6e7a5a'], [-110, -60, 1, '#8a5a44'], [-114, -70, 1, '#5f7480']]) container(x, z, a, c); truck(12, -48, 0); truck(-50, -52, 0); truck(84, -56, 1); for (const [x, z, a] of [[0, -40, 0], [-40, -38, 0], [44, -44, 0], [-100, -46, 1]]) bags(x, z, a, 7); for (const [x, z] of [[24, -66], [26, -66.4], [-52, -62], [70, -70]]) crate(x, z, 1.3); B.metal.cyl(120, 4, -30, .06, .08, 8, '#d8d4cc').cyl(121.4, 7.6, -30, .16, .42, 2.6, '#e0632f', 0, 0, Math.PI / 2, 12); } };
function keepModel(t) { // build the model of one kind at the middle of an empty flat world
  const old = { ...B }; for (const k in B) B[k] = new Batch(); capS = []; flatY = 1; try { KEEP[t](); } finally { flatY = 0; } const S = capS, L = []; capS = null; for (const k in B) { if (B[k].p.length) L.push([B[k].build(), M[k]]); B[k] = old[k]; } return STAND[t] = { L, S };
}
const cityGroups = new Map(); let nearF = [];
function cityGroup(x, z) { const i = Math.floor(x / 4000), j = Math.floor(z / 4000), k = i + ',' + j; let g = cityGroups.get(k); if (!g) { g = new THREE.Group(); g.at = [i * 4000 + 2000, j * 4000 + 2000]; g.visible = false; g.matrixAutoUpdate = g.matrixWorldAutoUpdate = false; scene.add(g); cityGroups.set(k, g); } return g; }
function farTick(p) { // what of the far country has to be there now
  for (const g of cityGroups.values()) g.visible = Math.max(Math.abs(p.x - g.at[0]), Math.abs(p.z - g.at[1])) < 3200; nearF.length = 0; const R = Math.min(camera.far, 260 + Q.props * 1.6);
  for (const f of FM.FARMS) { const D = Math.max(Math.abs(p.x - f.x), Math.abs(p.z - f.z)) - (f.a === 'f' || f.r < 100 ? 40 : 130); if (D < 1500) nearF.push(f); if (D > 900) { if (f.g) f.g.visible = false; continue; } if (!f.g) { const T = STAND[f.t] || keepModel(f.t); f.g = new THREE.Group(); f.g.position.set(f.x, f.y, f.z); for (const [g, m] of T.L) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; f.g.add(o); } scene.add(f.g); f.g.updateMatrixWorld(true); f.g.matrixAutoUpdate = f.g.matrixWorldAutoUpdate = false; for (const b of T.S) solid(b.x0 + f.x, b.y0 + f.y, b.z0 + f.z, b.x1 + f.x, b.y1 + f.y, b.z1 + f.z, b.kind); } f.g.visible = D < R; }
}
/* ---------- the map of the whole country on the M key: first 12 km round the player, then all 120 km ---------- */
let bigM = 0, bigT = 0, bigC, bigP, inPlace = '';
function bigMap() { if (!FRONT) return; bigM = (bigM + 1) % 3; bigT = 0; if (!bigC) { bigC = document.createElement('canvas'); bigC.width = bigC.height = 1000; bigC.style.cssText = 'position:fixed;left:50%;top:50%;width:min(86vmin,900px);height:min(86vmin,900px);transform:translate(-50%,-50%);border-radius:6px;z-index:6;pointer-events:none;opacity:.95'; document.body.append(bigC); } bigC.hidden = !bigM; }
function bigDraw(dt) {
  if ((bigT -= dt) > 0) return; bigT = .2; const p = me.veh?.pos || me.pos; { const t = FM.TOWNS.find(t => Math.hypot(t.x - p.x, t.z - p.z) < 260) || FM.AIR.find(t => Math.hypot(t.x - p.x, t.z - p.z) < 640), n = t?.name || ''; if (n !== inPlace) { inPlace = n; if (n) { if (!bigP) { bigP = document.createElement('div'); bigP.style.cssText = 'position:fixed;left:0;right:0;top:19vh;text-align:center;font:400 34px "Russo One",Impact,sans-serif;color:#fff6e6;text-shadow:0 2px 8px #000a;pointer-events:none;z-index:4;transition:opacity 1s'; document.body.append(bigP); } bigP.textContent = n; bigP.style.opacity = 1; setTimeout(() => { bigP.style.opacity = 0; }, 3500); } } }
  if (!bigM) return; if (!started || paused) { bigM = 0; bigC.hidden = true; return; } const all = bigM === 2, W = all ? 122000 : 12000, cx = all ? 0 : clamp(p.x, -55000, 55000), cz = all ? 0 : clamp(p.z, -55000, 55000), k = 1000 / W, X = v => (v - cx) * k + 500, Y = v => (v - cz) * k + 500, g = bigC.getContext('2d'); g.fillStyle = '#5c5140'; g.fillRect(0, 0, 1000, 1000);
  if (!all) { const F = ['#574839', '#8d7c57', '#5c6043', '#756b4a']; for (let i = Math.floor((cx - W / 2) / FM.FX); i <= (cx + W / 2) / FM.FX; i++) for (let j = Math.floor((cz - W / 2) / FM.FZ); j <= (cz + W / 2) / FM.FZ; j++) { g.fillStyle = F[FM.fieldKind(i * FM.FX + 1, j * FM.FZ + 1)]; g.fillRect(X(i * FM.FX) + .5, Y(j * FM.FZ) + .5, FM.FX * k - 1, FM.FZ * k - 1); } }
  g.strokeStyle = '#d9cdb4'; g.lineWidth = all ? 3 : 5; for (let i = -2; i <= 2; i++) { const a = i * FM.RS; g.beginPath(); g.moveTo(X(a), Y(-59500)); g.lineTo(X(a), Y(59500)); g.moveTo(X(-59500), Y(a)); g.lineTo(X(59500), Y(a)); g.stroke(); }
  g.fillStyle = '#3a2d29'; for (const f of FM.FARMS) if (f.r < 100) { const s = all ? 3 : 9; g.fillRect(X(f.x) - s / 2, Y(f.z) - s / 2, s, s); } g.textAlign = 'center'; const text = (t, x, y, c, z = 21) => { g.font = z + 'px "Russo One",sans-serif'; g.lineWidth = 5; g.strokeStyle = 'rgba(30,21,24,.85)'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
  for (const t of FM.AIR) { g.fillStyle = '#e8e2d2'; const w = Math.max(26, 1200 * k); g.fillRect(X(t.x) - w / 2, Y(t.z) - 3, w, 6); if (!all && Math.abs(X(t.x) - 500) < 480) text(t.name, X(t.x), Y(t.z) + 30, '#e8e2d2'); } for (const t of FM.TOWNS) { const s = Math.max(12, 260 * k); g.fillStyle = '#fff6e6'; g.fillRect(X(t.x) - s / 2, Y(t.z) - s / 2, s, s); if (Math.abs(X(t.x) - 500) < 500) text(t.name, clamp(X(t.x), 80, 920), Y(t.z) + s / 2 + 22, '#fff6e6', all ? 17 : 22); }
  { const s = Math.max(16, 1000 * k); g.strokeStyle = '#ffd23e'; g.lineWidth = 3; g.strokeRect(X(0) - s / 2, Y(0) - s / 2, s, s); text('ФРОНТ', X(0), Y(0) - s / 2 - 10, '#ffd23e'); if (!all) for (const f of FLAGS) { g.fillStyle = TC[f.own]; g.beginPath(); g.arc(X(f.x), Y(f.z), 6, 0, 7); g.fill(); } }
  for (const v of vehicles) if (!v.dead && !v.hidden && v.team === me.team) { g.fillStyle = TC[v.team]; g.fillRect(X(v.pos.x) - 4, Y(v.pos.z) - 4, 8, 8); } for (const s of soldiers) if (s.net && s.alive && s.team === me.team) { g.fillStyle = '#7dff9a'; g.beginPath(); g.arc(X(s.pos.x), Y(s.pos.z), 7, 0, 7); g.fill(); text(s.name, X(s.pos.x), Y(s.pos.z) - 13, '#7dff9a', 19); }
  g.save(); g.translate(X(p.x), Y(p.z)); g.rotate(-P.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#1e1518'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -18); g.lineTo(12, 13); g.lineTo(0, 6); g.lineTo(-12, 13); g.closePath(); g.stroke(); g.fill(); g.restore();
  g.textAlign = 'left'; g.fillStyle = 'rgba(30,21,24,.8)'; g.fillRect(0, 0, 1000, 44); g.font = '22px "Russo One",sans-serif'; g.fillStyle = '#fff6e6'; g.fillText(`${all ? 'Вся страна, 120 км' : 'Вокруг вас, 12 км'}`, 16, 30); g.textAlign = 'right'; const D = Math.hypot(p.x, p.z); g.fillText(`До фронта ${D < 950 ? Math.round(D / 10) * 10 + ' м' : (D / 1000).toFixed(1).replace('.', ',') + ' км'}${isTouch ? '' : '   М: ' + (all ? 'закрыть' : 'вся страна')}`, 984, 30);
}
const FRUBB = [[-20, 27, 5], [24, 29, 6], [-26, -17, 5], [50, -20, 5], [-60, -66, 6], [14, 78, 6], [-46, 28, 4], [20, 16, 7], [-14, -18, 7]], FRUIN = []; // houses that are already broken when the battle begins
function frontRuins() { for (const [H, L] of FRUIN) for (const [x, y, z, r] of L) cityBreak(H, V(H.x + x, H.y + y, H.z + z), r, 0); }
function frontMap() {
  cityKind('soviet', { core: [13.7, 7.1, 1.3, 13.2], roof: 1e9, col: ['#ffffff', '#e8dfd2'] }); cityKind('panel', { core: [4.4, 12.6, 1, 16.4], roof: 1e9, col: ['#ffffff', '#d6cfc6', '#f3dfca'] }); cityKind('bunker', { core: [.1, .1, .1, .2], roof: 1e9, sink: 2.1, col: ['#ffffff'] }); plantInit(); ugBuild();
  const T4 = (...a) => { tower4(...a); return CITY[CITY.length - 1]; }, hurtH = (H, ...L) => FRUIN.push([H, L]);
  { // the town round the station
    const a = T4('soviet', -30, 40, 0, 0), b = T4('soviet', 34, 41, 0, 1); T4('panel', -66, 26, 0, 1); T4('panel', 72, 28, 2, 2); const c = T4('soviet', -30, -28, 2, 2), d = T4('soviet', 36, -29, 2, 3); T4('soviet', -44, 84, 2, 1); const e = T4('panel', 6, 90, 1, 0); T4('soviet', 56, 86, 2, 2); const f = T4('soviet', -48, -78, 0, 3); T4('panel', 2, -82, 1, 2); T4('soviet', 56, -84, 0, 0); T4('panel', -80, -20, 0, 0); T4('panel', 84, -26, 2, 1);
    hurtH(a, [9, 9, 5, 5.5], [12, 5, 5, 4]); hurtH(b, [-10, 10, -5, 6], [-13, 6, -4, 4]); hurtH(c, [2, 10, -6, 5]); hurtH(d, [11, 11, 4, 6.5], [13, 7, 6, 4.5]); hurtH(e, [0, 13, 9, 6]); hurtH(f, [-10, 9, 6, 6]);
    for (const [x, z, k] of [[-14, 24, '#b5452c'], [-8, 25, '#2f6f86'], [16, 24, '#c98b2e'], [20, -18, '#4f8a5a']]) stall(x, z, 0, k); for (const [x, z, a] of [[-56, 1, 1], [58, 1, 1], [-22, 16, 0], [22, 15, 0], [0, -14, 0], [-6, 18, 0], [10, -16, 0]]) bags(x, z, a, 6); truck(-14, -47, 0); truck(26, -52, 0); truck(-2, 60, 0); truck(64, 57, 1); truck(-62, 62, 0); for (const [x, z] of [[-58, -8], [-60, 9], [60, -9], [61, 10], [-20, -50], [44, -44], [22, 63], [-36, 58]]) hog(x, z); for (let i = 0; i < 70; i++) { const c = FRUBB[i % FRUBB.length], a = srnd() * 6.283, q = srnd() * c[2], x = c[0] + Math.cos(a) * q, z = c[1] + Math.sin(a) * q, k = .3 + srnd() * .9; B.concrete.box(x, height(x, z) + k * .2, z, k * 1.5, k * .5, k, i & 1 ? '#aaa297' : '#94877a', srnd() - .5, srnd() * 6, srnd() - .5); if (k > .8) solid(x - k * .6, 0, z - k * .5, x + k * .6, k * .5, z + k * .5, 'concrete'); }
    for (const [x, z, a] of [[-26, 19, 0], [28, 19, 0], [-60, -46, 1], [70, -52, 1], [-70, 56, 1], [92, 58, 1]]) barrier(x, z, a);
    for (const [x, z, s] of [[-18, 28, 1.2], [6, 26, 1.3], [48, 14, 1.2], [-48, -14, 1.2], [18, -40, 1.2]]) crate(x, z, s); barrel(12, 22); barrel(-44, 18); for (const [x, z, a] of [[-40, 20, 0], [44, -14, 0], [-64, -30, 1], [66, 44, 1]]) if (!near(x, z, 1)) hesco(x, z, a, 4); for (const [x, z, a] of [[-52, -54, 0], [-18, -42.6, Math.PI], [16, -54, 0], [50, -47, Math.PI], [-40, 66, 0], [0, 54, Math.PI], [40, 66, 0], [80, 54, Math.PI]]) if (!near(x, z, .6)) lamp(x, z, a + Math.PI / 2); }
  { const { x, z } = FLAGS[0]; // the tree belt with dugouts
    pill(x + 16, z + 14, 6, 5, 'e'); pill(x - 22, z + 18, 6, 5, 'e'); truck(x + 2, z + 20, 0); hesco(x + 28, z + 4, 1, 5); hesco(x + 12, z - 28, 0, 4); for (const [a, b, c] of [[5, 5, 0], [-7, 3, 1], [9, -4, 1], [-3, -9 + 14, 0], [22, 24, 1], [-14, 8, 0]]) bags(x + a, z + b, c, 6); for (const [a, b] of [[-6, 10], [8, 9], [14, -4], [-18, 6]]) crate(x + a, z + b, 1.2); for (const [a, b] of [[40, -14], [42, -6], [39, 6], [43, 16]]) hog(x + a, z + b); wireRow(x + 46, z - 40, x + 47, z + 28); }
  { const { x, z } = FLAGS[1]; // the village
    kit('cot', x + 24, z - 18, 1); cottage(x + 22, z + 8, 10, 8, { color: '#cfc3ac', we: [door(1), win(-2)], n: [win(0)], s: [win(0)], e: [win(0)] }); kit('barn', x - 20, z + 26, 0); cottage(x - 22, z - 20, 9, 8, { color: '#d8c3a4', e: [door(1), win(-2)], s: [win(0)], n: [win(0)], we: [win(0)] }); kit('cot', x - 26, z + 2, 3); cottage(x + 4, z + 34, 10, 8, { color: '#b9c0b4', n: [door(1), win(-2.5)], e: [win(0)], s: [win(0)], we: [win(0)], fz: -1 }); ruin(x + 2, z - 32, 9, 7); kit('shop', x + 40, z + 26, 2);
    plankfence(x - 14, z - 28, x - 13, z - 12); plankfence(x + 12, z + 16, x + 30, z + 17); plankfence(x - 32, z + 12, x - 14, z + 13); well(x - 8, z + 10); cart(x + 8, z - 8, .4); truck(x - 4, z - 10, 1); for (const [a, b, c] of [[5, 5, 1], [-6, 0, 1], [1, -7, 0], [0, 9, 0], [14, -4, 1]]) bags(x + a, z + b, c, 5); crate(x + 9, z + 3, 1.3); crate(x - 8, z + 4, 1.2); barrel(x + 13, z + 12); for (const [a, b] of [[-6, 24], [-4.4, 25], [-8, 30]]) bale(x + a, z + b); }
  { const { x, z } = FLAGS[3]; // the factory
    shed(x + 2, z - 26, 44, 22, 8.5); shed(x - 32, z + 14, 24, 20, 7); chimney(x + 34, z - 6, 34, 1.9); chimney(x + 40, z - 14, 27, 1.5); T4('soviet', x + 24, z + 26, 2, 2); for (const [a, b, r, h] of [[32, 8, 3.4, 9], [40, 6, 3.4, 9]]) silo(x + a, z + b, r, h, '#a39a8e'); const C = ['#8a5a44', '#5f7480', '#6e7a5a', '#8b8f94', '#7b5d6b']; [[-10, 12, 0], [-9, 24, 1], [8, 12, 0], [-22, -6, 1], [10, -22, 0], [-8, -30, 1], [16, -30, 0]].forEach(([a, b, c], i) => container(x + a, z + b, c, C[i % 5]));
    for (const [a, b, c] of [[6, 4, 1], [-7, 3, 1], [0, -8, 0], [1, 8, 0], [-14, -14, 0]]) bags(x + a, z + b, c, 6); crate(x + 5, z - 5, 1.3); crate(x - 4, z - 24, 1.3); crate(x - 2.6, z - 24.3, 1); truck(x + 18, z + 6, 1); barrel(x - 5, z + 8); barrel(x - 5.8, z + 8.6); barrel(x + 12, z - 14); hog(x - 28, z - 14); hog(x - 32, z - 8); }
  { const { x, z } = FLAGS[4]; // the elevator and the railway
    for (let i = 0; i < 4; i++) for (const s of [0, 1]) silo(x - 14 + i * 9.4, z - 32 - s * 9.4, 4.6, 27, i + s & 1 ? '#b7ada0' : '#c1b7a9'); B.concrete.box(x + 0, 30.4, z - 36.7, 40, 3.4, 5, '#a89d90'); solid(x - 20, 28.7, z - 39.2, x + 20, 32.1, z - 34.2, 'concrete'); B.concrete.box(x + 27, 17, z - 36, 8, 34, 9, '#aba092'); solid(x + 23, 0, z - 40.5, x + 31, 34, z - 31.5, 'concrete');
    for (const o of [-.76, .76]) B.metal.box(x, .14, z + 26 + o, 170, .16, .1, '#7b5b48'); for (let i = 0; i < 110; i++) B.wood.box(x - 84 + i * 1.54, .04, z + 26, .24, .1, 2.5, '#5b4a3a'); wagon(x - 30, z + 26, '#7a4a3a'); wagon(x - 16.6, z + 26, '#5f6a5a', 1); wagon(x + 8, z + 26, '#7a4a3a', 1); wagon(x + 21.4, z + 26, '#5d6670'); wagon(x + 44, z + 26, '#7a4a3a');
    T4('panel', x - 34, z + 2, 0, 1); shed(x + 34, z + 6, 20, 16, 6.5); container(x - 12, z + 14, 0, '#5f7480'); container(x + 12, z + 16, 1, '#8a5a44'); for (const [a, b, c] of [[6, 4, 1], [-7, 1, 1], [0, -8, 0], [2, 9, 0], [16, -12, 1]]) bags(x + a, z + b, c, 6); crate(x + 9, z - 3, 1.3); crate(x - 9, z + 6, 1.2); truck(x + 2, z - 18, 0); truck(x - 18, z - 14, 1); barrel(x + 11, z + 5); }
  // the two lines
  trenchBoards(); for (const [x, z] of [[-101, -174], [-101.5, -126], [-101, -82], [-103, 9], [-101, 102], [-101.5, 150], [103, -168], [104, -120], [103, -92], [105, 9], [103, 104], [103.5, 152], [-265, -134], [-221, -135]]) { const k = FM.TRENCH.flatMap(t => t.slice(1).map((b, i) => [(t[i][0] + b[0]) / 2, (t[i][1] + b[1]) / 2])).sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z))[0]; dugout(...k); }
  for (const [x, z] of [[-116, -140], [-118, -96], [-116, 20], [-117, 92], [-116, 160]]) pill(x, z, 6, 5, 'e'); for (const [x, z] of [[118, -140], [118, -100], [118, 20], [118, 88], [117, 160]]) pill(x, z, 6, 5, 'w');
  for (const s of [-1, 1]) for (const [a, b] of [[-200, -72], [72, 180]]) { wireRow(s * 86, a, s * 85, b); for (let z = a + 6; z < b; z += 13) if (srnd() < .75 && FM.roadD(s * 78, z) > 6) hog(s * (74 + srnd() * 8), z); }
  for (let i = 0; i < 26; i++) { const x = (srnd() - .5) * 150, z = (srnd() < .5 ? -1 : 1) * (110 + srnd() * 80); if (near(x, z, 2.4) || FM.roadD(x, z) < 6) continue; i % 5 === 0 ? truck(x, z, i & 1) : i % 5 === 1 ? barrier(x, z, i & 1) : i % 5 === 2 ? hog(x, z) : bags(x, z, i & 1, 5); }
  for (const [x, z, a] of [[-320, -20, 1], [320, -14, 1], [-290, 60, 0], [300, 60, 0], [-160, 70, 1], [160, 62, 1], [-330, -90, 0], [330, 100, 0], [0, -150, 0], [0, 150, 0]]) bags(x, z, a, 6);
  // trees: belts and gardens
  const tree1 = (x, z, s = 1) => { if (near(x, z, 1.5) || FM.roadD(x, z) < 5) return; const v = srnd(); plant1(v < .5 ? 'bare' : v < .72 ? 'wide' : v < .84 ? 'oak' : v < .93 ? 'bush' : 'fir', x, z, (.7 + srnd() * .45) * s); };
  for (let x = -330; x < -160; x += 4.4) for (const o of [-158, -152, -147]) tree1(x + srnd() * 3, o + srnd() * 3); for (let z = -400; z < 420; z += 5) for (const s of [-1, 1]) { tree1(s * 352 + srnd() * 4, z + srnd() * 3); tree1(s * 357 + srnd() * 4, z + srnd() * 3); } for (let x = -330; x < 330; x += 5) for (const z of [262, 267, -268]) tree1(x + srnd() * 3, z + srnd() * 3);
  for (const [cx, cz, n, r] of [[FLAGS[1].x, FLAGS[1].z, 34, 60], [1, 1, 46, 110], [FLAGS[3].x, FLAGS[3].z, 16, 62], [FLAGS[4].x, FLAGS[4].z, 16, 66], [-60, -140, 16, 60], [60, 140, 16, 60], [-420, 60, 16, 40], [420, -60, 16, 40]]) for (let i = 0; i < n; i++) { const a = srnd() * 6.283, q = r * (.25 + .75 * Math.sqrt(srnd())); tree1(cx + Math.cos(a) * q, cz + Math.sin(a) * q, .95); }
  for (const [x, a] of [[-430, 1], [430, 1]]) { hesco(x, 14, a, 5); hesco(x, -14, a, 5); }
  // places all over the country
  FM.FARMS.forEach((f, n) => { // houses stand everywhere from the start, small things are put out when somebody comes near
    if (f.a === 'town') { [[28, 20, 'soviet', 0], [66, 30, 'panel', 0], [30, 66, 'soviet', 2], [68, 69, 'panel', 1]].forEach(([a, b, k, r], i) => { for (const [u, v] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (FM.h2(n * 5 + i + u, n * 3 + v * 7) < .8) T4(k, f.x + a * u, f.z + b * v, r, (n + i + u + v + 4) % 4); }); for (const [a, b, k, r] of [[112, 26, 'soviet', 1], [-110, -30, 'panel', 0], [28, -112, 'soviet', 0], [-34, 110, 'panel', 1]]) if (FM.h2(n + a, b) < .7) T4(k, f.x + a, f.z + b, r, (n + r) % 4); f.t = 'town' + n % 2; return; }
    if (f.a === 'air') { T4('soviet', f.x + 104, f.z - 112, 0, n % 4); T4('panel', f.x + 150, f.z - 96, 0, (n + 1) % 4); f.t = 'air'; return; }
    const o = f.a === 'z' ? [[0, -28, 'soviet', 1], [8, 20, 'panel', 0]] : [[-30, 2, 'panel', 0], [16, 14, 'soviet', 0]], one = f.a === 'f' && n % 3 === 0; o.slice(0, one ? 1 : 2).forEach(([a, b, k, r], i) => T4(k, f.x + a, f.z + b, r, (i + n) % 4)); f.t = one ? 'yard' : 'farm' + n % 3; });
  for (const t in KEEP) keepModel(t); pylons(); propBuild(); plantBuild(); frontPicture(); cityTidy();
}

/* ---------- map ---------- */
if (FRONT) frontMap(); else if (SNOW) winterMap(); else if (BIG) fieldMap(); else if (SAND) desertMap(); else {
{ // A: farm
  const { x, z } = FLAGS[0];
  house(x - 14, z - 6, 9, 7, { color: '#f0dcc0', roof: 'gable', e: [door(1)], n: [win(-2), win(2)], s: [win(0)], we: [door(-1)] });
  house(x + 11, z + 13, 13, 9, { m: 'wood', color: '#b9724e', h: 4, roof: 'gable', n: [[0, 3.6, 0, 3]], s: [[0, 3.6, 0, 3]], e: [win(0)], we: [win(0)] });
  house(x + 14, z - 12, 6, 6, { color: '#dcc7a6', s: [door(0)], we: [win(0)], e: [win(0)], stairs: { side: 'n', at: -1.5 } });
  for (const [a, b] of [[-3, 8], [-6, -9], [6, -3], [2, -11]]) crate(x + a, z + b, 1.3);
  crate(x - 4.3, z + 8, 1); bags(x + 1, z + 4.5, 0); bags(x - 6, z + 1, 1); bags(x + 5, z - 7, 0);
  for (let i = 0; i < 4; i++) { const X = x - 15 + i * 2.3, Z = z + 12; B.sack.cyl(X, .75, Z, .75, .75, 1.5, '#d9b356', 0, 0, Math.PI / 2, 14); solid(X - .75, 0, Z - .75, X + .75, 1.45, Z + .75, 'dirt'); }
  barrel(x + 8, z + 5); barrel(x - 9, z - 11); truck(x + 1, z - 17, 0);
}
{ // B: village
  const { x, z } = FLAGS[1];
  house(x - 15, z - 11, 9, 8, { color: '#efd2ae', e: [door(1.5), win(-2)], s: [door(-1)], n: [win(0)], we: [win(0)], stairs: { side: 'n', at: 3 } });
  house(x + 14, z - 12, 8, 9, { color: '#d9a98a', we: [door(0), win(-3)], s: [win(0)], e: [win(1)], n: [door(1)], roof: 'gable' });
  house(x - 14, z + 13, 10, 7, { color: '#cfd3c4', e: [door(0)], n: [win(-3), win(0)], we: [door(1)], s: [win(2)], roof: 'gable' });
  house(x + 14, z + 12, 9, 8, { color: '#f3e3c8', we: [door(-1), win(2)], n: [door(2)], e: [win(0)], s: [win(0)], stairs: { side: 's', at: -2.5 } });
  wall('plaster', 0, x + .5, z - 17, 9, 2, 0, [[1, 2.4, .7, 2]], '#d8c5ac'); wall('plaster', 1, x - 7, z + 9.5, 5, 1.6, 0, [[-1, 1, .8, 1.6]], '#e4cfb0');
  B.concrete.cyl(x, .35, z + 3, 2, 2.2, .7, '#c7baa6', 0, 0, 0, 24).cyl(x, .72, z + 3, 1.7, 1.7, .06, '#4d6d74', 0, 0, 0, 24).cyl(x, 1.1, z + 3, .25, .4, 1.6, '#d8ccb8'); solid(x - 1.9, 0, z + 1.1, x + 1.9, .75, z + 4.9);
  for (const [a, b, c] of [[-6, -6, 0], [6, 7, 0], [7, -4, 1], [-6.5, 3, 1]]) bags(x + a, z + b, c);
  crate(x + 3, z - 9, 1.3); crate(x + 4.4, z - 9.2, 1); crate(x - 3, z + 11, 1.3); barrel(x + 8, z + 3); barrel(x - 9, z - 3); truck(x + 1, z + 19, 0); barrier(x - 2, z - 7, 0);
}
{ // C: warehouse
  const { x, z } = FLAGS[2];
  house(x + 13, z - 8, 13, 17, { m: 'metal', color: '#8fa0a0', h: 5, we: [[4, 4, 0, 3.6], [-5, 1.7, 0, 2.3]], s: [[0, 4, 0, 3.6]], n: [win(-3), door(2)], e: [win(-4), win(3)], roof: 'none' });
  container(x - 12, z - 9, 0, '#c4653f'); container(x - 12, z - 9, 0, '#4f7f8c', 2.6); container(x - 13, z + 5, 1, '#d1a23c'); container(x - 6, z + 13, 0, '#6d8a5b'); container(x + 9, z + 13, 1, '#a94b3a'); container(x - 1, z - 14, 0, '#5b7f92');
  container(x + 14, z - 12, 1, '#c98a3a', .1); crate(x + 11, z - 3, 1.4); crate(x + 17, z - 3, 1.4);
  for (const [a, b] of [[-6, -4], [5, 6], [-4, 7], [3, -8]]) crate(x + a, z + b, 1.35); crate(x - 6, z - 4, 1, 1.3); crate(x + 4, z + 7.2, 1); crate(x - 10.8, z - 7, 1.3);
  bags(x + 1, z + 5, 0); bags(x - 5, z + 1, 1); barrier(x + 5, z - 2, 1); barrel(x + 6, z - 5); barrel(x - 8, z + 9); barrel(x - 9, z - 3);
}
}
for (const t of [1, 2]) { // bases
  const { x, z } = BASE[t], k = t === 1 ? 1 : -1;
  bags(x + 9 * k, z - 6, 1, 7); bags(x + 9 * k, z + 6, 1, 7); container(x - 6 * k, z - 8, 0, '#6b7350'); container(x - 6 * k, z + 8, 0, '#6b7350'); crate(x - 1 * k, z + 9, 1.3); crate(x, z - 9, 1.3); barrier(x + 11 * k, z, 1);
}
for (const t of TOWERS) tower(...t);
for (const t of [1, 2]) { const { x, z } = BASE[t], k = t === 1 ? 1 : -1; for (let i = 0; i < 6; i++) { fence(x - 14.5 * k, z - 7 + i * 2.65, 1); } }
if (!SAND && !BIG) for (let i = 0; i < 4; i++) { fence(FLAGS[2].x - 19, FLAGS[2].z - 6 + i * 2.65, 1); fence(FLAGS[2].x - 6 + i * 2.65, FLAGS[2].z + 20, 0); }
if (!BIG) { // open ground
  const far = (x, z, r) => PADS.every(p => Math.hypot(x - p.x, z - p.z) > p.r + r);
  for (const [x, z, a] of [[-55, -22, 1], [-40, 4, 1], [40, -12, 1], [55, 22, 1], [-22, 28, 0], [22, -34, 0], [-64, 24, 0], [64, -26, 0], [-18, -52, 0], [20, 48, 0]]) { bags(x, z, a, 6); barrier(x + (a ? 0 : 5), z + (a ? 5 : 0), a); }
  truck(-62, -2, 1); truck(62, 4, 1); truck(-30, -48, 0); truck(32, 46, 0);
  let i = 0; while (i < (SAND ? 26 : 46)) { const x = srnd() * 214 - 107, z = srnd() * 214 - 107; if (far(x, z, 2)) { SAND ? palm(x, z, .8 + srnd() * .35) : tree(x, z, .8 + srnd() * .6); i++; } }
  i = 0; while (i < 44) { const x = srnd() * 214 - 107, z = srnd() * 214 - 107; if (far(x, z, 1)) { rock(x, z, .7 + srnd() * 1.3); i++; } }
}
const BM = {};
for (const k in B) { const m = BM[k] = new THREE.Mesh(B[k].build(), M[k]); m.castShadow = m.receiveShadow = true; if (!BIG) { scene.add(m); continue; }
  const g = m.geometry, A = B[k].p, n = A.length / 3, cut = (a, b) => { if (b <= a) return; const q = new THREE.BufferGeometry(), x = new THREE.Box3(), v = V(); for (const t in g.attributes) q.setAttribute(t, g.attributes[t]); for (let i = a; i < b; i++) if (A[i * 3 + 1] > -40) x.expandByPoint(v.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2])); q.setDrawRange(a, b - a); q.boundingSphere = x.getBoundingSphere(new THREE.Sphere()); const o = new THREE.Mesh(q, M[k]); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; if (OPEN) pieces.push({ m: o, b: q.boundingSphere, k: 1 }); scene.add(o); }; // shared data, drawn in pieces so that far villages can be skipped
  let a = 0; for (let i = 0; i < n; i += 3) if (i - a > 1800 && Math.hypot(A[i * 3] - A[a * 3], A[i * 3 + 2] - A[a * 3 + 2]) > 55) { cut(a, i); a = i; } cut(a, n); }

if (BIG) fieldGround(); else { // terrain
  const g = new THREE.PlaneGeometry(330, 330, 165, 165).rotateX(-Math.PI / 2), P = g.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color(), dry = new THREE.Color(SAND ? '#dcbc8a' : '#b39a55'), grn = new THREE.Color(SAND ? '#cda873' : '#8b8a48'), dirt = new THREE.Color(SAND ? '#c4a071' : '#b48e68'), oasis = new THREE.Color('#8d8a4a');
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), h = height(x, z); P.setY(i, h);
    const n = .5 + .5 * Math.sin(x * .11 + Math.sin(z * .09) * 2) * Math.cos(z * .13); c.copy(dry).lerp(grn, n);
    let d = 0; for (const p of PADS) d = Math.max(d, 1 - smooth(p.r * .45, p.r + 4, Math.hypot(x - p.x, z - p.z)));
    const pts = [BASE[1], FLAGS[0], FLAGS[1], FLAGS[2], BASE[2]]; for (let k = 0; k < 4; k++) { const a = pts[k], b = pts[k + 1], X = b.x - a.x, Z = b.z - a.z, t = clamp(((x - a.x) * X + (z - a.z) * Z) / (X * X + Z * Z), 0, 1); d = Math.max(d, .85 * (1 - smooth(1.5, 4.5, Math.hypot(x - a.x - X * t + 3 * Math.sin(z * .1), z - a.z - Z * t)))); }
    c.lerp(dirt, SAND ? d * .7 : d); if (SAND) c.lerp(oasis, .75 * (1 - smooth(6, 13, Math.hypot(x - FLAGS[0].x - 7, (z - FLAGS[0].z + 7) * 1.25)))); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, detail(mat(T.ground, { roughness: 1 }), 'earth', { m: 1.9, k: 1.6, c: 1.1, f: 60, grd: SAND ? 3 : 4 })); m.receiveShadow = true; scene.add(m);
  const hill = new Batch(); for (let i = 0; i < (SAND ? 0 : 44); i++) { const a = i / 44 * 6.283 + srnd() * .1, R = 430 + srnd() * 90, r = 75 + srnd() * 60; hill.geom(new THREE.ConeGeometry(r, 50 + srnd() * 80, 7), new THREE.Matrix4().makeRotationY(srnd() * 6).setPosition(Math.cos(a) * R, 6, Math.sin(a) * R), '#9a7560'); }
  if (SAND) { // far dunes and table mountains
    const f = new THREE.PlaneGeometry(1300, 1300, 150, 150).rotateX(-Math.PI / 2), Q = f.attributes.position; for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), z = Q.getZ(i), e = Math.max(Math.abs(x), Math.abs(z)); Q.setY(i, height(x, z) - (e < 164 ? 9 : 0)); } f.computeVertexNormals(); const fm = new THREE.Mesh(f, new THREE.MeshStandardMaterial({ color: '#d6b684', roughness: 1 })); scene.add(fm);
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + srnd() * .4, R = 500 + srnd() * 90, w = 40 + srnd() * 55, h = 50 + srnd() * 45; hill.geom(new THREE.CylinderGeometry(w * .72, w, h, 11, 3), new THREE.Matrix4().makeRotationY(srnd() * 6).setPosition(Math.cos(a) * R, 20 + h / 2, Math.sin(a) * R), '#b98d6c').geom(new THREE.CylinderGeometry(w, w * 1.7, 26, 11), new THREE.Matrix4().setPosition(Math.cos(a) * R, 24, Math.sin(a) * R), '#c9a077'); }
  }
  scene.add(new THREE.Mesh(hill.build(), M.plain));
  if (!SAND) { const outer = new THREE.Mesh(new THREE.RingGeometry(150, 700, 64, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a08a4c', roughness: 1 })); outer.position.y = 7.9; scene.add(outer); }
  const blade = new Batch(); for (let i = 0; i < 7; i++) { const g2 = new THREE.PlaneGeometry(.05, .5 + srnd() * .3); g2.translate(0, .28, 0); blade.geom(g2, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(srnd() * .6 - .3, srnd() * 6, srnd() * .6 - .3)).setPosition(srnd() * .4 - .2, 0, srnd() * .4 - .2), i & 1 ? '#c8ad5e' : '#a59a4e'); }
  const N = SAND ? 900 : 6500, gr = new THREE.InstancedMesh(blade.build(), M.leaf, N), o = new THREE.Object3D(); let i = 0;
  while (i < N) { const x = srnd() * 216 - 108, z = srnd() * 216 - 108; if (PADS.some(p => Math.hypot(x - p.x, z - p.z) < p.r * (SAND ? .3 : .8) && !(SAND && p === PADS[0] && srnd() < .5))) continue; o.position.set(x, height(x, z), z); o.rotation.y = srnd() * 6; o.scale.setScalar(.7 + srnd() * .9); o.updateMatrix(); gr.setMatrixAt(i++, o.matrix); }
  gr.receiveShadow = true; scene.add(gr);
}
for (const f of FLAGS) { // flagpoles
  f.fy = FRONT && f.id === 'C' ? -7 : 0; const fh = f.fy ? 4.9 : 8;
  f.x0 = f.x; const px = f.id === 'B' && !BIG ? f.x + 3.6 : f.x, pz = f.z; const g = new Batch().cyl(px, f.fy + fh / 2, pz, .05, .08, fh, '#d8d4cc').cyl(px, f.fy + .15, pz, .8, .9, .3, '#a99a88').build(); const p = new THREE.Mesh(g, M.plain); p.castShadow = true; scene.add(p); solid(px - .12, f.fy, pz - .12, px + .12, f.fy + fh, pz + .12, 'metal');
  f.cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4, 12, 4).translate(1.2, 0, 0), new THREE.MeshStandardMaterial({ color: '#eee', side: THREE.DoubleSide, roughness: .9 })); f.cloth.position.set(px, f.fy + fh - .9, pz); f.cloth.castShadow = true; scene.add(f.cloth);
}

/* ---------- queries ---------- */
const tmp2 = V(), tmpM = new THREE.Matrix4();
function overlap(x, y0, z, r, y1, cb) {
  tick++;
  for (let i = Math.floor((x - r) / HC); i <= Math.floor((x + r) / HC); i++) for (let j = Math.floor((z - r) / HC); j <= Math.floor((z + r) / HC); j++) for (const b of hash.get(i * 4096 + j) || []) {
    if (b.q === tick || b.dead) continue; b.q = tick; if (b.city) { if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && y1 > b.y0 && y0 < b.y1 && cityOverlap(b.city, x, y0, z, r, y1, cb)) return true; continue; }
    if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && y1 > b.y0 && y0 < b.y1 && cb(b)) return true;
  }
  return false;
}
const RH = { t: 0, ax: 0 };
function rayBox(o, d, b, max) {
  let t0 = 0, t1 = max, ax = 0;
  for (let i = 0; i < 3; i++) {
    const p = i ? i === 1 ? o.y : o.z : o.x, v = i ? i === 1 ? d.y : d.z : d.x, lo = i ? i === 1 ? b.y0 : b.z0 : b.x0, hi = i ? i === 1 ? b.y1 : b.z1 : b.x1;
    if (v < 1e-9 && v > -1e-9) { if (p < lo || p > hi) return null; continue; }
    let a = (lo - p) / v, c = (hi - p) / v; if (a > c) { const q = a; a = c; c = q; }
    if (a > t0) { t0 = a; ax = i; } if (c < t1) t1 = c; if (t0 > t1) return null;
  }
  if (t0 <= 0) return null; RH.t = t0; RH.ax = ax; return RH;
}
const vehicles = []; let skip = [];
function castWorld(o, d, max) {
  let hit = null, best = max;
  tick++; let ci = Math.floor(o.x / HC), cj = Math.floor(o.z / HC), at = 0; const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1, ix = d.x ? Math.abs(HC / d.x) : 1e9, iz = d.z ? Math.abs(HC / d.z) : 1e9; let nx = d.x ? ((ci + (si > 0 ? 1 : 0)) * HC - o.x) / d.x : 1e9, nz = d.z ? ((cj + (sj > 0 ? 1 : 0)) * HC - o.z) / d.z : 1e9;
  for (let guard = 0; guard < 120 && at < best; guard++, nx < nz ? (at = nx, nx += ix, ci += si) : (at = nz, nz += iz, cj += sj)) for (const b of hash.get(ci * 4096 + cj) || []) { if (b.dead || b.q === tick) continue; b.q = tick; if (b.city) { const c = cityRay(b.city, o, d, best); if (c && c.t < best) { best = c.t; hit = c; } continue; } const h = rayBox(o, d, b, best); if (h && h.t < best) { best = h.t; hit = { t: h.t, box: b, n: V(h.ax === 0 ? -Math.sign(d.x) : 0, h.ax === 1 ? -Math.sign(d.y) : 0, h.ax === 2 ? -Math.sign(d.z) : 0) }; } }
  for (const v of vehicles) { if (v.hidden || skip.includes(v)) continue; const w = tmp2.subVectors(v.pos, o), k = w.dot(d); if (w.lengthSq() - k * k > 60 && w.lengthSq() > 60) continue; const inv = v.inv, lo = o.clone().applyMatrix4(inv), ld = d.clone().transformDirection(inv); for (const b of v.boxes) { const h = rayBox(lo, ld, b, best); if (h && h.t < best) { best = h.t; hit = { t: h.t, box: { kind: 'metal', veh: v }, n: d.clone().negate() }; } } }
  for (let t = .5, p = 0; t < best; p = t, t += .5 + t * .015) if (o.y + d.y * t < height(o.x + d.x * t, o.z + d.z * t, o.y + d.y * t)) { let a = p, b = t; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; o.y + d.y * m < height(o.x + d.x * m, o.z + d.z * m, o.y + d.y * m) ? b = m : a = m; } return { t: b, n: V(0, 1, 0), box: { kind: 'dirt' } }; }
  return hit;
}
const tmp = V();
const clouds = [], foggy = (a, b) => clouds.some(c => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, L = x * x + y * y + z * z, t = clamp(((c.x - a.x) * x + (c.y - a.y) * y + (c.z - a.z) * z) / L, 0, 1); return c.age > .8 && Math.hypot(a.x + x * t - c.x, a.y + y * t - c.y, a.z + z * t - c.z) < 4.2; });
const clear = (a, b, ...ign) => { if (clouds.length && foggy(a, b)) return false; skip = ign; const r = clear0(a, b); skip = []; return r; };
const clear0 = (a, b) => { tmp.subVectors(b, a); const L = tmp.length(); return !castWorld(a, tmp.divideScalar(L).clone(), L - .1); };

/* ---------- bot navigation: distance fields to each flag, three lanes ---------- */
const PARK = { 1: [[3, -17, 4.2], [0, 18, 6], [14, 11, 5.5], [-8, -25, 4], [13, -9.5, 3.6]], 2: [[-9, -34, 4.2], [0, 18, 6], [14, 11, 5.5], [-8, -25, 4], [13, -9.5, 3.6]] }; // the player's own vehicles stand here
const lvl = (x, z) => FRONT ? FM.floorAt(x, z) : height(x, z);
const CS = BIG ? 2 : 1, NG = BIG ? 500 : 226, N0 = BIG ? -500 : -113, free = new Uint8Array(NG * NG), freeG = free, cell = (x, z) => clamp(Math.floor((x - N0) / CS), 0, NG - 1) + clamp(Math.floor((z - N0) / CS), 0, NG - 1) * NG;
for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const x = N0 + (i + .5) * CS, z = N0 + (j + .5) * CS, h = lvl(x, z); free[i + j * NG] = !(FRONT && FM.seam(x, z)) && [1, 2].every(t => PARK[t].every(p => Math.hypot(x - BASE[t].x - p[0] * (3 - 2 * t), z - BASE[t].z - p[1] * (3 - 2 * t)) > p[2])) && Math.max(Math.abs(x), Math.abs(z)) < HALF - 2 && !overlap(x, h + .45, z, BIG ? .95 : .5, h + 1.7, () => true) ? 1 : 0; }
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
const wide = new Uint8Array(NG * NG), speedy = new Uint8Array(NG * NG);
if (BIG) for (let j = 2; j < NG - 2; j++) for (let i = 2; i < NG - 2; i++) { const k = i + j * NG, x = N0 + (i + .5) * CS, z = N0 + (j + .5) * CS, d = FM.roadD(x, z), rv = FM.riverD(x, z); speedy[k] = d < 2.6 ? 1 : 0; if (rv < 13) wide[k] = d < 1.7 ? 1 : 0; else wide[k] = free[k] && !(FRONT && Math.abs(x - 1) < 54 && Math.abs(z - 1) < 12) && free[k + 1] && free[k - 1] && free[k + NG] && free[k - NG] && (d < 3 || FM.trenchD(x, z) > 3.6) ? 1 : 0; }
else for (let j = 3; j < NG - 3; j++) for (let i = 3; i < NG - 3; i++) { let ok = 1; for (let a = -2; a <= 2 && ok; a++) for (let b = -2; b <= 2; b++) if (Math.abs(a) + Math.abs(b) < 4 && !free[i + a + (j + b) * NG]) { ok = 0; break; } wide[i + j * NG] = ok; }
const passable = (i, j, dx, dz, free) => { const a = i + dx, b = j + dz; return a >= 0 && b >= 0 && a < NG && b < NG && free[a + b * NG] && (!dx || !dz || (free[a + j * NG] && free[i + b * NG])); };
function field(x, z, lane, free = freeG) {
  const D = new Float32Array(NG * NG).fill(1e9), Q = []; let s = cell(x, z);
  if (!free[s]) outer: for (let r = CS; r < 8 * CS; r += CS) for (let a = -r; a <= r; a += CS) for (let b = -r; b <= r; b += CS) if (free[cell(x + a, z + b)]) { s = cell(x + a, z + b); break outer; }
  const si = new Float32Array(NG), sj = new Float32Array(NG), car = BIG && free === wide; for (let i = 0; i < NG; i++) { si[i] = Math.sin((i + lane * 41) * .09); sj[i] = Math.sin((i + lane * 67) * .08); }
  const push = (k, v) => { const q = Math.floor(v * 2); (Q[q] ||= []).push(k); }; D[s] = 0; push(s, 0);
  for (let q = 0; q < Q.length; q++) for (let n = 0; Q[q] && n < Q[q].length; n++) {
    const k = Q[q][n], i = k % NG, j = k / NG | 0, d = D[k]; if (Math.floor(d * 2) < q) continue;
    for (const [dx, dz, c] of NB) if (passable(i, j, dx, dz, free)) { const m = i + dx + (j + dz) * NG, v = d + c * (car && speedy[m] ? .75 : 1.7 + 1.1 * si[i] * sj[j]); if (v < D[m] - 1e-4) { D[m] = v; push(m, v); } }
  }
  return D;
}
const roads = BIG ? field(...(FM.START || [0, 22]), 0, wide) : field(0, 88, 0, wide), roadEnd = f => { let b = null, bd = 1e9; for (let k = 0; k < NG * NG; k++) if (roads[k] < 1e8) { const x = N0 + (k % NG + .5) * CS, z = N0 + ((k / NG | 0) + .5) * CS, d = Math.hypot(x - f.x, z - f.z); if (d < bd) { bd = d; b = [x, z]; } } return b; };
for (const f of FLAGS) { f.fields = [0, 1, 2].map(l => field(f.x + 1.5, f.z + (f.id === 'B' ? -1 : 1.5), l)); f.road = field(...roadEnd(f), 0, wide); }
const reach = (x, z) => free[cell(x, z)] && MID.fields[0][cell(x, z)] < 1e8;
function spot(x, z, r0, r1) { for (let i = 0; i < 80; i++) { const a = rnd(6.283), r = rnd(r0, r1), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (reach(X, Z)) return V(X, lvl(X, Z), Z); } return V(x, lvl(x, z), z); }

/* ---------- sound ---------- */
let ac, master, cab, cabG, ui, windG, echo, noise, quiet = false; const hush = on => { quiet = on; if (ac) on ? ac.suspend() : ac.resume(); };
const SND = { raw: null, buf: {}, loops: {}, n: {}, last: {}, live: 0 }; // recordings and engine loops, see mk_snd.py
fetch('m/snd.json').then(r => r.json()).then(j => { SND.raw = j.s; SND.loops = j.loops; for (const k in j.s) { const m = /^(.*?)(\d?)$/.exec(k); SND.n[m[1]] = Math.max(SND.n[m[1]] || 0, +m[2] || 1); } if (ac) unpack(); }).catch(() => { });
function unpack() { const R = SND.raw; if (!R) return; SND.raw = null; for (const k in R) ac.decodeAudioData(Uint8Array.from(atob(R[k]), c => c.charCodeAt(0)).buffer, b => { SND.buf[k] = b; }, () => { }); }
function audio() {
  if (quiet) return; if (ac) return ac.resume(); const A = self.AudioContext || self.webkitAudioContext; if (!A) return; ac = new A();
  master = ac.createGain(); master.gain.value = +$('vol').value; const c = ac.createDynamicsCompressor(); c.threshold.value = -11; c.knee.value = 9; c.ratio.value = 7; c.attack.value = .002; c.release.value = .16; const u = ac.createGain(); u.gain.value = 1.5; cab = ac.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 21000; cab.Q.value = .3; cabG = ac.createGain(); master.connect(cab).connect(cabG).connect(c); ui = ac.createGain(); ui.gain.value = +$('vol').value; ui.connect(c); c.connect(u).connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const w = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); w.buffer = noise; w.loop = true; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = .035; w.connect(f).connect(g).connect(master); w.start(); windG = [f.frequency, g.gain];
  if (!isTouch) { // open air: a few late returns from houses and woods
    const n = Math.floor(ac.sampleRate * (SNOW ? 1.5 : .9)), b = ac.createBuffer(2, n, ac.sampleRate); for (let k = 0; k < 2; k++) { const q = b.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const t = i / ac.sampleRate; y += ((Math.random() * 2 - 1) - y) * .22; q[i] = y * Math.exp(-t * (SNOW ? 3.6 : 5.5)) * Math.min(1, t / .06) * .5; } for (const [t, a] of SNOW ? [[.11, .8], [.19, .6], [.31, .45], [.47, .3]] : [[.16, .4], [.33, .25]]) for (let i = 0, o = Math.floor((t + k * .013) * ac.sampleRate); i < 420; i++) q[o + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / 120); }
    const v = ac.createConvolver(), h = ac.createGain(); v.buffer = b; h.gain.value = SNOW ? .5 : .32; echo = ac.createGain(); echo.connect(v).connect(h).connect(master);
  }
  unpack();
}
function burst(vol, freq, len, pan = 0, type = 'lowpass', thump = 0) {
  if (!ac || vol < .004) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner();
  s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * .15), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); p.pan.value = pan;
  s.connect(f).connect(g).connect(p).connect(master); s.start(t, Math.random()); s.stop(t + len);
  if (thump) { const o = ac.createOscillator(), h = ac.createGain(); o.frequency.setValueAtTime(thump, t); o.frequency.exponentialRampToValueAtTime(34, t + len * .7); h.gain.setValueAtTime(vol * .9, t); h.gain.exponentialRampToValueAtTime(.0008, t + len * .8); o.connect(h).connect(p); o.start(t); o.stop(t + len); }
}
function beep(f, vol = .12, len = .08, type = 'square') { if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(ui); o.start(); o.stop(t + len); }
function at(pos) { const dx = pos.x - camera.position.x, dz = pos.z - camera.position.z, d = Math.hypot(dx, dz), y = P.yaw; return { d, pan: d < 1 ? 0 : clamp((dx * Math.cos(y) - dz * Math.sin(y)) / d, -1, 1) * .8 }; }
const airCut = d => clamp(21000 * Math.exp(-d / 95), 420, 20000);
// a recording at a place in the world: quieter, duller and later with distance; without a place it is the player's own
function sfx(name, pos, vol = 1, o = {}) {
  const n = SND.n[name]; if (!ac || !n || NET.quiet || quiet) return; let d = 0, pan = o.pan || 0; if (pos) { const q = at(pos); d = Math.hypot(q.d, pos.y - camera.position.y); pan = q.pan * Math.min(1, d / 4); }
  const ref = o.ref || 13; let g = vol * ref / (ref + Math.max(0, d - 2)); if (g < .012 || (SND.live > 34 && g < .16) || SND.live > 54) return;
  let i = 1 + Math.floor(Math.random() * n); if (n > 1 && i === SND.last[name]) i = i % n + 1; SND.last[name] = i; const b = SND.buf[name + i]; if (!b) return;
  let cut = airCut(d); if (pos && d > 3 && d < 110 && !isTouch && !o.open && !clear0(camera.position, tmpS.set(pos.x, pos.y + .3, pos.z))) { cut *= .3; g *= .75; }
  const t = ac.currentTime + (o.wait || 0) + (d > 25 ? d / 343 : 0), s = ac.createBufferSource(), h = ac.createGain(), p = ac.createStereoPanner(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - .5) * (o.vary ?? .07)); h.gain.value = g; p.pan.value = pan; let x = s;
  if (cut < 15000) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(cut, 260); f.Q.value = .4; x = s.connect(f); } x.connect(h).connect(p).connect(master); if (echo && o.echo) { const e = ac.createGain(); e.gain.value = o.echo * (1 + d / 60); p.connect(e).connect(echo); s.onended = () => { SND.live--; e.disconnect(); }; } else s.onended = () => { SND.live--; }; SND.live++; s.start(t);
}
const GSND = { mk18s: ['carbine', .97], mk18l: ['sup'], m249: ['lmg'], g28: ['sniper', 1.12], usp: ['pistol'], ak105: ['rifle', .96], pkp: ['lmg', .86], svd: ['sniper', .95], pm: ['sup', 1.2] };
function gunSound(k, pos) { // own shots have no place
  if (k === 'rpg') return sfx('rocket', pos, pos ? 1.1 : .85, { ref: 20, echo: .25 }); const [n, rate = 1] = GSND[k] || ['rifle'], G = GUN[k] || {}; if (!pos) return sfx(n, null, G.quiet ? .5 : .72, { echo: G.quiet ? .05 : .3, vary: .05, rate });
  if (G.quiet) return sfx(n, pos, .5, { ref: 7, rate }); const d = at(pos).d; d > 80 ? sfx('far', pos, .95, { ref: 26, open: true, rate: G.sn || G.big ? .85 : 1 }) : sfx(n, pos, 1, { ref: 13, echo: .16, rate });
}
function blast(p, big) { const d = at(p).d; d > 130 ? sfx('boomfar', p, big ? 1.6 : 1.2, { ref: 70, open: true, rate: big ? .8 : 1 }) : sfx(big ? 'bigboom' : 'boom', p, big ? 1.5 : 1.3, { ref: 30, echo: .3 }); if (me.alive && d < 9) beep(3900, .035, 1.6, 'sine'); }
function footfall(s, own) { // snow, earth or a hard floor
  if (!P.crouch || !own) stepMark(s); const p = s.pos, h = height(p.x, p.z), d = own ? 0 : at(p).d; if (d > 24) return; const hard = p.y > h + .12 || p.y < h - 1 || (!SNOW && !BIG && false); sfx(hard ? 'hard' : SNOW ? 'snow' : 'dirt', own ? null : p, own ? (P.crouch ? .06 : key.run ? .3 : .19) : .3, { ref: 4, vary: .16 });
}
/* engines: loops that follow every vehicle nearby */
function voice(name, out) { const L = SND.loops[name], b = SND.buf[name + 1] || SND.buf[name]; if (!b) return null; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = L[0] + .03; s.loopEnd = L[1] + .03; g.gain.value = 0; s.connect(g).connect(out); s.start(0, L[0] + Math.random()); return { s, g: g.gain, r: s.playbackRate }; }
function chan() { const f = ac.createBiquadFilter(), p = ac.createStereoPanner(); f.type = 'lowpass'; f.connect(p).connect(master); return { f, p, v: {} }; }
function hushCh(c) { for (const k in c.v) { const q = c.v[k]; q.g.cancelScheduledValues(0); q.g.setTargetAtTime(0, ac.currentTime, .12); q.s.stop(ac.currentTime + .8); } setTimeout(() => c.p.disconnect(), 1200); }
let fireCh = null;
function engines(dt) {
  if (!ac) return; hull(); if (!SND.buf.rotor || quiet) return; const T = ac.currentTime, set = (c, k, g, r) => { if (!Number.isFinite(g + r)) { self.sndBad = [k, g, r]; return; } const q = c.v[k] ||= voice(k, c.f); if (q) { q.g.setTargetAtTime(g, T, .09); q.r.setTargetAtTime(r, T, .12); } };
  for (const v of vehicles) {
    const mine = me.alive && me.veh === v, on = started && !v.dead && !v.hidden && (v.kind === 'heli' ? v.spin > .08 : v.kind === 'jet' ? v.fly || v.tk > 0 || v.driver : v.manned || v.driver), q = at(v.pos), d = mine ? 0 : Math.hypot(q.d, v.pos.y - camera.position.y);
    if (!on || d > (v.air ? 420 : 160)) { if (v.au) { hushCh(v.au); v.au = null; } continue; }
    if (!Number.isFinite(d)) { self.sndBad = [v.kind, d, camera.position.toArray(), v.pos.toArray()]; continue; }
    const c = v.au ||= Object.assign(chan(), { d }); const vr = clamp((d - c.d) / Math.max(dt, .004), -90, 90); c.d = d; c.vr = lerp(c.vr || 0, vr, .08); const dop = mine ? 1 : clamp(343 / (343 + c.vr), .8, 1.28), G = r => r / (r + Math.max(0, d - 3)); c.f.frequency.setTargetAtTime(mine ? 9000 : airCut(d), T, .1); c.p.pan.setTargetAtTime(mine ? 0 : q.pan * Math.min(1, d / 8), T, .06);
    const sp = Math.abs(v.sp || 0);
    if (v.kind === 'heli') { const u = clamp((v.vel?.y || 0) * .012, -.05, .08); set(c, 'rotor', 1.1 * v.spin * G(26), (.5 + .5 * v.spin + u) * dop); set(c, 'turbine', .2 * v.spin * G(9), (.45 + .55 * v.spin) * dop); }
    else if (v.kind === 'jet') { const k = clamp((v.speed || 0) / 60, .3, 1.2); set(c, 'jet', (v.fly || v.tk > 0 ? 1.1 : .35) * G(34), (.72 + .32 * k) * dop); set(c, 'turbine', .14 * G(12), (.8 + .4 * k) * dop); }
    else if (v.kind === 'tank' || v.kind === 'apc') { const k = clamp(sp / 10, 0, 1); set(c, 'diesel', (.55 + .3 * k) * G(11), (.72 + .55 * k) * (v.kind === 'apc' ? 1.18 : 1) * dop); set(c, v.kind === 'tank' ? 'tracks' : 'motor', (v.kind === 'tank' ? .75 : .25) * Math.min(1, sp / 3) * G(9), clamp(.45 + sp / 9, .45, 1.7) * dop); }
    else { const k = clamp(sp / 16, 0, 1); set(c, 'motor', (.42 + .3 * k) * G(8), (.68 + .75 * k) * (v.kind === 'truck' ? .85 : 1.05) * dop); }
  }
  let f = null, fd = 45; for (const q of fires) { const d = Math.hypot(q.x - camera.position.x, q.y - camera.position.y, q.z - camera.position.z); if (d < fd) { fd = d; f = q; } } if (!f) { if (fireCh) { hushCh(fireCh); fireCh = null; } } else { fireCh ||= chan(); fireCh.f.frequency.value = airCut(fd * 2); fireCh.p.pan.value = at(f).pan * .7; set(fireCh, 'fire', .8 * 5 / (5 + fd) * Math.min(1, f.t), 1); }
}
const CAB = { jet: [820, .62, .17], heli: [1050, .82, .08], tank: [640, .62, .02], apc: [720, .4, .02], truck: [1900, .42, .03], car: [2300, .55, .04] }; // how much of the high tones the hull lets in, how loud, wind outside
function hull() { const T = ac.currentTime, v = me.alive && me.veh && started ? me.veh : null, q = v && (CAB[v.kind] || CAB.car), wind = q ? q[2] * clamp(Math.abs(v.speed || v.sp || v.vel?.length?.() || 0) / 30, 0, 1.4) : 0; cab.frequency.setTargetAtTime(q ? q[0] : 21000, T, .16); cabG.gain.setTargetAtTime(q ? q[1] : 1, T, .16); windG[0].setTargetAtTime(q ? 700 : 260, T, .3); windG[1].setTargetAtTime(.035 + wind, T, .3); }
const tmpS = V();
function worldSound(pos, vol, freq, len, thump) { if (NET.quiet || !ac) return; const { d, pan } = at(pos); burst(vol / (1 + d * .07), freq / (1 + d * .02), len * (1 + d * .008), pan, 'lowpass', thump); }

/* ---------- effects ---------- */
const round = tex(64, (g, s) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.4, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
const smokeT = tex(256, (g, s) => { g.clearRect(0, 0, s, s); for (let i = 0; i < 150; i++) { const a = srnd() * 6.283, q = srnd() ** .7 * 84, x = 128 + Math.cos(a) * q, y = 128 + Math.sin(a) * q, w = 10 + srnd() * 30 * (1.15 - q / 90), l = 190 + srnd() * 65 | 0, k = g.createRadialGradient(x, y, 0, x, y, w); k.addColorStop(0, `rgba(${l},${l},${l},.3)`); k.addColorStop(1, `rgba(${l},${l},${l},0)`); g.fillStyle = k; g.beginPath(); g.arc(x, y, w, 0, 7); g.fill(); } });
const PN = isTouch ? 1300 : 2600, parts = Array.from({ length: PN }, () => ({ life: 0 })); let pi = 0;
const pg = new THREE.BufferGeometry(), pp = new Float32Array(PN * 3).fill(-999), pc = new Float32Array(PN * 4), ps = new Float32Array(PN);
pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('rgba', new THREE.BufferAttribute(pc, 4)); pg.setAttribute('size', new THREE.BufferAttribute(ps, 1));
const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: smokeT }, k: { value: 500 } }, vertexShader: 'attribute vec4 rgba;attribute float size;varying vec4 c;varying vec3 ro;uniform float k;void main(){c=rgba;float an=fract(float(gl_VertexID)*.618)*6.283+(1.-rgba.a)*.6;ro=vec3(cos(an),sin(an),step(.16,size));vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(size*k/max(-p.z,.1),420.);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform sampler2D map;varying vec4 c;varying vec3 ro;void main(){vec2 q=gl_PointCoord-.5;if(ro.z<.5){float d=length(q);if(d>.5)discard;gl_FragColor=vec4(c.rgb,c.a*(1.-d*1.7));}else{if(dot(q,q)>.25)discard;vec4 m=textureLod(map,vec2(q.x*ro.x-q.y*ro.y,q.x*ro.y+q.y*ro.x)+.5,1.);gl_FragColor=vec4(c.rgb*(.62+m.r*.42+(-q.y)*.3),min(1.,c.a*m.a*1.25));}\n#include <colorspace_fragment>\n}' });
const cloud = new THREE.Points(pg, pm); cloud.frustumCulled = false; scene.add(cloud);
const COL = {}; const rgb = c => COL[c] ||= new THREE.Color(c);
function puff(p, v, color, size, life, grow = 0, grav = 0, a = 1) { const o = parts[pi++ % PN]; Object.assign(o, { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, c: rgb(color), size, life, max: life, grow, grav, a }); }
function impact(p, n, kind) {
  if (kind === 'flesh') sfx('flesh', p, .8, { ref: 6 }); else if (kind === 'metal' || kind === 'barrel') sfx('metal', p, .5, { ref: 5, rate: 1.1, vary: .3 }); else sfx('stone', p, .45, { ref: 4, vary: .3, rate: kind === 'dirt' ? .7 : 1 });
  const c = { wood: '#c49a66', metal: '#ffd27a', dirt: '#b08c62', barrel: '#ffd27a', flesh: '#9c1c14' }[kind] || '#d8cbb8';
  for (let i = 0; i < 6; i++) puff(p, V(n.x * 2 + rnd(-1.6, 1.6), n.y * 2 + rnd(0, 2.2), n.z * 2 + rnd(-1.6, 1.6)), c, .05, rnd(.25, .6), 0, 9);
  if (kind !== 'flesh' && kind !== 'metal' && RICHN && p.distanceTo(camera.position) < 45) { for (let i = 0; i < 3; i++) puff(p, V(n.x * rnd(.8, 2.6) + rnd(-.4, .4), n.y * rnd(.8, 3) + rnd(0, .6), n.z * rnd(.8, 2.6) + rnd(-.4, .4)), kind === 'dirt' ? dustC : c, rnd(.12, .3), rnd(.8, 1.7), .9, .4, .42); for (let i = 0; i < 2; i++) bit(p, V(n.x * 2 + rnd(-1.3, 1.3), n.y * 2 + rnd(.4, 2.2), n.z * 2 + rnd(-1.3, 1.3)), kind === 'dirt' && SNOW ? '#eef3f8' : c, .028); }
  if (kind !== 'flesh') puff(p, V(n.x * .7, n.y * .7 + .3, n.z * .7), kind === 'metal' ? '#c9c2ba' : c, .25, .7, 1, 0, .5); else puff(p, V(0, .2, 0), c, .3, .3, .8, 0, .6);
}
const tracers = Array.from({ length: 40 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.025, .025, 1), new THREE.MeshBasicMaterial({ color: '#ffe3a0', transparent: true, opacity: .85, fog: false })); m.visible = false; scene.add(m); return { m, t: 0 }; }); let ti = 0;
function tracer(a, b) { shotEv(a, b); const L = a.distanceTo(b); if (L < 3) return; const t = tracers[ti++ % 40]; t.a = a.clone(); t.d = b.clone().sub(a).divideScalar(L); t.L = L; t.s = 0; t.m.visible = true; t.m.lookAt(0, 0, 0); t.t = 1; }
const holeG = new THREE.PlaneGeometry(.11, .11), holeM = new THREE.MeshBasicMaterial({ map: round, color: '#18110d', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
const holes = new THREE.InstancedMesh(holeG, holeM, 120); holes.frustumCulled = false; holes.count = 0; scene.add(holes); let hi2 = 0; const hO = new THREE.Object3D();
function hole(p, n) { hO.position.copy(p).addScaledVector(n, .012); hO.lookAt(tmp.copy(hO.position).add(n)); hO.updateMatrix(); holes.setMatrixAt(hi2++ % 120, hO.matrix); holes.count = Math.min(hi2, 120); holes.instanceMatrix.needsUpdate = true; }

/* ---------- destruction ---------- */
const DN = 260, bits = Array.from({ length: DN }, () => ({ on: false, p: V(), v: V(), r: new THREE.Euler(), w: V(), s: V(1, 1, 1) })), bitM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), detail(new THREE.MeshStandardMaterial({ roughness: .95 }), 'concrete', { m: 1.2, k: 1.2, c: 1, f: 24, own: true }), DN); let bi = 0; const bO = new THREE.Object3D();
bitM.castShadow = bitM.receiveShadow = true; bitM.frustumCulled = false; bO.scale.setScalar(0); bO.updateMatrix(); for (let i = 0; i < DN; i++) { bitM.setMatrixAt(i, bO.matrix); bitM.setColorAt(i, new THREE.Color('#fff')); } scene.add(bitM);
const broken = new Set();
function bit(p, v, color, s) { const i = bi++ % DN, b = bits[i]; b.on = true; b.rest = 0; b.p.copy(p); b.v.copy(v); b.r.set(rnd(6), rnd(6), rnd(6)); b.w.set(rnd(-7, 7), rnd(-7, 7), rnd(-7, 7)); b.s.set(s * rnd(.6, 1.3), s * rnd(.4, .9), s * rnd(.6, 1.3)); bitM.setColorAt(i, rgb(color)); bitM.instanceColor.needsUpdate = true; }
function breakBox(b, from, n = 4) {
  if (b.dead || !b.vr) return; if (b.kin) for (const q of b.kin) if (q !== b && !q.dead) { const k = q.kin; q.kin = null; breakBox(q, from, 0); q.kin = k; } b.tree?.(false); b.dead = true; broken.add(b); b.sv = b.vr.map(([m, a, c]) => { const at = BM[m].geometry.attributes.position, old = at.array.slice(a, a + c); at.array.fill(-50, a, a + c); at.addUpdateRange ? at.addUpdateRange(a, c) : 0; at.needsUpdate = true; return old; });
  const c = V((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
  for (let i = 0; i < n; i++) { const p = V(rnd(b.x0, b.x1), rnd(b.y0, b.y1), rnd(b.z0, b.z1)), v = p.clone().sub(from || c).normalize().multiplyScalar(rnd(1, 5)); v.y += rnd(0, 3.5); bit(p, v, b.color || '#c9b8a4', rnd(.16, .42)); }
  if (n) for (let i = 0; i < 2; i++) puff(c, V(rnd(-1.2, 1.2), rnd(.2, 1), rnd(-1.2, 1.2)), '#c9b7a0', rnd(.8, 1.4), rnd(1.4, 2.8), 1, 0, .6);
}
function breakAt(p, R, by) {
  if (NET.host) { NET.brk.push(eP(p) + enc(R * 20, 1)); if (OPEN) p = dP(eP(p), 0); }
  let hitAny = 0; const hs = new Set();
  tick++; for (let i = Math.floor((p.x - 4) / HC); i <= Math.floor((p.x + 4) / HC); i++) for (let j = Math.floor((p.z - 4) / HC); j <= Math.floor((p.z + 4) / HC); j++) for (const b of hash.get(i * 4096 + j) || []) {
    if (b.city) { if (b.q !== tick) { b.q = tick; if (R < 3) hitAny += cityBreak(b.city, p, R * .62) ? 1 : 0; } continue; } if (b.dead || !b.vr || b.q === tick) continue; b.q = tick; const c = b.house ? Math.hypot((b.x0 + b.x1) / 2 - p.x, (b.y0 + b.y1) / 2 - p.y, (b.z0 + b.z1) / 2 - p.z) : Math.hypot(clamp(p.x, b.x0, b.x1) - p.x, clamp(p.y, b.y0, b.y1) - p.y, clamp(p.z, b.z0, b.z1) - p.z) + .3;
    if (c < R) { breakBox(b, p); hitAny++; if (b.house) hs.add(b.house); }
  }
  if (hitAny && R > .6) sfx('collapse', p, .5, { rate: 1.5, ref: 18 }); for (const h of hs) collapse(h, by);
}
function collapse(h, by) { // a house falls once too little of its walls is left
  if (h.down) return; let left = 0; for (let i = 0; i < h.walls; i++) if (!h.parts[i].dead) left++; if (left / h.walls > .62) return; h.down = true;
  h.parts.concat(h.extra).forEach((b, i) => { if (b.y0 > .9 || i * 37 % 100 < 45) breakBox(b, V(h.x, 0, h.z), i % 2); });
  for (let i = 0; i < 34; i++) puff(V(h.x + rnd(-h.w, h.w) * .6, rnd(.3, 3), h.z + rnd(-h.d, h.d) * .6), V(rnd(-2, 2), rnd(.2, 1.4), rnd(-2, 2)), pick(['#c9b7a0', '#b3a08a', '#d8c8b2']), rnd(1.8, 3), rnd(3, 5), 1, 0, .7);
  sfx('collapse', V(h.x, 1, h.z), 1.4, { ref: 34, echo: .2 }); shake = Math.max(shake, clamp(1.2 - Math.hypot(h.x - camera.position.x, h.z - camera.position.z) / 45, 0, 1));
  for (const s of soldiers) if (s.alive && !s.veh && Math.abs(s.pos.x - h.x) < h.w / 2 && Math.abs(s.pos.z - h.z) < h.d / 2 && s.pos.y < h.h + 1) hurt(s, s.pos.y > 2 ? 40 : 75, by && by.team !== s.team ? by : null, 'Обвал');
}
function repair() { cityRepair(); for (const b of broken) { b.dead = false; b.tree?.(true); b.vr.forEach(([m, a, c], i) => { const at = BM[m].geometry.attributes.position; at.array.set(b.sv[i], a); at.clearUpdateRanges?.(); at.needsUpdate = true; }); } broken.clear(); for (const h of houses) h.down = false; bO.scale.setScalar(0); bO.updateMatrix(); for (let i = 0; i < DN; i++) { bits[i].on = false; bitM.setMatrixAt(i, bO.matrix); } bitM.instanceMatrix.needsUpdate = true; }
function debris(dt) {
  let any = false; for (let i = 0; i < DN; i++) { const b = bits[i]; if (!b.on) continue; any = true; b.v.y -= 13 * dt; b.p.addScaledVector(b.v, dt); const h = height(b.p.x, b.p.z, b.p.y) + b.s.y * .4; if (b.p.y < h) { b.p.y = h; b.v.y = Math.abs(b.v.y) * .28; b.v.x *= .55; b.v.z *= .55; b.w.multiplyScalar(.5); if (b.v.lengthSq() < .3) { b.on = false; b.r.x = Math.round(b.r.x / Math.PI) * Math.PI; b.r.z = Math.round(b.r.z / Math.PI) * Math.PI; } } b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt; bO.position.copy(b.p); bO.rotation.copy(b.r); bO.scale.copy(b.s); bO.updateMatrix(); bitM.setMatrixAt(i, bO.matrix); }
  if (any) bitM.instanceMatrix.needsUpdate = true;
}
const flash = new THREE.PointLight('#ffb050', 0, 26, 1.6); scene.add(flash);
let shake = 0;
function explode(p, by, dmg = 130, R = 7.5, armor = 60, how = 'Граната HE', hole = .9) {
  if (NET.guest && !NET.replay && by !== me) return; if (NET.host && R > 1) ev('e', near2(p), S(by), shellHow.has(how) ? 1 : 0, R); if (hole && !NET.guest) breakAt(p, hole, by);
  for (let i = 0; i < 24; i++) { const d = V(rnd(-1, 1), rnd(0, 1.2), rnd(-1, 1)); puff(p, d.clone().multiplyScalar(rnd(2, 7)), pick(['#ffcf6a', '#ff8a2a', '#ff6418']), rnd(.8, 1.7), rnd(.2, .5), 2.5); puff(p, d.multiplyScalar(rnd(1, 3.5)), pick(['#4b3d36', '#6b584b', '#836c5a']), rnd(1, 2), rnd(1.3, 2.8), 1.5, -.4, .65); }
  for (let i = 0; i < 26; i++) puff(p, V(rnd(-8, 8), rnd(3, 11), rnd(-8, 8)), '#5d4632', .12, rnd(.7, 1.4), 0, 14);
  if (R > 1 && !(FRONT && p.y < -3) && p.y - height(p.x, p.z) < 1.2) { scorch.put(p.x, p.z, rnd(6), R * .55); const q = scorch.o; q.scale.set(R * .55, 1, R * .55); q.updateMatrix(); scorch.m.setMatrixAt((scorch.i - 1) % scorch.n, q.matrix); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; puff(V(p.x, height(p.x, p.z) + .2, p.z), V(Math.cos(a) * rnd(5, 9), rnd(.2, .8), Math.sin(a) * rnd(5, 9)), dustC, rnd(.8, 1.4), rnd(1.4, 2.6), 1.8, 0, .34); } }
  flash.position.copy(p).y += 1; flash.intensity = 300; blast(p, R > 8 || dmg >= 150); shake = Math.max(shake, clamp(1.3 - p.distanceTo(camera.position) / 32, 0, 1));
  for (const s of soldiers) { const b = bodyOf(s); if (b?.rd && b.rd.p[4].distanceTo(p) < R * 1.1) ragHit(b, p, 9 * (1.15 - b.rd.p[4].distanceTo(p) / (R * 1.1))); }
  if (NET.guest) return; const o = p.clone(); o.y += .4;
  for (const s of soldiers) if ((s.alive || s.down > 0) && !s.veh && !(by && by !== s && by.team === s.team)) { const c = V(s.pos.x, s.pos.y + 1, s.pos.z), d = c.distanceTo(p); if (d < R && (d < 1.5 || clear(o, c))) hurt(s, dmg * (1 - d / R) ** .8, by, how, false, p); }
  for (const v of vehicles) if (!v.dead && !(by && by.team === v.team) && v.pos.distanceTo(p) < 5.5) hurtVeh(v, armor, by);
  for (const b of barrels) if (!b.box.dead && Math.hypot(b.x - p.x, b.z - p.z) < R * .7) hitBarrel(b, 100, by);
}
const shellHow = new Set(['Граната HE', 'РПГ', 'Танковая пушка', 'Ракета']);
function hitBarrel(b, d, by) { if (NET.guest) { if (by === me) ev('o', barrels.indexOf(b), Math.min(100, d)); return; } b.hp -= d; if (b.hp <= 0 && !b.box.dead) { b.box.dead = true; b.o.visible = false; setTimeout(() => explode(V(b.x, b.y + .5, b.z), by, 140, 7, 60, 'Бочка', 1.6), 120); } }
const smokes = FRONT ? [[-34, 34], [44, -26], [176, -176], [262, 104], [-220, 160], [-101, -40], [104, 60]] : SNOW ? [[-22, 10], [8, -58], [197, 139], [-203, -101]] : BIG ? [[-60, 70], [262, 40], [-268, -92]] : [[-62, -2], [33, 46], [1, 15]]; let chimT = 0;

const RETICLE = (() => { const L = (x1, y1, x2, y2, w = .5) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke-width="${w}"/>`, T = (x, y, t, z = 4) => `<text x="${x}" y="${y}" font-size="${z}">${t}</text>`, S = (b, c = '#0c0c0c') => `<svg viewBox="-100 -100 200 200" stroke="${c}" fill="none" stroke-linecap="butt">${b}</svg>`;
  let mil = L(-100, 0, -52, 0, 2.2) + L(52, 0, 100, 0, 2.2) + L(0, 52, 0, 100, 2.2) + L(-52, 0, -1.6, 0) + L(1.6, 0, 52, 0) + L(0, 1.6, 0, 52) + L(0, -40, 0, -1.6); for (let i = 1; i < 6; i++) { const d = i * 9, h = i % 5 ? 2.2 : 3.6; mil += L(d, -h, d, h) + L(-d, -h, -d, h) + L(-h, d, h, d) + (i < 5 ? L(-h, -d, h, -d) : ''); }
  let pso = ''; for (let i = 0; i < 4; i++) { const y = i * 12, q = 3.4; pso += `<path d="M${-q} ${y + q * 1.35}L0 ${y}L${q} ${y + q * 1.35}" stroke-width="${i ? .8 : 1.1}"/>`; } for (let i = 1; i <= 10; i++) { const x = 6 + i * 4, h = i % 5 ? 2.6 : 5; pso += L(x, 4.6 - h, x, 4.6) + L(-x, 4.6 - h, -x, 4.6); } pso += L(8, 4.6, 46, 4.6) + L(-46, 4.6, -8, 4.6) + `<g fill="#0c0c0c" stroke="none">${T(43, -3, '10')}${T(-48, -3, '10')}</g>`; pso += L(-62, 46, -16, 46, .6) + `<path d="M-62 28C-50 35 -34 38.5 -16 40.5" stroke-width=".6"/><g fill="#0c0c0c" stroke="none">${T(-60, 26, '2')}${T(-48, 31, '4')}${T(-36, 34.5, '6')}${T(-24, 37, '8')}${T(-30, 51.5, '1,7')}</g>`;
  let pk = `<path d="M-4 6.5L0 0L4 6.5" stroke-width="1.7"/>` + L(0, 11, 0, 46, .7) + L(-46, 3, -12, 3, .7) + L(12, 3, 46, 3, .7); for (let i = 0; i < 4; i++) pk += L(-5 + i, 16 + i * 9, 5 - i, 16 + i * 9, .7); for (const x of [18, 28, 38]) pk += L(x, .5, x, 3, .7) + L(-x, .5, -x, 3, .7);
  return { mil: S(mil), pso: S(pso), pkp: S(pk, '#b3180c') }; })();

/* ---------- weapons ---------- */
const GUN = {
  mk18s: { name: 'МК-18', mag: 20, res: 100, dmg: 38, rpm: 480, spread: .024, aim: .0022, kick: .018, zoom: 1.45, mag2: 3.5, reload: 2.4, auto: 1 },
  mk18l: { name: 'МК-18 с оптикой', mag: 10, res: 50, dmg: 72, rpm: 165, spread: .05, aim: .0004, kick: .028, zoom: 4, reload: 2.9, auto: 0, scope: 'mil', quiet: 1 },
  rpg: { name: 'РПГ', mag: 1, res: 5, dmg: 0, rpm: 60, spread: .02, aim: .003, kick: .04, zoom: 1.4, reload: 2.8, auto: 0 },
m249: { name: 'Minimi', mag: 100, res: 200, dmg: 25, rpm: 780, spread: .034, aim: .0045, kick: .0105, zoom: 1.35, reload: 4, auto: 1, big: 1 },
  g28: { name: 'HK G28', mag: 10, res: 50, dmg: 62, rpm: 190, spread: .055, aim: .0002, kick: .03, zoom: 5.5, reload: 2.7, auto: 0, scope: 'mil', sn: 1 },
  usp: { name: 'HK USP', mag: 12, res: 60, dmg: 34, rpm: 380, spread: .02, aim: .004, kick: .017, zoom: 1.2, reload: 1.5, auto: 0, pist: 1 },
  ak105: { name: 'АК-105', mag: 30, res: 120, dmg: 30, rpm: 640, spread: .023, aim: .0024, kick: .0135, zoom: 1.45, mag2: 3.5, reload: 2.3, auto: 1 },
  pkp: { name: 'ПКП «Печенег»', mag: 100, res: 200, dmg: 30, rpm: 650, spread: .036, aim: .0035, kick: .012, zoom: 2.6, reload: 4.2, auto: 1, scope: 'pkp', big: 1 },
  svd: { name: 'СВД', mag: 10, res: 50, dmg: 62, rpm: 190, spread: .055, aim: .0002, kick: .031, zoom: 5, reload: 2.7, auto: 0, scope: 'pso', sn: 1 },
  pm: { name: 'ПМ', mag: 12, res: 60, dmg: 32, rpm: 400, spread: .02, aim: .0038, kick: .015, zoom: 1.2, reload: 1.4, auto: 0, pist: 1, quiet: 1 }
};
// each side carries its own weapons
const ARMS = { 1: { main: ['mk18s'], heavy: ['m249'], sharp: ['g28', 'mk18l'], side: 'usp' }, 2: { main: ['ak105'], heavy: ['pkp'], sharp: ['svd'], side: 'pm' } }, gunsFor = k => ARMS[me.team][CLASS[k].arm];
const CLASS = { engineer: { name: 'Инженер', arm: 'main', two: 'rpg', nades: 1, info: 'РПГ, 1 HE' },  assault: { name: 'Штурмовик', arm: 'main', nades: 3, info: '3 гранаты HE' }, gunner: { name: 'Пулемётчик', arm: 'heavy', nades: 2, info: 'Лента 100, 2 HE' }, sniper: { name: 'Снайпер', arm: 'sharp', nades: 1, info: 'Оптика, 1 HE' }, medic: { name: 'Медик', arm: 'main', nades: 1, kit: 'med', info: 'Аптечка лечит' }, supply: { name: 'Подносчик', arm: 'main', nades: 2, kit: 'ammo', info: 'Ящик патронов' } };
const gunSteel = () => mirror(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .05 }), .5, .3), gunMat = detail(gunSteel(), 'metal', { m: .34, k: .7, c: .8, f: 9, own: true }), myGunMat = gunSteel(); //  // the player's own weapon can be painted
const PAINTS = [['none', 'Без краски', 0], ['snow', 'Зима', 1, '#e8eef4', '#9fb0c0'], ['sand', 'Песок', 2, '#c9a873', '#8f7448'], ['wood', 'Лес', 3, '#5d7040', '#2f3a22'], ['sea', 'Море', 5, '#3f7fae', '#1d3850'], ['red', 'Закат', 6, '#d2543a', '#5a1f22'], ['gold', 'Золото', 8, '#f0c04a', '#a8741c']];
const RANKS = [['Рядовой', 0], ['Ефрейтор', 300], ['Младший сержант', 900], ['Сержант', 2000], ['Старший сержант', 3800], ['Старшина', 6500], ['Лейтенант', 10500], ['Капитан', 16500], ['Майор', 25000], ['Полковник', 40000]], rankOf = x => { let i = 0; while (RANKS[i + 1] && x >= RANKS[i + 1][1]) i++; return i; };
const gunPaint = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, k: { value: 0 } }; let xpFight = 0, xpT = 0, xpTwice = false;
myGunMat.onBeforeCompile = sh => { Object.assign(sh.uniforms, { pA: gunPaint.a, pB: gunPaint.b, pK: gunPaint.k }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPt=position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPt;uniform vec3 pA,pB;uniform float pK;').replace('#include <color_fragment>', '#include <color_fragment>\n{vec3 q=vPt*34.;float n=sin(q.x*1.3+q.z*1.7+sin(q.y*2.1))+sin(q.z*.9-q.y*1.6+sin(q.x*1.9+q.z*.6)*1.4);float lum=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb,mix(pB,pA,smoothstep(-.12,.12,n))*(.5+min(lum*2.4,.9)),pK);}'); };
const paintHook = myGunMat.onBeforeCompile, SKIN = {}, SKINS = { mk18s: 1, mk18l: 1, m249: 1, ak105: 2, g28: 0, usp: 1, pkp: 1, svd: 1, pm: 1 };
function skin(k) { // material with the pictures of this weapon; plain steel until they arrive
  if (!(k in SKINS) || SKIN[k]) return; const m = SKIN[k] = SKINS[k] === 2 ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .46, metalness: .3 }) : new THREE.MeshStandardMaterial({ roughness: SKINS[k] ? 1 : .5, metalness: SKINS[k] ? 1 : .1, color: '#ffffff' }), names = SKINS[k] ? ['', '_n', '_o'] : ['']; mirror(m, SKINS[k] ? .95 : .6); m.onBeforeCompile = paintHook; if (!SKINS[k]) m.color.setRGB(1.5, 1.6, 1.6); detail(m, 'metal', { m: .22, k: .22, c: .2, f: 9, own: true }); if (SKINS[k] === 2) { for (const q of vmGuns[k].userData.parts) q.material = m; return; }
  Promise.all(names.map(n => new THREE.TextureLoader().loadAsync(`m/g_${k === 'mk18l' ? 'mk18s' : k}${n}.webp`))).then(L => { L.forEach((t, i) => { t.flipY = false; t.anisotropy = 8; if (isTouch && t.image.width > 1024) { const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(t.image, 0, 0, 1024, 1024); t.image = c; } if (!i) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; }); m.map = L[0]; if (L[1]) { m.normalMap = L[1]; m.roughnessMap = m.metalnessMap = L[2]; } m.needsUpdate = true; for (const q of vmGuns[k].userData.parts) q.material = m; }).catch(() => { delete SKIN[k]; });
}
const steelPlain = new THREE.MeshStandardMaterial({ color: '#2b2e33', roughness: .5, metalness: .3 });
detail(myGunMat, 'metal', { m: .3, k: .8, c: 1.1, f: 9, own: true, dust: .06 });
function setPaint(k) { const q = PAINTS.find(p => p[0] === k && rankOf(saved.xp || 0) >= p[2]) || PAINTS[0]; saved.paint = q[0]; gunPaint.k.value = q[3] ? .82 : 0; if (q[3]) { gunPaint.a.value.set(q[3]); gunPaint.b.value.set(q[4]); } }
setPaint(saved.paint);
function cloudSave(force) { if (!YA.pl || (!force && performance.now() - YA.cloud < 25000)) return; YA.cloud = performance.now(); YA.pl.setData({ xp: saved.xp || 0, paint: saved.paint }).catch(() => { }); }
function gainXp(n) { const a = rankOf(saved.xp || 0); saved.xp = (saved.xp || 0) + n; const b = rankOf(saved.xp); if (b > a) { cloudSave(true); return b; } return 0; }
// all guns point to -z; the eye looks along y = sight when aiming; hand = front hand position
const RIG = { // hand: centre of the fore-end, grip: top of the pistol grip, holo: rail point for the holographic sight
  mk18s: { sight: .104, muzzle: -.47, hand: [0, .031, -.257], grip: [0, -.02, .1], holo: [.055, -.045, true] }, mk18l: { sight: .108, muzzle: -.63, hand: [0, .031, -.257], grip: [0, -.02, .1], extra: 'm4x' },
  m249: { sight: .138, muzzle: -.585, hand: [0, .003, -.24], grip: [0, -.02, .1], holo: [.089, .02] }, ak105: { sight: .096, muzzle: -.525, hand: [0, .009, -.27], grip: [0, -.02, .1], holo: [.047, -.045, true] }, g28: { sight: .115, muzzle: -.6, hand: [0, .032, -.27], grip: [0, -.02, .1] },
  pkp: { sight: .147, muzzle: -.72, hand: [0, .019, -.265], grip: [0, -.02, .1] }, svd: { sight: .108, muzzle: -.85, hand: [0, .012, -.28], grip: [0, -.02, .1], extra: 'pso' }, usp: { sight: .0262, muzzle: -.145, grip: [0, -.012, .008] }, pm: { sight: .038, muzzle: -.245, grip: [0, -.012, .008], holo: [-.011, -.062, true, .42] }, rpg: { sight: .09, side: .1, muzzle: -.4, hand: [0, .004, -.05], grip: [0, -.035, .1] }
};
const ringTex = tex(128, (g, s) => { g.clearRect(0, 0, s, s); g.strokeStyle = g.fillStyle = '#ff3a26'; g.shadowColor = '#ff2a18'; g.shadowBlur = 3; g.lineWidth = 6; for (let k = 0; k < 2; k++) { g.beginPath(); g.arc(64, 64, 40, 0, 7); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), n = Math.sin(a); g.beginPath(); g.moveTo(64 + c * 38, 64 + n * 38); g.lineTo(64 + c * 54, 64 + n * 54); g.stroke(); } g.beginPath(); g.arc(64, 64, 5, 0, 7); g.fill(); } });
const lensRT = (() => { const t = new THREE.WebGLRenderTarget(448, 448); t.isXRRenderTarget = true; t.texture.colorSpace = THREE.SRGBColorSpace; t.texture.internalFormat = 'RGBA8'; return t; })(), lensCam = new THREE.PerspectiveCamera(10, 1, .1, 1200), lensOff = new THREE.MeshStandardMaterial({ color: '#25405a', roughness: .08, metalness: .3, transparent: true, opacity: .55 }), lensOn = new THREE.MeshBasicMaterial({ map: lensRT.texture, toneMapped: false });
lensOn.onBeforeCompile = c => { c.fragmentShader = c.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = pow(diffuseColor.rgb, vec3(2.2));\ndiffuseColor.rgb *= 1. - .95 * smoothstep(.41, .5, length(vMapUv - .5));'); };
const glassMat = mirror(new THREE.MeshStandardMaterial({ color: '#9ec7dc', transparent: true, opacity: .12, roughness: .05, depthWrite: false, side: THREE.DoubleSide }), 1.2, .2), ringMat = new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, toneMapped: false });
/* ---------- reloading: every weapon is handled in its own way ---------- */
// times are in seconds; g* and r* move the weapon in front of the eyes, m* the magazine from its seat, h* the left hand from the magazine, L takes the supporting hand away, b bolt, c cover, k* the head
const SEAT = { // where the hand holds the magazine, the point the magazine turns about, the pull of the bolt, the hinge of the cover
  mk18s: { h: [0, -.062, -.018], p: [0, .01, -.025], c: [-.012, .098, .135], pull: .06 }, ak105: { h: [0, -.07, -.035], p: [0, .002, -.092], c: [.05, .062, -.055], pull: .075 }, m249: { h: [-.012, -.03, -.035], p: [0, -.01, -.04], c: [.035, .06, -.02], pull: 0, hinge: [0, .072, .165], top: [0, .125, .1] },
  g28: { h: [0, -.058, -.04], p: [0, .015, -.04], c: [-.012, .105, .15], pull: .06 }, pkp: { h: [-.012, -.055, -.1], p: [0, -.03, -.1], c: [.05, .07, -.09], pull: .09, hinge: [0, .055, .15], top: [0, .125, -.06] }, svd: { h: [0, -.02, -.115], p: [0, .018, -.155], c: [.035, .07, -.1], pull: .075 },
  usp: { h: [0, -.082, .02], p: [0, -.01, .012], c: [0, .06, .03], pull: .036 }, pm: { h: [0, -.092, .016], p: [0, -.01, .01], c: [0, .065, .03], pull: .03 }, rpg: { h: [0, .03, -.3], p: [0, 0, -.13], c: [0, 0, 0], pull: 0 }
}; SEAT.mk18l = SEAT.mk18s;
const back = (K, at, to) => { for (const k of ['gx', 'gy', 'gz', 'rx', 'ry', 'rz']) if (K[k]) K[k].push([at, K[k][K[k].length - 1][1]], [to, 0]); };
const PLAY = {
  rifle(dry) { // a flick of the wrist throws the empty magazine out, the new one is slammed home
    const e = dry ? 2.48 : 1.96, K = { gy: [[0, 0], [.18, .05], [.3, .075], [.46, .055], [.93, .05], [.97, .085], [1.08, .05], [1.13, .05], [1.17, .078], [1.28, .045]], gx: [[0, 0], [.2, -.05], [.3, -.005], [.46, -.075]], gz: [[0, 0], [.2, .03]], rx: [[0, 0], [.18, .3], [.3, .16], [.46, .3], [.93, .3], [.98, .38], [1.12, .3], [1.17, .36], [1.3, .28]], ry: [[0, 0], [.18, .12], [.3, -.1], [.46, .06]], rz: [[0, 0], [.17, .42], [.3, -.95], [.48, -.55]], kr: [[0, 0], [.17, .02], [.31, -.05], [.5, .015], [.95, .015], [.99, -.01], [1.2, 0]], kp: [[0, 0], [.93, 0], [.98, .018], [1.08, 0], [1.13, 0], [1.17, .014], [1.3, 0]],
      L: [[0, 0], [.06, 0], [.32, 1], [e - .5, 1], [e - .12, 0]], mx: [[.5, -.13], [.78, -.012], [.86, 0]], my: [[.5, -.34], [.78, -.1], [.86, -.075], [.95, 0]], mz: [[.5, .12], [.78, .012], [.86, 0]], mr: [[.5, -.7], [.8, -.12], [.9, 0]], hx: [[.97, 0], [1.06, -.012], [1.12, 0], [1.2, 0]], hy: [[.97, 0], [1.06, -.06], [1.13, -.012], [1.2, -.03]], hz: [[1.2, 0]] };
    const E = [[.05, 'cloth'], [.29, 'out'], [.31, 'drop', -1.7, .9, -.3], [.95, 'in'], [1.13, 'slap']]; if (dry) { const s = SEAT.mk18s, d = [s.c[0] - s.h[0], s.c[1] - s.h[1], s.c[2] - s.h[2]]; K.hx.push([1.42, d[0] - .02], [1.48, d[0]]); K.hy.push([1.42, d[1] + .01]); K.hz.push([1.42, d[2] - .02], [1.5, d[2]], [1.64, d[2] + .06], [1.72, d[2] + .085], [1.95, d[2] + .15]); K.hy.push([1.72, d[1]], [1.98, d[1] - .4]); K.b = [[1.5, 0], [1.64, 1], [1.665, 1], [1.7, 0]]; K.gz.push([1.5, .03], [1.64, .055], [1.7, .015], [1.8, .03]); K.rx.push([1.5, .28], [1.64, .34], [1.71, .22], [1.84, .26]); K.rz.push([1.24, -.55], [1.46, -.1]); K.kp.push([1.64, 0], [1.71, .02], [1.85, 0]); E.push([1.52, 'bolt']); } else { K.hy.push([1.46, -.42]); K.hx.push([1.46, -.1]); }
    back(K, e - .5, e - .08); return { T: e, K, E, hold: [[.5, .96]], none: [[.31, .5]], hand: [[.5, dry ? 1.96 : 1.45]] };
  },
  drop(dry) { // the magazine falls out under its own weight, the palm locks the new one
    const e = dry ? 2.74 : 2.18, K = { gy: [[0, 0], [.2, .07], [.28, .1], [.36, .045], [1.1, .05], [1.15, .09], [1.28, .045], [1.36, .045], [1.41, .08], [1.52, .045]], gx: [[0, 0], [.22, -.06], [.5, -.08]], rx: [[0, 0], [.2, .2], [.28, .42], [.4, .24], [1.1, .24], [1.15, .33], [1.3, .24], [1.41, .31], [1.54, .24]], ry: [[0, 0], [.2, 0.072], [.5, 0.096]], rz: [[0, 0], [.2, -.28], [.5, -.4]], kp: [[0, 0], [.22, 0], [.29, .012], [.4, 0], [1.1, 0], [1.15, .02], [1.28, 0], [1.36, 0], [1.41, .015], [1.52, 0]],
      L: [[0, 0], [.08, 0], [.36, 1], [e - .52, 1], [e - .12, 0]], mx: [[.62, -.14], [.92, -.01], [1.02, 0]], my: [[.62, -.36], [.92, -.1], [1.03, -.08], [1.13, 0]], mz: [[.62, .1], [.92, .02], [1.02, 0]], mr: [[.62, -.8], [.95, -.1], [1.05, 0]], hx: [[1.14, 0], [1.26, -.01], [1.36, 0], [1.44, 0]], hy: [[1.14, 0], [1.28, -.07], [1.37, -.012], [1.44, -.03]], hz: [[1.44, 0]] };
    const E = [[.05, 'cloth'], [.25, 'out'], [.27, 'drop', -.15, -1.3, .1], [1.13, 'in'], [1.37, 'slap']]; if (dry) { const s = SEAT.g28, d = [s.c[0] - s.h[0], s.c[1] - s.h[1], s.c[2] - s.h[2]]; K.hx.push([1.68, d[0]]); K.hy.push([1.68, d[1]], [2, d[1]], [2.28, d[1] - .4]); K.hz.push([1.68, d[2] - .01], [1.76, d[2]], [1.92, d[2] + .06], [2, d[2] + .085], [2.25, d[2] + .15]); K.b = [[1.76, 0], [1.92, 1], [1.945, 1], [1.98, 0]]; K.gz = [[0, 0], [1.74, 0], [1.92, .03], [1.99, -.015], [2.1, 0]]; K.rx.push([1.76, .22], [1.92, .3], [1.99, .18], [2.12, .22]); K.rz.push([1.5, -.4], [1.72, -.14]); K.kp.push([1.92, 0], [1.99, .02], [2.12, 0]); E.push([1.78, 'bolt']); } else { K.hy.push([1.72, -.42]); K.hx.push([1.72, -.1]); }
    back(K, e - .52, e - .08); return { T: e, K, E, hold: [[.62, 1.14]], none: [[.27, .62]], hand: [[.62, dry ? 2.26 : 1.7]] };
  },
  ak(dry) { // the new magazine knocks the old one off its catch, hooks in front and rocks back
    const e = dry ? 2.92 : 2.28, K = { gy: [[0, 0], [.22, .06], [.6, .06], [.66, .1], [.8, .055], [1.28, .055], [1.33, .09], [1.46, .05]], gx: [[0, 0], [.24, -.07], [.8, -.085]], rx: [[0, 0], [.22, .22], [.6, .24], [.66, .36], [.82, .22], [1.28, .22], [1.33, .31], [1.46, .22]], ry: [[0, 0], [.24, 0.09], [.8, 0.108]], rz: [[0, 0], [.24, -.45], [.6, -.5], [.67, -.3], [.84, -.48]], kr: [[0, 0], [.6, 0], [.66, -.03], [.84, 0]], kp: [[0, 0], [.6, 0], [.66, .02], [.8, 0], [1.28, 0], [1.33, .02], [1.46, 0]],
      L: [[0, 0], [.06, 0], [.3, 1], [e - .5, 1], [e - .1, 0]], mx: [[.32, -.16], [.55, -.035], [.65, -.02], [.8, -.03], [.98, 0]], my: [[.32, -.34], [.55, -.075], [.65, -.055], [.8, -.1], [1, -.052], [1.12, -.006], [1.31, 0]], mz: [[.32, .16], [.55, .065], [.65, .012], [.8, -.045], [1, -.02], [1.12, 0]], mr: [[.32, -.5], [.55, -.2], [.65, .2], [.82, .75], [1.12, .55], [1.31, 0]], hx: [[1.33, 0], [1.42, 0]], hy: [[1.33, 0], [1.42, -.02]], hz: [[1.33, 0], [1.42, 0]] };
    const E = [[.05, 'cloth'], [.64, 'knock'], [.65, 'drop', -.35, -.5, -2.6], [1.12, 'click'], [1.3, 'in']]; if (dry) { const s = SEAT.ak105, d = [s.c[0] - s.h[0], s.c[1] - s.h[1], s.c[2] - s.h[2]]; K.hx.push([1.68, d[0] - .02], [1.76, d[0]]); K.hy.push([1.56, d[1] * .3], [1.7, d[1] + .03], [1.78, d[1]], [2.04, d[1]], [2.36, d[1] - .42]); K.hz.push([1.7, d[2] - .02], [1.8, d[2]], [1.96, d[2] + .075], [2.04, d[2] + .1], [2.34, d[2] + .16]); K.b = [[1.8, 0], [1.96, 1], [1.985, 1], [2.02, 0]]; K.gz = [[0, 0], [1.78, 0], [1.96, .035], [2.03, -.02], [2.15, 0]]; K.rz.push([1.5, -.48], [1.72, .42], [2.05, .42], [2.3, -.05]); K.ry.push([1.5, .27], [1.74, .08]); K.rx.push([1.8, .2], [1.96, .27], [2.03, .14], [2.16, .18]); K.kp.push([1.96, 0], [2.03, .022], [2.18, 0]); E.push([1.82, 'bolt']); } else { K.hy.push([1.76, -.42]); K.hx.push([1.76, -.12]); }
    back(K, e - .5, e - .08); return { T: e, K, E, hold: [[.32, 1.32]], old: [0, .65], hand: [[.32, dry ? 2.35 : 1.75]] };
  },
  svd(dry) { // the hand rocks the magazine out, throws it away and hooks a new one in
    const e = dry ? 3.02 : 2.42, K = { gy: [[0, 0], [.25, .05], [1.55, .05], [1.6, .085], [1.72, .045]], gx: [[0, 0], [.26, -.07], [1, -.09]], rx: [[0, 0], [.25, .18], [.55, .13], [.7, .24], [1.55, .2], [1.6, .29], [1.72, .2]], ry: [[0, 0], [.26, 0.09], [1, 0.112]], rz: [[0, 0], [.26, -.42], [.56, -.34], [1, -.46]], kp: [[0, 0], [1.55, 0], [1.6, .02], [1.74, 0]], kr: [[0, 0], [.6, 0], [.72, .025], [.95, 0]],
      L: [[0, 0], [.04, 0], [.22, 1], [e - .5, 1], [e - .1, 0]], hx: [[.12, -.1], [.32, 0]], hy: [[.12, -.24], [.32, 0]], hz: [[.12, .1], [.32, 0]], mx: [[.36, 0], [.58, 0], [.8, -.2], [.98, -.17], [1.2, -.02], [1.32, 0]], my: [[.36, 0], [.54, -.02], [.62, -.06], [.8, -.2], [.98, -.38], [1.22, -.09], [1.36, -.008], [1.58, 0]], mz: [[.36, 0], [.62, -.02], [.8, .04], [.98, .12], [1.22, -.02], [1.36, 0]], mr: [[.36, 0], [.54, .55], [.8, .9], [.98, -.4], [1.22, .6], [1.36, .5], [1.58, 0]] };
    const E = [[.05, 'cloth'], [.38, 'out'], [.8, 'drop', -2.4, .5, -.4], [1.36, 'click'], [1.57, 'in']]; K.hx.push([1.6, 0], [1.68, 0]); K.hy.push([1.6, 0], [1.68, -.02]); K.hz.push([1.6, 0], [1.68, 0]); if (dry) { const s = SEAT.svd, d = [s.c[0] - s.h[0], s.c[1] - s.h[1], s.c[2] - s.h[2]]; K.hx.push([1.92, d[0]]); K.hy.push([1.8, d[1] * .3], [1.92, d[1] + .02], [2, d[1]], [2.24, d[1]], [2.55, d[1] - .42]); K.hz.push([1.92, d[2]], [2, d[2]], [2.16, d[2] + .075], [2.24, d[2] + .1], [2.5, d[2] + .16]); K.b = [[2, 0], [2.16, 1], [2.185, 1], [2.22, 0]]; K.rz.push([1.74, -.46], [1.95, .36], [2.24, .36], [2.5, -.05]); K.ry.push([1.74, .28], [1.95, .08]); K.rx.push([2, .18], [2.16, .26], [2.23, .13], [2.36, .17]); K.kp.push([2.16, 0], [2.23, .022], [2.38, 0]); E.push([2.02, 'bolt']); } else { K.hy.push([1.98, -.42]); K.hx.push([1.98, -.12]); }
    back(K, e - .5, e - .08); return { T: e, K, E, hold: [[.35, .8], [.98, 1.59]], none: [[.8, .98]], hand: [[.12, .8], [.98, dry ? 2.52 : 1.96]] };
  },
  belt(dry, k) { // cover up, box off, new box, belt on the tray, cover slammed shut
    const s = SEAT[k], o = k === 'pkp' ? .62 : .95, u = s.top.map((v, i) => v - s.h[i]), e = dry ? 5.1 : 4.25, K = { gy: [[0, 0], [.35, .0], [.7, -.012], [1, .01], [2.5, .01], [2.56, .045], [2.72, .005], [3.3, .005], [3.37, -.045], [3.55, .012], [3.72, .005]], gx: [[0, 0], [.35, -.075], [1.2, -.09]], gz: [[0, 0], [.4, -.05]], rx: [[0, 0], [.35, .06], [.9, .13], [2.5, .12], [2.56, .19], [2.75, .1], [3.3, .1], [3.37, -.03], [3.56, .1]], ry: [[0, 0], [.4, 0.09]], rz: [[0, 0], [.4, -.2], [1.25, -.24], [1.45, -.34], [1.8, -.26]], kp: [[0, 0], [2.5, 0], [2.56, .015], [2.72, 0], [3.31, 0], [3.37, -.03], [3.58, 0]], kr: [[0, 0], [1.2, 0], [1.45, .03], [1.8, 0], [3.31, 0], [3.37, .018], [3.55, 0]],
      L: [[0, 0], [.05, 0], [.35, 1], [e - .55, 1], [e - .12, 0]], c: [[.7, 0], [.98, o * 1.12], [1.1, o], [3.22, o], [3.36, 0]],
      hx: [[.3, u[0] - .16], [.6, u[0]], [.98, u[0]], [1.2, 0], [1.24, 0]], hy: [[.3, u[1] - .3], [.6, u[1]], [.7, u[1]], [.95, u[1] + .1], [1.05, u[1]], [1.2, 0]], hz: [[.3, u[2] + .1], [.6, u[2]], [.7, u[2]], [.95, u[2] - .06], [1.2, 0]],
      mx: [[1.26, 0], [1.42, -.05], [1.66, -.3], [1.95, -.26], [2.3, -.03], [2.42, 0]], my: [[1.26, 0], [1.42, -.05], [1.66, -.3], [1.95, -.36], [2.3, -.08], [2.42, -.05], [2.54, 0]], mz: [[1.26, 0], [1.66, .1], [1.95, .1], [2.3, 0]], mr: [[1.26, 0], [1.66, -.5], [1.95, -.4], [2.35, 0]] };
    K.hx.push([2.56, 0], [2.78, -.03 - s.h[0]], [2.9, -.01 - s.h[0]], [3.02, -.03 - s.h[0]], [3.16, u[0]], [3.4, u[0]], [3.5, u[0]]); K.hy.push([2.56, 0], [2.78, .115 - s.h[1]], [2.88, .1 - s.h[1]], [2.95, .115 - s.h[1]], [3.02, .1 - s.h[1]], [3.18, u[1] + .13], [3.36, u[1]], [3.46, u[1] + .035], [3.52, u[1]]); K.hz.push([2.56, 0], [2.78, -.02 - s.h[2]], [3.02, -.02 - s.h[2]], [3.18, u[2] - .06], [3.36, u[2]], [3.52, u[2]]);
    const E = [[.05, 'cloth'], [.66, 'click'], [.72, 'cover'], [1.24, 'out'], [1.66, 'drop', -1.6, .2, .2], [2.52, 'in'], [2.86, 'belt'], [2.93, 'belt'], [3, 'belt'], [3.35, 'slam'], [3.51, 'slap']];
    if (dry) { const d = s.c.map((v, i) => v - s.h[i]); K.hx.push([3.8, d[0]], [4.2, d[0]]); K.hy.push([3.66, u[1] + .02], [3.8, d[1]], [4.18, d[1]], [4.5, d[1] - .42]); K.hz.push([3.8, d[2]], [3.88, d[2]], [4.06, d[2] + .1], [4.16, d[2]], [4.5, d[2] + .12]); if (s.pull) K.b = [[3.88, 0], [4.06, 1], [4.16, 0]]; K.gz.push([3.86, -.05], [4.06, 0], [4.17, -.07], [4.3, -.05]); K.rz.push([3.55, -.26], [3.82, .18], [4.2, .18], [4.5, -.05]); K.rx.push([3.88, .08], [4.06, .15], [4.17, .02], [4.3, .08]); K.kp.push([4.06, 0], [4.17, .02], [4.32, 0]); E.push([3.9, 'bolt'], [4.14, 'click']); } else { K.hy.push([3.85, u[1] - .5]); K.hx.push([3.85, u[0] - .2]); }
    back(K, e - .55, e - .08); return { T: e, K, E, hold: [[1.25, 1.66], [1.95, 2.55]], none: [[1.66, 1.95]], hand: [[.3, 1.66], [1.95, dry ? 4.48 : 3.84]] };
  },
  pistol(dry, k) { // tilt, the magazine drops, a new one goes in with a slap
    const pm = k === 'pm', e = dry ? (pm ? 1.84 : 1.46) : 1.3, K = { gy: [[0, 0], [.12, .05], [.2, .075], [.32, .05], [.66, .05], [.7, .085], [.82, .045]], gx: [[0, 0], [.14, -.06]], rx: [[0, 0], [.12, .3], [.2, .42], [.32, .3], [.66, .3], [.7, .42], [.84, .28]], ry: [[0, 0], [.14, 0.09]], rz: [[0, 0], [.13, -.35], [.2, -.5], [.34, -.42]], kp: [[0, 0], [.66, 0], [.7, .014], [.82, 0]],
      L: [[0, 0], [.02, 0], [.2, 1], [e - .42, 1], [e - .1, 0]], mx: [[.3, -.1], [.52, -.008], [.58, 0]], my: [[.3, -.32], [.52, -.1], [.59, -.09], [.69, 0]], mz: [[.3, .08], [.52, .03], [.59, .028], [.69, 0]], mr: [[.3, -.5], [.54, 0]], hx: [[.72, 0], [.78, 0]], hy: [[.72, 0], [.78, -.01]], hz: [[.72, 0], [.78, 0]] };
    const E = [[.17, 'out'], [.18, 'drop', -.1, -1.4, .15], [.68, 'in']]; if (dry) { K.b = [[0, 1]]; if (pm) { const s = SEAT.pm, d = s.c.map((v, i) => v - s.h[i]); K.hx.push([.98, d[0]]); K.hy.push([.98, d[1]], [1.24, d[1]], [1.5, d[1] - .4]); K.hz.push([.98, d[2]], [1.06, d[2]], [1.17, d[2] + .02], [1.24, d[2] + .06], [1.5, d[2] + .12]); K.b.push([1.18, 1], [1.21, 0]); K.rx.push([1.06, .22], [1.17, .28], [1.22, .14], [1.34, .2]); K.rz.push([.84, -.42], [1, -.1]); E.push([1.12, 'bolt']); } else { K.hy.push([1.05, -.4]); K.hx.push([1.05, -.1]); K.b.push([.95, 1], [.98, 0]); K.rx.push([.94, .28], [.99, .16], [1.1, .26]); K.kp.push([.94, 0], [.98, .016], [1.1, 0]); E.push([.95, 'snap']); } } else { K.hy.push([1.02, -.4]); K.hx.push([1.02, -.1]); }
    back(K, e - .42, e - .06); return { T: e, K, E, hold: [[.3, .7]], none: [[.18, .3]], hand: [[.3, dry ? (pm ? 1.48 : 1.04) : 1]] };
  },
  tube() { // a rocket is fed into the muzzle, pushed home and turned
    const e = 2.8, K = { gy: [[0, 0], [.35, -.07], [1.42, -.07], [1.5, -.04], [1.66, -.07]], gx: [[0, 0], [.35, -.05]], gz: [[0, 0], [.35, .06], [1.42, .06], [1.5, .1], [1.68, .06]], rx: [[0, 0], [.35, .22], [1.42, .2], [1.5, .27], [1.7, .2]], ry: [[0, 0], [.35, 0.18]], rz: [[0, 0], [.35, -.18]], kp: [[0, 0], [1.42, 0], [1.5, .02], [1.66, 0]], kr: [[0, 0], [1.75, 0], [1.88, .02], [2.05, 0]],
      L: [[0, 0], [.05, 0], [.34, 1], [2.25, 1], [2.68, 0]], mx: [[.5, -.25], [1, -.01], [1.1, 0]], my: [[.5, -.34], [1, -.015], [1.1, 0]], mz: [[.5, -.05], [1, -.24], [1.12, -.22], [1.48, 0]], mr: [[.5, -.5], [1, 0]], mt: [[1.7, 0], [1.88, 1.2]], hx: [[1.9, 0], [2, 0], [2.3, -.12]], hy: [[1.9, 0], [2, 0], [2.3, -.42]], hz: [[1.9, 0]] };
    back(K, 2.2, 2.7); return { T: e, K, E: [[.05, 'cloth'], [1.05, 'click'], [1.46, 'in'], [1.78, 'bolt']], hold: [[.5, 1.9]], none: [[0, .5]], hand: [[.5, 2.28]] };
  }
};
const STYLE = { mk18s: 'rifle', mk18l: 'rifle', g28: 'drop', ak105: 'ak', svd: 'svd', m249: 'belt', pkp: 'belt', usp: 'pistol', pm: 'pistol', rpg: 'tube' };
function keyAt(A, t, d = 0) { if (!A || !A.length) return d; if (t <= A[0][0]) return A[0][1]; for (let i = 1; i < A.length; i++) if (t < A[i][0]) { const [a, x] = A[i - 1], [b, y] = A[i], k = (t - a) / (b - a || 1); return x + (y - x) * k * k * (3 - 2 * k); } return A[A.length - 1][1]; }
const HEARD = { cloth: () => sfx('dirt', null, .12, { rate: 1.5 }), out: () => { sfx('click', null, .5, { rate: .9 }); sfx('magout', null, .7); }, in: () => { sfx('magin', null, .85); sfx('click', null, .4, { wait: .03, rate: .7 }); }, slap: () => { sfx('magin', null, .5, { rate: 1.35 }); sfx('flesh', null, .12, { rate: 1.4 }); }, bolt: () => sfx('charge', null, .75), click: () => sfx('click', null, .6), belt: () => sfx('click', null, .4, { rate: 1.6, vary: .3 }), knock: () => { sfx('metal', null, .4, { rate: 1.5 }); sfx('magout', null, .6); }, cover: () => { sfx('click', null, .6, { rate: .7 }); sfx('charge', null, .35, { rate: .7 }); }, slam: () => { sfx('metal', null, .6, { rate: 1.1 }); sfx('magin', null, .9, { rate: .75 }); }, snap: () => sfx('charge', null, .6, { rate: 1.5 }) };
const DEFKICK = V(), fallen = [];
function dropMag(k, vx, vy, vz) { // the empty one really falls on the ground
  const geo = GEOM[k + '_mag']; if (!geo || k === 'rpg') return; const s = SEAT[k], m = new THREE.Mesh(geo, SKIN[k] || gunMat), h = new THREE.Group(); m.position.set(-s.p[0], -s.p[1], -s.p[2]); h.add(m); vm.updateMatrixWorld(true); const M = vmGuns[k].userData.mag, thrown = P.rl && within(P.rl.hold, P.rl.T - P.reload - .02) && !P.rl.old, at = (thrown ? M.getWorldPosition(V()) : V(...s.p).applyMatrix4(vm.matrixWorld)).applyQuaternion(camera.quaternion).add(camera.position); h.position.copy(at); h.quaternion.copy(camera.quaternion).multiply(thrown ? M.getWorldQuaternion(new THREE.Quaternion()) : vm.quaternion); m.castShadow = true; scene.add(h);
  fallen.push({ h, v: V(vx, vy, vz).applyQuaternion(camera.quaternion).add(V(me.vel.x, 0, me.vel.z)), w: V(rnd(-9, 9), rnd(-4, 4), rnd(-7, 7)), t: 16, r: false }); if (fallen.length > 8) scene.remove(fallen.shift().h);
}
function fallenStep(dt) { for (let i = fallen.length; i--;) { const f = fallen[i], p = f.h.position; if ((f.t -= dt) <= 0) { scene.remove(f.h); fallen.splice(i, 1); continue; } if (f.r) continue; f.v.y -= 9.8 * dt; const y0 = p.y; p.addScaledVector(f.v, dt); f.h.rotateX(f.w.x * dt); f.h.rotateY(f.w.y * dt); f.h.rotateZ(f.w.z * dt); const g = height(p.x, p.z), on = p.y < g + .03 || overlap(p.x, p.y - .02, p.z, .04, p.y + .02, () => true); if (on && f.v.y < 0) { p.y = Math.max(y0, g + .03); if (f.v.y < -1) sfx('metal', p, .3, { ref: 3, rate: 1.7, vary: .3 }); f.v.y *= -.28; f.v.x *= .45; f.v.z *= .45; f.w.multiplyScalar(.45); if (Math.abs(f.v.y) < .5) { f.r = true; const q = V(0, 0, 1).applyQuaternion(f.h.quaternion); f.h.rotation.set(0, Math.atan2(q.x, q.z), Math.PI / 2); p.y += .0; } } } }
function reloadStep(dt) { // events of the running reload
  const R = P.rl; if (!R || P.reload <= 0) return; const t = R.T - P.reload; while (R.i < R.E.length && R.E[R.i][0] <= t) { const [, n, ...a] = R.E[R.i++]; if (n === 'drop') dropMag(R.k, ...a); else HEARD[n]?.(); }
}
const within = (L, t) => !!L && L.some(([a, b]) => t >= a && t < b);
function handle(U, k, g) { // put every part where the running reload wants it; returns the move of the weapon
  const R = P.reload > 0 && P.rl?.k === k ? P.rl : null, s = SEAT[k], mg = U.mag, H = U.lh; let b = 0, c = 0;
  if (!R) { if (U.busy) { U.busy = false; mg?.position.set(...s.p); mg?.rotation.set(0, 0, 0); if (mg && k !== 'rpg') mg.visible = true; U.sup.position.set(...U.supAt); H.visible = false; if (U.cover) U.cover.rotation.x = 0; } if (GUN[k].pist && !g.ammo) b = 1; else if (GUN[k].pist || k === 'svd' || k === 'ak105') b = Math.min(1, Math.max(0, P.rk) * 1.15); if (U.bolt) U.bolt.position.z = b * s.pull; return null; }
  U.busy = true; const t = R.T - P.reload, K = R.K, v = n => keyAt(K[n], t), L = v('L'), held = within(R.hold, t), old = R.old && t < R.old[1];
  U.sup.position.set(U.supAt[0] - .1 * L, U.supAt[1] - .34 * L, U.supAt[2] + .12 * L); U.sup.visible = L < .98;
  const mp = tmpS.set(v('mx'), v('my'), v('mz')), mr = v('mr'), mt = v('mt'); if (mg) { mg.visible = !within(R.none, t) || !!old; if (held) { mg.position.set(s.p[0] + mp.x, s.p[1] + mp.y, s.p[2] + mp.z); mg.rotation.set(mr, 0, mt); } else { mg.position.set(...s.p); mg.rotation.set(0, 0, mt); } }
  if (U.spare) { U.spare.visible = !!old; if (old && mg) { /* the seated one stays until it is struck */ } }
  H.visible = within(R.hand, t); if (held) { const y = s.h[1] - s.p[1], z = s.h[2] - s.p[2], C = Math.cos(mr), S = Math.sin(mr); H.position.set(s.h[0] + mp.x, s.p[1] + mp.y + y * C - z * S, s.p[2] + mp.z + y * S + z * C); H.rotation.set(mr, 0, mt * .4); } else { H.position.set(s.h[0] + v('hx'), s.h[1] + v('hy'), s.h[2] + v('hz')); H.rotation.set(0, 0, mt * .4 * Math.max(0, 1 - (t - 1.9) * 4)); }
  if (U.bolt) U.bolt.position.z = v('b') * s.pull; if (U.cover) U.cover.rotation.x = v('c'); return { x: v('gx'), y: v('gy'), z: v('gz'), rx: v('rx'), ry: v('ry'), rz: v('rz'), kr: v('kr'), kp: v('kp') };
}
const GEO = Object.fromEntries(Object.keys(GUN).map(k => [k, { geo: GEOM[k + '_low'] || GEOM[k], full: GEOM[k + '_new'] || GEOM[k], ...RIG[k] }]));
const vm = new THREE.Group(); gunScene.add(vm); const handM = detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 'cloth', { m: .055, k: .8, c: .75, f: 6, own: true });
const vmGuns = {};
for (const k in GUN) {
  const g = new THREE.Group(), pist = !!GUN[k].pist; { const mt0 = k in SKINS ? steelPlain : myGunMat, U = g.userData, S = SEAT[k]; U.parts = []; const piece = (geo, to) => { const m = new THREE.Mesh(geo, mt0); to.add(m); U.parts.push(m); return m; }; U.body = piece(GEO[k].full, g);
    if (GEOM[k + '_mag']) { U.mag = new THREE.Group(); U.mag.position.set(...S.p); g.add(U.mag); piece(GEOM[k + '_mag'], U.mag).position.set(-S.p[0], -S.p[1], -S.p[2]); U.spare = piece(GEOM[k + '_mag'], g); U.spare.visible = false; } if (GEOM[k + '_bolt']) { U.bolt = new THREE.Group(); g.add(U.bolt); piece(GEOM[k + '_bolt'], U.bolt); }
    if (GEOM[k + '_cover']) { U.cover = new THREE.Group(); U.cover.position.set(...S.hinge); const q = U.lid = new THREE.Group(); q.position.set(-S.hinge[0], -S.hinge[1], -S.hinge[2]); U.cover.add(q); g.add(U.cover); piece(GEOM[k + '_cover'], q); } } if (k === 'rpg') { const m = g.userData.rocket = g.userData.mag = new THREE.Mesh(GEOM.rocket, myGunMat); m.position.set(0, 0, -.13); g.add(m); }
  const put = (name, at, mt = handM) => { const m = new THREE.Mesh(GEOM[name], mt); m.position.set(...at); g.add(m); return m; }, R = GEO[k]; if (R.extra) put(R.extra, [0, 0, 0], myGunMat);
  put('handR', R.grip); { const U = g.userData; U.supAt = pist ? R.grip : R.hand; U.sup = pist ? put('handP', R.grip) : put('handL', R.hand); U.lh = put('handP', [0, -9, 0]); U.lh.visible = false; }
  if (R.holo) { const [y, z, own, small] = R.holo; const lid = g.userData.lid, on = m => { if (lid) lid.add(m); return m; }; if (!own) on(put('holo', [0, y, z], myGunMat)); if (!small) on(put('hologlass', [0, y, z], glassMat)).renderOrder = 2; const q = g.userData.ring = new THREE.Mesh(new THREE.PlaneGeometry(.0165, .0165), ringMat); q.renderOrder = 3; q.position.set(0, y + .049, z + .001); q.scale.setScalar(small || 1); g.add(q); on(q); }
  if (GUN[k].mag2) { // magnifier on a hinge behind the holographic sight; its lens shows a real zoomed picture
    const h = g.userData.hinge = new THREE.Group(); h.position.set(.019, R.sight - .043, .045); g.add(h); const t = new THREE.Group(); t.position.set(-.019, .043, 0); h.add(t); t.add(new THREE.Mesh(GEOM.mag, myGunMat));
    const l = g.userData.lens = new THREE.Mesh(new THREE.CircleGeometry(.0207, 40), lensOff); l.position.z = .036; t.add(l); const q = g.userData.ring2 = new THREE.Mesh(new THREE.PlaneGeometry(.021, .021), ringMat); q.position.z = .037; q.renderOrder = 4; t.add(q); const back = new THREE.Mesh(new THREE.CircleGeometry(.0207, 40).rotateY(Math.PI), lensOff); back.position.z = -.036; t.add(back); g.userData.front = back;
  }
  const f = new THREE.Mesh(new THREE.PlaneGeometry(.26, .26), new THREE.MeshBasicMaterial({ map: round, color: '#ffbe58', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); f.position.set(0, .01, GEO[k].muzzle - .03); f.visible = false; g.add(f); g.userData.flash = f;
  g.visible = false; vm.add(g); vmGuns[k] = g;
}

/* ---------- soldiers ---------- */
const NAMES0 = { 1: ['Сокол', 'Ветер', 'Гром', 'Барс', 'Кедр', 'Штиль', 'Рысь', 'Стриж', 'Беркут', 'Буран', 'Лис'], 2: ['Шакал', 'Кобра', 'Ворон', 'Клык', 'Скорпион', 'Пепел', 'Тень', 'Гвоздь', 'Коршун', 'Мороз', 'Гюрза', 'Штык'] };
const uniform = m => detail(bump(m, 2.2), 'cloth', { m: .075, k: .8, c: .6, f: 11, own: true, dust: .2 }), MEN = { 1: uniform(new THREE.MeshStandardMaterial({ map: TEX.soldier, color: new THREE.Color(1.05, 1.75, 3.3), roughness: .9 })), 2: uniform(new THREE.MeshStandardMaterial({ map: TEX.soldier, color: new THREE.Color(3.6, 1.25, .95), roughness: .9 })) };
const JOINTS = [[0, 0, 0], [.09, .85, 0], [-.09, .85, 0], [.13, .51, 0], [-.13, .51, 0], [0, 1.53, 0], [0, 1.1, .02], [.19, 1.4, 0], [.27, 1.13, -.1], [-.19, 1.4, 0], [-.15, 1.26, -.19]], BONE_UP = [-1, 0, 0, 1, 2, 6, 0, 6, 7, 6, 9];
function rigged(team) {
  const bones = JOINTS.map(p => { const b = new THREE.Bone(); b.position.set(...p); return b; });
  BONE_UP.forEach((p, c) => { if (p < 0) return; bones[c].position.sub(V(...JOINTS[p])); bones[p].add(bones[c]); });
  const m = new THREE.SkinnedMesh(GEOM.soldier, MEN[team]); m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); m.boundingSphere = new THREE.Sphere(V(0, 1, 0), 1.4); m.castShadow = true; return { m, bones };
}
const markPic = c => tex(64, (g, s) => { g.clearRect(0, 0, s, s); g.fillStyle = c; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 4; g.beginPath(); g.moveTo(12, 16); g.lineTo(52, 16); g.lineTo(32, 48); g.closePath(); g.stroke(); g.fill(); });
const [markMat, markMat2] = ['#5cc4ff', '#ff6242'].map(c => new THREE.SpriteMaterial({ map: markPic(c), depthTest: false, sizeAttenuation: false, fog: false }));
const NAMES = BIG ? { 1: [...NAMES0[1], 'Ястреб', 'Дуб', 'Туман', 'Искра'], 2: [...NAMES0[2], 'Полоз', 'Дым', 'Волк', 'Град'] } : NAMES0;
const soldiers = [], CANOPY = new THREE.SphereGeometry(2.3, 14, 6, 0, 6.2832, 0, 1.25).scale(1, .75, 1);
class Soldier {
  constructor(team, name, me) {
    Object.assign(this, { team, name, me, pos: V(), vel: V(), yaw: 0, hp: 100, alive: false, kills: 0, deaths: 0, score: 0, respawn: 0, lane: soldiers.length % 3, phase: rnd(6), since: 9, gun: ARMS[team].main[0] });
    if (!me) {
      const g = this.g = new THREE.Group(), r = this.r = new THREE.Group(); g.add(r); const k = rigged(team); this.body = k.m; this.bones = k.bones;
      this.gunMesh = new THREE.Mesh(GEO[ARMS[team].main[0]].geo, gunMat); this.gunMesh.position.set(.09, 1.32, -.42); r.add(this.body, this.gunMesh); this.gunMesh.castShadow = true;
      { const m = this.mk = new THREE.Sprite(markMat); if (team === 1) this.mark = m; m.visible = false; m.scale.setScalar(.022); m.position.y = 2.15; m.renderOrder = 9; g.add(m); }
      const c = this.canopy = new THREE.Mesh(CANOPY, new THREE.MeshStandardMaterial({ color: team === 1 ? '#c9d6c0' : '#d8b48a', side: THREE.DoubleSide, roughness: 1 })); c.position.y = 4.2; c.visible = false; c.castShadow = true; g.add(c); scene.add(g); g.visible = false;
    }
    soldiers.push(this);
  }
  eye() { return V(this.pos.x, this.pos.y + (this.me ? P.eye : 1.6), this.pos.z); }
  spawn(p) {
    stand(this); this.foe = null; this.pos.copy(p); this.vel.set(0, 0, 0); this.hp = 100; this.alive = true; this.since = 9; this.yaw = Math.atan2(p.x, p.z); this.veh = this.board = null; this.chute = false;
    this.ln = this.lt = 0; if (this.me) { P.ln = P.tl = 0; NET.life = ((NET.life || 0) + 1) % 64; return; } { const A = ARMS[this.team], q = Math.random(); this.gun = q < .64 ? A.main[0] : q < .82 ? A.heavy[0] : A.sharp[0]; } this.gunMesh.geometry = GEO[this.gun].geo; this.g.visible = true; this.r.rotation.set(0, 0, 0); this.r.position.y = 0; if (this.mark) this.mark.visible = true; this.target = null; this.think = rnd(.2); this.burst = 0; this.react = 0; this.nade = rnd(3, 14); this.rpg = rnd(6, 18); this.goal = null; this.stuck = 0; this.last = p.clone(); this.post = null; this.choose(); if (OPEN && !this.role && Math.random() < .85) this.garrison(p);
  }
  garrison(p) { // take a window in a house near the point where this man arrived
    const L = CITY.filter(H => !H.dead && H.kind.posts.length && Math.abs(H.x) < 440 && Math.hypot(H.x - p.x, H.z - p.z) < 74); if (!L.length || Math.abs(p.x) > 410 || p.y < -3) return; const H = pick(L), R = H.R, foe = BASE[3 - this.team]; for (let i = 0; i < 12; i++) { const q = pick(H.kind.posts), X = H.x + q[0] * R.c + q[2] * R.s, Z = H.z + q[2] * R.c - q[0] * R.s, yaw = q[3] + H.r * Math.PI / 2; if (i < 9 && -Math.sin(yaw) * Math.sign(foe.x - X) < .3) continue; if (soldiers.some(s => s.alive && s !== this && Math.hypot(s.pos.x - X, s.pos.z - Z) < 1.5 && Math.abs(s.pos.y - H.y - q[1]) < 2)) continue; this.pos.set(X, H.y + q[1] + .05, Z); this.yaw = this.post = yaw; if (this.gun === ARMS[this.team].main[0] && Math.random() < .3) { this.gun = ARMS[this.team].sharp[0]; this.gunMesh.geometry = GEO[this.gun].geo; } this.last.copy(this.pos); return; }
  }
  choose() {
    const w = FLAGS.map(f => { const d = Math.hypot(f.x - this.pos.x, f.z - this.pos.z), hot = f.own !== this.team || Math.abs(f.cap) < 1; return (hot ? 3 : .5) / (30 + d) * rnd(.4, 1.6); }); this.flag = FLAGS[w.indexOf(Math.max(...w))]; this.goal = null; this.hold = rnd(8, 16);
  }
  bot(dt) {
    NET.by = this; if (this.getup > 0) { this.vel.set(0, 0, 0); walk(this, dt, 1.75); this.g.position.copy(this.pos); this.g.rotation.y = this.yaw; bindBones(this); riseStep(this, dt); return; }
    if (this.veh) { this.since = 9; this.target = null; return; }
    if (this.chute) { this.vel.y = Math.max(this.vel.y, -6.5); if (this.ground) this.chute = false; } this.canopy.visible = this.chute;
    this.since += dt; if (this.since > 6 && this.hp < 100) this.hp = Math.min(100, this.hp + 10 * dt);
    this.think -= dt; const D = DIFF[diff];
    if (this.think <= 0) {
      this.think = .2 + rnd(.12); let best = null, bd = 85; const e = this.eye();
      for (const s of soldiers) if (s.alive && !s.veh && s.team !== this.team && Math.abs(s.pos.x - this.pos.x) < 90 && !((s.me ? P.hid : s.hid) && s !== this.angry && Math.hypot(s.pos.x - this.pos.x, s.pos.z - this.pos.z) > 11)) { const dx = s.pos.x - this.pos.x, dz = s.pos.z - this.pos.z, d = Math.hypot(dx, dz) * ((s.me ? P.crouch : s.cr) ? 1.4 : 1) * (s === this.target ? .7 : 1); if (d < bd && (d < 10 || s === this.target || s === this.angry || Math.abs(wrap(Math.atan2(-dx, -dz) - this.yaw)) < 1.25) && seen(e, s)) { bd = d; best = s; } }
      if (best !== this.target) { this.target = best; this.react = best ? D.react * rnd(.7, 1.5) : 0; this.burst = 0; this.gap = 0; } this.side = Math.random() < .3 ? rnd(-1, 1) : this.side || 0; this.angry = null;
    }
    if ((this.rpg -= dt) < 0) { this.rpg = 1; const v = vehicles.find(v => v.team !== this.team && !v.dead && !v.empty && !v.air && v.pos.distanceTo(this.pos) < 70), e = this.eye(); if (v && clear(e, V(v.pos.x, v.pos.y + 1.4, v.pos.z), v)) { this.rpg = rnd(11, 22); const d = V(v.pos.x + rnd(-1.6, 1.6), v.pos.y + 1.2 + rnd(-.6, 1.2) + v.pos.distanceTo(this.pos) * .03, v.pos.z + rnd(-1.6, 1.6)).sub(e).normalize(); launch(e.addScaledVector(d, .8), d.multiplyScalar(60), this, 'rpg'); this.yaw = Math.atan2(-d.x, -d.z); } }
    if (!this.target && !GUN[this.gun].sn && (this.aa = (this.aa ?? rnd(2)) - dt) < 0) { const v = vehicles.find(v => v.team !== this.team && v.fly && !v.dead && !v.empty && v.pos.distanceTo(this.pos) < 78), e = this.eye(); this.aa = 1; if (v && clear(e, v.pos, v)) { this.aa = Math.random() < .2 ? 1.4 : .12; const q = v.pos.clone().add(V(rnd(-2, 2), rnd(-1.5, 1.5), rnd(-2, 2))); this.yaw = Math.atan2(this.pos.x - v.pos.x, this.pos.z - v.pos.z); tracer(e, q); const G = GUN[this.gun]; gunSound(this.gun, e); this.shown = now; if (Math.random() < .3) hurtVeh(v, 4, this); } }
    const t = this.target; let mx = 0, mz = 0, face = null, speed = 4.6; const bv = this.board;
    if (bv && (bv.dead || bv.hidden || bv.fly || bv.riders.length >= bv.seats)) this.board = null;
    if (this.board) { const dx = bv.pos.x - this.pos.x, dz = bv.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1; mx = dx / d; mz = dz / d; for (const v of vehicles) if (v !== bv && !v.fly && !v.hidden) { const X = this.pos.x - v.pos.x, Z = this.pos.z - v.pos.z, q = Math.hypot(X, Z) || 1; if (q < 7.5 && mx * X + mz * Z < 0) { const k = X * mz - Z * mx > 0 ? 1 : -1; mx = -Z / q * k * -1 + X / q * .25; mz = X / q * k * -1 + Z / q * .25; } } face = Math.atan2(-mx, -mz); speed = 6; if (d < bv.reach || (this.boardT += dt) > 13) { bv.take(this); return; } }
    else if (t && t.alive) {
      const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1; face = Math.atan2(-dx, -dz); this.react -= dt; this.gap = (this.gap || 0) - dt; speed = 2.3;
      const ahead = d > 28 && !GUN[this.gun].sn ? .7 : d < 7 ? -.5 : 0; mx = dx / d * ahead - dz / d * this.side; mz = dz / d * ahead + dx / d * this.side;
      if (this.react <= 0 && this.gap <= 0 && Math.abs(wrap(face - this.yaw)) < .3) this.shoot(t, d);
      this.nade -= dt; if (this.nade < 0 && d > 11 && d < 30) { this.nade = rnd(12, 26); const v = V(dx / d, 0, dz / d).multiplyScalar(Math.sqrt(d * 9.8) * .92); v.y = Math.sqrt(d * 9.8) * .62; throwNade(this.eye(), v, this, Math.random() < .45 ? 2 : false); }
    } else {
      const f = this.flag, fd = Math.hypot(f.x - this.pos.x, f.z - this.pos.z);
      if (fd < 11) { this.hold -= dt; if (this.hold < 0 && f.own === this.team) this.choose(); if (!this.goal || Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z) < 1) { this.wait = (this.wait || 0) - dt; if (this.wait <= 0) { this.goal = spot(f.x, f.z, 2, 10); this.wait = rnd(1, 4); } } if (this.goal) { const dx = this.goal.x - this.pos.x, dz = this.goal.z - this.pos.z, d = Math.hypot(dx, dz); if (d > 1) { mx = dx / d; mz = dz / d; speed = 3; } } }
      else {
        const F = f.fields[this.lane], c = cell(this.pos.x, this.pos.z), i = c % NG, j = c / NG | 0; let b = free[c] ? F[c] : 1e9, g = null;
        for (const [dx, dz] of NB) if (free[c] ? passable(i, j, dx, dz, free) : free[i + dx + (j + dz) * NG]) { const v = F[i + dx + (j + dz) * NG]; if (v < b) { b = v; g = [i + dx, j + dz]; } }
        if (g) { const dx = N0 + (g[0] + .5) * CS - this.pos.x, dz = N0 + (g[1] + .5) * CS - this.pos.z, d = Math.hypot(dx, dz) || 1; mx = dx / d; mz = dz / d; }
      }
      if (mx || mz) face = Math.atan2(-mx, -mz); else face = this.yaw + Math.sin(now * .7 + this.phase) * .6 * dt;
    }
    { const h = this.carry(dt); if (h && !t && !this.board && typeof this.post !== 'number') { mx = h.x; mz = h.z; speed = 5.4; if (mx || mz) face = Math.atan2(-mx, -mz); } }
    { const h = this.aidMate(dt, t); if (h) { mx = h.x; mz = h.z; speed = h.speed; if (h.face !== undefined && !(h.drag && t)) face = h.face; } }
    if (this.post !== null && this.post !== undefined) { mx = mz = 0; this.stuck = 0; if (!t) face = this.post + Math.sin(now * .35 + this.phase) * .6; } else for (const s of soldiers) if (s !== this && s.alive) { const dx = this.pos.x - s.pos.x, dz = this.pos.z - s.pos.z, d = dx * dx + dz * dz; if (d < .8 && d > .0001) { mx += dx / d * .3; mz += dz / d * .3; } }
    if (face !== null) this.yaw += clamp(wrap(face - this.yaw), -7 * dt, 7 * dt);
    const L = Math.hypot(mx, mz); if (L > 1) { mx /= L; mz /= L; } const k = 1 - Math.exp(-9 * dt); this.vel.x = lerp(this.vel.x, mx * speed, k); this.vel.z = lerp(this.vel.z, mz * speed, k); walk(this, dt, 1.75);
    if (L > .3 && !t) { this.stuck += dt; if (this.stuck > 1.6) { if (this.last.distanceTo(this.pos) < .7) { this.goal = null; this.lane = (this.lane + 1) % 3; const p = spot(this.pos.x, this.pos.z, 0, 1.8); if (at(this.pos).d > 25 || this.last.distanceTo(this.pos) < .1) this.pos.copy(p); } this.last.copy(this.pos); this.stuck = 0; } }
    const v = Math.hypot(this.vel.x, this.vel.z); this.phase += v * dt * 2.1; const sw = Math.sin(this.phase) * Math.min(v * .19, .85); const b = this.bones, cs = Math.cos(this.phase) * Math.min(v * .22, 1); b[1].rotation.x = sw; b[2].rotation.x = -sw; b[3].rotation.x = -Math.max(0, cs) - .06; b[4].rotation.x = -Math.max(0, -cs) - .06; b[5].rotation.y = Math.sin(now * .8 + this.lane) * (t ? .05 : .35); this.r.position.y = -Math.abs(sw) * .06; b[6].rotation.x = this.tow ? -.55 : 0; slung(this, !!this.tow || this.kneel > 0); if (this.kneel > 0) kneelPose(this, dt); { const k = Math.floor(this.phase / Math.PI); if (k !== this.fk) { this.fk = k; if (v > 1) footfall(this); } }
    this.g.position.copy(this.pos); this.g.rotation.y = this.yaw;
  }
  shoot(t, d) {
    const G = GUN[this.gun], D = DIFF[diff]; this.burst = (this.burst || 0) + 1; this.gap = 60 / G.rpm * 1.15; if (this.burst >= (G.auto ? 5 : 1)) { this.burst = 0; this.gap = G.auto ? rnd(.35, 1) : rnd(1.6, 2.6); }
    const a = V(this.pos.x - Math.sin(this.yaw) * .9, this.pos.y + 1.4, this.pos.z - Math.cos(this.yaw) * .9), sp = Math.hypot(t.vel.x, t.vel.z);
    const p = clamp((GUN[this.gun].sn ? .6 : .52) - d * (GUN[this.gun].sn ? .003 : .0056) - sp * .025, .05, .6) * (t.me || t.net ? D.hit : .75), hit = Math.random() < p, b = torso(t); if (Math.abs(t.ln || 0) > .3 && !clear(a, b)) b.copy(headAt(t));
    if (!hit) b.add(V(rnd(-1, 1), rnd(-.7, .9), rnd(-1, 1)).normalize().multiplyScalar(.5 + d * .03));
    const dir = b.clone().sub(a).normalize(), w = castWorld(a, dir, 120), L = a.distanceTo(b); let near = false;
    if (hit && (!w || w.t > L - .4)) { hurt(t, G.dmg * (t.me || t.net ? D.dmg : .8), this, G.name, false, this.pos); tracer(a, b); } else if (w) { const e = a.clone().addScaledVector(dir, w.t); tracer(a, e); impact(e, w.n, w.box.kind); if (t.me && w.t > L * .8) near = true; } else { tracer(a, a.clone().addScaledVector(dir, 100)); near = !!t.me; } if (near && Math.random() < .7) { sfx('crack', null, .5, { pan: rnd(-.8, .8), wait: d / 800 }); if (Math.random() < .2) sfx('rico', null, .3, { pan: rnd(-.8, .8), wait: d / 800 + .03 }); }
    puff(a, V(), '#ffc860', .55, .05); if (RICHN && at(a).d < 16) eject(V(this.pos.x - Math.sin(this.yaw) * .3 + Math.cos(this.yaw) * .16, this.pos.y + 1.36, this.pos.z - Math.cos(this.yaw) * .3 - Math.sin(this.yaw) * .16), this.yaw, this.pos.y); gunSound(this.gun, a); this.shown = now;
  }
}
function walk(s, dt, tall) {
  const p = s.pos, r = .34, step = .48; let ground = false;
  for (const ax of ['x', 'z']) {
    const old = p[ax]; p[ax] = clamp(old + s.vel[ax] * dt, -(s.me ? WORLD : HALF), s.me ? WORLD : HALF); let lift = 0, bad = false;
    overlap(p.x, p.y + .03, p.z, r, p.y + tall, b => { const u = b.y1 - p.y; if (u <= step) lift = Math.max(lift, u); else bad = true; return bad; });
    if (!bad && lift) { bad = overlap(p.x, p.y + lift + .02, p.z, r, p.y + lift + tall, () => true); if (!bad) p.y += lift + .001; }
    if (bad) { p[ax] = old; s.vel[ax] = 0; }
  }
  const was = p.y; s.vel.y -= 19 * dt; p.y += s.vel.y * dt; const h = height(p.x, p.z, was);
  if (s.vel.y > 0) overlap(p.x, p.y + tall - .2, p.z, r * .9, p.y + tall, b => { if (b.y0 > was + 1) { p.y = b.y0 - tall - .001; s.vel.y = 0; return true; } });
  else overlap(p.x, p.y, p.z, r * .95, p.y + .4, b => { if (b.y1 <= was + .06) { p.y = Math.max(p.y, b.y1); s.vel.y = 0; ground = true; } return false; });
  if (p.y <= h || (s.ground && s.vel.y <= 0 && p.y < h + .25 && !ground)) { p.y = h; s.vel.y = 0; ground = true; }
  for (const v of vehicles) if (!v.hidden && !v.fly && Math.abs(v.pos.x - p.x) < 7 && Math.abs(v.pos.z - p.z) < 7 && p.y < v.pos.y + 2.2) { const q = tmp.copy(p).applyMatrix4(v.inv), b = v.boxes[0], X = b.x1 + r, Z = b.z1 + r; if (Math.abs(q.x) < X && Math.abs(q.z) < Z) { if (X - Math.abs(q.x) < Z - Math.abs(q.z)) q.x = Math.sign(q.x || 1) * X; else q.z = Math.sign(q.z || 1) * Z; const y = p.y; q.applyMatrix4(v.g.matrixWorld); if (!overlap(q.x, y + .5, q.z, r, y + tall, () => true)) p.set(q.x, y, q.z); } }
  s.ground = ground;
}

/* ---------- player ---------- */
const DIFF = { easy: { name: 'Легко', react: 1.1, hit: .38, dmg: .4 }, mid: { name: 'Нормально', react: .7, hit: .62, dmg: .5 }, hard: { name: 'Тяжело', react: .38, hit: .9, dmg: .65 } };
let diff = DIFF[saved.diff] ? saved.diff : 'mid', klass = CLASS[saved.klass] ? saved.klass : 'assault', dest = 'base';
const me = new Soldier(1, 'Вы', true);
const P = { yaw: -Math.PI / 2, pitch: 0, eye: 1.62, crouch: false, ads: 0, bob: 0, cool: 0, bloom: 0, reload: 0, rk: 0, rx: 0, ry: 0, slot: 0, guns: [], nades: 0, swap: 0, land: 0, step: 0, swayX: 0, swayY: 0 };
for (const n of NAMES[1]) new Soldier(1, n); for (const n of NAMES[2]) new Soldier(2, n);
const key = {}; let fire = false, aim = false, trig = false;
const cur = () => P.guns[P.slot];
const chosen = saved.guns || {}, mainGun = (k = klass) => gunsFor(k).includes(chosen[k]) ? chosen[k] : gunsFor(k)[0];
for (const k of ['ak105']) skin(k);
function arm() { const c = CLASS[klass]; P.guns = [mainGun(), c.two || ARMS[me.team].side].map(k => (skin(k), { k, ...GUN[k], ammo: GUN[k].mag })); P.nades = P.nmax = c.nades; P.smokes = 2; P.fires = 2; P.kit = c.kit || ''; P.slot = 0; P.reload = 0; P.swap = .5; P.ads = 0; P.mag = P.magT = 0; P.bloom = 0; }
function swap(i) { if (i === P.slot || !P.guns[i]) return; P.slot = i; P.reload = 0; P.swap = .45; P.cool = .3; sfx('charge', null, .3, { rate: 1.25 }); }
function flipMag() { const g = cur(); if (!g?.mag2 || P.reload > 0 || P.swap > 0) return; P.mag = P.mag ? 0 : 1; sfx('click', null, .4); setTimeout(() => sfx('click', null, .55, { rate: .8 }), 170); }
function reload() { const g = cur(); if (P.reload > 0 || g.ammo === g.mag || !g.res) return; const R = PLAY[STYLE[g.k]](!g.ammo, g.k); R.K.gy = R.K.gy.map((q, i, A) => [q[0], i && i < A.length - 1 ? q[1] + .05 : q[1]]); P.rl = { ...R, k: g.k, i: 0 }; P.reload = R.T; }
const low = s => s.me ? P.crouch : s.cr;
function headAt(s, h = 1.66) { const l = (s.ln || 0) * .42 * h / 1.66; return V(s.pos.x + Math.cos(s.yaw) * l, s.pos.y + h - (low(s) ? .36 : 0), s.pos.z - Math.sin(s.yaw) * l); }
const torso = s => V(s.pos.x, s.pos.y + (low(s) ? .95 : 1.3), s.pos.z), seen = (e, s) => clear(e, torso(s)) || (Math.abs(s.ln || 0) > .3 && clear(e, headAt(s)));
function rayMan(o, d, s, max) { // head sphere, then chest and legs
  const H = headAt(s), hx = H.x, hy = H.y, hz = H.z, ox = o.x - hx, oy = o.y - hy, oz = o.z - hz, b = ox * d.x + oy * d.y + oz * d.z, q = b * b - (ox * ox + oy * oy + oz * oz - .03);
  if (q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < max) return { t: -b - Math.sqrt(q), head: true };
  let best = null; const mid = s.pos.y + (low(s) ? .6 : .85), C = headAt(s, 1.2); for (const [x, z, y0, y1] of [[C.x, C.z, mid, hy - .14], [s.pos.x, s.pos.z, s.pos.y, mid]]) { const h = rayBox(o, d, { x0: x - .27, x1: x + .27, y0, y1, z0: z - .27, z1: z + .27 }, best ? best.t : max); if (h) best = h; } return best && { t: best.t, head: false };
}
function playerShot() {
  NET.by = me;
  const g = cur(); if (g.k === 'rpg' && g.ammo) { g.ammo--; P.cool = 1; const d = V(0, 0, -1).applyEuler(camera.rotation), o = camera.position.clone().addScaledVector(d, .7); o.y -= .05; launch(o, d.multiplyScalar(65), me, 'rpg'); P.rk = 1; P.pitch += .02; gunSound('rpg'); for (let i = 0; i < 8; i++) puff(o, V(-d.x * .05 + rnd(-1, 1), rnd(1), -d.z * .05 + rnd(-1, 1)), '#cfc2b4', .4, 1.1, 1, 0, .5); setTimeout(reload, 350); return; } if (!g.ammo) { sfx('click', null, .7); P.cool = .25; if (g.res) reload(); return; }
  me.shown = now; P.hid = false; g.ammo--; P.cool = 60 / g.rpm; const mv = Math.hypot(me.vel.x, me.vel.z), sp = lerp(g.spread * (P.crouch ? .7 : 1) * (1 + mv * .13), g.aim * (lensActive ? .5 : 1), P.ads) + P.bloom * (1 - P.ads * .75) + (me.ground ? 0 : .04);
  const a = rnd(6.283), r = Math.sqrt(Math.random()) * sp, d = V(Math.cos(a) * r, Math.sin(a) * r, -1).normalize().applyEuler(camera.rotation), o = camera.position.clone();
  const w = castWorld(o, d, 260); let best = w ? w.t : 260, who = null;
  for (const s of soldiers) if (s.alive && s.team !== me.team) { const h = rayMan(o, d, s, best); if (h && h.t < best) { best = h.t; who = { s, head: h.head }; } }
  for (const s of soldiers) if (s.down > 0 && s.rd && s.team !== me.team) for (let i = 0; i < 6; i++) { const q = Ta.copy(s.rd.p[i]).sub(o), t = q.dot(d); if (t > 0 && t < best && q.lengthSq() - t * t < .032) { best = t; who = { s, head: false }; } }
  const e = o.clone().addScaledVector(d, best), mz = V(.12 * (1 - P.ads), -.1, -.9).applyEuler(camera.rotation).add(o); tracer(mz, e);
  if (who) { impact(e, d.clone().negate(), 'flesh'); const fall = g.sn ? 1 : clamp(1.15 - best / 180, .6, 1); hurt(who.s, g.dmg * fall * (who.head ? 2.2 : 1), me, g.name, who.head, me.pos); }
  else if (w) { impact(e, w.n, w.box.kind); if (w.box.barrel) hitBarrel(w.box.barrel, g.dmg, me); else if (w.box.veh) { if (w.box.veh.team !== me.team) hurtVeh(w.box.veh, g.dmg * ({ truck: .5, jet: .4, heli: .4, apc: .07, car: .16 }[w.box.veh.kind] || 0), me); } else hole(e, w.n); }
  P.pitch += g.kick * rnd(.8, 1.2) * (P.crouch ? .75 : 1); P.yaw += g.kick * rnd(-.45, .45); P.rk = Math.min(1, P.rk + (g.sn ? 1 : .55)); P.bloom = Math.min(.03, P.bloom + .0035);
  const f = vmGuns[g.k].userData.flash; f.visible = true; f.rotation.z = rnd(6); f.scale.setScalar(rnd(.7, 1.3)); P.flash = .035; flash.position.copy(mz); flash.intensity = 26; gunSound(g.k); { const k = V(.17 * (1 - P.ads) + .035, -.09, -.34).applyEuler(camera.rotation).add(o); eject(k, P.yaw, me.ground ? me.pos.y : height(k.x, k.z, k.y), g.dmg > 35); for (let i = 0; i < 2; i++) puff(mz, V(d.x * rnd(1, 3), rnd(.1, .5), d.z * rnd(1, 3)), '#c9c6c2', rnd(.06, .12), rnd(.35, .8), .55, -.3, .16); }
  if (!g.quiet) me.shown = now; if (g.sn) setTimeout(() => sfx('bolt', null, .5), 420);
}
const fires = [], fireM = new THREE.MeshStandardMaterial({ map: TEX.molotov, roughness: .35 }), nades = [], nadeG = GEOM.nade, smokeG = new Batch().cyl(0, 0, 0, .035, .035, .13, '#c9ced0').cyl(0, .02, 0, .037, .037, .025, '#4f9a55').box(0, .08, 0, .03, .04, .03, '#77797a').build();
function throwNade(p, v, by, smoke) { const m = new THREE.Mesh(smoke === 2 ? GEOM.molotov : smoke ? smokeG : nadeG, smoke === 2 ? fireM : gunMat); m.position.copy(p); m.castShadow = true; scene.add(m); nades.push({ m, v, by, smoke, t: smoke === 2 ? 6 : smoke ? 1.7 : 2.6 }); if (NET.on && !NET.replay) ev('n', near2(p), near2(v), NET.host ? S(by) : +smoke || 0, +smoke || 0); }
function ignite(p, by) { // a pool of burning petrol
  fires.push({ x: p.x, y: p.y, z: p.z, by, t: 8, e: 0, h: 0 }); if (fires.length > 14) fires.shift(); sfx('molotov', p, 1, { ref: 14 }); for (let i = 0; i < 26; i++) puff(p, V(rnd(-4, 4), rnd(.5, 3.4), rnd(-4, 4)), pick(['#ffcf6a', '#ff8a2a', '#ff6418']), rnd(.5, 1.1), rnd(.3, .7), 1.5, 2); flash.position.copy(p).y += 1; flash.intensity = 120;
}
function burn(dt) {
  for (let i = fires.length; i--;) { const f = fires[i]; if ((f.t -= dt) <= 0) { fires.splice(i, 1); continue; } const k = Math.min(1, f.t / 1.5, (8.2 - f.t) * 3); f.e -= dt; f.h -= dt; const D = Math.hypot(f.x - camera.position.x, f.z - camera.position.z);
    if (f.e < 0) { f.e = D > 90 ? .16 : .05; for (let n = 0; n < (D > 90 ? 2 : 5); n++) { const a = rnd(6.283), q = Math.sqrt(Math.random()) * 2.9 * k; puff(V(f.x + Math.cos(a) * q, f.y + .15, f.z + Math.sin(a) * q), V(rnd(-.3, .3), rnd(1.3, 2.9), rnd(-.3, .3)), pick(['#ffd270', '#ff9a34', '#ff6a1c', '#ff4a10']), rnd(.5, 1.15) * k, rnd(.35, .75), -.4, 0, .9); } if (Math.random() < .3) puff(V(f.x + rnd(-1.5, 1.5), f.y + 1.6, f.z + rnd(-1.5, 1.5)), V(.3, 1.9, .2), '#2f2926', .8, 2.4, 1.4, 0, .4);  if (D < 40 && flash.intensity < 14) { flash.position.set(f.x, f.y + 1, f.z); flash.intensity = 14 * k; } }
    if (NET.guest || f.h > 0) continue; f.h = .25; const c = V(f.x, f.y + .8, f.z); for (const s of soldiers) if (s.alive && !s.veh && Math.hypot(s.pos.x - f.x, s.pos.z - f.z) < 3.3 && s.pos.y > f.y - 1.2 && s.pos.y < f.y + 1.6 && (s === f.by || !f.by || s.team !== f.by.team) && clear0(c, torso(s))) { NET.by = f.by; hurt(s, 9, f.by, 'Молотов', false, c); }
    for (const v of vehicles) if (!v.dead && !v.hidden && !(f.by && f.by.team === v.team) && Math.hypot(v.pos.x - f.x, v.pos.z - f.z) < 4 && Math.abs(v.pos.y - f.y) < 3) hurtVeh(v, 5, f.by); }
}
function toss(smoke) { if (P.tossT > 0 || !(smoke === 2 ? P.fires : smoke ? P.smokes : P.nades)) return; smoke === 2 ? P.fires-- : smoke ? P.smokes-- : P.nades--; P.tossT = .7; const v = V(0, .22, -1).normalize().applyEuler(camera.rotation).multiplyScalar(17).add(V(me.vel.x, 0, me.vel.z).multiplyScalar(.6)); throwNade(camera.position.clone().addScaledVector(v, .02), v, me, smoke); sfx('charge', null, .25, { rate: 1.6 }); }

/* ---------- medics and ammunition carriers ---------- */
const KITS = { med: { geo: GEOM.medbag, mat: mat(TEX.medbag, { vertexColors: false }), name: 'аптечка', c: '#4fe08a' }, ammo: { geo: GEOM.ammobox, mat: mat(TEX.ammobox, { vertexColors: false }), name: 'ящик', c: '#ffd23e' } }, KN = ['', 'med', 'ammo'], KTXT = ['Лечение своих', 'Патроны своим', 'Спас товарища'], KR = 3.4, kits = [];
const kitPic = (k, c) => new THREE.SpriteMaterial({ map: tex(64, (g, s) => { g.clearRect(0, 0, s, s); g.fillStyle = c; g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 4; g.beginPath(); if (k === 'med') for (const [x, y] of [[24, 8], [40, 8], [40, 24], [56, 24], [56, 40], [40, 40], [40, 56], [24, 56], [24, 40], [8, 40], [8, 24], [24, 24]]) g.lineTo(x, y); else for (const x of [10, 26, 42]) { g.moveTo(x, 54); g.lineTo(x, 22); g.quadraticCurveTo(x + 1, 11, x + 6, 8); g.quadraticCurveTo(x + 11, 11, x + 12, 22); g.lineTo(x + 12, 54); g.closePath(); } if (k === 'med') g.closePath(); g.stroke(); g.fill(); }), depthTest: false, sizeAttenuation: false, fog: false });
for (const k in KITS) { KITS[k].marks = ['#5cc4ff', '#ff6242'].map(c => kitPic(k, c)); KITS[k].icon = kitPic(k, KITS[k].c); }
const markOf = s => (s.role ? KITS[s.role].marks : [markMat, markMat2])[me.team - 1];
function setRole(s, k) { if (s.me || s.role === k) return; s.role = k; if (s.pack) { s.pack.removeFromParent(); s.pack = null; } if (k) { const m = s.pack = new THREE.Mesh(KITS[k].geo, KITS[k].mat); m.castShadow = true; if (k === 'med') m.position.set(0, .98, .29); else { m.position.set(0, 1.27, .15); m.rotation.x = Math.PI / 2; m.scale.setScalar(.8); } m.position.y -= JOINTS[6][1]; m.position.z -= JOINTS[6][2]; s.bones[6].add(m); } s.mk.material = markOf(s); s.mk.scale.setScalar(k ? .03 : .022); }
{ const n = { 1: 0, 2: 0 }; for (const s of soldiers) if (!s.me) { const i = n[s.team]++ % 5; s.bk = i === 1 ? 'med' : i === 3 ? 'ammo' : ''; setRole(s, s.bk); } }
const lowAmmo = () => me.alive && !me.veh && P.guns.some(g => g.res + g.ammo < (GUN[g.k].res + g.mag) * .45), kitFull = () => P.guns.every(g => g.res >= GUN[g.k].res) && P.nades >= CLASS_N() && P.smokes >= 2 && P.fires >= 2, CLASS_N = () => P.nmax || 1;
function rmKit(k) { scene.remove(k.m); k.icon.removeFromParent(); kits.splice(kits.indexOf(k), 1); }
function clearKits() { while (kits.length) rmKit(kits[0]); P.kitMsg = ''; }
function putKit(kind, p, by) { // one bag or crate per soldier: a new one replaces the old
  const old = kits.find(k => k.by === by); if (old) rmKit(old); const K = KITS[kind], m = new THREE.Group(), yaw = by.me ? P.yaw : by.yaw || 0; for (let i = 0; i < (kind === 'ammo' ? 2 : 1); i++) { const q = new THREE.Mesh(K.geo, K.mat); q.position.y = i * .142; q.rotation.y = i * .22; q.castShadow = q.receiveShadow = true; m.add(q); }
  m.position.copy(p); m.rotation.y = yaw; const icon = new THREE.Sprite(K.icon); icon.scale.setScalar(.034); icon.position.set(0, .95, 0); icon.renderOrder = 9; m.add(icon); scene.add(m); kits.push({ kind, m, icon, by, team: by.team, pos: p.clone(), t: 45, pt: 0, tick: 0, got: new Set() }); sfx('fall', p, .5, { ref: 6, rate: 1.3 }); if (NET.on && !NET.replay) ev('i', near2(p), KN.indexOf(kind), NET.host ? S(by) : 0);
}
function kitSpot(s) { // on the floor just ahead, or at the feet when a wall is there
  const y = s.me ? P.yaw : s.yaw, d = V(-Math.sin(y), 0, -Math.cos(y)), o = V(s.pos.x, s.pos.y + .9, s.pos.z), w = castWorld(o, d, 1.5); o.addScaledVector(d, w ? Math.max(0, w.t - .4) : 1.1); const f = castWorld(o, V(0, -1, 0), 5); return V(o.x, f ? o.y - f.t : height(o.x, o.z, o.y), o.z);
}
function dropKit() { if (!P.kit || !me.alive || me.veh || me.chute) return; if (P.kitT > 0) return beep(300, .06, .06); P.kitT = 14; P.swap = Math.max(P.swap, .4); putKit(P.kit, kitSpot(me), me); }
function award(s, n, i) { s.score += n; if (s.me) points(n, KTXT[i]); else if (s.net) ev('q', S(s), n, i); }
const nearKit = (s, kind, R = KR) => kits.find(k => k.kind === kind && k.team === s.team && Math.hypot(k.pos.x - s.pos.x, k.pos.z - s.pos.z) < R && Math.abs(k.pos.y - s.pos.y) < 2);
function kitStep(dt) {
  P.kitT = Math.max(0, (P.kitT || 0) - dt); P.kitMsg = '';
  for (let i = kits.length; i--;) { const k = kits[i]; if ((k.t -= dt) <= 0) { rmKit(k); continue; } k.icon.visible = k.team === me.team && k.pos.distanceTo(me.pos) < 70; k.m.visible = k.t > 4 || k.t % .5 > .15;
    if (NET.guest) continue; for (const s of soldiers) { if (!s.alive || s.veh || s.off || s.team !== k.team || Math.hypot(k.pos.x - s.pos.x, k.pos.z - s.pos.z) > KR || Math.abs(k.pos.y - s.pos.y) > 2) continue;
      if (k.kind === 'med') { if (s.hp < 100) { const h = Math.min(100 - s.hp, 24 * dt); s.hp += h; if (s !== k.by && (k.pt += h) >= 25) { k.pt -= 25; award(k.by, 25, 0); } } }
      else if (!s.me && !s.net && s !== k.by && !k.got.has(s)) { k.got.add(s); s.nade = Math.min(s.nade, 5); s.rpg = Math.min(s.rpg, 4); award(k.by, 15, 1); } } }
  if (!me.alive || me.veh) return; if (me.hp < 100 && nearKit(me, 'med')) P.kitMsg = 'Аптечка лечит'; const a = nearKit(me, 'ammo'); if (!a || kitFull()) return; P.kitMsg = 'Пополняю боеприпасы';
  if ((P.kitP = (P.kitP || 0) + dt) < 1) return; P.kitP = 0; for (const g of P.guns) g.res = Math.min(GUN[g.k].res, g.res + Math.ceil(GUN[g.k].res * .2)); if (P.nades < CLASS_N()) P.nades++; if (P.smokes < 2) P.smokes++; if (P.fires < 2) P.fires++; sfx('magin', null, .5); if (a.by !== me) NET.guest ? ev('z', S(a.by)) : award(a.by, 20, 1);
}
Soldier.prototype.carry = function (dt) { // a bot with a bag or a crate looks after the men around him; the wounded walk to the bag
  this.kitT = (this.kitT ?? rnd(4)) - dt; if ((this.seek = (this.seek || 0) - dt) < 0) { this.seek = .5 + rnd(.2); this.pal = null; const e = this.eye();
    const bag = this.hp < (this.heal ? 95 : 65) && nearKit(this, 'med', 15); this.heal = !!bag; if (bag && clear(e, V(bag.pos.x, bag.pos.y + .5, bag.pos.z))) this.pal = bag;
    else if (this.role && this.kitT < 0) { let bd = 24; for (const s of soldiers) { if (s === this || !s.alive || s.off || s.veh || s.team !== this.team || !(this.role === 'med' ? s.hp < 72 : s.me ? lowAmmo() : s.net?.s?.low) || nearKit(s, this.role)) continue; const d = this.pos.distanceTo(s.pos) * (s.me || s.net ? .6 : 1); if (d < bd && clear(e, torso(s))) { bd = d; this.pal = s; } }
      if (this.role === 'ammo' && !this.pal && this.flag && !this.target && Math.hypot(this.flag.x - this.pos.x, this.flag.z - this.pos.z) < 14 && !nearKit(this, 'ammo', 12) && soldiers.filter(s => s !== this && s.alive && !s.veh && s.team === this.team && s.pos.distanceTo(this.pos) < 9).length > 1) this.pal = this;
      if (this.pal ? this.pal.pos.distanceTo(this.pos) < (this.pal.me || this.pal.net ? 3 : 7) : this.role === 'med' && this.hp < 50 && this.since > 1.5 && !nearKit(this, 'med')) { this.kitT = rnd(18, 28); this.pal = null; putKit(this.role, kitSpot(this), this); } } }
  const q = this.pal; if (!q) return null; const dx = q.pos.x - this.pos.x, dz = q.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1; return d < 1.6 ? { x: 0, z: 0 } : { x: dx / d, z: dz / d };
};
function hurt(s, dmg, by, how, head, from) {
  if (NET.guest) { if (by !== me || !(s.alive || s.down > 0) || over || s.veh || s.net_t > now) return; if (s.down > 0) ragHit(bodyOf(s), from || me.pos, 2); if (dmg > 150) s.net_t = now + .4; ev('h', S(s), Math.round(dmg), how, head ? 1 : 0); if (s !== me) { $('hit').style.cssText = `opacity:1;stroke:${head ? '#ffd23e' : '#fff'}`; P.hitT = .18; beep(head ? 1500 : 1050, .1, .05, 'triangle'); } return; }
  if (s.down > 0 && !over) { if (dmg < 1) return; s.down = Math.max(.01, s.down - dmg / 6); ragHit(bodyOf(s), from || s.pos, 1.5 + dmg / 40); if (by?.me) { $('hit').style.cssText = 'opacity:1;stroke:#ff4a30'; P.hitT = .2; } return; }
  if (!s.alive || over || (s.veh && how !== 'Техника')) return; s.hp -= dmg; s.since = 0; if (s.net && from) ev('d', s.id, Math.round(from.x), Math.round(from.z)); if (by && by !== s) s.angry = by;
  if (s.me) { P.hurt = Math.min(1, (P.hurt || 0) + dmg / 45); if (from) { P.dirA = Math.atan2(-(from.x - s.pos.x), -(from.z - s.pos.z)); P.dirT = 1.1; } sfx('flesh', null, .7); shake = Math.max(shake, .22); }
  if (by?.me && !s.me) { const k = s.hp <= 0; $('hit').style.cssText = `opacity:1;stroke:${k ? '#ff4a30' : head ? '#ffd23e' : '#fff'}`; P.hitT = k ? .4 : .18; beep(k ? 620 : head ? 1500 : 1050, .1, k ? .16 : .05, 'triangle'); }
  if (s.hp > 0) return;
  const inside = !!s.veh, worst = inside || ['Падение', 'Техника', 'Обвал'].includes(how) || ((head || shellHow.has(how)) && s.hp < -45); s.foe = by && by !== s ? by : null;
  s.alive = false; s.hp = 0; if (s.veh && !s.me) s.veh.riders = s.veh.riders.filter(q => q !== s); if (s.net && s.veh?.driver === s) s.veh.driver = null; s.veh = s.board = null; s.chute = false; if (s.canopy) s.canopy.visible = false; s.fall = 0;
  if (by && by !== s) { by.kills++; by.score += head ? 125 : 100; if (by.me) points(head ? 125 : 100, `${head ? 'В голову' : worst ? 'Убит' : 'Ранен'}: ${s.name}`); }
  if (s.net && s.veh) s.veh = null; if (NET.host) ev('k', S(by), S(s), how, head ? 1 : 0); feed(by === s ? null : by, how, s, head); if (s.mark) s.mark.visible = false;
  if (s.me) { killer = by && by !== s ? by : null; deadT = 0; fire = aim = false; $('scope').hidden = true; }
  if (!inside) knock(s, from, how, head); if (worst) { s.down = -1; finish(s); if (s.me) deadT = 0; } else s.down = s.me || s.net ? DOWN : rnd(17, 25);
}


/* ---------- bodies: joints, falling, wounded men ---------- */
// points of the body: bone, place in the standing pose, radius
const RP = [[0, .1, .88, 0, .11], [0, -.1, .88, 0, .11], [6, .19, 1.4, 0, .1], [6, -.19, 1.4, 0, .1], [0, 0, 1.1, .02, .12], [5, 0, 1.68, -.04, .12], [3, .15, .51, -.04, .08], [4, -.15, .51, -.04, .08], [3, .19, .07, -.02, .06], [4, -.19, .07, -.02, .06], [8, .27, 1.13, -.1, .06], [10, -.15, 1.26, -.19, .06], [8, .09, 1.23, -.28, .05], [10, 0, 1.26, -.48, .05]].map(([b, x, y, z, r]) => ({ b, p: V(x, y, z), o: V(x - JOINTS[b][0], y - JOINTS[b][1], z - JOINTS[b][2]), r }));
const RW = [.6, .6, .7, .7, .55, .9, 1, 1, 1.1, 1.1, 1.1, 1.1, 1.2, 1.2], rl = (a, b) => RP[a].p.distanceTo(RP[b].p);
const STICK = [[0, 1], [2, 3], [0, 4], [1, 4], [2, 4], [3, 4], [5, 2], [5, 3], [0, 6], [1, 7], [6, 8], [7, 9], [2, 10], [3, 11], [10, 12], [11, 13]].map(([a, b]) => [a, b, rl(a, b), rl(a, b)]).concat([[0, 2, .4, .54], [1, 3, .4, .54], [0, 3, .42, .66], [1, 2, .42, .66], [5, 4, .5, .6], [0, 8, .34, .83], [1, 9, .34, .83], [6, 7, .13, .48], [8, 9, .13, .72], [2, 12, .2, .56], [3, 13, .2, .56], [6, 2, .46, 9], [7, 3, .46, 9], [12, 5, .22, 9], [13, 5, .22, 9], [0, 7, .4, 9], [1, 6, .4, 9]]);
const Bx = V(), By = V(), Bz = V(), Bm = new THREE.Matrix4(), tq = new THREE.Quaternion(), Ta = V(), Tb = V(), Tc = V();
function frame(q, ax, ay, az, bx, by, bz) { By.set(bx, by, bz).normalize(); Bx.set(ax, ay, az).addScaledVector(By, -(ax * By.x + ay * By.y + az * By.z)); if (Bx.lengthSq() < 1e-6) Bx.set(1, 0, 0); Bx.normalize(); Bz.crossVectors(Bx, By); return q.setFromRotationMatrix(Bm.makeBasis(Bx, By, Bz)); }
const mid = (o, a, b) => o.addVectors(a, b).multiplyScalar(.5), R0 = {}; // rest frames
{ const p = RP.map(q => q.p), h = mid(V(), p[0], p[1]), s = mid(V(), p[2], p[3]); R0.hip = h; R0.root = frame(new THREE.Quaternion(), 1, 0, 0, p[4].x - h.x, p[4].y - h.y, p[4].z - h.z).invert(); R0.chest = frame(new THREE.Quaternion(), 1, 0, 0, s.x - p[4].x, s.y - p[4].y, s.z - p[4].z).invert(); R0.head = p[5].clone().sub(s).normalize(); R0.limb = [[1, 0, 6], [3, 6, 8], [2, 1, 7], [4, 7, 9], [7, 2, 10], [8, 10, 12], [9, 3, 11], [10, 11, 13]].map(([b, i, j]) => ({ b, i, j, d: p[j].clone().sub(p[i]).normalize() })); }
const neckG = new THREE.SphereGeometry(.088, 10, 8).scale(1, 1.25, 1), neckM = new THREE.MeshStandardMaterial({ color: '#2c3527', roughness: 1 });
const bodyOf = s => s.me ? s.bd : s, awake = [];
function bindBones(o) { o.bones.forEach((b, i) => { b.rotation.set(0, 0, 0); const q = BONE_UP[i]; b.position.set(JOINTS[i][0] - (q < 0 ? 0 : JOINTS[q][0]), JOINTS[i][1] - (q < 0 ? 0 : JOINTS[q][1]), JOINTS[i][2] - (q < 0 ? 0 : JOINTS[q][2])); }); }
function ragStart(s, push, hard = 0, high = false) { // let go of the body with the speed it had
  const o = bodyOf(s); if (!o || o.rd) return; const H = 1 / 60; if (s.me) { myPose(0, true); } o.g.updateMatrixWorld(true); const vx = clamp(s.vel.x, -7, 7), vy = clamp(s.vel.y, -6, 6), vz = clamp(s.vel.z, -7, 7);
  const R = o.rd = { t: 0, still: 0, acc: 0, pin: null, p: RP.map(q => q.o.clone().applyMatrix4(o.bones[q.b].matrixWorld)) }; const f = Ta.set(-Math.sin(s.me ? P.yaw : s.yaw), 0, -Math.cos(s.me ? P.yaw : s.yaw)).clone(), knee = rnd(.3, 1.3);
  R.q = R.p.map((p, i) => { const up = p.y - s.pos.y, k = hard > 3 ? .75 + rnd(.4) : high ? (i === 5 ? 1.5 : up > 1.2 ? .8 : .1) : up > 1 ? 1 : .15; const v = Tb.set(vx * .8, vy, vz * .8); if (push) v.addScaledVector(push, hard * k); if (hard > 3) v.y += hard * .55 * k; if (i === 6 || i === 7) v.addScaledVector(f, (i === 6 ? knee : 1.6 - knee) * 1.1); if (i > 11) v.add(Tc.set(rnd(-.8, .8), rnd(.2, 1.2), rnd(-.8, .8))); return p.clone().addScaledVector(v, -H); });
  awake.push(o); if (awake.length > (isTouch ? 7 : 12)) { const x = awake.shift(); if (x !== o && x.rd && !x.rd.pin) x.rd.sleep = true; }
  if (!o.neck) { o.neck = new THREE.Mesh(neckG, neckM); o.neck.position.set(0, .43, -.01); o.bones[6].add(o.neck); } // closes the gap at the collar
  if (o.gunMesh) { const m = o.gunMesh; m.getWorldPosition(Ta); m.getWorldQuaternion(tq); scene.add(m); m.position.copy(Ta); m.quaternion.copy(tq); const d = castWorld(Tb.set(Ta.x, Ta.y, Ta.z), Tc.set(0, -1, 0), 14), h = height(Ta.x, Ta.z, Ta.y); R.gun = { v: V(vx * .5 + rnd(-.8, .8), rnd(.3, 1.6), vz * .5 + rnd(-.8, .8)), y: Math.max(h, d ? Ta.y - d.t : h) + .05, w: rnd(-3, 3), r: rnd(6) }; }
}
function ragHit(o, from, force) { const R = o.rd; if (!R) return; R.sleep = false; R.still = 0; R.t = Math.min(R.t, 1); if (!awake.includes(o)) awake.push(o); for (let i = 0; i < 14; i++) { const d = Ta.copy(R.p[i]).sub(from), L = d.length() || 1; R.q[i].addScaledVector(d.divideScalar(L), -force / (1 + L * .5) / 60); R.q[i].y -= force * .35 / 60; } }
function ragTick(o, R) {
  const H = 1 / 60, p = R.p, q = R.q; let mv = 0;
  for (let i = 0; i < 14; i++) { const a = p[i], b = q[i]; let x = (a.x - b.x) * .988, y = (a.y - b.y) * .988, z = (a.z - b.z) * .988; const L = Math.hypot(x, y, z); if (L > .28) { const k = .28 / L; x *= k; y *= k; z *= k; } mv = Math.max(mv, L); b.copy(a); a.x += x; a.y += y - 10.5 * H * H; a.z += z; }
  if (R.pin) { const w = R.pin; for (const i of [2, 3]) { const s = i === 2 ? 1 : -1; Ta.set(w.x + s * (w.cx || 0) * .16, w.y + .58, w.z + s * (w.cz || 0) * .16); p[i].lerp(Ta, .3); } }
  for (let n = 0; n < 7; n++) {
    for (const [i, j, lo, hi] of STICK) { const a = p[i], b = p[j]; let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, w = L < lo ? lo : L > hi ? hi : L; if (w === L) continue; const k = (L - w) / L / (RW[i] + RW[j]), u = k * RW[i], v = k * RW[j]; a.x += dx * u; a.y += dy * u; a.z += dz * u; b.x -= dx * v; b.y -= dy * v; b.z -= dz * v; }
    // knees bend forward, elbows bend back
    const h = mid(Ta, p[0], p[1]); frame(tq, p[0].x - p[1].x, p[0].y - p[1].y, p[0].z - p[1].z, p[4].x - h.x, p[4].y - h.y, p[4].z - h.z); const F = Tc.copy(Bz).negate();
    for (const [a, b, c, s] of [[0, 6, 8, 1], [1, 7, 9, 1], [2, 10, 12, -1], [3, 11, 13, -1]]) { const m = mid(Tb, p[a], p[c]), d = ((p[b].x - m.x) * F.x + (p[b].y - m.y) * F.y + (p[b].z - m.z) * F.z) * s; if (d < .03) { const k = (.03 - d) * .5 * s; p[b].addScaledVector(F, k); p[a].addScaledVector(F, -k * .4); p[c].addScaledVector(F, -k * .4); } }
    if (n === 2 || n === 6) for (let i = 0; i < 14; i++) { const a = p[i], b = q[i], r = RP[i].r, h = height(a.x, a.z, a.y) + r; let g = false;
      if (n === 6 || i < 10) overlap(a.x, a.y - r, a.z, r, a.y + r, c => { const up = c.y1 - a.y + r, dn = a.y + r - c.y0, xl = a.x + r - c.x0, xr = c.x1 - a.x + r, zl = a.z + r - c.z0, zr = c.z1 - a.z + r, m = Math.min(up, dn + .3, xl, xr, zl, zr); if (m > .6 || m <= 0) return false; if (m === up) { a.y += up; g = true; } else if (m === xl) a.x -= xl; else if (m === xr) a.x += xr; else if (m === zl) a.z -= zl; else if (m === zr) a.z += zr; return false; });
      if (a.y < h) { a.y = h; g = true; } if (g) { if (n === 6) { if (R.t < 2 && i < 6 && b.y - a.y > .03 && !R.thud) { R.thud = true; sfx('fall', a, o === me.bd ? .5 : .75, { ref: 5 }); } b.y = a.y; b.x = a.x - (a.x - b.x) * (R.pin ? .8 : .45); b.z = a.z - (a.z - b.z) * (R.pin ? .8 : .45); } } }
  }
  if (mv < .0045) R.still++; else R.still = 0; if (!R.pin && (R.still > 20 && R.t > .8 || R.t > 7)) R.sleep = true;
}
const wq = Array.from({ length: 11 }, () => new THREE.Quaternion());
function ragPose(o) { // bones from points
  const p = o.rd.p, h = mid(V(), p[0], p[1]), s = mid(V(), p[2], p[3]); frame(wq[0], p[0].x - p[1].x, p[0].y - p[1].y, p[0].z - p[1].z, p[4].x - h.x, p[4].y - h.y, p[4].z - h.z).multiply(R0.root); frame(wq[6], p[2].x - p[3].x, p[2].y - p[3].y, p[2].z - p[3].z, s.x - p[4].x, s.y - p[4].y, s.z - p[4].z).multiply(R0.chest);
  o.g.position.set(h.x, h.y - .9, h.z); o.g.rotation.set(0, 0, 0); o.r.position.set(0, 0, 0); o.r.rotation.set(0, 0, 0); const B = o.bones; B[0].quaternion.copy(wq[0]); B[0].position.copy(Ta.copy(R0.hip).applyQuaternion(wq[0])).negate(); B[0].position.y += .9; B[6].quaternion.copy(tq.copy(wq[0]).invert().multiply(wq[6]));
  wq[5].setFromUnitVectors(Ta.copy(R0.head).applyQuaternion(wq[6]), Tb.copy(p[5]).sub(s).normalize()).multiply(wq[6]); B[5].quaternion.copy(tq.copy(wq[6]).invert().multiply(wq[5]));
  for (const l of R0.limb) { const u = BONE_UP[l.b]; wq[l.b].setFromUnitVectors(Ta.copy(l.d).applyQuaternion(wq[u]), Tb.copy(p[l.j]).sub(p[l.i]).normalize()).multiply(wq[u]); B[l.b].quaternion.copy(tq.copy(wq[u]).invert().multiply(wq[l.b])); }
}
function ragStep(o, dt, pin) {
  const R = o.rd; if (!R) return; R.t += dt; if (pin) { R.pin = pin; R.sleep = false; } else R.pin = null;
  const G = R.gun, m = o.gunMesh; if (G && m && !G.off) { G.v.y -= 11 * dt; m.position.addScaledVector(G.v, dt); if (m.position.y <= G.y) { m.position.y = G.y; G.v.set(G.v.x * .5, -G.v.y * .22, G.v.z * .5); m.quaternion.slerp(tq.setFromEuler(new THREE.Euler(0, G.r, Math.PI / 2, 'YXZ')), Math.min(1, dt * 16)); if (Math.abs(G.v.y) < .4 && R.t > 1.4) { G.off = true; m.quaternion.copy(tq); } } else m.rotateX(G.w * dt); }
  if (R.sleep) { const i = awake.indexOf(o); if (i >= 0) awake.splice(i, 1); return; } R.acc = Math.min(R.acc + dt, .05); let n = 0; while (R.acc >= 1 / 60 && n++ < 3) { R.acc -= 1 / 60; ragTick(o, R); } ragPose(o);
}
function stand(s) { // back to a standing skeleton
  const o = bodyOf(s); s.down = 0; s.tow = s.saveQ = null; s.pulled = s.aidT = 0; if (!o) return; if (o.rd) { const i = awake.indexOf(o); if (i >= 0) awake.splice(i, 1); o.rd = null; } if (o.bones) bindBones(o); o.r?.rotation.set(0, 0, 0); if (o.r) o.r.position.y = 0; o.getup = 0; o.kneel = 0; if (o.gunMesh) slung(o, false);
  if (o.gunMesh && o.gunMesh.parent !== o.r) { o.r.add(o.gunMesh); o.gunMesh.position.set(.09, 1.32, -.42); o.gunMesh.rotation.set(0, 0, 0); } if (o.gunMesh) o.gunMesh.visible = true; if (s.mk) { s.mk.material = markOf(s); s.mk.scale.setScalar(s.role ? .03 : .022); s.mk.position.y = 2.15; }
}
function getUp(s) { // from lying to standing
  const o = bodyOf(s); if (!o.rd) { stand(s); return; } const Q = o.bones.map(b => b.quaternion.clone()), at0 = o.bones[0].position.clone().add(o.g.position); stand(s); o.rise = { Q, p: at0 }; o.getup = 1;
}
function riseStep(s, dt) { // call after the usual pose has been set
  const o = bodyOf(s); if (!(o.getup > 0)) return; o.getup -= dt / .95; const k = clamp(1 - o.getup, 0, 1), e = k * k * (3 - 2 * k), yaw = tq.setFromAxisAngle(Tb.set(0, 1, 0), -o.g.rotation.y);
  o.bones.forEach((b, i) => { const q = o.rise.Q[i].clone(); if (!i) q.premultiply(yaw); const w = b.quaternion.clone(); b.quaternion.copy(q.slerp(w, e)); }); const p = o.rise.p.clone().sub(o.g.position).applyQuaternion(yaw); const b = o.bones[0]; b.position.lerpVectors(p, V(), e); if (o.getup <= 0) { o.getup = 0; bindBones(o); }
}
const neckOf = s => { const o = bodyOf(s); return o?.rd ? mid(V(), o.rd.p[2], o.rd.p[3]) : s.pos.clone(); };

/* wounded: a man who is shot falls and waits; a friend lifts him up or drags him by the collar */
const DOWN = 30, REACH = 2.2, downMat = new THREE.SpriteMaterial({ map: tex(64, (g, s) => { g.clearRect(0, 0, s, s); g.fillStyle = '#d92b1c'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(32, 32, 27, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(27, 15, 10, 34); g.fillRect(15, 27, 34, 10); }), depthTest: false, sizeAttenuation: false, fog: false });
function pushOf(s, from, how, head) { const d = from ? V(s.pos.x - from.x, 0, s.pos.z - from.z) : V(rnd(-1, 1), 0, rnd(-1, 1)); d.normalize(); return [d, shellHow.has(how) || how === 'Бочка' ? rnd(4.5, 6.5) : head ? 2.4 : rnd(1.5, 2.5), head]; }
function markDown(s) { if (s.me || !s.mk) return; s.mk.material = downMat; s.mk.scale.setScalar(.034); s.mk.position.y = 1.55; s.mk.visible = s.team === me.team; }
function knock(s, from, how, head) { // on every computer: the fall itself
  s.fall = 0; s.pulled = 0; if (s.me) { ragStart(s, ...pushOf(s, from, how, head)); s.down = DOWN; P.giveT = 0; key.Space = false; P.drag = null; fire = aim = trig = false; P.ads = 0; P.reload = 0; $('scope').hidden = true; deadT = 0; P.pitch = clamp(P.pitch, -.5, .3); } else { if (s.g.visible) ragStart(s, ...pushOf(s, from, how, head)); s.canopy.visible = false; markDown(s); }
}
function finish(s) { // nobody came, or he gave up
  if (!(s.down > 0) && s.down !== -1) return; s.down = 0; s.tow = null; s.pulled = 0; s.deaths++; s.respawn = rnd(4, 6); tickets[s.team] = Math.max(0, tickets[s.team] - 1); if (s.mk) s.mk.visible = false; if (s.me) deadT = 1;
}
function revive(q, by) { // host or single player
  if (!(q.down > 0) || over) return false; const n = neckOf(q); q.hp = by.role === 'med' || (by.me && P.kit === 'med') ? 70 : 45; q.alive = true; q.since = 0; const f = castWorld(V(n.x, n.y + .5, n.z), V(0, -1, 0), 4), y = f ? n.y + .5 - f.t : height(n.x, n.z, n.y); let p = V(n.x, y + .01, n.z); if (overlap(p.x, p.y + .5, p.z, .3, p.y + 1.7, () => true)) p = by.pos.clone(); else { const d = V(p.x - by.pos.x, 0, p.z - by.pos.z).normalize(), w = castWorld(V(p.x, p.y + .8, p.z), d, 1.3), k = w ? Math.max(0, w.t - .45) : .85; if (!overlap(p.x + d.x * k, p.y + .5, p.z + d.z * k, .3, p.y + 1.7, () => true)) p.addScaledVector(d, k); } q.pos.copy(p); q.vel.set(0, 0, 0); q.ground = true; getUp(q); q.angry = null;
  if (q.me) meUp(); else { q.target = null; q.think = .9; q.last?.copy(q.pos); if (q.mark) q.mark.visible = true; if (q.net) q.it = 0; } award(by, 100, 2); sfx('magin', p, .4); return true;
}
function meUp() { P.eye = .7; P.hurt = 0; P.swap = .7; P.crouch = false; fire = aim = false; }
function haul(q, by, dt) { // the wounded man follows the hand that holds his collar
  if (!(q.pulled > 0)) { const n = neckOf(q); q.pos.set(n.x, by.pos.y, n.z); } const dx = q.pos.x - by.pos.x, dz = q.pos.z - by.pos.z, L = Math.hypot(dx, dz) || .01, k = Math.min(1, .72 / L), y = by.pos.y; q.pos.x = by.pos.x + dx * k; q.pos.z = by.pos.z + dz * k; q.pos.y = lerp(q.pos.y, y, 1 - Math.exp(-9 * dt)); const c = (Math.hypot(dx, dz) || 1); q.pos.cx = dz / c; q.pos.cz = -dx / c; if (q.pulled > 0 || L > .8) q.pulled = .3; else q.pulled = .3; q.aidT = Math.max(q.aidT || 0, .2);
}
function downStep(s, dt) { // time runs unless somebody is helping
  s.fall += dt; const o = bodyOf(s); if (!NET.guest || s.me) { if (s.aidT > 0) s.aidT -= dt; else s.down = Math.max(NET.guest ? .05 : 0, s.down - dt); } if (!NET.guest) s.pulled = Math.max(0, (s.pulled || 0) - dt); ragStep(o, dt, s.pulled > 0 ? s.pos : null); if (!NET.guest && s.down <= 0) { s.down = -1; finish(s); }
}
function lie(s, dt) { s.fall = (s.fall || 0) + dt; ragStep(bodyOf(s), dt, null); if (s.fall > 14 && s.g) { s.g.visible = false; s.gunMesh.visible = false; } }
function aidStep(dt) { // the player helps: hold to lift, or take by the collar and drag
  if (!me.alive || me.veh || me.chute || over) { P.mate = P.drag = null; P.aid = 0; return; } if (P.drag && (!(P.drag.down > 0) || P.drag.team !== me.team || neckOf(P.drag).distanceTo(me.pos) > 3.4)) { P.drag = null; if (NET.guest) ev('g', 63); }
  let b = P.drag, bd = REACH; if (!b) for (const s of soldiers) if (!s.me && s.team === me.team && s.down > 0 && !s.off) { const o = s.rd, d = o ? Math.min(...[2, 4, 0, 6].map(i => Math.hypot(o.p[i].x - me.pos.x, o.p[i].z - me.pos.z))) : Math.hypot(s.pos.x - me.pos.x, s.pos.z - me.pos.z); if (d < bd && Math.abs((o ? o.p[4].y : s.pos.y) - me.pos.y) < 1.5) { bd = d; b = s; } }
  P.mate = b; const h = !!b && (key.KeyF || P.aidHold) && me.ground; P.aiding = h; if (h) { if (!NET.guest) b.aidT = .25; if ((P.aid = (P.aid || 0) + dt / (P.kit === 'med' ? 1.7 : 3.6)) >= 1) { P.aid = 0; key.KeyF = P.aidHold = false; P.drag = null; NET.guest ? ev('r', S(b)) : revive(b, me); } } else P.aid = Math.max(0, (P.aid || 0) - dt * 2);
  if (P.drag && !NET.guest) haul(P.drag, me, dt);
}
function grab() { if (!me.alive || me.veh) return; if (P.drag) { P.drag = null; if (NET.guest) ev('g', 63); return; } if (!P.mate) return; P.drag = P.mate; if (NET.guest) ev('g', S(P.drag)); const i = P.guns.findIndex(g => GUN[g.k].pist); if (i >= 0 && P.slot !== i) swap(i); aim = false; sfx('magout', null, .3, { rate: .7 }); }
function giveUp() { if (!(me.down > 0)) return; if (NET.guest) ev('u'); else { me.down = -1; finish(me); } }
Soldier.prototype.aidMate = function (dt, t) { // a bot goes to a wounded friend, pulls him out of the line of fire, lifts him up
  let q = this.saveQ; if (q && (!(q.down > 0) || q.team !== this.team || (t && this.pos.distanceTo(t.pos) < 34) || (this.saveT -= dt) < 0)) { q = this.saveQ = this.tow = null; }
  if (!q) { if (t || typeof this.post === 'number' || (this.aidLook = (this.aidLook ?? rnd(1)) - dt) > 0) return null; this.aidLook = .5 + rnd(.4); let bd = this.board ? 14 : this.role === 'med' ? 46 : 27; const e = this.eye(); for (const s of soldiers) { if (!(s.down > 1) || s === this || s.team !== this.team || s.off || soldiers.some(o => o !== this && o.alive && o.saveQ === s)) continue; const n = neckOf(s), d = this.pos.distanceTo(n) * (s.me || s.net ? .6 : 1); if (d < bd && Math.abs(n.y - this.pos.y) < 2.5 && clear(e, V(n.x, n.y + .5, n.z))) { bd = d; q = s; } } if (!q) return null; this.saveQ = q; this.board = null; this.saveT = 20; this.heal2 = 0; this.pull = null; }
  const n = neckOf(q), dx = n.x - this.pos.x, dz = n.z - this.pos.z, d = Math.hypot(dx, dz) || .01, face = Math.atan2(-dx, -dz); if (d > 1.05 && !this.tow) return { x: dx / d, z: dz / d, speed: 6, face };
  if (this.pull === null) { const foe = q.foe && q.fall < 14 ? q.foe : null; this.pull = foe ? rnd(2.6, 4) : Math.random() < .3 ? 2 : -1; const a = foe?.pos || FLAGS.reduce((a, b) => Math.hypot(b.x - n.x, b.z - n.z) < Math.hypot(a.x - n.x, a.z - n.z) ? b : a), X = this.pos.x - a.x, Z = this.pos.z - a.z, L = Math.hypot(X, Z) || 1; this.pullD = [X / L, Z / L]; }
  if (this.pull > 0) { this.pull -= dt; this.tow = q; haul(q, this, dt); if (this.pull < 2 && Math.hypot(this.vel.x, this.vel.z) < .25) this.pull = 0; if (this.pull <= 0) this.tow = null; this.stuck = 0; this.kneel = 0; return { x: this.pullD[0], z: this.pullD[1], speed: 1.9, face, drag: true }; }
  this.heal2 += dt / (this.role === 'med' ? 2 : 4); q.aidT = .25; this.kneel = .25; this.stuck = 0; if (this.heal2 >= 1) { this.saveQ = null; revive(q, this); } return { x: 0, z: 0, speed: 0, face };
};
function slung(o, on) { if (!!o.sling === on || o.gunMesh.parent !== o.r) return; o.sling = on; if (on) { o.gunMesh.position.set(-.06, 1.16, .2); o.gunMesh.rotation.set(1.35, 0, .5); } else { o.gunMesh.position.set(.09, 1.32, -.42); o.gunMesh.rotation.set(0, 0, 0); } } // both hands are busy
function kneelPose(o, dt) { o.kneel -= dt; const b = o.bones; b[1].rotation.x = 1.45; b[3].rotation.x = -1.5; b[2].rotation.x = .1; b[4].rotation.x = -1.6; b[6].rotation.x = -.55; o.r.position.y = -.42; }

/* the player's own body: legs and chest are seen when looking down, the whole man after a fall */
{
  const k = rigged(1), g = new THREE.Group(), r = new THREE.Group(); g.add(r); r.add(k.m); const G = GEOM.soldier, ix = G.index.array, pa = G.attributes.position, ji = G.attributes.skinIndex, main = i => ji.getX(i);
  const cut = keep => { const q = []; for (let i = 0; i < ix.length; i += 3) if (keep(ix[i]) && keep(ix[i + 1]) && keep(ix[i + 2])) q.push(ix[i], ix[i + 1], ix[i + 2]); const c = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) if (G.attributes[n]) c.setAttribute(n, G.attributes[n]); c.setIndex(q); return c; };
  const CUTY = .87, legs = cut(i => (main(i) < 5 && main(i) > 0 && (Math.abs(pa.getX(i)) > .035 || pa.getY(i) < .74) || pa.getY(i) < .78) && pa.getY(i) < .9), belly = (() => { // the waist is closed by a cloth dome, nothing is bent and no hole shows
    const u = G.attributes.uv; let a = 0, b = 0, d = 9; for (let i = 0; i < pa.count; i++) { const q = Math.hypot(pa.getX(i) - .13, pa.getY(i) - .7, pa.getZ(i) + .2); if (q < d) { d = q; a = i; } } d = 9; for (let i = 0; i < pa.count; i++) { const q = Math.hypot(pa.getX(i) - pa.getX(a), pa.getY(i) - pa.getY(a) - .06, pa.getZ(i) - pa.getZ(a)); if (q < d) { d = q; b = i; } } const k = Math.hypot(u.getX(a) - u.getX(b), u.getY(a) - u.getY(b)) / .06;
    const g = new THREE.SphereGeometry(1, 28, 8, 0, 6.2832, 0, 1.75).scale(.225, .1, .165), p = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < p.count; i++) U.setXY(i, u.getX(a) + p.getX(i) * k * .6, u.getY(a) + p.getZ(i) * k * .6); return g; })();
  const mk = geo => { const m = new THREE.SkinnedMesh(geo, MEN[1]); r.add(m); m.updateMatrixWorld(true); m.bind(k.m.skeleton); m.frustumCulled = false; return m; }; k.m.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); k.m.frustumCulled = false; // unseen itself, it casts the shadow
  const bm = new THREE.Mesh(belly, MEN[1]); bm.position.set(0, CUTY - .065, -.02); k.bones[0].add(bm); me.bd = { g, r, bm, bones: k.bones, legs: mk(legs), full: mk(G), phase: 0, ln: 0, lt: 0, me: true }; g.visible = false; scene.add(g);
}
const BODYB = .26;
function myPose(dt, whole) { // stand the body under the camera
  const o = me.bd, y = P.yaw, fx = -Math.sin(y), fz = -Math.cos(y), f = me.vel.x * fx + me.vel.z * fz, s = -me.vel.x * fz + me.vel.z * fx, sp = Math.hypot(f, s), back = f < -.3, a = sp > .4 ? Math.atan2(back ? -s : s, Math.abs(f) + .15) : 0; const b = whole ? 0 : BODYB;
  if (!o.getup) for (const q of o.bones) q.rotation.set(0, 0, 0); else bindBones(o); o.turn = lerp(o.turn || 0, clamp(-a * .75, -1.1, 1.1), 1 - Math.exp(-10 * dt)); pose(o, back ? 0 : dt, Math.min(8, sp), P.crouch || P.aiding); if (back) o.phase -= sp * dt * 2.1; if (!whole && !P.crouch && !P.aiding) { o.bones[1].rotation.x += .44; o.bones[2].rotation.x += .36; o.bones[3].rotation.x -= .34; o.bones[4].rotation.x -= .28; } if (!me.ground) { const c = clamp(1 - Math.abs(me.vel.y) * .04, .5, 1); o.bones[1].rotation.x = .75 * c; o.bones[2].rotation.x = .25 * c; o.bones[3].rotation.x = -1.1 * c; o.bones[4].rotation.x = -.8 * c; }
  const l = (P.ln || 0) * .22; o.g.position.set(me.pos.x - fx * b + Math.cos(y) * l, me.pos.y - (P.land || 0) * .3, me.pos.z - fz * b - Math.sin(y) * l); o.g.rotation.set(0, y + o.turn, 0); if (o.bones[6]) o.bones[6].rotation.y = -o.turn * .8; riseStep(me, dt);
}
function myBody(dt) {
  const o = me.bd, on = started && !me.veh && (me.alive || !!o.rd) && !(NET.on && !NET.life); o.g.visible = on; if (!on) return; const m = MEN[me.team]; o.legs.material = o.full.material = o.bm.material = m; const lie = !!o.rd; o.legs.visible = !lie && !(cur()?.scope && P.ads > .85); o.full.visible = lie; o.bm.visible = o.legs.visible; if (!lie) myPose(dt);
}
function myEye(dt) { // through the eyes of a wounded man
  const o = me.bd, p = o.rd.p[5], s0 = mid(Bx, o.rd.p[2], o.rd.p[3]), n = Ta.copy(p).sub(s0).setY(0); { const L = n.length() || 1; n.multiplyScalar(.42 / Math.max(L, .1)).add(p); n.y += .48; }
  const nk = neckOf(me); let who = null, bd = 1.9; if (me.down > 0) for (const s of soldiers) if (!s.me && s.alive && !s.veh && s.team === me.team) { const d = Math.hypot(s.pos.x - nk.x, s.pos.z - nk.z); if (d < bd) { bd = d; who = s; } }
  if (who) { // a friend is here: step aside so that both are in view
    P.sd ||= castWorld(V(nk.x, nk.y + .5, nk.z), V(who.pos.z - nk.z, 0, nk.x - who.pos.x).normalize(), 2.4) ? -1 : 1; const d = V(who.pos.z - nk.z, 0, nk.x - who.pos.x).normalize().multiplyScalar(P.sd), o1 = V(nk.x, nk.y + .5, nk.z); d.y = .38; d.normalize(); const w = castWorld(o1, d, 2.6), at1 = o1.addScaledVector(d, w ? Math.max(.4, w.t - .25) : 2.35); P.dc = P.dc ? P.dc.lerp(at1, 1 - Math.exp(-5 * dt)) : at1; camera.position.copy(P.dc); const h1 = height(P.dc.x, P.dc.z, P.dc.y) + .25; if (camera.position.y < h1) camera.position.y = h1;
    const lx = nk.x - P.dc.x, ly = nk.y + .35 - P.dc.y, lz = nk.z - P.dc.z, k = 1 - Math.exp(-6 * dt); P.yaw += wrap(Math.atan2(-lx, -lz) - P.yaw) * k; P.pitch = lerp(P.pitch, Math.atan2(ly, Math.hypot(lx, lz)), k); camera.rotation.set(P.pitch, P.yaw, 0); return;
  } P.sd = 0; const h = height(n.x, n.z, n.y) + .2; if (n.y < h) n.y = h; const w = castWorld(Tb.copy(o.rd.p[4]).setY(o.rd.p[4].y + .12), Tc.copy(n).sub(o.rd.p[4]).normalize(), .75); if (w && w.t < n.distanceTo(o.rd.p[4])) n.copy(Tb).addScaledVector(Tc, Math.max(.05, w.t - .12)); const k = 1 - Math.exp(-16 * dt); P.dc = o.rd.t < .05 || !P.dc ? camera.position.clone() : P.dc.lerp(n, k); camera.position.copy(P.dc); if (o.rd.t < 1.3 && o.rd.t > .25 && !(P.dg0 > .9)) { const a = Math.atan2(p.x - o.rd.p[4].x, p.z - o.rd.p[4].z); P.yaw += clamp(wrap(a - P.yaw), -1, 1) * Math.min(1, dt * 5); P.pitch = lerp(P.pitch, -.28, Math.min(1, dt * 4)); } const roll = Math.min(.32, o.rd.t * .8) * (P.dr ||= Math.random() < .5 ? -1 : 1) * (me.down > 0 ? .55 : 1); camera.rotation.set(P.pitch + shake * rnd(-.03, .03), P.yaw + shake * rnd(-.03, .03), roll);
}

/* ---------- small things: footprints, tracks, cartridge cases, pebbles, dust in the air ---------- */
const RICHN = isTouch ? 0 : 1; let fxOn = 1;
class Prints { // flat marks on the ground, the oldest one makes room for the newest
  constructor(n, w, l, draw, color, op) { this.n = n; this.i = 0; const m = new THREE.MeshBasicMaterial({ map: tex(128, draw), color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -6 }); m.map.wrapS = m.map.wrapT = THREE.ClampToEdgeWrapping; this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), m, n); this.m.count = 0; this.m.frustumCulled = false; this.m.renderOrder = 1; this.o = new THREE.Object3D(); scene.add(this.m); }
  put(x, z, yaw, sx = 1, y0) { const o = this.o, h = y0 ?? height(x, z), e = .16; const nx = y0 === undefined ? height(x - e, z) - height(x + e, z) : 0, nz = y0 === undefined ? height(x, z - e) - height(x, z + e) : 0; o.position.set(x, h + .012, z); o.quaternion.setFromUnitVectors(UPV, tmpS.set(nx, 2 * e, nz).normalize()).multiply(tq.setFromAxisAngle(UPV, yaw)); o.scale.set(sx, 1, 1); o.updateMatrix(); this.m.setMatrixAt(this.i % this.n, o.matrix); this.i++; this.m.count = Math.min(this.i, this.n); const a = this.m.instanceMatrix; a.needsUpdate = true; }
}
const UPV = V(0, 1, 0), soft = SNOW || SAND, markC = SNOW ? '#52647e' : SAND ? '#6e4f2f' : '#4a3a28';
const feet = new Prints(isTouch ? 140 : 460, isTouch ? .14 : .15, .34, (g, s) => { g.clearRect(0, 0, s, s); g.fillStyle = '#fff'; g.filter = 'blur(2px)'; g.beginPath(); g.ellipse(64, 40, 40, 36, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(64, 100, 31, 24, 0, 0, 7); g.fill(); g.filter = 'none'; g.globalCompositeOperation = 'destination-out'; for (let y = 8; y < 124; y += 12) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(14, y, 100, 4); } }, markC, SNOW ? .8 : .62);
const tread = new Prints(isTouch ? 160 : 620, .56, .62, (g, s) => { g.clearRect(0, 0, s, s); const q = g.createLinearGradient(0, 0, s, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.1, '#fff'); q.addColorStop(.9, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; for (let y = 0; y < 128; y += 21.33) g.fillRect(0, y + 2, s, 14); g.globalAlpha = .5; g.fillRect(0, 0, s, s); }, markC, SNOW ? .7 : .5);
const scorch = new Prints(isTouch ? 10 : 30, 1, 1, (g, s) => { g.clearRect(0, 0, s, s); for (let i = 0; i < 240; i++) { const a = srnd() * 6.283, r = srnd() ** .6 * 60, w = 3 + srnd() * 12 * (1 - r / 70); g.fillStyle = `rgba(255,255,255,${.35 * (1 - r / 62)})`; g.beginPath(); g.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, w * 1.6, w * .5, a, 0, 7); g.fill(); } }, SNOW ? '#2c2a2b' : '#1c1510', .85);
function stepMark(s) { const p = s.pos, h = height(p.x, p.z); if (p.y > h + .1 || p.y < h - 1 || (s.me ? 0 : Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > 42)) return; const g = BIG ? FM.ground(p.x, p.z) : 'dirt', y = s.me ? P.yaw : s.yaw; s.ft = -(s.ft || 1); const c = Math.cos(y), n = Math.sin(y), X = p.x + c * .11 * s.ft, Z = p.z - n * .11 * s.ft; if (SNOW ? g !== 'road' : SAND || g === 'dirt' || g === 'plow' || g === 'stubble' || g === 'road' || !BIG) { feet.put(X, Z, y, s.ft); const q = s.vel, L = Math.hypot(q.x, q.z), b = s.me ? .5 : .8, x1 = p.x - q.x / (L || 1) * b * (s.me ? P.crouch ? 1 : key.run ? 2.7 : 2 : 1.2) - c * .11 * s.ft, z1 = p.z - q.z / (L || 1) * b * (s.me ? P.crouch ? 1 : key.run ? 2.7 : 2 : 1.2) + n * .11 * s.ft; if (L > .8) feet.put(x1, z1, y, -s.ft); } if (fxOn && RICHN && (s.me ? Math.hypot(me.vel.x, me.vel.z) > 3.4 : true)) for (let i = 0; i < 2; i++) puff(tmpS.set(X, h + .05, Z), V(rnd(-.4, .4), rnd(.2, .7), rnd(-.4, .4)), SNOW ? '#eef3f8' : dustC, rnd(.1, .2), rnd(.5, .9), .5, .8, SNOW ? .5 : .32); }
const dustC = SNOW ? '#e6ecf3' : BIG ? '#a3937a' : SAND ? '#dcc09a' : '#b99c77';
/* cartridge cases */
const CN = isTouch ? 16 : 70, brass = Array.from({ length: CN }, () => ({ on: 0, p: V(), v: V(), r: new THREE.Euler(), y: 0 })), brassM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0058, .0062, .045, 7).rotateX(Math.PI / 2), mirror(new THREE.MeshStandardMaterial({ color: '#c79a3f', roughness: .32, metalness: .55 }), 1.1), CN); let brI = 0; brassM.frustumCulled = false; { const o = new THREE.Object3D(); o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < CN; i++) brassM.setMatrixAt(i, o.matrix); } scene.add(brassM);
function eject(p, yaw, floor, big) { const b = brass[brI++ % CN], c = Math.cos(yaw), n = Math.sin(yaw), s = rnd(1.7, 2.7); b.on = 1; b.t = 14; b.k = big ? 1.35 : 1; b.p.copy(p); b.v.set(c * s + n * rnd(-.3, .5), rnd(1.2, 2.1), -n * s + c * rnd(-.3, .5)); b.r.set(rnd(6), rnd(6), 0); b.y = floor + .008; b.tink = 0; }
const brO = new THREE.Object3D();
/* pebbles, lumps of snow, twigs and leaves around the viewer; the same place always looks the same */
const LN = isTouch ? 0 : 520, litter = !LN ? [] : [0, 1, 2].map(k => { const g = k === 0 ? new THREE.IcosahedronGeometry(1, 1) : k === 1 ? new THREE.CylinderGeometry(.09, .13, 2.6, 5).rotateZ(1.5) : new THREE.PlaneGeometry(1.5, 1, 2, 1).rotateX(-Math.PI / 2); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), h = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5, r = h - Math.floor(h); if (k === 0) a.setXYZ(i, x * (.72 + r * .5), y * (.5 + r * .3), z * (.72 + r * .5)); if (k === 2) a.setY(i, Math.abs(x) * .35 + r * .12); } g.computeVertexNormals(); const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: k === 0 && SNOW ? .8 : .95, side: k === 2 ? THREE.DoubleSide : THREE.FrontSide }), LN); m.setColorAt(0, new THREE.Color('#fff')); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = k !== 2; scene.add(m); return m; });
let litAt = V(1e9, 0, 0); const litC = new THREE.Color(), PEB = SNOW ? ['#f2f6fa', '#e6edf5', '#dfe7f0', '#8d9299'] : BIG ? ['#8f8a80', '#a49c8c', '#6f675a', '#7d6a50'] : SAND ? ['#b99467', '#d0ac7c', '#9a7a55', '#c7b08e'] : ['#93816a', '#a89272', '#75624a', '#b7a78e'], LEAF = SNOW ? ['#5e4a35', '#6e5940', '#4c3d2e'] : BIG ? ['#7a6a30', '#94762f', '#5f6b32', '#8a5a2c'] : ['#a08a5e', '#8a734a', '#b39a6a'];
function litterAt(p) {
  if (Math.hypot(p.x - litAt.x, p.z - litAt.z) < 1.7) return; litAt.copy(p); const C = 1, R = 12, n = [0, 0, 0], ci = Math.floor(p.x / C), cj = Math.floor(p.z / C), o = brO; for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) for (let q = 0; q < 3; q++) {
    const h = Math.sin(i * 127.1 + j * 311.7 + q * 74.7) * 43758.5453, r = h - Math.floor(h), r2 = r * 89 % 1, r3 = r * 953 % 1, r4 = r * 7919 % 1; if (r4 < (SNOW ? .42 : .3)) continue; const x = (i + r) * C, z = (j + r2) * C, D = Math.hypot(x - p.x, z - p.z); if (D > R) continue; const gd = BIG ? FM.ground(x, z) : 'dirt'; if (gd === 'wheat' || gd === 'rape' || gd === 'water') continue;
    const k = q === 0 || r3 < .62 ? 0 : r3 < .8 ? 1 : 2; if (n[k] >= LN || (gd === 'grass' && k === 0 && r3 < .4)) continue; const y = height(x, z); if (overlap(x, y - .05, z, .1, y + .4, () => true)) continue; const f = Math.min(1, (R - D) / 3), s = (k === 0 ? .012 + r3 ** 4 * .075 : k === 1 ? .02 + r2 * .045 : .018 + r2 * .024) * f; o.position.set(x, y + (k === 0 ? s * .2 : k === 1 ? s * .1 : .004), z); o.rotation.set((r2 - .5) * .3, r * 40, (r3 - .5) * .3); o.scale.setScalar(s); o.updateMatrix(); const m = litter[k]; m.setMatrixAt(n[k], o.matrix); const L = k === 0 ? PEB : LEAF; litC.set(SNOW && k === 0 ? (gd === 'road' ? PEB[r2 < .5 ? 3 : 0] : gd === 'dirt' ? '#6f6258' : PEB[r2 * 3 | 0]) : k === 1 && !SNOW ? '#5d4a34' : L[r2 * L.length | 0]).multiplyScalar(.85 + r4 * .3); m.setColorAt(n[k], litC); n[k]++; }
  litter.forEach((m, k) => { m.count = n[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
}
/* specks of dust (or ice crystals) hanging in the air, bright against the sun */
const moteN = isTouch ? 0 : 900, moteM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: V() }, k: { value: 900 }, s: { value: SUN }, col: { value: new THREE.Color(SNOW ? '#ffffff' : '#ffe9c4') } }, vertexShader: 'uniform float t,k;uniform vec3 c,s;varying float f;void main(){vec3 S=vec3(11.,6.,11.),q=position*S;q+=vec3(t*.16+sin(t*.5+position.z*40.)*.3,sin(t*.37+position.x*50.)*.25-t*.03,cos(t*.43+position.y*45.)*.3);q=mod(q-c,S)-S*.5;vec4 p=viewMatrix*vec4(q+c,1.);float L=length(q);float g=max(dot(normalize(q),s),0.);f=(1.-smoothstep(2.6,5.3,L))*smoothstep(.25,.7,L)*(.16+.84*pow(g,3.))' + (SNOW ? '*pow(.5+.5*sin(t*5.+position.x*400.+q.y*9.),4.)*1.6' : '*(.55+.45*sin(t*1.7+position.x*300.))') + ';gl_PointSize=clamp(k*' + (SNOW ? '.0052' : '.0062') + '/max(-p.z,.3)*(.5+position.y),1.,5.);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 col;varying float f;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(col,f*(1.-d*1.6));}' });
if (moteN) { const g = new THREE.BufferGeometry(), a = new Float32Array(moteN * 3); for (let i = 0; i < a.length; i++) a[i] = srnd(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const m = new THREE.Points(g, moteM); m.frustumCulled = false; m.name = 'motes'; scene.add(m); }
let drT = 0, brT = 0;
function trifles(dt) {
  if (FRONT) { ugView(dt); bigDraw(dt); } const c = camera.position; if (moteN) { moteM.uniforms.t.value = now; moteM.uniforms.c.value.copy(c); moteM.uniforms.k.value = innerHeight * ratio / Math.tan(camera.fov * Math.PI / 360); } if (LN && started && fxOn) litterAt(c);
  for (let i = 0; i < CN; i++) { const b = brass[i]; if (!b.on) continue; b.t -= dt; if (b.v) { if (b.on === 1) { b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); b.r.x += dt * 19; b.r.y += dt * 11; if (b.p.y < b.y && b.v.y < 0) { b.p.y = b.y; if (!b.tink++) sfx('click', b.p, .22, { ref: 2.5, rate: 2.1, vary: .4, open: true }); b.v.y *= -.32; b.v.x *= .5; b.v.z *= .5; if (Math.abs(b.v.y) < .35) { b.on = 2; b.r.x = 0; } } } } brO.position.copy(b.p); brO.rotation.copy(b.r); brO.scale.setScalar(b.t <= 0 ? 0 : b.k); if (b.t <= 0) b.on = 0; brO.updateMatrix(); brassM.setMatrixAt(i, brO.matrix); brassM.instanceMatrix.needsUpdate = true; }
  if (!started || !fxOn) return;
  for (const v of vehicles) { if (v.air || v.dead || v.hidden) continue; const d = Math.hypot(v.pos.x - c.x, v.pos.z - c.z); if (d > 110) continue; const q = v.tm ||= v.pos.clone(), L = Math.hypot(v.pos.x - q.x, v.pos.z - q.z); if (L > 6) { q.copy(v.pos); continue; } const tk = v.kind === 'tank' || v.kind === 'apc'; if (L > (tk ? .56 : .5)) { const a = Math.atan2(-(v.pos.x - q.x), -(v.pos.z - q.z)), w = v.kind === 'tank' ? 1.42 : v.kind === 'apc' ? 1.15 : .82; q.copy(v.pos); if (d < 70) for (const s of [-1, 1]) { const x = v.pos.x + Math.cos(a) * w * s, z = v.pos.z - Math.sin(a) * w * s; if (SNOW || SAND || !BIG || FM.ground(x, z) !== 'road') tread.put(x, z, a, tk ? 1 : .5); }
      const sp = Math.abs(v.sp || 0); if (sp > 1.5) for (const s of [-1, 1]) { const k = Math.min(1, sp / 9), x = v.pos.x + Math.cos(a) * w * s + Math.sin(a) * 2.6, z = v.pos.z - Math.sin(a) * w * s + Math.cos(a) * 2.6; puff(tmpS.set(x, v.pos.y + .2, z), V(rnd(-.5, .5), rnd(.4, 1.3) * k, rnd(-.5, .5)), dustC, rnd(.5, .9), rnd(.9, 2) * (tk ? 1.2 : 1), 1.3, -.05, (SNOW ? .5 : .36) * k); if (Math.random() < .5) puff(tmpS.set(x, v.pos.y + .1, z), V(Math.sin(a) * rnd(1, 3) + rnd(-1, 1), rnd(1, 2.6) * k, Math.cos(a) * rnd(1, 3) + rnd(-1, 1)), SNOW ? '#f4f7fa' : '#6d5a43', rnd(.03, .08), .7, 0, 9); } } }
  if ((drT -= dt) < 0 && RICHN && c.y - height(c.x, c.z) < 14) { drT = SNOW || SAND ? .1 : .22; const a = rnd(6.283), r = rnd(3, 24), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; puff(tmpS.set(x, height(x, z) + rnd(.05, .4), z), V(rnd(1.6, 3.2), rnd(0, .25), rnd(.2, 1)), dustC, rnd(.7, 1.6), rnd(1.6, 3), .7, 0, SNOW ? .16 : SAND ? .12 : .06); }
  if (SNOW && (brT -= dt) < 0) { brT = .3; for (const s of soldiers) { if (!s.alive || s.veh || s.off) continue; s.bt2 = (s.bt2 ?? rnd(2.5)) - .3; if (s.bt2 > 0) continue; const sp = Math.hypot(s.vel.x, s.vel.z); s.bt2 = sp > 3 ? 1.1 : 2.6; const y = s.me ? P.yaw : s.yaw, fx = -Math.sin(y), fz = -Math.cos(y), e = s.me ? P.eye - .13 : s.cr ? 1.22 : 1.58; if (!s.me && Math.hypot(s.pos.x - c.x, s.pos.z - c.z) > 16) continue; for (let i = 0; i < 3; i++) puff(tmpS.set(s.pos.x + fx * .24, s.pos.y + e, s.pos.z + fz * .24), V(fx * rnd(.3, .7) + s.vel.x * .7, rnd(0, .15), fz * rnd(.3, .7) + s.vel.z * .7), '#f4f7fb', .05 + i * .02, rnd(.7, 1.2), .28, -.1, s.me ? .13 : .26); } }
}

/* ---------- vehicles ---------- */
const shots = [], rocketMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0' }), shellG = new THREE.CapsuleGeometry(.07, .35, 3, 8).rotateX(Math.PI / 2);
const SHELL = { rpg: { how: 'РПГ', dmg: 125, hole: 1.05, R: 6, armor: 210, g: 2.5, smoke: 1 }, cannon: { how: 'Танковая пушка', dmg: 160, hole: 1.7, R: 7.5, armor: 190, g: 4 }, rocket: { how: 'Ракета', dmg: 120, hole: 1.15, R: 6.5, armor: 130, g: 1, smoke: 1 } };
function launch(p, v, by, type, veh) { const m = new THREE.Mesh(type === 'rpg' ? GEOM.rocket : shellG, type === 'rpg' ? gunMat : rocketMat); m.position.copy(p); scene.add(m); if (NET.on && !NET.replay) NET.host ? ev('l', type, near2(p), S(by), veh ? vehicles.indexOf(veh) : 63, near2(v)) : ev('l', type, near2(p), near2(v), veh ? vehicles.indexOf(veh) : 63); shots.push({ m, v, by, type, veh, t: 5 }); }
function shells(dt) {
  for (let i = shots.length; i--;) {
    const s = shots[i], T = SHELL[s.type], p = s.m.position, L = s.v.length() * dt, d = s.v.clone().normalize(); skip = s.veh ? [s.veh] : []; const w = castWorld(p, d, L); skip = []; let t = w ? w.t : L, hit = !!w;
    for (const q of soldiers) if (q.alive && !q.veh && q !== s.by) { const h = rayMan(p, d, q, t); if (h) { t = h.t; hit = true; } }
    p.addScaledVector(d, hit ? Math.max(0, t - .1) : L); s.v.y -= T.g * dt; s.t -= dt; s.m.lookAt(tmp.copy(p).sub(d)); if (T.smoke) puff(p, V(rnd(-.3, .3), .2, rnd(-.3, .3)), '#d8cabb', .22, .9, .5, 0, .55);
    if (hit || s.t <= 0) { scene.remove(s.m); shots.splice(i, 1); if (hit) { const v = w?.box.veh; if (!NET.guest && v && v.team !== s.by?.team) hurtVeh(v, T.armor, s.by); explode(p.clone(), s.by, T.dmg, T.R, v ? 0 : T.armor * .35, T.how, T.hole); } }
  }
}
function hurtVeh(v, d, by) {
  if (NET.guest) { if (v.dead || over || !(by === me || v.driver === me) || v.net_t > now) return; if (d > 500) v.net_t = now + .4; ev('v', vehicles.indexOf(v), Math.round(d * 100) / 100); if (by === me) { $('hit').style.cssText = 'opacity:1;stroke:#ffd23e'; P.hitT = .2; beep(700, .08, .06, 'triangle'); } return; }
  if (v.dead || v.hidden || over || d <= 0) return; v.hp -= d; v.shown = now; if (by) v.angry = by;
  if (by?.me) { $('hit').style.cssText = 'opacity:1;stroke:#ffd23e'; P.hitT = .2; beep(700, .08, .06, 'triangle'); } if (me.veh === v) { P.hurt = Math.min(1, (P.hurt || 0) + clamp(d / 60, .08, .4)); shake = Math.max(shake, clamp(d / 100, .05, .4)); }
  if (v.hp > 0) return; v.dead = true; v.gone = 0; const p = v.pos.clone(), all = [...v.riders]; if (me.veh === v) all.push(me); for (const q of soldiers) if (q.net && q.veh === v && !all.includes(q)) all.push(q); p.y += 1; v.driver = null; v.manned = false; v.riders = []; v.crew = v.ghost;
  for (const q of all) { if (!q.me && !q.net && v.fly && v.pos.y - height(v.pos.x, v.pos.z) > 12 && Math.random() < .5) { v.drop(q, true); continue; } q.veh = null; q.pos.copy(v.pos); hurt(q, 999, by, 'Техника'); } if (!all.length) tickets[v.team] = Math.max(0, tickets[v.team] - 1);
  if (NET.host && by) ev('x', S(by), vehicles.indexOf(v));
  if (by) { by.score += 250; if (by.me) points(250, v.name + (v.air ? ' сбит' : ' подбит')); } explode(p, by, 150, 9, 0, 'Взрыв техники'); explode(p.clone().add(V(rnd(-1, 1), 1, rnd(-1, 1))), by, 0, 1, 0); v.paint(true);
}
const nearVeh = () => { let b = null, bd = 99; for (const v of vehicles) { const d = v.pos.distanceTo(me.pos); if (v.team === me.team && !v.dead && !v.hidden && !v.fly && (!v.driver || (NET.on && v.seats > 1)) && d < v.reach + 2.2 && d < bd && (v.empty || v.seats > 1)) { b = v; bd = d; } } return b; };
const boarders = v => soldiers.filter(s => s.board === v).length, atHome = v => Math.hypot(v.pos.x - v.home[0], v.pos.z - v.home[1]) < 7;
const wanted = team => vehicles.some(v => v.team === team && !v.mine && v.empty && !v.dead && !v.riders.length && atHome(v) && !boarders(v));
function useVeh() {
  if (!me.alive) return; const v = me.veh;
  if (v) { if (v.fly) { me.pos.copy(v.pos); me.pos.y += 3; const q = v.dir ? v.dir.clone().multiplyScalar(14) : v.vel; me.vel.set(q.x, 4, q.z); me.chute = true; if (v.driver === me) { v.abandoned = true; for (const s of [...v.riders]) v.drop(s, true); } } else { const s = [1, -1].map(k => V(k * 3, 0, .5).applyMatrix4(v.g.matrixWorld)).find(p => !overlap(p.x, p.y + .5, p.z, .4, p.y + 1.7, () => true)) || spot(v.pos.x, v.pos.z, 4.5, 8); me.pos.copy(s); me.pos.y = height(s.x, s.z); me.vel.set(0, 0, 0); } me.veh = null; if (v.driver === me) v.driver = null; me.ground = false; P.pitch = clamp(P.pitch, -1, 1); P.swap = .4; sfx('metal', null, .35, { rate: .6 }); return; }
  const n = nearVeh(); if (!n) return; me.veh = n; if (n.empty) { n.driver = me; n.enter?.(); } fire = aim = trig = false; P.ads = 0; P.crouch = false; P.reload = 0; P.yaw = n.yaw; P.pitch = n.kind === 'jet' ? .15 : -.05; sfx('metal', null, .4, { rate: .5 });
}
const WRECK = new THREE.MeshStandardMaterial({ color: '#241c19', roughness: 1 });
const runK = p => FRONT ? smooth(1100, 2600, Math.hypot(p.x, p.z)) : 0;
class Vehicle {
  constructor(o) { Object.assign(this, o); this.pos = V(); this.g = new THREE.Group(); this.inv = new THREE.Matrix4(); this.sel = 0; this.riders = []; this.ghost = this.crew; this.air = this.kind === 'jet' || this.kind === 'heli'; scene.add(this.g); vehicles.push(this); }
  get empty() { return !this.driver && !this.manned; }
  take(s) { if (this.riders.length >= this.seats) return; s.veh = this; s.board = null; this.riders.push(s); if (this.riders.length === 1) this.crew = s; s.g.visible = false; s.vel.set(0, 0, 0); }
  drop(s, chute) { this.riders = this.riders.filter(q => q !== s); s.veh = null; s.g.visible = true; s.r.rotation.set(0, 0, 0); if (chute) { s.pos.copy(this.pos).add(V(rnd(-2, 2), 1.5, rnd(-2, 2))); s.vel.set(rnd(-4, 4), 3, rnd(-4, 4)); s.chute = true; s.ground = false; } else { const p = spot(this.pos.x, this.pos.z, 3.2, 6.5); s.pos.copy(p); } s.choose(); s.goal = null; if (!this.riders.length) { this.manned = false; this.crew = this.ghost; } else this.crew = this.riders[0]; }
  recruit(dt) { // bots standing at the base walk up and climb in; every vehicle gets a driver before anyone takes a second seat
    this.wait += dt; if ((this.rt = (this.rt || 0) - dt) < 0) { this.rt = .4; const n = this.riders.length + boarders(this); if (n < this.seats && (!n || !wanted(this.team))) { let b = null, bd = 48; for (const s of soldiers) if (s.alive && !s.me && !s.net && s.team === this.team && !s.veh && !s.board && !s.chute) { const d = s.pos.distanceTo(this.pos); if (d < bd) { bd = d; b = s; } } if (b) { b.board = this; b.boardT = 0; } } }
    if (!this.riders.length) this.wait = 0; else if (!this.driver && (this.riders.length >= this.seats || this.wait > 9 || (this.wait > 3 && !boarders(this)))) { this.manned = true; this.enter?.(); }
  }
  carry() { this.riders.forEach((s, i) => { s.pos.copy(this.pos); const q = this.places?.[i]; if (q) { s.g.visible = true; s.canopy.visible = false; s.g.position.set(q[0], q[1], q[2]).applyMatrix4(this.g.matrixWorld); s.g.rotation.y = this.yaw + q[3]; s.yaw = s.g.rotation.y; for (let k = 1; k < 5; k++) s.bones[k].rotation.x = 0; s.r.position.y = 0; } }); }
  ride() { me.pos.copy(this.pos); me.vel.set(0, 0, 0); me.yaw = P.yaw; P.ads = 0; if (this.empty) { this.driver = me; return; } if (this.kind === 'tank') return; this.rc = (this.rc || 0); if (fire && now > this.rc) { this.rc = now + .095; const d = V(0, 0, -1).applyEuler(camera.rotation), o = V(this.pos.x, this.pos.y + 1.3, this.pos.z).addScaledVector(d, 2.6); skip = [this]; const w = castWorld(camera.position, d, 260); skip = []; const q = camera.position.clone().addScaledVector(d, w ? w.t : 260).sub(o).normalize(); this.mg(o, q, 20, .012, me); sfx('mg', me.pos, .6, { ref: 16, echo: .15 }); } }
  paint(w) { this.g.traverse(m => { if (m.isMesh) { m.userData.mat ||= m.material; m.material = w ? WRECK : m.userData.mat; } }); }
  sync() { this.g.updateMatrixWorld(true); this.inv.copy(this.g.matrixWorld).invert(); }
  reset() { const h = this.home; this.pos.set(h[0], height(h[0], h[1]), h[1]); this.yaw = this.tur = h[2]; this.pt = 0; this.hp = this.max; this.dead = this.hidden = this.abandoned = false; this.driver = null; this.manned = false; this.riders = []; this.crew = this.ghost; this.wait = this.idle = 0; this.flag = null; this.g.visible = true; this.paint(false); this.sp = 0; this.sel = 0; this.warn = ''; for (const w of this.weapons) { w.cool = 1; if (w.max) w.n = w.max; } this.init(); this.sync(); }
  common(dt) { for (const w of this.weapons) { w.cool -= dt; if (w.max && w.n <= 0 && (w.rl = (w.rl ?? 6) - dt) <= 0) { w.n = w.max; w.rl = 6; } } if (!this.dead) { this.carry(); if (this.empty && !this.abandoned && !atHome(this) && me.veh !== this) { if ((this.idle += dt) > (this.mine ? 75 : 26) && this.pos.distanceTo(me.pos) > 32) this.reset(); } else this.idle = 0; if (this.driver && this.seats > 1) { if (atHome(this) && !this.fly) this.recruit(dt); else if (!this.air && this.riders.length && Math.abs(this.sp) < 1.5 && FLAGS.some(f => Math.hypot(f.x - this.pos.x, f.z - this.pos.z) < 24)) for (const s of [...this.riders]) this.drop(s); } return true; } this.gone += dt; if (Math.random() < dt * 9 && !this.hidden) puff(V(this.pos.x + rnd(-1, 1), this.pos.y + 1.6, this.pos.z + rnd(-1, 1)), V(.6, 2.2, .3), '#3d322c', 1.2, 3.2, .9, 0, .55); if (this.gone > 11 && !this.hidden) { this.hidden = true; this.g.visible = false; } if (this.gone > 26 && (!this.mine || Math.hypot(this.home[0] - me.pos.x, this.home[1] - me.pos.z) > 7)) this.reset(); return false; }
  mg(o, d, dmg, sc, by = this.driver || this.crew) { NET.by = by; NET.gun = 63; d = d.clone().add(V(rnd(-sc, sc), rnd(-sc, sc), rnd(-sc, sc))).normalize(); skip = [this]; const w = castWorld(o, d, 320); skip = []; let t = w ? w.t : 320, who = null; for (const s of soldiers) if (s.alive && !s.veh && s.team !== this.team) { const h = rayMan(o, d, s, t); if (h) { t = h.t; who = s; } } const e = o.clone().addScaledVector(d, t); tracer(o, e); NET.gun = undefined; puff(o, V(), '#ffc860', .7, .05); if (who) { impact(e, d.clone().negate(), 'flesh'); hurt(who, dmg, by, { jet: 'Авиапушка', heli: 'Вертолёт', apc: 'Броневик', car: 'Бронеавтомобиль', tank: 'Пулемёт танка' }[this.kind] || 'Пулемёт', false, this.pos); } else if (w) { impact(e, w.n, w.box.kind); if (w.box.barrel) hitBarrel(w.box.barrel, dmg, this.driver); if (w.box.veh && w.box.veh.team !== this.team) hurtVeh(w.box.veh, dmg * { tank: .08, apc: .2, car: .32, truck: .6, jet: .45, heli: .4 }[w.box.veh.kind], by); } }
  fall(dt) { const h = height(this.pos.x, this.pos.z) + 1.2; if (this.pos.y <= h || this.hidden || !this.fly) return; this.fallV = (this.fallV || 0) - 12 * dt; const v = this.dir ? this.dir.clone().multiplyScalar(this.speed * .6) : this.vel; this.pos.addScaledVector(v, dt); this.pos.y += this.fallV * dt; this.g.rotation.z += dt * (this.dir ? 3 : .6); this.g.rotation.y += dt * (this.dir ? 0 : 4); this.g.position.copy(this.pos); this.sync(); puff(this.pos, V(), '#332a26', 1.6, 1.6, 1, 0, .6); if (this.pos.y <= h) { this.pos.y = h; this.fallV = 0; explode(this.pos.clone(), null, 100, 7, 0, 'Обломки'); } }
}
const TANKM = { 1: '#d3e0e6', 2: '#ffc794' };
class Tank extends Vehicle {
  constructor(team, home, mine, o) {
    if (o) { super({ team, home, mine, crew: { team, name: 'Экипаж', kills: 0, score: 0 }, ...o }); o.build.call(this, team); this.reset(); return; }
    super({ team, home, mine, seats: 1, reach: 5.8, vmax: 9.5, kind: 'tank', name: 'Танк', max: 800, hint: '1 пушка, 2 пулемёт, F выйти', boxes: [{ x0: -1.75, x1: 1.75, y0: .15, y1: 1.6, z0: -3.7, z1: 3.9 }, { x0: -1.5, x1: 1.5, y0: 1.6, y1: 2.55, z0: -2.2, z1: 2.7 }], weapons: [{ name: 'пушка', big: 1 }, { name: 'пулемёт' }], crew: { team, name: 'Экипаж танка', kills: 0, score: 0 } });
    const T = this.T = new THREE.Group(), G = this.G = new THREE.Group(); this.g.add(T); T.position.set(0, 0, .3); T.add(G); G.position.set(0, 1.85, -2.1);
    for (const k in GEOM) { const m = /^(hull|turret|gun)_([abcd])$/.exec(k); if (!m) continue; const o = new THREE.Mesh(GEOM[k], detail(mirror(bump(new THREE.MeshStandardMaterial({ map: TEX['tank_' + m[2]], color: TANKM[team], roughness: .72, side: THREE.DoubleSide }), 2.4), .45, .15), 'metal', { m: 1.1, k: .9, c: .7, f: 34, own: true, dust: .5, mud: m[1] === 'hull' ? '1.05' : 0 })); o.castShadow = o.receiveShadow = true; if (m[1] === 'hull') this.g.add(o); else if (m[1] === 'turret') { o.position.z = -.3; T.add(o); } else { o.position.set(0, -1.85, 1.8); G.add(o); } }
    this.reset();
  }
  init() { this.goalT = 0; this.stuck = 0; this.v = V(); }
  muzzle() { return V(0, 0, -3.7).applyMatrix4(this.G.matrixWorld); }
  move(th, turn, dt) {
    this.sp = lerp(this.sp, th * (th > 0 ? this.vmax * (1 + 1.4 * (this.driver ? runK(this.pos) : 0)) : 5.5), 1 - Math.exp(-1.6 * dt)); const y0 = this.yaw; this.yaw += turn * dt * (this.wheels ? 1.25 * clamp(this.sp / 4, -1, 1) : .95); const f = V(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); let blocked = false;
    const bad = () => { for (const [a, b] of [[0, -2.6], [0, 0], [0, 2.6]]) { const x = this.pos.x + f.x * -b + 0 * a, z = this.pos.z + f.z * -b, h = height(x, z); if (Math.max(Math.abs(x), Math.abs(z)) > (this.driver ? WORLD : HALF) - 1 || overlap(x, h + .75, z, 1.45, h + 2.2, b => { if (b.barrel) { hitBarrel(b.barrel, 99, this.driver); return false; } if (b.soft) { breakBox(b, this.pos, 6); if (NET.on) { const c = V((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2); NET.host ? NET.brk.push(eP(c) + enc(6.4, 1)) : ev('b', near2(c)); } sfx('collapse', this.pos, .35, { rate: 2, ref: 12 }); return false; } return true; })) return true; for (const v of vehicles) if (v !== this && !v.hidden && !v.fly && Math.hypot(v.pos.x - x, v.pos.z - z) < 3.4) return true; } return false; };
    const was = bad(); if (was) { this.yaw = y0; f.set(-Math.sin(y0), 0, -Math.cos(y0)); }
    for (const a of ['x', 'z']) { const o = this.pos[a], c0 = bad(); this.pos[a] += f[a] * this.sp * dt; if (bad() && !c0) { this.pos[a] = o; blocked = true; } } if (blocked) this.sp *= Math.exp(-5 * dt); this.blocked = blocked;
    const px = this.pos.x, pz = this.pos.z, hf = height(px + f.x * 2.5, pz + f.z * 2.5), hb = height(px - f.x * 2.5, pz - f.z * 2.5), hr = height(px - f.z * 1.4, pz + f.x * 1.4), hl = height(px + f.z * 1.4, pz - f.x * 1.4); this.pos.y = (hf + hb + hr + hl) / 4; this.g.position.copy(this.pos); this.g.rotation.set(Math.atan2(hf - hb, 5), this.yaw, Math.atan2(hr - hl, 2.8), 'YXZ');
    if (this.rims) { this.st = lerp(this.st || 0, clamp(turn, -1, 1) * .5, 1 - Math.exp(-7 * dt)); for (const w of this.rims) { w.r.rotation.x -= this.sp * dt / .5; if (w.front) w.p.rotation.y = this.st; } }
    if (Math.abs(this.sp) > 2) { if (Math.random() < dt * 14) puff(V(px - f.x * 3.5 + rnd(-1.5, 1.5), this.pos.y + .3, pz - f.z * 3.5 + rnd(-1.5, 1.5)), V(rnd(-.5, .5), .8, rnd(-.5, .5)), '#b3946f', .9, 1.3, 1.2, 0, .4); for (const s of soldiers) if (s.alive && !s.veh && s.team !== this.team) { const q = tmp.copy(s.pos).applyMatrix4(this.inv); if (Math.abs(q.x) < 2.2 && Math.abs(q.z) < 4.4 && Math.abs(q.y) < 2) hurt(s, 200, this.driver || this.crew, this.name, false, this.pos); } }

  }
  aim(yaw, pitch, dt, rate = 1.7) { this.tur += clamp(wrap(yaw - this.tur), -rate * dt, rate * dt); this.pt = lerp(this.pt, clamp(pitch, -.14, .35), 1 - Math.exp(-7 * dt)); this.T.rotation.y = this.tur - this.yaw; this.G.rotation.x = this.pt - this.g.rotation.x * Math.cos(this.tur - this.yaw); this.sync(); }
  gun(d, by) { const o = this.muzzle(); launch(o, d.clone().multiplyScalar(130), by, 'cannon', this); for (let i = 0; i < 10; i++) puff(o, d.clone().multiplyScalar(rnd(2, 9)).add(V(rnd(-1.5, 1.5), rnd(1), rnd(-1.5, 1.5))), i < 4 ? '#ffb347' : '#b5a392', rnd(.6, 1.2), rnd(.15, 1.1), 1.5, 0, .7); flash.position.copy(o); flash.intensity = 180; at(o).d > 130 ? sfx('boomfar', o, 1.3, { ref: 70, open: true, rate: 1.1 }) : sfx('cannon', o, 1.25, { ref: 32, echo: .3 }); this.sp -= .8; this.shown = now; }
  drive(dt) {
    const th = (key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0) - P.jy, tr = (key.KeyA || key.ArrowLeft ? 1 : 0) - (key.KeyD || key.ArrowRight ? 1 : 0) - P.jx; this.move(clamp(th, -1, 1), clamp(tr, -1, 1), dt); P.pitch = clamp(P.pitch, -.55, .5); P.ads = clamp(P.ads + (aim ? dt : -dt) * 6, 0, 1);
    const cd = V(0, 0, -1).applyEuler(camera.rotation); skip = [this]; const w = castWorld(camera.position, cd, 300); skip = []; const tgt = camera.position.clone().addScaledVector(cd, Math.max(14, w ? w.t : 300)), m = V(0, 0, 0).applyMatrix4(this.G.matrixWorld), d = tgt.sub(m), L = Math.hypot(d.x, d.z); this.aim(Math.atan2(-d.x, -d.z), Math.atan2(d.y, L) + (this.sel ? 0 : L * .00012), dt); me.pos.copy(this.pos); me.vel.set(0, 0, 0); me.yaw = P.yaw;
    const W = this.weapons[this.sel]; if ((fire || trig) && W.cool <= 0) { const dir = V(0, 0, -1).transformDirection(this.G.matrixWorld); if (this.wheels) { if (this.auto) { W.cool = this.auto[0]; const o = this.muzzle(); this.mg(o, tgt.normalize(), this.auto[1], .006); sfx('auto', o, .95, { ref: 22, echo: .2 }); this.shown = now; } } else if (this.sel) { W.cool = .085; const o = V(.35, .1, -.9).applyMatrix4(this.G.matrixWorld); this.mg(o, tgt.normalize(), 24, .008); sfx('mg', o, .75, { ref: 18, echo: .12 }); } else { W.cool = 2.6; this.gun(dir, me); shake = Math.max(shake, .5); } } trig = false;
  }
  cam() { const r = 9.5, c = V(this.pos.x, this.pos.y + 3.3, this.pos.z), a = P.ads; if (a > .5 && this.kind !== 'truck') { camera.position.copy(V(-.45, .75, -.2).applyMatrix4(this.G.matrixWorld)); camera.fov = 26; } else { const b = V(0, .12, 1).normalize().applyEuler(new THREE.Euler(P.pitch * .75, P.yaw, 0, 'YXZ')); skip = [this]; const w = castWorld(c, b, r); skip = []; camera.position.copy(c).addScaledVector(b, w ? Math.max(3, w.t - .4) : r); camera.fov = 68; } camera.rotation.set(P.pitch + shake * rnd(-.02, .02), P.yaw + shake * rnd(-.02, .02), 0); }
  update(dt) {
    if (!this.common(dt) || this.driver) return; if (this.empty) { this.move(0, 0, dt); if (Math.abs(this.sp) < .05) this.snd = 9; this.aim(this.tur, 0, dt); if (!this.mine && atHome(this)) this.recruit(dt); return; }
    let th = 0, tr = 0; const f = this.flag; if (!f || (this.goalT -= dt) < 0) { this.flag = pick(FLAGS.filter(f => f.own !== this.team).concat(MID)); this.goalT = BIG ? rnd(70, 130) : rnd(25, 45); }
    if (f && this.wheels && (Math.hypot(f.x - this.pos.x, f.z - this.pos.z) < (this.kind === 'truck' ? 28 : 22) || (this.hp < this.max * .6 && !atHome(this))) && (this.kind === 'truck' || this.riders.length > 1)) { if (Math.abs(this.sp) < 1.5) { for (const s of [...this.riders]) if (this.kind === 'truck' || s !== this.crew) this.drop(s); if (this.empty) return; } }
    else if (f && Math.hypot(f.x - this.pos.x, f.z - this.pos.z) > 12) {
      let c = cell(this.pos.x, this.pos.z), i = c % NG, j = c / NG | 0, F = f.road; if (F[c] > 1e8) { let bd = 1e9; for (let a = -9; a <= 9; a++) for (let e = -9; e <= 9; e++) { const x = i + a, z = j + e; if (x > 0 && z > 0 && x < NG && z < NG && F[x + z * NG] < 1e8 && a * a + e * e < bd) { bd = a * a + e * e; c = x + z * NG; } } i = c % NG; j = c / NG | 0; } for (let n = 0; n < (BIG ? 4 : 6); n++) { let b = F[i + j * NG], g = null; for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) { const v = F[i + a + (j + e) * NG]; if (v < b) { b = v; g = [i + a, j + e]; } } if (!g) break; [i, j] = g; }
      this.hop = [N0 + (i + .5) * CS, N0 + (j + .5) * CS]; const e = wrap(Math.atan2(-(N0 + (i + .5) * CS - this.pos.x), -(N0 + (j + .5) * CS - this.pos.z)) - this.yaw); tr = clamp(e * 2.2, -1, 1); th = Math.abs(e) < .5 ? (BIG ? .95 : .62) : Math.abs(e) < 1 ? .25 : 0; if (this.back > 0) { this.back -= dt; th = -.6; tr = this.bt; } else if (this.blocked && (this.stuck += dt) > .8) { this.stuck = 0; this.back = 1.6; this.bt = rnd(-1, 1); }
    }
    if (BIG && th) for (const v of vehicles) if (v !== this && !v.hidden && !v.fly) { const X = v.pos.x - this.pos.x, Z = v.pos.z - this.pos.z, D = Math.hypot(X, Z); if (D < 9 && D > .1 && (X * -Math.sin(this.yaw) + Z * -Math.cos(this.yaw)) / D > .45) tr = clamp(tr + (X * Math.cos(this.yaw) - Z * Math.sin(this.yaw) > 0 ? .9 : -.9), -1, 1); }
    if (BIG && (this.jam = (this.jam ?? 5) - dt) < 0) { this.jam = 5; if (f && this.jx !== undefined && Math.hypot(this.pos.x - this.jx, this.pos.z - this.jz) < 1.5 && Math.hypot(f.x - this.pos.x, f.z - this.pos.z) > 26 && this.pos.distanceTo(me.pos) > 30 && this.hop) { const [X, Z] = this.hop; if (vehicles.every(v => v === this || v.fly || Math.hypot(v.pos.x - X, v.pos.z - Z) > 4.5)) { this.pos.x = X; this.pos.z = Z; } else for (const o of [6, -6, 10, -10]) { const x = this.pos.x + o, z = this.pos.z + (o > 7 ? 5 : 0); if (wide[cell(x, z)] && vehicles.every(v => v === this || Math.hypot(v.pos.x - x, v.pos.z - z) > 5)) { this.pos.x = x; this.pos.z = z; break; } } } this.jx = this.pos.x; this.jz = this.pos.z; }
    this.move(th, tr, dt); this.look = (this.look || 0) - dt; const o = V(this.pos.x, this.pos.y + 2.7, this.pos.z);
    if (this.look < 0) { this.look = .5; let bd = 95; this.tgt = null; const see = (p, d, x, ...ig) => { if (d < bd && clear(o, p, this, ...ig)) { bd = d; this.tgt = x; } }; for (const v of vehicles) if (v.team !== this.team && !v.dead && !v.hidden && !v.fly && !v.empty) see(V(v.pos.x, v.pos.y + 1.7, v.pos.z), v.pos.distanceTo(this.pos) * .5, v, v); for (const s of soldiers) if (s.alive && !s.veh && s.team !== this.team) see(V(s.pos.x, s.pos.y + 1.2, s.pos.z), s.pos.distanceTo(this.pos) * (s === this.angry ? .5 : 1), s); }
    const t = this.tgt; if (t && (t.alive || t.hp > 0)) { const d = V(t.pos.x, t.pos.y + (t.kind ? 1.3 : .7), t.pos.z).sub(V(this.pos.x, this.pos.y + 1.9, this.pos.z)), y = Math.atan2(-d.x, -d.z), L = Math.hypot(d.x, d.z); this.aim(y, Math.atan2(d.y, L), dt, .9); const on = Math.abs(wrap(y - this.tur)) < .05, [A, M2] = this.weapons; if (this.kind === 'truck') { } else if (this.auto) { if (on && A.cool <= 0) { A.cool = Math.random() < .14 ? 1.5 : .16; const o = this.muzzle(); this.mg(o, d.normalize(), t.me ? this.auto[2] : this.auto[2] * 1.6, .028); sfx('auto', o, .95, { ref: 22, echo: .2 }); this.shown = now; } } else if (on && L > 9 && A.cool <= 0) { A.cool = rnd(4.5, 7); const q = t.me || t === me.veh ? 1.7 : 1.1; d.add(V(rnd(-q, q), rnd(-.3, 1), rnd(-q, q))); this.gun(d.normalize(), this.crew); } else if (on && !t.kind && L < 60 && M2.cool <= 0) { M2.cool = Math.random() < .15 ? 1.6 : .13; const p = V(.35, .1, -.9).applyMatrix4(this.G.matrixWorld); this.mg(p, d.normalize(), 9, .035); sfx('mg', p, .75, { ref: 18, echo: .12 }); } } else this.aim(this.yaw, 0, dt, .6);
  }
}
function jetGeo(team) {
  const b = new Batch(), A = team === 1 ? '#8fa3ae' : '#c09a72', D = team === 1 ? '#5f7480' : '#8c6446', K = '#2c2a2c', pts = [[0, 0], [.09, .25], [.24, 1], [.42, 2.2], [.56, 3.6], [.66, 5.5], [.68, 8], [.62, 10], [.5, 11.2], [.42, 11.6]].map(p => new THREE.Vector2(p[0], p[1]));
  b.geom(new THREE.LatheGeometry(pts, 18), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0, -6), A); b.cyl(0, 0, 5.5, .4, .3, .5, K, Math.PI / 2, 0, 0, 16); b.ball(0, .52, -2.4, .5, '#22313c', .82, .85, 2.3); b.box(0, -.62, -.6, .8, .55, 3.4, D).box(0, -.62, -2.32, .66, .42, .08, K).box(0, .55, 1.2, .34, .4, 5, A);
  const plate = (p, t, m, c) => { const s = new THREE.Shape(p.map(q => new THREE.Vector2(...q))); b.geom(new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }), m, c); }, flat = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  for (const k of [-1, 1]) { const mir = p => (k < 0 ? p.map(q => [-q[0], q[1]]).reverse() : p); plate(mir([[.5, -1.6], [4.3, 1.5], [4.3, 2.4], [.5, 2.9]]), .1, flat.clone().setPosition(0, .05, 0), A); plate(mir([[.35, 3.6], [2.3, 4.9], [2.3, 5.5], [.35, 5.5]]), .08, flat.clone().setPosition(0, .04, 0), D); plate(mir([[.4, -3.4], [.9, -1.4], [.5, -1.2]]), .06, flat.clone().setPosition(0, .1, 0), A); b.cyl(k * 4.35, 0, 1.7, .07, .07, 2.2, '#e8e2d8', Math.PI / 2).cyl(k * 2.6, -.32, 1.1, .11, .11, 2, '#d8d2c6', Math.PI / 2).ball(k * 2.6, -.32, .1, .11, '#c8402c').box(k * 2.6, -.13, 1.2, .06, .26, .8, D); b.box(k * 3.1, .07, 1.5, .8, .03, .8, team === 1 ? '#2f9be0' : '#d83a22'); }
  plate([[0, 0], [1.9, 2.1], [2.7, 2.1], [2.5, 0]], .1, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(.05, .5, 3), D); return b.build();
}
const JETG = { 1: jetGeo(1), 2: jetGeo(2) }, gearG = new Batch().cyl(0, -.95, -2.6, .05, .05, .8, '#ccc').cyl(0, -1.3, -2.6, .24, .24, .16, '#222', 0, 0, Math.PI / 2).cyl(.8, -.9, 1, .05, .05, .9, '#ccc').cyl(.8, -1.25, 1, .3, .3, .2, '#222', 0, 0, Math.PI / 2).cyl(-.8, -.9, 1, .05, .05, .9, '#ccc').cyl(-.8, -1.25, 1, .3, .3, .2, '#222', 0, 0, Math.PI / 2).build();
class Jet extends Vehicle {
  constructor(team, home, mine) {
    super({ team, home, mine, seats: 1, reach: 6.5, kind: 'jet', name: 'Самолёт', max: 220, hint: 'ЛКМ пушка, ПКМ ракеты, W/S скорость, F прыжок', boxes: [{ x0: -.7, x1: .7, y0: -.9, y1: 1, z0: -6, z1: 5.8 }, { x0: -4.3, x1: 4.3, y0: -.2, y1: .3, z0: -.8, z1: 3 }, { x0: -.2, x1: .2, y0: .5, y1: 3.2, z0: 3, z1: 5.8 }], weapons: [{ name: 'пушка' }, { name: 'ракеты', big: 1, max: 8, n: 8 }], crew: { team, name: team === 1 ? 'Пилот Стриж' : 'Пилот Коршун', kills: 0, score: 0 } });
    const m = new THREE.Mesh(JETG[team], detail(mirror(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, side: THREE.DoubleSide }), .6, .25), 'metal', { m: 1.6, k: .6, c: .5, f: 40, own: true, dust: .2 })); m.castShadow = true; this.gear = new THREE.Mesh(gearG, M.plain); this.burn = new THREE.Mesh(new THREE.ConeGeometry(.24, 1.6, 12).rotateX(Math.PI / 2).translate(0, 0, 7), new THREE.MeshBasicMaterial({ color: '#ff8a3a', transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); this.g.add(m, this.gear, this.burn); this.dir = V(0, 0, -1); this.reset();
  }
  init() { this.fly = false; this.roll = 0; this.ph = 0; this.speed = 0; this.gear.visible = true; this.burn.visible = false; this.pos.y += 1.55; this.wp = null; this.g.position.copy(this.pos); this.g.rotation.set(0, this.yaw, 0, 'YXZ');this.tk = 0; }
  enter() { this.fly = true; this.burn.visible = true; this.tk = 3.3; this.speed = 5; this.weapons[1].n = 8; this.warn = ''; this.att = true; this.wp = null; }
  takeoff(dt) { this.tk -= dt; this.speed += 17 * dt; this.ph = .42 * smooth(2.4, 1.1, this.tk); if (this.tk < 1.8) this.gear.visible = false; this.dir.set(-Math.sin(this.yaw) * Math.cos(this.ph), Math.sin(this.ph), -Math.cos(this.yaw) * Math.cos(this.ph)); this.pos.addScaledVector(this.dir, this.speed * dt); this.g.position.copy(this.pos); this.g.rotation.set(this.ph, this.yaw, 0, 'YXZ'); this.burn.scale.z = rnd(1.4, 2); this.sync(); }
  steer(y, p, dt, rate = 1.25) {
    const e = wrap(y - this.yaw), a = clamp(e * 2.4, -rate, rate); this.yaw += a * dt; this.ph += clamp((p - this.ph) * 2.6, -rate, rate) * dt; this.roll = lerp(this.roll, clamp(a * 1.05, -1.25, 1.25), 1 - Math.exp(-4 * dt)); this.dir.set(-Math.sin(this.yaw) * Math.cos(this.ph), Math.sin(this.ph), -Math.cos(this.yaw) * Math.cos(this.ph)); this.pos.addScaledVector(this.dir, this.speed * dt);
    this.g.position.copy(this.pos); this.g.rotation.set(this.ph, this.yaw, this.roll, 'YXZ'); this.burn.scale.z = rnd(.8, 1.2); this.sync(); if (this.hp < 90 && Math.random() < dt * 20) puff(this.pos, V(), '#4a403a', 1.2, 2, .8, 0, .5);
    const h = height(this.pos.x, this.pos.z); if (this.pos.y < h + 1 || (this.pos.y < 14 && overlap(this.pos.x, this.pos.y - .5, this.pos.z, 1, this.pos.y + .8, () => true))) { hurtVeh(this, 9999, this.angry && this.hp < 120 ? this.angry : null); if (!this.dead) this.hp = 0; }
  }
  rocket(d, by) { const W = this.weapons[1]; W.n--; W.rl = 6; W.cool = .28; const k = W.n & 1 ? 2.6 : -2.6; launch(V(k, -.4, -1).applyMatrix4(this.g.matrixWorld), d.clone().multiplyScalar(130 + this.speed), by, 'rocket', this); sfx('rocket', this.pos, 1.1, { ref: 24, echo: .15 }); }
  drive(dt) {
    if (this.tk > 0) { this.takeoff(dt); me.pos.copy(this.pos); me.vel.set(0, 0, 0); trig = false; return; }
    if (key.KeyW || key.ArrowUp || P.jy < -.4) this.speed = Math.min(78 + 202 * runK(this.pos), this.speed + (24 + 40 * runK(this.pos)) * dt); else if (key.KeyS || key.ArrowDown || P.jy > .4) this.speed = Math.max(32, this.speed - 24 * dt); else this.speed = lerp(this.speed, 52 + 98 * runK(this.pos), dt * .5); { const mx = 78 + 202 * runK(this.pos); if (this.speed > mx) this.speed = Math.max(mx, this.speed - 95 * dt); }
    P.pitch = clamp(P.pitch, -1.1, 1.1); let y = P.yaw, p = P.pitch; const R = Math.hypot(this.pos.x, this.pos.z), out = R > (FRONT ? 59400 : SNOW ? 4900 : BIG ? 700 : 300); this.warn = out ? 'Вернитесь в зону боя' : this.pos.y - height(this.pos.x, this.pos.z) < 14 && this.ph < 0 ? 'Набирайте высоту' : ''; if (out) { y = Math.atan2(this.pos.x, this.pos.z); P.yaw += clamp(wrap(y - P.yaw), -1.4 * dt, 1.4 * dt); } if (this.pos.y > (FRONT ? 330 : 150)) p = Math.min(p, -.05);
    this.steer(y, p, dt); if (this.dead) return; me.pos.copy(this.pos); me.vel.set(0, 0, 0); const [A, W] = this.weapons, d = V(0, 0, -1).applyEuler(camera.rotation), o = V(.5, -.2, -4).applyMatrix4(this.g.matrixWorld), tgt = camera.position.clone().addScaledVector(d, 170).sub(o).normalize(), nose = this.dir.dot(tgt) > .9 ? tgt : this.dir; if (fire && A.cool <= 0) { A.cool = .06; this.mg(o, nose, 34, .006); sfx('mg', o, .7, { ref: 26, rate: 1.15 }); this.shown = now; } if ((aim || this.alt) && W.cool <= 0 && W.n > 0) this.rocket(nose, me); this.alt = false; this.sel = aim ? 1 : 0;
  }
  cam(dt) { const e = new THREE.Euler(P.pitch, P.yaw, 0, 'YXZ'), b = V(0, 3.2, 15).applyEuler(e); camera.position.copy(this.pos).add(b); const h = height(camera.position.x, camera.position.z) + 1; if (camera.position.y < h) camera.position.y = h; camera.rotation.set(P.pitch + shake * rnd(-.02, .02), P.yaw, this.roll * .12); camera.fov = Math.min(78, 66 + (this.speed - 50) * .25); }
  update(dt) {
    if (!this.common(dt)) return this.fall(dt);
    if (this.driver) return; if (this.abandoned) { this.tk = 0; this.ph -= dt * .3; this.steer(this.yaw, -.9, dt); return; } if (this.empty) { this.sync(); if (!this.mine) this.recruit(dt); return; } if (this.tk > 0) return this.takeoff(dt);
    this.speed = 46; const foe = vehicles.filter(v => v.team !== this.team && !v.dead && !v.hidden && !v.empty); if (!this.wp || this.pos.distanceTo(this.wp) < 30 || (this.wt -= dt) < 0) { this.wt = 14; this.hunt = null; if (this.att) { this.att = false; const a = rnd(6.283); this.wp = V(Math.cos(a) * (BIG ? 380 : 210), rnd(50, 90), Math.sin(a) * (BIG ? 380 : 210)); } else { this.att = true; const men = soldiers.filter(s => s.alive && !s.veh && s.team !== this.team); this.hunt = foe.length && Math.random() < .6 ? pick(foe) : pick(men); this.wp = V(0, 60, 0); } }
    const t = this.hunt; if (t && (t.kind ? !t.dead : t.alive)) this.wp.set(t.pos.x, t.pos.y + (t.fly ? 0 : 1), t.pos.z); const d = this.wp.clone().sub(this.pos), L = d.length(); if (t && !t.fly && (L < 55 || this.pos.y < 20)) { this.wt = 0; } d.divideScalar(L); let p = Math.asin(clamp(d.y, -1, 1)); const alt = this.pos.y - Math.max(0, height(this.pos.x, this.pos.z)); if (alt < 24) p = .5; this.steer(Math.atan2(-d.x, -d.z), clamp(p, -.6, .6), dt, 1.05); if (this.dead) return;
    if (t && L < 190 && L > 45 && this.dir.dot(d) > .985) { const [A, W] = this.weapons, me2 = t.me || t === me.veh, o = V(.5, -.2, -4).applyMatrix4(this.g.matrixWorld); if (A.cool <= 0) { A.cool = .1; this.mg(o, d, me2 ? 9 : 16, .022); sfx('mg', o, .7, { ref: 26, rate: 1.15 }); this.shown = now; } if (!t.fly && W.cool <= 0 && W.n > 0 && Math.random() < dt * 2) { this.rocket(d.clone().add(V(rnd(-.03, .03), rnd(-.02, .02), rnd(-.03, .03))).normalize(), this.crew); W.cool = 1.2; } }
  }
}
/* ---------- armoured car, lorry, helicopter ---------- */
const PAINT = { 1: ['#6f7f6a', '#4e5b4c', '#2f9be0'], 2: ['#b08a5e', '#7f6040', '#d83a22'] }, carMat = detail(mirror(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide }), .45, .12), 'metal', { m: 1.1, k: .8, c: .6, f: 32, own: true, dust: .5, mud: '.95' });
const side = (b, pts, w, x, y, z, c) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: w, bevelEnabled: false }); b.geom(g, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x - w / 2, y, z), c); }; // profile: forward, up
const wheel = (b, x, y, z, R = .55, w = .36) => b.cyl(x, y, z, R, R, w, '#211d1b', 0, 0, Math.PI / 2, 18).cyl(x, y, z, R * .55, R * .55, w + .03, '#6b6862', 0, 0, Math.PI / 2, 10).cyl(x, y, z, R * .2, R * .2, w + .1, '#3a3836', 0, 0, Math.PI / 2, 8);
function solidMesh(b, par) { const m = new THREE.Mesh(b.build(), carMat); m.castShadow = m.receiveShadow = true; par.add(m); return m; }
function turretRig(v, y, z, gy, gz) { v.T = new THREE.Group(); v.G = new THREE.Group(); v.g.add(v.T); v.T.position.set(0, 0, z); v.T.add(v.G); v.G.position.set(0, gy, gz); }
const APC = { kind: 'apc', name: 'Броневик', auto: [.13, 32, 9], max: 430, seats: 3, reach: 5.2, vmax: 13, wheels: true, hint: 'ЛКМ автопушка, ПКМ прицел, F выйти', weapons: [{ name: 'автопушка' }], boxes: [{ x0: -1.4, x1: 1.4, y0: .4, y1: 2.05, z0: -3.4, z1: 3.3 }, { x0: -.8, x1: .8, y0: 2.05, y1: 2.8, z0: -1.1, z1: 1 }], build(t) {
  const [A, D, C] = PAINT[t], b = new Batch(); side(b, [[-3.2, .75], [-3.3, 1.7], [-3, 2.05], [1.3, 2.05], [2.3, 1.62], [3.35, 1.3], [3.35, 1], [2.7, .55], [-2.8, .55]], 2.2, 0, 0, 0, A); side(b, [[-3.1, .95], [-3.1, 1.6], [2.1, 1.6], [3, 1.25], [3, .95]], 2.75, 0, 0, 0, D);
  for (const x of [-1.18, 1.18]) for (const z of [-2.3, -.85, .85, 2.3]) wheel(b, x, .56, z, .56, .4);
  for (const x of [-1, 1]) { b.box(x * 1.39, 1.35, 1.2, .03, .22, 1.1, C).box(x * .85, 1.35, -3.3, .24, .14, .08, '#f4e3b0').box(x * .55, 1.84, -1.95, .62, .28, .05, '#1d2830', -.4).cyl(x * .95, 2.2, 2.6, .012, .012, 1.9, '#222'); b.box(x * 1.42, 1.25, -1.1, .1, .4, .8, D); } b.box(0, 1.35, 3.31, 1.4, 1.1, .06, D).box(0, 2.1, 2, 1.1, .12, 1.2, D).box(.6, 2.2, 1.9, .5, .25, .7, '#8a7a55'); solidMesh(b, this.g);
  turretRig(this, 0, -.1, 2.42, -.75); const q = new Batch(); side(q, [[-.95, 2.05], [-.8, 2.7], [.45, 2.72], [.95, 2.35], [.95, 2.05]], 1.35, 0, 0, 0, A); q.cyl(.3, 2.76, .25, .26, .28, .1, D).box(-.4, 2.85, -.2, .22, .26, .3, D).box(-.4, 2.87, -.36, .16, .16, .02, '#1d2830'); solidMesh(q, this.T); const g = new Batch().cyl(0, 0, -.95, .045, .055, 2, '#33312f', Math.PI / 2).cyl(0, 0, -1.95, .075, .075, .22, '#26241f', Math.PI / 2).box(0, 0, -.05, .32, .3, .4, D); solidMesh(g, this.G); this.nose = -2.1; } };
const CARM = Object.fromEntries([[1, '#c3d0bb'], [2, '#ffd2a0']].map(([t, color]) => [t, detail(mirror(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58, color }), .45, .12), 'metal', { m: 1.1, k: .8, c: .6, f: 32, own: true, dust: .5, mud: '.95' })]));
const CAR = { kind: 'car', name: 'Бронеавтомобиль', auto: [.095, 26, 7], max: 320, seats: 3, reach: 4.8, vmax: 19, wheels: true, hint: 'ЛКМ пулемёт, ПКМ прицел, F выйти', weapons: [{ name: 'пулемёт 12,7' }], boxes: [{ x0: -1.12, x1: 1.12, y0: .4, y1: 1.45, z0: -2.65, z1: 2.5 }, { x0: -.95, x1: .95, y0: 1.45, y1: 2.65, z0: -.8, z1: 1.3 }], build(t) {
  const add = (k, par, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(GEOM[k], CARM[t]); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; par.add(m); return m; }; add('car_body', this.g); turretRig(this, 0, .42, 2.36, -.17); add('car_tur', this.T); add('car_gun', this.G); this.nose = -1.5;
  this.rims = []; for (const x of [-.93, .93]) for (const z of [-1.6, 1.56]) { const p = new THREE.Group(); p.position.set(x, .5, z); this.g.add(p); this.rims.push({ p, r: add('car_wheel', p), front: z < 0 }); }
  const c = new THREE.MeshStandardMaterial({ color: PAINT[t][2], roughness: .8 }); for (const x of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.012, .13, .74), c); m.position.set(x * 1.068, .72, .52); this.g.add(m); } } };
const TRUCK = { kind: 'truck', name: 'Грузовик', max: 240, seats: 5, reach: 5.2, vmax: 16, wheels: true, hint: 'Довезите бойцов до точки, F выйти', weapons: [{ name: 'без оружия' }], places: [null, [-.72, 1.32, .3, -1.57], [.72, 1.32, .9, 1.57], [-.72, 1.32, 1.7, -1.57], [.72, 1.32, 2.4, 1.57]], boxes: [{ x0: -1.2, x1: 1.2, y0: .45, y1: 1.9, z0: -3.5, z1: 3.3 }, { x0: -1.1, x1: 1.1, y0: 1.9, y1: 2.6, z0: -2.6, z1: -.9 }], build(t) {
  const [A, D, C] = PAINT[t], b = new Batch(), W = '#8d7048'; b.box(0, .8, .1, 1, .22, 6.5, '#2f2b28'); side(b, [[.95, .9], [.95, 2.55], [2.05, 2.55], [2.5, 1.75], [3.4, 1.62], [3.5, .85]], 2.05, 0, 0, 0, A); b.box(0, 2.12, -2.32, 1.75, .56, .05, '#22313a', -.49).box(0, 1.2, -3.5, 1.3, .6, .08, D).box(0, .78, -3.55, 2.3, .22, .22, '#2f2b28');
  for (const x of [-1, 1]) { b.box(x * 1.04, 2.12, -1.6, .03, .5, .75, '#22313a').box(x * 1.04, 1.45, -1.6, .03, .3, .9, C).box(x * .82, 1.2, -3.55, .26, .26, .08, '#f4e3b0').box(x * 1.2, 1.2, -2.6, .3, .12, 1.2, D).box(x * 1.2, 2, -2.35, .06, .35, .22, '#222'); wheel(b, x * 1, .55, -2.55); wheel(b, x * 1, .55, 1.1); wheel(b, x * 1, .55, 2.3); for (let i = 0; i < 3; i++) b.box(x * 1.16, 1.55 + i * .25, 1.2, .06, .17, 4, W); for (let i = 0; i < 4; i++) b.box(x * 1.19, 1.7, -.65 + i * 1.25, .08, .85, .09, D); b.box(x * .85, 1.62, 1.3, .45, .06, 3.7, W); }
  b.box(0, 1.25, 1.2, 2.35, .12, 4.1, W).box(0, 1.8, -.8, 2.3, .95, .07, W).box(0, 1.6, 3.22, 2.3, .55, .07, W); solidMesh(b, this.g); turretRig(this, 0, 0, 2, 0); this.nose = 0; } };
Tank.prototype.muzzle = function () { return V(0, 0, this.nose ?? -3.7).applyMatrix4(this.G.matrixWorld); };
const HELIM = Object.fromEntries([1, 2].map(t => [t, Object.fromEntries(['heli_body', 'heli_in1', 'heli_in2'].map(k => [k, detail(mirror(bump(new THREE.MeshStandardMaterial({ map: TEX[k], color: t === 1 ? new THREE.Color(1.7, 1.8, 1.75) : new THREE.Color(3, 2.1, 1.15), roughness: .5, side: THREE.DoubleSide }), 1.8), .5, .15), 'metal', { m: 1.3, k: .7, c: .5, f: 36, own: true, dust: .3 })]))])); // data from m/heli.json
class Heli extends Vehicle {
  constructor(team, home, mine) {
    super({ team, home, mine, kind: 'heli', name: 'Вертолёт', max: 300, seats: 4, reach: 6, hint: 'W/S/A/D полёт, Пробел вверх, C вниз, ПКМ ракеты, F выйти', boxes: [{ x0: -1.35, x1: 1.35, y0: -1.1, y1: 1.35, z0: -4.8, z1: 3.6 }, { x0: -.45, x1: .45, y0: 0, y1: 2.3, z0: 3.6, z1: 10.2 }], weapons: [{ name: 'пулемёт' }, { name: 'ракеты', big: 1, max: 12, n: 12 }], crew: { team, name: 'Пилот', kills: 0, score: 0 } });
    const L = HELIM[team], part = (k, m, sh = true) => { const o = new THREE.Mesh(GEOM[k], L[m || k]); o.castShadow = sh; o.receiveShadow = sh; this.g.add(o); return o; }; part('heli_body'); part('heli_in1', null, false); part('heli_in2', null, false); this.rot = part('heli_rotor', 'heli_body'); this.rot.position.set(0, 2.055, 0); this.tail = part('heli_tail', 'heli_body'); this.tail.position.set(-.257, 2.079, 8.982);
    const flagM = new THREE.MeshStandardMaterial({ color: team === 1 ? '#2f9be0' : '#d83a22', roughness: .8 }); for (const x of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.03, .34, .62), flagM); o.position.set(x * .62, .55, 5.1); this.g.add(o); }
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(7.05, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2a2622', transparent: true, opacity: .13, side: THREE.DoubleSide, depthWrite: false })); this.disc.position.y = 2.06; this.g.add(this.disc); this.vel = V(); this.reset();
  }
  init() { this.fly = false; this.vel.set(0, 0, 0); this.spin = 0; this.roll = this.ph = 0; this.fallV = 0; this.hunt = null; this.pos.y += 1.4; this.g.position.copy(this.pos); this.g.rotation.set(0, this.yaw, 0, 'YXZ'); }
  enter() { this.warn = ''; this.off = rnd(6.283); this.ht = 0; }
  fly1(vx, vy, vz, yaw, dt) { // steer towards a wanted world velocity
    const on = !this.empty; this.spin = clamp(this.spin + (on ? dt : -dt) * .5, 0, 1); this.rot.rotation.y += dt * 38 * this.spin; this.tail.rotation.x += dt * 50 * this.spin; this.disc.visible = this.spin > .6; const alt0 = this.pos.y - height(this.pos.x, this.pos.z) - 1.4; if (this.spin < .75) { vx = vz = 0; vy = Math.min(0, vy); } if (alt0 < .6 && vy <= 0) vx = vz = 0;
    const R = Math.hypot(this.pos.x, this.pos.z); if (R > (FRONT ? 59300 : SNOW ? 4800 : BIG ? 560 : 150)) { const k = (R - (FRONT ? 59300 : SNOW ? 4800 : BIG ? 560 : 150)) * .4; vx -= this.pos.x / R * k * 3; vz -= this.pos.z / R * k * 3; } if (this.pos.y > 85) vy = Math.min(vy, -2);
    const a = 1 - Math.exp(-1.7 * dt); this.vel.x = lerp(this.vel.x, vx, a); this.vel.z = lerp(this.vel.z, vz, a); this.vel.y = lerp(this.vel.y, vy, 1 - Math.exp(-2.6 * dt)); const old = this.pos.clone(); this.pos.addScaledVector(this.vel, dt); this.yaw += alt0 > .3 ? clamp(wrap(yaw - this.yaw), -1.9 * dt, 1.9 * dt) : 0;
    const c = Math.cos(this.yaw), n = Math.sin(this.yaw), fw = -this.vel.x * n - this.vel.z * c, rt = this.vel.x * c - this.vel.z * n; this.ph = lerp(this.ph, -clamp(fw * .014 + (-(vx * n + vz * c) - fw) * .012, -.4, .4), 1 - Math.exp(-4 * dt)); this.roll = lerp(this.roll, -clamp(rt * .02, -.45, .45), 1 - Math.exp(-4 * dt));
    if (this.pos.y > 3 && this.pos.y < (FRONT ? 90 : 14) && overlap(this.pos.x, this.pos.y - 1.1, this.pos.z, 1.7, this.pos.y + 1.5, () => true)) { const v = this.vel.length(); this.pos.copy(old); this.vel.multiplyScalar(-.4); if (v > 8) { sfx('metal', this.pos, 1, { ref: 16, rate: .5 }); hurtVeh(this, v * 7, this.angry && this.hp < 100 ? this.angry : null); if (this.dead) return; } }
    const h = height(this.pos.x, this.pos.z) + 1.4; if (this.pos.y <= h) { if (this.vel.y < -11) return hurtVeh(this, 9999, null); this.pos.y = h; this.vel.set(this.vel.x * .8, Math.max(0, this.vel.y), this.vel.z * .8); this.ph *= .8; this.roll *= .8; } this.fly = this.pos.y > h + 2.2;
    this.g.position.copy(this.pos); this.g.rotation.set(this.ph, this.yaw, this.roll, 'YXZ'); this.sync(); if (this.spin > .6 && this.pos.y < h + 9 && Math.random() < dt * 22) { const q = rnd(6.283); puff(V(this.pos.x + Math.cos(q) * 5.5, h - 1.1, this.pos.z + Math.sin(q) * 5.5), V(Math.cos(q) * 6, .5, Math.sin(q) * 6), '#c4a67e', 1.1, 1.3, 1.6, 0, .35); } if (this.hp < 100 && Math.random() < dt * 18) puff(this.pos, V(0, 1, 0), '#3d342f', 1, 2, 1, 0, .5);
  }
  rocket(d, by) { const W = this.weapons[1]; W.n--; W.rl = 7; W.cool = .22; launch(V(W.n & 1 ? 1.7 : -1.7, -.3, -1.6).applyMatrix4(this.g.matrixWorld), d.clone().multiplyScalar(115), by, 'rocket', this); sfx('rocket', this.pos, 1.1, { ref: 24, echo: .15 }); this.shown = now; }
  drive(dt) {
    const f = clamp((key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0) - P.jy, -1, 1), q = clamp((key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0) + P.jx, -1, 1), alt = this.pos.y - height(this.pos.x, this.pos.z) - 1.4; let up = (key.Space ? 1 : 0) - (key.KeyC ? 1 : 0); if (isTouch && !up) up = alt < 7 && f > .3 ? .8 : alt > 5 ? clamp(P.pitch * 2.2, -1, 1) * Math.abs(f) : 0;
    P.pitch = clamp(P.pitch, -1.1, .8); const c = Math.cos(P.yaw), n = Math.sin(P.yaw), F = f * (f > 0 ? 27 * (1 + 2 * runK(this.pos)) : 14), S = q * 16; this.warn = this.spin < .75 ? 'Винт раскручивается' : alt < 1 ? (isTouch ? 'Вперёд: взлёт' : 'Пробел: взлёт') : ''; this.fly1(S * c - F * n, up * 10, -S * n - F * c, P.yaw, dt); if (this.dead) return; me.pos.copy(this.pos); me.vel.set(0, 0, 0); me.yaw = P.yaw;
    const d = V(0, 0, -1).applyEuler(camera.rotation), o = V(0, -.8, -5).applyMatrix4(this.g.matrixWorld); skip = [this]; const w = castWorld(camera.position, d, 260); skip = []; const t = camera.position.clone().addScaledVector(d, Math.max(20, w ? w.t : 260)).sub(o).normalize(), [A, W] = this.weapons; if (fire && A.cool <= 0 && this.spin > .5) { A.cool = .065; this.mg(o, t, 22, .009); sfx('mg', o, .7, { ref: 24, rate: 1.05 }); this.shown = now; } if ((aim || this.alt) && W.cool <= 0 && W.n > 0 && this.spin > .5) this.rocket(t, me); this.alt = false; this.sel = aim ? 1 : 0; trig = false;
  }
  cam() { const e = new THREE.Euler(P.pitch, P.yaw, 0, 'YXZ'), b = V(0, 4.2, 18).applyEuler(e), c = this.pos.clone().setY(this.pos.y + 1.5), L = b.length(); b.divideScalar(L); skip = [this]; const w = castWorld(c, b, L); skip = []; camera.position.copy(c).addScaledVector(b, w ? Math.max(6, w.t - .5) : L); camera.rotation.set(P.pitch + shake * rnd(-.02, .02), P.yaw, this.roll * .15); camera.fov = 68; }
  update(dt) {
    if (!this.common(dt)) return this.fall(dt); if (this.driver) return; if (this.abandoned) { if (this.fly) { this.fallV -= 8 * dt; this.vel.y = this.fallV; this.pos.addScaledVector(this.vel, dt); this.g.rotation.y += dt * 3; this.g.position.copy(this.pos); this.sync(); if (this.pos.y < height(this.pos.x, this.pos.z) + 1.5) hurtVeh(this, 9999, null); } else this.abandoned = false; return; }
    if (this.empty) { this.fly1(0, -4, 0, this.yaw, dt); if (!this.mine && atHome(this)) this.recruit(dt); return; }
    if ((this.ht -= dt) < 0 || !this.hunt || (this.hunt.kind ? this.hunt.dead || this.hunt.hidden : !this.hunt.alive)) { this.ht = rnd(7, 12); this.off += rnd(-1.2, 1.2); const L = vehicles.filter(v => v.team !== this.team && !v.dead && !v.hidden && !v.empty && v.kind !== 'jet').concat(soldiers.filter(s => s.alive && !s.veh && s.team !== this.team && Math.hypot(s.pos.x, s.pos.z) < (BIG ? 360 : 95))); let bd = 1e9; this.hunt = null; for (const q of L) { const d = q.pos.distanceTo(this.pos) * rnd(.6, 1.5); if (d < bd) { bd = d; this.hunt = q; } } }
    const t = this.hunt, B0 = MID, tx = t ? t.pos.x : B0.x, tz = t ? t.pos.z : B0.z; this.off += dt * .16; const gx = clamp(tx + Math.cos(this.off) * 44, 8 - HALF, HALF - 8), gz = clamp(tz + Math.sin(this.off) * 44, 8 - HALF, HALF - 8), gy = height(gx, gz) + 25 + Math.sin(now * .3 + this.off) * 5, dx = gx - this.pos.x, dz = gz - this.pos.z, L = Math.hypot(dx, dz) || 1, v = Math.min(21, L * .55), alt = this.pos.y - height(this.pos.x, this.pos.z), k = alt < 13 ? .12 : 1, fx = tx - this.pos.x, fz = tz - this.pos.z;
    this.fly1(dx / L * v * k, clamp((gy - this.pos.y) * .7, -5, 9), dz / L * v * k, L > 60 ? Math.atan2(-dx, -dz) : Math.atan2(-fx, -fz), dt); if (this.dead || !t) return;
    const o = V(0, -.8, -5).applyMatrix4(this.g.matrixWorld), d = V(tx, t.pos.y + 1, tz).sub(o), D = d.length(); d.divideScalar(D); if (D < 95 && this.fly && Math.abs(wrap(Math.atan2(-d.x, -d.z) - this.yaw)) < .3) { const [A, W] = this.weapons, mine = t.me || t === me.veh; if (A.cool <= 0) { if ((this.sc = (this.sc || 0) - 1) < 0) { this.sc = 9; this.see = t.kind ? clear(o, V(tx, t.pos.y + 1, tz), this, t) : clear(o, V(tx, t.pos.y + 1.3, tz), this); } A.cool = this.see ? (Math.random() < .1 ? 1.5 : .1) : .15; if (this.see) { this.mg(o, d, mine ? 7 : 12, .024); sfx('mg', o, .7, { ref: 24, rate: 1.05 }); this.shown = now; } } if (this.see && W.cool <= 0 && W.n > 0 && Math.random() < dt * (t.kind ? .8 : .22)) { this.rocket(d.clone().add(V(rnd(-.04, .04), rnd(-.02, .03), rnd(-.04, .04))).normalize(), this.crew); W.cool = .7; } }
  }
}
for (const t of [1, 2]) {
  const k = t === 1 ? 1 : -1, at0 = (x, z) => [BASE[t].x + x * k, BASE[t].z + z * k, -k * Math.PI / 2];
  if (t === 1) { new Tank(1, at0(3, -17), true); new Jet(1, at0(0, 18), true); new Heli(1, at0(17, 11), true); new Tank(1, at0(-8, -25), true, APC); new Tank(1, at0(13, -9.5), true, CAR); new Tank(1, at0(-9, -34), false); } else { new Tank(2, at0(3, -17), false); new Jet(2, at0(0, 18), true); new Heli(2, at0(17, 11), true); new Tank(2, at0(-8, -25), true, APC); new Tank(2, at0(13, -9.5), true, CAR); new Tank(2, at0(-9, -34), true); }
  new Tank(t, at0(2, 37), false, CAR); new Jet(t, at0(0, 28), false); new Heli(t, at0(25, -20), false); new Tank(t, at0(5, -25), false, TRUCK); new Tank(t, at0(3, -33), false, APC);
}
for (const v of vehicles) v.sync();

/* ---------- interface ---------- */
let tickets = { 1: 200, 2: 200 }, over = false, playing = false, paused = true, now = 0, killer = null, deadT = 0, bleed = 0, started = false, locked = false, noLock = false;
$('flags').innerHTML = FLAGS.map(f => `<div class="fl" id="f${f.id}">${f.id}</div>`).join('');
$('marks').innerHTML = FLAGS.map(f => `<div class="mk" id="m${f.id}"><div class="fl">${f.id}</div><span></span></div>`).join('');
$('cross').innerHTML = '<i></i><i></i><i></i><i></i>';
const TC = { 0: '#eee', 1: '#5cc4ff', 2: '#ff6242' };
function feed(a, how, b, head) { const d = document.createElement('div'), n = (s, t) => { const e = document.createElement('b'); e.className = s.team === 1 ? 'u' : 't'; e.textContent = s.name; d.append(e, t || ''); }; if (a) n(a, ` › ${how}${head ? ', в голову' : ''} › `); else d.append(how + ' › '); n(b); $('feed').prepend(d); while ($('feed').children.length > 5) $('feed').lastChild.remove(); setTimeout(() => d.remove(), 6000); }
let ptsT; function points(n, text, plain) { if (!plain && n > 0) { xpFight += n; const up = gainXp(n); if (now > xpT || up) { xpT = now + 8; save(); cloudSave(); } if (up) { const q = PAINTS.find(p => p[2] === up); setTimeout(() => points(0, `Новое звание: ${RANKS[up][0]}${q ? `. Открыта краска «${q[1]}»` : ''}`, true), 50); worldSoundUp(); } } const d = document.createElement('div'); d.textContent = n ? `${text} +${n}` : text; $('pts').prepend(d); while ($('pts').children.length > 3) $('pts').lastChild.remove(); clearTimeout(ptsT); ptsT = setTimeout(() => $('pts').textContent = '', 2600); }
function worldSoundUp() { for (const [f, t] of [[520, 0], [660, 110], [880, 220]]) setTimeout(() => beep(f, .16, .09), t); }
function save() { try { localStorage.rubezh = JSON.stringify({ v: 11, xp: saved.xp || 0, paint: saved.paint, autoQ: saved.autoQ, team: saved.team, gfx: saved.gfx, pad: saved.pad, padOp: saved.padOp, name: saved.name, join: saved.join, b1: saved.b1, b2: saved.b2, map: saved.map || MAP, diff, klass, guns: chosen, sens: $('sens').value, vol: $('vol').value }); } catch { } }
if (saved.sens) $('sens').value = saved.sens; if (saved.vol) $('vol').value = saved.vol;
$('sens').oninput = save; $('vol').oninput = () => { if (master) master.gain.value = ui.gain.value = +$('vol').value; save(); };
function menu() {
  const pickOne = (el, list, on, set) => { el.innerHTML = list.map(([k, t, s, off]) => `<button data-v="${k}" class="${k === on ? 'on' : ''}" ${off ? 'disabled' : ''}>${t}${s ? `<small>${s}</small>` : ''}</button>`).join(''); for (const b of el.children) b.onclick = () => { set(b.dataset.v); save(); menu(); }; };
  if (dest !== 'base' && FLAGS.find(f => f.id === dest).own !== me.team) dest = 'base';
  pickOne($('team'), [['1', 'Синие', ''], ['2', 'Красные', '']], String(NET.guest ? saved.team || 1 : me.team), v => myTeam(+v));
  pickOne($('cls'), Object.entries(CLASS).map(([k, c]) => [k, c.name, c.info]), klass, v => klass = v);
  pickOne($('prim'), gunsFor(klass).map(k => [k, GUN[k].name, `урон ${GUN[k].dmg}, магазин ${GUN[k].mag}`]), mainGun(), v => chosen[klass] = v);
  pickOne($('spawn'), [['base', 'База', ''], ...FLAGS.map(f => [f.id, f.id, f.name, f.own !== me.team])], dest, v => dest = v);
  if (BIG) $('spawn').style.gridTemplateColumns = 'repeat(3,minmax(0,1fr))';
  pickOne($('maps'), Object.entries(MAPS).map(([k, t]) => [k, t, k === MAP ? 'сейчас' : NET.on ? 'сначала выйдите' : 'бой начнётся заново', NET.on && k !== MAP]), MAP, v => { if (v !== MAP) { saved.map = v; save(); location.reload(); } });
  pickOne($('gfx'), [['auto', 'Авто', auto ? GFX[gfx].name.toLowerCase() : ''], ...Object.entries(GFX).map(([k, g]) => [k, g.name, ''])], auto ? 'auto' : gfx, v => { auto = v === 'auto'; saved.gfx = v; saved.autoQ = undefined; setGfx(auto ? isTouch ? 'mid' : 'high' : v); });
  pickOne($('diff'), Object.entries(DIFF).map(([k, d]) => [k, d.name, '', NET.guest]), diff, v => diff = v);
  { const x = saved.xp || 0, i = rankOf(x), n = RANKS[i + 1]; $('rkn').textContent = RANKS[i][0]; $('rkx').textContent = n ? `${x} / ${n[1]} опыта` : `${x} опыта`; $('rkb').style.width = (n ? (x - RANKS[i][1]) / (n[1] - RANKS[i][1]) * 100 : 100) + '%'; }
  pickOne($('paint'), PAINTS.map(([k, t, l]) => [k, t, rankOf(saved.xp || 0) >= l ? '' : RANKS[l][0], rankOf(saved.xp || 0) < l]), saved.paint, v => { setPaint(v); cloudSave(true); });
  $('x2').hidden = !(YA.sdk && over && xpFight > 0 && !xpTwice); $('x2').textContent = `Посмотреть рекламу и получить ещё ${xpFight} опыта`;
  const wait = !me.alive && !(me.down > 0) && started && !over && me.respawn > 0, g = $('go'); g.disabled = wait || (NET.guest && (over || NET.slot < 1)); g.textContent = NET.guest && NET.slot < 1 ? 'Подключаюсь…' : NET.guest && over ? 'Ждём нового боя' : over ? 'Новый бой' : me.alive || me.down > 0 ? 'Продолжить' : wait ? `Высадка через ${Math.ceil(me.respawn)}` : 'В бой';
  if (over) { $('ttl').textContent = tickets[me.team] > tickets[3 - me.team] ? 'Победа' : 'Поражение'; $('sub').textContent = `Подкрепления: ${Math.ceil(tickets[me.team])} против ${Math.ceil(tickets[3 - me.team])}. Ваш счёт: ${me.score}, убийств ${me.kills}, смертей ${me.deaths}.`; }
  else if (started && !me.alive) { $('ttl').textContent = 'Вы погибли'; $('sub').textContent = killer ? `Вас убил ${killer.name}. Выберите класс и точку высадки.` : 'Выберите класс и точку высадки.'; }
  else if (started) { $('ttl').textContent = 'Пауза'; $('sub').textContent = (NET.on ? 'Бой в комнате не останавливается. ' : '') + 'Класс и точка высадки сменятся после следующей гибели.'; }
}
function openMenu() { if (playing) { save(); cloudSave(); if (YA.sdk) YA.sdk.features?.GameplayAPI?.stop?.(); } playing = false; $('menu').scrollTop = 0; paused = !NET.on && (me.alive || me.down > 0 || over || !started); fire = aim = false; for (const k in key) key[k] = false; $('menu').hidden = false; $('touch').hidden = true; letgo(); menu(); if (document.pointerLockElement) document.exitPointerLock(); }
function reset() { for (const s of soldiers) stand(s); P.drag = P.mate = null; tickets = { 1: 200, 2: 200 }; over = false; for (const f of FLAGS) { f.own = 0; f.cap = 0; } for (const s of soldiers) { s.kills = s.deaths = s.score = 0; s.alive = false; s.veh = s.board = null; s.respawn = 0; if (s.g) s.g.visible = false; } for (const b of barrels) { b.box.dead = false; b.hp = 40; b.o.visible = true; } for (const n of nades.splice(0)) scene.remove(n.m); clouds.length = fires.length = 0; repair(); for (const q of shots.splice(0)) scene.remove(q.m); clearKits(); me.veh = null; me.chute = false; for (const v of vehicles) v.reset(); if (NET.on) { NET.ep++; NET.brk = []; NET.pg = 0; } }
function lock() { if (isTouch) return; try { const p = canvas.requestPointerLock(); if (p?.catch) p.catch(() => { noLock = true; }); } catch { noLock = true; } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { hush(true); if (playing && !NET.on) openMenu(); } else if (!YA.ad) hush(false); });
addEventListener('blur', () => hush(true)); addEventListener('focus', () => { if (!YA.ad && !document.hidden) hush(false); });
function advert() { // true when an advert was asked for; the player then presses the button again
  if (!YA.sdk || YA.ad || NET.on || !started || me.alive || me.down > 0 || performance.now() - YA.last < 150000) return false; YA.ad = true; YA.last = performance.now(); paused = true; hush(true); $('go').disabled = true; let done = false; const end = () => { if (done) return; done = true; YA.ad = false; YA.last = performance.now(); if (!document.hidden) hush(false); paused = false; if (over) paused = true; menu(); };
  try { YA.sdk.adv.showFullscreenAdv({ callbacks: { onClose: end, onError: end, onOffline: end } }); } catch { end(); } setTimeout(() => { if (!done && !document.hidden) end(); }, 90000); return true;
}
$('x2').onclick = () => { if (!YA.sdk || YA.ad || xpTwice) return; YA.ad = true; hush(true); const end = () => { YA.ad = false; YA.last = performance.now(); if (!document.hidden) hush(false); menu(); }; try { YA.sdk.adv.showRewardedVideo({ callbacks: { onRewarded: () => { if (xpTwice) return; xpTwice = true; gainXp(xpFight); save(); cloudSave(true); }, onClose: end, onError: end } }); } catch { end(); } };
if (YA.sdk) { YA.sdk.on?.('game_api_pause', () => { hush(true); if (playing && !NET.on) openMenu(); }); YA.sdk.on?.('game_api_resume', () => { if (!YA.ad) hush(false); }); }
$('go').onclick = () => {
  hush(false); if (YA.ad || advert()) return; if (over && !NET.guest) { xpFight = 0; xpTwice = false; } audio(); if (NET.guest && (over || NET.slot < 1)) return; if (over) { reset(); started = false; }
  if (!started) { started = true; for (const s of soldiers) if (!s.me && !s.off && !s.net) s.spawn(spot(BASE[s.team].x, BASE[s.team].z, 1, 11)); }
  if (!me.alive && !(me.down > 0)) { const f = FLAGS.find(f => f.id === dest); const p = f ? spot(f.x, f.z, 7, 14) : spot(BASE[me.team].x, BASE[me.team].z, 1, 8); me.spawn(p); const t = f ? FLAGS.reduce((a, b) => b !== f && (a === null || Math.hypot(b.x - f.x, b.z - f.z) < Math.hypot(a.x - f.x, a.z - f.z)) ? b : a, null) : BIG ? FLAGS[me.team === 1 ? 0 : 4] : FLAGS[1]; P.yaw = Math.atan2(-(t.x - p.x), -(t.z - p.z)); P.pitch = 0; P.hurt = 0; P.dc = null; arm(); }
  if (YA.sdk) YA.sdk.features?.GameplayAPI?.start?.(); playing = true; paused = false; $('menu').hidden = true; $('hud').hidden = false; if (isTouch) { $('touch').hidden = false; $('touch').classList.add('on'); document.body.classList.add('touch'); bigScreen(); padPlace(); } lock(); if (!isTouch) wideScreen();
};
document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === canvas; if (locked && !l && playing) { if (performance.now() - fsAt < 1200) setTimeout(() => { if (playing && document.pointerLockElement !== canvas) lock(); }, 300); else openMenu(); } locked = l; if (l) noLock = false; });
document.addEventListener('pointerlockerror', () => { noLock = true; });
const look = (dx, dy, k = .0021) => { const g = cur(), z = g && P.ads > .5 ? 1 / (g.zoom * (lensActive ? 2.4 : 1)) : 1, s = k * +$('sens').value * z; P.yaw -= dx * s; P.pitch = clamp(P.pitch - dy * s, -1.5, 1.5); P.swayX = clamp(P.swayX + dx * .0004, -.05, .05); P.swayY = clamp(P.swayY + dy * .0004, -.05, .05); };
addEventListener('mousemove', e => { if (playing && !isTouch && (locked || noLock) && Math.abs(e.movementX) < 400) look(e.movementX, e.movementY); });
addEventListener('mousedown', e => { if (!playing || isTouch) return; if (!locked && !noLock) lock(); if (e.button === 0) fire = trig = true; if (e.button === 2) aim = true; });
addEventListener('mouseup', e => { if (e.button === 0) fire = false; if (e.button === 2) aim = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', () => { if (playing && me.alive && !me.veh && P.swap <= 0) { if (aim && cur().mag2) { if (now - (P.wh || 0) > .35) { P.wh = now; flipMag(); } } else swap(1 - P.slot); } }, { passive: true });
addEventListener('keydown', e => {
  if (!playing) return; if (['Tab', 'Space', 'KeyS', 'KeyD', 'KeyR', 'KeyG', 'F1'].includes(e.code) || (e.ctrlKey && /^Key|^Digit/.test(e.code))) e.preventDefault(); if (e.repeat) return; key[e.code] = true; if (!me.alive) return;
  if (e.code === 'KeyF' && P.mate && !me.veh) return;
  if (me.veh ? e.code === 'KeyF' || e.code === 'KeyE' : e.code === 'KeyF' && !aim && me.alive && nearVeh()) return useVeh(); if (me.veh) { if (e.code === 'Digit1') me.veh.sel = 0; if (e.code === 'Digit2') me.veh.sel = me.veh.weapons.length - 1; if (e.code === 'KeyG') me.veh.alt = true; if (e.code === 'KeyP') openMenu(); return; }
  if (e.code === 'KeyM') bigMap(); if (e.code === 'KeyX') grab(); if (e.code === 'KeyR') reload(); if (e.code === 'KeyF') flipMag(); if (e.code === 'KeyG') toss(); if (e.code === 'KeyT') toss(true); if (e.code === 'Digit4' || e.code === 'KeyV') toss(2); if (e.code === 'Digit1') swap(0); if (e.code === 'Digit2') swap(1); if (e.code === 'Digit3' || e.code === 'KeyH') dropKit(); if (e.code === 'KeyC') P.crouch = !P.crouch; if (e.code === 'Escape' || e.code === 'KeyP') openMenu();
});
addEventListener('keyup', e => { key[e.code] = false; }); addEventListener('blur', () => { for (const k in key) key[k] = false; fire = aim = false; });
let padPlace, edit, editing, letgo;
{ // touch controls: every button can be moved and resized; layouts for upright and sideways are kept apart
  const T0 = $('touch'), S = $('stick'), kn = $('knob'), ids = new Map(); P.jx = P.jy = 0; let sel = null, drag = null; editing = false;
  const els = { stick: S }; for (const b of T0.querySelectorAll('button[data-k]')) els[b.dataset.k] = b;
  // default places: distance of the centre from the left (l) or right (r) and bottom (b) or top (t) edge, then size
  const WIDE = { stick: { l: 104, b: 98, s: 132 }, fire: { r: 80, b: 128, s: 84 }, fire2: { l: 54, b: 222, s: 58 }, aim: { r: 164, b: 158, s: 62 }, jump: { r: 50, b: 46, s: 60 }, crouch: { r: 118, b: 44, s: 56 }, reload: { r: 180, b: 86, s: 52 }, swap: { r: 184, b: 28, s: 50 }, nade: { r: 242, b: 54, s: 54 }, smoke: { r: 302, b: 40, s: 50 }, kit: { r: 304, b: 102, s: 56 }, fireb: { r: 246, b: 188, s: 50 }, leanL: { l: 206, b: 46, s: 50 }, leanR: { l: 262, b: 46, s: 50 }, mag: { r: 230, b: 126, s: 50 }, use: { r: 64, b: 212, s: 62 }, save: { r: 146, b: 230, s: 66 }, drag: { r: 216, b: 250, s: 58 }, pause: { r: 30, t: 30, s: 44 } };
  const TALL = { ...WIDE, swap: { r: 46, b: 204, s: 52 }, aim: { r: 160, b: 166, s: 62 }, nade: { r: 106, b: 222, s: 54 }, smoke: { r: 164, b: 232, s: 50 }, mag: { r: 46, b: 266, s: 50 }, use: { r: 110, b: 288, s: 62 }, kit: { r: 176, b: 292, s: 56 }, fireb: { r: 222, b: 232, s: 50 }, leanL: { l: 54, b: 300, s: 50 }, leanR: { l: 112, b: 300, s: 50 }, fire2: { l: 54, b: 230, s: 58 }, save: { r: 110, b: 360, s: 66 }, drag: { r: 184, b: 360, s: 58 } };
  const side = () => innerWidth > innerHeight ? 'l' : 'p', store = () => ((saved.pad ||= {})[side()] ||= {});
  padPlace = () => { const D = side() === 'l' ? WIDE : TALL, C = store(), u = clamp(Math.min(innerWidth, innerHeight) / 390, .72, 1.5), cs = getComputedStyle(T0), q = k => parseFloat(cs.getPropertyValue(k)) || 0, L = q('padding-left'), R = q('padding-right'), B0 = q('padding-bottom'), Tp = q('padding-top');
    for (const k in els) { const d = D[k], c = C[k], s = d.s * u * (c?.s || 1); let x = d.l !== undefined ? L + d.l * u : innerWidth - R - d.r * u, y = d.t !== undefined ? Tp + d.t * u : innerHeight - B0 - d.b * u; if (c && Number.isFinite(c.x)) { x = c.x * innerWidth; y = c.y * innerHeight; } x = clamp(x, s / 2, innerWidth - s / 2); y = clamp(y, s / 2, innerHeight - s / 2); Object.assign(els[k].style, { left: x - s / 2 + 'px', top: y - s / 2 + 'px', width: s + 'px', height: s + 'px', fontSize: clamp(s * .215, 11, 19) + 'px' }); els[k].cx = x; els[k].cy = y; els[k].sz = s; }
    T0.style.setProperty('--op', saved.padOp ?? .75); };
  const pickEl = k => { sel = k; for (const n in els) els[n].classList.toggle('sel', n === k); $('padsize').value = store()[k]?.s || 1; $('padname').textContent = k === 'stick' ? 'Джойстик' : els[k].dataset.n || els[k].textContent; };
  edit = on => { editing = on; T0.classList.toggle('edit', on); document.body.classList.toggle('touch', on || T0.classList.contains('on')); $('padbar').hidden = !on; T0.hidden = !on && !playing; $('menu').hidden = on || playing; if (on) { padPlace(); $('padop').value = saved.padOp ?? .75; pickEl('fire'); } else { for (const n in els) els[n].classList.remove('sel'); save(); } };
  $('padsize').oninput = e => { if (!sel) return; const C = store(); C[sel] = { ...C[sel], s: +e.target.value }; padPlace(); }; $('padop').oninput = e => { saved.padOp = +e.target.value; padPlace(); };
  $('padreset').onclick = () => { saved.pad = { ...saved.pad, [side()]: {} }; saved.padOp = .75; $('padop').value = .75; padPlace(); pickEl(sel || 'fire'); }; $('padok').onclick = () => edit(false); $('padbtn').onclick = () => edit(true);
  let ox = 0, oy = 0; const R0 = () => S.sz * .42;
  const mv = e => { let x = (e.clientX - ox) / R0(), y = (e.clientY - oy) / R0(); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const dz = l < .14 ? 0 : 1; P.jx = x * dz; P.jy = y * dz; P.jrun = l > 1.2 && y < -.6; kn.style.transform = `translate(${x * R0()}px,${y * R0()}px)`; S.classList.toggle('run', P.jrun); };
  const press = { save: () => { P.aidHold = true; }, drag: () => grab(), aim: () => { aim = !aim; }, use: () => useVeh(), reload: () => reload(), nade: () => { if (me.veh) me.veh.alt = true; else toss(); }, smoke: () => toss(true), fireb: () => toss(2), kit: () => dropKit(), mag: () => flipMag(), pause: () => openMenu(), swap: () => { if (me.veh) me.veh.sel = me.veh.weapons.length > 1 ? 1 - me.veh.sel : 0; else swap(1 - P.slot); }, leanL: () => { P.tl = P.tl === -1 ? 0 : -1; }, leanR: () => { P.tl = P.tl === 1 ? 0 : 1; }, jump: () => { key.Space = true; }, crouch: () => { if (me.veh) key.KeyC = true; else P.crouch = !P.crouch; } };
  const has = r => [...ids.values()].some(v => v.r === r);
  T0.addEventListener('pointerdown', e => {
    if (e.target.closest('#padbar')) return; e.preventDefault(); const b = e.target.closest('[data-k],#stick'), k = b === S ? 'stick' : b?.dataset.k; if (editing) { if (k) { pickEl(k); drag = { id: e.pointerId, k, dx: e.clientX - els[k].cx, dy: e.clientY - els[k].cy }; } return; }
    try { T0.setPointerCapture(e.pointerId); } catch { } const o = { r: k, x: e.clientX, y: e.clientY };
    if (k === 'fire' || k === 'fire2') { fire = trig = true; o.r = 'fire'; ids.set(e.pointerId, o); b.classList.add('hit'); o.b = b; return; }
    if (k && k !== 'stick') { press[k](); b.classList.add('hit'); o.b = b; ids.set(e.pointerId, o); return; }
    if ((k === 'stick' || (e.clientX < innerWidth * .4 && e.clientY > innerHeight * .3)) && !has('stick')) { o.r = 'stick'; ids.set(e.pointerId, o); ox = k ? S.cx : clamp(e.clientX, S.sz / 2, innerWidth * .4); oy = k ? S.cy : clamp(e.clientY, S.sz / 2, innerHeight - S.sz / 2); S.style.left = ox - S.sz / 2 + 'px'; S.style.top = oy - S.sz / 2 + 'px'; mv(e); return; }
    o.r = 'look'; ids.set(e.pointerId, o);
  });
  addEventListener('pointermove', e => {
    if (drag && e.pointerId === drag.id) { const s = els[drag.k].sz, C = store(); C[drag.k] = { ...C[drag.k], x: clamp(e.clientX - drag.dx, s / 2, innerWidth - s / 2) / innerWidth, y: clamp(e.clientY - drag.dy, s / 2, innerHeight - s / 2) / innerHeight }; padPlace(); return; }
    const o = ids.get(e.pointerId); if (!o) return; if (o.r === 'stick') return mv(e); if (o.r === 'look' || o.r === 'fire') { const q = .0052 * (P.near2 && !me.veh ? .5 : 1); look(e.clientX - o.x, e.clientY - o.y, q); o.x = e.clientX; o.y = e.clientY; }
  });
  const up = e => { if (drag?.id === e.pointerId) drag = null; const o = ids.get(e.pointerId); if (!o) return; ids.delete(e.pointerId); o.b?.classList.remove('hit'); if (o.r === 'stick') { P.jx = P.jy = 0; P.jrun = false; kn.style.transform = ''; S.classList.remove('run'); padPlace(); } if (o.r === 'fire' && !has('fire')) fire = false; if (o.r === 'save') P.aidHold = false; if (o.r === 'jump') key.Space = false; if (o.r === 'crouch') key.KeyC = false; };
  addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('resize', () => { if (isTouch) padPlace(); });
  letgo = () => { for (const o of ids.values()) o.b?.classList.remove('hit'); ids.clear(); P.jx = P.jy = 0; P.jrun = false; kn.style.transform = ''; };
  $('padrow').hidden = !isTouch; if (isTouch) padPlace();
}
let fsAt = -1e9; const inPage = (() => { try { return self !== top; } catch { return true; } })();
function wideScreen() { // in full screen the browser gives us its own shortcuts, so Ctrl and W together no longer close the game
  if (inPage || YA.on || document.fullscreenElement || manual) return; fsAt = performance.now(); try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => navigator.keyboard?.lock?.(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyT', 'KeyF', 'KeyG', 'KeyC', 'KeyX', 'KeyV', 'KeyH', 'KeyN', 'KeyP', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Tab', 'Space'])).catch(() => { }); } catch { }
}
addEventListener('beforeunload', e => { if (!playing || YA.on || manual || dead3d) return; save(); e.preventDefault(); e.returnValue = ''; });
let dead3d = false;
canvas.addEventListener('webglcontextlost', e => { // the video card gave up: go on with lighter graphics instead of a dead picture
  e.preventDefault(); if (dead3d) return; dead3d = true; const t = +(sessionStorage.lost || 0); auto = true; saved.gfx = undefined; saved.autoQ = gfx === 'high' && !t ? 'mid' : 'low'; save(); sessionStorage.lost = t + 1; const d = document.createElement('div'); d.id = 'lost'; d.innerHTML = '<div><b>Видеокарта не справилась</b><p>Графику снизили. Нажмите кнопку, чтобы вернуться в игру.</p><button>Вернуться</button></div>'; d.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-items:center;text-align:center;color:#fff;background:rgba(8,10,14,.9);font:18px sans-serif'; const b = d.querySelector('button'); b.style.cssText = 'font:inherit;padding:10px 26px;border:0;border-radius:6px;background:#e8b23a;color:#111;cursor:pointer'; b.onclick = () => location.reload(); document.body.append(d); playing = false; if (document.pointerLockElement) document.exitPointerLock();
});
function bigScreen() { // sideways and without browser bars, where the phone allows it
  try { const r = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); r?.then(() => screen.orientation?.lock?.('landscape')).catch(() => { }); } catch { }
}
function nearFoe() { // slow the finger a little when the sight is on a visible enemy
  const f = V(0, 0, -1).applyEuler(camera.rotation), e = camera.position; for (const s of soldiers) { if (!s.alive || s.team === me.team || s.veh) continue; const d = V(s.pos.x - e.x, s.pos.y + 1.2 - e.y, s.pos.z - e.z), L = d.length(); if (L < 90 && d.dot(f) / L > Math.cos(clamp(1.1 / L, .02, .12)) && clear(e, V(s.pos.x, s.pos.y + 1.2, s.pos.z))) return true; } return false;
}
$('map').addEventListener('click', bigMap); const mapC = $('map').getContext('2d'), mapBg = document.createElement('canvas'); const MK = BIG ? 1.5 : 3; mapBg.width = mapBg.height = 2 * HALF * MK;
{ const g = mapBg.getContext('2d'), k = MK; if (BIG) { g.drawImage(TEX.field.image, 0, 0, 1500, 1500); g.strokeStyle = '#4b7f90'; g.lineWidth = 11; g.lineJoin = 'round'; g.beginPath(); for (const [x, z] of riverLine) g.lineTo((x + HALF) * k, (z + HALF) * k); g.stroke(); } else {
  g.fillStyle = SAND ? '#c9a975' : '#9b8450'; g.fillRect(0, 0, 672, 672); for (const p of PADS) { g.fillStyle = SAND ? '#d9bd8c' : '#b08d66'; g.beginPath(); g.arc((p.x + HALF) * k, (p.z + HALF) * k, p.r * k * .9, 0, 7); g.fill(); } g.strokeStyle = SAND ? '#d9bd8c' : '#b08d66'; g.lineWidth = 12; g.beginPath(); for (const p of [BASE[1], ...FLAGS, BASE[2]]) g.lineTo((p.x + HALF) * k, (p.z + HALF) * k); g.stroke(); }
  g.fillStyle = SNOW ? '#8fa39a' : BIG ? '#3c4a24' : '#737338'; for (const [x, z, s] of trunks) { g.beginPath(); g.arc((x + HALF) * k, (z + HALF) * k, 5 * s, 0, 7); g.fill(); } for (const b of solids) if (b.y1 - b.y0 > .7 && !b.tree) { g.fillStyle = b.y0 > 2 ? '#d9cbb4' : '#5d4a3e'; g.fillRect((b.x0 + HALF) * k, (b.z0 + HALF) * k, (b.x1 - b.x0) * k, (b.z1 - b.z0) * k); } }
function drawMap() {
  const g = mapC, k = MK, s = 1.25; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = SNOW ? '#dfe6ee' : FRONT ? '#7a6d55' : '#6d5a3c'; g.fillRect(0, 0, 340, 340); g.translate(170, 170); g.rotate(P.yaw); g.scale(s, s); g.translate(-(me.pos.x + HALF) * k, -(me.pos.z + HALF) * k); if (FRONT && Math.max(Math.abs(me.pos.x), Math.abs(me.pos.z)) > 380) { const X = v => (v + HALF) * k, q = me.pos, R = 160; g.fillStyle = '#8b867c'; for (let i = -2; i <= 2; i++) { const a = i * FM.RS; if (Math.abs(q.x - a) < 300) g.fillRect(X(a - 3.5), X(q.z - R), 7 * k, 2 * R * k); if (Math.abs(q.z - a) < 300) g.fillRect(X(q.x - R), X(a - 3.5), 2 * R * k, 7 * k); } for (const f of nearF) if (f.a === 'air') g.fillRect(X(f.x - 600), X(f.z - 20), 1200 * k, 40 * k); g.fillStyle = '#3f332d'; for (const H of CITY) if (Math.abs(H.x - q.x) < R && Math.abs(H.z - q.z) < R) g.fillRect(X(H.x - H.w / 2), X(H.z - H.d / 2), H.w * k, H.d * k); } g.drawImage(mapBg, 0, 0);
  const dot = (x, z, c, r) => { g.fillStyle = c; g.beginPath(); g.arc((x + HALF) * k, (z + HALF) * k, r, 0, 7); g.fill(); };
  for (const f of FLAGS) { g.strokeStyle = TC[f.own]; g.lineWidth = 3; g.beginPath(); g.arc((f.x + HALF) * k, (f.z + HALF) * k, f.r * k, 0, 7); g.stroke(); }
  for (const q of soldiers) if (q.alive && !q.me && (q.team === me.team || now - (q.shown ?? -9) < 2)) dot(q.pos.x, q.pos.z, TC[q.team], 5);
  for (const q of kits) if (q.team === me.team) { g.fillStyle = KITS[q.kind].c; g.strokeStyle = '#2a1c1f'; g.lineWidth = 2; const x = (q.pos.x + HALF) * k, y = (q.pos.z + HALF) * k; g.fillRect(x - 5, y - 5, 10, 10); g.strokeRect(x - 5, y - 5, 10, 10); }
  for (const v of vehicles) if (!v.dead && !v.hidden && (v.team === me.team || now - (v.shown ?? -9) < 4)) { g.save(); g.translate((v.pos.x + HALF) * k, (v.pos.z + HALF) * k); g.rotate(-v.yaw); g.fillStyle = TC[v.team]; if (!v.air) g.fillRect(-6, -10, 12, 20); else { g.beginPath(); g.moveTo(0, -14); g.lineTo(11, 9); g.lineTo(-11, 9); g.fill(); } g.restore(); }
  g.setTransform(1, 0, 0, 1, 170, 170); g.font = '24px "Russo One",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const f of FLAGS) { const dx = (f.x - me.pos.x) * k * s, dz = (f.z - me.pos.z) * k * s, c = Math.cos(P.yaw), n = Math.sin(P.yaw); let x = dx * c - dz * n, y = dx * n + dz * c; const m = Math.max(Math.abs(x), Math.abs(y)) / 150; if (m > 1) { x /= m; y /= m; } g.fillStyle = 'rgba(30,22,24,.75)'; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); g.fillStyle = TC[f.own]; g.fillText(f.id, x, y + 1); }
  g.fillStyle = '#fff'; g.strokeStyle = '#2a1c1f'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill();
}
let hudT = 0;
function hud(dt) {
  const g = cur(); $('us').textContent = Math.ceil(tickets[1]); $('them').textContent = Math.ceil(tickets[2]);
  for (const f of FLAGS) {
    const c = f.own ? TC[f.own] : '#eee', a = $('f' + f.id), m = $('m' + f.id); a.style.borderColor = a.style.color = c; const p = tmp.set(f.x, f.fy ? camera.position.y < -3 ? -3.6 : 3 : 5, f.z).project(camera), ok = p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && P.ads < .6; m.style.display = ok ? '' : 'none';
    if (ok) { m.style.transform = `translate(${(p.x + 1) / 2 * innerWidth}px,${(1 - p.y) / 2 * innerHeight}px) translate(-50%,-50%)`; m.firstChild.style.borderColor = m.firstChild.style.color = c; m.lastChild.textContent = Math.round(Math.hypot(f.x - me.pos.x, f.z - me.pos.z)) + ' м'; }
  }
  const f = me.alive && FLAGS.find(f => Math.hypot(f.x - me.pos.x, f.z - me.pos.z) < f.r); $('cap').hidden = !f; if (f) { const n1 = me.team === 1 ? f.n1 : f.n2, n2 = me.team === 1 ? f.n2 : f.n1, full = f.own === me.team && Math.abs(f.cap) >= 1, el = $('cap'); el.firstElementChild.textContent = full ? `${f.name}: точка ваша` : n1 && n2 ? `${f.name}: идёт бой` : n1 > n2 ? `${f.name}: захват` : f.name; const b = el.querySelector('b'); b.style.width = Math.abs(f.cap) * 100 + '%'; b.style.background = f.cap > 0 ? TC[1] : TC[2]; }
  $('hpn').textContent = Math.ceil(me.hp); $('hp').style.width = me.hp + '%'; $('hp').style.background = me.hp < 35 ? '#ff6242' : '#fff';
  if (g) { $('wn').textContent = P.reload > 0 ? 'Перезарядка' : g.name; $('mag').textContent = g.ammo; $('res').textContent = g.res; $('gren').textContent = `${g.mag2 ? (isTouch ? '' : 'F: увеличитель, ') : ''}HE: ${P.nades}, дым: ${P.smokes}, молотов: ${P.fires}${P.kit ? `, ${KITS[P.kit].name}: ${P.kitT > 0 ? Math.ceil(P.kitT) + ' с' : isTouch ? 'есть' : 'клавиша 3'}` : ''}`; $('magB').hidden = !editing && (!g.mag2 || !!me.veh); }
  const vh = me.alive && me.veh; if (vh) { const w = vh.weapons[vh.sel]; $('wn').textContent = vh.name + ': ' + w.name; $('mag').textContent = w.cool > .3 && w.big ? '…' : w.big && w.n !== undefined ? w.n : '∞'; $('res').textContent = ''; $('gren').textContent = vh.driver === me ? vh.hint : 'ЛКМ пулемёт, F выйти'; if (vh.driver !== me) $('wn').textContent = vh.name + ': вы пассажир'; if (vh.driver !== me) $('mag').textContent = '∞'; $('hpn').textContent = Math.ceil(vh.hp / vh.max * 100) + '%'; $('hp').style.width = vh.hp / vh.max * 100 + '%'; }
  const nv = me.alive && !me.veh && nearVeh(), msg = vh ? (vh.warn || '') : P.mate ? (isTouch ? P.mate.name : P.aiding ? 'Спасаем: ' + P.mate.name : `Держите F: спасти, X: ${P.drag ? 'отпустить' : 'тащить'}`) : nv ? `${isTouch ? 'Сесть' : 'F'}: ${nv.name.toLowerCase()}, ${nv.empty ? 'управлять' : 'пассажиром'}` : me.chute ? 'Парашют' : P.kitMsg || ''; aidHud(); if ($('use').textContent !== msg) $('use').textContent = msg; if (isTouch) { const d = !!vh; $('touch').classList.toggle('drive', d); $('touch').classList.toggle('ll', P.tl === -1); $('touch').classList.toggle('lr', P.tl === 1); $('stick').style.opacity = ''; } const kb = $('kitB'); kb.hidden = !(P.kit || editing); if (P.kit) kb.textContent = P.kitT > 0 && !editing ? Math.ceil(P.kitT) : P.kit === 'med' ? 'Аптечка' : 'Ящик'; const ub = $('useB'); ub.hidden = !(nv || vh || editing); ub.textContent = vh ? 'Выйти' : 'Сесть';
  const sc = !vh && g?.scope && P.ads > .85 && me.alive; $('scope').hidden = !sc; if (sc && $('scope').dataset.g !== g.scope) { $('scope').dataset.g = g.scope; $('scope').innerHTML = RETICLE[g.scope]; } $('dot').hidden = !(me.alive && !vh && P.ads > .8 && g && !g.scope && !GUN[g.k].pist && !GEO[g.k].holo); const cr = $('cross'); cr.hidden = !me.alive || (!vh && (P.ads > .4 || P.reload > 0 || key.run));
  if (!cr.hidden && g) { const s = 5 + (g.spread * (1 + Math.hypot(me.vel.x, me.vel.z) * .13) + P.bloom) * innerHeight * .55, L = 9; [[-s - L, -1, L, 2], [s, -1, L, 2], [-1, -s - L, 2, L], [-1, s, 2, L]].forEach((q, i) => cr.children[i].style.cssText = `left:${q[0]}px;top:${q[1]}px;width:${q[2]}px;height:${q[3]}px`); }
  P.hurt = Math.max(0, (P.hurt || 0) - dt * .7); $('hurt').style.opacity = Math.max(P.hurt, me.alive ? (me.hp < 40 ? (40 - me.hp) / 55 : 0) : .8); P.dirT = (P.dirT || 0) - dt; $('dir').style.opacity = clamp(P.dirT, 0, 1); if (P.dirT > 0) $('dir').style.transform = `rotate(${wrap(P.yaw - P.dirA)}rad)`;
  P.hitT = (P.hitT || 0) - dt; if (P.hitT <= 0) $('hit').style.opacity = 0;
  const bd = $('board'); if (!!key.Tab === bd.hidden) { bd.hidden = !key.Tab; } if (key.Tab && (hudT -= dt) < 0) { hudT = .4; bd.innerHTML = [1, 2].map(t => `<div><h2 style="color:${TC[t]}">${t === 1 ? 'Синие' : 'Красные'}${t === me.team ? ', ваши' : ''}</h2><table><tr><td>Боец</td><td>У</td><td>С</td><td>Очки</td></tr>${soldiers.filter(s => s.team === t && !s.off).sort((a, b) => b.score - a.score).map(s => `<tr class="${s.me ? 'me' : ''}"><td>${s.name.replace(/[<>&"]/g, '')}</td><td>${s.kills}</td><td>${s.deaths}</td><td>${s.score}</td></tr>`).join('')}</table></div>`).join(''); }
  if ((P.mapT = (P.mapT || 0) - dt) < 0) { P.mapT = .05; drawMap(); }
}

/* ---------- simulation ---------- */
function aidHud() {
  $('saveB').hidden = $('dragB').hidden = !(P.mate || editing); $('dragB').textContent = P.drag && !editing ? 'Пустить' : 'Тащить'; $('aid').hidden = !(P.aid > .02); if (P.aid > .02) $('aid').firstChild.style.width = P.aid * 100 + '%';
  const d = me.down > 0; $('down').hidden = !d; if (d) { const n = Math.ceil(me.down), h = (me.aidT > 0 || soldiers.some(s => s.saveQ === me && s.alive && s.pos.distanceTo(neckOf(me)) < 1.6)); $('downT').textContent = h ? 'Товарищ помогает' : me.pulled > 0 ? 'Вас тащат в укрытие' : `Ждите товарища, ${n} с`; $('downB').style.width = clamp(me.down / DOWN, 0, 1) * 100 + '%'; $('downG').textContent = P.giveT > 0 ? 'Держите…' : isTouch ? 'Держите «Прыжок», чтобы сдаться' : 'Держите пробел, чтобы сдаться'; }
  for (const s of soldiers) if (s.down > 0 && !s.me && s.mk) { const near = s.team === me.team && neckOf(s).distanceTo(me.pos) < 70; s.mk.visible = near && (s.down > 7 || now % .5 < .33); }
}
function control(dt) {
  if (isTouch && (P.nt = (P.nt || 0) - dt) < 0) { P.nt = .1; P.near2 = nearFoe(); }
  const g = cur(); let f = (key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0) - P.jy, s = (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0) + P.jx; const L = Math.hypot(f, s); if (L > 1) { f /= L; s /= L; }
  if (BIG && (P.hidT = (P.hidT || 0) - dt) < 0) { P.hidT = .25; const k = FM.ground(me.pos.x, me.pos.z); P.hid = P.crouch && (k === 'wheat' || k === 'rape') && now - (me.shown ?? -9) > 4; P.wet = !OPEN && me.pos.y < -1.05 && FM.riverD(me.pos.x, me.pos.z) < 8; }
  const lw = (key.KeyE ? 1 : 0) - (key.KeyQ ? 1 : 0) || P.tl || 0; const run = key.run = (key.ShiftLeft || key.ShiftRight || P.jrun) && f > .3 && !aim && !fire && P.reload <= 0 && !P.drag && !P.aiding; if (run) P.crouch = false; if (run || me.chute) P.tl = 0; P.ln = lerp(P.ln || 0, run || !me.ground ? 0 : lw, 1 - Math.exp(-11 * dt)); if (Math.abs(P.ln) > .02) { const m = Math.sign(P.ln), w = castWorld(V(me.pos.x, me.pos.y + P.eye, me.pos.z), V(Math.cos(P.yaw) * m, 0, -Math.sin(P.yaw) * m), .85); if (w) P.ln = m * Math.min(Math.abs(P.ln), clamp((w.t - .24) / .5, 0, 1)); } me.ln = P.ln; const sp = (P.aiding ? 0 : P.drag ? .42 : 1) * (P.wet ? .55 : 1) * (1 - Math.abs(P.ln) * .3) * (run ? 7.2 : P.crouch ? 2.2 : lerp(4.6, 2.6, P.ads)), c = Math.cos(P.yaw), n = Math.sin(P.yaw), k = 1 - Math.exp(-(me.ground ? 11 : 2.5) * dt);
  me.vel.x = lerp(me.vel.x, (s * c - f * n) * sp, k); me.vel.z = lerp(me.vel.z, (-s * n - f * c) * sp, k); if (key.Space && me.ground) { if (P.crouch) { P.crouch = false; key.Space = false; } else { me.vel.y = 6.4; me.ground = false; } }
  if (me.chute) { me.vel.y = Math.max(me.vel.y, -6); if (me.ground) me.chute = false; } const air = !me.ground, vy = me.vel.y; walk(me, dt, P.crouch ? 1.2 : 1.75); if (air && me.ground && vy < -5) { P.land = clamp(-vy * .02, 0, .3); footfall(me, true); sfx('fall', null, clamp(-vy * .03, .1, .5)); if (vy < -13) hurt(me, (-vy - 13) * 11, me, 'Падение'); }
  me.yaw = P.yaw; const v = Math.hypot(me.vel.x, me.vel.z); if (me.ground) { P.bob += v * dt * 1.55; P.step += v * dt; if (P.step > (run ? 2.7 : 2)) { P.step = 0; footfall(me, true); } }
  P.eye = lerp(P.eye, P.aiding ? .98 : P.crouch ? 1.05 : P.drag ? 1.42 : 1.62, 1 - Math.exp(-(me.bd.getup > 0 ? 3.5 : 12) * dt)); P.land *= Math.exp(-8 * dt);
  P.cool -= dt; P.swap -= dt; P.tossT = (P.tossT || 0) - dt; P.bloom *= Math.exp(-5 * dt); if (P.reload > 0 && (P.reload -= dt) <= 0) { const q = Math.min(g.mag - g.ammo, g.res); g.ammo += q; g.res -= q; P.reload = 0; } reloadStep(dt);
  const can = P.reload <= 0 && P.swap <= 0 && !run && !P.aiding && !(P.drag && !GUN[g.k].pist); P.ads = clamp(P.ads + (aim && can ? dt : -dt) / (g.scope ? .28 : .18), 0, 1);
  if (((g.auto && fire) || trig) && P.cool <= 0 && can && P.tossT <= 0) { playerShot(); trig = false; } if (!can || P.cool > .15) trig = false;
  me.since += dt; if (me.since > 5 && me.hp < 100) me.hp = Math.min(100, me.hp + 14 * dt);
}
function flags(dt) {
  if (over) return;
  let own = { 1: 0, 2: 0 };
  for (const f of FLAGS) {
    if (!NET.guest) { f.n1 = f.n2 = 0; for (const s of soldiers) if (s.alive && (f.fy ? s.pos.y < -4 : s.pos.y < 12 && s.pos.y > -4) && Math.hypot(s.pos.x - f.x, s.pos.z - f.z) < f.r) s.team === 1 ? f.n1++ : f.n2++;
    const d = clamp(f.n1 - f.n2, -3, 3), was = f.own; if (d && !(f.n1 && f.n2 && Math.abs(d) < 1)) f.cap = clamp(f.cap + d * dt * .05 * (Math.abs(d) === 1 ? 1.6 : 1), -1, 1);
    if (f.cap >= 1) f.own = 1; else if (f.cap <= -1) f.own = 2; else if ((f.own === 1 && f.cap <= 0) || (f.own === 2 && f.cap >= 0)) f.own = 0;
    if (f.own !== was && f.own) { for (const s of soldiers) if (s.alive && s.team === f.own && Math.hypot(s.pos.x - f.x, s.pos.z - f.z) < f.r) { s.score += 200; if (s.me) points(200, `Точка ${f.id} захвачена`); } beep(f.own === me.team ? 880 : 330, .12, .3, 'triangle'); } }
    if (f.own) own[f.own]++; f.cloth.material.color.set(TC[f.own]); f.cloth.position.y = f.fy + lerp(2.2, f.fy ? 4 : 7.1, Math.abs(f.cap)); const p = f.cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 2.6 - now * 5) * .13 * x); } p.needsUpdate = true;
  }
  if (NET.guest) return;
  if ((bleed += dt) > 3) { bleed = 0; if (own[1] > own[2]) tickets[2] = Math.max(0, tickets[2] - own[1] + own[2]); if (own[2] > own[1]) tickets[1] = Math.max(0, tickets[1] - own[2] + own[1]); }
  if (tickets[1] <= 0 || tickets[2] <= 0) { over = true; if (me.down > 0) { me.down = -1; finish(me); } openMenu(); }
}
function sim(dt) {
  if (me.alive) me.veh ? (me.veh.driver === me ? me.veh.drive(dt) : me.veh.ride(dt)) : control(dt);
  if (NET.guest) guestSim(dt); else for (const v of vehicles) v.update(dt); shells(dt);
  aidStep(dt);
  for (const s of soldiers) { if (s.me) { if (s.down > 0) { deadT += dt; downStep(s, dt); if (key.Space) { if ((P.giveT = (P.giveT || 0) + dt) > 1.1) { key.Space = false; P.giveT = 0; giveUp(); } } else P.giveT = 0; continue; } if (!s.alive) { ragStep(s.bd, dt, null); const b = Math.ceil(s.respawn); s.respawn -= dt; deadT += dt; if (deadT > 1.6 && playing) openMenu(); else if (!playing && Math.ceil(s.respawn) !== b) menu(); } continue; }
    if (s.off || NET.guest) continue; if (s.net) { netMan(s, dt); continue; }
    if (s.alive) s.bot(dt); else if (s.down > 0) downStep(s, dt); else { s.respawn -= dt; lie(s, dt); if (s.respawn <= 0) { const o = wanted(s.team) ? [] : FLAGS.filter(f => f.own === s.team && !(s.team === 1 ? f.n2 : f.n1)), f = Math.random() < .65 && o.length ? pick(o) : null; s.spawn(f ? spot(f.x, f.z, 9, 18) : spot(BASE[s.team].x, BASE[s.team].z, 1, 11)); } } }
  for (let i = nades.length; i--;) { const n = nades[i], p = n.m.position; n.t -= dt; n.v.y -= 9.8 * dt; for (const a of ['x', 'y', 'z']) { const o = p[a]; p[a] += n.v[a] * dt; if (overlap(p.x, p.y - .06, p.z, .06, p.y + .06, () => true)) { p[a] = o; if (n.smoke === 2 && n.t > .05) { n.t = Math.min(n.t, a === 'y' ? 0 : .04); if (a !== 'y') { n.v.x *= -.1; n.v.z *= -.1; } } n.v[a] *= -.38; n.v.multiplyScalar(.8); } } const h = height(p.x, p.z, p.y) + .07; if (p.y < h) { p.y = h; if (n.smoke === 2) n.t = 0; n.v.y = Math.abs(n.v.y) * .35; n.v.x *= .7; n.v.z *= .7; } n.m.rotation.x += n.v.length() * dt * 2; if (n.smoke === 2 && Math.random() < .7) puff(p, V(0, .8, 0), '#ff9a34', .22, .25, .4); if (n.t <= 0) { scene.remove(n.m); nades.splice(i, 1); n.smoke === 2 ? ignite(p.clone(), n.by) : n.smoke ? (clouds.push({ x: p.x, y: p.y + 1.4, z: p.z, age: 0, e: 0 }), sfx('smoke', p, .8, { ref: 10 })) : explode(p.clone(), n.by); } }
  for (let i = clouds.length; i--;) { const c = clouds[i]; c.age += dt; c.e -= dt; if (c.age > 15) { clouds.splice(i, 1); continue; } if (c.e < 0 && c.age < 12) { c.e = c.age < 1 ? .035 : .16; const a = rnd(6.283), q = Math.sqrt(Math.random()) * Math.min(3.4, 1 + c.age * 3); puff(V(c.x + Math.cos(a) * q, c.y + rnd(-1, 1.7), c.z + Math.sin(a) * q), V(Math.cos(a) * .5, .12, Math.sin(a) * .5), pick(['#d9d6d0', '#c9c5be', '#e4e1da']), 3.3, 4.9, .5, 0, .85); } }
  burn(dt); kitStep(dt); flags(dt);
}
function effects(dt) {
  chimT -= dt; if (chimT < 0) { chimT = .22; for (const [x, z] of smokes) puff(V(x + rnd(-.6, .6), height(x, z) + 1.6, z + rnd(-.6, .6)), V(.7 + rnd(.3), 1.7, .3), pick(['#4a3f3a', '#5c4e46']), 1.3, 7, .75, 0, .42); }
  for (let i = 0; i < PN; i++) { const o = parts[i]; if (o.life <= 0) { ps[i] = 0; continue; } o.life -= dt; o.vy -= o.grav * dt; const dr = Math.exp(-(o.grow ? 1.6 : .4) * dt); if (o.max < 5) { o.vx *= dr; o.vz *= dr; if (o.grow) o.vy *= dr; } o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.size += o.grow * dt; pp[i * 3] = o.x; pp[i * 3 + 1] = o.y; pp[i * 3 + 2] = o.z; pc[i * 4] = o.c.r; pc[i * 4 + 1] = o.c.g; pc[i * 4 + 2] = o.c.b; pc[i * 4 + 3] = o.a * Math.min(1, o.life / o.max * 1.6) * (o.max > 5 ? Math.min(1, (o.max - o.life)) : 1); ps[i] = o.life > 0 ? o.size : 0; }
  for (const k of ['position', 'rgba', 'size']) pg.attributes[k].needsUpdate = true; pm.uniforms.k.value = innerHeight * ratio / Math.tan(camera.fov * Math.PI / 360) / 1;
  for (const t of tracers) if (t.m.visible) { t.s += 190 * dt; const a = Math.min(t.s, t.L), b = Math.max(0, t.s - 7); if (b >= t.L) { t.m.visible = false; continue; } t.m.position.copy(t.a).addScaledVector(t.d, (a + b) / 2); t.m.scale.z = Math.max(.1, a - b); t.m.lookAt(tmp.copy(t.m.position).add(t.d)); }
  fallenStep(dt); lods(dt); debris(dt); flash.intensity *= Math.exp(-16 * dt); if (P.flash > 0 && (P.flash -= dt) <= 0) for (const k in vmGuns) vmGuns[k].userData.flash.visible = false; shake *= Math.exp(-4 * dt);
}
let orbit = 0;
function view(dt) {
  const g = cur();
  if (!started || (NET.on && !NET.life)) { orbit += dt * .035; const ox = OPEN ? 0 : BIG ? -136 : 0, oz = OPEN ? 0 : BIG ? 110 : -4, or = FRONT ? 70 : SNOW ? 88 : BIG ? 62 : 40; camera.position.set(ox + Math.cos(orbit + 2.2) * or, SNOW ? 25 : BIG ? 21 : 15, oz + Math.sin(orbit + 2.2) * or); camera.lookAt(ox, SNOW ? 7 : 3, oz); camera.fov = 58; }
  else if (!me.alive && me.bd.rd) { myEye(dt); camera.fov = innerWidth < innerHeight ? 84 : 72; }
  else {
    P.dc = null; const y = me.alive ? P.eye - P.land : Math.max(.35, 1.5 - deadT * 2.2), b = Math.sin(P.bob * 2) * .028 * (1 - P.ads * .8) * (me.ground ? 1 : 0); const ln = me.alive ? P.ln || 0 : 0; camera.position.set(me.pos.x + Math.cos(P.yaw) * ln * .5, me.pos.y + y + b - Math.abs(ln) * .07, me.pos.z - Math.sin(P.yaw) * ln * .5); camera.rotation.set(P.pitch + shake * rnd(-.03, .03) + (P.reload > 0 ? P.kp || 0 : 0), P.yaw + shake * rnd(-.03, .03), me.alive ? shake * rnd(-.02, .02) - ln * .2 + (P.reload > 0 ? P.kr || 0 : 0) : Math.min(.9, deadT * 1.6));
    const base = innerWidth < innerHeight ? 84 : 72; camera.fov = g ? 2 * Math.atan(Math.tan(base * Math.PI / 360) / lerp(1, g.zoom, P.ads)) * 180 / Math.PI + (key.run ? 4 : 0) : base;
  }
  if (me.veh && me.alive) me.veh.cam(dt); sky.position.copy(camera.position); myBody(dt);
  camera.updateProjectionMatrix(); const f = V(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y)), c = started ? (me.veh ? me.pos.clone() : camera.position.clone()).addScaledVector(f, 26) : OPEN ? V(0, 0, 0) : BIG ? V(-136, 0, 110) : V(0, 0, -4); c.x = Math.round(c.x / 2) * 2; c.z = Math.round(c.z / 2) * 2; c.y = BIG ? Math.max(0, height(c.x, c.z)) : 0; if (BIG) crops(camera.position); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(SUN, 100);
  lensActive = false; vm.visible = started && !me.veh && me.alive && !over && !P.aiding && !(me.bd.getup > .3) && !!g && !(g.scope && P.ads > .85);
  if (vm.visible) {
    for (const k in vmGuns) vmGuns[k].visible = k === g.k; const G = GEO[g.k], U = vmGuns[g.k].userData, G2 = g.mag2 ? smooth(0, 1, P.magT = clamp(P.magT + (P.mag ? dt : -dt) * 3.4, 0, 1)) : 0, a = P.ads * P.ads * (3 - 2 * P.ads), rk = vmGuns[g.k].userData.rocket; if (rk && !(P.reload > 0)) rk.visible = g.ammo > 0; const pist = GUN[g.k].pist; P.rk *= Math.exp(-13 * dt); P.swayX *= Math.exp(-9 * dt); P.swayY *= Math.exp(-9 * dt); P.rn = lerp(P.rn || 0, key.run ? 1 : 0, 1 - Math.exp(-9 * dt));
    const m = Math.min(1, Math.hypot(me.vel.x, me.vel.z) / 5) * (1 - a * .85), bx = Math.sin(P.bob) * .011 * m, by = Math.abs(Math.cos(P.bob)) * .012 * m, br = Math.sin(now * 1.6) * .0022 * (1 - a * .7), hd = handle(U, g.k, g), r = 0, sw = Math.max(0, P.swap) / .45, ts = Math.max(0, P.tossT || 0) / .7;
    vm.position.set(lerp(pist ? .11 : .135, G.side || 0, a) + bx - P.swayX * (1 - a) , lerp(pist ? -.13 : -.155, -G.sight, a) - by + br + P.swayY * (1 - a) - r * .12 - sw * .3 - ts * .25 - P.rn * .03 - (P.dg = lerp(P.dg || 0, P.drag && !pist ? .16 : 0, 1 - Math.exp(-8 * dt))), lerp(pist ? -.42 : -.45, pist ? -.33 : g.scope ? -.36 : lerp(g.mag2 ? -.285 : -.245, -.195, G2), a) + P.rk * (g.sn ? .07 : .04));
    vm.rotation.set(P.rk * .05 * (1 - a * .7) - r * .35 - sw * .5 - P.rn * .22, lerp(.035, 0, a) - P.swayX * 1.4 + P.rn * .65 + r * .25, r * .45 - P.swayX * 1.5);
    P.kr = hd?.kr || 0; P.kp = hd?.kp || 0; if (hd) { vm.position.x += hd.x; vm.position.y += hd.y; vm.position.z += hd.z; vm.rotation.x += hd.rx; vm.rotation.y += hd.ry; vm.rotation.z += hd.rz; }
    lensActive = !!g.mag2 && P.magT > .85 && P.ads > .55; if (U.hinge) { U.hinge.rotation.z = -1.62 * (1 - G2); U.lens.material = lensActive ? lensOn : lensOff; U.ring2.visible = lensActive; U.front.visible = !lensActive; U.ring.visible = !lensActive; }
    const ring = vmGuns[g.k].userData.ring; if (ring) { const [y, z] = G.holo; vm.updateMatrixWorld(true); const e = tmp.set(0, 0, vm.position.z + z).applyMatrix4(tmpM.copy(vm.matrixWorld).invert()); ring.position.x = clamp(e.x * a, -.012, .012); ring.position.y = y + .049 + clamp((e.y - y - .049) * a, -.009, .009); }
  }
}
function renderLens() { // second small view for the magnifier
  lensCam.position.copy(camera.position); lensCam.quaternion.copy(camera.quaternion); const part = .0414 / ((-vm.position.z - .081) * 2 * Math.tan(gunCam.fov * Math.PI / 360)), h = Math.tan(camera.fov * Math.PI / 360) * part / cur().mag2; lensCam.fov = Math.atan(h) * 360 / Math.PI; lensCam.updateProjectionMatrix(); const k = pm.uniforms.k.value; pm.uniforms.k.value = 640 / h;
  renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(lensRT); renderer.clear(); renderer.render(scene, lensCam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = Q.every === 1; pm.uniforms.k.value = k;
}
let lodT = 0;
function setLod(m, far) { const g = (far ? LOW : FULL).get(m.geometry); if (g) m.geometry = g; }
function lods(dt) { // simpler models far away
  if ((lodT -= dt) > 0) return; lodT = .2; const c = camera.position, z = camera.fov < 45 ? 72 / camera.fov : 1; for (const s of soldiers) if (s.g?.visible) { const f = s.g.position.distanceTo(c) > Q.lod * z; setLod(s.body, f); setLod(s.gunMesh, f); if (s.pack) setLod(s.pack, f); }
  if (OPEN) cityLod(c, z); const R = Q.near * 2.2 * z; for (const b of blocks) { const far = Math.hypot(Math.max(0, Math.abs(b.x - c.x) - 100), Math.max(0, Math.abs(b.z - c.z) - 100)) > R; b.m.visible = far; for (const l of b.L) { l.m.visible = !far; if (!far) l.m.geometry = Math.hypot(l.x - c.x, l.z - c.z) > R ? l.lo : l.hi; } }
  { const k = Q.props * z * (lensActive ? 1.7 : 1); for (const p of pieces) { const q = p.b; p.m.visible = Math.hypot(q.center.x - c.x, q.center.z - c.z) - q.radius < k * p.k; } }
  for (const v of vehicles) { const f = v.pos.distanceTo(c) > Q.lod * 1.6 * z; if (v.far === f && lodT) continue; v.far = f; v.g.traverse(m => { if (m.isMesh) { setLod(m, f); if (m.geometry === GEOM.heli_in1 || m.geometry === GEOM.heli_in2) m.visible = !f; } }); }
}
const TQ = renderer.getContext().getExtension('EXT_disjoint_timer_query_webgl2'), tmQ = []; let gpuMs = 0, tqN = 0, primed = 0; // the magnifier is looked through once while the battle is starting
function render() {
  if (Q.every > 1 && ++shTick % Q.every === 0) renderer.shadowMap.needsUpdate = true; const gl = renderer.getContext(); let q = null;
  if (TQ) { while (tmQ.length && gl.getQueryParameter(tmQ[0], gl.QUERY_RESULT_AVAILABLE)) { const o = tmQ.shift(), t = gl.getQueryParameter(o, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(o); if (!gl.getParameter(TQ.GPU_DISJOINT_EXT) && t > .2 && t < 400) gpuMs = gpuMs ? lerp(gpuMs, t, .25) : t; } if (++tqN % 3 === 0 && tmQ.length < 4 && !gl.isContextLost()) { q = gl.createQuery(); gl.beginQuery(TQ.TIME_ELAPSED_EXT, q); } }
  if (lensActive && vm.visible) renderLens(); else if (primed < 2 && started && vm.visible && cur()?.mag2) { primed++; renderLens(); } renderer.setRenderTarget(viewRT); renderer.clear(); renderer.render(scene, camera); if (vm.visible) { const w = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.clearDepth(); renderer.render(gunScene, gunCam); renderer.shadowMap.autoUpdate = w; }
  renderer.setRenderTarget(null); renderer.render(postS, postC); if (q) { gl.endQuery(TQ.TIME_ELAPSED_EXT); tmQ.push(q); }
}
/* the size of the picture follows the video card: about 60 frames a second come first, then sharpness */
let paceT = 0, paceN = 0, paceS = 0, calm = 0, hard = 0, wait = 3, sure = 0;
function pace(raw) {
  if (document.hidden || raw > .5) { paceT = paceN = 0; return; } paceT += raw; paceN++; if (paceT < .7) return; const ms = paceT / paceN * 1000; paceT = paceN = 0; if ((wait -= .7) > 0) return;
  const top = Math.min(dpr(), Q.ratio), low = minRatio(), was = ratio, g = TQ && gpuMs ? gpuMs : 0; let k = 1;
  if (g) { if (g > 14.2 && ms > 17.6) k = Math.max(.82, Math.sqrt(12.6 / g)); else if (g < 9.6 && ms < 19) k = 1.06; }
  else if (ms > 19.5) { k = .9; calm = 0; if (sure && now - sure < 12) hard += 6; } else if (ms < 17.4 && ++calm > 5 + hard) { k = 1.06; calm = 0; sure = now; }
  ratio = clamp(ratio * k, low, top); if (Math.abs(ratio - was) > .012) { resize(); return; } ratio = was;
  if (auto && k < 1 && ratio <= low * 1.02 && ms > 26 && gfx !== 'low') { if (++paceS > 3) { paceS = 0; wait = 3; gpuMs = 0; setGfx(gfx === 'high' ? 'mid' : 'low'); saved.autoQ = gfx; save(); } } else paceS = 0;
}
let last = 0, slow = 0, frames = 0, manual = false, fpsEl = null, fpsN = 0, fpsT = 0;
addEventListener('keydown', e => { if (e.code !== 'F3') return; e.preventDefault(); if (fpsEl) { fpsEl.remove(); fpsEl = null; return; } fpsEl = document.createElement('div'); fpsEl.style.cssText = 'position:fixed;left:50%;bottom:6px;transform:translateX(-50%);z-index:9;font:14px sans-serif;color:#fff;background:rgba(0,0,0,.55);padding:3px 8px;border-radius:4px;pointer-events:none'; document.body.append(fpsEl); });
/* ---------- online: one player's browser runs the battle, the others mirror it ---------- */
const VER = 5, HZ = .085, GK = Object.keys(GUN), CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', CI = Object.fromEntries([...CH].map((c, i) => [c, i]));
const enc = (v, n) => { v = clamp(Math.round(v) || 0, 0, 64 ** n - 1); let s = ''; while (n--) { s = CH[v & 63] + s; v = Math.floor(v / 64); } return s; };
const dec = (s, i, n) => { let v = 0; for (let k = 0; k < n; k++) v = v * 64 + (CI[s[i + k]] ?? 0); return v; };
const NO = SNOW ? 5300 : 700, NK = SNOW ? 24 : 180, e3 = v => enc((v + NO) * NK, 3), d3 = (s, i) => dec(s, i, 3) / NK - NO, // on the 120 km map the same nine letters are shared differently: 20 bits for x and z, 14 for the height; 1.6 cm in the middle, 13 cm far out
  pX = v => { const a = Math.abs(v); return 524288 + Math.sign(v) * Math.min(524287, Math.round(a < 900 ? a * 64 : 57600 + (a - 900) * 7.8)); }, uX = n => { const v = n - 524288, a = Math.abs(v); return Math.sign(v) * (a < 57600 ? a / 64 : 900 + (a - 57600) / 7.8); }, pY = v => { const a = Math.abs(v); return 8192 + Math.sign(v) * Math.min(8191, Math.round(a < 100 ? a * 48 : 4800 + (a - 100) * 4)); }, uY = n => { const v = n - 8192, a = Math.abs(v); return Math.sign(v) * (a < 4800 ? a / 48 : 100 + (a - 4800) / 4); },
  eP = FRONT ? p => { const x = pX(p.x || 0), y = pY(p.y || 0), z = pX(p.z || 0); return enc(x >> 2, 3) + enc((x & 3) << 16 | y << 2 | z >> 18, 3) + enc(z & 262143, 3); } : p => e3(p.x) + e3(p.y) + e3(p.z), dP = FRONT ? (s, i) => { const a = dec(s, i, 3), b = dec(s, i + 3, 3), c = dec(s, i + 6, 3); return V(uX(a << 2 | b >> 16), uY(b >> 2 & 16383), uX((b & 3) << 18 | c)); } : (s, i) => V(d3(s, i), d3(s, i + 3), d3(s, i + 6)), eA = a => enc((wrap(a || 0) + Math.PI) / 6.28319 * 4095, 2), dA = (s, i) => dec(s, i, 2) / 4095 * 6.28319 - Math.PI;
const cleanName = n => String(n ?? '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 14) || 'Игрок', num = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : a, vec = a => Array.isArray(a) ? V(num(a[0], -60300, 60300), num(a[1], -900, 900), num(a[2], -60300, 60300)) : V();
const near2 = a => a.toArray().map(v => Math.round(v * 100) / 100), team1 = soldiers.filter(s => s.team === 1).length;
const L = id => id === 0 ? (NET.guest ? soldiers[NET.slot] : me) : id === NET.slot && NET.guest ? me : soldiers[id] || null; // network number -> local soldier
const S = s => !s || s.id === undefined ? 63 : !NET.guest ? s.id : s.me ? NET.slot : s.id === NET.slot ? 0 : s.id;
soldiers.forEach((s, i) => { s.id = i; s.bn = s.name; s.bt = s.team; });
function ev(...a) { if (!NET.on) return; NET.evs.push({ t: performance.now(), a: [++NET.seq, ...a] }); }
function shotEv(a, b) { if (!NET.on || NET.replay || !NET.by || NET.guest && !NET.by.me) return; const by = NET.by; NET.shots.push(eP(a) + eP(b) + enc(S(by), 1) + enc(NET.gun ?? (by.me ? GK.indexOf(cur()?.k) : GK.indexOf(by.gun)), 1)); NET.shotSeq++; if (NET.shots.length > 44) NET.shots.shift(); }
function tag(s, text) { if (s.tagText === text) return; s.tagText = text; if (s.tag) { s.g.remove(s.tag); s.tag.material.map.dispose(); s.tag.material.dispose(); s.tag = null; } if (!text || !s.g) return; const c = document.createElement('canvas'); c.width = 256; c.height = 48; const g = c.getContext('2d'); g.font = '600 30px system-ui,sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(20,16,20,.8)'; g.strokeText(text, 128, 35); g.fillStyle = '#ffe27a'; g.fillText(text, 128, 35); const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, sizeAttenuation: false, fog: false })); m.scale.set(.27, .0506, 1); m.position.y = 2.42; m.renderOrder = 9; m.visible = s.team === me.team; s.g.add(m); s.tag = m; }
function setTeam(s, t) { s.team = t; if (s.g) { s.body.material = MEN[t]; s.canopy.material.color.set(t === 1 ? '#c9d6c0' : '#d8b48a'); } }
function sides() { // marks and names are shown over the soldiers of your own team only
  for (const s of soldiers) { if (s.me) continue; const t = NET.guest && s.id === NET.slot ? NET.hostTeam || 1 : s.bt; if (s.team !== t) setTeam(s, t); const own = s.team === me.team; s.mk.material = s.down > 0 ? downMat : markOf(s); s.mk.visible = own && (s.alive || s.down > 0); s.mark = own ? s.mk : null; if (s.tag) s.tag.visible = own; }
}
function myTeam(t) { // take a side; in a room the host seats you there
  saved.team = t; save(); if (NET.guest) return; if (me.team === t) return; const v = me.veh; if (v?.driver === me) { v.driver = null; if (v.fly) v.abandoned = true; } stand(me); me.veh = null; me.chute = false; me.team = t; me.alive = false; me.respawn = 0; deadT = 0; killer = null; dest = 'base'; sides(); if (playing) openMenu(); netUi();
}
function pose(s, dt, sp, cr) { // legs of a soldier whose moves come over the network
  if (s.pos && sp > 1) { const k = Math.floor(s.phase / Math.PI); if (k !== s.fk) { s.fk = k; footfall(s); } }
  s.phase += sp * dt * 2.1; const b = s.bones, w = Math.sin(s.phase) * Math.min(sp * .19, .85), c = Math.cos(s.phase) * Math.min(sp * .22, 1); b[1].rotation.x = w + (cr ? .95 : 0); b[2].rotation.x = -w + (cr ? .95 : 0); b[3].rotation.x = -Math.max(0, c) - (cr ? 1.7 : .06); b[4].rotation.x = -Math.max(0, -c) - (cr ? 1.7 : .06); s.r.position.y = cr ? -.36 : -Math.abs(w) * .06; s.ln = lerp(s.ln || 0, s.lt || 0, 1 - Math.exp(-12 * dt)); s.r.rotation.set(0, 0, -s.ln * .255); b[1].rotation.z = b[2].rotation.z = s.ln * .2;
}
function glide(o, p, jump) { o.ia ||= V(); o.ib ||= V(); if (!o.it || o.pos.distanceTo(p) > jump) { o.pos.copy(p); o.ia.copy(p); } else o.ia.copy(o.pos); o.ib.copy(p); const t = performance.now(); o.gap = clamp(lerp(o.gap || HZ * 1000, t - (o.it || t - 90), .2), 60, 260); o.it = t; }
const gk = o => clamp((performance.now() - o.it) / (o.gap * 1.15), 0, 1.25);
function setGun(s, i) { const k = GK[i] || 'mk18s'; if (s.gun !== k) { s.gun = k; s.gunMesh.geometry = GEO[k].geo; } }
const encV = v => eP(v.g.position) + eA(v.g.rotation.x) + eA(v.g.rotation.y) + eA(v.g.rotation.z) + eA(v.T?.rotation.y) + eA(v.G?.rotation.x) + enc(Math.max(v.hp, 0) / v.max * 63, 1) + enc((v.dead ? 1 : 0) | (v.hidden ? 2 : 0) | (v.fly ? 4 : 0) | (v.manned ? 8 : 0) | (v.abandoned ? 16 : 0), 1) + enc(v.driver ? S(v.driver) : 63, 1) + enc((v.spin || 0) * 63, 1), VL = 23;
function decV(s, i) { return { p: dP(s, i), r: [dA(s, i + 9), dA(s, i + 11), dA(s, i + 13)], T: dA(s, i + 15), G: dA(s, i + 17), hp: dec(s, i + 19, 1) / 63, fl: dec(s, i + 20, 1), drv: dec(s, i + 21, 1), spin: dec(s, i + 22, 1) / 63 }; }
function takeV(v, w) { glide(v, w.p, 30); v.ra = [v.g.rotation.x, v.g.rotation.y, v.g.rotation.z, v.T?.rotation.y || 0, v.G?.rotation.x || 0]; v.rb = [...w.r, w.T, w.G]; v.w = w; }
function moveV(v, dt) { // place a vehicle driven on another computer
  if (!v.rb) return; const k = gk(v), old = tmp2.copy(v.pos), a = i => v.ra[i] + wrap(v.rb[i] - v.ra[i]) * Math.min(k, 1); v.pos.lerpVectors(v.ia, v.ib, k); const dx = v.pos.x - old.x, dy = v.pos.y - old.y, dz = v.pos.z - old.z, sp = Math.hypot(dx, dy, dz) / Math.max(dt, .001);
  v.g.position.copy(v.pos); v.g.rotation.set(a(0), a(1), a(2), 'YXZ'); v.yaw = v.g.rotation.y; v.ph = v.g.rotation.x; v.roll = v.g.rotation.z; if (v.T) { v.T.rotation.y = a(3); v.tur = v.yaw + a(3); } if (v.G) v.G.rotation.x = a(4); v.fly = !!(v.w.fl & 4);
  if (v.kind === 'heli') { v.spin = v.w.spin; v.rot.rotation.y += dt * 38 * v.spin; v.tail.rotation.x += dt * 50 * v.spin; v.disc.visible = v.spin > .6; v.vel.set(dx, dy, dz).divideScalar(Math.max(dt, .001)); } else if (v.kind === 'jet') { v.burn.visible = v.fly; v.gear.visible = !v.fly; v.speed = lerp(v.speed, sp, .1); v.dir.set(-Math.sin(v.yaw) * Math.cos(v.ph), Math.sin(v.ph), -Math.cos(v.yaw) * Math.cos(v.ph)); } else { v.sp = lerp(v.sp, sp, .2); for (const w of v.rims || []) w.r.rotation.x -= v.sp * dt / .5; }
  v.sync();
}
function shotsIn(st, arr, by) { // [number of the first shot, packed shots]
  if (!Array.isArray(arr) || typeof arr[1] !== 'string') return; const n = Math.floor(arr[1].length / 20), a = num(arr[0], 0, 1e9); if (st.ss === undefined) st.ss = a + n; for (let i = Math.max(0, st.ss - a); i < n; i++) { const o = i * 20, p = dP(arr[1], o), q = dP(arr[1], o + 9), id = dec(arr[1], o + 18, 1), g = dec(arr[1], o + 19, 1), s = by || L(id); if (!by && id === NET.slot) continue; NET.by = s; NET.gun = g; tracer(p, q); NET.gun = undefined; puff(p, V(), '#ffc860', .55, .05); const c = height(q.x, q.z); impact(q, V(0, 1, 0), Math.abs(q.y - c) < .3 ? 'dirt' : 'stone'); const G = GUN[GK[g]]; G ? gunSound(GK[g], p) : sfx('mg', p, 1, { ref: 16, echo: .12 }); if (s) s.shown = now; } st.ss = Math.max(st.ss, a + n);
}
function eventsIn(st, list, f) { if (!Array.isArray(list)) return; if (st.es === undefined) st.es = Math.max(0, ...list.map(e => +e?.[0] || 0)); for (const e of list) if (Array.isArray(e) && e[0] > st.es) { st.es = e[0]; try { f(e.slice(1)); } catch (x) { console.warn('net event', x); } } }
const pack = lim => { const t = performance.now(); NET.evs = NET.evs.filter(e => t - e.t < 1800); let n = 0; const o = []; for (const e of NET.evs) { n += JSON.stringify(e.a).length * 1.3 + 1; if (n > lim) break; o.push(e.a); } return o; };

/* --- the player who created the room --- */
function roster() { // who is a friend, who is a bot, who sits this one out
  let a = 0, b = 0; for (const s of soldiers) { if (s.me) continue; const on = s.net ? true : s.team === 1 ? a++ < NET.b1 : b++ < NET.b2; if (on === !s.off) continue; s.off = !on; stand(s); if (s.off) { if (s.veh) { const v = s.veh; v.riders = v.riders.filter(q => q !== s); if (v.driver === s) v.driver = null; if (!v.riders.length) { v.manned = false; v.crew = v.ghost; } else v.crew = v.riders[0]; } s.veh = s.board = null; s.alive = false; s.g.visible = false; } else { s.alive = false; s.fall = 9; s.respawn = rnd(.2, 2); } }
}
const wants = q => q?.tm === 2 ? 2 : 1;
function seat(p) { const w = wants(p.presence), free = soldiers.filter(s => s.team === w && !s.me && !s.net), s = free.reverse().find(s => s.off) || free[0]; if (!s) return; s.off = true; if (s.veh) { const v = s.veh; v.riders = v.riders.filter(q => q !== s); if (!v.riders.length) { v.manned = false; v.crew = v.ghost; } else v.crew = v.riders[0]; } Object.assign(s, { net: { peer: p.peer }, off: false, veh: null, board: null, alive: false, fall: 9, life: -1, hp: 0, it: 0, kills: 0, deaths: 0, score: 0, target: null }); stand(s); s.g.visible = false; s.canopy.visible = false; roster(); netUi(); return s; }
function unseat(s) { stand(s); if (s.veh?.driver === s) { s.veh.driver = null; if (s.veh.fly) s.veh.abandoned = true; } s.net = null; s.name = s.bn; setRole(s, s.bk); tag(s, ''); s.veh = null; s.alive = false; s.g.visible = false; s.off = true; s.hid = s.cr = false; s.ln = s.lt = 0; s.r.rotation.z = 0; s.r.position.y = 0; roster(); netUi(); }
function hostIn() {
  const t = performance.now(); for (const p of NET.room.peers()) {
    if (p.sameTab || p.kind !== 'viewer') continue; const q = p.presence; if (!q || q.h || typeof q.q !== 'string') continue; let s = soldiers.find(s => s.net?.peer === p.peer); if (s && s.team !== wants(q) && soldiers.some(o => o.team !== s.team && !o.me && !o.net)) { unseat(s); s = null; } s ||= seat(p); if (!s) continue; const st = s.net; st.seen = t; if (st.last === q) continue; st.last = q;
    setRole(s, KN[q.r] || ''); const n = cleanName(q.n); if (s.name !== n) { s.name = n; tag(s, n); netUi(); } const a = q.q; if (a.length < 16) continue; const fl = dec(a, 11, 2); st.s = { p: dP(a, 0), yaw: dA(a, 9), alive: fl & 1, cr: !!(fl & 2), chute: !!(fl & 4), hid: !!(fl & 8), drv: !!(fl & 16), lt: fl & 32 ? -1 : fl & 64 ? 1 : 0, low: !!(fl & 128), gun: dec(a, 13, 1), life: dec(a, 14, 1), veh: dec(a, 15, 1) }; st.w = typeof q.w === 'string' && q.w.length >= VL ? decV(q.w, 0) : null;
    if (st.s.alive && st.s.life !== s.life && !over) { if (s.down > 0) { s.down = -1; finish(s); } stand(s); s.life = st.s.life; s.alive = true; s.hp = 100; s.since = 9; s.it = 0; s.fall = 0; s.veh = null; s.r.rotation.set(0, 0, 0); if (s.mark) s.mark.visible = true; }
    if (s.alive && st.s.life === s.life) { glide(s, st.s.p, 14); setGun(s, st.s.gun); s.cr = st.s.cr; s.lt = st.s.lt; s.hid = st.s.hid; if (st.w && s.veh?.driver === s) takeV(s.veh, st.w); }
    eventsIn(st, q.e, e => guestDid(s, e)); shotsIn(st, q.t, s);
  }
  for (const s of soldiers) if (s.net && t - s.net.seen > 4000 && !NET.room.peers().some(p => p.peer === s.net.peer)) unseat(s);
}
function guestDid(s, e) { // what a friend's browser says he did; never trusted beyond what a player can do
  const [k, a, b, c, d, f] = e;
  if (k === 'h') { const q = L(num(a, 0, 63)); if (q && s.life >= 0 && (q === s ? c === 'Падение' : q.team !== s.team)) hurt(q, num(b, 0, 250), s, String(c).slice(0, 24), !!d, s.pos.clone()); }
  else if (k === 'v') { const v = vehicles[num(a, 0, 63)]; if (v && (v.team !== s.team || v.driver === s)) hurtVeh(v, num(b, 0, v.driver === s ? 9999 : 60), v.driver === s ? null : s); }
  else if (k === 'o') { const q = barrels[num(a, 0, 999)]; if (q) hitBarrel(q, num(b, 0, 100), s); }
  else if (k === 'l' && SHELL[a]) { if (s.alive || s.fall < 1) launch(vec(b), vec(c).clampLength(1, 240), s, a, vehicles[d]); }
  else if (k === 'n') { if (s.alive || s.fall < 1) throwNade(vec(a), vec(b).clampLength(0, 40), s, num(c, 0, 2)); }
  else if (k === 'b') breakAt(vec(a), .32, s);
  else if (k === 'r') { const q = L(num(a, 0, 63)); if (q && q !== s && s.alive && !s.veh && q.down > 0 && q.team === s.team && !(s.rt > now) && neckOf(q).distanceTo(s.pos) < 4.5) { s.rt = now + 1.2; s.tow = null; revive(q, s); } }
  else if (k === 'g') { const q = L(num(a, 0, 63)); s.tow = q && q !== s && s.alive && !s.veh && q.down > 0 && q.team === s.team && neckOf(q).distanceTo(s.pos) < 4.5 ? q : null; }
  else if (k === 'u') { if (s.down > 0) { s.down = -1; finish(s); } }
  else if (k === 'i') { const p = vec(a); if (s.alive && KN[b] && !(s.kt > now) && p.distanceTo(s.pos) < 8) { s.kt = now + 12; putKit(KN[b], p, s); } }
  else if (k === 'z') { const o = L(num(a, 0, 63)), q = o && o !== s && kits.find(q => q.by === o && q.kind === 'ammo' && q.team === s.team); if (q && !(s.zt > now) && q.pos.distanceTo(s.pos) < 8) { s.zt = now + .8; award(o, 20, 1); } }
}
function netMan(s, dt) { // a friend on the host's field
  const st = s.net.s; if (!s.alive) return s.down > 0 ? downStep(s, dt) : lie(s, dt); if (!st || !s.it) return; s.since += dt; if (s.since > 5 && s.hp < 100) s.hp = Math.min(100, s.hp + 14 * dt);
  const v = vehicles[st.veh]; if (st.life === s.life) { if (s.veh && s.veh !== v) { const o = s.veh; if (o.driver === s) { o.driver = null; if (o.fly) { o.abandoned = true; o.fallV = 0; for (const q of [...o.riders]) o.drop(q, true); } } s.veh = null; } if (v && !v.dead && v.team === s.team) { s.veh = v; if (st.drv && v.empty) { v.driver = s; v.warn = ''; } } }
  if (s.veh) { s.g.visible = false; s.pos.copy(s.veh.pos); if (s.veh.driver === s && s.veh.w) moveV(s.veh, dt); return; }
  const x = s.pos.x, z = s.pos.z; s.pos.lerpVectors(s.ia, s.ib, gk(s)); s.vel.set((s.pos.x - x) / dt, 0, (s.pos.z - z) / dt); s.yaw += wrap(st.yaw - s.yaw) * Math.min(1, dt * 14); s.chute = st.chute; s.canopy.visible = st.chute; s.g.visible = true; s.g.position.copy(s.pos); s.g.rotation.y = s.yaw; if (s.getup > 0) bindBones(s); pose(s, dt, Math.min(8, Math.hypot(s.vel.x, s.vel.z)), s.cr); riseStep(s, dt); if (s.tow) { if (!(s.tow.down > 0) || neckOf(s.tow).distanceTo(s.pos) > 5) s.tow = null; else haul(s.tow, s, dt); }
}
function hostOut() {
  let a = '', v = ''; for (const s of soldiers) { const ride = s.veh && !(s.g && s.g.visible && !s.net), p = ride || !s.g || !s.veh ? s.pos : s.g.position, fl = (s.alive ? 1 : 0) | (s.me ? P.crouch : s.cr) << 1 | (s.chute ? 4 : 0) | (ride ? 8 : 0) | (s.off ? 16 : 0) | (s.veh && !ride ? 32 : 0) | ((s.me ? P.ln : s.lt) < -.5 ? 64 : (s.me ? P.ln : s.lt) > .5 ? 128 : 0) | (s.down > 0 ? 256 : 0) | (s.pulled > 0 ? 512 : 0); a += eP(p) + eA(s.me ? P.yaw : s.yaw) + enc(fl, 2) + enc(Math.max(0, GK.indexOf(s.me ? cur()?.k : s.gun)), 1) + enc(s.alive ? Math.max(1, s.hp * .63) : s.down > 0 ? 1 + s.down / DOWN * 62 : 0, 1) + enc(s.life ?? 0, 1); }
  for (const q of vehicles) v += encV(q); NET.n++; const o = { h: VER, map: MAP, s: a, v, f: FLAGS.map(f => enc((f.cap + 1) * 31.5, 1) + f.own + enc(f.n1 || 0, 1) + enc(f.n2 || 0, 1)).join(''), k: [Math.ceil(tickets[1]), Math.ceil(tickets[2]), over ? 1 : 0, NET.ep], e: pack(820), t: [NET.shotSeq - NET.shots.length, NET.shots.join('')], p: [[0, me.name, '', me.team, KN.indexOf(P.kit || '')], ...soldiers.filter(s => s.net).map(s => [s.id, s.name, s.net.peer, 0, KN.indexOf(s.role || '')])] };
  const B1 = Math.max(0, NET.brk.length - 14); o.b = [B1, NET.brk.slice(B1).join('')]; if (NET.n % 5 === 0) { NET.pg = NET.pg * 30 < NET.brk.length - 30 ? NET.pg + 1 : 0; o.bh = [NET.pg * 30, NET.brk.slice(NET.pg * 30, NET.pg * 30 + 30).join('')]; } if (NET.n % 9 === 0) { o.c = soldiers.map(s => enc(s.kills, 2) + enc(s.deaths, 2) + enc(s.score, 3)).join(''); o.r = barrels.map(b => b.box.dead ? 1 : 0).join(''); }
  if (NET.epS !== NET.ep) { NET.epS = NET.ep; o.bh = [0, '']; NET.pg = 0; }
  if (JSON.stringify(o).length > 2900) o.t = [NET.shotSeq - Math.min(16, NET.shots.length), NET.shots.slice(-16).join('')]; // stay under the size limit
  NET.room.presence(o).catch(netErr);
}

/* --- a friend who joined by code --- */
function guestIn() {
  const t = performance.now(), ps = NET.room.peers(), h = ps.find(p => p.peer === NET.hostPeer) || (!NET.hostPeer && ps.find(p => !p.sameTab && p.presence?.h)); if (!h) { if (NET.hostPeer && t - NET.seen > 6000) netStop('Хозяин вышел из комнаты.'); return; } NET.hostPeer = h.peer; NET.seen = t; const q = h.presence, st = NET.st; if (st.last === q || !q.h) return; st.last = q;
  if (q.h !== VER) return netStop('У вас и у друга разные версии игры. Обновите страницу оба.'); if (q.map !== MAP) { if (!MAPS[q.map]) return netStop('Карта комнаты не найдена.'); saved.map = q.map; saved.join = { code: NET.code, t: Date.now() }; save(); netMsg('Загружаю карту комнаты…'); NET.on = false; setTimeout(() => location.reload(), 300); return; }
  if (!NET.my) NET.my = ps.find(p => p.sameTab)?.peer; const mine = (Array.isArray(q.p) ? q.p : []).find(e => e[2] === NET.my); if (!mine) { netMsg('Ждём место в отряде…'); return; }
  const ht = q.p[0]?.[3] === 2 ? 2 : 1; if (NET.slot !== mine[0]) { NET.slot = num(mine[0], 1, soldiers.length - 1); NET.hostTeam = ht; me.team = soldiers[NET.slot].bt; dest = 'base'; killer = null; for (const s of soldiers) if (!s.me) s.it = 0; netMsg(''); fresh(); sides(); NET.names = null; menu(); } else if (ht !== NET.hostTeam) { NET.hostTeam = ht; sides(); NET.names = null; }
  const names = new Map(q.p.map(e => [e[0], cleanName(e[1])])), roles = new Map(q.p.map(e => [e[0], KN[e[4]] || ''])); for (let i = 0; i < soldiers.length; i++) { const s = L(i), n = names.get(i); if (s.me) continue; s.name = n || soldiers[i].bn; setRole(s, roles.get(i) ?? soldiers[i].bk ?? ''); tag(s, n || ''); } const key2 = [...names.values()].join(); if (NET.names !== key2) { NET.names = key2; NET.list = [...names].map(([i, n]) => [n + (i === NET.slot ? ' (вы)' : ''), i ? soldiers[i].bt : ht]); netUi(); }
  if (Array.isArray(q.k)) { if (NET.ep !== q.k[3]) { if (NET.ep !== null) fresh(); NET.ep = q.k[3]; menu(); } tickets = { 1: num(q.k[0], 0, 999), 2: num(q.k[1], 0, 999) }; if (q.k[2] && !over) { over = true; openMenu(); } else if (!q.k[2] && over) { over = false; menu(); } }
  const a = q.s; if (typeof a === 'string') for (let i = 0; i < soldiers.length && (i + 1) * 16 <= a.length; i++) { const o = i * 16, s = L(i), fl = dec(a, o + 11, 2), hp = dec(a, o + 14, 1) / .63, life = dec(a, o + 15, 1);
    const dn = !!(fl & 256), left = Math.max(.1, (dec(a, o + 14, 1) - 1) / 62 * DOWN);
    if (s.me && me.down > 0 && life === NET.life) { if (fl & 1) { getUp(me); me.alive = true; me.pos.copy(dP(a, o)); me.vel.set(0, 0, 0); me.hp = hp; me.since = 0; meUp(); } else if (dn) { me.down = left; me.pulled = fl & 512 ? .4 : 0; me.np = dP(a, o); } else { me.down = 0; guestDie(); } continue; }
    if (s.me) { if (me.alive && life === NET.life) { if (!(fl & 1)) { if (dn) guestDown(left); else guestDie(); } else { if (hp < me.hp - 2) { P.hurt = Math.min(1, (P.hurt || 0) + (me.hp - hp) / 45); sfx('flesh', null, .7); shake = Math.max(shake, .22); } me.hp = hp; } } continue; }
    const al = !!(fl & 1); s.off = !!(fl & 16); if (al && !s.alive) { s.it = 0; if (s.down > 0 && s.rd) getUp(s); else stand(s); s.fall = 0; if (s.mark) s.mark.visible = true; }
    if (dn && !s.rd && !s.off) { if (!s.alive) { s.pos.copy(dP(a, o)); s.g.position.copy(s.pos); s.vel.set(0, 0, 0); } s.g.visible = true; knock(s, null, '', false); } else if (!al && s.alive) { s.fall = 0; if (s.g.visible && !s.veh) ragStart(s, ...pushOf(s, null, '', false)); if (s.mark) s.mark.visible = false; } else if (!al && !dn && s.down > 0) { s.down = 0; s.fall = 0; if (s.mk) s.mk.visible = false; }
    if (dn) { s.down = left; s.pulled = fl & 512 ? .4 : 0; glide(s, dP(a, o), 14); } s.alive = al; s.hp = al ? hp : 0; if (al) { glide(s, dP(a, o), 14); s.yw = dA(a, o + 9); setGun(s, dec(a, o + 13, 1)); } s.cr = !!(fl & 2); s.lt = fl & 64 ? -1 : fl & 128 ? 1 : 0; s.chute = !!(fl & 4); s.ride = !!(fl & 8); s.sit = !!(fl & 32); s.veh = s.ride || s.sit ? NET : null; }
  if (typeof q.v === 'string') vehicles.forEach((v, i) => { if ((i + 1) * VL > q.v.length) return; const w = decV(q.v, i * VL), dead = !!(w.fl & 1); v.hp = w.hp * v.max; v.hidden = !!(w.fl & 2); v.g.visible = !v.hidden; if (dead !== !!v.dead) { v.dead = dead; v.paint(dead); if (!dead) { v.it = 0; v.fly = false; } }
    if (me.veh === v && v.driver === me && !dead) { if (w.drv !== NET.slot) { v.bad = (v.bad || 0) + 1; if (v.bad > 22) { v.bad = 0; v.driver = w.drv < 63 ? L(w.drv) : null; v.manned = !!(w.fl & 8); } } else v.bad = 0; return; }
    v.manned = !!(w.fl & 8); v.driver = w.drv < 63 && w.drv !== NET.slot ? L(w.drv) : null; takeV(v, w); });
  if (typeof q.f === 'string') FLAGS.forEach((f, i) => { const o = i * 4, own = +q.f[o + 1] || 0; f.cap = dec(q.f, o, 1) / 31.5 - 1; f.n1 = dec(q.f, o + 2, 1); f.n2 = dec(q.f, o + 3, 1); if (own !== f.own) { if (own) { beep(own === me.team ? 880 : 330, .12, .3, 'triangle'); if (own === me.team && me.alive && Math.hypot(me.pos.x - f.x, me.pos.z - f.z) < f.r) points(200, `Точка ${f.id} захвачена`); } f.own = own; if (!playing) menu(); } });
  for (const [b, quiet] of [[q.b, 0], [q.bh, 1]]) if (Array.isArray(b) && typeof b[1] === 'string') for (let i = 0; (i + 1) * 10 <= b[1].length; i++) { const n = b[0] + i; if (NET.done.has(n)) continue; NET.done.add(n); NET.quiet = quiet; breakAt(dP(b[1], i * 10), dec(b[1], i * 10 + 9, 1) / 20); NET.quiet = 0; }
  if (typeof q.c === 'string') soldiers.forEach((_, i) => { const s = L(i), o = i * 7; s.kills = dec(q.c, o, 2); s.deaths = dec(q.c, o + 2, 2); s.score = dec(q.c, o + 4, 3); }); if (typeof q.r === 'string') barrels.forEach((b, i) => { const d = q.r[i] === '1'; if (d !== !!b.box.dead) { b.box.dead = d; b.o.visible = !d; } });
  NET.replay = 1; try { eventsIn(st, q.e, hostSaid); shotsIn(st, q.t); } finally { NET.replay = 0; }
}
function hostSaid(e) {
  const [k, a, b, c, d, f] = e; if (k === 'k') { const by = a < 63 ? L(a) : null, s = L(b); if (!s) return; if (s.me) { if (me.alive) NET.killer = by; else { killer = by && by !== me ? by : null; menu(); } } if (by?.me && !s.me) { points(d ? 125 : 100, `${d ? 'В голову' : 'Убит'}: ${s.name}`); $('hit').style.cssText = 'opacity:1;stroke:#ff4a30'; P.hitT = .4; beep(620, .1, .16, 'triangle'); } feed(by === s ? null : by, String(c).slice(0, 24), s, d); }
  else if (k === 'd') { if (a === NET.slot) { P.dirA = Math.atan2(-(b - me.pos.x), -(c - me.pos.z)); P.dirT = 1.1; } }
  else if (k === 'l') { if (c !== NET.slot && SHELL[a]) launch(vec(b), vec(f), L(c), a, vehicles[d]); }
  else if (k === 'n') { if (c !== NET.slot) throwNade(vec(a), vec(b), L(c), num(d, 0, 2)); }
  else if (k === 'i') { if (c !== NET.slot && KN[b] && L(c)) putKit(KN[b], vec(a), L(c)); }
  else if (k === 'q') { if (a === NET.slot) points(num(b, 0, 100), KTXT[c] || ''); }
  else if (k === 'e') { if (!(b === NET.slot && c)) explode(vec(a), null, 0, num(d, 1, 12), 0); }
  else if (k === 'x') { if (a === NET.slot) points(250, vehicles[b]?.name + (vehicles[b]?.air ? ' сбит' : ' подбит')); }
}
function guestDown(left) { const by = NET.killer && NET.killer !== me ? NET.killer : null; me.alive = false; me.hp = 0; me.veh = null; me.chute = false; killer = by; NET.killer = null; me.np = null; knock(me, by ? by.pos : null, '', false); me.down = left; }
function guestDie() { if (!me.veh && !me.bd.rd) ragStart(me, ...pushOf(me, NET.killer && NET.killer !== me ? NET.killer.pos : null, '', false)); me.down = 0; me.alive = false; me.hp = 0; me.veh = null; me.chute = false; me.respawn = rnd(5, 8); killer = NET.killer && NET.killer !== me ? NET.killer : null; NET.killer = null; deadT = 0; fire = aim = false; $('scope').hidden = true; }
function fresh() { // a new battle or a new room: tidy the field
  for (const s of soldiers) stand(s); P.drag = P.mate = null; over = false; xpFight = 0; xpTwice = false; repair(); NET.done = new Set(); NET.brk = []; NET.pg = 0; for (const n of nades.splice(0)) scene.remove(n.m); for (const q of shots.splice(0)) scene.remove(q.m); clearKits(); clouds.length = fires.length = 0; me.alive = false; me.veh = null; me.chute = false; me.respawn = 0; deadT = 0; if (playing) openMenu();
}
function guestSim(dt) {
  for (const v of vehicles) { if (v.driver === me && me.veh === v) { for (const w of v.weapons) { w.cool -= dt; if (w.max && w.n <= 0 && (w.rl = (w.rl ?? 6) - dt) <= 0) { w.n = w.max; w.rl = 6; } } continue; } if (v.it) moveV(v, dt); if (v.dead && !v.hidden && Math.random() < dt * 9) puff(V(v.pos.x + rnd(-1, 1), v.pos.y + 1.6, v.pos.z + rnd(-1, 1)), V(.6, 2.2, .3), '#3d322c', 1.2, 3.2, .9, 0, .55); }
  for (const s of soldiers) { if (s.me) continue; if (s.off) { s.g.visible = false; continue; } if (!s.alive) { if (s.down > 0) { if (s.it) s.pos.lerpVectors(s.ia, s.ib, Math.min(1, gk(s))); s.fall += dt; ragStep(s, dt, s.pulled > 0 ? s.pos : null); } else lie(s, dt); continue; } if (!s.it) continue; const x = s.pos.x, z = s.pos.z; s.pos.lerpVectors(s.ia, s.ib, gk(s)); s.vel.set((s.pos.x - x) / dt, 0, (s.pos.z - z) / dt); s.yaw += wrap(s.yw - s.yaw) * Math.min(1, dt * 14); s.g.visible = !s.ride; s.canopy.visible = s.chute; s.g.position.copy(s.pos); s.g.rotation.y = s.yaw; if (s.getup > 0) bindBones(s); pose(s, dt, s.sit ? 0 : Math.min(8, Math.hypot(s.vel.x, s.vel.z)), s.cr); riseStep(s, dt); }
  if (me.down > 0 && me.np && me.pulled > 0) me.pos.lerp(me.np, 1 - Math.exp(-10 * dt));
}
function guestOut() {
  const vi = me.veh ? vehicles.indexOf(me.veh) : 63, d = me.veh && me.veh.driver === me, fl = (me.alive ? 1 : 0) | (P.crouch ? 2 : 0) | (me.chute ? 4 : 0) | (P.hid ? 8 : 0) | (d ? 16 : 0) | (P.ln < -.5 ? 32 : P.ln > .5 ? 64 : 0) | (lowAmmo() ? 128 : 0);
  NET.room.presence({ n: me.name, tm: saved.team === 2 ? 2 : 1, r: KN.indexOf(P.kit || ''), q: eP(me.pos) + eA(P.yaw) + enc(fl, 2) + enc(Math.max(0, GK.indexOf(cur()?.k)), 1) + enc(NET.life, 1) + enc(vi, 1), w: d ? encV(me.veh) : null, e: pack(1500), t: [NET.shotSeq - NET.shots.length, NET.shots.join('')] }).catch(netErr);
}

/* --- rooms --- */
const netMsg = t => { $('netmsg').textContent = t; };
function netErr(e) { if (NET.on && ['revoked', 'not_granted', 'not_permitted', 'capability_disabled', 'capability_removed'].includes(e?.code)) netStop('Связь с комнатой потеряна.'); }
function relay() { // the same room calls over the game's own server
  return { join: name => new Promise((ok, no) => {
    let mine = {}, ps = new Map(), snap = null, id = '', dirty = false, dead = false, ws, tries = 0; const mk = (peer, pr) => ({ peer, presence: pr, sameTab: peer === id, kind: 'viewer' }), send = () => { if (dirty && ws.readyState === 1 && ws.bufferedAmount < 60000) { dirty = false; ws.send(JSON.stringify(mine)); } }, t = setInterval(send, 33);
    const open = () => { ws = new WebSocket(`${typeof self.RUBEZH_WS === 'string' ? self.RUBEZH_WS : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`}?room=${encodeURIComponent(name)}${id ? '&id=' + id : ''}`); ws.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } if (d.id) { const first = !id; id = d.id; ps.clear(); snap = null; dirty = Object.keys(mine).length > 0; tries = 0; if (first) ok(room); } else if (d.bye) { ps.delete(d.bye); snap = null; } else if (d.p && d.d) { ps.set(d.p, mk(d.p, d.d)); snap = null; } };
      ws.onclose = e => { if (dead) return; if (!id && ++tries > 6 || e.code === 4001) { dead = true; clearInterval(t); no({ m: e.code === 4001 ? 'Комната уже полная.' : 'Сервер не отвечает. Попробуйте через минуту.' }); return; } setTimeout(open, 1200); }; };
    const room = { name, peers: () => snap ||= [mk(id, mine), ...ps.values()], presence: async p => { mine = { ...mine }; for (const k in p) p[k] === null ? delete mine[k] : mine[k] = p[k]; snap = null; dirty = true; }, leave: async () => { dead = true; clearInterval(t); ws.close(); } }; open(); }) };
}
let lobby; const getLobby = () => lobby ||= (async () => { if (self.RUBEZH_WS) return relay(); try { return await self.claude?.use?.('room') || null; } catch { return null; } })(); getLobby();
async function enter(code, host) {
  if (NET.on || NET.busy) return; NET.busy = true; me.name = saved.name = cleanName($('nick').value); $('nick').value = me.name; save(); netMsg('Подключаюсь…');
  try {
    const r = await Promise.race([getLobby(), new Promise(f => setTimeout(() => f(null), 20000))]); if (!r) { lobby = null; throw { m: 'Комнаты здесь не работают: вы открыли игру по общей ссылке. Попросите друга пригласить вас по почте и откройте игру из письма.' }; }
    const room = await r.join('rubezh-' + code.toLowerCase()); Object.assign(NET, { room, code, host, guest: !host, slot: host ? 0 : -1, seq: 0, evs: [], shots: [], shotSeq: 0, brk: [], done: new Set(), pg: 0, n: 0, ep: host ? Date.now() % 1e6 : null, st: {}, hostPeer: null, my: null, seen: performance.now(), names: '', list: [[me.name + ' (вы)', me.team]], life: 0, hostTeam: 1, out: 0, killer: null });
    if (host) { NET.on = true; reset(); sides(); roster(); started = true; paused = false; playing = false; for (const s of soldiers) if (!s.me && !s.off) s.spawn(spot(BASE[s.team].x, BASE[s.team].z, 1, 11)); netMsg(''); }
    else { const t = performance.now(); room.presence({ n: me.name, tm: saved.team === 2 ? 2 : 1, q: '' }).catch(() => { }); while (!room.peers().some(p => !p.sameTab && p.presence?.h)) { if (performance.now() - t > 9000) { room.leave().catch(() => { }); NET.guest = false; throw { m: 'Комната не найдена. Проверьте код. Друг должен держать игру открытой.' }; } await new Promise(f => setTimeout(f, 200)); } NET.on = true; started = true; paused = false; playing = false; for (const s of soldiers) if (!s.me) { s.alive = false; s.g.visible = false; s.it = 0; s.fall = 9; } fresh(); }
  } catch (e) { NET.on = NET.host = NET.guest = false; me.name = 'Вы'; netMsg(e?.m || 'Не получилось подключиться. Попробуйте ещё раз.'); }
  NET.busy = false; netUi(); menu();
}
function netStop(msg = '') {
  if (!NET.on) return; const r = NET.room; NET.on = NET.host = NET.guest = false; r.leave().catch(() => { }); for (const s of soldiers) { if (s.net) s.net = null; s.off = false; s.name = s.bn; if (!s.me) setRole(s, s.bk); s.cr = s.hid = s.ride = s.sit = false; s.life = undefined; s.it = s.ln = s.lt = 0; tag(s, ''); if (s.g) { s.r.position.y = 0; s.canopy.visible = false; } } for (const v of vehicles) { v.it = 0; v.rb = v.w = null; } reset(); started = false; paused = true; playing = false; sides(); openMenu(); $('hud').hidden = true; netMsg(msg); netUi(); menu();
}
function netUi() {
  $('netoff').hidden = NET.on; $('neton').hidden = !NET.on; $('nethost').hidden = !NET.host; if (!NET.on) return; $('codeb').textContent = NET.code; const l = NET.host ? [[me.name + ' (вы)', me.team], ...soldiers.filter(s => s.net).map(s => [s.name, s.team])] : NET.list; for (const t of [1, 2]) { const n = l.filter(e => e[1] === t).map(e => e[0]); $('pl' + t).textContent = `${t === 1 ? 'Синие' : 'Красные'}: ${n.length ? n.join(', ') : 'только боты'}`; }
}
function netTick(dt) { if (!NET.on) return; NET.host ? hostIn() : guestIn(); if (!NET.on) return; if ((NET.out -= dt) <= 0) { NET.out = HZ; NET.host ? hostOut() : guestOut(); } }
{
  const mx1 = team1 - 1, mx2 = soldiers.length - team1; NET.b1 = clamp(saved.b1 ?? mx1, 0, mx1); NET.b2 = clamp(saved.b2 ?? mx2, 0, mx2); $('nick').value = saved.name || '';
  for (const [id, k, mx] of [['bots1', 'b1', mx1], ['bots2', 'b2', mx2]]) { const el = $(id), out = $(id + 'n'); el.max = mx; el.value = NET[k]; out.textContent = NET[k]; el.oninput = () => { NET[k] = saved[k] = +el.value; out.textContent = el.value; if (NET.host) roster(); save(); }; }
  $('mk').onclick = () => { const a = 'ABCDEFGHKLMNPRSTUVXYZ23456789', r = crypto.getRandomValues(new Uint8Array(5)); enter([...r].map(v => a[v % a.length]).join(''), true); };
  $('jn').onclick = () => { const c = $('code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); c.length === 5 ? enter(c, false) : netMsg('В коде пять букв и цифр. Спросите его у друга.'); };
  $('code').onkeydown = e => { if (e.key === 'Enter') $('jn').click(); }; $('lv').onclick = () => netStop('Вы вышли из комнаты.');
  setInterval(() => { if (NET.on && document.hidden && !manual) for (let i = 0; i < 12 && NET.on; i++) step(.05); }, 600); // keep the room alive while the tab is in the background
  addEventListener('pagehide', () => { if (NET.on) NET.room.leave().catch(() => { }); });
  if (saved.join) { const j = saved.join; saved.join = null; save(); if (Date.now() - j.t < 120000 && /^[A-Z0-9]{5}$/.test(j.code)) setTimeout(() => enter(j.code, false), 50); } netUi();
}

function step(dt) { if (!paused || !started) now += dt; netTick(dt); if (started && !paused && !(NET.on && over)) sim(dt); if (!paused || !started) effects(dt); view(dt); if (!paused || !started) trifles(dt); engines(dt); if (started) hud(dt); }
function loop(t) { if (manual) return; requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; const dt = clamp(raw, .001, .05); step(dt); render(); if (raw < .5) { if (fpsEl) { fpsN++; if ((fpsT += raw) > .5) { fpsEl.textContent = `${Math.round(fpsN / fpsT)} к/с, ${GFX[gfx].name.toLowerCase()}, ${Math.round(ratio / outRatio() * 100)}%${gpuMs ? ', ' + gpuMs.toFixed(1) + ' мс' : ''}`; fpsN = fpsT = 0; } } if (started && !paused) pace(raw); } }
if (saved.team === 2) me.team = 2; sides(); setGfx(gfx); warm(); if (FRONT) { quiet = true; frontRuins(); quiet = false; } if (!isTouch) { $('go').textContent = 'Готовим графику'; try { for (const [a, b] of [[scene, camera], [gunScene, gunCam]]) await Promise.race([renderer.compileAsync(a, b), new Promise(f => setTimeout(f, 12000))]); } catch (e) { console.info('compile', e?.message || e); } } menu();
if (self.RUBEZH_WS === 1) { // the game's own site: an Android app file, or an app icon from the browser elsewhere
  const box = $('getapp'), b = $('getbtn'), t = $('gettxt'), ua = navigator.userAgent, droid = /Android/.test(ua), ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), has = /RubezhApp/.test(ua) || navigator.standalone || matchMedia('(display-mode: standalone)').matches || new URLSearchParams(location.search).has('app'); let ask = self.RUBEZH_ASK || null;
  box.hidden = has; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; }); addEventListener('appinstalled', () => { b.hidden = true; t.textContent = 'Готово. Значок «Рубеж» появится среди приложений.'; });
  if (droid) { $('getapk').hidden = $('getalt').hidden = false; b.hidden = true; t.textContent = 'Скачается файл rubezh.apk. Откройте его и нажмите «Установить». Если телефон спросит, разрешите установку из этого браузера.'; } else if (ios) { b.textContent = 'Установить на iPhone'; t.textContent = 'Игра появится на главном экране.'; }
  b.onclick = async () => { if (ask) { const a = ask; ask = null; a.prompt(); const c = await a.userChoice.catch(() => null); if (c?.outcome !== 'accepted') t.textContent = 'Установка отменена. Нажмите ещё раз, если передумаете.'; return; } t.textContent = ios ? 'В Safari нажмите «Поделиться» внизу экрана, затем «На экран Домой» и «Добавить». Apple не разрешает ставить игры файлом с сайта.' : 'Откройте меню браузера (три точки) и выберите «Установить приложение».'; };
  const had = !!navigator.serviceWorker?.controller; navigator.serviceWorker?.addEventListener('controllerchange', async () => { if (!had) return; const v = await fetch('/version', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').catch(() => ''); if (v && v !== self.RUBEZH_V && !started && !NET.on && !NET.busy) location.reload(); }); navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' }).then(r => { const go = w => w && setTimeout(() => w.postMessage('fill'), 4000); navigator.serviceWorker.ready.then(q => go(q.active)); r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'activated') go(w); }); }); setInterval(() => navigator.serviceWorker.controller?.postMessage('fill'), 45e3); }).catch(() => { });
}
if (YA.on) { $('net').hidden = true; (async () => { for (let i = 0; i < 4; i++) { try { await fetch(self.RUBEZH_WS.replace(/^ws/, 'http').replace(/\/ws$/, '/healthz'), { mode: 'no-cors', cache: 'no-store' }); $('net').hidden = false; return; } catch { await new Promise(f => setTimeout(f, 20000)); } } })(); YA.sdk?.features?.LoadingAPI?.ready?.(); } // rooms appear once the server answers
if (location.hash === '#test') { manual = true; self.G = { FM, FLAGS, get ugK() { return ugK; }, get gpuMs() { return gpuMs; }, get ratio() { return ratio; }, set ratio(v) { ratio = v; resize(); }, viewRT, pace, vm, skin, feet, tread, scorch, brass, SND, sfx, revive, finish, grab, neckOf, ragStart, bodyOf, awake, audio, YA, gainXp, saved, setPaint, points, endFight: () => { tickets[2] = 0; }, ac: () => ac?.state, fires, ignite, CITY: typeof CITY === 'undefined' ? [] : CITY, CK, cityBreak, castWorld, overlap, breakAt, WORLD, explode, kits, dropKit, putKit, lowAmmo, setRole, solid, seen, headAt, edit: v => edit(v), setGfx, gfx: () => [gfx, ratio, auto], NET, enter, netStop, vis: () => ({ paused, playing, over, started }), hurt, hurtVeh, barrels, nades, shots, step, render, P, me, soldiers, flipMag, FLAGS, GUN, key, tickets: () => tickets, spot, camera, V, swap, vehicles, useVeh, launch, houses, reset, MAP, scene, reach, height, KIT, wide, solids, toss, reload, set: o => { if ('fire' in o) fire = trig = o.fire; if ('aim' in o) aim = o.aim; }, field: () => FLAGS[1].fields[0], cell, free, clear, renderer }; }
else requestAnimationFrame(loop);
