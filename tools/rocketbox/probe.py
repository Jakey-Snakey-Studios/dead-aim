# Looks at the raw Rocketbox people before anything is changed: meshes, materials, bones, size, weights, seams.
# blender -b --factory-startup -P tools/rocketbox/probe.py -- "<Rocketbox (MIT) folder>" <out.json> <name,name,...>
import bpy, sys, json, os
src, out, names = sys.argv[sys.argv.index('--') + 1:][:3]
R = {}
for n in names.split(','):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(src, n, n + '.fbx'))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    r = R[n] = {'arm_scale': list(arm.scale), 'arm_rot': list(arm.rotation_euler), 'meshes': [], 'bones': {}}
    for o in bpy.data.objects:
        if o.type != 'MESH':
            continue
        me = o.data
        me.calc_loop_triangles()
        ws = [o.matrix_world @ v.co for v in me.vertices]
        inf = [len([g for g in v.groups if g.weight > 1e-4]) for v in me.vertices]
        r['meshes'].append({
            'name': o.name, 'verts': len(me.vertices), 'tris': len(me.loop_triangles), 'uv': [u.name for u in me.uv_layers],
            'mats': [(m.name if m else None) for m in me.materials],
            'mat_tris': [sum(1 for t in me.loop_triangles if t.material_index == i) for i in range(len(me.materials))],
            'images': [i.name for i in bpy.data.images],
            'min': [round(min(p[a] for p in ws), 3) for a in range(3)], 'max': [round(max(p[a] for p in ws), 3) for a in range(3)],
            'max_influences': max(inf), 'unweighted': sum(1 for i in inf if i == 0),
            'shape_keys': len(me.shape_keys.key_blocks) if me.shape_keys else 0})
    for b in arm.data.bones:
        r['bones'][b.name] = [b.parent.name if b.parent else None] + [round(c, 3) for c in arm.matrix_world @ b.head_local]
json.dump(R, open(out, 'w'), indent=1)
print('PROBE DONE')
