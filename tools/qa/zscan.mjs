// Hollis Street QA (headless Edge on the RTX, muted). See tools/qa/README.md.
import { chromium as real } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
/* SOFT=1 runs on the processor; otherwise the card, through card.mjs. PAGE=beta/index.html scans the test page */ const SOFT = !!process.env.SOFT, PAGE = process.env.PAGE || 'index.html';
const br = await (SOFT ? real : (await import('./card.mjs')).chromium).launch({ channel: 'msedge', headless: true, args: SOFT ? ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] : ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
/* z-fight scan: from points along the rail, render the view twice with the camera nudged 1 mm and count pixels that flip colour
   (z-fighting flips whole pixels; real motion of 1 mm moves almost nothing). Saves a heat image per view. */
const LV = +(process.argv[3] || 0), TAG = process.argv[4] || 'z', OUT = process.argv[5] || 'zout'; fs.mkdirSync(OUT, { recursive: true });
const pg = await br.newPage({ viewport: SOFT ? { width: 800, height: 450 } : { width: 1280, height: 720 } }); const log = []; pg.on('pageerror', e => log.push(e.message));
try { await pg.goto(`http://localhost:${srv.address().port}/${PAGE}?look=0`); await pg.waitForFunction(() => window.__ready, null, { timeout: 150000 });
  await pg.evaluate(LV => __da.start(LV), LV); await pg.waitForFunction(() => __da.G.state === 'play'); await pg.waitForTimeout(800);
  const res = await pg.evaluate(() => { const { cam, draw, R, VM, ROUTE, EN, G } = __da; G.manual = true; for (const e of EN) { e.alive = false; if (e.c && e.c.root) e.c.root.visible = false }
    const C = document.createElement('canvas'), W = R.domElement.width, H = R.domElement.height; C.width = W; C.height = H; const x = C.getContext('2d', { willReadFrequently: true });
    const grab = () => { draw(); x.drawImage(R.domElement, 0, 0); return x.getImageData(0, 0, W, H).data };
    const views = []; for (let i = 0; i < ROUTE.length; i++) { const p = ROUTE[i].p, q = (ROUTE[i + 1] || ROUTE[i - 1]).p, sgn = ROUTE[i + 1] ? 1 : -1;
      views.push([p[0], p[1], p[0] + (q[0] - p[0]) * sgn * 5, p[1] + (q[1] - p[1]) * sgn * 5]);
      if (ROUTE[i].stop) for (const b of ROUTE[i].stop.beats) views.push([p[0], p[1], b.look[0], b.look[1]]) }
    VM.visible = false; const out = [];
    for (const [px, pz, lx, lz] of views) { let flips = 0; const heat = x.createImageData(W, H);
      for (const dd of [0.001, -0.0007]) { cam.position.set(px, 1.62, pz); cam.lookAt(lx, 1.4, lz); cam.updateMatrixWorld(); const A = grab();
        cam.position.set(px + dd, 1.62 + dd, pz + dd * 0.5); cam.updateMatrixWorld(); const B = grab();
        for (let i = 0; i < A.length; i += 4) { const d = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); if (d > 90) { flips++; heat.data[i] = 255; heat.data[i + 3] = 255 } else { heat.data[i] = A[i] * 0.4; heat.data[i + 1] = A[i + 1] * 0.4; heat.data[i + 2] = A[i + 2] * 0.4; heat.data[i + 3] = 255 } } }
      x.putImageData(heat, 0, 0); out.push({ v: [px, pz, lx, lz].map(n => +n.toFixed(1)), flips, img: C.toDataURL('image/jpeg', 0.7) }) }
    return out });
  let tot = 0; res.forEach((r, i) => { tot += r.flips; fs.writeFileSync(`${OUT}/${TAG}-${String(i).padStart(2, '0')}.jpg`, Buffer.from(r.img.split(',')[1], 'base64')); console.log(i, JSON.stringify(r.v), r.flips) }); console.log('TOTAL', tot);
} catch (e) { console.log('error', e.message) } finally { console.log('log', JSON.stringify(log.slice(0, 4))); await br.close(); srv.close() }
