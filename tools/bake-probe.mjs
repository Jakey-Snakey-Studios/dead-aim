// Bakes the street's reflection probe (assets/street/probe.bin) from the test page. Run after changing Hollis Street's props, lamps or sky:
//   node tools/bake-probe.mjs      needs tools/qa/node_modules (playwright-core) and a real GPU
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const ROOT = path.resolve(import.meta.dirname, '..'), { chromium } = createRequire(process.env.QA || ROOT + '/tools/qa/x.js')('playwright-core');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try { const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } });  /* keep this size: the lamp glows in the capture grow with the window, and 1080p is the look the game shipped with */
  await pg.goto(`http://localhost:${srv.address().port}/beta/index.html?probe=live&gfx=high`); await pg.waitForFunction(() => window.__ready, null, { timeout: 90000, polling: 200 });
  const b64 = await pg.evaluate(async () => { const m = Object.keys(JSON.parse(document.querySelector('script[type=importmap]').textContent).imports).find(k => k.endsWith('/look.js'));
    const { LOOK } = await import(new URL(m, document.baseURI).href), THREE = await import('three'), rt = LOOK.probeRT, w = rt.width, n = w * w, px = new Uint16Array(n * 4), o = new Uint8Array(n * 24);
    if (w !== 256) throw new Error('probe size ' + w);
    /* a loaded cube is read mirrored left to right compared with a captured one (three.js flipEnvMap), so faces +X and -X swap and every row is reversed */
    for (let f = 0; f < 6; f++) { __da.R.readRenderTargetPixels(rt, 0, 0, w, w, px, [1, 0, 2, 3, 4, 5][f]); const b = f * n * 4;
      for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const s = (y * w + w - 1 - x) * 4, i = b + y * w + x, c = [0, 1, 2].map(k => Math.max(0, THREE.DataUtils.fromHalfFloat(px[s + k]))), mx = Math.max(...c); if (mx < 1e-6) continue;
        let e = Math.floor(Math.log2(mx)) + 1; if (Math.round(mx / 2 ** (e - 8)) > 255) e++;
        for (let k = 0; k < 3; k++) o[i + n * k] = Math.round(c[k] / 2 ** (e - 8)); o[i + n * 3] = e + 128 } }
    let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s) });
  const z = zlib.gzipSync(Buffer.from(b64, 'base64'), { level: 9 }); fs.writeFileSync(ROOT + '/assets/street/probe.bin', z); console.log('probe.bin', z.length, 'bytes') }
finally { await br.close(); srv.close() }
