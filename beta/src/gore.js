/* 0.16.0 gore, after The House of the Dead 2 Remake (2025) and Scarlet Dawn (Jacob, Dec 22, 2026: "push this towards a modern House of the Dead
   shooter... blow off heads on head shot"). Every piece comes from the zombie's own model:
   - wounds: the body's shader cuts a ragged hole where the round went in and shows wet flesh inside (Left 4 Dead 2's method)
   - lost parts: head, forearms and shins are weighted per vertex, so one number takes a part off cleanly at the joint
   - shards: the head's own triangles, split into skull caps, face, jaw and back, fly off as solid pieces; a shot-off arm is that arm
   - blood: glossy sheets thrown from the wound that tear into ropes and fall, moved entirely on the graphics card */
import { FLOOR, THREE, S, TOUCH, rnd, clamp, CLOCK, later } from './core.js';
import { FX } from './fx.js';
import { snd } from './audio.js';

const NW = 6;  /* wounds a body can carry at once; the oldest is reused */
const PARTS = { head: /(^|rig|:)(Head|head_end|headfront|HeadTop_End|LeftEye|RightEye)$/, armL: /(^|rig|:)Left(ForeArm|Hand.*)$/, armR: /(^|rig|:)Right(ForeArm|Hand.*)$/, legL: /(^|rig|:)Left(Leg|Foot|Toe.*)$/, legR: /(^|rig|:)Right(Leg|Foot|Toe.*)$/ };
const PK = Object.keys(PARTS), ROOTB = { head: /(^|rig|:)Head$/, armL: /(^|rig|:)LeftForeArm$/, armR: /(^|rig|:)RightForeArm$/, legL: /(^|rig|:)LeftLeg$/, legR: /(^|rig|:)RightLeg$/, top: /(^|rig|:)Spine0?2$/ };
const UPPER = /(^|rig|:)(Spine.*|Neck.*|neck.*|Head.*|head.*|LeftEye|RightEye|(Left|Right)(Shoulder|Arm|ForeArm|Hand.*))$/;
const NOISE = `
float gh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float gn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/* u: this body's own numbers. uW: wounds (centre in the bind pose, radius in metres); uCA, uCB: lost parts; uK: metres per bind unit */
const uniforms = (k, loose = 0) => ({ uW: { value: Array.from({ length: NW }, () => new THREE.Vector4(0, 0, 0, 0)) }, uCA: { value: new THREE.Vector4(0, 0, 0, 0) }, uCB: { value: new THREE.Vector2(0, 0) }, uK: { value: k }, uL: { value: loose }, uSh: { value: 1 }, uMe: { value: 0 } });
function patch(m, u, skinned = true) { m.side = THREE.DoubleSide; const was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCA;attribute vec2 aCB;' + (skinned ? 'attribute vec3 aBp;' : '') + 'uniform vec4 uCA;uniform vec2 uCB;varying vec3 vBp;varying float vCut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (skinned ? 'vBp=aBp;' : 'vBp=position;') + 'vCut=min(1.,dot(aCA,uCA)+dot(aCB,uCB));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uW[' + NW + '];uniform float uK,uL,uSh,uMe;varying vec3 vBp;varying float vCut;float gGore;' + NOISE)
      .replace('#include <map_fragment>', `#include <map_fragment>
if(uSh<.999&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>uSh)discard;
{vec3 gp=vBp*uK;float gn1=gn(gp*38.),gn2=gn(gp*95.);float gw=9.;
for(int i=0;i<${NW};i++){if(uW[i].w>0.)gw=min(gw,distance(gp,uW[i].xyz*uK)-uW[i].w);}
if(vCut>.001)gw=min(gw,(.5-vCut)*.32);
gw+=(gn1-.5)*.045+(gn2-.5)*.012;
if(gw<0.)discard;
float gin=gl_FrontFacing?0.:1.-smoothstep(.16,.3,gw);
float gr=max(gin,1.-smoothstep(.004,.022,gw)),gs=1.-smoothstep(.015,.075+.06*gn1,gw);if(uL>.5)gs=max(gs,smoothstep(.2,.46,gn1));
vec3 gf=mix(vec3(.03,.001,.001),vec3(.13,.009,.007),gn1*gn1*1.4);gf=mix(gf,vec3(.3,.22,.15),smoothstep(.7,.8,gn2)*.4*(1.-gin));gf*=1.-.45*gin;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.001,.0012),gs*.88);diffuseColor.rgb=mix(diffuseColor.rgb,gf,gr);gGore=max(gr,gs*.8);
/* melting: the skin runs to dark wet flesh, then holes open in it until nothing is left */
if(uMe>0.){if(gn1*.6+gn2*.4<(uMe-.42)*1.9)discard;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.003,.003)*(.5+gn1),min(1.,uMe*1.5));gGore=max(gGore,min(1.,uMe*1.6));}}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.22,gGore);') };
  m.customProgramCacheKey = () => key + 'gore3' + (skinned ? 1 : 0); m.needsUpdate = true }

/* once per zombie model: which part each vertex belongs to, and the loose pieces cut from its own triangles */
const PIECES = {}, SHARE = new Map(), PACK = new Map();
/* every loose piece waits hidden in the scene, so its shader and mesh reach the graphics card behind the loading screen (the first head to burst froze the game for 0.7 s) */
export function warmGore() { for (const P of Object.values(PIECES)) for (const L of Object.values(P)) if (Array.isArray(L)) for (const q of L) pack(q); }
/* 0.23.2 every loose piece of one kind of zombie goes in one draw (it was one each, twice: up to 88 a frame after a few bombs), and those out of view are left out */
function pack(q) { if (q.B) return q.B; const L = []; for (const P of Object.values(PIECES)) for (const l of Object.values(P)) if (Array.isArray(l)) for (const p of l) if (p.m === q.m && !p.B) L.push(p);
  const B = new THREE.BatchedMesh(MAXL + 4, L.reduce((n, p) => n + p.g.attributes.position.count, 0), 0, q.m); B.castShadow = true; B.frustumCulled = false; B.visible = false; B.raycast = () => {}; B.name = 'loose';
  for (const p of L) { p.id = B.addGeometry(p.g); p.B = B; p.g = null } S.add(B); PACK.set(q.m, B); return B }
export function dressTemplate(key, scene) {
  scene.updateMatrixWorld(true); const out = PIECES[key] = {}; let hc = null; const _p = new THREE.Vector3();
  /* 0.22.0 the parts of a body (eyes, cap, clothes) are each packed to their own scale. All of them are measured on the biggest part's, so a wound sits in the same place on every one: the cop's burst head used to take the whole chest with it */
  const ALL = []; scene.traverse(o => { if (o.isSkinnedMesh) ALL.push(o) }); ALL.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count); const M0 = ALL[0], inv0 = nm => { const i = M0.skeleton.bones.findIndex(b => b.name === nm); return i < 0 ? null : M0.skeleton.boneInverses[i] };
  ALL.forEach(o => { const g = o.geometry, n = g.attributes.position.count, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, B = o.skeleton.bones, part = B.map(b => PK.findIndex(k => PARTS[k].test(b.name)));
    const A = new Float32Array(n * 4), C = new Float32Array(n * 2), up = B.map(b => UPPER.test(b.name)); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const q = si.getComponent(i, j), p = part[q], w = sw.getComponent(i, j); if (up[q]) C[i * 2 + 1] += w; if (p >= 0) { if (p < 4) A[i * 4 + p] += w; else C[i * 2] += w } }
    g.setAttribute('aCA', new THREE.BufferAttribute(A, 4)); g.setAttribute('aCB', new THREE.BufferAttribute(C, 2));
    const jb = B.findIndex(b => inv0(b.name)), RM = jb < 0 ? o.bindMatrix.clone() : inv0(B[jb].name).clone().invert().multiply(o.skeleton.boneInverses[jb]).multiply(o.bindMatrix);
    const P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { _p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(RM); _p.toArray(P, i * 3) } g.setAttribute('aBp', new THREE.BufferAttribute(P, 3));
    const W = (i, p) => p < 4 ? A[i * 4 + p] : C[i * 2], ix = g.index, T = (ix ? ix.count : n) / 3, at = k => ix ? ix.getX(k) : k;
    if (!hc) { const b = new THREE.Box3(); let any = 0; for (let i = 0; i < n; i++) if (W(i, 0) > 0.6) { b.expandByPoint(_p.fromArray(P, i * 3)); any++ } if (any > 60) { hc = b.getCenter(new THREE.Vector3()); hc.h = b.max.y - b.min.y; hc.b = b } }
    /* 0.22.0 the chest and upper arms, for when the whole top of a body goes: torn into quarters */
    const tb = new THREE.Box3(); for (let i = 0; i < n; i++) if (C[i * 2 + 1] > 0.9 && A[i * 4] < 0.1 && A[i * 4 + 1] + A[i * 4 + 2] < 0.1) tb.expandByPoint(_p.fromArray(P, i * 3)); const tx = (tb.min.x + tb.max.x) / 2, ty = tb.min.y + (tb.max.y - tb.min.y) * 0.5, th = tb.max.y - tb.min.y;
    const L = {}; for (let t = 0; t < T; t++) { const a = at(t * 3), b = at(t * 3 + 1), c = at(t * 3 + 2); if (C[a * 2 + 1] + C[b * 2 + 1] + C[c * 2 + 1] > 1.5 && W(a, 0) + W(b, 0) + W(c, 0) + W(a, 1) + W(b, 1) + W(c, 1) + W(a, 2) + W(b, 2) + W(c, 2) < 1.5) { const x = (P[a * 3] + P[b * 3] + P[c * 3]) / 3 - tx, y = (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3 - ty, wo = Math.sin(y * 14 / th + x * 5 / th) * 0.07 * th, nm = 'tor' + (x + wo > 0 ? 'L' : 'R') + (y + wo > 0 ? 1 : 0); (L[nm] || (L[nm] = [])).push(a, b, c); continue }
      for (let p = 0; p < 5; p++) { if (W(a, p) + W(b, p) + W(c, p) < 1.5) continue; let nm = PK[p];
        if (p === 0 && hc) { const x = (P[a * 3] + P[b * 3] + P[c * 3]) / 3 - hc.x, y = ((P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3 - hc.y) / hc.h, z = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3 - hc.z; const wob = Math.sin(x * 9 / hc.h + z * 7 / hc.h) * 0.05;
          nm = y + wob > 0.16 ? (x + wob * hc.h > 0 ? 'capL' : 'capR') : y + wob < -0.24 ? 'jaw' : z > 0 ? 'face' : 'back' } (L[nm] || (L[nm] = [])).push(a, b, c); break } }
    for (const [nm, list] of Object.entries(L)) { if (list.length < 24) continue; const pn = nm in PARTS ? nm : nm.startsWith('tor') ? 'top' : 'head', bi = B.findIndex(b => ROOTB[pn].test(b.name)); if (bi < 0) continue; const inv = inv0(B[bi].name) || o.skeleton.boneInverses[bi], q = new THREE.BufferGeometry(), m = list.length;
      const pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), uv = new Float32Array(m * 2), nm3 = new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4().multiplyMatrices(o.skeleton.boneInverses[bi], o.bindMatrix)); const bb = new THREE.Box3();
      for (let k = 0; k < m; k++) { const i = list[k]; _p.fromArray(P, i * 3).applyMatrix4(inv); bb.expandByPoint(_p); _p.toArray(pos, k * 3); _p.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm3).normalize().toArray(nor, k * 3); if (g.attributes.uv) { uv[k * 2] = g.attributes.uv.getX(i); uv[k * 2 + 1] = g.attributes.uv.getY(i) } }
      const cc = bb.getCenter(new THREE.Vector3()); for (let k = 0; k < m; k++) { pos[k * 3] -= cc.x; pos[k * 3 + 1] -= cc.y; pos[k * 3 + 2] -= cc.z }
      q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); q.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); q.setAttribute('aCA', new THREE.BufferAttribute(new Float32Array(m * 4), 4)); q.setAttribute('aCB', new THREE.BufferAttribute(new Float32Array(m * 2), 2));
      const src = Array.isArray(o.material) ? o.material[0] : o.material; let mt = SHARE.get(src); if (!mt) { SHARE.set(src, mt = src.clone()); patch(mt, uniforms(hc ? 0.24 / hc.h / inv.getMaxScaleOnAxis() : 1, 1), false) } (out[nm] || (out[nm] = [])).push({ g: q, m: mt, c: cc, bone: ROOTB[pn], r: bb.getSize(new THREE.Vector3()).length() * 0.25 }) } });
  out.hc = hc }

/* once per body: its own wound numbers on its own materials */
export function dressRig(c) { let sk = null; c.m.traverse(o => { if (o.isSkinnedMesh && (!sk || o.geometry.attributes.position.count > sk.geometry.attributes.position.count)) sk = o }); if (!sk) return; c.sk = sk; c.root.updateMatrixWorld(true);
  const find = re => sk.skeleton.bones.findIndex(b => re.test(b.name)), h = find(ROOTB.head), f = find(/(^|rig|:)Hips$/); if (h < 0 || f < 0) return;
  const bp = i => new THREE.Vector3().setFromMatrixPosition(sk.skeleton.boneInverses[i].clone().invert()), wp = i => sk.skeleton.bones[i].getWorldPosition(new THREE.Vector3());
  const k = wp(h).distanceTo(wp(f)) / Math.max(1e-6, bp(h).distanceTo(bp(f))), u = uniforms(k); c.gore = { u, k, i: 0, lost: {}, bones: Object.fromEntries(PK.map(p => [p, sk.skeleton.bones[find(ROOTB[p])]])) }; c.gore.bones.top = sk.skeleton.bones[find(/(^|rig|:)Spine$/)] || sk.skeleton.bones[find(ROOTB.top)]; c.gore.chest = sk.skeleton.bones[find(ROOTB.top)];
  c.m.traverse(o => { if (o.isMesh && o.material) for (const m of [].concat(o.material)) patch(m, u, !!o.isSkinnedMesh) }) }
export function cleanRig(c) { const G = c.gore; if (!G) return; for (const w of G.u.uW.value) w.set(0, 0, 0, 0); G.u.uCA.value.set(0, 0, 0, 0); G.u.uCB.value.set(0, 0); G.u.uSh.value = 1; G.u.uMe.value = 0; for (const p in G.lost) G.bones[p] && G.bones[p].scale.setScalar(1); G.lost = {}; G.i = 0; G.half = false }

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/* a hole where the round went in: x, y, z in the world as the body stands now, put back into the pose the model was built in */
export function wound(c, b, x, y, z, r) { const G = c.gore; if (!G || !b) return; const i = c.sk.skeleton.bones.indexOf(b); if (i < 0) return;
  _a.set(x, y, z).applyMatrix4(_m.copy(b.matrixWorld).invert()).applyMatrix4(_m.copy(c.sk.skeleton.boneInverses[i]).invert()); G.u.uW.value[G.i++ % NW].set(_a.x, _a.y, _a.z, r) }
/* the lost parts stay small in the shadow too; called after the clip has posed the body */
export function holdGore(c) { const G = c.gore; if (G) for (const p in G.lost) { const b = G.bones[p]; if (b) b.scale.setScalar(0.02) } }

// ---------- loose pieces ----------
const LOOSE = [], MAXL = TOUCH ? 16 : 44; let LUMP = null;
function throwPiece(q, bone, dx, dz, pow, up = 1) { bone.updateWorldMatrix(true, false); bone.matrixWorld.decompose(_a, _q, _s); if (_s.x < 1e-5) return; const o = new THREE.Object3D(), B = pack(q); while (LOOSE.length >= MAXL) dropPiece(0); o.B = B; o.id_ = B.addInstance(q.id); o.scale.copy(_s); o.quaternion.copy(_q); o.position.copy(q.c).applyMatrix4(bone.matrixWorld); o.updateMatrix(); B.setMatrixAt(o.id_, o.matrix); B.visible = true;
  const sd = rnd(-1, 1); LOOSE.push({ o, v: new THREE.Vector3(dx * pow * rnd(0.2, 1) - dz * sd * pow * 0.8, rnd(2.6, 5.2) * up, dz * pow * rnd(0.2, 1) + dx * sd * pow * 0.8), w: new THREE.Vector3(rnd(-12, 12), rnd(-12, 12), rnd(-12, 12)), r: Math.max(0.03, q.r * _s.x), t: 0, life: rnd(3, 4.5), drip: 0 }) }
function dropPiece(i) { const { B, id_ } = LOOSE[i].o; LOOSE.splice(i, 1); B.deleteInstance(id_); B.visible = LOOSE.some(L => L.o.B === B) }
export function chunks(x, y, z, dx, dz, n, pow = 1) { if (!LUMP) return; for (let i = 0; i < n; i++) { const L = LUMP.free(); L.x = x; L.y = y; L.z = z; const a = rnd(0, 6.28), sp = rnd(0.8, 3.6) * pow; L.vx = Math.cos(a) * sp + dx * 1.6 * pow; L.vy = rnd(1.5, 5) * pow; L.vz = Math.sin(a) * sp + dz * 1.6 * pow; L.s = rnd(0.012, 0.042); L.t = 0; L.life = rnd(1.6, 3); L.rx = rnd(0, 6); L.w = rnd(-14, 14); L.on = true; L.hit = false } }
export function stepGore(dt) { if (!SHEET) return; SHEET.material.uniforms.uT.value = CLOCK.t;
  for (let i = LOOSE.length - 1; i >= 0; i--) { const L = LOOSE[i]; L.t += dt; L.v.y -= 13 * dt; L.o.position.addScaledVector(L.v, dt); _q.setFromAxisAngle(_a.copy(L.w).normalize(), L.w.length() * dt); L.o.quaternion.premultiply(_q);
    if (L.v.y > -4 && (L.drip -= dt) < 0 && L.t < 0.6) { L.drip = 0.05; FX.puff.add({ x: L.o.position.x, y: L.o.position.y, z: L.o.position.z, vx: 0, vy: 0, vz: 0, life: 0.3, s0: 0.09, s1: 0.03, c: [0.3, 0.015, 0.012], a0: 0.9, a1: 0.4, grav: 9 }) }
    const fy = L.v.y < 0 && FLOOR.up ? FLOOR.up(L.o.position.x, L.o.position.z) : L.v.y < 0 && L.o.position.y < 0.6 ? FLOOR.y(L.o.position.x, L.o.position.z) : 0; if (L.o.position.y < L.r + fy && L.v.y < 0) { L.o.position.y = L.r + fy; if (L.v.y < -2.2) { L.v.y *= -0.32; FX.splat.add(L.o.position.x, L.o.position.z, rnd(0.35, 0.7)); snd('flesh', { vol: 0.25, x: L.o.position.x, z: L.o.position.z, gap: 0.08, rate: 0.8 }) } else L.v.y = 0; L.v.x *= 0.5; L.v.z *= 0.5; L.w.multiplyScalar(0.35) }
    if (L.t > L.life - 0.9) { L.o.position.y -= dt * (L.r + 0.06) * 1.25; L.o.scale.multiplyScalar(1 - dt * 0.6) }  /* it soaks away into the ground too */ if (L.t > L.life) dropPiece(i); else { L.o.updateMatrix(); L.o.B.setMatrixAt(L.o.id_, L.o.matrix) } }
  LUMP.step(dt) }
export function clearGore() { while (LOOSE.length) dropPiece(LOOSE.length - 1); if (LUMP) for (const p of LUMP.P) p.on = false; if (SHEET) { for (const o of [SHEET, DROPS]) { o.geometry.attributes.iT.array.fill(-99); o.geometry.attributes.iT.needsUpdate = true } } }

/* take a part off: part is a key of PARTS; the head can also lose only its top (half) and keep the jaw */
export function cutPart(c, key, part, dx, dz, pow = 1, half = false) { const G = c.gore, L = PIECES[key]; if (!G || G.lost[part]) return false; const b = G.bones[part]; if (!b) return false; c.root.updateMatrixWorld(true);
  if (part === 'head' && half && !G.half && L && L.hc) { G.half = true; const h = L.hc, sd = Math.random() < 0.5 ? -1 : 1; _a.set(h.x + sd * h.h * 0.16, h.y + h.h * 0.3, h.z + h.h * 0.05); G.u.uW.value[G.i++ % NW].set(_a.x, _a.y, _a.z, h.h * G.k * 0.47); for (const n of ['capL', 'capR']) for (const q of L[n] || []) throwPiece(q, b, dx, dz, 2.6 * pow, 1.1); b.getWorldPosition(_b); burst(_b.x, _b.y + 0.16, _b.z, dx, dz, 1.15 * pow); chunks(_b.x, _b.y + 0.16, _b.z, dx, dz, TOUCH ? 5 : 12, pow); return true }
  b.getWorldPosition(_b); const names = part === 'head' ? G.half ? ['face', 'jaw', 'back'] : ['capL', 'capR', 'face', 'jaw', 'back'] : [part];
  if (L) for (const n of names) for (const q of L[n] || []) throwPiece(q, b, dx, dz, (part === 'head' ? 2.6 : 1.8) * pow);
  G.lost[part] = true; if (part === 'legR') G.u.uCB.value.x = 1; else G.u.uCA.value.setComponent(PK.indexOf(part), 1);
  const y = _b.y + (part === 'head' ? 0.08 : 0); burst(_b.x, y, _b.z, dx, dz, part === 'head' ? 1.35 * pow : 0.85 * pow); if (part === 'head') burst(_b.x, y, _b.z, dx, dz, 0.9 * pow); chunks(_b.x, y, _b.z, dx, dz, (TOUCH ? 0.4 : 1) * (part === 'head' ? 20 : 8) | 0, pow);
  snd('gore', { vol: part === 'head' ? 0.95 : 0.7, x: _b.x, z: _b.z, gap: 0.04, max: 3, rate: rnd(0.9, 1.1) });
  /* the stump pumps for a moment */
  for (let i = 1; i <= (part === 'head' ? 4 : 2); i++) later(i * 0.13, () => { if (!G.lost[part] || !c.root.parent) return; b.getWorldPosition(_b); burst(_b.x, _b.y, _b.z, rnd(-0.4, 0.4), rnd(-0.4, 0.4), 0.5 - i * 0.07, 1.6) });
  return true }

/* 0.22.0 (Jacob: "everything but the legs should have blown away here. the legs would have slumped to the ground"): the head, the arms and the chest in pieces; the legs are left */
export function cutTop(c, key, dx, dz, pow = 1) { const G = c.gore, L = PIECES[key]; if (!G || G.lost.top || !G.bones.top || !G.chest) return false; c.root.updateMatrixWorld(true); const b = G.chest; b.getWorldPosition(_b); const x = _b.x, y = _b.y, z = _b.z;
  if (L) { for (const n of ['torL0', 'torL1', 'torR0', 'torR1']) for (const q of L[n] || []) throwPiece(q, b, dx, dz, 2.4 * pow, 0.9);
    for (const p of ['armL', 'armR']) if (!G.lost[p]) for (const q of L[p] || []) throwPiece(q, G.bones[p], dx, dz, 2.6 * pow); if (!G.lost.head) for (const n of G.half ? ['face', 'jaw', 'back'] : ['capL', 'capR', 'face', 'jaw', 'back']) for (const q of L[n] || []) throwPiece(q, G.bones.head, dx, dz, 2.2 * pow) }
  G.lost.top = true; G.u.uCB.value.y = 1; for (let i = 0; i < 3; i++) burst(x, y - 0.12 + i * 0.16, z, dx, dz, 1.5 * pow); chunks(x, y, z, dx, dz, TOUCH ? 12 : 34, 1.25 * pow); snd('gore', { vol: 1, x, z, gap: 0.04, max: 3, rate: 0.85 });
  for (let i = 1; i <= 3; i++) later(i * 0.12, () => { if (!G.lost.top || !c.root.parent) return; G.bones.top.getWorldPosition(_b); burst(_b.x, _b.y, _b.z, rnd(-0.3, 0.3), rnd(-0.3, 0.3), 0.6 - i * 0.1, 1.4) }); return true }

// ---------- blood ----------
/* one draw for all of it: each splash is a flat sheet of points fired from the wound, fast at the tip and slow at the root, so it stretches; the
   shader tears holes in it as it ages until only ropes and drops are left */
const NS = TOUCH ? 24 : 64, SA = TOUCH ? 7 : 13, SL = TOUCH ? 12 : 24; const ND = TOUCH ? 120 : 700; let SHEET = null, DROPS = null, sN = 0, dN = 0;
export function initGore() { if (SHEET) return;
  const inst = (base, n, keys) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.instanceCount = n;
    for (const [k, w] of keys) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * w), w); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) } g.attributes.iT.array.fill(-99); return g };
  const uT = { value: 0 }, TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  /* thick liquid: nearly black red where it is deep, clear red only at a thin edge, one hard wet glint */
  const WET = `vec3 wet(vec3 N,vec3 V,float thin){vec3 L=normalize(vec3(.35,.9,.45));float df=.35+.65*max(0.,dot(N,L));vec3 H=normalize(L+V);float fr=pow(1.-max(0.,dot(N,V)),4.);
float sp=pow(max(0.,dot(N,H)),90.)*.55+pow(max(0.,dot(N,normalize(V+vec3(0.,.25,0.)))),60.)*.22;return mix(vec3(.022,.0004,.0008),vec3(.12,.003,.003),thin)*df+vec3(.9,.6,.55)*sp+vec3(.05,.012,.01)*fr;}`;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: true, uniforms: { uT },
    vertexShader: `attribute vec3 iO,iD;attribute vec4 iP;attribute float iT;uniform float uT;varying vec2 vS;varying vec3 vW,vN,vTa,vTs;varying float vA,vR;
float h1(float n){return fract(sin(n*127.1)*43758.5);}float n1(float x){float i=floor(x);return mix(h1(i),h1(i+1.),smoothstep(0.,1.,fract(x)));}
vec3 at(float a,float s,float t,vec3 D,vec3 A,vec3 B){float j=n1(a*3.+iP.x*40.),j2=n1(s*3.4+a*1.7+iP.x*90.);
vec3 v=D*(.3+s*3.6*(.45+.85*j))+A*a*iP.z*(.2+s*1.2)+B*(j2-.5)*1.7*s+A*(n1(s*5.+iP.x*20.)-.5)*.55;
v*=iP.y*1.5;float k=3.4;vec3 p=iO+v*(1.-exp(-k*t))/k;p.y-=4.4*t*t*(1.-.45*s*(1.-min(1.,t*1.6)));p.y=max(p.y,.02);return p;}
void main(){float t=uT-iT,a=position.x,s=position.y+.5;vR=iP.x;vA=t/iP.w;vS=vec2(a,s);
if(t<0.||t>iP.w){gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 D=normalize(iD),R=normalize(cross(D,vec3(.01,1.,.02))),U=cross(R,D);float ro=iP.x*6.283;vec3 A=R*cos(ro)+U*sin(ro),B=cross(D,A);
vec3 p=at(a,s,t,D,A,B);vTa=(at(a+.08,s,t,D,A,B)-p)/.08;vTs=(at(a,s+.04,t,D,A,B)-p)/.04;vN=cross(vTa,vTs);vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 vS;varying vec3 vW,vN,vTa,vTs;varying float vA,vR;` + NOISE + WET + `
/* long cells along the flow make ropes; the fine layer beads them up as it ages */
float hh(float a,float s){vec3 q=vec3(a*4.6+vR*30.,s*1.5-vA*.5,vR*17.);return gn(q)*.55+gn(q*vec3(2.3,2.6,1.))*.3+gn(q*vec3(4.6,9.,1.))*(.1+.12*vA);}
void main(){float a=vS.x,s=vS.y,n=hh(a,s);
float th=n+.26*(1.-a*a)-.2*s-smoothstep(0.,1.,vA)*.5-.4-smoothstep(.7,1.,s)*.25-(1.-smoothstep(0.,.1+vA*.5,s))*vA*.9;
float w=max(fwidth(th),.0005),al=smoothstep(0.,w*1.6,th);if(al<.02)discard;
vec3 V=normalize(cameraPosition-vW),Ta=vTa/max(.05,length(vTa)),Ts=vTs/max(.05,length(vTs)),N=normalize(vN+1e-6);if(dot(N,V)<0.)N=-N;
float ga=(hh(a+.03,s)-n)/.03,gs=(hh(a,s+.03)-n)/.03,rim=1.-smoothstep(0.,.14,th);N=normalize(N-Ta*(ga*.42)*(1.+rim)-Ts*(gs*.3));
gl_FragColor=vec4(wet(N,V,1.-smoothstep(0.,.22,th)),al);` + TAIL });
  SHEET = new THREE.Mesh(inst(new THREE.PlaneGeometry(2, 1, SA - 1, SL - 1), NS, [['iO', 3], ['iD', 3], ['iP', 4], ['iT', 1]]), m); SHEET.frustumCulled = false; SHEET.renderOrder = 2; S.add(SHEET);
  /* the spray round it: round drops, drawn out along the way they fly */
  const dm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT },
    vertexShader: `attribute vec3 iO,iD;attribute vec2 iP;attribute float iT;uniform float uT;varying vec2 vS;varying vec3 vR3,vU3,vV;
void main(){float t=uT-iT;vS=position.xy;if(t<0.||t>iP.y){gl_Position=vec4(2.,2.,2.,1.);return;}
float k=1.6,e=exp(-k*t);vec3 p=iO+iD*(1.-e)/k;p.y-=4.9*t*t;vec3 v=iD*e;v.y-=9.8*t;if(p.y<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 V=normalize(cameraPosition-p),d=v-V*dot(v,V);float sp=length(d);d=sp>.01?d/sp:vec3(0.,1.,0.);vec3 r=cross(d,V);float z=iP.x*(1.-.35*t/iP.y);
vR3=r;vU3=d;vV=V;p+=r*position.x*z+d*position.y*z*(1.+min(4.5,sp*.55));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 vS;varying vec3 vR3,vU3,vV;` + WET + `
void main(){float y=vS.y,x=vS.x/(1.-.35*max(0.,-y)*1.4),r=x*x+y*y;float w=fwidth(r),al=1.-smoothstep(1.-w*1.5,1.,r);if(al<.02)discard;vec3 V=normalize(vV),N=normalize(vR3*x+vU3*y*.6+V*sqrt(max(.02,1.-min(r,1.))));gl_FragColor=vec4(wet(N,V,.35+.5*smoothstep(.5,1.,r)),al);` + TAIL });
  DROPS = new THREE.Mesh(inst(new THREE.PlaneGeometry(2, 2), ND, [['iO', 3], ['iD', 3], ['iP', 2], ['iT', 1]]), dm); DROPS.frustumCulled = false; DROPS.renderOrder = 3; S.add(DROPS);
  /* flesh crumbs: one instanced lump, no two at the same size or turn */
  const lg = new THREE.IcosahedronGeometry(1, 1), lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) { _a.fromBufferAttribute(lp, i); const k = 0.7 + 0.5 * Math.abs(Math.sin(_a.x * 5.1 + _a.y * 3.7) * Math.cos(_a.z * 4.3)); lp.setXYZ(i, _a.x * k * 1.3, _a.y * k * 0.75, _a.z * k) } { const ln = lg.attributes.normal; for (let i = 0; i < lp.count; i++) { _a.fromBufferAttribute(lp, i).normalize(); ln.setXYZ(i, _a.x + 0.7 * Math.sin(_a.y * 9), _a.y + 0.7 * Math.sin(_a.z * 8), _a.z + 0.7 * Math.sin(_a.x * 7)) } }
  const N = TOUCH ? 40 : 140, im = new THREE.InstancedMesh(lg, new THREE.MeshStandardMaterial({ color: 0x220303, roughness: 0.62, envMapIntensity: 0.3, flatShading: false, metalness: 0 }), N); im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; S.add(im);
  const P = Array.from({ length: N }, () => ({ on: false })), o = new THREE.Object3D(); let ni = 0;
  LUMP = { P, free: () => P[ni++ % N], step(dt) { let n = 0; for (const L of P) { if (!L.on) continue; L.t += dt; if (L.t > L.life) { L.on = false; continue } if (!L.hit) { L.vy -= 14 * dt; L.x += L.vx * dt; L.y += L.vy * dt; L.z += L.vz * dt; L.rx += L.w * dt; if (L.y < 0.3 && L.y < 0.03 + FLOOR.y(L.x, L.z)) { L.y = 0.03 + FLOOR.y(L.x, L.z); L.hit = true; if (Math.random() < 0.3) FX.splat.add(L.x, L.z, rnd(0.15, 0.4)) } }
      const k = L.s * Math.min(1, (L.life - L.t) * 3); o.position.set(L.x, L.y, L.z); o.rotation.set(L.rx, L.rx * 0.7, 0); o.scale.set(k, k, k); o.updateMatrix(); im.setMatrixAt(n++, o.matrix) } im.count = n; im.instanceMatrix.needsUpdate = true } } }
/* a splash from a wound. dx, dz: the way the round was going. Like the Remake, it goes across the screen more than away from you, so you see all of it */
export function burst(x, y, z, dx, dz, pow = 1, up = 0.55) { if (!SHEET) return; const G = SHEET.geometry.attributes, sd = Math.random() < 0.5 ? -1 : 1, k = rnd(0.55, 1), ax = dx * 0.3 - dz * sd * k, az = dz * 0.3 + dx * sd * k, ns = TOUCH || pow < 0.6 ? 1 : 3;
  for (let q = 0; q < ns; q++) { const i = sN++ % NS, w = q ? 0.6 : 0; G.iO.setXYZ(i, x, y, z); G.iD.setXYZ(i, ax + rnd(-w, w), up * rnd(0.6, 1.5) + rnd(0, w), az + rnd(-w, w)); G.iP.setXYZW(i, Math.random(), pow * (q ? rnd(0.55, 0.95) : 1), rnd(0.3, 0.75), rnd(0.5, 0.85)); G.iT.setX(i, CLOCK.t) }
  const g = DROPS.geometry.attributes, nd = (TOUCH ? 8 : 34) * Math.min(1.5, pow) | 0; for (let q = 0; q < nd; q++) { const i = dN++ % ND, v = rnd(0.8, 5.2) * pow, c = 0.55; g.iO.setXYZ(i, x, y, z); g.iD.setXYZ(i, (ax + rnd(-c, c)) * v, (up * rnd(0.5, 1.9) + rnd(-0.2, 0.3)) * v, (az + rnd(-c, c)) * v); const b = Math.random(); g.iP.setXY(i, 0.004 + b * b * b * 0.02, rnd(0.4, 1.1)); g.iT.setX(i, CLOCK.t) }
  for (const o of [G, g]) for (const n of ['iO', 'iD', 'iP', 'iT']) o[n].needsUpdate = true;
  const D = pow * rnd(0.6, 1.4); later(rnd(0.3, 0.5), () => FX.splat.add(x + ax * D, z + az * D, rnd(0.5, 1) * Math.max(0.6, pow))) }
export const pool = (x, z, s) => FX.pool.add(x, z, s);
