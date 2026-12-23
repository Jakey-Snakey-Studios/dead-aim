// Character templates: load once, normalise height, alias clip names, give the cast one look (levelled colour, rim light).
import { HIFX, THREE, load, opt, TOUCH, clamp } from './core.js';
import { dressTemplate, dressRig } from './gore.js';
import * as SU from 'three/addons/utils/SkeletonUtils.js';

export const TPL = {}; window.__TPL = TPL;
// clip aliases per model family -> idle, walk, run, attack, hit, die, shoot, roar, throw
const ALIAS = {
  'Zombie Scream': 'attack', 'Hit Reaction': 'hit', 'Gunshot Reaction': 'hit', 'Shot and Fall Forward': 'die', 'Shot and Fall Backward': 'die',
  'Walk Forward While Shooting': 'shoot', Idle: 'idle', Walk: 'walk', Run: 'run', Attack: 'attack', Hit: 'hit', Death: 'die', Scream: 'roar',
  Throw: 'throw', Roar: 'roar', HitBig: 'hit', DieB: 'die', Prowl: 'run'
};
const LUMC = {};
function texLum(t) { const im = t && t.image; if (!im || !im.width) return 0.35; if (LUMC[t.uuid]) return LUMC[t.uuid];
  try { const cv = document.createElement('canvas'); cv.width = cv.height = 24; const g = cv.getContext('2d'); g.drawImage(im, 0, 0, 24, 24); const d = g.getImageData(0, 0, 24, 24).data; let s = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 10) continue; const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255; if (l < 0.02) continue; s += l; n++ } return LUMC[t.uuid] = n ? s / n : 0.35 } catch (e) { return 0.35 } }
const GRADE = new THREE.Color(0.93, 0.95, 1.0);
// one material response for the world (0.17.0): no bright outliers (jersey barriers and crates glowed against the night street),
// no mirror-smooth or chrome props, same no-normal-map policy as the cast. Albedo x colour is capped at the cast's level.
export function unifyWorld(root) { const seen = new Set(); let n = 0;
  root.traverse(o => { if (!o.isMesh || !o.material) return; for (const m of [].concat(o.material)) { if (seen.has(m) || !m.isMeshStandardMaterial || m.transparent || m.blending !== THREE.NormalBlending) continue; seen.add(m);
    const tl = m.map ? texLum(m.map) : 1, cl = 0.299 * m.color.r + 0.587 * m.color.g + 0.114 * m.color.b, L = tl * cl;
    if (L > 0.42) { m.color.multiplyScalar(0.42 / L); n++ }
    if (m.roughness < 0.45 && !m.userData.wet) m.roughness = 0.45; if (m.metalness > 0.5 && !m.userData.metal) m.metalness = 0.5; m.normalMap = null; m.needsUpdate = true } });
  return n }
// one look for the whole cast: levelled albedo, a little desaturation toward the night grade, a coloured rim so they read on dark ground
function look(root, rim, boost, hi = false, skin = false) {
  const rc = new THREE.Color(...rim), seen = new Set(); // 0.25.0: neutral and faint (see RIM in actors.js)
  root.traverse(o => { if (!o.isMesh || !o.material || seen.has(o.material)) return; const m = o.material; seen.add(m);
    if (m.emissive) { m.emissive.setRGB(0, 0, 0); m.emissiveMap = null }
    if (m.map && m.color) m.color.setScalar(skin ? clamp(0.17 / Math.max(0.05, texLum(m.map)), 0.4, 0.95) : clamp(0.34 / Math.max(0.05, texLum(m.map)), 0.7, 1.6) * boost);
    if (m.roughness !== undefined && !hi) { m.roughnessMap = null; m.metalnessMap = null; m.metalness = 0.05; m.roughness = 0.62 }
    if (hi) { m.metalnessMap = null; m.metalness = 0.02; m.roughnessMap = null; m.roughness = 0.55; if (m.normalMap) m.normalScale.setScalar(1.25) } else m.normalMap = null;  /* 0.16.0 PC: the street zombies keep their surface detail */
    m.transparent = false; m.depthWrite = true; m.side = THREE.FrontSide;
    m.onBeforeCompile = sh => { sh.uniforms.rimC = { value: rc }; sh.uniforms.gradeC = { value: GRADE };
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 rimC;uniform vec3 gradeC;\nvoid main() {')
        .replace('#include <map_fragment>', '#include <map_fragment>\n{float gl=dot(diffuseColor.rgb,vec3(0.299,0.587,0.114));diffuseColor.rgb=mix(diffuseColor.rgb,gl*gradeC,0.14);' + (skin ? 'diffuseColor.rgb=max(vec3(0.),mix(vec3(gl),diffuseColor.rgb,1.4))*mix(1.,.55,smoothstep(.1,.45,gl))*vec3(1.,.98,.88);' : '') + '}')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float rf=1.0-abs(dot(normalize(vViewPosition),normal));totalEmissiveRadiance+=rimC*rf*rf*rf*rf*0.6;}')
        /* 0.20.0 out past the torch a body is a dark shape; its face comes up as it reaches the light */
        .replace('#include <opaque_fragment>', 'outgoingLight*=1.-.72*smoothstep(11.,25.,length(vViewPosition));\n#include <opaque_fragment>') };
    m.customProgramCacheKey = () => 'cast4' + (hi ? 'h' : '') + (skin ? 's' : ''); m.needsUpdate = true });
}
// load a model, measure it in its first pose and remember the scale for height h
// which local axis of a bone's parent points up in the world (0 x, 1 y, 2 z)
const _uq = new THREE.Quaternion(), _uv = new THREE.Vector3();
function upAxis(b) { if (!b.parent) return 1; b.parent.getWorldQuaternion(_uq); _uv.set(0, 1, 0).applyQuaternion(_uq.invert()); const a = [Math.abs(_uv.x), Math.abs(_uv.y), Math.abs(_uv.z)]; return a.indexOf(Math.max(...a)) }
/* 0.16.0 the street zombies' reaction, crawl and death clips (Mixamo, put on their own skeletons by tools/retarget/zombies.mjs) */
const GORE = new Set(['worker', 'officer', 'runner', 'cop']); let RB = null;
async function reactClips(key) { const b = await (RB ||= fetch('assets/anim/zombies.bin').then(r => { if (!r.ok) throw new Error('zombies.bin ' + r.status); return r.arrayBuffer() }).catch(e => { console.warn('reaction clips', e); return null })); if (!b) return [];
  const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), A = new Int16Array(b, 4 + n), R = H.rigs[key]; if (!R) return []; const nb = R.bones.length;
  return Object.entries(R.clips).map(([name, C]) => { const t = Float32Array.from({ length: C.n }, (_, i) => i / H.fps), T = [new THREE.VectorKeyframeTrack(R.bones[0] + '.position', t, Float32Array.from({ length: C.n * 3 }, (_, i) => A[C.off + i] / 32767 * C.pk))];
    for (let j = 0; j < nb; j++) { const v = new Float32Array(C.n * 4); for (let i = 0; i < C.n; i++) for (let q = 0; q < 4; q++) v[i * 4 + q] = A[C.off + C.n * 3 + (i * nb + j) * 4 + q] / 32767; T.push(new THREE.QuaternionKeyframeTrack(R.bones[j] + '.quaternion', t, v)) }
    return new THREE.AnimationClip(name, (C.n - 1) / H.fps, T) }) }
export async function template(key, path, h, { rim = [0.3, 0.12, 0.08], boost = 1, optional = false, prepare = null, extra = null, hi = null } = {}) {
  const [g, ex, gh] = await Promise.all([optional ? opt(path) : load(path), extra ? fetch(extra).then(r => r.json()) : null, hi && HIFX ? opt(hi, true) : null]); if (!g) return null;
  if (gh) g.scene = gh.scene;  /* 0.16.0 the full model, moved by the light one's clips (same skeleton) */
  // extra clips retargeted offline onto this rig (0.16.0: Mixamo's Pro Rifle Pack on the Meshy rifleman, tools/retarget)
  if (ex) for (const j of ex.clips) g.animations.push(THREE.AnimationClip.parse(j));
  if (GORE.has(key)) for (const k of await reactClips(key)) g.animations.push(k);
  const scene = g.scene; if (prepare) prepare(scene);
  scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = key === 'hero' } }); // 0.17.0: every character casts the same real shadow (one shadow look for the whole cast) // 0.16.0: the horde uses the blob shadows only (half the draw calls in a big fight)
  look(scene, rim, boost, !!gh, GORE.has(key)); if (GORE.has(key)) dressTemplate(key, scene);
  const clips = {}; for (const c of g.animations) { const a = ALIAS[c.name] || c.name; if (!clips[a]) clips[a] = c; clips[c.name] = c }
  const probe = SU.clone(scene); const mx = new THREE.AnimationMixer(probe); const first = clips.idle || clips.walk || clips.run || g.animations[0];
  if (first) { mx.clipAction(first).play(); mx.update(0.01) } probe.updateMatrixWorld(true);
  // generous bounds for culling the horde off screen (skinned bounds come from one pose)
  scene.updateMatrixWorld(true); scene.traverse(o => { if (o.isSkinnedMesh) { o.computeBoundingSphere(); o.boundingSphere.radius *= 1.6 } });
  const b = new THREE.Box3().setFromObject(probe, true); const k = h / Math.max(0.001, b.max.y - b.min.y);
  // in-place clips: measure each clip's stride (metres per second at this height) from the root bone's travel, then strip
  // the root's horizontal travel so the game alone moves the character (0.14.0: the hero slid 1.4 m and snapped back)
  let rootB = null; probe.traverse(o => { if (!rootB && o.isBone) rootB = o });
  if (rootB) { mx.stopAllAction(); const pa = new THREE.Vector3(), pb = new THREE.Vector3();
    for (const c of g.animations) { const tr = c.tracks.find(t => t.name === rootB.name + '.position'); if (!tr) continue;
      const a = mx.clipAction(c); a.reset().play(); mx.setTime(0); probe.updateMatrixWorld(true); rootB.getWorldPosition(pa);
      mx.setTime(Math.max(0, c.duration - 1e-3)); probe.updateMatrixWorld(true); rootB.getWorldPosition(pb); a.stop();
      c.userData = c.userData || {}; c.userData.speed = Math.hypot(pb.x - pa.x, pb.z - pa.z) * k / Math.max(0.05, c.duration);
      // 0.20.0: strip along the two axes that lie flat in the world. Blender rigs export with the armature turned 90 degrees,
      // so in the root's parent space 'up' can be z; stripping x and z there kept the forward slide and flattened the bob
      const v = tr.values, keep = upAxis(rootB); for (let i = 0; i < v.length; i += 3) for (let j = 0; j < 3; j++) if (j !== keep) v[i + j] = v[j] }
    // in-place walk and run clips: estimate the stride from how far a foot sweeps along the body per half cycle
    let foot = null; probe.traverse(o => { if (!foot && o.isBone && /left.?foot$/i.test(o.name)) foot = o });
    if (foot) for (const c of g.animations) { if (c.userData && c.userData.speed > 0.2) continue; if (!/walk|run|prowl/i.test(c.name)) continue;
      const a = mx.clipAction(c); a.reset().play(); let lo = 1e9, hi = -1e9; const fp = new THREE.Vector3(), rp = new THREE.Vector3();
      for (let i = 0; i <= 24; i++) { mx.setTime(c.duration * i / 24); probe.updateMatrixWorld(true); foot.getWorldPosition(fp); rootB.getWorldPosition(rp); const d = fp.z - rp.z, e = fp.x - rp.x, f = Math.abs(d) > Math.abs(e) ? d : e; lo = Math.min(lo, f); hi = Math.max(hi, f) }
      a.stop(); c.userData = c.userData || {}; c.userData.speed = (hi - lo) * k / Math.max(0.05, c.duration / 2) } }
  const t = TPL[key] = { scene, clips, k, y: -b.min.y * k, h, key }; return t;
}
// a live character from a template
export function rig(t) {
  const m = t.clips && Object.keys(t.clips).length ? SU.clone(t.scene) : t.scene.clone(true);
  m.scale.multiplyScalar(t.k); m.position.y = t.y;
  const root = new THREE.Group(); root.add(m);
  const c = { root, m, mx: Object.keys(t.clips).length ? new THREE.AnimationMixer(m) : null, acts: {}, cur: null, t };
  if (c.mx) for (const [n, clip] of Object.entries(t.clips)) c.acts[n] = c.mx.clipAction(clip);
  /* 0.8.0 own materials per animated rig (rigs are pooled, so this runs once each), so a hit can flash one body white (Dead Man's Hand bodyFlash) */
  if (c.mx) { c.mats = []; m.traverse(o => { if (!o.isMesh || !o.material) return; o.material = Array.isArray(o.material) ? o.material.map(x => x.clone()) : o.material.clone(); for (const x of [].concat(o.material)) if (x.emissive) c.mats.push(x) }); if (GORE.has(t.key)) dressRig(c) }
  return c;
}
export function play(c, name, { fade = 0.15, once = false, ts = 1 } = {}) {
  const a = c.acts[name]; if (!a) return false;
  if (c.cur === a && !once) { a.setEffectiveTimeScale(ts); return true }
  a.reset(); a.setEffectiveTimeScale(ts); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.enabled = true; a.setEffectiveWeight(1);
  if (c.cur && c.cur !== a) a.crossFadeFrom(c.cur, fade, false); a.play(); c.cur = a; return true;
}
// time scale that matches a looping clip's stride to the actual ground speed (no foot sliding)
export function strideTs(c, name, speed, lo = 0.35, hi = 2.7) { const a = c.acts[name]; const cs = a && a.getClip().userData && a.getClip().userData.speed; return cs > 0.2 ? clamp(speed / cs, lo, hi) : 1 }
export const clipLen = (c, n) => c.acts[n] ? c.acts[n].getClip().duration : 1;
export function bone(c, re) { let h = null; c.m.traverse(o => { if (!h && o.isBone && re.test(o.name)) h = o }); return h }
