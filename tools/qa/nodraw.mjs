/* For checks that only read the game's own numbers (who stands where, where the camera points): the page builds everything as usual but nothing is painted, so loading
   takes far less time and memory on the processor. Never use it for pictures or speed. DRAW=1 paints as usual (the way to look for a crash).
   A page that dies says so at once, with what the page itself was holding just before. */
export async function nodraw(pg, on = !process.env.DRAW) {
  if (on) await pg.addInitScript(() => { for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) if (WebGL2RenderingContext.prototype[k]) WebGL2RenderingContext.prototype[k] = () => {} });
  let last = 'nothing read yet'; const read = setInterval(async () => { try { last = await pg.evaluate(() => { const m = performance.memory, i = window.__da && __da.R.info.memory; return `${Math.round(performance.now() / 1000)} s, script ${Math.round(m.usedJSHeapSize / 1048576)} MB of ${Math.round(m.jsHeapSizeLimit / 1048576)}` + (i ? `, ${i.textures} pictures, ${i.geometries} shapes` : '') }) } catch {} }, 3000);
  pg.on('close', () => clearInterval(read)); pg.on('crash', () => { clearInterval(read); console.log('PAGE DIED. Last reading: ' + last) }); return () => { clearInterval(read); console.log('   memory: ' + last) } }
