/* Level 1: Hollis Street, built as a set (0.23.0).
   Jacob: "We used the first stage because it was already available, but is it the best we can do?" It was a 96 m open crossroads made for a top-down game: at eye height, a dark car park with cones on it.
   This is the same street built for the ride. A city bus lies across it, so you are sent round: through the garage, over the yard, down a tight alley, and out behind the bus into an army checkpoint
   that did not hold. Every place has one thing to look at, something close to the lens, and a light behind whoever comes at you.
   Layout (x east, z south, the ride starts at the south end): the street is x -6.4..6.4 between buildings. The bus is at z 13. Garage x 6.4..20.4, z 15..27. Yard x 14..24, z -0.5..15.
   Alley x 6.4..14, z 5..8.4. Checkpoint z -4..-22. The street ends at z -37 with side streets both ways. */
import { THREE, S, PBR, load, HOLD, HIFX, TOUCH, glowTex, rnd } from './core.js';
import { W, KIT, addBox, levelBuild, regLevel, bake, boxUV, grime, lintel, squareUp, fuelAt, charred } from './world.js'; import { shapeOf } from './shape.js';
import { breakFence } from './fence.js';
import { steel, poster } from './detail.js';
import { unifyWorld } from './cast.js';
import { LOOK } from './look.js'; import { mark } from './story.js';
import { moreAlive } from './alive.js';

const V3 = THREE.Vector3, X0 = 6.4;
const FILES = { tyre: 'street/old_tyre', flood: 'street/flood_lights_lo', gen: 'street/portable_generator_lo', crate: 'street/wooden_crate_01', pt: 'street/police_taxi', fence: 'diner/fence', rack: 'diner/rack', cabinets: 'diner/cabinets', tube: 'diner/tube',
  dumpster: 'ph/dumpster', trashbag: 'ph/trashbag', box: 'ph/cardboard_box_01', jerry: 'ph/metal_jerrycan', aircon: 'ph/exterior_aircon_unit', ammo: 'ph/wooden_military_crate', shutter: 'diner/shutter', seclight: 'diner/seclight', pallet: 'diner/pcrate' };
let ROOT = null; const M = {};
const FIRE = [1, 0.42, 0.12], COLD = [0.55, 0.78, 1], WARM = [1, 0.66, 0.34], WHITE = [0.86, 0.96, 1], RED = [1, 0.12, 0.08], GREEN = [0.2, 1, 0.5];

function norm(scene) { const o = scene.clone(true); squareUp(o); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true), c = b.getCenter(new V3()); o.position.sub(new V3(c.x, b.min.y, c.z)); const w = new THREE.Group(); w.add(o); w.userData.size = b.getSize(new V3()); return w }
/* a model standing on the ground. len: longest side, h: height; box: collision (false, or a height) */
function stand(scene, x, z, ry = 0, o = {}) { if (!scene) return null; const w = norm(scene), s = w.userData.size; w.scale.setScalar(o.len ? o.len / Math.max(s.x, s.z) : o.h ? o.h / s.y : 1); if (o.sy) w.scale.y *= o.sy;
  w.position.set(x, o.y || 0, z); w.rotation.set(o.rx || 0, ry, o.rz || 0, 'YXZ'); w.traverse(m => { if (m.isMesh) { m.castShadow = o.cast !== false && !(m.material.transparent); m.receiveShadow = true; if (o.dyn) m.userData.dyn = true } }); ROOT.add(w);
  if (o.box !== false && !o.y) { const k = w.scale; w.box = addBox(x, z, s.x * k.x / 2, s.z * k.z / 2, ry, typeof o.box === 'number' ? o.box : s.y * k.y, null, !!o.climb); if (o.shape !== false) shapeOf(w, w.box, scene) } return w }
/* a stand you can see through (a flood light on its legs) stops nobody's bullet that has a zombie behind it */
const soft = w => { if (w && w.box) w.box.soft = true; return w };
const put = (k, x, z, ry, o) => M[k] && stand(M[k].scene, x, z, ry, o);
function slab(x0, x1, y0, y1, z0, z1, mat, k = 0.5, cast = false) { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); boxUV(g, k); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; ROOT.add(m); return m }
function floor(x0, x1, z0, z1, mat, y = 0.005, k = 0.4) { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); boxUV(g, k); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; ROOT.add(m); return m }
/* a sign with real lettering. neon: glows; otherwise painted board */
function sign(text, x, y, z, ry, w, h, col, { neon = true, up = false, bg = '#0c0d10' } = {}) { const c = document.createElement('canvas'), px = 128 / Math.min(w, h); c.width = Math.round(w * px); c.height = Math.round(h * px); const g = c.getContext('2d');
  const draw = () => { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = col; g.strokeStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; if (neon) { g.shadowColor = col; g.shadowBlur = 16 } const L = up ? [...text] : [text], step = c.height / (L.length + 0.4), fs = up ? Math.min(step * 0.98, c.width * 0.86) : c.height * 0.66;
    g.font = `900 ${fs}px Cinzel, Georgia, serif`; L.forEach((t, i) => g.fillText(t, c.width / 2, up ? step * (i + 0.72) : c.height * 0.54, c.width * 0.92)); g.lineWidth = 5; g.strokeRect(7, 7, c.width - 14, c.height - 14) };
  draw(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; try { document.fonts.load('900 40px Cinzel').then(() => { draw(); t.needsUpdate = true }) } catch (e) { }
  const m = neon ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }), box = new THREE.BoxGeometry(w, h, 0.16), o = new THREE.Mesh(box, [DARK, m]); box.clearGroups(); box.addGroup(0, 24, 0); box.addGroup(24, 12, 1); /* 0.23.2 the four edges are one draw and the two faces another: it was six a sign */ o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = false; ROOT.add(o); return o }
let DARK = null;

export async function buildHollis() {
  if (ROOT) return ROOT;
  await Promise.all(Object.entries(FILES).map(([k, f]) => load('assets/' + f + '.glb', HIFX).then(g => { M[k] = g }).catch(e => console.warn('hollis prop', k, e))));
  if (HOLD.wait) await HOLD.wait();
  const { K, CK, kitFace, carAt } = KIT; let glow = [];
  const { out, st } = levelBuild(() => {
    ROOT = new THREE.Group(); ROOT.name = 'level-hollis'; W.lampHeads = []; W.lampCol = []; W.fires = []; W.climb = [];
    DARK = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.6, metalness: 0.3 });
    /* a light on the lamp map: place, colour, strength (times the level's own), size of the glow drawn at it (0: none) */
    const lamp = (x, y, z, col = WARM, k = 1, gs = 0.9) => { W.lampHeads.push(x, y, z); W.lampCol.push([...col, k]); if (gs) glow.push([x, y, z, col, gs]) };
    const fire = (x, y, z, s) => { W.fires.push({ x, z, y, t: rnd(0, 9), acc: 0, s, emb: 1 }) };

    // ---------- surfaces ----------
    const road = PBR('Asphalt031', [1, 1], { rough: 0.5, col: 0x8a8e96 }); grime(road, { key: 'h_road', wet: true, ws: true, dirt: 0.25 });
    const walk = PBR('Concrete046', [1, 1], { rough: 0.7, col: 0x8a857c }); grime(walk, { key: 'h_walk', wet: true, ws: true, dirt: 0.45, joints: 1.5 });
    const shop = PBR('Concrete046', [1, 1], { rough: 0.42, col: 0x55544f }); grime(shop, { key: 'h_shop', wet: true, ws: true, dirt: 0.7, joints: 3 });
    const brick = PBR('Bricks105', [1, 1], { rough: 0.9, col: 0xa8968a }); grime(brick, { key: 'h_brick', dirt: 0.45 });
    const block = PBR('KitchenTile', [1, 1], { rough: 0.6, col: 0x7e8a86 }); grime(block, { key: 'h_block', dirt: 0.75 });
    const roofM = PBR('Gravel043', [1, 1], { col: 0x5a5650, rough: 0.95 }), curb = PBR('Concrete046', [1, 1], { col: 0xa09a90, rough: 0.75 });
    const chrome = steel(new THREE.MeshStandardMaterial({ color: 0x8d949a }), { key: 'hollis', low: 0.4, rough: 0.35 });
    const yellow = new THREE.MeshStandardMaterial({ color: 0xb08a2a, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), white = new THREE.MeshStandardMaterial({ color: 0xb4b1a8, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });

    // ---------- the ground ----------
    floor(-4.2, 4.2, -40, 42, road, 0.004, 0.33); floor(-20, -4.2, -40, 42, walk, 0.006); floor(4.2, 26, -40, 42, walk, 0.006); floor(-20, 26, -36.4, -30, road, 0.012, 0.33);
    floor(6.4, 20.4, 15, 27, shop, 0.016); floor(14, 24, -5, 15, road, 0.014, 0.33); floor(6.4, 14, 5, 8.4, road, 0.013, 0.33);
    for (const s of [-1, 1]) for (const [a, b] of [[-29.6, 42]]) slab(Math.min(s * 4.2, s * 4.4), Math.max(s * 4.2, s * 4.4), 0, 0.045, a, b, curb);
    for (const x of [-0.13, 0.13]) floor(x - 0.055, x + 0.055, -28, 42, yellow, 0.02); for (const z of [33.5, 1.6]) for (let k = -3; k <= 3; k++) floor(k * 1.18 - 0.28, k * 1.18 + 0.28, z - 1.4, z + 1.4, white, 0.021);

    // ---------- the buildings: [x0, z0, x1, z1, floors, red, faces with shopfronts] ----------
    let k0 = 0; const mouth = (x, z) => x > 6 && x < 7 && z > 17.1 && z < 22.9;
    const bld = (x0, z0, x1, z1, fl, red, faces, hole = false) => { const w = x1 - x0, d = z1 - z0, top = fl * 3 + 3;
      for (const f of faces) { const [nx, nz, sx, sz, len] = { e: [1, 0, x1, z1, d], w: [-1, 0, x0, z0, d], s: [0, 1, x0, z1, w], n: [0, -1, x1, z0, w] }[f], ry = Math.atan2(nx, nz); kitFace(K.dtf, ROOT, sx, sz, Math.round(Math.cos(ry)), -Math.round(Math.sin(ry)), ry, nx, nz, len, fl, k0++, red, true, hole ? mouth : null) }
      const i = f => faces.includes(f) ? 0.4 : 0; slab(x0 + i('w'), x1 - i('e'), hole ? 3.05 : 0, top - 0.1, z0 + i('n'), z1 - i('s'), brick, 0.5); slab(x0, x1, top - 0.1, top + 0.15, z0, z1, roofM, 0.3); if (!hole) addBox((x0 + x1) / 2, (z0 + z1) / 2, w / 2, d / 2, 0, top) };
    bld(-18, 20.5, -X0, 40, 3, true, 'e'); bld(-18, 11.2, -X0, 16.8, 4, false, 'e'); bld(-18, -12.6, -X0, 8.2, 3, false, 'e'); bld(-18, -29.6, -X0, -16, 4, true, 'es');
    bld(X0, 27, 20, 40, 4, false, 'w'); bld(X0, 15, 20.4, 27, 3, true, 'w', true); bld(X0, 8.4, 14, 15, 4, true, 'wse'); bld(X0, -17.4, 14, 5, 3, true, 'wn'); bld(X0, -29.6, 14, -21, 4, false, 'ws');
    bld(24, -5, 34, 27, 3, false, 'w'); bld(14, -16, 34, -5, 3, true, 's'); bld(-20, -46, 20, -37, 5, true, 's'); slab(-18, 20, 0, 9, 40, 41, brick); addBox(0, 41, 30, 1, 0, 9);
    /* the far ends of the gaps between them */
    for (const [x0, z0, x1, z1] of [[-20, 16, -16, 21], [-20, 8, -13, 11.4], [-20, -16.4, -13, -12.4], [12, -21.2, 16, -17.2], [-22, -38, -18, -29], [16, -38, 20, -29]]) { slab(x0, x1, 0, 7, z0, z1, brick); addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, 7) }

    // ---------- 1. the street: a bus across it, burning on the far side ----------
    /* a point on the bus: u metres toward its burning end (east), w across it (south is plus) */
    const bp = (u, w = 0) => [0.1 + u * Math.cos(0.12) + w * Math.sin(0.12), 13 - u * Math.sin(0.12) + w * Math.cos(0.12)];
    const bus = stand(CK.citybus.scene, 0.1, 13, Math.PI / 2 + 0.12, { box: 3 }); if (bus) { const C = new Map(); bus.traverse(m => { if (!m.isMesh) return; const g = /glass/i.test(m.material.name) || m.material.transparent; let q = C.get(m.material); if (!q) { q = m.material.clone(); if (!g) q.color.multiplyScalar(0.8); charred(q, bp(3), [Math.cos(0.12), -Math.sin(0.12)], 1.45, g); C.set(m.material, q) } m.material = q }) }
    /* they only keep zombies from squeezing past the bus: there is nothing there to stop a round */ addBox(-5.9, 13.2, 0.9, 1.2, 0, 2.4).walk = true; addBox(5.9, 12.6, 0.9, 1.2, 0, 2.4).walk = true; put('dumpster', -5.6, 14.4, 1.4, { len: 1.9 }); put('dumpster', 5.7, 11.6, 1.5, { len: 1.9 });
    /* 0.24.0 the bus burns: inside, out of its windows on both sides, and through the roof at the east end */
    { const ln = (u0, u1, w, y, s, up, n) => [...bp(u0, w), ...bp(u1, w), y, s, up, n]; W.blaze = { x: 3, z: 12.8, lines: [ln(0.6, 4.1, 0.2, 1.35, 0.8, 0.7, 13), ln(2.0, 4.2, 1.22, 1.75, 0.75, 1.8, 12), ln(1.2, 4.2, -1.22, 1.75, 0.8, 1.8, 15), ln(2.0, 4.2, 0, 2.45, 1.15, 2.0, 15), ln(2.9, 3.9, -1.3, 0.25, 0.5, 0.9, 10), ln(3.0, 3.9, 1.3, 0.22, 0.42, 0.8, 8)],
        tall: [[3.2, 0.1, 1.9, 4.2], [2.4, -0.3, 1.8, 3.4], [3.9, 0, 1.8, 3.2], [1.7, 0.2, 1.7, 2.5], [2.9, 0.75, 1.1, 1.9], [3.6, -0.75, 1.1, 2.0], [2.1, 0.75, 1.1, 1.5], [1.6, -0.75, 1.1, 1.7], [2.7, -0.75, 1.1, 1.9]].map(([u, w, y, h]) => { const p = bp(u, w); return [p[0], y, p[1], h] }),
        smoke: [[...bp(3.2), 3.6, 0.8], [...bp(2.2), 3.2, 0.6], [...bp(3.8), 3.4, 0.5]], glow: [[bp(3)[0], 2.6, bp(3)[1], 7], [bp(2.6, 1.5)[0], 1.9, bp(2.6, 1.5)[1], 3.4], [bp(2.6, -1.5)[0], 1.9, bp(2.6, -1.5)[1], 3.8]] };
      for (const [u, w, y, s] of [[2.8, 1.9, 1.6, 1.7], [2.6, -1.9, 1.5, 1.8]]) { const [x, z] = bp(u, w); W.fires.push({ x, z, y, t: rnd(0, 9), acc: 0, s, lit: true }) } }

     lamp(0.6, 4.6, 10.6, FIRE, 3.2, 0); lamp(-1.5, 3.6, 15.2, FIRE, 1.1, 0);
    const veh = (name, x, z, ry, len) => { const n = M.pt && M.pt.scene.getObjectByName(name); if (!n) return null; M.pt.scene.updateMatrixWorld(true); const q = n.clone(true), g = new THREE.Group(); n.parent.getWorldQuaternion(q.quaternion).multiply(n.quaternion); q.position.set(0, 0, 0); g.add(q); return stand(g, x, z, ry, { len, box: 1.4 }) };
    veh('police_sedan', -2.7, 23.6, 0.5, 4.9);
    const live = (k, x, z, ry) => { const c = carAt(CK[k], x, z, ry, true); ROOT.add(c.o); c.o.position.y = c.box.vy = 0; return c };
    /* 0.27.0 (Jacob: "there is a car intersecting a pole in the first stage"): the wagon was up on the pavement and the street light went through it. It stands at the kerb now, and that light is gone */ live('illinois', 4.9, 24.6, 1.35); live('wagon', -3.4, 29.2, 1.51);
    { soft(put('flood', -5.3, 22.3, 1.57, { len: 3, box: 1.6 })); put('gen', -5.7, 24.7, 0.4, { box: 0.7 }); lamp(-5.4, 2.2, 21.4, WHITE, 1.5, 1.1) }
    lamp(-10.5, 3.6, 18.6, COLD, 1.6, 0); /* the west alley glows cold */ put('dumpster', -10.4, 17.6, 0, { len: 1.9 }); lamp(-7.2, 3, 32, WARM, 0.5, 0);
    sign('Hollis Garage', 6.02, 3.45, 20, -Math.PI / 2, 5.6, 0.72, '#ffd9a0'); lamp(5.2, 3.6, 20, WARM, 1.5, 0); sign('Hotel', -5.45, 7.4, 21.4, 0, 1.1, 4.2, '#ff3a2a', { up: true }); lamp(-5.2, 5.6, 22.6, RED, 0.9, 0);

    // ---------- 2. the garage: bright, low, full of things ----------
    const wallZ = (z, a, b, holes) => { let u = a; for (const [p, q, h] of holes) { slab(u, p, 0, 3.05, z - 0.15, z + 0.15, block, 0.5); addBox((u + p) / 2, z, (p - u) / 2, 0.2, 0, 3.05); slab(p, q, h, 3.05, z - 0.15, z + 0.15, block); lintel('hollis', 'z', z, p, q, h, 3.05); u = q } slab(u, b, 0, 3.05, z - 0.15, z + 0.15, block); addBox((u + b) / 2, z, (b - u) / 2, 0.2, 0, 3.05) };
    const wallX = (x, a, b, holes) => { let u = a; for (const [p, q, h] of holes) { slab(x - 0.15, x + 0.15, 0, 3.05, u, p, block, 0.5); addBox(x, (u + p) / 2, 0.2, (p - u) / 2, 0, 3.05); slab(x - 0.15, x + 0.15, h, 3.05, p, q, block); lintel('hollis', 'x', x, p, q, h, 3.05); u = q } slab(x - 0.15, x + 0.15, 0, 3.05, u, b, block); addBox(x, (u + b) / 2, 0.2, (b - u) / 2, 0, 3.05) };
    wallZ(15.1, 6.4, 20.4, [[14.8, 18.2, 2.7]]); wallZ(26.9, 6.4, 20.4, []); wallX(20.4, 15, 27, [[20.6, 22.4, 2.25]]); wallX(6.62, 15, 27, [[17, 23, 2.95]]);
    slab(6.4, 20.4, 3.0, 3.06, 15, 27, shop, 0.4); for (const z of [17.4, 21, 24.6]) slab(6.8, 20.2, 2.72, 3.0, z - 0.1, z + 0.1, chrome); for (const [x, z] of [[14.05, 24.6]]) { /* 0.27.0 the other post stood in the middle of the second fight */ slab(x - 0.13, x + 0.13, 0, 2.75, z - 0.13, z + 0.13, chrome); addBox(x, z, 0.15, 0.15, 0, 2.8) }
    for (const [x, z] of [[10, 19], [10, 23], [16.4, 19], [16.4, 23.2]]) { const t = put('tube', x, z, Math.PI / 2, { len: 1.5, y: 2.55, box: false, cast: false }); if (t) t.traverse(m => { if (m.isMesh && !/chain|metal/i.test(m.material.name)) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(0xe4f2ee); m.material.emissiveIntensity = 1.6 } }); lamp(x, 2.6, z, WHITE, x > 12 ? 0.75 : 0.45, 0) }
    slab(20.6, 24, 0, 2.7, 20.4, 20.6, block); slab(20.6, 24, 0, 2.7, 22.4, 22.6, block); lamp(22.4, 2.1, 21.5, COLD, 2.2, 1.4);  /* the back office: a cold light in the doorway behind them */
    live('postvan', 10.2, 25.0, 0.02); for (const [k, x, z, r] of [['negotiator', 16.9, 24.9, 0.05]]) { const c = carAt(CK[k], x, z, r, false); ROOT.add(c.o); c.o.position.y = c.box.vy = 0 }
    /* a car's worth of clutter: stock on the racks, a bench of tins, drums, crates, a hoist of tyres */
    for (const [x, z, r] of [[19.9, 23.2, -Math.PI / 2], [15.6, 26.3, Math.PI], [9.9, 15.7, 0]]) put('rack', x, z, r, { h: 2 });
    for (const [x, z] of [[19.8, 18.6], [19.8, 25.4], [8.2, 15.7], [19.9, 23.2], [15.6, 26.3], [9.9, 15.7]]) for (const y of [0.32, 0.92, 1.5]) for (const o of [-0.35, 0.2]) if (Math.random() < 0.8) { const al = Math.abs(x - 19.8) < 0.3; put(Math.random() < 0.6 ? 'box' : 'jerry', al ? x : x + o, al ? z + o : z, rnd(-0.4, 0.4), { h: rnd(0.24, 0.36), y, box: false, cast: false }) }
    for (const [x, z, r] of [[18.4, 16.0, 0.1]]) put('ammo', x, z, r, { len: 1.1, box: 0.6 }); for (const [x, z] of [[18.6, 21.2]]) put('pallet', x, z, rnd(0, 6), { len: 0.6, box: 0.5 });
    for (const [z, y] of [[15.45, 2.45], [15.45, 2.3], [26.5, 2.5]]) slab(6.8, 20.2, y - 0.05, y + 0.05, z - 0.05, z + 0.05, chrome); slab(6.8, 7.0, 0, 0.9, 23.2, 26.7, yellow); slab(15.0, 15.12, 0, 2.7, 14.9, 15.3, yellow); slab(17.9, 18.02, 0, 2.7, 14.9, 15.3, yellow);
    for (const [x, z, r] of [[19.8, 18.6, -Math.PI / 2], [19.8, 25.4, -Math.PI / 2], [8.2, 15.7, 0]]) put('rack', x, z, r, { h: 2 }); put('cabinets', 19.68, 16.4, 0, { h: 1.0 });
    for (const [x, z, n] of [[14.2, 16, 4], [14.1, 26.25, 3], [18.9, 23.5, 2]]) for (let i = 0; i < n; i++) put('tyre', x + rnd(-0.05, 0.05), z + rnd(-0.05, 0.05), rnd(0, 6), { h: 0.24, y: i * 0.24 || 0.001, box: false }); addBox(14.2, 16, 0.4, 0.4, 0, 1); addBox(14.1, 26.25, 0.35, 0.35, 0, 0.75);
    for (const [x, z] of [[19.4, 19.7], [7.4, 23.6], [7.8, 24.1]]) put('jerry', x, z, rnd(0, 6), { h: 0.46, box: false }); fuelAt(18.8, 17.6, ROOT); fuelAt(19.4, 18.0, ROOT);
    sign('No Parking', 13.4, 1.9, 26.7, Math.PI, 2.2, 0.5, '#20242a', { neon: false, bg: '#c8a43a' }); poster(ROOT, 4, 20.2, 1.6, 23.6, -Math.PI / 2, 0.6, 0.8); poster(ROOT, 3, 12, 1.6, 15.27, 0, 0.6, 0.8);

    // ---------- 3. the yard and the alley ----------
    { const FZ = -0.5, a = 14, b = 24, L = b - a, n = 4, P = []; for (let i = 0; i < n; i++) { const w = put('fence', a + L / n * (i + 0.5), FZ, Math.PI / 2, { len: L / n + 0.08, sy: 1.6, box: false }); if (w) P.push(w) } const bx = addBox((a + b) / 2, FZ, L / 2, 0.12, 0, 2.05, null, true); bx.thin = true; breakFence(ROOT, P, bx, 2.05) }
    lamp(18.6, 3.5, -4.2, COLD, 2.6, 1.3); put('seclight', 18.6, -4.4, 0, { len: 0.45, y: 3.4, box: false }); lamp(22.6, 3.2, 12, WARM, 1.2); put('seclight', 23.8, 12, -Math.PI / 2, { len: 0.4, y: 3.1, box: false });
    put('dumpster', 22.9, 8.6, Math.PI / 2, { len: 1.9 }); put('dumpster', 14.9, 12.6, Math.PI / 2, { len: 1.9 }); for (const [x, z, r] of [[22.9, 3.2, 0.2], [22.8, 4.4, 1], [14.7, 1.2, 0.4]]) put('crate', x, z, r, { len: 0.8 }); put('crate', 22.9, 3.6, 0.7, { len: 0.75, y: 0.8, box: false });
    for (const [x, z] of [[21.6, 9.6], [15.2, 10.9], [14.9, 3.2], [21.9, 13.8]]) put('trashbag', x, z, rnd(0, 6), { len: 0.8, box: false }); put('dumpster', 22.9, -3.4, Math.PI / 2, { len: 1.9 });
        for (const [x, y] of [[8.4, 3.3], [11.6, 3.9]]) { slab(x - 0.55, x + 0.55, y, y + 0.12, 4.9, 8.5, DARK); for (const s of [-0.55, 0.51]) for (const h of [0.55, 1.05]) slab(x + s, x + s + 0.04, y + h, y + h + 0.04, 4.9, 8.5, DARK) }
    lamp(12.6, 2.7, 5.4, WARM, 0.9, 0.7); put('seclight', 12.6, 5.12, 0, { len: 0.4, y: 2.6, box: false }); put('aircon', 10.4, 8.1, Math.PI, { len: 0.95, y: 2.1, box: false }); put('trashbag', 8.6, 5.5, 1, { len: 0.7, box: false }); put('trashbag', 12.8, 8.0, 2, { len: 0.7, box: false }); poster(ROOT, 3, 13.98 + 0.03, 1.7, 9.6, Math.PI / 2, 0.6, 0.8);
    lamp(4.2, 3.4, 7.2, FIRE, 2, 0);  /* the bus fire at the alley's mouth */

    // ---------- 4. the checkpoint that did not hold ----------
    for (const [x, z, r] of [[-3.3, -2.6, 0.15], [3.5, -4.2, -0.2], [-1.5, -11.9, 0.05], [1.6, -11.6, -0.06], [4.4, -21.6, 0.25], [-4.6, -21.4, -0.2]]) { const w = K.sand && stand(K.sand.scene, x, z, r, { len: 3, box: 0.95 }); if (w) w.box.nohole = false }
    if (K.armored) stand(K.armored.scene, -3.7, -8.4, 1.45, { len: 6.4, box: 2.4 }); live('postvan', 4.3, -8.5, 1.66); live('van', 4.4, -14.9, 1.5);
    for (const [x, z, r] of [[-5.3, -17.9, 1.57], [5.3, -24.8, -1.57], [-5.3, -24.3, 1.57]]) { soft(put('flood', x, z, r, { len: 3, box: 1.6 })); lamp(x, 2.3, z, WHITE, 2.1, 1.7) }
    for (const [x, z, r] of [[-5.3, -3.6, 0.2], [-5.2, -4.7, 1.2], [5.4, -2.6, 0.4]]) put('ammo', x, z, r, { len: 1.15, box: 0.6 }); put('ammo', -5.3, -4.1, 0.6, { len: 1.1, y: 0.56, box: false }); put('gen', -5.6, -21.9, 1.2, { box: 0.7 });
    fuelAt(-4.4, -26.2, ROOT); fuelAt(-3.7, -26.8, ROOT); fuelAt(3.0, -24.4, ROOT); fuelAt(2.2, -24.9, ROOT);
    sign('Quarantine', 0, 4.9, -19.2, 0, 6.4, 0.95, '#1c1e22', { neon: false, bg: '#c8a43a' }); for (const s of [-1, 1]) { slab(s * 6.2 - 0.09, s * 6.2 + 0.09, 0, 5.4, -19.35, -19.17, chrome); addBox(s * 6.2, -19.25, 0.12, 0.12, 0, 5) } slab(-6.3, 6.3, 5.4, 5.55, -19.35, -19.2, chrome);
    lamp(-9.6, 3.2, -14.4, GREEN, 1.1, 0); lamp(9.6, 3.2, -19.2, COLD, 1.4, 0); lamp(-9.4, 3.2, 9.6, COLD, 1.4, 0);
    sign('Pharmacy', 5.42, 5.6, -5.6, 0, 1.0, 5.0, '#3affa0', { up: true }); lamp(5, 5, -5.2, GREEN, 0.9, 0); sign('Liquor', -5.42, 6, -1.5, 0, 1.0, 3.8, '#ffb43a', { up: true }); lamp(-5, 5, -1.2, WARM, 0.9, 0); sign('Hotel Ninth', 5.42, 7.4, -23.4, 0, 1.2, 6.4, '#ff3a2a', { up: true }); lamp(5, 5, -23, RED, 1.2, 0);
    // ---------- 5. the far end: side streets lit from round the corner, so they come out as shapes ----------
    for (const s of [-1, 1]) { lamp(s * 13.5, 3.6, -33, s < 0 ? RED : FIRE, 3, 0); lamp(s * 8.5, 4.6, -35.4, WARM, 1.2, 0) } live('illinois', -3.2, -33.6, 0.6); fire(-3.2, 1.0, -33.6, 1.2); lamp(-2.2, 3, -32, FIRE, 1.7, 0); lamp(1.5, 5, -35.5, COLD, 1.3, 0);

    // ---------- street lights ----------
    const cones = []; lamp(-5.6, 3.6, 26.4, WARM, 0.9, 0); for (const [x, z] of [[5.5, 33.8], [-5.5, 5.6], [5.5, -1.2], [-5.5, -11], [5.5, -27.4]]) { stand(K.lamp.scene, x, z, x < 0 ? Math.PI : 0, { box: false }); addBox(x - Math.sign(x) * -0.75, z, 0.2, 0.2, 0, 5); const lx = x - Math.sign(x) * 1.08; lamp(lx, 6, z, WARM, 1.5, 0); glow.push([lx, 6.3, z, WARM, 1.4]); cones.push([lx, 6.25, z]) }
    if (HIFX && LOOK.cones) { const C = new THREE.InstancedMesh(LOOK.cones.geometry, LOOK.cones.material, cones.length), m = new THREE.Matrix4(); cones.forEach(([x, y, z], i) => C.setMatrixAt(i, m.makeTranslation(x, y, z))); C.frustumCulled = false; C.renderOrder = 5; ROOT.add(C) }
    /* wires and a line of wash over the street close the sky in */
    { const mat = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.8 }); for (const [z, y, s] of [[27, 7.4, 0.7], [18.5, 8, 0.9], [2.5, 7.2, 0.8], [-7, 8, 0.6], [-15, 7, 0.9], [-26, 8, 0.8]]) for (const o of [0, 0.35]) { const p = []; for (let i = 0; i <= 10; i++) { const k = i / 10; p.push(new V3(-6.3 + 12.6 * k, y + o - Math.sin(k * Math.PI) * s, z + (k - 0.5) * 2 + o)) } ROOT.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 14, 0.018, 4), mat)) } }
    moreAlive(ROOT, K, [['cone', 3.2, 19.4], ['trashbin', -5.4, 26.2], ['ph_cardboard_box_01', 5.0, 24.2, 0.4], ['ph_trashbag', 5.4, 23.6], ['ph_trashbag', -5.8, 28.8, 1], ['ph_cardboard_box_01', 13.0, 20.9, 1], ['ph_cardboard_box_01', 18.4, 20, 0.3], ['barrel', 7.6, 17.0],
      ['barrel', 20.9, 13.6], ['ph_cardboard_box_01', 19.6, 6.4, 0.6], ['ph_trashbag', 9.8, 5.7, 2], ['ph_cardboard_box_01', 7.6, 7.9, 0.2], ['cone', 2.2, -13.6], ['cone', -1.5, -13.9], ['trashbin', -5.4, 1.4], ['ph_cardboard_box_01', -1.8, -6.9, 0.7], ['ph_trashbag', 5.9, -16.6, 1]], [[-3, 27], [2.5, 3.6], [-2.6, -9.8], [2.8, -26], [16, 4]]);

    // ---------- glows, sky ----------
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(glow.flatMap(q => q.slice(0, 3)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(glow.flatMap(q => q[3].map(v => v * Math.min(1.4, q[4]))), 3));
      ROOT.add(new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, vertexColors: true, size: 1.5, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))) }
    if (LOOK.sky) { const s = LOOK.sky.clone(); s.onBeforeRender = (r, q, c) => { s.position.copy(c.position); s.updateMatrixWorld() }; ROOT.add(s) }
    const E = 40.5; for (const [x, z, a, b] of [[0, -E - 5, 60, 5], [0, E + 5, 60, 5], [-E - 5, 0, 5, 60], [E + 5, 0, 5, 60]]) addBox(x, z, a, b, 0, 9);
    return ROOT;
  });
  unifyWorld(out);
  /* 0.23.2 cars that can blow up stay out of the merged street: a wreck used to land on top of its own whole car */
  const live = []; for (const c of st.cars || []) c.o.traverse(m => { if (m.isMesh && !m.userData.dyn) { m.userData.dyn = true; live.push(m) } }); bake(out); for (const m of live) m.userData.dyn = false; mark(out, ['GARAGE ROOF', 'BY DAWN'], 9.6, 2.2, 15.27, 0, 2.3, { arrow: 1 });
  if (LOOK.env) { const seen = new Set(); out.traverse(o => { if (!o.isMesh || !o.material) return; for (const m of [].concat(o.material)) if (!seen.has(m) && m.isMeshStandardMaterial && !m.envMap) { seen.add(m); m.envMap = LOOK.env; m.envMapIntensity = m.userData.envK ?? (m.roughness < 0.6 ? 0.8 : 0.4); m.needsUpdate = true } }) }
  out.visible = false; S.add(out);
  /* night, but one you can see in: a blue sky fill, haze that turns distance into shape, and the key light low behind whoever comes down the street */
  regLevel('hollis', out, st, { dry: [6.3, 15, 20.5, 27], hemi: 0.85, sky: 0x4c70ac, moon: 1.2, moonC: 0xa8c4f0, dir: [9, 20, -16], fog: 0x18222e, near: 9, far: 58, lamp: { I: 40, R: 12.5, fill: 0.3 } });
  return out;
}
