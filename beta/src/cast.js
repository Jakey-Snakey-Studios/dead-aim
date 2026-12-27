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
/* 0.21.0 (Jacob: "npcs to have them all match in quality and shading"): three of the four street zombies came with colourless grey skin and clean clothes beside a cop with real flesh and gore.
   Their skin takes a sick flesh colour with dark sockets and bruising, and blood runs from the mouth down the chest, over the hands and in patches, placed by where each point sits on the body (vFl: 2 units tall, face to +z) */
const BLOOD = `
float bh(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}
float bn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z);}
void fleshen(inout vec3 c,float gl){float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),grey=1.-smoothstep(.14,.42,(mx-mn)/max(mx,.004));
float hd=smoothstep(.70,.76,vFl.y),hn=smoothstep(.40,.45,abs(vFl.x))*(1.-smoothstep(.2,.3,abs(vFl.y)));
float n1=bn(vFl*9.),n2=bn(vFl*vec3(34.,15.,34.));float sk=grey*max(max(hd,hn),.55)*smoothstep(.015,.09,gl);
c*=mix(vec3(1.),mix(vec3(1.42,1.02,.66),vec3(1.2,.72,.62),smoothstep(.45,.75,n1)),sk);
vec2 m=vec2(vFl.x*1.15,vFl.y-.80);float jaw=smoothstep(.095,.02,length(m))*step(.0,vFl.z);
float run=(1.-smoothstep(.03,.17+.1*n1,abs(vFl.x)))*smoothstep(.22,.5,vFl.y)*(1.-smoothstep(.74,.82,vFl.y))*step(.0,vFl.z);
float b=max(max(jaw*.95,run*.8),max(hn*.85,smoothstep(.6,.8,bn(vFl*4.5+3.))*.62));
b=smoothstep(.56,.74,b*(.4+.8*n2*(.55+.9*n1)));wetB=b*.8;c=mix(c,vec3(.135,.012,.008)*(.55+.9*n2),b*.9);}`;
/* 0.23.0 (Steel Badge) the flash of a hit lights the body round it: x, y, z, strength */
export const HITLIGHT = { value: new THREE.Vector4(0, 0, 0, 0) };
/* 0.23.0 the light behind them, set for each fight: a lit edge that lifts a body off a dark background. dir: from the body toward the light (world) */
export const BACK = { dir: { value: new THREE.Vector3(0, 0.4, -1) }, col: { value: new THREE.Color(0, 0, 0) } };
function look(root, rim, boost, hi = false, skin = false, flesh = false, person = false) {
  const rc = new THREE.Color(...rim), seen = new Set(); // 0.25.0: neutral and faint (see RIM in actors.js)
  root.traverse(o => { if (!o.isMesh || !o.material || seen.has(o.material)) return; const m = o.material; seen.add(m); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox, bs = new THREE.Vector4((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2, 2 / Math.max(0.01, bb.max.y - bb.min.y));
    if (m.emissive) { m.emissive.setRGB(0, 0, 0); m.emissiveMap = null }
    if (m.map && m.color) m.color.setScalar(skin ? clamp(0.2 / Math.max(0.05, texLum(m.map)), 0.5, 1.15) : clamp(0.34 / Math.max(0.05, texLum(m.map)), 0.7, 1.6) * boost);
    if (m.roughness !== undefined && !hi) { m.roughnessMap = null; m.metalnessMap = null; m.metalness = 0; m.roughness = skin ? 0.6 : 0.84 }
    if (hi) { m.metalnessMap = null; m.metalness = 0; m.roughnessMap = null; m.roughness = 0.74; if (m.normalMap) m.normalScale.setScalar(1.25) } else m.normalMap = null;  /* 0.16.0 PC: the street zombies keep their surface detail */
    m.transparent = false; m.depthWrite = true; m.side = person && /_hair$/.test(m.name) ? THREE.DoubleSide : THREE.FrontSide; if (person && m.roughness !== undefined) { m.roughness = 0.94; if (m.normalMap) m.normalScale.setScalar(0.9) }  /* 0.33.0 the townspeople wear cloth: at the street zombies' sheen it looked like vinyl. Their hair is single sheets, seen from both sides */
    m.onBeforeCompile = sh => { sh.uniforms.rimC = { value: rc }; sh.uniforms.gradeC = { value: GRADE }; sh.uniforms.uHit = HITLIGHT; sh.uniforms.uBkD = BACK.dir; sh.uniforms.uBkC = BACK.col;
      if (flesh) { sh.uniforms.uBs = { value: bs }; sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform vec4 uBs;varying vec3 vFl;\nvoid main() {\nvFl=(position-uBs.xyz)*uBs.w;') }
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 rimC;uniform vec3 gradeC;uniform vec4 uHit;uniform vec3 uBkD,uBkC;float wetB;' + (flesh ? 'varying vec3 vFl;' + BLOOD : '') + '\nvoid main() {')
        .replace('#include <map_fragment>', '#include <map_fragment>\nwetB=0.;{float gl=dot(diffuseColor.rgb,vec3(0.299,0.587,0.114));diffuseColor.rgb=max(vec3(0.),mix(vec3(gl),diffuseColor.rgb,1.2));' + (skin ? 'diffuseColor.rgb*=mix(1.,.72,smoothstep(.12,.45,gl));' : '') + (flesh ? 'fleshen(diffuseColor.rgb,gl);' : '') + '}')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.34,wetB);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float rf=1.0-abs(dot(normalize(vViewPosition),normal));totalEmissiveRadiance+=rimC*rf*rf*rf*rf*0.16;}')
        /* 0.20.0 out past the torch a body is a dark shape; its face comes up as it reaches the light */
        .replace('#include <opaque_fragment>', 'outgoingLight*=1.-.4*smoothstep(14.,30.,length(vViewPosition));{float be=1.-max(dot(normalize(vViewPosition),normal),0.),bl=smoothstep(-.15,.75,dot(normal,normalize((viewMatrix*vec4(uBkD,0.)).xyz)));outgoingLight+=uBkC*be*be*bl*(.12+diffuseColor.rgb*1.6);}if(uHit.w>0.){vec3 hd=(viewMatrix*vec4(uHit.xyz,1.)).xyz+vViewPosition;outgoingLight+=(outgoingLight+.02)*vec3(1.7,1.15,.45)*uHit.w*exp(-4.5*dot(hd,hd));}\n#include <opaque_fragment>') };
    Object.assign(m.defines ||= {}, { NO_RELIEF: 1, CAST: 1 });  /* 0.21.0 the relief worked out from the picture turned cloth into brushed steel */
    m.customProgramCacheKey = () => 'cast9' + (flesh ? 'f' : '') + (hi ? 'h' : '') + (skin ? 's' : ''); m.needsUpdate = true });
}
// load a model, measure it in its first pose and remember the scale for height h
// which local axis of a bone's parent points up in the world (0 x, 1 y, 2 z)
const _uq = new THREE.Quaternion(), _uv = new THREE.Vector3();
function upAxis(b) { if (!b.parent) return 1; b.parent.getWorldQuaternion(_uq); _uv.set(0, 1, 0).applyQuaternion(_uq.invert()); const a = [Math.abs(_uv.x), Math.abs(_uv.y), Math.abs(_uv.z)]; return a.indexOf(Math.max(...a)) }
/* 0.16.0 the street zombies' reaction, crawl and death clips (Mixamo, put on their own skeletons by tools/retarget/zombies.mjs) */
/* 0.33.0 the townspeople: Microsoft Rocketbox bodies (MIT) made up as the dead by tools/rocketbox. All their clips are in rocketbox.bin */
/* metres tall */
export const TALL = { nurse: 1.73, doctor: 1.79, fireman: 1.86, builder: 1.83, clerk: 1.79, guard: 1.82, chef: 1.76, orderly: 1.8, medic: 1.72, trucker: 1.84, local: 1.71, teacher: 1.72, jogger: 1.8, gymgoer: 1.7 };
export const PEOPLE = Object.keys(TALL); const ISP = new Set(PEOPLE);
const GORE = new Set(['worker', 'officer', 'runner', 'cop', ...PEOPLE]), RB = {};
async function reactClips(key) { const file = ISP.has(key) ? 'rocketbox.bin' : 'zombies.bin', b = await (RB[file] ||= fetch('assets/anim/' + file).then(r => { if (!r.ok) throw new Error(file + ' ' + r.status); return r.arrayBuffer() }).catch(e => { console.warn('reaction clips', e); return null })); if (!b) return [];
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
  look(scene, rim, boost, !!gh, ISP.has(key) || /^(h_)?(worker|officer|runner|cop)$/.test(key), /^(h_)?(worker|officer|runner)$/.test(key), ISP.has(key)); if (GORE.has(key)) dressTemplate(key, scene);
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
  if (c.mx) { c.mats = []; m.traverse(o => { if (!o.isMesh || !o.material) return; /* 0.21.0 clone() leaves the shader hooks behind, so no walking zombie ever wore the look the crowd did */ const cl = x => { const y = x.clone(); y.onBeforeCompile = x.onBeforeCompile; y.customProgramCacheKey = x.customProgramCacheKey; if (ISP.has(t.key)) y.defines.NO_RELIEF = 1; /* 0.33.0 clone() drops the defines too: relief worked out from the picture turned loose hair into noise */ return y }; o.material = Array.isArray(o.material) ? o.material.map(cl) : cl(o.material); for (const x of [].concat(o.material)) if (x.emissive) c.mats.push(x) }); if (GORE.has(t.key)) dressRig(c) }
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
