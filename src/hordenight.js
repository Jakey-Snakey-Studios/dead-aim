// 0.9.0 Horde Night (Jacob, Dec 20, 2026: Major Invasion's horde idea, "better in the FPS format"). A mode on the Block:
// ride to Hollis & 9th, 10 s to get ready (a crate in the street), then six waves that grow, each one down a single street.
// How many are on the street at once follows the frame time, Major Invasion's adaptive cap: it grows while 95% of frames
// stay under 18 ms and drops when they pass 24 ms. The horde itself is the instanced one in horde.js (3 draw calls).
import { TOUCH } from './core.js';

const MIN = TOUCH ? 40 : 80, MAX = TOUCH ? 120 : 260, START = TOUCH ? 60 : 140;
export const HN = { cap: START, wave: 0, waves: 0, ft: [], last: 0, acc: 0 };
export const hnCap = () => HN.cap;
export function hnReset() { HN.cap = START; HN.wave = 0; HN.ft.length = 0; HN.last = 0; HN.acc = 0 }
export function hnBeat(b) {
  const st = document.getElementById('st'), sl = document.getElementById('stL');
  if (b.prep) { sl.textContent = 'Horde Night'; st.textContent = 'Get Ready'; return }
  HN.wave = b.wave; sl.textContent = 'Horde Night'; st.textContent = 'Wave ' + b.wave + ' Of ' + HN.waves;
}
export function hnStep() {
  const now = performance.now(), d = HN.last ? now - HN.last : 0; HN.last = now;
  if (d <= 0 || d > 100) return;  // paused or a hitch from a tab switch: not a frame time
  HN.ft.push(d); HN.acc += d; if (HN.acc < 2000) return;
  const s = HN.ft.slice().sort((a, b) => a - b), p95 = s[Math.floor(s.length * 0.95)];
  if (p95 < 18) HN.cap = Math.min(MAX, HN.cap + 10); else if (p95 > 24) HN.cap = Math.max(MIN, HN.cap - 20);
  HN.ft.length = 0; HN.acc = 0;
}
