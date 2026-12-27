/* Does the game load, and which step takes the time? Drawn in software, so it needs no graphics card: the times are only for comparing steps.
   node boot.mjs [seconds, 100] [page, beta/index.html] */
import { chromium } from './card.mjs'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '../..'), MAX = +(process.argv[2] || 100) * 1000, PAGE = process.argv[3] || 'beta/index.html';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] }), T0 = Date.now(), sec = () => ((Date.now() - T0) / 1000).toFixed(1) + ' s', open = new Set(); let files = 0;
try {
  const pg = await br.newPage({ viewport: { width: 480, height: 270 } }); if (process.env.SHIM === 'old') await pg.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let next = 0; window.requestAnimationFrame = f => raf(function g(t) { if (t < next) return raf(g); next = t + 16; f(t) }) });
  if (process.env.SHIM === 'new') await pg.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let next = 0, now = -1; window.requestAnimationFrame = f => raf(function g(t) { if (t < next && t !== now) return raf(g); if (t !== now) { now = t; next = t + 16 } f(t) }) });
  pg.on('pageerror', e => console.log(sec(), 'ERROR', e.message)); pg.on('console', m => /error|warning/.test(m.type()) && console.log(sec(), m.type(), m.text().slice(0, 300)));
  pg.on('request', q => { open.add(q.url()); files++ }); for (const n of ['requestfinished', 'requestfailed']) pg.on(n, q => open.delete(q.url()));
  pg.on('response', r => r.status() >= 400 && console.log(sec(), r.status(), new URL(r.url()).pathname));
  await pg.addInitScript(() => { window.__log = []; const T = performance.now(); let last = ''; const see = () => { const l = document.getElementById('ld'), s = l ? l.textContent.trim().slice(0, 60) : ''; if (s && s !== last) { __log.push([+((performance.now() - T) / 1000).toFixed(1), s]); last = s } }; new MutationObserver(see).observe(document, { subtree: true, childList: true, characterData: true });
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.duration > 1500) __log.push([+(e.startTime / 1000).toFixed(1), 'page frozen for ' + (e.duration / 1000).toFixed(1) + ' s']) }).observe({ entryTypes: ['longtask'] }) });
  await pg.goto(`http://localhost:${srv.address().port}/${PAGE}`, { waitUntil: 'commit' });
  const ok = await pg.waitForFunction(() => window.__ready, null, { timeout: MAX, polling: process.env.POLL || 250 }).then(() => true, () => false);
  console.log(ok ? 'READY' : 'NOT READY', 'after', sec(), 'files asked for', files, 'still open', open.size, [...open].slice(0, 8).map(u => new URL(u).pathname).join(' '));
  const log = await Promise.race([pg.evaluate(() => __log), new Promise(r => setTimeout(() => r('the page does not answer'), 8000))]); for (const l of Array.isArray(log) ? log.filter((x, i, a) => !/^\D*\d+ ?%/.test(x[1]) || i % 5 === 0 || i > a.length - 4) : [log]) console.log(' ', String(l));
} catch (e) { console.log('FAILED', e.message.slice(0, 400)) } finally { await br.close(); srv.close() }
process.exit(0);
