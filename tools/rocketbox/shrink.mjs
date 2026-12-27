/* The built Rocketbox dead, made small: full bodies for the PC (assets/hi) and thinned ones for touch (assets/lo). Clips live in assets/anim/rocketbox.bin.
   node tools/rocketbox/shrink.mjs <folder of built .glb> <a node_modules with @gltf-transform, meshoptimizer, sharp> <key,key,...> */
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs';
const [, , CAST, NM, KEYS] = process.argv, rq = createRequire(NM + '/x.js'), imp = n => import(pathToFileURL(rq.resolve(n)));
const { NodeIO } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'), F = await imp('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await imp('meshoptimizer'), sharp = (await imp('sharp')).default;
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const tris = d => d.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
/* the see-through part of a hair picture was black with stray bright dots, which bled into the strands when drawn small: spread the hair's own colour under it, and keep a trace of
   alpha there (far under the cut) so no tool throws that colour away again */
async function bleed(t) {
  const { data: d, info: { width: w, height: h } } = await sharp(t.getImage()).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), n = w * h; let has = new Uint8Array(n), sum = [0, 0, 0], c = 0;
  for (let i = 0; i < n; i++) if (d[i * 4 + 3] > 150) { has[i] = 1; c++; for (let k = 0; k < 3; k++) sum[k] += d[i * 4 + k] }
  for (let pass = 0; pass < 24; pass++) { const now = has.slice(); for (let i = 0; i < n; i++) { if (has[i]) continue; const x = i % w; let m = 0, r = 0, g = 0, b = 0;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && has[j]) { m++; r += d[j * 4]; g += d[j * 4 + 1]; b += d[j * 4 + 2] }
      if (m) { now[i] = 1; d[i * 4] = r / m; d[i * 4 + 1] = g / m; d[i * 4 + 2] = b / m } } has = now }
  for (let i = 0; i < n; i++) { if (!has[i]) for (let k = 0; k < 3; k++) d[i * 4 + k] = sum[k] / Math.max(1, c); d[i * 4 + 3] = Math.max(26, d[i * 4 + 3]) }
  t.setImage(await sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer()).setMimeType('image/png') }
for (const key of KEYS.split(',')) for (const [dir, px, gear] of [['hi', 1024, 512], ['lo', 512, 256]]) {
  const d = await io.read(`${CAST}/${key}.glb`), R = d.getRoot(); for (const a of R.listAnimations()) a.dispose();
  for (const m of R.listMaterials()) { const hair = /_hair$/.test(m.getName()); m.setMetallicFactor(0).setDoubleSided(hair).setAlphaMode(hair ? 'MASK' : 'OPAQUE'); if (hair) m.setAlphaCutoff(.42); if (dir === 'lo') m.setNormalTexture(null) }
  for (const m of R.listMaterials()) if (/_hair$/.test(m.getName())) await bleed(m.getBaseColorTexture());
  await d.transform(F.prune(), F.dedup(), F.weld()); if (dir === 'lo') await d.transform(F.simplify({ simplifier: MeshoptSimplifier, ratio: .42, error: .004, lockBorder: true }));
  /* a helmet or a stethoscope covers a tenth of the body: a quarter of the pixels is plenty */
  const T = (size, pattern) => F.textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88, resize: [size, size], pattern });
  for (const t of R.listTextures()) t.setURI((t.getName() || t.getURI() || 'x').replace(/\.\w+$/, '') + '.png');
  await d.transform(T(gear, /extra/), T(px, /^(?!.*(extra|_n))/), T(px / 2, /^(?!.*extra).*_n/), F.meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const f = `assets/${dir}/r_${key}.glb`; await io.write(f, d); console.log(f, Math.round(fs.statSync(f).size / 1024) + ' KB', tris(d) + ' tris', R.listTextures().map(t => t.getURI() + ' ' + t.getSize().join('x')).join(', ')) }
