/* 0.22.0 still things drawn together. The street sent about 720 separate draws a frame, most of them a shopfront, a parked car, a cone or a box: one material each,
   standing still. Here every still piece with the same material goes into one draw per 40 m of street. Each piece stays in the scene as it was, only not drawn;
   the moment it moves, is hidden, burns or is swapped for a wreck it drops out of the shared draw and is drawn on its own again, and it goes back in when it is
   put back (a restart). Nothing else in the game has to know. */
import { THREE, S } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SETS = [], CELL = 40, HIDE = 30;  /* layer 30: no camera sees it */
const eq = (o, s) => o.position.equals(s.p) && o.quaternion.equals(s.q) && o.scale.equals(s.s);
const shown = o => { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p === S) return true } return false };

/* two materials that would draw the same: every copy of a prop brings its own */
const sig = m => { if (m.__sig) return m.__sig; const o = []; for (const k of Object.keys(m).sort()) { const v = m[k]; if (/^(uuid|name|version|userData|_|id$|blendColor)/.test(k) || v === undefined || v === null) continue; o.push(k + ':' + (v.isTexture ? (v.source ? v.source.uuid : v.uuid) + v.channel + v.repeat.toArray() + v.offset.toArray() + v.rotation + v.wrapS + v.wrapT + v.colorSpace : v.isColor ? v.getHexString() + v.r.toFixed(4) : typeof v === 'function' ? fid(v) : typeof v === 'object' ? (v.toArray ? v.toArray().join() : JSON.stringify(v)) : v)) } o.push(m.type, m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : m.customProgramCacheKey.call(m)); Object.defineProperty(m, '__sig', { value: o.join('|'), enumerable: false }); return m.__sig }, FID = new Map(), fid = f => { if (!FID.has(f)) FID.set(f, FID.size); return FID.get(f) };

/* owners: things that move or go as one. root: where the shared draws live (the level) */
export function batchStill(root, owners) { root.updateMatrixWorld(true); const by = new Map(), O = [], inv = root.matrixWorld.clone().invert(), c = new THREE.Vector3(), M = new THREE.Matrix4();
  for (const o of owners) { const E = { o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), parts: [], on: true, up: [] }; for (let p = o.parent; p && p !== root; p = p.parent) E.up.push(p);
    o.traverse(m => { if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || m.isBatchedMesh || Array.isArray(m.material) || m.userData.shadowOnly || m.userData.dyn || m.customDepthMaterial || !m.visible || m.layers.mask !== 1) return;
      const g0 = m.geometry, mt = m.material, A = g0.attributes; if (!A.position || g0.morphAttributes.position || g0.groups.length > 1 || mt.isShaderMaterial || g0.drawRange.count !== Infinity) return;
      const g = new THREE.BufferGeometry(), need = A.normal ? ['position', 'normal', 'uv'] : ['position', 'uv'];  /* the cones carry no normals: the shader works them out */ if (mt.vertexColors && A.color) need.push('color'); if (A.uv1 && (mt.aoMap || mt.lightMap)) return;
      for (const k of need) { const a = A[k], n = A.position.count, z = a ? a.itemSize : 2, f = new Float32Array(n * z); if (a) for (let i = 0; i < n; i++) for (let j = 0; j < z; j++) f[i * z + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(f, z)) }
      const n = A.position.count, ix = g0.index ? Uint32Array.from(g0.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
      M.multiplyMatrices(inv, m.matrixWorld); if (M.determinant() < 0) for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t } g.setIndex(new THREE.BufferAttribute(ix, 1)); g.applyMatrix4(M);
      g.computeBoundingBox(); g.boundingBox.getCenter(c); const key = [sig(mt), m.castShadow, m.receiveShadow, m.renderOrder, need.length, g.attributes.color ? g.attributes.color.itemSize : 0, Math.floor(c.x / CELL), Math.floor(c.z / CELL)].join('|');
      if (!by.has(key)) by.set(key, []); by.get(key).push({ m, g, E, mt }) }); O.push(E) }
  const B = []; let saved = 0;
  for (const L of by.values()) { if (L.length < 2) { L[0].g.dispose(); continue } const g = mergeGeometries(L.map(x => x.g), false); if (!g) continue; g.computeBoundingSphere(); g.computeBoundingBox();
    const m0 = L[0].m, mesh = new THREE.Mesh(g, L[0].mt); mesh.castShadow = m0.castShadow; mesh.receiveShadow = m0.receiveShadow; mesh.renderOrder = m0.renderOrder; mesh.matrixAutoUpdate = false; mesh.name = 'still'; mesh.raycast = () => {}; root.add(mesh);
    const b = { mesh, L: [], full: g.index.array.slice(), dirty: false }; g.index.setUsage(THREE.DynamicDrawUsage); let at = 0; for (const x of L) { const n = x.g.index.count, P = { m: x.m, mt: x.mt, E: x.E, b, at, n }; at += n; b.L.push(P); x.E.parts.push(P); x.m.layers.set(HIDE); x.g.dispose(); saved++ } saved--; B.push(b) }
  const set = { root, O: O.filter(E => E.parts.length), B }; SETS.push(set); return saved }

/* once a frame, before the picture is drawn: who has moved, gone or come back */
export function stepStill() { for (const T of SETS) { if (!T.root.visible) continue; let any = false;
    for (const E of T.O) { let on = eq(E.o, E) && shown(E.o); if (on) for (const P of E.parts) if (P.m.material !== P.mt || !P.m.visible || !P.m.parent) { on = false; break }
      if (on === E.on) continue; E.on = on; any = true; for (const P of E.parts) { P.b.dirty = true; if (on) P.m.layers.set(HIDE); else P.m.layers.set(0) } }
    if (any) for (const b of T.B) { if (!b.dirty) continue; b.dirty = false; const g = b.mesh.geometry, ix = g.index.array; let at = 0; for (const P of b.L) if (P.E.on) { ix.set(b.full.subarray(P.at, P.at + P.n), at); at += P.n } g.index.needsUpdate = true; g.setDrawRange(0, at); b.mesh.visible = at > 0 } } }

/* empty holders left behind once their meshes were merged: over a thousand of them were still walked through twice a frame */
export function prune(root) { let n = 0; const go = o => { for (const k of o.children.slice()) { go(k); if (!k.children.length && (k.type === 'Group' || k.type === 'Object3D') && !k.userData.keep) { o.remove(k); n++ } } }; go(root); return n }

/* the merged shadow outlines are only for the shadow pass, yet each was still set up in the picture itself. Shown as the shadow pass starts, hidden again after */
const SHAPES = []; let hooked = false;
export function shadowOnly(root, light) { root.traverse(o => { if (o.userData.shadowOnly) { SHAPES.push(o); o.visible = false } });
  if (hooked || !light) return; hooked = true; const up = light.shadow.updateMatrices; light.shadow.updateMatrices = function (l) { for (const o of SHAPES) o.visible = true; return up.call(this, l) };
  S.onBeforeRender = () => { for (const o of SHAPES) o.visible = false } }
