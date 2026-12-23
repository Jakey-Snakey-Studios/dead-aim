/* Level 3: The Subway Station (0.8.1).
   The station is built and checked in background Blender (tools/blender/subway_build.py): the shell, the props and the lamp and
   collision layout come out as assets/subway/station.glb and assets/subway/layout.json, so what was reviewed there is what plays here.
   Layout (x east, z south): the platform runs x -26..30 with the track pit to its north (z -4.5..1, a metre and a bit down) and a
   tunnel at each end; the ticket hall is south of the platform's east half (x 14..30, z 11.5..25) behind a turnstile line, with
   stairs up to the street west, east and south. A service passage leaves the platform's west end and turns a corner. */
import { THREE, S, opt, HOLD, glowTex } from './core.js';
import { W, addBox, levelBuild, regLevel, bake, grime, lintel } from './world.js';
import { steel, turnstile, poster } from './detail.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { unifyWorld } from './cast.js';
import { snd } from './audio.js';

let ROOT = null;

/* the train: three R142-type cars (Sketchfab, CC BY; prepared by tools/blender/r142_build.py) that roll in from the east tunnel,
   stop along the platform and open their doors */
const TZ = -1.75, FAR = 170, RUN = 7.5;
export const TRAIN = { g: null, cars: 3, len: 18.6, gap: 0.25, leaf: 0.73, doors: [], x: FAR, stopX: 6, t: 0, state: 'away', open: 0, pts: [], doorMeshes: [],
  hold: 0,
  reset() { this.hold = 0; this.state = 'away'; this.x = FAR; this.t = 0; this.open = 0; this.pts = []; if (this.g) { this.g.visible = false; this.g.position.x = FAR; this.slide(0) } },
  arrive() { if (!this.g || this.state !== 'away') return; this.state = 'in'; this.t = 0; this.g.visible = true; snd('train', { vol: 1, det: 0 }) },
  /* door leaves slide apart along the car (each leaf knows which way it opens) */
  slide(k) { for (const d of this.doorMeshes) d.o.position.x = d.dir * this.leaf * 0.95 * k },
  step(dt) {
    if (this.hold > 0 && (this.hold -= dt) <= 0) this.arrive();
    if (this.state === 'in') { this.t += dt; const u = Math.min(1, this.t / RUN), e = 1 - (1 - u) ** 3; this.x = this.stopX + (FAR - this.stopX) * (1 - e);
      if (u >= 1) { this.state = 'stop'; this.t = 0 } }
    else if (this.state === 'stop') { this.t += dt; if (this.t > 0.9) { this.open = Math.min(1, this.open + dt * 1.6); this.slide(this.open);
      if (this.open >= 1 && !this.pts.length) { this.state = 'open'; this.pts = this.doors.map(dx => [this.x + dx, 1.5]) } } }
    if (this.g) this.g.position.x = this.x },
  /* near: 0.21.0 only the doors within this many metres of x along the train, the ones you can see: from all twelve they ran in from both ends of the platform, out of the picture */
  doorPts(x = null, near = 99) { return this.state === 'open' ? x === null ? this.pts : this.pts.filter(p => Math.abs(p[0] - x) < near) : [] }
};

export async function buildSubway() {
  if (ROOT) return ROOT;
  const [gl, lay, tr, tj] = await Promise.all([opt('assets/subway/station.glb'), fetch('assets/subway/layout.json').then(r => r.json()),
    opt('assets/subway/train.glb').catch(() => null), fetch('assets/subway/train.json').then(r => r.json()).catch(() => ({}))]);
  if (HOLD.wait) await HOLD.wait();
  const { out, st } = levelBuild(() => {
    ROOT = new THREE.Group(); ROOT.name = 'level-subway';
    W.lampHeads = []; W.fires = []; W.climb = [];
    /* grime in world space over the tiles, floors and ceilings (wet floors by the track), so no two bays look alike */
    const seen = new Set();
    gl.scene.traverse(m => { if (!m.isMesh) return; m.receiveShadow = true; m.castShadow = false;
      for (const mt of [].concat(m.material)) { if (seen.has(mt)) continue; seen.add(mt); const n = mt.name || '';
        if (/^tile/.test(n)) grime(mt, { key: 's_tile', dirt: 0.55 });
        else if (/^pfloor|^cfloor/.test(n)) grime(mt, { key: 's_floor', dirt: 0.5, wet: true });
        else if (/^ceil|^tunnel/.test(n)) grime(mt, { key: 's_ceil', dirt: 0.65 });
        else if (/^gravel|^sleeper/.test(n)) grime(mt, { key: 's_track', dirt: 0.4 });
        if (/diffuser|signtxt|street/.test(n) && mt.emissive) m.userData.glow = true } });
    ROOT.add(gl.scene);
    dress(gl.scene);
    for (const b of lay.boxes) { if (b[1] === 14 && b[2] === 0.16 || b[0] === -27.4 || b[0] === -29) continue; const x = addBox(b[0], b[1], b[2], b[3], 0, b[4], null, !!b[5]); if (b[6]) x.ramp = b[6] }
    for (const [x, y, z] of lay.lamps) W.lampHeads.push(x, y, z);
    { const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(W.lampHeads, 3));
      ROOT.add(new THREE.Points(hg, new THREE.PointsMaterial({ map: glowTex, color: 0xd8e6ff, size: 0.8, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))) }
    return ROOT;
  });
  unifyWorld(out); bake(out); out.visible = false; S.add(out);
  if (tr) buildTrain(tr, tj, out);
  /* underground: no sky, cold fluorescent pools that reach a little further than the diner's bulbs, and black tunnels */
  regLevel('subway', out, st, { hemi: 0.22, moon: 0.12, fog: 0x05070a, lamp: { I: 15, R: 9.5, col: [0.86, 0.94, 1.0], fill: 0.36 } });
  return out;
}

/* 0.21.0 the station's plain parts (Jacob: "plain? untextured?", "details? fill empty space? design pass?") */
function moveTris(o, test, fn) { const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, ix = g.index, inv = o.matrixWorld.clone().invert(), v = new THREE.Vector3(), q = new THREE.Vector3(), seen = new Set(), keep = [], N = ix ? ix.count : p.count; let cut = 0;
  for (let t = 0; t < N; t += 3) { const I = [0, 1, 2].map(k => ix ? ix.getX(t + k) : t + k), c = new THREE.Vector3(); for (const i of I) c.add(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); c.divideScalar(3);
    if (!test(c)) { keep.push(...I); continue } if (!fn) { cut++; continue } keep.push(...I); for (const i of I) { if (seen.has(i)) continue; seen.add(i); v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); q.fromBufferAttribute(n, i); fn(v, q); v.applyMatrix4(inv); p.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i, q.x, q.y, q.z) } }
  if (cut) g.setIndex(keep); p.needsUpdate = true }
function dress(scene) { scene.updateMatrixWorld(true); const mats = {};
  scene.traverse(m => { if (!m.isMesh) return; const n = m.material.name;
    /* the seven plain blocks go; new turnstiles stand in their places (below) */
    if (n === 'brushed') moveTris(m, c => c.x > 15.6 && c.z > 13.3 && c.z < 14.7 && (c.x < 26.85 ? c.y < 1.3 : c.x < 27.4 && c.y < 1.04 && Math.abs(c.x - 27) > 0.004));
    /* the two road barriers in the passage stood across it and the horde ran over them: now each is pushed back along its wall and there is a way through */
    if (n === 'concrete_road_barrier') for (const [bx, bz, tz] of [[-27.4, 5.9, 5.42], [-29, 8.2, 8.6]]) moveTris(m, c => Math.abs(c.x - bx) < 0.75 && Math.abs(c.z - bz) < 1.3, (v, q) => { const x = v.x - bx, z = v.z - bz; v.x = bx + z; v.z = tz - x; const a = q.x; q.x = q.z; q.z = -a });
    mats[n] = m.material });
  if (mats.brushed) steel(mats.brushed, { key: 'st_brushed', seam: 0.75, low: 0.3 }); if (mats.railtop) steel(mats.railtop, { key: 'st_rail', low: 0.01 });
  if (mats.band) grime(mats.band, { key: 's_band', dirt: 0.5 }); if (mats.plate) steel(mats.plate, { key: 'st_plate', tint: 1.2, rough: 0.5, metal: 0.4 }); if (mats.yellow) grime(mats.yellow, { key: 's_yellow', dirt: 0.75 });
  if (mats.glass) { const g = mats.glass; g.transparent = true; g.opacity = 0.42; g.roughness = 0.06; g.metalness = 0.1; g.color.setHex(0x3c4c50); g.depthWrite = false }
  for (const [x, z, hx] of [[-27.4, 5.42, 1.1], [-29, 8.6, 1.1]]) addBox(x, z, hx, 0.35, 0, 0.85);
  const tm = steel(new THREE.MeshStandardMaterial({ vertexColors: true }), { key: 'st_turn', low: 0.28, rough: 0.3 }), g = turnstile();
  for (const x of [16, 17.6, 19.2, 20.8, 23.4, 25, 26.6]) { const m = new THREE.Mesh(g, tm); m.position.set(x, 0, 14); m.castShadow = m.receiveShadow = true; ROOT.add(m) }
  addBox(18.4, 14, 2.56, 0.18, 0, 1, null, true); addBox(25, 14, 1.76, 0.18, 0, 1, null, true);  /* cabinets and arms: one line to get over */
  /* the wall over each way in */
  lintel('subway', 'x', 14, 17, 21, 2.55, 7); lintel('subway', 'x', 30, 17, 21, 2.55, 7); lintel('subway', 'z', 25, 19, 25, 2.55, 7); lintel('subway', 'x', -26, 5, 9, 2.55, 7); lintel('subway', 'x', -26, -4.5, 1, 3.2, 7);
  /* paper: framed maps and notices along the tiles, some torn loose */
  const fr = steel(new THREE.MeshStandardMaterial({ color: 0x8e9498 }), { key: 'st_frame', low: 0.01 }), E = Math.PI / 2, P = (...a) => poster(ROOT, ...a);
  for (const [i, x, z, r] of [[0, 14.02, 15.6, E], [1, 14.02, 22.4, E], [4, 14.02, 23.6, E], [0, 29.98, 22.4, -E], [2, 29.98, 23.8, -E], [7, 18, 24.98, Math.PI], [4, 16.4, 24.98, Math.PI], [2, 26.2, 24.98, Math.PI], [1, 27.6, 24.98, Math.PI]]) P(i, x, 1.62, z, r, 0.85, 1.12, fr);
  for (const [i, x] of [[0, 11.5], [2, 9.9], [6, 1.2], [1, -1.4], [4, -4.2], [0, -11.5], [2, -13.2], [6, -17.4], [4, -23]]) P(i, x, 1.62, 11.48, Math.PI, 0.85, 1.12, fr);
  for (const [i, x, z, r, t] of [[3, 14.02, 16.6, E, 0.08], [3, 29.98, 21.5, -E, -0.1], [3, 13.2, 11.48, Math.PI, 0.05], [4, -15.2, 11.48, Math.PI, -0.07]]) P(i, x, 1.5, z, r, 0.42, 0.56, null, t);
  /* litter: papers blown over the floor, a dropped bag or two */
  for (let k = 0; k < 46; k++) { const hall = k < 20, x = hall ? 14.8 + Math.random() * 14.4 : -25 + Math.random() * 52, z = hall ? 14.8 + Math.random() * 9.6 : 1.6 + Math.random() * 9.4, w = 0.14 + Math.random() * 0.2, m = poster(ROOT, [1, 3, 3, 4][k % 4], 0, 0, 0, 0, w, w * 1.35); m.position.set(x, 0.012 + k * 0.0004, z); m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.3, 'XYZ') } }

/* 0.21.0 the train (Jacob: "clean up the doors and textures, sharpen them up, add shading and metal/glass"): ribbed stainless with panel joints, dark door glass that catches the platform lights, rubber edges on the doors.
   It was also drawn as 250 separate pieces; every fixed part is now one piece per material, and all the doors move as two */
function buildTrain(tr, tj, out) { const g = new THREE.Group(); g.name = 'train'; const car = tr.scene; car.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(car), c = bb.getCenter(new THREE.Vector3()); TRAIN.len = bb.max.x - bb.min.x; const y0 = -bb.min.y - 1.3 + 0.27;
  const M = {}, seen = new Set(); car.traverse(m => { if (!m.isMesh) return; for (const q of [].concat(m.material)) { if (seen.has(q)) continue; seen.add(q); M[q.name] = q; q.normalMap = null;
      if (q.name === 'Train') { q.color.setHex(0xc4cacd); steel(q, { key: 'train', local: true, seam: 2.35, ribs: [0.55, 1.0], base: -0.05, low: 0.45, rough: 0.28, metal: 0.8, keep: true }) }
      else if (q.name === 'Side_Doors') { q.color.setHex(0xd4d9db); steel(q, { key: 'doors', local: true, low: 0.3, rough: 0.24, metal: 0.8, keep: true }) }
      else if (q.name === 'poleM') steel(q, { key: 'pole', local: true, low: 0.01, rough: 0.16 })
      else if (/glass/i.test(q.name)) { q.color.setHex(0x10181c); q.map = q.roughnessMap = q.metalnessMap = null; q.transparent = true; q.opacity = 0.58; q.roughness = 0.05; q.metalness = 0.1; q.depthWrite = false; q.userData.wet = true }
      else { q.roughnessMap = q.metalnessMap = null; q.metalness = 0.1; q.roughness = q.name === 'seat' ? 0.4 : 0.75; if (q.name === 'ilight') { q.emissive = new THREE.Color(0xeaf4ff); q.emissiveIntensity = 1.3 } if (q.name === 'interior') { q.emissive = new THREE.Color(0x9aa4a8); q.emissiveIntensity = 0.16 } } q.needsUpdate = true } });
  const by = new Map(), v = new THREE.Vector3();
  for (let i = 0; i < TRAIN.cars; i++) { const T = new THREE.Matrix4().makeTranslation(-c.x + (i - (TRAIN.cars - 1) / 2) * (TRAIN.len + TRAIN.gap), y0, TZ - c.z);
    car.traverse(m => { if (!m.isMesh) return; let side = 0; for (let o = m; o; o = o.parent) { const d = /^door_\d+[pf]_([lr])/.exec(o.name); if (d) { side = d[1] === 'l' ? -1 : 1; break } }
      let q = m.geometry.clone(); for (const k of Object.keys(q.attributes)) if (!/^(position|normal|uv)$/.test(k)) q.deleteAttribute(k); if (!q.attributes.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); if (q.index) q = q.toNonIndexed(); q.applyMatrix4(m.matrixWorld).applyMatrix4(T); const k = m.material.uuid + side; if (!by.has(k)) by.set(k, { m: m.material, side, L: [] }); by.get(k).L.push(q) }) }
  TRAIN.doorMeshes = []; for (const { m, side, L } of by.values()) { const q = mergeGeometries(L, false); if (!q) continue; const o = new THREE.Mesh(q, m); o.receiveShadow = true; o.castShadow = false; o.userData.dyn = true; if (m.transparent) o.renderOrder = 2; g.add(o); if (side) TRAIN.doorMeshes.push({ o, dir: side }) }
  TRAIN.doors = []; for (let i = 0; i < TRAIN.cars; i++) for (const dx of (tj.doors || [-6.6, -2.3, 2.1, 6.5])) TRAIN.doors.push((i - (TRAIN.cars - 1) / 2) * (TRAIN.len + TRAIN.gap) + dx);
  if (tj.leaf) TRAIN.leaf = tj.leaf; TRAIN.g = g; out.add(g); TRAIN.reset() }
