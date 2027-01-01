// The Horde (Major Invasion 0.29.0, Jacob, Dec 18, 2026: "Build Horde Prototype"; to Hollis Street in 0.9.0).
// A horde of hundreds has to cost about what 24 did. Each zombie type is drawn as instanced meshes: its clips are baked on the
// loading screen into vertex animation textures (every frame of every clip, every vertex's skinned position and normal), read in
// the vertex shader by gl_VertexID. No skeletons or mixers at run time.
// 0.12.0 Close Horde (Jacob, Dec 20, 2026: "Horde to Hollis Street", the open-source pick: vertex animation textures for hundreds
// of animated zombies): two detail levels per type, both baked.
//   - far: Major Invasion's reduced crowd models (about 1,300 triangles; assets/horde). No shadow (the blob shadows only).
//   - near: the full street zombies (assets/lo, the same models the walkers use) baked the same way, for the nearest in view
//     within NEAR_R. They cast real shadows, flash white and jolt back when hit, and the head bone is baked per frame, so a
//     light-gun headshot lands where the head is drawn. This replaces 0.9.2's swap to 64 full skinned rigs, which cost a
//     skeleton, a mixer and a draw call per body per mesh.
//   - culling: a horde zombie whose bounding sphere is off screen is not written to any instance (instanced meshes are one
//     object to three.js, so it can't cull them per body). The ideas follow three-vat and @three.ez/instanced-mesh (both MIT,
//     see CREDITS.md); no code is taken from them: three-vat needs three r186 and the game ships r170.
// Horde zombies are ordinary entries in EN with a body stub (no rig), so every gun, frag and blast hits them through the same code.
import { THREE, S, TOUCH, cam, clamp } from './core.js';
import { TPL, template } from './cast.js';
import { EN } from './actors.js';
import * as SU from 'three/addons/utils/SkeletonUtils.js';

const FPS = TOUCH ? 20 : 24;
/* 0.37.0 (Jacob: "it feels like all of the zombies fall down at once and die instantly, not satisfying"): there was one fall and one flinch for all of them, always from the first frame at one speed,
   so a row that was hit together went down in step. Now six falls and five ways to take a hit, borrowed from the street zombies (the same skeleton). [our name, the model's clip, loops, seconds kept, pictures a second] */
const CLIPS = [['run', 'Run', true, 9, 24], ['walk', 'Walk', true, 9, 24], ['attack', 'Zombie Scream', false, 1.2, 15], ['hit', 'Hit Reaction', false, 1.0, 14], ['die', 'Shot and Fall Forward', false, 4.6, 14],
  ['stagL', 'stagL', false, 1.15, 12], ['stagR', 'stagR', false, 1.15, 12], ['stagF', 'stagF', false, 1.15, 12], ['gut', 'gut', false, 1.15, 12],
  ['dieB', 'dieB', false, 3.5, 10], ['dieHead', 'dieHead', false, 2.9, 10], ['dieF', 'dieF', false, 2.8, 10], ['dieL', 'dieL', false, 3.2, 10], ['dieR', 'dieR', false, 3.4, 10]]
  .filter(c => !TOUCH || !/^(stagF|gut|dieF|dieL)$/.test(c[0]));
export const HKEYS = ['h_worker', 'h_officer', 'h_runner'];
const FILES = { h_worker: ['worker', 1.78], h_officer: ['officer', 1.8], h_runner: ['runner', 1.72] };
const FULL = { h_worker: 'worker', h_officer: 'officer', h_runner: 'runner' };
export const HMAX = TOUCH ? 240 : 360;   // far instances per type (alive plus falling bodies)
const NEAR_R = TOUCH ? 7 : 11, NEAR_OUT = NEAR_R + 2.5, NEAR_MAX = TOUCH ? 16 : 96;   // near: radius, the hysteresis edge, instances per type
const TYPES = {};
export const HSTAT = { far: 0, near: 0, culled: 0, mb: 0, bakeMs: 0 };

export async function loadHorde() {
  await Promise.all(HKEYS.map(k => template(k, 'assets/horde/' + (TOUCH ? 'm/' : '') + FILES[k][0] + '.glb', FILES[k][1], { rim: [0.2, 0.22, 0.26] })));
}
// the near level needs the street zombies (loaded by the cast), so it bakes once both are in
export function bakeNear() {
  const t0 = performance.now();
  for (const k of HKEYS) { const f = TPL[FULL[k]]; if (!TPL[k] || TYPES[k]) continue; const more = f ? f.clips : {}; TYPES[k] = { far: bake(TPL[k], HMAX, false, more), near: f ? bake(f, NEAR_MAX, true, more) : null } }
  HSTAT.bakeMs += performance.now() - t0;
}
export const nearReady = () => HKEYS.every(k => TYPES[k] && TYPES[k].near);

const HEAD = /(^|rig|:)Head$/;
// bake one model: positions and normals of every vertex of every skinned mesh, for every frame, as half floats (one texture row
// per frame), plus the head bone's position per frame for the hit zones
const _B = new THREE.Matrix4(), _M = new THREE.Matrix4(), _N = new THREE.Matrix4();
function bake(t, max, shadow, more) {
  const body = SU.clone(t.scene); body.scale.multiplyScalar(t.k); body.position.y = t.y;
  const wrap = new THREE.Group(); wrap.add(body);
  const sms = [], H = THREE.DataUtils.toHalfFloat; let head = null;
  body.traverse(o => { if (o.isSkinnedMesh) sms.push(o); if (!head && o.isBone && HEAD.test(o.name)) head = o });
  const mx = new THREE.AnimationMixer(body);
  const info = {}; let rows = 0;
  for (const [name, cn, loop, keep, fps] of CLIPS) { const c = t.clips[cn] || t.clips[name] || more[cn]; if (!c) continue; const dur = Math.min(c.duration, keep);
    const n = Math.max(2, Math.round(dur * (loop ? FPS : fps)) + (loop ? 0 : 1)); info[name] = { row: rows, n, loop, dur, fps: loop ? n / dur : (n - 1) / dur, speed: (c.userData && c.userData.speed) || 0, c }; rows += n }
  const parts = sms.map(sm => { const nv = sm.geometry.attributes.position.count, tw = Math.min(nv, 4096), tr = Math.ceil(nv / tw), st = tw * tr; /* 0.34.0 the PC bodies have over 10,000 points: past the widest picture some chips take (8192), so nobody was drawn up close there. A frame now folds over as many rows as it needs */ const g = sm.geometry.attributes, rd = (a, k) => { const o = new Float32Array(nv * k); for (let i = 0; i < nv; i++) for (let q = 0; q < k; q++) o[i * k + q] = a.getComponent(i, q); return o };
    return { sm, nv, tw, tr, st, P: new Uint16Array(st * rows * 4), N: new Uint8Array(st * rows * 4), fy: new Float32Array(nv), v: rd(g.position, 3), nr: rd(g.normal, 3), si: rd(g.skinIndex, 4), sw: rd(g.skinWeight, 4), M: new Float32Array(sm.skeleton.bones.length * 12) } });
  const hd = new Float32Array(rows * 3), a = new THREE.Vector3();
  for (const [name, I] of Object.entries(info)) {
    mx.stopAllAction(); const act = mx.clipAction(I.c); act.reset().play();
    for (let f = 0; f < I.n; f++) {
      const tt = I.loop ? f / I.n * I.dur : Math.min(I.c.duration - 1e-4, f / (I.n - 1) * I.dur);
      mx.setTime(tt); wrap.updateMatrixWorld(true);
      let lo = 1e9;
      /* 0.37.0 the bones' matrices once per picture, then plain sums per point: about four times quicker than asking three.js for each one, which pays for the extra clips */
      for (const p of parts) { const { sm, nv, st, P, N, fy, v, nr, si, sw, M } = p, K = sm.skeleton; _N.multiplyMatrices(sm.matrixWorld, sm.bindMatrixInverse);
        for (let q = 0; q < K.bones.length; q++) { _M.multiplyMatrices(K.bones[q].matrixWorld, K.boneInverses[q]).multiply(sm.bindMatrix); const e = _B.multiplyMatrices(_N, _M).elements, o = q * 12; M[o] = e[0]; M[o + 1] = e[4]; M[o + 2] = e[8]; M[o + 3] = e[12]; M[o + 4] = e[1]; M[o + 5] = e[5]; M[o + 6] = e[9]; M[o + 7] = e[13]; M[o + 8] = e[2]; M[o + 9] = e[6]; M[o + 10] = e[10]; M[o + 11] = e[14] }
        for (let i = 0; i < nv; i++) { const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2], nx = nr[i * 3], ny = nr[i * 3 + 1], nz = nr[i * 3 + 2]; let X = 0, Y = 0, Z = 0, A = 0, B = 0, C = 0;
          for (let q = 0; q < 4; q++) { const w = sw[i * 4 + q]; if (!w) continue; const o = si[i * 4 + q] * 12; X += w * (M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 3]); Y += w * (M[o + 4] * x + M[o + 5] * y + M[o + 6] * z + M[o + 7]); Z += w * (M[o + 8] * x + M[o + 9] * y + M[o + 10] * z + M[o + 11]);
            A += w * (M[o] * nx + M[o + 1] * ny + M[o + 2] * nz); B += w * (M[o + 4] * nx + M[o + 5] * ny + M[o + 6] * nz); C += w * (M[o + 8] * nx + M[o + 9] * ny + M[o + 10] * nz) }
          const l = 127.5 / (Math.sqrt(A * A + B * B + C * C) || 1), o = ((I.row + f) * st + i) * 4; P[o] = H(X); P[o + 2] = H(Z); fy[i] = Y; if (Y < lo) lo = Y;
          N[o] = A * l + 127.5; N[o + 1] = B * l + 127.5; N[o + 2] = C * l + 127.5; P[o + 3] = H(1); N[o + 3] = 255 } }
      // the death clip ends on the street: its lowest point rests 3 cm up (the same rule as groundBody for the full rigs)
      const dy = name.startsWith('die') ? 0.03 - lo : 0;
      for (const { nv, st, P, fy } of parts) for (let i = 0; i < nv; i++) P[((I.row + f) * st + i) * 4 + 1] = H(fy[i] + dy);
      if (head) { head.getWorldPosition(a); hd.set([a.x, a.y + dy, a.z], (I.row + f) * 3) } else hd.set([0, 1.6, 0], (I.row + f) * 3) }
  }
  mx.stopAllAction();
  // one instanced mesh per skinned mesh; they share the instance matrices and the per-instance clip and flash attributes
  const anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); anim.setUsage(THREE.DynamicDrawUsage);
  const fx = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); fx.setUsage(THREE.DynamicDrawUsage);
  const prv = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); prv.setUsage(THREE.DynamicDrawUsage);  /* 0.37.0 the picture it was in when its clip changed, and how much of it is left */
  let bytes = 0, tris = 0; const ims = [];
  for (const { sm, tw, tr, P, N } of parts) {
    const tex = d => { const x = new THREE.DataTexture(d, tw, rows * tr, THREE.RGBAFormat, d instanceof Uint8Array ? THREE.UnsignedByteType : THREE.HalfFloatType); x.minFilter = x.magFilter = THREE.NearestFilter; x.generateMipmaps = false; x.needsUpdate = true; return x };
    const tPos = tex(P), tNrm = tex(N); bytes += P.byteLength + N.byteLength;
    // the instanced body: the same triangles and UVs, positions come from the textures
    const geo = sm.geometry, g = new THREE.BufferGeometry(); g.setIndex(geo.index); g.setAttribute('position', geo.attributes.position); g.setAttribute('normal', geo.attributes.normal);
    if (geo.attributes.uv) g.setAttribute('uv', geo.attributes.uv); g.setAttribute('aAnim', anim); g.setAttribute('aFx', fx); g.setAttribute('aPrv', prv);
    tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    const src = sm.material, mat = src.clone(), base = src.onBeforeCompile;
    if (mat.defines) mat.defines.JSS_RAW = '';  /* no surface wear (jss-look): a body posed from a texture would have it swim */
    mat.onBeforeCompile = (sh, r) => { if (base) base.call(src, sh, r); vat(sh, tPos, tNrm, tw, tr, true) };
    mat.customProgramCacheKey = () => 'horde-vat4' + (base ? base.toString().length : '');
    const im = new THREE.InstancedMesh(g, mat, max); im.frustumCulled = false; im.receiveShadow = false; im.count = 0;
    im.castShadow = shadow;
    if (shadow) { const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = sh => vat(sh, tPos, tNrm, tw, tr, false); dm.customProgramCacheKey = () => 'horde-vat4-depth'; im.customDepthMaterial = dm }
    if (ims.length) im.instanceMatrix = ims[0].instanceMatrix; else im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    S.add(im); ims.push(im) }
  HSTAT.mb += bytes / 1048576;
  return { ims, anim, fx, prv, info, hd, n: 0, max, tris };
}

// the shader: positions and normals from the textures (mixed between two frames), and the hit flash in the colour pass
function vat(sh, tPos, tNrm, tw, tr, colour) {
  sh.uniforms.tPos = { value: tPos }; sh.uniforms.tNrm = { value: tNrm }; sh.uniforms.tW = { value: tw }; sh.uniforms.tR = { value: tr };
  sh.vertexShader = sh.vertexShader.replace('void main() {', `uniform int tW,tR;uniform highp sampler2D tPos;uniform highp sampler2D tNrm;attribute vec4 aAnim;attribute float aFx;attribute vec2 aPrv;varying float vFx;
void main() {
float hn=aAnim.y,hf=aAnim.z,f0=floor(hf),fr=hf-f0,f1=f0+1.0;
if(aAnim.w>0.5){f0=mod(f0,hn);f1=mod(f1,hn);}else{f0=min(f0,hn-1.0);f1=min(f1,hn-1.0);fr=f0==f1?0.0:fr;}
int hx=gl_VertexID%tW,hy=gl_VertexID/tW;ivec2 hc0=ivec2(hx,int(aAnim.x+f0)*tR+hy),hc1=ivec2(hx,int(aAnim.x+f1)*tR+hy),hcp=ivec2(hx,int(aPrv.x+0.5)*tR+hy);
vFx=aFx;`)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=mix(texelFetch(tNrm,hc0,0).xyz,texelFetch(tNrm,hc1,0).xyz,fr);if(aPrv.y>0.0)objectNormal=mix(objectNormal,texelFetch(tNrm,hcp,0).xyz,aPrv.y);objectNormal=normalize(objectNormal*2.0-1.0);')
    .replace('#include <begin_vertex>', 'vec3 transformed=mix(texelFetch(tPos,hc0,0).xyz,texelFetch(tPos,hc1,0).xyz,fr);if(aPrv.y>0.0)transformed=mix(transformed,texelFetch(tPos,hcp,0).xyz,aPrv.y);');
  if (colour) sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying float vFx;\nvoid main() {')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(0.42,0.24,0.18)*vFx;');
}

// one stub body per horde zombie: the AI moves its root like a real rig's. Its head 'bone' reads the baked head track, so the
// hit zones (game.js bodyHit) follow the pose that is drawn, as they do for the full rigs
export function hordeBody(e) {
  const c = { root: new THREE.Object3D(), m: null, mx: null, acts: {}, cur: null, horde: true };
  if (e) c.hb = { isBone: true, getWorldPosition: v => hordeHead(e, v) };
  return c;
}
const _j = new THREE.Matrix4(), _h0 = new THREE.Vector3(), _h1 = new THREE.Vector3();
export function hordeHead(e, v) {
  const T = TYPES[e.key], L = T && (e.hn && T.near ? T.near : T.far), I = L && L.info[e.ha];
  if (!I || !e.hm) return v.set(e.x, (e.c && e.c.root.position.y || 0) + 1.6, e.z);
  let f0 = Math.floor(e.hf), fr = e.hf - f0, f1 = f0 + 1;
  if (I.loop) { f0 %= I.n; f1 %= I.n } else { f0 = Math.min(f0, I.n - 1); f1 = Math.min(f1, I.n - 1); if (f0 === f1) fr = 0 }
  const h = L.hd; _h0.fromArray(h, (I.row + f0) * 3); _h1.fromArray(h, (I.row + f1) * 3);
  return v.copy(_h0).lerp(_h1, fr).applyMatrix4(e.hm);
}

// every frame: pick each horde zombie's detail level and clip from what the AI is doing, advance its frame, write the instances
const FRU = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sp = new THREE.Sphere(new THREE.Vector3(), 1.7), _near = [];
export function drawHorde(dt) {
  for (const T of Object.values(TYPES)) { T.far.n = 0; if (T.near) T.near.n = 0 }
  cam.updateMatrixWorld(); FRU.setFromProjectionMatrix(_pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const cx = cam.position.x, cz = cam.position.z; let culled = 0; _near.length = 0;
  for (const e of EN) { if (!e.D.horde) continue; const T = TYPES[e.key]; if (!T) continue;
    // the hit flash and jolt (actors.js bodyHit does these for the rigs)
    if (e.fl > 0) e.fl -= dt; if (e.jolt) { e.jolt *= Math.exp(-dt * 9); if (e.jolt < 0.004) e.jolt = 0 }
    const r = e.c.root; if (!e.alive && e.sw) { r.rotation.y += e.sw * dt; e.sw *= Math.exp(-dt * 4) }  /* 0.37.0 the round turns it as it goes down */ r.updateMatrix(); e.hm ??= new THREE.Matrix4();
    e.hm.multiplyMatrices(r.matrix, _j.makeRotationX(-(e.jolt || 0) * 0.32 * (e.alive ? 1 : 0.5)));
    _sp.center.set(r.position.x, r.position.y + 0.9, r.position.z); e.seen = FRU.intersectsSphere(_sp);
    const d = Math.hypot(e.x - cx, e.z - cz); e.hd = d;
    if (T.near && e.seen && d < (e.hn ? NEAR_OUT : NEAR_R)) _near.push(e); else setTier(e, T, false) }
  // the nearest NEAR_MAX of each type in view get the full models
  if (_near.length) { _near.sort((a, b) => a.hd - b.hd); const cnt = {}; for (const e of _near) { const k = e.key; cnt[k] = (cnt[k] || 0) + 1; setTier(e, TYPES[k], cnt[k] <= NEAR_MAX) } }
  for (const e of EN) { if (!e.D.horde) continue; const T = TYPES[e.key]; if (!T) continue;
    let L = e.hn ? T.near : T.far;
    let want = 'run', rate = 1;
    if (!e.alive) { if (e.fd > 0) { e.fd -= dt; want = L.info[e.hk] ? e.hk : 'hit'; rate = e.hr || 1.8 } else { want = L.info[e.dk] ? e.dk : 'die'; rate = e.dr || 1.25 } }  /* 0.37.0 some reel for a moment first; each falls its own way */
    else if (e.state === 'wind') { want = 'attack'; rate = 1.7 } else if (e.flinch > 0) { want = L.info[e.hk] ? e.hk : 'hit'; rate = e.hr || 2.2 }
    else if (e.stay) { want = e.stay.k === 'press' ? 'attack' : 'walk'; rate = 0.42 }  /* 0.34.0 waiting outside: hammering on the glass, or shuffling behind those who are */
    else { const sp = Math.hypot(e.vx, e.vz); want = sp > 2.4 ? 'run' : 'walk'; const cs = L.info[want] && L.info[want].speed; rate = cs > 0.2 ? clamp(sp / cs, 0.45, 2.2) : 1 }
    if (!L.info[want] && L !== T.far) { setTier(e, T, false); L = T.far }
    const I = L.info[want] || L.info.run;
    if (e.ha !== want || e.again) { const was = L.info[e.ha]; if (was) { let f = Math.round(e.hf); f = was.loop ? f % was.n : Math.min(f, was.n - 1); e.pr = was.row + f; e.pw = 1 } e.again = false;  /* 0.37.0 eased out of the last pose: it used to snap */   // loops keep their stride phase when run and walk swap; one-shots start at 0
      e.hf = I.loop ? (was && was.loop ? (e.hf / was.n) * I.n : Math.random() * I.n) : want.startsWith('die') ? (e.d0 || 0) * I.n : 0; e.ha = want }
    else if (e.alive && e.stay && want === 'attack') { e.pt = (e.pt ?? Math.random() * 6) + dt * (3.2 + Math.sin(e.wob)); e.hf = (I.n - 1) * (0.5 - 0.42 * Math.cos(e.pt)) }  /* to and fro */
    else { e.hf += dt * I.fps * rate; if (I.loop && e.hf >= I.n) e.hf -= I.n * Math.floor(e.hf / I.n) }
    if (e.pw > 0) e.pw = Math.max(0, e.pw - dt / (e.alive ? 0.11 : 0.16));
    if (!e.seen || L.n >= L.max) { culled++; continue }
    L.ims[0].setMatrixAt(L.n, e.hm); L.anim.setXYZW(L.n, I.row, I.n, e.hf, I.loop ? 1 : 0); L.fx.setX(L.n, e.fl > 0 ? 1 : 0); L.prv.setXY(L.n, e.pr || 0, e.pw > 0 ? e.pw * e.pw * (3 - 2 * e.pw) : 0); L.n++ }
  let far = 0, near = 0;
  for (const T of Object.values(TYPES)) for (const L of [T.far, T.near]) { if (!L) continue; for (const im of L.ims) { im.count = L.n; if (!TOUCH) im.visible = L.n > 0 }
    L.ims[0].instanceMatrix.needsUpdate = true; L.anim.needsUpdate = true; L.fx.needsUpdate = true; L.prv.needsUpdate = true; if (L === T.far) far += L.n; else near += L.n }
  HSTAT.far = far; HSTAT.near = near; HSTAT.culled = culled;
}
// change detail level; a looping clip keeps its phase (the two bakes can differ in length), a one-shot keeps its time
function setTier(e, T, near) { near = !!(near && T.near); if (!!e.hn === near) return;
  const from = e.hn ? T.near : T.far, to = near ? T.near : T.far, a = from.info[e.ha], b = to.info[e.ha];
  if (a && b && a.loop) e.hf = e.hf / a.n * b.n; else if (!b) e.ha = null;
  e.hn = near; e.pw = 0 }
export const hordeReady = () => HKEYS.every(k => TYPES[k]);
export const hordeTris = () => Object.values(TYPES).map(T => T.far.tris);
