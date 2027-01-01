/* Who appears out of thin air? The bot plays each stage while every zombie is watched from your eye, 30 times a second.
   SOFT=1 node tools/qa/pops.mjs <level id..>     SOFT=1 runs on the processor (nothing is drawn); without it, on the card through card.mjs
   MADE    it was put down in plain view, upright          FADE    it faded in while you could see it
   MOVED   it was picked up and put somewhere you can see   GONE    it vanished in plain view
   A body rising from under the water, over a ledge, up from a seat or off the floor is a real way in and is not counted. */
import { nodraw } from './nodraw.mjs'; import { chromium } from './card.mjs'; import { watcher, report } from './watch.mjs'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '../..'), SOFT = !!process.env.SOFT, IDS = process.argv.slice(2), CAP = +(process.env.CAP || 100) * 1000;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(process.env.SRC && u.startsWith('/beta/') ? process.env.SRC : ROOT, u); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: SOFT ? ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] : ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), log = []; let bad = 0;
try {
  const pg = await br.newPage({ viewport: { width: 960, height: 540 } }); pg.on('pageerror', e => log.push('ERROR ' + e.message)); pg.on('response', r => { if (r.status() >= 400) log.push(r.status() + ' ' + new URL(r.url()).pathname) });
  await pg.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let next = 0; window.requestAnimationFrame = f => raf(function g(t) { if (t < next) return raf(g); next = t + 100; f(t) }) });
  await nodraw(pg, !!process.env.SOFT && !process.env.DRAW); await pg.goto(`http://localhost:${srv.address().port}/beta/index.html?look=0`, { waitUntil: 'commit' }); await pg.waitForFunction(() => window.__ready, null, { timeout: 150000, polling: 250 });
  for (const id of IDS) {
    const T0 = Date.now(); await pg.evaluate(async id => { __da.manual(true); await __da.start(__da.LEVELS.findIndex(l => l.id === id)) }, id); await pg.waitForFunction(() => __da.G.state === 'play', null, { polling: 100, timeout: 120000 });
    await pg.evaluate(watcher); await pg.evaluate(() => { let f = 0; const D = __da, G = D.G; window.RUN = n => { for (let i = 0; i < n && G.state === 'play'; i++) { f++; G.bot = f % 60 < 14; if (!G.bot) G.botFire = false; if (D.P.hp < 4) D.P.hp = 5; D.tick(1 / 60, false); WATCH() } return [G.state, G.phase, G.stop, f] } });
    let r; do { r = await pg.evaluate(() => RUN(300)) } while (r[0] === 'play' && r[1] !== 'done' && Date.now() - T0 < CAP);
    const [L, N] = await pg.evaluate(() => [OUT, N]);
    bad += L.length; console.log(`\n== ${id}: ${r[1] === 'done' ? 'finished' : `got to stop ${r[2] + 1} (${r[0]})`} in ${(r[3] / 60).toFixed(0)} s of play (${((Date.now() - T0) / 1000).toFixed(0)} s real). ${N} zombies, ${L.length} appeared or vanished in plain view`);
    if (L.length) console.log(report(L)) }
} catch (e) { bad++; console.log('FAILED', e.message.slice(0, 500)) } finally { console.log('page log', JSON.stringify([...new Set(log)].slice(0, 6))); await br.close(); srv.close() } process.exitCode = bad ? 1 : 0;
