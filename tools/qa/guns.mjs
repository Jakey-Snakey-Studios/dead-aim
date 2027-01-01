/* How much of each held gun shows, with the cursor high, in the middle, low, left and right. One sheet, a row for each gun (rifle is the pistol).
   SOFT=1 W=1462 H=960 node tools/qa/guns.mjs <out.jpg> [level id]     VMD='{"hmg":[0.1,0.07,0]}' tries other drops without an edit */
import { chromium } from './card.mjs'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const T0 = Date.now(), ROOT = path.resolve(import.meta.dirname, '../..'), [OUTF, ID = 'hospital'] = process.argv.slice(2), W = +(process.env.W || 1462), H = +(process.env.H || 960);
const GUNS = (process.env.GUNS || 'rifle,shotgun,hmg').split(','), AT = [[0.5, 0.12], [0.5, 0.5], [0.5, 0.9], [0.1, 0.4], [0.9, 0.4]], shots = [], VMD = process.env.VMD ? JSON.parse(process.env.VMD) : null;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: process.env.SOFT ? ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] : ['--mute-audio', '--use-angle=d3d11'] });
try {
  const pg = await br.newPage({ viewport: { width: W, height: H } }); pg.on('pageerror', e => console.log('ERROR', e.message)); pg.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 400)));
  await pg.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let next = 0; window.requestAnimationFrame = f => raf(function g(t) { if (t < next) return raf(g); next = t + 100; f(t) }) });
  await pg.goto(`http://localhost:${srv.address().port}/beta/index.html`, { waitUntil: 'commit' }); await pg.waitForFunction(() => window.__ready, null, { timeout: 120000, polling: 250 });
  await pg.evaluate(async id => { __da.manual(true); await __da.start(__da.LEVELS.findIndex(l => l.id === id)) }, ID); await pg.waitForFunction(() => __da.G.state === 'play', null, { polling: 100, timeout: 120000 });
  /* STOP=n goes to that fight first (0 is the first) */ if (process.env.STOP) console.log('at', await pg.evaluate(n => { const D = __da, G = D.G; D.tick(1 / 60, false); D.jump(n); for (let i = 0; i < 990 && (i < 90 || G.phase !== 'stop'); i++) { D.P.hp = 5; D.tick(1 / 60, false) } for (let i = 0; i < 90; i++) { D.P.hp = 5; D.tick(1 / 60, false) } return G.stopNode ? G.stopNode.stop.name : G.phase }, +process.env.STOP));
  for (const g of GUNS) for (const [x, y] of AT) {
    const u = await pg.evaluate(({ g, x, y, VMD }) => { const D = __da; if (VMD) Object.assign(D.VMD, VMD); D.G.bot = false; if (D.GS.w !== g) D.setGun(g); if (D.P.hp < 4) D.P.hp = 5;
      for (let i = 0; i < 45; i++) { D.P.hp = 5; D.AIM.x = x * innerWidth; D.AIM.y = y * innerHeight; D.tick(1 / 60, false) } D.cam.updateMatrixWorld(true); D.draw(); return D.R.domElement.toDataURL('image/jpeg', 0.88) }, { g, x, y, VMD });
    shots.push([`${g} ${x},${y}`, u]) }
  const sh = await br.newPage({ viewport: { width: 1900, height: 400 } });
  await sh.setContent('<body style="margin:0;background:#111;color:#ddd;font:13px Arial;display:grid;grid-template-columns:repeat(5,1fr);gap:4px">' + shots.map(([n, u]) => `<div><img src="${u}" style="width:100%;display:block">${n}</div>`).join('') + '</body>');
  await sh.screenshot({ path: path.resolve(OUTF), type: 'jpeg', quality: 86, fullPage: true }); console.log(shots.length, 'pictures', ((Date.now() - T0) / 1000).toFixed(0) + ' s')
} catch (e) { console.log('FAILED', e.message.slice(0, 400)) } finally { await br.close(); srv.close() }
