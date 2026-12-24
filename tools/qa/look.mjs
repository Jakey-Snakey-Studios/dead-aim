// The shared look against the old picture on the very same frozen frame: play to a moment, stop, then draw it both ways in turn. Saves pictures and prints ms a frame for drawing only.
// node look.mjs <out dir>   ONLY=horde,block picks moments. Waits for a free card and an empty chair by itself (card.mjs).
// "Old" is the finishing pass off and every material marked JSS_RAW (no wear). For timing it draws into the same 4x smoothed 8-bit buffer, which costs what a smoothed canvas does.
import { chromium } from './card.mjs'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = path.resolve(process.argv[2] || 'shots'); fs.mkdirSync(OUT, { recursive: true });
/* level id, stop, seconds of play there before the picture, held gun, blast in view */
const ALL = { block: ['hollis', 0, 4], horde: ['hollis', 4, 6, '', true], kitchen: ['diner', 1, 4], platform: ['subway', 1, 4, 'shotgun'], night: ['hordenight', 0, 14] };
const MOM = Object.entries(ALL).filter(([k]) => !process.env.ONLY || process.env.ONLY.split(',').includes(k));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }), errs = [];
const mid = l => { const s = [...l].sort((a, b) => a - b); return +s[s.length >> 1].toFixed(2) };
try {
  const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } });
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => /error|warning/.test(m.type()) && !/404/.test(m.text()) && errs.push(m.text().slice(0, 400)));
  await pg.goto(`http://localhost:${srv.address().port}/beta/index.html`); await pg.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  console.log('card', await pg.evaluate(() => { const g = __da.R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL) }));
  await pg.evaluate(async () => { const D = __da, { PIC, VMR } = await import('./beta/src/core.js'); D.manual(true); D.G.botHuman = true; D.bot(true);
    window.__look = mode => { const on = mode !== 'old'; PIC.on = mode === 'new'; const seen = new Set();
      for (const s of [D.S, VMR.S, VMR.alt && VMR.alt.S]) if (s) s.traverse(o => { for (const m of [].concat(o.material || [])) { if (!m.defines || seen.has(m) || !('STANDARD' in m.defines)) continue; seen.add(m);
        if (on ? m.userData.__raw : !('JSS_RAW' in m.defines)) { if (on) { delete m.defines.JSS_RAW; delete m.userData.__raw } else { m.defines.JSS_RAW = ''; m.userData.__raw = true } m.needsUpdate = true } } }) };
    window.__one = () => { const g = D.R.getContext(), px = new Uint8Array(4); D.R.shadowMap.needsUpdate = true; if (!PIC.on) D.R.setRenderTarget(PIC.comp.renderTarget1); D.draw(); D.R.setRenderTarget(null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px) } });
  for (const [name, [id, stop, secs, gun, blast]] of MOM) {
    const got = await pg.evaluate(async ({ id, stop, secs, gun, blast }) => {
      const D = __da, G = D.G, { explosion } = await import('./beta/src/fx.js'); __look('new'); await D.start(D.LEVELS.findIndex(l => l.id === id));
      const step = async (f, max) => { for (let i = 0; i < max && !f(i); i++) { D.P.hp = Math.max(D.P.hp, 5); D.tick(1 / 60, i % 120 === 119); if (i % 30 === 0) await new Promise(r => setTimeout(r, 0)) } };
      await step(() => G.stop >= stop && G.phase === 'stop', 60 * 240); const at = [G.stop, G.phase, G.state];
      if (gun) D.giveHeavy(gun);
      await step(i => i >= secs * 60, 99999);
      if (blast) {   /* the third nearest of the dead, so the fire is in view and not in the lens */
        const far = e => Math.hypot(e.x - D.VIEW.x, e.z - D.VIEW.z), e = D.EN.filter(e => e.alive).sort((p, q) => far(p) - far(q))[2] || { x: D.VIEW.x, z: D.VIEW.z - 9 };
        explosion(e.x, e.z, 1, { loud: false }); await step(i => i >= 14, 99) }
      return { at, alive: D.EN.filter(e => e.alive).length, gun: D.GS.w } }, { id, stop, secs, gun, blast });
    await new Promise(r => setTimeout(r, 900));   /* the black card fades in real time */
    for (const mode of ['old', 'new']) {   /* straight to the canvas, whose edges are not smoothed while the look is on: judge surfaces and shadows here, not edges */
      await pg.evaluate(mode => new Promise(r => requestAnimationFrame(() => { __look(mode); for (let i = 0; i < 3; i++) { __da.R.shadowMap.needsUpdate = true; __da.draw() } requestAnimationFrame(r) })), mode);
      await pg.evaluate(() => new Promise(r => requestAnimationFrame(() => { __da.draw(); requestAnimationFrame(r) }))); await pg.screenshot({ path: `${OUT}/${name}_${mode}.jpg`, type: 'jpeg', quality: 90 }) }
    const M = ['old', 'wear', 'new'], T = { old: [], wear: [], new: [] };   /* wear: the surfaces only, no finishing pass */
    for (let n = 0; n < 15; n++) for (let j = 0; j < 3; j++) { const mode = M[(n + j) % 3];
      T[mode].push(await pg.evaluate(mode => { __look(mode); for (let i = 0; i < 5; i++) __one(); const t = performance.now(); for (let i = 0; i < 8; i++) __one(); return (performance.now() - t) / 8 }, mode)); await new Promise(r => setTimeout(r, 100)) }
    const diff = (a, b) => mid(T[a].map((v, i) => v - T[b][i]));
    console.log(JSON.stringify({ name, ...got, old: mid(T.old), new: mid(T.new), wholeLook: diff('new', 'old'), surfaces: diff('wear', 'old'), finish: diff('new', 'wear'), oldBest: +Math.min(...T.old).toFixed(2), newBest: +Math.min(...T.new).toFixed(2) })) }
} catch (e) { console.log('FAILED', e.message.slice(0, 600)) }
finally { console.log('messages', JSON.stringify([...new Set(errs)].slice(0, 8))); await br.close(); srv.close() }
process.exit(0);
