/* 0.22.0 board fences you can shoot to pieces (Jacob: "can we make the fences destructible? large bullet impacts?"). Every board is the model's own board. A round tears a splintered hole clean
   through; a few of them, one big one or a blast, and the board snaps where it was hit: the top flies off and a jagged stub is left. One draw for each fence, plus the pieces in the air */
import { THREE, S, TOUCH, FLOOR, rnd, clamp } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FX } from './fx.js';
import { snd } from './audio.js';

const NH = TOUCH ? 24 : 40, FENCES = [], FLY = [], RAT = [];
/* panels: placed copies of the fence model, boards standing side by side along x; box: its collision box */
export function breakFence(root, panels, box, h) { const L = [], boards = []; let mat = null, z = 0;
  for (const w of panels) { w.updateMatrixWorld(true); w.traverse(m => { if (!m.isMesh) return; mat = mat || m.material; let g = m.geometry.clone().applyMatrix4(m.matrixWorld); for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(k)) g.deleteAttribute(k); if (g.index) g = g.toNonIndexed();
      /* which triangles make up which board: they share corners */
      const p = g.attributes.position, n = p.count, par = Array.from({ length: n }, (_, i) => i), f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i }, key = new Map(); for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 1500) + ',' + Math.round(p.getY(i) * 1500) + ',' + Math.round(p.getZ(i) * 1500); if (key.has(k)) par[f(i)] = f(key.get(k)); else key.set(k, i) } for (let i = 0; i < n; i += 3) { par[f(i)] = f(i + 1); par[f(i + 1)] = f(i + 2) }
      const B = new Map(), id = new Float32Array(n), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { const r = f(i); let b = B.get(r); if (!b) B.set(r, b = { b: new THREE.Box3(), i: -1 }); b.b.expandByPoint(v.fromBufferAttribute(p, i)) }
      for (const b of B.values()) { const s = b.b.getSize(v); if (s.y > h * 0.7 && s.x < 0.35 && s.z < 0.09) { b.i = boards.length; const c = b.b.getCenter(new THREE.Vector3()); z = c.z; boards.push({ x: c.x, z: c.z, w: s.x, d: s.z, y1: b.b.max.y, cut: 99, hp: 3 }) } }
      for (let i = 0; i < n; i++) id[i] = B.get(f(i)).i; g.setAttribute('aB', new THREE.BufferAttribute(id, 1)); L.push(g) }); root.remove(w) }
  if (!mat || !L.length) return null; const m = mat.clone(), u = { uH: { value: Array.from({ length: NH }, () => new THREE.Vector4(0, -9, 0, 0)) }, uCut: { value: new Float32Array(96).fill(99) }, uR: { value: new THREE.Vector4(0, 0, 0, 0) } };
  m.side = THREE.DoubleSide; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aB;uniform float uCut[96];uniform vec4 uR;varying vec3 vFp;varying float vCt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFp=position;vCt=aB<0.?(uR.w>0.?uR.w:99.):uCut[int(aB+.5)];{float q=exp(-pow((position.x-uR.x)*.75,2.))*uR.y*clamp(position.y*.55,0.,1.);transformed.z+=(sin(uR.z*37.+position.x*.8)*.6+sin(uR.z*61.+position.x*1.9)*.4)*.06*q;transformed.x+=sin(uR.z*43.)*.012*q;}');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uH[' + NH + '];varying vec3 vFp;varying float vCt;float fh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float fn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fh(i),fh(i+vec2(1.,0.)),f.x),mix(fh(i+vec2(0.,1.)),fh(i+vec2(1.,1.)),f.x),f.y);}')
      .replace('#include <map_fragment>', `#include <map_fragment>
{float g=fn(vec2(vFp.x*70.,vFp.y*7.)),g2=fn(vec2(vFp.x*190.,vFp.y*24.)),e=9.;
/* the snap: long splinters along the grain */
float c=vCt+(g-.5)*.34+(g2-.5)*.1-vFp.y;if(c<0.)discard;e=min(e,c*.35);
for(int i=0;i<${NH};i++){if(uH[i].z<=0.)continue;vec2 q=vFp.xy-uH[i].xy;q.y*=.62;e=min(e,length(q)-uH[i].z*(.72+.75*g));}
if(e<0.)discard;float s=1.-smoothstep(.004,.03,e);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.22,.12)*(.55+.7*g2),s);diffuseColor.rgb*=1.-.6*(1.-smoothstep(0.,.007,e));}`) };
  m.customProgramCacheKey = () => 'boards'; const mesh = new THREE.Mesh(mergeGeometries(L, false), m); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.dyn = true; root.add(mesh);
  const F = { mesh, box, boards, u, n: 0, z, h, mat }; box.fence = F; FENCES.push(F); return F }
const wood = (x, y, z, dz, k) => { for (let i = 0; i < k; i++) FX.chunks.add({ x: x + rnd(-.06, .06), y: y + rnd(-.1, .1), z, vx: rnd(-1.6, 1.6), vy: rnd(0.5, 3.4), vz: dz * rnd(0.8, 3.4) + rnd(-1.4, 1.4), s: [rnd(0.012, 0.03), rnd(0.05, 0.16), 0.014], col: WOOD, life: rnd(1, 2.2) }) }, WOOD = new THREE.Color(0x6a5136), BG = new THREE.BoxGeometry(1, 1, 1);
function snap(F, b, y, dx, dz, pow) { if (b.cut < 0.3) return; const top = Math.min(b.y1, b.cut), at = clamp(y, 0.12, top - 0.1), len = top - at; b.cut = len < 0.25 ? 0.05 : at; F.u.uCut.value[F.boards.indexOf(b)] = b.cut;
  const o = new THREE.Mesh(BG, F.pm ||= new THREE.MeshStandardMaterial({ map: F.mat.map, color: F.mat.color, roughness: 0.9 })); o.scale.set(b.w, Math.max(0.2, len), b.d); o.position.set(b.x, at + len / 2, b.z); o.castShadow = true; S.add(o); while (FLY.length > (TOUCH ? 10 : 26)) S.remove(FLY.shift().o);
  FLY.push({ o, vx: dx * 1.6 * pow + rnd(-1, 1), vy: rnd(1.4, 3.2) * pow, vz: dz * rnd(1.6, 3) * pow, wx: dz * rnd(2, 6), wz: rnd(-4, 4), t: 0, r: b.d }); wood(b.x, at, b.z, dz, TOUCH ? 4 : 9); snd('crumble', { vol: 0.35, x: b.x, z: b.z, gap: 0.05, rate: 1.5 }) }
/* a round going through at x, y. Says whether there was wood there to hit */
export function shootFence(F, x, y, dx, dz, w) { let b = null; for (const q of F.boards) if (Math.abs(q.x - x) < q.w * 0.62 && (!b || Math.abs(q.x - x) < Math.abs(b.x - x))) b = q; if (!b || y > b.cut) return false; const big = w === 'hmg', sg = w === 'shotgun';
  F.u.uH.value[F.n++ % NH].set(x, y, big ? 0.085 : sg ? 0.045 : 0.04, 0); wood(x, y, F.z, dz, big ? 7 : 3); if ((b.hp -= big ? 3 : sg ? 1.5 : 1) <= 0) { snap(F, b, y, dx, dz, big ? 1.5 : 1); b.hp = 2; if (big) for (const q of F.boards) if (q !== b && Math.abs(q.x - b.x) < 0.2) q.hp -= 1.5 } return true }
export function blastFence(x, z, r) { for (const F of FENCES) { if (!shown(F)) continue; for (const b of F.boards) { const d = Math.hypot(b.x - x, b.z - z); if (d < r * 0.62) snap(F, b, rnd(0.1, 0.75), (b.x - x) / (d || 1), Math.sign(b.z - z) || 1, 2.2) } } }
const shown = F => { for (let p = F.mesh; p; p = p.parent) if (!p.visible) return false; return true };
export function resetFences() { for (const F of FENCES) { F.n = 0; for (const v of F.u.uH.value) v.z = 0; F.u.uCut.value.fill(99); F.u.uR.value.y = F.u.uR.value.w = 0; F.box.on = true; for (const b of F.boards) { b.cut = 99; b.hp = 3 } } for (const p of FLY) S.remove(p.o); FLY.length = 0; RAT.length = 0 }
/* 0.26.0 hands on the other side: the boards shake where somebody is pushing. rattleAt shakes the fence nearest x, z for t seconds; anyone climbing one or leaning on it shakes it too */
const near = (x, z) => { let b = null, d = 5; for (const F of FENCES) { if (!shown(F)) continue; const q = Math.hypot(Math.max(0, Math.abs(F.box.cx - x) - F.box.hx), F.box.cz - z); if (q < d) { d = q; b = F } } return b };
export function rattleAt(x, z, t) { const F = near(x, z); if (F) RAT.push({ F, x, t, n: 0 }) }
/* the whole section goes at once: every board snaps low and flies at you, and the way through is open */
export function burstAt(x, z, dz) { const F = near(x, z); if (!F) return false; for (const b of F.boards) snap(F, b, rnd(0.08, 0.55), rnd(-0.5, 0.5), dz, 1.9); F.u.uR.value.w = 0.42; F.box.on = false; for (let i = RAT.length - 1; i >= 0; i--) if (RAT[i].F === F) RAT.splice(i, 1); return true }
function stepRattle(dt, EN) { for (const F of FENCES) { const r = F.u.uR.value; let on = 0; if (F.box.on && shown(F)) for (const e of EN) if (e.alive && Math.abs(e.x - F.box.cx) < F.box.hx + 0.3 && (e.cl && e.cl.box === F.box || Math.abs(e.z - F.box.cz) < 0.85)) { if (!on) r.x += (e.x - r.x) * (r.y > 0.05 ? Math.min(1, dt * 6) : 1); on = 0.8 }
    for (const q of RAT) if (q.F === F) { r.x = q.x + Math.sin(q.t * 2.1) * 0.9; on = Math.max(on, Math.sin(q.t * 7) > -0.35 ? 1 : 0.15) }
    r.y += (on - r.y) * Math.min(1, dt * (on > r.y ? 16 : 7)); r.z = (r.z + dt) % 60 }
  for (let i = RAT.length - 1; i >= 0; i--) { const q = RAT[i]; q.t -= dt; if ((q.n -= dt) <= 0) { q.n = rnd(0.28, 0.5); snd('crumble', { vol: 0.28, x: q.x, z: q.F.z, rate: rnd(1.5, 1.9), gap: 0.1 }); wood(q.x + rnd(-1, 1), rnd(1, 1.9), q.F.z, 1, TOUCH ? 1 : 3) } if (q.t <= 0) RAT.splice(i, 1) } }
export function stepFences(dt, EN = []) { stepRattle(dt, EN); for (let i = FLY.length - 1; i >= 0; i--) { const p = FLY[i], o = p.o; p.t += dt; if (p.t > 7) { o.position.y -= dt * 0.12; if (p.t > 8) { S.remove(o); FLY.splice(i, 1) } continue } if (p.rest) continue;
    p.vy -= 14 * dt; o.position.x += p.vx * dt; o.position.y += p.vy * dt; o.position.z += p.vz * dt; o.rotation.x += p.wx * dt; o.rotation.z += p.wz * dt; const g = FLOOR.y(o.position.x, o.position.z), a = Math.abs(Math.cos(o.rotation.x)) * Math.abs(Math.cos(o.rotation.z)), low = g + p.r / 2 + a * o.scale.y / 2;
    if (o.position.y < low && p.vy < 0) { o.position.y = low; p.vy = p.vy < -2 ? -p.vy * 0.25 : 0; const f = Math.exp(-dt * 7); p.vx *= f; p.vz *= f; p.wz *= f; /* tips over flat */ const q = Math.PI / 2, n = Math.round((o.rotation.x - q) / Math.PI) * Math.PI + q; p.wx = clamp((n - o.rotation.x) * 9, -7, 7); o.rotation.z *= Math.exp(-dt * 5); if (Math.abs(n - o.rotation.x) < 0.03 && Math.hypot(p.vx, p.vz) < 0.15) { o.rotation.x = n; o.position.y = g + p.r / 2 + 0.004; p.rest = 1 } } } }
