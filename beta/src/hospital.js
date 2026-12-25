/* Level 5: the hospital (0.29.0, docs/next-four-stages.md). After the dark, everything is lit.
   Layout (x east, z south): the basement laundry (x 10..24, z 18..34), the ward (x 8..26, z -6..18, five curtained bays a side), reception (x 2..26, z -20..-6, glass front to the
   north), the lift (x -0.9..1.9, z -17.3..-14.3) with a corridor beyond it (x -12.5..-0.9), and the operating theatre (x -32..-12.5, z -25..-7).
   The lift does not move: its far doors shut, the corridor behind them is dressed again, and they open on another floor. */
import { THREE, S, PBR, HOLD, later, shake, clamp, CAM } from './core.js';
import { W, addBox, levelBuild, regLevel, bake, grime } from './world.js';
import { setKit } from './setkit.js';
import { steel, poster } from './detail.js';
import { unifyWorld } from './cast.js'; import { mark } from './story.js';
import { snd } from './audio.js';
import { EN, P, spawn, damage, hurtPlayer } from './actors.js';
import { sparks } from './fx.js';

const V3 = THREE.Vector3, K = setKit('hospital'), H = 3.2, LZ = -15.8, _v = new V3();
const FILES = { bed: 'hospital/bed', curtain: 'hospital/curtain', trolley: 'hospital/trolley', iv: 'hospital/iv', cart: 'hospital/cart', wheelchair: 'hospital/wheelchair', medset: 'hospital/medset', optable: 'hospital/optable',
  tube: 'diner/tube', rack: 'diner/rack', barrel: 'kit/barrel', trashbag: 'ph/trashbag', box: 'ph/cardboard_box_01', ext: 'diner/extinguisher', amb: 'lo/v_ambulance', bench: 'kit/bench' };

export const HOSP = { t: 0, G: null, west: null, east: null, open: 0, want: 0, ride: 0, floors: [], cur: -1, next: null, fire: null, panes: [], fly: null, fm: null, lamp: null, fell: 0, busy: false,
  beat(b, G) { this.G = G; if (b.floor !== undefined) this.go(b.floor, b.pack || []) },
  /* doors shut, a ride, the bell, doors open on floor n. pack: who is already standing there */
  go(n, pack) { this.want = 0; this.next = n; this.ride = 3.4; this.pack = pack; this.east.want = 0; snd('ambhum', { vol: 0.5, len: 3 }) },
  show(n) { this.cur = n; for (const [i, f] of this.floors.entries()) { f.g.visible = i === n; for (const l of f.lamps) K.set(l, i === n) } const i = W.fires.indexOf(this.fire); if (n === 2 && i < 0) W.fires.push(this.fire); else if (n !== 2 && i >= 0) W.fires.splice(i, 1) },
  door(d, dt) { const k = d.k + clamp(d.want - d.k, -dt * 1.1, dt * 0.9); if (k === d.k) return; d.k = k; for (const [m, s] of d.L) m.position.z = s * k * 1.22; const on = k < 0.75; if (d.b.on !== on) { d.b.on = on; W.dirty = true } },
  shot(o, d, stop) { const hit = (p, r) => { _v.copy(p).sub(o); const t = _v.dot(d); return t > 0.4 && t < stop + 0.8 && _v.lengthSq() - t * t < r * r };
    if (this.fly && hit(this.fm.position, 0.85)) { const p = this.fm.position; sparks(p.x, p.y, p.z, 26, [1, 0.85, 0.6], 8); snd('bmetal', { vol: 1, x: p.x, z: p.z }); this.fly = null; this.fm.visible = false; return 300 }
    if (this.lamp && !this.fell && EN.some(e => e.alive && e.type === 'boss' && Math.hypot(e.x - this.lamp.position.x, e.z - this.lamp.position.z) < 3.2) && hit(_l.copy(this.lamp.position).setY(this.lamp.position.y + 0.6), 0.75)) { this.fell = 0.001; sparks(_l.x, _l.y + 0.5, _l.z, 30, [1, 0.9, 0.7], 7); snd('bmetal', { vol: 1, x: _l.x, z: _l.z }); return 500 } return 0 },
  /* the Surgeon picks up what is nearest and throws it: shoot it out of the air */
  hurl(e) { if (this.fly || !this.fm) return true; this.fly = { t: 0, x: e.x, z: e.z }; this.fm.visible = true; this.fm.position.set(e.x, 2.7, e.z); snd('swish', { vol: 1, x: e.x, z: e.z, rate: 0.7 }); return true },
  reset() { this.G = null; this.ride = 0; this.want = 0; this.next = null; this.fly = null; this.fell = 0; if (this.fm) this.fm.visible = false; if (this.lamp) this.lamp.position.y = 3; K.reset(); for (const p of this.panes) p.m.visible = true; if (this.west) { this.west.want = 0; this.west.k = 0.01; this.east.want = 1; this.east.k = 0.99; this.door(this.west, 1); this.door(this.east, 1) } this.show(-1) },
  step(dt) { this.t += dt; K.flicker(this.t); if (!this.west) return;
    if (this.next !== null) { if (this.ride > 0) { if (this.west.k < 0.02 && this.east.k < 0.02) { if (this.cur !== this.next) { this.show(this.next); for (const [x, z, t] of this.pack) spawn(t || 'walker', x, z) } this.ride -= dt; if (this.ride > 0.5) CAM.trauma = Math.max(CAM.trauma, 0.22 * CAM.motion) } } else { this.want = 1; this.next = null; snd('ping', { vol: 0.9, rate: 0.8 }) } }
    if (this.next !== null || this.west.k < 0.75) for (const e of EN) if (e.alive && e.x < -0.9 && e.x > -13) e.lost = e.stuck = 0;  /* behind shut doors is not lost: the lift's corridor only */
    { const go = this.ride > 0 && this.west.k < 0.02 ? Math.pow(Math.max(0, Math.sin(this.t * 4.2)), 6) : 0; this.win.color.setRGB(0.02 + go * 0.9, 0.03 + go * 0.95, 0.04 + go) }
    this.west.want = this.want; this.door(this.west, dt); this.door(this.east, dt);
    for (const p of this.panes) if (p.m.visible) for (const e of EN) if (e.alive && Math.abs(e.x - p.x) < 1.3 && Math.abs(e.z - p.z) < 0.95) { p.m.visible = false; sparks(p.x, 1.4, p.z, 40, [0.75, 0.9, 1], 6); snd('hitglass', { vol: 1, x: p.x, z: p.z, gap: 0.02 }); break }
    if (this.fly) { const f = this.fly, m = this.fm; f.t += dt / 1.35; const u = Math.min(1, f.t); m.position.set(f.x + (P.x - f.x) * u, 2.7 + (1.45 - 2.7) * u + Math.sin(u * Math.PI) * 0.9, f.z + (P.z - f.z) * u); m.rotation.x += dt * 5; m.rotation.z += dt * 3.2; if (u >= 0.94) { this.fly = null; m.visible = false; hurtPlayer(20, P.x - f.x > 0 ? 1 : -1, 0); snd('hitmetal', { vol: 1 }) } }
    /* the round lamp comes down on whoever is under it */
    if (this.fell && this.lamp.position.y > 0.05) { this.fell += dt * 13; this.lamp.position.y = Math.max(0.05, this.lamp.position.y - this.fell * dt); if (this.lamp.position.y <= 0.05) { const p = this.lamp.position; K.set(this.big, false); shake(0.5); sparks(p.x, 0.6, p.z, 60, [1, 0.8, 0.5], 9); snd('crumble', { vol: 1, x: p.x, z: p.z, rate: 1.3 }); snd('hitglass', { vol: 1, x: p.x, z: p.z }); for (const e of EN) { if (!e.alive) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < 3.6) damage(e, e.type === 'boss' ? e.max * 0.2 : 999, (e.x - p.x) / (d || 1), (e.z - p.z) / (d || 1), 3, true) } } } } };
const _l = new V3();

let ROOT = null;
export async function buildHospital() {
  if (ROOT) return ROOT; await K.load(FILES); if (HOLD.wait) await HOLD.wait();
  const { put, slab, wall, floor, room, lamp } = K, late = [];
  const { out, st } = levelBuild(() => { ROOT = K.open();
    const conc = PBR('Concrete046', [1, 1], { rough: 0.85, col: 0x7a756c }); grime(conc, { key: 'h_conc', dirt: 0.65 }); const paint = PBR('DinerWall', [1, 1], { rough: 0.75, col: 0xb9c2ba }); grime(paint, { key: 'h_paint', dirt: 0.5 });
    const green = PBR('DinerWall', [1, 1], { rough: 0.5, col: 0x4c7a6c }); grime(green, { key: 'h_green', dirt: 0.55 }); const tile = PBR('KitchenTile', [1, 1], { rough: 0.5, col: 0xa9b2ae }); grime(tile, { key: 'h_tile', dirt: 0.45 });
    const lino = PBR('DinerFloor', [1, 1], { rough: 0.4, col: 0x9aa39c }); grime(lino, { key: 'h_lino', dirt: 0.55, wet: true, wr: 0.2 }); const cfloor = PBR('Concrete046', [1, 1], { rough: 0.6, col: 0x625e57 }); grime(cfloor, { key: 'h_cfl', dirt: 0.7, wet: true });
    const ceil = PBR('DinerWall', [1, 1], { rough: 1, col: 0x8d918a }), iron = steel(new THREE.MeshStandardMaterial({ color: 0x6c7276 }), { key: 'h_steel', low: 0.55, rough: 0.42, metal: 0.55, seam: 0.8 });
    const WHITE = [0.86, 0.96, 1], WARM = [1, 0.8, 0.55], RED = [1, 0.2, 0.12], band = { low: [green, 1.15] };
    const light = (x, z, k = 1, col = WHITE, o = {}) => { const m = put('tube', x, z, o.ry || 0, { len: 1.25, y: o.y || H - 0.16, box: false }); const y = (o.y || H) - 0.24; K.mesh(new THREE.BoxGeometry(1.06, 0.045, 0.1).translate(x, y, z), new THREE.MeshBasicMaterial({ color: new THREE.Color(...col) })); return lamp(x, y - 0.1, z, col, k, { size: 1.7, o: 0.4, m, ...o }) };  /* the lit tube inside its wire guard */

    /* ---------- the basement ---------- */
    floor(10, 24, 18, 34, cfloor); slab(10, 24, H, H + 0.2, 18, 34, conc); wall('x', 34, 10, 24, H, [], conc); wall('z', 10, 18, 34, H, [[25, 27.4, 2.3]], conc); wall('z', 24, 18, 34, H, [[21.4, 23.8, 2.3]], conc);
    room(5, 9.8, 23, 29, 'e', conc); room(24.2, 29, 19.5, 26, 'w', conc);
    light(17, 30.5, 0.75, WARM); light(17, 23.5, 1.05, WARM, { fl: true }); light(12.2, 20, 0.6, WARM);
    put('trolley', 11.4, 31, 0.1, { len: 1.9 }); put('trolley', 22.6, 28.6, Math.PI / 2, { len: 1.9 }); put('bed', 22.4, 32.4, 0, { len: 2 }); put('rack', 23.5, 19.4, -Math.PI / 2, { h: 1.9 }); put('box', 11, 19.2, 0.4, { len: 0.7 }); put('box', 11.1, 20.2, 1.2, { len: 0.6 }); put('rack', 10.6, 21.6, Math.PI / 2, { h: 1.9 }); for (const [x, z, r] of [[14.4, 27.6, 0.25], [19.8, 26.9, -0.3]]) put('curtain', x, z, r, { h: 2.2 }); put('trashbag', 10.9, 29.2, 0.3, { len: 0.9 }); put('trashbag', 23.2, 30.6, 2, { len: 0.8 }); put('wheelchair', 12.2, 22.6, 2.4, { h: 1.05 });
    /* ---------- the ward ---------- */
    wall('x', 18, 8, 26, H, [[15.6, 18.4, 2.5]], paint, band); wall('z', 8, -6, 18, H, [], paint, band); wall('z', 26, -6, 18, H, [], paint, band); wall('x', -6, 2, 26, H, [[15.6, 18.4, 2.5]], paint, band); floor(8, 26, -6, 18, lino); slab(8, 26, H, H + 0.2, -6, 18, ceil);
    const cloth = new THREE.MeshStandardMaterial({ color: 0x8fa9a0, roughness: 0.95, emissive: 0x9fc4b8, emissiveIntensity: 0.16, transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: true }); cloth.defines = { ...cloth.defines, JSS_RAW: '' };
    for (const s of [-1, 1]) { const wx = 17 + s * 9, cx = 17 + s * 4.3; slab(cx - 0.02, cx + 0.02, 2.44, 2.48, -4, 16, iron);
      for (const z of [14, 10, 6, 2, -2]) { put('bed', wx - s * 1.35, z, s < 0 ? 0 : Math.PI, { len: 2.05 }); if (z !== 10) put('iv', wx - s * 0.6, z + 1.25, z, { h: 1.85, only: /material/ });
        for (const q of [-0.55, 0.55]) put('curtain', cx, z + q, q > 0 ? 0 : Math.PI, { h: 2.44, sx: 0.35, sz: 1.3, box: false, mat: cloth }); const b = addBox(cx, z, 0.12, 1.1, 0, 2.4); b.soft = true; b.mat = 'cloth'; if (z === 6 || z === -2) lamp(wx - s * 1.4, 2.5, z, WHITE, 0.75, { size: 0.9, o: 0.3 }) } }
    light(17, 14, 0.85); light(17, 6, 0.9, WHITE, { fl: true }); light(17, -2, 0.95); put('cart', 19.6, 16.9, 0, { len: 0.84 }); put('wheelchair', 13.4, 16.6, 0.7, { h: 1.05 });
    /* ---------- reception ---------- */
    floor(2, 26, -20, -6, lino); slab(2, 26, H, H + 0.2, -20, -6, ceil); wall('z', 26, -20, -6, H, [], paint, band); wall('z', 2, -20, -6, H, [[LZ - 1.25, LZ + 1.25, 2.3], [-10.6, -8.2, 2.3]], paint, band); room(-3, 1.8, -12, -7, 'e', conc);
    const glass = [[8, 10.6], [11.2, 13.8], [14.4, 17], [17.6, 20.2], [20.8, 23.4]]; wall('x', -20, 2, 26, H, glass.map(([a, b]) => [a, b, 2.75, 0.45]), paint, band);
    const gm = new THREE.MeshStandardMaterial({ color: 0x31454c, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false }); for (const [a, b] of glass) { for (const y of [0.45, 2.7]) slab(a, b, y, y + 0.05, -20.17, -19.83, iron); const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, 2.25), gm); m.position.set((a + b) / 2, 1.6, -20); m.userData.dyn = true; late.push(m); HOSP.panes.push({ m, x: (a + b) / 2, z: -20 }) }
    { const road = PBR('Asphalt031', [1, 1], { rough: 0.55, col: 0x6c7078 }); grime(road, { key: 'h_road', wet: true, ws: true, dirt: 0.3 }); const brick = PBR('Bricks105', [1, 1], { rough: 0.9, col: 0x8a7a70 }); grime(brick, { key: 'h_brick', dirt: 0.6 }); floor(-2, 30, -30, -20.1, road); wall('x', -30, 0, 30, 6, [], brick) }
    /* the ambulance bay: one still has its back doors to the glass */ put('amb', 23.6, -26.2, 1.75, { len: 5.6 }); wall('z', 0, -30, -20.2, 6, [], conc); wall('z', 30, -30, -20.2, 6, [], conc); slab(0, 30, 5.6, 5.8, -30, -20.2, conc); lamp(9, 4.4, -25, [0.6, 0.75, 1], 1.3, { size: 1.6, o: 0.4 }); lamp(19.6, 2.6, -24.6, RED, 1.1, { size: 1.2, fl: true });
    /* the reception counter: a front to the room, a worktop, a kick board */ slab(7.35, 7.5, 0.1, 1.06, -14.2, -10.6, green); slab(6.85, 7.35, 0.1, 1.0, -14.2, -10.6, conc); slab(6.9, 7.42, 0, 0.1, -14.15, -10.65, iron); slab(6.78, 7.62, 1.06, 1.11, -14.26, -10.54, iron); addBox(7.2, -12.4, 0.36, 1.82, 0, 1.11, null, true); put('box', 7.1, -13.6, 0.3, { len: 0.42, y: 1.11, box: false }); put('box', 6.4, -10.9, 0.9, { len: 0.6 }); put('bench', 24.9, -10, -Math.PI / 2, { len: 1.8 }); put('bench', 24.9, -13, -Math.PI / 2, { len: 1.8 }); put('trolley', 23.6, -17.6, 0.2, { len: 1.9 }); put('wheelchair', 9.4, -7.0, 2.6, { h: 1.05 }); put('rack', 3.4, -6.5, Math.PI, { h: 1.7 }); put('iv', 21.4, -7.0, 0.4, { h: 1.85, only: /material/ }); light(8.5, -13, 1); light(17, -11, 1, WHITE, { fl: true }); light(22.5, -14.5, 0.9);
    /* ---------- the lift and what is behind its doors ---------- */
    floor(-0.9, 2, LZ - 1.5, LZ + 1.5, iron, 0.006); slab(-0.9, 1.9, 2.6, 2.7, LZ - 1.5, LZ + 1.5, iron); for (const s of [-1, 1]) { const z = LZ + s * 1.5; slab(-0.9, 1.85, 0, 2.6, z - 0.06, z + 0.06, iron); addBox(0.5, z + s * 0.05, 1.4, 0.1, 0, 2.7); slab(-0.8, 1.8, 0.95, 1.01, z - s * 0.12 - 0.03, z - s * 0.12 + 0.03, iron) } lamp(0.5, 2.45, LZ, WHITE, 0.4, { size: 1.1, o: 0.35 });
    const door = x => { const L = []; for (const s of [-1, 1]) { const m = slab(x - 0.04, x + 0.04, 0.01, 2.32, Math.min(LZ, LZ + s * 1.24), Math.max(LZ, LZ + s * 1.24), iron, 0.5); ROOT.remove(m); m.userData.dyn = true; late.push(m); L.push([m, s]) } const b = addBox(x, LZ, 0.06, 1.25, 0, 2.4); b.nohole = true; b.mat = 'metal'; return { L, b, k: 0, want: 0 } }; HOSP.west = door(-0.98); HOSP.east = door(1.92);
    /* a narrow window in each leaf: the floors go by behind it */
    HOSP.win = new THREE.MeshBasicMaterial({ color: 0x05070a }); for (const [m, s] of HOSP.west.L) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.8, 0.2).translate(-0.935, 1.62, LZ + s * 0.42), HOSP.win); w.userData.dyn = true; m.add(w) }
    wall('z', -0.8, LZ - 1.5, LZ + 1.5, H, [[LZ - 1.22, LZ + 1.22, 2.3]], paint, { t: 0.14, box: false }); for (const s of [-1, 1]) slab(-1.0, -0.86, 0, 2.3, LZ + s * 1.36 - 0.14, LZ + s * 1.36 + 0.14, iron);
    floor(-12.5, -0.9, LZ - 1.5, LZ + 1.5, lino, 0.002); slab(-12.5, -0.9, 2.9, 3.1, LZ - 1.6, LZ + 1.6, ceil); wall('x', LZ - 1.65, -12.4, -0.9, H, [[-8.6, -6.6, 2.3]], paint, band); wall('x', LZ + 1.65, -12.4, -0.9, H, [[-6, -4, 2.3]], paint, band); room(-10, -5.4, -21.4, LZ - 1.8, 's', conc); room(-7.6, -3.2, LZ + 1.8, -11.8 + 0.6, 'n', conc);
    for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.visible = false; HOSP.floors.push({ g, lamps: [] }) } const F = HOSP.floors, fl = (n, x, k, col, o = {}) => F[n].lamps.push(lamp(x, 2.6, LZ, col, k, { size: 1.4, o: 0.4, on: false, ...o }));
    put('wheelchair', -7.6, -15.4, 1.2, { h: 1.05, to: F[0].g }); fl(0, -4, 0.5, WHITE, { fl: true }); fl(0, -10, 0.35, WHITE); put('cart', -3.2, -16.9, 0, { len: 0.84, to: F[1].g }); put('iv', -9.4, -14.6, 0, { h: 1.85, only: /material/, to: F[1].g }); fl(1, -4, 1, WHITE); fl(1, -9.5, 0.9, WHITE);
    put('trashbag', -9.9, -16.8, 0, { len: 0.9, to: F[2].g }); fl(2, -8.6, 1.4, [1, 0.5, 0.18], { fl: true }); fl(2, -3.5, 0.45, [1, 0.5, 0.18]); HOSP.fire = { x: -9.9, z: -16.7, y: 0.4, t: 0, acc: 0, s: 1.1 }; fl(3, -4, 0.16, RED, { fl: true }); fl(3, -10, 0.2, RED);
    /* ---------- the operating theatre ---------- */
    floor(-32, -12.5, -25, -7, lino); slab(-32, -12.5, 4.4, 4.6, -25, -7, ceil); wall('z', -12.5, -25, -7, 4.4, [[LZ - 1.4, LZ + 1.4, 2.6]], tile); wall('z', -32, -25, -7, 4.4, [], tile); wall('x', -25, -32, -12.5, 4.4, [[-24, -21.6, 2.3]], tile); wall('x', -7, -32, -12.5, 4.4, [[-21.4, -19, 2.3]], tile); room(-26, -19, -30, -25.2, 's', conc); room(-23, -17, -6.8, -2, 'n', conc);
    put('optable', -28.4, -20.8, 0.3, { h: 1.1, only: /Table|^material/ }); put('medset', -28.2, -10.2, -0.4, { h: 2.6 }); put('bed', -14.4, -21.4, Math.PI / 2, { len: 2.05 }); for (const [x, z, r] of [[-26.2, -23.7, 1.4], [-18.4, -23.8, 1.7], [-24.8, -7.9, 1.5], [-24.2, -20.4, 1.15], [-24.2, -11.2, 1.99]]) put('curtain', x, z, r, { h: 2.3 }); put('rack', -31.3, -12.4, Math.PI / 2, { h: 1.9 }); put('rack', -31.3, -18.8, Math.PI / 2, { h: 1.9 }); put('cart', -15, -23.8, 0.2, { len: 0.84 }); put('cart', -16.2, -8.1, 3, { len: 0.84 }); put('trolley', -30.6, -15.8, Math.PI / 2, { len: 1.9 }); put('iv', -31, -23.8, 1, { h: 1.9, only: /material/ }); put('iv', -13.4, -9, 1, { h: 1.9, only: /material/ });
    light(-16, -20.5, 0.8, WHITE, { y: 4.4 }); light(-16, -11.5, 0.8, WHITE, { y: 4.4 }); light(-28.5, -20, 0.7, WHITE, { y: 4.4, fl: true }); light(-28.5, -11.5, 0.7, WHITE, { y: 4.4 }); HOSP.big = lamp(-23.4, 3.1, LZ, [1, 0.97, 0.88], 2.3, { size: 3.2, o: 0.75 });
    /* notices on the walls */
    for (const [i, x, z, r, w] of [[4, 12.6, 17.83, Math.PI, 0.6], [3, 21.6, 17.83, Math.PI, 0.45], [3, 13.6, -5.83, 0, 0.45], [4, 20.4, -5.83, 0, 0.6], [4, 13.2, -6.17, Math.PI, 0.6], [3, 21.2, -6.17, Math.PI, 0.45], [3, 2.17, -13.6, Math.PI / 2, 0.45], [4, 25.83, -11.5, -Math.PI / 2, 0.7], [3, -2.6, LZ + 1.48, Math.PI, 0.45], [4, -10.8, LZ - 1.48, 0, 0.55]]) poster(ROOT, i, x, 1.72, z, r, w, w * 1.32);
    return ROOT });
  unifyWorld(out); bake(out); for (const o of [...K.dyn, ...late, ...HOSP.floors.map(f => f.g)]) out.add(o); mark(out, ["DON'T WAKE", 'THE WARD'], 12.9, 1.95, 18.16, 0, 2.8, { arrow: 1, shaky: 0.4 });
  { const w = K.norm('optable', /LAmp/); if (w) { w.scale.setScalar(1.6 / Math.max(w.userData.size.x, w.userData.size.z)); w.position.set(-23.4, 3, LZ); w.traverse(o => { o.userData.dyn = true }); out.add(w); HOSP.lamp = w } }
  { const w = K.norm('wheelchair'); if (w) { const g = new THREE.Group(); w.position.y = -0.5; g.add(w); g.scale.setScalar(1.05); g.visible = false; g.traverse(o => { o.userData.dyn = true }); out.add(g); HOSP.fm = g } }
  out.visible = false; S.add(out);
  regLevel('hospital', out, st, { dry: [-60, -60, 60, 60], hemi: 1.05, sky: 0xc4d6da, moon: 0.2, spec: 0.5, fog: 0x0a0f10, near: 12, far: 46, lamp: { I: 46, R: 12, col: [0.86, 0.96, 1], fill: 0.42 } }); K.settle(); return out }
