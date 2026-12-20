// Hollis Street PC check (headless Edge on the RTX, muted). See tools/qa/README.md.
// node pcbench.mjs <repo> [play seconds] [out dir]
// 1) desktop tier at 1920x1080: GPU string, pixel ratio, shadow map, anisotropy, haze, then bot play with frame rate and frame time
// 2) screenshots of the title and the HUD at 1920x1080 and 2560x1440
// 3) the touch tier (?tier=touch, iPad size, touch on) still loads and keeps its budget
import { chromium } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2], SECS = +(process.argv[3] || 40), OUT = process.argv[4] || '.';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p);
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const URL = q => `http://localhost:${srv.address().port}/index.html${q || ''}`;
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const info = () => { const { R, S, cam } = __da; const gl = R.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); let shadow = 0, aniso = 0;
  S.traverse(o => { if (o.isDirectionalLight && o.castShadow) shadow = o.shadow.mapSize.x; const m = o.material; if (m && !aniso) for (const k of [].concat(m)) if (k.map && k.map.anisotropy > 1) aniso = k.map.anisotropy });
  return { gpu: x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?', touch: document.documentElement.classList.contains('touch'), pr: R.getPixelRatio(), canvas: R.domElement.width + 'x' + R.domElement.height,
    shadow, aniso, fog: S.fog ? [S.fog.near, S.fog.far] : null, far: cam.far } };
const errs = [];
async function page(q, vp, touch) { const ctx = await br.newContext({ viewport: vp, hasTouch: !!touch, isMobile: false }); const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(q + ' pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(q + ' console ' + m.text()) });
  await pg.goto(URL(q)); await pg.waitForFunction(() => window.__ready, null, { timeout: 150000 }); return { ctx, pg } }
try {
  // 1) desktop high tier, bot play, frame rate
  let { ctx, pg } = await page('', { width: 1920, height: 1080 });
  await pg.screenshot({ path: path.join(OUT, 'pc-title-1080.png') });
  await pg.evaluate(() => { __da.G.botHuman = true; __da.bot(true); __da.start(0) }); await pg.waitForFunction(() => __da.G.state === 'play', null, { timeout: 60000 });
  await pg.waitForTimeout(4000);
  console.log('desktop', JSON.stringify(await pg.evaluate(info)));
  const fr = await pg.evaluate(S => new Promise(res => { const d = []; let last = performance.now(); const t0 = last;
    (function f(t) { d.push(t - last); last = t; if (t - t0 < S * 1000) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const avg = d.reduce((a, b) => a + b, 0) / d.length;
      res({ frames: d.length, fps: +(1000 / avg).toFixed(1), p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), p99: +d[Math.floor(d.length * 0.99)].toFixed(1), worst: +d[d.length - 1].toFixed(1), pr: __da.R.getPixelRatio(), calls: __da.R.info.render.calls, tris: __da.R.info.render.triangles, state: __da.G.state }) } })(last) }), SECS);
  console.log('play', JSON.stringify(fr));
  await pg.screenshot({ path: path.join(OUT, 'pc-hud-1080.png') }); await ctx.close();
  // 2) 2560x1440 layout
  ({ ctx, pg } = await page('', { width: 2560, height: 1440 }));
  await pg.screenshot({ path: path.join(OUT, 'pc-title-1440.png') });
  await pg.evaluate(() => { __da.G.botHuman = true; __da.bot(true); __da.start(0) }); await pg.waitForFunction(() => __da.G.state === 'play', null, { timeout: 60000 }); await pg.waitForTimeout(5000);
  await pg.screenshot({ path: path.join(OUT, 'pc-hud-1440.png') }); await ctx.close();
  // 3) touch tier still loads and keeps its budget
  ({ ctx, pg } = await page('?tier=touch', { width: 1180, height: 820 }, true));
  await pg.evaluate(() => { __da.bot(true); __da.start(0) }); await pg.waitForFunction(() => __da.G.state === 'play', null, { timeout: 60000 }); await pg.waitForTimeout(4000);
  console.log('touch', JSON.stringify(await pg.evaluate(info)));
  await pg.screenshot({ path: path.join(OUT, 'touch-hud-ipad.png') }); await ctx.close();
} catch (e) { console.log('error', e.message) } finally { console.log('errors', JSON.stringify(errs.slice(0, 8))); await br.close(); srv.close() }
