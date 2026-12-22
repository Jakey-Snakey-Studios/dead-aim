// The mouse pointer must show on every menu, even with a drifting controller plugged in, and hide only in play.
// node tools/qa/pointer.mjs <repo> [page, default index.html]. Play is stepped by hand and not drawn, so it is light on the GPU.
import { chromium } from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(process.argv[2]), PAGE = process.argv[3] || 'index.html';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])), (e, d) => { if (e) { r.writeHead(404); return r.end() } r.writeHead(200, { 'Content-Type': MIME[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(d) })).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }); let bad = 0;
try { const pg = await br.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(() => { let n = 0; navigator.getGamepads = () => [{ index: 0, id: 'drifting pad', connected: true, mapping: 'standard', axes: [(n++ >> 3) & 1 ? .6 : -.6, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }] });
  await pg.goto(`http://localhost:${srv.address().port}/${PAGE}`); await pg.waitForFunction(() => window.__ready, null, { timeout: 50000, polling: 200 });
  const look = async (n, hide) => { await pg.waitForTimeout(350); const c = await pg.evaluate(() => [[320, 180], [15, 200]].map(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor)); const ok = c.every(v => (v === 'none') === hide); if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, c.join(' ')) };
  const play = async () => { await pg.evaluate(() => { __da.start(0); __da.manual(true) }); await pg.waitForFunction(() => __da.G.state === 'play', null, { polling: 100 }) };
  await look('title', false); await play(); await look('play', true);
  await pg.evaluate(() => __da.ui.pause()); await look('pause', false); await pg.evaluate(() => document.getElementById('pResume').click()); await look('resumed', true);
  await pg.evaluate(() => { __da.ui.pause(); document.getElementById('pQuit').click() }); await look('title after quit', false);
  await play(); await pg.evaluate(() => __da.ui.contScreen()); await look('continue', false); await pg.evaluate(() => __da.ui.endScreen(false)); await look('results', false);
  await pg.evaluate(() => document.getElementById('bMenu').click()); await play(); await pg.evaluate(() => __da.ui.tally()); await look('level tally', false);
  console.log(bad ? 'FAILED ' + bad : 'PASS', PAGE, errs) } catch (e) { bad++; console.log('error', e.message.slice(0, 200)) } finally { await br.close(); srv.close() }
process.exit(bad ? 1 : 0);
