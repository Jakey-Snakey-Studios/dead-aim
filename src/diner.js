// Level 2: Rosie's Diner And The Back Alley (0.6.0).
// Built into its own root group with its own world state (collision boxes, lamps, fires), shown only while it plays.
// Layout (x east, z south, the rail runs north): the street (z 22-36), the dining room (x -10..10, z 10..22), the kitchen (z 2..10),
// then the back alley (z -3..2) running west to a tall board fence at x -31. Yards behind fences open off the alley's north side.
import { THREE, S, PBR, opt, HOLD, glowTex, rnd } from './core.js';
import { W, addBox, levelBuild, regLevel, bake, boxUV, grime, lintel } from './world.js';
import { shapeOf } from './shape.js';
import { breakFence } from './fence.js';
import { steel, poster } from './detail.js';
import { unifyWorld } from './cast.js'; import { mark } from './story.js';

const H = 3.4, WT = 0.3;  /* ceiling height and wall thickness */
const V3 = THREE.Vector3;

/* every prop is a real model: Sketchfab (CC BY, see CREDITS.md) and Poly Haven (CC0), Draco and 512 px WebP */
const FILES = { counter: 'diner/counter', booth: 'diner/booth', table: 'diner/table', stool: 'diner/stool', jukebox: 'diner/jukebox', door: 'diner/door',
  fridge: 'diner/fridge', stove: 'diner/stove', fryer: 'diner/fryer', cabinets: 'diner/cabinets', fence: 'diner/fence', crate: 'diner/crate', pcrate: 'diner/pcrate',
  seclight: 'diner/seclight', fireescape: 'diner/fireescape', shutter: 'diner/shutter', pendant: 'diner/pendant', tube: 'diner/tube', rack: 'diner/rack',
  dumpster: 'ph/dumpster', trashbag: 'ph/trashbag', box: 'ph/cardboard_box_01', aircon: 'ph/exterior_aircon_unit', rshut: 'ph/rollershutter_window_01',
  streetlight: 'kit/streetlight', stoveb: 'lo/env_barrel_stove', trash: 'lo/env_metal_trash_can', ext: 'hospital/extinguisher_us', bottles: 'diner/bottles', crock: 'diner/crock' };

let ROOT = null;
const M = {};

/* a model, centred on x/z with its base on the ground, wrapped so it can be scaled and turned */
function norm(k) { const g = M[k]; if (!g) return null; const o = g.scene.clone(true); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new V3());
  o.position.sub(new V3(c.x, b.min.y, c.z)); const w = new THREE.Group(); w.add(o); w.userData.size = b.getSize(new V3()); return w }
/* place a prop. o.len: longest side in metres; o.h: height in metres; o.sx/sy/sz stretch; box: collision (false, or a height) */
function put(k, x, z, ry = 0, o = {}) { const w = norm(k); if (!w) return null; const s = w.userData.size;
  let k0 = 1; if (o.len) k0 = o.len / Math.max(s.x, s.z); else if (o.h) k0 = o.h / s.y; w.scale.setScalar(k0 * (o.s || 1));
  if (o.sx) w.scale.x *= o.sx; if (o.sy) w.scale.y *= o.sy; if (o.sz) w.scale.z *= o.sz;
  w.position.set(x, o.y || 0, z); w.rotation.y = ry; w.traverse(m => { if (m.isMesh) { m.castShadow = !!o.cast; m.receiveShadow = true } }); ROOT.add(w);
  if (o.box !== false) { w.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(w), pad = o.pad ?? 0.02;
    w.box = addBox((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, (b.max.x - b.min.x) / 2 + pad, (b.max.z - b.min.z) / 2 + pad, 0, typeof o.box === 'number' ? o.box : b.max.y - b.min.y, null, !!o.climb); shapeOf(w, w.box, M[k].scene) }
  return w }

/* a slab of wall (or floor, ceiling) from x0..x1, y0..y1, z0..z1 with world-space UVs */
function slab(x0, x1, y0, y1, z0, z1, mat, k = 0.5, cast = true) { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); boxUV(g, k);
  const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; ROOT.add(m); return m }
/* a wall along x (axis 'x', at z = c) or along z (axis 'z', at x = c), from a to b, with holes [u0, u1, y0, y1, kind].
   Two skins: matA faces -z / -x, matB faces +z / +x. A window's sill is climbable (zombies come in over it); a door is open */
function wall(axis, c, a, b, holes, matA, matB, kA = 0.5, kB = 0.5, h = H) {
  const seg = (u0, u1, y0, y1) => { if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return;
    for (const [side, mat, k] of [[-1, matA, kA], [1, matB, kB]]) { const t0 = side < 0 ? c - WT / 2 : c, t1 = side < 0 ? c : c + WT / 2;
      if (axis === 'x') slab(u0, u1, y0, y1, t0, t1, mat, k); else slab(t0, t1, y0, y1, u0, u1, mat, k) } };
  const box = (u0, u1, hh, climb) => { if (u1 - u0 < 0.01) return; const m = (u0 + u1) / 2, hl = (u1 - u0) / 2;
    if (axis === 'x') addBox(m, c, hl, WT / 2 + 0.05, 0, hh, null, climb).thru = climb; else addBox(c, m, WT / 2 + 0.05, hl, 0, hh, null, climb).thru = climb };  /* 0.22.0 thru: they crawl in through it */
  let u = a; for (const [u0, u1, y0, y1, kind] of holes.slice().sort((p, q) => p[0] - q[0])) {
    seg(u, u0, 0, h); box(u, u0, h, false);
    seg(u0, u1, 0, y0); seg(u0, u1, y1, h);
    lintel('diner', axis === 'x' ? 'z' : 'x', c, u0, u1, y1, h);  /* 0.21.0 the wall over an opening stops a round */
    if (kind === 'window') box(u0, u1, y0, true); else if (kind === 'hatch') box(u0, u1, y0, true);
    u = u1 }
  seg(u, b, 0, h); box(u, b, h, false) }
function floor(x0, x1, z0, z1, mat, y = 0.005) { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; ROOT.add(m); return m }
/* a solid block of building (brick outside, no inside) that also stops zombies and bullets */
function block(x0, x1, z0, z1, h, mat) { slab(x0, x1, 0, h, z0, z1, mat, 0.5); addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, h) }
/* a run of board fence along x (at z) or z (at x): zombies climb it, it hides them. 0.19.0 thin: a round punches through the boards */
function fence(axis, c, a, b, h = 2.1) { const L = b - a, n = Math.max(1, Math.round(L / 2.4)), step = L / n, P = [];
  for (let i = 0; i < n; i++) { const m = a + step * (i + 0.5); P.push(put('fence', m, c, Math.PI / 2, { len: step + 0.08, sy: h / 1.226 * (2.5 / (step + 0.08)), box: false, cast: true })) }
  const bx = addBox((a + b) / 2, c, L / 2, 0.12, 0, h, null, true); bx.thin = true; breakFence(ROOT, P.filter(Boolean), bx, h) }

/* a lamp's glass (materials whose name matches re) glows */
function glowy(w, re, col, k) { if (!w) return; w.traverse(m => { if (!m.isMesh) return; for (const mt of [].concat(m.material)) if (re.test(mt.name)) { mt.emissive = new THREE.Color(col); mt.emissiveIntensity = k; m.userData.dyn = false } }) }

export async function buildDiner() {
  if (ROOT) return ROOT;
  await Promise.all(Object.entries(FILES).map(([k, f]) => opt('assets/' + f + '.glb').then(g => { M[k] = g })));
  if (HOLD.wait) await HOLD.wait();
  const { out, st } = levelBuild(() => {
    ROOT = new THREE.Group(); ROOT.name = 'level-diner';
    W.lampHeads = []; W.fires = []; W.climb = [];
    const lamp = (x, y, z) => W.lampHeads.push(x, y, z);

    // ---------- materials ----------
    const brick = PBR('Bricks105', [1, 1], { rough: 0.9, col: 0x9a8e84 }); grime(brick, { key: 'd_brick', dirt: 0.5 });
    const brickD = PBR('Bricks105', [1, 1], { rough: 0.95, col: 0x6e665e }); grime(brickD, { key: 'd_brickd', dirt: 0.6 });
    const plaster = PBR('DinerWall', [1, 1], { col: 0xc4b08c, rough: 0.9 });                 /* the dining room: warm cream, nicotine-yellowed (Poly Haven concrete_wall_001) */
    const plasterR = PBR('DinerWall', [1, 1], { col: 0x8c2a20, rough: 0.85 });                /* Rosie's red wall behind the counter */
    const ceil = PBR('DinerWall', [1, 1], { col: 0x8a8478, rough: 1 });
    const ktile = PBR('KitchenTile', [1, 1], { col: 0xa8a49a, rough: 0.55 });
    const dfloor = PBR('DinerFloor', [1, 1], { col: 0xb0aaa0, rough: 0.5 }); grime(dfloor, { key: 'd_floor', dirt: 0.35, wet: true });
    const kfloor = PBR('KitchenFloor', [1, 1], { col: 0x9a8a80, rough: 0.6 }); grime(kfloor, { key: 'd_kfloor', dirt: 0.55, wet: true });
    const asphalt = PBR('Asphalt031', [1, 1], { rough: 0.6, col: 0x6c7078 }); grime(asphalt, { key: 'd_road', wet: true, ws: true, dirt: 0.3 });
    const concrete = PBR('Concrete046', [1, 1], { rough: 0.8, col: 0x666159 }); grime(concrete, { key: 'd_walk', dirt: 0.6, ws: true, joints: 1.5, wet: true });
    const lot = PBR('Concrete046', [1, 1], { rough: 0.85, col: 0x4e4a44 }); grime(lot, { key: 'd_lot', dirt: 0.7, ws: true, wet: true });

    /* 0.21.0 the kitchen's fridge and stoves had no surface at all; the chrome trim is the same metal */
    for (const k of ['fridge', 'stove']) if (M[k]) M[k].scene.traverse(m => { if (m.isMesh) for (const q of [].concat(m.material)) if (q.isMeshStandardMaterial && !q.transparent) steel(q, { key: 'kit' + k, tint: 0.6, rough: 0.36, metal: 0.65, low: 0.6, keep: true, fine: true }) });
    if (M.cabinets) M.cabinets.scene.traverse(m => { if (m.isMesh) for (const q of [].concat(m.material)) if (q.isMeshStandardMaterial) { q.color.setHex(0x8f979b); steel(q, { key: 'kitcab', tint: 0.5, rough: 0.36, metal: 0.72, low: 0.55, fine: true }) } });  /* a diner kitchen works on steel; the brown wood read as mud */
    const chrome = steel(new THREE.MeshStandardMaterial({ color: 0xaeb4b8 }), { key: 'chrome', low: 0.05, rough: 0.24 }), hoodM = steel(new THREE.MeshStandardMaterial({ color: 0x8f979b }), { key: 'hood', low: 0.05, tint: 0.5, rough: 0.34, metal: 0.72, fine: true }), dark = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.6 }), woodF = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.5 });
    // ---------- ground ----------
    floor(-10, 10, 10, 22, dfloor).material.map.repeat.set(20 / 3, 12 / 3);
    floor(-10, 10, 2, 10, kfloor).material.map.repeat.set(20 / 2.26, 8 / 2.26);
    floor(-40, 40, 26, 40, asphalt, 0.003); floor(-40, 40, 22, 26, concrete, 0.006);
    floor(-40, -10, -16, 22, lot, 0.002); floor(10, 40, -16, 22, lot, 0.002); floor(-10, 10, -16, 2, lot, 0.002);
    slab(-10.15, 10.15, H, H + 0.25, 1.85, 22.15, ceil, 0.5, true);  /* the roof over diner and kitchen: keeps the moon out */

    // ---------- the diner's walls ----------
    // front (z 22): two booth windows west of the door, one east; the door at x 2..4 (the rail comes in at x 3)
    wall('x', 22, -10, 10, [[-9.2, -4.4, 0.85, 2.55, 'window'], [-3.8, 1.4, 0.85, 2.55, 'window'], [2, 4, 0, 2.5, 'door'], [5, 9.2, 0.85, 2.55, 'window']], plaster, brick, 0.67, 0.5);
    // west (x -10): dining windows, the kitchen's storeroom door
    wall('z', -10, 2, 22, [[4.9, 6.7, 0, 2.3, 'door'], [12.6, 20.6, 0.85, 2.55, 'window']], brick, plaster, 0.5, 0.67);
    // east (x 10): one dining window
    wall('z', 10, 2, 22, [[14.5, 19.5, 0.85, 2.55, 'window']], plaster, brick, 0.67, 0.5);
    // the kitchen wall (z 10): the serving hatch and the swing door (rail at x 6)
    wall('x', 10, -10, 10, [[-6, -1.5, 1.15, 2.05, 'hatch'], [5.15, 6.85, 0, 2.3, 'door']], ktile, plasterR, 0.79, 0.67);
    // the back wall (z 2): the back door to the alley
    wall('x', 2, -10, 10, [[5.15, 6.85, 0, 2.3, 'door']], brick, ktile, 0.5, 0.79);

    /* 0.21.0 (Jacob: "better assets/textures? shading? details?"): the room is dressed. Skirting, a chrome rail at table height, window frames, pictures, the menu over the hatch */
    for (const [ax, c, a, b, sd] of [['x', 21.83, -10, 1.9, -1], ['x', 21.83, 4.1, 10, -1], ['z', -9.83, 10.2, 21.8, 1], ['z', 9.83, 10.2, 21.8, -1], ['x', 10.17, -9.8, 5.05, 1], ['x', 10.17, 6.95, 9.8, 1]]) { const t = (y0, y1, d, mt) => ax === 'x' ? slab(a, b, y0, y1, Math.min(c, c + sd * d), Math.max(c, c + sd * d), mt, 0.5, false) : slab(Math.min(c, c + sd * d), Math.max(c, c + sd * d), y0, y1, a, b, mt, 0.5, false); t(0, 0.14, 0.025, dark); if (!(ax === 'x' && c < 11 && a < 0)) t(0.76, 0.82, 0.03, chrome) }
    /* frames in the big windows: posts, a cross rail and a sill, with a few teeth of glass left */
    const glassM = new THREE.MeshStandardMaterial({ color: 0x0c1216, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }), teeth = [];
    const win = (ax, c, a, b) => { const n = Math.max(2, Math.round((b - a) / 1.6)), P = (u0, u1, y0, y1, d = 0.05) => ax === 'x' ? slab(u0, u1, y0, y1, c - d, c + d, dark, 0.5, false) : slab(c - d, c + d, y0, y1, u0, u1, dark, 0.5, false); P(a, b, 0.85, 0.9, 0.2); P(a, b, 2.49, 2.55); for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; if (i === 0 || i === n) P(u - 0.035, u + 0.035, 0.9, 2.5); else P(u - 0.02, u + 0.02, 2.05, 2.5) } P(a, b, 2.03, 2.07, 0.03);
      for (let u = a + 0.05; u < b - 0.1;) { const w = rnd(0.12, 0.4), top = Math.random() < 0.55, h = rnd(0.1, 0.42), y = top ? 2.05 : 0.9, s = top ? -1 : 1; const v = ax === 'x' ? (p, q) => [p, q, c] : (p, q) => [c, q, p]; teeth.push(...v(u, y), ...v(u + w, y), ...v(u + w * rnd(0.2, 0.8), y + s * h)); u += w + rnd(0, 0.35) } };
    win('x', 22, -9.2, -4.4); win('x', 22, -3.8, 1.4); win('x', 22, 5, 9.2); win('z', -10, 12.6, 20.6); win('z', 10, 14.5, 19.5);
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(teeth, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(teeth.length / 3 * 2), 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, glassM); m.renderOrder = 2; ROOT.add(m) }
    poster(ROOT, 5, -3.75, 2.62, 10.16, 0, 1.5, 1.0, chrome); poster(ROOT, 2, 1.0, 1.75, 10.16, 0, 0.8, 1.05, woodF); poster(ROOT, 6, 3.1, 1.8, 10.16, 0, 0.75, 1.0, woodF, 0.05); poster(ROOT, 2, 9.84, 1.75, 11.2, -Math.PI / 2, 0.7, 0.9, woodF); poster(ROOT, 4, 9.84, 1.7, 20.7, -Math.PI / 2, 0.6, 0.78); poster(ROOT, 6, -9.84, 1.8, 11.4, Math.PI / 2, 0.8, 1.05, woodF, -0.04); poster(ROOT, 3, 4.55, 1.6, 21.84, Math.PI, 0.45, 0.6);
    /* bottles and glasses on two shelves behind the counter */
    for (const y of [1.5, 1.95]) slab(-9.2, -6.3, y - 0.03, y, 10.16, 10.42, chrome, 0.5, false);
    { const gl = [0x3a2410, 0x1c3a24, 0x40341c, 0x5a1c14].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.12, metalness: 0.1 })); for (const y of [1.5, 1.95]) for (let x = -9.05; x < -6.4; x += rnd(0.12, 0.24)) { if (Math.random() < 0.2) continue; const h = rnd(0.2, 0.32), b = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.04, 0], [0.042, h * 0.62], [0.016, h * 0.8], [0.016, h], [0, h]].map(p => new THREE.Vector2(...p)), 8), gl[Math.random() * 4 | 0]); b.position.set(x, y, 10.28 + rnd(-0.04, 0.04)); ROOT.add(b) } }
    // ---------- the dining room ----------
    // the counter: four pieces in a line, stools in front, Rosie's red wall behind
    for (let i = 0; i < 4; i++) put('counter', -8 + i * 2 + 1, 12.6, 0, { len: 2, box: false, cast: true });
    addBox(-4, 12.6, 4.05, 0.5, 0, 1.15);
    for (let i = 0; i < 7; i++) put('stool', -7.4 + i * 1.05, 13.75, rnd(0, 6), { h: 0.78, box: false }); addBox(-4.25, 13.75, 3.4, 0.22, 0, 0.78).soft = true;  /* 0.20.0 the row of stools is solid */
    // booths: two under the front windows, two under the west windows (bench, table, bench)
    const booth = (x, z, along) => { const r = along === 'z' ? 0 : Math.PI / 2, o = 0.95;
      put('table', x, z, r, { len: 1.2, box: 0.78 });
      for (const sgn of [-1, 1]) put('booth', along === 'z' ? x + sgn * o : x, along === 'z' ? z : z + sgn * o, sgn < 0 ? r : r + Math.PI, { len: 1.5, box: 1 }) };
    booth(-6.05, 20.2, 'z'); booth(-1.2, 20.2, 'z'); booth(-8.2, 15.2, 'x'); booth(-8.2, 18.4, 'x');
    put('table', 7, 19.8, 0.3, { len: 1.2, box: 0.78 }); put('booth', 7, 21, Math.PI / 2 + Math.PI, { len: 1.5, box: 1 });
    put('jukebox', 9.35, 12.4, -Math.PI / 2, { h: 1.6, box: 1.6, cast: true });
    put('door', 4.05, 21.1, Math.PI / 2, { h: 2.25, box: false });   /* the front door, kicked open against the wall */
    // the mess: toppled boxes and trash from the night it started
    for (const [x, z] of [[8.4, 14.1], [-3.2, 17.6], [4.6, 11.4]]) { put('trashbag', x, z, rnd(0, 6), { len: 0.7, box: false }); addBox(x, z, 0.24, 0.24, 0, 0.5) }
    for (const [x, z] of [[8.9, 10.9], [8.2, 11.1]]) put('box', x, z, rnd(0, 6), { len: 0.55, box: false });
    /* hanging globe lamps (Poly Haven modern_ceiling_lamp_01): the glass glows, the baked lamp map does the lighting */
    for (const [x, z] of [[-5, 13], [-1, 13], [3.5, 13], [-6.5, 18.5], [6.5, 17.5], [0.5, 18.5]]) { glowy(put('pendant', x, z, 0, { h: 0.85, y: H - 0.85, box: false }), /glass/i, 0xffd8a0, 1.6); lamp(x, 2.75, z) }

    // ---------- the kitchen ----------
    /* the hood over the range, a steel shelf along the back wall and a rail of hanging pans */
    slab(-8.1, -3.2, 2.15, 2.7, 2.15, 3.25, hoodM, 0.5, true); slab(-8.2, -3.1, 2.05, 2.15, 2.12, 3.35, hoodM, 0.5, true); slab(-6.2, -5.2, 2.7, H, 2.2, 2.8, hoodM, 0.5, false);
    /* 0.26.0 a steel splashback behind the range, and the kitchen left mid-shift: stock, crates and bottles on the steel, an extinguisher by the door */
    slab(-8.6, -2.9, 0.9, 2.05, 2.15, 2.17, hoodM, 0.5, false);
    { const top = (k, x, y, z, ry, o) => put(k, x, z, ry, { ...o, y, box: false, cast: true }); top('crock', -2.5, 0.93, 6.6, 0.4, { len: 0.42 }); top('pcrate', -3.6, 0.93, 6.6, 0.15, { len: 0.5 }); top('bottles', -3.05, 0.93, 6.75, 0.3, { h: 0.31 }); top('box', 0.7, 0.93, 6.6, -0.3, { len: 0.5 }); top('crock', -0.3, 0.93, 6.55, 1.2, { len: 0.36 }); top('bottles', 0.1, 0.93, 6.7, 2.8, { h: 0.3 }); top('crock', 1.2, 0.93, 2.75, 0, { len: 0.44 }); top('bottles', 2.0, 0.93, 2.7, 0.1, { h: 0.31 }); top('bottles', -0.9, 1.59, 2.32, 0, { h: 0.3 }); top('crock', 0.2, 1.59, 2.32, 0.5, { len: 0.3 }); top('box', 1.1, 1.59, 2.32, 0.1, { len: 0.36 });
      top('ext', 4.75, 0.9, 2.32, 0, { h: 0.6 }); top('box', -8.6, 0, 6.1, 0.5, { len: 0.6 }); top('box', -8.75, 0.42, 6.15, 0.2, { len: 0.45 }); top('trashbag', 2.6, 0, 9.1, 1, { len: 0.75 }) } slab(-1.9, 3, 1.55, 1.59, 2.15, 2.5, chrome, 0.5, false); poster(ROOT, 1, 4.3, 1.7, 2.16, 0, 0.55, 0.7);
    put('stove', -7.2, 2.95, 0, { len: 1.45, box: true, cast: true }); put('stove', -5.6, 2.95, 0, { len: 1.45, box: true, cast: true });
    put('fryer', -4.1, 2.75, 0, { h: 1.15, box: true }); put('fryer', -3.6, 2.75, 0, { h: 1.15, box: true });
    put('fridge', -9.3, 3.4, Math.PI / 2, { h: 2.0, box: true, cast: true }); put('fridge', -9.3, 8.6, Math.PI / 2, { h: 2.0, box: true, cast: true });
    put('cabinets', -3, 6.6, 0, { len: 2.4, box: true }); put('cabinets', 0.2, 6.6, Math.PI, { len: 2.4, box: true });
    put('cabinets', 1.5, 3.45, 0, { len: 2.4, box: true });
    for (const [x, z] of [[8.8, 4.6], [9.2, 5.4], [8.8, 8.9]]) put('pcrate', x, z, rnd(0, 6), { len: 0.6, box: 0.6 });
    put('trash', 3.6, 8.8, 0, { h: 0.9, box: true });
    W.fires.push({ x: -6.4, z: 3.0, y: 1.0, t: 0, acc: 0, s: 0.35 });   /* a grease fire still going on the griddle */
    /* caged fluorescent tubes on chains (Poly Haven caged_hanging_light) and steel racks by the back door (Poly Haven worn_metal_rack) */
    for (const x of [-4.5, 3.5]) { glowy(put('tube', x, 6, 0, { len: 1.2, y: H - 0.75, box: false }), /./, 0xdfe8e0, 1.2); lamp(x, 2.75, 6) }
    put('rack', 3.4, 2.5, 0, { h: 1.9, box: true, cast: true }); put('rack', 8.9, 2.5, 0, { h: 1.9, box: true, cast: true });

    // ---------- the street out front (the opening, and what the windows look out on) ----------
    block(-40, 40, 37, 40, 10, brickD);
    for (const x of [-26, -14, 14, 26]) put('rshut', x, 36.85, Math.PI, { len: 2.6, y: 0.2, box: false });
    for (const x of [-6, 12]) { put('streetlight', x, 25.4, Math.PI, { h: 5.6, box: 0.9 }); lamp(x, 5.5, 25) }
    put('trash', -1.2, 23.5, 0, { h: 0.9, box: true }); put('trash', 7.5, 23.4, 0, { h: 0.9, box: true });

    // ---------- the side lots (where the window crowds come from) ----------
    block(-40, -24, 2, 37, 9, brickD); block(24, 40, -16, 37, 9, brickD); slab(-40, 40, 0, 9, 40, 40.4, brickD, 0.5, false);  /* 0.32.2 the far side of the street: from the alley's gap it was open sky down to the ground */
    put('dumpster', -18, 3.4, 0, { len: 1.9, box: true }); put('dumpster', 18.5, 4, Math.PI, { len: 1.9, box: true });
    for (const [x, z] of [[-14, 7], [-21, 15], [15, 11], [20, 18], [-16.5, 3.6], [17.2, 3.1]]) { put('trashbag', x, z, rnd(0, 6), { len: 0.7, box: false }); addBox(x, z, 0.24, 0.24, 0, 0.5) }
    put('aircon', -10.6, 8.5, -Math.PI / 2, { len: 1, y: 2.4, box: false }); put('aircon', 10.6, 6.5, Math.PI / 2, { len: 1, y: 2.4, box: false });
    lamp(-17, 4.6, 12); lamp(17, 4.6, 12);
    /* 0.26.0 lights on the far walls across from the dining windows: whoever stands outside is a shape against them (they were lost in the black) */
    for (const [x, z] of [[-23.6, 14.4], [-23.6, 19.4], [23.6, 14.8], [23.6, 19.2]]) { put('seclight', x, z, x < 0 ? Math.PI / 2 : -Math.PI / 2, { len: 0.4, y: 2.7, box: false }); lamp(x < 0 ? x + 0.5 : x - 0.5, 2.7, z); lamp(x < 0 ? x + 4 : x - 4, 3.2, z) }

    // ---------- the back alley ----------
    // north side, west to east: building, Yard A (fence), building, Yard B (fence and a dumpster in the gap), building
    block(-35, -14, -16, -3, 9, brick);  /* the alley's far end turns north, out of sight */ block(-4, 2, -16, -3, 9, brick); block(12, 24, -16, -3, 9, brick);
    /* 0.21.0 (Jacob: "can we push the fence back more?"): the fences stood 2.5 m from your face. They are now 8.7 m off across the yard, and you see all of whoever comes over */
    const FZ = -9.2; for (const [x0, x1] of [[-14, -4], [2, 12]]) { slab(x0, x1, 0, 4.6, -16.3, -16, brickD); addBox((x0 + x1) / 2, -16.15, (x1 - x0) / 2, 0.15, 0, 4.6) }
    /* 0.26.0 three runs: they break the middle one down and come through the hole (it was the same fence as The Back Door's), lit from behind by a barrel fire */
    fence('x', FZ, -14, -11.4); fence('x', FZ, -11.4, -6.6); fence('x', FZ, -6.6, -4); put('trash', -10.9, -14.2, 0, { h: 0.9, box: true }); W.fires.push({ x: -10.9, z: -14.2, y: 0.9, t: 0, acc: 0, s: 0.5 }); lamp(-10.9, 1.15, -14.2);
    fence('x', FZ, 2, 8.6); put('dumpster', 10.3, FZ, 0, { len: 2, box: 1.3, climb: true });
    for (const [x, z, r] of [[-13.2, -5.2, 0.2], [2.8, -6.6, -0.2]]) put('crate', x, z, r, { len: 0.8, box: true }); for (const [x, z] of [[-4.8, -7.6], [11.3, -4.6], [2.7, -4.4]]) { put('trashbag', x, z, rnd(0, 6), { len: 0.8, box: false }); addBox(x, z, 0.24, 0.24, 0, 0.5) }
    put('trash', 11.0, -6.8, 0, { h: 0.9, box: true }); put('aircon', -13.6, -7, Math.PI / 2, { len: 1, y: 2.6, box: false }); poster(ROOT, 4, 2.02, 1.7, -5.4, Math.PI / 2, 0.6, 0.8); poster(ROOT, 3, -4.02, 1.6, -6, -Math.PI / 2, 0.45, 0.6);
    lamp(11.4, 3.1, -6); lamp(-13.4, 3.1, -6.2); lamp(7, 3.6, -13.5); lamp(-9, 3.6, -13.5);
    /* 0.22.0 (Jacob: "can we fill this space in? it's too open. the scenery needs to feel tighter to be scarier"): the south side was an open lot. It is a brick wall now, with one black gap in it, and
       things hang over the alley: two footbridges between the roofs, cables, pipes and washing left out */
    for (const [x0, x1, h] of [[-13.4, -10.15, 5.2], [-24.2, -16, 5.2], [10.15, 24, 4.6]]) { slab(x0, x1, 0, h, 2, 2.45, brickD); slab(x0 - 0.05, x1 + 0.05, h, h + 0.14, 1.92, 2.53, dark, 0.5, false); addBox((x0 + x1) / 2, 2.22, (x1 - x0) / 2, 0.23, 0, h) }
    slab(-16, -13.4, 2.7, 5.2, 2, 2.45, brickD); lintel('diner', 'z', 2.22, -16, -13.4, 2.7, 5.2);
    for (const [x, y] of [[-12.2, 4.1], [-25.4, 3.9]]) { slab(x - 0.8, x + 0.8, y, y + 0.16, -3.1, 2.1, dark, 0.5, true); for (const s of [-0.8, 0.76]) { slab(x + s, x + s + 0.04, y + 1.05, y + 1.1, -3.1, 2.1, dark, 0.5, false); for (let z = -2.9; z < 2.1; z += 0.62) slab(x + s, x + s + 0.04, y + 0.16, y + 1.05, z, z + 0.04, dark, 0.5, false) } }
    { const cab = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.7 }), line = (x0, y0, z0, x1, y1, z1, sag, r) => { const p = []; for (let i = 0; i <= 10; i++) { const k = i / 10; p.push(new V3(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * sag, z0 + (z1 - z0) * k)) } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 14, r, 5), cab); m.castShadow = true; ROOT.add(m) };
      for (const [x, y, s] of [[3.2, 3.9, 0.35], [-3.4, 3.7, 0.5], [-6.5, 4.3, 0.3], [-17.6, 3.6, 0.45], [-18.4, 4.0, 0.6], [-22.6, 3.8, 0.35], [-28.8, 3.7, 0.5], [-30.2, 4.2, 0.3]]) line(x, y, 2.05, x + rnd(-1.2, 1.2), y + rnd(-0.3, 0.3), -3.05, s, 0.014);
      for (const [x0, x1, y] of [[-24, -16.1, 3.25], [-34.8, -14.2, 2.95]]) { const zz = y > 3 ? 1.9 : -2.88; line(x0, y, zz, x1, y, zz, 0, 0.06); line(x0, y + 0.2, zz, x1, y + 0.2, zz, 0, 0.035) }
      /* washing left out, grey with rain */
      const cloth = [0x2e2d2a, 0x33291f, 0x262b30].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1, side: THREE.DoubleSide })); for (const [x, y] of [[-22.6, 3.5], [-6.5, 4.05]]) for (let z = -1.9; z < 1; z += rnd(0.8, 1.5)) { const w = rnd(0.45, 0.7), h = rnd(0.7, 1.15), g = new THREE.PlaneGeometry(w, h, 5, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = 0.5 - p.getY(i) / h; p.setZ(i, Math.sin(p.getX(i) * 13 + z) * 0.07 * u); p.setX(i, p.getX(i) * (1 - 0.22 * u + 0.08 * Math.sin(z * 9 + u * 5))); p.setY(i, p.getY(i) - Math.abs(p.getX(i)) * 0.12 * u) } g.computeVertexNormals(); const m = new THREE.Mesh(g, cloth[Math.random() * 3 | 0]); m.position.set(x, y - h / 2 - 0.12, z); m.rotation.y = Math.PI / 2; m.castShadow = true; ROOT.add(m) } }
    put('dumpster', -20.6, 1.25, Math.PI, { len: 1.9, box: true }); put('stoveb', -28.1, 1.3, 0, { h: 1, box: true }); W.fires.push({ x: -28.1, z: 1.3, y: 1.05, t: 0, acc: 0, s: 0.3 });
    for (const [x, z, r] of [[-22.7, 1.45, 0.1], [-31.6, 1.2, -0.2], [-32.4, 1.35, 0.3], [-30.4, -2.35, 0.1], [-11.2, -2.4, 0.2]]) put('crate', x, z, r, { len: 0.85, box: true }); put('crate', -31.9, 1.25, 0.5, { len: 0.75, y: 0.8, box: false });
    for (const [x, z] of [[-17, 1.5], [-24.4, 1.6], [-12.9, 1.35], [-33.4, -2.3], [-33.9, -1.9], [13, 1.4]]) { put('trashbag', x, z, rnd(0, 6), { len: 0.8, box: false }); addBox(x, z, 0.24, 0.24, 0, 0.5) }
    put('fireescape', -20, 1.7, 0, { h: 5.4, y: 2.7, box: false, cast: true }); put('fireescape', -29.5, -3.45, Math.PI, { h: 6, y: 2.6, box: false, cast: true }); for (const x of [-23.2, -11.6, 14]) put('aircon', x, 1.7, Math.PI, { len: 1, y: 2.2, box: false });
    lamp(-19.6, 2.9, 1.7);
    // the east end: a garage shutter closes the alley; the west end: the tall board fence (the dead end)
    put('shutter', 23.6, -0.5, -Math.PI / 2, { len: 5, box: false }); addBox(24, -0.5, 0.4, 3, 0, 4);
    /* 0.21.0 (Jacob: "remove the fence, make the horde come out of the dark alley"): nothing across it now. The alley runs on into the dark and turns the corner at x -35; one lamp round that corner throws them forward as shapes */
    block(-40, -31, -40, -16, 9, brickD); block(-44, -40, -16, 2, 9, brickD);  /* the alley's west side was open sky */
    // dressing on the alley walls: fire escapes, AC units, a duct, security lights over the doors
    put('fireescape', -1, -3.45, Math.PI, { h: 6, y: 2.6, box: false, cast: true }); put('fireescape', 18, -3.45, Math.PI, { h: 6, y: 2.6, box: false, cast: true });
    /* 0.14.1: the two drainpipes are gone. The model is a whole sheet of gutter parts in one mesh, so at 8 m tall it hung giant pipes across the alley and through the camera */
    for (const [x, z, r] of [[-20, -3.25, 0], [16, -3.25, 0], [-8, 2.3, Math.PI]]) put('aircon', x, z, r, { len: 1, y: 1.9, box: false });
    for (const [x, z, r] of [[6, 2.25, Math.PI], [-22, 2.25, Math.PI], [16, 2.25, Math.PI], [-12.4, 2, Math.PI], [-30.5, -3, 0]]) { const s = put('seclight', x, z, r, { len: 0.4, y: 2.9, box: false }); lamp(x, 2.9, z + (z > 0 ? -0.24 : 0.24)) }
    lamp(-38, 3.4, -8.5); lamp(-36.8, 3.6, -4.2);
    // dumpsters, bins and junk along both walls (cover the zombies use)
    put('dumpster', 14.6, 1.1, Math.PI, { len: 1.9, box: true }); put('dumpster', -2.8, -2.2, 0, { len: 1.9, box: true }); put('dumpster', -19, -2.2, 0, { len: 1.9, box: true });
    put('dumpster', -26.5, 1.1, Math.PI, { len: 1.9, box: true });
    for (const [x, z] of [[1.2, 1.4], [-12.5, 1.5], [-23.8, -2.4], [9, 1.5], [-28.6, -2.4]]) { put('trashbag', x, z, rnd(0, 6), { len: 0.7, box: false }); addBox(x, z, 0.24, 0.24, 0, 0.5) }
    for (const [x, z] of [[3.6, 1.35], [-15.6, 1.4]]) put('crate', x, z, rnd(-0.3, 0.3), { len: 0.8, box: true });
    for (const [x, z] of [[-6.4, 1.5], [-29.2, 1.4]]) put('pcrate', x, z, rnd(0, 6), { len: 0.6, box: 0.6 });
    put('stoveb', -15.2, -2.3, 0, { h: 1, box: true }); W.fires.push({ x: -15.2, z: -2.3, y: 1.05, t: 0, acc: 0, s: 0.3 });  /* a barrel fire in the alley */

    // lamp glows (the light itself is the baked lamp map)
    { const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(W.lampHeads, 3));
      const pts = new THREE.Points(hg, new THREE.PointsMaterial({ map: glowTex, color: 0xffd9a0, size: 0.7, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); ROOT.add(pts) }
    // the arena's edges
    const E = 40.5; addBox(0, -E - 5, 60, 5, 0, 9); addBox(0, E + 5, 60, 5, 0, 9); addBox(-E - 5, 0, 5, 60, 0, 9); addBox(E + 5, 0, 5, 60, 0, 9);
    return ROOT;
  });
  unifyWorld(out); bake(out); mark(out, ['OUT THE BACK'], -7.4, 2.55, 10.17, 0, 2.6, { arrow: 1 }); out.visible = false; S.add(out);
  /* moody: a dimmer sky than the street, warm tungsten pools under the lamps, short reach so the corners stay dark */
  regLevel('diner', out, st, { hemi: 0.55, moon: 1.0, moonC: 0xa8c4f0, fog: 0x101722, lamp: { I: 23, R: 11.5, col: [1, 0.82, 0.6], fill: 0.42 } });
  return out;
}
