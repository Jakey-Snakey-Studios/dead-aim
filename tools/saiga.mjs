/* Hollis Street 0.25.0: the auto shotgun, "Saiga-12" by 42manako (CC BY 4.0). Three nodes: body, bolt and mag, barrel along +X, up +Y. node tools/saiga.mjs */
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { createRequire } from 'node:module'; import fs from 'node:fs';
const GT = process.env.GT || 'C:/Users/jayda/Downloads/Claude/repos/mech-storm/tools/node_modules', rq = createRequire(GT + '/x.js'), im = n => import(pathToFileURL(rq.resolve(n)));
const { NodeIO } = await im('@gltf-transform/core'), { ALL_EXTENSIONS } = await im('@gltf-transform/extensions'), F = await im('@gltf-transform/functions'), sharp = (await im('sharp')).default, MO = await im('meshoptimizer');
await MO.MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MO.MeshoptEncoder }), OUT = path.resolve(import.meta.dirname, '../assets/fp/fp_saiga.glb');
const d = await io.read('C:/Users/jayda/Downloads/Game Assets/Models/Guns/Sketchfab (CC BY)/saiga_12/saiga_12.glb'), sc = d.getRoot().listScenes()[0], old = [...sc.listChildren()], P = {};
for (const n of d.getRoot().listNodes()) {
  const m = n.getMesh(); if (!m) continue; const k = /^Rec/.test(n.getName()) ? 'bolt' : /^Mag/.test(n.getName()) ? 'mag' : 'body';
  F.transformMesh(m, n.getWorldMatrix()); for (const pr of m.listPrimitives()) for (const a of pr.listSemantics()) if (!/^(POSITION|NORMAL|TEXCOORD_0)$/.test(a)) pr.setAttribute(a, null);
  P[k] = d.createNode(k).setMesh(m); n.setMesh(null) }
for (const n of d.getRoot().listNodes()) if (!Object.values(P).includes(n)) n.dispose(); for (const k in P) sc.addChild(P[k]);
/* it came as solid metal with no roughness map: black at rest, gold under the flash. Painted steel instead */
for (const m of d.getRoot().listMaterials()) m.setMetallicFactor(0.45).setRoughnessFactor(0.5).setDoubleSided(false);
/* its faces are wound outward but every normal points inward, so it was lit from the inside */
for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const N = p.getAttribute('NORMAL'); N.setArray(N.getArray().map(v => -v)) }
await d.transform(F.prune(), F.dedup(), F.weld(), F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 90 }), F.meshopt({ encoder: MO.MeshoptEncoder, level: 'medium' }));
await io.write(OUT, d);
for (const n of d.getRoot().listNodes()) console.log(n.getName(), n.getTranslation().map(v => +v.toFixed(3)), n.getScale().map(v => +v.toFixed(3)));
console.log((fs.statSync(OUT).size / 1e6).toFixed(2) + ' MB');
