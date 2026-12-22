// Same game speed at any frame rate: steps the game by hand at 60 and 165 steps a second and compares. CPU rendering, nothing drawn.
// node fpsrate.mjs <repo> [page, default beta/index.html]
import { chromium } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2], PAGE = process.argv[3] || 'beta/index.html';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d) }) });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const run = async hz => { const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { const pg = await br.newPage({ viewport: { width: 320, height: 180 } }); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(`http://127.0.0.1:${srv.address().port}/${PAGE}`); await pg.waitForFunction(() => window.__ready, null, { timeout: 200000 });
    await pg.evaluate(() => { __da.manual(true); __da.start(0) }); await pg.waitForFunction(() => __da.G.state === 'play', null, { timeout: 60000 });
    const out = await pg.evaluate(hz => { const D = __da, dt = 1 / hz, st = s => { for (let i = 0, n = Math.round(s * hz); i < n; i++) D.tick(dt, false) }; const o = { hz };
      let hits = 0, shots = 0, hp = D.P.hp = 1e6; D.AIM.down = true; const GS = D.GS; let m = GS.mag = 1e6; st(10); o.shots10s = m - GS.mag; D.AIM.down = false;
      /* no shooting from here: ground speed of every zombie on the move, and damage taken, over 90 s */
      const V = {}, T = 90, h0 = D.P.hp = 1e6; for (let i = 0, n = T * 5; i < n; i++) { const was = D.EN.filter(e => e.alive).map(e => [e, e.x, e.z]); st(0.2);
        for (const [e, x, z] of was) if (e.alive) { const d = Math.hypot(e.x - x, e.z - z) / 0.2; if (d > 0.3 && d < 12) { const v = V[e.type] = V[e.type] || [0, 0]; v[0] += d; v[1]++ } } }
      o.speed = Object.fromEntries(Object.entries(V).map(([k, v]) => [k, +(v[0] / v[1]).toFixed(2) + ' m/s (' + v[1] + ')'])); o.damagePer10s = +((h0 - D.P.hp) / T * 10).toFixed(1); o.state = D.G.state; return o }, hz);
    out.errors = errs; return out } finally { await br.close() } };
try { const jobs = []; for (let k = 0; k < 2; k++) jobs.push(run(60), run(165)); for (const r of await Promise.allSettled(jobs)) console.log(r.status === 'fulfilled' ? JSON.stringify(r.value) : 'FAIL ' + r.reason.message) } finally { srv.close() }
