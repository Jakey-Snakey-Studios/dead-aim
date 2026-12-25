/* 0.17.0 The Living Street (Jacob, Dec 22, 2026: "full and dynamic environments with assets and matching designs"). The street level only; phones and Low Graphics get fewer drops, no road rings and half the loose things.
   - weather: rain, rings on the wet road and blown paper, all placed around the camera and moved on the graphics card; far lightning
   - steam from the drains, lit by whatever is near
   - loose things: cones, drums, bins, boxes and tyres that jump, tumble and settle when a round or a blast hits them */
import { THREE, S, HIFX, cam, rnd, CLOCK } from './core.js';
import { FX } from './fx.js';
import { addBox } from './world.js';
import { snd, impact, rainBed } from './audio.js';

const A = { on: false, u: { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uF: { value: 0 }, uD: { value: new THREE.Vector4(1e4, 1e4, 1e4, 1e4) } }, loose: [], root: null, next: 9, flash: 0, W: null };
export const ALIVE = A;
const HASH = 'float ah(float n){return fract(sin(n*91.3458)*47453.5453);}';
function field(n, base, vs, fs, order) { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv); g.instanceCount = n;
  const r = new Float32Array(n * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, uniforms: A.u, vertexShader: 'attribute vec4 aR;uniform float uT,uF;uniform vec3 uC;uniform vec4 uD;varying vec2 vU;varying float vK;float dry(vec2 p){return 1.-step(uD.x,p.x)*step(uD.y,p.y)*step(p.x,uD.z)*step(p.y,uD.w);}' + HASH + vs, fragmentShader: 'uniform float uT,uF;varying vec2 vU;varying float vK;' + HASH + fs });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; A.root.add(o); (A.fields ||= []).push(o); return o }

/* put: [kind, x, z, turn]. Real models from the street's own kit; each carries its own shape, weight and sound */
const KIND = { cone: { h: 0.72, m: 0.5, s: 'stone' }, trashbin: { h: 0.95, m: 1.4, s: 'metal' }, barrel: { h: 0.9, m: 2, s: 'metal' }, box: { h: 0.5, m: 0.35, s: 'stone' }, bag: { h: 0.5, m: 0.6, s: 'flesh' } };
function addSpots(root, K, spots, groundAt) {
  for (const [k, x, z, ry = 0] of HIFX ? spots : spots.filter((_, i) => i % 2 === 0)) { const src = K[k], C = KIND[k === 'ph_cardboard_box_01' ? 'box' : k === 'ph_trashbag' ? 'bag' : k]; if (!src || !C) continue; const o = src.scene.clone(true), g = new THREE.Group(); o.updateMatrixWorld(true); let b = new THREE.Box3().setFromObject(o, true); const s = C.h / (b.max.y - b.min.y); o.scale.multiplyScalar(s); o.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(o, true); const c = b.getCenter(new THREE.Vector3());
    o.position.sub(c); g.add(o); g.traverse(m => { if (m.isMesh) { m.castShadow = HIFX; m.receiveShadow = true } }); const y0 = groundAt(x, z), hy = (b.max.y - b.min.y) / 2, hr = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2; g.position.set(x, y0 + hy, z); g.rotation.y = ry; root.add(g);
    A.loose.push({ o: g, C, x, z, ry, y0, hy, hr, r: Math.min(hy, hr), R: Math.max(hy, hr), v: new THREE.Vector3(), w: new THREE.Vector3(), on: false, home: g.position.clone(), rest: 0 }); if (C.m >= 1.4) solid(A.loose[A.loose.length - 1]) } }
/* 0.23.0 another set with its own loose things and vents; the rain and the blown paper go wherever you are */
export function moreAlive(root, K, spots, vents) { const keep = A.loose; A.loose = []; addSpots(root, K, spots, () => 0); A.sets.set(root, { loose: A.loose, vents: vents.map(([x, z]) => ({ x, z, t: Math.random() })) }); A.loose = keep }
export function aliveOn(root, dry) { A.u.uD.value.set(...(dry || [1e4, 1e4, 1e4, 1e4]));  /* no rain under a roof: x0, z0, x1, z1 */ const s = A.sets && A.sets.get(root); if (!s) return; A.root = root; A.loose = s.loose; A.vents = s.vents; for (const f of A.fields) root.add(f) }
export function initAlive(W, root, K, spots, groundAt) { A.W = W; A.root = root; A.on = true;
  const q = new THREE.PlaneGeometry(1, 1);
  field(HIFX ? 2200 : 420, q, `void main(){vec3 B=vec3(26.,11.,26.);float sp=11.+aR.w*4.;vec3 v=vec3(1.5,-sp,.7);vec3 p=mod(aR.xyz*B+v*uT-uC,B)-B*.5+uC;p.y=mod(aR.y*B.y-sp*uT,B.y);
vec3 d=normalize(v),c=cameraPosition-p,r=normalize(cross(d,c));float l=length(c);vK=smoothstep(.8,2.5,l)*(1.-smoothstep(9.,13.,l))*(.5+.5*aR.w)*dry(p.xz);vU=uv;
p+=r*position.x*(.006+.0011*l)-d*position.y*.42;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    `void main(){float a=(1.-abs(vU.x*2.-1.))*sin(vU.y*3.1416);gl_FragColor=vec4(mix(vec3(.62,.6,.58),vec3(.9,.95,1.),uF),a*vK*(${HIFX ? '.36' : '.5'}+.4*uF));}`, 6);
  if (HIFX) field(520, q.clone().rotateX(-Math.PI / 2), `void main(){float per=.45+aR.w*.35,k=uT/per+aR.w*7.,c=floor(k),f=fract(k);vec2 B=vec2(16.),s=vec2(ah(aR.x*77.+c),ah(aR.y*53.+c*1.7));vec2 p=mod(s*B-uC.xz,B)-B*.5+uC.xz;float l=distance(p,uC.xz);vK=(1.-f)*(1.-smoothstep(5.,8.,l))*dry(p);vU=vec2(f,0.);vU=uv*2.-1.;
float z=.03+f*.13;vec3 w=vec3(p.x,.036,p.y)+vec3(position.x,0.,position.z)*z*2.;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    `void main(){float r=length(vU),a=smoothstep(.62,.85,r)*(1.-smoothstep(.85,1.,r));gl_FragColor=vec4(vec3(.8,.76,.7),a*vK*.34);}`, 5);
  /* paper and leaves: slide along the wind, lift and tumble */
  field(HIFX ? 26 : 10, q, `mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,-s,0.,s,c);}mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,s,0.,1.,0.,-s,0.,c);}
void main(){vec3 B=vec3(30.,1.,30.);float g=.5+.5*sin(uT*.31+aR.x*2.),sp=.5+1.9*aR.w;vec2 p=mod(aR.xz*B.xz+vec2(1.,.45)*(uT*sp+sin(uT*.31+aR.x*2.)*2.)-uC.xz,B.xz)-B.xz*.5+uC.xz;float up=pow(abs(sin(uT*.7*sp+aR.y*20.)),3.)*g*(.2+1.5*aR.y*aR.y);
vec3 v=ry(aR.z*6.28+uT*.6*g)*rx(1.45+up*4.*sin(uT*2.3+aR.x*9.))*(position*vec3(.21,.29,1.)*(.55+.6*aR.y));vU=uv;vK=ah(aR.x*31.);vec3 w=vec3(p.x,.06+up,p.y)+v;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    `void main(){float ln=step(.12,vU.x)*step(vU.x,.88)*step(.3,fract(vU.y*13.))*step(ah(floor(vU.y*13.)+vK*9.),.86)*step(.1,vU.y)*step(vU.y,.9);vec3 c=mix(vec3(.3,.26,.2),vec3(.16,.12,.08),vK);gl_FragColor=vec4(c*(1.-.5*ln)*(1.+uF),1.);}`, 1).material.depthWrite = true;
  /* steam: three drains near the rail */
  A.vents = [[-3, 22], [5.6, 15], [-5.6, 13], [3, -22]].map(([x, z]) => ({ x, z, t: Math.random() }));
  addSpots(root, K, spots, groundAt); A.sets = new Map([[root, { loose: A.loose, vents: A.vents }]]) }
/* 0.20.0 drums and bins are solid: zombies walk round them (they walked through). Knocked over, the spot opens until it comes to rest */
function solid(L) { const b = L.box || (L.box = addBox(L.x, L.z, L.hr * 0.85, L.hr * 0.85, 0, L.C.h, null)); b.nohole = true; const p = L.o.position; if (b.on === !L.on && b.cx === p.x && b.cz === p.z) return; b.cx = p.x; b.cz = p.z; b.on = !L.on; A.W.dirty = true }
export function resetAlive() { for (const L of A.loose) { L.o.position.copy(L.home); L.o.rotation.set(0, L.ry, 0); L.v.set(0, 0, 0); L.w.set(0, 0, 0); L.on = false; if (L.C.m >= 1.4) solid(L) } A.next = 9 }

const _o = new THREE.Vector3(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _u = new THREE.Vector3();
const shove = (L, x, y, z, up, spin) => { L.v.x += x / Math.sqrt(L.C.m); L.v.y = Math.max(L.v.y, up / Math.sqrt(L.C.m)); L.v.z += z / Math.sqrt(L.C.m); L.w.set(z * spin + rnd(-2, 2), rnd(-4, 4), -x * spin + rnd(-2, 2)); L.on = true; L.rest = 0; if (L.box) solid(L) };
/* a round: how far along the ray the nearest loose thing is (or Infinity); hit it with shootLoose */
export function looseAt(o, d, max) { let best = null, bt = max; if (A.on && A.root.visible) for (const L of A.loose) { _o.copy(L.o.position).sub(o); const t = _o.dot(d); if (t < 0.4 || t > bt) continue; if (_o.lengthSq() - t * t < L.R * L.R * 0.62) { bt = t; best = L } } return best ? { L: best, t: bt } : null }
export function shootLoose(L, d, pow) { const h = Math.hypot(d.x, d.z) || 1; shove(L, d.x / h * 2.6 * pow, 0, d.z / h * 2.6 * pow, rnd(1.8, 3) * pow, 2.4); impact(L.C.s, L.o.position.x, L.o.position.z) }
export function blastLoose(x, z, r) { if (!A.on || !A.root.visible) return; for (const L of A.loose) { const dx = L.o.position.x - x, dz = L.o.position.z - z, d = Math.hypot(dx, dz); if (d > r + 2.5) continue; const k = 1 - d / (r + 2.6), n = Math.max(0.3, d); shove(L, dx / n * 9 * k, 0, dz / n * 9 * k, 7 * k, 1.6) } }

export function stepAlive(dt, px, pz, EN = [], me = null) { if (!A.on) return; const vis = A.root.visible; if (vis !== A.wet) { A.wet = vis; A.rb = 0 } if ((A.rb = (A.rb || 0) - dt) <= 0) { A.rb = 1; rainBed(vis ? 1 : 0) } if (!vis) return; const u = A.u; u.uT.value += dt; u.uC.value.copy(cam.position);
  /* far lightning: a double flicker in the fill light, thunder a few seconds later */
  if ((A.next -= dt) < 0) { A.next = rnd(16, 34); A.flash = 0.55; snd('thunder', { vol: rnd(0.35, 0.6), delay: rnd(1.4, 3), gap: 4 }) }
  if (A.flash > 0) { A.flash = Math.max(0, A.flash - dt); const t = 0.55 - A.flash, f = Math.max(0, 1 - t * 9) + (t > 0.16 ? Math.max(0, 1 - (t - 0.16) * 3.2) * 0.8 : 0); u.uF.value = f; if (A.W.hemi) { if (A.hb === undefined) A.hb = A.W.hemi.intensity; A.W.hemi.intensity = A.hb * (1 + f * 3.2) } if (A.flash === 0) { u.uF.value = 0; if (A.W.hemi) A.W.hemi.intensity = A.hb; A.hb = undefined } }
  for (const v of A.vents) { if ((v.t -= dt) > 0 || Math.hypot(v.x - px, v.z - pz) > 26) continue; v.t = 0.17; FX.smoke.add({ x: v.x + rnd(-0.12, 0.12), y: 0.15, z: v.z + rnd(-0.12, 0.12), vx: 0.32 + rnd(-0.1, 0.1), vy: rnd(0.7, 1.05), vz: 0.12 + rnd(-0.1, 0.1), life: rnd(2, 3), s0: 0.35, s1: rnd(1.5, 2.3), c: [0.42, 0.36, 0.31], a0: 0.15, a1: 0, grav: 0 }) }
  /* a zombie that walks into something light knocks it aside */
  for (const e of EN) if (e.alive && Math.hypot(e.x - px, e.z - pz) < 14) for (const L of A.loose) { if (L.on || L.C.m > 1.5) continue; const dx = L.o.position.x - e.x, dz = L.o.position.z - e.z, d = Math.hypot(dx, dz); if (d < L.hr + 0.3) shove(L, dx / (d || 1) * 0.7, 0, dz / (d || 1) * 0.7, 0.9, 1.5) }
  /* 0.19.0 so do you: walk into a cone, a box or a bag and your boot sends it down the street ahead of you */
  if (me && me.sp > 1.5) for (const L of A.loose) { if (L.C.m > 1.5) continue; const dx = L.o.position.x - px, dz = L.o.position.z - pz; if (dx * dx + dz * dz > 2) continue; const f = dx * me.tx + dz * me.tz, sd = dx * me.tz - dz * me.tx; if (f < 0 || f > 1.2 || Math.abs(sd) > L.hr + 0.38 || (L.kick && A.u.uT.value - L.kick < 1)) continue;
    L.kick = A.u.uT.value; const k = (me.sp + 3.2) * Math.sqrt(L.C.m), s = (sd < 0 ? -1 : 1) * 1.5 * Math.sqrt(L.C.m); shove(L, me.tx * k + me.tz * s, 0, me.tz * k - me.tx * s, 3 * Math.sqrt(L.C.m), 1.6); impact(L.C.s, L.o.position.x, L.o.position.z) }
  for (const L of A.loose) { if (!L.on) continue; const p = L.o.position; L.v.y -= 15 * dt; p.addScaledVector(L.v, dt); const wl = L.w.length(); if (wl > 1e-3) L.o.quaternion.premultiply(_q.setFromAxisAngle(_a.copy(L.w).divideScalar(wl), wl * dt));
    /* it rests on its base or on its side: whichever way up it is, half that depth above the ground */
    _u.set(0, 1, 0).applyQuaternion(L.o.quaternion); const cy = Math.abs(_u.y), sy = Math.sqrt(Math.max(0, 1 - cy * cy)), low = L.y0 + L.hy * cy + L.hr * sy;
    if (p.y < low) { p.y = low; const hit = -L.v.y; if (hit > 1.1) { L.v.y = hit * 0.33; if (hit > 2) impact(L.C.s, p.x, p.z); L.w.multiplyScalar(0.6) } else L.v.y = 0; const f = Math.exp(-dt * 5); L.v.x *= f; L.v.z *= f;
      /* tip over onto the nearer of base or side */
      const want = cy > 0.8 ? Math.sign(_u.y) || 1 : 0; _a.crossVectors(_u, want ? _o.set(0, want, 0) : _o.set(_u.x, 0, _u.z).normalize()); L.w.multiplyScalar(Math.exp(-dt * 7)).addScaledVector(_a, dt * 60);
      if (L.v.lengthSq() < 0.01 && _a.lengthSq() < 0.002) { if ((L.rest += dt) > 0.3) { L.on = false; if (L.box) solid(L) } } else L.rest = 0 } } }
