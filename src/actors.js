// The player (Brannigan, the leather-jacket brawler from Knuckle Row, on his Mixamo rig with a rifle on the hand bone) and the invaders.
// Every enemy has a readable tell before it hurts you: rings, laser lines, glows.
import { FLOOR, THREE, S, cam, TOUCH, PHONE, rnd, clamp, angDiff, CLOCK, CAM, shake, hitStop, kick, shotCam, later, load, opt, _v, glowTex } from './core.js';
import { TPL, template, rig, play, clipLen, bone, strideTs, PEOPLE, TALL } from './cast.js';
import { W, LV, collide, rayCover, los, flowDir, clearWalk, blocked, hurtProp } from './world.js';
import { FX, muzzle, tracer, sparks, hitFX, dust, gibs, brass, explosion, ring, laser, flash } from './fx.js';
import { snd, gunshot, heavyShot, impact } from './audio.js';
import { hordeBody, nearReady } from './horde.js';
import { wound, cutTop, cutPart, burst, chunks, cleanRig, holdGore } from './gore.js';
// what a bullet hits decides its sound (0.17.0)
const surf = o => !o ? 'stone' : W.cars.includes(o) ? 'car' : o.type === 'window' ? 'glass' : (W.lampP.includes(o) || W.hydP.includes(o)) ? 'metal' : 'stone';

// ---------- load the cast ----------
// 0.25.0: one faint neutral moonlight rim for everyone again. 0.22.0's per-side colours flooded whole bodies from the top-down camera
// (zombies read red, the hero white, aliens green); the characters' own textures now tell them apart
const RIM = { hero: [0.34, 0.36, 0.4], zed: [0.2, 0.22, 0.26], alien: [0.2, 0.22, 0.26], boss: [0.2, 0.22, 0.26] };
// 0.25.0: zombies only for now. The alien trooper held its rifle wrong and T-posed when it died, so aliens are not loaded or spawned;
// any alien slot in a wave becomes a zombie (ZONLY maps it). The Marauder boss is a mutant and stays.
export const ZONLY = { trooper: 'walker', stalker: 'runner', drone: 'runner' };
export async function loadCast() {
  await Promise.all([
    template('hero', 'assets/hero/' + (TOUCH ? 'm/' : '') + 'brannigan.glb', 1.8, { rim: RIM.hero, boost: 0.95 }), // 0.19.0: Brannigan, Pro Rifle Pack baked on his own Mixamo rig
    template('worker', 'assets/lo/c_zombie_worker.glb', 1.78, { rim: RIM.zed, hi: 'assets/hi/z_worker.glb' }),
    template('officer', 'assets/lo/c_zombie_officer.glb', 1.8, { rim: RIM.zed, hi: 'assets/hi/z_officer.glb' }),
    template('runner', 'assets/lo/c_zombie_runner.glb', 1.72, { rim: RIM.zed, hi: 'assets/hi/z_runner.glb' }),
    template('cop', 'assets/lo/c_mixamo_copzombie.glb', 1.78, { rim: RIM.zed, hi: 'assets/hi/z_cop.glb' }),
    ...PEOPLE.map(k => template(k, 'assets/lo/r_' + k + '.glb', TALL[k], { rim: RIM.zed, hi: 'assets/hi/r_' + k + '.glb' })),
    // 0.17.0: the stalker is cut (one prowl clip, legs sank 0.4 m into the street, no hit or death clip); runners take its slots
    template('boss', 'assets/lo/c_mixamo_marauder.glb', 3.3, { rim: RIM.boss, boost: 1.0 }),
    /* 0.28.0 the Motorman (the flooded tunnel's boss): the dead transit officer, half as big again as you */
    template('motor', 'assets/lo/c_zombie_officer.glb', 2.9, { rim: RIM.boss, hi: 'assets/hi/z_officer.glb' }).then(t => { const C = t && t.clips; if (C) { C.throw = C.throw || C.attack; C.roar = C.roar || C.attack; t.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) uniform(m, [21, 22, 25], [50, 28, 13], 0.4) }) } }),
    /* 0.29.0 the Surgeon (the hospital's boss), in washed-out theatre greens */
    template('surgeon', 'assets/lo/c_zombie_officer.glb', 2.9, { rim: RIM.boss, hi: 'assets/hi/z_officer.glb' }).then(t => { if (!t) return; const C = t.clips; C.throw = C.throw || C.attack; C.roar = C.roar || C.attack; t.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) uniform(m, [27, 43, 40], [33, 12, 10], 1) }) }),
    /* 0.30.0 the Leading Man (the theatre's boss), in a black suit */
    template('lead', 'assets/lo/c_zombie_officer.glb', 3.0, { rim: RIM.boss, hi: 'assets/hi/z_officer.glb' }).then(t => { if (!t) return; const C = t.clips; C.throw = C.throw || C.attack; C.roar = C.roar || C.attack; t.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) m.color.multiply(new THREE.Color(0.62, 0.5, 0.5)) }) }),
    load('assets/v2/rifle.glb').then(g => { RIFLE = g.scene }),
    // 0.20.0: Brannigan's heavy weapons (Quaternius, CC0): barrel on +X, origin at the grip, muzzle points in guns.json
    fetch('assets/guns/guns.json').then(r => r.json()).then(j => Object.assign(GJ, j)).catch(() => {}),
    ...Object.keys(WPN).map(k => opt('assets/guns/gun_' + k + '.glb').then(g => { if (g) { GUNS[k] = g.scene; PKG[k] = fit(g.scene.clone(true), 1.6) } })),
    // 0.18.0: real-world pickups from Poly Haven (CC0): a steel ammo can, a first-aid case, a wooden military supply crate
    ...[['mag', 'ph/ammo_box', 0.75], ['health', 'ph/medical_box', 0.8], ['frag', 'x/grenade', 0.5], ['crate', 'ph/wooden_military_crate', 1.6]].map(([k, n, sz]) => opt('assets/' + n + '.glb').then(g => { if (g) PK[k] = fit(g.scene, sz) }))]);  /* 0.15.1 the Major Invasion jet and drop ship (never seen here) are no longer downloaded */
}
let RIFLE = null; const PK = {}, GUNS = {}, PKG = {}, GJ = {};
function fit(o, sz, keepY = false) { o.traverse(m => { if (m.isMesh) { m.castShadow = true } }); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), k = sz / Math.max(...b.getSize(new THREE.Vector3()).toArray());
  o.position.set(-c.x * k, keepY ? -c.y * k : -b.min.y * k, -c.z * k); o.scale.setScalar(k); const w = new THREE.Group(); w.add(o); return w }

// The rifle on the hand bone, fitted to the Pro Rifle Pack's aim pose (0.16.0). The barrel runs from the right hand
// through the left hand, so both hands sit on the gun in every clip of the pack (they were authored holding a rifle).
// 0.13.0-0.15.0 oriented it to the body's forward in Meshy's "Run and Shoot" pose, which left it hanging vertically.
const GUNFIT = { len: 0.86, grip: 0.3 };
function attachGun(c, model = RIFLE) {
  const hand = bone(c, /RightHand$/), lh = bone(c, /LeftHand$/); if (!hand || !lh || !model) return null;
  // 1. normalise the model: long axis on +X, barrel toward +X, length GUNFIT.len, grip at the origin
  const gun = model.clone(true); gun.traverse(o => { if (o.isMesh) o.castShadow = true });
  const a = new THREE.Group(); a.add(gun); a.updateMatrixWorld(true);
  let b = new THREE.Box3().setFromObject(gun), sz = b.getSize(new THREE.Vector3());
  if (sz.y >= sz.x && sz.y >= sz.z) a.rotation.z = -Math.PI / 2; else if (sz.z >= sz.x) a.rotation.y = Math.PI / 2;
  const g2 = new THREE.Group(); g2.add(a); g2.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(a); sz = b.getSize(new THREE.Vector3());
  const k = GUNFIT.len / sz.x; a.scale.multiplyScalar(k); g2.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(a);
  const span = [[1e9, -1e9], [1e9, -1e9]], v = new THREE.Vector3(), L = b.max.x - b.min.x;
  a.traverse(o => { if (!o.isMesh) return; const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i += 3) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); const e = v.x < b.min.x + L * 0.2 ? 0 : v.x > b.max.x - L * 0.2 ? 1 : -1; if (e < 0) continue; span[e][0] = Math.min(span[e][0], v.y); span[e][1] = Math.max(span[e][1], v.y) } });
  if (span[0][1] - span[0][0] < span[1][1] - span[1][0]) { a.rotation.y += Math.PI; g2.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(a) }
  const cc = b.getCenter(new THREE.Vector3()); a.position.sub(new THREE.Vector3(b.min.x + GUNFIT.grip * GUNFIT.len, cc.y, cc.z));
  // 0.17.0: alien troopers carry it too, fitted the same way in their two-handed shooting pose
  const aimClip = c.acts['R Idle Aiming'] ? 'R Idle Aiming' : 'shoot'; if (!c.acts[aimClip]) return null;
  if (aimClip !== 'R Idle Aiming') gun.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.55) } });
  // 2. pose the rig in the rifle aim, barrel along right hand -> left hand, level side to side
  const act = c.acts[aimClip]; act.reset().play(); c.mx.update(0); c.mx.setTime(0.3); c.root.rotation.set(0, 0, 0); c.root.updateMatrixWorld(true);
  const rp = hand.getWorldPosition(new THREE.Vector3()), lp = lh.getWorldPosition(new THREE.Vector3());
  const X = lp.clone().sub(rp).normalize(), Z = new THREE.Vector3().crossVectors(X, _Y).normalize(), Y = new THREE.Vector3().crossVectors(Z, X);
  const want = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  const holder = new THREE.Group(), ws = new THREE.Vector3(); hand.getWorldScale(ws); holder.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z); hand.add(holder);
  const pivot = new THREE.Group(); pivot.add(g2); holder.add(pivot); holder.updateMatrixWorld(true);
  const hq = holder.getWorldQuaternion(new THREE.Quaternion()); pivot.quaternion.copy(hq.invert().multiply(want));
  const palm = rp.clone().addScaledVector(X, 0.06).addScaledVector(Y, -0.045); pivot.position.copy(holder.worldToLocal(palm));
  const tip = new THREE.Object3D(); tip.position.set(GUNFIT.len * (1 - GUNFIT.grip), 0.03, 0); g2.add(tip);
  act.stop(); c.gun = pivot; c.tip = tip; c.gunQ = pivot.quaternion.clone(); return { pivot, tip, q: c.gunQ };
}
// ---------- weapons (0.20.0): the rifle is always there; a pickup swaps in a heavy weapon until its ammo runs out ----------
// 0.27.0 (Jacob: "make other guns upgraded heavier caliber weapons, auto shotguns"): every pickup outguns the rifle (38 a round, walker 70 hp).
// Auto shotgun: full auto, 9 pellets of 24. .50 cal: 85 a round (one walker per hit), punches through 2 more bodies.
// Minigun (replaced the RPG, Jacob: "the rocket launcher wasn't very good"): 0.4 s spin-up, then 25 rounds a second that punch through one body.
export const WPN = {
  shotgun: { name: 'Auto Shotgun', ammo: 48, cd: 0.17, kick: 0.3, shake: 0.12, fit: 0.98, fore: 0.3, pellets: 9, dmg: 24, spread: 0.13 },
  hmg: { name: '.50 Cal', ammo: 150, cd: 0.075, kick: 0.2, shake: 0.05, fit: 1.2, slow: 0.85, fore: 0.32, dmg: 85, pierce: 2 },
  mini: { name: 'Minigun', ammo: 400, cd: 0.04, kick: 0.09, shake: 0.03, fit: 1.25, slow: 0.7, fore: 0.32, dmg: 55, pierce: 1, spin: 0.4 } };
const ROCKET = { r: 5.6, dmg: 320 };  // kept for the rocket code path (no weapon fires it since 0.27.0)  // the RPG rides up on the shoulder
export function setWeapon(w) { const c = P.c; if (!c || !c.guns || !c.guns[w]) w = 'rifle'; P.wpn = w; if (!c || !c.guns) return;
  for (const [k, g] of Object.entries(c.guns)) g.g.visible = k === w; const g = c.guns[w]; c.tip = g.tip; if (c.hold) { c.hold.fore = g.fore; c.hold.lift = g.lift } }
// ---------- the hold (0.21.0): the gun rides the upper chest, stock in the right shoulder pocket; both arms are solved
// onto it every frame (two-bone IK), so every clip and every gun gets hands on the grip and the handguard.
// The retargeted Pro Rifle Pack put the rifle at mouth height on Brannigan (taller, longer neck than the source soldier).
const HOLD = { drop: 0.1, out: 0.05, neck: 0.12, head: 0.2 };
function rifleGroup() { const gun = RIFLE.clone(true); gun.traverse(o => { if (o.isMesh) o.castShadow = true });
  const a = new THREE.Group(); a.add(gun); a.updateMatrixWorld(true);
  let b = new THREE.Box3().setFromObject(gun), sz = b.getSize(new THREE.Vector3());
  if (sz.y >= sz.x && sz.y >= sz.z) a.rotation.z = -Math.PI / 2; else if (sz.z >= sz.x) a.rotation.y = Math.PI / 2;
  const g2 = new THREE.Group(); g2.add(a); g2.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(a); sz = b.getSize(new THREE.Vector3());
  a.scale.multiplyScalar(GUNFIT.len / sz.x); g2.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(a);
  const span = [[1e9, -1e9], [1e9, -1e9]], v = new THREE.Vector3(), L = b.max.x - b.min.x;
  a.traverse(o => { if (!o.isMesh) return; const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i += 3) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); const e = v.x < b.min.x + L * 0.2 ? 0 : v.x > b.max.x - L * 0.2 ? 1 : -1; if (e < 0) continue; span[e][0] = Math.min(span[e][0], v.y); span[e][1] = Math.max(span[e][1], v.y) } });
  if (span[0][1] - span[0][0] < span[1][1] - span[1][0]) { a.rotation.y += Math.PI; g2.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(a) }
  const cc = b.getCenter(new THREE.Vector3()); a.position.sub(new THREE.Vector3(b.min.x + GUNFIT.grip * GUNFIT.len, cc.y, cc.z));
  const tip = new THREE.Object3D(); tip.position.set(GUNFIT.len * (1 - GUNFIT.grip), 0.03, 0); g2.add(tip); return { g: g2, tip, fore: null } }
function prefitGroup(k) { const j = GJ[k], sc = j.real ? 1 : WPN[k].fit / j.len, g2 = new THREE.Group(), gun = GUNS[k].clone(true); gun.traverse(o => { if (o.isMesh) o.castShadow = true }); gun.scale.setScalar(sc); g2.add(gun);
  const tip = new THREE.Object3D(); tip.position.set(j.muzzle[0] * sc, j.muzzle[2] * sc, 0); g2.add(tip);   // Blender z (up) is glTF y
  if (WPN[k].lift) g2.position.set(0, WPN[k].lift[0], WPN[k].lift[1]);
  return { g: g2, tip, fore: j.fore != null ? j.fore : WPN[k].fore != null ? WPN[k].fore : null, lift: WPN[k].lift || null } }
const _h = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), q3: new THREE.Quaternion() };
function holdSetup(c) {
  const B = re => bone(c, re); const chest = B(/(^|rig)Spine0?2$/), arms = {};
  for (const s of ['Right', 'Left']) arms[s] = { u: B(new RegExp(s + 'Arm$')), f: B(new RegExp(s + 'ForeArm$')), h: B(new RegExp(s + 'Hand$')) };
  if (!chest || !RIFLE || !arms.Right.h || !arms.Left.h) { const r = attachGun(c); if (r) { c.guns = { rifle: { g: r.pivot, tip: r.tip } }; c.gun = r.pivot; c.gunQ = r.q } return }
  // calibrate in the mocap aim pose: where the hands sit on the rifle line and how they are turned
  const act = c.acts['R Idle Aiming']; act.reset().play(); c.mx.update(0); c.mx.setTime(0.3); c.root.rotation.set(0, 0, 0); c.root.updateMatrixWorld(true);
  const W = o => o.getWorldPosition(new THREE.Vector3()), WQ = o => o.getWorldQuaternion(new THREE.Quaternion());
  const rp = W(arms.Right.h), lp = W(arms.Left.h);
  const X0 = lp.clone().sub(rp).normalize(), Z0 = new THREE.Vector3().crossVectors(X0, _Y).normalize(), Y0 = new THREE.Vector3().crossVectors(Z0, X0);
  const G0 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X0, Y0, Z0)), G0i = G0.clone().invert();
  const grip0 = rp.clone().addScaledVector(X0, 0.06).addScaledVector(Y0, -0.045);
  // the new gun frame: level, pointing where the mocap pointed, lowered into the shoulder pocket and a little out to the right
  const X = new THREE.Vector3(X0.x, 0, X0.z).normalize(), Z = new THREE.Vector3().crossVectors(X, _Y).normalize(), Y = _Y.clone();
  const G = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)), Gi = G.clone().invert();
  const grip = grip0.clone().addScaledVector(Y, -HOLD.drop).addScaledVector(Z, HOLD.out);
  const hold = c.hold = { arms, side: {}, head: B(/(^|rig)Head$/), neck: B(/(^|rig)Neck$/) };
  for (const s of ['Right', 'Left']) { const A = arms[s];
    hold.side[s] = { rot: G0i.clone().multiply(WQ(A.h)),                                      // hand turn relative to the gun
      at: W(A.h).sub(grip0).applyQuaternion(G0i),                                           // wrist position in gun space
      la: W(A.f).distanceTo(W(A.u)), lb: W(A.h).distanceTo(W(A.f)) } }
  // the anchor: a node on the chest at the grip, turned to the gun frame, at world scale
  const holder = new THREE.Group(), ws = new THREE.Vector3(); chest.getWorldScale(ws); holder.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z); chest.add(holder);
  const pivot = new THREE.Group(); holder.add(pivot); holder.updateMatrixWorld(true);
  pivot.quaternion.copy(holder.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(G)); pivot.position.copy(holder.worldToLocal(grip.clone()));
  c.gun = pivot; c.gunQ = pivot.quaternion.clone(); c.guns = { rifle: rifleGroup() };
  for (const k in GUNS) if (GJ[k]) c.guns[k] = prefitGroup(k);
  for (const g of Object.values(c.guns)) pivot.add(g.g);
  act.stop(); setWeapon('rifle');
}
// aim bone b so that its child point moves toward target (world)
function aimAt(b, from, to) { const { q, q2 } = _h; q.setFromUnitVectors(from.normalize(), to.normalize()); b.getWorldQuaternion(q2); q.multiply(q2); b.parent.getWorldQuaternion(q2); b.quaternion.copy(q2.invert().multiply(q)); b.updateMatrixWorld(true) }
function solveArm(A, sd, T, pole, handQ) {
  const S0 = A.u.getWorldPosition(_h.a), E0 = A.f.getWorldPosition(_h.b).clone(), Sp = S0.clone();
  const a = sd.la, b = sd.lb, n = T.clone().sub(Sp), d = clamp(n.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3); n.normalize();
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
  const p = pole.clone().sub(Sp); p.addScaledVector(n, -p.dot(n)).normalize();
  const E = Sp.clone().addScaledVector(n, x).addScaledVector(p, h);
  aimAt(A.u, E0.sub(Sp), E.clone().sub(Sp));
  const Ef = A.f.getWorldPosition(new THREE.Vector3()), H0 = A.h.getWorldPosition(new THREE.Vector3());
  aimAt(A.f, H0.sub(Ef), T.clone().sub(Ef));
  A.f.getWorldQuaternion(_h.q3); A.h.quaternion.copy(_h.q3.invert().multiply(handQ)); A.h.updateMatrixWorld(true);
}
export function holdIK(c) { const H = c && c.hold; if (!H || !c.gun) return;
  c.root.updateMatrixWorld(true);
  // keep the barrel level whatever the chest does (running leans the chest forward), then the reload tilt on top
  if (!P.dead) { const q = c.gun.getWorldQuaternion(_h.q), f = new THREE.Vector3(1, 0, 0).applyQuaternion(q); f.y = 0;
    if (f.lengthSq() > 1e-4) { f.normalize(); const z = new THREE.Vector3().crossVectors(f, _Y).normalize(); const lv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, _Y, z));
      c.gun.parent.getWorldQuaternion(_h.q2); c.gun.quaternion.copy(_h.q2.invert().multiply(lv)) }
    if (c === P.c && P.reload > 0) { const k = Math.sin(clamp(1 - P.reload / 1.4, 0, 1) * Math.PI); c.gun.rotateZ(-0.7 * k); c.gun.rotateX(0.5 * k) }
    c.gun.updateMatrixWorld(true) }
  const G = c.gun.getWorldQuaternion(new THREE.Quaternion()), O = c.gun.getWorldPosition(new THREE.Vector3());
  const ex = new THREE.Vector3(1, 0, 0).applyQuaternion(G), ey = new THREE.Vector3(0, 1, 0).applyQuaternion(G), ez = new THREE.Vector3(0, 0, 1).applyQuaternion(G);
  for (const s of ['Right', 'Left']) { const sd = H.side[s], A = H.arms[s];
    const at = sd.at.clone(); if (s === 'Left' && H.fore != null) at.x = H.fore;
    const T = O.clone().addScaledVector(ex, at.x).addScaledVector(ey, at.y).addScaledVector(ez, at.z); if (H.lift) T.addScaledVector(ey, H.lift[0]).addScaledVector(ez, H.lift[1]);
    const Sh = A.u.getWorldPosition(new THREE.Vector3());
    // elbows: down, the right one out to the side (rifle stance), the left one under the handguard
    const pole = Sh.clone().addScaledVector(ey, -0.6).addScaledVector(ez, s === 'Right' ? 0.45 : -0.15).addScaledVector(ex, s === 'Right' ? -0.15 : 0.1);
    solveArm(A, sd, T, pole, G.clone().multiply(sd.rot)) }
  // head up: the mocap bows it to sights that now sit lower; look along the barrel instead
  if (!P.dead) for (const [b, a] of [[H.neck, HOLD.neck], [H.head, HOLD.head]]) if (b) { _h.q.setFromAxisAngle(ez, a); b.getWorldQuaternion(_h.q2); _h.q.multiply(_h.q2); b.parent.getWorldQuaternion(_h.q3); b.quaternion.copy(_h.q3.invert().multiply(_h.q)); b.updateMatrixWorld(true) } }
export function giveGun(w) { if (P.wpn === w) P.wAmmo = Math.min(WPN[w].ammo * 2, P.wAmmo + WPN[w].ammo); else { setWeapon(w); P.wAmmo = WPN[w].ammo; P.reload = 0 } P.fireCd = 0.25; snd('rack', { vol: 0.8 }); HOOK.onGun && HOOK.onGun(WPN[w].name) }
export const heavyHud = () => P.wpn && P.wpn !== 'rifle' ? [P.wAmmo, WPN[P.wpn].name] : null;
const GUNDROP = { n: 14 }, DROPCD = { t: 6 };
export const holdDrops = s => { DROPCD.t = Math.max(DROPCD.t, s) };
// ---------- the player ----------
export const P = { line: 0, low: 5.1, x: 0, z: 2, vx: 0, vz: 0, face: Math.PI, ax: 0, az: -1, hp: 100, max: 100, mag: 30, spare: Infinity, maxSpare: 6, frags: 3, side: false,
  reload: 0, fireCd: 0, bloom: 0, dash: 0, dashN: 2, dashCd: 0, inv: 0, dead: false, hurtT: 0, c: null, kills: 0, shots: 0, hits: 0, taken: 0, lives: 2, roll: 0 };
export function makePlayer() { P.c = rig(TPL.hero); S.add(P.c.root); holdSetup(P.c); play(P.c, 'R Idle Aiming'); P.c.spine = [/(^|rig)Spine0?2$/, /(^|rig)Spine0?1$/, /(^|rig)Spine$/].map(re => bone(P.c, re)).filter(Boolean); return P }
// twin-stick body: the legs run the eight-way rifle clips, then the chest turns so the barrel itself points at the aim
// (measured from the gun after the mixer, so every clip lines up whatever its authored stance)
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _gx = new THREE.Vector3();
export function aimTwist() { twist(); holdIK(P.c) }
function twist() { const c = P.c; if (!c || !c.spine || !c.spine.length || P.dead || P.roll > 0 || !c.gun) return;
  c.root.updateMatrixWorld(true); c.gun.getWorldQuaternion(_q); _gx.set(1, 0, 0).applyQuaternion(_q);
  const want = Math.atan2(P.ax, P.az), d = clamp(angDiff(Math.atan2(_gx.x, _gx.z), want), -1.4, 1.4); if (Math.abs(d) < 0.005) return;
  _q.setFromAxisAngle(_Y, d / c.spine.length); for (const b of c.spine) { b.parent.getWorldQuaternion(_q2); _q3.copy(_q2).invert().multiply(_q).multiply(_q2); b.quaternion.premultiply(_q3); b.updateMatrixWorld(true) }
  // reload: tip the rifle down and in while the mag is swapped
  c.gun.quaternion.copy(c.gunQ) }
const _Y = new THREE.Vector3(0, 1, 0);
export function resetPlayer(x = 0, z = 2) { Object.assign(P, { x, z, vx: 0, vz: 0, hp: 100, mag: 30, spare: Infinity, frags: 3, reload: 0, fireCd: 0, bloom: 0, dash: 0, dashN: 2, dashCd: 0, inv: 1.2, dead: false, side: false, kills: 0, shots: 0, hits: 0, taken: 0, lives: 2, roll: 0, wpn: 'rifle', wAmmo: 0 }); setWeapon('rifle'); GUNDROP.n = 14;
  P.c.root.visible = true; P.c.root.rotation.set(0, 0, 0); P.c.root.position.y = 0; P.c.m.position.y = P.c.t.y; play(P.c, 'R Idle Aiming', { fade: 0 }) }
const ACC = 48, DEC = 38, SPEED = 5.4, DASH_V = 15;
export function stepPlayer(dt, IN) {
  if (P.dead) return;
  P.inv = Math.max(0, P.inv - dt); P.hurtT = Math.max(0, P.hurtT - dt); P.fireCd -= dt; P.bloom = Math.max(0, P.bloom - dt * 9);
  P.dashCd -= dt; if (P.dashCd <= 0 && P.dashN < 2) { P.dashN++; P.dashCd = P.dashN < 2 ? 2.4 : 0 }
  // movement: quick to speed, quick to stop
  let mx = IN.mx, mz = IN.mz; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml }
  if (P.dash > 0) { P.dash -= dt; } else {
    const spd = SPEED * (P.wpn === 'hmg' ? WPN.hmg.slow : 1), tx = mx * spd, tz = mz * spd, a = (ml > 0.05 ? ACC : DEC) * dt;
    const dx = tx - P.vx, dz = tz - P.vz, d = Math.hypot(dx, dz); if (d <= a) { P.vx = tx; P.vz = tz } else { P.vx += dx / d * a; P.vz += dz / d * a } }
  if (IN.dash && P.dashN > 0 && P.dash <= 0) { IN.dash = false; let dx = mx, dz = mz; if (Math.hypot(dx, dz) < 0.2) { dx = P.ax; dz = P.az } const l = Math.hypot(dx, dz) || 1;
    P.vx = dx / l * DASH_V; P.vz = dz / l * DASH_V; P.dash = 0.2; P.inv = Math.max(P.inv, 0.3); P.dashN--; if (P.dashCd <= 0) P.dashCd = 2.4; P.roll = 0.5; snd('swish', { vol: 0.7 }); dust(P.x, P.z, dx / l, dz / l) }
  IN.dash = false;
  P.x += P.vx * dt; P.z += P.vz * dt; collide(P, 0.42);
  // aim: the body turns toward the aim, never snaps
  if (Math.hypot(IN.ax, IN.az) > 0.1) { const l = Math.hypot(IN.ax, IN.az); P.ax = IN.ax / l; P.az = IN.az / l }
  const want = Math.atan2(P.ax, P.az); P.face += clamp(angDiff(P.face, want), -20 * dt, 20 * dt);
  // reload: drops the rest of the mag (Helldivers)
  if (P.reload > 0) { P.reload -= dt; if (P.reload <= 0) { if (P.side) { P.side = false } P.mag = 30; P.spare--; snd('rack', { vol: 0.7 }) } }
  if (P.wpn === 'rifle' && (IN.reload || (P.mag === 0 && !P.side)) && P.reload <= 0 && P.mag < 30) { IN.reload = false; if (P.spare > 0) { P.reload = 1.4; P.mag = 0; snd('reload', { vol: 0.7 }) } else if (!P.side) { P.side = true } }
  IN.reload = false;
  if (IN.fire && !NADE.hold && P.fireCd <= 0 && P.reload <= 0 && P.dash <= 0) fire();
  if (IN.frag) { IN.frag = false; fragNow() } // quick throw (bot): auto target (0.34.0)
  animPlayer(dt, ml);
}
// eight-way rifle locomotion (Pro Rifle Pack): the body faces the aim, the clip follows the move direction relative to it
const DIR8 = ['R Run Forward', 'R Run Forward Left', 'R Run Left', 'R Run Backward Left', 'R Run Backward', 'R Run Backward Right', 'R Run Right', 'R Run Forward Right'];
function animPlayer(dt, ml) {
  const c = P.c; c.root.position.set(P.x, 0, P.z);
  const sp = Math.hypot(P.vx, P.vz), aimY = P.face;
  P.body = (P.body ?? aimY) + clamp(angDiff(P.body ?? aimY, aimY), -16 * dt, 16 * dt); c.root.rotation.y = P.body;
  // 0.17.0: a sprint dash in the move direction (the Meshy roll clip tore the rifle out of his hands)
  if (P.roll > 0) { P.roll -= dt; c.root.rotation.y = Math.atan2(P.vx, P.vz); c.m.rotation.x = 0.22; play(c, 'R Run Forward', { fade: 0.05, ts: 2.1 }); return }
  c.m.rotation.x = 0;
  if (sp > 0.8) { const rel = angDiff(P.body, Math.atan2(P.vx, P.vz)), i = ((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8, name = DIR8[i];
    const prev = c.cur, ph = prev && DIR8.includes(prev.getClip().name) ? prev.time / prev.getClip().duration : -1;
    const was = c.cur; play(c, name, { fade: 0.14, ts: strideTs(c, name, sp, 0.6, 2.2) });
    if (c.cur !== was && ph >= 0) c.cur.time = ph * c.cur.getClip().duration; }  // keep the stride phase across direction changes
  else play(c, 'R Idle Aiming', { fade: 0.18 });
}
const _m = new THREE.Vector3();
export function muzzlePos() { if (P.c.tip) { P.c.tip.getWorldPosition(_m); return _m } return _m.set(P.x + P.ax * 0.8, 1.3, P.z + P.az * 0.8) }

// ---------- shooting: hitscan, instant, with spread bloom, recoil and brass ----------
let HOOK = { onKill() {}, onPlayerHit() {}, blast() {} };
export const setHooks = h => HOOK = h;
function fire() {
  if (P.wpn && P.wpn !== 'rifle') return fireHeavy();
  const side = P.side || (P.mag === 0 && P.spare === 0);
  P.fireCd = side ? 0.26 : 0.1; if (!side) P.mag--; P.shots++;
  const spread = (side ? 0.012 : 0.018) + P.bloom * 0.012; P.bloom = Math.min(6, P.bloom + (side ? 2 : 1));
  const a = Math.atan2(P.ax, P.az) + rnd(-spread, spread), dx = Math.sin(a), dz = Math.cos(a);
  const mp = muzzlePos(); const ox = mp.x, oz = mp.z, oy = mp.y;
  muzzle(ox, oy, oz, dx, dz); kick(-dx * 0.15, -dz * 0.15); shake(0.012);  // 0.20.0: a harder shove per shot brass(ox - dx * 0.4, oy, oz - dz * 0.4, dx, dz);
  if (Math.random() < 0.35) FX.smoke.add({ x: ox, y: oy, z: oz, vx: dx * 0.3, vy: 0.25, vz: dz * 0.3, life: rnd(1.6, 2.2), s0: 0.3, s1: 1.4, c: [0.75, 0.74, 0.72], a0: 0.32, a1: 0, fade: 0.1, drag: 1 }); // lingering gunsmoke
  gunshot(side);
  shoot(P.x, P.z, ox, oy, oz, dx, dz, side ? 45 : 38, 34, 1.4);   // 0.20.0: 38 a round, so a walker drops in two
}
function fireHeavy() {
  const W = WPN[P.wpn]; P.fireCd = W.cd; P.wAmmo--; P.shots++;
  const base = Math.atan2(P.ax, P.az), dx = Math.sin(base), dz = Math.cos(base), mp = muzzlePos(), ox = mp.x, oy = mp.y, oz = mp.z;
  muzzle(ox, oy, oz, dx, dz); kick(-dx * W.kick, -dz * W.kick); shake(W.shake); heavyShot(P.wpn);
  if (P.wpn === 'shotgun') { hitStop(0.015);
    for (let i = 0; i < W.pellets; i++) { const a = base + rnd(-W.spread, W.spread); shoot(P.x, P.z, ox, oy, oz, Math.sin(a), Math.cos(a), W.dmg, 15, 3.4, true) }
    for (let i = 0; i < 4; i++) FX.smoke.add({ x: ox + dx * 0.4, y: oy, z: oz + dz * 0.4, vx: dx * rnd(1.5, 3) + rnd(-0.5, 0.5), vy: 0.3, vz: dz * rnd(1.5, 3) + rnd(-0.5, 0.5), life: rnd(0.9, 1.4), s0: 0.4, s1: 1.6, c: [0.78, 0.76, 0.74], a0: 0.4, a1: 0, fade: 0.1, drag: 3 });
    brass(ox - dx * 0.4, oy, oz - dz * 0.4, dx, dz) }
  else if (P.wpn === 'hmg') { const sp = 0.016 + P.bloom * 0.006; P.bloom = Math.min(5, P.bloom + 0.5); const a = base + rnd(-sp, sp);
    shoot(P.x, P.z, ox, oy, oz, Math.sin(a), Math.cos(a), W.dmg, 38, 3, false, W.pierce); hitStop(0.006); brass(ox - dx * 0.4, oy, oz - dz * 0.4, dx, dz);
    if (Math.random() < 0.3) FX.smoke.add({ x: ox, y: oy, z: oz, vx: dx * 0.4, vy: 0.3, vz: dz * 0.4, life: rnd(1.4, 2), s0: 0.3, s1: 1.3, c: [0.75, 0.74, 0.72], a0: 0.3, a1: 0, fade: 0.1, drag: 1 }) }
  else if (P.wpn === 'mini') { const t = CLOCK.t; if (t - (P.miniLast || -9) > 0.3) P.miniT = t; P.miniLast = t;
    if (t - P.miniT < W.spin) { P.wAmmo++; P.shots--; P.fireCd = 0.05; snd('rack', { vol: 0.25, rate: 1.6, gap: 0.12 }); return }  // spinning up: whir, no round
    const sp = 0.035 + P.bloom * 0.006; P.bloom = Math.min(5, P.bloom + 0.3); const a = base + rnd(-sp, sp);
    shoot(P.x, P.z, ox, oy, oz, Math.sin(a), Math.cos(a), W.dmg, 36, 1.6, false, W.pierce); if (Math.random() < 0.5) brass(ox - dx * 0.4, oy, oz - dz * 0.4, dx, dz) }
  else { ROCKETS.push({ x: ox, z: oz, y: oy, dx, dz, d: 0 });
    for (let i = 0; i < 6; i++) FX.smoke.add({ x: P.x - dx * 0.9, y: oy, z: P.z - dz * 0.9, vx: -dx * rnd(2, 5) + rnd(-1, 1), vy: rnd(0.2, 0.8), vz: -dz * rnd(2, 5) + rnd(-1, 1), life: rnd(1, 1.6), s0: 0.5, s1: 1.8, c: [0.8, 0.78, 0.75], a0: 0.45, a1: 0, fade: 0.1, drag: 3 }) }  // back-blast
  if (P.wAmmo <= 0) { setWeapon('rifle'); later(0.3, () => snd('rack', { vol: 0.7 })) }
}
// rockets: fast (40 m/s), a short burning streak and a smoke trail, burst on the first body, cover or at 32 m
const ROCKETS = [];
function stepRockets(dt) {
  for (let i = ROCKETS.length - 1; i >= 0; i--) { const r = ROCKETS[i]; let ht = 40 * dt, hit = null;
    for (const e of EN) { if (!e.alive) continue; const ex = e.x - r.x, ez = e.z - r.z, t = ex * r.dx + ez * r.dz; if (t < 0 || t > ht) continue; const qx = ex - r.dx * t, qz = ez - r.dz * t; if (qx * qx + qz * qz < (e.r + 0.3) ** 2) { ht = t; hit = e } }
    const cov = rayCover(r.x, r.z, r.dx, r.dz, ht, 1.1); if (cov) ht = cov.t;
    const nx = r.x + r.dx * ht, nz = r.z + r.dz * ht;
    FX.lines.add({ A: [r.x, r.y, r.z], B: [nx, r.y, nz], life: 0.05, w: 0.16, c: [1, 0.78, 0.45] });
    FX.glow.add({ x: nx, y: r.y, z: nz, life: CLOCK.h, s0: 0.9, s1: 0.5, c: [1, 0.6, 0.25], a0: 0.8, a1: 0 });
    if (Math.random() < CLOCK.k) FX.smoke.add({ x: r.x, y: r.y, z: r.z, vx: rnd(-0.3, 0.3), vy: 0.2, vz: rnd(-0.3, 0.3), life: rnd(0.8, 1.3), s0: 0.25, s1: 0.9, c: [0.82, 0.8, 0.78], a0: 0.4, a1: 0, fade: 0.05, drag: 2 });
    r.x = nx; r.z = nz; r.d += ht;
    if (hit || cov || r.d > 32) { ROCKETS.splice(i, 1); explosion(nx, nz, 1.35); HOOK.blast(nx, nz, ROCKET.r, ROCKET.dmg, null, false, false, 0.45); hitStop(0.05) } }
}
// march the shot: nearest enemy or cover box along the ray (with a 0.15 m generosity)
const _hits = [];
function shoot(px, pz, ox, oy, oz, dx, dz, dmg, len, kb = 1, fall = false, pierce = 0) {
  let best = null, bt = len; _hits.length = 0;
  for (const e of EN) { if (!e.alive) continue; const r = e.r + 0.15, ex = e.x - px, ez = e.z - pz; const t = ex * dx + ez * dz; if (t < 0 || t > len) continue; const px2 = ex - dx * t, pz2 = ez - dz * t; if (px2 * px2 + pz2 * pz2 < r * r) _hits.push([t, e]) }
  if (_hits.length) { _hits.sort((a, b) => a[0] - b[0]); [bt, best] = _hits[0] }
  const cov = rayCover(px, pz, dx, dz, bt, 1.1);
  if (pierce && best && !cov) { // 0.27.0: heavy rounds go through: each body behind takes 80% of the last, cover still stops it
    const far = Math.min(len, (rayCover(px, pz, dx, dz, len, 1.1) || { t: len }).t); let d = dmg;
    for (let k = 1; k <= pierce && k < _hits.length && _hits[k][0] < far; k++) { d *= 0.8; const [t, e] = _hits[k]; FX.flashS.add({ x: px + dx * t, y: 1.15, z: pz + dz * t, life: 0.04, s0: 0.45, s1: 0.7, c: [1, 0.9, 0.8], a0: 0.7, a1: 0 }); damage(e, d, dx, dz, kb) } }
  const hx = px + dx * (cov ? cov.t : bt), hz = pz + dz * (cov ? cov.t : bt);
  tracer(ox, oy, oz, hx, cov ? 0.9 : best ? 1.2 : 0.4, hz);
  if (cov) { const o = cov.box.obj; sparks(hx, 0.9, hz, 3); (FX.dust || FX.puff).add({ x: hx, y: 0.9, z: hz, vx: -dx, vy: 0.6, vz: -dz, life: 0.6, s0: 0.25, s1: 0.8, c: [0.6, 0.58, 0.55], a0: 0.7, a1: 0, drag: 2 });
    FX.chunks.add({ x: hx, y: 0.9, z: hz, vx: -dx * 2 + rnd(-1, 1), vy: rnd(2, 4), vz: -dz * 2 + rnd(-1, 1), s: [0.06, 0.05, 0.06], col: new THREE.Color(0x8a857e), life: 2 });
    impact(surf(o), hx, hz);
    if (o) hurtProp(o, dmg * 0.25, false, HOOK); return }
  if (best) { P.hits++; FX.flashS.add({ x: hx - dx * 0.3, y: best.fly ? best.fly : 1.15, z: hz - dz * 0.3, life: 0.045, s0: 0.55, s1: 0.8, c: [1, 0.92, 0.82], a0: 0.85, a1: 0 });
    damage(best, fall ? dmg * (1 - 0.55 * bt / len) : dmg, dx, dz, kb); return }
  dust(hx, hz, dx, dz);
}
// ---------- frags (0.16.0): hold to aim (arc and blast-radius preview), the fuse burns from the pin pull (cooking),
// release to throw; the grenade flies, bounces and rolls with the same physics the preview runs. Quick tap = quick throw.
const NADES = [], FUSE = 2.4, NG = 22, NR = 5;
export const IN_AIMDIST = { v: 11 };
export const NADE = { hold: false, t: 0, tx: 0, tz: 0 };  // the grenade in your hand while you aim it
// launch velocity: first ground contact short of the mark, so the bounce and roll carry it on to about where you aimed
function launch(x, z, tx, tz) { const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz), T = 0.3 + d * 0.028, y0 = 1.5; return [dx / T, (0.5 * NG * T * T - y0) / T, dz / T, y0] }
// one physics step shared by the live grenade and the preview: gravity, bounces off the ground and low cover, rolling friction
const _np = { x: 0, z: 0 };
function nadeStep(n, dt) {
  n.vy -= NG * dt; n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt; let hit = 0;
  if (n.y <= 0.1) { n.y = 0.1; if (n.vy < -2.5) { n.vy = -n.vy * 0.3; n.vx *= 0.42; n.vz *= 0.42; hit = 1 } else { n.vy = 0; const sp = Math.hypot(n.vx, n.vz), k = Math.max(0, sp - 13 * dt) / (sp || 1); n.vx *= k; n.vz *= k } }
  if (n.y < 1.05) { _np.x = n.x; _np.z = n.z; collide(_np, 0.12); const px = _np.x - n.x, pz = _np.z - n.z, pl = Math.hypot(px, pz);
    if (pl > 1e-4) { const nx = px / pl, nz = pz / pl, dot = n.vx * nx + n.vz * nz; if (dot < 0) { n.vx = (n.vx - 2 * dot * nx) * 0.45; n.vz = (n.vz - 2 * dot * nz) * 0.45; hit = 2 } n.x = _np.x; n.z = _np.z } }
  return hit;
}
export function nadeTarget(dist) { const d = clamp(dist, 3, 16); return [P.x + P.ax * d, P.z + P.az * d] }
// 0.34.0 (Jacob: "Frag grenade doesn't aim right make it auto aim and detonate on impact"): the frag picks its own target,
// the zombie (3 to 16 m away) with the most others inside the blast radius, favouring the way you face; no zombie in range
// throws it 10 m ahead. It flies straight there and bursts on the first thing it touches: the ground, a wall or a zombie.
export function autoNadeTarget() {
  let best = null, bs = -1; const fa = Math.atan2(P.ax, P.az);
  for (const e of EN) { if (!e.alive) continue; const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz); if (d < 3 || d > 16) continue;
    let n = 0; for (const o of EN) if (o.alive && Math.hypot(o.x - e.x, o.z - e.z) < NR * 0.8) n++;
    const da = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - fa), Math.cos(Math.atan2(dx, dz) - fa)));
    const sc = n * (1.4 - da / Math.PI) - d * 0.02; if (sc > bs) { bs = sc; best = e } }
  if (!best) return nadeTarget(10);
  const T = 0.3 + Math.hypot(best.x - P.x, best.z - P.z) * 0.028; return [best.x + (best.vx || 0) * T, best.z + (best.vz || 0) * T];
}
// throw a frag now, at (tx, tz), or at the auto target
export function fragNow(tx, tz) {
  if (P.frags <= 0 || P.dead) return false; if (tx === undefined) [tx, tz] = autoNadeTarget();
  NADE.hold = true; NADE.t = 0; snd('pin', { vol: 0.6, gap: 0.2 }); throwNade(tx, tz); return true }
// start cooking: pin pulled, fuse running
export function pullPin() { if (P.frags <= 0 || P.dead || NADE.hold) return false; NADE.hold = true; NADE.t = 0; snd('pin', { vol: 0.6, gap: 0.2 }); return true }
export function throwNade(tx, tz) {
  if (!NADE.hold) return; NADE.hold = false; P.frags--;
  const m = PK.frag ? PK.frag.clone(true) : new THREE.Mesh(new THREE.SphereGeometry(0.12), new THREE.MeshStandardMaterial({ color: 0x334033 }));
  const [vx, vy, vz, y0] = launch(P.x, P.z, tx, tz); S.add(m); NADES.push({ m, x: P.x, z: P.z, y: y0, vx: vx + P.vx * 0.3, vy, vz: vz + P.vz * 0.3, fuse: FUSE - NADE.t, spin: 14 });
  snd('swish', { vol: 0.6 });
}
export function cancelNade() { NADE.hold = false }
// the preview: dotted arc to the first bounce, then where it comes to rest (or bursts), and the blast radius there
const _pv = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
export function previewNade(tx, tz) {
  const [vx, vy, vz, y0] = launch(P.x, P.z, tx, tz); Object.assign(_pv, { x: P.x, y: y0, z: P.z, vx, vy, vz });
  let left = FUSE - NADE.t, bounced = false, i = 0; const dt = 1 / 30, k = clamp(NADE.t / FUSE, 0, 1), c = [1, 0.75 - 0.5 * k, 0.3 - 0.2 * k];
  while (left > 0 && i < 90) { const h = nadeStep(_pv, dt); left -= dt; i++; if (h) bounced = true;
    if (!bounced && i % 2 === 0) FX.glow.add({ x: _pv.x, y: _pv.y, z: _pv.z, life: CLOCK.h, s0: 0.32, c, a0: 0.9, a1: 0.9 });
    if (bounced && Math.hypot(_pv.vx, _pv.vz) < 0.2 && _pv.y <= 0.11) break }
  ring(_pv.x, _pv.z, NR, k); FX.glow.add({ x: _pv.x, y: 0.2, z: _pv.z, life: CLOCK.h, s0: 1.1, c, a0: 0.8, a1: 0.8 });
  return _pv;
}
function stepNades(dt) {
  if (NADE.hold) { NADE.t += dt; if (NADE.t >= FUSE) { NADE.hold = false; P.frags--; explosion(P.x, P.z, 1.1); fragBlast(P.x, P.z) } } // cooked too long
  for (let i = NADES.length - 1; i >= 0; i--) { const n = NADES[i]; n.fuse -= dt; const h = nadeStep(n, dt);
    if (h || n.y <= 0.11) n.fuse = 0; // 0.34.0: impact
    else if (n.y < 2.2) for (const e of EN) if (e.alive && Math.hypot(e.x - n.x, e.z - n.z) < 0.7) { n.fuse = 0; break }
    const sp = Math.hypot(n.vx, n.vz); n.spin = n.y > 0.12 ? 14 : sp * 6; n.m.position.set(n.x, n.y, n.z); n.m.rotation.x += dt * n.spin;
    if (n.fuse < 0.8) FX.glow.add({ x: n.x, y: n.y + 0.1, z: n.z, life: CLOCK.h, s0: 0.5 + (Math.sin(n.fuse * 40) > 0 ? 0.3 : 0), c: [1, 0.3, 0.15], a0: 0.8, a1: 0.8 });
    if (n.fuse <= 0) { S.remove(n.m); NADES.splice(i, 1); explosion(n.x, n.z, 1.1); fragBlast(n.x, n.z) } }
}
// the frag's own punch on top of the shared explosion: a dust shockwave ring and extra hit-stop
function fragBlast(x, z) {
  for (let i = 0; i < (TOUCH ? 12 : 20); i++) { const a = i / (TOUCH ? 12 : 20) * 6.283; (FX.dust || FX.puff).add({ x: x + Math.cos(a) * 0.6, y: 0.25, z: z + Math.sin(a) * 0.6, vx: Math.cos(a) * 11, vy: 0.3, vz: Math.sin(a) * 11, life: 0.9, s0: 0.9, s1: 2.4, c: [0.55, 0.52, 0.48], a0: 0.45, a1: 0, drag: 4 }) }
  hitStop(0.05); HOOK.blast(x, z, NR, 180);
}

// ---------- enemies ----------
export const EN = [];
const DEF = {
  walker: { tpl: ['worker', 'officer', 'cop'], hp: 70, sp: [1.8, 2.5], r: 0.42, reach: 1.7, mark: 2.9, tell: 1.45, dmg: 9, cool: 1.5, alien: false, score: 10 },
  runner: { tpl: ['runner'], hp: 45, sp: [4.4, 5.0], r: 0.4, reach: 1.9, mark: 3.4, tell: 1.25, dmg: 8, cool: 1.4, alien: false, score: 15 },
  stalker: { tpl: ['stalker'], hp: 55, sp: [5.6, 6.4], r: 0.5, reach: 9, tell: 0.55, dmg: 18, cool: 2.4, alien: true, score: 25 },
  trooper: { tpl: ['trooper'], hp: 110, sp: [2.4, 2.8], r: 0.45, reach: 15, tell: 0.8, dmg: 7, cool: 2.4, alien: true, score: 30 },
  drone: { tpl: ['drone'], hp: 60, sp: [4, 4.6], r: 0.55, reach: 12, tell: 0.7, dmg: 8, cool: 2.8, alien: true, score: 25, fly: 3 },
  // 0.29.0: the horde (src/horde.js): instanced, baked-animation bodies; fast and fragile, they win by numbers
  /* 0.37.0 hp was 70: every gun but the magnum killed on the first touch. Now it takes two or three rounds to the body, or one to the head; each has its own strength and pace, so a pack strings out */
  horde: { tpl: ['h_worker', 'h_officer', 'h_runner'], hp: 100, sp: [2.9, 4.9], r: 0.34, reach: 1.55, tell: 0.75, dmg: 5, cool: 1.2, alien: false, score: 5, horde: true },
  boss: { tpl: ['boss'], hp: 4700, sp: [2.1, 2.1], r: 1.1, reach: 16, tell: 1.35, dmg: 30, cool: 3.2, alien: true, score: 500 }
};
const POOL = {};
export function newRig(key) { const c = rig(TPL[key]); if (key === 'trooper') attachGun(c); return c }
function getRig(key) { const p = POOL[key] || (POOL[key] = []); const c = p.pop() || newRig(key); c.root.visible = true; c.m.position.y = c.t.y; S.add(c.root); return c }
function freeRig(key, c) { if (c.horde) return; unkick(c); cleanRig(c); if (c.kicks) c.kicks.length = 0; S.remove(c.root); c.root.rotation.set(0, 0, 0); c.root.scale.setScalar(1); if (c.m) c.m.rotation.x = 0; if (c.mats) for (const m of c.mats) if (m.userData.e0) m.emissive.copy(m.userData.e0); c.root.position.y = 0; (POOL[key] || (POOL[key] = [])).push(c) }
export function warmPools(n) { for (const [k, cnt] of Object.entries(n)) { if (!TPL[k]) continue; for (let i = 0; i < cnt; i++) { const c = newRig(k); c.root.position.set(i * 2 - 20, 0, -12); S.add(c.root); (POOL[k] || (POOL[k] = [])).push(c) } } }
/* 0.15.2 one of each waiting zombie back in the scene while a level's shaders are built: each level has its own lights, so its own zombie shaders */
/* 0.33.0 who walks each level: people who belong there, beside the three street zombies. Only this level's people keep their pictures on the graphics card */
const CASTS = { block: [['trucker', 'local', 'clerk', 'teacher', 'fireman'], ['jogger']], diner: [['chef', 'trucker', 'local', 'teacher', 'clerk'], ['gymgoer']], subway: [['builder', 'clerk', 'guard', 'local', 'teacher'], ['jogger']],
  tunnel: [['builder', 'fireman', 'guard', 'clerk'], []], hospital: [['nurse', 'doctor', 'orderly', 'medic', 'guard'], ['gymgoer']], orpheum: [['teacher', 'clerk', 'guard', 'local'], ['jogger']], dawn: [['fireman', 'medic', 'trucker', 'builder'], []] };
const OUT = new Set();
export function setCast(id, R) { const [all, run] = CASTS[id] || CASTS.block, walk = PHONE ? all.slice(0, 3) : all /* a phone's graphics memory is already full */, on = new Set([...walk, ...run]); DEF.walker.tpl = ['worker', 'officer', 'cop', ...walk].filter(k => TPL[k]); DEF.runner.tpl = ['runner', ...run].filter(k => TPL[k]); OUT.clear();
  for (const k of PEOPLE) { if (!TPL[k]) continue; if (!on.has(k)) OUT.add(k); const seen = new Set(); TPL[k].scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) for (const t of [m.map, m.normalMap]) if (t && !seen.has(t)) { seen.add(t); on.has(k) ? R.initTexture(t) : t.dispose() } }) } }
export function rewarm() { warmPicks(); for (const [k, p] of Object.entries(POOL)) if (p.length && !OUT.has(k)) { p[0].root.visible = true; S.add(p[0].root) } }
/* 0.32.0 one of each thing you can pick up, too: the first health box of a level froze the picture for 37 ms */
export function warmPicks() { for (const k of ['health', 'mag', 'frag']) drop(k, 0, -60); for (const k of Object.keys(PKG)) drop('gun', 0, -60, k); if (PK.crate) { const m = PK.crate.clone(true); m.position.set(0, 0, -60); S.add(m); PICKW.push(m) } }
const PICKW = [];
export function unwarm() { for (const m of PICKW.splice(0)) S.remove(m); clearPickups(); for (const p of Object.values(POOL)) for (const c of p) S.remove(c.root) }
/* Dead Aim 0.4.2: start a fresh zombie lying down, so it climbs to its feet over dur seconds */
export const bossRig = k => { DEF.boss.tpl = [k] };
export function rise(e, dur = 1.7) { const c = e.c, a = c.acts && c.acts.die; if (!c.mx || !a) return false;
  c.mx.stopAllAction(); a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.enabled = true; a.setEffectiveWeight(1);
  const L = a.getClip().duration; a.timeScale = -L / dur; a.time = L; a.play(); c.cur = a; e.state = 'rise'; e.rise = dur; e.face = Math.atan2(P.x - e.x, P.z - e.z); return true }
export function spawn(type, x, z) {
  type = ZONLY[type] || type;
  const D = DEF[type], key = D.tpl[(Math.random() * D.tpl.length) | 0], c = D.horde ? hordeBody() : getRig(key);
  const e = { type, D, key, c, x, z, vx: 0, vz: 0, face: Math.atan2(-x, -z), hp: D.hp * (type === 'walker' || type === 'runner' ? DIFF.hp : D.horde ? rnd(0.78, 1.22) : 1), max: D.hp, r: D.r, sp: rnd(...D.sp) * (type === 'boss' ? 1 : DIFF.sp), state: 'move', t: 0, cool: rnd(0.5, 1.5), alive: true, dead: 0, wob: rnd(0, 6), fly: D.fly || 0, flinch: 0, sx: 0, sz: 0, burst: 0, phase: 0 };
  if (D.horde) c.hb = hordeBody(e).hb;  /* 0.12.0 the baked head track: headshots land on the head that is drawn */
  if (key === 'cop' && type === 'walker') e.sp *= 0.95;
  c.root.position.set(x, e.fly || FLOOR.y(x, z), z); c.root.rotation.set(0, e.face, 0);
  // 0.34.0 (Jacob: "Some zombies weren't animating while walking"): a reused rig still held its clamped death clip, so the walk
  // cross-faded in from it, and the setTime below rewound the mixer clock to before that fade began: the walk sat at weight 0
  // (the zombie slid along in its last pose) until the clock caught up again. Clear the rig first; no fade to rewind.
  if (c.mx) { c.mx.stopAllAction(); c.cur = null; play(c, type === 'stalker' ? 'run' : 'walk', { fade: 0 }) }
  if (c.mx) c.mx.setTime(rnd(0, 1));
  EN.push(e); return e;
}
export const alive = () => { let n = 0; for (const e of EN) if (e.alive) n++; return n };
export function clearEnemies() { for (const e of EN) freeRig(e.key, e.c); EN.length = 0; BOLTS.length = 0; for (const n of NADES) S.remove(n.m); NADES.length = 0; ROCKETS.length = 0; NADE.hold = false }

/* 0.8.0 hit flash and jolt, applied every frame (the jolt tilts the model inside its root, so the mixer never fights it) */
let G_HS = () => false; export const setHeadQuery = f => G_HS = f;
/* 0.14.0 Easy and Normal: tell = how long a swipe is telegraphed, wind = how many wind up at once, grace = seconds in view before
   the first swipe, hit = hit area, inv = safety after a hit, dmg = damage taken. 0.27.0 hp = how tough walkers and runners are, sp = how fast they come, stag = how long a hit holds one up, more = extra bodies in a fight */
export const DIFF = { tell: 1, wind: 2, grace: 0.7, hit: 1, inv: 1.2, dmg: 1, hp: 1, sp: 1, stag: 1, more: 0 };
export const tellOf = e => e.D.tell * DIFF.tell;
/* 0.14.0 hits land on the part they strike (Steel Badge's springs): the struck bone is kicked and springs back, on top of the clip.
   The clip's own pose is put back before the mixer runs, because the mixer only rewrites a bone when its clip value changes */
const KB = [['head', /(^|rig|:)Head$/], ['chest', /(^|rig|:)Spine0?2$/], ['gut', /(^|rig|:)Spine$/], ['armL', /(^|rig|:)LeftArm$/], ['armR', /(^|rig|:)RightArm$/], ['foreL', /(^|rig|:)LeftForeArm$/], ['foreR', /(^|rig|:)RightForeArm$/], ['legL', /(^|rig|:)LeftLeg$/], ['legR', /(^|rig|:)RightLeg$/], ['thighL', /(^|rig|:)LeftUpLeg$/], ['thighR', /(^|rig|:)RightUpLeg$/]];
const _kq = new THREE.Quaternion(), _kf = new THREE.Quaternion(), _kv = new THREE.Vector3(), _kUp = new THREE.Vector3(0, 1, 0);
export function hitBones(c) { if (c.hz === undefined) { c.hz = null; if (c.m && c.mx) { const o = {}; for (const [n, re] of KB) { const b = bone(c, re); if (b) o[n] = b } if (o.head && o.chest) c.hz = o } } return c.hz }
function kickBone(c, b, axis, v) { if (!b) return; b.getWorldQuaternion(_kq); (c.kicks || (c.kicks = [])).push({ b, ax: axis.clone().applyQuaternion(_kq.invert()).normalize(), a: 0, v }) }
function unkick(c) { if (c.kbase) { for (const [b, q] of c.kbase) b.quaternion.copy(q); c.kbase.clear() } }
function stepKicks(c, dt) { holdGore(c); const K = c.kicks; if (!K || !K.length) return; c.kbase ||= new Map(); const h = Math.min(dt, 0.033);
  for (let j = K.length - 1; j >= 0; j--) { const k = K[j]; k.v += (-190 * k.a - 15 * k.v) * h; k.a += k.v * h; if (Math.abs(k.a) < 0.002 && Math.abs(k.v) < 0.05) { K.splice(j, 1); continue }
    if (!c.kbase.has(k.b)) c.kbase.set(k.b, k.b.quaternion.clone()); k.b.quaternion.multiply(_kf.setFromAxisAngle(k.ax, clamp(k.a, -1.1, 1.1))) } }
/* which part a round struck: the bone nearest to the hit, seen along the shot */
export function hitZone(e, x, y, z, dx, dz) { if (e.c.horde) { const h = y - (e.c.root.position.y || 0), l = (z - e.z) * dx - (x - e.x) * dz; return h < 0.8 ? l > 0 ? 'legL' : 'legR' : l > 0.22 ? 'armL' : l < -0.22 ? 'armR' : h > 1.12 ? 'chest' : 'gut' }  /* 0.37.0 the crowd has no bones of its own: by where on it the round lands */
  const H = hitBones(e.c); if (!H) return null; let best = null, bd = 1e9;
  for (const n in H) { H[n].getWorldPosition(_kv); const lat = (_kv.x - x) * -dz + (_kv.z - z) * dx, d = lat * lat + (_kv.y - y) ** 2; if (d < bd) { bd = d; best = n } } return best }
export function hitReact(e, zone, dx, dz, power = 1) { if (e.cl && e.alive) return; const c = e.c, H = hitBones(c); if (!H || !zone || (c.kicks && c.kicks.length > 14)) return; const side = new THREE.Vector3().crossVectors(_kUp, _kv.set(dx, 0, dz)).normalize();
  if (zone === 'head') { kickBone(c, H.head, side, 18 * power); kickBone(c, H.chest, side, 5 * power) }
  else if (zone === 'chest') { kickBone(c, H.chest, side, 11 * power); kickBone(c, H.gut, _kUp, (Math.random() < 0.5 ? -1 : 1) * 7 * power) }
  else if (zone === 'gut') { kickBone(c, H.gut, side, -11 * power); kickBone(c, H.head, side, -6 * power) }
  else if (/arm|fore/.test(zone)) { kickBone(c, H[zone], side, 22 * power); kickBone(c, H.chest, _kUp, (zone.endsWith('R') ? 1 : -1) * 9 * power) }
  else { kickBone(c, H[zone], side, 15 * power); kickBone(c, H.gut, side, -5 * power); e.flinch = Math.max(e.flinch, 0.35) } }
/* a round on a body that is still falling jolts it again: a shove along the ground only, never up */
export function joltBody(e, zone, dx, dz) { e.jug = (e.jug || 0) + 1; e.kx = (e.kx || 0) + dx * 1.1; e.kz = (e.kz || 0) + dz * 1.1; hitReact(e, zone, dx, dz, 0.9); hitStop(0.012) }
/* 0.27.0 feet on stairs: the body walks a smooth ramp, so its feet went through the treads. Each foot that would be under its step is lifted onto it and the knee bends to suit (undone before the clip plays on) */
const FT = [['LeftUpLeg', 'LeftLeg', 'LeftFoot'], ['RightUpLeg', 'RightLeg', 'RightFoot']], _f = [0, 0, 0, 0, 0, 0].map(() => new THREE.Vector3()), _fq = new THREE.Quaternion(), _fr = new THREE.Quaternion(), _ff = new THREE.Quaternion();
function turnBone(b, r) { b.parent.getWorldQuaternion(_fq); b.quaternion.premultiply(_fq).premultiply(r).premultiply(_fq.invert()); b.updateMatrixWorld(true) }
function unfoot(c) { if (c.fbase) { for (const [b, q] of c.fbase) b.quaternion.copy(q); c.fbase.length = 0 } }
export function stairFeet(c, tread) { if (!c.m || !c.mx) return; if (c.ft === undefined) { c.ft = FT.map(L => L.map(n => bone(c, new RegExp('(^|rig|:)' + n + '$')))); if (c.ft.some(L => L.some(b => !b))) c.ft = null } if (!c.ft) return; const [H, K, A, G, U, V] = _f; c.fbase ||= []; c.root.updateMatrixWorld(true);
  for (const L of c.ft) { L[0].getWorldPosition(H); L[1].getWorldPosition(K); L[2].getWorldPosition(A); const up = tread(A.x, A.z) + 0.1 - A.y; if (up <= 0.004) continue; for (const b of L) c.fbase.push([b, b.quaternion.clone()]); L[2].getWorldQuaternion(_ff);
    G.copy(A); G.y += Math.min(up, 0.45); const a = H.distanceTo(K), b = K.distanceTo(A), d = clamp(H.distanceTo(G), Math.abs(a - b) + 0.02, a + b - 0.005); U.copy(A).sub(K); V.copy(H).sub(K); const cur = U.angleTo(V), want = Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1)); U.cross(V); if (U.lengthSq() < 1e-6) U.set(-1, 0, 0).applyQuaternion(c.root.quaternion); turnBone(L[1], _fr.setFromAxisAngle(U.normalize(), cur - want));
    L[2].getWorldPosition(A); turnBone(L[0], _fr.setFromUnitVectors(U.copy(A).sub(H).normalize(), V.copy(G).sub(H).normalize())); L[2].parent.getWorldQuaternion(_fq); L[2].quaternion.copy(_fq.invert()).multiply(_ff); L[2].updateMatrixWorld(true) } }
function bodyHit(e, dt) { const c = e.c; if (!c || !c.m) return; unfoot(c); unkick(c);
  if (e.jolt) { e.jolt *= Math.exp(-dt * 9); if (e.jolt < 0.004) e.jolt = 0; c.m.rotation.x = -e.jolt * 0.32 * (e.alive ? 1 : 0.5) } }
/* 0.16.0 what a round does to the body it hits, after the House of the Dead 2 Remake: a hole where it went in, blood thrown across the screen, and
   a reaction that fits the part. Arms come off and spin it round; a lost leg drops it, and it crawls at you. Returns the share of the round's damage */
const SIDE = z => z.endsWith('L') ? 'L' : 'R', _wp3 = new THREE.Vector3();
export function strike(e, zn, x, y, z, dx, dz, w) { e.zn = zn; e.lw = w; const c = e.c, big = w === 'hmg' || w === 'shotgun', H = hitBones(c), b = H && zn && H[zn];
  if (!c.gore) { if (!e.D.horde) { burst(x, y, z, dx, dz, e.type === 'boss' ? 0.8 : 0.6); return 1 } if (!(CLOCK.t < e.buT)) { e.buT = CLOCK.t + 0.05; burst(x - dx * 0.1, y, z - dz * 0.1, dx, dz, zn === 'head' ? 0.9 : big ? 1 : 0.8); chunks(x, y, z, dx, dz, big ? 4 : 2, 0.7) } return 1 }
  if (!b) return 1; b.getWorldPosition(_wp3); let ox = x - _wp3.x, oy = y - _wp3.y, oz = z - _wp3.z; const al = ox * dx + oz * dz; ox -= al * dx; oz -= al * dz; const l = Math.hypot(ox, oy, oz), m = zn === 'chest' || zn === 'gut' ? 0.15 : 0.05, q = l > m ? m / l : 1;
  const px = _wp3.x + ox * q - dx * 0.11, py = _wp3.y + oy * q, pz = _wp3.z + oz * q - dz * 0.11; if (!(CLOCK.t < e.buT)) { e.buT = CLOCK.t + 0.05; burst(px, py, pz, dx, dz, zn === 'head' ? 0.9 : big ? 1.1 : 0.8); chunks(px, py, pz, dx, dz, big ? 5 : 3, 0.7) }
  if (zn === 'head') return 1;
  if (zn === 'chest' || zn === 'gut') { if ((e.tw = (e.tw || 0) + 1) > 2 && w !== 'hmg' || e.tw > 1 && w === 'hmg') return 1;  /* 0.21.0 a third hole met the others and left the shoulders floating over the legs */ wound(c, b, px, py, pz, w === 'hmg' ? 0.1 : w === 'shotgun' ? 0.05 : w === 'mini' ? 0.05 : 0.062); return 1 }
  if (e.cl) { wound(c, b, px, py, pz, 0.05); return 0.8 }  /* 0.22.0 in the middle of a jump nothing comes off and nothing jerks: it lands first, or it dies and drops */
  wound(c, b, px, py, pz, 0.045); const arm = /arm|fore/.test(zn); if (big && CLOCK.t < e.lt) return arm ? 0.6 : 0.5; e.lt = CLOCK.t + 0.05;  /* 0.27.0 nine pellets are one shot, not nine */ const p = (arm ? 'arm' : 'leg') + SIDE(zn), n = (e.lh ||= {})[p] = (e.lh[p] || 0) + (big ? 2 : 1);
  /* 0.27.0 (Jacob: "all zombies are blowing apart"): the first round took a limb off three times in five. Now it takes three to the same limb, or a heavy gun and some luck */
  if (n >= 3 || Math.random() < (big ? 0.3 : 0.08)) { if (cutPart(c, c.t.key, p, dx, dz, big ? 1.3 : 1) && !arm && !e.crawl) { fallCrawl(e); e.vx += dx * 7; e.vz += dz * 7 } } return arm ? 0.6 : 0.5 }
function fallCrawl(e) { e.crawl = true; e.state = 'move'; e.t = 0; e.hold = e.flinch = 0.75; e.cool = Math.max(e.cool, 1.4); e.sp = Math.min(e.sp, 1.5); play(e.c, 'crawl', { fade: 0.32, ts: 1.4 }); snd('zdie', { vol: 0.4, x: e.x, z: e.z, gap: 0.1, max: 3, rate: 1.15 }) }
/* a living body that was hit: the clip for that part, thrown back a step, and no attack until it recovers */
const REACT = { chest: ['stagF', 'hit2', 'stagF'], gut: ['gut', 'gut', 'hit1'], leg: ['hit1', 'stumble'] };
/* 0.37.0 the crowd takes a hit as the others do: thrown back a step, spun by an arm, folded by a round in the gut. Nine pellets are one hit */
const HREACT = { chest: ['stagF', 'hit', 'stagF', 'stagL', 'stagR'], gut: ['gut', 'gut', 'hit'], armL: ['stagL'], armR: ['stagR'], legL: ['gut', 'stagL'], legR: ['gut', 'stagR'] };
export function reel(e, dx, dz, big) { if (!e.alive || e.state === 'rise' || e.stay || CLOCK.t < e.rxT) return; e.rxT = CLOCK.t + 0.09; const L = HREACT[e.zn] || HREACT.chest; let k = L[Math.random() * L.length | 0]; if (k === e.hk && L.length > 1) k = L[(L.indexOf(k) + 1) % L.length];
  e.hk = k; e.hr = rnd(1.45, 1.95); e.again = true; e.hold = e.flinch = (big ? 0.62 : 0.52) * rnd(0.85, 1.2); const v = (big ? 3.4 : 2.4) * rnd(0.8, 1.25); e.vx = dx * v; e.vz = dz * v; if (e.state !== 'move') e.state = 'move'; e.cool = Math.max(e.cool, 0.8) }
export function react(e, dx, dz, w) { if (e.D.horde && e.c.horde) return reel(e, dx, dz, w === 'hmg' || w === 'shotgun'); const c = e.c, zn = e.zn; if (e.cl) return; if (!e.alive || !c.gore || !zn || e.state === 'rise') return; if (e.crawl) { e.vx += dx * 1.5; e.vz += dz * 1.5; e.hold = Math.max(e.hold || 0, 0.22); return }
  if (w === 'mini' && e.hold > 0.2) return;
  const L = /arm|fore/.test(zn) ? ['stag' + SIDE(zn)] : REACT[/leg|thigh/.test(zn) ? 'leg' : zn] || REACT.chest; let k = L[Math.random() * L.length | 0]; if (k === e.lr && zn === 'chest') k = Math.random() < 0.5 ? 'stagL' : 'stagR'; e.lr = k; if (!c.acts[k]) return;
  play(c, k, { once: true, fade: 0.05, ts: k === 'stumble' ? 2.2 : 1.7 }); const d = w === 'shotgun' || w === 'hmg' ? 0.85 : 0.68 * DIFF.stag; e.hold = e.flinch = d; e.vx = dx * 2.6; e.vz = dz * 2.6; if (e.state !== 'move') e.state = 'move'; e.cool = Math.max(e.cool, 0.9 * DIFF.stag) }
export function damage(e, dmg, dx, dz, kb = 1, blast = false) {
  if (!e.alive) return;
  /* 0.23.0 (Jacob: "the boss died in 2 seconds"): every part of his fight gets played. Nothing takes him past the next change of phase until he has roared, and he shrugs off most of what lands while he roars */
  if (e.type === 'boss') { if (e.state === 'roar') dmg *= 0.15; const stop = e.phase < 2 ? e.max * (0.66 - e.phase * 0.33) - 1 : 0; if (e.hp - dmg < stop && e.phase < 2) dmg = Math.max(0, e.hp - stop) } e.hp -= dmg; const y = e.fly ? e.fly : e.type === 'boss' ? 2 : 1.1;
  if (blast) hitFX(e.x, y, e.z, dx, dz, e.D.alien, true); else if (Math.random() < 0.35) (e.D.alien ? FX.ichor : FX.blood).add(e.x + dx * rnd(0.6, 1.6), e.z + dz * rnd(0.6, 1.6), rnd(0.6, 1.1));  /* 0.14.0 a round's own spark is thrown where it lands (game.js scan) */
  /* 0.8.0 every hit reads: a jolt back through the whole body (Dead Man's Hand flinch), plus a short stagger */
  if (e.type !== 'boss') { e.jolt = Math.min(0.9, (e.jolt || 0) + (G_HS() ? 0.55 : 0.35) * Math.min(1.5, kb)); e.flinch = Math.max(e.flinch, 0.12) }
  if (e.type !== 'boss') { e.vx += dx * 1.6 * kb; e.vz += dz * 1.6 * kb; if (Math.random() < (kb > 1 ? 0.6 : 0.3) && e.state === 'move' && !e.c.gore) { e.flinch = 0.18; if (e.c.acts.hit) play(e.c, 'hit', { once: true, ts: 2.2, fade: 0.05 }) } }
  if (e.state === 'wind' && e.D.mark) { e.state = 'move'; e.cool = Math.max(e.cool, 0.9) }  /* 0.15.0 a hit breaks the attack */
  if (e.state === 'wind' && e.type === 'trooper' && Math.random() < 0.5) { e.state = 'move'; e.cool = 0.8 }  // a hit breaks the aim
  impact(e.type === 'drone' ? 'metal' : e.type !== 'boss' && G_HS() ? 'head' : 'flesh', e.x, e.z);
  if (e.hp <= 0) kill(e, dx, dz, blast); else if (blast && e.c.horde) { e.zn = null; reel(e, dx, dz, true) }
}
function kill(e, dx, dz, blast) {
  e.alive = false; e.dead = 0; P.kills++; hitStop(blast ? e.D.horde ? 0.012 : 0.06 : e.D.horde ? e.lw === 'rifle' ? 0.035 : 0.015 : 0.06);  /* 0.8.0 Dead Man's Hand kill stop */ HOOK.onKill(e, blast);  // 0.29.0: a horde kill barely stops the clock (a minigun into 200 would be slow motion)
  const c = e.c; e.kx = dx * (blast ? 7 : 4); e.kz = dz * (blast ? 7 : 4); if (e.fwd) { e.kx *= 0.3; e.kz = Math.abs(e.kz) * 0.3 }
  /* 0.27.0 a body comes in two only for a heavy gun up close, a bit less than half the time (any second body shot used to do it) */
  { const heavy = e.lw === 'hmg' || e.lw === 'shotgun', body = e.zn === 'chest' || e.zn === 'gut'; e.blow = blast ? Math.random() < 0.28 : heavy && body && Math.random() < (Math.hypot(e.x - P.x, e.z - P.z) < 5 ? 0.45 : 0.12) } e.ky = blast ? rnd(4, 7) : 0; e.spin = blast ? rnd(-8, 8) : 0;
  { const v = { walker: 'zdie', horde: 'zdie', runner: 'rshriek', trooper: 'adie1', boss: 'roar' }[e.type]; if (v) snd(v, { vol: e.type === 'boss' ? 1 : 0.55, x: e.x, z: e.z, gap: 0.08, max: 3, rate: e.type === 'runner' ? 0.8 : 1 }) }
  /* 0.16.0 a horde zombie whose head is about to burst swaps to a full body for it, while some are spare */
  if (c.horde && !blast && (e.zn === 'head' || e.blow) && HFULL[e.key] && (POOL[HFULL[e.key]] || []).length > 4) promote(e);
  if (c.horde && e.c === c) hordeFall(e, blast);
  if (e.c.gore) return void gutKill(e, dx, dz, blast);
  if (blast && e.type !== 'boss') chunks(e.x, 1, e.z, dx, dz, TOUCH ? 5 : 12, 1.4), burst(e.x, 1.1, e.z, dx, dz, 1.3);
  dropLoot(e, dx, dz) }
/* 0.37.0 no two next to each other fall alike: a fall that fits where it was hit and is not one of the last two, at its own speed, turned by the round, some of them reeling for a moment first.
   They also melt at different times, so a heap never vanishes in one go */
const HFALL = { head: ['dieHead', 'dieB', 'dieF', 'dieR'], chest: ['dieB', 'dieR', 'dieF', 'die', 'dieL', 'dieHead'], gut: ['dieF', 'die', 'dieB'], armL: ['dieL', 'dieB', 'die'], armR: ['dieR', 'dieB', 'die'], legL: ['die', 'dieF', 'dieL'], legR: ['die', 'dieF', 'dieR'] }, LASTF = [];
/* a phone carries fewer clips (horde.js): choose only from what is there */
if (TOUCH) { const no = /^(stagF|gut|dieF|dieL)$/; for (const T of [HFALL, HREACT]) for (const k in T) { T[k] = T[k].filter(c => !no.test(c)); for (const c of T === HFALL ? ['die', 'dieB', 'dieR'] : ['hit', 'stagL', 'stagR']) if (T[k].length < 3 && !T[k].includes(c)) T[k].push(c) } }
function hordeFall(e, blast) { const zn = blast ? 'chest' : e.zn || 'chest', L = HFALL[zn] || HFALL.chest, M = L.filter(k => !LASTF.includes(k)), P0 = M.length ? M : L, k = P0[Math.min(P0.length - 1, Math.random() * Math.random() * P0.length * 1.3 | 0)]; LASTF.push(k); if (LASTF.length > 2) LASTF.shift();
  e.dk = k; e.dr = k === 'die' ? rnd(1.05, 1.5) : rnd(1.5, 2.25); e.d0 = rnd(0, 0.07); e.sw = rnd(-2.8, 2.8); e.again = true; e.kx *= rnd(0.5, 1.5); e.kz *= rnd(0.5, 1.5); e.dead = -rnd(0, 0.9);
  if (!blast && zn !== 'head' && Math.random() < 0.45) { e.fd = rnd(0.1, 0.36); const R = HREACT[zn] || HREACT.chest; e.hk = R[Math.random() * R.length | 0]; e.hr = rnd(1.6, 2.1) } else e.fd = 0 }
const DIE = { head: ['dieHead', 'dieB', 'dieF', 'dieHead'], chest: ['dieB', 'dieHead', 'dieF2'], gut: ['dieF', 'dieF2'], armL: ['dieL'], armR: ['dieR'], leg: ['dieF'] };
/* 0.22.0 (Jacob: "when the torso blows out, the rest of the body has to go limp, not have a lingering animation"): the death clips open with a stagger. Limp skips it: straight to where the knees go */
const SLUMP = { dieHead: 0.42, dieB: 0.46, dieF: 0.5, dieF2: 0.5, dieL: 0.3, dieR: 0.42 };
function gutKill(e, dx, dz, blast) { const c = e.c, k = c.t.key, zn = blast ? null : e.zn || 'chest', arm = zn && /arm|fore/.test(zn), body = zn === 'chest' || zn === 'gut', big = e.lw === 'hmg' || e.lw === 'shotgun';
  const top = e.blow && !e.crawl && cutTop(c, k, dx, dz, blast ? 1.5 : big ? 1.25 : 1), limp = top || body || blast; if (top) { e.kx *= 0.35; e.kz *= 0.35 }
  if (top) ; else if (blast) { for (const p of ['head', 'armL', 'armR', 'legL', 'legR']) if (Math.random() < 0.25) cutPart(c, k, p, dx, dz, 1.6); burst(e.x, 1.1, e.z, dx, dz, 1.5) }
  else if (zn === 'head') cutPart(c, k, 'head', dx, dz, 1.1, Math.random() < 0.4);
  else { const H = hitBones(c), b = H && H[arm || /leg|thigh/.test(zn) ? 'chest' : zn]; if (b) { b.getWorldPosition(_wp3); if (!(e.tw > 1)) wound(c, b, _wp3.x - dx * 0.13, _wp3.y, _wp3.z - dz * 0.13, 0.09); burst(_wp3.x, _wp3.y, _wp3.z, dx, dz, 1.15); chunks(_wp3.x, _wp3.y, _wp3.z, dx, dz, 8) } snd('gore', { vol: 0.5, x: e.x, z: e.z, gap: 0.05, max: 3 }) }
  /* sometimes the body has not heard the news: headless, it staggers on for a moment before it drops */
  const d = Math.hypot(e.x - P.x, e.z - P.z), walk = zn === 'head' && !e.crawl && !e.fwd && !e.st && d > 2.6 && Math.random() < 0.28 && c.acts.stumble;
  const L = e.fwd ? ['dieF', 'dieF2'] : top ? ['dieHead', 'dieF2', 'dieHead'] : DIE[arm ? 'arm' + SIDE(zn) : !zn ? 'chest' : /leg|thigh/.test(zn) ? 'leg' : zn], die = L[Math.random() * L.length | 0], fall = () => { if (e.crawl) { if (c.cur) c.cur.setEffectiveTimeScale(0) } else { play(c, c.acts[die] ? die : 'die', { once: true, fade: limp ? 0.1 : 0.07, ts: limp ? 2.5 : die === 'dieHead' ? 2.1 : 2.3 }); if (limp && SLUMP[die] && c.cur) c.cur.time = c.cur.getClip().duration * SLUMP[die] } };
  if (walk) { e.dead = -0.95; e.kx = -dx * 1.1; e.kz = -dz * 1.1; play(c, 'stumble', { fade: 0.08, ts: 1.7 }); later(0.95, () => { if (EN.includes(e)) { e.kx = dx * 1.5; e.kz = dz * 1.5; fall() } }) } else fall();
  later(walk ? 1.9 : 1, () => { if (EN.includes(e)) FX.pool.add(c.root.position.x + dx * 0.4, c.root.position.z + dz * 0.4, rnd(0.9, 1.5)) }); dropLoot(e, dx, dz, true) }
function dropLoot(e, dx, dz, posed = false) { const c = e.c;
  (e.D.alien ? FX.ichor : FX.blood).add(e.x + dx, e.z + dz, rnd(0.9, 1.4));
  if (e.type === 'drone') { explosion(e.x, e.z, 0.55, { debris: false }); HOOK.blast(e.x, e.z, 2.5, 30) }
  if (!posed && c.acts.die) play(c, 'die', { once: true, fade: 0.08, ts: 1.3 });
  // drops
  /* Dead Aim 0.2.1 (Jacob: "powerups need to drop a lot less... there has to be a cooldown"): heavy guns come only from the beat's crate, never from kills,
     and health or a frag drops at most once every 14 s (15 s after a heavy gun is taken), one on the street at a time */
  if (DROPCD.t > 0) return;
  if (e.D.horde && Math.random() < 0.8) return;  // 0.29.0: a fifth of the usual drops, or 300 kills would carpet the street
  // 0.34.0 (Jacob: "Too many powerups at once. We don't need the ammo drops"): the rifle never runs dry, so no ammo drops;
  // health and frags are rarer and at most two lie on the street at once (heavy weapons are not counted)
  if (PICK.some(p => p.kind !== 'gun')) return;
  const r = Math.random(); if (r < 0.05) drop('health', e.x, e.z); else if (r < 0.07) drop('frag', e.x, e.z); else return;
  DROPCD.t = 14;
}
// keep a falling or lying body on the street: the lowest joint rests 6 cm up (0.17.0; some death clips end in mid-air)
const _gb = new THREE.Vector3(), _gu = new THREE.Vector3();
export function groundBody(c, dt) { if (!c.bones) { c.bones = []; c.m.traverse(o => { if (o.isBone) c.bones.push(o) }) }
  c.root.updateMatrixWorld(true); let lo = 1e9; const R = c.root.position, U = _gu.set(0, 1, 0); if (c.root.rotation.x || c.root.rotation.z) U.applyQuaternion(c.root.quaternion); for (const b of c.bones) { const h = b.getWorldPosition(_gb).sub(R).dot(U); if (h < lo) lo = h }
  if (lo < 1e8) c.m.position.y -= (lo - 0.06) * Math.min(1, dt * 14) }
// ---------- enemy shots: fast visible bolts you can dodge ----------
const BOLTS = [];
function bolt(x, y, z, tx, tz, sp, dmg, col = [0.36, 1, 0.62]) { const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; BOLTS.push({ x, y, z, vx: dx / d * sp, vz: dz / d * sp, life: 1.2, dmg, col });
  FX.glow.add({ x, y, z, life: 0.06, s0: 1.1, s1: 0.6, c: col, a0: 0.5, a1: 0 }); snd('ashot', { vol: 0.5, x, z, gap: 0.04 }) }
function stepBolts(dt) {
  for (let i = BOLTS.length - 1; i >= 0; i--) { const b = BOLTS[i]; const ox = b.x, oz = b.z; b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
    FX.lines.add({ A: [ox - b.vx * 0.02, b.y, oz - b.vz * 0.02], B: [b.x, b.y, b.z], life: 0.05, w: 0.16, c: b.col });
    const sp = Math.hypot(b.vx, b.vz), hit = rayCover(ox, oz, b.vx / sp, b.vz / sp, sp * dt, b.y);
    if (hit) { sparks(ox + b.vx / sp * hit.t, b.y, oz + b.vz / sp * hit.t, 4, b.col, 5); if (hit.box.obj) hurtProp(hit.box.obj, b.dmg, false, HOOK); BOLTS.splice(i, 1); continue }
    if (Math.hypot(b.x - P.x, b.z - P.z) < 0.55 && !P.dead) { hurtPlayer(b.dmg, b.vx / sp, b.vz / sp); BOLTS.splice(i, 1); continue }
    if (b.life <= 0) BOLTS.splice(i, 1) }
}
export function hurtPlayer(dmg, dx = 0, dz = 0) {
  if (P.inv > 0 || P.dead) return; P.hp -= 1;  /* 0.15.0 lives: every hit costs one */ P.taken += 1; P.hurtT = 0.35; P.inv = 0.25; P.vx += dx * 4; P.vz += dz * 4;
  shake(0.25 + dmg / 60); snd('hurt', { vol: 0.7, gap: 0.15 }); hitFX(P.x, 1.2, P.z, dx, dz, false); HOOK.onPlayerHit(dmg);
  if (P.hp <= 0) { P.hp = 0; P.dead = true; play(P.c, Math.abs(angDiff(P.body || 0, Math.atan2(-dx, -dz))) < 1.6 ? 'R Death From The Front' : 'R Death From The Back', { once: true, fade: 0.1 }); HOOK.onPlayerDown() }
}

// ---------- the AI ----------
const SEP = 0.95;
/* 0.35.0 where the fight's picture points (set by the camera). Anyone on foot who comes near outside it walks round to the front, so nobody stands where you can't shoot them */
export const FRONT = { on: false, way: false, yaw: 0, half: 0.6 };
/* measured from the lens, not from your feet: the camera pushes in during a fight, and whoever stood level with it was out of the picture. It follows the field that leads to the ground in front
   of the lens, and so does seek() for as long as it is outside: with two goals (the front, then you) it walked to and fro beside you for up to 15 s */
function outside(e, k) { const dx = e.x - cam.position.x, dz = e.z - cam.position.z; return Math.abs(angDiff(FRONT.yaw, Math.atan2(dx, dz))) > FRONT.half * k }
function toFront(e) { if (!FRONT.way || Math.hypot(e.x - cam.position.x, e.z - cam.position.z) > 10 || !outside(e, e.fr ? 0.6 : 0.78)) { e.fr = false; return null }
  const f = flowDir(e.x, e.z, true); if (!f.x && !f.z) { e.fr = false; return null }  /* f.d is no test: hard by a wall it stands on a shut cell, and the way off it still counts */ e.fr = true; return [f.x, f.z, Math.max(e.sp, 4.2)] }
const FRU = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere(new THREE.Vector3(), 2.2);
/* 0.9.2 (Jacob, Dec 20, 2026: "those zombies look too low detail"): the instanced horde models are Major Invasion's, reduced for a
   top-down camera, and tear into spiky faces up close in first person. A horde zombie that comes within PROMO_R of the camera
   swaps to a full street-zombie rig (same AI, same hits; only the body changes), nearest first, up to PROMO_N at once. One that
   drifts back past PROMO_R + 4 m returns to the instanced crowd. The far crowd stays instanced, so the frame cost barely moves. */
const HFULL = { h_worker: 'worker', h_officer: 'officer', h_runner: 'runner' }, HBACK = { worker: 'h_worker', officer: 'h_officer', runner: 'h_runner' };
const PROMO_R = TOUCH ? 7 : 10, PROMO_N = TOUCH ? 14 : 64, _near = [], _ps = new THREE.Sphere(new THREE.Vector3(), 1);
function promoteNear() {
  if (nearReady()) return;  /* 0.12.0: the near horde is baked from the full models (horde.js), so no rig swap; this stays as the fallback */
  _near.length = 0;
  for (const e of EN) { if (!e.D.horde || !e.alive || e.state === 'rise') continue; const d = Math.hypot(e.x - P.x, e.z - P.z);
    _ps.center.set(e.x, 1, e.z); const seen = FRU.intersectsSphere(_ps);  /* only bodies in view need the detail */
    if (e.promo && (d > PROMO_R + 4 || !seen)) { demote(e); continue } if (!seen) continue; if (d < PROMO_R + 4 && (e.promo || (d < PROMO_R && TPL[HFULL[e.key]]))) { e.pd = d; _near.push(e) } }
  if (!_near.length) return;
  /* the nearest PROMO_N get full bodies, whatever they are doing (the front row is nearly always mid-swipe); a full body further
     out gives its place to a nearer one only when 0.6 m behind the cut, so bodies don't flip back and forth at the edge */
  _near.sort((a, b) => a.pd - b.pd);
  const cut = _near[Math.min(PROMO_N, _near.length) - 1].pd; let n = 0;
  for (let i = PROMO_N; i < _near.length; i++) { const e = _near[i]; if (e.promo && e.pd > cut + 0.6) demote(e) }
  for (const e of EN) if (e.promo && e.alive) n++;
  for (let i = 0; i < Math.min(PROMO_N, _near.length) && n < PROMO_N; i++) if (!_near[i].promo) { promote(_near[i]); n++ }
}
function promote(e) { const k = HFULL[e.key], c = getRig(k);
  c.root.position.set(e.x, FLOOR.y(e.x, e.z), e.z); c.root.rotation.set(0, e.face, 0);
  if (c.mx) { c.mx.stopAllAction(); c.cur = null; if (e.state === 'wind' && c.acts.attack) play(c, 'attack', { once: true, ts: 1.6, fade: 0 }); else { play(c, 'run', { fade: 0 }) || play(c, 'walk', { fade: 0 }); c.mx.setTime(rnd(0, 1)) } }
  e.c = c; e.key = k; e.promo = true; e.ha = null }
function demote(e) { freeRig(e.key, e.c); e.key = HBACK[e.key]; e.c = hordeBody(e);
  e.c.root.position.set(e.x, 0, e.z); e.c.root.rotation.set(0, e.face, 0); e.promo = false; e.ha = null; e.fl = 0; e.flOn = false; e.jolt = 0 }
export function stepEnemies(dt, sdt) {
  stepBolts(sdt); stepNades(sdt); stepRockets(sdt);
  cam.updateMatrixWorld(); FRU.setFromProjectionMatrix(_pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  // separation through a coarse spatial hash
  const H = new Map(); for (const e of EN) if (e.alive && !e.fly) { const k = ((e.x + 50) / 2 | 0) * 100 + ((e.z + 50) / 2 | 0); (H.get(k) || H.set(k, []).get(k)).push(e) }
  let animN = 0;
  promoteNear();
  for (let i = EN.length - 1; i >= 0; i--) { const e = EN[i], c = e.c; bodyHit(e, sdt);
    if (!e.alive) { e.dead += dt; if (e.cl) { const q = e.cl; if (!q.f) { const near = q.s0 < q.split; q.f = { x: e.x, y: c.root.position.y, z: e.z, t: 0, g: near ? q.ny : null, p: c.m.rotation.x }; const s = near ? Math.min(q.ns, q.s0) : Math.max(q.fs, q.s0); q.tx = q.ax + q.ux * s; q.tz = q.az + q.uz * s; e.kx = e.kz = 0 }
        /* shot on the way over: it drops off the side it was on, far enough out that no part of it lies through the boards */
        q.f.t += dt; const g0 = q.f.g ?? FLOOR.y(q.tx, q.tz), k = Math.min(1, q.f.t / Math.max(0.3, Math.sqrt(Math.max(0, q.f.y - g0) / 7))); e.x = q.f.x + (q.tx - q.f.x) * k; e.z = q.f.z + (q.tz - q.f.z) * k; c.root.position.set(e.x, g0 + (q.f.y - g0) * (1 - k * k), e.z); c.m.rotation.x = q.f.p * (1 - k); if (k >= 1) e.cl = null }
      else if (e.ky || e.kx) { c.root.position.x += e.kx * dt; c.root.position.z += e.kz * dt; e.kx *= Math.exp(-dt * 4); e.kz *= Math.exp(-dt * 4);
        if (e.ky) { e.ky -= 20 * dt; const g0 = FLOOR.y(c.root.position.x, c.root.position.z); c.root.position.y = Math.max(g0, c.root.position.y + e.ky * dt); c.root.rotation.x += e.spin * dt * 0.3; if (c.root.position.y <= g0 && e.ky < 0) { e.ky = 0; e.spin = 0; c.root.rotation.x = 0 } } }
      if (e.fly && c.root.position.y > 0) c.root.position.y = Math.max(0, c.root.position.y - dt * 6);
      /* 0.22.0 (Jacob: "can dead bodies melt into the ground instead of blinking?"): it lies for 3 s, then its flesh runs, it flattens into a spreading pool and is gone */
      if (e.dead > 3) { const k = clamp((e.dead - 3) / 2.1, 0, 1), m = k * k * (3 - 2 * k); if (!e.melt) { e.melt = 1; FX.pool.add(c.root.position.x, c.root.position.z, rnd(1.5, 1.9)) } if (c.gore) c.gore.u.uMe.value = k; c.root.scale.set(1 + 0.16 * m, 1 - 0.93 * m, 1 + 0.16 * m) }
      if (e.dead < 1.8 && !e.cl && !e.fly && e.type !== 'boss') clearWall(c.root.position);
      if (e.hop) { const y0 = FLOOR.y(e.x, e.z), r = c.root.position; if (!e.ky) r.y = Math.max(y0, r.y - dt * 3); if (r.y <= y0 + 0.01) e.hop = null }  /* shot on the sill: it drops off it */
      if (c.mx && e.dead < 2.5) { c.mx.update(sdt); if (!e.fly && !e.ky) groundBody(c, sdt); stepKicks(c, sdt) }
      if (e.dead > 5.1) { freeRig(e.key, c); EN.splice(i, 1) } continue }
    const D = e.D, dx = P.x - e.x, dz = P.z - e.z, dist = Math.hypot(dx, dz) || 0.01, ux = dx / dist, uz = dz / dist;
    e.t += sdt; e.cool -= sdt; e.flinch -= sdt;
    /* Dead Aim 0.4.2: a body in the street getting up (its death clip played backwards); it can be shot, but does not move or swipe */
    if (e.state === 'rise') { if (c.mx) c.mx.update(sdt); stepKicks(c, sdt); if (e.D.horde && !e.stay) { const k = Math.max(0, e.rise) / (e.riseD || 1); e.sit = k * k * (3 - 2 * k); e.ry = 0 } c.root.position.set(e.x, FLOOR.y(e.x, e.z) - (e.sit || 0), e.z); c.root.rotation.y = e.face;  /* 0.30.0 sit: sunk behind a theatre seat */
      if (!e.lie && (e.rise -= sdt) <= 0) { e.state = 'move'; e.cool = 0.7; if (c.mx) play(c, 'walk', { fade: 0.3 }) } continue }
    // voices (0.17.0): each type has its own, spaced out and capped so a horde murmurs instead of droning; the boss stomps
    e.vox = (e.vox ?? Math.random() * 6) - sdt;
    if (e.vox <= 0 && dist < 26) { e.vox = 4 + Math.random() * 6; const v = { walker: 'zmoan', horde: Math.random() < 0.3 ? 'rshriek' : 'zmoan', runner: 'rshriek', trooper: 'agrowl', drone: 'dalert' }[e.type]; if (v) snd(v, { vol: 0.42, x: e.x, z: e.z, gap: 0.5, max: 2, rate: e.key === 'cop' ? 0.9 : 1 }) }
    if (e.type === 'boss' && Math.hypot(e.vx, e.vz) + (e.state === 'move' || e.state === 'charge' ? 1 : 0) > 0.5) { e.step = (e.step ?? 0) - sdt; if (e.step <= 0) { e.step = e.state === 'charge' ? 0.36 : 0.62; snd('bstep', { vol: 0.8, x: e.x, z: e.z, gap: 0.2 }) } }
    if (e.cl && stepOver(e, sdt)) { if (c.mx) c.mx.update(sdt); stepKicks(c, sdt); continue }
    if (e.hop && stepHop(e, sdt)) continue;
    let mvx = 0, mvz = 0, sp = e.sp; const RB = STAIRS.has(LV.cur) ? onStair(e) : null;
    const brain = BRAIN[e.type]; const r = brain(e, sdt, dist, ux, uz); if (r) { mvx = r[0]; mvz = r[1]; sp = r[2] ?? sp }
    if (FRONT.on && !RB && !e.crawl && !e.fly && !e.out && e.state === 'move' && e.type !== 'boss') { const f = toFront(e); if (f) { mvx = f[0]; mvz = f[1]; sp = f[2] } } else e.fr = false;
    /* 0.20.0 the further out it is, the faster it comes: a pack closes in from the dark, then slows to a shamble near you */
    if (e.state === 'move' && !e.crawl && dist > 6) sp *= Math.min(e.D.horde ? 1.5 : e.type === 'runner' ? 1.3 : 2.2, 1 + (dist - 6) * 0.2);  /* 0.27.0 from 6 m out, was 9: they are on you sooner */ if (e.hidK && e.state === 'move' && !e.crawl) sp = Math.max(sp, e.hurry || 4.2);  /* still behind the corner: it hurries, so the way in never stands empty */
    if (RB) { mvx = RB[0]; mvz = RB[1]; if (!e.crawl) { sp = Math.max(sp, 3.6); if (c.mx && !(e.hold > 0) && e.state === 'move') play(c, 'run', { fade: 0.2 }) } }  /* 0.21.0 on the stairs there is one way to go: straight down, at a run */
    if (e.flinch > 0) sp *= 0.25; if ((e.hold = (e.hold || 0) - sdt) > 0) { mvx = mvz = 0 }  /* 0.16.0 a body that is reeling goes where the round sent it */
    // steer: blend toward the wanted velocity, plus separation
    let sx = 0, sz = 0; if (!e.fly) { const k0 = ((e.x + 50) / 2 | 0) * 100 + ((e.z + 50) / 2 | 0);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = H.get(k0 + a * 100 + b); if (!L) continue; for (const o of L) { if (o === e) continue; const ox = e.x - o.x, oz = e.z - o.z, d = ox * ox + oz * oz, R = e.r + o.r + 0.1; if (d < R * R && d > 1e-4) { const dd = Math.sqrt(d); sx += ox / dd * (R - dd); sz += oz / dd * (R - dd) } } } }
    const k = 1 - Math.exp(-sdt * 8); e.vx += (mvx * sp - e.vx) * k; e.vz += (mvz * sp - e.vz) * k;
    if (RB) { if (RB[0]) { sz = 0; e.vz = 0 } else { sx = 0; e.vx = 0 } }
    e.x += (e.vx + sx * 6) * sdt; e.z += (e.vz + sz * 6) * sdt; if (!e.fly) collide(e, e.D.horde ? e.r : e.r + 0.08, e.type === 'boss' ? 1.2 : 0);
    /* 0.12.1 (Jacob, Review 1: "clipped and no good"): the crowd and the lunges pushed zombies into the camera, where the near plane
       slices their heads open. Nothing on foot comes closer than 1.2 m; every reach is 1.55 m or more, so swipes still land */
    if (!e.fly) { const near = e.type === 'boss' ? 3.4 : e.D.horde ? Math.max(1.5, P.line - 0.6) : 1.2, qx = e.x - P.x, qz = e.z - P.z, qd = Math.hypot(qx, qz); /* 0.20.1 the Marauder too: its charge used to run right through you */ if (qd < near && qd > 1e-3) { e.x = P.x + qx / qd * near; e.z = P.z + qz / qd * near; const vr = (e.vx * qx + e.vz * qz) / qd; if (vr < 0) { e.vx -= vr * qx / qd; e.vz -= vr * qz / qd } } }
    if (!e.D.horde && !e.crawl && !e.fly && !RB && e.state === 'move' && !(e.hold > 0) && e.type !== 'boss') tryOver(e);
    if (e.D.horde && !RB && e.state === 'move' && !(e.hold > 0)) tryHop(e);
    const fx = e.state === 'move' && Math.hypot(e.vx, e.vz) > 0.5 && dist > 6 ? Math.atan2(e.vx, e.vz) : Math.atan2(ux, uz);
    e.face += clamp(angDiff(e.face, e.lure ? Math.atan2(e.lure.box.cx - e.x, e.lure.box.cz - e.z) : fx), -9 * sdt, 9 * sdt);  /* 0.31.0 lure: a car alarm they turn to */
    c.root.position.set(e.x, e.fly ? e.fly + Math.sin(e.t * 2 + e.wob) * 0.25 : FLOOR.y(e.x, e.z), e.z); c.root.rotation.y = e.face;
    // every on-screen enemy animates every frame; only off-screen ones update at half rate
    if (c.mx && c.cur && e.alive && e.state !== 'wind') { const cn = c.cur.getClip().name, a = c.cur; if (/^(Walk|Run|walk|run|Prowl)$/.test(cn) || cn === 'Run Fast') { const cs = a.getClip().userData && a.getClip().userData.speed; if (cs > 0.2) a.setEffectiveTimeScale(clamp(Math.hypot(e.vx, e.vz) / cs, 0.4, 2.4)) } }
    if (c.mx) { _sph.center.set(e.x, 1, e.z); const off = !FRU.intersectsSphere(_sph); if (!off || ((animN++ + (CLOCK.f | 0)) & 1)) c.mx.update(off ? sdt * 2 : sdt); stepKicks(c, sdt) }
  }
}
/* ---- 0.22.0 over, through and up things. One way of moving for all of it: a short list of keys along a line (how far, how high, how far it leans, which clip), run as one smooth curve, so no
   step of it starts or stops with a jerk (Jacob: "I like the jump, but it was interrupted"). s: metres along the line, 0 at the thing it crosses; p: lean, nose down is plus; fall: this stretch is a drop.
   vault: over a fence, a dumpster, a turnstile. thru: crawls in through a window ("they need to crawl through, not walk over"). ledge: hauls itself up off the tracks ("make them crawl up from the
   platform instead"). roof: over the top of the train and down its side ("some could be crawling over the top of the train") */
const PATH = {
  vault(h, H, s, q) { const u = (0.42 + h * 0.2) * q, d = Math.sqrt(Math.max(0.2, h - 0.42) / 7) + 0.05, a = H + 0.42; return { up: u, end: u + d + 0.42 * q, ns: -H - 1.15, fs: H + 1.15, split: 0, k: [
    { t: 0, s, y: 0, p: 0, c: 'climb', ts: 0.6 / u, f: 0.14 }, { t: u * 0.3, s: -a, y: 0.06 * h, p: 0 }, { t: u * 0.66, s: -a * 0.8, y: h * 0.5, p: 0.12, c: 'land', ts: 0.03, f: u * 0.32 }, { t: u, s: H * 0.2, y: Math.max(0.1, h - 0.4), p: 0.1 },
    { t: u + d, s: H + 0.72, y: 0, p: 0, fall: 1, c: 'land', ts: 1.7, keep: 1 }, { t: u + d + 0.42 * q, s: H + 0.8, y: 0, p: 0 }] } },
  thru(h, H, s, q) { return { end: 2.2 * q, ns: -1.25, fs: 1.1, split: 0, k: [
    { t: 0, s, y: 0, p: 0, c: 'crawl', ts: 1.8, f: 0.4 }, { t: 0.38 * q, s: -0.8, y: h * 0.5, p: -0.95 }, { t: 0.8 * q, s: -0.42, y: h * 0.93, p: -0.22 }, { t: 1.25 * q, s: 0.08, y: h + 0.02, p: 0.04 }, { t: 1.55 * q, s: 0.45, y: h * 0.86, p: 0.42, c: 'land', ts: 0.03, f: 0.28 },
    { t: 1.82 * q, s: 0.72, y: 0, p: 0, fall: 1, c: 'land', ts: 1.6, keep: 1 }, { t: 2.2 * q, s: 0.8, y: 0, p: 0 }] } },
  ledge() { return { end: 3.1, ns: -0.75, fs: 0.9, split: 0.1, ny: -1.3, k: [
    { t: 0, s: -0.72, y: -1.3, p: -0.7, c: 'crawl', ts: 1.7, f: 0 }, { t: 0.5, s: -0.56, y: -1.18, p: -1.2 }, { t: 1.1, s: -0.34, y: -0.78, p: -1.12 }, { t: 1.6, s: 0.08, y: -0.2, p: -0.55 }, { t: 2, s: 0.55, y: 0, p: 0 }, { t: 2.65, s: 1.2, y: 0, p: 0, c: 'walk', ts: 1, f: 0.45 }, { t: 3.1, s: 1.55, y: 0, p: 0 }] } },
  roof(h) { return { end: 4, ns: -1.6, fs: 1.7, split: -0.15, ny: h, k: [
    { t: 0, s: -3.2, y: h - 1.5, p: -1.25, c: 'crawl', ts: 1.8, f: 0 }, { t: 0.55, s: -3, y: h - 0.7, p: -1.1 }, { t: 1, s: -2.45, y: h + 0.06, p: -0.2 }, { t: 2.1, s: -0.95, y: h + 0.07, p: 0 }, { t: 2.6, s: -0.3, y: h - 0.03, p: 0.3 }, { t: 2.92, s: 0.3, y: h - 0.2, p: 0.75, c: 'land', ts: 0.03, f: 0.34 },
    { t: 3.52, s: 1.1, y: 0, p: 0, fall: 1, c: 'land', ts: 1.6, keep: 1 }, { t: 4, s: 1.2, y: 0, p: 0 }] } } };
function onPath(e, P0, ax, az, ux, uz, box) { e.cl = Object.assign(P0, { ax, az, ux, uz, box, t: 0, i: -1, s0: P0.k[0].s, off: 0 }); P0.ny ??= null; e.vx = e.vz = 0; e.kx = e.kz = 0; e.state = 'move'; unkick(e.c); if (e.c.kicks) e.c.kicks.length = 0; e.jolt = 0; e.ry = undefined; return true }
/* a zombie that comes in by the tracks or over the train: x, z is the point on the edge it crosses, and it comes out along +z */
export function comeIn(e, kind, x, z, h = 0) { onPath(e, PATH[kind](h), x, z, 0, 1, null); e.face = 0; stepOver(e, 0) }
/* 0.34.0 the crowd goes over a low sill: up on it, across and down, one behind another. They have no skeleton to pose, so it is a path and a lean */
function tryHop(e) { for (const b of W.boxes) { if (!b.climb || !b.on || b.ramp || b.shut || b.h < 0.25 || b.h > 0.8) continue; const dx = e.x - b.cx, dz = e.z - b.cz, R = b.hx + b.hz + 0.7; if (Math.abs(dx) > R || Math.abs(dz) > R) continue;
    const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, ax = b.hx < b.hz, u = ax ? lx : lz, v = ax ? lz : lx, H = ax ? b.hx : b.hz, half = Math.max(0, (ax ? b.hz : b.hx) - 0.35); if (Math.abs(u) - H > 0.5 || Math.abs(v) > half + 0.45) continue;
    const vx = e.vx * b.c - e.vz * b.s, vz = e.vx * b.s + e.vz * b.c, sd = Math.sign(u) || 1; if ((ax ? vx : vz) * sd > -0.25) continue; const side = clamp(v, -half, half);
    if (EN.some(o => o !== e && o.alive && o.hop && o.hop.b === b && o.hop.t < 0.5 && Math.abs(o.hop.v - side) < 0.6)) { e.hold = 0.1; return }
    const q = -sd * (H + 0.62), px = ax ? q : side, pz = ax ? side : q; e.hop = { b, v: side, t: 0, d: rnd(0.62, 0.84), h: b.h, x0: e.x, z0: e.z, x1: b.cx + px * b.c + pz * b.s, z1: b.cz - px * b.s + pz * b.c }; if (e.state === 'wind') e.state = 'move'; snd('flesh', { vol: 0.25, x: e.x, z: e.z, gap: 0.2, rate: 0.6 }); return } }
const sm01 = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k) };
function stepHop(e, dt) { const q = e.hop; q.t += dt / q.d; const u = Math.min(1, q.t), nx = q.x0 + (q.x1 - q.x0) * u, nz = q.z0 + (q.z1 - q.z0) * u; e.vx = (nx - e.x) / Math.max(dt, 1e-3); e.vz = (nz - e.z) / Math.max(dt, 1e-3); e.x = nx; e.z = nz; e.lost = e.stuck = 0; e.jolt = -1.7 * Math.sin(Math.PI * u);
  e.face += clamp(angDiff(e.face, Math.atan2(q.x1 - q.x0, q.z1 - q.z0)), -9 * dt, 9 * dt); e.c.root.position.set(e.x, FLOOR.y(e.x, e.z) + (q.h + 0.03) * sm01(u / 0.4) * (1 - sm01((u - 0.55) / 0.45)), e.z); e.c.root.rotation.y = e.face; if (u >= 1) { e.hop = null; e.jolt = 0 } return true }
/* 0.35.0 one that has just crossed a thing does not cross it again for 2.5 s: the ground it wanted was level with the seat row, so it vaulted the same row back and forth, 15 s beside the picture */
function tryOver(e) { if (FRONT.on && e.oc >= 2) return false;  /* 0.35.0 outside the picture for 2 s: no new climb, or the clock that brings it back (it waits for a climb to end) never gets its turn */
  for (const b of W.boxes) { if (!b.climb || !b.on || b.ramp || b.shut || b.h < 0.4 || FRONT.on && b === e.ovB && CLOCK.t < e.ovT) continue; const dx = e.x - b.cx, dz = e.z - b.cz, R = b.hx + b.hz + 0.7; if (Math.abs(dx) > R || Math.abs(dz) > R) continue;
    const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, vx = e.vx * b.c - e.vz * b.s, vz = e.vx * b.s + e.vz * b.c, ox = Math.abs(lx) - b.hx, oz = Math.abs(lz) - b.hz, ax = ox > oz; if ((ax ? ox : oz) > 0.45 || (ax ? oz : ox) > 0.12) continue;
    const sd = Math.sign(ax ? lx : lz) || 1, v = ax ? vx : vz; if (v * sd > -0.25) continue; const H = ax ? b.hx : b.hz, half = (ax ? b.hz : b.hx) - 0.4; let side = clamp(ax ? lz : lx, -Math.max(0, half), Math.max(0, half));
    /* one body to a place: the next one along shuffles sideways to a free stretch, or waits its turn */
    const L = EN.filter(o => o !== e && o.alive && o.cl && o.cl.box === b).map(o => o.cl.side); const free = q => Math.abs(q) <= Math.max(0, half) && L.every(o => Math.abs(o - q) > 0.85); if (!free(side)) { let f = null; for (let k = 1; k < 9 && f === null; k++) for (const g of [k * 0.3, -k * 0.3]) if (free(side + g)) { f = side + g; break } if (f === null || Math.abs(f - side) > 1) { e.hold = 0.25; e.vx = e.vz = 0; return true } side = f }
    const ux = ax ? -sd * b.c : -sd * b.s, uz = ax ? sd * b.s : -sd * b.c, px = ax ? 0 : side, pz = ax ? side : 0, s = -Math.abs(ax ? lx : lz), q = e.type === 'runner' ? 0.8 : 1;
    onPath(e, PATH[b.thru ? 'thru' : 'vault'](b.h, H, s, q), b.cx + px * b.c + pz * b.s, b.cz - px * b.s + pz * b.c, ux, uz, b); e.ovB = b; e.ovT = CLOCK.t + 2.5 + e.cl.end; e.cl.side = side; e.cl.dx = e.x - (e.cl.ax + ux * s); e.cl.dz = e.z - (e.cl.az + uz * s); snd('flesh', { vol: 0.3, x: e.x, z: e.z, gap: 0.15, rate: 0.6 }); return true } return false }
const herm = (K, i, n, t) => { const a = K[i], b = K[i + 1], h = b.t - a.t, k = clamp((t - a.t) / h, 0, 1), m = j => { if (j === 0 || j === K.length - 1 || K[j].fall || K[j + 1] && K[j + 1].fall && n !== 's') return j === 0 ? 0 : (K[j][n] - K[j - 1][n]) / (K[j].t - K[j - 1].t) * (K[j].fall ? 0 : 1); const p = K[j - 1], q = K[j + 1]; return (q[n] - p[n]) / (q.t - p.t) }, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a[n] + (k3 - 2 * k2 + k) * h * m(i) + (3 * k2 - 2 * k3) * b[n] + (k3 - k2) * h * m(i + 1) };
function stepOver(e, dt) { const q = e.cl, c = e.c, K = q.k; q.t += dt; e.lost = e.stuck = 0; e.hold = e.flinch = 0; let i = 0; while (i < K.length - 2 && q.t >= K[i + 1].t) i++;
  while (q.i < i) { const k = K[++q.i]; if (k.fall) { dust(e.x, e.z); snd('flesh', { vol: 0.25, x: e.x, z: e.z, rate: 0.7, gap: 0.1 }) } if (!k.c || !c.mx) continue; if (k.keep && c.cur === c.acts[k.c]) c.cur.setEffectiveTimeScale(k.ts); else play(c, k.c, { once: k.c === 'land' || k.c === 'climb', fade: k.f || 0, ts: k.ts }) }
  const t = Math.min(q.t, K[K.length - 1].t), s = q.s0 = herm(K, i, 's', t), p = herm(K, i, 'p', t), B = K[i + 1], kf = clamp((t - K[i].t) / (B.t - K[i].t), 0, 1), y = B.fall ? K[i].y + (B.y - K[i].y) * (0.25 * kf + 0.75 * kf * kf) : herm(K, i, 'y', t), sl = q.dx === undefined ? 0 : Math.max(0, 1 - q.t / 0.35);
  e.x = q.ax + q.ux * s + (q.dx || 0) * sl; e.z = q.az + q.uz * s + (q.dz || 0) * sl; e.face += clamp(angDiff(e.face, Math.atan2(q.ux, q.uz)), -10 * dt, 10 * dt); c.m.rotation.x = p;
  c.root.position.set(e.x, (y > -0.01 ? FLOOR.y(e.x, e.z) : 0) + y, e.z); c.root.rotation.y = e.face;
  if (q.t >= q.end) { e.cl = null; c.m.rotation.x = 0; e.cool = Math.max(e.cool, 0.4); if (e.crawl) play(c, 'crawl', { fade: 0.2 }); else play(c, e.type === 'runner' ? 'run' : 'walk', { fade: 0.28 }) } return true }
/* 0.22.0 (Jacob: "clip"): a body falls clear of walls and fences, never half through them */
function clearWall(p) { for (const b of W.boxes) { if (!b.on || b.ramp || b.h < 0.5 || Math.max(b.hx, b.hz) < 0.9) continue; const dx = p.x - b.cx, dz = p.z - b.cz, r = 0.95; if (Math.abs(dx) > b.hx + b.hz + r || Math.abs(dz) > b.hx + b.hz + r) continue; const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, qx = clamp(lx, -b.hx, b.hx), qz = clamp(lz, -b.hz, b.hz); let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez); if (d >= r || d < 1e-3) continue; const k = (r - d) / d * 0.14; ex *= k; ez *= k; p.x += ex * b.c + ez * b.s; p.z += -ex * b.s + ez * b.c } }
/* which way is down, if it stands on a stair or the landing over one */
const _rb = [0, 0];
/* 0.29.0 the officer's uniform repainted for the bosses (cloth, vest, how much blood): the Surgeon's washed-out greens with the vest as an apron soaked through, the Motorman's dark coat and filthy orange vest. The skin stays */
function uniform(m, C, V, gore) { const im = m.map && m.map.image; if (!im) return; const c = document.createElement('canvas'), w = c.width = Math.min(1024, im.width), h = c.height = Math.min(1024, im.height), x = c.getContext('2d', { willReadFrequently: true }); try { x.drawImage(im, 0, 0, w, h) } catch { return } const D = x.getImageData(0, 0, w, h), d = D.data, B = []; for (let i = 0; i < 90; i++) B.push([Math.random() * w, Math.random() * h, w * (0.008 + Math.random() ** 3 * 0.05)]);
  const S = new Float32Array(w * h); for (const [bx, by, r] of B) for (let j = Math.max(0, by - r | 0); j < Math.min(h, by + r); j++) for (let i = Math.max(0, bx - r | 0); i < Math.min(w, bx + r); i++) S[j * w + i] = Math.max(S[j * w + i], Math.min(1, 1.6 * (1 - Math.hypot(i - bx, j - by) / r) + 0.25 * Math.sin(i * 0.31) * Math.sin(j * 0.27)));
  for (let i = 0, q = 0; i < d.length; i += 4, q++) { const r = d[i], g = d[i + 1], b = d[i + 2], l = (r + g + b) / 3, s = Math.max(0, S[q]) * gore; if (b > r * 1.2 && b > 14) { const k = Math.min(1.7, 0.5 + l / 48); d[i] = C[0] * k * (1 - s) + 40 * s; d[i + 1] = C[1] * k * (1 - s) + 6 * s; d[i + 2] = C[2] * k * (1 - s) + 5 * s } else if (l < 62) { const k = 0.55 + l / 70; d[i] = V[0] * k; d[i + 1] = V[1] * k; d[i + 2] = V[2] * k } }
  x.putImageData(D, 0, 0); const t = m.map.clone(); t.image = c; t.needsUpdate = true; m.map = t; m.needsUpdate = true }
export const STAIRS = new Set(['subway', 'orpheum', 'dawn']);  /* stages with stairs somebody comes down */
function onStair(e) { if (e.type === 'boss') return null; let L = null; for (const b of W.boxes) { if (!b.ramp || Math.abs(e.x - b.cx) > b.hx + 0.35 || Math.abs(e.z - b.cz) > b.hz + 0.35) continue; if (b.ramp[0] || b.ramp[1]) { L = b; break } L = b } if (!L) return null;
  if (!L.ramp[0] && !L.ramp[1]) { const f = L; L = null; for (const b of W.boxes) if (b.ramp && (b.ramp[0] || b.ramp[1]) && Math.hypot(b.cx - f.cx, b.cz - f.cz) < (f.far || 6)) L = b; if (!L) return null }
  _rb[0] = -L.ramp[0]; _rb[1] = -L.ramp[1]; if (L.ramp[0]) e.z = clamp(e.z, L.cz - L.hz + 0.55, L.cz + L.hz - 0.55); else e.x = clamp(e.x, L.cx - L.hx + 0.55, L.cx + L.hx - 0.55); return _rb }
// walk the flow field, or go straight when the path is clear and close
function seek(e, dist, ux, uz) { if (FRONT.on && FRONT.way && e.type !== 'boss' && dist < 10 && !(seenNow(e) && clearWalk(e.x, e.z, P.x, P.z))) { const f = flowDir(e.x, e.z, true); if (f.d > 1.5 && (f.x || f.z)) return [f.x, f.z] }  /* 0.35.0 not in the picture, or something between: to the front, never to your side */
  if (dist < 7 && clearWalk(e.x, e.z, P.x, P.z)) return [ux, uz]; const f = flowDir(e.x, e.z); if (f.x || f.z) return [f.x, f.z]; return [ux, uz] }
export const CWIND = 1.2;  /* how long the Marauder winds up a charge */
const BRAIN = {
  walker(e, dt, dist, ux, uz) { return stand(e, dt, dist, ux, uz, false) },
  runner(e, dt, dist, ux, uz) { return stand(e, dt, dist, ux, uz, true) },
  /* 0.37.0 each keeps a line of its own on the way in: they came in single file, one hiding the next */
  horde(e, dt, dist, ux, uz) { const r = melee(e, dt, dist, ux, uz, true); if (!r || e.state !== 'move' || dist < 4.5 || e.stuck) return r; e.lane ??= rnd(-0.55, 0.55); const k = e.lane * Math.min(1, (dist - 4.5) / 4), x = r[0] - r[1] * k, z = r[1] + r[0] * k, l = Math.hypot(x, z) / (Math.hypot(r[0], r[1]) || 1) || 1; return [x / l, z / l, r[2]] },
  stalker(e, dt, dist, ux, uz) {
    if (e.state === 'move') { const [mx, mz] = seek(e, dist, ux, uz), w = Math.sin(e.t * 3 + e.wob) * 0.6; if (e.c.mx) play(e.c, 'run', { ts: 1.6 });
      if (dist < e.D.reach && dist > 3 && e.cool <= 0 && los(e.x, e.z, P.x, P.z)) { e.state = 'wind'; e.t = 0; e.tx = P.x + P.vx * 0.4; e.tz = P.z + P.vz * 0.4; snd('radio', { vol: 0.3, x: e.x, z: e.z }) }
      return [mx - mz * w, mz + mx * w] }
    if (e.state === 'wind') { const k = e.t / e.D.tell; ring(e.tx, e.tz, 1.6, k); FX.lasers.add({ A: [e.x, 0.15, e.z], B: [e.tx, 0.15, e.tz], life: CLOCK.h, w: 0.22, c: [0.36, 1, 0.62], a: 0.3 + 0.5 * k });
      if (e.t >= e.D.tell) { e.state = 'leap'; e.t = 0; e.lx = e.x; e.lz = e.z; snd('swish', { vol: 0.6, x: e.x, z: e.z }) } return [0, 0, 0] }
    if (e.state === 'leap') { const k = Math.min(1, e.t / 0.42); e.x = e.lx + (e.tx - e.lx) * k; e.z = e.lz + (e.tz - e.lz) * k; e.vx = e.vz = 0; e.c.root.position.y = Math.sin(k * Math.PI) * 1.6;
      if (k >= 1) { e.state = 'move'; e.cool = e.D.cool; dust(e.x, e.z); if (Math.hypot(P.x - e.x, P.z - e.z) < 1.6) hurtPlayer(e.D.dmg, ux, uz) } return [0, 0, 0] }
  },
  trooper(e, dt, dist, ux, uz) {
    const see = dist < 18 && los(e.x, e.z, P.x, P.z);
    if (e.state === 'move') { if (e.c.mx) play(e.c, dist > 15 || !see ? 'run' : 'walk', { ts: 1.1 });
      if (see && dist < e.D.reach && e.cool <= 0) { e.state = 'wind'; e.t = 0; snd('agrowl', { vol: 0.5, x: e.x, z: e.z, gap: 0.6, max: 2, rate: 1.1 }); return [0, 0, 0] }
      if (!see || dist > 13) return seek(e, dist, ux, uz);
      if (dist < 8) return [-ux, -uz, 2.2];
      const s = Math.sin(e.wob + e.t * 0.7) > 0 ? 1 : -1; return [-uz * s, ux * s, 1.6] }
    if (e.state === 'wind') { const k = e.t / e.D.tell; if (e.c.mx) play(e.c, 'shoot', { ts: 0.01 });
      const tx = P.x + P.vx * 0.15, tz = P.z + P.vz * 0.15; FX.lasers.add({ A: [e.x + ux * 0.6, 1.35, e.z + uz * 0.6], B: [tx, 1.2, tz], life: CLOCK.h, w: 0.04 + 0.07 * k, c: [0.36, 1, 0.62], a: 0.25 + 0.7 * k });
      if (!see) { e.state = 'move'; e.cool = 0.6 }
      if (e.t >= e.D.tell) { e.state = 'burst'; e.t = 0; e.burst = 3 } return [0, 0, 0] }
    if (e.state === 'burst') { if (e.t >= 0.12) { e.t = 0; e.burst--; bolt(e.x + ux * 0.7, 1.35, e.z + uz * 0.7, P.x + P.vx * 0.1 + rnd(-0.4, 0.4), P.z + P.vz * 0.1 + rnd(-0.4, 0.4), 34, e.D.dmg) }
      if (e.burst <= 0) { e.state = 'move'; e.cool = e.D.cool + rnd(0, 1) } return [0, 0, 0] }
  },
  drone(e, dt, dist, ux, uz) {
    const a = Math.atan2(e.x - P.x, e.z - P.z) + dt * 0.5, R = 9; const tx = P.x + Math.sin(a) * R, tz = P.z + Math.cos(a) * R, mx = tx - e.x, mz = tz - e.z, ml = Math.hypot(mx, mz) || 1;
    if (e.state === 'move') { if (e.cool <= 0 && dist < e.D.reach) { e.state = 'wind'; e.t = 0; snd('dcharge', { vol: 0.5, x: e.x, z: e.z }) } return [mx / ml, mz / ml] }
    if (e.state === 'wind') { const k = e.t / e.D.tell; FX.glow.add({ x: e.x, y: e.fly + 0.2, z: e.z, life: CLOCK.h, s0: 0.6 + k * 1.4, c: [0.36, 1, 0.62], a0: 0.5 + k * 0.5, a1: 0.5 });
      if (e.t >= e.D.tell) { e.state = 'move'; e.cool = e.D.cool + rnd(0, 1); bolt(e.x, e.fly, e.z, P.x, P.z, 26, e.D.dmg) } return [mx / ml * 0.3, mz / ml * 0.3] }
  },
  boss(e, dt, dist, ux, uz) {
    const c = e.c;
    if (e.state === 'move') { if (e.shown && e.hold > 0) return [0, 0, 0]; e.shown = false; play(c, 'walk', { ts: 1.1 });
      if (e.hp < e.max * (0.66 - e.phase * 0.33) && e.phase < 2) { e.phase++; e.state = 'roar'; e.t = 0; play(c, 'roar', { once: true }); snd('roar', { vol: 1 }); shake(0.5); HOOK.horde(e.x, e.z); return [0, 0, 0] }
      /* 0.23.0 a charge that ended short left him standing at 3.6 m, his weak spot over the top of the screen, for good: that near, he goes back to the open spot he came in at */
      if (dist < 6.8 && !(e.bk > 0)) e.bk = 0.8;  /* 0.24.0 was 5.2: arms up that near, his ring ran off the top of the screen */
      if ((e.bk = (e.bk || 0) - dt) > 0 && dist < 10) { const hx = (e.home ? e.home[0] : e.x - ux) - e.x, hz = (e.home ? e.home[1] : e.z - uz) - e.z, h = Math.hypot(hx, hz); if (h > 1 && (e.cool > 0 || !seenNow(e))) return [hx / h, hz / h, 2.6] }
      if (e.cool <= 0 && seenNow(e)) { if (dist > 5 && dist < 16 && Math.random() < 0.45) { e.state = 'cwind'; e.t = 0; e.cx = ux; e.cz = uz } else { e.state = 'throw'; e.t = 0; e.tx = P.x + P.vx * 0.9; e.tz = P.z + P.vz * 0.9; play(c, 'throw', { once: true, ts: 1.2 }) } return [0, 0, 0] }
      return dist < 7.4 ? [0, 0, 0] : seek(e, dist, ux, uz) }
    if (e.state === 'roar') { if (e.t > clipLen(c, 'roar') * 0.9) { e.state = 'move'; e.cool = 1.5 } return [0, 0, 0] }
    if (e.state === 'throw') { const k = e.t / tellOf(e); /* 0.24.0 no more red circles on the road: they read as targets and nothing was in them. The one ring on his weak point is the warning */
      if (e.t >= tellOf(e)) { e.state = 'move'; e.cool = e.D.cool * (e.phase ? 0.75 : 1); if (HOOK.hurl && HOOK.hurl(e)) return [0, 0, 0]; explosion(e.tx, e.tz, 1.1); HOOK.blast(e.tx, e.tz, 4, 32, null, false, true); FX.ichor.add(e.tx, e.tz, 3) } return [0, 0, 0] }
    if (e.state === 'cwind') { const cw = CWIND * DIFF.tell, k = e.t / cw;
      if (e.t >= cw) { e.state = 'charge'; e.t = 0; play(c, 'run', { ts: 1.4 }) || play(c, 'walk', { ts: 2.4 }); snd('roar', { vol: 0.7, rate: 1.1 }) } return [0, 0, 0] }
    if (e.state === 'charge') { if (Math.hypot(P.x - e.x, P.z - e.z) < 3.7 && !e.hitP) { e.hitP = true; hurtPlayer(e.D.dmg, e.cx, e.cz); e.t = 9; e.bk = 2.4 }  /* it hits, stops, and backs off down the street */
      if (e.t > 1.1) { e.state = 'move'; e.hitP = false; e.cool = e.D.cool; shake(0.3) } return [e.cx, e.cz, 13] }
  }
};
const _vs = new THREE.Sphere(new THREE.Vector3(), 0.01);
/* 0.20.0 seen = its chest is well inside the picture. Nobody starts a swing unseen, and one that leaves the picture drops the swing it had started */
const _vp = new THREE.Vector3(), seenNow = e => { _vp.set(e.x, e.crawl ? 0.5 : 1.25, e.z).applyMatrix4(cam.matrixWorldInverse); if (_vp.z > -0.3) return false; _vp.applyMatrix4(cam.projectionMatrix); return Math.abs(_vp.x) < 0.94 && Math.abs(_vp.y) < 1.1 };
const lostIt = e => { if (seenNow(e)) return false; e.state = 'move'; e.t = 0; e.cool = Math.max(e.cool, 0.5); return true };
const winding = () => { let n = 0; for (const o of EN) if (o.alive && o.state === 'wind') n++; return n };
/* 0.15.0 street zombies fight like the other shooters' crooks: come in, take a mark a few metres out where you can see all of them, wind up
   under a closing ring, then lunge. Shoot it before the ring closes and the lunge never comes. The horde still walks right up (melee, below) */
/* 0.16.0 side by side, as in House of the Dead: each street zombie takes its own place across the middle of the screen, never one behind another */
const SLOTS = [-0.3, 0.3, 0, -0.16, 0.16];
function slotOf(e) { if (e.slot === undefined || !(CLOCK.t < e.slT)) { e.slT = CLOCK.t + 1.5; const used = new Set(); for (const o of EN) if (o !== e && o.alive && o.slot !== undefined && !o.D.horde) used.add(o.slot); const m = cam.matrixWorld.elements, yaw = Math.atan2(-m[8], -m[10]); if (e.slot === undefined || used.has(e.slot)) { let b = 0, bd = 9; const a = angDiff(yaw, Math.atan2(e.x - P.x, e.z - P.z)); for (const s of SLOTS) { const d = Math.abs(a - s) + (used.has(s) ? 2 : 0); if (d < bd) { bd = d; b = s } } e.slot = b } }
  const m = cam.matrixWorld.elements; return Math.atan2(-m[8], -m[10]) + e.slot }
/* no legs left to stand on: it drags itself in and claws at you from the edge of view */
function crawler(e, dt, dist, ux, uz) { const c = e.c; if (e.state === 'lunge' || e.state === 'wind' && e.t > 9) e.state = 'move';
  if (e.state === 'move') { const vis = seenNow(e); if (vis) e.vis = (e.vis || 0) + dt; const near = P.low; /* 0.37.1 was 5.1 m everywhere: in Horde Night the lens hangs high, and it lay under the picture, clawing at you, where no shot could find it */ play(c, 'crawl', { ts: dist > near + 0.7 || dist < near - 0.1 ? 1.5 : 0.5 }); if (dist < near + 0.9 && e.cool <= 0 && vis && winding() < DIFF.wind) { e.state = 'wind'; e.t = 0; snd('zmoan', { vol: 0.5, x: e.x, z: e.z, rate: 0.9, gap: 0.25, max: 2 }) } return dist > near + 0.5 ? [ux, uz] : dist < near ? [-ux, -uz, 1.6] : [0, 0, 0]  /* nearer than this it is under the bottom edge of the view */ }
  if (lostIt(e)) return [0, 0, 0]; const T = tellOf(e) * 1.1; if (e.t >= T) { e.state = 'move'; e.cool = e.D.cool + 0.6; hurtPlayer(e.D.dmg, ux, uz); snd('flesh', { vol: 0.6 }) } return [0, 0, 0] }
/* 0.29.0 the screamer: a patient who keeps back. Two seconds in view, then the ring closes and it screams for more. Any hit stops the breath it was taking */
function screamer(e, dt, dist, ux, uz) { const c = e.c; if (e.state === 'lunge') e.state = 'move';
  if (e.state === 'wind') { if (e.t >= tellOf(e) * 1.5) { e.state = 'move'; e.cool = 7; e.sn = (e.sn || 0) + 1; snd('rshriek', { vol: 1, x: e.x, z: e.z, rate: 0.82 }); shake(0.3); HOOK.scream(e) } return [0, 0, 0] }
  if (seenNow(e)) e.vis = (e.vis || 0) + dt; if (e.vis > 2 && e.cool <= 0 && (e.sn || 0) < 3) { e.state = 'wind'; e.t = 0; if (c.acts.attack) play(c, 'attack', { once: true, ts: 0.9, fade: 0.1 }); return [0, 0, 0] }
  play(c, dist > 8.5 ? 'walk' : c.acts.idle ? 'idle' : 'walk', { ts: 0.8 }); return dist > 8.5 ? seek(e, dist, ux, uz) : [0, 0, 0] }
function stand(e, dt, dist, ux, uz, fast) {
  if (e.scr && !e.crawl) return screamer(e, dt, dist, ux, uz);
  if (e.crawl) return crawler(e, dt, dist, ux, uz);
  const c = e.c, M = Math.max(e.mk || (e.mk = e.D.mark + (Math.random() * 2 - 1) * 0.35), (P.line || 0) + 0.3);
  if (e.state === 'move') { const vis = seenNow(e); if (vis) e.vis = (e.vis || 0) + dt; const see = vis && los(e.x, e.z, P.x, P.z);
    if (see && dist < M + 0.45 && e.cool <= 0 && e.vis > DIFF.grace && winding() < DIFF.wind) { e.state = 'wind'; e.t = 0; e.sw = false; snd(fast ? 'rshriek' : 'zmoan', { vol: 0.5, x: e.x, z: e.z, rate: 1.1, gap: 0.25, max: 2 }) }
    if (!vis && dist < P.line) return [-ux, -uz, 2.2]; const back = see && dist < Math.max(M - 0.9, P.line - 0.1), hold = see && dist < M;
    if (c.mx && e.flinch <= 0) play(c, !hold && (fast || dist > 9 && e.key === 'cop') ? 'run' : 'walk', { ts: fast && !hold ? 1.2 : 1 });
    if (back) return [-ux, -uz, 1.7]; if (see && dist < M + 3) { const a = slotOf(e), gx = P.x + Math.sin(a) * (M - 0.1), gz = P.z + Math.cos(a) * (M - 0.1), tx = gx - e.x, tz = gz - e.z, l = Math.hypot(tx, tz); if (l < 0.12) return [0, 0, 0];
      /* 0.20.0 it goes straight to its place only when the ground between is clear; otherwise round by the open street */
      if (!blocked(gx, gz) && clearWalk(e.x, e.z, gx, gz)) return [tx / l, tz / l, hold ? Math.min(1.6, l * 3) : e.sp]; if (!hold) return seek(e, dist, ux, uz) }
    if (hold) { const s = Math.sin(e.wob + e.t * 0.8) > 0 ? 1 : -1; return [-uz * s, ux * s, 0.6] }
    return seek(e, dist, ux, uz) }
  if ((e.state === 'wind' || e.state === 'lunge') && lostIt(e)) return [0, 0, 0];
  if (e.state === 'wind') { const T = tellOf(e); if (!e.sw && e.t > T - 0.35) { e.sw = true; if (c.acts.attack) play(c, 'attack', { once: true, ts: 1.4, fade: 0.08 }) }
    if (e.t >= T) { e.state = 'lunge'; e.t = 0; e.ls = Math.max(2, (dist - 1.7) / 0.3) } return [ux * 0.1, uz * 0.1] }
  if (e.state === 'lunge') { if (dist < Math.max(2.2, P.line - 0.2)) { hurtPlayer(e.D.dmg, ux, uz); snd('flesh', { vol: 0.6 }); e.state = 'move'; e.t = 0; e.cool = e.D.cool + rnd(0, 0.8) } else if (e.t > 0.7) { e.state = 'move'; e.cool = e.D.cool } return [ux, uz, e.ls * 1.25] }
}
function melee(e, dt, dist, ux, uz, fast) {
  if (e.crawl) return crawler(e, dt, dist, ux, uz);  /* 0.24.0 one of the horde with a leg gone got up again and walked on it */
  const c = e.c;
  if (e.state === 'move') { if (c.mx && e.flinch <= 0) play(c, fast || dist > 9 && e.key === 'cop' ? 'run' : 'walk', { ts: fast ? 1.2 : 1 });
    /* 0.14.0 nobody swipes from outside the screen, or before you have had time to see them */ const vis = seenNow(e); if (vis) e.vis = (e.vis || 0) + dt;
    /* 0.37.0 the crowd has a line too, two to three metres out: it used to press up to 1.2 m, and the picture was all chests and the tops of heads. One steps out of it to swing, then back */ const M = e.D.horde ? Math.max(e.mk || (e.mk = rnd(2, 2.9)), (P.line || 0) + e.mk - 2) : 0, R0 = M ? M + 0.4 : e.D.reach;
    if (dist < R0 && e.cool <= 0 && vis && e.vis > DIFF.grace && winding() < DIFF.wind) { e.state = 'wind'; e.t = 0;  /* Dead Aim 0.2.0: arcade fairness, at most two swipes wind up at once, each telegraphed 0.7 to 0.9 s */ if (c.acts.attack) play(c, 'attack', { once: true, ts: 1.6, fade: 0.08 }); if (Math.random() < 0.5) snd(e.type === 'runner' ? 'rshriek' : 'zmoan', { vol: 0.5, x: e.x, z: e.z, rate: 1.1, gap: 0.25, max: 2 }) }
    if ((e.back = (e.back || 0) - dt) > 0) return [-ux, -uz, 2.6];  /* one pressed against you gives ground (it used to jump 7 m away) */
    if (M && !vis && dist < P.line) return [-ux, -uz, 2.2]; if (M && vis && dist < M) { if (dist < M - 0.45) return [-ux, -uz, 1.8]; const s = Math.sin(e.wob + e.t * 0.8) > 0 ? 1 : -1; return [-uz * s, ux * s, 0.5] }
    return seek(e, dist, ux, uz) }
  if (e.state === 'wind' && lostIt(e)) return [0, 0, 0];
  if (e.state === 'wind') {
    if (e.t >= tellOf(e)) { e.state = 'move'; e.cool = e.D.cool; if (e.D.horde) e.back = 0.7; if (dist < (e.D.horde ? Math.max(2.3, P.line + 0.4) : e.D.reach + 0.3)) { hurtPlayer(e.D.dmg, ux, uz); snd('flesh', { vol: 0.6 }) } if (!e.D.horde) { e.vx += ux * (fast ? 7 : 3); e.vz += uz * (fast ? 7 : 3) } } if (e.D.horde) return dist > Math.max(1.65, P.line - 0.3) ? [ux, uz, 2.6] : [0, 0, 0]; return [ux * 0.2, uz * 0.2] }
}

// ---------- pickups ----------
export const PICK = [];
// 0.27.0 pickup look: a ground ring in the pickup's colour (green health, amber ammo, red frag, gold heavy weapon), a light column over
// heavy weapons so they read through a horde, and a blink in the last 5 s before they go
const PCOL = { health: 0x4dff7a, mag: 0xffc04a, frag: 0xff5a3c, gun: 0xffd24a }, PLIFE = { gun: 40 };
const RING = new THREE.RingGeometry(0.62, 0.78, 40).rotateX(-Math.PI / 2), BEAM = new THREE.CylinderGeometry(0.11, 0.16, 3.4, 12, 1, true).translate(0, 1.7, 0);
// 0.34.1 (Jacob: "the lighting cone is not good"): the beam was a 7 m open cone, flat bright with a hard rim, which read as a white wedge
// from this camera. It is now a slim 3.4 m column that fades out towards the top (alpha map), so it reads as soft light, not a solid shape
const BEAM_FADE = (() => { const c = document.createElement('canvas'); c.width = 1; c.height = 64; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, '#000'); gr.addColorStop(0.55, '#3a3a3a'); gr.addColorStop(0.9, '#fff'); gr.addColorStop(1, '#999'); x.fillStyle = gr; x.fillRect(0, 0, 1, 64); return new THREE.CanvasTexture(c) })();
const BMAT = new THREE.MeshBasicMaterial({ forceSinglePass: true, color: PCOL.gun, alphaMap: BEAM_FADE, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
// 0.33.1: each pickup owns one steady glow sprite. It used to re-spawn a 34 ms glow particle every frame, so two or three overlapped
// depending on frame timing (the glow pulsed) and, in a busy fight, the shared particle pool dropped them (the glow blinked out)
const GMAT = {}; const gmat = k => GMAT[k] || (GMAT[k] = new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(PCOL[k]).multiplyScalar(k === 'gun' ? 0.75 : 0.55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
const PMAT = {}; const pmat = (k, o) => PMAT[k + o] || (PMAT[k + o] = new THREE.MeshBasicMaterial({ forceSinglePass: true, color: PCOL[k], transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
function drop(kind, x, z, w) { const src = kind === 'gun' ? PKG[w] : PK[kind], m = src ? src.clone(true) : null; if (!m) return;
  /* 0.34.1 (Jacob: "powerup assets are clipping"): a kill beside a wall, car or barrier dropped its pickup inside it. Push the spot clear first,
     and spin the heavy weapon at 1.1 m (was 1.6 m) so it turns inside its ring instead of sweeping through bodies and poles */
  const q = { x, z }; collide(q, kind === 'gun' ? 1.05 : 0.6); x = q.x; z = q.z; if (kind === 'gun') m.scale.setScalar(1.1 / 1.6);
  m.position.set(x, 0.1, z); S.add(m);
  const g = new THREE.Group(); g.position.set(x, 0.05, z); const ring = new THREE.Mesh(RING, pmat(kind, 0.75)); g.add(ring); if (kind === 'gun') g.add(new THREE.Mesh(BEAM, BMAT)); const gl = new THREE.Sprite(gmat(kind)); gl.position.y = 0.15; gl.scale.setScalar(kind === 'gun' ? 2 : 1.4); gl.renderOrder = 2; g.add(gl); S.add(g);
  PICK.push({ kind, x, z, m, t: 0, w, g, ring, life: PLIFE[kind] || 25 }) }
export function dropGun(x, z, w) { if (w && PKG[w]) return drop('gun', x, z, w); const gk = Object.keys(PKG).filter(k => k !== P.wpn); if (gk.length) drop('gun', x, z, gk[(Math.random() * gk.length) | 0]) }
const unpick = (p, i) => { S.remove(p.m); S.remove(p.g); PICK.splice(i, 1) };
export function stepPickups(dt) {
  DROPCD.t -= dt;
  for (let i = PICK.length - 1; i >= 0; i--) { const p = PICK[i]; p.t += dt; p.m.position.y = (p.kind === 'gun' ? 0.55 : 0.15) + Math.sin(p.t * 3) * 0.08; p.m.rotation.y += dt * 1.2;
    const pulse = 1 + Math.sin(p.t * 5) * 0.08, left = p.life - p.t; p.ring.scale.setScalar(pulse); p.g.visible = p.m.visible = left > 5 || Math.sin(p.t * 18) > -0.3;
    const near = Math.hypot(P.x - p.x, P.z - p.z) < 1.5;
    if (near && !P.dead && (p.kind !== 'health' || P.hp < P.max) && (p.kind !== 'mag' || P.spare < P.maxSpare) && (p.kind !== 'frag' || P.frags < 5)) {
      if (p.kind === 'gun') giveGun(p.w); else if (p.kind === 'mag') { P.spare = Math.min(P.maxSpare, P.spare + 1); if (P.side) { P.side = false; P.reload = 0.01; P.spare++ } } else if (p.kind === 'health') P.hp = Math.min(P.max, P.hp + 30); else P.frags++;
      snd('ping', { vol: 0.6 }); unpick(p, i); continue }
    if (p.t > p.life) unpick(p, i) }
}
export function clearPickups() { DROPCD.t = 6; for (let i = PICK.length - 1; i >= 0; i--) unpick(PICK[i], i) }
export { PK, PKG, fit, GUNS, GJ, rifleGroup, prefitGroup };  /* Dead Aim: the first-person gun models */
