/* 0.16.0 puts Mixamo reaction, crawl and death clips on the four street zombies' own skeletons and packs them into assets/anim/zombies.bin.
   Run: node tools/retarget/zombies.mjs "<Game Assets>/Mixamo" "<a three.js package with examples/jsm>"
   Same method as Major Invasion's tools/retarget: pose the target like the source's T-pose, then copy world-space rotation changes. */
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , MIX, THREEDIR] = process.argv, imp = p => import(pathToFileURL(path.join(THREEDIR, p)).href);
globalThis.window = globalThis; globalThis.self = globalThis; globalThis.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {} }) };
const T = await imp('build/three.module.js'), { FBXLoader } = await imp('examples/jsm/loaders/FBXLoader.js'), { GLTFLoader } = await imp('examples/jsm/loaders/GLTFLoader.js'), { MeshoptDecoder } = await imp('examples/jsm/libs/meshopt_decoder.module.js');
const MI = 'Major Invasion/Zombies/', NS = MI + 'Not So Scary Zombie Pack/', SC = MI + 'Scary Zombie Pack/', MG = 'Packs/Pro Magic Pack/', AX = 'Packs/Pro Melee Axe Pack/';
const UAL = '../Models/People/Quaternius - universal animation library 2standard/Universal Animation Library 2 [Standard]/Unreal-Godot/UAL2_Standard.glb';
const UE = { pelvis: 'Hips', spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck_01: 'Neck', Head: 'Head' }; for (const [a, S] of [['l', 'Left'], ['r', 'Right']]) for (const [u, m] of [['clavicle', 'Shoulder'], ['upperarm', 'Arm'], ['lowerarm', 'ForeArm'], ['hand', 'Hand'], ['thigh', 'UpLeg'], ['calf', 'Leg'], ['foot', 'Foot'], ['ball', 'ToeBase']]) UE[u + '_' + a] = S + m;
/* name: [file, from second, to second] (0 = the end) */
const CLIPS = { hit1: [NS + 'zombie reaction hit.fbx', 0, 0], hit2: [NS + 'zombie reaction hit (2).fbx', 0, 0], stagF: [MG + 'Standing React Large From Front.fbx', 0, 0], stagL: [MG + 'Standing React Large From Left.fbx', 0, 0], stagR: [MG + 'Standing React Large From Right.fbx', 0, 0], gut: [AX + 'standing react large gut.fbx', 0, 0],
  stumble: [NS + 'zombie stumbling.fbx', 0, 0], crawl: [SC + 'zombie crawl.fbx', 0, 0], crawlR: [SC + 'running crawl.fbx', 0, 0], standup: [NS + 'zombie stand up.fbx', 0, 0], dieHead: ['Major Invasion/Pro Rifle Pack/death from front headshot.fbx', 0, 0],
  dieB: [MG + 'Standing React Death Backward.fbx', 0, 0], dieL: [MG + 'Standing React Death Left.fbx', 0, 0], dieR: [MG + 'Standing React Death Right.fbx', 0, 0], dieF: [SC + 'zombie death.fbx', 0, 0], dieF2: [SC + 'zombie dying.fbx', 0, 0],
  /* 0.21.0 over a fence and down the other side: Quaternius Universal Animation Library 2 (CC0). The game moves the body, so the clip is kept in place (measured from its root bone) */
  climb: [UAL, 0, 0, 'ClimbUp_1m_RM'], land: [UAL, 0, 0, 'NinjaJump_Land'] };
const LR = ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase'], ORDER = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['Left', 'Right'].flatMap(s => LR.map(b => s + b))];
const CHILD = { Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head' }; for (const s of ['Left', 'Right']) for (const [a, b] of [['Shoulder', 'Arm'], ['Arm', 'ForeArm'], ['ForeArm', 'Hand'], ['UpLeg', 'Leg'], ['Leg', 'Foot'], ['Foot', 'ToeBase']]) CHILD[s + a] = s + b;
const MESHY = Object.fromEntries(ORDER.map(k => [k, k])); Object.assign(MESHY, { Spine: 'Spine02', Spine1: 'Spine01', Spine2: 'Spine', Neck: 'neck' });
const MIXA = Object.fromEntries(ORDER.map(k => [k, 'mixamorig' + k]));
const RIGS = { worker: ['c_zombie_worker', MESHY], officer: ['c_zombie_officer', MESHY], runner: ['c_zombie_runner', MESHY], cop: ['c_mixamo_copzombie', MIXA] };
const wq = o => o.getWorldQuaternion(new T.Quaternion()), wp = o => o.getWorldPosition(new T.Vector3());
async function glb(f) { const b = fs.readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)); for (const k of ['materials', 'textures', 'images', 'samplers']) delete j[k]; for (const m of j.meshes) for (const p of m.primitives) delete p.material;
  j.extensionsRequired = (j.extensionsRequired || []).filter(x => !/texture|materials/.test(x)); let s = Buffer.from(JSON.stringify(j)); while (s.length % 4) s = Buffer.concat([s, Buffer.from(' ')]);
  const rest = b.subarray(20 + n), o = Buffer.alloc(20 + s.length + rest.length); b.copy(o, 0, 0, 20); o.writeUInt32LE(o.length, 8); o.writeUInt32LE(s.length, 12); s.copy(o, 20); rest.copy(o, 20 + s.length);
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); return L.parseAsync(o.buffer.slice(o.byteOffset, o.byteOffset + o.length), '') }
const SRC = {}; /* a glb source is read below, after glb() */ for (const [n, [f, , , a]] of Object.entries(CLIPS)) { if (a) { const g = await glb(path.join(MIX, f)); SRC[n] = g.scene; g.scene.animations = g.animations.filter(x => x.name === a); continue } const b = fs.readFileSync(path.join(MIX, f)); SRC[n] = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '') }
const out = [], head = { fps: 24, rigs: {} }; let off = 0; const FPS = 24;
for (const [rk, [file, MAP]] of Object.entries(RIGS)) { const h = (await glb('assets/lo/' + file + '.glb')).scene; h.updateMatrixWorld(true); const tb = {}; h.traverse(o => { if (o.isBone) tb[o.name] = o }); const rest = {}; for (const n in tb) rest[n] = [tb[n].quaternion.clone(), tb[n].position.clone()];
  const miss = ORDER.filter(k => !tb[MAP[k]]); if (miss.length) throw new Error(rk + ' has no ' + miss);
  const R = head.rigs[rk] = { bones: ORDER.map(k => MAP[k]), clips: {} };
  for (const [cn, [, t0, t1]] of Object.entries(CLIPS)) { const s = SRC[cn], sb = {}; s.traverse(o => { if (o.isBone) { const k = UE[o.name] || o.name.replace(/^mixamorig\d*:?/, ''); sb[k] ||= o } }); const ue = CLIPS[cn][3] && s.getObjectByName('root'), rt = new T.Vector3();
    if (!s.userData.rest) { s.userData.rest = 1; s.updateMatrixWorld(true); s.userData.Q = Object.fromEntries(ORDER.map(k => [k, wq(sb[k])])); s.userData.P = Object.fromEntries(ORDER.map(k => [k, wp(sb[k])])) } const Qs = s.userData.Q, Ps = s.userData.P;
    for (const n in rest) { tb[n].quaternion.copy(rest[n][0]); tb[n].position.copy(rest[n][1]) } h.updateMatrixWorld(true);
    for (const k of ORDER) { const c = CHILD[k]; if (!c) continue; const B = tb[MAP[k]], sd = Ps[c].clone().sub(Ps[k]).normalize(), td = wp(tb[MAP[c]]).sub(wp(B)).normalize(); const W = new T.Quaternion().setFromUnitVectors(td, sd).multiply(wq(B)); B.quaternion.copy(wq(B.parent).invert().multiply(W)); B.updateMatrixWorld(true) }
    const Qt = Object.fromEntries(ORDER.map(k => [k, wq(tb[MAP[k]])])), hipT = wp(tb[MAP.Hips]), k2 = hipT.y / Ps.Hips.y, clip = s.animations[0], mx = new T.AnimationMixer(s); mx.clipAction(clip).play();
    const end = t1 || clip.duration, N = Math.max(2, Math.round((end - t0) * FPS) + 1), q = [], p = [], par = tb[MAP.Hips].parent; let trav = 0, P0;
    for (let i = 0; i < N; i++) { mx.setTime(Math.min(end - 1e-4, t0 + i / FPS)); s.updateMatrixWorld(true); const hp = wp(sb.Hips); if (ue) { wp(ue); rt.copy(wp(ue)); if (rk === 'worker' && i % 4 === 0) console.log('  ', cn, (i / FPS).toFixed(2), 'root up', rt.y.toFixed(2), 'fwd', rt.z.toFixed(2), 'hip', hp.y.toFixed(2)); hp.sub(rt) } P0 ||= hp.clone(); trav = Math.max(trav, Math.hypot(hp.x - P0.x, hp.z - P0.z) * k2);
      const w = new T.Vector3(hipT.x, hp.y * k2, hipT.z); tb[MAP.Hips].position.copy(par.worldToLocal(w)); p.push(...tb[MAP.Hips].position.toArray());
      for (const k of ORDER) { const B = tb[MAP[k]], W = wq(sb[k]).multiply(Qs[k].clone().invert()).multiply(Qt[k]); B.quaternion.copy(wq(B.parent).invert().multiply(W)).normalize(); B.updateMatrixWorld(true); q.push(...B.quaternion.toArray()) } }
    /* keep neighbouring keys on the same side, so nothing spins the long way */
    const nb = ORDER.length; for (let b = 0; b < nb; b++) for (let i = 1; i < N; i++) { let d = 0; for (let j = 0; j < 4; j++) d += q[(i * nb + b) * 4 + j] * q[((i - 1) * nb + b) * 4 + j]; if (d < 0) for (let j = 0; j < 4; j++) q[(i * nb + b) * 4 + j] *= -1 }
    const mxp = Math.max(1e-6, ...p.map(Math.abs)), A = Int16Array.from([...p.map(v => Math.round(v / mxp * 32767)), ...q.map(v => Math.round(v * 32767))]);
    R.clips[cn] = { n: N, off, pk: mxp, trav: +(trav / (h.scale.y || 1)).toFixed(3) }; off += A.length; out.push(Buffer.from(A.buffer)) } console.log(rk, Object.entries(R.clips).map(([k, v]) => k + ' ' + (v.n / FPS).toFixed(1) + 's ' + v.trav).join(', ')) }
let hj = Buffer.from(JSON.stringify(head)); while ((hj.length + 4) % 2) hj = Buffer.concat([hj, Buffer.from(' ')]); const l = Buffer.alloc(4); l.writeUInt32LE(hj.length); fs.mkdirSync('assets/anim', { recursive: true }); fs.writeFileSync('assets/anim/zombies.bin', Buffer.concat([l, hj, ...out])); console.log('KB', fs.statSync('assets/anim/zombies.bin').size >> 10)
