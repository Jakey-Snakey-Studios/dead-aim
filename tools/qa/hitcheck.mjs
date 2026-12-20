// Hit check: node tools/qa/hitcheck.mjs <repo> <level 0|1> <seconds>. Every ray at a head bone must score head; rays 0.55 m above must miss.
import { chromium } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
/* hit check: during play, aim a ray from the camera at each live zombie's head bone; it must score a head hit (and a ray 0.5 m above must miss) */
const LV = +(process.argv[3] || 0), SECS = +(process.argv[4] || 40);
const pg = await br.newPage({ viewport: { width: 1280, height: 720 } }); const log = []; pg.on('pageerror', e => log.push(e.message));
try { await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction(() => window.__ready, null, { timeout: 150000 });
  await pg.evaluate(LV => { __da.G.botHuman = true; __da.bot(true); __da.start(LV); window.__hc = {} }, LV); await pg.waitForFunction(() => __da.G.state === 'play');
  for (let i = 0; i < SECS * 4; i++) { await pg.waitForTimeout(250);
    await pg.evaluate(() => { const { EN, cam, bodyHit, headBone } = __da, H = window.__hc, o = cam.position.clone(), p = cam.position.clone();
      for (const e of EN) { if (!e.alive || e.type === 'boss') continue; const hb = headBone(e); if (!hb) continue; hb.getWorldPosition(p);
        const k = e.type + ':' + e.state + ((e.c.root.position.y || 0) > 0.05 ? ':lifted' : ''); const t = H[k] || (H[k] = { n: 0, head: 0, any: 0, over: 0 }); t.n++;
        const d = p.clone().sub(o); const r = bodyHit(e, o, d); if (r) { t.any++; if (r.head) t.head++ }
        const d2 = p.clone().setY(p.y + 0.55).sub(o); if (bodyHit(e, o, d2)) t.over++ } }) }
  console.log(JSON.stringify(await pg.evaluate(() => window.__hc)));
} catch (e) { console.log('error', e.message) } finally { console.log('log', JSON.stringify(log.slice(0, 4))); await br.close(); srv.close() }
