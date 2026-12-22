/* 0.15.0 the held pistol: Steel Badge's gloved hands and M1911 (assets/fp/fp_hands.glb, "FPS pistol animations" by Cransh, CC BY 4.0), with its
   idle, fire and reload clips, drawn in its own small scene over the street. Carried over from steel-badge/src/game.js; lit darker for the night */
import { THREE, R, VMR, glowTex, clamp, rnd } from './core.js';
const FLASHT = new THREE.TextureLoader().load('assets/fx3/muzzle_star.webp'); FLASHT.colorSpace = THREE.SRGBColorSpace;
export const VM2 = { w: true,  on: false, S: null, cam: null, hold: null, mx: null, act: {}, flash: null, ft: 0, yaw: 0, pit: 0 };
export function buildVM2(g) {
  const V = VM2; V.S = new THREE.Scene(); V.cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.01, 10);
  V.S.add(new THREE.HemisphereLight(0xdfe8ff, 0x4a4038, 0.75)); const k = new THREE.DirectionalLight(0xffd9ae, 1.5); k.position.set(1.2, 2, 1.5); V.S.add(k);
  V.hold = new THREE.Group(); V.S.add(V.hold); const m = g.scene; m.rotation.y = Math.PI; m.position.set(0, -0.13, -0.1); V.hold.add(m);
  /* 0.5.2: anything of the arms closer than 16 cm to the eye is cut away (the open end of the left sleeve swung into view when aiming right) */
  R.localClippingEnabled = true; const near = [new THREE.Plane(new THREE.Vector3(0, 0, -1), -0.16)];
  m.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; if (o.material.name === 'arms') { o.material.clippingPlanes = near; o.material.needsUpdate = true } } });
  V.mx = new THREE.AnimationMixer(m); const clip = n => g.animations.find(a => a.name.endsWith(n));
  for (const [k2, n] of [['idle', 'Idle'], ['fire', 'Fire'], ['reload', 'Reload_easy']]) { const c = clip(n); if (!c) continue; const a = V.mx.clipAction(c); if (k2 !== 'idle') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true } V.act[k2] = a }
  if (V.act.idle) V.act.idle.play(); V.mx.addEventListener('finished', e => { if (e.action !== V.act.idle && V.act.idle) { V.act.idle.reset().play(); V.act.idle.crossFadeFrom(e.action, 0.12, false) } });
  V.mx.update(0); m.updateMatrixWorld(true);
  /* the muzzle: front of the pistol (the gun's own material is 'Material') */
  const b = new THREE.Box3(); m.traverse(o => { if (o.isMesh && o.material && o.material.name !== 'arms') b.expandByObject(o, true) });
  let mz = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y - (b.max.y - b.min.y) * 0.18, b.min.z - 0.01);
  /* 0.7.0: the bore from the gun's own vertices (the box guess sat halfway down the slide): the front-most 12 mm of the gun, the top half of it */
  { const P = [], v = new THREE.Vector3(); m.traverse(o => { if (!o.isMesh || !o.material || o.material.name === 'arms') return; const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); if (v.z < b.min.z + 0.012) P.push(v.clone()) } });
    if (P.length > 3) { let y0 = 1e9, y1 = -1e9, x = 0; for (const p of P) { y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); x += p.x } const top = P.filter(p => p.y > (y0 + y1) / 2); let tx = 0, ty = 0; for (const p of top) { tx += p.x; ty += p.y } mz = new THREE.Vector3(tx / top.length, ty / top.length, b.min.z - 0.004) } }
  V.hold.worldToLocal(mz); V.mz = mz.clone();
  /* 0.7.0 muzzle flash (Jacob: "fix the muzzle flash, make it better"). The old one was one flat star drawn over everything, so from behind
     the gun it sat on the slide like a sticker. Now it is a group at the muzzle: a small star drawn just ahead of the muzzle, a forward flame cone, a white-hot core, a soft warm glow, and a real light on the gloves and gun */
  const F = V.flash = new THREE.Group(); F.position.copy(mz).add(new THREE.Vector3(0, 0, -0.03));   /* just in front of the muzzle */ F.visible = false; V.hold.add(F);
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
  V.light = new THREE.PointLight(0xffa050, 0, 0.9, 2); V.light.position.copy(mz).add(new THREE.Vector3(0, 0, 0.03));   /* a little behind the muzzle, so it falls on the slide and gloves */ V.hold.add(V.light);   /* always in the scene, so firing never recompiles a shader */
  V.on = true;
  VMR.alt = V;
}
export function stepVM2(rdt, AIM, VIEW, swap) { const V = VM2; if (!V.on) return; V.mx.update(rdt);
  const nx = clamp(AIM.x / innerWidth * 2 - 1, -1, 1), ny = clamp(1 - AIM.y / innerHeight * 2, -1, 1), k = 1 - Math.exp(-rdt * 10);
  V.yaw += (0.02 - nx * 0.06 - V.yaw) * k; V.pit += (ny * 0.05 - V.pit) * k;   /* held low right, angled in, turning a little toward the cursor (the centre stays clear) */
  V.hold.rotation.set(V.pit + VIEW.kick * 0.22, V.yaw, -0.04, 'YXZ'); V.hold.position.set(0.06 + nx * 0.014, -0.078 - swap * 0.5 + ny * 0.008 - VIEW.kick * 0.01, 0.0 + VIEW.kick * 0.03);
  if (V.flash.visible) { V.ft -= rdt; const k = Math.max(0, V.ft / V.fd), o = 1 - k;   /* k runs 1 to 0 over the flash */
    V.star.material.opacity = Math.min(1, k * 1.6); V.star.scale.setScalar(V.fs * (0.85 + o * 0.45));
    V.core.material.opacity = k; V.core.scale.setScalar(V.fs * 0.45 * (1 - o * 0.5));
    V.glow.material.opacity = 0.5 * k; V.glow.scale.setScalar(V.fs * (3 + o));
    V.cone.scale.set(V.fs * 0.55, V.fs * (1.5 + o * 0.8), V.fs * 0.55); V.cone.children.forEach(m => m.material.opacity = k);
    V.light.intensity = 1.8 * k * k; if (V.ft <= 0) { V.flash.visible = false; V.light.intensity = 0 } } }
export function vm2Fire() { const V = VM2; if (!V.on) return; if (V.act.fire) { V.act.fire.reset().setEffectiveTimeScale(1.4).play(); if (V.act.idle) V.act.fire.crossFadeFrom(V.act.idle, 0.03, false) }
  V.flash.visible = true; V.fd = V.ft = rnd(0.05, 0.065); V.fs = rnd(0.06, 0.075); V.star.material.rotation = rnd(0, 6.28); V.cone.rotation.z = rnd(0, 1.57);
  { const f = (Math.random() * 15) | 0; V.st.offset.set((f % 4) * 0.25, 0.75 - ((f / 4) | 0) * 0.25) }   /* a fresh star each shot (frame 16 is the thin one, left out) */
  V.star.position.set(0, 0, -0.012); V.cone.position.set(0, 0, 0) }
export function vm2Reload(t) { const V = VM2; if (!V.on || !V.act.reload) return; const a = V.act.reload; a.reset().setEffectiveTimeScale(a.getClip().duration / t).play(); a.crossFadeFrom(V.act.fire && V.act.fire.isRunning() ? V.act.fire : V.act.idle, 0.08, false) }
