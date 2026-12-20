// Horde Night load test (headless Edge on the RTX, muted). node hordestress.mjs <repo> [seconds] [width] [height] [out dir]
// Jumps to the last wave, stops the bot shooting and keeps the player alive, so the street fills to the adaptive cap.
// Every 5 s: cap, zombies alive and in front of the camera, frame rate, 95th percentile frame, draw calls and triangles of the world pass.
// Also lists the cover boxes the shot ray meets within 2.5 m of the Horde Night stop (a zombie standing there can't be hit).
import { chromium } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2], SECS = +(process.argv[3] || 60), W = +(process.argv[4] || 1920), H = +(process.argv[5] || 1080), OUT = process.argv[6] || '.';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p);
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errs = [];
try {
  const pg = await br.newPage({ viewport: { width: W, height: H } });
  pg.on('pageerror', e => errs.push('pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()) });
  await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction(() => window.__ready, null, { timeout: 150000 });
  const li = await pg.evaluate(() => __da.LEVELS.findIndex(l => l.id === 'hordenight'));
  /* the last wave only, everyone queued at once */
  await pg.evaluate(li => { const L = __da.LEVELS[li], bs = L.route[2].stop.beats; L._b = bs.slice(); bs.splice(0, bs.length, Object.assign({}, bs[bs.length - 1], { waves: [['horde', 600]], wait: 1 }));
    window.__ft = []; let l = performance.now(); (function f(t) { __ft.push(t - l); l = t; requestAnimationFrame(f) })(l); __da.bot(false); __da.start(li) }, li);
  await pg.waitForFunction(() => __da.G.state === 'play' && __da.G.phase === 'stop', null, { timeout: 60000 });
  console.log('cover near the stop', JSON.stringify(await pg.evaluate(() => import('./src/world.js').then(({ rayCover }) => { const out = [];
    for (let a = 0; a < 360; a += 15) { const dx = Math.sin(a * Math.PI / 180), dz = Math.cos(a * Math.PI / 180), c = rayCover(__da.cam.position.x, __da.cam.position.z, dx, dz, 2.5, 0.05);
      if (c) out.push({ deg: a, t: +c.t.toFixed(2), h: c.box.h, box: Object.fromEntries(Object.entries(c.box).filter(([k, v]) => typeof v !== 'object').map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v])) }) }
    return { cam: [+__da.cam.position.x.toFixed(2), +__da.cam.position.z.toFixed(2)], out } }))));
  const T = Date.now();
  while ((Date.now() - T) / 1000 < SECS) { await pg.waitForTimeout(5000);
    const s = await pg.evaluate(() => { const { G, EN, R, P, cam } = __da; P.hp = 100; const d = __ft.splice(0); d.sort((a, b) => a - b); const avg = d.reduce((a, b) => a + b, 0) / Math.max(1, d.length);
      const v = new cam.position.constructor(); let front = 0; for (const e of EN) if (e.alive) { v.set(e.x, 1.2, e.z).project(cam); if (v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) front++ }
      return { alive: EN.filter(e => e.alive).length, front, fps: +(1000 / avg).toFixed(0), p50: +(d[d.length >> 1] || 0).toFixed(1), p95: +(d[Math.floor(d.length * 0.95)] || 0).toFixed(1), worst: +(d[d.length - 1] || 0).toFixed(1) } });
    const cap = await pg.evaluate(() => import('./src/hordenight.js').then(m => m.HN.cap));
    const ri = await pg.evaluate(() => { const { R, S, cam } = __da; const ac = R.info.autoReset; R.info.autoReset = false; R.info.reset(); cam.layers.set(0); R.render(S, cam); const o = { calls: R.info.render.calls, tris: R.info.render.triangles }; R.info.autoReset = ac; return o });
    console.log(((Date.now() - T) / 1000).toFixed(0) + 's cap', cap, 'alive', s.alive, 'in view', s.front, 'fps', s.fps, 'p50', s.p50, 'p95', s.p95, 'worst', s.worst, 'world calls', ri.calls, 'tris', ri.tris);
  }
  await pg.screenshot({ path: path.join(OUT, 'hordestress-' + W + '.png') });
} catch (e) { console.log('error', e.message) } finally { console.log('errors', JSON.stringify(errs.slice(0, 8))); await br.close(); srv.close() }
