/* 0.24.1 (Jacob: "still seeing hit box issues, i think it's the vehicles"): what stops a round is the model you see. Every vehicle and prop used to be one solid block as tall as its highest point, so the air over a
   hood, the windows and the space over the bus stopped rounds. Here each model is measured once into small cells (5 cm each way): one bit for each height that has a surface in it. Zombies still walk round the plain box */
import { THREE } from './core.js';
const C = 0.05, H = 0.05, CACHE = new WeakMap(), _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), _r = new THREE.Matrix4(), _v = new THREE.Vector3();
const isGlass = m => { const q = Array.isArray(m.material) ? m.material[0] : m.material; return q.transparent || q.opacity < 1 || /glass|window/i.test(m.name + q.name) };
/* w: the placed model, b: its box (world.js addBox), src: what it was cloned from (models of one kind share one shape) */
/* 0.27.0 what it is made of, for the sound of a round hitting it */
function madeOf(w) { let n = 0, metal = 0, wood = 0; w.traverse(m => { if (!m.isMesh || ++n > 24) return; for (const q of [].concat(m.material)) { const s = w.name + ' ' + m.name + ' ' + q.name; if (/wood|crate|pallet|plank|bench|table|door/i.test(s)) wood++; else if (/metal|steel|brushed|dumpster|barrel|drum|rack|shelf|fridge|oven|stove|car|truck|van|bus|police|bin|cabinet/i.test(s) && !/cardboard/i.test(s) || q.metalness > 0.5 && !q.metalnessMap) metal++ } }); return n > 24 ? null : wood > metal ? 'wood' : metal ? 'metal' : null }
export function shapeOf(w, b, src) { if (w && b) b.mat = madeOf(w);
  if (!w || !b) return b; w.updateMatrixWorld(true); _i.makeRotationY(Math.atan2(b.s, b.c)).setPosition(b.cx, w.position.y, b.cz).invert(); _r.multiplyMatrices(_i, w.matrixWorld);
  const key = Array.from(_r.elements, x => Math.round(x * 200)).join() + '|' + b.hx.toFixed(2) + '|' + b.hz.toFixed(2); let per = src && CACHE.get(src); if (src && !per) CACHE.set(src, per = {});
  b.vy = w.position.y; if (per && per[key]) { b.vox = per[key]; return b }
  const nx = Math.ceil(b.hx * 2 / C) + 2, nz = Math.ceil(b.hz * 2 / C) + 2, X0 = -nx * C / 2, Z0 = -nz * C / 2, S = new Int32Array(nx * nz * 2), G = new Int32Array(nx * nz * 2);
  const base = _i.clone();
  w.traverse(m => { if (!m.isMesh || !m.visible) return; const g = m.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count, D = isGlass(m) ? G : S, V = new Float32Array(P.count * 3); _m.multiplyMatrices(base, m.matrixWorld);
    for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(_m); V[i * 3] = _v.x; V[i * 3 + 1] = _v.y; V[i * 3 + 2] = _v.z }
    for (let t = 0; t + 2 < n; t += 3) { const a = (I ? I.getX(t) : t) * 3, e = (I ? I.getX(t + 1) : t + 1) * 3, f = (I ? I.getX(t + 2) : t + 2) * 3;
      if (Math.max(V[a], V[e], V[f]) < X0 || Math.min(V[a], V[e], V[f]) > -X0 || Math.max(V[a + 2], V[e + 2], V[f + 2]) < Z0 || Math.min(V[a + 2], V[e + 2], V[f + 2]) > -Z0) continue;   /* a whole station can be measured for one bench */
      const ux = V[e] - V[a], uy = V[e + 1] - V[a + 1], uz = V[e + 2] - V[a + 2], vx = V[f] - V[a], vy = V[f + 1] - V[a + 1], vz = V[f + 2] - V[a + 2];
      const nu = Math.min(600, Math.ceil(Math.hypot(ux, uy, uz) / 0.04) || 1), nv = Math.min(600, Math.ceil(Math.max(Math.hypot(vx, vy, vz), Math.hypot(vx - ux, vy - uy, vz - uz)) / 0.04) || 1);
      for (let p = 0; p <= nu; p++) { const s = p / nu, q1 = Math.ceil(nv * (1 - s)); for (let q = 0; q <= q1; q++) { const r = q1 ? q / q1 * (1 - s) : 0, y = V[a + 1] + uy * s + vy * r; if (y < 0 || y >= 3.2) continue;
        const ix = ((V[a] + ux * s + vx * r - X0) / C) | 0, iz = ((V[a + 2] + uz * s + vz * r - Z0) / C) | 0; if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue; const yy = (y / H) | 0; D[(iz * nx + ix) * 2 + (yy >> 5)] |= 1 << (yy & 31) } } } });
  b.vox = { nx, nz, X0, Z0, S, G }; if (per) per[key] = b.vox; return b }
/* how far a level ray runs before it leaves the box */
export function boxExit(b, x, z, ux, uz) { const ox = x - b.cx, oz = z - b.cz, lx = ox * b.c - oz * b.s, lz = ox * b.s + oz * b.c, dx = ux * b.c - uz * b.s, dz = ux * b.s + uz * b.c;
  return Math.min(Math.abs(dx) < 1e-6 ? 1e9 : ((dx > 0 ? b.hx : -b.hx) - lx) / dx, Math.abs(dz) < 1e-6 ? 1e9 : ((dz > 0 ? b.hz : -b.hz) - lz) / dz) }
/* along the ray from s0 to s1 (level metres), y0 at the eye and climbing ky a metre: where it meets the model, and where it first went through glass (Infinity if never) */
export const HITV = { s: Infinity, g: Infinity };
export function voxRay(b, x, z, ux, uz, s0, s1, y0, ky) { const { nx, nz, X0, Z0, S, G } = b.vox, ox = x - b.cx, oz = z - b.cz, lx = ox * b.c - oz * b.s, lz = ox * b.s + oz * b.c, dx = ux * b.c - uz * b.s, dz = ux * b.s + uz * b.c, by = b.vy || 0; HITV.s = HITV.g = Infinity;
  const st = 0.02 / Math.hypot(1, ky); for (let s = s0; s <= s1; s += st) { const y = y0 + ky * s - by; if (y < 0 || y >= 3.2) continue; const ix = ((lx + dx * s - X0) / C) | 0, iz = ((lz + dz * s - Z0) / C) | 0; if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue;
    const yy = (y / H) | 0, k = (iz * nx + ix) * 2 + (yy >> 5), bit = 1 << (yy & 31); if (S[k] & bit) { HITV.s = s; return HITV } if (HITV.g === Infinity && G[k] & bit) HITV.g = s } return HITV }
