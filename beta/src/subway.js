/* Level 3: The Subway Station (0.8.1).
   The station is built and checked in background Blender (tools/blender/subway_build.py): the shell, the props and the lamp and
   collision layout come out as assets/subway/station.glb and assets/subway/layout.json, so what was reviewed there is what plays here.
   Layout (x east, z south): the platform runs x -26..30 with the track pit to its north (z -4.5..1, a metre and a bit down) and a
   tunnel at each end; the ticket hall is south of the platform's east half (x 14..30, z 11.5..25) behind a turnstile line, with
   stairs up to the street west, east and south. A service passage leaves the platform's west end and turns a corner. */
import { THREE, S, opt, HOLD, glowTex } from './core.js';
import { mark } from './story.js'; import { shapeOf } from './shape.js'; import { W, addBox, levelBuild, regLevel, bake, grime, lintel } from './world.js';
import { steel, turnstile, poster } from './detail.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { unifyWorld } from './cast.js';
import { snd } from './audio.js';

let ROOT = null;

/* the train: three R142-type cars (Sketchfab, CC BY; prepared by tools/blender/r142_build.py) that roll in from the east tunnel,
   stop along the platform and open their doors */
/* 0.22.0 (Jacob: "they aren't filing out of the doors realistically"): it stood 1.4 m from the platform with its floor a step below, so they walked out on air. The track now runs beside the platform, and
   the car is 12% bigger: floor level with the platform, side 9 cm from the edge, and a doorway a body fits through */
const K = 1.12, TRACK = 1.15, UP = 0.1, TZ = -1.75 + TRACK, FAR = 170, RUN = 7.5;
export const TRAIN = { g: null, cars: 3, len: 18.6, gap: 0.25, leaf: 0.73, doors: [], x: FAR, stopX: 9, top: 2.8, side: TZ + 1.35 * K, t: 0, state: 'away', open: 0, pts: [], doorMeshes: [],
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
      if (this.open >= 1 && !this.pts.length) { this.state = 'open'; this.pts = this.doors.map(dx => [this.x + dx, 1.7]) } } }
    if (this.g) this.g.position.x = this.x },
  /* near: 0.21.0 only the doors within this many metres of x along the train, the ones you can see: from all twelve they ran in from both ends of the platform, out of the picture */
  /* places along the roof to come over: between the doors */
  roofPts(x, near) { return this.state === 'open' ? this.pts.filter(p => Math.abs(p[0] - x) < near).map(p => [p[0] + 2.2 * K, this.side, 'roof', this.top]) : [] },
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
        if (/^tile/.test(n)) { mt.roughnessMap = null; mt.roughness = 0.82; mt.metalness = 0; grime(mt, { key: 's_tile', dirt: 0.55 }) }  /* 0.23.0 your own torch came back off the glazed wall as a ball of light with no lamp */
        else if (/^pfloor|^cfloor/.test(n)) grime(mt, { key: 's_floor', dirt: 0.5, wet: true });
        else if (/^ceil|^tunnel/.test(n)) grime(mt, { key: 's_ceil', dirt: 0.65 });
        else if (/^gravel|^sleeper/.test(n)) grime(mt, { key: 's_track', dirt: 0.4 });
        if (/diffuser|signtxt|street/.test(n) && mt.emissive) m.userData.glow = true } });
    ROOT.add(gl.scene);
    dress(gl.scene);
    for (const b of lay.boxes) { if (b[1] === 14 && b[2] === 0.16 || b[0] === -27.4 || b[0] === -29 || b[0] === -23.5 || b[0] === -24.2) continue; const x = addBox(b[0], b[1], b[2], b[3], 0, b[4], null, !!b[5]); if (b[6]) x.ramp = b[6]; /* 0.24.1 the track pit: a kerb to walkers, but a round flies over it and down to the sleepers */ else if (b[4] < 0.2) { x.walk = true; x.pit = 1.3 } else if (Math.max(b[2], b[3]) < 1.6 && b[4] < 3) shapeOf(gl.scene, x) }
    for (const [x, y, z] of lay.lamps) W.lampHeads.push(x, y, z);
    { const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(W.lampHeads, 3));
      ROOT.add(new THREE.Points(hg, new THREE.PointsMaterial({ map: glowTex, color: 0xd8e6ff, size: 0.8, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))) }
    return ROOT;
  });
  unifyWorld(out); bake(out); mark(out, ['DOWN HERE'], -25.98, 2.1, 10.2, Math.PI / 2, 2.1, { arrow: 1, shaky: 0.4 }); out.visible = false; S.add(out);
  if (tr) buildTrain(tr, tj, out);
  /* underground: no sky, cold fluorescent pools that reach a little further than the diner's bulbs, and black tunnels */
  regLevel('subway', out, st, { hemi: 0.22, moon: 0.12, spec: 0.4, fog: 0x05070a, lamp: { I: 15, R: 9.5, col: [0.86, 0.94, 1.0], fill: 0.36 } });
  return out;
}

/* 0.21.0 the station's plain parts (Jacob: "plain? untextured?", "details? fill empty space? design pass?") */
function moveTris(o, test, fn) { const g = o.geometry; /* 0.22.0 packed corners can't leave the model's own bounds: two drums came out as a smear */ if (fn) for (const k of ['position', 'normal']) { const a = g.attributes[k]; if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) continue; const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i) } g.setAttribute(k, new THREE.BufferAttribute(f, 3)) }
  const p = g.attributes.position, n = g.attributes.normal, ix = g.index, inv = o.matrixWorld.clone().invert(), v = new THREE.Vector3(), q = new THREE.Vector3(), seen = new Set(), keep = [], hit = [], N = ix ? ix.count : p.count; let cut = 0;
  for (let t = 0; t < N; t += 3) { const I = [0, 1, 2].map(k => ix ? ix.getX(t + k) : t + k), c = new THREE.Vector3(); for (const i of I) c.add(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); c.divideScalar(3);
    if (!test(c)) { keep.push(...I); continue } if (!fn) { cut++; continue } keep.push(...I); hit.push(...I) }
  /* 0.22.0 choose every triangle first, then move: corners are shared, and moving as it went tore the drums in half */
  { for (const i of hit) { if (seen.has(i)) continue; seen.add(i); v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); q.fromBufferAttribute(n, i); fn(v, q); v.applyMatrix4(inv); p.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i, q.x, q.y, q.z) } }
  if (cut) g.setIndex(keep); p.needsUpdate = true }
function dress(scene) { scene.updateMatrixWorld(true); const mats = {};
  scene.traverse(m => { if (!m.isMesh) return; const n = m.material.name;
    /* the seven plain blocks go; new turnstiles stand in their places (below) */
    if (n === 'brushed') moveTris(m, c => c.x > 15.6 && c.z > 13.3 && c.z < 14.7 && (c.x < 26.85 ? c.y < 1.3 : c.x < 27.4 && c.y < 1.04 && Math.abs(c.x - 27) > 0.004));
    /* 0.26.0 the To Trains sign hung over the middle of your way, right behind the score: 5.8 m to the side */
    if (/^(plate|signtxt|steel)/.test(n)) moveTris(m, c => c.x > 20.8 && c.x < 23.2 && c.y > 2.7 && Math.abs(c.z - 11.8) < 0.06, v => { v.x -= 5.8 });
    /* the two road barriers in the passage stood across it and the horde ran over them: now each is pushed back along its wall and there is a way through */
    if (n === 'concrete_road_barrier') for (const [bx, bz, tz] of [[-27.4, 5.9, 5.42], [-29, 8.2, 8.6]]) moveTris(m, c => Math.abs(c.x - bx) < 0.75 && Math.abs(c.z - bz) < 1.3, (v, q) => { const x = v.x - bx, z = v.z - bz; v.x = bx + z; v.z = tz - x; const a = q.x; q.x = q.z; q.z = -a });
    /* 0.22.0 the drums by the tunnel stood where they now climb up from the track: against the wall */
    if (/barrel/i.test(n)) for (const [bx, bz, tx, tz] of [[-23.5, 2.6, -25.5, 3.75], [-24.2, 3.4, -25.5, 4.45]]) moveTris(m, c => Math.hypot(c.x - bx, c.z - bz) < 0.42, v => { v.x += tx - bx; v.z += tz - bz });
    if (!/gravel|tile|wall|tunnel/i.test(n)) moveTris(m, c => c.y > -1.29 && c.y < -0.9 && c.z > -3.25 && c.z < -0.25, v => { v.z += TRACK; v.y += UP });
    /* 0.27.0 (Jacob: "the stairs in the train station are broken and clipping"): a wall hung over each stairway at 2.6 m, so from where you stand everybody on the stairs was a pair of legs. Each opening now runs up to
       the ceiling, the slope over the stairs starts from there, and the EXIT signs hang just under it */
    for (const [ax, at, lo, hi] of [['x', 14, 17, 21], ['x', 30, 17, 21], ['z', 25, 19, 25]]) { const o = ax === 'x' ? 'z' : 'x', across = c => c[o] > lo - 0.01 && c[o] < hi + 0.01;
      /* 0.34.0 the side walls stop at the landing, so whoever comes down has walked in round the corner from the street */ if (/^tile/.test(n) && ax === 'x') moveTris(m, c => (Math.abs(c.z - lo) < 0.03 || Math.abs(c.z - hi) < 0.03) && (at === 14 ? c.x < 13.99 && c.x > 5.3 : c.x > 30.01 && c.x < 38.7), v => { v.x = at === 14 ? Math.max(v.x, 7) : Math.min(v.x, 37) });
      if (/^(tile|band)/.test(n)) moveTris(m, c => Math.abs(c[ax] - at) < 0.03 && across(c) && c.y > 2.55 && c.y < 3.41);
      if (/^ceil/.test(n)) moveTris(m, c => across(c) && (at === 14 ? c.x < 13.9 && c.x > 6 : c[ax] > at + 0.1 && c[ax] < at + 8) && c.y > 2.7, v => { if (Math.abs(v[ax] - at) < 0.03 && v.y < 2.7) v.y = 3.4 });
      if (/^(plate|signtxt|steel)/.test(n)) moveTris(m, c => Math.abs(c[ax] - at) < 0.12 && across(c) && c.y > 2.7 && c.y < 3.2, v => { v.y += 0.24 }) }
    mats[n] = m.material });
  addBox(-25.5, 3.75, 0.3, 0.3, 0, 0.88); addBox(-25.5, 4.45, 0.3, 0.3, 0, 0.88);
  if (mats.brushed) steel(mats.brushed, { key: 'st_brushed', seam: 0.75, low: 0.3 }); if (mats.railtop) steel(mats.railtop, { key: 'st_rail', low: 0.01 });
  if (mats.band) grime(mats.band, { key: 's_band', dirt: 0.5 }); if (mats.plate) steel(mats.plate, { key: 'st_plate', tint: 1.2, rough: 0.5, metal: 0.4 }); if (mats.yellow) grime(mats.yellow, { key: 's_yellow', dirt: 0.75 });
  if (mats.glass) { const g = mats.glass; g.transparent = true; g.opacity = 0.42; g.roughness = 0.06; g.metalness = 0.1; g.color.setHex(0x3c4c50); g.depthWrite = false }
  for (const [x, z, hx] of [[-27.4, 5.42, 1.1], [-29, 8.6, 1.1]]) addBox(x, z, hx, 0.35, 0, 0.85);
  const tm = steel(new THREE.MeshStandardMaterial({ vertexColors: true }), { key: 'st_turn', low: 0.28, rough: 0.3 }), g = turnstile(), row = new THREE.Group(); ROOT.add(row);
  for (const x of [16, 17.6, 19.2, 20.8, 23.4, 25, 26.6]) { const m = new THREE.Mesh(g, tm); m.position.set(x, 0, 14); m.castShadow = m.receiveShadow = true; row.add(m) }
  shapeOf(row, addBox(18.4, 14, 2.56, 0.18, 0, 1, null, true)); shapeOf(row, addBox(25, 14, 1.76, 0.18, 0, 1, null, true));  /* cabinets and arms: one line to get over */
  /* the wall over each way in */
  lintel('subway', 'x', 14, 17, 21, 3.4, 7); lintel('subway', 'x', 30, 17, 21, 3.4, 7); lintel('subway', 'z', 25, 19, 25, 3.4, 7);
  /* 0.34.0 the pavement either side of each landing: they come round the corner from here */
  for (const [xa, xb, back] of [[5.4, 7, 5.4], [37, 38.6, 38.6]]) for (const [za, zb] of [[15.2, 17], [21, 22.8]]) { const add = (w, h, mt, x, y, z, rx, ry) => { if (!mt) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.receiveShadow = true; ROOT.add(m) }, x = (xa + xb) / 2, z = (za + zb) / 2; add(xb - xa, zb - za, mats.pfloor, x, 4.4, z, -Math.PI / 2, 0); add(xb - xa, zb - za, mats.ceil, x, 7, z, Math.PI / 2, 0); add(zb - za, 2.6, mats.street, back, 5.7, z, 0, back < 14 ? Math.PI / 2 : -Math.PI / 2) }
  lintel('subway', 'x', -26, 5, 9, 2.55, 7); lintel('subway', 'x', -26, -4.5, 1, 3.2, 7);
  /* paper: framed maps and notices along the tiles, some torn loose */
  const fr = steel(new THREE.MeshStandardMaterial({ color: 0x8e9498 }), { key: 'st_frame', low: 0.01 }), E = Math.PI / 2, P = (...a) => poster(ROOT, ...a);
  for (const [i, x, z, r] of [[0, 14.02, 15.6, E], [1, 14.02, 22.4, E], [4, 14.02, 23.6, E], [0, 29.98, 22.4, -E], [2, 29.98, 23.8, -E], [7, 18, 24.98, Math.PI], [4, 16.4, 24.98, Math.PI], [2, 26.2, 24.98, Math.PI], [1, 27.6, 24.98, Math.PI]]) P(i, x, 1.62, z, r, 0.85, 1.12, fr);
  for (const [i, x] of [[0, 11.5], [2, 9.9], [6, 1.2], [1, -1.4], [4, -4.2], [0, -11.5], [2, -13.2], [6, -17.4], [4, -23]]) P(i, x, 1.62, 11.48, Math.PI, 0.85, 1.12, fr);
  for (const [i, x, z, r, t] of [[3, 14.02, 16.6, E, 0.08], [3, 29.98, 21.5, -E, -0.1], [3, 13.2, 11.48, Math.PI, 0.05], [4, -15.2, 11.48, Math.PI, -0.07]]) P(i, x, 1.5, z, r, 0.42, 0.56, null, t);
  /* litter: papers blown over the floor, a dropped bag or two */
  for (let k = 0; k < 46; k++) { const hall = k < 20, x = hall ? 14.8 + Math.random() * 14.4 : -25 + Math.random() * 52, z = hall ? 14.8 + Math.random() * 9.6 : 1.6 + Math.random() * 9.4, w = 0.14 + Math.random() * 0.2, m = poster(ROOT, [1, 3, 3, 4][k % 4], 0, 0, 0, 0, w, w * 1.35); m.position.set(x, 0.012 + k * 0.0004, z); m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.3, 'XYZ') } }

/* 0.22.0 the inner wall on the platform side sat outside its own windows, so every window was a blank cream panel. Without it you see in: lights, poles, seats, and whoever is walking to the doors */
function openSide(q) { const p = q.attributes.position, keep = []; for (let i = 0; i < p.count; i += 3) { if (Math.min(p.getZ(i), p.getZ(i + 1), p.getZ(i + 2)) > TZ + 1.15 * K) continue; keep.push(i, i + 1, i + 2) } const g = new THREE.BufferGeometry(); for (const k of Object.keys(q.attributes)) { const a = q.attributes[k], f = new Float32Array(keep.length * a.itemSize); keep.forEach((v, j) => { for (let s = 0; s < a.itemSize; s++) f[j * a.itemSize + s] = a.getComponent(v, s) }); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)) } return g }
/* the flag and car number were a smudge in the model's texture: a clean riveted plate with the number on it goes over them */
function numbers(g) { const n = TRAIN.cars, c = document.createElement('canvas'); c.width = 256; c.height = 340 * n; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < n; i++) { const y = 340 * i; x.fillStyle = '#aab0b3'; x.fillRect(0, y, 256, 340); x.fillStyle = '#7f1d1a'; x.fillRect(0, y + 236, 256, 30); x.fillStyle = '#24282a'; x.fillRect(0, y + 270, 256, 8); x.fillStyle = '#16181a'; x.font = '700 100px "Arial Narrow", Arial, sans-serif'; x.fillText(String(5170 + i * 2), 128, y + 124); x.strokeStyle = 'rgba(20,22,24,.75)'; x.lineWidth = 5; x.strokeRect(3, y + 3, 250, 334); x.fillStyle = 'rgba(30,34,36,.8)'; for (const a of [18, 238]) for (const b of [18, 322]) { x.beginPath(); x.arc(a, y + b, 5, 0, 7); x.fill() } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = steel(new THREE.MeshStandardMaterial({ map: t }), { key: 'tnum', keep: true, local: true, low: 0.01, rough: 0.32, metal: 0.6 }), L = [];
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const q = new THREE.PlaneGeometry(0.6 * K, 0.8 * K), u = q.attributes.uv; for (let k = 0; k < u.count; k++) u.setY(k, (u.getY(k) + n - 1 - i) / n); q.translate((i - (n - 1) / 2) * (TRAIN.len + TRAIN.gap) + s * 5.45 * K, 2.22 * K - 0.93, TRAIN.side + 0.016); L.push(q) }
  const o = new THREE.Mesh(mergeGeometries(L, false), m); o.userData.dyn = true; o.receiveShadow = true; g.add(o) }

/* 0.21.0 the train (Jacob: "clean up the doors and textures, sharpen them up, add shading and metal/glass"): ribbed stainless with panel joints, dark door glass that catches the platform lights, rubber edges on the doors.
   It was also drawn as 250 separate pieces; every fixed part is now one piece per material, and all the doors move as two */
function buildTrain(tr, tj, out) { const g = new THREE.Group(); g.name = 'train'; const car = tr.scene; car.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(car), c = bb.getCenter(new THREE.Vector3()); TRAIN.len = (bb.max.x - bb.min.x) * K; const y0 = -bb.min.y * K - 1.3 + 0.27 + UP;
  const M = {}, seen = new Set(); car.traverse(m => { if (!m.isMesh) return; for (const q of [].concat(m.material)) { if (seen.has(q)) continue; seen.add(q); M[q.name] = q; q.normalMap = null;
      if (q.name === 'Train') { q.color.setHex(0xc4cacd); steel(q, { key: 'train', local: true, seam: 2.35, ribs: [0.55, 1.0], base: -0.05, low: 0.45, rough: 0.28, metal: 0.8, keep: true }) }
      else if (q.name === 'Side_Doors') { q.color.setHex(0xd4d9db); steel(q, { key: 'doors', local: true, low: 0.3, rough: 0.24, metal: 0.8, keep: true }) }
      else if (q.name === 'poleM') steel(q, { key: 'pole', local: true, low: 0.01, rough: 0.16 })
      else if (/glass/i.test(q.name)) { q.color.setHex(0x10181c); q.map = q.roughnessMap = q.metalnessMap = null; q.transparent = true; q.opacity = 0.42; q.roughness = 0.05; q.metalness = 0.1; q.depthWrite = false; q.userData.wet = true }
      else { q.roughnessMap = q.metalnessMap = null; q.metalness = 0.1; q.roughness = q.name === 'seat' ? 0.4 : 0.75; if (q.name === 'ilight') { q.emissive = new THREE.Color(0xeaf4ff); q.emissiveIntensity = 1.3 } if (q.name === 'interior') { q.color.setHex(0x6e7678); q.emissive = new THREE.Color(0x9aa4a8); q.emissiveIntensity = 0.1 } } q.needsUpdate = true } });
  const by = new Map(), v = new THREE.Vector3();
  for (let i = 0; i < TRAIN.cars; i++) { const T = new THREE.Matrix4().makeTranslation(-c.x * K + (i - (TRAIN.cars - 1) / 2) * (TRAIN.len + TRAIN.gap), y0, TZ - c.z * K).multiply(new THREE.Matrix4().makeScale(K, K, K));
    car.traverse(m => { if (!m.isMesh) return; if (m.material.name === 'poleM' && new THREE.Box3().setFromObject(m).getCenter(v).z > c.z) return;  /* 0.27.0 a pole stood in the middle of every doorway on the platform side, and everybody walked through it */ let side = 0; for (let o = m; o; o = o.parent) { const d = /^door_\d+[pf]_([lr])/.exec(o.name); if (d) { side = d[1] === 'l' ? -1 : 1; break } }
      let q = m.geometry.clone(); for (const k of Object.keys(q.attributes)) if (!/^(position|normal|uv)$/.test(k)) q.deleteAttribute(k); if (!q.attributes.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); if (q.index) q = q.toNonIndexed(); q.applyMatrix4(m.matrixWorld).applyMatrix4(T); if (m.material.name === 'interior') q = openSide(q); const k = m.material.uuid + side; if (!by.has(k)) by.set(k, { m: m.material, side, L: [] }); by.get(k).L.push(q) }) }
  TRAIN.doorMeshes = []; for (const { m, side, L } of by.values()) { const q = mergeGeometries(L, false); if (!q) continue; const o = new THREE.Mesh(q, m); o.receiveShadow = true; o.castShadow = false; o.userData.dyn = true; if (m.transparent) o.renderOrder = 2; g.add(o); if (side) TRAIN.doorMeshes.push({ o, dir: side }) }
  TRAIN.doors = []; for (let i = 0; i < TRAIN.cars; i++) for (const dx of (tj.doors || [-6.6, -2.3, 2.1, 6.5])) TRAIN.doors.push((i - (TRAIN.cars - 1) / 2) * (TRAIN.len + TRAIN.gap) + dx * K);
  TRAIN.leaf = (tj.leaf || TRAIN.leaf) * K; numbers(g); TRAIN.g = g; out.add(g); TRAIN.reset() }
