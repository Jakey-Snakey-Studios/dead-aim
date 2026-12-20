// The Horde (0.29.0 prototype, Jacob, Dec 18, 2026: "Build Horde Prototype", after asking how to add Days Gone-style elements).
// A horde of 200+ zombies has to cost about what 24 did. Each zombie type is drawn as ONE instanced mesh (3 draw calls for the
// whole horde). Its clips are baked on the loading screen into vertex animation textures: every frame of every clip, every
// vertex's skinned position and normal, read in the vertex shader by gl_VertexID. No skeletons or mixers at run time.
// The models are reduced copies of the street zombies (assets/horde, tools: gltf-transform weld + meshopt simplify):
// about 1,300 triangles on desktop and 700 to 860 on touch (the street zombies are 3,200).
// Horde zombies are ordinary entries in EN with a body stub (no rig), so the rifle, piercing rounds, frags, barrels and
// blasts all hit them through the same code as every other enemy.
import { THREE, S, TOUCH, clamp } from './core.js';
import { TPL, template } from './cast.js';
import { EN } from './actors.js';
import * as SU from 'three/addons/utils/SkeletonUtils.js';

const FPS = TOUCH ? 20 : 24;
// baked clips: [our name, the model's clip, loops, seconds kept]. Only what plays is baked: the lunge tell shows about 0.7 s of
// the scream and a flinch about 0.4 s of the hit (iPad: 6 MB of textures, was 11.5 MB with whole clips at 24 fps)
const CLIPS = [['run', 'Run', true, 9], ['walk', 'Walk', true, 9], ['attack', 'Zombie Scream', false, 1.2], ['hit', 'Hit Reaction', false, 0.6], ['die', 'Shot and Fall Forward', false, 9]];
export const HKEYS = ['h_worker', 'h_officer', 'h_runner'];
const FILES = { h_worker: ['worker', 1.78], h_officer: ['officer', 1.8], h_runner: ['runner', 1.72] };
export const HMAX = TOUCH ? 240 : 360;   // instances per type (alive plus falling bodies)
const TYPES = {};

export async function loadHorde() {
  await Promise.all(HKEYS.map(k => template(k, 'assets/horde/' + (TOUCH ? 'm/' : '') + FILES[k][0] + '.glb', FILES[k][1], { rim: [0.2, 0.22, 0.26] })));
  for (const k of HKEYS) if (TPL[k]) TYPES[k] = bake(k);
}

// bake one type: positions and normals of every vertex for every frame, as half floats, one texture row per frame
function bake(key) {
  const t = TPL[key], body = SU.clone(t.scene); body.scale.multiplyScalar(t.k); body.position.y = t.y;
  const wrap = new THREE.Group(); wrap.add(body);
  let sm = null; body.traverse(o => { if (!sm && o.isSkinnedMesh) sm = o });
  const mx = new THREE.AnimationMixer(body), geo = sm.geometry, nv = geo.attributes.position.count, pos = geo.attributes.position, nor = geo.attributes.normal;
  const info = {}; let rows = 0;
  for (const [name, cn, loop, keep] of CLIPS) { const c = t.clips[cn] || t.clips[name]; if (!c) continue; const dur = Math.min(c.duration, keep);
    const n = Math.max(2, Math.round(dur * FPS) + (loop ? 0 : 1)); info[name] = { row: rows, n, loop, dur, speed: (c.userData && c.userData.speed) || 0, c }; rows += n }
  const P = new Uint16Array(nv * rows * 4), N = new Uint16Array(nv * rows * 4), H = THREE.DataUtils.toHalfFloat;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), n0 = new THREE.Vector3(), fy = new Float32Array(nv);
  for (const [name, I] of Object.entries(info)) {
    mx.stopAllAction(); const act = mx.clipAction(I.c); act.reset().play();
    for (let f = 0; f < I.n; f++) {
      const tt = I.loop ? f / I.n * I.dur : Math.min(I.c.duration - 1e-4, f / (I.n - 1) * I.dur);
      mx.setTime(tt); wrap.updateMatrixWorld(true); const mw = sm.matrixWorld;
      let lo = 1e9;
      for (let i = 0; i < nv; i++) {
        a.fromBufferAttribute(pos, i); n0.fromBufferAttribute(nor, i); b.copy(a).addScaledVector(n0, 0.05);
        sm.applyBoneTransform(i, a); sm.applyBoneTransform(i, b); a.applyMatrix4(mw); b.applyMatrix4(mw); b.sub(a).normalize();
        const o = ((I.row + f) * nv + i) * 4; P[o] = H(a.x); P[o + 2] = H(a.z); fy[i] = a.y; if (a.y < lo) lo = a.y;
        N[o] = H(b.x); N[o + 1] = H(b.y); N[o + 2] = H(b.z); P[o + 3] = N[o + 3] = H(1) }
      // the death clip ends on the street: its lowest point rests 3 cm up (the same rule as groundBody for the full rigs)
      const dy = name === 'die' ? 0.03 - lo : 0;
      for (let i = 0; i < nv; i++) P[((I.row + f) * nv + i) * 4 + 1] = H(fy[i] + dy) }
  }
  mx.stopAllAction();
  const tex = d => { const x = new THREE.DataTexture(d, nv, rows, THREE.RGBAFormat, THREE.HalfFloatType); x.minFilter = x.magFilter = THREE.NearestFilter; x.generateMipmaps = false; x.needsUpdate = true; return x };
  const tPos = tex(P), tNrm = tex(N);
  // the instanced body: the same triangles and UVs, positions come from the textures
  const g = new THREE.BufferGeometry(); g.setIndex(geo.index); g.setAttribute('position', pos); g.setAttribute('normal', nor); if (geo.attributes.uv) g.setAttribute('uv', geo.attributes.uv);
  const anim = new THREE.InstancedBufferAttribute(new Float32Array(HMAX * 4), 4); anim.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAnim', anim);
  const src = sm.material, mat = src.clone(), base = src.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => { if (base) base.call(src, sh, r);
    sh.uniforms.tPos = { value: tPos }; sh.uniforms.tNrm = { value: tNrm };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform highp sampler2D tPos;uniform highp sampler2D tNrm;attribute vec4 aAnim;\nvoid main() {')
      .replace('#include <beginnormal_vertex>', `float hn=aAnim.y,hf=aAnim.z,f0=floor(hf),fr=hf-f0,f1=f0+1.0;
if(aAnim.w>0.5){f0=mod(f0,hn);f1=mod(f1,hn);}else{f0=min(f0,hn-1.0);f1=min(f1,hn-1.0);fr=f0==f1?0.0:fr;}
ivec2 hc0=ivec2(gl_VertexID,int(aAnim.x+f0)),hc1=ivec2(gl_VertexID,int(aAnim.x+f1));
vec3 hPos=mix(texelFetch(tPos,hc0,0).xyz,texelFetch(tPos,hc1,0).xyz,fr);
vec3 objectNormal=normalize(mix(texelFetch(tNrm,hc0,0).xyz,texelFetch(tNrm,hc1,0).xyz,fr));`)
      .replace('#include <begin_vertex>', 'vec3 transformed=hPos;') };
  mat.customProgramCacheKey = () => 'horde-vat1';
  const im = new THREE.InstancedMesh(g, mat, HMAX); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.count = 0;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); S.add(im);
  return { im, anim, info, n: 0, tris: g.index.count / 3 };
}

// one stub body per horde zombie: the AI moves its root like a real rig's; nothing here touches the scene
export const hordeBody = () => ({ root: new THREE.Object3D(), m: null, mx: null, acts: {}, cur: null, horde: true });

// every frame: pick each horde zombie's clip from what the AI is doing, advance its frame, write the instances
export function drawHorde(dt) {
  for (const T of Object.values(TYPES)) T.n = 0;
  for (const e of EN) { if (!e.D.horde) continue; const T = TYPES[e.key]; if (!T || T.n >= HMAX) continue;
    let want = 'run', rate = 1;
    if (!e.alive) { want = 'die'; rate = 1.25 } else if (e.state === 'wind') { want = 'attack'; rate = 1.7 } else if (e.flinch > 0) { want = 'hit'; rate = 2.2 }
    else { const sp = Math.hypot(e.vx, e.vz); want = sp > 2.4 ? 'run' : 'walk'; const cs = T.info[want] && T.info[want].speed; rate = cs > 0.2 ? clamp(sp / cs, 0.45, 2.2) : 1 }
    const I = T.info[want] || T.info.run;
    if (e.ha !== want) { const was = T.info[e.ha];   // loops keep their stride phase when run and walk swap; one-shots start at 0
      e.hf = I.loop ? (was && was.loop ? (e.hf / was.n) * I.n : Math.random() * I.n) : 0; e.ha = want }
    else { e.hf += dt * FPS * rate; if (I.loop && e.hf >= I.n) e.hf -= I.n * Math.floor(e.hf / I.n) }
    const r = e.c.root; r.updateMatrix(); T.im.setMatrixAt(T.n, r.matrix);
    T.anim.setXYZW(T.n, I.row, I.n, e.hf, I.loop ? 1 : 0); T.n++ }
  for (const T of Object.values(TYPES)) { T.im.count = T.n; T.im.instanceMatrix.needsUpdate = true; T.anim.needsUpdate = true }
}
export const hordeReady = () => HKEYS.every(k => TYPES[k]);
export const hordeTris = () => Object.values(TYPES).map(T => T.tris);
