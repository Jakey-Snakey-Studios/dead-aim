// Effects, all batched: billboard sprite sheets, tracers and sparks, ground decals, blob shadows, debris.
// Each batch is one draw call however many are alive.
import { FLOOR, THREE, S, cam, TOUCH, DESK, rnd, fxTex, glowTex, shake, hitStop, CLOCK } from './core.js';
import { snd , blastSound } from './audio.js';

// ---------- billboard sprite sheets ----------
// flipbooks blend between neighbouring frames (0.14.0: smoother explosions); random-frame sheets don't (blend = 0)
const SPRITE_VS = `attribute vec3 iPos;attribute vec4 iCol;attribute vec3 iSRF;varying vec2 vUv;varying vec2 vUv2;varying float vMix;varying vec4 vCol;uniform vec2 grid;uniform float blend;
vec2 cellOf(float f){return vec2(mod(f,grid.x),grid.y-1.0-floor(f/grid.x));}
void main(){vec4 c=viewMatrix*vec4(iPos,1.0);float s=iSRF.x,r=iSRF.y,f=floor(iSRF.z),last=grid.x*grid.y-1.0;vec2 p=position.xy*s;float cr=cos(r),sr=sin(r);c.xy+=vec2(p.x*cr-p.y*sr,p.x*sr+p.y*cr);
gl_Position=projectionMatrix*c;vUv=(cellOf(f)+uv)/grid;vUv2=(cellOf(min(f+1.0,last))+uv)/grid;vMix=blend*fract(iSRF.z);vCol=iCol;}`;
const SPRITE_FS = `uniform sampler2D map;varying vec2 vUv;varying vec2 vUv2;varying float vMix;varying vec4 vCol;void main(){vec4 t=mix(texture2D(map,vUv),texture2D(map,vUv2),vMix);gl_FragColor=vec4(t.rgb*vCol.rgb,t.a*vCol.a);if(gl_FragColor.a<0.004)discard;}`;
class Sheet {
  constructor(map, cols, rows, additive, cap) {
    this.cap = cap; this.P = [];
    const g = new THREE.InstancedBufferGeometry(); g.copy(new THREE.PlaneGeometry(1, 1)); g.instanceCount = 0;
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.srf = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.pos); g.setAttribute('iCol', this.col); g.setAttribute('iSRF', this.srf);
    const m = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, grid: { value: new THREE.Vector2(cols, rows) }, blend: { value: 0 } }, vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 3 : 2; S.add(this.mesh); this.g = g; this.frames = cols * rows;
  }
  // o: x,y,z, vx,vy,vz, life, s0,s1, r,vr, c (color), a0,a1, f0,f1 (frame range), grav, drag, rise
  add(o) { if (this.P.length >= this.cap) this.P.shift(); o.t = 0; o.vx ??= 0; o.vy ??= 0; o.vz ??= 0; o.r ??= rnd(0, 6.28); o.vr ??= 0; o.a0 ??= 1; o.a1 ??= 0; o.grav ??= 0; o.drag ??= 0;
    if (o.f0 === undefined) { o.f0 = o.f1 = Math.floor(Math.random() * this.frames) } o.f1 ??= o.f0; o.c ??= [1, 1, 1]; o.s1 ??= o.s0; this.P.push(o); return o }
  step(dt) {
    const P = this.P; let n = 0;
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t >= p.life) { P[i] = P[P.length - 1]; P.pop() } }
    for (const p of P) {
      const k = p.t / p.life, d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt;
      if (p.y < 0.05 && p.grav > 0) { p.y = 0.05; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6 }
      const a = p.fade ? (k < p.fade ? p.a0 * k / p.fade : p.a0 + (p.a1 - p.a0) * (k - p.fade) / (1 - p.fade)) : p.a0 + (p.a1 - p.a0) * k;
      this.pos.array.set([p.x, p.y, p.z], n * 3);
      this.col.array.set([p.c[0], p.c[1], p.c[2], Math.max(0, a)], n * 4);
      this.srf.array.set([p.s0 + (p.s1 - p.s0) * Math.sqrt(k), p.r, p.f0 + (p.f1 - p.f0 + 0.999) * k], n * 3);
      n++;
    }
    this.g.instanceCount = n; if (DESK) this.mesh.visible = n > 0; /* 0.23.2 an empty layer still cost the set-up of a draw, and there are about twenty */ this.pos.needsUpdate = this.col.needsUpdate = this.srf.needsUpdate = true;
  }
  clear() { this.P.length = 0; this.g.instanceCount = 0 }
}

// ---------- tracers, sparks and laser lines: quads stretched between two points ----------
const LINE_VS = `attribute vec3 iA;attribute vec3 iB;attribute vec4 iCol;attribute float iW;varying vec2 vUv;varying vec4 vCol;
void main(){vec3 p=mix(iA,iB,uv.x);vec3 d=normalize(iB-iA+vec3(1e-5));vec3 v=normalize(cameraPosition-p);vec3 s=normalize(cross(d,v));p+=s*(uv.y-0.5)*iW;
gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);vUv=uv;vCol=iCol;}`;
const LINE_FS = `varying vec2 vUv;varying vec4 vCol;void main(){float e=1.0-abs(vUv.y-0.5)*2.0;float a=vCol.a*smoothstep(0.0,0.6,e)*mix(0.25,1.0,vUv.x);gl_FragColor=vec4(vCol.rgb*(0.6+0.8*e*e),a);}`;
class Lines {
  constructor(cap, additive = true) {
    this.cap = cap; this.L = [];
    const g = new THREE.InstancedBufferGeometry(); g.copy(new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0)); g.instanceCount = 0;
    const A = n => new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage);
    this.a = A(3); this.b = A(3); this.c = A(4); this.w = A(1);
    g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.setAttribute('iCol', this.c); g.setAttribute('iW', this.w);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: LINE_VS, fragmentShader: LINE_FS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; S.add(this.mesh); this.g = g;
  }
  // a tracer from a to b; or a spark with velocity (len = streak length)
  add(o) { if (this.L.length >= this.cap) this.L.shift(); o.t = 0; o.grav ??= 0; this.L.push(o); return o }
  step(dt) {
    const L = this.L; let n = 0;
    for (let i = L.length - 1; i >= 0; i--) { const l = L[i]; l.t += dt; if (l.t >= l.life && !l.hold) { L[i] = L[L.length - 1]; L.pop() } }
    for (const l of L) {
      const k = Math.min(1, l.t / l.life);
      let ax, ay, az, bx, by, bz;
      if (l.v) { l.v[1] -= l.grav * dt; l.p[0] += l.v[0] * dt; l.p[1] += l.v[1] * dt; l.p[2] += l.v[2] * dt; if (l.p[1] < 0.03) { l.p[1] = 0.03; l.v[1] *= -0.35; l.v[0] *= 0.5; l.v[2] *= 0.5 }
        const sp = Math.hypot(...l.v) + 1e-4, q = l.len / sp; bx = l.p[0]; by = l.p[1]; bz = l.p[2]; ax = bx - l.v[0] * q; ay = by - l.v[1] * q; az = bz - l.v[2] * q }
      else { [ax, ay, az] = l.A; [bx, by, bz] = l.B; if (l.slide) { const s = Math.min(1, k * 1.6); ax += (bx - ax) * s } }
      this.a.array.set([ax, ay, az], n * 3); this.b.array.set([bx, by, bz], n * 3);
      this.c.array.set([l.c[0], l.c[1], l.c[2], (l.a ?? 1) * (l.hold ? 1 : 1 - k)], n * 4); this.w.array[n] = l.w; n++;
    }
    this.g.instanceCount = n; if (DESK) this.mesh.visible = n > 0; this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = this.w.needsUpdate = true;
  }
  clear() { this.L.length = 0; this.g.instanceCount = 0 }
}

// ---------- flat ground decals (scorch, blood, ichor) as instanced quads, a ring buffer each ----------
class Decals {
  constructor(map, cap, color, opacity, additive = false, y = 0.03) {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.im = new THREE.InstancedMesh(g, m, cap); this.im.count = 0; this.im.frustumCulled = false; this.im.renderOrder = 1; this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // 0.33.1: the per-decal colour buffer exists from the start, so its shader variant compiles on the loading screen (the first
    // coloured splat compiled it mid-fight: a hitch)
    { const w = new THREE.Color(1, 1, 1); for (let k = 0; k < cap; k++) this.im.setColorAt(k, w) }
    this.cap = cap; this.i = 0; this.y = y; S.add(this.im); this.o = new THREE.Object3D();
  }
  add(x, z, s, r = rnd(0, 6.28), sx = 1, color = null) {
    const o = this.o; o.position.set(x, this.y + FLOOR.y(x, z) + (this.i % 7) * 0.0006, z); o.rotation.set(0, r, 0); o.scale.set(s * sx, 1, s); o.updateMatrix();
    const k = this.i % this.cap; this.im.setMatrixAt(k, o.matrix); if (color) { this.im.setColorAt(k, color); this.im.instanceColor.needsUpdate = true }
    this.im.count = Math.min(this.cap, this.i + 1); this.im.visible = true; this.i++; this.im.instanceMatrix.needsUpdate = true;
  }
  clear() { this.i = 0; this.im.count = 0; if (DESK) this.im.visible = false }
}

// ---------- debris, gibs and brass: small lit boxes with simple bouncing physics ----------
class Chunks {
  constructor(cap) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.1 });
    this.im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, cap); this.im.count = 0; this.im.frustumCulled = false; this.im.castShadow = false;
    this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.im.setColorAt(0, new THREE.Color());
    this.cap = cap; this.C = []; this.o = new THREE.Object3D(); S.add(this.im);
  }
  add(o) { if (this.C.length >= this.cap) this.C.shift(); o.t = 0; o.rx = rnd(0, 6); o.ry = rnd(0, 6); o.wx ??= rnd(-12, 12); o.wy ??= rnd(-12, 12); this.C.push(o); return o }
  step(dt) {
    const C = this.C, o = this.o; let n = 0;
    for (let i = C.length - 1; i >= 0; i--) { if (C[i].t > C[i].life) { C[i] = C[C.length - 1]; C.pop() } }
    for (const c of C) {
      c.t += dt;
      if (!c.rest) { c.vy -= 22 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.wx * dt; c.ry += c.wy * dt;
        const floor = c.s[1] * 0.5; if (c.y < floor) { c.y = floor; c.vy *= -0.32; c.vx *= 0.55; c.vz *= 0.55; c.wx *= 0.5; c.wy *= 0.5; if (Math.abs(c.vy) < 0.8) { c.vy = 0; if (Math.hypot(c.vx, c.vz) < 0.3) c.rest = true }
          if (c.blood && !c.bled) { c.bled = true; FX.blood.add(c.x, c.z, rnd(0.4, 0.8)) } } }
      const shrink = c.t > c.life - 0.6 ? Math.max(0.001, (c.life - c.t) / 0.6) : 1;
      o.position.set(c.x, c.y, c.z); o.rotation.set(c.rx, c.ry, 0); o.scale.set(c.s[0] * shrink, c.s[1] * shrink, c.s[2] * shrink); o.updateMatrix();
      this.im.setMatrixAt(n, o.matrix); this.im.setColorAt(n, c.col); n++;
    }
    this.im.count = n; if (DESK) this.im.visible = n > 0; this.im.instanceMatrix.needsUpdate = true; if (this.im.instanceColor) this.im.instanceColor.needsUpdate = true;
  }
  clear() { this.C.length = 0; this.im.count = 0 }
}

// ---------- blob shadows under every character (one draw) ----------
class Blobs {
  constructor(cap) {
    const m = new THREE.MeshBasicMaterial({ map: glowTex, color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 });
    this.im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, cap); this.im.frustumCulled = false; this.im.count = 0; this.im.renderOrder = 1;
    this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.o = new THREE.Object3D(); this.n = 0; S.add(this.im);
  }
  begin() { this.n = 0 }
  put(x, z, s) { const o = this.o; o.position.set(x, 0.04 + FLOOR.y(x, z), z); o.scale.set(s, 1, s); o.updateMatrix(); this.im.setMatrixAt(this.n++, o.matrix) }
  end() { this.im.count = this.n; this.im.instanceMatrix.needsUpdate = true }
}

// ---------- a few real lights for flashes (muzzle, blasts), the rest is sprites ----------
// The light count never changes (no shader recompiles): a small pool for explosions only, plus one dedicated
// muzzle light that follows the player's gun with a smoothed envelope while firing (never re-pooled per shot,
// so sustained fire can't strobe or stack into a white disc). Enemy shots are sprites only.
const LIGHTS = [];
for (let i = 0; i < (TOUCH ? 1 : 2); i++) { const l = new THREE.PointLight(0xffb070, 0, 16, 2); l.userData = { t: 0, d: 1, i0: 0 }; S.add(l); LIGHTS.push(l) }
export function flash(x, y, z, i, d, color = 0xffb070, range = 14) {
  let l = LIGHTS[0]; for (const L of LIGHTS) if (L.intensity < l.intensity) l = L;
  i = Math.min(i, TOUCH ? 7 : 9); if (l.intensity > i) return;
  l.position.set(x, Math.max(y, 3), z); l.color.set(color); l.distance = range; l.userData.i0 = i; l.userData.t = 0; l.userData.d = d; l.intensity = i;
}
const MZ = new THREE.PointLight(0xffb070, 0, 6, 2); MZ.userData = { lvl: 0, hot: 0 }; S.add(MZ);
const MZ_CAP = 1.3;
export function muzzleLight(x, y, z) { MZ.position.set(x, y + 1.6, z); MZ.userData.hot = 0.09 }

export const FX = {};
/* 0.23.1 ?fx=1 (test page only): the studio's shared effects, lib/jss-fx.js. Without the switch nothing here loads and FX.on stays unset, so the game plays as it did.
   With it, the shared pictures take over the blast, fire, smoke and dust sheets together; blood, water and hit stars stay ours */
let FXS = null; const FXK = [0.42, 0.34, 0.32];
FX.load = async renderer => { if (/[?&]fx=0\b/.test(location.search)) return;  /* 0.24.0 on for everybody; ?fx=0 shows the old pictures */ const { createFx } = await import('../../lib/jss-fx.js');
  const X = createFx({ S, base: 'assets/fxs/', lite: TOUCH, renderer, tint: FXK, ground: (x, z) => FLOOR.y(x, z), use: TOUCH ? ['boom_a', 'burst', 'smoke', 'fire', 'flame'] : ['boom_hd', 'boom_a', 'boom_b', 'burst', 'smoke', 'cloud', 'fire', 'flame'] }); await X.ready;
  for (const k of ['boom', 'fire', 'smoke']) { FX[k].clear(); FX[k].mesh.visible = false }
  /* old recipes, new pictures. One night tint on everything that is not itself on fire; a flipbook moves by itself, so fewer do the same job */
  const to = (n, tint, share = 1) => ({ add(o) { if (share < 1 && Math.random() > share) return o; const c = o.c || [1, 1, 1]; return X.sheets[n].add({ ...o, c: tint ? c.map((v, i) => v * FXK[i]) : c }) }, step() { }, clear() { } });
  FX.smoke = to('smoke', true, 0.7); FX.fire = to('fire', false); FX.dust = to('burst', true); FXS = FX.on = X; FX.flames = new Map(); X.warm() };
/* a fire that stands and burns, in place of a stream of sprites: one tall flame and a short one beside it */
FX.burn = (f, near) => { const M = FX.flames, q = M.get(f); if (!near) { if (q) { q.forEach(a => a.stop()); M.delete(f) } return } const h = 2.1 * f.s;
  if (!q) M.set(f, [FXS.flame(f.x, f.y - 0.25, f.z, h), FXS.flame(f.x + 0.45 * f.s, f.y - 0.25, f.z + 0.3 * f.s, h * 0.66)].map(a => (a.p.c = [0.62, 0.26, 0.08], a))); else q.forEach((a, i) => { a.p.s0 = a.p.s1 = i ? h * 0.66 : h; a.move(f.x + (i ? 0.45 * f.s : 0), f.y - 0.25, f.z + (i ? 0.3 * f.s : 0)) }) };
FX.keepFires = L => { for (const f of FX.flames.keys()) if (!L.includes(f) && f !== FX.blazing) FX.burn(f, false) };
/* 0.24.0 (Jacob: "a pass on the burning bus; flames and smoke can be better") a vehicle that burns end to end. L: lines of fire, [x0, z0, x1, z1, y, size, how fast it climbs, how many a second], and
   where the smoke column stands. The flames are born under a window sill or the edge of a roof, climb, tear and die as they go, so none hangs in the air; the smoke starts lit from below and turns black */
FX.blaze = (B, dt, px, pz) => { const d = Math.hypot(B.x - px, B.z - pz); if (d > 40) { const a = FX.flames && FX.flames.get(B); if (a) { a.forEach(f => f.stop()); FX.flames.delete(B) } return } const q = TOUCH ? 0.55 : 1;
  for (const l of B.lines) { l.a = (l.a || Math.random()) + dt * l[7] * q; while (l.a > 1) { l.a--; const k = Math.random(), s = l[5] * rnd(0.75, 1.25), up = l[6] * rnd(0.8, 1.25), hot = rnd(0.75, 1.1);
    FX.fire.add({ x: l[0] + (l[2] - l[0]) * k, y: l[4] + rnd(-0.1, 0.15), z: l[1] + (l[3] - l[1]) * k, vx: rnd(-0.25, 0.4), vy: up, vz: rnd(-0.2, 0.2), life: rnd(0.4, 0.7), s0: s, s1: s * 0.6, c: [0.95 * hot, 0.36 * hot, 0.085 * hot], a0: 0.7, a1: 0, fade: 0.2, vr: rnd(-0.8, 0.8), gy: -1e6 });
    if (Math.random() < 0.16) FX.lines.add({ p: [l[0] + (l[2] - l[0]) * k, l[4] + 0.5, l[1] + (l[3] - l[1]) * k], v: [rnd(-0.5, 0.9), rnd(2, 4.4), rnd(-0.6, 0.6)], len: 0.07, grav: -0.4, life: rnd(1, 2.1), w: 0.035, c: [1, 0.5, 0.16] }) } }
  /* tall flames that stand in the windows and the roof: their feet are inside, so no straight edge shows */
  if (FXS && !(FX.flames.get(B) || {}).length) FX.flames.set(B, (TOUCH ? B.tall.slice(0, 6) : B.tall).map(([x, y, z, h]) => { const a = FXS.flame(x, y, z, h); a.p.c = [0.66 * rnd(0.85, 1.1), 0.25, 0.07]; return a }));
  B.s = (B.s || 0) + dt * 8 * q; while (B.s > 1) { B.s--; const [x, z, y, w] = B.smoke[Math.random() * B.smoke.length | 0], v = rnd(0.8, 1.2);
    FX.smoke.add({ x: x + rnd(-w, w), y, z: z + rnd(-0.4, 0.4), vx: rnd(0.15, 0.5), vy: rnd(1.7, 2.5), vz: rnd(-0.2, 0.2), drag: 0.12, life: rnd(3.4, 4.8), s0: 1.3 * v, s1: 5.6 * v, c: [0.3, 0.24, 0.21], a0: 0.95, a1: 0, fade: 0.14, vr: rnd(-0.25, 0.25), gy: -1e6 });
    if (Math.random() < 0.6) FX.smoke.add({ x: x + rnd(-w, w), y: y - 0.2, z, vx: rnd(0, 0.3), vy: rnd(1.6, 2.2), vz: 0, life: rnd(0.9, 1.4), s0: 0.9 * v, s1: 2.2 * v, c: [1.9, 0.62, 0.18], a0: 0.4, a1: 0, fade: 0.25, vr: rnd(-0.4, 0.4), gy: -1e6 }) }
  B.g = (B.g || 0) + dt; for (const [x, y, z, r] of B.glow) FX.glow.add({ x, y, z, life: CLOCK.h, s0: r * (0.92 + 0.08 * Math.sin(B.g * 11 + x) * Math.sin(B.g * 6.3)), c: [1, 0.36, 0.09], a0: 0.2, a1: 0.2 }) };
/* a round on brick, road or metal: a small kick of dust out from the face it hit */
/* 0.32.2 nearer than 3.5 m the puff shrinks: in the lift a few shells hid the whole screen behind smoke */
FX.chip = (x, y, z, dx, dy, dz) => FXS.burst(x, y, z, 0.8 * Math.min(1, Math.max(0.3, Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z) / 3.5)), { c: [2.6, 2.35, 2.1], n: { x: -dx, y: Math.max(0.25, -dy), z: -dz }, count: TOUCH ? 1 : 2 });
FX.gun = (x, y, z, d, heavy) => FXS.sheets.smoke.add({ x: x + d.x * 0.25, y: y + d.y * 0.25, z: z + d.z * 0.25, vx: d.x * 1.6, vy: 0.35, vz: d.z * 1.6, drag: 3, life: heavy ? 0.7 : 0.9, s0: 0.08, s1: heavy ? 0.6 : 0.42, c: [0.8 * FXK[0], 0.8 * FXK[1], 0.8 * FXK[2]], a0: heavy ? 0.16 : 0.24, a1: 0, fade: 0.1, gy: -1e6, near: 0 });
export function initFX() {
  const sheet = (p, c, r, add, cap) => new Sheet(fxTex(p), c, r, add, cap);
  FX.boom = sheet(TOUCH ? 'assets/fx/explflip_s.webp' : 'assets/fx/explflip.webp', 6, 6, false, 16); FX.boom.mesh.material.uniforms.blend.value = 1;
  FX.fire = sheet('assets/fx/fire.png', 3, 3, true, TOUCH ? 160 : 320);
  FX.smoke = sheet('assets/fx/smoke.png', 3, 3, false, TOUCH ? 120 : 240);
  FX.puff = sheet('assets/fx/puff.png', 3, 3, false, TOUCH ? 160 : 260);
  FX.flashS = sheet('assets/fx/flash.png', 3, 3, true, 60);
  FX.glow = new Sheet(glowTex, 1, 1, true, 200);
  FX.arm = new Sheet(armTex(), 2, 2, false, 6); FX.arm.mesh.material.depthTest = false; FX.arm.mesh.renderOrder = 4; FX.needles = new Needles(2, TOUCH ? 8 : 12);  /* 0.23.0 rounds on the boss (Steel Badge's armour hit) */
  FX.impact = new Sheet(impactTex(), 2, 2, false, 32); FX.impact.mesh.material.depthTest = false; FX.impact.mesh.renderOrder = 4;   /* 0.14.0: Steel Badge's arcade hit spark, over the body it strikes, under the held gun */
  FX.lines = new Lines(TOUCH ? 160 : 260);
  FX.lasers = new Lines(24);
  FX.scorch = new Decals(fxTex('assets/fx2/scorch_01.webp'), 40, 0x0b0a09, 0.92);
  FX.splat = new Decals(fxTex('assets/gore/splat.webp'), TOUCH ? 50 : 140, 0xb09090, 0.92, false, 0.036); FX.pool = new Decals(fxTex('assets/gore/pool.webp'), TOUCH ? 16 : 40, 0xa08080, 0.94, false, 0.034);  /* 0.16.0 the studio's own blood decals */
  FX.blood = new Decals(fxTex('assets/fx2/smoke_04.webp'), TOUCH ? 60 : 120, 0x5a0606, 0.7, false, 0.032);
  FX.ichor = new Decals(fxTex('assets/fx2/smoke_04.webp'), 40, 0x0e5a46, 0.8, false, 0.033);
  FX.rings = new Decals(glowTex, 24, 0xff3020, 0.9, true, 0.06);
  FX.chunks = new Chunks(TOUCH ? 120 : 220);
  FX.blobs = new Blobs(TOUCH ? 280 : 420);  // 0.29.0: room for the horde (was 64)
}
export function stepFX(dt) {
  FX.needles.step(dt); for (const k of ['boom', 'fire', 'smoke', 'puff', 'flashS', 'glow', 'impact', 'arm']) FX[k].step(dt);
  if (FXS) { if (thin > 0) { thin -= dt; const k = Math.exp(-dt * 3.4); for (const n of ['smoke', 'cloud', 'burst']) for (const p of FXS.sheets[n]?.P || []) if (p.y < 6) { p.a0 *= k; p.a1 *= k } } FXS.step(dt, cam) } FX.lines.step(dt); FX.lasers.step(dt); FX.chunks.step(dt); stepWaves(dt);
  for (const l of LIGHTS) { const u = l.userData; if (l.intensity > 0) { u.t += dt; const k = Math.max(0, 1 - u.t / u.d); l.intensity = u.i0 * k * k; if (k <= 0) l.intensity = 0 } }
  { const u = MZ.userData; u.hot -= dt; u.lvl = u.hot > 0 ? Math.min(1, u.lvl + dt * 40) : Math.max(0, u.lvl - dt / 0.08); MZ.intensity = u.lvl * MZ_CAP * (0.88 + Math.random() * 0.12) }
}
/* 0.26.0 the air clears once a stop is won: smoke already up fades over about a second (it hid the Marauder walking in) */
let thin = 0; export function clearAir() { thin = 1.3 }
export const beginFX = () => FX.rings.clear();
export function clearFX() { if (FXS) { FXS.clear(); FX.flames.clear() } for (const k of ['boom', 'fire', 'smoke', 'puff', 'flashS', 'glow', 'impact', 'arm', 'needles', 'lines', 'lasers', 'chunks', 'scorch', 'blood', 'splat', 'pool', 'ichor']) FX[k].clear() }

/* 0.14.0 (from Steel Badge, redrawn in 0.23.0 to match its 0.8.7): the arcade hit star, a hard white star that melts through yellow to uneven orange points,
   about half as wide as a man is tall. Painted solid, not added as light. 2x2 variants */
function impactTex() { const N = 256, C = 512, c = document.createElement('canvas'); c.width = c.height = C; const g = c.getContext('2d');
  let sd = 11; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let v = 0; v < 4; v++) { const h = N / 2 - 3, x = (v % 2) * N + N / 2, y = ((v / 2) | 0) * N + N / 2, rad = (r, st) => { const q = g.createRadialGradient(x, y, 0, x, y, h * r); for (const [k, col] of st) q.addColorStop(k, col); return q };
    const star = (n, r0, L0, L1, fill) => { const a0 = R() * 6.28; g.fillStyle = fill; g.beginPath(); for (let i = 0; i < n; i++) { const a = a0 + (i + (R() - 0.5) * 0.5) * 6.2832 / n, L = h * (L0 + (L1 - L0) * R() ** 1.4), b = a0 + (i + 0.5) * 6.2832 / n;
      g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.lineTo(x + Math.cos(b) * h * r0, y + Math.sin(b) * h * r0) } g.closePath(); g.fill() };
    star(17 + v, 0.4, 0.62, 1, rad(1, [[0, '#ffd23a'], [0.5, '#ffc428'], [0.75, 'rgba(255,170,34,0.95)'], [1, 'rgba(255,140,24,0.7)']]));
    star(15 + v, 0.4, 0.5, 0.86, rad(0.86, [[0, '#fffbe0'], [0.5, '#fff08a'], [0.8, '#ffd83c'], [1, 'rgba(255,190,40,0.8)']]));
    g.fillStyle = rad(0.6, [[0, '#ffffff'], [0.38, '#ffffff'], [0.65, 'rgba(255,248,180,0.8)'], [1, 'rgba(255,230,90,0)']]); g.beginPath(); g.arc(x, y, h * 0.6, 0, 6.29); g.fill() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
/* the hit: full size at once (the hit-stop holds it two frames), then it snaps shut in three; long white-hot sparks shoot out and fall
   (Crisis Zone), with a few red flecks. No smoke and no halo: those made it read as an explosion. */
/* 0.35.0 the studio's impact (lib/jss-lightgun.js), the same star in every shooter */
const _st = new THREE.Vector3(); export function hitStar(x, y, z, head = false, size = 1) { _st.set(x, y, z).project(cam); if (_st.z < 1) JSSGun.impact((_st.x + 1) / 2 * innerWidth, (1 - _st.y) / 2 * innerHeight, { head, size }) }
export function impactHit(x, y, z, dist, head = false, dx = 0, dz = 0, k = 1) {
  const s = Math.min(1.6, Math.max(1.0, dist * 0.15)) * (head ? 1.12 : 1) * k, r = rnd(0, 6.28), f0 = (Math.random() * 4) | 0;
  hitStar(x, y, z, head, k);
  const fleck = (n, col, sp, life, w, len, up) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), u = rnd(0.5, 1) * sp; FX.lines.add({ p: [x - dx * 0.2, y, z - dz * 0.2], v: [Math.cos(a) * u - dx * u * 0.4, rnd(-1, up) * sp * 0.8, Math.sin(a) * u - dz * u * 0.4], len: len * rnd(0.6, 1), grav: 14, life: rnd(0.6, 1) * life, w, c: col }) } };
  fleck(head ? 12 : 8, [1, 0.1, 0.06], 4.6, 0.32, 0.03, 0.1, 1.2); fleck(head ? 11 : 9, [1, 0.95, 0.78], 8.5, 0.2, 0.024, 0.62, 0.7);
}

/* 0.8.8: rounds on armour (SWAT and the boss), measured frame by frame from Crisis Zone (PS2): a soft white ball in an orange glow, and long tapered
   white needles that start at full length, stay fixed to the hit and are redrawn about 50 times a second, so they crackle. Each round adds heat: the ball
   and the needles grow while the rounds keep coming, then thin out in about 170 ms. */
function armTex() { const N = 256, c = document.createElement('canvas'); c.width = c.height = N * 2; const g = c.getContext('2d');
  let sd = 29; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const blob = (x, y, r, st) => { const q = g.createRadialGradient(x, y, 0, x, y, r); for (const [k, col] of st) q.addColorStop(k, col); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2) };
  for (let v = 0; v < 4; v++) { const x = (v % 2) * N + N / 2, y = ((v / 2) | 0) * N + N / 2, h = N / 2 - 3, ring = (n, d, r, st) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, u = h * d * (0.6 + R() * 0.4); blob(x + Math.cos(a) * u, y + Math.sin(a) * u, h * r, st) } };
    blob(x, y, h, [[0, 'rgba(255,170,70,0.7)'], [0.5, 'rgba(255,150,54,0.38)'], [1, 'rgba(255,130,40,0)']]);
    ring(9, 0.46, 0.42, [[0, 'rgba(255,190,90,0.6)'], [1, 'rgba(255,160,60,0)']]);
    ring(8, 0.34, 0.42, [[0, 'rgba(255,232,150,0.95)'], [0.5, 'rgba(255,222,130,0.6)'], [1, 'rgba(255,200,90,0)']]);
    ring(7, 0.24, 0.4, [[0, '#ffffff'], [0.55, 'rgba(255,253,236,0.95)'], [1, 'rgba(255,240,180,0)']]);
    blob(x, y, h * 0.52, [[0, '#ffffff'], [0.6, '#ffffff'], [1, 'rgba(255,250,220,0)']]) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;   /* the shader writes straight to the screen: decoded, the orange went red */
  return t }
class Needles {
  constructor(slots, per) { const n = slots * per * 3, g = new THREE.BufferGeometry(), A = k => new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage);
    this.p = A(3); this.q = A(3); g.setAttribute('position', this.p); g.setAttribute('q', this.q); g.setDrawRange(0, 0); this.g = g; this.per = per;
    this.H = Array.from({ length: slots }, () => ({ key: null, t: 9, heat: 0, tick: 0, N: [] }));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 q;varying vec3 vQ;void main(){vQ=q;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);}',
      fragmentShader: 'varying vec3 vQ;void main(){float e=1.0-abs(vQ.x)/max(1.0-vQ.y,0.001);float a=smoothstep(0.0,0.35,e)*(1.0-0.45*vQ.y)*vQ.z;gl_FragColor=vec4(mix(vec3(1.0,0.78,0.36),vec3(1.0),smoothstep(0.05,0.5,e)),a);}' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; S.add(this.mesh) }
  hit(key, x, y, z, s, head) { let h = this.H.find(o => o.key === key && o.t < 1.2); if (!h) { h = this.H.reduce((a, b) => a.t > b.t ? a : b); this.drop(h); h.key = key; h.heat = 0; h.N.length = 0 }
    h.heat = Math.min(1, h.heat + 0.24); h.x = x; h.y = y; h.z = z; h.s = s * (head ? 1.1 : 1); h.t = 0; h.tick = 0; h.fresh = true; return h.heat }
  drop(h) { if (h.b) { h.b.life = 0; h.b = null } }
  needle(h) { return { a: rnd(0, 6.2832), L: rnd(0.45, 1) ** 1.3, w: rnd(0.035, 0.085), n: 2 + ((Math.random() * 3) | 0) } }
  step(dt) { let n = 0; const e = cam.matrixWorld.elements, P = this.p.array, Q = this.q.array, LIFE = 0.17;
    const put = (x, y, z, a, b, c) => { P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; Q[n * 3] = a; Q[n * 3 + 1] = b; Q[n * 3 + 2] = c; n++ };
    for (const h of this.H) { if (h.t > 2) continue; if (h.fresh) h.fresh = false; else h.t += dt; h.heat *= Math.exp(-dt / 0.55); const k = h.t / LIFE; if (k >= 1) { this.drop(h); h.N.length = 0; continue }
      const f = k < 0.3 ? 1 : 1 - (k - 0.3) / 0.7, size = h.s * (0.62 + 0.75 * h.heat);   /* one round: about a third of his height with the glow; rapid fire: twice that */
      h.tick -= dt; const redraw = h.tick <= 0; if (redraw) h.tick = 0.02;
      if (redraw) { const want = Math.round((5 + 6 * h.heat) * (0.35 + 0.65 * f)); h.N = h.N.filter(o => --o.n > 0); while (h.N.length > want) h.N.pop(); while (h.N.length < Math.min(want, this.per)) h.N.push(this.needle(h)) }
      if (!h.b || h.b.t >= h.b.life) h.b = FX.arm.add({ x: h.x, y: h.y, z: h.z, life: 99, s0: 1, f0: 0, f1: 0 });
      const b = h.b; b.t = 0; b.x = h.x; b.y = h.y; b.z = h.z; b.s0 = b.s1 = size * (0.55 + 0.45 * f); b.a0 = b.a1 = Math.min(1, f * 1.5); if (redraw) { b.r = rnd(0, 6.28); b.f0 = b.f1 = (Math.random() * 4) | 0 }
      for (const o of h.N) { const c = Math.cos(o.a), s = Math.sin(o.a), r0 = size * 0.12, L = r0 + h.s * o.L * (1.05 + 0.5 * h.heat), w = o.w * h.s * (0.8 + 0.5 * h.heat) * (0.3 + 0.7 * f) * 0.5;
        const dx = e[0] * c + e[4] * s, dy = e[1] * c + e[5] * s, dz = e[2] * c + e[6] * s, ox = e[4] * c - e[0] * s, oy = e[5] * c - e[1] * s, oz = e[6] * c - e[2] * s;
        put(h.x + dx * r0 - ox * w, h.y + dy * r0 - oy * w, h.z + dz * r0 - oz * w, -1, 0, 1); put(h.x + dx * r0 + ox * w, h.y + dy * r0 + oy * w, h.z + dz * r0 + oz * w, 1, 0, 1); put(h.x + dx * L, h.y + dy * L, h.z + dz * L, 0, 1, 1) } }
    this.g.setDrawRange(0, n); if (n) this.p.needsUpdate = this.q.needsUpdate = true }
  clear() { for (const h of this.H) { h.b = null; h.key = null; h.t = 9; h.heat = 0; h.N.length = 0 } this.g.setDrawRange(0, 0) }
}
/* returns the heat (0 to 1), for the light on his body */
export function armourHit(key, x, y, z, dist, head = false) { return FX.needles.hit(key, x, y, z, Math.min(1.6, Math.max(1, dist * 0.15)), head) }

// ---------- recipes ----------
const WHITE = [1, 1, 1];
export function muzzle(x, y, z, dx, dz) {
  FX.flashS.add({ x: x + dx * 0.25, y, z: z + dz * 0.25, life: 0.05, s0: 0.9, s1: 1.2, c: [1, 0.85, 0.6], a0: 1, a1: 0.2 });
  FX.glow.add({ x, y, z, life: 0.05, s0: 1.3, s1: 0.9, c: [1, 0.6, 0.25], a0: 0.45, a1: 0 });
  muzzleLight(x, y, z);
}
export function tracer(ax, ay, az, bx, by, bz, enemy = false) {
  FX.lines.add({ A: [ax, ay, az], B: [bx, by, bz], life: enemy ? 0.09 : 0.06, w: enemy ? 0.16 : 0.09, c: enemy ? [1, 0.25, 0.18] : [1, 0.85, 0.55], slide: true });
}
export function sparks(x, y, z, n, col = [1, 0.75, 0.4], sp = 9) {
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), u = rnd(0.2, 1); FX.lines.add({ p: [x, y, z], v: [Math.cos(a) * sp * u, rnd(1, 6), Math.sin(a) * sp * u], len: 0.25, grav: 16, life: rnd(0.2, 0.45), w: 0.05, c: col }) }
}
// impact on a body: blood (red) or ichor (alien green), a puff, a drop on the ground
export function hitFX(x, y, z, dx, dz, alien, big = false) {
  const c = alien ? [0.25, 0.9, 0.65] : [0.55, 0.05, 0.04];
  for (let i = 0; i < (big ? 9 : 4); i++) FX.puff.add({ x, y, z, vx: dx * rnd(1, 4) + rnd(-1, 1), vy: rnd(0.5, 2.5), vz: dz * rnd(1, 4) + rnd(-1, 1), life: rnd(0.25, 0.5), s0: rnd(0.25, 0.45), s1: rnd(0.6, 1), c, a0: 0.95, a1: 0, grav: 6, drag: 3 });
  /* 0.8.0 Dead Man's Hand starburst: a hot 3-frame flash where the round lands, and a fan of spray streaks, so every hit pops */
  FX.flashS.add({ x: x - dx * 0.15, y, z: z - dz * 0.15, life: 0.06, s0: big ? 0.8 : 0.5, s1: big ? 1.1 : 0.75, c: [1, 0.92, 0.8], a0: 1, a1: 0 });
  for (let i = 0; i < (big ? 6 : 3); i++) { const sx = dx * rnd(0.5, 1.4) + rnd(-0.6, 0.6), sy = rnd(-0.2, 0.7), sz = dz * rnd(0.5, 1.4) + rnd(-0.6, 0.6), L = rnd(0.25, 0.55);
    FX.lines.add({ A: [x, y, z], B: [x + sx * L, y + sy * L, z + sz * L], life: rnd(0.07, 0.12), w: 0.03, c, slide: true }) }
  if (Math.random() < (big ? 1 : 0.35)) (alien ? FX.ichor : FX.blood).add(x + dx * rnd(0.6, 1.6), z + dz * rnd(0.6, 1.6), rnd(0.6, big ? 1.8 : 1.1));
}
export function dust(x, z, dx = 0, dz = 0) {
  (FX.dust || FX.puff).add({ x, y: 0.2, z, vx: -dx * 1.5 + rnd(-.5, .5), vy: rnd(0.6, 1.4), vz: -dz * 1.5 + rnd(-.5, .5), life: 0.5, s0: 0.3, s1: 0.9, c: [0.55, 0.52, 0.48], a0: 0.6, a1: 0, drag: 2 });
  sparks(x, 0.2, z, 2, [1, 0.8, 0.5], 4);
}
export function gibs(x, y, z, alien, n = 7, power = 1) {
  const col = new THREE.Color(alien ? 0x1f5a48 : 0x5a1010);
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), sp = rnd(3, 8) * power;
    FX.chunks.add({ x, y, z, vx: Math.cos(a) * sp, vy: rnd(4, 9) * power, vz: Math.sin(a) * sp, s: [rnd(0.1, 0.22), rnd(0.08, 0.16), rnd(0.1, 0.2)], col, life: rnd(3, 5), blood: !alien }) }
}
export function brass(x, y, z, dx, dz) {
  FX.chunks.add({ x, y, z, vx: -dz * rnd(1.5, 2.5) + rnd(-.3, .3), vy: rnd(2.5, 3.5), vz: dx * rnd(1.5, 2.5), s: [0.03, 0.03, 0.07], col: BRASS, life: 1.6, wx: 30, wy: 20 });
}
const BRASS = new THREE.Color(0xc89a3a), ROCK = new THREE.Color(0x3e3b38);
// a big explosion: flipbook fireball, flame burst, sparks, lingering smoke, debris, scorch, light, shake and hit-stop
export function explosion(x, z, size = 1, { loud = true, debris = true } = {}) {
  if (FXS) FXS.explosion(x, FLOOR.y(x, z) + 0.9 * size, z, size, { smoke: size < 0.5 ? 0 : 0.8 }); else {
  FX.boom.add({ x, y: 1.4 * size, z, life: 1.4, s0: 5.5 * size, s1: 6.5 * size, r: rnd(-0.3, 0.3), f0: 0, f1: 35, a0: 1, a1: 1, fade: 0.75 });
  for (let i = 0; i < (TOUCH ? 14 : 24) * size; i++) { const a = rnd(0, 6.28), u = rnd(0.3, 1);
    FX.fire.add({ x: x + Math.cos(a) * 0.4, y: 0.6, z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * 6 * u * size, vy: rnd(2, 6), vz: Math.sin(a) * 6 * u * size, life: rnd(0.35, 0.7), s0: rnd(1, 1.8) * size, s1: rnd(2, 3) * size, c: [1, rnd(0.6, 0.9), 0.5], a0: 1, a1: 0, drag: 4, vr: rnd(-2, 2) }) }
  for (let i = 0; i < (TOUCH ? 6 : 10); i++) FX.smoke.add({ x: x + rnd(-1, 1), y: rnd(0.8, 2), z: z + rnd(-1, 1), vx: rnd(-1, 1), vy: rnd(0.6, 1.6), vz: rnd(-1, 1), life: rnd(2.6, 4), s0: 2 * size, s1: 5.2 * size, c: [0.9, 0.87, 0.84], a0: 0.26, a1: 0, drag: 0.9, vr: rnd(-.25, .25), fade: 0.25 }) }
  FX.glow.add({ x, y: 1.2, z, life: 0.4, s0: 7 * size, s1: 5 * size, c: [1, 0.5, 0.18], a0: FXS ? 0.22 : 0.6, a1: 0 });
  sparks(x, 0.8, z, TOUCH ? 14 : 26, [1, 0.7, 0.3], 14 * size);
  if (debris) for (let i = 0; i < (TOUCH ? 2 : 4); i++) { const a = rnd(0, 6.28), sp = rnd(4, 11) * size;
    FX.chunks.add({ x, y: 0.5, z, vx: Math.cos(a) * sp, vy: rnd(5, 11), vz: Math.sin(a) * sp, s: [rnd(0.05, 0.12), rnd(0.04, 0.09), rnd(0.05, 0.11)], col: ROCK, life: rnd(3, 4.5) }) }
  FX.scorch.add(x, z, 4.5 * size);
  flash(x, 3.5, z, 9 * size, 0.35, 0xff8a3a, 16 * size);
  shake(0.55 * size); hitStop(0.07);
  if (loud) blastSound(x, z, Math.min(1.2, 0.75 + size * 0.4))
}
// a telegraph ring on the ground (danger zone), drawn each frame while the threat winds up
export function ring(x, z, r, k) { const c = new THREE.Color().setRGB(1, 0.18 + 0.3 * k, 0.1); FX.rings.add(x, z, r * 2, 0, 1, c) }
export function laser(id, ax, ay, az, bx, by, bz, k) { return FX.lasers.add({ A: [ax, ay, az], B: [bx, by, bz], life: CLOCK.h, w: 0.05 + k * 0.08, c: [1, 0.12, 0.08], a: 0.35 + 0.65 * k }) }
/* 0.5.0: the car blast, after Scrap Dome's explode(): on top of explosion(), a white-hot core, a dust ring thrown flat along the street,
   falling embers and an orange shockwave ring that races out over the ground (drawn into the shared ring decals: no new draw) */
const WAVES = [];
export function shockwave(x, z, r, d = 0.42) { WAVES.push({ x, z, r, d, t: 0 }) }
function stepWaves(dt) { for (let i = WAVES.length - 1; i >= 0; i--) { const w = WAVES[i]; w.t += dt; const k = w.t / w.d; if (k >= 1) { WAVES.splice(i, 1); continue }
  const e = 1 - (1 - k) * (1 - k); FX.rings.add(w.x, w.z, w.r * 2 * (0.15 + 0.85 * e), 0, 1, new THREE.Color().setRGB(1 - k * 0.5, 0.45 - k * 0.3, 0.12).multiplyScalar((1 - k) * 0.9)) } }
export function carBlast(x, z, size = 1.6) {
  explosion(x, z, size); hitStop(0.1);
  if (!FXS) FX.flashS.add({ x, y: 1.4, z, life: 0.16, s0: 6 * size, s1: 9 * size, c: [1, 0.95, 0.85], a0: 1, a1: 0 });
  if (!FXS) FX.glow.add({ x, y: 1.0, z, life: 0.7, s0: 11 * size, s1: 7 * size, c: [1, 0.42, 0.12], a0: 0.55, a1: 0 });
  if (!FXS) for (let i = 0; i < (TOUCH ? 10 : 16); i++) { const a = i / (TOUCH ? 10 : 16) * 6.28 + rnd(-0.15, 0.15), sp = rnd(7, 12) * size * 0.7;
    FX.puff.add({ x: x + Math.cos(a) * 1.2, y: 0.35, z: z + Math.sin(a) * 1.2, vx: Math.cos(a) * sp, vy: rnd(0.2, 0.8), vz: Math.sin(a) * sp, life: rnd(0.8, 1.3), s0: 1.1, s1: 3.2, c: [0.5, 0.46, 0.42], a0: 0.65, a1: 0, drag: 2.6, fade: 0.1 }) }
  for (let i = 0; i < (TOUCH ? 10 : 18); i++) { const a = rnd(0, 6.28), u = rnd(1, 6);
    FX.lines.add({ p: [x + rnd(-0.6, 0.6), rnd(1, 2.5), z + rnd(-0.6, 0.6)], v: [Math.cos(a) * u, rnd(4, 10), Math.sin(a) * u], len: 0.12, grav: 7, life: rnd(1, 2.1), w: 0.06, c: [1, 0.55, 0.18] }) }
  for (let i = 0; i < (TOUCH ? 4 : 7); i++) FX.smoke.add({ x: x + rnd(-0.8, 0.8), y: rnd(1.5, 3), z: z + rnd(-0.8, 0.8), vx: rnd(-0.4, 0.4), vy: rnd(1.6, 2.8), vz: rnd(-0.4, 0.4), life: rnd(3.5, 5), s0: 2.2, s1: 6.5, c: [0.16, 0.15, 0.15], a0: 0.5, a1: 0, drag: 0.6, vr: rnd(-.2, .2), fade: 0.2 });
  shockwave(x, z, 7.5 * size / 1.6);
}
export const FXTIME = () => CLOCK.t;
