// The level: Hollis & 9th, a night crossroads. Static props are merged per material at load (bake);
// collision is a list of rotated boxes plus a 1 m nav grid with a flow field toward the player.
import { initAlive, aliveOn } from './alive.js';
import { FLOOR, THREE, S, TOUCH, DESK, HIFX, ARENA, rnd, clamp, PBR, tex, glowTex, load, opt, _v, _m4, CLOCK, shake, later } from './core.js';
import { batchStill, shadowOnly, prune } from './batch.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FX, explosion, flash, carBlast } from './fx.js';
import { snd } from './audio.js';
import { createLight } from '../../lib/jss-light.js';
import { shapeOf } from './shape.js';
import { streetLook, stepLook, lookOn } from './look.js';

// the shared studio lighting: lamp glare that fades out, and a moon shadow that moves in whole shadow-pixels. ?light=0 shows the old ones
const LT = createLight({ S, base: 'assets/light/', lite: TOUCH, use: [], flashes: 0 }), MOON = new THREE.Vector3();
export const W = { parts: [], boxes: [], cars: [], bars: [], fires: [], lamps: [], spawns: [], props: [], lampP: [], hydP: [], booms: [], dirty: true };
const STATIC = new THREE.Group(); S.add(STATIC);
const RW = 6, SW = 9, E = ARENA + 0.5;

// ---------- collision: rotated boxes ----------
// h = height (>= 0.9 stops bullets), obj = owner (car, barrier) for damage
export function addBox(cx, cz, hx, hz, ry = 0, h = 1.2, obj = null, climb = false) { const b = { cx, cz, hx, hz, c: Math.cos(ry), s: Math.sin(ry), h, obj, on: true, climb }; W.boxes.push(b); W.dirty = true; return b }
/* 0.14.1 turn a model so its sides line up with x and z (the turn with the smallest footprint): some cars sit at an angle inside their files,
   which gave them near-square hit boxes and wrong headings */
export function squareUp(o) { o.updateMatrixWorld(true); const P = [], v = new THREE.Vector3(); o.traverse(m => { if (!m.isMesh) return; const a = m.geometry.attributes.position, st = Math.max(1, (a.count / 900) | 0); for (let i = 0; i < a.count; i += st) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); P.push(v.x, v.z) } });
  let best = 0, ba = 1e9; for (let d = -45; d < 45; d++) { const c = Math.cos(d * Math.PI / 180), s = Math.sin(d * Math.PI / 180); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < P.length; i += 2) { const x = P[i] * c + P[i + 1] * s, z = -P[i] * s + P[i + 1] * c; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z } const A = (x1 - x0) * (z1 - z0) + Math.abs(d) * 1e-4; if (A < ba) { ba = A; best = d } }
  o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), best * Math.PI / 180)); o.updateMatrixWorld(true); return best }
function boxOf(o, pad = 0.05, h = null, obj = null) { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); return shapeOf(o, addBox((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, (b.max.x - b.min.x) / 2 + pad, (b.max.z - b.min.z) / 2 + pad, 0, h ?? (b.max.y - b.min.y), obj)) }
// push a circle out of every box it overlaps
export function collide(p, r, over = 0) {  /* over: he is big enough to step over anything lower than this */
  for (const b of W.boxes) { if (!b.on || b.climb || b.h < over) continue;
    const dx = p.x - b.cx, dz = p.z - b.cz; if (Math.abs(dx) > b.hx + b.hz + r + 1 || Math.abs(dz) > b.hx + b.hz + r + 1) continue;  // 0.29.0: out of reach on either axis is enough (was both: every box got the full test)
    const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
    const qx = clamp(lx, -b.hx, b.hx), qz = clamp(lz, -b.hz, b.hz); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
    if (d >= r) continue;
    if (d < 1e-4) { const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz); if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; d = 0; qx; } else { ex = 0; ez = Math.sign(lz) || 1 } const push = (px < pz ? px : pz) + r; const wx = ex * push, wz = ez * push; p.x += wx * b.c + wz * b.s; p.z += -wx * b.s + wz * b.c; continue }
    const k = (r - d) / d; const wx = ex * k, wz = ez * k; p.x += wx * b.c + wz * b.s; p.z += -wx * b.s + wz * b.c;
  }
  p.x = clamp(p.x, -ARENA + 0.6, ARENA - 0.6); p.z = clamp(p.z, -ARENA + 0.6, ARENA - 0.6);
}
// first cover box a ray (x,z -> dir) hits within len at shot height; returns {t, box} or null
export function rayCover(x, z, dx, dz, len, y = 1.1) {
  let best = null, bt = len;
  for (const b of W.boxes) { if (!b.on || b.h < y * 0.82 || b.ramp) continue;  /* 0.8.1: stairs and landings lift zombies, they hide nobody */
    const ox = x - b.cx, oz = z - b.cz; if (ox * ox + oz * oz > (len + b.hx + b.hz) ** 2) continue;
    const lx = ox * b.c - oz * b.s, lz = ox * b.s + oz * b.c, ldx = dx * b.c - dz * b.s, ldz = dx * b.s + dz * b.c;
    let t0 = 0, t1 = bt;
    for (const [o, d, h] of [[lx, ldx, b.hx], [lz, ldz, b.hz]]) { if (Math.abs(d) < 1e-6) { if (o < -h || o > h) { t0 = 1; t1 = 0 } continue } let a = (-h - o) / d, c = (h - o) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c) }
    if (t0 <= t1 && t0 < bt) { bt = t0; best = b }
  }
  return best ? { t: bt, box: best } : null;
}
/* 0.21.0 the wall over a doorway, a window or a stair opening: nothing walks into it, but it stops a round. Each: level, axis it faces, its plane, from, to, bottom, top */
export const LINTEL = []; export const lintel = (lv, axis, c, a, b, y0, y1) => LINTEL.push({ lv, axis, c, a, b, y0, y1 });
export const los = (ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz); return !rayCover(ax, az, dx / d, dz / d, d, 1.2) };

// ---------- nav grid and flow field (1 m cells, BFS from the player) ----------
const N = ARENA * 2, BLOCK = new Uint8Array(N * N), DIST = new Float32Array(N * N), DIST0 = DIST, Q = new Int32Array(N * N);
const cell = (x, z) => clamp(Math.floor(x + ARENA), 0, N - 1) + clamp(Math.floor(z + ARENA), 0, N - 1) * N;
function rebuildBlock() {
  BLOCK.fill(0); CLIMB.fill(0);
  for (const b of W.boxes) { if (!b.on || b.ramp && b.climb) continue; const R = Math.hypot(b.hx, b.hz) + 0.5;
    for (let z = Math.floor(b.cz - R); z <= Math.ceil(b.cz + R); z++) for (let x = Math.floor(b.cx - R); x <= Math.ceil(b.cx + R); x++) {
      if (x < -ARENA || x >= ARENA || z < -ARENA || z >= ARENA) continue;
      const ox = x + 0.5 - b.cx, oz = z + 0.5 - b.cz, lx = ox * b.c - oz * b.s, lz = ox * b.s + oz * b.c;
      if (Math.abs(lx) < b.hx + 0.35 && Math.abs(lz) < b.hz + 0.35) (b.climb ? CLIMB : BLOCK)[cell(x + 0.5, z + 0.5)] = b.climb ? 5 : 1 } }
  W.dirty = false;
}
/* 0.23.2 the field only changes when you cross into another metre of ground or something in the way moves, so it is worked out only then. The queue goes round
   (a corner reached twice used to run it off its end, and one refresh took 3 to 5 ms: every eighth frame was a slow one) */
let flowC = -1, frontC = -1; const DISTF = new Float32Array(N * N), COST = new Uint8Array(N * N), CLIMB = new Uint8Array(N * N), INQ = new Uint8Array(N * N), STEP = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
export function flow(px, pz) {
  const s = cell(px, pz); if (!W.dirty && s === flowC) return; if (W.dirty) rebuildBlock(); flowC = s; frontC = -1; fill(DIST, s, null);
}
function fill(DIST, s, cost) {
  const L = N * N; DIST.fill(1e9); INQ.fill(0); let h = 0, t = 1, n = 1; DIST[s] = 0; Q[0] = s; INQ[s] = 1;
  while (n > 0) { const c = Q[h]; if (++h === L) h = 0; n--; INQ[c] = 0; const cx = c % N, cz = (c / N) | 0, d = DIST[c];
    for (let i = 0; i < 8; i++) { const dx = STEP[i][0], dz = STEP[i][1], x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= N || z >= N) continue;
      const m = x + z * N, nd = Math.fround(d + (dx && dz ? 1.414 : 1) + (cost ? cost[m] : 0)); if (nd >= DIST[m] || BLOCK[m]) continue; if (dx && dz && (BLOCK[x + cz * N] || BLOCK[cx + z * N])) continue;
      DIST[m] = nd; if (!INQ[m]) { INQ[m] = 1; Q[t] = m; if (++t === L) t = 0; n++ } } }
}
/* 0.35.0 a second field, to the open ground in front of the lens: whoever is outside the picture follows this one, so everybody has one goal. The ground you stand on costs extra, so the way
   there goes round you and not through you. x, z: the lens; yaw: where it looks */
export function flowFront(x, z, yaw, px, pz) {
  if (flowC < 0) return false; const sx = Math.sin(yaw), sz = Math.cos(yaw); let g = -1;
  for (const r of [2.6, 3.2, 2.1, 3.9, 4.6]) { const c = cell(x + sx * r, z + sz * r); if (!BLOCK[c] && DIST[c] < r * 2 + 5) { g = c; break } }
  if (g < 0) { frontC = -1; return false }
  const k = g * N * N + cell(x, z); if (k === frontC) return true; frontC = k; COST.set(CLIMB);  /* over a seat row or a sill only when the way round is a long one */
  for (const [qx, qz] of [[x, z], [px, pz]]) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const X = Math.floor(qx) + a + 0.5, Z = Math.floor(qz) + b + 0.5, c = cell(X, Z); if (c !== g && Math.hypot(X - qx, Z - qz) < 1.5) COST[c] += 6 }
  fill(DISTF, g, COST); return true;
}
// direction to walk from (x,z): toward the lowest-distance neighbour
const OUT = { x: 0, z: 0, d: 0 };
export function flowDir(x, z, front = false) { const DIST = front ? DISTF : DIST0;
  /* 0.20.0 every neighbour nearer to you pulls, the nearest hardest, so the way round a corner is a curve and not a string of 45 degree turns */
  const c = cell(x, z), cx = c % N, cz = (c / N) | 0, d0 = DIST[c]; let bx = 0, bz = 0;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = cx + dx, Z = cz + dz; if ((!dx && !dz) || X < 0 || Z < 0 || X >= N || Z >= N) continue; const d = DIST[X + Z * N]; if (d >= d0) continue; if (dx && dz && (DIST[cx + dx + cz * N] > 1e8 || DIST[cx + (cz + dz) * N] > 1e8)) continue; const k = Math.min(3, d0 - d) ** 2 / (dx && dz ? 1.414 : 1); bx += dx * k; bz += dz * k }
  /* 0.35.0 on a shut cell (hard by a door frame) every open neighbour pulled the same and the pulls could cancel out: take the best one alone */
  if (front && d0 > 1e8) { let m = 1e8; bx = bz = 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = cx + dx, Z = cz + dz; if ((!dx && !dz) || X < 0 || Z < 0 || X >= N || Z >= N) continue; const d = DIST[X + Z * N] + (dx && dz ? 0.4 : 0); if (d < m) { m = d; bx = X + 0.5 - ARENA - x; bz = Z + 0.5 - ARENA - z } } }
  const l = Math.hypot(bx, bz) || 1; OUT.x = bx / l; OUT.z = bz / l; OUT.d = d0; return OUT;
}
export const blocked = (x, z) => BLOCK[cell(x, z)] === 1;
export const walkDist = (x, z) => DIST[cell(x, z)];
/* 0.20.0 can a body walk straight from a to b? Sight goes over a planter or a bench; feet do not */
export function clearWalk(ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, n = Math.ceil(Math.hypot(dx, dz) / 0.45); for (let i = 1; i <= n; i++) if (BLOCK[cell(ax + dx * i / n, az + dz * i / n)]) return false; return true }

// ---------- helpers ----------
// 0.34.0: split the car pack into cars. Each body node takes the four wheels nearest it, and the group is moved into the body's
// long axis along x (found from its wheels), keeping the pack's real size and upright turn. The sports car is left out (it reads as a toy on this street).
// The pack's bright showroom paint is pulled toward grey and darkened a touch so the cars sit in the night street.
/* 0.20.0 (Jacob: "vehicles, lamp posts, explosives ... to match the overall graphics quality"): the plain car pack with solid beige windows is gone. Six cars and trucks by Daniel
   Zhabotinsky and a post van by Comrade1280, each with its own paint, grime, clear glass, lights and cabin (assets/cars, built by tools/models/vehicles.mjs) */
const PAINT = { illinois: 0x16181a, negotiator: 0x16382a, wagon: 0x24505a, town: 0x9a9a96, pickup: 0x9a6418, van: 0x7a1420, postvan: 0xb8b4aa };
const WHEEL = /^Wheel_[A-D](_\d+)?$/;
function carKitsOf(...files) { const out = {}; for (const g of files) if (g) { g.scene.updateMatrixWorld(true); for (const c of [...g.scene.children, ...g.scene.children.flatMap(q => q.children)]) { const k = (/^car_([a-z]+)/.exec(c.name) || [])[1]; if (!k || out[k]) continue;
    c.traverse(m => { if (!m.isMesh) return; m.material = m.material.clone(); if (/bodymat|postvan$|citybus$|^Carrosserie|^Porte/i.test(m.material.name)) {
      m.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{float l=dot(diffuseColor.rgb,vec3(0.3,0.59,0.11));diffuseColor.rgb=mix(vec3(l),diffuseColor.rgb,0.9)*0.42+0.006;}') };  /* wet night: a little less colour, no pure black */
      m.material.customProgramCacheKey = () => 'cargrade2' } m.material.userData.wet = m.material.userData.metal = true });  /* keeps its shine: wet paint and chrome */
    out[k] = { scene: c, key: k } } } return out }
/* 0.20.0 the street light keeps its shape and gets a surface: galvanised steel with rain streaks and rust low down, on a concrete footing, with smooth sides */
function steelLamp(g) { if (!g) return; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (!o.isMesh) return; const m = o.material = o.material.clone(); o.geometry.computeBoundingBox(); m.color.setHex(0xffffff); m.roughness = 0.55; m.metalness = 0.35; m.side = THREE.DoubleSide;  /* a fallen one shows the inside of its base */
    const uL = { value: o.matrixWorld.clone() }; m.onBeforeCompile = sh => { sh.uniforms.uL = uL; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uL;varying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp=(uL*vec4(position,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vLp;float lh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ln(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lh(i),lh(i+vec2(1.,0.)),f.x),mix(lh(i+vec2(0.,1.)),lh(i+vec2(1.,1.)),f.x),f.y);}`)
        .replace('#include <map_fragment>', `{float a=atan(vLp.z,vLp.x-.75)*3.,g=ln(vec2(a*2.,vLp.y*9.))*.5+ln(vec2(a*7.,vLp.y*31.))*.5,st=ln(vec2(a*5.,vLp.y*.7)),r=smoothstep(.45,.8,g+.35*(1.-smoothstep(.4,2.2,vLp.y)))*(.35+.65*st);
vec3 steel=vec3(.21,.225,.23)*(.75+.5*g)*(.7+.45*st),rust=vec3(.17,.075,.035)*(.6+.8*g),con=vec3(.2,.19,.175)*(.65+.7*g);diffuseColor.rgb=mix(mix(steel,rust,r*.8),con,1.-smoothstep(.4,.42,vLp.y));}`) }; m.customProgramCacheKey = () => 'steellamp'; m.map = null; m.normalMap = null }) }
function prep(o, cast = true) { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = true } }); return o }
function place(g, x, y, z, ry = 0, s = 1, parent = STATIC) { const o = prep(g.scene.clone(true), false); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); parent.add(o); return o }
/* 0.14.1: height of the kit road or sidewalk under a point (road 0.09, walks 0.24), so street furniture and cars stand on it instead of sinking in */
const _gr = new THREE.Raycaster(); let GM = [];
function gy(x, z) { if (!GM.length) return 0; _gr.set(new THREE.Vector3(x, 3, z), new THREE.Vector3(0, -1, 0)); _gr.far = 4; const h = _gr.intersectObjects(GM, false)[0]; return h ? h.point.y : 0 }
/* the ground under everybody's feet, looked up once for each half metre and remembered */
/* 0.23.2 the table is filled in one go while loading: each miss used to test every triangle of the street, and a fight on fresh ground could stop the game for 60 ms */
let GH = null; const GW = 400;
function groundTable() { const T = GH = new Float32Array(GW * GW), got = new Uint8Array(GW * GW), v = [0, 1, 2].map(() => new THREE.Vector3());
  for (const m of GM) { const g = m.geometry, P = g.attributes.position, X = g.index, n = X ? X.count : P.count, sd = [].concat(m.material)[0].side, up = m.matrixWorld.determinant() < 0 ? -1 : 1;
    for (let t = 0; t + 2 < n; t += 3) { for (let c = 0; c < 3; c++) v[c].fromBufferAttribute(P, X ? X.getX(t + c) : t + c).applyMatrix4(m.matrixWorld); const [a, b, c] = v;
      const D = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z); if (Math.abs(D) < 1e-12 || (sd === THREE.FrontSide && D * up < 0) || (sd === THREE.BackSide && D * up > 0)) continue;  /* D over zero: it faces the sky */
      const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x) * 2 - 0.5) + 200), x1 = Math.min(GW - 1, Math.floor(Math.max(a.x, b.x, c.x) * 2 - 0.5) + 200), z0 = Math.max(0, Math.ceil(Math.min(a.z, b.z, c.z) * 2 - 0.5) + 200), z1 = Math.min(GW - 1, Math.floor(Math.max(a.z, b.z, c.z) * 2 - 0.5) + 200);
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const x = (i - 199.5) / 2, z = (j - 199.5) / 2, u = ((z - a.z) * (c.x - a.x) - (x - a.x) * (c.z - a.z)) / D, w = ((b.z - a.z) * (x - a.x) - (b.x - a.x) * (z - a.z)) / D; if (u < 0 || w < 0 || u + w > 1) continue;
        const y = a.y + u * (b.y - a.y) + w * (c.y - a.y), q = j * GW + i; if (y > 3 || y < -1 || got[q] && y <= T[q]) continue; got[q] = 1; T[q] = y } } } }
FLOOR.y = (x, z) => { if (!GM.length || LV.cur && LV.cur !== 'block') return 0; if (!GH) groundTable(); const fx = x * 2 - 0.5, fz = z * 2 - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, at = (a, b) => a < -200 || b < -200 || a > 199 || b > 199 ? 0 : GH[(b + 200) * GW + a + 200];
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v };
function piece(g, name, x, y, z, ry, parent) { const src = g.scene.getObjectByName(name); if (!src) return null; const o = src.clone(true); o.position.set(x, y, z); o.rotation.set(src.rotation.x, src.rotation.y + ry, src.rotation.z); prep(o, false); parent.add(o); return o }
function fitTo(o, len, axis = 'h') { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), s = b.getSize(_v); const k = len / (axis === 'y' ? s.y : Math.max(s.x, s.z)); o.scale.multiplyScalar(k); o.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(o); o.position.y -= b2.min.y; return o }
/* 0.14.1: a copied material keeps the street-light patch and its glow map slot, so it reuses the car's own shader. It used to build new ones on the spot: a half-second freeze when the first car caught fire */
const burn = (o, k = 0.3) => o.traverse(m => { if (m.isMesh && m.material) { const m0 = m.material; m.material = m0.clone(); m.material.onBeforeCompile = m0.onBeforeCompile; m.material.customProgramCacheKey = m0.customProgramCacheKey; if (m.material.color) m.material.color.multiplyScalar(k); if (m.material.emissive) { m.material.emissive.setRGB(0, 0, 0) } m.material.roughness = 0.95; m.material.metalness = 0.1 } });
// fbm noise baked once into a small tiling texture: one fetch per lookup instead of ~36 hashes per pixel
// (the procedural version made the ground shaders fill-rate bound on iPad-class GPUs)
const NOISE = (() => { const N = 256, P = 16, d = new Uint8Array(N * N * 4), L = (o) => { const n = P * o, g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = Math.random(); return { n, g } }, oc = [L(1), L(2), L(4)], w = [0.55, 0.3, 0.15];
  const vn = ({ n, g }, x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = (u, v) => g[((v % n) + n) % n * n + ((u % n) + n) % n];
    return (a(xi, yi) * (1 - sx) + a(xi + 1, yi) * sx) * (1 - sy) + (a(xi, yi + 1) * (1 - sx) + a(xi + 1, yi + 1) * sx) * sy };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; oc.forEach((o, k) => v += vn(o, x / N * o.n, y / N * o.n) * w[k]); const q = (y * N + x) * 4; d[q] = d[q + 1] = d[q + 2] = v * 255; d[q + 3] = 255 }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t })();
const GN = `uniform sampler2D tNoise;float gf(vec2 p){return texture2D(tNoise,p*0.0625).r;}`;
// 0.30.0 street light: every lamp bakes into one light map laid over the block (96 m, 256 texels), with shadows cast by
// the buildings, cars and walls. Every lit material reads it (patched into three's shared shader chunks), so the ground,
// the walls, the cast and the horde all pick up the same warm pools; puddles catch it as a wet sheen.
export const LF = { N: 256, X0: -48, S: 96, K: 4, on: [] };
LF.tex = new THREE.DataTexture(new Uint8Array(LF.N * LF.N * 4), LF.N, LF.N); LF.tex.magFilter = LF.tex.minFilter = THREE.LinearFilter; LF.tex.generateMipmaps = false; LF.tex.needsUpdate = true;
/* 0.21.0 (Jacob: "why does everything look so flat?"): the lamp field knew how bright a spot was but not where its light came from, so
   every face of a wall, a car or a zombie took the same light. A second map holds the way to the light (x, up, z) and how closed in the
   ground is (alpha). With it one cheap block of shader gives every surface in the game, on every device, a lit side and a shaded side, a
   highlight, dark corners, and relief taken from its own picture. LK: lamp height, highlight, relief, fill (set per level) */
LF.dir = new THREE.DataTexture(new Uint8Array(LF.N * LF.N * 4).fill(255), LF.N, LF.N); LF.dir.magFilter = LF.dir.minFilter = THREE.LinearFilter; LF.dir.generateMipmaps = false; LF.dir.needsUpdate = true;
const LK = new THREE.Vector4(5.2, HIFX ? 0 : 1, 1, 0.3);
{ const u = { value: [LF.tex, LF.dir] }, uk = { value: [LK] }; // an array value, so every material's uniform copy still points at the one texture
  for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon']) if (THREE.ShaderLib[k]) { THREE.ShaderLib[k].uniforms.lampTex = u; THREE.ShaderLib[k].uniforms.lampK = uk }
  const C = THREE.ShaderChunk;
  /* 0.23.3 a lamp out of reach adds exactly nothing, so its share of the work is skipped, spot by spot */
  { const w = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', p = C.lights_fragment_begin.split('#pragma unroll_loop_start');
    C.lights_fragment_begin = p.map(s => /getPointLightInfo|getSpotLightInfo/.test(s) ? s.replace(w, 'if ( directLight.visible ) { ' + w + ' }') : s).join('#pragma unroll_loop_start') }
  C.shadowmap_pars_vertex = '#define LAMP_FIELD\nvarying vec3 vLampW;\n' + C.shadowmap_pars_vertex;
  C.worldpos_vertex += '\n#ifdef LAMP_FIELD\n{vec4 lw=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nlw=instanceMatrix*lw;\n#endif\nvLampW=(modelMatrix*lw).xyz;}\n#endif\n';
  C.lights_pars_begin = 'varying vec3 vLampW;\nuniform sampler2D lampTex[2];uniform vec4 lampK[1];\n' + C.lights_pars_begin;
  /* relief from the picture: darker is deeper (mortar, seams, cloth folds). No extra texture; gone past 16 m, where it would shimmer */
  C.normal_fragment_maps += `
#if defined(USE_MAP) && !defined(USE_NORMALMAP) && !defined(USE_BUMPMAP) && !defined(NO_RELIEF)
{float rd=length(vViewPosition),rk=lampK[0].z*smoothstep(16.0,4.0,rd);if(rk>0.01){float rh=sqrt(max(dot(diffuseColor.rgb,vec3(0.3,0.6,0.1)),0.0));
vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);
vec2 dh=clamp(vec2(dFdx(rh),dFdy(rh)),-0.12,0.12)*0.022*rk;vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2);normal=normalize(max(abs(dt),1e-9)*normal+gr);}}
#endif
`;
  C.lights_fragment_end += `
{vec3 lnW=inverseTransformDirection(normal,viewMatrix);
vec2 luv=(vLampW.xz+lnW.xz*0.45+${(-LF.X0).toFixed(1)})/${LF.S.toFixed(1)};
vec3 lf=texture2D(lampTex[0],luv).rgb;lf*=lf*${LF.K.toFixed(1)};
#ifdef HELD_GUN
lf=vec3(1.2,1.15,1.08);
#endif
vec4 ld=texture2D(lampTex[1],luv);
#ifdef HELD_GUN
ld=vec4(.5,.5,.5,1.);
#endif
vec3 lD=ld.xyz*2.0-1.0;float lH=lampK[0].x,up=max(lD.y,0.12),one=clamp(length(lD),0.0,1.0);
/* the spot on the ground knows its lamp; from up here the same lamp is nearer and lower */
vec2 lh=lD.xz/up*lH;float hh=dot(lh,lh);vec3 lv=vec3(lh.x,lH-vLampW.y,lh.y);float l2=max(dot(lv,lv),0.6),g2=hh+lH*lH;vec3 lw=lv*inversesqrt(l2);
float cg=max(lH*inversesqrt(g2),0.3),nl=max(dot(lnW,lw),0.0);
float dirK=min(nl/cg*min(g2/l2,2.6),3.2);
float ao=mix(ld.a,1.0,smoothstep(0.0,1.7,vLampW.y)*(1.0-0.35*step(abs(lnW.y),0.5)));
float fill=lampK[0].w*(0.8+0.2*lnW.y);
vec3 lE=lf*mix(fill+0.55,dirK*0.86+fill*0.5,one)*(1.0-smoothstep(lH+1.0,lH+5.5,vLampW.y));
reflectedLight.indirectDiffuse*=ao;reflectedLight.directDiffuse*=mix(1.0,ao,0.6);reflectedLight.indirectDiffuse+=diffuseColor.rgb*lE*ao;
#ifdef CAST
/* light off the walls and floor behind you reaches the side of a body that faces you: without it anyone with a lamp at his back was a black shape with a chalk outline */
{float fv=max(dot(lnW,normalize(cameraPosition-vLampW)),0.0);reflectedLight.indirectDiffuse+=diffuseColor.rgb*(lf*0.65+vec3(0.18,0.185,0.2))*(0.2+0.8*fv)*(1.0-0.45*dirK/3.2);}
#endif
#ifdef STANDARD
if(lampK[0].y>0.0){vec3 lV=normalize(cameraPosition-vLampW),hv=normalize(lw+lV);float r1=max(roughnessFactor,0.12),a1=r1*r1,a2=a1*a1,nh=max(dot(lnW,hv),0.0),dd=nh*nh*(a2-1.0)+1.0,nv=max(dot(lnW,lV),0.0);
vec3 f0=mix(vec3(0.04),diffuseColor.rgb*1.4+0.12,metalnessFactor);float fr=pow(1.0-nv,5.0);
reflectedLight.directSpecular+=lf*min(g2/l2,2.6)*nl*min(a2/(dd*dd)*0.25/max(0.12,nv+0.25),6.0)*
#ifdef CAST
f0*0.8
#else
(f0+(1.0-f0)*pow(1.0-max(dot(hv,lV),0.0),5.0))
#endif
*one*ao*lampK[0].y;
#if !defined(USE_ENVMAP) && !defined(CAST)
/* what a night street puts in a shiny surface: dark ground, a lit band along the horizon, cold sky */
vec3 rv=reflect(-lV,lnW);float gl=1.0-r1;gl*=gl;vec3 ev=mix(vec3(0.012,0.011,0.010),vec3(0.03,0.042,0.065),smoothstep(-0.05,0.35,rv.y))+(lf*0.55+0.012)*exp(-abs(rv.y-0.06)*7.0);
reflectedLight.indirectSpecular+=ev*(f0+(1.0-f0)*fr*gl)*(gl*2.2+metalnessFactor*0.5)*ao*lampK[0].y;
#endif
}
#endif
}
` }
/* 0.13.0 style frame (PC High only): the street lamps also shine as highlights. Each lamp is a small sphere light (radius
   widens the highlight, Karis' trick), so wet puddles and car paint show the long sodium streaks of a rainy street, and the
   lamp field above dims them where its light is blocked. One shared uniform array (like lampTex) holds every head. */
export const LSP = { N: 24, v: [] }; for (let i = 0; i < LSP.N; i++) LSP.v.push(new THREE.Vector4(0, -99, 0, 0));
if (HIFX) { const u = { value: LSP.v }; for (const k of ['standard', 'physical']) if (THREE.ShaderLib[k]) THREE.ShaderLib[k].uniforms.lampSp = u;
  const C = THREE.ShaderChunk; C.lights_pars_begin = 'uniform vec4 lampSp[' + LSP.N + '];\n' + C.lights_pars_begin;
  C.lights_fragment_end += `
#ifdef STANDARD
{vec3 lnS=inverseTransformDirection(normal,viewMatrix),Vw=normalize(cameraPosition-vLampW);
float wao=mix(1.0,0.42+0.58*smoothstep(0.0,1.6,vLampW.y),(1.0-abs(lnS.y))*step(vLampW.y,1.6));reflectedLight.directDiffuse*=wao;reflectedLight.indirectDiffuse*=wao;float ra=max(roughnessFactor,0.03);ra*=ra;vec3 acc=vec3(0.0);
vec3 lfo=texture2D(lampTex[0],(vLampW.xz+${(-LF.X0).toFixed(1)})/${LF.S.toFixed(1)}).rgb;float gk=smoothstep(0.02,0.16,dot(lfo,vec3(0.333)))*smoothstep(0.55,0.12,roughnessFactor);
/* 0.23.3 rough or unlit ground takes no highlight: brick and concrete used to work out all 24 lamps and throw the answer away */
if(gk>0.0)for(int i=0;i<${LSP.N};i++){vec4 L=lampSp[i];if(L.w<=0.0)continue;vec3 Ld=L.xyz-vLampW;float d2=max(dot(Ld,Ld),0.25);if(d2>=900.0)continue;vec3 l=Ld*inversesqrt(d2);vec3 h=normalize(l+Vw);
float nl=max(dot(lnS,l),0.0),nh=max(dot(lnS,h),0.0),a2=min(1.0,ra+0.05*inversesqrt(d2));float en=ra/a2;a2*=a2;float dd=nh*nh*(a2-1.0)+1.0;
float F=0.04+0.96*pow(1.0-max(dot(h,Vw),0.0),5.0);acc+=L.w*(a2/(3.14159*dd*dd))*en*en*F*nl/d2*smoothstep(900.0,100.0,d2);}
reflectedLight.directSpecular+=acc*vec3(1.0,0.62,0.3)*gk;}
#endif
` }
const SODIUM = [1.0, 0.62, 0.3];
// the bake: a heightfield of every solid box, then each texel adds the lamps it can see (a short march toward each head).
// 0.33.1: given a spot (a lamp that just fell), only the texels its light reached are rebaked: the whole map cost 50-70 ms on
// a desktop, a visible hitch on an iPad. The window carries a margin so the spread and blur at its edge match the full bake
/* 0.23.2 work that may take its time: a couple of milliseconds a frame, oldest first. Putting out one street light used to hold a frame for 30 ms or more */
const JOBS = [], finish = g => { while (!g.next().done); };
function stepJobs() { const t = performance.now(); while (JOBS.length && performance.now() - t < 2) if (JOBS[0].next().done) JOBS.shift() }
export function bakeLamps(at = null) { const g = lampBake(at); if (at) JOBS.push(g); else { JOBS.length = 0; finish(g) } }
function* lampBake(at) { if (!W.lampHeads) return; const { N, X0, S: SZ, K } = LF, cs = SZ / N, hf = new Float32Array(N * N), D = new Float32Array(N * N * 3), LC = W.lampCol, sum = c => c[0] + c[1] + c[2], V = new Float32Array(N * N * 3), heads = W.lampHeads;
  const C = LF.cfg || {}, R = C.R ?? 11.5, I = C.I ?? 80, COL0 = C.col || SODIUM, S0 = sum(COL0), M = 7, full = !at, wi = v => Math.floor((v - X0) / cs);
  const o0 = full ? 0 : Math.max(0, wi(at[0] - R) - 1), o1 = full ? N - 1 : Math.min(N - 1, wi(at[0] + R) + 1), p0 = full ? 0 : Math.max(0, wi(at[1] - R) - 1), p1 = full ? N - 1 : Math.min(N - 1, wi(at[1] + R) + 1); // texels written
  const a0 = Math.max(0, o0 - M), a1 = Math.min(N - 1, o1 + M), b0 = Math.max(0, p0 - M), b1 = Math.min(N - 1, p1 + M);                                       // texels computed
  const RT = Math.ceil(R / cs) + 1, h0 = Math.max(0, a0 - RT), h1 = Math.min(N - 1, a1 + RT), g0 = Math.max(0, b0 - RT), g1 = Math.min(N - 1, b1 + RT); // heightfield the marches read
  for (const b of W.boxes) { if (!b.on || b.ramp || b.h < 0.4 || (b.hx < 0.3 && b.hz < 0.3)) continue; const r = Math.hypot(b.hx, b.hz);
    const i0 = Math.max(h0, Math.floor((b.cx - r - X0) / cs)), i1 = Math.min(h1, Math.ceil((b.cx + r - X0) / cs)), j0 = Math.max(g0, Math.floor((b.cz - r - X0) / cs)), j1 = Math.min(g1, Math.ceil((b.cz + r - X0) / cs)); if (i0 > i1 || j0 > j1) continue;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = X0 + (i + 0.5) * cs - b.cx, dz = X0 + (j + 0.5) * cs - b.cz, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
      if (Math.abs(lx) <= b.hx && Math.abs(lz) <= b.hz && b.h > hf[j * N + i]) hf[j * N + i] = b.h } }
  for (let l = 0; l < heads.length / 3; l++) { if (LF.on[l] === false) continue; const hx = heads[l * 3], hy = heads[l * 3 + 1], hz = heads[l * 3 + 2];
    /* 0.23.0 a lamp may have its own colour and strength: [r, g, b, times the level's strength] */
    const lc = LC && LC[l], COL = lc ? lc.slice(0, 3).map(v => v * S0 / sum(lc.slice(0, 3))) : COL0, IK = I * (lc ? lc[3] ?? 1 : 1);
    const i0 = Math.max(a0, Math.floor((hx - R - X0) / cs)), i1 = Math.min(a1, Math.ceil((hx + R - X0) / cs)), j0 = Math.max(b0, Math.floor((hz - R - X0) / cs)), j1 = Math.min(b1, Math.ceil((hz + R - X0) / cs)); if (i0 > i1 || j0 > j1) continue;
    for (let j = j0; j <= j1; j++, yield) for (let i = i0; i <= i1; i++) { const q = j * N + i; if (hf[q] > 0) continue;
      const x = X0 + (i + 0.5) * cs, z = X0 + (j + 0.5) * cs, dx = hx - x, dz = hz - z, h2 = dx * dx + dz * dz; if (h2 > R * R) continue;
      const dy = hy - 0.3, d2 = h2 + dy * dy, w = 1 - (h2 / (R * R)) ** 2, cos = dy / Math.sqrt(d2); let e = IK * cos * cos * cos * w * w / d2;
      const n = Math.ceil(Math.sqrt(h2) / (cs * 1.2)); for (let k = 1; k < n; k++) { const t = k / n, y = 0.3 + dy * t, ii = Math.floor((x + dx * t - X0) / cs), jj = Math.floor((z + dz * t - X0) / cs);
        if (hf[jj * N + ii] > y) { e = 0; break } }
      if (e > 0) { D[q * 3] += e * COL[0]; D[q * 3 + 1] += e * COL[1]; D[q * 3 + 2] += e * COL[2]; const l1 = e / Math.sqrt(d2); V[q * 3] += dx * l1; V[q * 3 + 1] += dy * l1; V[q * 3 + 2] += dz * l1 } } }
  // solid texels take the light of the open ground beside them (so a wall facing a lamp is lit at its foot)
  const c0 = Math.max(1, a0), c1 = Math.min(N - 2, a1), d0 = Math.max(1, b0), d1 = Math.min(N - 2, b1);
  for (let pass = 0; pass < 3; pass++) { const src = D.slice(), sv = V.slice(); for (let j = d0; j <= d1; j++, yield) for (let i = c0; i <= c1; i++) { const q = j * N + i; if (!hf[q]) continue; let bo = -1, bv = D[q * 3]; for (const o of [q - 1, q + 1, q - N, q + N]) if (src[o * 3] > bv) { bv = src[o * 3]; bo = o } if (bo >= 0) for (let c = 0; c < 3; c++) V[q * 3 + c] = sv[bo * 3 + c];
    for (const o of [q - 1, q + 1, q - N, q + N]) for (let c = 0; c < 3; c++) if (src[o * 3 + c] > D[q * 3 + c]) D[q * 3 + c] = src[o * 3 + c] } }
  // soften the shadow edges (two box-blur passes)
  for (let pass = 0; pass < 2; pass++) { const src = D.slice(); for (let j = d0; j <= d1; j++, yield) for (let i = c0; i <= c1; i++) for (let c = 0; c < 3; c++) { let s = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) s += src[((j + v) * N + i + u) * 3 + c]; D[(j * N + i) * 3 + c] = s / 9 } const sv = V.slice(); for (let j = d0; j <= d1; j++, yield) for (let i = c0; i <= c1; i++) for (let c = 0; c < 3; c++) { let s = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) s += sv[((j + v) * N + i + u) * 3 + c]; V[(j * N + i) * 3 + c] = s / 9 } }
  const px = LF.tex.image.data; for (let j = p0; j <= p1; j++, yield) for (let i = o0; i <= o1; i++) { const q = j * N + i; for (let c = 0; c < 3; c++) px[q * 4 + c] = Math.round(Math.sqrt(Math.min(1, D[q * 3 + c] / K)) * 255); px[q * 4 + 3] = 255 }
  { const pd = LF.dir.image.data, kn = []; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const r = Math.hypot(u, v); if (r <= 3.2) kn.push([v * N + u, Math.exp(-r * r / 4.5)]) } let kw = 0; for (const k of kn) kw += k[1];
    for (let j = p0; j <= p1; j++, yield) for (let i = o0; i <= o1; i++) { const q = j * N + i, L = Math.hypot(V[q * 3], V[q * 3 + 1], V[q * 3 + 2]), E = (D[q * 3] + D[q * 3 + 1] + D[q * 3 + 2]) / S0 || 0; const k = E > 1e-5 ? Math.min(1, L / E) / (L || 1) : 0;
      for (let c = 0; c < 3; c++) pd[q * 4 + c] = Math.round((k ? V[q * 3 + c] * k : c === 1 ? 0.6 : 0) * 127.5 + 127.5);
      let s = 0; if (i > 2 && j > 2 && i < N - 3 && j < N - 3) for (const [o, w] of kn) if (hf[q + o] > 0.6) s += w * Math.min(1, hf[q + o] / 1.4); pd[q * 4 + 3] = Math.round(255 * (1 - 0.72 * Math.min(1, s / kw * 1.5))) }
    LF.dir.needsUpdate = true; let hy = 0; for (let l = 0; l < heads.length / 3; l++) hy += heads[l * 3 + 1]; if (heads.length) LK.x = clamp(hy / (heads.length / 3), 2, 8) }
  LF.tex.needsUpdate = true; W.lampTex = LF.tex; W.LF = LF }
// 0.30.0: a thin ground mist drifting through the block, lit by the same street-light map (one transparent plane)
function mist() {
  const m = new THREE.ShaderMaterial({ uniforms: { tN: { value: NOISE }, tL: { value: LF.tex }, uT: W.mistT = { value: 0 } }, transparent: true, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform sampler2D tN,tL;uniform float uT;varying vec3 vW;void main(){vec2 p=vW.xz;
float n=texture2D(tN,p*0.045+vec2(uT*0.012,uT*0.007)).r*0.6+texture2D(tN,p*0.11-vec2(uT*0.02,-uT*0.008)).r*0.4;
vec3 l=texture2D(tL,(p+${(-LF.X0).toFixed(1)})/${LF.S.toFixed(1)}).rgb;l*=l*${LF.K.toFixed(1)};
float e=smoothstep(${(LF.S / 2).toFixed(1)},${(LF.S / 2 - 6).toFixed(1)},max(abs(p.x),abs(p.y)));
gl_FragColor=vec4(vec3(0.04,0.055,0.08)+l*0.045,smoothstep(0.4,0.8,n)*0.08*e);}` });
  const g = new THREE.PlaneGeometry(LF.S, LF.S).rotateX(-Math.PI / 2), o = new THREE.Mesh(g, m); o.position.y = 0.42; o.renderOrder = -1; o.frustumCulled = false; S.add(o); W.mist = o }
// world-space grime: cracked patches, dark wear and wet puddles that catch the lamps (nothing visibly tiles)
/* 0.10.0 road kit (assets/kit/downtown_street.glb): darkened and weathered for the night street. The asphalt takes the same
   wet sheen and world-space cracks as the old roads; the curb and walk trim sheet gets dirt only (it is an atlas, so no world UVs) */
function streetKit(g) {
  const seen = new Set();
  g.scene.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { if (seen.has(m)) continue; seen.add(m); m.side = THREE.FrontSide; m.vertexColors = false;  /* the kit's COLOR_0 is a shader mask, not paint (it tinted the curbs red) */
    if (m.name === 'MI_Asphalt') { m.color.setHex(0x8a8e96); m.roughness = 1; grime(m, { cracks: tex('AsphaltDamage001_c', [1, 1], true), wet: true, key: 'kroad', dirt: 0.2, ...(HIFX ? { wr: 0.14, wd: 0.5, pc: 0.57, dn: tex('Asphalt031_nr'), da: tex('Asphalt031_c', [1, 1], true) } : {}) }); if (HIFX) { m.roughness = 0.62; m.userData.envK = 0.3 } }
    else if (m.name === 'MI_Trim_MetalConcrete') { m.color.setHex(0x8c8984); grime(m, { key: 'ktrim', dirt: 0.5, wet: true, ...(HIFX ? { wr: 0.12, wd: 0.35 } : {}) }) }
    else if (m.name === 'MI_StreetDecals') { m.color.setHex(0xb0aca2); m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2 }
    else if (m.name === 'MI_Ornaments') m.color.setHex(0x9a9690) } });
  const Y = 0.165, A0 = 12.333, put = (n, x, z, ry) => piece(g, n, x, Y, z, ry, STATIC);
  put('Street_4WayIntersection', 0, 0, 0);
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 0; k < (DESK ? 10 : 8); k++) { const u = A0 + 3 + k * 6; put('Street_4Lane', ax * u, az * u, ax ? 0 : Math.PI / 2) }
  /* 0.14.1: the crossing's own asphalt stops 3 m short of the first lane piece, so all four zebra crossings lay on bare lot gravel (green with moss on some loads). A short length of the same road closes each gap */
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = new THREE.Group(), o = piece(g, 'Street_4Lane', 0, 0, 0, 0, w); if (!o) break; w.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true), L = b.max.x - b.min.x, u0 = 8.7, u1 = A0 + 0.02; o.position.x -= (b.min.x + b.max.x) / 2;
    w.scale.set((u1 - u0) / L, 1, 1); const u = (u0 + u1) / 2; w.position.set(ax * u, Y - 0.006, az * u); w.rotation.y = ax ? 0 : Math.PI / 2; STATIC.add(w) }
  // the kit's road runs carry no lane paint: the worn double yellow and dashed lanes from 0.31.0, from the crosswalks out
  const white = roadPaint(0xa8a59c, 'w'), yellow = roadPaint(0xa87c26, 'y'), strip = (m, x, z, w, l, r) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, l), m); o.rotation.set(-Math.PI / 2, 0, r); o.position.set(x, 0.022, z); STATIC.add(o) };
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const r = ax ? Math.PI / 2 : 0, at = (u, v) => ax ? [ax * u, v] : [v, az * u], u0 = A0 + 0.4, UE = DESK ? 72 : 60, L = UE - u0;
    for (const v of [-0.13, 0.13]) strip(yellow, ...at(u0 + L / 2, v), 0.11, L, r);
    for (let u = u0 + 2; u < UE; u += 9) for (const v of [-RW / 2, RW / 2]) strip(white, ...at(u + 1.5, v), 0.12, 3, r) }
  // a manhole in each arm's outbound lane and storm drains at the gutters, as on a real crossing
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = (ax + az > 0 ? -1 : 1) * 3;
    piece(g, 'Prop_ManholeCover', ax * 22 + (az ? v : 0), 0.02, az * 22 + (ax ? v : 0), 0, STATIC);
    for (const sv of [-1, 1]) piece(g, 'Prop_Drain', ax * 15 + (az ? sv * 5.75 : 0), 0.018, az * 15 + (ax ? sv * 5.75 : 0), 0, STATIC) }
}
/* 0.11.0 kit pieces: COLOR_0 is a shader mask in this kit, not paint; drop it (it also kept bake() from merging pieces with others) */
function kitPrep(g) { if (!g) return g; g.scene.traverse(o => { if (o.isMesh && o.geometry.attributes.color) o.geometry.deleteAttribute('color'); if (o.material) for (const m of [].concat(o.material)) m.vertexColors = false }); return g }
/* 0.11.0 (Jacob: "buildings next"): the edge-of-block frame built from the Downtown City MegaKit's 2 m wall modules (CC0) instead of
   the decimated top-down facades: storefronts and a door on the street floor, a moulded band, brick floors of trimmed windows, a
   cornice. Two styles alternate (red brick over dark metal shopfronts; pale brick over green-trim shopfronts). One window in five
   is lit (the kit's own room-behind-glass picture made emissive); glass panes are dropped (hundreds of blended draws for a pane
   you can't see at night). Every third street-floor module is a breakable storefront, as before. */
let KF = null; const _ko = new THREE.Vector3();
function kitFaceMats(g) { if (KF) return KF; const lit = [], seen = new Set(); let fake = null;
  g.scene.traverse(o => { if (!o.isMesh) return; const m = o.material; if (seen.has(m)) return; seen.add(m); if (m.name === 'MI_FakeInterior') fake = m; m.side = THREE.FrontSide });
  if (fake) for (const c of [0xffb070, 0xa8c8ff]) { const l = fake.clone(); l.emissive = new THREE.Color(c); l.emissiveMap = fake.map; l.emissiveIntensity = 1.1; lit.push(l) }
  if (fake) fake.color.multiplyScalar(0.35);  /* unlit rooms read dark at night */
  return KF = { lit, fake } }
/* 0.21.0 each piece of this kit carries its own offset (its middle, 1.5 m up). piece() dropped it, so every wall stood 1.5 m deep in the pavement: squat shopfronts, doors cut in half */
const _kv = new THREE.Vector3(), _ky = new THREE.Vector3(0, 1, 0);
function kitPiece(g, name, x, y, z, ry, gp, litM, sx = 1, sy = 1) { const o = piece(g, name, x, y, z, ry, gp); if (!o) return null;
  const s0 = g.scene.getObjectByName(name); o.position.add(_kv.copy(s0.position).multiply(_ko.set(sx, sy, 1)).applyAxisAngle(_ky, ry)); if (sx !== 1 || sy !== 1) o.scale.set(o.scale.x * sx, o.scale.y * sy, o.scale.z);
  const drop = []; o.traverse(m => { if (!m.isMesh) return; const n = m.material.name; if (n === 'MI_Glass') drop.push(m); else if (litM && n === 'MI_FakeInterior') m.material = litM });
  for (const m of drop) m.parent.remove(m); return o }
function kitFace(g, gp, sx, sz, ux, uz, ry, nx, nz, len, floors, k0, red, solid = false, open = null) { const F = kitFaceMats(g), n = Math.floor(len / 2), off = (len - n * 2) / 2, fz = kitFront(g);
  const S1 = red ? { shop: 'Metal_FirstFloor_Window', wall: 'Metal_FirstFloor_Wall', win: ['Brick_Window_Trim_Single', 'Brick_Window_Trim_Single', 'Brick_Window_Square_Single'], top: 'Cornice_Trim_Center' }
    : { shop: 'Trim_FirstFloor_Window001', wall: 'Trim_FirstFloor_Wall', win: ['Brick_Window_Square_Single', 'Brick_Window_Trim_Single', 'Brick_Window_Square_Single'], top: 'Cornice_Brick_Center' };
  for (let i = 0; i < n; i++) { const a = off + i * 2 + 1, x = sx + ux * a, z = sz + uz * a, h = (i * 7 + k0 * 13) % 11;
    const door = i % 6 === 3, breakable = !solid && !door && i % 3 === 1; const gap = open && open(x, z);  /* open: leave the street floor out here (a gateway) */ const g0 = breakable ? new THREE.Group() : gp; if (breakable) { S.add(g0); W.fronts.push(g0) }
    if (gap) { } else if (door) { kitPiece(g, 'DoorFrame_Trim', x, 0, z, ry, gp); kitPiece(g, 'Door_2', x + ux * 0.5, 0, z + uz * 0.5, ry, gp) }
    else kitPiece(g, h === 5 || h === 8 ? S1.wall : !breakable && h % 3 === 0 ? 'Brick_Plain_3' : S1.shop, x, 0, z, ry, g0, h % 3 === 1 || h === 6 ? F.lit[0] : null);  /* 0.21.0 a street of dark glass bays read as a building with no ground floor: brick, lit shops and pulled shutters in turn */
    if (!gap && !door && !breakable && (h === 5 || h === 8)) shutter(gp, x + nx * fz, z + nz * fz, ry, (i + k0) % 2);
    if (breakable) storefront(g0, x - nx * 0.4, z - nz * 0.4, ry, nx, nz);
    kitPiece(g, 'Brick_Ornament_Horizontal', x, 3, z, ry, gp);
    for (let f = 1; f <= floors; f++) { const k = (i + f * 2 + k0) % 3, lit = (i * 5 + f * 3 + k0 * 7) % 5 === 0;
      kitPiece(g, (i + f + k0) % 9 === 4 ? 'Brick_Plain_3' : S1.win[k], x, f * 3, z, ry, gp, lit ? F.lit[(i + f) % 2] : null) }
    kitPiece(g, S1.top, x, floors * 3 + 3, z, ry, gp) }
  /* the strip left over at each end of a wall was an open black slot at every corner */
  if (off > 0.02) for (const a of [off / 2, len - off / 2]) for (let f = 0; f <= floors; f++) kitPiece(g, 'Brick_Plain_3', sx + ux * a, f * 3, sz + uz * a, ry, gp, null, off / 2);
  if (DR) { const ae = off + 2 * (2 + (k0 * 5) % Math.max(1, n - 5)) + 1; fireEscape(gp, sx + ux * ae + nx * fz, sz + uz * ae + nz * fz, ry, 1, floors, true);
    for (const a of [0.15, len - 0.15]) downpipe(gp, sx + ux * a + nx * fz, sz + uz * a + nz * fz, ry, floors * 3 + 3) } }
let KFZ = null; /* how far the kit's wall modules stand out from their origin (their street face) */
function kitFront(g) { if (KFZ !== null) return KFZ; const s = g.scene.getObjectByName('Brick_Window_Square_Single'); if (!s) return KFZ = 0; const o = s.clone(true); o.updateMatrixWorld(true); return KFZ = new THREE.Box3().setFromObject(o).max.z }
/* 0.11.0 the streets beyond the block, desktop only: the kit's three finished buildings (5 to 9 storeys) line every arm from the
   block's edge into the haze, fronts on the sidewalk, so looking down a street shows a city instead of black boxes and sky.
   Outside the play area (spawns stay inside 38.5 m), so nothing walks into them; they cast no shadow (outside the moon's box). */
function canyon(g, gf) { if (!g) return; const F = gf ? kitFaceMats(gf) : { lit: [] }, IN = {}, names = ['Building_Medium_2001', 'Building_Large_2', 'Building_Small_1'];
  /* 0.14.1 the facade kit's room panels ship without a picture and read as blank white boards: they borrow this kit's room pictures */
  g.scene.traverse(o => { if (o.isMesh && /^MI_FakeInterior_[234]$/.test(o.material.name)) IN[o.material.name.slice(-1)] = o.material.map });
  [[F.lit[0], IN[2]], [F.lit[1], IN[3]], [F.fake, IN[4]]].forEach(([m, t]) => { if (!m || !t || m.map) return; m.map = t; if (m !== F.fake) { m.emissiveMap = t; m.emissiveIntensity = 0.55 } m.needsUpdate = true });
  g.scene.traverse(o => { if (!o.isMesh) return; const m = o.material; m.side = THREE.FrontSide; if (/^MI_FakeInterior_[23]$/.test(m.name) && m.map) { if (!m.userData.lit) { m.userData.lit = 1; m.emissive = new THREE.Color(m.name.endsWith('2') ? 0xffb070 : 0xa8c8ff); m.emissiveMap = m.map; m.emissiveIntensity = 0.8; m.needsUpdate = true } } else if (/FakeInterior/.test(m.name) && !m.userData.dim) { m.color.multiplyScalar(0.35); m.userData.dim = 1 } });
  let q = 0;
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const sv of [-1, 1]) { let u = E + 2;
    while (u < 80) { const name = names[q++ % 3], src = g.scene.getObjectByName(name); if (!src) break;
      const nx = ax ? 0 : -sv, nz = ax ? -sv : 0, ry = Math.atan2(nx, nz), o = src.clone(true); o.rotation.set(src.rotation.x, src.rotation.y + ry, src.rotation.z); o.position.set(0, 0, 0); o.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(o), wAlong = ax ? b.max.x - b.min.x : b.max.z - b.min.z;
      const ca = (ax ? (b.min.x + b.max.x) : (b.min.z + b.max.z)) / 2, face = ax ? (sv > 0 ? b.min.z : b.max.z) : (sv > 0 ? b.min.x : b.max.x);
      const uc = u + wAlong / 2, front = sv * (SW + 0.4);
      if (ax) o.position.set(ax * uc - ca, 0, front - face); else o.position.set(front - face, 0, az * uc - ca);
      o.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = true } }); STATIC.add(o);
      o.position.y = -b.min.y;  /* these stood half sunk as well */
      const at = s => ax ? [ax * s, front] : [front, az * s], hb = b.max.y - b.min.y;
      if (DR && q % 3 === 1 && u < 62) { const [X, Z] = at(uc + wAlong * 0.18 * (q % 2 ? 1 : -1)); fireEscape(STATIC, X, Z, ry, 1, Math.min(6, Math.floor((hb - 3.5) / 3)), false) }
      if (DR && u < 70) { const [X, Z] = at(u + 0.2); downpipe(STATIC, X, Z, ry, hb - 0.6) }
      u += wAlong + 0.6 } } }
/* 0.12.0 street dressing (Poly Haven CC0: modular fire escape, metal gutter, roll-shutter door; assets/kit/downtown_dress.glb).
   The fire escape ships as a spread-out kit, so it is stacked here: a platform and railing at every floor (3 m), stairs between
   (squashed from 4 m to the kit's 3 m storey, mirrored each floor for the zigzag), a drop ladder off the lowest platform.
   Each piece sits in a wrapper so the packer's own node transform is kept; its box gives the wall side (min z) and the base (min y). */
let DR = null;
function dressPrep(g) { if (!g) return null; const P = {}; g.scene.updateMatrixWorld(true);
  for (const o of [...g.scene.children]) { if (!o.name) continue; P[o.name.replace(/^modular_(fire_escape|metal_gutter)_/, '')] = { o, b: new THREE.Box3().setFromObject(o) } }
  return DR = P }
/* place piece k: along the wall by ox (box centre), base at height oy, wall side oz out from the plane through (X, Z) */
function dp(k, gp, X, Z, ry, ox, oy, oz, sx = 1, sy = 1, cast = false) { const p = DR && DR[k]; if (!p) return null; const b = p.b, w = new THREE.Group(), ux = Math.cos(ry), uz = -Math.sin(ry), nx = Math.sin(ry), nz = Math.cos(ry);
  w.add(p.o.clone(true)); w.scale.set(sx, sy, 1); w.rotation.y = ry;
  const lx = ox - (b.min.x + b.max.x) / 2 * sx, ly = oy - b.min.y * sy, lz = oz - b.min.z;
  w.position.set(X + ux * lx + nx * lz, ly, Z + uz * lx + nz * lz); prep(w, cast); gp.add(w); return w }
function fireEscape(gp, X, Z, ry, f0, f1, cast) { if (!DR || !DR.platform_middle) return; const ph = DR.platform_middle.b.max.y - DR.platform_middle.b.min.y, sh = 3 / (DR.stairs.b.max.y - DR.stairs.b.min.y);
  for (let f = f0; f <= f1; f++) { const y = f * 3 + 0.05;
    dp('platform_middle', gp, X, Z, ry, 0, y - ph, 0, 1, 1, cast); dp('railing_middle', gp, X, Z, ry, 0, y, 0, 1, 1, cast);
    if (f < f1) dp('stairs', gp, X, Z, ry, (f % 2 ? 0.55 : -0.55), y, 0.02, f % 2 ? -1 : 1, sh, cast) }
  const lb = DR.ladder_bottom; if (lb) dp('ladder_bottom', gp, X, Z, ry, 2.05, f0 * 3 - 1.6, 1.2, 1, 1, cast) }
function downpipe(gp, X, Z, ry, top) { if (!DR || !DR.section) return; const sb = DR.section.b, h = sb.max.y - sb.min.y;
  dp('section', gp, X, Z, ry, 0, 0.35, 0.04, 1, (top - 0.35) / h); dp('outlet', gp, X, Z, ry, 0, 0, 0.02) }
function shutter(gp, X, Z, ry, graf) { dp(graf ? 'rollershutter_door_graffiti' : 'rollershutter_door', gp, X, Z, ry, 0, 0, 0, 1.65, 1.08) }
function grime(m, { dn = null, da = null, pc = 0.64, wr = 0.32, wd = 0, cracks = null, wet = false, key = 'g', dirt = 0.45, ws = false, joints = 0, wsk = 1, jt = 0.3 } = {}) {
  m.onBeforeCompile = sh => { if (dn) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec2 dxy=(gDN.xy*2.0-1.0)*0.85*(1.0-pW);normal=normalize(normal+(viewMatrix*vec4(dxy.x,0.0,-dxy.y,0.0)).xyz);}'); sh.uniforms.tNoise = { value: NOISE }; if (cracks) sh.uniforms.tCr = { value: cracks }; if (dn) { sh.uniforms.tDN = { value: dn }; sh.uniforms.tDA = { value: da } }
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vGW;\nvoid main() {').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vGW;' + (cracks ? 'uniform sampler2D tCr;' : '') + (dn ? 'uniform sampler2D tDN,tDA;' : '') + GN + '\nvoid main() {')
      .replace('#include <map_fragment>', (ws ? '{vec4 tA=texture2D(map,vGW.xz*' + (0.21 * wsk).toFixed(3) + '),tB2=texture2D(map,vGW.xz*' + (0.053 * wsk).toFixed(3) + '+0.37);diffuseColor*=mix(tA,tB2,0.5);}' : '#include <map_fragment>') + '\nfloat gD=gf(vGW.xz*0.17),gC=gf(vGW.xz*0.05+31.0),gW=gf(vGW.xz*0.07+57.0),pW=smoothstep(' + pc.toFixed(2) + ',' + (pc + 0.06).toFixed(2) + ',gW*0.45+gf(vGW.xz*0.31+19.0)*0.55);' + (cracks ? 'diffuseColor.rgb*=mix(1.0,clamp(texture2D(tCr,vGW.xz*0.12).r*1.6,0.55,1.0),smoothstep(0.58,0.78,gC)*0.7);' : '') + 'diffuseColor.rgb*=1.0-smoothstep(0.35,0.85,gD)*' + dirt.toFixed(2) + ';' + (wd ? 'diffuseColor.rgb*=1.0-pW*' + wd.toFixed(2) + ';' : '') + (dn ? 'vec3 gDN=texture2D(tDN,vGW.xz*0.22).xyz;diffuseColor.rgb*=mix(1.0,texture2D(tDA,vGW.xz*0.22).g*2.1,0.55*(1.0-pW));' : '') + (joints ? `{vec2 jp=vGW.xz/${joints.toFixed(2)},jf=abs(fract(jp)-0.5)*2.0;float jn=max(smoothstep(${(1 - 0.12 / joints).toFixed(4)},${(1 - 0.025 / joints).toFixed(4)},jf.x),smoothstep(${(1 - 0.12 / joints).toFixed(4)},${(1 - 0.025 / joints).toFixed(4)},jf.y));float jh=fract(sin(dot(floor(jp),vec2(12.9898,78.233)))*43758.5453);diffuseColor.rgb*=(${(1 - jt * 0.67).toFixed(3)}+${jt.toFixed(3)}*jh)*(1.0-jn*0.5);}` : '') + (wet ? 'diffuseColor.rgb*=mix(vec3(1.0),vec3(0.55,0.58,0.64),pW);' : ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (dn ? 'roughnessFactor*=mix(0.7,1.3,gDN.b);' : '') + (wet ? 'roughnessFactor=mix(roughnessFactor,' + wr.toFixed(2) + ',pW);' : '')) };
  m.customProgramCacheKey = () => 'grime_' + key;
}
/* 0.24.0 a vehicle on fire: soot over the burning end, streaked up from its windows, and a fire you can see through the glass.
   at: [x, z] of the fire, ax: [x, z] along the vehicle toward the burning end, sill: height of the windows */
export const BLAZE_T = { value: 0 };
export function charred(m, at, ax, sill, glass = false) { const f = v => v.toFixed(4);
  m.onBeforeCompile = sh => { sh.uniforms.tNoise = { value: NOISE }; sh.uniforms.bzT = BLAZE_T;
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vGW;\nvoid main() {').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vGW;uniform float bzT;' + GN + '\nvoid main() {')
      .replace('#include <map_fragment>', `#include <map_fragment>\nfloat bU=dot(vGW.xz-vec2(${f(at[0])},${f(at[1])}),vec2(${f(ax[0])},${f(ax[1])})),bN=gf(vec2(bU*0.9,vGW.y*0.55)+7.0),bS=gf(vec2(bU*3.1,vGW.y*0.7)+3.0);float bE=smoothstep(-5.4,-0.6,bU+(bN-0.5)*4.0),bUp=smoothstep(${f(sill - 0.5)},${f(sill + 0.5)},vGW.y+(bS-0.5)*1.3);float bK=clamp(bE*(0.62+0.6*bUp)+0.35*bUp*smoothstep(0.45,0.7,bS),0.0,1.0);diffuseColor.rgb=mix(diffuseColor.rgb*(1.0-0.25*bN),vec3(0.013,0.011,0.010)*(0.6+0.9*bS),bK*0.96);${glass ? 'diffuseColor.a=mix(diffuseColor.a,0.82,bE);' : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(max(roughnessFactor,'+(glass?'0.2':'0.72')+'),0.95,bK);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (glass ? `{float bF=gf(vec2(bU*1.3,vGW.y*0.9-bzT*0.55))*0.6+gf(vec2(bU*3.3+5.0,vGW.y*1.7-bzT*1.3))*0.4;bF=smoothstep(0.34,0.72,bF+0.12-0.16*(vGW.y-${f(sill)}))*smoothstep(-3.4,-0.6,bU);totalEmissiveRadiance+=mix(vec3(0.5,0.05,0.004),vec3(2.6,0.9,0.16),bF)*bF*1.5;}` : '')) };
  m.customProgramCacheKey = () => 'charred' + (glass ? 'G' : '') + at + ax; m.userData.keep = true; m.needsUpdate = true; return m }
// 0.31.0 road paint: worn and chipped in world space (no two stripes wear alike), never a flat slab
function roadPaint(col, key) { const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
  m.onBeforeCompile = sh => { sh.uniforms.tNoise = { value: NOISE };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vGW;\nvoid main() {').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vGW;' + GN + '\nvoid main() {')
      .replace('#include <map_fragment>', 'float pw=gf(vGW.xz*1.9+11.0)*0.55+gf(vGW.xz*6.1+3.0)*0.45;if(pw>0.6)discard;diffuseColor.rgb*=(0.55+0.45*gf(vGW.xz*0.8+5.0))*mix(1.0,0.62,smoothstep(0.44,0.6,pw));') };
  m.customProgramCacheKey = () => 'mark_' + key; return m }
// merge every static mesh per material, chunked so frustum culling still helps
const bake = (root, chunk) => finish(bakeG(root, chunk));
function* bakeG(root, chunk = 40) {
  // geometry goes into root's local space (baking straight to world space double-moved every live car's body)
  root.updateMatrixWorld(true); const groups = new Map(), drop = [], inv = root.matrixWorld.clone().invert(), _lm = new THREE.Matrix4();
  const all = []; root.traverse(o => all.push(o)); for (const o of all) { if (!o.isMesh || o.isInstancedMesh || o.userData.dyn || Array.isArray(o.material) || (o.material.transparent && o.material.name !== 'MI_StreetDecals')) continue; yield;
    const g0 = o.geometry; g0.computeBoundingBox(); const c = g0.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(o.matrixWorld);
    let g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) { const a = g0.attributes[k]; if (!a) continue; const n = a.count, sz = a.itemSize, f = new Float32Array(n * sz);
      if (a.isBufferAttribute && !a.normalized && a.array.length === n * sz) f.set(a.array); else for (let i = 0; i < n; i++) { f[i * sz] = a.getX(i); if (sz > 1) f[i * sz + 1] = a.getY(i); if (sz > 2) f[i * sz + 2] = a.getZ(i) } g.setAttribute(k, new THREE.BufferAttribute(f, sz)) }
    if (g0.index) g.setIndex(Array.from(g0.index.array)); g.applyMatrix4(_lm.multiplyMatrices(inv, o.matrixWorld)); if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));  /* 0.22.0 corners stay shared between triangles: about a third of the points to work out, and of the memory */
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (!g.attributes.normal) g.computeVertexNormals();
    const key = o.material.uuid + '|' + o.castShadow + '|' + Math.floor(c.x / chunk) + '|' + Math.floor(c.z / chunk);
    if (!groups.has(key)) groups.set(key, { m: o.material, cast: o.castShadow, gs: [] }); groups.get(key).gs.push(g); drop.push(o) }
  for (const o of drop) o.parent.remove(o);
  prune(root);
  /* 0.22.0 cutting the street into squares only pays for heavy materials. A light one was up to sixteen draws for a few thousand corners: now it is one or four */
  { const tot = new Map(), n = G => G.gs.reduce((a, g) => a + g.attributes.position.count, 0), mk = k => k.split('|').slice(0, 2).join('|'); for (const [k, G] of groups) tot.set(mk(k), (tot.get(mk(k)) || 0) + n(G));
    for (const [k, G] of [...groups]) { const [u, c, x, z] = k.split('|'), t = tot.get(mk(k)); if (t > (HIFX ? 160000 : 40000)) continue; const q = t < (HIFX ? 45000 : 12000) ? [u, c, 0, 0] : [u, c, +x < 0 ? -1 : 0, +z < 0 ? -1 : 0], nk = q.join('|'); if (nk === k) continue; groups.delete(k); const T = groups.get(nk); if (T) T.gs.push(...G.gs); else groups.set(nk, G) } }
  /* 0.14.1: one shadow shape per block instead of one per material (shadows only need the outline). It draws in the shadow pass and is empty in the picture itself */
  const sh = new Map(); for (const [key, G] of groups) { if (!G.cast || G.m.alphaTest > 0 || G.m.alphaMap || G.m.shadowSide != null) continue; const k = G.m.side + key.slice(key.indexOf('|')); if (!sh.has(k)) sh.set(k, []); sh.get(k).push(G) }
  for (const l of sh.values()) { if (l.length < 2) continue; let n = 0; for (const G of l) for (const g of G.gs) n += g.attributes.position.count; const P = new Float32Array(n * 3), X = []; let at = 0; for (const G of l) { G.cast = false; for (const g of G.gs) { P.set(g.attributes.position.array, at); const v0 = at / 3; for (const i of g.index.array) X.push(v0 + i); at += g.attributes.position.count * 3 } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(X); g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: l[0].m.side, colorWrite: false, depthWrite: false })); mesh.name = 'shadow-shape'; mesh.castShadow = true; mesh.matrixAutoUpdate = false; mesh.userData.shadowOnly = true; mesh.raycast = () => {};
    mesh.onBeforeRender = () => { g.drawRange.count = 0 }; mesh.onBeforeShadow = () => { g.drawRange.count = Infinity }; mesh.onAfterRender = () => { g.drawRange.count = Infinity }; root.add(mesh) }
  for (const { m, cast, gs } of groups.values()) { yield; const g = mergeGeometries(gs, false); if (!g) continue; g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, m); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; root.add(mesh) }
}

// ---------- lights ----------
// Art direction (night): world mid-dark (asphalt and brick 15-35% value), the cast lighter with rim light, danger brightest.
// Sodium-amber key from the street lamps, cold blue sky fill, alien green owns every alien threat.
export const PAL = { key: 0xb4c6e6, fill: 0x4d6a9c, ground: 0x15130f, fog: 0x0a1018, danger: 0x5dffa0, zed: 0xff4a2a, hero: 0x9fe8ff, player: [1, 0.86, 0.58] };
/* 0.6.2 every light also lights layer 1 (the held gun's own pass) */
export const lightAll = () => S.traverse(o => { if (o.isLight) o.layers.enableAll() });
export function lights() {
  W.hemi = new THREE.HemisphereLight(PAL.fill, PAL.ground, 0.56); S.add(W.hemi);
  const moon = new THREE.DirectionalLight(PAL.key, 0.8); moon.position.set(-14, 30, 10);
  moon.castShadow = true; moon.shadow.mapSize.setScalar(DESK ? 2048 : 1024); Object.assign(moon.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 90 }); moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.03;
  S.add(moon, moon.target); W.moon = moon;
  // no image-based lighting: it cost about a third of the frame on iPad-class GPUs and barely reads at night from this camera
  // 0.30.0: a real night. Sky and moon only sketch the block in cold blue; the street lights, fires and torch light it
  // 0.22.0: a torch on the hero's rifle lights the way he aims (no shadow; one light) so he and what he faces read at night
  W.torch = new THREE.SpotLight(0xe4eeff, 44, 24, 0.52, 0.75, 1.3); W.torch.castShadow = false; S.add(W.torch, W.torch.target);
  // 0.30.0: a soft light that follows the hero, so he always reads in the dark gaps between street lights
  W.heroL = new THREE.PointLight(0xffe6c8, 12, 9, 1.3); S.add(W.heroL);
  // the two nearest fires light the street around them, flickering
  W.fireL = []; for (let i = 0; i < (TOUCH ? 1 : 2); i++) { const l = new THREE.PointLight(0xff7a2a, 0, 14, 1.6); S.add(l); W.fireL.push(l) }
}
export function aimTorch(px, pz, ax, az, on) { const t = W.torch; if (!t) return; const l = Math.hypot(ax, az) || 1;
  t.intensity = on ? 44 : 0; if (W.heroL) W.heroL.position.set(px, 3.2, pz); t.position.set(px + ax / l * 0.5, 2.1, pz + az / l * 0.5); t.target.position.set(px + ax / l * 7, 0, pz + az / l * 7) }
export function stepWorld(dt, px, pz) { stepLook(dt); stepJobs();
  if (W.moon) { const d = W.moonDir; if (d) MOON.set(d[0], d[1], d[2]); else MOON.set(-14, 30, 10); W.moon.userData.jssOff = MOON; LT.snap(W.moon, px, 0, pz) }
  if (W.mistT) W.mistT.value += dt;
  // fires: flames and smoke rising, flicker, nearest ones lit
  FX.blazing = W.blaze; if (FX.on) FX.keepFires(W.fires);
  if (W.blaze) { BLAZE_T.value += dt; FX.blaze(W.blaze, dt, px, pz) }
  for (const f of W.fires) { f.t += dt; f.acc += dt; if (f.lit) continue;  /* only the light of a bigger fire (W.blaze) */ if (FX.on) FX.burn(f, Math.hypot(f.x - px, f.z - pz) <= 32);
    if (f.acc > (TOUCH ? 0.11 : 0.06)) { f.acc = 0; const d = Math.hypot(f.x - px, f.z - pz); if (d > 32) continue;
      if (!FX.on) FX.fire.add({ x: f.x + rnd(-.5, .5) * f.s, y: f.y, z: f.z + rnd(-.4, .4) * f.s, vy: rnd(1.2, 2.4), vx: rnd(-.2, .2), vz: rnd(-.2, .2), life: rnd(0.5, 0.8), s0: rnd(0.8, 1.2) * f.s, s1: 0.3, c: [1, 0.75, 0.45], a0: 0.9, a1: 0, vr: rnd(-1, 1) });
      if (f.emb && Math.random() < 0.35) FX.lines.add({ p: [f.x + rnd(-1, 1), f.y + 0.5, f.z + rnd(-1, 1)], v: [rnd(-.6, .6), rnd(2, 4), rnd(-.6, .6)], len: 0.08, grav: -0.5, life: rnd(1, 1.8), w: 0.05, c: [1, 0.55, 0.2] });
      if (Math.random() < 0.4) FX.smoke.add({ x: f.x, y: f.y + 1, z: f.z, vy: rnd(1, 1.6), vx: rnd(.1, .5), vz: rnd(-.6, -.1), life: rnd(2.5, 3.5), s0: 1, s1: 3.5 * f.s, c: [0.78, 0.62, 0.5], a0: 0.28, a1: 0, fade: 0.2, vr: rnd(-.3, .3) }) } }
  const near = W.fires.slice().sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));
  W.fireL.forEach((l, i) => { const f = near[i]; if (!f) return; l.position.set(f.x, f.y + 1, f.z); l.intensity = (TOUCH ? 7 : 10) * f.s * (0.8 + 0.2 * Math.sin(f.t * 9) * Math.sin(f.t * 5.3)) });
  if (W.creepT) W.creepT.value += dt;
  if (W.beacons) { const ph = (CLOCK.t * 2.2) % 1, red = ph < 0.5, on = (ph % 0.5) < 0.32; if (on) for (const [bx2, bz2] of W.beacons) { if (Math.hypot(bx2 - px, bz2 - pz) > 34) continue; const c = red ? [1, 0.15, 0.1] : [0.2, 0.4, 1];
    FX.glow.add({ x: bx2, y: 2.1, z: bz2, life: CLOCK.h, s0: 1.4, c, a0: 0.9, a1: 0.9 }); FX.glow.add({ x: bx2, y: 0.15, z: bz2, life: CLOCK.h, s0: 7, c, a0: 0.22, a1: 0.22 }) } }
  // burning wrecks burn hard for a while, then settle to a smoulder
  for (const f of W.fires) if (f.cool > 0) { f.cool -= dt; if (f.cool <= 0) { f.s = 0.5; f.emb = 0 } }
  stepCars(dt, px, pz);
  stepBuildings(dt, px, pz);
}

// ---------- destructibles ----------
// cars: shoot or blast them enough and they blow up (big blast that hurts everything near), then burn
// 0.28.0: red fuel barrels (the weapon-swap rhythm's second half): a few rounds set one off, and a blast sets off the next
function boomBarrel(b, dmg, hooks) { if (b.dead) return; b.hp -= dmg; if (b.hp > 0) { if (!b.lit) { b.lit = true; W.fires.push(b.fire = { x: b.x, z: b.z, y: 1, t: 0, acc: 0, s: 0.35 }) } return }
  b.dead = true; later(0.08 + Math.random() * 0.12, () => { b.o.visible = false; b.box.on = false; W.dirty = true; unfire(b);
    explosion(b.x, b.z, 1.2); FX.scorch.add(b.x, b.z, 2.6); shake(0.35); hooks.blast(b.x, b.z, 5.2, 260, b, true) }) }
export function resetBarrels() { for (const b of W.booms) { b.dead = false; b.lit = false; b.hp = b.max; b.o.visible = true; b.box.on = true; unfire(b) } W.dirty = true }
function unfire(b) { if (!b.fire) return; const i = W.fires.indexOf(b.fire); if (i >= 0) W.fires.splice(i, 1); b.fire = null }
/* 0.20.0 real explosive drums (Poly Haven Barrel_01, the red one with the blast sign); they were traffic drums tinted red */
function fuelAt(x, z, root) { const K = KIT.K; if (!K || !K.v_fuel_barrel) return; const o = place(K.v_fuel_barrel, x, 0, z, rnd(0, 6), 1.08, root); prep(o, true); o.traverse(m => { m.userData.dyn = true }); const b = { x, z, o, hp: 70, max: 70, boom: true, state: 0 }; b.box = boxOf(o, 0.02, 1.2, b); W.booms.push(b); W.props.push(b) }
function fuel(K, ok) { if (!K.v_fuel_barrel) return;
  // clusters of three, so one going up sets off the other two (and any car beside them)
  const spots = []; let groups = 0;
  for (const [cx, cz] of [[-10.5, -10.8], [10.6, 10.9], [11.2, -24], [-24, 10.8], [24.5, 10.6], [-11, 30], [30, -10.7], [-30.5, -10.9], [10.8, 31], [-10.7, -31]]) { if (groups >= 5) break;
    const g = [[0, 0], [1.05, 0.25], [0.35, 1.0]].map(([dx, dz]) => [cx + dx, cz + dz]).filter(([x, z]) => ok(x, z, 0.45)); if (g.length >= 2) { spots.push(...g); groups++ } }
  for (const [x, z] of spots) {
    const o = place(K.v_fuel_barrel, x, gy(x, z) || 0.03, z, rnd(0, 6), 1.08, S); prep(o, true);
    const b = { x, z, o, hp: 70, max: 70, boom: true, state: 0 }; b.box = boxOf(o, 0.02, 1.2, b); W.booms.push(b); W.props.push(b) } }
/* 0.5.0 car mechanics, after Scrap Dome's parked cars and wreck(): every hit jolts the car; at 70% it smokes, at 35% it catches fire and the car cooks off by itself (about 4 s, faster if you keep shooting); at zero a short fuse flares the fire,
   then the blast: fireball, white core, dust ring, shockwave, embers, the car thrown up and spun, a wheel torn off, panels flying,
   a second pop from the tank, and a blackened wreck that burns hard for 20 s, then smoulders */
const carFront = (c, k = 0.22) => [c.x + Math.cos(c.ry) * c.hx * k, c.z - Math.sin(c.ry) * c.hx * k];
export function damageCar(c, dmg, hooks) {
  if (c.dead || c.fuse) return; c.hp -= dmg; c.jolt = Math.min(0.09, (c.jolt || 0) + 0.025 + dmg * 0.0006); c.hooks = hooks;
  if (c.hp < c.max * 0.7 && !c.stage) c.stage = 1;
  if (c.hp < c.max * 0.35 && c.stage < 2) { c.stage = 2; burn(c.o, 0.72); const [fx, fz] = carFront(c); FX.scorch.add(fx, fz, 2);
    W.fires.push(c.fire = { x: fx, z: fz, y: 1.05, t: 0, acc: 0, s: 0.75 }); snd('crumble', { vol: 0.3, x: c.x, z: c.z }) }
  if (c.hp > 0) return;
  JOBS.push(c.wreck = wreckG(c)); c.fuse = rnd(0.3, 0.45); if (c.fire) c.fire.s = 0.95; else { const [fx, fz] = carFront(c); W.fires.push(c.fire = { x: fx, z: fz, y: 1.05, t: 0, acc: 0, s: 0.95 }) }
}
const soot = m => { if (!m.isMesh || !m.material) return; if (m.material.transparent || m.material.opacity < 1 || /glass|window|optics/i.test(m.name + m.material.name)) { m.visible = false; m.parent.remove(m); return }
    m.material = m.material.clone(); m.material.color.lerp(new THREE.Color(0x1c1916), 0.82); m.material.roughness = 0.95; m.material.metalness = 0.15; if (m.material.emissive) m.material.emissive.setRGB(0, 0, 0); /* 0.20.0 burnt through: char, bare rust and ash in patches, no clean paint left anywhere */
    m.material.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSp=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp;float sh3(vec3 p){return fract(sin(dot(p,vec3(41.3,289.1,97.7)))*43758.5);}float sn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(1.,0.);return mix(mix(mix(sh3(i),sh3(i+e.xyy),f.x),mix(sh3(i+e.yxy),sh3(i+e.xxy),f.x),f.y),mix(mix(sh3(i+e.yyx),sh3(i+e.xyx),f.x),mix(sh3(i+e.yxx),sh3(i+e.xxx),f.x),f.y),f.z);}')
        .replace('#include <map_fragment>', '#include <map_fragment>\n{float a=sn(vSp*3.1)*.4+sn(vSp*9.7)*.33+sn(vSp*27.)*.27,l=dot(diffuseColor.rgb,vec3(.33));vec3 c=mix(vec3(.010,.009,.008),vec3(.034,.018,.011),smoothstep(.42,.72,a));c=mix(c,vec3(.042,.040,.037),smoothstep(.5,.85,sn(vSp*13.+9.)*.5+sn(vSp*37.)*.5)*.6);diffuseColor.rgb=c*(.8+l*2.);}') }; m.material.customProgramCacheKey = () => 'soot2' };
/* 0.15.2 one hidden mesh of each kind of wreck material, so its shaders are built while loading (the first car to blow up froze the game for half a second) */
export function warmWrecks() { const G = new THREE.Group(), kits = new Set(), seen = new Set(); G.visible = false;
  for (const c of W.cars) { if (!c.kit || kits.has(c.kit)) continue; kits.add(c.kit);
    for (const flat of [true, false]) { const g = new THREE.Group(), o = prep(c.kit.scene.clone(true), true); g.add(o); const L = []; o.traverse(m => L.push(m)); L.forEach(soot); g.updateMatrixWorld(true); if (flat) bake(g, 99);
      const keep = []; g.traverse(m => { if (!m.isMesh) return; const q = m.material, k = [...Object.keys(q).map(p => { const v = q[p]; return v && v.isTexture ? p + v.channel + v.colorSpace + v.mapping : /uuid|name|rough|metal|opacity|Intensity|^version|^id$/.test(p) ? '' : typeof v === 'object' || typeof v === 'function' ? '' : p + v }), m.receiveShadow, m.castShadow, Object.entries(m.geometry.attributes).map(([n, v]) => n + v.itemSize)].join(); if (!seen.has(k)) { seen.add(k); keep.push(m) } }); for (const m of keep) { m.matrixAutoUpdate = true; G.add(m) } } }
  S.add(G) }
/* a fresh copy of the car, one wheel torn off, sooted, glass gone, then merged again (same draw count as before). Out of sight, a little a frame */
function* wreckG(c) { const w = c.o, hold = new THREE.Group(), tear = []; hold.position.copy(w.position); hold.quaternion.copy(w.quaternion); hold.scale.copy(w.scale);
  const o = prep(c.kit.scene.clone(true), true); o.position.copy(c.own[0]); o.quaternion.copy(c.own[1]); o.scale.copy(c.own[2]); /* 0.23.2 the car's own centring too: a wagon's wreck lay 24 m off and the vans sank into the road */ hold.add(o); hold.updateMatrixWorld(true); yield;
  const wheels = []; o.traverse(m => { if (WHEEL.test(m.name) && !wheels.some(q => q.getObjectById(m.id))) wheels.push(m) }); const wh = wheels.length ? wheels[Math.floor(Math.random() * wheels.length)] : null;
  const meshes = []; o.traverse(m => meshes.push(m)); for (const m of meshes) { soot(m); yield }
  hold.updateMatrixWorld(true);
  if (wh) { const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); wh.getWorldPosition(p); wh.getWorldQuaternion(q); wh.getWorldScale(sc);
    wh.parent.remove(wh); wh.position.copy(p); wh.quaternion.copy(q); wh.scale.copy(sc); wh.traverse(m => { if (m.isMesh) { m.castShadow = true; m.userData.dyn = true } }); tear.push({ wh, p }) }
  yield* bakeG(hold, 99); c.wk = { hold, tear } }
function boomCar(c) { const hooks = c.hooks; c.fuse = 0; c.jolt = 0; c.dead = true; c.stage = 3;
  /* the wreck was built while the fuse burned (wreckG); whatever is left of it is done now */
  const w = c.o, g = c.wreck || wreckG(c), wi = JOBS.indexOf(g); if (wi >= 0) JOBS.splice(wi, 1); finish(g); const { hold, tear } = c.wk; c.wreck = c.wk = null;
  for (const m of w.children.slice()) { w.remove(m); if (m.isMesh) m.geometry.dispose() } for (const m of hold.children.slice()) w.add(m); w.updateMatrixWorld(true);
  for (const { wh, p } of tear) { S.add(wh);
    const a = Math.atan2(p.z - c.z, p.x - c.x) + rnd(-0.5, 0.5), sp = rnd(4, 7); W.parts.push({ o: wh, vx: Math.cos(a) * sp, vy: rnd(7, 10), vz: Math.sin(a) * sp, wx: rnd(-14, 14), wz: rnd(-14, 14), t: 0, r: 0.35, land: 0 }) }
  // the hulk is thrown up and spun, then lands low on its rims with a slight tilt
  c.vy = rnd(5.5, 7.5); c.wr = rnd(-2.2, 2.2); c.wp = rnd(-1.4, 1.4); c.y = 0; c.air = true;
  c.box.h = 0.95; W.dirty = true; if (c.box.vox) c.box.vox = { ...c.box.vox, G: new Int32Array(c.box.vox.G.length) };  /* its glass is gone */
  const paint = (c.paint || new THREE.Color(0x5a5048)).clone().multiplyScalar(0.4), [fx, fz] = carFront(c);
  carBlast(c.x, c.z, 1.6); FX.scorch.add(c.x, c.z, 4);
  for (let i = 0; i < (TOUCH ? 5 : 9); i++) { const a = rnd(0, 6.28), sp = rnd(4, 10), big = i < 3;
    FX.chunks.add({ x: c.x + rnd(-1, 1), y: rnd(0.8, 1.4), z: c.z + rnd(-0.6, 0.6), vx: Math.cos(a) * sp, vy: rnd(6, 12), vz: Math.sin(a) * sp, s: big ? [rnd(0.35, 0.55), 0.05, rnd(0.25, 0.4)] : [rnd(0.15, 0.3), rnd(0.05, 0.1), rnd(0.15, 0.3)], col: i % 3 === 2 ? METAL : paint, life: rnd(4, 6) }) }
  snd('hitglass', { vol: 0.7, x: c.x, z: c.z }); later(0.22, () => snd('crumble', { vol: 0.8, x: c.x, z: c.z }));
  later(0.42, () => { explosion(fx, fz, 0.85, { debris: false }); shake(0.3) });  /* the tank goes a beat later */
  vig(); hooks && hooks.blast(c.x, c.z, 7, 300, c, true);
  c.fire.s = 1.35; c.fire.emb = 1; c.fire.cool = 20; c.fire.x = c.x; c.fire.z = c.z; c.fire.y = 1.2;
}
/* a warm flash over the screen when a car goes up (the smart bomb's white flash, softer) */
function vig() { screenFlash('255,170,90', 0.38, 450) }
/* 0.25.0 it fades on its own clock: it used to wait for the next two frames, so a stalled page stayed orange */
export function screenFlash(rgb, a, ms) { const v = document.getElementById('vig'); if (!v || !v.animate) return; const o = getComputedStyle(v).opacity; v.animate({ backgroundColor: [`rgba(${rgb},${a})`, `rgba(${rgb},0)`], opacity: [1, o] }, { duration: ms, easing: 'ease-out' }) }
function stepCars(dt, px, pz) {
  for (const c of W.cars) {
    if (c.jolt > 0) { c.jolt = Math.max(0, c.jolt - dt * 0.5); c.o.rotation.z = Math.sin(CLOCK.t * 55) * c.jolt * (c.dead ? 0 : 1) + (c.rz || 0) }
    if (c.fuse > 0) { c.fuse -= dt; if (Math.random() < dt * 30) { const [fx, fz] = carFront(c); FX.fire.add({ x: fx + rnd(-.4, .4), y: 1, z: fz + rnd(-.4, .4), vy: rnd(3, 5), vx: rnd(-.5, .5), vz: rnd(-.5, .5), life: rnd(0.3, 0.5), s0: rnd(1, 1.6), s1: 0.4, c: [1, 0.8, 0.5], a0: 1, a1: 0 }) } if (c.fuse <= 0) boomCar(c); continue }
    if (!c.dead && c.stage === 2) { c.hp -= dt * 22; if (c.hp <= 0) damageCar(c, 1, c.hooks) }
    if (!c.dead && c.stage >= 1) { c.acc = (c.acc || 0) + dt; if (c.acc > (TOUCH ? 0.14 : 0.08)) { c.acc = 0; if (Math.hypot(c.x - px, c.z - pz) > 40) continue; const [fx, fz] = carFront(c, 0.3), dk = c.stage === 2;
      (dk || FX.on ? FX.smoke : FX.puff).add({ x: fx + rnd(-.3, .3), y: 1.1, z: fz + rnd(-.3, .3), vx: rnd(-.2, .3), vy: rnd(1, 1.8), vz: rnd(-.3, .2), life: rnd(2, 3), s0: 0.9, s1: dk ? 3.6 : 3.4, c: dk ? [0.2, 0.19, 0.18] : [0.72, 0.71, 0.69], a0: dk ? 0.6 : 0.5, a1: 0, fade: 0.06, vr: rnd(-.4, .4) }) } }
    if (c.air) { c.vy -= 22 * dt; c.y += c.vy * dt; c.o.rotation.z += c.wr * dt; c.o.rotation.x += c.wp * dt;
      if (c.y <= -0.12 && c.vy < 0) { if (c.vy < -4) { c.vy *= -0.25; c.wr *= 0.3; c.wp *= 0.3; dustCloud(c.x, c.z, 4, 1.4); snd('hitcar', { vol: 0.6, x: c.x, z: c.z }) } else { c.air = false; c.vy = 0; c.y = -0.12;
        c.rz = clamp(c.o.rotation.z, -0.09, 0.09); c.o.rotation.z = c.rz; c.o.rotation.x = clamp(c.o.rotation.x, -0.06, 0.06) } }
      c.o.position.y = c.box.vy = Math.max(-0.12, c.y) }
  }
  for (let i = W.parts.length - 1; i >= 0; i--) { const p = W.parts[i], o = p.o; p.t += dt;
    if (p.t > 12) { o.position.y -= dt * 0.4; if (p.t > 14) { S.remove(o); W.parts.splice(i, 1) } continue }
    if (p.land) continue; p.vy -= 22 * dt; o.position.x += p.vx * dt; o.position.y += p.vy * dt; o.position.z += p.vz * dt; o.rotation.x += p.wx * dt; o.rotation.z += p.wz * dt;
    if (o.position.y < p.r && p.vy < 0) { o.position.y = p.r; if (p.vy < -3) { p.vy *= -0.45; p.vx *= 0.6; p.vz *= 0.6; p.wx *= 0.5; p.wz *= 0.5; snd('hitmetal', { vol: 0.35, x: o.position.x, z: o.position.z, gap: 0.08 }) }
      else { p.land = 1; o.position.y = 0.12; o.rotation.set(Math.PI / 2, rnd(0, 6), 0) } } }
}
// ---------- destruction, the XCOM 2 way: pre-made states swapped on damage, never runtime fracture ----------
// Each piece: intact -> damaged -> destroyed. Cover degrades full -> half -> none and the nav grid updates.
// Repeated props are instanced (one draw per material for all of them); a state swap is a matrix and colour change.
// kit(g, n): an InstancedMesh per sub-mesh of a model, so many copies cost a few draws
function kit(g, n, cast = false) {
  const parts = []; g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, o.material, n); im.castShadow = cast; im.receiveShadow = true; im.userData.local = o.matrixWorld.clone(); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); S.add(im); parts.push(im) });
  const k = { parts, n, M: [], set(i, m) { this.M[i] = m.clone(); for (const im of parts) { _m4.multiplyMatrices(m, im.userData.local); im.setMatrixAt(i, _m4); im.instanceMatrix.needsUpdate = true } },
    color(i, c) { for (const im of parts) { im.setColorAt(i, c); im.instanceColor.needsUpdate = true } } };
  const b = new THREE.Box3().setFromObject(g.scene); k.box = b; return k;
}
const WHITE = new THREE.Color(1, 1, 1), BARC = new THREE.Color(0.9, 0.88, 0.85), DAMAGED = new THREE.Color(0.62, 0.6, 0.58), RUBBLE = new THREE.Color(0.42, 0.4, 0.38);
const CONC = new THREE.Color(0x6a6660), SANDC = new THREE.Color(0x5a503c), METAL = new THREE.Color(0x3a3c40), GLASS = new THREE.Color(0x7d8a92);
function burst(x, z, n, col, size, power = 1, y = 0.6) {
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), sp = rnd(2, 6) * power;
    FX.chunks.add({ x: x + rnd(-0.5, 0.5), y: rnd(y * 0.5, y * 1.3), z: z + rnd(-0.5, 0.5), vx: Math.cos(a) * sp, vy: rnd(3, 7) * power, vz: Math.sin(a) * sp, s: [rnd(0.25, 0.6) * size, rnd(0.2, 0.45) * size, rnd(0.25, 0.6) * size], col, life: rnd(3, 4.5) }) }
}
function dustCloud(x, z, n, s, col = [0.6, 0.58, 0.55]) { for (let i = 0; i < n; i++) (FX.dust || FX.puff).add({ x: x + rnd(-1, 1) * s, y: 0.5, z: z + rnd(-0.6, 0.6) * s, vy: rnd(0.4, 1.2), vx: rnd(-1, 1), vz: rnd(-1, 1), life: rnd(1.2, 2), s0: s, s1: s * 2.8, c: col, a0: 0.7, a1: 0, drag: 1.5, fade: 0.1 }) }
// one damage entry point for every destructible; big = from a blast
export function hurtProp(p, dmg, big, hooks) {
  if (p.car) return damageCar(p, dmg, hooks);
  if (p.boom) return boomBarrel(p, big ? dmg : dmg * 4, hooks);
  if (p.state >= 2 || (p.blastOnly && !big)) return;
  p.hp -= dmg; const st = p.hp <= 0 ? 2 : p.hp <= p.max * 0.5 ? 1 : 0; if (st <= p.state) return;
  p.state = st; p.onState(st);
}
function sandbag(K, x, z, r, sc, y0) { const p = { x, z, hp: 140, max: 140, state: 0, i: W.sand.count++, r, sc, y0 };
  /* 0.34.1: the box was a fixed 2.6 x 1.1 m along the model's x, left from the sandbag pile. The Poly Haven Jersey barrier is long along its z,
     so every cover post's collision sat at 90 degrees to it (you walked through its ends; invisible wings blocked bullets and pickups). Size it from the model */
  const kb = W.sand.kit.box, cx = (kb.min.x + kb.max.x) / 2 * sc, cz = (kb.min.z + kb.max.z) / 2 * sc, co = Math.cos(r), si = Math.sin(r);
  p.box = addBox(x + cx * co + cz * si, z - cx * si + cz * co, (kb.max.x - kb.min.x) / 2 * sc + 0.05, (kb.max.z - kb.min.z) / 2 * sc + 0.05, r, 1.05, p);
  p.onState = st => { const q = new THREE.Quaternion().setFromAxisAngle(_v.set(0, 1, 0), p.r);
    if (st === 1) { W.sand.kit.set(p.i, _m4.compose(_v.set(p.x, p.y0 * 0.6, p.z), q, new THREE.Vector3(p.sc * 1.06, p.sc * 0.6, p.sc))); W.sand.kit.color(p.i, DAMAGED); p.box.h = 0.62; burst(p.x, p.z, 4, CONC, 0.25, 0.7); dustCloud(p.x, p.z, 3, 0.8, [0.6, 0.58, 0.55]) }
    else { W.sand.kit.set(p.i, _m4.compose(_v.set(p.x, p.y0 * 0.22, p.z), q, new THREE.Vector3(p.sc * 1.15, p.sc * 0.22, p.sc * 1.1))); W.sand.kit.color(p.i, RUBBLE); p.box.on = false; W.dirty = true; burst(p.x, p.z, 7, CONC, 0.3, 1); dustCloud(p.x, p.z, 5, 1, [0.6, 0.58, 0.55]); snd('crumble', { vol: 0.5, x: p.x, z: p.z }) } };
  W.props.push(p); return p }
function barrier(b) { b.hp = 220; b.max = 220; b.state = 0;
  b.onState = st => { const q = new THREE.Quaternion().setFromAxisAngle(_v.set(0, 1, 0), b.r);
    if (st === 1) { _m4.compose(_v.set(b.x, -0.12, b.z), q.multiply(new THREE.Quaternion().setFromAxisAngle(_v.set(1, 0, 0), rnd(-0.12, 0.12))), new THREE.Vector3(1, 0.85, 1)); W.barIM.setMatrixAt(b.i, _m4); W.barIM.setColorAt(b.i, DAMAGED); b.box.h = 0.75; burst(b.x, b.z, 4, CONC, 0.28, 0.6); dustCloud(b.x, b.z, 3, 0.8) }
    else { _m4.compose(_v.set(b.x, -0.55, b.z), q, new THREE.Vector3(1.05, 0.32, 1.1)); W.barIM.setMatrixAt(b.i, _m4); W.barIM.setColorAt(b.i, RUBBLE); b.box.on = false; W.dirty = true; burst(b.x, b.z, TOUCH ? 5 : 8, CONC, 0.3, 1); dustCloud(b.x, b.z, 5, 1); FX.scorch.add(b.x, b.z, 2.2); snd('crumble', { vol: 0.7, x: b.x, z: b.z }) }
    W.barIM.instanceMatrix.needsUpdate = true; W.barIM.instanceColor.needsUpdate = true };
  W.props.push(b) }
// street lamps topple in a blast (the light pool and head glow go out); one hit is enough
function lamp(i, x, z, ry, hx, hz, top, px = x, pz = z) { const p = { x, z, hp: 1, max: 1, state: 0, i, ry, blastOnly: true, fall: 0, dir: 0 };
  p.px = px; p.pz = pz; p.ax = hx - px; p.az = hz - pz;
  p.onState = () => { p.state = 2; p.fall = 0.001; p.dir = fallDir(p, Math.atan2(p.x - (p.bx ?? p.x - 1), p.z - (p.bz ?? p.z))); p.box.on = false; W.dirty = true;
    LF.on[i] = false; later(0.05, () => bakeLamps([W.lampHeads[i * 3], W.lampHeads[i * 3 + 2]])); const hp = W.heads.geometry.attributes.position; hp.setY(i, -50); hp.needsUpdate = true;
    sparksAt(hx, top, hz); snd('crumble', { vol: 0.5, x, z }) };
  p.box = addBox(px, pz, 0.18, 0.18, 0, 4, p); W.props.push(p); W.lampP.push(p); return p } // 0.30.0: the box sits on the pole itself (it stands 0.75 m off the model's origin)
/* 0.5.0 (Jacob walked through a fallen lamp): a lamp falls away from the blast unless that would lay it across the rail; then it takes
   the nearest heading that keeps 2 m clear of every rail segment (W.rail, set by game.js). Checked along the pole and the arm at its end */
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1, k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1); return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k) };
export function lampClear(p, dir) { const R = W.rail; if (!R) return 99; const sx = Math.sin(dir), sz = Math.cos(dir), along = p.ax * sx + p.az * sz, qx = p.ax - sx * along, qz = p.az - sz * along; let m = 99;
  for (let t = 0; t <= 1.0001; t += 0.1) { const pts = [[p.px + sx * 6.4 * t, p.pz + sz * 6.4 * t], [p.px + sx * 6.4 + qx * t, p.pz + sz * 6.4 + qz * t]];
    for (const [x, z] of pts) for (let i = 0; i < R.length - 1; i++) m = Math.min(m, segD(x, z, R[i], R[i + 1])); if (W.sight) for (const [x, z] of pts) for (const [a, b] of W.sight) m = Math.min(m, segD(x, z, a, b) + 0.2) /* 0.21.0 nor across what you look at from a stop */ } return m }
function fallDir(p, want) { let best = want, bm = -1;
  for (let k = 0; k <= 12; k++) for (const sg of k ? [1, -1] : [1]) { const d = want + sg * k * Math.PI / 12, m = lampClear(p, d); if (m >= 2) return d; if (m > bm) { bm = m; best = d } }
  return best }
W.lampClear = lampClear; W.fallDir = fallDir; W.damageCar = (c, d) => damageCar(c, d, W.hooks);  /* test hooks */
function sparksAt(x, y, z) { for (let i = 0; i < 14; i++) { const a = rnd(0, 6.28); FX.lines.add({ p: [x, y, z], v: [Math.cos(a) * rnd(1, 5), rnd(0, 4), Math.sin(a) * rnd(1, 5)], len: 0.2, grav: 14, life: rnd(0.4, 0.9), w: 0.05, c: [1, 0.8, 0.45] }) } }
// 0.33.0: the white-painted barrier scans read as glowing blotches at night; squash their contrast toward weathered concrete
function weather(m0) { const m = m0.clone(); m.normalMap = null; m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>',
  '#ifdef USE_MAP\n{vec4 t=texture2D(map,vMapUv);float l=dot(t.rgb,vec3(0.333));diffuseColor.rgb*=mix(vec3(l),t.rgb,0.5)*0.22+0.12;}\n#endif') };
  m.customProgramCacheKey = () => 'weather'; return m }
// hydrants burst and spray water for a while
function hydrant(i, x, z) { const p = { x, z, hp: 1, max: 1, state: 0, i, blastOnly: false, spray: 0 };
  p.onState = () => { p.state = 2; p.spray = 9; _m4.makeScale(0, 0, 0); W.hyd.set(i, _m4); p.box.on = false; W.dirty = true; burst(x, z, 4, new THREE.Color(0x8a1c14), 0.16, 0.8, 0.4); snd('crumble', { vol: 0.4, x, z }) };
  p.box = addBox(x, z, 0.25, 0.25, 0, 0.8, p); W.props.push(p); W.hydP.push(p); return p }
// ground-floor storefronts blow open in big blasts to show the room behind (upper floors stay)
function storefront(gp, x, z, ry, nx, nz) { const p = { x, z, hp: 380, max: 380, state: 0, gp, blastOnly: true, nx, nz, ry };
  p.onState = st => { if (st === 1) { burst(x - nx * 0.8, z - nz * 0.8, 5, GLASS, 0.12, 0.8, 1.6); dustCloud(x - nx, z - nz, 3, 1) ; return }
    p.gp.visible = false; const i = W.rooms.n++; _m4.compose(_v.set(x + nx * 2.4, 1.6, z + nz * 2.4), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(3, 3.2, 4.6)); W.rooms.im.setMatrixAt(i, _m4); W.rooms.im.count = W.rooms.n; W.rooms.im.instanceMatrix.needsUpdate = true;
    burst(x - nx * 1.2, z - nz * 1.2, TOUCH ? 10 : 16, new THREE.Color(0x6e5a4a), 0.35, 1.3, 1.5); burst(x - nx, z - nz, 6, GLASS, 0.1, 1.2, 1.8); dustCloud(x - nx * 1.5, z - nz * 1.5, 7, 1.6, [0.5, 0.47, 0.44]); FX.scorch.add(x - nx * 1.2, z - nz * 1.2, 3.5); snd('crumble', { vol: 0.9, x, z }) };
  W.props.push(p); return p }
export function stepProps(dt) {
  for (const p of W.lampP) if (p.fall > 0 && p.fall < 1) { p.fall = Math.min(1, p.fall + dt * (0.6 + p.fall * 3)); const a = p.fall * p.fall * 1.45;
    const q = new THREE.Quaternion().setFromAxisAngle(_v.set(Math.cos(p.dir), 0, -Math.sin(p.dir)), a).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.ry));
    W.lampK.set(p.i, _m4.compose(new THREE.Vector3(p.x, 0.18, p.z), q, new THREE.Vector3(1, 1, 1))); if (p.fall >= 1) { dustCloud(p.x + Math.sin(p.dir) * 3, p.z + Math.cos(p.dir) * 3, 4, 1); FX.chunks && burst(p.x + Math.sin(p.dir) * 4, p.z + Math.cos(p.dir) * 4, 3, METAL, 0.14, 0.5); snd('crumble', { vol: 0.35, x: p.x, z: p.z }) } }
  for (const p of W.hydP) if (p.spray > 0) { p.spray -= dt; for (let k = 0; k < (TOUCH ? 1 : 2); k++) if (Math.random() < CLOCK.k) FX.puff.add({ x: p.x, y: 0.5, z: p.z, vx: rnd(-1, 1), vy: rnd(6, 8) * Math.min(1, p.spray / 3 + 0.3), vz: rnd(-1, 1), life: rnd(0.8, 1.2), s0: 0.25, s1: 0.9, c: [0.75, 0.85, 0.95], a0: 0.75, a1: 0, grav: 9 }); if (Math.random() < dt * 3) FX.blood.add(p.x + rnd(-1.5, 1.5), p.z + rnd(-1.5, 1.5), rnd(1, 2), rnd(0, 6), 1, new THREE.Color(0x0a1420)) }
}
// a blast: damage every destructible in range, scaled by distance
export function blastProps(x, z, r, dmg, hooks, skip) {
  for (const p of W.props) { if (p === skip || p.state >= 2 && !p.car) continue; const d = Math.hypot(p.x - x, p.z - z); const reach = r + (p.car ? 1.8 : p.gp ? 2.5 : 1);
    if (d < reach) { if (p.i !== undefined && W.lampP.includes(p)) { p.bx = x; p.bz = z } hurtProp(p, dmg * (1 - 0.6 * d / reach), true, hooks) } }
}
// ---------- build ----------
export async function buildLevel() {
  // every level prop comes from assets/lo: decimated for the top-down camera (0.13.1), one set for all devices
  const O = n => 'assets/lo/' + n + '.glb', X = O;
  const K = {};
  const KN = { apt: 'env_modular_urban_apartments_facade', fac: 'env_modular_factory_facade', bar: 'env_concrete_road_barrier_02', trash: 'env_metal_trash_can', stove: 'env_barrel_stove', ubox: 'env_utility_box_01' };
  await Promise.all([...Object.entries(KN).map(([k, n]) => load(O(n)).then(g => K[k] = g)),
    // 0.27.0: the alien drop ship and the sci-fi tanks are gone; real city wrecks from the Fleet library (CC BY 4.0, optimized to 512 px WebP + Draco)
    ...[['armored', 'v_armored'], ['police', 'v_police']].map(([k, n]) => opt(X(n)).then(g => K[k] = g)),
    opt('assets/kit/barrier.glb').then(g => K.sand = g), opt('assets/kit/downtown_street.glb', DESK).then(g => K.street = kitPrep(g)), opt('assets/kit/downtown_facade.glb', DESK).then(g => K.dtf = kitPrep(g)), DESK ? opt('assets/kit/downtown_bldg.glb', true).then(g => K.dtb = kitPrep(g)) : null, DESK ? opt('assets/kit/downtown_dress.glb', true).then(dressPrep) : null, opt('assets/kit/hydrant.glb').then(g => K.hyd = g),
    // the shared Meshy street kit (real-world size, base on the ground): lights, furniture, parked cars (0.14.0)
    ...['streetlight', 'bench', 'busshelter', 'trashbin', 'cone', 'barrel'].map(n => load('assets/kit/' + n + '.glb').then(g => K[n] = g)),
    // 0.18.0: Poly Haven street clutter (CC0), slimmed to a few hundred triangles and 256 px textures (assets/ph)
    ...['trashbag', 'cardboard_box_01', 'metal_jerrycan', 'utility_box_02', 'planter_box_02', 'exterior_aircon_unit', 'wooden_military_crate', 'dumpster', 'chainlink_fence', 'brick_pile', 'debris_pack'].map(n => opt('assets/ph/' + n + '.glb').then(g => K['ph_' + n] = g)),
    // 0.34.0 (Jacob: "some cars look not great"): the Meshy cars are gone; "Generic passenger car pack" by comrade1280
    // (Sketchfab, CC BY 4.0): nine real low-poly cars in one file, split into cars below
    ...['cars', 'big', 'sprinter', 'fuel_barrel'].map(n => load('assets/cars/' + n + '.glb', DESK).then(g => K['v_' + n] = g))]);
  const pre = new Set(S.children);  /* 0.6.0: everything added from here on belongs to the block (level 1) */
  K.lamp = K.streetlight; steelLamp(K.lamp);

  KW = K.dtf || null; K.trashbin = K.trash; K.barrel = K.trash;  /* 0.21.0 the scanned steel bin; the plain green one had no surface */
  // ground: dirt and gravel blended in world space, roads, lane paint, sidewalks and curbs
  const gm = PBR('Ground037', [1, 1], { rough: 0.95, col: 0x6f6a62 }); const tB = tex('Gravel043_c', [1, 1], true), tG = tex('Grass004_c', [1, 1], true);
  gm.onBeforeCompile = sh => { sh.uniforms.tB = { value: tB }; sh.uniforms.tG = { value: tG }; sh.uniforms.tNoise = { value: NOISE };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vWP;\nvoid main() {').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vWP;uniform sampler2D tB,tG;' + GN + '\nvoid main() {').replace('#include <map_fragment>', `vec2 wuv=vWP.xz;vec4 ca=texture2D(map,wuv*0.2);vec4 cb=texture2D(tB,wuv*0.33);diffuseColor*=mix(ca,cb,smoothstep(0.45,0.65,gf(wuv*0.07))*0.85);float wd=smoothstep(0.56,0.74,gf(wuv*0.09+7.0)*0.55+gf(wuv*0.7+3.0)*0.45);diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(tG,wuv*0.45).rgb*vec3(0.62,0.66,0.5),wd*0.55);`) };
  gm.customProgramCacheKey = () => 'ground'; if (gm.normalMap) gm.normalMap.repeat.set(40, 40);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), gm); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.userData.dyn = true; ground.renderOrder = 2; S.add(ground); // drawn after the roads and walks on top of it, so the depth test skips the hidden ground (overdraw)
  /* 0.10.0 (Jacob, Dec 20, 2026: "I want to do way better on the environment now that it's an fps"): the streets are the Quaternius
     Downtown City MegaKit's modelled pieces (CC0): a 4-way intersection with crosswalks, 4-lane road runs with lane paint, raised
     sidewalks with real curbs and gutters, manholes and drains. Same layout as before (12 m road, 3 m walks), set 16.5 cm up so the
     asphalt sits 1.5 cm over the ground. The old flat road planes, painted strips and box curbs stay as the fallback if it fails. */
  if (K.dtb) canyon(K.dtb, K.dtf);
  /* 0.21.0 phones get the three room pictures on their own (50 KB) instead of the whole buildings file */
  else if (K.dtf) { const F = kitFaceMats(K.dtf); if (F.fake && !F.fake.map) { F.fake.map = tex('room_dark_c', [1, 1], true); F.fake.needsUpdate = true; F.lit.forEach((l, i) => { l.map = l.emissiveMap = tex(i ? 'room_lit_b_c' : 'room_lit_a_c', [1, 1], true); l.emissiveIntensity = 0.5; l.needsUpdate = true }) } }
  GM = []; GH = null; if (K.street) { const n0 = STATIC.children.length; streetKit(K.street); for (const c of STATIC.children.slice(n0)) if (!/^Prop_/.test(c.name)) { c.updateMatrixWorld(true); c.traverse(m => { if (m.isMesh) GM.push(m) }) } } else {
    const roadM = PBR('Asphalt031', [1, 1], { rough: 0.62, col: 0x7c8088 }); grime(roadM, { cracks: tex('AsphaltDamage001_c', [1, 1], true), wet: true, key: 'road', ws: true, dirt: 0.16 });
    // one plane per street piece (the crossing used to be covered twice: dark seams where the two planes fought)
    for (const [w, d, x, z] of [[120, 2 * RW, 0, 0], [2 * RW, 60 - RW, 0, (60 + RW) / 2], [2 * RW, 60 - RW, 0, -(60 + RW) / 2]]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roadM); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.012, z); r.receiveShadow = true; STATIC.add(r) }
    roadM.polygonOffset = true; roadM.polygonOffsetFactor = -1;
    // 0.31.0 markings, US style: double yellow centre line, dashed white lanes, stop lines, zebra crossings (all worn paint)
    const white = roadPaint(0xa8a59c, 'w'), yellow = roadPaint(0xa87c26, 'y'), strip = (m, x, z, w, l, r) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, l), m); o.rotation.set(-Math.PI / 2, 0, r); o.position.set(x, 0.02, z); STATIC.add(o) };
    for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const r = ax ? Math.PI / 2 : 0, at = (u, v) => ax ? [ax * u, v] : [v, az * u]; // u: out along the arm, v: across it
      const u0 = SW + 2.2, u1 = 60, L = u1 - u0;
      for (const v of [-0.13, 0.13]) strip(yellow, ...at(u0 + L / 2, v), 0.11, L, r);
      for (let u = u0 + 1; u < u1; u += 9) for (const v of [-RW / 2, RW / 2]) strip(white, ...at(u + 1.5, v), 0.12, 3, r);
      const sv = ax + az > 0 ? 1 : -1; strip(white, ...at(SW + 1.85, sv * (RW / 2 + 0.05)), RW - 0.6, 0.45, r); // stop line across the inbound lanes
      for (let k = -4; k <= 4; k++) strip(white, ...at(SW, k * 1.22), 0.5, 2.8, r) }
    // 0.31.0 sidewalks: poured concrete in 1.5 m slabs with scored joints (the paving texture read as a tiny mosaic from this camera),
    // a granite-grey curb flush with the walk, and a concrete gutter strip along the road edge that holds the rain
    const walk = PBR('Concrete046', [1, 1], { rough: 0.8, col: 0x6c6862 }); grime(walk, { key: 'walk', dirt: 0.6, ws: true, joints: 1.5, wet: true });
    const curbM = PBR('Concrete046', [1, 1], { col: 0x86827b, rough: 0.75 }); grime(curbM, { key: 'curb', dirt: 0.3, ws: true });
    const gutM = PBR('Concrete046', [1, 1], { col: 0x5e5b56, rough: 0.6 }); grime(gutM, { key: 'gutter', dirt: 0.6, ws: true, wet: true, joints: 1.5 }); gutM.polygonOffset = true; gutM.polygonOffsetFactor = -2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const L = E - RW;
      /* 0.6.2: the slab starts behind the kerb (it used to share the kerb's road face, which flickered at eye level) */
      for (const along of ['x', 'z']) { const WW = SW - RW - 0.3, g = new THREE.BoxGeometry(along === 'x' ? L : WW, 0.14, along === 'x' ? WW : L - 0.3);
        const m = new THREE.Mesh(g, walk); if (along === 'x') m.position.set(sx * (RW + L / 2), 0.07, sz * (RW + 0.3 + WW / 2)); else m.position.set(sx * (RW + 0.3 + WW / 2), 0.07, sz * (RW + 0.3 + (L - 0.3) / 2)); STATIC.add(m);
        /* 0.6.2: the z-arm kerb starts where the x-arm kerb ends (the two overlapped in the corner and flickered) */
        const c = new THREE.Mesh(new THREE.BoxGeometry(along === 'x' ? L : 0.3, 0.16, along === 'x' ? 0.3 : L - 0.3), curbM); if (along === 'x') c.position.set(sx * (RW + L / 2), 0.08, sz * (RW + 0.15)); else c.position.set(sx * (RW + 0.15), 0.08, sz * (RW + 0.3 + (L - 0.3) / 2)); STATIC.add(c);
        const gt = new THREE.Mesh(new THREE.PlaneGeometry(along === 'x' ? L : 0.5, along === 'x' ? 0.5 : L), gutM); gt.rotation.x = -Math.PI / 2; if (along === 'x') gt.position.set(sx * (RW + L / 2), 0.03, sz * (RW - 0.25)); else gt.position.set(sx * (RW - 0.25), 0.03, sz * (RW + L / 2));  /* 0.6.2: 3 cm up (was 0.4 cm over the road: it flickered) */ gt.receiveShadow = true; STATIC.add(gt) } }
  }

  // lots: the SW parking lot is asphalt, the NE checkpoint a concrete slab (the corners used to be the same brown dirt)
  { const lotA = PBR('Asphalt031', [1, 1], { rough: 0.7, col: 0x6c6e74 }); grime(lotA, { wet: true, key: 'lotA', ws: true, dirt: 0.25 }); lotA.polygonOffset = true; lotA.polygonOffsetFactor = -1;
    const lotC = PBR('Concrete046', [1, 1], { rough: 0.85, col: 0x5c5853 }); grime(lotC, { key: 'lotC', ws: true, dirt: 0.6, joints: 4.5, wet: true, jt: 0.12 }); lotC.polygonOffset = true; lotC.polygonOffsetFactor = -1; // 0.17.0: darker, it read as a bright flat slab at night; 0.32.0: poured in 4.5 m slabs
    for (const [m, x, z] of [[lotA, -(SW + E) / 2, (SW + E) / 2], [lotC, (SW + E) / 2, -(SW + E) / 2]]) { const L = new THREE.Mesh(new THREE.PlaneGeometry(E - SW, E - SW), m); L.rotation.x = -Math.PI / 2; L.position.set(x, 0.02, z); L.receiveShadow = true; STATIC.add(L) } }
  // city frame: modular facades just outside the north, west and east edges (lit windows here and there)
  W.fronts = []; W.roofs = [];
  if (K.apt && K.fac) { const lit = [new THREE.MeshBasicMaterial({ color: 0xd99a58 }), new THREE.MeshBasicMaterial({ color: 0x7fa8d8 })]; const fillM = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 1 }), roofM = PBR('Gravel043', [1, 1], { col: 0x7a766f, rough: 0.95 }); grime(roofM, { key: 'froof', ws: true, wsk: 2.4, dirt: 0.5 });
    const APT = { shops: ['door_window_small_01', 'door_centered_large_01', 'door_window_small_05', 'door_offset_small_03'], win: ['window_centered_double_01', 'window_centered_small_01', 'window_centered_double_02'] };
    // 0.34.0 (Jacob: "Saw a building texture that was broken"): the tall glass bay left black wedges cut into the brick beside it
    const FAC = { shops: ['door_recessed_large_01', 'door_window_small_01'], win: ['window_centered_medium_01'] };
    const face = (kit, K2, gp, x0, z0, ux, uz, ry, nx, nz, bays, floors, k0) => { for (let b = 0; b < bays; b++) { const x = x0 + ux * 3 * (b + 1), z = z0 + uz * 3 * (b + 1), shop = K2.shops[(b + k0) % K2.shops.length];
      // every third ground-floor bay is a storefront that can be blown open (its own small merged group)
      const breakable = (b + k0) % 3 === 1, g0 = breakable ? new THREE.Group() : gp; if (breakable) { S.add(g0); W.fronts.push(g0) }
      piece(kit, 'wall_' + shop, x, 0, z, ry, g0); piece(kit, shop, x, 0, z, ry, g0); piece(kit, 'dado_' + shop, x, 0, z, ry, g0) || piece(kit, 'dado_standard_standard_01', x, 0, z, ry, g0);
      if (breakable) storefront(g0, x - ux * 1.5 - nx * 0.4, z - uz * 1.5 - nz * 0.4, ry, nx, nz);
      for (let f = 1; f <= floors; f++) { const w = K2.win[(b + f + k0) % K2.win.length]; const hw = piece(kit, 'wall_' + w, x, f * 3, z, ry, gp), hp = piece(kit, w, x, f * 3, z, ry, gp);
        if (hw && hp && (b * 7 + f * 3 + k0) % 5 === 0) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.2), lit[(b + f) % 2]); q.position.set(x - ux * 1.5 - nx * 0.6, f * 3 + 1.4, z - uz * 1.5 - nz * 0.6); q.rotation.y = ry; gp.add(q) } }
      piece(kit, 'cornice_standard_standard_01', x, floors * 3 + 3, z, ry, gp) } };
    const FL = TOUCH ? 1 : 2, D = 10; let k0 = 0;
    for (const [nx, nz] of [[0, 1], [1, 0], [-1, 0]]) for (const side of [-1, 1]) { const apt = (k0++ % 2) === 0, kit = apt ? K.apt : K.fac, K2 = apt ? APT : FAC, floors = apt ? FL + 1 : FL, top = floors * 3 + 3;
      const ry = Math.atan2(nx, nz), ux = Math.cos(ry), uz = -Math.sin(ry), span = E - SW - 1, bays = Math.floor(span / 3);
      const fx = -nx * (E + 0.6), fz = -nz * (E + 0.6), along = side * (SW + 1 + span / 2), cx = fx + (nz ? along : 0) - nx * D / 2, cz = fz + (nx ? along : 0) - nz * D / 2;
      const x0 = fx + (nz ? along : 0) - ux * (bays * 3 / 2 + 1.5), z0 = fz + (nx ? along : 0) - uz * (bays * 3 / 2 + 1.5); if (K.dtf) kitFace(K.dtf, STATIC, x0 + ux * 1.5, z0 + uz * 1.5, ux, uz, ry, nx, nz, bays * 3, floors, k0, apt); else face(kit, K2, STATIC, x0, z0, ux, uz, ry, nx, nz, bays, floors, k0 * 3);
      const fill = new THREE.Mesh(new THREE.BoxGeometry(nz ? bays * 3 : D, top - 0.2, nz ? D : bays * 3), fillM); fill.position.set(cx - nx * 0.4, (top - 0.2) / 2, cz - nz * 0.4); STATIC.add(fill);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(nz ? bays * 3 + 0.4 : D + 0.4, 0.3, nz ? D + 0.4 : bays * 3 + 0.4), roofM); roof.position.set(cx - nx * 0.4, top + 0.05, cz - nz * 0.4); STATIC.add(roof); W.roofs.push({ x: cx - nx * 0.4, z: cz - nz * 0.4, y: top + 0.2, nx, nz, len: bays * 3, D }) }
    /* 0.17.0 corner blocks that close the street in: each stop is a street between buildings, not an open lot. [x0, z0, x1, z1, floors, red, faces] */
    if (K.dtf) for (const [x0, z0, x1, z1, fl, red, faces] of [[-16, 20, -9.8, 36, 3, true, 'en'], [-16.8, -21.8, -9.8, -9.8, 4, false, 'es'], [9.8, -21.8, 17.8, -9.8, 3, true, 'ws']]) { const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, top = fl * 3 + 3;
      for (const f of faces) { const [nx, nz, sx, sz, len] = { e: [1, 0, x1, z1, d], w: [-1, 0, x0, z0, d], s: [0, 1, x0, z1, w], n: [0, -1, x1, z0, w] }[f], ry = Math.atan2(nx, nz); kitFace(K.dtf, STATIC, sx, sz, Math.round(Math.cos(ry)), -Math.round(Math.sin(ry)), ry, nx, nz, len, fl, k0++, red) }
      const fill = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, top - 0.2, d - 0.8), fillM); fill.position.set(cx, (top - 0.2) / 2, cz); STATIC.add(fill); const roof = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), roofM); roof.position.set(cx, top + 0.05, cz); STATIC.add(roof); addBox(cx, cz, w / 2, d / 2, 0, top) } }

  // ruined brick runs: low cover
  const brick = PBR('Bricks105', [1, 1], { rough: 0.9, col: 0xb5aaa0 });
  const ruin = (x0, z0, x1, z1, hMin = 0.8, hMax = 1.6, gap = 0.25) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.6)), dx = (x1 - x0) / n, dz = (z1 - z0) / n, ry = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i < n; i++) { if (Math.random() < gap) continue; const h = rnd(hMin, hMax), g = new THREE.BoxGeometry(1.6, h, 0.4); const uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * 0.8, uv.getY(j) * h * 0.5);
      const m = new THREE.Mesh(g, brick), x = x0 + dx * (i + 0.5), z = z0 + dz * (i + 0.5), r = ry + rnd(-0.06, 0.06); m.position.set(x, h / 2, z); m.rotation.y = r; prep(m, true); STATIC.add(m); addBox(x, z, 0.82, 0.24, r, h) } };
  ruin(-23, E - 1, -SW - 1, E - 1, 0.6, 1.3, 0.3); ruin(SW + 1, E - 1, E, E - 1, 0.6, 1.3, 0.3);

  // lamps along both streets: model, a warm head glow and a pool of light on the ground
  W.lampHeads = []; const LP = [];
  // Meshy street light (6.6 m, one arm with the light at its end), by the kerb
  // 0.30.0: turned so every arm hangs over the road (the arm is the model's -x; half of them used to face the lots)
  for (const x of [-32, -20, -10.5, 10.5, 20, 32]) for (const z of [-RW - 0.7, RW + 0.7]) LP.push([x, z, z > 0 ? -Math.PI / 2 : Math.PI / 2]); // 0.17.0: plus the crossroads corners
  for (const z of [-32, -20, 20, 32]) for (const x of [-RW - 0.7, RW + 0.7]) LP.push([x, z, x > 0 ? 0 : Math.PI]);
  W.lampK = kit(K.lamp, LP.length, false); const lb = W.lampK.box; // 0.22.0: lamp heads cast no shadow (lamp-head shadows fell on the road from off screen; cheaper on iPad)
  LP.forEach(([x, z, ry], i) => { const q = new THREE.Quaternion().setFromAxisAngle(_v.set(0, 1, 0), ry); W.lampK.set(i, _m4.compose(new THREE.Vector3(x, gy(x + Math.cos(ry) * 0.75, z - Math.sin(ry) * 0.75) - 0.2, z), q, new THREE.Vector3(1, 1, 1)));
    const hx = x, hz = z, top = lb.max.y;
    // 0.30.0: measured on the model: the pole stands 0.75 m along its own x, the one light hangs at the arm's end 1.45 m the other way, 6.25 m up
    const c = Math.cos(ry), sn = Math.sin(ry), lx = hx - c * 1.08, lz = hz + sn * 1.08; W.lampHeads.push(lx, 6.03 + gy(x + c * 0.75, z - sn * 0.75), lz); lamp(i, x, z, ry, lx, lz, top, x + c * 0.75, z - sn * 0.75) });
  // hydrants on the corners
  if (K.hyd) { const HP = [[7.6, -12], [-7.6, 12], [12, 7.6], [-12, -7.6], [7.6, 26], [-26, -7.6]]; W.hyd = kit(K.hyd, HP.length); const hb = W.hyd.box, hs = 1;
    HP.forEach(([x, z], i) => { W.hyd.set(i, _m4.compose(new THREE.Vector3(x, -hb.min.y * hs + (gy(x, z) || 0.1), z), new THREE.Quaternion(), new THREE.Vector3(hs, hs, hs))); hydrant(i, x, z) }) }
  // the rooms behind storefronts (shown when one is blown open): one instanced draw
  { const rm = PBR('PaintedPlaster013', [2, 1], { col: 0x5a4a3c, rough: 0.95 }); rm.side = THREE.BackSide; W.rooms = { im: new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), rm, 12), n: 0 }; W.rooms.im.count = 0; S.add(W.rooms.im) }
  // cars: the ones in the streets can be blown up, the parking lot rows are scenery
  if (K.v_sprinter) { const q = { scene: new THREE.Group() }; K.v_sprinter.scene.name = 'car_postvan'; q.scene.add(K.v_sprinter.scene); K.v_van = q }
  const CK = KIT.CK = carKitsOf(K.v_cars, K.v_van, K.v_big);  /* 0.23.0 (Jacob): the post van is Steel Badge's van, a Sprinter */ K.bus = CK.citybus; K.ambulance = CK.town; const farKits = ['negotiator', 'wagon', 'illinois', 'van', 'postvan', 'pickup'].map(k => CK[k]); let paintN = 0;
  const carAt = (g, x, z, ry, live, burnt = false) => { const o = prep(g.scene.clone(true), true); paintN++; squareUp(o); let b = new THREE.Box3().setFromObject(o, true);
    if (b.max.z - b.min.z > b.max.x - b.min.x) { o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)); o.updateMatrixWorld(true) }
    b = new THREE.Box3().setFromObject(o, true); /* real size, vertex by vertex (the pack is in metres). 0.14.1: this note was a // that switched off the centring after it, so every car stood off its mark */ o.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    const w = new THREE.Group(); w.add(o); w.position.set(x, live ? gy(x, z) : 0, z); w.rotation.y = ry; (live ? S : STATIC).add(w); if (burnt) { burn(o, 0.07); o.traverse(m => { if (m.isMesh && /Glass/i.test(m.material.name)) { m.material.transparent = false; m.material.opacity = 1; m.material.color.setRGB(0.02, 0.02, 0.02); m.material.metalness = 0; m.material.map = null } }); /* 0.34.0: sooted glass (the pack glass glowed lime under the fire) */ W.fires.push({ x, z, y: 1.4, t: rnd(0, 9), acc: 0, s: 1.1 }) }
    const c = { o: w, x, z, hp: 260, max: 260, dead: burnt, car: true, kit: g, own: [o.position.clone(), o.quaternion.clone(), o.scale.clone()], ry, hx: (b.max.x - b.min.x) / 2, stage: 0 };
    c.paint = new THREE.Color(PAINT[g.key] ?? 0x5a5048);
    c.box = addBox(x, z, (b.max.x - b.min.x) / 2 - 0.05, (b.max.z - b.min.z) / 2 - 0.05, ry, Math.min(2.4, b.max.y - b.min.y), live ? c : null); shapeOf(w, c.box, g.scene); if (live) { bake(w, 99); W.cars.push(c); W.props.push(c) } return c };
  [[-3.5, -14, 1.5], [4.6, 22.4, 1.6], [-15, 2.5, 0.1], [17, -3, 0.05], [-26, 4, 0.12], [28, -4.2, 3.1], [4.6, -29.5, 1.62], [-4.4, 28, 1.5]].forEach(([x, z, ry], i) => carAt(CK[['wagon', 'negotiator', 'van', 'town', 'postvan', 'pickup', 'illinois', 'pickup'][i]], x, z, ry, true));
  const bayM = new THREE.MeshStandardMaterial({ color: 0x8f897a, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
  const stopM = PBR('Concrete046', [0.5, 0.1], { col: 0x9a948a, rough: 0.85 });
  for (const zr of [17, 30]) for (let i = 0; i < 6; i++) { const x = -14 - i * 4.2; const l = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 5), bayM); l.rotation.x = -Math.PI / 2; l.position.set(x + 2.1, 0.02, zr); STATIC.add(l);
    { const ws = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.16), stopM); ws.position.set(x, 0.08, zr + (zr < 20 ? -2.15 : 2.15)); ws.castShadow = true; STATIC.add(ws) }
    if ((i * 7 + zr) % 3 !== 0) carAt(farKits[(i + zr) % farKits.length], x, zr, Math.PI / 2 + rnd(-0.12, 0.12), false, (i + zr) % 4 === 0) }

  // concrete barrier lines (instanced, breakable in blasts)
  { let mesh = null; K.bar.scene.updateMatrixWorld(true); K.bar.scene.traverse(o => { if (o.isMesh && !mesh) mesh = o });
    const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld); geo.computeBoundingBox(); const bb = geo.boundingBox;
    const lines = [[0, -22, 0, 2], [0, 22, 0, 2], [-22, 0, Math.PI / 2, 2], [22, 0, Math.PI / 2, 2], [16, -16, 0, 3], [24, -31, 0, 3], [31, -20, Math.PI / 2, 2], [-8, -33, 0, 2], [-30, 11, 0, 2]];
    for (const [x, z, r, n] of lines) for (let k = 0; k < n; k++) { const ox = Math.cos(r) * k * 2.05 - (n - 1) * Math.cos(r), oz = -Math.sin(r) * k * 2.05 + (n - 1) * Math.sin(r); W.bars.push({ x: x + ox, z: z + oz, r: r + rnd(-.08, .08) }) }
    const bm = weather(mesh.material), im = new THREE.InstancedMesh(geo, bm, W.bars.length); im.castShadow = true; im.receiveShadow = true; const Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    W.bars.forEach((b, i) => { b.i = i; _m4.compose(_v.set(b.x, 0, b.z), new THREE.Quaternion().setFromAxisAngle(Y, b.r), one); im.setMatrixAt(i, _m4);
      b.box = addBox(b.x + (bb.min.x + bb.max.x) / 2 * Math.cos(b.r), b.z - (bb.min.x + bb.max.x) / 2 * Math.sin(b.r), (bb.max.x - bb.min.x) / 2 + 0.05, (bb.max.z - bb.min.z) / 2 + 0.05, b.r, bb.max.y, b); im.setColorAt(i, BARC); barrier(b) }); // 0.33.0: weathered grey (the white paint scan read as glowing blotches at night)
    S.add(im); W.barIM = im }

  // NW: the bus crash (ruined foundations, scorch, fires)
  const landmark = (g, x, z, ry, len, { burnt = true, tilt = 0, fire = burnt } = {}) => { const o = prep(g.scene.clone(true)); if (burnt) burn(o, 0.38);
    squareUp(o); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true), sz = b.getSize(new THREE.Vector3()), sc = len / Math.max(sz.x, sz.z); o.scale.multiplyScalar(sc);
    o.position.set(-(b.min.x + b.max.x) / 2 * sc, -b.min.y * sc - (burnt ? 0.06 : 0), -(b.min.z + b.max.z) / 2 * sc); const w = new THREE.Group(); w.add(o); w.position.set(x, gy(x, z) || 0.03, z); w.rotation.set(tilt, ry, 0); STATIC.add(w);  /* 0.20.0 on its wheels: all four stood 15 cm deep in the ground */
    const lx = sz.x * sc, lz = sz.z * sc; shapeOf(w, addBox(x, z, lx / 2 * 0.97, lz / 2 * 0.95, ry, 2.5), g.scene);
    if (fire) { W.fires.push({ x: x + rnd(-1, 1), z: z + rnd(-1, 1), y: Math.min(3, sz.y * sc * 0.5), t: rnd(0, 9), acc: 0, s: 1.3 }); FX.scorch.add(x, z, len * 0.9) } return w };
  // NW: a city bus crashed into the lot and burned out (was the alien drop ship crash until 0.27.0)
  if (K.bus) landmark(K.bus, -25, -25, 0.7, 12, { burnt: true });
  ruin(-38, -13, -28, -13); ruin(-38, -13, -38, -22); ruin(-14, -38, -14, -30); ruin(-22, -38, -14, -38, 0.6, 1.2);
  const stove = (x, z) => { place(K.stove, x, 0, z); W.fires.push({ x, z, y: 1.1, t: rnd(0, 9), acc: 0, s: 0.75 }); addBox(x, z, 0.45, 0.45, 0, 1) };
  for (const [x, z] of [[-13, -21], [-31, -12], [-18, -31]]) { stove(x, z); const t = place(K.trash, x + 1.2, 0, z + 0.8, rnd(0, 6)); boxOf(t, -0.15) }
  // NE: army checkpoint with a burnt-out tank and supply crates
  if (K.armored) landmark(K.armored, 30, -30, 0.6, 6.6, { burnt: false });
  // 0.27.0: Poly Haven military crates (the tarp crate drew only its straps from above: invisible walls)
  if (K.ph_wooden_military_crate) for (const [x, z, r, y] of [[14, -27, 0.2, 0], [15.4, -27.2, 0.1, 0], [14.7, -27.1, 0.5, 0.62], [14.8, -25.4, 1.4, 0], [36, -12, 0.3, 0], [36.3, -10.7, 1.8, 0]]) { const o = place(K.ph_wooden_military_crate, x, 0, z, r); fitTo(o, 1.3); o.position.y += y; prep(o, true); if (!y) boxOf(o) }
  for (const [x, z] of [[33, -14], [21, -36.5]]) boxOf(place(K.ubox, x, 0.18, z, rnd(0, 6)));
  // SW: parking lot (rows above), a wrecked tank, a burning barrel
  if (K.ambulance) landmark(K.ambulance, -34, 23.5, 1.4, 6.4, { burnt: false });
  for (const [x, z] of [[-12, 23], [-38, 13]]) boxOf(place(K.trash, x, 0, z, rnd(0, 6)), -0.15);
  stove(-22, 24);
  // SE: plaza with planters and a second wreck
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), PBR('Concrete046', [1, 1], { rough: 0.8, col: 0x7e796f })); grime(plaza.material, { wet: true, key: 'plaza', dirt: 0.5, ws: true, joints: 1.2, jt: 0.22 }); // 0.32.0: 1.2 m concrete pavers (the small setts read as gravel from this camera)
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(25, 0.03, 25); plaza.material.polygonOffset = true; plaza.material.polygonOffsetFactor = -1; STATIC.add(plaza);
  // raised concrete planters (0.45 m kerbs, soil and overgrown grass) with benches facing out: a real plaza at human scale
  const grass = PBR('Grass004', [1.5, 1.5], { rough: 1, col: 0x6f7a5c }), planterM = PBR('Concrete046', [1, 1], { col: 0xa39d94, rough: 0.9 });
  for (const [x, z, w, d] of [[17, 17, 5, 5], [17, 33, 5, 5], [33, 33, 5, 5]]) {
    const gm2 = new THREE.Mesh(new THREE.PlaneGeometry(w, d), grass); gm2.rotation.x = -Math.PI / 2; gm2.position.set(x, 0.4, z); STATIC.add(gm2);
    for (const [ox, oz, lx, lz] of [[0, -d / 2, w + 0.3, 0.3], [0, d / 2, w + 0.3, 0.3], [-w / 2, 0, 0.3, d], [w / 2, 0, 0.3, d]]) { const k = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.45, lz), planterM); k.position.set(x + ox, 0.225, z + oz); prep(k, true); STATIC.add(k) }
    addBox(x, z, w / 2 + 0.15, d / 2 + 0.15, 0, 0.45);
    if (K.bench) for (const [bx, bz, br] of [[x - w / 2 - 0.9, z, Math.PI], [x + w / 2 + 0.9, z, 0]]) boxOf(place(K.bench, bx, 0, bz, br)) }
  // street furniture from the kit: a bus stop on Hollis, bins by the lamps, cones and barrels at the checkpoint
  if (K.busshelter) { for (const [x, z, r] of [[-26, RW + 1.6, Math.PI / 2], [26, -RW - 1.6, -Math.PI / 2]]) boxOf(place(K.busshelter, x, gy(x, z), z, r)) }
  if (K.trashbin) for (const [x, z] of [[-18.5, RW + 1.2], [21.5, -RW - 1.2], [RW + 1.2, -18.5], [-RW - 1.2, 21.5], [RW + 1.2, 33.5]]) boxOf(place(K.trashbin, x, gy(x, z), z, rnd(0, 6)));
  if (K.cone) for (const [x, z] of [[11, -21.2], [12.5, -21.4], [14, -21.1], [-11.5, 21.3], [-13, 21.1], [3.6, -20], [-1.3, 19.4]]) place(K.cone, x, gy(x, z), z, rnd(0, 6));
  if (K.barrel) for (const [x, z] of [[18.5, -24.5], [19.6, -25.5], [21, -19.5], [-18.7, 18.6], [-17.8, 19.5]]) boxOf(place(K.barrel, x, gy(x, z), z, rnd(0, 6)));
  if (K.police) landmark(K.police, 25, 25, 2.5, 5.1, { burnt: false });
  stove(23.5, 21);
  // cover posts: Poly Haven Jersey barriers (the Meshy sandbag pile read as a wrecked car from above)
  if (K.sand) { const SP = [[-3.2, -4.2, 0], [9.2, 7.6, Math.PI], [20, -22, 0.3], [27, -20, -0.2], [24, -26, 1.5], [-20, -18, 2.4], [-30, -30, 0.6], [20, 30, 0], [-16, 36, 0], [-6, -18, 0.1], [7.4, 28.2, 1.5]];
    W.sand = { kit: kit(K.sand, SP.length, true), count: 0 }; for (const im of W.sand.kit.parts) im.material = weather(im.material); const b = W.sand.kit.box, sc = 3.0 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
    for (const [x, z, r] of SP) { const y0 = gy(x, z) - b.min.y * sc; const p = sandbag(K, x, z, r, sc, y0); W.sand.kit.set(p.i, _m4.compose(new THREE.Vector3(x, y0, z), new THREE.Quaternion().setFromAxisAngle(_v.set(0, 1, 0), r), new THREE.Vector3(sc, sc, sc))); W.sand.kit.color(p.i, BARC) } }
  // manholes, oil stains, rubble
  { const mh = new THREE.MeshStandardMaterial({ map: tex('ManholeCover001_c', [1, 1], true), roughness: 0.5, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -3 });
    for (const [x, z] of [[2.5, -14], [-2.5, 13], [-13, -2.5], [14, 2.5], [2.5, -31], [-2.5, 30], [30, 2.5], [-31, -2.5]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20).rotateX(-Math.PI / 2), mh); m.position.set(x, 0.022, z); STATIC.add(m) } }
  // 0.33.0: the scattered code-made rocks are gone (they read as pale boulders); real debris piles are placed in clutter()
  for (const [x, z] of [[-2, -30], [2, 33], [-31, 1], [29, -1], [7, -9]]) FX.scorch.add(x, z, rnd(2.6, 4));
  // outer walls
  addBox(0, -E - 5, 60, 5, 0, 9); addBox(0, E + 5, 60, 5, 0, 9); addBox(-E - 5, 0, 5, 60, 0, 9); addBox(E + 5, 0, 5, 60, 0, 9);

  mist();
  // lamp heads glow (the light itself is the baked light map, see bakeLamps)
  { const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(W.lampHeads, 3));
    const pts = new THREE.Points(hg, new THREE.PointsMaterial({ map: LT.on ? LT.tex('halo') : glowTex, color: 0xffb16a, size: LT.on ? 4 : 2.2, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); S.add(pts); W.heads = pts }

  // spawn points: the four street mouths and gaps along the edges
  W.spawns = [[0, -39], [0, 39], [-39, 0], [39, 0], [-3, -39], [3, 39], [-39, 3], [39, -3], [-25, -38.5], [25, -38.5], [-38.5, -25], [38.5, 25], [-38.5, 30], [38.5, -32], [-20, 38.5], [24, 38.5]];
  buildBuildings(K); extras(K); clutter(K); dressing();
  bake(STATIC); for (const g of W.fronts) bake(g, 99);
  const L1 = new THREE.Group(); L1.name = 'level-block'; for (const o of S.children.slice()) if (!pre.has(o)) L1.add(o); L1.add(STATIC); S.add(L1);
  initAlive(W, L1, K, [
    ['cone', 0.3, 25.8], ['cone', -1.0, 24.7], ['cone', 1.5, 27.1], ['barrel', -4.7, 25.4], ['ph_cardboard_box_01', 5.4, 26.7, 0.3], ['ph_cardboard_box_01', 5.9, 26.0, 1.1], ['trashbin', -6.7, 26.4], ['ph_trashbag', -7.2, 27.1], ['ph_trashbag', 6.7, 26.9, 2],
    ['cone', 7.4, 16.3], ['cone', 8.5, 17.5], ['ph_cardboard_box_01', 9.3, 14.6, 0.5], ['ph_cardboard_box_01', 9.9, 15.1, 1.4], ['trashbin', 7.2, 12.9], ['barrel', -3.7, 16.3], ['cone', -2.3, 15.1], ['ph_cardboard_box_01', -7.0, 15.4, 0.8], ['ph_trashbag', -7.4, 14.6],
    ['cone', 6.2, 3.7], ['cone', 7.0, -0.6], ['barrel', 8.4, 4.6], ['cone', -6.2, 0], ['ph_cardboard_box_01', -7.2, 3.9, 0.4], ['barrel', -8.6, -1.4], ['barrel', 4.6, -5.4], ['cone', 0.2, -5.6], ['ph_trashbag', -4.2, -6.3],
    ['cone', 18.4, 4.6], ['cone', 19.2, 1.2], ['trashbin', 20.4, 5.2], ['cone', 0.6, -16.2], ['cone', 5.0, -17.1], ['barrel', -1.2, -18.4],
    /* 0.19.0 light things on your own line, to kick aside as you walk */
    ['cone', 2.3, 22.6], ['ph_cardboard_box_01', 3.0, 24.6, 0.7], ['ph_trashbag', 0.9, 15.2, 1], ['cone', -1.0, 8.4], ['cone', 3.6, 2.5], ['ph_cardboard_box_01', 7.9, 2.4, 1.9], ['cone', 2.9, -5.6], ['ph_cardboard_box_01', 2.5, -15.6, 0.4]], gy);
  Object.assign(KIT, { K, carAt, landmark, kitFace, fireEscape, shutter, downpipe });
  if (HIFX) await streetLook(W, L1);
  regLevel('block', L1, null, { hemi: (W.hemi ? W.hemi.intensity : 0.56) * 1.7, moon: (W.moon ? W.moon.intensity : 0.8) * 1.6, fog: 0x121a26, lamp: null }); LV.cur = 'block';
  return K;
}

// ---------- 0.6.0 levels: each level is a root group plus its own world state (boxes, cars, fires, lamps...). One shows at a time ----------
const LVK = ['blaze', 'boxes', 'cars', 'bars', 'fires', 'lamps', 'spawns', 'props', 'lampP', 'hydP', 'booms', 'lampHeads', 'blds', 'beacons', 'sand', 'fronts', 'climb', 'rail', 'lampCol'];
const ARR = new Set(['boxes', 'cars', 'bars', 'fires', 'lamps', 'spawns', 'props', 'lampP', 'hydP', 'booms', 'fronts', 'climb']);
export const LV = { cur: null, all: {}, warm: new Set(['block']), n: 0 };  /* warm: levels whose shaders are built; n: the latest start, so a second click while one loads wins */
/* st null: take the live world state (the block registers itself that way) */
export function regLevel(id, root, st, mood) { if (!st) { st = {}; for (const k of LVK) st[k] = W[k] } LV.all[id] = { root, st, mood, lfOn: [] };
  /* 0.23.3 a level that is put away is left alone: its thousand and more parts were still checked for movement on every draw */
  const up = root.updateMatrixWorld; root.updateMatrixWorld = function (f) { if (this.visible) return up.call(this, f) } }
/* build another level into fresh world state, then put the live level's state back */
/* 0.24.0 blaze: a vehicle that burns, one a level */
export function levelBuild(fn) { const keep = {}; for (const k of LVK) { keep[k] = W[k]; W[k] = ARR.has(k) ? [] : undefined } const out = fn(); const st = {}; for (const k of LVK) { st[k] = W[k]; W[k] = keep[k] } W.dirty = true; return { out, st } }
export function useLevel(id) { if (LV.cur === id) return; const cur = LV.all[LV.cur], L = LV.all[id]; if (!L) return;
  if (cur) { for (const k of LVK) cur.st[k] = W[k]; cur.lfOn = LF.on; cur.root.visible = false }
  for (const k of LVK) W[k] = L.st[k] ?? (ARR.has(k) ? [] : undefined); LF.on = L.lfOn; L.root.visible = true; LV.cur = id; aliveOn(L.root, L.mood.dry); lookOn(L.root, id);
  const m = L.mood; if (W.hemi) W.hemi.intensity = m.hemi; if (W.moon) W.moon.intensity = m.moon; if (S.fog) S.fog.color.setHex(m.fog); if (S.background && S.background.isColor) S.background.setHex(m.fog); LF.cfg = m.lamp; LK.w = m.lamp && m.lamp.fill || 0.3; LK.y = HIFX && id === 'block' ? 0 : m.spec ?? 1; W.moonDir = m.dir; if (W.moon) W.moon.color.setHex(m.moonC ?? PAL.key); if (W.hemi) W.hemi.color.setHex(m.sky ?? PAL.fill); if (S.fog && S.fog.isFog) { S.fog.near = m.near ?? 16; S.fog.far = m.far ?? (DESK ? 74 : 62) }
  W.dirty = true; bakeLamps(); if (TOUCH && cur) offCard(cur.root) }
/* 0.20.0 phones: the level you left gives its models and pictures back to the graphics memory (they stay in the page and load again if you go back). All three levels used to pile up there */
function offCard(root) { root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh || o.isBatchedMesh) o.dispatchEvent({ type: 'dispose' }); if (o.material) for (const m of [].concat(o.material)) for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.isRenderTargetTexture && t.image) t.dispose() } }) }
/* 0.22.0 the street's still pieces, joined into shared draws once their materials are final (batch.js) */
export function joinStreet() { if (/[?&]nojoin\b/.test(location.search)) return; const L = LV.all.block.root, own = []; for (const o of L.children) if (o === STATIC) own.push(...STATIC.children); else if (!o.isLight && !o.isSprite && !o.isPoints && !o.isInstancedMesh && o.visible) own.push(o); const n = batchStill(L, own); shadowOnly(S, W.moon); console.log('still pieces joined', n) }
/* 0.23.0 the street's loaded models and builders, for the other sets */
export const KIT = {};
export { bake, prep, fuelAt, boxUV, grime, boxOf, NOISE, GN, bx };


// ---------- street clutter (0.18.0): Poly Haven props (CC0) where people left things ----------
// Trash bags and boxes heaped against walls, utility boxes on the kerbs, jerrycans and crates at the checkpoint, AC units
// on the city-frame roofs (the top-down camera sees every roof). All static: baked into the level's merged draws.
function clutter(K) {
  const r = mrand(1807), on = (x, z, rad) => W.boxes.some(b => { if (!b.on) return false; const ox = x - b.cx, oz = z - b.cz, lx = ox * b.c - oz * b.s, lz = ox * b.s + oz * b.c; return Math.abs(lx) < b.hx + rad && Math.abs(lz) < b.hz + rad });
  const road = (x, z) => Math.abs(x) < RW + 0.4 || Math.abs(z) < RW + 0.4;
  const ok = (x, z, rad = 0.5) => Math.abs(x) < ARENA - 0.8 && Math.abs(z) < ARENA - 0.8 && !road(x, z) && freeOfBld(x, z, 0.2) && !on(x, z, rad);
  const put = (g, x, z, len, ry, y = 0, axis = 'h') => { if (!g) return null; const o = place(g, x, y, z, ry); fitTo(o, len, axis); o.position.y += y; prep(o, len > 0.9); return o };
  // a heap: two to five bags with a box or two, one low collision box (stops walking, not bullets)
  const heap = (x, z, ry, n) => { if (!ok(x, z, 0.9)) return false; for (let i = 0; i < n; i++) { const a = ry + (i - n / 2) * 0.55, d = 0.35 + r() * 0.35, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (i % 3 === 2) put(K.ph_cardboard_box_01, px, pz, 0.55 + r() * 0.2, r() * 6); else put(K.ph_trashbag, px, pz, 0.6 + r() * 0.25, r() * 6) }
    addBox(x, z, 0.45, 0.45, 0, 0.6); return true };  // 0.27.0: was 0.75, a wall well outside the bags
  // against the city frame (north, west and east edges) and along the walls of the enterable buildings
  let n = 0, k = 0; const want = TOUCH ? 10 : 18;
  while (n < want && k++ < 300) { const side = k % 3, al = (r() - 0.5) * 2 * (ARENA - 3), inset = ARENA - 1.4;
    const [x, z, ry] = side === 0 ? [al, -inset, Math.PI / 2] : side === 1 ? [-inset, al, 0] : [inset, al, Math.PI]; if (Math.abs(al) < SW + 1.5) continue;
    if (heap(x, z, ry, 2 + (r() * 4 | 0))) n++ }
  for (const b of BLD) { const W2 = b.w * BAY, D2 = b.d * BAY, back = b.front === 'n' ? b.z0 + D2 + 0.8 : b.z0 - 0.8;
    heap(b.x0 + W2 * 0.25, back, 0, 3 + (r() * 2 | 0)); heap(b.x0 - 0.8, b.z0 + D2 * 0.5, Math.PI / 2, 2 + (r() * 2 | 0)) }
  // utility boxes on the kerbs, backs to the street
  for (const [x, z, ry] of [[-30, SW + 0.9, Math.PI], [16, SW + 0.9, Math.PI], [-SW - 0.9, -30, Math.PI / 2], [SW + 0.9, 30, -Math.PI / 2], [-16, -SW - 0.9, 0]]) if (ok(x, z, 0.6)) { const o = put(K.ph_utility_box_02, x, z, 1.15, ry, 0, 'y'); if (o) boxOf(o, 0.05, 1.1) }
  // the checkpoint: stacked military crates and jerrycans by the barrels
  for (const [x, z, ry, y] of [[30.5, -16.5, 0.1, 0], [31.9, -16.4, -0.05, 0], [31.2, -16.45, 0.4, 0.48], [16.2, -21, 1.5, 0]]) if (y > 0 || ok(x, z, 0.7)) { const o = put(K.ph_wooden_military_crate, x, z, 1.25, ry, y); if (o && !y) boxOf(o, 0.05, 0.9) }
  for (const [x, z] of [[19.6, -23.8], [20.1, -24.2], [-22.4, 20.1], [-34.5, 19.8], [-33.9, 20.3]]) if (ok(x, z, 0.3)) put(K.ph_metal_jerrycan, x, z, 0.45, r() * 6, 0, 'y');
  fuel(K, ok);
  // planters either side of the laundromat door
  for (const x of [11.4, 17.6]) if (ok(x, 20.2, 0.4)) { const o = put(K.ph_planter_box_02, x, 20.2, 1.7, 0); if (o) boxOf(o, 0.05, 0.5) }
  // 0.33.0 (Sketchfab, CC BY): dumpsters behind the shops and in the crash lot, a chain-link fence closing the lot off from the
  // city frame (gaps left at the spawn mouths), and red-brick debris piles where the walls came down
  if (K.ph_dumpster) for (const [x, z, ry] of [[-19.4, -17.4, 0], [33.6, 19.5, Math.PI], [16.4, 28.5, Math.PI], [-33, -37.6, 0], [-37.4, -14.5, Math.PI / 2]]) if (ok(x, z, 1.3)) { const o = put(K.ph_dumpster, x, z, 2.1, ry); if (o) boxOf(o, 0.05, 1.3) }
  if (K.ph_chainlink_fence) { K.ph_chainlink_fence.scene.traverse(m => { if (m.isMesh) { const wire = m.material.transparent; m.material.alphaTest = wire ? 0.02 : 0; m.material.depthWrite = !wire; m.material.side = THREE.DoubleSide; m.material.normalMap = null } });
    const L = 5.7, run = (fixed, axis) => { for (let a = -ARENA + 1.5 + L / 2; a < -SW - 1.5 - L / 2 + 0.01; a += L) { if (Math.abs(a + 25) < 3.6) continue;
      const [x, z] = axis === 'x' ? [a, fixed] : [fixed, a]; const o = put(K.ph_chainlink_fence, x, z, L, axis === 'x' ? 0 : Math.PI / 2); if (o) o.traverse(m => { if (m.isMesh && m.material.transparent) m.castShadow = false }) } };
    run(-ARENA + 0.3, 'x'); run(-ARENA + 0.3, 'z') }
  if (K.ph_brick_pile) for (const [x, z, ry, l] of [[-29.5, -24, 0.4, 2.6], [-16.5, -28.5, 2.1, 2.2], [-35, -29, 1.2, 2.4], [-21, -19.2, 0.2, 1.8], [-13.5, -36, 2.8, 2.0], [-36.5, -17.5, 0.9, 1.9]]) if (ok(x, z, 1.1)) { put(K.ph_brick_pile, x, z, l, ry); addBox(x, z, l * 0.32, l * 0.32, ry, 0.5) }
  // concrete slabs and rebar spilled across the crash lot (walk-over: no collision)
  if (K.ph_debris_pack) K.ph_debris_pack.scene.traverse(m => { if (m.isMesh && !m.userData.dim) { m.userData.dim = true; m.material.color.multiplyScalar(0.6); m.material.normalMap = null } });
  if (K.ph_debris_pack) for (const [x, z, ry] of [[-25, -33.5, 0.3], [-33.5, -22, 1.9]]) if (ok(x, z, 0.3)) { const o = put(K.ph_debris_pack, x, z, 6.5, ry); if (o) o.traverse(m => { if (m.isMesh) m.castShadow = false }) }
  // AC units on the city-frame roofs, set back from the street edge
  if (K.ph_exterior_aircon_unit) for (const R of W.roofs) { const per = TOUCH ? 1 : 5; for (let i = 0; i < per; i++) { const al = (i + 0.5) / per - 0.5 + (r() - 0.5) * 0.15, off = (r() - 0.3) * R.D * 0.4;
      const x = R.x + (R.nz ? al * R.len : off * -R.nx), z = R.z + (R.nx ? al * R.len : off * -R.nz); put(K.ph_exterior_aircon_unit, x, z, 1.9 + r() * 0.6, Math.atan2(R.nx, R.nz) + (r() < 0.5 ? 0 : Math.PI / 2), R.y) } }
}

// ---------- set dressing (0.17.0): library decals, alien creep, checkpoint beacons ----------
// decal atlas (assets/tex/decals.webp, from Game Assets\Decals, ambientCG CC0): [0] tyre tracks, [1] patched asphalt, [2] [3] wall leaks
function decalSet(cell, n, mat) { const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv, cx = cell % 2, cy = 1 - (cell / 2 | 0);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + uv.getX(i)) / 2, (cy + uv.getY(i)) / 2);
  const im = new THREE.InstancedMesh(g, mat, n); im.count = 0; im.renderOrder = 1; im.receiveShadow = true; S.add(im); return im }
function dressing() {
  const dt = tex('decals', [1, 1], true); dt.wrapS = dt.wrapT = THREE.ClampToEdgeWrapping;
  const dm = new THREE.MeshStandardMaterial({ map: dt, transparent: true, depthWrite: false, roughness: 0.85, metalness: 0, polygonOffset: true, polygonOffsetFactor: -4 });
  const q = new THREE.Quaternion(), e = new THREE.Euler(), put = (im, x, y, z, rx, ry, sx, sy) => { e.set(rx, ry, 0, 'YXZ'); q.setFromEuler(e); im.setMatrixAt(im.count++, _m4.compose(_v.set(x, y, z), q, new THREE.Vector3(sx, sy, 1))) };
  const road = (x, z) => Math.abs(x) < RW - 0.6 || Math.abs(z) < RW - 0.6;
  // skid marks: long dark tyre tracks swerving along both streets (cars fled the crossroads)
  const tyre = decalSet(0, 24, dm); let k = 0;
  while (tyre.count < 10 && k++ < 400) { const along = Math.random() < 0.5, a = rnd(-36, 36), b = rnd(-RW + 1.2, RW - 1.2), x = along ? a : b, z = along ? b : a;
    if (!road(x, z) || Math.hypot(x, z) < 3) continue; put(tyre, x, 0.03, z, -Math.PI / 2, (along ? Math.PI / 2 : 0) + rnd(-0.25, 0.25), rnd(0.9, 1.15), rnd(5, 9)) }
  // patched and broken asphalt on the streets and in the parking lot
  const pm2 = dm.clone(); pm2.color.setHex(0x4c4c52); pm2.opacity = 0.75; const patch = decalSet(1, 20, pm2); k = 0;
  while (patch.count < 0 && k++ < 400) /* 0.22.0: cut, the patches read as black squares on the road */ { const x = rnd(-38, 38), z = rnd(-38, 38); if (!(road(x, z) || (x < -SW - 1 && z > SW + 1))) continue; const sz = rnd(1.6, 3.4); put(patch, x, 0.025, z, -Math.PI / 2, rnd(0, 6.28), sz, sz * rnd(0.6, 1)) }
  // water and grime streaks down the city-frame facades
  const leak = [decalSet(2, 18, dm), decalSet(3, 18, dm)];
  for (const [nx, nz] of [[0, 1], [1, 0], [-1, 0]]) for (let i = 0; i < 9; i++) { const along = rnd(-E + 3, E - 3); if (Math.abs(along) < SW + 1.5) continue;
    const fx = -nx * (E + 0.6) + nx * 0.06 + (nz ? along : 0), fz = -nz * (E + 0.6) + nz * 0.06 + (nx ? along : 0), h = rnd(3.5, 6);
    put(leak[i % 2], fx, rnd(3.2, 6.5), fz, 0, Math.atan2(nx, nz), rnd(1.8, 3.2), h) }
  // 0.27.0: a burn scar of soot and melted asphalt under the crashed bus (was the alien creep with green veins until 0.27.0)
  const cm = new THREE.MeshStandardMaterial({ color: 0x14110e, roughness: 0.9, metalness: 0.1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 });
  cm.onBeforeCompile = sh => { sh.uniforms.tNoise = { value: NOISE }; sh.uniforms.uT = W.creepT = { value: 0 };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vCW;\nvoid main() {').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCW=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vCW;uniform float uT;' + GN + '\nvoid main() {')
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      {vec2 d=vCW.xz-vec2(-25.0,-25.0);float r=length(d);float n=gf(vCW.xz*0.55)*0.6+gf(vCW.xz*0.12)*0.4;float edge=smoothstep(0.0,0.35,(9.0-r)/9.0+n*0.55-0.42);
       diffuseColor.a=edge*0.92;diffuseColor.rgb*=0.7+n*0.6;float v=1.0-abs(gf(vCW.xz*0.35+7.0)-0.5)*60.0;float m=smoothstep(0.55,0.75,gf(vCW.xz*0.12+3.0));totalEmissiveRadiance+=vec3(0.0);}`) };
  cm.customProgramCacheKey = () => 'scar';
  const creep = new THREE.Mesh(new THREE.CircleGeometry(11, 48).rotateX(-Math.PI / 2), cm); creep.position.set(-25, 0.035, -25); creep.renderOrder = 1; creep.receiveShadow = true; S.add(creep);
  // the army checkpoint's beacons keep flashing red and blue
  W.beacons = [[27.5, -22.5], [33.5, -24], [22, -33]];
  for (const im of [tyre, patch, ...leak]) im.instanceMatrix.needsUpdate = true;
}
// ---------- buildings (0.15.0): XCOM 2 style modular kit ----------
// Rules (see claude/major-invasion-top-down.md): hand-made pieces on a 3 m grid; every wall piece has three authored states
// (intact, damaged, destroyed); cover comes from the pieces; only blasts break structure; a roof falls when enough walls are gone;
// the roof hides and walls drop to waist height (cutaway) whenever the player is inside or just behind a building.
export const BLD = [
  // x0,z0 = min corner; w,d in 3 m bays; front = side with the entrance ('n' faces -z, 's' faces +z)
  { id: 'diner', name: 'DINER', x0: 27, z0: 12, w: 3, d: 2, front: 'n', tex: 'PaintedPlaster013', wall: 0xb7c4b8, trim: 0x2c4a44, awn: [0x9e2a22, 0xe8e0d0] },
  { id: 'pharm', name: 'PHARMACY', x0: 10, z0: -37, w: 3, d: 2, front: 's', tex: 'Bricks105', wall: 0xa88878, trim: 0x23282c, awn: [0x2e6b3e, 0xe8e0d0] },
  { id: 'garage', name: 'AUTO REPAIR', x0: -38, z0: 33.5, w: 4, d: 2, front: 'n', tex: 'Concrete046', wall: 0x9a958c, trim: 0x3a3226, awn: null },
  // 0.18.0 street upgrade: a laundromat on the plaza and a hardware store on the crash-site block
  { id: 'laund', name: 'LAUNDROMAT', x0: 10, z0: 21, w: 3, d: 2, front: 'n', tex: 'PaintedPlaster013', wall: 0xc9bfa8, trim: 0x24384a, awn: [0x2a5a8a, 0xe8e0d0] },
  { id: 'hardw', name: 'HARDWARE', x0: -26, z0: -16, w: 3, d: 2, front: 's', tex: 'Bricks105', wall: 0x9a7262, trim: 0x2a2420, awn: [0xb8701a, 0x2a2420] },
];
// is a spot clear of every building footprint (+pad)?
export const freeOfBld = (x, z, pad = 1.2) => (LV.cur && LV.cur !== 'block') || !BLD.some(b => x > b.x0 - pad && x < b.x0 + b.w * 3 + pad && z > b.z0 - pad && z < b.z0 + b.d * 3 + pad);
const WALL_H = 3.3, WT = 0.3, BAY = 3;
// a box (min/max in the piece frame) with a vertex colour; optional rotation/translation for loose chunks
function bx(list, x0, x1, y0, y1, z0, z1, col, rot = null) {
  const g = new THREE.BoxGeometry(Math.max(0.01, x1 - x0), Math.max(0.01, y1 - y0), Math.max(0.01, z1 - z0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  if (rot) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])); const c = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.translate(-c.x, -c.y, -c.z); g.applyMatrix4(m); g.translate(c.x, c.y, c.z) }
  const n = g.attributes.position.count, cc = new Float32Array(n * 3), c3 = new THREE.Color(col); for (let i = 0; i < n; i++) { cc[i * 3] = c3.r; cc[i * 3 + 1] = c3.g; cc[i * 3 + 2] = c3.b } g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); list.push(g) }
// a vertex-coloured upright cylinder (vent stacks, fan shrouds)
function cy(list, x, y0, y1, z, rad, col, seg = 10) { const g = new THREE.CylinderGeometry(rad, rad, Math.max(0.01, y1 - y0), seg); g.translate(x, (y0 + y1) / 2, z);
  const n = g.attributes.position.count, cc = new Float32Array(n * 3), c3 = new THREE.Color(col); for (let i = 0; i < n; i++) { cc[i * 3] = c3.r; cc[i * 3 + 1] = c3.g; cc[i * 3 + 2] = c3.b } g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); list.push(g) }
// 0.32.0 roof plant, the part of a building this camera sees most: a packaged rooftop unit on its curb with two fans and a duct
// into the deck, an access hatch, vent stacks, skylights over the shop floor and paver walkways across the gravel
function roofPlant(L, b, cx, cz, W2, D2, r, fz) {
  const y = WALL_H + 0.25, body = 0x9d9c95, dk = 0x3a3c3e, curb = 0x5c5b57, pipe = 0x76787a, pad = 0x8c877f;
  const ux = cx - W2 * 0.18 + (r() - 0.5) * 1.2, uz = cz - fz * D2 * 0.12;                      // rooftop unit, set back from the sign
  bx(L, ux - 1.15, ux + 1.15, y, y + 0.18, uz - 0.7, uz + 0.7, curb); bx(L, ux - 1.05, ux + 1.05, y + 0.18, y + 1.15, uz - 0.6, uz + 0.6, body);
  bx(L, ux - 1.07, ux + 1.07, y + 1.15, y + 1.2, uz - 0.62, uz + 0.62, 0x8a8984);
  for (const k of [-0.5, 0.5]) { cy(L, ux + k, y + 1.2, y + 1.28, uz, 0.42, 0x6e6f6c, 16); cy(L, ux + k, y + 1.28, y + 1.3, uz, 0.36, dk, 16); bx(L, ux + k - 0.38, ux + k + 0.38, y + 1.3, y + 1.32, uz - 0.02, uz + 0.02, 0x55575a) }
  for (let i = 0; i < 7; i++) { const x = ux - 0.9 + i * 0.3; bx(L, x - 0.1, x + 0.1, y + 0.35, y + 0.95, uz + fz * 0.6 - 0.01, uz + fz * 0.6 + 0.01, 0x707170) } // louvres
  const dx = ux + 1.05; bx(L, dx, dx + 1.4, y + 0.45, y + 0.9, uz - 0.25, uz + 0.25, 0x8e9090); bx(L, dx + 1.4, dx + 1.75, y, y + 0.9, uz - 0.3, uz + 0.3, 0x8e9090);
  const hx = b.x0 + W2 - 1.4, hz = cz - fz * (D2 / 2 - 1.3);                                     // access hatch in the back corner
  bx(L, hx - 0.5, hx + 0.5, y, y + 0.38, hz - 0.5, hz + 0.5, 0x6a6660); bx(L, hx - 0.53, hx + 0.53, y + 0.38, y + 0.44, hz - 0.53, hz + 0.53, 0x4a4d50);
  bx(L, hx - 0.05, hx + 0.05, y + 0.38, y + 1.25, hz + 0.45, hz + 0.53, 0xb8a040); bx(L, hx - 0.48, hx + 0.48, y + 1.2, y + 1.25, hz + 0.47, hz + 0.53, 0xb8a040); // ladder rail
  for (let i = 0; i < 3; i++) { const vx = b.x0 + 0.9 + r() * (W2 * 0.5 - 2.3), vz = cz + fz * (D2 / 2 - 0.6) - r() * 0.3 * fz, h = 0.5 + r() * 0.5, rad = 0.07 + r() * 0.06;
    cy(L, vx, y, y + h, vz, rad, pipe, 8); cy(L, vx, y + h, y + h + 0.06, vz, rad + 0.06, 0x5a5c5e, 8) }
  if (b.id !== 'garage') for (const k of [-1, 1]) { const sx = cx + k * W2 * 0.2 + W2 * 0.12, sz = cz + fz * D2 * 0.2;  // skylights
    bx(L, sx - 0.65, sx + 0.65, y, y + 0.28, sz - 0.65, sz + 0.65, 0x7c7a76); bx(L, sx - 0.55, sx + 0.55, y + 0.28, y + 0.36, sz - 0.55, sz + 0.55, 0x2e3a44); bx(L, sx - 0.03, sx + 0.03, y + 0.28, y + 0.38, sz - 0.55, sz + 0.55, 0x7c7a76) }
  else for (let i = 0; i < 3; i++) { const sx = b.x0 + 2 + i * 3.5; const sz = cz + fz * 1.5; bx(L, sx - 0.4, sx + 0.4, y, y + 0.5, sz - 0.4, sz + 0.4, 0x888a8a); bx(L, sx - 0.45, sx + 0.45, y + 0.5, y + 0.56, sz - 0.45, sz + 0.45, 0x6a6c6e) } // exhaust hoods over the bays
  const ex = ux + 1.1; for (let x = hx - 0.75; x > ex; x -= 0.68) bx(L, x - 0.3, x + 0.3, y, y + 0.035, hz - 0.3, hz + 0.3, pad);  // walkway pads from the hatch to the unit
  for (let z = hz, k = Math.sign(uz - hz); (z - uz) * k < -0.9; z += k * 0.68) bx(L, ex - 0.3, ex + 0.3, y, y + 0.035, z - 0.3, z + 0.3, pad);
  return { ux, uz, y };
}
// world-space box-projected UVs (1 tile per 2 m) so the texture runs continuously across pieces
function boxUV(g, k = 0.5) { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) { uv[i * 2] = p.getX(i) * k; uv[i * 2 + 1] = p.getZ(i) * k } else if (ax >= az) { uv[i * 2] = p.getZ(i) * k; uv[i * 2 + 1] = p.getY(i) * k } else { uv[i * 2] = p.getX(i) * k; uv[i * 2 + 1] = p.getY(i) * k } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g }
const mrand = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 };
// openings in the piece frame (x from -1.5 to 1.5): window, door, wide garage door
const OPEN = { solid: null, window: [-0.75, 0.75, 0.9, 2.2], door: [-0.9, 0.9, 0, 2.45], wide: [-1.35, 1.35, 0, 2.8] };
// one wall piece in its local frame (length along x, outward normal +z), for a state and a height cap (cutaway)
function wallGeo(type, state, seed, wall, trim, capH) {
  if (state === 9) { const k = []; bx(k, -1.5, 1.5, WALL_H - 0.18, WALL_H + 0.02, -WT / 2 - 0.06, WT / 2 + 0.1, trim); return k[0].index ? k[0].toNonIndexed() : k[0] }  /* the kit draws this bay (kitWalls); only the coping is ours */
  const L = [], r = mrand(seed * 7919 + 13), H = Math.min(WALL_H, capH), o = OPEN[type], hz = WT / 2;
  const dark = new THREE.Color(wall).multiplyScalar(0.55).getHex(), glass = 0x2c3a44, shutter = 0x6a6e70, rub = new THREE.Color(wall).multiplyScalar(0.7).getHex();
  // a column profile: kept height per 0.5 m column
  const cols = 6, cw = BAY / cols, prof = [];
  for (let c = 0; c < cols; c++) { let h = H; if (state === 1) { const edge = Math.min(c, cols - 1 - c); h = H * (0.5 + 0.35 * r()) * (edge === 0 ? 0.85 : 1); if (r() < 0.35) h *= 0.6 } else if (state === 2) h = 0.15 + 0.55 * r(); prof.push(Math.min(h, H)) }
  for (let c = 0; c < cols; c++) { const x0 = -1.5 + c * cw, x1 = x0 + cw, h = prof[c];
    // split the column around the opening
    if (o && x1 > o[0] && x0 < o[1] && state < 2) { if (o[2] > 0) bx(L, x0, x1, 0, Math.min(h, o[2]), -hz, hz, wall); if (h > o[3]) bx(L, x0, x1, o[3], h, -hz, hz, wall) }
    else bx(L, x0, x1, 0, h, -hz, hz, wall) }
  if (state === 0) {
    bx(L, -1.5, 1.5, 0, 0.32, -hz - 0.04, hz + 0.04, dark);                      // plinth
    if (capH >= WALL_H) bx(L, -1.52, 1.52, WALL_H - 0.18, WALL_H, -hz - 0.06, hz + 0.06, trim); // coping
    if (type === 'window') { bx(L, o[0], o[1], o[2] - 0.08, o[2], -hz - 0.08, hz + 0.02, trim); if (capH >= o[3]) { bx(L, o[0] + 0.03, o[1] - 0.03, o[2], o[3], -0.02, 0.02, glass); bx(L, o[0], o[1], o[3], o[3] + 0.08, -hz - 0.02, hz + 0.02, trim); bx(L, -0.03, 0.03, o[2], o[3], -0.05, 0.05, trim) } }
    if (type === 'door' && capH >= o[3]) bx(L, o[0], o[1], o[3], o[3] + 0.1, -hz - 0.03, hz + 0.03, trim);
    if (type === 'wide' && capH >= o[3]) { bx(L, o[0], o[1], o[3] - 0.9, o[3], -0.06, 0.06, shutter); bx(L, o[0], o[1], o[3], o[3] + 0.12, -hz - 0.03, hz + 0.03, trim) }
  } else {
    // damaged: cracked glass gone, a few chunks fallen at the foot; destroyed: a rubble heap spilling both ways
    const n = state === 1 ? 4 : 11; for (let i = 0; i < n; i++) { const s = 0.18 + r() * (state === 2 ? 0.45 : 0.3), x = -1.4 + r() * 2.8, z = (r() < 0.6 ? 1 : -1) * (hz + s * 0.5 + r() * (state === 2 ? 1.1 : 0.6)), y = s * 0.35;
      bx(L, x - s, x + s, y - s * 0.4, y + s * 0.4, z - s * 0.7, z + s * 0.7, i % 3 ? rub : wall, [r() * 0.8, r() * 3, r() * 0.8]) }
    if (state === 2) bx(L, -1.55, 1.55, 0, 0.22, -0.9, 0.9, rub, [0, 0, 0]);
  }
  const g = mergeGeometries(L.map(x => x.toNonIndexed()), false); L.forEach(x => x.dispose()); return g;
}
// interior dressing per building (static, baked with the level)
function interior(b, root, cx, cz, W2, D2) {
  const L = [], r = mrand(b.x0 * 31 + b.z0 * 17 + 5), fz = b.front === 'n' ? -1 : 1, back = cz - fz * (D2 / 2 - 0.9);
  if (b.id === 'diner') { bx(L, cx - W2 / 2 + 1, cx + W2 / 2 - 2.2, 0, 1.05, back - 0.35, back + 0.35, 0x8c3a2c); bx(L, cx - W2 / 2 + 1, cx + W2 / 2 - 2.2, 1.05, 1.12, back - 0.45, back + 0.45, 0xcfc8b8);
    for (let i = 0; i < 5; i++) { const x = cx - W2 / 2 + 1.6 + i * 1.1; bx(L, x - 0.18, x + 0.18, 0, 0.72, back + fz * 0.85 - 0.18, back + fz * 0.85 + 0.18, 0x7a2018) }
    for (const x of [cx - 2.6, cx + 0.2]) { bx(L, x - 0.5, x + 0.5, 0.7, 0.76, cz + fz * 0.4 - 0.45, cz + fz * 0.4 + 0.45, 0xd8d0c0); bx(L, x - 1.1, x - 0.6, 0, 0.9, cz + fz * 0.4 - 0.5, cz + fz * 0.4 + 0.5, 0x6e1c16); bx(L, x + 0.6, x + 1.1, 0, 0.9, cz + fz * 0.4 - 0.5, cz + fz * 0.4 + 0.5, 0x6e1c16) }
    bx(L, cx + W2 / 2 - 1.5, cx + W2 / 2 - 0.5, 0, 1.9, back - 0.4, back + 0.4, 0xb8bcbc); addBox(cx - 0.6, back, (W2 - 3.2) / 2, 0.4, 0, 1.12) }
  if (b.id === 'pharm') { for (let k = 0; k < 2; k++) { const z = cz + (k - 0.5) * 1.8; bx(L, cx - 3.2, cx + 1.6, 0, 1.6, z - 0.3, z + 0.3, 0x3a3e42);
      for (let i = 0; i < 9; i++) { const x = cx - 3.0 + i * 0.52, c = [0xd04a3a, 0x3a7ac0, 0xe8e0c8, 0x58a050][i % 4]; bx(L, x, x + 0.4, 0.5 + (i % 3) * 0.4, 0.8 + (i % 3) * 0.4, z - 0.32, z + 0.32, c) } addBox(cx - 0.8, z, 2.4, 0.3, 0, 1.6) }
    bx(L, cx + 2.4, cx + 3.4, 0, 1.05, cz - 2, cz + 1.2, 0xd8d4cc); addBox(cx + 2.9, cz - 0.4, 0.5, 1.6, 0, 1.05) }
  if (b.id === 'garage') { for (const x of [cx - 4.2, cx - 1.2]) { bx(L, x - 0.15, x + 0.15, 0, 2.2, cz - 1.6, cz - 1.3, 0xd0a020); bx(L, x - 0.15, x + 0.15, 0, 2.2, cz + 1.3, cz + 1.6, 0xd0a020) }
    bx(L, cx + 2.2, cx + 5.4, 0, 0.95, back - 0.4, back + 0.4, 0x8a2a20); for (let i = 0; i < 6; i++) bx(L, cx + 2.4 + i * 0.5, cx + 2.75 + i * 0.5, 0.95, 1.15 + r() * 0.2, back - 0.2, back + 0.2, 0x505456);
    for (let i = 0; i < 3; i++) { const x = cx + 3.2 + i * 0.7, z = cz + 0.6; const g = new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10); g.translate(x, 0.45, z); const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(0); for (let j = 0; j < n; j++) { c[j * 3] = 0.25; c[j * 3 + 1] = 0.35; c[j * 3 + 2] = 0.55 } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); L.push(g) }
    addBox(cx + 3.8, back, 1.6, 0.4, 0, 0.95); addBox(cx + 3.9, cz + 0.6, 1.1, 0.35, 0, 0.9) }
  if (b.id === 'laund') { for (let i = 0; i < 6; i++) { const x = cx - W2 / 2 + 1.0 + i * 1.15; bx(L, x - 0.45, x + 0.45, 0, 0.95, back - 0.4, back + 0.4, 0xd8d8d4); bx(L, x - 0.22, x + 0.22, 0.35, 0.75, back + fz * 0.41 - 0.02, back + fz * 0.41 + 0.02, 0x2a3036) }
    addBox(cx, back, (W2 - 1.4) / 2, 0.4, 0, 0.95); bx(L, cx - 2.2, cx + 2.2, 0, 0.82, cz + fz * 0.3 - 0.4, cz + fz * 0.3 + 0.4, 0x8a7a62); addBox(cx, cz + fz * 0.3, 2.2, 0.4, 0, 0.82);
    for (let i = 0; i < 4; i++) { const x = cx - 1.8 + i * 1.2, z = cz + fz * 0.3; bx(L, x - 0.25, x + 0.25, 0.82, 1.05, z - 0.2, z + 0.2, [0x6a8ab0, 0xc8c0b0, 0xb06a5a, 0x8aa070][i]) } }
  if (b.id === 'hardw') { for (const z of [cz - 1.2, cz + 0.6]) { bx(L, cx - 3.6, cx + 1.4, 0, 1.8, z - 0.3, z + 0.3, 0x4a4e52);
      for (let i = 0; i < 10; i++) { const x = cx - 3.4 + i * 0.48, y = 0.4 + (i % 3) * 0.5; bx(L, x, x + 0.38, y, y + 0.3, z - 0.32, z + 0.32, [0xc07a1a, 0x2a6aa8, 0xb83a2a, 0x7a8a3a, 0xd8d0b8][i % 5]) } addBox(cx - 1.1, z, 2.5, 0.3, 0, 1.8) }
    bx(L, cx + 2.4, cx + 3.6, 0, 1.0, cz - 1.6, cz + 1.4, 0x6a4a32); addBox(cx + 3.0, cz - 0.1, 0.6, 1.5, 0, 1.0) }
  const g = mergeGeometries(L.map(x => x.index ? x.toNonIndexed() : x), false); g.deleteAttribute('uv'); boxUV(g);
  const m = new THREE.Mesh(g, W.propM); m.castShadow = false; m.receiveShadow = true; root.add(m);
}
// sign text drawn once into a small canvas atlas (one row per building)
function signAtlas() { const c = document.createElement('canvas'); c.width = 512; c.height = 64 * BLD.length; const x = c.getContext('2d');
  BLD.forEach((b, i) => { x.fillStyle = '#101418'; x.fillRect(0, i * 64, 512, 64); x.font = '900 44px BSS, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = ['#ff6a4a', '#6aff9a', '#ffd060'][i % 3]; x.shadowColor = x.fillStyle; x.shadowBlur = 12; x.fillText(b.name, 256, i * 64 + 34) });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
function signAtlasLive() { const t = signAtlas(); try { document.fonts.load('900 44px BSS').then(() => { const n = signAtlas(); t.image = n.image; t.needsUpdate = true }) } catch (e) {} return t }

export function buildBuildings(K) {
  W.blds = []; W.bldWalls = []; W.propM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, color: 0xffffff, emissive: 0x2a2018, emissiveIntensity: 1 }); // untextured: flat colours read cleaner from this camera; a faint warm lift so rooms don't sink to black at night
  const signM = new THREE.MeshBasicMaterial({ map: signAtlasLive(), toneMapped: false }), signs = [];
  BLD.forEach((b, bi) => {
    const W2 = b.w * BAY, D2 = b.d * BAY, cx = b.x0 + W2 / 2, cz = b.z0 + D2 / 2;
    const mat = PBR(b.tex, [1, 1], { rough: 0.9, col: 0xffffff }); mat.vertexColors = true; if (!HIFX) mat.normalMap = null;
    // 0.32.0: the plaster scan is orange paint peeling off grey render; keep its grain but let each building's own paint colour show,
    // with the bare patches a soft grey instead of a camouflage pattern
    if (b.tex === 'PaintedPlaster013') { mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>',
      '{vec4 t=texture2D(map,vMapUv);float l=dot(t.rgb,vec3(0.299,0.587,0.114)),mx=max(t.r,max(t.g,t.b)),sat=(mx-min(t.r,min(t.g,t.b)))/max(mx,0.001);float peel=1.0-smoothstep(0.2,0.45,sat);diffuseColor.rgb*=mix(vec3(0.6+l*0.5),vec3(0.5,0.49,0.47)*(0.7+l*0.6),peel*0.55);}') };
      mat.customProgramCacheKey = () => 'plaster' }
    const B = { b, cx, cz, W2, D2, pieces: [], mesh: null, mat, roof: null, roofA: 1, cut: false, fallen: false };
    // pieces around the perimeter: each knows its centre, facing (outward normal) and type
    const fn = b.front === 'n' ? [0, -1] : [0, 1];
    const sides = [[[0, -1], b.w, (i) => [b.x0 + BAY * (i + 0.5), b.z0]], [[0, 1], b.w, (i) => [b.x0 + BAY * (i + 0.5), b.z0 + D2]], [[-1, 0], b.d, (i) => [b.x0, b.z0 + BAY * (i + 0.5)]], [[1, 0], b.d, (i) => [b.x0 + W2, b.z0 + BAY * (i + 0.5)]]];
    for (const [[nx, nz], n, at] of sides) for (let i = 0; i < n; i++) { const [x, z] = at(i); const front = nx === fn[0] && nz === fn[1];
      let type = 'solid'; if (front) type = b.id === 'garage' ? (i < 2 ? 'wide' : i === 2 ? 'door' : 'window') : (i === Math.floor(n / 2) ? 'door' : 'window');
      else if (nz && i === 0 && (nx === 0 && nz === -fn[1])) type = 'door'; else if (nx && i === 1) type = 'window';
      const p = { x, z, nx, nz, type, state: 0, hp: 260, max: 260, blastOnly: true, seed: bi * 100 + W.bldWalls.length, B, boxes: [] };
      p.ry = Math.atan2(nx, nz); // local +z = outward normal
      p.setBoxes = () => { for (const bb of p.boxes) bb.on = false; p.boxes.length = 0; if (p.state >= 2) { W.dirty = true; return }
        const o = OPEN[p.type], ux = Math.cos(p.ry), uz = -Math.sin(p.ry), hH = p.state === 1 ? 0.85 : WALL_H;
        const seg = (a, c, h) => { const m = (a + c) / 2, half = (c - a) / 2; p.boxes.push(addBox(p.x + ux * m, p.z + uz * m, half, WT / 2 + 0.05, p.ry, h, p)) };
        if (!o) seg(-1.5, 1.5, hH); else if (o[2] > 0) seg(-1.5, 1.5, Math.min(hH, 0.85)); else { seg(-1.5, o[0], hH); seg(o[1], 1.5, hH) } W.dirty = true };
      p.onState = st => { W.shake = shake; const ox = p.x + p.nx * 0.6, oz = p.z + p.nz * 0.6; p.setBoxes(); B.dirty = true;
        const col = new THREE.Color(b.wall).multiplyScalar(0.7);
        if (st === 1) { burst(ox, oz, TOUCH ? 5 : 8, col, 0.32, 0.9, 1.6); dustCloud(ox, oz, TOUCH ? 3 : 5, 1.2, [0.55, 0.52, 0.48]); snd('crumble', { vol: 0.6, x: p.x, z: p.z }); if (p.type === 'window') { snd('hitglass', { vol: 0.7, x: p.x, z: p.z, gap: 0.08 }) } if (p.type === 'window') burst(ox, oz, 5, new THREE.Color(0x8fa4b0), 0.1, 1.1, 1.6) }
        else { burst(ox, oz, TOUCH ? 8 : 14, col, 0.4, 1.2, 1.4); burst(p.x - p.nx * 0.8, p.z - p.nz * 0.8, TOUCH ? 4 : 7, col, 0.35, 0.9, 1.2); dustCloud(p.x, p.z, TOUCH ? 6 : 9, 1.8, [0.5, 0.47, 0.43]); FX.scorch.add(ox, oz, 2.4); snd('crumble', { vol: 0.95, x: p.x, z: p.z }); W.shake && W.shake(0.35);
          if (!B.fallen && B.pieces.filter(q => q.state >= 2).length >= Math.ceil(B.pieces.length * 0.34)) collapse(B) } };
      p.setBoxes(); B.pieces.push(p); W.props.push(p); W.bldWalls.push(p) }
    // floor, interior, roof
    const flCol = b.id === 'diner' ? 0x2a2a2c : b.id === 'pharm' || b.id === 'laund' ? 0x8a8478 : 0x5a5650;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W2 - 0.1, D2 - 0.1), PBR(b.id === 'diner' ? 'PavingStones142' : 'Concrete046', [W2 / 2, D2 / 2], { col: flCol, rough: 0.6 })); floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0.06, cz); floor.receiveShadow = true; STATIC.add(floor);
    interior(b, STATIC, cx, cz, W2, D2);
    // 0.32.0 roof: a gravel-ballast deck (its own material), parapets with metal coping, and the plant on top. Everything fades together in the cutaway
    { const L = [], Dk = [], pc = new THREE.Color(b.wall).multiplyScalar(0.8).getHex(), r = mrand(bi * 97 + 3);
      bx(Dk, b.x0 + 0.1, b.x0 + W2 - 0.1, WALL_H, WALL_H + 0.25, b.z0 + 0.1, b.z0 + D2 - 0.1, 0xffffff);
      for (const [x0, x1, z0, z1] of [[b.x0 - 0.1, b.x0 + W2 + 0.1, b.z0 - 0.1, b.z0 + 0.2], [b.x0 - 0.1, b.x0 + W2 + 0.1, b.z0 + D2 - 0.2, b.z0 + D2 + 0.1], [b.x0 - 0.1, b.x0 + 0.2, b.z0, b.z0 + D2], [b.x0 + W2 - 0.2, b.x0 + W2 + 0.1, b.z0, b.z0 + D2]]) {
        bx(L, x0, x1, WALL_H + 0.25, WALL_H + 0.75, z0, z1, pc); bx(L, x0 - 0.04, x1 + 0.04, WALL_H + 0.75, WALL_H + 0.81, z0 - 0.04, z1 + 0.04, 0x9a9893) }
      const P = roofPlant(L, b, cx, cz, W2, D2, r, fn[1]);
      // the awning hangs off the roof edge: it fades with the roof in the cutaway, so it never hides the room
      if (b.awn) { const fz = fn[1], z0 = fz < 0 ? b.z0 : b.z0 + D2; for (let i = 0; i < 8; i++) { const x0 = b.x0 + 0.3 + i * (W2 - 0.6) / 8, x1 = x0 + (W2 - 0.6) / 8; bx(L, x0, x1, 2.55, 2.62, Math.min(z0, z0 + fz * 1.4), Math.max(z0, z0 + fz * 1.4), b.awn[i % 2], [fz * 0.32, 0, 0]) } }
      const g = boxUV(mergeGeometries(L.map(x => x.toNonIndexed()), false)), gd = boxUV(mergeGeometries(Dk.map(x => x.toNonIndexed()), false), 0.7);
      const rm = PBR('Concrete046', [1, 1], { col: 0xffffff, rough: 0.9 }); rm.vertexColors = true; rm.transparent = true; rm.normalMap = null;
      const dm = PBR('Gravel043', [1, 1], { col: 0xc4beb4, rough: 0.95 }); dm.transparent = true; grime(dm, { key: 'roofG', dirt: 0.35 });
      B.roof = new THREE.Mesh(gd, dm); const plant = new THREE.Mesh(g, rm); B.roof.add(plant); B.roofM = [dm, rm]; B.roofO = [B.roof, plant];
      // a real pair of condenser units beside the rooftop unit, faded with the roof
      const AC = K && K.ph_exterior_aircon_unit; if (AC) for (let i = 0; i < 1; i++) { const o = AC.scene.clone(true), bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3());
        o.scale.setScalar(2.0 / Math.max(sz.x, sz.z)); o.traverse(m => { if (!m.isMesh) return; m.material = m.material.clone(); m.material.transparent = true; m.material.normalMap = null; B.roofM.push(m.material); B.roofO.push(m) });
        o.rotation.y = fn[1] < 0 ? Math.PI : 0; o.position.set(0, 0, 0); o.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(o); o.position.set(P.ux - (b2.min.x + b2.max.x) / 2, P.y - b2.min.y, P.uz - fn[1] * 1.45 - (b2.min.z + b2.max.z) / 2);
        B.roof.add(o) }
      for (const o of B.roofO) { o.castShadow = true; o.receiveShadow = true } S.add(B.roof) }
    // sign on the front fascia (atlas row bi), awning over the front
    { const sw = Math.min(W2 - 1, 6), sg = new THREE.PlaneGeometry(sw, 0.75), uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (bi + 1 - uv.getY(i)) / BLD.length);
      const fz = fn[1], z = (fz < 0 ? b.z0 : b.z0 + D2) + fz * 0.2; sg.rotateY(fz < 0 ? Math.PI : 0); sg.translate(cx, WALL_H + 0.45, z); B.sign = new THREE.Mesh(sg, signM); S.add(B.sign) }
    W.blds.push(B); rebuildWalls(B);
  });
  buildDoors();
}
// ---------- doors (0.16.0): double glass doors in every door opening, one instanced draw. They swing away from whoever
// walks up (you or the invaders), close behind them, shrink with the cutaway, and a blast blows them off their hinges.
const DOORS = [];
function buildDoors() {
  const L = [], o = OPEN.door, lw = (o[1] - o[0]) / 2, H = o[3] - 0.04, t = 0.06, fr = 0x22262a, gl = 0x46606e;
  // one leaf in its own frame: hinge at x=0, leaf along +x, centred on z
  bx(L, 0, lw, 0, H, -t / 2, t / 2, fr); bx(L, 0.09, lw - 0.09, 0.35, H - 0.1, -t / 2 - 0.005, t / 2 + 0.005, gl); bx(L, lw - 0.16, lw - 0.12, 0.95, 1.15, -0.09, 0.09, 0xb8b0a0);
  const g = mergeGeometries(L.map(x => x.toNonIndexed()), false); L.forEach(x => x.dispose());
  const leaves = []; for (const p of W.bldWalls) if (p.type === 'door') for (const side of [-1, 1]) leaves.push({ p, side, a: 0, want: 0, hold: 0, gone: false });
  if (!leaves.length) return;
  const im = new THREE.InstancedMesh(g, W.propM, leaves.length); im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; S.add(im);
  W.doors = { im, leaves }; stepDoors(0, true);
}
const _dm = new THREE.Matrix4(), _dq = new THREE.Quaternion(), _dp = new THREE.Vector3(), _ds = new THREE.Vector3(), _dy = new THREE.Vector3(0, 1, 0);
function stepDoors(dt, force = false) {
  const D = W.doors; if (!D) return; let dirty = force; const lw = (OPEN.door[1] - OPEN.door[0]) / 2;
  for (const L of D.leaves) { const p = L.p, ux = Math.cos(p.ry), uz = -Math.sin(p.ry);
    if (!L.gone && p.state >= 1) { L.gone = true; dirty = true; burst(p.x + p.nx * 0.5, p.z + p.nz * 0.5, TOUCH ? 3 : 5, new THREE.Color(0x46606e), 0.12, 1, 1.4) }
    if (L.gone) continue;
    // anyone within 1.7 m of the doorway opens it, swinging away from them; it closes 0.8 s after the last one passes
    let near = 0; const chk = (x, z) => { const dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz < 2.9) near = (dx * p.nx + dz * p.nz) > 0 ? -1 : 1 };
    if (W.P && !W.P.dead) chk(W.P.x, W.P.z); if (!near && W.EN) for (const e of W.EN) if (e.alive && !e.fly) { chk(e.x, e.z); if (near) break }
    if (near) { L.want = near * 1.45; L.hold = 0.8 } else if ((L.hold -= dt) <= 0) L.want = 0;
    const da = L.want - L.a; if (Math.abs(da) > 0.002) { L.a += Math.sign(da) * Math.min(Math.abs(da), dt * (L.want ? 7 : 3.5)); dirty = true } }
  if (!dirty) return;
  D.leaves.forEach((L, i) => { const p = L.p, B = p.B, ux = Math.cos(p.ry), uz = -Math.sin(p.ry);
    if (L.gone) { _dm.makeScale(0, 0, 0); D.im.setMatrixAt(i, _dm); return }
    // hinge at the jamb; the leaf points inward along the wall toward the centre, then swings about the hinge
    const hx = p.x + ux * L.side * lw, hz = p.z + uz * L.side * lw, yaw = p.ry + (L.side > 0 ? Math.PI : 0) + L.a * L.side;
    _dq.setFromAxisAngle(_dy, yaw); _ds.set(1, B.cut ? 0.42 : 1, 1); _dm.compose(_dp.set(hx, 0, hz), _dq, _ds); D.im.setMatrixAt(i, _dm) });
  D.im.instanceMatrix.needsUpdate = true;
}
function collapse(B) { B.fallen = true; B.roof.visible = false; const { cx, cz, W2, D2 } = B; const col = new THREE.Color(0x4a4744);
  for (let i = 0; i < (TOUCH ? 3 : 5); i++) { const x = cx + rnd(-W2 / 2 + 1, W2 / 2 - 1), z = cz + rnd(-D2 / 2 + 1, D2 / 2 - 1); burst(x, z, TOUCH ? 4 : 7, col, 0.45, 0.6, 3.2); dustCloud(x, z, TOUCH ? 3 : 5, 2.2, [0.45, 0.43, 0.4]) }
  FX.scorch.add(cx, cz, Math.max(W2, D2) * 0.8); snd('crumble', { vol: 1, x: cx, z: cz }); W.shake && W.shake(0.6) }
/* 0.21.0 (Jacob: "Do we have better building assets to use?"): the corner shops wear the same Downtown City MegaKit pieces as the blocks around them (CC0): real brick, framed shop
   windows with a room behind, doors and shutters, in place of our own plain slabs. A bay that a blast breaks still falls back to our broken wall */
let KW = null; const KPAINT = new Map();
function kitWalls(B) { if (!KW) return; if (B.kg) { S.remove(B.kg); for (const m of B.kg.children) m.geometry.dispose() } const gp = new THREE.Group(), F = kitFaceMats(KW), fz = kitFront(KW), brick = /Bricks/.test(B.b.tex), sy = (WALL_H - 0.1) / 3;
  B.pieces.forEach((p, i) => { if (p.state) return; const x = p.x - p.nx * (fz - WT / 2 - 0.03), z = p.z - p.nz * (fz - WT / 2 - 0.03), front = p.nz === (B.b.front === 'n' ? -1 : 1), add = (n, lit) => kitPiece(KW, n, x, 0, z, p.ry, gp, lit, 1.5, sy);
    if (p.type === 'window') add(front ? (brick ? 'Trim_FirstFloor_Window001' : 'Metal_FirstFloor_Window') : 'Brick_Window_Trim_Single', F.lit[front ? 0 : 1]); else if (p.type === 'door') add('DoorFrame_Trim'); else if (p.type === 'wide') { add('Metal_FirstFloor_Wall'); if (DR) dp('rollershutter_door', gp, x + p.nx * fz, z + p.nz * fz, p.ry, 0, 0, 0, 1.75, 1.15) } else add(i % 4 === 2 ? 'Brick_RedWhite_DoubleWindow' : 'Brick_Plain_3') });
  gp.updateMatrixWorld(true); const by = new Map(); gp.traverse(m => { if (!m.isMesh) return; let mt = m.material; if (!brick && mt.name === 'MI_RedBrick') { const k = B.b.wall; if (!KPAINT.has(k)) { const q = mt.clone(), c = new THREE.Color(k); q.onBeforeCompile = sh => { sh.uniforms.uPt = { value: c }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPt;').replace('#include <map_fragment>', '#include <map_fragment>\n{float pl=dot(diffuseColor.rgb,vec3(.3,.6,.1));float wr=smoothstep(.16,.05,pl);diffuseColor.rgb=mix(uPt*(.45+pl*1.5),diffuseColor.rgb,.12+.5*wr);}') }; q.customProgramCacheKey = () => 'kpaint'; KPAINT.set(k, q) } mt = KPAINT.get(k) }
    let g = m.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(k)) g.deleteAttribute(k); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(m.matrixWorld); if (!by.has(mt)) by.set(mt, []); by.get(mt).push(g) });
  B.kg = new THREE.Group(); for (const [mt, gs] of by) { const g = mergeGeometries(gs, false); if (!g) continue; const m = new THREE.Mesh(g, mt); m.castShadow = !mt.transparent; m.receiveShadow = true; B.kg.add(m) } S.add(B.kg) }
// rebuild one building's wall mesh after a state change or a cutaway change (a few hundred triangles, rare)
function rebuildWalls(B) {
  const gs = [];
  for (const p of B.pieces) { const facingCam = p.nz > 0, behind = B.cut === 'behind';
    const cap = B.cut && (behind || facingCam || p.nx !== 0) ? 1.05 : WALL_H;
    const g = wallGeo(p.type, p.state === 0 && KW ? 9 : p.state, p.seed, B.b.wall, B.b.trim, cap); g.rotateY(p.ry); g.translate(p.x, 0, p.z); gs.push(g) }
  kitWalls(B); const g = boxUV(mergeGeometries(gs, false)); gs.forEach(x => x.dispose());
  if (B.mesh) { B.mesh.geometry.dispose(); B.mesh.geometry = g } else { B.mesh = new THREE.Mesh(g, B.mat); B.mesh.castShadow = true; B.mesh.receiveShadow = true; S.add(B.mesh) }
  B.dirty = false;
}
// per frame: cutaway when the player is inside a building or just north of it (the camera looks north), roof fade, rebuilds
export function stepBuildings(dt, px, pz) {
  if (!W.blds) return; stepDoors(dt, W.doorsDirty); W.doorsDirty = false;
  for (const B of W.blds) { const { b } = B, x1 = b.x0 + B.W2, z1 = b.z0 + B.D2;
    const inside = px > b.x0 - 0.3 && px < x1 + 0.3 && pz > b.z0 - 0.3 && pz < z1 + 0.3, behind = !inside && px > b.x0 - 1 && px < x1 + 1 && pz > b.z0 - 3.6 && pz <= b.z0 - 0.3;
    const cut = false;  /* the cutaway was for the old overhead camera; from the street it opened up buildings you were looking at */ if (cut !== B.cut) { B.cut = cut; B.dirty = true }
    if (B.dirty) { rebuildWalls(B); W.doorsDirty = true }
    const want = cut ? 0 : 1; B.roofA += (want - B.roofA) * Math.min(1, dt * 8); if (B.roof.visible) { if (B.roofSet !== B.roofA) { B.roofSet = B.roofA; for (const m of B.roofM) { m.opacity = B.roofA; m.depthWrite = B.roofA > 0.95 } for (const o of B.roofO) o.castShadow = B.roofA > 0.5 } B.roof.visible = !B.fallen && B.roofA > 0.02 } else if (!B.fallen && B.roofA > 0.02) B.roof.visible = true; B.sign.visible = B.roofA > 0.5 && !B.fallen }
}

// ---------- street extras (0.15.0): power poles and wires, newspaper boxes, scaffolding, sandbag nests, a fence, debris piles ----------
function extras(K) {
  const L = [], wood = 0x4a3a2c, steel = 0x6a6e72, plank = 0x8a6a44, burlap = 0x7a6a4a;
  // power poles along the north side of Hollis, wires sagging between them (one line draw)
  const poles = [[-36, -8.6], [-24, -8.6], [-12.5, -8.6], [12.5, -8.6], [24, -8.6], [36, -8.6]], top = 8.2, wires = [];
  for (const [x, z] of poles) { const g = new THREE.CylinderGeometry(0.13, 0.17, top, 6); g.translate(x, top / 2, z); const n = g.attributes.position.count, c = new Float32Array(n * 3), cc = new THREE.Color(wood); for (let i = 0; i < n; i++) { c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); L.push(g);
    bx(L, x - 1.1, x + 1.1, top - 0.6, top - 0.45, z - 0.08, z + 0.08, wood); bx(L, x - 0.15, x + 0.15, top - 1.3, top - 0.8, z - 0.28, z - 0.12, 0x3c3e40); addBox(x, z, 0.2, 0.2, 0, 4) }
  for (let i = 0; i < poles.length - 1; i++) { const [ax, az] = poles[i], [bx2, bz] = poles[i + 1]; if (Math.abs(bx2 - ax) > 14) continue;
    for (const off of [-0.95, 0, 0.95]) { let px = ax + off, py = top - 0.5; for (let k = 1; k <= 8; k++) { const t = k / 8, x = ax + off + (bx2 - ax) * t, y = top - 0.5 - Math.sin(t * Math.PI) * 0.9; wires.push(px, py, az, x, y, bz); px = x; py = y } } }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); S.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x0c0c0e }))) }
  // newspaper boxes by the diner and pharmacy doors
  for (const [x, z, c] of [[24.4, 10.6, 0x2a58a8], [25.2, 10.6, 0xb02a22], [19.8, -29.3, 0x2a58a8], [20.6, -29.3, 0xd0a020]]) { bx(L, x - 0.3, x + 0.3, 0, 1.05, z - 0.25, z + 0.25, c); bx(L, x - 0.3, x + 0.3, 1.05, 1.1, z - 0.27, z + 0.27, 0x222426); addBox(x, z, 0.3, 0.25, 0, 0.85) }
  // scaffolding up the pharmacy's east wall (cover you can shoot through)
  { const x0 = 19.2, z0 = -37, z1 = -31.2; for (const z of [z0, (z0 + z1) / 2, z1]) for (const x of [x0 + 0.1, x0 + 1.2]) bx(L, x - 0.04, x + 0.04, 0, 3.9, z - 0.04, z + 0.04, steel);
    for (const y of [1.3, 2.6, 3.9]) { bx(L, x0 + 0.06, x0 + 1.24, y - 0.05, y, z0, z1, plank); bx(L, x0 + 1.18, x0 + 1.22, y + 0.9, y + 0.95, z0, z1, steel) } addBox(x0 + 0.65, (z0 + z1) / 2, 0.6, (z1 - z0) / 2, 0, 0.85) }
  // sandbag nests: horseshoes of bags at the checkpoint and the car park
  const bag = (x, z, ry) => { const g = new THREE.CapsuleGeometry(0.17, 0.42, 2, 6); g.rotateZ(Math.PI / 2); g.scale(1, 0.75, 1.25); g.rotateY(ry); g.translate(x, 0.12, z); const n = g.attributes.position.count, c = new Float32Array(n * 3), cc = new THREE.Color(burlap).multiplyScalar(0.85 + Math.random() * 0.3); for (let i = 0; i < n; i++) { c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g };
  for (const [nx, nz, face] of [[22, -12, 0], [-12.2, 11.6, Math.PI]]) { for (let ring = 0; ring < 3; ring++) for (let k = -4; k <= 4; k++) { const a = face + k * 0.33, r = 1.9, x = nx + Math.sin(a) * r, z = nz - Math.cos(a) * r; const b = bag(x, z, a); b.translate(0, ring * 0.24, 0); L.push(b) }
    for (const k of [-3, 0, 3]) { const a = face + k * 0.33; addBox(nx + Math.sin(a) * 1.9, nz - Math.cos(a) * 1.9, 0.7, 0.3, -a, 0.8) } }
  // chain fence closing the garage yard (posts and rails; you can shoot through it)
  { const x = -24.2; for (let z = 33.5; z <= 39.6; z += 2) bx(L, x - 0.04, x + 0.04, 0, 2, z - 0.04, z + 0.04, steel); for (const y of [0.15, 1.95]) bx(L, x - 0.03, x + 0.03, y - 0.03, y, 33.5, 39.6, steel);
    const fm = new THREE.MeshStandardMaterial({ color: 0x8a8e92, metalness: 0.4, roughness: 0.6, alphaTest: 0.5, side: THREE.DoubleSide, map: (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.strokeStyle = '#ccc'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 16); g.lineTo(16, 0); g.lineTo(32, 16); g.lineTo(16, 32); g.closePath(); g.stroke(); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 4); return t })() });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 1.9), fm); f.rotation.y = Math.PI / 2; f.position.set(x, 1.05, 36.55); f.userData.dyn = true; S.add(f); addBox(x, 36.55, 0.08, 3.05, 0, 0.85) }
  // debris piles at blasted corners
  for (const [x, z, n] of [[25.6, 19.5, 9], [9.2, -29.5, 7], [-25, 31.8, 8], [-16.5, -9.8, 6]]) { const r = mrand(Math.round(x * 13 + z * 7 + 99)); for (let i = 0; i < n; i++) { const s = 0.15 + r() * 0.35, px = x + (r() - 0.5) * 2.4, pz = z + (r() - 0.5) * 1.6; bx(L, px - s, px + s, 0, s * 0.9, pz - s * 0.8, pz + s * 0.8, [0x6a6660, 0x7a5a44, 0x4c4a48][i % 3], [r() * 0.6, r() * 3, r() * 0.6]) } }
  const g = boxUV(mergeGeometries(L.map(x => x.index ? x.toNonIndexed() : x), false)); const m = new THREE.Mesh(g, W.propM); m.castShadow = true; m.receiveShadow = true; STATIC.add(m);
}
