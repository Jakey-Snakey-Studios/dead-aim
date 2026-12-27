/* Who appears out of thin air? The bot plays each stage while every zombie is watched from your eye, 30 times a second.
   SOFT=1 node tools/qa/pops.mjs <level id..>     SOFT=1 runs on the processor (nothing is drawn); without it, on the card through card.mjs
   MADE    it was put down in plain view, upright          FADE    it faded in while you could see it
   MOVED   it was picked up and put somewhere you can see   GONE    it vanished in plain view
   A body rising from under the water, over a ledge, up from a seat or off the floor is a real way in and is not counted. */
import { chromium } from './card.mjs'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '../..'), SOFT = !!process.env.SOFT, IDS = process.argv.slice(2), CAP = +(process.env.CAP || 100) * 1000;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(process.env.SRC && u.startsWith('/beta/') ? process.env.SRC : ROOT, u); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: SOFT ? ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] : ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), log = []; let bad = 0;
try {
  const pg = await br.newPage({ viewport: { width: 960, height: 540 } }); pg.on('pageerror', e => log.push('ERROR ' + e.message)); pg.on('response', r => { if (r.status() >= 400) log.push(r.status() + ' ' + new URL(r.url()).pathname) });
  await pg.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let next = 0; window.requestAnimationFrame = f => raf(function g(t) { if (t < next) return raf(g); next = t + 100; f(t) }) });
  await pg.goto(`http://localhost:${srv.address().port}/beta/index.html?look=0`, { waitUntil: 'commit' }); await pg.waitForFunction(() => window.__ready, null, { timeout: 150000, polling: 250 });
  for (const id of IDS) {
    const T0 = Date.now(); await pg.evaluate(async id => { __da.manual(true); await __da.start(__da.LEVELS.findIndex(l => l.id === id)) }, id); await pg.waitForFunction(() => __da.G.state === 'play', null, { polling: 100, timeout: 120000 });
    await pg.evaluate(() => {
      const D = __da, G = D.G, out = window.OUT = [], seen = new Map(), r1 = v => +v.toFixed(1), V = D.cam.position.constructor, q = new V(); let f = 0; window.N = 0;
      /* a drawn curtain hides whoever is behind it (rounds go through it, so stopAt does not count it) */ const cloth = (c, x, z) => D.W.boxes.some(b => { if (!b.on || b.mat !== 'cloth') return false; let a = 0, k = 1; for (const [o, d, m, h] of [[c.x, x - c.x, b.cx, b.hx], [c.z, z - c.z, b.cz, b.hz]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(o - m) > h) return false; continue } const p = (m - h - o) / d, q = (m + h - o) / d; a = Math.max(a, Math.min(p, q)); k = Math.min(k, Math.max(p, q)) } return a <= k });
      const vis = e => { if (!e.c.root.visible) return false; const y0 = e.c.root.position.y; if (y0 < -0.8 || e.sit > 0.5) return false; const c = D.cam.position;
        for (const h of [1.55, 1.1]) { q.set(e.x, y0 + h, e.z).project(D.cam); if (q.z >= 1 || Math.abs(q.x) > 0.97 || Math.abs(q.y) > 1) continue; const dx = e.x - c.x, dy = y0 + h - c.y, dz = e.z - c.z, d = Math.hypot(dx, dy, dz), s = D.stopAt({ x: c.x, y: c.y, z: c.z }, { x: dx / d, y: dy / d, z: dz / d }, false); if (!cloth(c, e.x, e.z) && s.stopT > d - 0.35 && !(s.post && s.post.t < d - 0.35)) return true } return false };
      const say = (k, e, o) => { const s = G.phase === 'stop' && G.stopNode ? G.stopNode.stop.name + ' ' + (G.beat + 1) : 'walk after stop ' + (G.stop + 1); out.push([k, s, e.type + (e.scr ? ' (screamer)' : ''), r1(e.x), r1(e.z), r1(Math.hypot(e.x - D.P.x, e.z - D.P.z)), e.way || '', o || '']) };
      window.RUN = n => { for (let i = 0; i < n && G.state === 'play'; i++) { f++; G.bot = f % 60 < 14; if (!G.bot) G.botFire = false; if (D.P.hp < 4) D.P.hp = 5; D.tick(1 / 60, false); if (f % 2) continue; D.cam.updateMatrixWorld(true); D.cam.matrixWorldInverse.copy(D.cam.matrixWorld).invert();
          for (const e of D.EN) { let s = seen.get(e); if (!s) { seen.set(e, s = { f, x: e.x, z: e.z, v: false }); if (e.alive) window.N++ }
            if (!e.alive) { if (s.v && !e.c.root.visible && !s.g && e.dead < 6.2 && e.dead >= 6) { s.g = 1; say('GONE', e) } continue }
            const lying = (e.state === 'rise' || e.lie) && !(e.stay && e.stay.k !== 'lie' && e.stay.k !== 'bed') && !e.entr || e.cl || e.out || f <= 4, v = vis(e), hop = Math.hypot(e.x - s.x, e.z - s.z);
            if (v && !lying) { if (!s.k && f - s.f <= 4) { s.k = 1; say('MADE', e) } if (hop > 1.1) say('MOVED', e, 'from ' + r1(s.x) + ',' + r1(s.z)); if (e.shT !== undefined && e.shT < 0.9 && !s.fd) { s.fd = 1; if (!s.k) say('FADE', e) } }
            s.x = e.x; s.z = e.z; s.v = v } }
        return [G.state, G.phase, G.stop, f] } });
    let r; do { r = await pg.evaluate(() => RUN(300)) } while (r[0] === 'play' && r[1] !== 'done' && Date.now() - T0 < CAP);
    const [L, N] = await pg.evaluate(() => [OUT, N]), by = {}; for (const l of L) { const k = l[1].padEnd(26) + l[0].padEnd(6) + l[2]; (by[k] ||= []).push(`${l[3]},${l[4]} (${l[5]} m${l[6] ? ' ' + l[6] : ''})${l[7] ? ' ' + l[7] : ''}`) }
    bad += L.length; console.log(`\n== ${id}: ${r[1] === 'done' ? 'finished' : `got to stop ${r[2] + 1} (${r[0]})`} in ${(r[3] / 60).toFixed(0)} s of play (${((Date.now() - T0) / 1000).toFixed(0)} s real). ${N} zombies, ${L.length} appeared or vanished in plain view`);
    for (const [k, v] of Object.entries(by)) console.log('  ' + k + '  x' + v.length + '  ' + v.slice(0, 5).join('  ')) }
} catch (e) { bad++; console.log('FAILED', e.message.slice(0, 500)) } finally { console.log('page log', JSON.stringify([...new Set(log)].slice(0, 6))); await br.close(); srv.close() } process.exitCode = bad ? 1 : 0;
