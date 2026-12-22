// Effects look the same at any frame rate: counts live glows and spray puffs at one frame rate. CPU rendering, nothing drawn.
// node glowrate.mjs <repo> <steps a second> [hook, default __da; Major Invasion is __mi]     run it at 60 and 165: the numbers must match
import { chromium } from 'playwright-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2], HZ = +process.argv[3], HOOK = process.argv[4] || '__da';
const M = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };
const srv = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'content-type': M[path.extname(p)] || 'application/octet-stream' }); r.end(d) }) });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const kill = setTimeout(() => { console.log(HOOK, HZ, 'time limit'); br.close().finally(() => process.exit(1)) }, 100000);
try { const pg = await br.newPage({ viewport: { width: 320, height: 180 } }); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(`http://127.0.0.1:${srv.address().port}/beta/index.html`); await pg.waitForFunction(() => window.__ready, null, { timeout: 80000 });
  await pg.evaluate(H => { const D = window[H]; D.G.manual = true; D.R.render = () => {}; H === '__da' ? D.start(0) : D.start() }, HOOK); await pg.waitForFunction(H => /play|drop/.test(window[H].G.state), HOOK, { timeout: 60000 });
  console.log(HOOK, HZ, JSON.stringify(await pg.evaluate(async ([H, hz]) => { const D = window[H], W = D.W, FX = D.FX || (await import('./beta/src/fx.js')).FX, dt = 1 / hz; let g = 0, p = 0, s = 0, on = 0;
    for (let i = 0; i < 12 * hz; i++) { D.P.hp = 1e6; const x = D.P.x, z = D.P.z; W.beacons = [[x, z - 8]]; const h = W.hydP[0]; h.spray = 3; D.tick(dt, false);
      if (i > 3 * hz) { s++; p += FX.puff.P.filter(o => Math.abs(o.x - h.x) < 3 && Math.abs(o.z - h.z) < 3).length; const b = FX.glow.P.filter(o => o.x === x && o.z === z - 8 && o.s0 === 7).length; if (b) { g += b; on++ } } }
    return { lightBarCopies: +(g / on).toFixed(2), sprayPuffs: +(p / s).toFixed(0), state: D.G.state } }, [HOOK, HZ])), 'errors', errs) } catch (e) { console.log(HOOK, HZ, 'FAIL', e.message.slice(0, 200)) } finally { clearTimeout(kill); await br.close(); srv.close() }
