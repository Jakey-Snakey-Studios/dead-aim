/* What a frame costs on the card, fight by fight, at 1920x1080 (the bot plays, at most 60 frames a second). The aim is 10 ms or less.
   node tools/qa/speed.mjs <level id:stop:seconds> ...   (stop 0 is the first)   SRC=<folder holding beta/> times another build
   Each frame is stepped, drawn and waited for, so the number is the whole frame. The card runs at low clocks under a cap, so real play is the same or quicker. */
import { chromium } from './card.mjs'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(process.env.SRC && u.startsWith('/beta/') ? process.env.SRC : ROOT, u); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
let br; const log = [];
try { br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
  const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } }); pg.on('pageerror', e => log.push('ERROR ' + e.message));
  await pg.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let next = 0; window.requestAnimationFrame = f => raf(function g(t) { if (t < next - 1) return raf(g); next = t + 16.6; f(t) }) });
  await pg.goto(`http://localhost:${srv.address().port}/beta/index.html?look=0`, { waitUntil: 'commit' }); await pg.waitForFunction(() => window.__ready, null, { timeout: 150000, polling: 250 });
  const gpu = await pg.evaluate(() => { const g = __da.R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x.UNMASKED_RENDERER_WEBGL) }); console.log(gpu); if (!/NVIDIA/i.test(gpu)) throw new Error('not on the RTX');
  let cur = '';
  for (const a of process.argv.slice(2)) { const [id, n, sec] = a.split(':');
    if (cur !== id) { await pg.evaluate(async id => { __da.manual(true); await __da.start(__da.LEVELS.findIndex(l => l.id === id)) }, id); await pg.waitForFunction(() => __da.G.state === 'play', null, { polling: 100, timeout: 120000 }); cur = id }
    console.log(await pg.evaluate(({ n, sec, id }) => new Promise(done => { const D = __da, G = D.G, gl = D.R.getContext(), px = new Uint8Array(4), T = []; let i = 0, most = 0; if (n > 0) D.jump(n);
      const fr = () => { i++; G.bot = i % 60 < 14; if (!G.bot) G.botFire = false; if (D.P.hp < 4) D.P.hp = 5; const t = performance.now(); D.tick(1 / 60, true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 30) T.push(performance.now() - t); most = Math.max(most, D.EN.filter(e => e.alive).length);
        if (i < sec * 60 && G.state === 'play') requestAnimationFrame(fr); else { T.sort((a, b) => a - b); const q = k => T[Math.min(T.length - 1, T.length * k | 0)].toFixed(1); done(`${id} stop ${n}: middle ${q(0.5)} ms, 95 in 100 under ${q(0.95)}, 99 in 100 under ${q(0.99)}, worst ${q(1)}, up to ${most} alive, ${T.length} frames, now at stop ${G.stop} fight ${G.beat}`) } }; requestAnimationFrame(fr) }), { n: +n, sec: +sec, id })) }
} catch (e) { console.log('FAILED', e.message.slice(0, 500)); process.exitCode = 1 } finally { console.log('page log', JSON.stringify([...new Set(log)].slice(0, 6))); if (br) await br.close(); srv.close() }
