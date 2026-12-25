/* 0.24.0 (Jacob: "replace the service pistol name and gun model with a higher caliber pistol, remove the hand make it like the rest of our games"): a .44 with nothing holding it, as in Steel Badge.
   "Desert Eagle" by ELIZION (CC BY 4.0), cut into four parts by tools/gun44.mjs so the slide runs back on every shot, the hammer drops and the magazine changes. Its own small scene, camera and pass; the kick is a stiff spring */
import { THREE, R, VMR, glowTex, clamp, rnd } from './core.js';
const FLASHT = new THREE.TextureLoader().load('assets/fx3/muzzle_star.webp'); FLASHT.colorSpace = THREE.SRGBColorSpace;
export const VM2 = { w: true,  on: false, S: null, cam: null, hold: null, mx: null, act: {}, flash: null, ft: 0, yaw: 0, pit: 0, rec: 0, rv: 0, sl: 0, lock: 0 };
/* where it is held in front of the eye (?gun=x,y,z,yaw,length) */
const GP = (new URLSearchParams(location.search).get('gun') || '0.15,-0.205,-0.37,0,0.3').split(',').map(Number);
export function buildVM2(g) {
  const V = VM2; V.S = new THREE.Scene(); V.cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.01, 10);
  V.S.add(new THREE.HemisphereLight(0xa8bce0, 0x3a2c22, 0.6)); const k = new THREE.DirectionalLight(0xffdcb0, 2.9); k.position.set(-1.2, 2, 1.2); V.S.add(k); const k2 = new THREE.DirectionalLight(0x8fb4ff, 1.3); k2.position.set(1.5, 0.7, -1); V.S.add(k2);
  /* the model's muzzle points along +z; the pivot is the grip, so the muzzle climbs about it */
  V.hold = new THREE.Group(); V.S.add(V.hold); const b = new THREE.Box3().setFromObject(g.scene, true), sz = b.getSize(new THREE.Vector3()), kk = GP[4] / sz.z, m = V.gun = new THREE.Group(), tn = new THREE.Group();
  g.scene.position.sub(new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y + sz.y * 0.55, b.min.z + sz.z * 0.2)); tn.add(g.scene); tn.rotation.y = Math.PI; tn.scale.setScalar(kk); m.add(tn); m.rotation.order = 'YXZ'; V.hold.add(m);
  /* 0.29.0 HELD_GUN: this gun has its own small scene, so the street's lamp picture was read at the middle of the map (a red lamp in the garage turned it pink): the amount stayed, the colour went. 0.32.2 the amount is fixed too: a lamp near the middle of the map washed the steel out to bronze in Levels 2 to 6 */
  m.traverse(o => { if (o.isMesh) { o.material.defines = { ...o.material.defines, HELD_GUN: '' }; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.material.envMapIntensity = 2.4; o.material.color.setRGB(0.5, 0.53, 0.58); o.material.roughness = 0.72 } });
  for (const n of ['slide', 'hammer', 'mag']) { const o = g.scene.getObjectByName(n); V[n] = o || null; if (o) o.userData.p0 = o.position.clone() }
  V.L = sz.z; V.S.updateMatrixWorld(true); b.setFromObject(m, true);
  let mz = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y - (b.max.y - b.min.y) * 0.18, b.min.z - 0.01);
  /* 0.7.0 the bore from the gun's own vertices: the front-most 6 mm, the middle of its height */
  { const Q = [], v = new THREE.Vector3(); m.traverse(o => { if (!o.isMesh) return; const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); if (v.z < b.min.z + 0.006) Q.push(v.clone()) } });
    if (Q.length > 3) { const y = Q.map(p => p.y), x = Q.map(p => p.x); mz = new THREE.Vector3((Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2, b.min.z - 0.004) } }
  m.worldToLocal(mz); V.mz = mz.clone();
  /* 0.7.0 muzzle flash (Jacob: "fix the muzzle flash, make it better"). The old one was one flat star drawn over everything, so from behind
     the gun it sat on the slide like a sticker. Now it is a group at the muzzle: a small star drawn just ahead of the muzzle, a forward flame cone, a white-hot core, a soft warm glow, and a real light on the gloves and gun */
  const F = V.flash = new THREE.Group(); F.position.copy(mz).add(new THREE.Vector3(0, 0, -0.03));   /* just in front of the muzzle */ F.visible = false; m.add(F);
  const ST = FLASHT.clone(); ST.needsUpdate = true; ST.repeat.set(0.25, 0.25); V.st = ST;
  const add = (o, ro) => { o.renderOrder = ro; o.frustumCulled = false; F.add(o); return o };
  V.star = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: ST, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, depthTest: false })), 9);
  V.core = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff4d8, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false })), 10);
  V.glow = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff8a30, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false })), 8);
  { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 256, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,235,1)'); gr.addColorStop(0.25, 'rgba(255,210,90,0.95)'); gr.addColorStop(0.65, 'rgba(255,120,30,0.55)'); gr.addColorStop(1, 'rgba(255,60,10,0)'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(32, 256); g.bezierCurveTo(-4, 190, 14, 80, 32, 0); g.bezierCurveTo(50, 80, 68, 190, 32, 256); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, depthTest: false }), geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0); geo.rotateX(-Math.PI / 2);
    V.cone = new THREE.Group(); for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(geo, m); p.rotation.z = i * Math.PI / 2; p.renderOrder = 9; p.frustumCulled = false; V.cone.add(p) } F.add(V.cone) }
  V.light = new THREE.PointLight(0xffa050, 0, 0.9, 2); V.light.position.copy(mz).add(new THREE.Vector3(0, 0, 0.03));   /* a little behind the muzzle, so it falls on the slide and gloves */ m.add(V.light); pose(0, 0);   /* always in the scene, so firing never recompiles a shader */
  V.on = true;
  VMR.alt = V;
}
/* q: 0 to 1 through a reload, empty: the slide stays back on an empty magazine */
function pose(rdt, q, swap = 0, empty = false) { const V = VM2, m = V.gun; for (let t = rdt; t > 0; t -= 0.004) { const h = Math.min(t, 0.004); V.rv += (-V.rec * 420 - V.rv * 30) * h; V.rec += V.rv * h }
  const r = V.rec, d = q > 0 ? Math.sin(Math.min(1, q * 1.15) * Math.PI) ** 0.7 : 0, slap = q > 0.5 && q < 0.68 ? Math.sin((q - 0.5) / 0.18 * Math.PI) : 0;
  m.position.set(-d * 0.03, d * 0.03 + r * 0.02 + slap * 0.012 - swap * 0.5, r * 0.06 + d * 0.03); m.rotation.set(r * 0.42 + d * 0.5, GP[3] + d * 0.45, -r * 0.06 + d * 0.3);
  /* the slide: back in a hundredth of a second, home in five; held open while it is empty, let go as the new magazine is in */
  V.sl = Math.max(0, V.sl - rdt / 0.075); const hold = q > 0 ? q < 0.74 ? 1 : Math.max(0, 1 - (q - 0.74) / 0.06) : empty ? 1 : 0, sl = Math.max(hold, Math.min(1, V.sl * 1.5));
  if (V.slide) V.slide.position.z = V.slide.userData.p0.z - sl * V.L * 0.115; if (V.hammer) V.hammer.position.z = V.hammer.userData.p0.z - sl * V.L * 0.02;
  if (V.mag) { const out = q <= 0 || q > 0.56 ? 0 : q < 0.26 ? (q / 0.26) ** 2 : 1 - ((q - 0.26) / 0.3) ** 0.6; V.mag.position.y = V.mag.userData.p0.y - out * V.L * 0.75; V.mag.position.z = V.mag.userData.p0.z - out * V.L * 0.12; V.mag.visible = out < 0.97 } }
export function stepVM2(rdt, AIM, VIEW, swap, q = 0, empty = false) { const V = VM2; if (!V.on) return; pose(rdt, q, swap, empty);
  const nx = clamp(AIM.x / innerWidth * 2 - 1, -1, 1), ny = clamp(1 - AIM.y / innerHeight * 2, -1, 1), k = 1 - Math.exp(-rdt * 30);
  /* 0.24.1 (Jacob: "make the pistol model move like the rest of the guns? lower on the screen and point to the location of the cursor"): it turns about its own grip until the barrel's line meets the cursor, 5 m out */
  const tv = Math.tan(V.cam.fov * Math.PI / 360), hx = V.hold.position; hx.set(GP[0] + nx * 0.02, GP[1] + ny * 0.008 + Math.sin((VIEW.bob || 0) * 2) * 0.003, GP[2]);
  const dx = nx * tv * V.cam.aspect * 5 - hx.x, dy = ny * tv * 5 - hx.y - V.mz.y, dz = 5 + hx.z;
  V.yaw += (Math.atan2(-dx, dz) - V.yaw) * k; V.pit += (Math.atan2(dy, Math.hypot(dx, dz)) - V.pit) * k; V.hold.rotation.set(V.pit, V.yaw, 0, 'YXZ'); stepFlash(rdt) }
/* also run as the shot is fired, so the first frame of a flash is never drawn at the sprites' own size */
function stepFlash(rdt) { const V = VM2; if (!V.flash.visible) return; V.ft -= rdt; const k = Math.max(0, V.ft / V.fd), o = 1 - k;   /* k runs 1 to 0 over the flash */
  V.star.material.opacity = Math.min(1, k * 1.6); V.star.scale.setScalar(V.fs * (0.85 + o * 0.45));
  V.core.material.opacity = k; V.core.scale.setScalar(V.fs * 0.45 * (1 - o * 0.5));
  V.glow.material.opacity = 0.5 * k; V.glow.scale.setScalar(V.fs * (3 + o));
  V.cone.scale.set(V.fs * 0.55, V.fs * 0.55, V.fs * (1.7 + o)); V.cone.children.forEach(m => m.material.opacity = k);
  V.light.intensity = 4 * k * k; if (V.ft <= 0) { V.flash.visible = false; V.light.intensity = 0 } }
export function vm2Fire() { const V = VM2; if (!V.on) return; V.rv += 24; V.sl = 1;
  V.flash.visible = true; V.fd = V.ft = rnd(0.055, 0.07); V.fs = rnd(0.095, 0.115); V.star.material.rotation = rnd(0, 6.28); V.cone.rotation.z = rnd(0, 1.57);
  { const f = (Math.random() * 15) | 0; V.st.offset.set((f % 4) * 0.25, 0.75 - ((f / 4) | 0) * 0.25) }   /* a fresh star each shot (frame 16 is the thin one, left out) */
  V.star.position.set(0, 0, -0.012); V.cone.position.set(0, 0, 0); stepFlash(0) }
/* where the muzzle sits on the screen, -1 to 1 */
export function vm2Muzzle(out) { const V = VM2; V.S.updateMatrixWorld(); return V.gun.localToWorld(out.copy(V.mz)).project(V.cam) }
