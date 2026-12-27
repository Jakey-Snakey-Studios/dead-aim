/* Does a stage come back clean? Plays into Reception until the glass is down, restarts, quits to the title, starts another stage and comes back.
   SOFT=1 node tools/qa/again.mjs */
import { chromium } from './card.mjs'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '../..'), SOFT = !!process.env.SOFT;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: SOFT ? ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] : ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), log = []; let bad = 0;
const ok = (n, v, note = '') => { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + n + ' ' + note) };
try {
  const pg = await br.newPage({ viewport: { width: 640, height: 360 } }); pg.on('pageerror', e => log.push('ERROR ' + e.message));
  await pg.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let next = 0; window.requestAnimationFrame = f => raf(function g(t) { if (t < next) return raf(g); next = t + 100; f(t) }) });
  await pg.goto(`http://localhost:${srv.address().port}/beta/index.html?look=0`, { waitUntil: 'commit' }); await pg.waitForFunction(() => window.__ready, null, { timeout: 150000, polling: 250 });
  const start = async id => { await pg.evaluate(async id => { __da.manual(true); await __da.start(__da.LEVELS.findIndex(l => l.id === id)) }, id); await pg.waitForFunction(() => __da.G.state === 'play', null, { polling: 100, timeout: 120000 }) };
  const run = n => pg.evaluate(n => { const D = __da, G = D.G; for (let i = 0; i < n && G.state === 'play'; i++) { G.bot = i % 60 < 30; if (!G.bot) G.botFire = false; if (D.P.hp < 4) D.P.hp = 5; D.tick(1 / 60, false) } }, n);
  const look = () => pg.evaluate(() => { const D = __da, H = D.HOSP; return { crowd: D.G.stays.filter(q => q.s.own).length, waiting: D.G.stays.filter(q => q.s.own && !q.out && q.e.alive).length, whole: H.panes.filter(p => p.whole).length, shut: H.panes.filter(p => p.box && p.box.shut).length, cracks: +Math.max(...H.panes.map(p => p.cr)).toFixed(2), alive: D.EN.filter(e => e.alive).length } });
  await start('hospital'); await run(120); const a = await look(); ok('first start: the crowd is outside and the glass is whole', a.crowd > 20 && a.waiting === a.crowd && a.whole === 5 && a.shut === 5, JSON.stringify(a));
  await pg.evaluate(() => __da.jump(2)); await run(1500); const b = await look(); ok('Reception: the glass came down', b.whole === 0 && b.shut === 0, JSON.stringify(b));
  await start('hospital'); await run(120); const c = await look(); ok('restart: everything is back', c.crowd === a.crowd && c.waiting === a.waiting && c.whole === 5 && c.shut === 5 && c.cracks < 0.2, JSON.stringify(c));
  await pg.evaluate(() => document.getElementById('pQuit').onclick()); ok('quit: nobody is left', await pg.evaluate(() => __da.G.state === 'title' && !__da.EN.some(e => e.alive && e.stay)));
  await start('hollis'); await run(300); ok('another stage: none of the crowd came along', await pg.evaluate(() => !__da.EN.some(e => e.alive && e.stay && e.stay.own)));
  await start('hospital'); await run(120); const d = await look(); ok('and back again', d.waiting === a.waiting && d.whole === 5, JSON.stringify(d));
} catch (e) { bad++; console.log('FAILED', e.message.slice(0, 500)) } finally { console.log('page log', JSON.stringify([...new Set(log)].slice(0, 6))); await br.close(); srv.close() } process.exitCode = bad || log.length ? 1 : 0;
