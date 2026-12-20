// 0.9.0 Horde Night (Jacob, Dec 20, 2026: Major Invasion's horde idea, "better in the FPS format"). A mode on the Block:
// ride to Hollis & 9th, 10 s to get ready (a crate in the street), then six waves that grow, each one down a single street.
// How many are on the street at once follows the frame time (Major Invasion's adaptive cap). The game caps at 60 fps, and on a
// 120 to 165 Hz screen that cap spaces frames 16 to 24 ms apart however light the frame is, so the cap reads the median as well:
// it grows while the median frame is under 20 ms and 95% stay under 26 ms, and drops only on a real slowdown (median over 22 ms
// or 95% over 34 ms). The horde itself is the instanced one in horde.js (3 draw calls).
import { TOUCH, cam } from './core.js';
import { EN, P } from './actors.js';

const MIN = TOUCH ? 40 : 80, MAX = TOUCH ? 120 : 260, START = TOUCH ? 60 : 140;
export const HN = { cap: START, wave: 0, waves: 0, ft: [], last: 0, acc: 0 };
export const hnCap = () => HN.cap;
export function hnReset() { HN.cap = START; HN.wave = 0; HN.ft.length = 0; HN.last = 0; HN.acc = 0 }
export function hnBeat(b) {
  const st = document.getElementById('st'), sl = document.getElementById('stL');
  if (b.prep) { sl.textContent = 'Horde Night'; st.textContent = 'Get Ready'; return }
  HN.wave = b.wave; sl.textContent = 'Horde Night'; st.textContent = 'Wave ' + b.wave + ' Of ' + HN.waves;
}
/* The horde crowds right onto the camera, where a zombie is under the gun and can't be hit, and the wave never ends (found by the
   QA bot: one swiped for 25 s at 0.7 m). One that stays within 2.5 m for 5 s without losing health walks back in 7 m in front */
function standOff(dt) {
  const f = cam.matrixWorld.elements, fx = -f[8], fz = -f[10], fl = Math.hypot(fx, fz) || 1;
  for (const e of EN) { if (!e.alive || e.type === 'boss' || e.state === 'rise') continue;
    if (Math.hypot(e.x - P.x, e.z - P.z) > 2.5 || e.hp !== e.hnHp) { e.hnT = 0; e.hnHp = e.hp; continue }
    if ((e.hnT = (e.hnT || 0) + dt) < 5) continue;
    const a = (Math.random() - 0.5) * 0.8, ux = fx / fl, uz = fz / fl, c = Math.cos(a), s = Math.sin(a);
    e.x = P.x + (ux * c - uz * s) * 7; e.z = P.z + (ux * s + uz * c) * 7; e.vx = e.vz = 0; e.hnT = 0; if (e.c && e.c.root) e.c.root.position.set(e.x, 0, e.z) } }
export function hnStep(dt) {
  standOff(Math.min(0.1, dt || 0));
  const now = performance.now(), d = HN.last ? now - HN.last : 0; HN.last = now;
  if (d <= 0 || d > 100) return;  // paused or a hitch from a tab switch: not a frame time
  HN.ft.push(d); HN.acc += d; if (HN.acc < 2000) return;
  const s = HN.ft.slice().sort((a, b) => a - b), med = s[s.length >> 1], p95 = s[Math.floor(s.length * 0.95)];
  if (med < 20 && p95 < 26) HN.cap = Math.min(MAX, HN.cap + 10); else if (med > 22 || p95 > 34) HN.cap = Math.max(MIN, HN.cap - 20);
  HN.ft.length = 0; HN.acc = 0;
}
