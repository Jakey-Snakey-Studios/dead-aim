// Hollis Street QA (headless Edge on the RTX, muted). See tools/qa/README.md.
import { chromium } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const [LV, px, pz, lx, lz, sx, sy] = process.argv.slice(3).map(Number);
const pg = await br.newPage({ viewport: { width: 1280, height: 720 } });
try { await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction(() => window.__ready, null, { timeout: 150000 });
  await pg.evaluate(LV => __da.start(LV), LV); await pg.waitForFunction(() => __da.G.state === 'play'); await pg.waitForTimeout(500);
  const out = await pg.evaluate(async a => { const T = await import('three'); const { cam, S, G } = __da; G.manual = true; cam.position.set(a[0], 1.62, a[1]); cam.lookAt(a[2], 1.4, a[3]); cam.updateMatrixWorld();
    const rc = new T.Raycaster(); const res = [];
    for (const [dx, dy] of [[0, 0], [0, 3], [0, -3]]) { rc.setFromCamera(new T.Vector2((a[4] + dx) / 1280 * 2 - 1, -((a[5] + dy) / 720) * 2 + 1), cam);
      const hits = rc.intersectObjects(S.children, true).filter(h => h.object.visible !== false && h.object.isMesh).slice(0, 4);
      res.push(hits.map(h => [h.object.name || h.object.parent?.name || '?', h.object.material?.customProgramCacheKey?.() || h.object.material?.name || '', +h.distance.toFixed(4), +h.point.y.toFixed(4), h.object.material?.polygonOffset ? h.object.material.polygonOffsetFactor : 0, h.object.renderOrder])) }
    return res }, [px, pz, lx, lz, sx, sy]);
  for (const r of out) console.log(JSON.stringify(r));
} catch (e) { console.log('error', e.message) } finally { await br.close(); srv.close() }
