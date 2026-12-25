/* The tools the indoor stages are built with (0.29.0, first written inside tunnel.js): props, walls with doorways, lamps that can be switched, side rooms.
   const K = setKit('hospital'); await K.load({ bed: 'hospital/bed' }); K.open() inside levelBuild, then K.put / K.wall / K.lamp ... */
import { THREE, opt, glowTex } from './core.js';
import { W, LF, LV, addBox, boxUV, lintel, bakeLamps } from './world.js';
import { shapeOf } from './shape.js';
const V3 = THREE.Vector3;
export function setKit(id) { const M = {}, K = { id, M, root: null, dyn: [], lamps: [],
  load: F => Promise.all(Object.entries(F).map(([k, f]) => opt('assets/' + f + '.glb').then(g => { M[k] = g }))),
  open() { K.root = new THREE.Group(); K.root.name = 'level-' + id; W.lampHeads = []; W.lampCol = []; W.fires = []; W.climb = []; return K.root },
  /* a model centred on x and z with its base on the ground; only: keep the parts whose material has this name */
  norm(k, only = null) { const g = M[k]; if (!g) return null; const o = g.scene.clone(true); if (only) { const X = []; o.traverse(m => { if (m.isMesh && !only.test(m.material.name)) X.push(m) }); for (const m of X) m.parent.remove(m) } o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new V3()); o.position.sub(new V3(c.x, b.min.y, c.z)); const w = new THREE.Group(); w.add(o); w.userData.size = b.getSize(new V3()); return w },
  /* len: longest side, h: height, w: width along its own x (metres); sx sy sz stretch; box false: no collision; to: another parent */
  put(k, x, z, ry = 0, o = {}) { const w = K.norm(k, o.only); if (!w) return null; const s = w.userData.size; w.scale.setScalar(o.len ? o.len / Math.max(s.x, s.z) : o.h ? o.h / s.y : 1); if (o.sx) w.scale.x *= o.sx; if (o.sy) w.scale.y *= o.sy; if (o.sz) w.scale.z *= o.sz;
    w.position.set(x, o.y || 0, z); w.rotation.set(o.rx || 0, ry, o.rz || 0); w.traverse(m => { if (m.isMesh) { m.castShadow = !!o.cast; m.receiveShadow = true; if (o.mat) m.material = o.mat } }); (o.to || K.root).add(w);
    if (o.box !== false && !o.to) { w.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(w); w.box = addBox((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, (b.max.x - b.min.x) / 2 + 0.02, (b.max.z - b.min.z) / 2 + 0.02, 0, b.max.y, null, !!o.climb); shapeOf(w, w.box, M[k].scene) } return w },
  mesh(g, mat, k = 0.5, to = K.root) { boxUV(g, k); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; to.add(m); return m },
  slab(x0, x1, y0, y1, z0, z1, mat, k = 0.5, to = K.root) { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return K.mesh(g, mat, k, to) },
  floor(x0, x1, z0, z1, mat, y = 0, k = 0.5) { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); return K.mesh(g, mat, k) },
  /* a wall along x (at z = c) or z (at x = c) from a to b. holes: [u0, u1, top] a doorway, [u0, u1, top, sill] a window they climb in by. low: another surface up to this height, [material, height] */
  wall(axis, c, a, b, h, holes, mat, { t = 0.3, low = null, box = true } = {}) { const seg = (u0, u1, y0, y1, m) => { if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return; if (axis === 'x') K.slab(u0, u1, y0, y1, c - t / 2, c + t / 2, m); else K.slab(c - t / 2, c + t / 2, y0, y1, u0, u1, m) };
    const part = (u0, u1, y0, y1) => { if (low && y0 < low[1]) { seg(u0, u1, y0, Math.min(y1, low[1]), low[0]); y0 = low[1] } seg(u0, u1, y0, y1, mat) };
    const bx = (u0, u1, hh, climb = false) => { if (!box || u1 - u0 < 0.02) return; const m = (u0 + u1) / 2, l = (u1 - u0) / 2, q = axis === 'x' ? addBox(m, c, l, t / 2 + 0.02, 0, hh, null, climb) : addBox(c, m, t / 2 + 0.02, l, 0, hh, null, climb); if (climb) q.thru = true };
    let u = a; for (const [u0, u1, top, sill] of holes.slice().sort((p, q) => p[0] - q[0])) { part(u, u0, 0, h); bx(u, u0, h); part(u0, u1, top, h); lintel(id, axis === 'x' ? 'z' : 'x', c, u0, u1, top, h); if (sill) { part(u0, u1, 0, sill); bx(u0, u1, sill, true) } u = u1 } part(u, b, 0, h); bx(u, b, h) },
  /* a dark room behind a doorway: three walls and a lid. open: the side left out ('n' 's' 'e' 'w') */
  room(x0, x1, z0, z1, open, mat, h = 2.9) { K.slab(x0, x1, h, h + 0.15, z0, z1, mat); K.floor(x0, x1, z0, z1, mat, 0.004); if (open !== 'n') K.wall('x', z0, x0, x1, h, [], mat); if (open !== 's') K.wall('x', z1, x0, x1, h, [], mat); if (open !== 'w') K.wall('z', x0, z0, z1, h, [], mat); if (open !== 'e') K.wall('z', x1, z0, z1, h, [], mat) },
  /* light on what is round it, a glow, and the glass of the model that carries it */
  lamp(x, y, z, col, k, { fl = false, size = 1.2, o = 0.7, m = null, re = null, on = true } = {}) { const i = W.lampHeads.length / 3; W.lampHeads.push(x, y, z); W.lampCol.push([...col, k]); const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(...col), transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); g.position.set(x, y, z); g.scale.setScalar(size); g.visible = on; K.dyn.push(g);
    const mats = []; if (m) m.traverse(q => { if (!q.isMesh || re && !re.test(q.material.name)) return; q.material = q.material.clone(); q.material.emissive = new THREE.Color(...col); q.material.userData.ek = 1.6; q.material.emissiveIntensity = on ? 1.6 : 0; mats.push(q.material) }); const L = { i, x, y, z, g, on, first: on, fl, o, mats }; K.lamps.push(L); return L },
  set(l, on) { if (!l || l.on === on) return; l.on = on; LF.on[l.i] = on; l.g.visible = on; for (const m of l.mats) m.emissiveIntensity = on ? m.userData.ek : 0; bakeLamps([l.x, l.z]) },
  /* after regLevel: lamps that start dark */
  settle() { for (const l of K.lamps) if (!l.first) LV.all[id].lfOn[l.i] = false },
  reset() { for (const l of K.lamps) K.set(l, l.first) },
  flicker(t) { for (const l of K.lamps) if (l.on && l.fl) l.g.material.opacity = l.o * (0.75 + 0.25 * Math.sin(t * 23 + l.i * 5) * Math.sin(t * 9.1 + l.i)) } }; return K }
