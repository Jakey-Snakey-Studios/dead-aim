// Horde Night check (headless Edge on the RTX, muted). node hordenight.mjs <repo> [max seconds] [width] [height] [out dir]
// The human-like bot plays Horde Night. Every 5 s: wave, adaptive cap, zombies alive, frame rate, 95th percentile frame, draw calls, triangles.
// Pass: the night ends (end screen), no page errors, no beat over 90 s, and the cap settles above its floor on the RTX.
import { chromium } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2], MAXS = +(process.argv[3] || 540), W = +(process.argv[4] || 1920), H = +(process.argv[5] || 1080), OUT = process.argv[6] || '.';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p);
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errs = [];
try {
  const pg = await br.newPage({ viewport: { width: W, height: H } });
  pg.on('pageerror', e => errs.push('pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()) });
  await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction(() => window.__ready, null, { timeout: 150000 });
  const li = await pg.evaluate(() => __da.LEVELS.findIndex(l => l.id === 'hordenight')); if (li < 0) throw new Error('no Horde Night level');
  await pg.evaluate(li => { window.__ft = []; let l = performance.now(); (function f(t) { __ft.push(t - l); l = t; requestAnimationFrame(f) })(l); __da.G.botHuman = true; __da.bot(true); __da.start(li) }, li);
  await pg.waitForFunction(() => __da.G.state === 'play', null, { timeout: 60000 });
  const T = Date.now(); let key = '', t0 = Date.now(), worst = 0, shot = 0;
  while ((Date.now() - T) / 1000 < MAXS) { await pg.waitForTimeout(5000);
    const s = await pg.evaluate(() => { const { G, EN, R, LEVELS } = __da, d = __ft.splice(0); d.sort((a, b) => a - b); const avg = d.reduce((a, b) => a + b, 0) / Math.max(1, d.length);
      const hn = LEVELS[G.lv].beat && document.getElementById('st').textContent;
      return { st: G.state, k: G.stop + ':' + G.beat + ':' + G.phase, wave: hn, alive: EN.filter(e => e.alive).length, q: G.q.length, fps: +(1000 / avg).toFixed(0), p95: +(d[Math.floor(d.length * 0.95)] || 0).toFixed(1),
        calls: R.info.render.calls, tris: R.info.render.triangles, kills: G.kills, score: G.score, hp: __da.P.hp, conts: G.conts } });
    const cap = await pg.evaluate(() => import('./src/hordenight.js').then(m => m.HN.cap).catch(() => -1));
    if (s.k === key && (Date.now() - t0) / 1000 > 25 && s.q === 0 && s.alive > 0 && s.alive < 6) console.log('STUCK', JSON.stringify(await pg.evaluate(() => { const { EN, VIEW, cam } = __da, v = new cam.position.constructor();
      return EN.filter(e => e.alive).map(e => { v.set(e.x, 1.2, e.z).project(cam); return { type: e.type, state: e.state, x: +e.x.toFixed(1), z: +e.z.toFixed(1), y: +((e.c && e.c.root.position.y) || 0).toFixed(1), d: +Math.hypot(e.x - VIEW.x, e.z - VIEW.z).toFixed(1), sx: +v.x.toFixed(2), sy: +v.y.toFixed(2), front: v.z < 1, vis: !!(e.c && e.c.root.visible), hp: e.hp, lost: e.lost, stuck: e.stuck, re: e.re } }) })));
    if (s.k !== key) { worst = Math.max(worst, (Date.now() - t0) / 1000); key = s.k; t0 = Date.now() }
    console.log(((Date.now() - T) / 1000).toFixed(0) + 's', s.wave, 'cap', cap, 'alive', s.alive, 'queued', s.q, 'fps', s.fps, 'p95', s.p95 + 'ms', 'calls', s.calls, 'tris', s.tris, 'kills', s.kills, 'hp', s.hp, 'conts', s.conts, s.st);
    if (s.alive > 120 && shot < 2) { shot++; await pg.screenshot({ path: path.join(OUT, 'hordenight-' + W + '-' + shot + '.png') }) }
    if (s.st === 'end') { console.log('END', JSON.stringify(s), 'longest beat', worst.toFixed(0) + 's', 'time', ((Date.now() - T) / 1000).toFixed(0) + 's'); await pg.screenshot({ path: path.join(OUT, 'hordenight-end.png') }); break }
  }
} catch (e) { console.log('error', e.message) } finally { console.log('errors', JSON.stringify(errs.slice(0, 8))); await br.close(); srv.close() }
