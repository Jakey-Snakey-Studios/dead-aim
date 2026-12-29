/* Level 4: the flooded tunnel (0.28.0, docs/next-four-stages.md).
   Layout (x east, z south, water everywhere at LEVEL): the approach tunnel (x 12, z 36..12), the pump room (x 4..20, z -2..12), a stranded car in its own tunnel
   (x 4..-18.5, middle line z 3.5), the junction hall (x -31..-18.5, z -20..10) with a live track down its west side (x -26.5), the east tunnel (z -15.5) and the
   shaft room (x -2..20, z -24..-6) with the ladder up. The floor is y 0: bodies lie under the water and stand up out of it. */
import { THREE, S, PBR, opt, HOLD, glowTex, later, shake, CLOCK, CAM } from './core.js';
import { W, LF, LV, addBox, levelBuild, regLevel, bake, boxUV, grime, lintel, bakeLamps } from './world.js';
import { shapeOf } from './shape.js';
import { steel, DRESS, dresser } from './detail.js';
import { unifyWorld } from './cast.js'; import { mark } from './story.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { snd } from './audio.js';
import { EN, damage } from './actors.js';
import { sparks } from './fx.js';

const V3 = THREE.Vector3, LEVEL = 0.4, RS = 0.62, RY = 2.48, RI = 3.5, RH = 6.2, CARX = -7, CARZ = 3.5, TRX = -26.5;
const FILES = { ...DRESS, ring: 'tunnel/ring', valve: 'tunnel/valve', worklight: 'tunnel/worklight', flare: 'tunnel/flare', lantern: 'tunnel/lantern', car: 'subway/train', barrel: 'kit/barrel', crate: 'ph/wooden_military_crate',
  ubox: 'ph/utility_box_02', gen: 'street/portable_generator', rack: 'diner/rack', ammo: 'ph/ammo_box', trashbag: 'ph/trashbag', ladder: 'diner/fireescape', debris: 'ph/debris_pack' };
let ROOT = null; const M = {};

/* ---------- what moves: water, ripples, the flare box, the lantern and the runaway train ---------- */
export const FLOOD = { rings: [], water: null, G: null, boss: null, lant: null, box: null, burn: 0, red: [], work: [], train: null, tx: 0, run: false, hold: 0, swing: null, t: 0, cars: 3, len: 21, lamps: [], ph: 0,
  /* rings spread on the water over whoever lies under it */
  ripple(x, z, k = 1) { const r = this.rings.find(r => !r.m.visible); if (!r) return; r.t = 0; r.k = k; r.m.visible = true; r.m.position.set(x, LEVEL + 0.012, z) },
  lamp(l, on) { if (!l || l.on === on) return; l.on = on; LF.on[l.i] = on; l.g.visible = on; for (const m of l.mats) m.emissiveIntensity = on ? m.userData.ek : 0; bakeLamps([l.x, l.z]) },
  /* shoot the box of flares: they all catch, and the room is lit until they burn out */
  shot(o, d, stop) { const b = this.box; if (!b || this.burn > 0) return false; _v.copy(b.p).sub(o); const t = _v.dot(d); if (t < 0.5 || t > stop + 0.6 || _v.lengthSq() - t * t > 0.42) return false;
    this.burn = 15; for (const l of this.red) this.lamp(l, true); snd('rocket', { vol: 0.5, x: b.p.x, z: b.p.z, rate: 1.4 }); sparks(b.p.x, b.p.y + 0.2, b.p.z, 26, [1, 0.3, 0.15], 7); return true },
  beat(b, G) { this.G = G; if (b.sweep) this.hold = b.sweep },
  lampPos(out) { return out.copy(this.lant.position).setY(this.lant.position.y + 0.45) },
  setBoss(e) { this.boss = e; this.ph = 0; if (this.lant) this.lant.visible = true },
  reset() { this.boss = null; this.hold = 0; this.run = false; this.burn = 0; if (this.train) this.train.visible = false; if (this.lant) this.lant.visible = false; for (const r of this.rings) r.m.visible = false;
    let ch = false; for (const l of this.lamps) { const on = !this.red.includes(l); if (l.on !== on) { l.on = on; LF.on[l.i] = on; l.g.visible = on; for (const m of l.mats) m.emissiveIntensity = on ? m.userData.ek : 0; ch = true } } if (ch) bakeLamps() },
  step(dt) { this.t += dt; const t = this.t;
    if (this.water) { const u = this.water.material.uniforms, T = this.train; u.t.value = t; for (const l of this.lamps) if (l.i < NL) u.lc.value[l.i].copy(l.g.material.color).multiplyScalar(l.on ? l.kw * l.g.material.opacity / l.o : 0);
      /* the last place in the list is whatever moves: the train's headlights, or the lantern */ const L = this.lant, q = T && T.visible ? [TRX, 1.1, T.position.z + 0.6, 6] : L && L.visible ? [L.position.x, L.position.y + 0.45, L.position.z, 1.4] : null; if (q) { u.lp.value[NL].set(q[0], q[1], q[2]); u.lc.value[NL].setRGB(1, 0.75, 0.45).multiplyScalar(q[3]) } else u.lc.value[NL].setScalar(0) }
    for (const r of this.rings) if (r.m.visible) { r.t += dt / 1.25; if (r.t >= 1) { r.m.visible = false; continue } const s = (0.25 + r.t * 1.5) * r.k; r.m.scale.set(s, 1, s); r.m.material.opacity = 0.5 * (1 - r.t) ** 1.5 }
    if (this.swing) { this.swing.rotation.z = Math.sin(t * 1.3) * 0.16; this.swing.rotation.x = Math.sin(t * 0.9 + 1) * 0.07 }
    for (const l of this.lamps) if (l.on) { const f = l.fl ? 0.82 + 0.18 * Math.sin(t * 23 + l.i * 5) * Math.sin(t * 9.1 + l.i) : 1; l.g.material.opacity = l.o * f }
    if (this.burn > 0 && (this.burn -= dt) <= 0) for (const l of this.red) this.lamp(l, false);
    this.stepTrain(dt); this.stepBoss(dt) },
  /* the junction: it comes out of the north tunnel, never stops, and takes whoever stands on its track */
  stepTrain(dt) { const T = this.train; if (!T) return; /* they keep coming until it does */ if ((this.hold > 0 || this.run && !this.took) && this.G && this.G.beatT <= 0 && this.G.q.length < 8) this.G.q.push('horde', 'horde', 'horde', 'horde'); if (this.hold > 0 && (this.hold -= dt) <= 0) { this.run = true; this.took = false; this.tx = -78; T.visible = true; snd('train', { vol: 1, det: 0 }) } if (!this.run) return;
    this.tx += 23 * dt; T.position.z = this.tx; const front = this.tx, back = front - this.cars * this.len; if (front > -45 && back < 12) CAM.trauma = Math.max(CAM.trauma, 0.45 * CAM.motion * (front < -12 ? (front + 45) / 33 : 1));  /* a level, not a sum: it used to build to full and take your aim away for five seconds */
    for (const e of EN) if (e.alive && Math.abs(e.x - TRX) < 2.1 && e.z < front + 1.2 && e.z > back) damage(e, 9999, 0.25, 1, 5, true);
    if (front > -12 && !this.took) { this.took = true; if (this.G) this.G.q.length = 0 } if (back > 40) { this.run = false; T.visible = false } },
  stepBoss() { const e = this.boss, L = this.lant; if (!e || !L) return; if (!e.alive) { if (L.position.y > 0.05) { L.position.y = Math.max(0.05, L.position.y - 0.06) } else if (L.visible) { L.visible = false; this.ripple(L.position.x, L.position.z, 2); this.boss = null } return }
    const c = e.c; if (c.lh === undefined) { c.lh = null; c.m.traverse(o => { if (!c.lh && o.isBone && /LeftHand$/.test(o.name)) c.lh = o }) }
    if (c.lh) c.lh.getWorldPosition(_v); else _v.set(e.x, 1.9, e.z); L.position.set(_v.x, Math.max(0.55, _v.y - 0.92), _v.z); L.rotation.z = Math.sin(this.t * 2.6) * 0.12;
    /* each time he is badly hurt he puts out two of the room's lamps: his own is the steady light */
    if (e.phase > this.ph) { this.ph = e.phase; for (const l of this.work.slice((this.ph - 1) * 2, this.ph * 2)) { this.lamp(l, false); sparks(l.x, l.y, l.z, 22, [1, 0.75, 0.4], 6); snd('hitglass1', { vol: 0.8, x: l.x, z: l.z, gap: 0.05 }) } } }
};
const _v = new V3();

function norm(k) { const g = M[k]; if (!g) return null; const o = g.scene.clone(true); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new V3()); o.position.sub(new V3(c.x, b.min.y, c.z)); const w = new THREE.Group(); w.add(o); w.userData.size = b.getSize(new V3()); return w }
function put(k, x, z, ry = 0, o = {}) { const w = norm(k); if (!w) return null; const s = w.userData.size; let q = 1; if (o.len) q = o.len / Math.max(s.x, s.z); else if (o.h) q = o.h / s.y; w.scale.set(q * (o.sx || 1), q, q * (o.sz || 1));
  w.position.set(x, o.y || 0, z); w.rotation.set(o.rx || 0, ry, o.rz || 0); w.traverse(m => { if (m.isMesh) { m.castShadow = !!o.cast; m.receiveShadow = true } }); ROOT.add(w);
  if (o.box !== false) { w.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(w); w.box = addBox((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, (b.max.x - b.min.x) / 2 + 0.02, (b.max.z - b.min.z) / 2 + 0.02, 0, b.max.y, null, !!o.climb); shapeOf(w, w.box, M[k].scene) } return w }
function mesh(g, mat, k = 0.5) { boxUV(g, k); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; ROOT.add(m); return m }
function slab(x0, x1, y0, y1, z0, z1, mat, k = 0.5) { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return mesh(g, mat, k) }
/* a wall along x (at z = c) or z (at x = c) from a to b. holes: ['arch', u] a tunnel mouth, ['door', u0, u1, top] */
function wall(axis, c, a, b, h, holes, mat, t = 0.4) { const sh = new THREE.Shape(); sh.moveTo(a, 0); const L = holes.slice().sort((p, q) => p[1] - q[1]), hw = Math.sqrt(RI * RI - RY * RY), a0 = Math.asin(RY / RI);
  for (const o of L) if (o[0] === 'arch') { sh.lineTo(o[1] - hw, 0); sh.absarc(o[1], RY, RI, Math.PI + a0, -a0, true); } else { sh.lineTo(o[1], 0); sh.lineTo(o[1], o[3]); sh.lineTo(o[2], o[3]); sh.lineTo(o[2], 0) }
  sh.lineTo(b, 0); sh.lineTo(b, h); sh.lineTo(a, h); const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 20 }); g.translate(0, 0, -t / 2);
  if (axis === 'x') g.translate(0, 0, c); else { g.rotateY(-Math.PI / 2); g.translate(c, 0, 0) } mesh(g, mat);
  const bx = (u0, u1) => { if (u1 - u0 < 0.02) return; const m = (u0 + u1) / 2, l = (u1 - u0) / 2; if (axis === 'x') addBox(m, c, l, t / 2, 0, h); else addBox(c, m, t / 2, l, 0, h) }; let u = a;
  for (const o of L) { const u0 = o[0] === 'arch' ? o[1] - 2.7 : o[1], u1 = o[0] === 'arch' ? o[1] + 2.7 : o[2], top = o[0] === 'arch' ? 4.6 : o[3]; bx(u, u0); lintel('tunnel', axis === 'x' ? 'z' : 'x', c, u0, u1, top, h); u = u1 } bx(u, b) }

/* the tunnel lining: half of the model's ring, mirrored, as many lengths as fit. Its track is left off (it is under the water) */
let HALF = null;
function halves() { if (HALF) return HALF; const by = new Map(), v = new V3(), n = new V3(), nm = new THREE.Matrix3(); M.ring.scene.updateMatrixWorld(true);
  M.ring.scene.traverse(m => { if (!m.isMesh) return; const g = m.geometry, p = g.attributes.position, q = g.attributes.normal, ix = g.index, N = ix ? ix.count : p.count, P = [], Q = []; nm.getNormalMatrix(m.matrixWorld);
    for (let t = 0; t < N; t += 3) { const T = []; let cx = 0, cy = 0; for (let k = 0; k < 3; k++) { const i = ix ? ix.getX(t + k) : t + k; v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); T.push(v.x, v.y, v.z, n.x, n.y, n.z); cx += v.x / 3; cy += v.y / 3 }
      if (cx > 0 || cy < -3.7) continue; for (let k = 0; k < 3; k++) { P.push(Math.min(0, T[k * 6]) * RS, T[k * 6 + 1] * RS + RY, (T[k * 6 + 2] + 0.05) / 20); Q.push(T[k * 6 + 3], T[k * 6 + 4], T[k * 6 + 5]) } }
    const nme = m.material.name, key = /light/.test(nme) ? 'light' : /steel|metal|wire/i.test(nme) ? 'steel' : 'conc'; if (!by.has(key)) by.set(key, [[], []]); const B = by.get(key); for (const x of P) B[0].push(x); for (const x of Q) B[1].push(x) }); return HALF = by }
function ring(axis, c, a, b, mats) { const n = Math.max(1, Math.round((b - a) / 12)), L = (b - a) / n; for (const [key, [P, Q]] of halves()) { const F = [];
    for (let s = 0; s < n; s++) for (const sg of [1, -1]) { const p = new Float32Array(P.length), q = new Float32Array(P.length); for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { const f = i + k * 3, o = i + (sg > 0 ? k : 2 - k) * 3, x = P[f] * sg, z = a + (s + 0.5) * L + P[f + 2] * L, nx = Q[f] * sg, nz = Q[f + 2];
        if (axis === 'z') { p[o] = c + x; p[o + 2] = z; q[o] = nx; q[o + 2] = nz } else { p[o] = z; p[o + 2] = c - x; q[o] = nz; q[o + 2] = -nx } p[o + 1] = P[f + 1]; q[o + 1] = Q[f + 1] }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); F.push(g) }
    mesh(mergeGeometries(F, false), mats[key]) }
  const m = (a + b) / 2, l = (b - a) / 2; for (const s of [-1, 1]) if (axis === 'z') addBox(c + s * 3, m, 0.3, l, 0, 4.5); else addBox(m, c + s * 3, l, 0.3, 0, 4.5) }

/* the subway car's parts, one piece per material. wreck: glass gone, end doors open, inner panels off the windows */
function carParts(wreck) { const car = M.car.scene, K = 1.12; car.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(car), c = bb.getCenter(new V3()), by = new Map(), out = new THREE.Group(), y0 = -bb.min.y * K - 1.3 + 0.27 + 0.1; FLOOD.len = (bb.max.x - bb.min.x) * K + 0.25; const ex = (bb.max.x - bb.min.x) / 2;
  car.traverse(m => { if (!m.isMesh) return; const n = m.material.name; if (wreck && (/glass/i.test(n) || n === 'poleM' && Math.abs(new THREE.Box3().setFromObject(m).getCenter(_v).z - c.z) < 0.75)) return;
    let g = m.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(k)) g.deleteAttribute(k); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(m.matrixWorld); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (wreck) { const p = g.attributes.position, keep = []; for (let i = 0; i < p.count; i += 3) { const x = [0, 1, 2].map(k => Math.abs(p.getX(i + k) - c.x)), z = [0, 1, 2].map(k => p.getZ(i + k) - c.z), y = [0, 1, 2].map(k => p.getY(i + k) * K + y0);
        if (n === 'interior' && Math.min(...z.map(Math.abs)) > 1.15) continue; /* both ends are off: you wade straight through */ if (Math.min(...x) > ex - 0.85 && Math.max(...y) > 0.12) continue; keep.push(i, i + 1, i + 2) }
      const h = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k], f = new Float32Array(keep.length * a.itemSize); keep.forEach((v, j) => { for (let s = 0; s < a.itemSize; s++) f[j * a.itemSize + s] = a.getComponent(v, s) }); h.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)) } g = h }
    g.translate(-c.x, 0, -c.z); g.scale(K, K, K); g.translate(0, y0, 0); if (!g.attributes.position.count) return; if (!by.has(n)) by.set(n, { m: m.material, L: [] }); by.get(n).L.push(g) });
  for (const [n, { m, L }] of by) { const q = m.clone(); q.name = n; q.normalMap = q.roughnessMap = q.metalnessMap = null; if (wreck) q.side = THREE.DoubleSide;
    if (/^(Train|Side_Doors)$/.test(n)) { q.color.setHex(wreck ? 0x8c9294 : 0xc4cacd); steel(q, { key: 'tcar' + n + wreck, low: 0.7, rough: 0.4, metal: 0.6, keep: true }) } else if (/glass/i.test(n)) { q.color.setHex(0x10181c); q.map = null; q.roughness = 0.1 }
    else { q.metalness = 0.1; q.roughness = n === 'seat' ? 0.45 : 0.8; if (n === 'ilight') { q.emissive = new THREE.Color(wreck ? 0x401810 : 0xeaf4ff); q.emissiveIntensity = wreck ? 0.6 : 1.6 } if (n === 'interior') q.color.setHex(wreck ? 0x5c625e : 0x6e7678); if (n === 'seat' && wreck) q.color.multiplyScalar(0.45) }
    const g = mergeGeometries(L, false); if (!g) continue; const o = new THREE.Mesh(g, q); o.receiveShadow = true; out.add(o) } return out }

/* small moving waves, drawn once into a normal picture that slides over the water */
function waves() { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), I = x.createImageData(n, n), H = new Float32Array(n * n), T = Math.PI * 2 / n, wv = []; for (let k = 0; k < 26; k++) { const a = k * 2.399, f = 2 + k * 0.62; wv.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), k * 1.7, 1 / (1.5 + f)]) }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let h = 0; for (const [u, v, p, w] of wv) h += Math.sin((i * u + j * v) * T + p) * w; H[j * n + i] = h }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const dx = H[j * n + (i + 1) % n] - H[j * n + (i + n - 1) % n], dy = H[(j + 1) % n * n + i] - H[(j + n - 1) % n * n + i], q = (j * n + i) * 4; I.data[q] = 128 - dx * 190; I.data[q + 1] = 128 - dy * 190; I.data[q + 2] = 255; I.data[q + 3] = 255 }
  x.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(13, 13); return t }

/* the water: near black, with every lamp drawn out across it as a broken streak, as a wet floor under one bulb looks */
const NL = 20;
function water(nm) { return new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, nm: { value: nm }, lp: { value: Array.from({ length: NL + 1 }, () => new V3(0, -99, 0)) }, lc: { value: Array.from({ length: NL + 1 }, () => new THREE.Color(0)) } },
  vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `uniform float t;uniform sampler2D nm;uniform vec3 lp[${NL + 1}],lc[${NL + 1}];varying vec3 vW;
void main(){vec2 p=vW.xz;vec2 a=texture2D(nm,p*.16+vec2(t*.013,t*.021)).xy+texture2D(nm,p*.37-vec2(t*.031,t*.012)).xy-1.;a=a*.7+(texture2D(nm,p*1.3+vec2(t*.05,-t*.04)).xy-.5)*.8;vec3 V=cameraPosition-vW;float d=length(V);V/=d;
vec3 n=normalize(vec3(a.x*.34,1.,a.y*.34)),R=reflect(-V,n);float F=.03+.97*pow(1.-max(dot(n,V),0.),5.);
vec3 c=vec3(.0035,.0055,.005),r=vec3(.012,.016,.017)*(.4+R.y);
for(int i=0;i<${NL + 1};i++){vec3 L=lp[i]-vW;float l=length(L);L/=l;float k=max(dot(R,L),0.),A=1./(1.+l*l*.045);r+=lc[i]*(pow(k,260.)*7.+pow(k,26.)*.5+pow(k,5.)*.045)*A;c+=lc[i]*max(L.y,0.)*A*A*.011;}
c+=r*(.10+F*.9);c=mix(c,vec3(.0009,.0015,.0018),smoothstep(9.,40.,d));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }) }

export async function buildTunnel() {
  if (ROOT) return ROOT;
  await Promise.all(Object.entries(FILES).map(([k, f]) => opt('assets/' + f + '.glb').then(g => { M[k] = g })));
  if (HOLD.wait) await HOLD.wait();
  const dyn = [];
  const { out, st } = levelBuild(() => {
    ROOT = new THREE.Group(); ROOT.name = 'level-tunnel'; W.lampHeads = []; W.lampCol = []; W.fires = []; W.climb = [];
    const conc = PBR('Concrete046', [1, 1], { rough: 0.85, col: 0x77726a }); grime(conc, { key: 't_conc', dirt: 0.7 }); conc.side = THREE.DoubleSide;
    const tile = PBR('KitchenTile', [1, 1], { rough: 0.6, col: 0x8d938a }); grime(tile, { key: 't_tile', dirt: 0.7 });
    const brick = PBR('Bricks105', [1, 1], { rough: 0.92, col: 0x7d7066 }); grime(brick, { key: 't_brick', dirt: 0.65 });
    const iron = steel(new THREE.MeshStandardMaterial({ color: 0x5c5148 }), { key: 't_iron', low: 0.6, rough: 0.55, metal: 0.5 }), dead = new THREE.MeshStandardMaterial({ color: 0x4a4c48, roughness: 0.5 }), RM = { conc, steel: iron, light: dead };
    /* a lamp: light on the ground and walls, a glow, and the glass of the model that carries it */
    const lamp = (x, y, z, col, k, { fl = false, size = 1.2, o = 0.75, m = null, re = null } = {}) => { const i = W.lampHeads.length / 3; W.lampHeads.push(x, y, z); W.lampCol.push([...col, k]); const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(...col), transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); g.position.set(x, y, z); g.scale.setScalar(size); dyn.push(g);
      const mats = []; if (m) m.traverse(q => { if (!q.isMesh || re && !re.test(q.material.name)) return; q.material = q.material.clone(); q.material.emissive = new THREE.Color(...col); q.material.userData.ek = q.material.emissiveIntensity = 2.2; mats.push(q.material) }); const L = { i, x, y, z, g, on: true, fl, o, mats, kw: k };  FLOOD.lamps.push(L); return L };
    const WARM = [1, 0.78, 0.5], RED = [1, 0.16, 0.08], COLD = [0.55, 0.75, 1];
    const work = (x, y, z, ry, k = 1, o = {}) => { const w = put('worklight', x, z, ry, { h: 0.62, y, box: false }); return lamp(x + Math.sin(ry) * 0.2, y + 0.45, z + Math.cos(ry) * 0.2, WARM, k, { size: 1.5, m: w, re: /Glass/i, ...o }) };
    const flare = (x, y, z, k = 0.8, o = {}) => { put('flare', x, z, 0, { h: 0.34, y, box: false, rz: 0.12 }); return lamp(x, y + 0.36, z, RED, k, { fl: true, size: 1.1, ...o }) };

    /* ---------- the shell ---------- */
    ring('z', 12, 12, 36, RM); ring('x', CARZ, -18.5, 4, RM); ring('z', TRX, -44, -20, RM); ring('z', TRX, 10, 34, RM); ring('x', -15.5, -18.5, -2, RM);
    wall('x', 36, 8, 16, RH, [], brick); wall('x', -44, -31, -22, RH, [], conc); wall('x', 34, -31, -22, RH, [], conc);
    wall('x', 12, 4, 20, RH, [['arch', 12]], tile); wall('x', -2, 4, 20, RH, [], tile); wall('z', 20, -2, 12, RH, [['door', 1.5, 4.5, 2.6]], tile); wall('z', 4, -2, 12, RH, [['arch', CARZ]], tile);
    wall('z', -18.5, -20, 10, RH, [['arch', CARZ], ['arch', -15.5]], conc); wall('z', -31, -20, 10, RH, [['door', -13.5, -10.5, 2.8], ['door', -2.5, 0.5, 2.8]], brick); wall('x', -20, -31, -18.5, RH, [['arch', TRX]], conc); wall('x', 10, -31, -18.5, RH, [['arch', TRX]], conc);
    wall('z', -2, -24, -6, RH, [['arch', -15.5]], brick); wall('z', 20, -24, -6, RH, [], brick); wall('x', -24, -2, 20, RH, [['door', 4, 6.6, 2.6]], brick); wall('x', -6, -2, 20, RH, [['door', 9, 11.6, 2.6]], brick);
    /* dark rooms behind the side doors: they come out of these */
    const room = (x0, x1, z0, z1) => { slab(x0, x1, 2.9, 3.1, z0, z1, conc); if (x1 - x0 > 0) { addBox((x0 + x1) / 2, z0 - 0.2, (x1 - x0) / 2, 0.2, 0, 3); addBox((x0 + x1) / 2, z1 + 0.2, (x1 - x0) / 2, 0.2, 0, 3); addBox(x0 - 0.2, (z0 + z1) / 2, 0.2, (z1 - z0) / 2, 0, 3); addBox(x1 + 0.2, (z0 + z1) / 2, 0.2, (z1 - z0) / 2, 0, 3) } };
    slab(-37, -31, 2.8, 3, -14, 1, conc); wall('x', -14, -37, -31.2, 3, [], conc); wall('x', 1, -37, -31.2, 3, [], conc); wall('z', -37, -14, 1, 3, [], conc);
    slab(20, 26, 2.8, 3, -1, 7, conc); wall('x', -1, 20.2, 26, 3, [], conc); wall('x', 7, 20.2, 26, 3, [], conc); wall('z', 26, -1, 7, 3, [], conc);
    slab(1, 10, 2.8, 3, -30, -24, conc); wall('z', 1, -30, -24.2, 3, [], conc); wall('z', 10, -30, -24.2, 3, [], conc); wall('x', -30, 1, 10, 3, [], conc);
    slab(6, 15, 2.8, 3, -6, -2.2, conc); wall('z', 6, -5.8, -2.2, 3, [], conc); wall('z', 15, -5.8, -2.2, 3, [], conc);
    slab(4, 20, RH, RH + 0.2, -2, 12, conc); slab(-31, -18.5, RH, RH + 0.2, -20, 10, conc);
    /* the shaft room's roof has the way out in it */
    slab(-2, 16.4, RH, RH + 0.2, -24, -6, conc); slab(16.4, 20, RH, RH + 0.2, -24, -17.3, conc); slab(16.4, 20, RH, RH + 0.2, -13.7, -6, conc); for (const [x0, x1, z0, z1] of [[16.2, 16.4, -17.3, -13.7], [20, 20.2, -17.3, -13.7], [16.4, 20, -17.5, -17.3], [16.4, 20, -13.7, -13.5]]) slab(x0, x1, RH, RH + 5, z0, z1, brick);

    /* ---------- water ---------- */
    { const g = new THREE.PlaneGeometry(80, 84, 1, 1).rotateX(-Math.PI / 2); FLOOD.nm = waves(); const m = water(FLOOD.nm); const w = new THREE.Mesh(g, m); w.position.set(0, LEVEL, -4); w.userData.dyn = true; dyn.push(w); FLOOD.water = w }

    /* ---------- the approach ---------- */
    { const w = put('worklight', 0, 0, 0, { h: 0.7, box: false }); ROOT.remove(w); const p = new THREE.Group(); w.position.set(0, -1.7, 0); p.add(w); const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.2, 5).translate(0, -0.6, 0), iron); p.add(cord); p.position.set(12.9, 5.6, 21.5); FLOOD.swing = p; dyn.push(p); lamp(12.9, 4.1, 21.5, WARM, 1.25, { size: 1.7, m: w, re: /Glass/i }) }
    { const c = put('crate', 9.95, 29, 0.1, { len: 1.1, y: 0.2 }); flare(9.95, c ? c.box.h - 0.02 : 0.6, 29, 0.6) } put('barrel', 14.0, 17, 0, { h: 0.95 }); put('barrel', 14.1, 18.1, 1, { h: 0.95 });
    /* ---------- the pump room ---------- */
    for (const [x, z, r] of [[6.2, -0.9, 0], [8.4, -0.9, 0], [15.6, -0.9, 0], [17.8, -0.9, 0]]) put('valve', x, z, r, { h: 1.9 });
    put('ubox', 19.4, 7.2, -Math.PI / 2, { h: 1.7 }); put('gen', 18.6, 10.4, -2.4, { len: 1.3 }); work(18.6, 1.0, 10.4, -2.4, 0.95); put('rack', 5.0, 9.8, Math.PI / 2, { h: 1.8 }); put('barrel', 5.1, 11.2, 0, { h: 0.95 });
    { const c = put('crate', 12, -1.1, 0, { len: 1.5, y: 0.25 }), y = c ? c.box.h - 0.02 : 0.7, a = put('ammo', 12, -1.0, 0, { len: 0.7, y, box: false }); FLOOD.box = { p: new V3(12, y + 0.25, -1.0), m: a }; flare(12.62, y, -1.0, 0.5, { size: 0.9 }) }
    FLOOD.red = [flare(7.3, 1.5, -1.5, 1.2), flare(16.7, 1.5, -1.5, 1.2), flare(19.2, 2.7, 3, 1.1), flare(4.7, 1.9, 9.4, 1)];
    /* ---------- the car ---------- */
    { const c = carParts(true); c.position.set(CARX, 0, CARZ); ROOT.add(c); const h = FLOOD.len / 2 - 0.1, win = [-9.2, -4.9, -0.1, 4.8, 9.2].map(x => x + CARX);
      for (const s of [-1, 1]) { let u = CARX - h; for (const w of [...win, null]) { const e = w === null ? CARX + h : w - 1; if (e - u > 0.1) addBox((u + e) / 2, CARZ + s * 1.3, (e - u) / 2, 0.12, 0, 2.6); if (w !== null) { addBox(w, CARZ + s * 1.42, 1, 0.1, 0, 1.0, null, true).thru = true; u = w + 1 } } }
      lamp(CARX + 6.2, 2.45, CARZ, COLD, 0.5, { size: 0.8, o: 0.4, fl: true }); lamp(CARX - 5.8, 2.45, CARZ, COLD, 0.6, { size: 0.8, o: 0.4, fl: true }) }
    /* ---------- the junction ---------- */
    { const c = put('crate', -19.5, -5.6, Math.PI / 2, { len: 1.4, y: 0.25 }); work(-19.5, c ? c.box.h - 0.02 : 0.8, -5.6, -Math.PI / 2, 1.2) } put('barrel', -19.3, -8, 0, { h: 0.95 }); put('barrel', -19.4, -9.1, 2, { h: 0.95 }); put('ubox', -19.2, 8.4, -Math.PI / 2, { h: 1.7 });
    flare(-30.6, 1.7, -9.6, 1.1); flare(-30.6, 1.7, 2, 1.0); /* 0.34.0 the crew had this end lit: you see the mouth the crowd comes out of, and what was stacked beside it */ work(-30.45, 2.9, -16.4, Math.PI / 2, 1.25); work(-22.2, 3, -19.35, 0, 1.15); put('wcrate', -22.1, -18.9, 0.15, { len: 0.9, y: 0.1 }); put('barrel', -21.1, -19, 1, { h: 0.95 }); put('barrel', -30.1, -15.9, 2, { h: 0.95 }); lamp(-21.8, 5.4, -14.5, WARM, 0.8, { size: 1.1 });
    /* ---------- the east tunnel and the shaft ---------- */
    { const c = put('crate', -10, -13.3, 0.1, { len: 1.0, y: 0.2 }); flare(-10, c ? c.box.h - 0.02 : 0.6, -13.3, 0.9) }
    FLOOD.work = [work(4.2, 3.3, -23.6, 0, 1.15), work(12.8, 3.3, -6.4, Math.PI, 1.15), work(13.6, 3.3, -23.6, 0, 1.15), work(4.4, 3.3, -6.4, Math.PI, 1.15)];
    lamp(18.2, 7.4, -15.5, COLD, 1.5, { size: 3.4, o: 0.35 }); { const l = put('ladder', 19.0, -15.5, Math.PI, { h: 8.5, box: false }); if (l) { l.updateMatrixWorld(true); l.position.x += 19.78 - new THREE.Box3().setFromObject(l).max.x } }
    /* what the pumping crew left: valves on the walls, their crates, a rack */
    for (const [x, z, r] of [[18.9, -22.6, -Math.PI / 2], [18.9, -20.4, -Math.PI / 2], [18.9, -10.9, -Math.PI / 2]]) put('valve', x, z, r, { h: 2.1 }); put('crate', 11.6, -22.9, 0.1, { len: 1.3 }); put('crate', 12.9, -22.8, -0.1, { len: 1.2 }); put('rack', 2, -7, Math.PI, { h: 1.9 }); put('rack', 16.6, -6.8, Math.PI, { h: 1.9 }); put('trashbag', 0.2, -22.8, 0.4, { len: 0.9 });
    put('gen', 0.2, -8, 0.5, { len: 1.3 }); put('barrel', 18.9, -8, 0, { h: 0.95 }); put('barrel', 18.7, -9.2, 1, { h: 0.95 }); put('ubox', -1.4, -21, Math.PI / 2, { h: 1.7 });
    /* ---------- 0.34.0 what fifty years of repairs left on the walls, and what the crew dropped ---------- */
    { const { pipes, riser, papers } = dresser(put), no = { box: false }; pipes('z', 15.15, 12.6, 35.6, 3.5, 0.2); pipes('z', 15.3, 12.6, 35.6, 3.05, 0.1); pipes('z', 8.75, 12.6, 35.6, 3.3, 0.12); pipes('x', -1.62, 4.3, 19.7, 3.3, 0.24); pipes('x', -1.7, 4.3, 19.7, 3.75, 0.13); pipes('z', 4.35, 6.6, 11.8, 3.6, 0.18); for (const x of [6.2, 8.4, 15.6, 17.8]) riser(x + 0.55, -1.66, 0.2, 3.3, 0.13); pipes('x', 8.2, 4.4, 19.6, 5.6, 0.42); pipes('x', 1.6, 4.4, 19.6, 5.75, 0.26);
      pipes('x', -12.35, -18.2, -2.3, 3.4, 0.2); pipes('x', -18.62, -18.2, -2.3, 3.2, 0.13); pipes('z', -30.65, -19.6, 9.6, 4.3, 0.26); pipes('z', -30.72, -19.6, 9.6, 4.75, 0.13); pipes('z', -18.9, -12, 0, 5, 0.3); riser(-30.66, -8.6, 0.2, 4.3, 0.18); riser(-30.66, 2.9, 0.2, 4.3, 0.18);
      pipes('x', -23.65, -1.6, 19.6, 4.7, 0.3); pipes('x', -23.7, -1.6, 19.6, 5.2, 0.14); pipes('x', -6.35, -1.6, 19.6, 4.9, 0.22); riser(7.4, -23.68, 0.2, 4.7, 0.2); riser(-1.6, -12.4, 0.2, 5.6, 0.24); riser(19.65, -12.6, 0.2, 6, 0.2); pipes('z', 8, -23.6, -6.4, 5.8, 0.4);
      put('tyre', 14.2, 23.6, 0.4, { len: 0.7, y: 0.14, ...no }); put('wcrate', 9.6, 24.6, 0.5, { len: 0.8, y: 0.1 }); put('can', 14.3, 27.1, 1, { h: 0.5, y: 0.2, ...no }); put('wcrate', 9.4, 16.1, 0.3, { len: 0.6, y: 0.22, ...no }); put('wcrate', 19, 5.6, 0.2, { len: 0.8, y: 0.1 }); put('can', 18, 11.2, 2, { h: 0.5, y: 0.2, ...no }); put('wcrate', 5.1, 8.4, 0.2, { len: 0.6, y: 0.24, ...no }); put('tyre', -19.6, -3.6, 1, { len: 0.7, y: 0.14, ...no });
      put('wcrate', -29.9, 7.6, 0.3, { len: 0.9, y: 0.1 }); put('wcrate', -29.8, -18.4, 0.8, { len: 0.9, y: 0.1 }); put('debris', -29.6, 5.2, 0, { len: 1.8, y: 0.15, ...no }); put('barrel', -30.2, -17, 0, { h: 0.95 }); put('gen', -19.6, 5.6, -1.4, { len: 1.3 }); put('wcrate', -3.4, -13.1, 0.4, { len: 0.6, y: 0.24, ...no }); put('wcrate', 1.2, -22.6, 0.3, { len: 0.9, y: 0.1 }); put('debris', 7.6, -22.6, 1, { len: 1.8, y: 0.15, ...no }); put('can', 14.1, -22.7, 0, { h: 0.5, y: 0.2, ...no }); put('tyre', 6.4, -7.1, 2, { len: 0.7, y: 0.14, ...no }); put('wcrate', 13.8, -7.1, 0.1, { len: 0.9, y: 0.1 });
      put('bag1', 7.6, 11.2, 1.5, { len: 2.05, y: 0.3, ...no }); put('bag2', -29.6, -5, 0.1, { len: 2.05, y: 0.3, ...no }); }
    return ROOT });
  unifyWorld(out); bake(out); mark(out, ['THEY ARE', 'UNDER THE WATER'], 8, 2.1, -1.82, 0, 2.8, { shaky: 0.4 });
  /* ---------- pieces that move stay out of the still world ---------- */
  for (const o of dyn) out.add(o); for (const l of FLOOD.lamps) if (l.i < NL) FLOOD.water.material.uniforms.lp.value[l.i].set(l.x, l.y, l.z);
  { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (const [r, w, a] of [[56, 5, 1], [42, 4, 0.6], [27, 3, 0.35]]) { x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = w; x.beginPath(); x.arc(64, 64, r, 0, 7); x.stroke() } const t = new THREE.CanvasTexture(c), g = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2);
    for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, color: 0xaab8b4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; m.userData.dyn = true; m.renderOrder = 2; out.add(m); FLOOD.rings.push({ m, t: 0, k: 1 }) } }
  { const g = new THREE.Group(), one = carParts(false); for (let i = 0; i < FLOOD.cars; i++) { const c = i ? one.clone() : one; c.rotation.y = Math.PI / 2; c.position.z = -(i + 0.5) * FLOOD.len; g.add(c) } for (const s of [-0.95, 0.95]) for (const k of [2.6, 0.9]) { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0d0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); q.position.set(s, 1.0, 0.25); q.scale.setScalar(k); g.add(q) } g.position.x = TRX; g.visible = false; g.traverse(o => { o.userData.dyn = true }); out.add(g); FLOOD.train = g }
  { const w = norm('lantern'); if (w) { w.scale.setScalar(0.9); w.traverse(o => { if (o.isMesh) { o.userData.dyn = true; o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xff9a3c); o.material.emissiveIntensity = 0.35 } }); const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb060, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); q.position.y = 0.45; q.scale.setScalar(2.4); w.add(q); w.visible = false; out.add(w); FLOOD.lant = w } }
  out.visible = false; S.add(out);
  regLevel('tunnel', out, st, { dry: [-60, -60, 60, 60], hemi: 0.62, sky: 0x7c98b4, moon: 0.16, spec: 0.7, fog: 0x030506, near: 9, far: 40, lamp: { I: 34, R: 12.5, col: WARMC, fill: 0.36 } });
  /* the flares start unlit */
  for (const l of FLOOD.red) { l.on = false; LV_off(l) }
  return out;
}
const WARMC = [1, 0.8, 0.55];
function LV_off(l) { LV.all.tunnel.lfOn[l.i] = false; l.g.visible = false; for (const m of l.mats) m.emissiveIntensity = 0 }
