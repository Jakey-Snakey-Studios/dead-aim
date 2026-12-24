// The shared look against the old picture on the same seeded moments, one copy at a time in video memory. Saves pictures and prints ms a frame for drawing only.
// node look.mjs <out dir> [order]   order: 0,1,0,1 (?look=0 is the old picture). ONLY=horde,block picks moments. Waits for a free card and an empty chair by itself (card.mjs).
import { chromium } from './card.mjs'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = path.resolve(process.argv[2] || 'shots'), ORDER = (process.argv[3] || '0,1').split(','); fs.mkdirSync(OUT, { recursive: true });
/* level id, stop, seconds of play there before the picture, held gun, blast in view */
const ALL = { block: ['hollis', 0, 4], horde: ['hollis', 4, 6, '', true], kitchen: ['diner', 1, 4], platform: ['subway', 1, 4, 'shotgun'], night: ['hordenight', 0, 14] };
const MOM = Object.entries(ALL).filter(([k]) => !process.env.ONLY || process.env.ONLY.split(',').includes(k));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }), errs = [];
const mid = l => { const s = [...l].sort((a, b) => a - b); return +s[s.length >> 1].toFixed(2) };
try {
  for (const [n, k] of ORDER.entries()) {
    const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } });
    pg.on('pageerror', e => errs.push(k + ': ' + e.message));
    pg.on('console', m => /error|warning/.test(m.type()) && !/404/.test(m.text()) && errs.push(k + ': ' + m.text().slice(0, 400)));
    await pg.goto(`http://localhost:${srv.address().port}/beta/index.html?look=${k}`);
    await pg.waitForFunction(() => window.__ready, null, { timeout: 90000 });
    if (!n) console.log('card', await pg.evaluate(() => { const g = __da.R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL) }));
    for (const [name, [id, stop, secs, gun, blast]] of MOM) {
      const li = await pg.evaluate(id => { const D = __da, li = D.LEVELS.findIndex(l => l.id === id); D.manual(false); D.G.botHuman = true; D.bot(true); D.start(li); return li }, id);
      await pg.waitForFunction(() => __da.G.state === 'play', null, { timeout: 60000 });
      const got = await pg.evaluate(async ({ stop, secs, gun, blast, seed }) => {
        const D = __da, G = D.G; D.manual(true);
        let a = seed; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
        const step = async (f, max) => { for (let i = 0; i < max && !f(i); i++) { D.P.hp = Math.max(D.P.hp, 5); D.tick(1 / 60, i % 120 === 119); if (i % 30 === 0) await new Promise(r => setTimeout(r, 0)) } };
        await step(() => G.stop >= stop && G.phase === 'stop', 60 * 240); const at = [G.stop, G.phase, G.state];
        if (gun) D.giveHeavy(gun);
        await step(i => i >= secs * 60, 99999);
        if (blast) {   /* the third nearest of the dead, so the fire is in view and not in the lens */
          const { explosion } = await import('./beta/src/fx.js'), far = e => Math.hypot(e.x - D.VIEW.x, e.z - D.VIEW.z), e = D.EN.filter(e => e.alive).sort((p, q) => far(p) - far(q))[2] || { x: D.VIEW.x, z: D.VIEW.z - 9 };
          explosion(e.x, e.z, 1, { loud: false }); await step(i => i >= 14, 99) }
        return { at, alive: D.EN.filter(e => e.alive).length, gun: D.GS.w } }, { stop, secs, gun, blast, seed: 777 + li * 10 + stop });
      await pg.evaluate(() => new Promise(r => requestAnimationFrame(() => { __da.R.shadowMap.needsUpdate = true; __da.draw(); requestAnimationFrame(r) })));
      if (ORDER.indexOf(k) === n) await pg.screenshot({ path: `${OUT}/${name}_${k === '0' ? 'old' : 'new'}.jpg`, type: 'jpeg', quality: 90 });
      const T = [];
      for (let i = 0; i < 10; i++) {
        T.push(await pg.evaluate(() => { const D = __da, g = D.R.getContext(), px = new Uint8Array(4), one = () => { D.R.shadowMap.needsUpdate = true; D.draw(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px) }; for (let i = 0; i < 4; i++) one(); const t = performance.now(); for (let i = 0; i < 8; i++) one(); return (performance.now() - t) / 8 }));
        await new Promise(r => setTimeout(r, 200)) }
      console.log(JSON.stringify({ pass: n + 1, look: k, name, ...got, ms: mid(T), best: +Math.min(...T).toFixed(2) })) }
    await pg.close(); await new Promise(r => setTimeout(r, 1500)) }
} catch (e) { console.log('FAILED', e.message.slice(0, 600)) }
finally { console.log('messages', JSON.stringify([...new Set(errs)].slice(0, 8))); await br.close(); srv.close() }
process.exit(0);
