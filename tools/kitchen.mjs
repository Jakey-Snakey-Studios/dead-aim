/* Hollis Street 0.26.0: kitchen props from Poly Haven (CC0), already in the asset library. node tools/kitchen.mjs */
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { createRequire } from 'node:module'; import fs from 'node:fs';
const GT = process.env.GT || 'C:/Users/jayda/Downloads/Claude/repos/mech-storm/tools/node_modules', rq = createRequire(GT + '/x.js'), im = n => import(pathToFileURL(rq.resolve(n)));
const { NodeIO } = await im('@gltf-transform/core'), { ALL_EXTENSIONS } = await im('@gltf-transform/extensions'), F = await im('@gltf-transform/functions'), sharp = (await im('sharp')).default, MO = await im('meshoptimizer');
await MO.MeshoptEncoder.ready; await MO.MeshoptSimplifier.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MO.MeshoptEncoder });
const SRC = 'C:/Users/jayda/Downloads/Game Assets/Models/Poly Haven/', OUT = path.resolve(import.meta.dirname, '../assets/diner/');
for (const [s, f, o, keep] of [['korean_fire_extinguisher_01', 'korean_fire_extinguisher_01_1k', 'extinguisher', 0.35], ['wine_bottles_01', 'wine_bottles_01_1k', 'bottles', 0.4], ['ceramic_pot', 'ceramic_pot_1k', 'crock', 0.4]]) {
  const d = await io.read(SRC + s + '/' + f + '.gltf'); await d.transform(F.prune(), F.dedup(), F.weld(), F.simplify({ simplifier: MO.MeshoptSimplifier, ratio: keep, error: 0.004 }), F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 85 }), F.meshopt({ encoder: MO.MeshoptEncoder, level: 'medium' }));
  const p = OUT + '/' + o + '.glb'; await io.write(p, d); let t = 0; for (const m of d.getRoot().listMeshes()) for (const q of m.listPrimitives()) t += q.getIndices().getCount() / 3; const b = F.getBounds(d.getRoot().listScenes()[0]);
  console.log(o, (fs.statSync(p).size / 1e3 | 0) + ' KB', t + ' faces', d.getRoot().listNodes().map(n => n.getName()).join(','), b.max.map((v, i) => (v - b.min[i]).toFixed(2)).join('x')) }
