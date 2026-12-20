// Hollis Street QA (headless Edge on the RTX, muted). See tools/qa/README.md.
import { chromium } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
/* stall hunter: the human-like bot plays a level; every beat is timed; a beat over 40 s dumps every live zombie (where, state, on screen, behind cover) */
const LV = +(process.argv[3] || 0), RUNS = +(process.argv[4] || 1), MAXS = +(process.argv[5] || 420);
const log = []; const pg = await br.newPage({ viewport: { width: 1280, height: 720 } }); pg.on('pageerror', e => log.push('pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error') log.push(m.text().slice(0, 160)) });
try { await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction(() => window.__ready, null, { timeout: 150000 });
  for (let run = 0; run < RUNS; run++) {
    await pg.evaluate(LV => { __da.G.botHuman = true; __da.bot(true); __da.start(LV) }, LV); await pg.waitForFunction(() => __da.G.state === 'play', null, { timeout: 60000 });
    let key = '', t0 = Date.now(), worst = 0, worstKey = '', dumped = false; const T = Date.now();
    while ((Date.now() - T) / 1000 < MAXS) { await pg.waitForTimeout(1000);
      const s = await pg.evaluate(() => { const { G, EN, cam } = __da; const v = new cam.position.constructor(); return { st: G.state, lv: G.lv, k: G.lv + ':' + G.stop + ':' + G.beat + ':' + G.phase, q: G.q.length, kills: G.kills, conts: G.conts,
        z: EN.filter(e => e.alive).map(e => { v.set(e.x, 1.2, e.z).project(cam); return [e.type, e.state, +e.x.toFixed(1), +e.z.toFixed(1), +v.x.toFixed(2), v.z < 1 ? 1 : 0, +(e.c && e.c.root ? e.c.root.position.y : 0).toFixed(2), e.lost || 0, e.re || 0] }) } });
      if (s.k !== key) { const dt = (Date.now() - t0) / 1000; if (dt > worst && key.endsWith('stop')) { worst = dt; worstKey = key } key = s.k; t0 = Date.now(); dumped = false }
      else if (!dumped && (Date.now() - t0) / 1000 > 40 && s.k.endsWith('stop')) { dumped = true; console.log('SLOW BEAT', s.k, 'q', s.q, JSON.stringify(s.z)) }
      if (s.st === 'end' || s.st === 'tally') { console.log('run', run, 'done', s.st, 'kills', s.kills, 'conts', s.conts, 'longest beat', worst.toFixed(0) + 's', worstKey, 'time', ((Date.now() - T) / 1000).toFixed(0) + 's'); break } }
    await pg.evaluate(() => { __da.G.state = 'title' }) }
} catch (e) { console.log('error', e.message) } finally { console.log('log', JSON.stringify(log.slice(0, 5))); await br.close(); srv.close() }
