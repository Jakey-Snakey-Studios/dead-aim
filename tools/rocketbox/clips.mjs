/* Moves for the Rocketbox dead: Mixamo clips put on each body, with a real actor's slump laid over the walks.
   node tools/rocketbox/clips.mjs "<Game Assets>/Mixamo" <three package> <folder of built .glb> <actor clip .json> <out .bin> <key,key,...>
   Transfer rules (studio rig notes): limbs match the source's DIRECTION; spine, neck, head, collarbones and feet keep this body's own
   rest pose and take only the source's CHANGE; hands match by palm, half of the twist carried by the forearm; no lengths are ever copied.
   Actor: "Zombie idle footage" by Bennet Artworks (CC BY), body points tracked from the video. He gives the idle, and his neck, back and arms
   are blended over the Mixamo walks by a different amount for each body. */
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , MIX, THREEDIR, CAST, ACTOR, OUT, KEYS] = process.argv, imp = p => import(pathToFileURL(path.join(THREEDIR, p)).href);
globalThis.window = globalThis; globalThis.self = globalThis; globalThis.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {} }) };
const T = await imp('build/three.module.js'), { FBXLoader } = await imp('examples/jsm/loaders/FBXLoader.js'), { GLTFLoader } = await imp('examples/jsm/loaders/GLTFLoader.js');
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), FPS = 24;
const Z = 'Major Invasion/Zombies/', NS = Z + 'Not So Scary Zombie Pack/', SC = Z + 'Scary Zombie Pack/', MG = 'Packs/Pro Magic Pack/', AX = 'Packs/Pro Melee Axe Pack/';
/* kind: loop = stands and walks, feet are grounded; once = a single play; lie = ends on the ground */
const REACT = { hit1: [NS + 'zombie reaction hit.fbx', 'once'], hit2: [NS + 'zombie reaction hit (2).fbx', 'once'], stagF: [MG + 'Standing React Large From Front.fbx', 'once'], stagL: [MG + 'Standing React Large From Left.fbx', 'once'], stagR: [MG + 'Standing React Large From Right.fbx', 'once'], gut: [AX + 'standing react large gut.fbx', 'once'],
  stumble: [NS + 'zombie stumbling.fbx', 'once'], crawl: [SC + 'zombie crawl.fbx', 'lie'], crawlR: [SC + 'running crawl.fbx', 'lie'], standup: [NS + 'zombie stand up.fbx', 'lie'], dieHead: ['Major Invasion/Pro Rifle Pack/death from front headshot.fbx', 'lie'],
  dieB: [MG + 'Standing React Death Backward.fbx', 'lie'], dieL: [MG + 'Standing React Death Left.fbx', 'lie'], dieR: [MG + 'Standing React Death Right.fbx', 'lie'], dieF: [SC + 'zombie death.fbx', 'lie'], dieF2: [SC + 'zombie dying.fbx', 'lie'] };
const walk = SC + 'zombie walk.fbx', lurch = NS + 'zombie stumbling.fbx', run = SC + 'zombie run.fbx', jog = NS + 'zombie running.fbx';
/* head, back, left arm, right arm: how much of the actor is laid over the walk; from: where in his take it starts (seconds) */
const WHO = {
  nurse: { walk: [walk, .62, .45, .75, .15, 0], run, attack: SC + 'zombie attack.fbx' }, doctor: { walk: [walk, .80, .55, .30, .80, 3], run: jog, attack: NS + 'zombie attack.fbx' },
  fireman: { walk: [walk, .45, .60, .85, .85, 6], run: jog, attack: NS + 'zombie punching.fbx' }, builder: { walk: [walk, .70, .35, .10, .55, 8], run, attack: SC + 'zombie attack.fbx' },
  clerk: { walk: [walk, .85, .65, .60, .35, 10], run: jog, attack: NS + 'zombie attack.fbx' }, guard: { walk: [walk, .55, .50, .45, .85, 12], run, attack: NS + 'zombie punching (2).fbx' },
  chef: { walk: [walk, .50, .60, .25, .70, 1.5], run: jog, attack: SC + 'zombie attack.fbx' }, orderly: { walk: [walk, .75, .40, .80, .20, 4.5], run, attack: NS + 'zombie attack.fbx' }, medic: { walk: [walk, .60, .55, .50, .50, 7], run: jog, attack: NS + 'zombie punching (2).fbx' },
  trucker: { walk: [walk, .85, .30, .20, .85, 9], run, attack: NS + 'zombie punching.fbx' }, local: { walk: [walk, .45, .70, .70, .10, 11], run: jog, attack: SC + 'zombie attack.fbx' }, teacher: { walk: [walk, .90, .45, .15, .45, 2.5], run, attack: NS + 'zombie attack.fbx' },
  jogger: { walk: [walk, .30, .25, .15, .15, 5.5], run, attack: SC + 'zombie attack.fbx' }, gymgoer: { walk: [walk, .25, .35, .30, .10, 8.5], run: jog, attack: NS + 'zombie attack.fbx' } };
const LR = ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase'], ORDER = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['Left', 'Right'].flatMap(s => LR.map(b => s + b))];
const AIM = {}; for (const s of ['Left', 'Right']) for (const [a, b] of [['Arm', 'ForeArm'], ['ForeArm', 'Hand'], ['UpLeg', 'Leg'], ['Leg', 'Foot']]) AIM[s + a] = s + b;
const wq = o => o.getWorldQuaternion(Q()), wp = o => o.getWorldPosition(V());
const bonesOf = r => { const m = {}; r.traverse(o => { if (o.isBone) m[o.name.replace(/^mixamorig\d*:?/, '')] ||= o }); return m };
/* a hand as a set of axes: wrist to middle knuckle, then first to little knuckle */
const palm = p => { const x = p('HandMiddle1').sub(p('Hand')).normalize(), y = p('HandPinky1').sub(p('HandIndex1')); y.addScaledVector(x, -y.dot(x)).normalize(); return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, V().crossVectors(x, y))) };
async function body(f) { const b = fs.readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)); for (const k of ['materials', 'textures', 'images', 'samplers']) delete j[k]; for (const m of j.meshes) for (const p of m.primitives) delete p.material;
  let s = Buffer.from(JSON.stringify(j)); while (s.length % 4) s = Buffer.concat([s, Buffer.from(' ')]); const rest = b.subarray(20 + n), o = Buffer.alloc(20 + s.length + rest.length); b.copy(o, 0, 0, 20); o.writeUInt32LE(o.length, 8); o.writeUInt32LE(s.length, 12); s.copy(o, 20); rest.copy(o, 20 + s.length);
  return (await new GLTFLoader().parseAsync(o.buffer.slice(o.byteOffset, o.byteOffset + o.length), '')).scene }
const cache = {}; const fbx = f => { if (cache[f]) return cache[f]; const b = fs.readFileSync(path.join(MIX, f)), s = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); s.updateMatrixWorld(true); const m = bonesOf(s);
  /* some packs come at 0.01 scale or in centimetres: only directions and height ratios are used, so either is fine */
  return cache[f] = { s, m, Q: Object.fromEntries(ORDER.map(k => [k, wq(m[k])])), P: Object.fromEntries(Object.keys(m).map(k => [k, wp(m[k])])), clip: s.animations.reduce((a, c) => c.duration > a.duration ? c : a) } };

/* ---------- the actor ---------- */
const A = JSON.parse(fs.readFileSync(ACTOR)), AK = Object.fromEntries(A.keys.map((k, i) => [k, i])), nk = A.keys.length;
/* turned to the model's world: left is +x, forward is +z */
const J = (k, f) => { const i = (Math.max(0, Math.min(A.frames - 1, f)) * nk + AK[k]) * 3; return V(-A.mm[i] / 1000, A.mm[i + 1] / 1000, -A.mm[i + 2] / 1000) };
const Jt = (k, t) => { const f = t * A.fps, a = Math.floor(f); return J(k, a).lerp(J(k, a + 1), f - a) }, half = (a, b) => a.clone().add(b).multiplyScalar(.5), basis = (x, y) => { x = x.clone().normalize(); const z = V().crossVectors(x, y).normalize(); return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, V().crossVectors(z, x), z)) };
const ALEN = (A.frames - 1) / A.fps; let yaw0 = 0; { let sx = 0, sz = 0; for (let f = 0; f < A.frames; f += 5) { const h = J('hpl', f).sub(J('hpr', f)).normalize(), s = J('shl', f).sub(J('shr', f)).normalize(); sx += h.x + s.x; sz += h.z + s.z } yaw0 = Math.atan2(sz, sx) }
const FACE = Q().setFromAxisAngle(V(0, 1, 0), yaw0), at = (k, t) => Jt(k, t).applyQuaternion(FACE), HEAD0 = basis(V(1, 0, 0), V(0, 1, 0));
/* world turns away from standing straight, for the parts of him that carry the slump */
function actor(t) { const hl = at('hpl', t), hr = at('hpr', t), sl = at('shl', t), sr = at('shr', t), up = half(sl, sr).sub(half(hl, hr)), pel = basis(hl.clone().sub(hr).setY((hl.y - hr.y) * .5), V(0, 1, 0)), tor = basis(sl.clone().sub(sr), up);
  const ears = at('earl', t).sub(at('earr', t)), nose = at('nsd', t).sub(half(at('earl', t), at('earr', t))).normalize(), hx = ears.normalize(), hz = nose.addScaledVector(hx, -nose.dot(hx)).normalize(), hy = V().crossVectors(hz, hx);
  /* the tracker's nose sits below the ears on a level head: take that tilt back out */
  const head = Q().setFromRotationMatrix(new T.Matrix4().makeBasis(hx, hy, hz)).multiply(Q().setFromAxisAngle(V(1, 0, 0), -.20));
  const d = (a, b) => at(b, t).sub(at(a, t)).normalize();
  return { pel, tor, head, LeftArm: d('shl', 'ell'), LeftForeArm: d('ell', 'wrl'), RightArm: d('shr', 'elr'), RightForeArm: d('elr', 'wrr'), LeftUpLeg: d('hpl', 'knl'), LeftLeg: d('knl', 'anl'), RightUpLeg: d('hpr', 'knr'), RightLeg: d('knr', 'anr'),
    rootL: at('anl', t).sub(half(hl, hr)), rootR: at('anr', t).sub(half(hl, hr)) } }
/* the same, looped: the end of the piece melts into what came just before its start */
const sl = (a, b, k) => a.clone().slerp(b, k), vl = (a, b, k) => a.clone().lerp(b, k);
function looped(t0, D, t) { const a = actor(t0 + t), k0 = Math.max(0, (t - D * .6) / (D * .4)), k = k0 * k0 * (3 - 2 * k0); if (!k) return a; const b = actor(t0 + t - D), o = {}; for (const n in a) o[n] = a[n].isQuaternion ? sl(a[n], b[n], k) : vl(a[n], b[n], k); return o }
console.log('actor', ALEN.toFixed(1) + ' s, turned', (yaw0 * 57.3).toFixed(0) + ' deg to face forward');

const head = { fps: FPS, rigs: {} }, out = []; let off = 0, bad = 0;
for (const key of KEYS.split(',')) {
  const h = await body(path.join(CAST, key + '.glb')); h.updateMatrixWorld(true); const m = bonesOf(h), miss = ORDER.filter(k => !m[k]); if (miss.length) throw new Error(key + ' has no ' + miss);
  const rest = Object.fromEntries(Object.entries(m).map(([k, b]) => [k, [b.quaternion.clone(), b.position.clone()]])), reset = () => { for (const k in rest) { m[k].quaternion.copy(rest[k][0]); m[k].position.copy(rest[k][1]) } h.updateMatrixWorld(true) };
  const R0 = Object.fromEntries(ORDER.map(k => [k, wq(m[k])])), P0 = Object.fromEntries(Object.keys(m).map(k => [k, wp(m[k])])), parentHips = m.Hips.parent, setW = (k, W) => { m[k].quaternion.copy(wq(m[k].parent).invert().multiply(W)).normalize(); m[k].updateMatrixWorld(true) };
  /* the shoe soles, to stand him on */
  const mesh = []; h.traverse(o => { if (o.isSkinnedMesh) mesh.push(o) }); const soles = { Left: [], Right: [] };
  for (const o of mesh) { const g = o.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, v = V(); for (let i = 0; i < g.attributes.position.count; i++) { let j = 0; for (let q = 1; q < 4; q++) if (sw.getComponent(i, q) > sw.getComponent(i, j)) j = q; const n = o.skeleton.bones[si.getComponent(i, j)].name.replace(/^mixamorig:?/, ''), s = /^(Left|Right)(Foot|ToeBase)$/.exec(n); if (!s) continue; o.getVertexPosition(i, v); o.localToWorld(v); if (v.y < .03) soles[s[1]].push([o, i]) } }
  for (const s in soles) soles[s] = soles[s].filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 40)) === 0);
  const low = s => { let y = 9; const v = V(); for (const [o, i] of soles[s]) { o.getVertexPosition(i, v); o.localToWorld(v); y = Math.min(y, v.y) } return y }, floor0 = Math.min(low('Left'), low('Right'));
  const R = head.rigs[key] = { bones: ORDER.map(k => 'mixamorig' + k), clips: {} }, note = [];
  const store = (cn, N, q, p, extra = {}) => { const nb = ORDER.length; for (let b = 0; b < nb; b++) for (let i = 1; i < N; i++) { let d = 0; for (let j = 0; j < 4; j++) d += q[(i * nb + b) * 4 + j] * q[((i - 1) * nb + b) * 4 + j]; if (d < 0) for (let j = 0; j < 4; j++) q[(i * nb + b) * 4 + j] *= -1 }
    const pk = Math.max(1e-6, ...p.map(Math.abs)), B = Int16Array.from([...p.map(v => Math.round(v / pk * 32767)), ...q.map(v => Math.round(v * 32767))]); R.clips[cn] = { n: N, off, pk, ...extra }; off += B.length; out.push(Buffer.from(B.buffer)) };

  /* ---------- a Mixamo clip on this body ---------- */
  function mixamo(cn, file, kind, over) {
    const S = fbx(file), D = S.clip.duration, reps = over ? Math.max(1, Math.round(5 / D)) : 1, N = Math.max(2, Math.round(D * reps * FPS) + 1); reset();
    const Qt = {}; for (const k of ORDER) Qt[k] = R0[k].clone();
    for (const s of ['Left', 'Right']) { for (const k of ['Arm', 'ForeArm', 'UpLeg', 'Leg']) { const a = s + k, c = AIM[a]; const td = wp(m[c]).sub(wp(m[a])).normalize(), sd = S.P[c].clone().sub(S.P[a]).normalize(); setW(a, Q().setFromUnitVectors(td, sd).multiply(wq(m[a]))); Qt[a] = wq(m[a]) }
      const src = palm(k => S.P[s + k].clone()), tgt = palm(k => wp(m[s + k])), fix = src.multiply(tgt.invert()), axis = S.P[s + 'Hand'].clone().sub(S.P[s + 'ForeArm']).normalize(), tw = 2 * Math.atan2(V(fix.x, fix.y, fix.z).dot(axis), fix.w), t2 = Math.atan2(Math.sin(tw), Math.cos(tw)) / 2;
      Qt[s + 'Hand'] = fix.clone().multiply(wq(m[s + 'Hand'])); Qt[s + 'ForeArm'].premultiply(Q().setFromAxisAngle(axis, t2)) }
    const inv = Object.fromEntries(ORDER.map(k => [k, S.Q[k].clone().invert()])), mx = new T.AnimationMixer(S.s), act = mx.clipAction(S.clip); act.play(); const ratio = P0.Hips.y / S.P.Hips.y, q = [], hip = []; let H0, trav = 0; const poses = [], lows = [];
    for (let i = 0; i < N; i++) { const t = i / FPS, u = i === N - 1 && kind !== 'loop' ? D - 1e-3 : kind === 'loop' ? (i / (N - 1) * D * reps) % D : Math.min(t, D - 1e-3); mx.setTime(u); S.s.updateMatrixWorld(true); const hp = wp(S.m.Hips); H0 ||= hp.clone(); trav = Math.max(trav, Math.hypot(hp.x - H0.x, hp.z - H0.z) * ratio);
      const W = {}; for (const k of ORDER) W[k] = wq(S.m[k]).multiply(inv[k]).multiply(Qt[k]);
      if (over) { const [, wh, wb, wl, wr, from] = over, a = looped(1 + from % Math.max(1, ALEN - 2 * D * reps - 1), D * reps, t), dt = (k, d, w) => { const c = AIM[k], have = V().copy(S.P[c]).sub(S.P[k]).normalize().applyQuaternion(wq(S.m[k]).multiply(inv[k])); W[k].premultiply(Q().slerp(Q().setFromUnitVectors(have, d), w)) };
        const mid = sl(a.pel, a.tor, .5); for (const [k, g, w] of [['Spine', sl(a.pel, a.tor, .33), wb * .7], ['Spine1', mid, wb], ['Spine2', a.tor, wb], ['Neck', sl(a.tor, a.head, .45), wh], ['Head', a.head, wh]]) W[k].slerp(g.clone().multiply(R0[k]), w);
        for (const [s, w] of [['Left', wl], ['Right', wr]]) { const b4 = W[s + 'ForeArm'].clone(); W[s + 'Shoulder'].slerp(a.tor.clone().multiply(R0[s + 'Shoulder']), Math.min(.6, w * .6)); dt(s + 'Arm', a[s + 'Arm'], w); dt(s + 'ForeArm', a[s + 'ForeArm'], w); W[s + 'Hand'].premultiply(W[s + 'ForeArm'].clone().multiply(b4.invert())) } }
      m.Hips.position.copy(parentHips.worldToLocal(V(P0.Hips.x, hp.y * ratio, P0.Hips.z))); for (const k of ORDER) { setW(k, W[k]); /* a falling actor's toes flick against the floor: eased toward rest */ if (kind === 'lie' && /ToeBase$/.test(k)) { m[k].quaternion.slerp(rest[k][0], .7); m[k].updateMatrixWorld(true) } } h.updateMatrixWorld(true);
      lows.push(Math.min(low('Left'), low('Right'))); poses.push(ORDER.map(k => m[k].quaternion.toArray())); hip.push(hp.y * ratio) }
    /* stand on the floor: a steady lift for the whole clip, taken from where the soles are when they carry him */
    const sorted = [...lows].sort((a, b) => a - b), lift = kind === 'lie' ? floor0 - sorted[Math.floor(N * .02)] * (sorted[0] < floor0 ? 1 : 0) - (sorted[0] < floor0 ? 0 : floor0) : floor0 - sorted[Math.floor(N * .12)], p = [];
    const soft = kind === 'loop' ? lows.map(l => Math.max(0, floor0 - (l + lift))) : lows.map(() => 0);
    for (let i = 0; i < N; i++) { const s3 = (soft[Math.max(0, i - 1)] + soft[i] * 2 + soft[Math.min(N - 1, i + 1)]) / 4; p.push(...parentHips.worldToLocal(V(P0.Hips.x, hip[i] + lift + s3, P0.Hips.z)).toArray()); q.push(...poses[i].flat()) }
    act.stop(); mx.uncacheRoot(S.s); store(cn, N, q, p, { trav: +trav.toFixed(3) }); check(cn, N, q, p, kind); note.push(`${cn} ${((N - 1) / FPS).toFixed(1)}s`) }

  /* ---------- the actor's own idle: feet stay where he stands, the rest is his ---------- */
  function idle(from, D) { reset(); const N = Math.round(D * FPS) + 1, q = [], p = [], leg = P0.Hips.y - P0.LeftFoot.y, his = []; for (let t = from; t < from + D; t += .1) { const a = actor(t); his.push(-(a.rootL.y + a.rootR.y) / 2) } const k = leg / (his.sort((a, b) => a - b)[his.length * .9 | 0]);
    const mean = { L: V(), R: V() }; let c = 0; for (let t = 0; t < D; t += .1) { const a = looped(from, D, t); mean.L.add(a.rootL); mean.R.add(a.rootR); c++ } mean.L.multiplyScalar(k / c); mean.R.multiplyScalar(k / c); const mid = half(mean.L, mean.R); const foot = { Left: V(mean.L.x - mid.x, P0.LeftFoot.y, mean.L.z - mid.z), Right: V(mean.R.x - mid.x, P0.RightFoot.y, mean.R.z - mid.z) };
    /* one camera guesses depth badly: his feet are never more than a small step apart */
    for (const s of ['Left', 'Right']) { foot[s].z = Math.max(-.12, Math.min(.12, foot[s].z)); foot[s].x = (s === 'Left' ? 1 : -1) * Math.max(.07, Math.min(.2, Math.abs(foot[s].x))) }
    for (let i = 0; i < N; i++) { const a = looped(from, D, i / FPS), rm = half(a.rootL, a.rootR).multiplyScalar(-k), hip = V(Math.max(-.12, Math.min(.12, rm.x + mid.x * 0)), Math.min(P0.Hips.y - .012, rm.y + P0.LeftFoot.y), Math.max(-.08, Math.min(.08, rm.z)));
      m.Hips.position.copy(parentHips.worldToLocal(hip.clone())); m.Hips.updateMatrixWorld(true); setW('Hips', sl(Q(), a.pel, .8).multiply(R0.Hips));
      for (const [b, g] of [['Spine', sl(a.pel, a.tor, .33)], ['Spine1', sl(a.pel, a.tor, .66)], ['Spine2', a.tor], ['Neck', sl(a.tor, a.head, .45)], ['Head', a.head]]) setW(b, g.clone().multiply(R0[b]));
      for (const s of ['Left', 'Right']) { setW(s + 'Shoulder', a.tor.clone().multiply(R0[s + 'Shoulder']));
        for (const b of ['Arm', 'ForeArm']) { const d0 = P0[s + (b === 'Arm' ? 'ForeArm' : 'Hand')].clone().sub(P0[s + b]).normalize(), base = b === 'Arm' ? a.tor : null, W = base ? base.clone().multiply(R0[s + b]) : wq(m[s + b]), have = base ? d0.applyQuaternion(base) : wp(m[s + 'Hand']).sub(wp(m[s + b])).normalize(); setW(s + b, Q().setFromUnitVectors(have, a[s + b]).multiply(W)) }
        /* legs: hip and planted ankle are known, the knee bends the way his does */
        const H = wp(m[s + 'UpLeg']), F = foot[s], l1 = P0[s + 'Leg'].distanceTo(P0[s + 'UpLeg']), l2 = P0[s + 'Foot'].distanceTo(P0[s + 'Leg']), hf = F.clone().sub(H), d = Math.min(hf.length(), (l1 + l2) * .9995); hf.normalize(); const kn = a[s + 'UpLeg'].clone(); kn.z = Math.max(kn.z, .12); const side = kn.addScaledVector(hf, -kn.dot(hf)).normalize(), ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), K = H.clone().addScaledVector(hf, l1 * ca).addScaledVector(side, l1 * Math.sqrt(Math.max(0, 1 - ca * ca)));
        const tu = (b, c2, to) => { const D0 = P0[s + c2].clone().sub(P0[s + b]).normalize(); setW(s + b, Q().setFromUnitVectors(D0, to.clone().sub(wp(m[s + b])).normalize()).multiply(R0[s + b])) }; tu('UpLeg', 'Leg', K); tu('Leg', 'Foot', F);
        const toe = Q().setFromAxisAngle(V(0, 1, 0), Math.max(-.5, Math.min(.5, Math.atan2(side.x, side.z)))); setW(s + 'Foot', toe.clone().multiply(R0[s + 'Foot'])); setW(s + 'ToeBase', toe.multiply(R0[s + 'ToeBase'])) }
      p.push(...m.Hips.position.toArray()); q.push(...ORDER.flatMap(b => m[b].quaternion.toArray())) }
    store('idle', N, q, p, { trav: 0 }); check('idle', N, q, p, 'loop'); note.push('idle ' + D + 's (actor)') }

  /* ---------- the studio's checks ---------- */
  function check(cn, N, q, p, kind) { const nb = ORDER.length, set = i => { reset(); m.Hips.position.fromArray(p, i * 3); ORDER.forEach((k, b) => m[k].quaternion.fromArray(q, (i * nb + b) * 4)); h.updateMatrixWorld(true) }; let sink = 0, fl = 0, pitch = [], lean = 0, jump = 0, jumpAt = '';
    for (let i = 0; i < N; i++) { set(i); const l = Math.min(low('Left'), low('Right')) - floor0; sink = Math.min(sink, l); if (kind === 'loop') fl = Math.max(fl, l); if (cn === 'idle') for (const s of ['Left', 'Right']) pitch.push(Math.abs(wp(m[s + 'ToeBase']).sub(wp(m[s + 'Foot'])).normalize().y - P0[s + 'ToeBase'].clone().sub(P0[s + 'Foot']).normalize().y));
      lean += Math.acos(Math.min(1, wp(m.Head).sub(wp(m.Neck)).normalize().y)) * 57.3 / N; if (i) for (let b = 0; b < nb; b++) { let d = 0; for (let j = 0; j < 4; j++) d += q[(i * nb + b) * 4 + j] * q[((i - 1) * nb + b) * 4 + j]; const a = 2 * Math.acos(Math.min(1, Math.abs(d))) * 57.3; if (a > jump) { jump = a; jumpAt = ORDER[b] + ' at ' + (i / FPS).toFixed(2) + ' s' } } }
    let seam = 0; if (kind === 'loop') for (let b = 0; b < nb; b++) { let d = 0; for (let j = 0; j < 4; j++) d += q[b * 4 + j] * q[((N - 1) * nb + b) * 4 + j]; seam = Math.max(seam, 2 * Math.acos(Math.min(1, Math.abs(d))) * 57.3) }
    const f = []; if (sink < -.03) f.push(`sinks ${(-sink * 100).toFixed(0)} cm`); if (fl > .06 && cn !== 'run') f.push(`floats ${(fl * 100).toFixed(0)} cm`); if (seam > 6) f.push(`loop jumps ${seam.toFixed(0)} deg`); if (jump > 55) f.push(`snaps ${jump.toFixed(0)} deg in a frame (${jumpAt})`); if (pitch.length && Math.max(...pitch) > .1) f.push('foot not flat'); if (f.length) { bad++; console.log('  !', key, cn, f.join(', ')) } if (/idle|walk/.test(cn)) console.log('   ', key, cn, `neck leans ${lean.toFixed(0)} deg (rest ${(Math.acos(P0.Head.clone().sub(P0.Neck).normalize().y) * 57.3).toFixed(0)}), sole ${(sink * 100).toFixed(1)} to ${(fl * 100).toFixed(1)} cm, loop ${seam.toFixed(1)} deg`) }

  const W = WHO[key]; idle(1.2 + Object.keys(WHO).indexOf(key) * .9 % 4, Math.min(8, ALEN - 6)); mixamo('walk', W.walk[0], 'loop', W.walk); mixamo('run', W.run, 'loop'); mixamo('attack', W.attack, 'once'); mixamo('hit', NS + 'zombie reaction hit.fbx', 'once'); mixamo('die', SC + 'zombie death.fbx', 'lie');
  for (const [cn, [f, kind]] of Object.entries(REACT)) mixamo(cn, f, kind);
  console.log(key, note.join(', ')) }
let hj = Buffer.from(JSON.stringify(head)); while ((hj.length + 4) % 2) hj = Buffer.concat([hj, Buffer.from(' ')]); const l = Buffer.alloc(4); l.writeUInt32LE(hj.length); fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, Buffer.concat([l, hj, ...out])); console.log('KB', fs.statSync(OUT).size >> 10, bad ? bad + ' clips flagged' : 'all clips pass');
