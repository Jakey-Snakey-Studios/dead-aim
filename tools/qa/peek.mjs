/* A look inside: starts a stage, plays to a stop, then prints what an expression gives every half second. Nothing is drawn.
   SOFT=1 node tools/qa/peek.mjs <level id> <stop number> "<expression over D (= __da), G, EN>" [seconds]   GUN=0 keeps the bot from shooting at that stop */
import { chromium } from './card.mjs'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '../..'), [ID, STOP, EXPR, SEC = '12'] = process.argv.slice(2), T0 = Date.now(), CAP = +(process.env.CAP || 70) * 1000;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: process.env.SOFT ? ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] : ['--mute-audio', '--use-angle=d3d11'] });
try {
  const pg = await br.newPage({ viewport: { width: 960, height: 540 } }); pg.on('pageerror', e => console.log('ERROR', e.message));
  await pg.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let next = 0; window.requestAnimationFrame = f => raf(function g(t) { if (t < next) return raf(g); next = t + 100; f(t) }) });
  await pg.goto(`http://localhost:${srv.address().port}/beta/index.html?look=0`, { waitUntil: 'commit' }); await pg.waitForFunction(() => window.__ready, null, { timeout: 60000, polling: 250 });
  await pg.evaluate(async id => { __da.manual(true); await __da.start(__da.LEVELS.findIndex(l => l.id === id)) }, ID); await pg.waitForFunction(() => __da.G.state === 'play', null, { polling: 100, timeout: 60000 });  await pg.evaluate(n => { if (n > 1) __da.jump(n - 1) }, +STOP);
  const run = (n, stop, gun, x) => pg.evaluate(({ n, stop, gun, x }) => { const D = __da, G = D.G, EN = D.EN; window.FF ||= 0;
    for (let i = 0; i < n && G.state === 'play'; i++) { FF++; const at = G.phase === 'stop' && G.stop >= stop - 1; if (x === null && at) return 'at'; G.bot = FF % 60 < 40 && (gun || !at); if (!G.bot) G.botFire = false; if (D.P.hp < 4) D.P.hp = 5; D.tick(1 / 60, false) }
    return x === null ? G.state : JSON.stringify(eval(x)) }, { n, stop, gun, x });
  let r; do r = await run(300, +STOP, true, null); while (r === 'play' && Date.now() - T0 < CAP); console.log(r, ((Date.now() - T0) / 1000).toFixed(0) + ' s');
  for (let i = 0; i < +SEC * 2 && Date.now() - T0 < CAP; i++) console.log(((i + 1) / 2).toFixed(1), await run(30, +STOP, process.env.GUN !== '0', EXPR))
} catch (e) { console.log('FAILED', e.message.slice(0, 400)) } finally { await br.close(); srv.close() }
