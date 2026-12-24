/* Hollis Street 0.25.0: the .50 cal, "M2 Browning .50 Cal Machine Gun" by haoliu95 (CC BY 4.0). The stand came off and the mesh was cut down in Blender. Three nodes: gun, belt and box, barrel along +X, up +Y. node tools/m2.mjs */
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { createRequire } from 'node:module'; import fs from 'node:fs';
const GT = process.env.GT || 'C:/Users/jayda/Downloads/Claude/repos/mech-storm/tools/node_modules', rq = createRequire(GT + '/x.js'), im = n => import(pathToFileURL(rq.resolve(n)));
const { NodeIO } = await im('@gltf-transform/core'), { ALL_EXTENSIONS } = await im('@gltf-transform/extensions'), F = await im('@gltf-transform/functions'), sharp = (await im('sharp')).default, MO = await im('meshoptimizer');
await MO.MeshoptEncoder.ready;
import { fixWinding } from './wind.mjs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MO.MeshoptEncoder }), OUT = path.resolve(import.meta.dirname, '../assets/fp/fp_m2.glb');
const d = await io.read('C:/Users/jayda/Downloads/Game Assets/Models/Guns/Sketchfab (CC BY)/m2_browning_50/m2_browning_50_cut.glb'), sc = d.getRoot().listScenes()[0], P = {}, by = {};
for (const n of d.getRoot().listNodes()) {
  const m = n.getMesh(); if (!m) continue; const k = n.getName().split('_')[0]; F.transformMesh(m, n.getWorldMatrix());
  for (const pr of m.listPrimitives()) { for (const a of pr.listSemantics()) if (!/^(POSITION|NORMAL|TEXCOORD_0)$/.test(a)) pr.setAttribute(a, null); const q = by[k] = by[k] || new Map(), mt = pr.getMaterial(); if (!q.has(mt)) q.set(mt, []); q.get(mt).push(pr) }
  n.setMesh(null) }
for (const k in by) { const mesh = d.createMesh(k); for (const L of by[k].values()) mesh.addPrimitive(L.length > 1 ? F.joinPrimitives(L) : L[0]); P[k] = d.createNode(k).setMesh(mesh) }
for (const n of d.getRoot().listNodes()) if (!Object.values(P).includes(n)) n.dispose(); for (const k in P) sc.addChild(P[k]);
const tex = (pattern, s, q = 88) => F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [s, s], quality: q, pattern });
fixWinding(d);
await d.transform(F.prune(), F.dedup(), F.weld(), tex(/^m2hb_(base|normal|metal)/, 1024, 90), tex(/^(m2hb_grips|bullets|crate_metal)/, 512), tex(/^(bullet_links|crate_swivel|crate_handle)/, 256), F.meshopt({ encoder: MO.MeshoptEncoder, level: 'medium' }));
await io.write(OUT, d);
for (const t of d.getRoot().listTextures()) console.log(t.getName(), t.getSize(), t.getMimeType());
console.log(d.getRoot().listNodes().map(n => n.getName()), (fs.statSync(OUT).size / 1e6).toFixed(2) + ' MB');
