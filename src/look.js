/* 0.13.0 Style Frame (Jacob, Dec 21, 2026: upgrade Hollis Street's world, one block first, for his approval).
   PC High only (HIFX in core.js); Low Graphics, phones and tablets never load any of it, so their memory is unchanged.
   - Sky: Poly Haven "Donkin Reserve" (CC0), an overcast night with a city glow, cut above the horizon and graded cold;
     it fades into the fog at the skyline.
   - Reflections: a reflection probe of the street itself, captured once at load (sky, lamps, facades, cones) and
     prefiltered, on the block's own lit materials only: wet asphalt, puddles and car paint mirror this street, not a photo
     of another one (a borrowed street HDRI showed as bright flat blobs in the puddles).
   - Light cones: each street lamp throws a soft cone of light through the night haze (one instanced draw); a shot-out
     lamp loses its cone.
   - Lamp poles: dark painted steel instead of flat white (the backlog's "lamp poles read flat white at eye level"). */
import { THREE, S, R, HIFX, load, glowTex, buildShaders } from './core.js';
import { LSP, addBox, squareUp, W as WORLD } from './world.js';

export const LOOK = { lw: +(new URLSearchParams(location.search).get('lw') || 80), on: false, sky: null, cones: null, env: null, root: null };

export async function streetLook(W, root) {
  if (!HIFX) return;
  let skyT;
  try { skyT = await new THREE.TextureLoader().loadAsync('assets/street/sky_donkin_reserve.webp') } catch (e) { console.warn('street look sky', e); return }
  LOOK.on = true; LOOK.root = root;

  /* the lamp poles: dark green-black painted steel */
  if (W.lampK) for (const im of W.lampK.parts) { const m = im.material = im.material.clone(); if (m.color) m.color.setHex(0x3a403b); if (m.isMeshStandardMaterial) { m.metalness = 0.55; m.roughness = 0.42 } }

  /* sky dome, centred on the camera, drawn first */
  skyT.colorSpace = THREE.SRGBColorSpace; skyT.wrapS = THREE.RepeatWrapping; skyT.anisotropy = 4;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(160, 64, 24, 0, Math.PI * 2, 0, Math.PI * 0.56), new THREE.ShaderMaterial({
    uniforms: { tSky: { value: skyT }, fogC: { value: S.fog.color } }, depthWrite: false, fog: false, side: THREE.BackSide,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position.z=gl_Position.w*0.99999;}',
    fragmentShader: `uniform sampler2D tSky;uniform vec3 fogC;varying vec3 vD;
void main(){vec3 d=normalize(vD);float e=asin(clamp(d.y,-1.0,1.0));float u=atan(d.x,-d.z)/6.28318+0.5;float v=clamp((e-0.035)/1.5358,0.0,1.0);
vec3 c=texture2D(tSky,vec2(u,v)).rgb;c=pow(c,vec3(1.5));float lu=dot(c,vec3(0.3,0.5,0.2));c=mix(vec3(lu),c,0.3)*vec3(0.15,0.19,0.30);
c+=vec3(0.30,0.15,0.06)*exp(-max(e,0.0)*10.0)*0.3;
c=mix(fogC,c,smoothstep(0.0,0.10,e));gl_FragColor=vec4(c,1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
  sky.renderOrder = -10; sky.frustumCulled = false; sky.onBeforeRender = (r, s, c) => { sky.position.copy(c.position); sky.updateMatrixWorld() };
  root.add(sky); LOOK.sky = sky;

  /* the overrun checkpoint at Stop 1 (Poly Haven CC0: flood light, generator, tyres, crates): a work light still running on
     its generator throws a cold white beam across Hollis, the one light on the block that isn't sodium */
  try { await dressBlock(root) } catch (e) { console.warn('street look props', e) }

  /* lamp highlights (world.js LSP) and light cones */
  const H = W.lampHeads || [], n = Math.min(H.length / 3, LSP.N);
  for (let i = 0; i < n; i++) LSP.v[i].set(H[i * 3], H[i * 3 + 1] - 0.15, H[i * 3 + 2], LOOK.lw);
  const cg = new THREE.ConeGeometry(2.7, 6.0, 32, 1, true); cg.translate(0, -3.0, 0);
  const cm = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: `varying float vH;varying vec3 vN,vV,vW;
void main(){vH=-position.y/6.0;vec4 w=instanceMatrix*vec4(position,1.0);w=modelMatrix*w;vW=w.xyz;vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float t;varying float vH;varying vec3 vN,vV,vW;
float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){float dist=length(vV);vec3 V=vV/dist;float edge=pow(abs(dot(normalize(vN),V)),3.0);
float fall=pow(1.0-vH,2.2)*smoothstep(0.0,0.08,vH)*smoothstep(1.0,0.6,vH);
float dust=0.65+0.35*vn(vW*1.3+vec3(0.0,-t*0.25,t*0.12))+0.15*vn(vW*4.0+vec3(t*0.3,0.0,0.0));
float a=edge*fall*dust*smoothstep(75.0,30.0,dist)*smoothstep(0.8,2.5,dist)*0.034;
gl_FragColor=vec4(vec3(1.0,0.66,0.34)*a,1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const cones = new THREE.InstancedMesh(cg, cm, Math.max(1, n)); cones.frustumCulled = false; cones.renderOrder = 5;
  const q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), p = new THREE.Vector3(), mtx = new THREE.Matrix4();
  for (let i = 0; i < n; i++) cones.setMatrixAt(i, mtx.compose(p.set(H[i * 3], H[i * 3 + 1] - 0.1, H[i * 3 + 2]), q, one));
  cones.count = n; root.add(cones); LOOK.cones = cones;
  LOOK.step = (dt) => { cm.uniforms.t.value += dt; if (!root.visible) return; const B = LOOK.bar; if (B) { B.t += dt; const ph = B.t * 2.2 % 1, on = a => a < 0.12 ? 1 : 0, r = on(ph) || on((ph + 0.82) % 1), bl = on((ph + 0.5) % 1) || on((ph + 0.32) % 1); B.red.intensity = r * 9; B.blue.intensity = bl * 11; B.sr.material.opacity = 0.15 + r * 0.85; B.sb.material.opacity = 0.15 + bl * 0.85 } const hp = W.heads && W.heads.geometry.attributes.position; if (!hp) return; let ch = false;
    for (let i = 0; i < n; i++) { const off = hp.getY(i) < 0, was = LSP.v[i].w <= 0; if (off === was) continue; ch = true; LSP.v[i].w = off ? 0 : LOOK.lw;
      cones.setMatrixAt(i, mtx.compose(p.set(H[i * 3], H[i * 3 + 1] - 0.1, H[i * 3 + 2]), q, off ? zero : one)) }
    if (ch) cones.instanceMatrix.needsUpdate = true };
}
/* 0.23.0 the look goes with the level: the street's lamp highlights off when another set is up, bullet holes moved into it */
export function lookOn(root, id) { LOOK.flat = id !== 'block'; if (!LOOK.on) return; for (let i = 0; i < LSP.N; i++) { if (LOOK.flat) { if (LSP.v[i].w > 0) LSP.v[i].k = LSP.v[i].w; LSP.v[i].w = 0 } else if (LSP.v[i].k) LSP.v[i].w = LSP.v[i].k }
  if (BH.mesh) { root.add(BH.mesh); _mm.makeScale(0, 0, 0); for (let i = 0; i < BH.n; i++) BH.mesh.setMatrixAt(i, _mm); BH.mesh.instanceMatrix.needsUpdate = true } }
export function stepLook(dt) { if (LOOK.step) LOOK.step(dt) }

/* 0.15.1 the probe is the same picture every time, so it ships as a file (assets/street/probe.bin, made by tools/bake-probe.mjs; bake it
   again after changing the street, its lamps or its sky). Capturing it needs its own build of every street shader, 17 s when drawn cold.
   ?probe=live, or a missing file, captures it here as before. */
const PN = 256;
let savedProbe = null;
export function loadProbe() { if (!HIFX || savedProbe || /[?&]probe=live\b/.test(location.search)) return savedProbe;
  return savedProbe = (async () => { try {
    const r = await fetch('assets/street/probe.bin'); if (!r.ok) return null;
    const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = PN * PN, F = []; if (b.length !== n * 24) return null;
    const one = THREE.DataUtils.toHalfFloat(1);  /* six faces, each red, green, blue and a shared exponent, one plane each */
    for (let f = 0; f < 6; f++) { const d = new Uint16Array(n * 4), o = f * n * 4;
      for (let i = 0; i < n; i++) { const k = 2 ** (b[o + n * 3 + i] - 136), j = i * 4; for (let c = 0; c < 3; c++) { const v = b[o + n * c + i]; d[j + c] = v ? THREE.DataUtils.toHalfFloat(v * k) : 0 } d[j + 3] = one }
      F.push(new THREE.DataTexture(d, PN, PN, THREE.RGBAFormat, THREE.HalfFloatType)) }
    const t = new THREE.CubeTexture(F); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t } catch (e) { console.warn('street probe', e); return null } })() }
async function captureProbe() {
  const rt = new THREE.WebGLCubeRenderTarget(PN, { type: THREE.HalfFloatType, generateMipmaps: false }), cc = new THREE.CubeCamera(0.3, 160, rt);
  cc.position.set(2.6, 1.5, 24); S.add(cc); await buildShaders(cc.children[0], rt); cc.update(R, S); S.remove(cc); LOOK.probeRT = rt; return rt.texture }

/* after the level's materials are final and the lamp field is baked (game.js, at load): capture the street once from the
   middle of the block and give the block's lit materials that probe as their environment */
export async function finishLook() { if (LOOK.on) { holes(); LOOK.gy ??= groundY(LOOK.root, 2.8, 25) /* 0.23.2 the road's height for bullet holes too: finding it held the first shot into the road for 60 ms */ }  /* 0.14.1: made while loading; the first bullet hole used to freeze the game for a fifth of a second */ if (!LOOK.on || LOOK.env) return; const root = LOOK.root;
  const cube = await savedProbe || await captureProbe(), pm = new THREE.PMREMGenerator(R), env = LOOK.env = pm.fromCubemap(cube).texture; pm.dispose();
  if (cube.isRenderTargetTexture) { if (!/[?&]probe=live\b/.test(location.search)) LOOK.probeRT.dispose() } else cube.dispose();
  /* parked cars (Comrade1280's passenger pack): clear-coated paint, dark glass, rubber tyres */
  const swap = new Map(); root.traverse(o => { if (!o.isMesh || !o.material || Array.isArray(o.material)) return; const m = o.material, n = m.name || '';
    if (/^Body/.test(n) && m.isMeshStandardMaterial) { let p = swap.get(m); if (!p) { p = new THREE.MeshPhysicalMaterial({ name: n, map: m.map, color: m.color.clone(), roughness: 0.42, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 }); p.userData.envK = 1.0; swap.set(m, p) } o.material = p }
    else if (/^Glass/.test(n)) { let p = swap.get(m); if (!p) { p = new THREE.MeshStandardMaterial({ name: n, color: 0x07090c, roughness: 0.05, metalness: 0.2 }); p.userData.envK = 1.4; swap.set(m, p) } o.material = p }
    else if (/^Whe/.test(n) && m.isMeshStandardMaterial) { m.roughness = 0.85; m.metalness = 0.1 } });
  const seen = new Set();
  root.traverse(o => { if (!o.isMesh || !o.material || o === LOOK.sky) return; for (const m of [].concat(o.material)) { if (seen.has(m) || !m.isMeshStandardMaterial) continue; seen.add(m);
    m.envMap = env; m.envMapIntensity = m.userData.envK ?? (m.roughness < 0.6 ? 0.9 : 0.45); m.needsUpdate = true } });
}

/* bullet holes (idea after mohsenheydari/three-fps BulletDecals, MIT; our own instanced version): every round that ends on a
   wall, a kerb or the street leaves a chipped hole made from an ambientCG concrete photo (CC0). The surface normal comes
   from the collision box the round stopped in (its nearest face), or the street when it lands low. 160 in a ring. */
const BH = { n: 160, i: 0, mesh: null };
const _q = new THREE.Quaternion(), _n = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _mm = new THREE.Matrix4(), _r = new THREE.Quaternion();
function holes() { if (BH.mesh) return BH.mesh; const t = new THREE.TextureLoader().load('assets/street/bullet_hole.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.95, metalness: 0, color: 0x8a8a8a });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, BH.n); im.frustumCulled = false; im.renderOrder = 2; im.receiveShadow = true;
  _mm.makeScale(0, 0, 0); for (let i = 0; i < BH.n; i++) im.setMatrixAt(i, _mm); (LOOK.root || S).add(im); return BH.mesh = im }
export function bulletHole(W, x, y, z, dx, dy, dz) { if (!LOOK.on) return; const im = holes();
  if (y < 0.12) _n.set(0, 1, 0);
  else { let best = null, bd = 1e9;
    for (const b of W.boxes) { if (!b.on || y > b.h + 0.25) continue; const ox = x - b.cx, oz = z - b.cz, lx = ox * b.c - oz * b.s, lz = ox * b.s + oz * b.c;
      const ex = b.hx - Math.abs(lx), ez = b.hz - Math.abs(lz); if (ex < -0.25 || ez < -0.25) continue; const d = Math.min(Math.abs(ex), Math.abs(ez)); if (d < bd) { bd = d; best = [b, lx, lz, ex, ez] } }
    if (best && best[0].nohole) return;
    if (best) { const [b, lx, lz, ex, ez] = best; let nx = 0, nz = 0; if (Math.abs(ex) < Math.abs(ez)) nx = Math.sign(lx) || 1; else nz = Math.sign(lz) || 1; _n.set(nx * b.c + nz * b.s, 0, -nx * b.s + nz * b.c).normalize() }
    else _n.set(-dx, -dy, -dz).normalize() }
  _q.setFromUnitVectors(_z, _n); _r.setFromAxisAngle(_z, Math.random() * 6.283); _q.multiply(_r);
  const sz = 0.17 + Math.random() * 0.09; _p.set(x, Math.max(y, 0.005), z).addScaledVector(_n, 0.012); if (_n.y > 0.9) { if (LOOK.gy == null) LOOK.gy = groundY(LOOK.root, 2.8, 25); _p.y = (LOOK.flat ? 0.01 : LOOK.gy) + 0.012 }
  im.setMatrixAt(BH.i, _mm.compose(_p, _q, _s.set(sz, sz, sz))); im.instanceMatrix.needsUpdate = true; BH.i = (BH.i + 1) % BH.n }

const _ray = new THREE.Raycaster(), _dn = new THREE.Vector3(0, -1, 0);
function groundY(root, x, z) { if (!LOOK.gm) { LOOK.gm = []; root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSprite && o.material && (!o.material.transparent || o.material.name === 'MI_StreetDecals') && o !== LOOK.sky) LOOK.gm.push(o) }) }
  _ray.set(_p.set(x, 4, z), _dn); _ray.far = 6; const h = _ray.intersectObjects(LOOK.gm, false)[0]; return h ? h.point.y : 0.17 }
/* 0.14.1: the police car and the taxi are modelled nose-down by about a degree; turn a car about its axles until all four tyres touch */
function level(o) { const v = new THREE.Vector3(), ax = new THREE.Vector3(), q = new THREE.Quaternion();
  for (let k = 0; k < 3; k++) { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true), lx = b.max.x - b.min.x > b.max.z - b.min.z, c = lx ? (b.min.x + b.max.x) / 2 : (b.min.z + b.max.z) / 2, lo = [[1e9, 0], [1e9, 0]];
    o.traverse(m => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); const u = lx ? v.x : v.z, e = u < c ? 0 : 1; if (v.y < lo[e][0]) lo[e] = [v.y, u] } });
    const a = Math.atan2(lo[1][0] - lo[0][0], lo[1][1] - lo[0][1]); ax.set(lx ? 0 : 1, 0, lx ? 1 : 0); o.quaternion.premultiply(q.setFromAxisAngle(ax, lx ? -a : a)) } o.updateMatrixWorld(true) }
/* soft dark patch under every parked car: the flood light and the lamps cast no shadow, so without it cars look like they hover. One draw for all of them */
function underCars(root, list) { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'), d = g.createImageData(64, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) { const e = Math.min(x + 0.5, 63.5 - x) / 9, f = Math.min(y + 0.5, 31.5 - y) / 7, s = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }; d.data[(y * 64 + x) * 4 + 3] = 225 * s(e) * s(f) } g.putImageData(d, 0, 0);
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), list.length);
  list.forEach(([x, y, z, ry, L, w], i) => im.setMatrixAt(i, _mm.compose(_p.set(x, y + 0.012, z), _q.setFromAxisAngle(_dn, -ry), _s.set(L + 0.35, 1, w + 0.3)))); im.frustumCulled = false; im.renderOrder = -2; root.add(im) }
async function dressBlock(root) {
  const [tyre, flood, gen, crate, pt] = await Promise.all(['old_tyre', 'flood_lights_lo', 'portable_generator_lo', 'wooden_crate_01', 'police_taxi'].map(n => load('assets/street/' + n + '.glb', true)));
  const put = (g, x, z, ry = 0, s = 1, rx = 0, dy = 0) => { const o = g.scene.clone(true); o.traverse(m => { if (m.isMesh) { m.castShadow = !m.material.transparent; m.receiveShadow = true } });
    o.position.set(0, 0, 0); o.rotation.set(rx, ry, 0, 'YXZ'); o.scale.setScalar(s); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true); o.position.set(x, groundY(root, x, z) - b.min.y + dy, z); o.userData.hgt = b.max.y - b.min.y; root.add(o); return o };  /* 0.14.1 stands on its lowest point */
  /* which way up lies flat: the tyre's thin side has to face the sky */
  const TF = (() => { tyre.scene.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(tyre.scene, true).getSize(new THREE.Vector3()); return s.y > Math.min(s.x, s.z) * 1.2 ? Math.PI / 2 : 0 })();
  /* west sidewalk, just ahead of Stop 1 */
  const fl = put(flood, -7.4, 23.2, -2.3); put(gen, -7.9, 21.6, 0.4); put(crate, -8.2, 25.0, 0.3); put(crate, -8.1, 25.0, 1.1, 1, 0, 0.62);
  const t0 = put(tyre, -6.9, 20.4, 0, 1, TF); put(tyre, -6.95, 20.44, 0.6, 1, TF, t0.userData.hgt * 0.96);
  /* strewn across the lanes */
  put(tyre, -2.4, 17.2, 0.9, 1, TF); put(crate, 1.2, 13.5, 0.7, 0.9);
  /* a patrol car left at the checkpoint, light bar still turning, and a taxi abandoned against the far kerb
     (Comrade1280's Generic Civil Service Vehicles, CC-BY 4.0: police sedan and taxi only, textures 512 px) */
  const under = WORLD.cars.map(c => [c.x, c.o.position.y, c.z, c.ry, c.hx * 2, c.box.hz * 2]);
  const veh = (name, x, z, ry, len) => { const src = pt.scene.getObjectByName(name); if (!src) return null; pt.scene.updateMatrixWorld(true); const o = src.clone(true); o.position.set(0, 0, 0); src.parent.getWorldQuaternion(o.quaternion).multiply(src.quaternion); o.scale.set(1, 1, 1);
    const g = new THREE.Group(); g.add(o); squareUp(o); level(o); let b = new THREE.Box3().setFromObject(o, true); const sz = b.getSize(new THREE.Vector3()), k = len / Math.max(sz.x, sz.z); o.scale.setScalar(k);
    o.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(o, true); const c = b.getCenter(new THREE.Vector3()); o.position.set(-c.x, -b.min.y, -c.z);
    g.traverse(m => { if (m.isMesh) { m.castShadow = !m.material.transparent; m.receiveShadow = true } }); g.position.set(x, groundY(root, x, z), z); g.rotation.y = ry; root.add(g);
    const along = sz.x > sz.z; const bx = addBox(x, z, (along ? len : len * sz.x / sz.z) / 2, (along ? len * sz.z / sz.x : len) / 2, ry, 1.45); bx.nohole = true; under.push([x, g.position.y, z, along ? ry : ry + Math.PI / 2, len, along ? len * sz.z / sz.x : len * sz.x / sz.z]); return g };
  const cop = veh('police_sedan', -3.6, 21.2, 0.55, 4.9); veh('taxi', 4.9, 9.8, -0.25, 4.7); underCars(root, under);
  if (cop) { cop.updateMatrixWorld(true); const cb = new THREE.Box3().setFromObject(cop), top = cb.max.y + 0.05, cx = (cb.min.x + cb.max.x) / 2, cz = (cb.min.z + cb.max.z) / 2;
    const red = new THREE.PointLight(0xff2a2a, 0, 11, 1.6), blue = new THREE.PointLight(0x2a5aff, 0, 11, 1.6); red.position.set(cx - 0.35, top, cz); blue.position.set(cx + 0.35, top, cz); root.add(red, blue);
    const gs = c => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(1.1); root.add(s); return s };
    const sr = gs(0xff3030), sb = gs(0x3060ff); sr.position.copy(red.position); sb.position.copy(blue.position); LOOK.bar = { red, blue, sr, sb, t: 0 } }

  /* the beam */
  fl.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(fl), top = b.max.y - 0.15;
  const sp = new THREE.SpotLight(0xdce6ff, 140, 30, 0.42, 0.6, 1.4); sp.position.set(-7.2, top, 23.0); sp.target.position.set(1.5, 0, 15.5); sp.castShadow = false;
  root.add(sp, sp.target); LOOK.flood = sp;
  const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xcfe0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); gl.position.set(-7.05, top, 22.75); gl.scale.setScalar(1.6); root.add(gl);
}
