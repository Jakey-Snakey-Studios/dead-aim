/* PC versions of the four street zombies: the full library meshes and 1024 px maps, clips left out (they come from assets/lo and zombies.bin).
   node tools/retarget/zombies-hi.mjs <Meshy "Major Invasion" folder> <Copzombie .glb> <a node_modules with @gltf-transform, meshoptimizer, sharp> */
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs';
const [, , MESHY, COP, NM] = process.argv, rq = createRequire(NM + '/x.js'), imp = n => import(pathToFileURL(rq.resolve(n)));
const { NodeIO } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'), F = await imp('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder } = await imp('meshoptimizer'), sharp = (await imp('sharp')).default;
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }); fs.mkdirSync('assets/hi', { recursive: true });
for (const [key, file] of [['worker', MESHY + '/zombie_worker.glb'], ['officer', MESHY + '/zombie_officer.glb'], ['runner', MESHY + '/zombie_runner.glb'], ['cop', COP]]) {
  const d = await io.read(file), R = d.getRoot(); for (const a of R.listAnimations()) a.dispose();
  for (const n of R.listNodes()) if (n.getName().startsWith('mixamorig_')) n.setName(n.getName().replace('mixamorig_', 'mixamorig:'));
  await d.transform(F.prune(), F.dedup(), F.weld(), F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 86 }), F.meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`assets/hi/z_${key}.glb`, d); console.log(key, (fs.statSync(`assets/hi/z_${key}.glb`).size / 1e6).toFixed(2) + ' MB') }
