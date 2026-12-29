/* Plate glass that cracks where it is hit and comes down in pieces (0.34.0).
   A pane is cut into its shards when the level is built. Whole, the shards sit edge to edge and read as one sheet; the cracks are their own edges, showing from the
   blow outward as p.cr climbs from 0 to 1. Broken, every shard flies its own path in the vertex shader, turns, lands flat and stays on the floor: one draw a pane, nothing to do per frame. */
import { THREE, clamp, TOUCH, optTex } from './core.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; s += a * d - c * b } return Math.abs(s) / 2 };
const mid = P => { let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1] } return [x / P.length, y / P.length] };
/* cut a convex piece in two along the line through m at angle a */
function cut(P, m, a) { const nx = -Math.sin(a), ny = Math.cos(a), A = [], B = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], d = (p[0] - m[0]) * nx + (p[1] - m[1]) * ny, e = (q[0] - m[0]) * nx + (q[1] - m[1]) * ny; (d >= 0 ? A : B).push(p); if (d * e < 0) { const t = d / (d - e), x = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; A.push(x); B.push(x) } } return A.length > 2 && B.length > 2 ? [A, B] : null }
/* long splinters pointing at the blow, small close to it and big out at the frame */
function shatter(w, h, hx, hy, n) { let L = [[[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]];
  for (let guard = 0; L.length < n && guard < n * 6; guard++) { let k = 0, best = -1; L.forEach((P, i) => { const [x, y] = mid(P), s = area(P) / (0.1 + (x - hx) ** 2 + (y - hy) ** 2) * rnd(0.6, 1.4); if (s > best) { best = s; k = i } }); const P = L[k], m = mid(P), out = Math.atan2(m[1] - hy, m[0] - hx), a = Math.random() < 0.68 ? out + rnd(-0.3, 0.3) : out + Math.PI / 2 + rnd(-0.4, 0.4), c = cut(P, [m[0] + rnd(-0.04, 0.04), m[1] + rnd(-0.04, 0.04)], a); if (c) L.splice(k, 1, ...c) } return L }

const VERT = `uniform float uT,uBow,uY;attribute vec2 aC;attribute vec3 aV;attribute vec3 aR;attribute float aD;attribute vec2 aP;varying float vD,vB,vS;varying vec2 vP;varying vec3 vN,vW;
void main(){float t=uT<0.?0.:max(0.,uT-aR.z);float y0=aC.y+uY;float tl=(aV.y+sqrt(aV.y*aV.y+19.6*max(0.,y0-.015)))/9.8;float k=min(t,tl),q=tl>0.?k/tl:1.;
vec3 p=vec3(aC,0.)+aV*k;p.y-=4.9*k*k;p.xz+=aV.xz*.12*(1.-exp(-3.*max(0.,t-tl)));float a=t>0.?q*(1.5708+3.14159*aR.y):0.,b=t>0.?aR.x*q:0.;
vec3 l=vec3(position.x,position.y*cos(a),position.y*sin(a)),n=vec3(0.,-sin(a),cos(a));l=vec3(l.x*cos(b)+l.z*sin(b),l.y,-l.x*sin(b)+l.z*cos(b));n=vec3(n.x*cos(b)+n.z*sin(b),n.y,-n.x*sin(b)+n.z*cos(b));
if(t<=0.)p.z+=uBow*sin(clamp(aP.x+.5,0.,1.)*3.1416)*sin(clamp(aP.y+.5,0.,1.)*3.1416);p.y+=q*fract(aR.z*37.)*.008;vD=aD;vB=t>0.?1.:0.;vS=t>tl&&t>0.?1.:0.;vP=aP;vec4 w=modelMatrix*vec4(p+l,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `uniform float uCr,uT,uBl,uL;uniform vec2 uH,uSz;uniform sampler2D uS;varying float vD,vB,vS;varying vec2 vP;varying vec3 vN,vW;
void main(){vec3 v=normalize(cameraPosition-vW);float f=pow(1.-abs(dot(v,normalize(vN))),3.);float w=max(fwidth(vD)*.75,.0011);
float far=length((vP-uH)*uSz),reach=uCr*uCr*3.4,line=1.-smoothstep(w*.35,w*1.25,vD);float ck=vB>.5?0.:line*smoothstep(reach,reach*.55,far)*step(.02,uCr);float star=(1.-vB)*smoothstep(.16*uCr+.001,0.,far)*.75*step(.02,uCr);
vec3 c=mix(vec3(.05,.075,.085),vec3(.55,.68,.74)*uL,f*.8+.06);float al=.2+f*.5;if(vB>.5){c=mix(vec3(.2,.29,.31)*uL,vec3(.8,.93,.97)*uL,f*.7);al=.34+f*.4;float r=1.-smoothstep(w,w*3.,vD);c=mix(c,vec3(.92,1.,1.)*uL,r*.8);al=mix(al,.92,r*.8);}
float s=texture2D(uS,vP*vec2(1.1,.9)+vec2(.5,.62)).a*smoothstep(.55,.05,abs(vP.y+.05))*uBl;c=mix(c,vec3(.17,.008,.006)*uL,s*.9);al=mix(al,.86,s*.85);
float k=max(ck,star);c=mix(c,vec3(.8,.9,.94)*uL,k);al=max(al,k*.7);gl_FragColor=vec4(c,al*(1.-.35*vS));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
let SMEAR = null; const smear = () => SMEAR ||= optTex('assets/gore/splat.webp').then(t => { if (!t) { const c = document.createElement('canvas'); c.width = c.height = 2; t = new THREE.CanvasTexture(c) } return t });

/* one sheet standing across x at depth z, from height y0 to y1; it breaks toward dir (+1 or -1 along z). light: how bright the room round it is */
export class Pane {
  constructor(x0, x1, y0, y1, z, { dir = 1, n = TOUCH ? 34 : 84, blood = 0, light = 0.8 } = {}) { const w = x1 - x0, h = y1 - y0, hx = rnd(-0.22, 0.22) * w, hy = rnd(-0.06, 0.16) * h; Object.assign(this, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, x0, x1, y0, y1, w, h, dir, whole: true, cr: 0, bow: 0, bv: 0, t: -1 });
    const L = shatter(w, h, hx, hy, n), pos = [], C = [], V = [], R = [], D = [], Q = [];
    for (const P of L) { const m = mid(P), A = area(P), rim = P.some(p => Math.abs(p[0]) > w / 2 - 0.004 || Math.abs(p[1]) > h / 2 - 0.004), stay = rim && A < 0.13 && Math.random() < 0.55, d = Math.hypot(m[0] - hx, m[1] - hy), out = Math.atan2(m[1] - hy, m[0] - hx), sp = rnd(1.3, 4.4) / (0.7 + d * 0.5);
      const v = [Math.cos(out) * rnd(0.2, 1.1), Math.sin(out) * rnd(0.1, 0.8) + rnd(0, 0.9), dir * sp], r = [rnd(-3, 3), (rnd(0, 3) | 0) * (Math.random() < 0.5 ? 1 : -1), stay ? 1e6 : d * 0.045 + rnd(0, 0.05) + (rim ? rnd(0, 0.22) : 0)];
      for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], el = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-3, dd = Math.abs((q[0] - p[0]) * (p[1] - m[1]) - (p[0] - m[0]) * (q[1] - p[1])) / el; for (const [x, y, e] of [[m[0], m[1], dd], [p[0], p[1], 0], [q[0], q[1], 0]]) { pos.push(x - m[0], y - m[1], 0); C.push(m[0], m[1]); V.push(...v); R.push(...r); D.push(e); Q.push(x / w, y / h) } } }
    const g = new THREE.BufferGeometry(), at = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); at('position', pos, 3); at('aC', C, 2); at('aV', V, 3); at('aR', R, 3); at('aD', D, 1); at('aP', Q, 2);
    this.u = { uT: { value: -1 }, uBow: { value: 0 }, uY: { value: this.y }, uCr: { value: 0 }, uBl: { value: blood }, uL: { value: light }, uH: { value: new THREE.Vector2(hx / w, hy / h) }, uSz: { value: new THREE.Vector2(w, h) }, uS: { value: null } };
    const m = this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.position.set(this.x, this.y, z); m.frustumCulled = false; m.renderOrder = 1; m.userData.dyn = true; smear().then(t => { this.u.uS.value = t }) }
  /* somebody pounds on it: the cracks run a little further and the sheet gives */
  bang(k = 0.1) { if (!this.whole) return; this.cr = Math.min(1, this.cr + k); this.bv += this.dir * 0.32 }
  crash() { if (!this.whole) return false; this.whole = false; this.t = 0; return true }
  reset() { this.whole = true; this.cr = this.bow = this.bv = 0; this.t = -1; this.push() }
  push() { const u = this.u; u.uT.value = this.t; u.uCr.value = this.cr; u.uBow.value = this.bow }
  step(dt) { if (this.whole) { const h = Math.min(dt, 0.02); this.bv += (-900 * this.bow - 16 * this.bv) * h; this.bow = clamp(this.bow + this.bv * h, -0.05, 0.05) } else if (this.t < 12) this.t += dt; this.push() }
  /* where a round goes through it: distance along the ray, or 0 */
  hit(o, d, far) { if (!this.whole || Math.abs(d.z) < 1e-5) return 0; const t = (this.z - o.z) / d.z; if (t < 0.2 || t > far) return 0; const x = o.x + d.x * t, y = o.y + d.y * t; return x > this.x0 && x < this.x1 && y > this.y0 && y < this.y1 ? t : 0 }
}
