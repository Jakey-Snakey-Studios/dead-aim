// Recorded sounds only (Sonniss GDC bundles from Jacob's Game Assets library; see CREDITS.md). Nothing is synthesised.
// 0.17.0 mix: every file is mono, normalised (-16 LUFS target, peaks under -1 dBFS) and preloaded at boot so the first
// shot plays at once. Groups play round-robin (never the same take twice in a row) with small pitch and level changes.
// Buses: sfx and ambience go through the Web Audio graph; music is an <audio> element. Big blasts duck the ambience
// and music for a moment, the way Helldivers-style shooters keep explosions on top.
import { CAM } from './core.js';
const AC = new (window.AudioContext || window.webkitAudioContext)();
const master = AC.createGain(); master.gain.value = 0.9;
// a gentle bus compressor keeps a 20-enemy fight from stacking into clipping
const comp = AC.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 6; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.18;
master.connect(comp).connect(AC.destination);
const sfxBus = AC.createGain(); sfxBus.gain.value = 0.55; sfxBus.connect(master);   // headroom: a full fight stays under the bus compressor
const ambBus = AC.createGain(); ambBus.gain.value = 1; ambBus.connect(master);
const BUF = {}, BED = {};
const G = {
  rifle: 6, tail: 4, shell: 4, boom: 2, hitstone: 3, hitmetal: 3, hitcar: 2, hitglass: 2, flesh: 4, gore: 5, goo: 4, rico: 3,
  bbody: 5, bhead: 4, bwood: 4, bstone: 5, bmetal: 4,  /* 0.27.0 bullet impacts (tools/impacts.py) */
  saiga: 3, fifty: 3, zmoan: 3, zdie: 2, rshriek: 2, agrowl: 2, roar: 2, bstep: 3, ashot: 2, splash: 2,
};
const ONE = ['shotgun', 'pump', 'rocket', 'pistol', 'reload', 'rack', 'pin', 'sub', 'adie1', 'dalert', 'dcharge', 'hurt', 'swish', 'ping', 'click', 'radio', 'crumble', 'jet', 'ship', 'ambcity', 'ambhum', 'ambfire', 'ambwind', 'train', 'ambrain', 'thunder', 'calarm', 'ambhorde', 'glassbreak', 'glasscrack'];
const NAMES = [...ONE, ...Object.entries(G).flatMap(([k, n]) => Array.from({ length: n }, (_, i) => k + (i + 1)))];
export const loadSfx = () => Promise.all(NAMES.map(n => fetch('sfx/' + n + '.mp3').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(d => BUF[n] = d).catch(() => {})));
const last = {}, recent = {};
function pick(n) { const k = G[n]; if (!k) return n; let i; do { i = 1 + (Math.random() * k | 0) } while (k > 1 && i === last[n]); last[n] = i; return n + i }
// live voices per group, kept as their end times: keeps a horde from turning into a wall of moans. 0.33.2: counted by end
// time, not by the 'ended' event, which Safari can drop when audio is interrupted (the count stuck and the group went silent)
const live = {};
const busy = n => { const a = live[n]; if (!a) return 0; const t = AC.currentTime; for (let i = a.length - 1; i >= 0; i--) if (a[i] <= t) a.splice(i, 1); return a.length };
// n: a file or a group name. x,z: world position (distance falloff, stereo pan by where it sits on screen).
// len: cut the take short with a quick fade (a minigun round is one crack, not the rifle's whole 0.6 s report)
export function snd(n, { vol = 1, rate = 1, det = 0.08, x = null, z = null, gap = 0.03, delay = 0, max = 0, bus = sfxBus, len = 0 } = {}) {
  if (AC.state !== 'running') return null;
  const now = AC.currentTime; if (recent[n] && now - recent[n] < gap) return null;
  if (max && busy(n) >= max) return null;
  const f = pick(n), b = BUF[f]; if (!b) return null; recent[n] = now;
  const s = AC.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random() - .5) * det);
  const g = AC.createGain(); let v = vol * (1 + (Math.random() - .5) * 0.18);   // about +/-0.8 dB per play
  let out = g;
  if (x !== null) { const dx = x - CAM.x, dz = z - CAM.z, d = Math.hypot(dx, dz);
    v *= 1 / (1 + Math.max(0, d - 6) * 0.07);                                    // gentle inverse falloff past 6 m
    if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = Math.max(-0.75, Math.min(0.75, dx / 20)); g.connect(p); out = p } }
  s.connect(g); out.connect(bus); g.gain.value = v;
  const t0 = now + delay, dur = len ? Math.min(len, b.duration / s.playbackRate.value) : b.duration / s.playbackRate.value;
  if (len) { g.gain.setValueAtTime(v, t0); g.gain.setValueAtTime(v, t0 + Math.max(0, dur - 0.035)); g.gain.linearRampToValueAtTime(0, t0 + dur); }
  (live[n] || (live[n] = [])).push(t0 + dur); s.onended = () => { try { out.disconnect() } catch (e) {} };
  if (AUDIO.log) AUDIO.log.push([AUDIO.t, f, +v.toFixed(3), +s.playbackRate.value.toFixed(3), out === g ? 0 : +out.pan.value.toFixed(2), delay, bus === ambBus ? 1 : 0]);
  s.start(t0); if (len) s.stop(t0 + dur + 0.01); return s;
}
// the rifle: a close mechanical crack, a body layer an octave down, and a distant street tail, each from a different take
export function gunshot(pistol) {
  /* 0.24.0 the .44: the Desert Eagle take, with a second one slowed under it for weight and the street answering */ if (pistol) { snd('pistol', { vol: 0.9, rate: 0.94, det: 0.05, gap: 0.02 }); snd('pistol', { vol: 0.5, rate: 0.6, det: 0.04, gap: 0, delay: 0.004 }); snd('tail', { vol: 0.42, delay: 0.02, gap: 0.05, rate: 0.95 }); return }
  snd('rifle', { vol: 0.85, det: 0.07, gap: 0.02 });
  snd('rifle', { vol: 0.45, rate: 0.62, det: 0.04, gap: 0, delay: 0.004 });  // 0.20.0: more body
  snd('tail', { vol: 0.42, det: 0.06, gap: 0.06, delay: 0.03 });
  if (Math.random() < 0.4) snd('shell', { vol: 0.32, det: 0.15, gap: 0.08, delay: 0.32 + Math.random() * 0.12 });
}
// 0.20.0 heavy weapons. Shotgun: the SPAS-12 blast and its pump (Pole Position). Heavy MG: the rifle takes slowed and
// thickened. 0.25.0: the auto shotgun is Dramatic Cat's Saiga-12, the .50 cal Pole Position's .50 calibre rifle, both recorded. Rocket: Pole Position's Warfare 2 RPG.
export function heavyShot(k) {
  if (k === 'shotgun') { snd('saiga', { vol: 0.8, det: 0.04, gap: 0.05 }); snd('rifle', { vol: 0.35, rate: 0.46, det: 0.04, gap: 0, delay: 0.003 }); snd('tail', { vol: 0.5, rate: 0.85, delay: 0.03, gap: 0.1 }); /* 0.27.0: auto shotgun, no pump */ duck(0.6, 0.4) }
  else if (k === 'hmg') { snd('fifty', { vol: 0.6, det: 0.05, gap: 0.02, len: 0.4, max: 6 }); snd('rifle', { vol: 0.45, rate: 0.46, det: 0.04, gap: 0, delay: 0.004 }); snd('tail', { vol: 0.45, rate: 0.8, det: 0.06, gap: 0.07, delay: 0.03 }); if (Math.random() < 0.5) snd('shell', { vol: 0.3, rate: 0.8, delay: 0.3 + Math.random() * 0.1, gap: 0.06 }) }
  // 0.33.2: every round is a short clipped crack (was the whole 0.6 s take with three voices allowed: about four sounds a second for
  // 25 rounds, uneven, and silent once the voice count stuck); a low layer and the street tail carry the roar
  else if (k === 'mini') { snd('rifle', { vol: 0.62, rate: 0.95, det: 0.1, gap: 0.035, len: 0.11, max: 6 }); snd('rifle', { vol: 0.3, rate: 0.55, det: 0.05, gap: 0, len: 0.16, max: 9, delay: 0.004 }); snd('tail', { vol: 0.3, rate: 0.9, gap: 0.16, delay: 0.02, max: 3 }) }
  else { snd('rocket', { vol: 1, det: 0.05, gap: 0.2 }); snd('tail', { vol: 0.5, rate: 0.6, delay: 0.05, gap: 0.2 }); duck(0.55, 0.6) }
}
// a bullet striking something: the surface decides the sound
/* 0.27.0 (Jacob: "bullet impact sounds need work"): each surface has its own layered takes, a head sounds different from a body, and every hit lands just after the shot instead of under it */
const SURF = { stone: ['bstone', 0.6], metal: ['bmetal', 0.6], car: ['bmetal', 0.65], glass: ['hitglass', 0.6], wood: ['bwood', 0.75], flesh: ['bbody', 0.95], head: ['bhead', 1], alien: ['goo', 0.5] };
export function impact(surf, x, z) { const [n, v] = SURF[surf] || SURF.stone, d = x == null ? 0 : Math.hypot(x - CAM.x, z - CAM.z); snd(n, { vol: v, x, z, gap: 0.045, max: 4, det: 0.12, delay: 0.035 + Math.min(0.06, d * 0.003) });
  if ((surf === 'stone' || surf === 'metal' || surf === 'car') && Math.random() < 0.16) snd('rico', { vol: 0.32, x, z, gap: 0.15, delay: 0.02 }) }
// explosions: the blast, a low distant layer, then everything else ducks under it for a beat
export function blastSound(x, z, big = 1) { snd('boom', { vol: 0.95 * big, x, z, gap: 0.05, det: 0.1 }); snd('sub', { vol: 0.7 * big, x, z, gap: 0.1, delay: 0.05 }); duck(0.35, 1.3) }
let duckK = 1;
export function duck(to = 0.35, hold = 1.2) { const t = AC.currentTime; ambBus.gain.cancelScheduledValues(t); ambBus.gain.setValueAtTime(ambBus.gain.value, t);
  ambBus.gain.linearRampToValueAtTime(to, t + 0.03); ambBus.gain.setTargetAtTime(1, t + hold * 0.4, hold * 0.35); duckK = to; duckT = performance.now() + hold * 400 }
let duckT = 0;

// ---------- ambience bed: a filtered distant city, wind gusts, crackling fires and the crash-site hum by position ----------
function loopOn(n, vol) { if (BED[n] || !BUF[n]) return; const s = AC.createBufferSource(); s.buffer = BUF[n]; s.loop = true; const g = AC.createGain(); g.gain.value = vol;
  s.connect(g).connect(ambBus); s.start(); BED[n] = { s, g } }
let gustT = 6;
export function ambience(on) {
  if (!on) { for (const k in BED) { try { BED[k].s.stop() } catch (e) {} } for (const k in BED) delete BED[k]; return }
  if (AC.state !== 'running') return;
  loopOn('ambcity', 0.55); loopOn('ambhum', 0); loopOn('ambfire', 0); loopOn('ambrain', 0);
}
/* 0.17.0 rain on the open street only: 0 to 1 */
export function rainBed(k) { if (BED.ambrain) BED.ambrain.g.gain.setTargetAtTime(k * 0.13, AC.currentTime, 0.4) }
/* 0.34.0 a sound a level keeps going for as long as it wants it (the crowd outside the hospital), 0 to 1 */
export function bed(n, k) { if (!k && !BED[n]) return; if (AC.state !== 'running') return; loopOn(n, 0); if (BED[n]) BED[n].g.gain.setTargetAtTime(k, AC.currentTime, 0.35) }
// called every frame: hum near the crash site, fire crackle near the nearest fire, the odd wind gust
export function stepAmbience(dt, fires, crash) {
  if (!BED.ambcity) { ambience(true); return }
  const t = AC.currentTime;
  if (BED.ambhum) { const d = Math.hypot(CAM.x - crash[0], CAM.z - crash[1]); BED.ambhum.g.gain.setTargetAtTime(Math.max(0, 1 - d / 26) * 0.7, t, 0.3) }
  if (BED.ambfire && fires) { let d = 1e9; for (const f of fires) { const e = Math.hypot(CAM.x - f.x, CAM.z - f.z) / (f.s || 1); if (e < d) d = e } BED.ambfire.g.gain.setTargetAtTime(Math.max(0, 1 - d / 14) * 0.45, t, 0.3) }
  gustT -= dt; if (gustT <= 0) { gustT = 7 + Math.random() * 9; snd('ambwind', { vol: 0.35, bus: ambBus, x: CAM.x + (Math.random() - 0.5) * 40, z: CAM.z, det: 0.2 }) }
}

// ---------- music: Holst, Mars, the Bringer of War (US Air Force Band recording, public domain), cut to start hot ----------
const TR = { fight: new Audio('music/mars_fight.mp3'), boss: new Audio('music/mars_boss.mp3') };
for (const a of Object.values(TR)) { a.loop = true; a.volume = 0; a.preload = 'none' }
/* 0.15.1 the music (3 MB) waits until the title is up, so it doesn't slow the first load */
export const preloadMusic = () => { for (const a of Object.values(TR)) a.preload = 'auto' };
let cur = null, want = 0.2, musicOn = true, paused = false;
export function music(name) { if (cur === TR[name]) return; const old = cur; cur = name ? TR[name] : null; if (cur) { cur.currentTime = 0; if (musicOn) cur.play().catch(() => {}) } fade(old, cur) }
let fading = null;
function fade(old, nu) { let t = 0; clearInterval(fading); fading = setInterval(() => { t += 0.05; if (old) old.volume = Math.max(0, want * (1 - t)); if (nu) nu.volume = Math.min(want, want * t); if (t >= 1) { clearInterval(fading); fading = null; if (old) old.pause() } }, 50) }
// music ducks with the ambience (HTML audio volume, so it follows on a 50 ms tick)
setInterval(() => { if (!cur || fading) return; const k = performance.now() < duckT ? 0.45 : 1; const v = want * k; cur.volume += (v - cur.volume) * 0.35 }, 50);
export function unlock() { if (paused || asleep || document.hidden) return; if (AC.state !== 'running') AC.resume(); if (cur && cur.paused && musicOn && !paused) cur.play().catch(() => {}) }
export function setMusicVol(v) { want = v; if (cur) cur.volume = v }
// 0.33.2: when the page is hidden (home screen, app switcher, lock) every sound stops, in any game state. Before, only a running
// mission paused the audio, so a tap on the pause menu woke it and the fire loop kept playing on the iPhone after leaving the game
let asleep = false;
export function sleepAudio(on) { asleep = on; if (on) { if (AC.state === 'running') AC.suspend(); for (const a of Object.values(TR)) a.pause() } }
// pause and settings (0.16.0): everything stops while paused; sound and music levels persist
export function pauseAudio(on) { paused = on; if (on) { if (AC.state === 'running') AC.suspend(); if (cur) cur.pause() } else if (!asleep && !document.hidden) { AC.resume(); if (cur && musicOn) cur.play().catch(() => {}) } }
export function setSfxVol(v) { master.gain.value = 0.9 * v }
export function setMusicOn(on) { musicOn = on; want = on ? 0.2 : 0; if (cur) { cur.volume = want; if (!on) cur.pause(); else if (!paused) cur.play().catch(() => {}) } }
export const AUDIO = { AC, BUF, NAMES, live, log: null, t: 0, bed: BED };
