/* Opens the published page, presses Start with the mouse, lets the bot play in real time, then opens a second level, and lists every failed request.
   node livepage.mjs <picture folder> [address] [second level, hospital] [seconds in each, 16] */
import { chromium } from './card.mjs'; import fs from 'node:fs';
const OUT = process.argv[2] || 'shots', URL_ = process.argv[3] || 'https://jakey-snakey-studios.github.io/dead-aim/beta/', SECOND = process.argv[4] || 'hospital', SEC = +(process.argv[5] || 16); fs.mkdirSync(OUT, { recursive: true });
/* SOFT=1 runs on the processor, small and slow, and leaves the card alone */ const SOFT = !!process.env.SOFT;
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', ...(SOFT ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] : ['--use-angle=d3d11', '--ignore-gpu-blocklist']),'--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }), bad = [], T0 = Date.now(), sec = () => ((Date.now() - T0) / 1000).toFixed(1) + ' s'; let files = 0;
try {
  const pg = await br.newPage({ viewport: SOFT ? { width: 800, height: 450 } : { width: 1920, height: 1080 } });
  pg.on('pageerror', e => bad.push('ERROR ' + e.message)); pg.on('console', m => m.type() === 'error' && bad.push(m.text().slice(0, 300)));
  pg.on('response', r => { files++; if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()) }); pg.on('requestfailed', q => bad.push('failed ' + q.url() + ' ' + (q.failure() || {}).errorText));
  await pg.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); /* 60 a second */ let next = 0, now = -1; window.requestAnimationFrame = f => raf(function g(t) { if (t < next && t !== now) return raf(g); if (t !== now) { now = t; next = t + 16 } f(t) }) });
  await pg.goto(URL_ + '?c=' + Date.now(), { waitUntil: 'commit' }); await pg.waitForFunction(() => window.__ready, null, { timeout: 120000, polling: 250 });
  console.log('ready after', sec(), 'files', files, await pg.evaluate(() => { const g = __da.R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return [...new Set([...document.documentElement.outerHTML.matchAll(/game\.js\?v=([\d.]+)/g)].map(m => m[1]))].join() + ' ' + (e && g.getParameter(e.UNMASKED_RENDERER_WEBGL)) }));
  await pg.waitForSelector('#bPlay', { state: 'visible', timeout: 30000 }); await pg.screenshot({ path: OUT + '/0_title.jpg', type: 'jpeg', quality: 80 });
  const play = async name => { const who = new Set(); for (let i = 0; i < SEC / 2; i++) { await pg.waitForTimeout(2000);
    const s = await pg.evaluate(() => { const D = __da; D.P.hp = Math.max(D.P.hp, 5); return { who: D.EN.map(e => e.key || e.type), phase: D.G.phase, score: D.P.score ?? D.G.score } }); s.who.forEach(w => who.add(w));
    await pg.screenshot({ path: `${OUT}/${name}_${i}.jpg`, type: 'jpeg', quality: 80 }); if (i % 4 === 3) console.log(' ', sec(), name, JSON.stringify({ phase: s.phase, score: s.score })) } console.log(name, 'met:', [...who].join(' ')) };
  await pg.click('#bPlay'); await pg.waitForTimeout(500); await pg.evaluate(() => { __da.G.botHuman = true; __da.bot(true) }); await play('1_start');
  await pg.evaluate(async id => { const D = __da; await D.start(D.LEVELS.findIndex(l => l.id === id)); D.bot(true) }, SECOND); await play('2_' + SECOND);
} catch (e) { console.log('FAILED', e.message.slice(0, 600)) } finally { console.log('files', files, 'problems', JSON.stringify([...new Set(bad)])); await br.close() }
process.exit(0);
