# Level 3's subway car from the Sketchfab "New York City Subway car Type-R142" by yarankepang (CC BY 4.0, see CREDITS.md),
# prepared in background Blender for the game. The model was downloaded through Jacob's Blender (import, export, delete) as
# r142_raw.glb; this script never touches his file.
#   blender -b --factory-startup --python tools/blender/r142_build.py -- <staging dir> <out dir> [render]
# - swaps in the cleaned body and glass textures (the MTA logos painted over with the car's own steel, the "A" route bullet
#   replaced by a green H for the Hollis line)
# - turns the car to run along x (the game's axis), scales it so the door sills sit at platform height over the rail tops
# - splits the door leaves into separate objects named door_<n><p|f>_<l|r> (the game slides them) and adds a lit interior so an
#   open door shows a car, not an empty shell
# - writes <out>/train.glb and <out>/train.json (door centres along the car, its length)
import bpy, bmesh, json, math, os, sys
from mathutils import Vector, Matrix

ARGS = sys.argv[sys.argv.index('--') + 1:]
STG, OUT = ARGS[0], ARGS[1]; RENDER = 'render' in ARGS
os.makedirs(OUT + '/review', exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=STG + '/r142_raw.glb')
for o in list(SC.objects):
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
for o in list(SC.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)
CLEAN = {'train_basecolor': bpy.data.images.load(STG + '/r142tex/11_Train_baseColor_clean.jpg'), 'glass_basecolor': bpy.data.images.load(STG + '/r142tex/5_Glass_baseColor_clean.jpg')}
for im in CLEAN.values(): im.pack()
swapped = 0
for m in bpy.data.materials:
    if not m.use_nodes: continue
    for nd in m.node_tree.nodes:
        if nd.type == 'TEX_IMAGE' and nd.image:
            for k, im in CLEAN.items():
                if k in nd.image.name.lower() and nd.image is not im: nd.image = im; swapped += 1
print('textures swapped', swapped)
objs = [o for o in SC.objects if o.type == 'MESH']
print('meshes', [(o.name, len(o.data.polygons)) for o in objs])
# apply transforms, then turn the length (Blender Y) onto Blender X (the game's x)
for o in objs:
    o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4)
    o.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))
def bbox(os_):
    vs = [v.co for o in os_ for v in o.data.vertices]; return Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))), Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
lo, hi = bbox(objs)
doors = next(o for o in objs if 'door' in o.name.lower())
dlo, dhi = bbox([doors])
s = 1.2   # true to an R142's size (18.6 x 2.7 x 3.4 m); its sill then sits a step (about 25 cm) below the platform
c = (lo + hi) / 2
for o in objs: o.data.transform(Matrix.Scale(s, 4) @ Matrix.Translation(Vector((-c.x, -c.y, -lo.z))))
lo, hi = bbox(objs); dlo, dhi = bbox([doors])
print('scale', round(s, 3), 'size', [round(v, 2) for v in (hi - lo)], 'door sill', round(dlo.z, 2), 'door top', round(dhi.z, 2))

# ---- split the doors into leaves (loose parts), pair them into openings along each side
bpy.ops.object.select_all(action='DESELECT'); doors.select_set(True); bpy.context.view_layer.objects.active = doors
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT')
parts = [o for o in SC.objects if o.select_get()]
info = []
for p in parts:
    a, b = bbox([p]); info.append((p, (a + b) / 2, a, b))
print('door parts', len(info))
# leaves are the tall parts; small bits (handles, rubbers) follow the leaf whose box holds their centre
leaves = [t for t in info if (t[3].z - t[2].z) > 1.0]
small = [t for t in info if t not in leaves]
for p, cc, a, b in small:
    for L in leaves:
        if L[2].x - 0.02 <= cc.x <= L[3].x + 0.02 and abs(cc.y - L[1].y) < 0.15:
            bpy.ops.object.select_all(action='DESELECT'); p.select_set(True); L[0].select_set(True); bpy.context.view_layer.objects.active = L[0]; bpy.ops.object.join(); break
# the side windows of the doors live in the Glass mesh: move door-window glass into its leaf
glass = next((o for o in SC.objects if 'glass' in o.name.lower()), None)
if glass:
    bpy.ops.object.select_all(action='DESELECT'); glass.select_set(True); bpy.context.view_layer.objects.active = glass
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT')
    gparts = [o for o in SC.objects if o.select_get()]; moved = 0
    for gp in gparts:
        a, b = bbox([gp]); cc = (a + b) / 2
        for L in leaves:
            la, lb = bbox([L[0]])
            if la.x - 0.01 <= cc.x <= lb.x + 0.01 and la.z <= cc.z <= lb.z and abs(cc.y - (la.y + lb.y) / 2) < 0.12:
                bpy.ops.object.select_all(action='DESELECT'); gp.select_set(True); L[0].select_set(True); bpy.context.view_layer.objects.active = L[0]; bpy.ops.object.join(); moved += 1; break
    print('door glass moved', moved)
# name leaves: per side (y sign: Blender -y is the game's +z, the platform side), sorted along x, paired
# the door mesh comes apart into many tall pieces per opening (leaves, frames, seals): group them by opening along each side,
# then everything left of an opening's middle is its left leaf, the rest its right leaf
DOORS = []; LWS = []; NEWL = []
LEAFN = [L[0].name for L in leaves]
def joined(ps, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in ps: o.select_set(True)
    bpy.context.view_layer.objects.active = ps[0]
    if len(ps) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; return o
for side, sgn in (('p', -1), ('f', 1)):
    ls = [o for o in (bpy.data.objects.get(n) for n in LEAFN) if o and not o.name.startswith('door_') and (bbox([o])[0].y + bbox([o])[1].y) / 2 * sgn > 0]
    ls.sort(key=lambda o: (bbox([o])[0].x + bbox([o])[1].x) / 2)
    groups = []
    for o in ls:
        cx = (bbox([o])[0].x + bbox([o])[1].x) / 2
        if groups and cx - groups[-1][-1][1] < 0.9: groups[-1].append((o, cx))
        else: groups.append([(o, cx)])
    for i, g in enumerate(groups):
        x0 = min(bbox([o])[0].x for o, _ in g); x1 = max(bbox([o])[1].x for o, _ in g); mid = (x0 + x1) / 2
        lft = [o for o, cx in g if cx < mid]; rgt = [o for o, cx in g if cx >= mid]
        if lft: NEWL.append(joined(lft, f'door_{i}{side}_l'))
        if rgt: NEWL.append(joined(rgt, f'door_{i}{side}_r'))
        if side == 'p': DOORS.append(round(mid, 3))
        LWS.append((x1 - x0) / 2)
    print('side', side, 'openings', len(groups))
LW = round(sum(LWS) / len(LWS), 3) if LWS else 0.6
for o in NEWL:   # each leaf's origin at its own centre, so the game can slide it by position
    a, b = bbox([o]); cc = (a + b) / 2; o.data.transform(Matrix.Translation(-cc)); o.location = cc

# ---- a lit interior inside the shell: floor at the sill, cream walls, ceiling light strips, bench seats, grab poles
def mat(name, col, emit=None, k=1.0, rough=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True; bs = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bs.inputs['Base Color'].default_value = (*col, 1); bs.inputs['Roughness'].default_value = rough
    if emit: bs.inputs['Emission Color'].default_value = (*emit, 1); bs.inputs['Emission Strength'].default_value = k
    return m
MI = mat('interior', (0.42, 0.4, 0.34), (0.95, 0.88, 0.7), 0.12); ML = mat('ilight', (1, 1, 1), (1, 0.98, 0.92), 5.0); MS = mat('seat', (0.18, 0.28, 0.42)); MF = mat('floor', (0.16, 0.16, 0.18), rough=0.8)
lo, hi = bbox([o for o in SC.objects if o.type == 'MESH'])
HW = (hi.y - lo.y) / 2 - 0.12; L2 = (hi.x - lo.x) / 2 - 0.45; FL = dlo.z + 0.01; TOP = min(dhi.z + 0.35, hi.z - 0.25)
bm = bmesh.new(); mats = [MI, ML, MS, MF]
def q(pts, mi, nrm):
    vs = [bm.verts.new(p) for p in pts]; f = bm.faces.new(vs)
    if f.normal.dot(Vector(nrm)) < 0: f.normal_flip()
    f.material_index = mi
q([(-L2, -HW, FL), (L2, -HW, FL), (L2, HW, FL), (-L2, HW, FL)], 3, (0, 0, 1))
q([(-L2, -HW, TOP), (L2, -HW, TOP), (L2, HW, TOP), (-L2, HW, TOP)], 0, (0, 0, -1))
for sy in (-1, 1):
    q([(-L2, sy * 0.45 - 0.07, TOP - 0.005), (L2, sy * 0.45 - 0.07, TOP - 0.005), (L2, sy * 0.45 + 0.07, TOP - 0.005), (-L2, sy * 0.45 + 0.07, TOP - 0.005)], 1, (0, 0, -1))
for sx in (-1, 1): q([(sx * L2, -HW, FL), (sx * L2, HW, FL), (sx * L2, HW, TOP), (sx * L2, -HW, TOP)], 0, (-sx, 0, 0))
# long side walls sit just inside the shell's skin, open where the doors are
dl = sorted(DOORS); hwid = LW + 0.02
for sy in (-1, 1):
    y = sy * HW; u = -L2
    for d in dl + [None]:
        u1 = L2 if d is None else d - hwid
        if u1 - u > 0.05:
            q([(u, y, FL), (u1, y, FL), (u1, y, TOP), (u, y, TOP)], 0, (0, -sy, 0))
            # bench seat along this wall run
            if u1 - u > 1.2:
                a0, a1 = u + 0.25, u1 - 0.25; yy = y - sy * 0.48; z1 = FL + 0.45
                q([(a0, y, z1), (a1, y, z1), (a1, yy, z1), (a0, yy, z1)], 2, (0, 0, 1)); q([(a0, yy, FL), (a1, yy, FL), (a1, yy, z1), (a0, yy, z1)], 2, (0, -sy, 0))
        if d is not None:
            q([(d - hwid, y, dhi.z), (d + hwid, y, dhi.z), (d + hwid, y, TOP), (d - hwid, y, TOP)], 0, (0, -sy, 0)); u = d + hwid
me = bpy.data.meshes.new('interior'); bm.to_mesh(me); bm.free()
for m in mats: me.materials.append(m)
io = bpy.data.objects.new('interior', me); SC.collection.objects.link(io)
for d in dl:
    for y in (-0.5, 0.5):
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.02, depth=TOP - FL, location=(d, y, (FL + TOP) / 2)); bpy.context.object.name = 'pole'; bpy.context.object.data.materials.append(mat('poleM', (0.6, 0.6, 0.62), rough=0.35))
# the game's frame: length along x, the platform side +z (Blender -y). Export Y-up.
json.dump({'doors': dl, 'len': round(hi.x - lo.x, 3), 'leaf': LW, 'scale': round(s, 3)}, open(OUT + '/train.json', 'w'))
print('doors', dl, 'len', round(hi.x - lo.x, 2), 'leaf', LW, 'faces', sum(len(o.data.polygons) for o in SC.objects if o.type == 'MESH'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT + '/train.glb', export_format='GLB', use_selection=True, export_apply=True, export_yup=True)

if RENDER:
    import subprocess, time
    SC.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [i.identifier for i in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
    try: SC.eevee.taa_render_samples = 16
    except Exception: pass
    SC.render.resolution_x, SC.render.resolution_y, SC.render.resolution_percentage = 1280, 720, 75
    SC.world = bpy.data.worlds.new('w'); SC.world.use_nodes = True; SC.world.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.022, 0.03, 1)
    for i, x in enumerate((-6, 0, 6)):
        Lt = bpy.data.lights.new(f'L{i}', 'POINT'); Lt.energy = 700; o = bpy.data.objects.new(f'L{i}', Lt); o.location = (x, -4, 4.5); SC.collection.objects.link(o)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.lens = 22
    leaves_o = [o for o in SC.objects if o.name.startswith('door_') and o.name[-3] == 'p']
    for name, p, t, op in (('r142_side', (-2, -9, 2.5), (1, 0, 1.8), 0), ('r142_open', (dl[len(dl) // 2] if dl else 0, -4.5, 2.0), (dl[len(dl) // 2] if dl else 0, 0, 1.6), 1), ('r142_front', (-14, -3, 1.8), (0, 0, 1.8), 0)):
        if op:
            for o in leaves_o: o.location.x += (-1 if o.name.endswith('_l') else 1) * LW * 0.95
        try:
            tc = int(subprocess.run(['nvidia-smi', '--query-gpu=temperature.gpu', '--format=csv,noheader,nounits'], capture_output=True, text=True, creationflags=0x08000000).stdout.split()[0])
            while tc >= 78: time.sleep(10); tc = int(subprocess.run(['nvidia-smi', '--query-gpu=temperature.gpu', '--format=csv,noheader,nounits'], capture_output=True, text=True, creationflags=0x08000000).stdout.split()[0])
        except Exception: pass
        cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
        SC.render.filepath = f'{OUT}/review/{name}.png'; bpy.ops.render.render(write_still=True); print('shot', name)
        if op:
            for o in leaves_o: o.location.x -= (-1 if o.name.endswith('_l') else 1) * LW * 0.95
print('DONE')
