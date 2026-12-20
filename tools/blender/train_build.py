# Level 3's subway car, modelled in background Blender: a fluted stainless body, four sliding double doors a side (separate leaves,
# named door_<n>_l / door_<n>_r so the game can slide them), lit windows and interior, bogies, roof units and a lit destination sign.
# Run headless:  blender -b --factory-startup --python tools/blender/train_build.py -- <out dir> [render]
# Car frame (the game's axes): x along the car (centre 0, front at -x, it runs west), y up from the rail tops, z across (+z is the
# platform side). Writes <out>/train.glb, plus <out>/review/train_*.png with "render".
import bpy, bmesh, math, os, sys
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = ARGS[0] if ARGS else 'C:/Users/jayda/Downloads/Game Assets/_staging/hollis-subway/build'
RENDER = 'render' in ARGS
PH = 'C:/Users/jayda/Downloads/Game Assets/_staging/hollis-subway/ph'
os.makedirs(OUT + '/review', exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene
def G(x, y, z): return Vector((x, -z, y))

MATS = {}
def tex_mat(key, tid, tile, metal=0.0, rough=None):
    m = bpy.data.materials.new(key); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{PH}/tex/{tid}_c.jpg'); nt.links.new(t.outputs[0], b.inputs['Base Color'])
    rp = f'{PH}/tex/{tid}_r.jpg'
    if os.path.exists(rp) and rough is None:
        r = nt.nodes.new('ShaderNodeTexImage'); r.image = bpy.data.images.load(rp); r.image.colorspace_settings.name = 'Non-Color'; nt.links.new(r.outputs[0], b.inputs['Roughness'])
    else: b.inputs['Roughness'].default_value = rough if rough is not None else 0.5
    b.inputs['Metallic'].default_value = metal; MATS[key] = (m, tile)
def flat_mat(key, col, rough=0.6, metal=0.0, emit=None, strength=1.0, alpha=1.0):
    m = bpy.data.materials.new(key); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try: m.surface_render_method = 'BLENDED'
        except Exception: m.blend_method = 'BLEND'
    MATS[key] = (m, 1.0)
tex_mat('fluted', 'corrugated_iron_02', 0.9, metal=0.6, rough=0.35)   # stainless side sheets with vertical flutes
tex_mat('under', 'rusty_metal_02', 1.2, metal=0.4)
flat_mat('steelp', (0.55, 0.56, 0.58), 0.35, 0.8)                     # plain stainless (ends, roof, door frames)
flat_mat('glassw', (0.02, 0.03, 0.03), 0.08, 0.2, alpha=0.55)          # tinted glass: the lit car shows through
flat_mat('skirt', (0.07, 0.07, 0.08), 0.6, 0.3)
flat_mat('stripe', (0.07, 0.24, 0.17), 0.35)                          # the line's green, as in the station band
flat_mat('interior', (0.42, 0.4, 0.34), 0.7, emit=(0.95, 0.88, 0.7), strength=0.12)   # lit cream interior panels
flat_mat('ilight', (1, 1, 1), 0.4, emit=(1, 0.98, 0.92), strength=5.0)                # interior light strips
flat_mat('seat', (0.55, 0.32, 0.12), 0.45)                            # moulded orange seats
flat_mat('floor', (0.18, 0.18, 0.2), 0.8)
flat_mat('rubber', (0.02, 0.02, 0.02), 0.8)
flat_mat('head', (1, 1, 0.95), 0.3, emit=(1, 0.97, 0.9), strength=8.0)                 # headlights
flat_mat('tail', (0.8, 0.05, 0.03), 0.3, emit=(1, 0.08, 0.04), strength=6.0)
flat_mat('led', (0.9, 0.5, 0.05), 0.5, emit=(1, 0.55, 0.08), strength=4.0)             # destination sign letters
flat_mat('ledbg', (0.01, 0.01, 0.01), 0.5)

class MB:
    def __init__(s): s.bm = {}
    def quad(s, key, pts, normal, bucket='body'):
        bm = s.bm.setdefault((bucket, key), bmesh.new()); uvl = bm.loops.layers.uv.verify(); T = MATS[key][1]
        vs = [G(*p) for p in pts]; n = G(*normal)
        if (vs[1] - vs[0]).cross(vs[2] - vs[0]).dot(n) < 0: vs.reverse()
        f = bm.faces.new([bm.verts.new(v) for v in vs]); ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            c = l.vert.co; u, v = ((c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y)); l[uvl].uv = (u / T, v / T)
    def build(s):
        out = {}
        for (bucket, k), bm in s.bm.items():
            me = bpy.data.meshes.new(f'{bucket}_{k}'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free(); me.materials.append(MATS[k][0])
            o = bpy.data.objects.new(f'{bucket}_{k}', me); SC.collection.objects.link(o); out.setdefault(bucket, []).append(o)
        s.bm = {}; return out
M = MB()
def rect(key, axis, c, a0, a1, b0, b1, facing, bucket='body'):
    if a1 - a0 < 1e-4 or b1 - b0 < 1e-4: return
    if axis == 'y': pts = [(a0, c, b0), (a1, c, b0), (a1, c, b1), (a0, c, b1)]; n = (0, facing, 0)
    elif axis == 'x': pts = [(c, b0, a0), (c, b0, a1), (c, b1, a1), (c, b1, a0)]; n = (facing, 0, 0)
    else: pts = [(a0, b0, c), (a1, b0, c), (a1, b1, c), (a0, b1, c)]; n = (0, 0, facing)
    M.quad(key, pts, n, bucket)
def box(key, x0, x1, y0, y1, z0, z1, skip='', bucket='body'):
    if 't' not in skip: rect(key, 'y', y1, x0, x1, z0, z1, 1, bucket)
    if 'b' not in skip: rect(key, 'y', y0, x0, x1, z0, z1, -1, bucket)
    if 'n' not in skip: rect(key, 'z', z0, x0, x1, y0, y1, -1, bucket)
    if 's' not in skip: rect(key, 'z', z1, x0, x1, y0, y1, 1, bucket)
    if 'w' not in skip: rect(key, 'x', x0, z0, z1, y0, y1, -1, bucket)
    if 'e' not in skip: rect(key, 'x', x1, z0, z1, y0, y1, 1, bucket)
def cyl(key, p0, p1, r, verts=12, name='part'):
    a, b = G(*p0), G(*p1); dv = b - a; bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=dv.length, location=(a + b) / 2)
    c = bpy.context.object; c.rotation_euler = Vector((0, 0, 1)).rotation_difference(dv.normalized()).to_euler(); c.data.materials.append(MATS[key][0]); c.name = name; return c

L2, W2 = 7.75, 1.45            # half length, half width
FL, WIN0, WIN1, DTOP, ROOF = 1.1, 1.85, 2.75, 2.95, 3.6
DOORS = [-5.2, -1.75, 1.75, 5.2]; DW = 0.64                         # door centres and one leaf's width (an opening of 1.28 m)
WINS = []                                                          # window spans between the doors
for a, b in zip([-L2 + 0.6] + [d + DW + 0.25 for d in DOORS], [d - DW - 0.25 for d in DOORS] + [L2 - 0.6]):
    if b - a > 0.6: WINS.append((a, b))

# ---- body sides: fluted sheet with door openings and a window band; both sides alike
for sd in (1, -1):
    z = sd * W2; holes = [(d - DW, d + DW, FL, DTOP) for d in DOORS]
    u = -L2
    pieces = []
    for h0, h1, v0, v1 in holes: pieces.append((u, h0)); u = h1
    pieces.append((u, L2))
    for p0, p1 in pieces:
        rect('fluted', 'z', z, p0, p1, 0.95, 1.7, sd); rect('stripe', 'z', z, p0, p1, 1.7, 1.78, sd); rect('fluted', 'z', z, p0, p1, 1.78, WIN0, sd); rect('fluted', 'z', z, p0, p1, WIN1, ROOF, sd)
        # windows inside this pier run: glass panes with stainless mullions
        segs = [(a, b) for a, b in WINS if a >= p0 - 1e-3 and b <= p1 + 1e-3]
        q = p0
        for a, b in segs:
            rect('fluted', 'z', z, q, a, WIN0, WIN1, sd); n = max(1, round((b - a) / 1.3)); w = (b - a) / n
            for i in range(n):
                g0, g1 = a + i * w + 0.04, a + (i + 1) * w - 0.04
                rect('glassw', 'z', z - sd * 0.03, g0, g1, WIN0 + 0.04, WIN1 - 0.04, sd)
                rect('steelp', 'z', z, a + i * w, g0, WIN0, WIN1, sd); rect('steelp', 'z', z, g1, a + (i + 1) * w, WIN0, WIN1, sd)
                rect('steelp', 'z', z, g0, g1, WIN0, WIN0 + 0.04, sd); rect('steelp', 'z', z, g0, g1, WIN1 - 0.04, WIN1, sd)
                # the window reveal (3 cm deep)
                rect('steelp', 'y', WIN0 + 0.04, g0, g1, *sorted((z, z - sd * 0.03)), 1); rect('steelp', 'y', WIN1 - 0.04, g0, g1, *sorted((z, z - sd * 0.03)), -1)
                rect('steelp', 'x', g0, *sorted((z, z - sd * 0.03)), WIN0 + 0.04, WIN1 - 0.04, 1); rect('steelp', 'x', g1, *sorted((z, z - sd * 0.03)), WIN0 + 0.04, WIN1 - 0.04, -1)
            q = b
        rect('fluted', 'z', z, q, p1, WIN0, WIN1, sd)
    # over each door: the sheet between door top and roof edge
    for d in DOORS: rect('fluted', 'z', z, d - DW, d + DW, DTOP, ROOF, sd)
    # door leaves sit 5 cm inside the skin and slide into pockets; each leaf has a tall window
    for i, d in enumerate(DOORS):
        for k, (x0, x1) in enumerate(((d - DW, d), (d, d + DW))):
            nm = f'door{i}{"p" if sd > 0 else "f"}_{"l" if k == 0 else "r"}'; zz = z - sd * 0.05
            rect('steelp', 'z', zz, x0, x1, FL, 1.75, sd, bucket=nm); rect('steelp', 'z', zz, x0, x1, 2.55, DTOP, sd, bucket=nm)
            rect('steelp', 'z', zz, x0, x0 + 0.1, 1.75, 2.55, sd, bucket=nm); rect('steelp', 'z', zz, x1 - 0.1, x1, 1.75, 2.55, sd, bucket=nm)
            rect('glassw', 'z', zz, x0 + 0.1, x1 - 0.1, 1.75, 2.55, sd, bucket=nm)
            rect('rubber', 'z', zz + sd * 0.002, (x1 - 0.015) if k == 0 else x0, x1 if k == 0 else (x0 + 0.015), FL, DTOP, sd, bucket=nm)
        # the door frame reveal (5 cm deep) and the threshold
        rect('steelp', 'x', d - DW, *sorted((z, z - sd * 0.05)), FL, DTOP, 1); rect('steelp', 'x', d + DW, *sorted((z, z - sd * 0.05)), FL, DTOP, -1)
        rect('steelp', 'y', DTOP, d - DW, d + DW, *sorted((z, z - sd * 0.05)), -1); rect('floor', 'y', FL, d - DW, d + DW, *sorted((z, z - sd * 0.05)), 1)
    # skirt below the floor line
    rect('skirt', 'z', z, -L2, L2, 0.72, 0.95, sd)
# ---- ends: a front with a big window, the cab door window, headlights, a lit destination sign; the back the same with tail lights
for e in (-1, 1):
    x = e * L2; rect('steelp', 'x', x, -W2, W2, 0.72, FL + 0.6, e); rect('steelp', 'x', x, -W2, -0.95, FL + 0.6, ROOF, e)
    rect('steelp', 'x', x, 0.95, W2, FL + 0.6, ROOF, e); rect('steelp', 'x', x, -0.95, 0.95, 3.1, ROOF, e)
    rect('glassw', 'x', x - e * 0.03, -0.95, 0.95, FL + 0.6, 3.1, e)
    rect('steelp', 'x', x, -0.95, -0.9, FL + 0.6, 3.1, e); rect('steelp', 'x', x, 0.9, 0.95, FL + 0.6, 3.1, e)
    for zc in (-1.15, 1.15):
        x0_, x1_ = sorted((x, x + e * 0.04)); box('head' if e < 0 else 'tail', x0_, x1_, 1.25, 1.45, zc - 0.12, zc + 0.12, skip=('e' if e < 0 else 'w'))
    x0_, x1_ = sorted((x, x + e * 0.03)); box('ledbg', x0_, x1_, 3.13, 3.45, -0.85, 0.85, skip=('e' if e < 0 else 'w'))
    if e < 0:
        bpy.ops.object.text_add(); t = bpy.context.object; t.data.body = 'HOLLIS ST  LOCAL'; t.data.size = 0.19; t.data.align_x = 'CENTER'; t.data.align_y = 'CENTER'
        t.data.extrude = 0.003; t.location = G(x - 0.035, 3.29, 0); t.rotation_euler = (math.pi / 2, 0, -math.pi / 2); t.data.materials.append(MATS['led'][0]); bpy.ops.object.convert(target='MESH'); t.name = 'sign'
# ---- roof: a chamfer to a flat top, two air conditioning units
rect('steelp', 'y', ROOF + 0.12, -L2, L2, -W2 + 0.12, W2 - 0.12, 1)
for sd in (1, -1):
    z0, z1 = sd * W2, sd * (W2 - 0.12)
    M.quad('steelp', [(-L2, ROOF, z0), (L2, ROOF, z0), (L2, ROOF + 0.12, z1), (-L2, ROOF + 0.12, z1)], (0, 0.7, sd * 0.7))
for e in (-1, 1):
    x = e * L2; M.quad('steelp', [(x, ROOF, -W2), (x, ROOF, W2), (x, ROOF + 0.12, W2 - 0.12), (x, ROOF + 0.12, -W2 + 0.12)], (e, 0, 0))
for xc in (-4.0, 4.0): box('steelp', xc - 1.3, xc + 1.3, ROOF + 0.12, ROOF + 0.45, -0.8, 0.8, skip='b')
# ---- underframe: equipment boxes, bogies with wheels, couplers
box('under', -L2 + 0.2, L2 - 0.2, 0.55, 0.72, -1.25, 1.25, skip='t')
for xc in (-2.5, 0.0, 2.6): box('under', xc - 0.9, xc + 0.9, 0.35, 0.55, -1.0, 1.0, skip='t')
for bx in (-5.6, 5.6):
    box('under', bx - 1.3, bx + 1.3, 0.25, 0.55, -1.05, -0.8, skip=''); box('under', bx - 1.3, bx + 1.3, 0.25, 0.55, 0.8, 1.05)
    box('under', bx - 0.25, bx + 0.25, 0.3, 0.55, -0.8, 0.8, skip='ns')
    for ax in (-0.95, 0.95):
        cyl('under', (bx + ax, 0.43, -0.9), (bx + ax, 0.43, 0.9), 0.07, 10, 'axle')
        for zw in (-0.7175, 0.7175): cyl('under', (bx + ax, 0.43, zw - 0.06), (bx + ax, 0.43, zw + 0.06), 0.43, 20, 'wheel')
for e in (-1, 1): box('under', min(e * L2, e * (L2 + 0.35)), max(e * L2, e * (L2 + 0.35)), 0.6, 0.8, -0.15, 0.15, skip=('w' if e > 0 else 'e'))
# ---- interior (seen through the windows and open doors): floor, cream walls, a ceiling with light strips, bench seats, poles
IW = W2 - 0.06
rect('floor', 'y', FL, -L2 + 0.05, L2 - 0.05, -(W2 - 0.05), W2 - 0.05, 1)
for sd in (1, -1):
    z = sd * IW; u = -L2 + 0.05
    for d in DOORS:   # open at the doors, so an open door shows the car, not a wall
        rect('interior', 'z', z, u, d - DW, FL, 3.35, -sd); rect('interior', 'z', z, d - DW, d + DW, DTOP, 3.35, -sd); u = d + DW
    rect('interior', 'z', z, u, L2 - 0.05, FL, 3.35, -sd)
    for d in DOORS:   # the pocket between skin and lining, closed at the opening's sides
        rect('interior', 'x', d - DW, *sorted((z, sd * (W2 - 0.05))), FL, DTOP, 1); rect('interior', 'x', d + DW, *sorted((z, sd * (W2 - 0.05))), FL, DTOP, -1)
rect('interior', 'y', 3.35, -L2 + 0.05, L2 - 0.05, -IW, IW, -1)
for e in (-1, 1): rect('interior', 'x', e * (L2 - 0.05), -IW, IW, FL, 3.35, -e)
for sd in (1, -1): rect('ilight', 'y', 3.34, -L2 + 0.4, L2 - 0.4, sd * 0.55 - 0.08, sd * 0.55 + 0.08, -1)
for a, b in WINS:
    for sd in (1, -1):
        z0, z1 = sorted((sd * IW, sd * (IW - 0.5))); box('seat', a + 0.05, b - 0.05, FL, FL + 0.45, z0, z1, skip='b' + ('s' if sd > 0 else 'n'))
for d in DOORS:
    for zc in (-0.55, 0.55): cyl('steelp', (d, FL, zc), (d, 3.35, zc), 0.02, 8, 'pole')

parts = M.build()
# door leaves become objects named for the game; everything else joins the body
objs = []
for bucket, os_ in parts.items():
    if bucket.startswith('door'):
        bpy.ops.object.select_all(action='DESELECT')
        for o in os_: o.select_set(True)
        bpy.context.view_layer.objects.active = os_[0]
        if len(os_) > 1: bpy.ops.object.join()
        d = bpy.context.view_layer.objects.active; d.name = bucket.replace('door', 'door_')
print('objects', len(SC.objects), 'faces', sum(len(o.data.polygons) for o in SC.objects if o.type == 'MESH'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT + '/train.glb', export_format='GLB', use_selection=True, export_apply=True, export_lights=False, export_cameras=False, export_yup=True)

if RENDER:
    import subprocess, time
    eng = [i.identifier for i in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    SC.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'
    try: SC.eevee.taa_render_samples = 16
    except Exception: pass
    SC.render.resolution_x, SC.render.resolution_y, SC.render.resolution_percentage = 1280, 720, 75
    SC.world = bpy.data.worlds.new('w'); SC.world.use_nodes = True; SC.world.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.022, 0.03, 1)
    for i, (x, y, z) in enumerate(((-6, 4.5, 4), (0, 4.5, 4), (6, 4.5, 4), (-10, 2, 0))):
        Lt = bpy.data.lights.new(f'L{i}', 'POINT'); Lt.energy = 600; o = bpy.data.objects.new(f'L{i}', Lt); o.location = G(x, y, z); SC.collection.objects.link(o)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.lens = 22
    # the doors open for the second shot
    for name, p, t, op in (('train_side', (-2, 2.5, 7.0), (1, 1.8, 0), 0), ('train_open', (2, 2.6, 4.0), (2, 1.9, 0), 1), ('train_front', (-14, 1.6, 2.5), (0, 1.8, 0), 0)):
        for o in SC.objects:
            if o.name.startswith('door_') and o.name[6] == 'p':
                o.location.x = 0.62 * op * (-1 if o.name.endswith('_l') else 1)
        try:
            tc = int(subprocess.run(['nvidia-smi', '--query-gpu=temperature.gpu', '--format=csv,noheader,nounits'], capture_output=True, text=True, creationflags=0x08000000).stdout.split()[0])
            while tc >= 78: time.sleep(10); tc = int(subprocess.run(['nvidia-smi', '--query-gpu=temperature.gpu', '--format=csv,noheader,nounits'], capture_output=True, text=True, creationflags=0x08000000).stdout.split()[0])
        except Exception: pass
        cam.location = G(*p); cam.rotation_euler = (G(*t) - G(*p)).to_track_quat('-Z', 'Y').to_euler()
        SC.render.filepath = f'{OUT}/review/{name}.png'; bpy.ops.render.render(write_still=True); print('shot', name)
print('DONE')
