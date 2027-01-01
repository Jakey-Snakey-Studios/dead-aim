/* Does anything stand in the way? For each stage: props on the line you ride, and ways in that zombies cannot walk from. Nothing is drawn.
   SOFT=1 node tools/qa/ways.mjs <level id..> */
import { nodraw } from './nodraw.mjs'; import { chromium } from './card.mjs'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '../..'), IDS = process.argv.slice(2), T0 = Date.now(); let bad = 0;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: process.env.SOFT ? ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] : ['--mute-audio', '--use-angle=d3d11'] });
try {
  const pg = await br.newPage({ viewport: { width: 640, height: 360 } }); pg.on('pageerror', e => console.log('ERROR', e.message)); pg.on('response', r => { if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname) });
  await pg.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let next = 0; window.requestAnimationFrame = f => raf(function g(t) { if (t < next) return raf(g); next = t + 100; f(t) }) });
  await nodraw(pg, !!process.env.SOFT && !process.env.DRAW); await pg.goto(`http://localhost:${srv.address().port}/beta/index.html?look=0`, { waitUntil: 'commit' }); await pg.waitForFunction(() => window.__ready, null, { timeout: 60000, polling: 250 });
  for (const id of IDS) {
    await pg.evaluate(async id => { __da.manual(true); await __da.start(__da.LEVELS.findIndex(l => l.id === id)) }, id); await pg.waitForFunction(() => __da.G.state === 'play', null, { polling: 100, timeout: 60000 });
    const L = await pg.evaluate(() => {
      const D = __da, R = D.ROUTE, out = [], N = 80, r = v => +v.toFixed(1), cell = (x, z) => Math.floor(x + 40) + Math.floor(z + 40) * N; D.tick(1 / 60, false);
      const inside = (b, x, z, m) => { const dx = x - b.cx, dz = z - b.cz, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; return Math.abs(lx) < b.hx + m && Math.abs(lz) < b.hz + m };
      const hit = (x, z, w) => { for (const b of D.W.boxes) if (b.on && !b.ramp && b.h > 0.3 && inside(b, x, z, 0.25)) out.push(['IN YOUR WAY', w, 'box ' + r(b.cx) + ',' + r(b.cz) + ' ' + r(b.hx * 2) + 'x' + r(b.hz * 2) + ' h' + r(b.h) + (b.climb ? ' climb' : '')].join('  ')) };
      for (let i = 1; i < R.length; i++) { const a = R[i - 1].p, b = R[i].p, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3); for (let k = 0; k <= n; k++) hit(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, 'leg ' + i) }
      for (const s of R) if (s.stop) for (const [i, b] of s.stop.beats.entries()) {
        const w = s.stop.name + ' ' + (i + 1), l = Math.hypot(b.look[0] - s.p[0], b.look[1] - s.p[1]) || 1, st = b.step || 0, px = s.p[0] + (b.look[0] - s.p[0]) / l * st, pz = s.p[1] + (b.look[1] - s.p[1]) / l * st; hit(px, pz, w + ' where you stand');
        /* everywhere a body can walk to from where you stand */
        const seen = new Uint8Array(N * N), q = [[Math.floor(px) + 0.5, Math.floor(pz) + 0.5]]; seen[cell(px, pz)] = 1;
        while (q.length) { const [x, z] = q.pop(); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Z = z + dz; if (Math.abs(X) > 39 || Math.abs(Z) > 39 || seen[cell(X, Z)] || D.blocked(X, Z)) continue; seen[cell(X, Z)] = 1; q.push([X, Z]) } }
        for (const f of Array.isArray(b.from) ? b.from : []) { if (/ledge|roof|seat/.test(f[2] || '')) continue; const at = f.slice(0, 3).join(','); if (D.blocked(f[0], f[1])) out.push('STANDS IN SOMETHING  ' + w + '  ' + at); else if (!seen[cell(f[0], f[1])]) out.push('NO WAY FROM  ' + w + '  ' + at) } }
      return [...new Set(out)] });
    bad += L.length; console.log(`== ${id}: ${L.length} (${((Date.now() - T0) / 1000).toFixed(0)} s)`); for (const l of L.slice(0, 40)) console.log('  ' + l) }
} catch (e) { bad++; console.log('FAILED', e.message.slice(0, 400)) } finally { await br.close(); srv.close() }
process.exitCode = bad ? 1 : 0;
