/* Level 3: The Subway Station (0.8.1).
   The station is built and checked in background Blender (tools/blender/subway_build.py): the shell, the props and the lamp and
   collision layout come out as assets/subway/station.glb and assets/subway/layout.json, so what was reviewed there is what plays here.
   Layout (x east, z south): the platform runs x -26..30 with the track pit to its north (z -4.5..1, a metre and a bit down) and a
   tunnel at each end; the ticket hall is south of the platform's east half (x 14..30, z 11.5..25) behind a turnstile line, with
   stairs up to the street west, east and south. A service passage leaves the platform's west end and turns a corner. */
import { THREE, S, opt, HOLD, glowTex } from './core.js';
import { W, addBox, levelBuild, regLevel, bake, grime } from './world.js';
import { unifyWorld } from './cast.js';
import { snd } from './audio.js';

let ROOT = null;

/* the train: three R142-type cars (Sketchfab, CC BY; prepared by tools/blender/r142_build.py) that roll in from the east tunnel,
   stop along the platform and open their doors */
const TZ = -1.75, FAR = 170, RUN = 7.5;
export const TRAIN = { g: null, cars: 3, len: 18.6, gap: 0.25, leaf: 0.73, doors: [], x: FAR, stopX: 6, t: 0, state: 'away', open: 0, pts: [], doorMeshes: [],
  reset() { this.state = 'away'; this.x = FAR; this.t = 0; this.open = 0; this.pts = []; if (this.g) { this.g.visible = false; this.g.position.x = FAR; this.slide(0) } },
  arrive() { if (!this.g || this.state !== 'away') return; this.state = 'in'; this.t = 0; this.g.visible = true; snd('train', { vol: 1, det: 0 }) },
  /* door leaves slide apart along the car (each leaf knows which way it opens) */
  slide(k) { for (const d of this.doorMeshes) d.o.position.x = d.x0 + d.dir * this.leaf * 0.95 * k },
  step(dt) {
    if (this.state === 'in') { this.t += dt; const u = Math.min(1, this.t / RUN), e = 1 - (1 - u) ** 3; this.x = this.stopX + (FAR - this.stopX) * (1 - e);
      if (u >= 1) { this.state = 'stop'; this.t = 0 } }
    else if (this.state === 'stop') { this.t += dt; if (this.t > 0.9) { this.open = Math.min(1, this.open + dt * 1.6); this.slide(this.open);
      if (this.open >= 1 && !this.pts.length) { this.state = 'open'; this.pts = this.doors.map(dx => [this.x + dx, 1.5]) } } }
    if (this.g) this.g.position.x = this.x },
  doorPts() { return this.state === 'open' ? this.pts : [] }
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
    for (const b of lay.boxes) { const x = addBox(b[0], b[1], b[2], b[3], 0, b[4], null, !!b[5]); if (b[6]) x.ramp = b[6] }
    for (const [x, y, z] of lay.lamps) W.lampHeads.push(x, y, z);
    { const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(W.lampHeads, 3));
      ROOT.add(new THREE.Points(hg, new THREE.PointsMaterial({ map: glowTex, color: 0xd8e6ff, size: 0.8, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))) }
    return ROOT;
  });
  unifyWorld(out); bake(out); out.visible = false; S.add(out);
  if (tr) {   /* the train moves, so it stays out of the bake */
    const g = new THREE.Group(); g.name = 'train'; const car = tr.scene; car.updateMatrixWorld(true);
    /* stainless with no reflection map renders near black: keep it a satin grey the lamp field can light, as unifyWorld does for the station */
    const seenM = new Set(); car.traverse(m => { if (!m.isMesh) return; for (const mt of [].concat(m.material)) { if (seenM.has(mt)) continue; seenM.add(mt);
      if (mt.metalness > 0.25) mt.metalness = 0.25; if (mt.roughness < 0.4) mt.roughness = 0.4; mt.normalMap = null;
      /* the model's window glass is a light grey sheet: tint it dark and let the lit interior show through */
      if (/glass/i.test(mt.name)) { mt.color.multiplyScalar(0.35); mt.transparent = true; mt.opacity = 0.62; mt.depthWrite = false }
      mt.needsUpdate = true } });
    const bb = new THREE.Box3().setFromObject(car), c = bb.getCenter(new THREE.Vector3()); TRAIN.len = bb.max.x - bb.min.x;
    for (let i = 0; i < TRAIN.cars; i++) { const k = car.clone(true); k.position.set(-c.x + (i - (TRAIN.cars - 1) / 2) * (TRAIN.len + TRAIN.gap), -bb.min.y - 1.3 + 0.27, TZ - c.z); g.add(k);
      k.traverse(m => { const dm = /^door_\d+[pf]_([lr])/.exec(m.name); if (dm && !/^door_\d+[pf]_[lr]/.test(m.parent?.name || '')) TRAIN.doorMeshes.push({ o: m, x0: m.position.x, dir: dm[1] === 'l' ? -1 : 1 });
        if (m.isMesh) { m.userData.dyn = true; m.frustumCulled = true } }) }
    TRAIN.doors = []; for (let i = 0; i < TRAIN.cars; i++) for (const dx of (tj.doors || [-6.6, -2.3, 2.1, 6.5]))
      TRAIN.doors.push((i - (TRAIN.cars - 1) / 2) * (TRAIN.len + TRAIN.gap) + dx);
    if (tj.leaf) TRAIN.leaf = tj.leaf; TRAIN.g = g; out.add(g); TRAIN.reset() }
  /* underground: no sky, cold fluorescent pools that reach a little further than the diner's bulbs, and black tunnels */
  regLevel('subway', out, st, { hemi: 0.22, moon: 0.12, fog: 0x05070a, lamp: { I: 14, R: 9.5, col: [0.86, 0.94, 1.0] } });
  return out;
}
