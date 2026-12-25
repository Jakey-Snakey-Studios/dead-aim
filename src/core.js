// Major Invasion core: renderer, scene, camera, device tier, loaders, timers, small helpers.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { makeFinish } from './finish.js';
export { THREE };

export const $ = id => document.getElementById(id);
// ?tier=touch|phone|desktop forces a device tier (testing the iPad budget on a laptop); ?pr= forces the pixel ratio
const Q = new URLSearchParams(location.search), TIER = Q.get('tier');
/* 0.13.3: Windows is always a PC, touchscreen or not. An iPad says it is a Mac, but no Mac has a touchscreen */
export const TOUCH = TIER ? TIER !== 'desktop' : !/Windows/.test(navigator.userAgent) && (/iPhone|iPad|iPod|Android/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) || (matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches));
export const PHONE = TIER ? TIER === 'phone' : TOUCH && Math.min(screen.width, screen.height) <= 500;
export const SHOWCASE = /showcase/.test(location.hash);
/* 0.7.0 PC first (Jacob, 20 Dec 2026): a desktop browser is the target. DESK gets the high tier (full draw resolution, 2048
   moon shadows, full anisotropic filtering, a longer haze); touch keeps the iPad budget it had so touch play still runs */
export const DESK = !TOUCH;
/* Low Graphics or the full look: why is told above shrink() */
let GFXQ = Q.get('gfx'); try { GFXQ = GFXQ || localStorage.getItem('da_gfx') } catch (e) {}
export const LOWGFX = GFXQ ? GFXQ === 'low' : TOUCH;
/* 0.13.0 style frame: the street look (sky, wet-street reflections, lamp highlights and light cones) on PC High only; ?sf=0 turns it off to compare */
export const HIFX = DESK && !LOWGFX && Q.get('sf') !== '0';
document.documentElement.classList.toggle('touch', TOUCH);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const ARENA = 40;
/* 0.21.0 how high the ground is under a point (world.js fills it in for the street, where the road and the walks are raised). Feet, bodies, blood and shadows all stand on it */
export const FLOOR = { y: () => 0 };

// ---------- renderer ----------
/* with the shared look (finish.js) the picture is smoothed in its own buffer, so smoothing the canvas too would only cost time */
export const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: !TOUCH && !(HIFX && Q.get('look') !== '0'), powerPreference: 'high-performance' });
export let PR = +Q.get('pr') || Math.min(devicePixelRatio, DESK ? 2 : 1.25); // desktop draws at the screen's full resolution (up to 2x); touch keeps 1.25
const PR_MIN = TOUCH ? 0.85 : 0.75;  /* 0.15.2 a PC on a slow graphics chip may drop too (it was stuck at full size) */
R.setPixelRatio(PR); R.setSize(innerWidth, innerHeight);
// One light stack on every device (Dead Man's Hand recipe): AgX tone mapping, exponential fog, PMREM environment,
// a warm sodium key and a cold blue hemisphere fill. No desktop-only post look.
R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = 1.22; // 0.22.0: brighter night (0.17.0 read as dark blue on dark blue)
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; // one shadow setup on every device (studio rule: unified shadow quality)
export const S = new THREE.Scene();
S.background = new THREE.Color(0x070b12); S.fog = new THREE.FogExp2(0x070b12, 0.0065); // 0.30.0: darker night, lit by the street lights
export const cam = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 1, 200);
/* 0.6.2 two passes, the standard FPS way: the world with a 25 cm near plane (the old 4 cm one cost so much depth precision that
   kerbs, road paint and walls flickered against each other from about 20 m out), then the held gun and arms (layer 1) over it with
   their own 2 cm near plane on a cleared depth buffer */
export const VMR = { root: null, near: 0.02, S: new THREE.Scene(), rig: new THREE.Group() }; VMR.rig.matrixAutoUpdate = false; VMR.S.add(VMR.rig);
/* the finishing pass (finish.js), PC High only; null draws straight to the screen. The held gun goes in after the contact shadows, so it never shades the street */
export const PIC = HIFX ? makeFinish(R, S, cam) : null;
export const draw = () => { const v = VMR.root, gun = v && v.visible; cam.layers.set(0); if (PIC && PIC.on) return PIC.render(S, gun ? drawGun : null); R.render(S, cam); if (gun) drawGun() };
function drawGun() {
  /* 0.15.0 the pistol and hands bring their own scene and camera (pistol.js) */
  if (VMR.alt && VMR.alt.w) { const V = VMR.alt, ac = R.autoClear, su = R.shadowMap.needsUpdate; V.cam.aspect = cam.aspect; V.cam.updateProjectionMatrix(); V.S.environment = V.env || S.environment; R.autoClear = false; R.shadowMap.needsUpdate = false; R.clearDepth(); R.render(V.S, V.cam); R.autoClear = ac; R.shadowMap.needsUpdate = su; return }
  /* 0.14.1 the gun has its own small scene. It used to be drawn by running the whole street through the renderer a second time with a
     different set of lights, which also made every street material re-check its shader twice a frame: about half the frame */
  VMR.rig.matrix.copy(cam.matrixWorld); VMR.S.environment = S.environment; VMR.S.environmentIntensity = S.environmentIntensity; VMR.S.fog = S.fog;
  const n = cam.near, ac = R.autoClear, su = R.shadowMap.needsUpdate;
  const fv = cam.fov; if (VMR.fov) cam.fov = VMR.fov; cam.near = VMR.near; cam.updateProjectionMatrix(); R.autoClear = false; R.shadowMap.needsUpdate = false;
  R.clearDepth(); R.render(VMR.S, cam);
  R.autoClear = ac; R.shadowMap.needsUpdate = su; cam.near = n; cam.fov = fv; cam.updateProjectionMatrix(); cam.layers.set(0) }
/* 0.15.1 start building the held guns' shaders (both gun scenes) before their first draw */
export function warmGuns() { VMR.S.environment = S.environment; VMR.S.environmentIntensity = S.environmentIntensity; VMR.S.fog = S.fog;
  R.compile(VMR.S, cam); if (VMR.alt) { VMR.alt.S.environment = VMR.alt.env || S.environment; R.compile(VMR.alt.S, VMR.alt.cam) } }
/* 0.15.1 build every shader S needs, side by side, without blocking the page. three.js checks each of a few thousand objects even when
   they share a material; one object per kind of material and mesh is enough. rt: build for drawing into a render target */
export function buildShaders(camera, rt = null, onP = null) { const seen = new Set(), L = [];
  /* 0.15.2 a see-through, two-sided material is drawn in one go: three.js otherwise flips it back and front for every object and re-checks its shader each time */
  S.traverse(o => { if (!o.material) return; for (const m of [].concat(o.material)) if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true; const g = o.geometry, A = g ? g.attributes : {};
    const k = [o.isInstancedMesh ? 1 : 0, o.instanceColor ? 1 : 0, o.isSkinnedMesh ? 1 : 0, o.receiveShadow ? 1 : 0, o.isPoints ? 1 : 0, Object.keys(A).join(), A.color ? A.color.itemSize : 0, g ? Object.entries(g.morphAttributes).map(([k, v]) => k + v.length).join() : ''].join('|');
    let n = false; for (const m of [].concat(o.material)) { const q = m.uuid + k; if (!seen.has(q)) { seen.add(q); n = true } } if (n) L.push(o) });
  const was = R.getRenderTarget(); R.setRenderTarget(rt);
  const p = R.compileAsync({ traverse: f => L.forEach(f), traverseVisible() {} }, camera, S); R.setRenderTarget(was); if (!onP) return p;
  const all = R.info.programs, tm = setInterval(() => { let n = 0; for (const q of all) if (q.isReady()) n++; onP(n / Math.max(1, all.length)) }, 80); return p.finally(() => clearInterval(tm)) }
/* 0.15.2 draw everything in the level once, into a corner of the screen behind the loading card, so every texture and model is on the graphics
   card before play (they went up mid-fight, the first time each came into view). PC only: phones keep loading as they go to save memory */
export function warmDraw() { if (!DESK) return; const back = [];
  const dark = o => { let d = false; o.traverse(x => { if (x.isLight) d = true }); return d };  /* a hidden light would change every shader */
  const walk = o => { if (o.userData.never || (!o.visible && dark(o))) return; if (!o.visible || (o.frustumCulled && o.isObject3D)) { back.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false } for (const k of o.children) walk(k) };
  for (const k of S.children) walk(k);
  /* 0.32.0 a pool with nothing in it yet (blood, sparks, chips, holes) is skipped by the draw, so the card first met it at the first hit: one of each now */
  const Z = []; S.traverse(o => { if (o.isInstancedMesh && !o.count) { Z.push(() => { o.count = 0 }); o.count = 1 } const q = o.geometry; if (q && q.isInstancedBufferGeometry && !q.instanceCount) { Z.push(() => { q.instanceCount = 0 }); q.instanceCount = 1 } if (q && q.drawRange && !q.drawRange.count) { Z.push(() => { q.drawRange.count = 0 }); q.drawRange.count = 3 } });
  /* 0.32.0 both held guns and the muzzle flash too: the first shot of a run used to stop to build them */
  const A = VMR.alt, gv = VMR.root && VMR.root.visible, aw = A && A.w, fv = A && A.flash && A.flash.visible; if (VMR.root) VMR.root.visible = true; if (A) { A.w = true; if (A.flash) A.flash.visible = true }
  R.setViewport(0, 0, 32, 18); R.shadowMap.needsUpdate = true; draw(); if (A) { A.w = false; draw(); A.w = aw; if (A.flash) A.flash.visible = fv } if (VMR.root) VMR.root.visible = gv; const g = R.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4));
  for (const f of Z) f(); for (const [o, v, f] of back) { o.visible = v; o.frustumCulled = f } R.setViewport(0, 0, innerWidth, innerHeight); R.shadowMap.needsUpdate = true }
export function fitView() {
  R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight;
  // keep about 34 m of street across the short axis whatever the screen shape
  cam.fov = clamp(27 * (1.5 / Math.max(1.2, cam.aspect)) ** 0.35, 22, 33); // 0.22.0: higher and narrower (less lean on tall props)
  cam.updateProjectionMatrix(); if (PIC) PIC.fit();
}
addEventListener('resize', fitView); fitView();
// last resort only: the cost is cut elsewhere first, and it never drops below a sharp floor
export function lowerRes() { if (PR > PR_MIN) { PR = Math.max(PR_MIN, PR - 0.15); R.setPixelRatio(PR); if (PIC) PIC.fit() } }

// ---------- game clock timers (never setTimeout for gameplay) ----------
/* k: this step as a share of a 60 fps frame (1 at 60 or slower); h: life of a glow that is re-added every frame, always two frames long, so it is as bright at 165 fps as at 60 */ export const CLOCK = { t: 0, k: 1, h: 0.034 };
const LATER = [];
export const later = (dt, fn) => LATER.push({ at: CLOCK.t + dt, fn });
export function stepLater() { for (let i = LATER.length - 1; i >= 0; i--) if (LATER[i].at <= CLOCK.t) { const f = LATER[i].fn; LATER.splice(i, 1); f() } }
export const clearLater = () => LATER.length = 0;

// ---------- loading (retries: Pages returns 503s while it publishes) ----------
// 0.25.1: the street, city and kit models ship Draco-compressed (decoder bundled in lib/draco, no CDN)
const GL = new GLTFLoader(); GL.setMeshoptDecoder(MeshoptDecoder); GL.setDRACOLoader(new DRACOLoader().setDecoderPath('lib/draco/').setDecoderConfig({ type: 'wasm' }));
const TL = new THREE.TextureLoader();
export const LOAD = { req: 0, done: 0, onProg: null };
const prog = () => LOAD.onProg && LOAD.onProg(LOAD.done / Math.max(1, LOAD.req));
const retry = (f, p) => f(p).catch(() => new Promise(r => setTimeout(r, 900)).then(() => f(p))).catch(() => new Promise(r => setTimeout(r, 2500)).then(() => f(p + '?r=' + Date.now())));
const FLOATIFY = ['position', 'normal', 'uv', 'tangent'];
// 0.27.1: no transmission anywhere. A transmissive material (zombie hair, vehicle glass) makes three.js draw the whole scene a second
// time into a linear, untonemapped buffer, so every material compiled a second shader on first sight mid-fight: the hard stutters.
// Plain see-through glass looks the same from the top-down camera.
function noTransmission(m) { if (!(m.transmission > 0)) return; m.transmission = 0; m.transparent = true; m.opacity = Math.min(m.opacity, 0.5); m.depthWrite = false; m.needsUpdate = true }
function dequant(g, keepN) { g.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) { noTransmission(m); if (m.normalMap && !keepN) { m.normalMap = null; m.needsUpdate = true } } // no normal maps on any device (fill rate; unified look)
  if (!o.geometry) return; for (const n of FLOATIFY) { const a = o.geometry.attributes[n]; if (!a || a.array instanceof Float32Array) continue;
  const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a.getComponent(i, k);
  o.geometry.setAttribute(n, new THREE.BufferAttribute(f, a.itemSize)) } }); return g }
/* 0.12.3 Low Graphics (Jacob, Dec 20, 2026: "low graphics mode to play on iPhone and iPad"; "it won't play on my iPhone").
   The models' own textures (street kit, cast, props) are 1024-2048 px; on the touch tier they came to about 760 MB of
   GPU memory at Level 1 (about 1.2 GB with geometry and the JS heap), past what iPhone Safari allows a tab. Low Graphics
   shrinks every model texture to 512 px on iPads and 256 px on phones before it reaches the GPU.
   On by default on touch devices; ?gfx=low|high or the title menu's Graphics button (saved as da_gfx) overrides. */
const TEXCAP = PHONE ? 256 : 384;  /* phones 256 px (no visible change at an iPhone's draw size), iPads 384 (0.13.3: 512 peaked at 316 MB, the budget is 250) */
function shrink(g, big = 0) {  /* big: 0.21.0 what fills the screen (the dead, the train, the shopfronts) keeps a 512 px picture on phones; only its colour picture */
  if (!LOWGFX) return g; const done = new Map();
  g.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) for (const k in m) { const t = m[k]; if (!t || !t.isTexture || t.isDataTexture || !t.image) continue;
    const im = t.image, w = im.width || 0, h = im.height || 0, cap = big && k === 'map' ? big : TEXCAP; if (Math.max(w, h) <= cap) continue;
    let c = done.get(im); if (!c) { const s = cap / Math.max(w, h); c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); done.set(im, c) }
    t.image = c; t.needsUpdate = true } });
  for (const im of done.keys()) if (im.close) im.close();  /* free the full-size decoded bitmaps now */
  return g }
/* 0.15.2 HOLD.wait: once the game is up, a model may download at any time but is unpacked only when nobody is fighting */
export const HOLD = { wait: null };
const getModel = async q => { if (!HOLD.wait) return GL.loadAsync(q); const r = await fetch(q); if (!r.ok) throw new Error(q + ' ' + r.status); const b = await r.arrayBuffer(); await HOLD.wait(); return GL.parseAsync(b, THREE.LoaderUtils.extractUrlBase(q)) };
export function load(p, keepN = false) { LOAD.req++; prog(); return retry(getModel, p).then(g => { LOAD.done++; prog(); return shrink(dequant(g, keepN), /c_zombie|copzombie|marauder|train\.glb|_facade/.test(p) && PHONE ? 512 : 0) }, e => { LOAD.done++; prog(); throw e }) }
export const opt = (p, keepN) => load(p, keepN).catch(e => { console.warn('optional asset skipped', p, e); return null });
/* 0.32.1 a picture a level can do without: three tries, then null */
export const optTex = p => retry(q => TL.loadAsync(q), p).catch(e => { console.warn('optional picture skipped', p); return null });
export function tex(n, rep = [1, 1], srgb = false) {
  LOAD.req++;
  const t = TL.load('assets/tex/' + (TOUCH ? 's/' : '') + n + '.webp', () => { LOAD.done++; prog() }, undefined, () => { LOAD.done++; prog() });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = TOUCH ? 2 : R.capabilities.getMaxAnisotropy(); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function fxTex(p) { const t = TL.load(p); t.colorSpace = THREE.SRGBColorSpace; return t }
/* 0.13.0: PC High gives the building and pavement scans their ambientCG normal maps (brick relief, plaster cracks under the lamps) */
const NMAP = new Set(['Bricks105', 'PaintedPlaster013', 'Concrete046']);
export const PBR = (n, rep, o = {}) => new THREE.MeshStandardMaterial({ map: tex(n + '_c', rep, true), normalMap: HIFX && NMAP.has(n) ? tex(n + '_n', rep, false) : null /* no normal maps on any device: they don't read from this camera and cost fill rate */, roughness: o.rough ?? 0.9, metalness: o.metal ?? 0, color: o.col ?? 0xffffff });
export const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })();

// ---------- shared scratch ----------
export const V = () => new THREE.Vector3();
export const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m4 = new THREE.Matrix4();

// ---------- camera feel: follow with aim lead, trauma shake, recoil kick, hit-stop ----------
export const CAM = { x: 0, z: 0, tx: 0, tz: 0, trauma: 0, kx: 0, kz: 0, h: 24.5, back: 11.4, stop: 0, motion: 1, lead: 1, zoom: 0, shot: 0, sx: 0, sz: 0 };
// Shot cam (the action cousin of Dead Man's Hand's Dead Eye): slow motion, a punch-in on the spot and a short grade shift
export function shotCam(x, z, dur = 0.7) { if (CAM.motion < 0.5) return hitStop(0.06); CAM.shot = Math.max(CAM.shot, dur); CAM.sx = x; CAM.sz = z; document.documentElement.classList.add('shot') }
export const timeScale = () => CAM.shot > 0 ? 0.3 : 1;
export const shake = k => CAM.trauma = Math.min(1, CAM.trauma + k * CAM.motion);
export const hitStop = s => CAM.stop = Math.max(CAM.stop, s);
export const kick = (dx, dz) => { CAM.kx += dx * CAM.motion; CAM.kz += dz * CAM.motion };
export function stepCam(dt, px, pz, ax, az) {
  if (CAM.shot > 0) { CAM.shot -= dt; if (CAM.shot <= 0) document.documentElement.classList.remove('shot') }
  CAM.zoom += ((CAM.shot > 0 ? 1 : 0) - CAM.zoom) * (1 - Math.exp(-dt * 9));
  // shot cam leans toward the event but never further than keeps the hero comfortably in frame (0.14.0)
  const sd = Math.hypot(CAM.sx - px, CAM.sz - pz), lean = CAM.zoom * Math.min(0.5, 6 / Math.max(6, sd));
  CAM.tx = lerp(px + ax * 3.2 * CAM.lead, CAM.sx, lean); CAM.tz = lerp(pz + az * 2.4 * CAM.lead, CAM.sz, lean);
  const k = 1 - Math.exp(-dt * 7);
  CAM.x += (CAM.tx - CAM.x) * k; CAM.z += (CAM.tz - CAM.z) * k;
  CAM.kx *= Math.exp(-dt * 18); CAM.kz *= Math.exp(-dt * 18);
  CAM.trauma = Math.max(0, CAM.trauma - dt * 1.5);
  const s = CAM.trauma * CAM.trauma, t = CLOCK.t * 31;
  const sx = s * 0.9 * (Math.sin(t * 1.3) + Math.sin(t * 2.9) * 0.5), sz = s * 0.9 * (Math.cos(t * 1.7) + Math.sin(t * 3.7) * 0.5);
  const x = clamp(CAM.x, -ARENA + 8, ARENA - 8) + CAM.kx + sx, z = clamp(CAM.z, -ARENA + 4, ARENA - 6) + CAM.kz + sz;
  const zk = 1 - CAM.zoom * 0.22; cam.position.set(x, CAM.h * zk, z + CAM.back * zk); cam.lookAt(x, 0.6 * CAM.zoom, z - 1.2);
  cam.rotation.z += s * 0.02 * Math.sin(t * 2.3);
}
