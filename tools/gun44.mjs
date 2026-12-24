/* Hollis Street 0.24.0: the .44, "Desert Eagle" by ELIZION (CC BY 4.0), cut down for the game: four nodes (frame, slide, hammer, mag), so the slide, the hammer and the magazine move. node tools/gun44.mjs */
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { createRequire } from 'node:module'; import fs from 'node:fs';
const GT = process.env.GT || 'C:/Users/jayda/Downloads/Claude/repos/mech-storm/tools/node_modules', rq = createRequire(GT + '/x.js'), im = n => import(pathToFileURL(rq.resolve(n)));
const { NodeIO } = await im('@gltf-transform/core'), { ALL_EXTENSIONS } = await im('@gltf-transform/extensions'), F = await im('@gltf-transform/functions'), sharp = (await im('sharp')).default, MO = await im('meshoptimizer');
await MO.MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MO.MeshoptEncoder }), OUT = path.resolve(import.meta.dirname, '../assets/fp/fp_44.glb');
const d = await io.read('C:/Users/jayda/Downloads/Game Assets/Models/Guns/Sketchfab (CC BY)/desert_eagle_44/desert_eagle.glb'), sc = d.getRoot().listScenes()[0];
const part = n => /^Bullet(Case)?_low/.test(n) ? null : /^(Slide|Safety|Bolt|RearSight|SlidePart)/.test(n) && !/^SlideHolder/.test(n) ? 'slide' : /^Hammer/.test(n) ? 'hammer' : /^(Magazine|MagazineBase|BaseInside)_low/.test(n) ? 'mag' : 'frame';
const P = Object.fromEntries(['frame', 'slide', 'hammer', 'mag'].map(k => [k, d.createNode(k)])), old = [...sc.listChildren()];
for (const n of d.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const k = part(n.getName()); if (!k) continue; const w = n.getWorldMatrix(); F.transformMesh(m, w); P[k].addChild(d.createNode(n.getName()).setMesh(m)); n.setMesh(null) }
for (const o of old) { sc.removeChild(o); o.dispose() } for (const k in P) sc.addChild(P[k]);
/* one mesh a part and a material */
for (const k in P) { const by = new Map(); for (const c of P[k].listChildren()) for (const pr of c.getMesh().listPrimitives()) { const mt = pr.getMaterial(); for (const a of pr.listSemantics()) if (!/^(POSITION|NORMAL|TEXCOORD_0)$/.test(a)) pr.setAttribute(a, null); if (!by.has(mt)) by.set(mt, []); by.get(mt).push(pr) }
  const mesh = d.createMesh(k); for (const L of by.values()) mesh.addPrimitive(L.length > 1 ? F.joinPrimitives(L) : L[0]); for (const c of P[k].listChildren()) c.dispose(); P[k].setMesh(mesh) }
await d.transform(F.prune(), F.dedup(), F.weld(), F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 88, pattern: /Magazine/ }), F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 90, slots: /baseColor|normal/ }), F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 88, slots: /metallic|occlusion/i }), F.meshopt({ encoder: MO.MeshoptEncoder, level: 'medium' }));
await io.write(OUT, d); console.log((fs.statSync(OUT).size / 1e6).toFixed(2) + ' MB', d.getRoot().listNodes().map(n => n.getName()), d.getRoot().listMaterials().map(m => m.getName() + ' m' + m.getMetallicFactor() + ' r' + m.getRoughnessFactor()));
