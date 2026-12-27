/* 0.21.0 the finish on things (Jacob, Dec 23, 2026: "plain? untextured?", "sharpen them up, add shading and metal/glass", "details? fill empty space?").
   - steel(): brushed, streaked, stained metal worked out from where the surface is, so the train, the turnstiles, the kitchen and the ticket booth share one metal and need no textures
   - turnstile(): a station turnstile with its hub, arms, card reader and coin box, in place of a plain block
   - poster(): paper on the walls, from one small sheet drawn once */
import { THREE, TOUCH, PHONE } from './core.js';
import { NOISE, GN, bx } from './world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* local: work from the model's own shape (for a thing that moves). seam: panel joints every so many metres. ribs: [from, to] height of a ribbed band. low: height below which grime gathers */
export function steel(m, { key = 'a', local = false, seam = 0, ribs = null, low = 0.5, base = 0, tint = 1, rough = 0.34, metal = 0.75, keep = false, fine = false } = {}) {
  if (m.defines) m.defines.JSS_RAW = '';  /* it has its own streaks and grime: none from the shared look on top */
  m.metalness = metal; m.roughness = rough; m.metalnessMap = m.roughnessMap = m.normalMap = null; if (!keep) { m.map = null } m.userData.metal = m.userData.wet = true;
  const f = v => v.toFixed(3);
  m.onBeforeCompile = sh => { sh.uniforms.tNoise = { value: NOISE };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vSp,vSn;\nvoid main() {').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n' + (local ? 'vSp=transformed;vSn=objectNormal;' : 'vSp=(modelMatrix*vec4(transformed,1.0)).xyz;vSn=mat3(modelMatrix)*objectNormal;'));
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vSp,vSn;float sRg;' + GN + '\nvoid main() {')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{vec3 an=abs(vSn);vec2 su=an.y>max(an.x,an.z)?vSp.xz:an.x>an.z?vSp.zy:vSp.xy;' +
        'float st='+(fine?'0.35+0.4*gf(vec2(su.x*3.0,su.y*230.0))':'gf(vec2(su.x*0.7,su.y*38.0))')+',bl=gf(su*2.1+7.0),rn=gf(vec2(su.x*9.0,su.y*0.5+3.0));float hy=vSp.y-(' + f(base) + ');' +
        'diffuseColor.rgb*=' + f(tint) + '*(0.72+0.42*st)*(0.82+0.3*bl);' +
        'float dr=smoothstep(0.52,0.78,rn)*0.45+(1.0-smoothstep(0.0,' + f(low) + ',hy))*(0.35+0.5*bl);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.075,0.058,0.042),clamp(dr,0.0,0.8));' +
        (seam ? 'float jx=abs(fract(su.x/' + f(seam) + ')-0.5)*2.0;float jl=smoothstep(' + f(1 - 0.03 / seam) + ',' + f(1 - 0.012 / seam) + ',jx);diffuseColor.rgb*=1.0-0.75*jl;vec2 rv=vec2((1.0-jx)*' + f(seam / 2) + '-0.05,fract(su.y/0.16)*0.16-0.08);diffuseColor.rgb*=1.0-0.45*smoothstep(0.013,0.008,length(rv));' : '') +
        (ribs ? 'if(hy>' + f(ribs[0]) + '&&hy<' + f(ribs[1]) + '&&an.y<0.5){float rb=0.5+0.5*cos(hy*104.0);diffuseColor.rgb*=0.45+0.75*rb;}' : '') +
        'sRg=clamp(dr*0.5+bl*0.25,0.0,0.5);}')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+sRg,0.05,1.0);') };
  m.customProgramCacheKey = () => 'steel_' + key; m.needsUpdate = true; return m }

const col = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g };
const cyl = (r0, r1, h, c, n = 14) => col(new THREE.CylinderGeometry(r0, r1, h, n), c);
let TS = null;
/* one cabinet, 0.3 wide (x), 0.98 long (z), a metre high: rounded ends, a dark top with the card slot, a coin box, a kick plate; the arms reach to -x across the lane */
export function turnstile() { if (TS) return TS; const L = [], g = (() => { const s = new THREE.Shape(), w = 0.49, h = 1.0, r = 0.16; s.moveTo(-w, 0.07); s.lineTo(-w, h - r); s.absarc(-w + r, h - r, r, Math.PI, Math.PI / 2, true); s.lineTo(w - r, h); s.absarc(w - r, h - r, r, Math.PI / 2, 0, true); s.lineTo(w, 0.07); s.closePath();
    const e = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2, curveSegments: 6 }); e.translate(0, 0, -0.125); e.rotateY(Math.PI / 2); e.deleteAttribute('uv'); return e })();
  L.push(col(g, 0xb9bdc0)); const B = (x0, x1, y0, y1, z0, z1, c) => bx(L, x0, x1, y0, y1, z0, z1, c);
  B(-0.16, 0.16, 0, 0.075, -0.46, 0.46, 0x202224); B(-0.1, 0.1, 1.012, 1.03, -0.3, 0.3, 0x1b1d20); B(-0.045, 0.045, 1.03, 1.05, 0.08, 0.27, 0x3a3e42); B(-0.156, -0.15, 0.42, 0.78, -0.42, -0.1, 0x8d9296); B(0.15, 0.156, 0.42, 0.78, 0.1, 0.42, 0x8d9296);
  B(-0.1, 0.1, 0.6, 0.82, 0.505, 0.53, 0x2b2e31); B(-0.02, 0.02, 0.7, 0.76, 0.53, 0.538, 0xc8b060); B(-0.12, 0.12, 0.16, 0.44, 0.507, 0.52, 0x9aa0a4);
  { const h = cyl(0.085, 0.1, 0.09, 0xd2d6d8); h.rotateZ(Math.PI / 2); h.translate(-0.19, 0.84, 0); L.push(h); const c = cyl(0.045, 0.045, 0.05, 0x55595c); c.rotateZ(Math.PI / 2); c.translate(-0.25, 0.84, 0); L.push(c) }
  for (let i = 0; i < 3; i++) { const a = cyl(0.021, 0.021, 0.74, 0xdfe3e5, 10); a.translate(0, 0.4, 0); a.rotateZ(Math.PI / 2); /* a tripod on an axle that leans out and down: one arm lies level across the lane, two hang */ a.applyMatrix4(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(-1, -1, 0).normalize(), i * Math.PI * 2 / 3)); a.translate(-0.24, 0.84, 0); L.push(a) }
  for (const k of L) k.deleteAttribute('uv'); TS = mergeGeometries(L.map(k => k.index ? k.toNonIndexed() : k), false); return TS }

// ---------- paper ----------
let SHEET = null; const PW = PHONE ? 1024 : 2048;
function sheet() { if (SHEET) return SHEET; const c = document.createElement('canvas'); c.width = PW; c.height = PW / 2; const x = c.getContext('2d'), k = PW / 2048; x.scale(k, k); const F = (s, w = 900) => x.font = w + ' ' + s + 'px BSS, "Arial Narrow", Arial, sans-serif', T = (t, X, Y, col, s, w) => { x.fillStyle = col; F(s, w); x.fillText(t, X, Y) }; x.textAlign = 'center'; x.textBaseline = 'middle';
  const cell = (i, bg, f) => { x.save(); x.translate((i % 4) * 512, (i / 4 | 0) * 512); x.beginPath(); x.rect(0, 0, 512, 512); x.clip(); x.fillStyle = bg; x.fillRect(0, 0, 512, 512); f(); for (let n = 0; n < 60; n++) { x.fillStyle = `rgba(${n % 3 ? '40,30,18' : '230,220,200'},${0.02 + Math.random() * 0.06})`; x.beginPath(); x.ellipse(Math.random() * 512, Math.random() * 512, 10 + Math.random() * 90, 6 + Math.random() * 40, Math.random() * 3, 0, 6.3); x.fill() } x.restore() };
  cell(0, '#d8d4c6', () => { x.lineWidth = 12; x.lineCap = x.lineJoin = 'round'; const P = [['#b8322a', [[40, 120], [200, 120], [280, 210], [280, 400], [420, 470]]], ['#2a5a98', [[60, 420], [180, 320], [360, 320], [470, 220]]], ['#3a7a48', [[120, 480], [120, 240], [230, 130], [470, 130]]], ['#c08a28', [[40, 220], [330, 220], [470, 340]]]]; for (const [cc, p] of P) { x.strokeStyle = cc; x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); for (const [a, b] of p) { x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); x.lineWidth = 4; x.strokeStyle = '#222'; x.stroke(); x.lineWidth = 12; x.strokeStyle = cc } } x.fillStyle = '#1c2024'; x.fillRect(0, 0, 512, 62); T('Transit Map', 256, 33, '#f0ede4', 40) });
  cell(1, '#e4dcc0', () => { x.fillStyle = '#a82018'; x.fillRect(0, 0, 512, 120); T('Service Notice', 256, 62, '#fff4e0', 56); T('No Trains', 256, 210, '#1a1a1a', 76); T('After 11 PM', 256, 290, '#1a1a1a', 60); T('Use Hollis & 9th For', 256, 390, '#333', 34, 700); T('Emergency Buses', 256, 436, '#333', 34, 700) });
  cell(2, '#17324a', () => { x.fillStyle = '#d8a43a'; x.beginPath(); x.arc(256, 210, 120, 0, 7); x.fill(); x.fillStyle = '#2a1a10'; x.beginPath(); x.ellipse(256, 220, 78, 58, 0, 0, 7); x.fill(); x.lineWidth = 16; x.strokeStyle = '#2a1a10'; x.beginPath(); x.arc(340, 214, 30, -1.4, 1.4); x.stroke(); T('Open All Night', 256, 388, '#f2e2bc', 58); T("Rosie's Coffee, Two Blocks Up", 256, 450, '#c8d4dc', 28, 700) });
  cell(3, '#d6d2c4', () => { T('Missing', 256, 64, '#a01c14', 84); x.fillStyle = '#4a4640'; x.fillRect(136, 120, 240, 250); x.fillStyle = '#8a8274'; x.beginPath(); x.ellipse(256, 218, 52, 66, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(256, 372, 100, 82, 0, Math.PI, 0); x.fill(); T('Last Seen On Hollis St', 256, 412, '#222', 32, 700); T('Please Call', 256, 458, '#222', 32, 700) });
  cell(4, '#c8a41c', () => { x.fillStyle = '#16140e'; x.fillRect(22, 22, 468, 468); T('Quarantine', 256, 110, '#e8c42c', 76); T('Stay Inside', 256, 220, '#f2ead0', 62); T('Lock All Doors', 256, 296, '#f2ead0', 52); T('Do Not Approach The Sick', 256, 390, '#e8c42c', 32, 700); T('City Health Department', 256, 446, '#b8b09a', 26, 700) });
  cell(5, '#1b1614', () => { x.strokeStyle = '#8a6a3a'; x.lineWidth = 8; x.strokeRect(16, 16, 480, 480); T("Rosie's Specials", 256, 66, '#f2c25a', 52); x.textAlign = 'left'; [['Two Eggs Any Style', '4.50'], ['Meatloaf Plate', '9.75'], ['Cheeseburger', '7.25'], ['Chicken Fried Steak', '10.50'], ['Cherry Pie', '3.75'], ['Bottomless Coffee', '1.95']].forEach(([a, b], i) => { x.textAlign = 'left'; T(a, 44, 144 + i * 58, '#efe6d2', 34, 700); x.textAlign = 'right'; T(b, 468, 144 + i * 58, '#efe6d2', 34, 700) }); x.textAlign = 'center' });
  cell(6, '#7a1c18', () => { x.fillStyle = '#f0e2c0'; x.beginPath(); x.moveTo(120, 330); x.lineTo(392, 330); x.lineTo(352, 200); x.quadraticCurveTo(256, 130, 160, 200); x.fill(); x.fillStyle = '#b8402a'; x.beginPath(); x.ellipse(256, 196, 108, 34, 0, 0, 7); x.fill(); T('Homemade Pie', 256, 90, '#f6dfa8', 60); T('Since 1956', 256, 410, '#f6dfa8', 46) });
  cell(7, '#cfd4d2', () => { x.fillStyle = '#1e5a44'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#e8ece8'; x.fillRect(30, 120, 452, 272); T('Exit To Street', 256, 64, '#e8ece8', 54); T('Hollis St', 256, 214, '#1e2a26', 92); T('& 9th Avenue', 256, 310, '#1e2a26', 60); T('Stand Clear Of The Doors', 256, 448, '#e8ece8', 32, 700) });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = TOUCH ? 2 : 8; SHEET = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, metalness: 0 }); SHEET.name = 'posters'; return SHEET }
/* poster i on a wall: centre x, y, z, facing ry, w by h metres, in a thin frame when framed */
export function poster(root, i, x, y, z, ry, w = 0.7, h = 0.95, framed = null, tilt = 0) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, ((i % 4) + 0.01 + u.getX(k) * 0.98) / 4, 1 - ((i / 4 | 0) + 1 - (0.01 + u.getY(k) * 0.98)) / 2);
  const m = new THREE.Mesh(g, sheet()); m.position.set(x + Math.sin(ry) * 0.022, y, z + Math.cos(ry) * 0.022); m.rotation.set(0, ry, tilt, 'YXZ'); m.receiveShadow = true; root.add(m);
  if (framed) { const L = []; for (const [a, b, c, d] of [[-w / 2 - 0.045, w / 2 + 0.045, h / 2, h / 2 + 0.045], [-w / 2 - 0.045, w / 2 + 0.045, -h / 2 - 0.045, -h / 2], [-w / 2 - 0.045, -w / 2, -h / 2, h / 2], [w / 2, w / 2 + 0.045, -h / 2, h / 2]]) bx(L, a, b, c, d, -0.022, 0.03, 0xffffff); const f = new THREE.Mesh(mergeGeometries(L.map(k => k.index ? k.toNonIndexed() : k), false), framed); f.geometry.deleteAttribute('color'); f.position.copy(m.position); f.rotation.copy(m.rotation); root.add(f) } return m }
/* 0.34.0 dressing the indoor stages share. DRESS: the files; dresser(put): the ways of laying them down */
export const DRESS = PHONE ? {} : { /* a phone's graphics memory is already full: put() leaves out what was not loaded */ pipe: 'detail/pipe', covered: 'detail/covered', alarm: 'detail/alarm', mirror: 'detail/mirror', armchair: 'detail/armchair', tyre: 'street/old_tyre', wcrate: 'street/wooden_crate_01', can: 'ph/metal_jerrycan', aircon: 'ph/exterior_aircon_unit',
  ...Object.fromEntries(['exitsign', 'paper1', 'paper2', 'paper3', 'bag1', 'bag2', 'plant', 'wet', 'bin'].map(k => [k, 'hospital/' + k])) };
const fr = n => { const h = Math.sin(n) * 43758.5; return h - Math.floor(h) };
export const dresser = put => ({
  /* sheets blown about on a floor */
  papers: (x0, x1, z0, z1, n, y = 0.004) => { for (let i = 0; i < n; i++) put(['paper1', 'paper2', 'paper1', 'paper3'][i & 3], x0 + (x1 - x0) * fr(i * 91.7 + x0), z0 + (z1 - z0) * fr(i * 37.3 + z0), i * 2.4, { len: (i & 3) === 3 ? 0.08 : 0.3, y: y + i * 0.0004, box: false }) },
  /* pipework: from a to b along x or z, d metres thick */
  pipes: (axis, c, a, b, y, d = 0.14) => { const n = Math.max(1, Math.round((b - a) / 3)), L = (b - a) / n, s = d / (0.21 * L / 1.95); for (let i = 0; i < n; i++) if (axis === 'x') put('pipe', a + (i + 1) * L, c, 0, { h: L, y, rz: Math.PI / 2, sx: s, sz: s, box: false }); else put('pipe', c, a + i * L, Math.PI / 2, { h: L, y, rz: Math.PI / 2, sx: s, sz: s, box: false }) },
  /* a pipe up a wall */ riser: (x, z, y0, y1, d = 0.14) => { const L = y1 - y0, s = d / (0.21 * L / 1.95); put('pipe', x, z, 0, { h: L, y: y0, sx: s, sz: s, box: false }) },
  /* the lit EXIT box over a door; face: 'x' it is read looking along x, 'z' along z */ exit: (x, z, y, face = 'z') => put('exitsign', x, z, face === 'z' ? Math.PI / 2 : 0, { len: 0.5, y, box: false }) });
