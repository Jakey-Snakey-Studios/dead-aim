# Level 3 (The Subway Station): the station is built here, in background Blender, then reviewed from every angle before it goes in the game.
# Run headless:  blender -b --factory-startup --python tools/blender/subway_build.py -- <out dir> [render]
# Writes <out>/station.glb (shell and props, no lights), <out>/layout.json (collision boxes, lamps, glows) and, with "render",
# <out>/review/*.png (stills from the player's stops and wide angles) plus <out>/checks.txt (overlapping faces, props off the floor).
# Coordinates are the game's (x east, y up, z south). Blender gets (x, -z, y); the glTF exporter turns that back into the game's frame.
import bpy, bmesh, json, math, os, sys
from mathutils import Vector, Matrix

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = ARGS[0] if ARGS else 'C:/Users/jayda/Downloads/Game Assets/_staging/hollis-subway/build'
RENDER = 'render' in ARGS
GA = 'C:/Users/jayda/Downloads/Game Assets'
PH = GA + '/_staging/hollis-subway/ph'
os.makedirs(OUT + '/review', exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene

def G(x, y, z): return Vector((x, -z, y))

# ---------------------------------------------------------------- materials
MATS = {}
def tex_mat(key, tid, tile, rough=None, metal=0.0):
    m = bpy.data.materials.new(key); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    img = bpy.data.images.load(f'{PH}/tex/{tid}_c.jpg'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.links.new(t.outputs[0], b.inputs['Base Color'])
    rp = f'{PH}/tex/{tid}_r.jpg'
    if os.path.exists(rp) and rough is None:
        r = nt.nodes.new('ShaderNodeTexImage'); r.image = bpy.data.images.load(rp); r.image.colorspace_settings.name = 'Non-Color'; nt.links.new(r.outputs[0], b.inputs['Roughness'])
    else: b.inputs['Roughness'].default_value = rough if rough is not None else 0.7
    npth = f'{PH}/tex/{tid}_n.jpg'
    if os.path.exists(npth):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(npth); n.image.colorspace_settings.name = 'Non-Color'
        nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    b.inputs['Metallic'].default_value = metal
    MATS[key] = (m, tile); return m
def flat_mat(key, col, rough=0.6, metal=0.0, emit=None, strength=1.0):
    m = bpy.data.materials.new(key); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    MATS[key] = (m, 1.0); return m

tex_mat('tile', 'long_white_tiles', 1.27)
tex_mat('pfloor', 'concrete_floor_01', 2.0)
tex_mat('cfloor', 'dirty_tiles', 2.26)
tex_mat('ceil', 'concrete_floor_01', 2.6)
tex_mat('gravel', 'gravel_floor_02', 2.0)
tex_mat('steel', 'green_metal_rust', 1.5)
tex_mat('rust', 'rusty_metal_02', 1.5)
tex_mat('tunnel', 'concrete_floor_01', 3.0)
tex_mat('sleeper', 'concrete_floor_01', 1.0)
tex_mat('shutter', 'corrugated_iron_02', 2.0)
flat_mat('band', (0.07, 0.22, 0.16), 0.3)            # a glazed green tile band, the station's colour
flat_mat('yellow', (0.75, 0.55, 0.06), 0.55)         # platform edge strip
flat_mat('railtop', (0.5, 0.5, 0.52), 0.3, 0.9)      # polished rail heads
flat_mat('plate', (0.02, 0.02, 0.025), 0.4)          # sign plates
flat_mat('signtxt', (0.9, 0.9, 0.85), 0.5, emit=(1, 0.97, 0.9), strength=1.5)
flat_mat('glass', (0.05, 0.07, 0.08), 0.08, 0.3)     # booth glass (opaque, so the game can bake it)
flat_mat('brushed', (0.55, 0.56, 0.58), 0.35, 0.85)  # turnstile steel
flat_mat('diffuser', (0.9, 0.92, 0.9), 0.4, emit=(0.92, 0.97, 1.0), strength=4.0)
flat_mat('deadtube', (0.25, 0.25, 0.24), 0.5)
flat_mat('street', (0.05, 0.07, 0.12), 0.9, emit=(0.16, 0.2, 0.3), strength=0.6)  # night glow at the top of the stairs

# ---------------------------------------------------------------- mesh builder (one object per material, faces never overlap)
class MB:
    def __init__(s): s.bm = {}
    def quad(s, key, pts, normal):
        bm = s.bm.setdefault(key, bmesh.new()); uvl = bm.loops.layers.uv.verify(); T = MATS[key][1]
        vs = [G(*p) for p in pts]; n = G(*normal) if isinstance(normal, tuple) else normal
        fn = (vs[1] - vs[0]).cross(vs[2] - vs[0])
        if fn.dot(n) < 0: vs.reverse()
        f = bm.faces.new([bm.verts.new(v) for v in vs]); ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            c = l.vert.co; u, v = ((c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y)); l[uvl].uv = (u / T, v / T)
    def build(s, name):
        objs = []
        for k, bm in s.bm.items():
            me = bpy.data.meshes.new(f'{name}_{k}'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free()
            me.materials.append(MATS[k][0]); o = bpy.data.objects.new(f'{name}_{k}', me); SC.collection.objects.link(o); objs.append(o)
        s.bm = {}; return objs
M = MB()

def rect(key, axis, c, a0, a1, b0, b1, facing):
    """axis 'y': floor/ceiling at y=c over x a0..a1, z b0..b1. 'x': wall at x=c over z a0..a1, y b0..b1. 'z': wall at z=c over x a0..a1, y b0..b1."""
    if a1 - a0 < 1e-4 or b1 - b0 < 1e-4: return
    if axis == 'y': pts = [(a0, c, b0), (a1, c, b0), (a1, c, b1), (a0, c, b1)]; n = (0, facing, 0)
    elif axis == 'x': pts = [(c, b0, a0), (c, b0, a1), (c, b1, a1), (c, b1, a0)]; n = (facing, 0, 0)
    else: pts = [(a0, b0, c), (a1, b0, c), (a1, b1, c), (a0, b1, c)]; n = (0, 0, facing)
    M.quad(key, pts, n)

def wall(key, axis, c, a0, a1, b0, b1, facing, holes=(), band=None):
    """a wall face with rectangular holes [(u0,u1,v0,v1)], split into strips so nothing overlaps; band=(v0,v1) is a tile trim course"""
    cuts = sorted(holes); u = a0
    def piece(u0, u1, v0, v1):
        if band and v0 < band[1] and v1 > band[0]:
            rect(key, axis, c, u0, u1, v0, max(v0, band[0]), facing); rect('band', axis, c, u0, u1, max(v0, band[0]), min(v1, band[1]), facing); rect(key, axis, c, u0, u1, min(v1, band[1]), v1, facing)
        else: rect(key, axis, c, u0, u1, v0, v1, facing)
    for h0, h1, v0, v1 in cuts:
        piece(u, h0, b0, b1); piece(h0, h1, b0, v0); piece(h0, h1, v1, b1); u = h1
    piece(u, a1, b0, b1)

def box(key, x0, x1, y0, y1, z0, z1, skip=''):
    """a closed box; skip letters drop faces that touch something: t b n(-z) s(+z) w(-x) e(+x)"""
    if 't' not in skip: rect(key, 'y', y1, x0, x1, z0, z1, 1)
    if 'b' not in skip: rect(key, 'y', y0, x0, x1, z0, z1, -1)
    if 'n' not in skip: rect(key, 'z', z0, x0, x1, y0, y1, -1)
    if 's' not in skip: rect(key, 'z', z1, x0, x1, y0, y1, 1)
    if 'w' not in skip: rect(key, 'x', x0, z0, z1, y0, y1, -1)
    if 'e' not in skip: rect(key, 'x', x1, z0, z1, y0, y1, 1)

# ---------------------------------------------------------------- layout (see DESIGN.md, Level 3)
HH, CH, PIT, EDGE, FW = 4.4, 3.4, -1.3, 1.0, -4.5     # hall ceiling, ticket hall ceiling, track bed, platform edge z, far wall z
PX0, PX1 = -26.0, 30.0                                  # platform hall ends
CX0, CX1, CZ0, CZ1 = 14.0, 30.0, 11.5, 25.0            # ticket hall
BAND = (2.55, 2.8)
BOX = []   # collision: [cx, cz, hx, hz, h, climb, ramp]
LAMPS = []; GLOWS = []
def solid(x0, x1, z0, z1, h=6.0): BOX.append([(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, h, False, None])
def lift(x0, x1, z0, z1, h, ramp): BOX.append([(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, h, True, ramp])

# platform
rect('pfloor', 'y', 0, PX0, PX1, EDGE + 0.6, CZ0, 1)
rect('yellow', 'y', 0, PX0, PX1, EDGE, EDGE + 0.6, 1)
rect('tunnel', 'z', EDGE, PX0, PX1, PIT, 0, -1)                     # platform edge face, down to the track bed
# the track bed runs on through both tunnels
TX0, TX1 = -110.0, 110.0
rect('gravel', 'y', PIT, TX0, TX1, FW, EDGE, 1)
# far (track) wall and the hall's back wall, tiled with the green band
wall('tile', 'z', FW, PX0, PX1, PIT, HH, 1, band=BAND)
wall('tile', 'z', CZ0, PX0, PX1, 0, HH, -1, holes=[(CX0, CX1, 0, CH)], band=BAND)
# end walls: the tunnel portals over the track, a service passage in the west wall
wall('tile', 'x', PX0, FW, CZ0, PIT, HH, 1, holes=[(FW, EDGE, PIT, 3.2), (5.0, 9.0, 0, 2.6)], band=BAND)
wall('tile', 'x', PX1, FW, CZ0, PIT, HH, -1, holes=[(FW, EDGE, PIT, 3.2)], band=BAND)
# ceiling and the steel beams across it
rect('ceil', 'y', HH, PX0, PX1, FW, CZ0, -1)
BEAMS = [x for x in range(-21, 30, 6)]
for x in BEAMS:
    box('steel', x - 0.16, x + 0.16, HH - 0.42, HH, FW, CZ0, skip='tns')
# columns: I-beams on the platform (flanges and a web), one row
COLS = [x for x in range(-21, 30, 6)]
for x in COLS:
    z = 5.0
    box('steel', x - 0.15, x + 0.15, 0, HH - 0.42, z - 0.15, z - 0.11, skip='tb'); box('steel', x - 0.15, x + 0.15, 0, HH - 0.42, z + 0.11, z + 0.15, skip='tb')
    box('steel', x - 0.025, x + 0.025, 0, HH - 0.42, z - 0.11, z + 0.11, skip='tbns')
    solid(x - 0.2, x + 0.2, z - 0.2, z + 0.2, HH)
# tunnels beyond the portals (dark, a lamp now and then)
for (x0, x1, s) in ((TX0, PX0, 1), (PX1, TX1, -1)):
    rect('tunnel', 'z', FW, x0, x1, PIT, 3.2, 1); rect('tunnel', 'z', EDGE, x0, x1, PIT, 3.2, -1); rect('tunnel', 'y', 3.2, x0, x1, FW, EDGE, -1)
# header between the hall ceiling and the portal tops is part of the end walls (hole top 3.2)

# rails, sleepers and the covered third rail (rails at gauge 1.435 on the track centre z -1.75)
TZ = -1.75
for x in range(int(TX0), int(TX1), 1):
    for k in (0, 0.5):
        xs = x + k
        box('sleeper', xs - 0.12, xs + 0.12, PIT, PIT + 0.12, TZ - 1.25, TZ + 1.25, skip='b')
for dz in (-0.7175, 0.7175):
    z = TZ + dz
    box('rust', TX0, TX1, PIT + 0.12, PIT + 0.27, z - 0.035, z + 0.035, skip='bwet')
    rect('railtop', 'y', PIT + 0.27, TX0, TX1, z - 0.035, z + 0.035, 1)
box('rust', TX0, TX1, PIT, PIT + 0.35, FW + 0.35, FW + 0.45, skip='bwet')                 # third rail housing
box('sleeper', TX0, TX1, PIT + 0.35, PIT + 0.39, FW + 0.25, FW + 0.6, skip='we')          # its cover board

# ---------------------------------------------------------------- the ticket hall
rect('pfloor', 'y', 0, CX0, CX1, CZ0, CZ1, 1)
rect('ceil', 'y', CH, CX0, CX1, CZ0, CZ1, -1)
SW_, SE_, SS_ = (17.0, 21.0), (17.0, 21.0), (19.0, 25.0)
wall('tile', 'x', CX0, CZ0, CZ1, 0, CH, 1, holes=[(SW_[0], SW_[1], 0, 2.6)], band=BAND)
wall('tile', 'x', CX1, CZ0, CZ1, 0, CH, -1, holes=[(SE_[0], SE_[1], 0, 2.6)], band=BAND)
wall('tile', 'z', CZ1, CX0, CX1, 0, CH, -1, holes=[(SS_[0], SS_[1], 0, 2.6)], band=BAND)
# the header over the ticket hall's opening, seen from the platform

def stairs(kind, x0, x1, z0, z1, d, rise=HH, run=7.0, land=1.6):
    """(0.27.0: the page raises each opening to the hall ceiling and hangs the EXIT sign under it, see dress() in beta/src/subway.js)
    a stairwell leaving the ticket hall: d is the climb direction ('w', 'e' or 's'); x0..x1 or z0..z1 is the opening span"""
    n = 25; tr = run / n; ry = rise / n
    for i in range(n):
        a, b = i * tr, (i + 1) * tr; y0, y1 = i * ry, (i + 1) * ry
        if d == 'w': X = lambda t: x0 - t; rect('pfloor', 'y', y1, X(b), X(a), z0, z1, 1); rect('pfloor', 'x', X(a), z0, z1, y0, y1, 1)
        if d == 'e': X = lambda t: x1 + t; rect('pfloor', 'y', y1, X(a), X(b), z0, z1, 1); rect('pfloor', 'x', X(a), z0, z1, y0, y1, -1)
        if d == 's': Z = lambda t: z1 + t; rect('pfloor', 'y', y1, x0, x1, Z(a), Z(b), 1); rect('pfloor', 'z', Z(a), x0, x1, y0, y1, -1)
        # a steel nosing on every tread edge, sitting on the tread
        if d == 'w': box('brushed', X(a) - 0.05, X(a), y1, y1 + 0.008, z0, z1, skip='bns')
        if d == 'e': box('brushed', X(a), X(a) + 0.05, y1, y1 + 0.008, z0, z1, skip='bns')
        if d == 's': box('brushed', x0, x1, y1, y1 + 0.008, Z(a), Z(a) + 0.05, skip='bwe')
    # handrails on both side walls, 0.9 m over the nosing line, on brackets
    for k in range(2):
        if d in 'we':
            sg = -1 if d == 'w' else 1; xa_ = x0 if d == 'w' else x1; zr_ = (z0 + 0.08) if k == 0 else (z1 - 0.08)
            p0 = G(xa_ + sg * 0.3, 0.9 + 0.3 * ry / tr, zr_); p1 = G(xa_ + sg * (run - 0.2), 0.9 + (run - 0.2) * ry / tr, zr_)
        else:
            xr_ = (x0 + 0.08) if k == 0 else (x1 - 0.08); p0 = G(xr_, 0.9 + 0.3 * ry / tr, z1 + 0.3); p1 = G(xr_, 0.9 + (run - 0.2) * ry / tr, z1 + run - 0.2)
        dv = p1 - p0; bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.025, depth=dv.length, location=(p0 + p1) / 2)
        c = bpy.context.object; c.rotation_euler = Vector((0, 0, 1)).rotation_difference(dv.normalized()).to_euler(); c.data.materials.append(MATS['brushed'][0]); c.name = 'handrail'
    top = rise + 2.6
    if d in 'we':
        sgn = -1 if d == 'w' else 1; xa = x0 if d == 'w' else x1; xr = xa + sgn * run; xl = xr + sgn * land
        lo, hi = sorted((xa, xl)); rect('pfloor', 'y', rise, *sorted((xr, xl)), z0, z1, 1)
        rect('tile', 'z', z0, lo, hi, 0, top, 1); rect('tile', 'z', z1, lo, hi, 0, top, -1)
        # sloped soffit from the opening header (2.6) up to the landing's headroom, then flat
        M.quad('ceil', [(xa, 2.6, z0), (xr, top, z0), (xr, top, z1), (xa, 2.6, z1)], (0, -1, 0)); rect('ceil', 'y', top, *sorted((xr, xl)), z0, z1, -1)
        rect('street', 'x', xl, z0, z1, rise, top, -sgn)          # the doorway out to the night street
        lift(min(xa, xr), max(xa, xr), z0, z1, rise, [sgn, 0]); lift(*sorted((xr, xl)), z0, z1, rise, [0, 0])
        LAMPS.append([(xr + xl) / 2, top - 0.3, (z0 + z1) / 2])
        return (xl - sgn * 0.6, (z0 + z1) / 2)
    za = z1; zr = za + run; zl = zr + land
    rect('pfloor', 'y', rise, x0, x1, zr, zl, 1)
    rect('tile', 'x', x0, za, zl, 0, top, 1); rect('tile', 'x', x1, za, zl, 0, top, -1)
    M.quad('ceil', [(x0, 2.6, za), (x0, top, zr), (x1, top, zr), (x1, 2.6, za)], (0, -1, 0)); rect('ceil', 'y', top, x0, x1, zr, zl, -1)
    rect('street', 'z', zl, x0, x1, rise, top, -1)
    lift(x0, x1, za, zr, rise, [0, 1]); lift(x0, x1, zr, zl, rise, [0, 0])
    LAMPS.append([(x0 + x1) / 2, top - 0.3, (zr + zl) / 2])
    return ((x0 + x1) / 2, zl - 0.6)

TOPW = stairs('w', CX0, CX0, *SW_, 'w'); TOPE = stairs('e', CX1, CX1, *SE_, 'e'); TOPS = stairs('s', *SS_, CZ1, CZ1, 's')

# ---------------------------------------------------------------- the service passage (west): a corridor that turns a corner
PZ0, PZ1, PW0, PW1 = 5.0, 9.0, -37.0, -33.0
rect('pfloor', 'y', 0, PW1, PX0, PZ0, PZ1, 1); rect('pfloor', 'y', 0, PW0, PW1, PZ0, 24.0, 1)
rect('ceil', 'y', 2.6, PW1, PX0, PZ0, PZ1, -1); rect('ceil', 'y', 2.6, PW0, PW1, PZ0, 24.0, -1)
rect('tunnel', 'z', PZ0, PW0, PX0, 0, 2.6, 1)            # north wall of the corridor and the corner
rect('tunnel', 'z', PZ1, PW1, PX0, 0, 2.6, -1)           # south wall of the corridor
rect('tunnel', 'x', PW0, PZ0, 24.0, 0, 2.6, 1)           # west wall of the leg
rect('tunnel', 'x', PW1, PZ1, 24.0, 0, 2.6, -1)          # east wall of the leg
rect('shutter', 'z', 24.0, PW0, PW1, 0, 2.6, -1)         # a rolled-down shutter at the far end
LAMPS.append([-29.5, 2.35, 7.0]); LAMPS.append([-35.0, 2.35, 15.0])

# ---------------------------------------------------------------- collision: the solid ground outside every walkable space
A = 40.0
solid(-A, A, -A, FW)                                                      # rock behind the track wall
BOX.append([0, (FW + EDGE) / 2, 110.0, (EDGE - FW) / 2, 0.12, False, None])  # the track pit: nobody walks the tracks
solid(PX1, A, EDGE, SE_[0]); solid(PX1, A, SE_[1], A); solid(TOPE[0] + 0.6, A, SE_[0], SE_[1])
solid(CX0, SS_[0], CZ1, A); solid(SS_[1], CX1, CZ1, A); solid(SS_[0], SS_[1], TOPS[1] + 0.6, A)
solid(PX0, CX0, CZ0, SW_[0]); solid(PX0, CX0, SW_[1], A); solid(PX0, TOPW[0] - 0.6, SW_[0], SW_[1])
solid(-A, PX0, EDGE, PZ0); solid(PW1, PX0, PZ1, A); solid(-A, PW0, PZ0, A); solid(PW0, PW1, 24.0, A)

# ---------------------------------------------------------------- props (Poly Haven, CC0)
def load(id_, keep=None):
    path = f'{PH}/mod/{id_}/{id_}.gltf'; before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    for o in new:
        if o.type != 'MESH' or (keep and not any(k == o.name.split('.')[0] for k in keep)): bpy.data.objects.remove(o, do_unlink=True)
    return [o for o in bpy.data.objects if o not in before]
LIB = bpy.data.collections.new('lib')
def slim(o, cap=2500):
    """heavy scanned props are decimated to about cap faces (the game also halves them again)"""
    if o.type == 'MESH' and len(o.data.polygons) > cap:
        md = o.modifiers.new('dec', 'DECIMATE'); md.ratio = cap / len(o.data.polygons)
def proto(id_, keep=None):
    objs = load(id_, keep)
    for o in objs:
        for c in o.users_collection: c.objects.unlink(o)
        LIB.objects.link(o); slim(o)
    return objs
PROPS = []
def place(objs, x, z, ry=0.0, y=0.0, s=1.0):
    """copy a prop (linked meshes), its lowest point on y, centred on x/z in the game frame, turned ry about the vertical"""
    lo = min((o.matrix_world @ Vector(c)).z for o in objs for c in o.bound_box)
    xs = [(o.matrix_world @ Vector(c)) for o in objs for c in o.bound_box]; cx = (min(v.x for v in xs) + max(v.x for v in xs)) / 2; cy = (min(v.y for v in xs) + max(v.y for v in xs)) / 2
    T = Matrix.Translation(G(x, y, z)) @ Matrix.Rotation(ry, 4, 'Z') @ Matrix.Scale(s, 4) @ Matrix.Translation(Vector((-cx, -cy, -lo)))
    out = []
    for o in objs:
        n = o.copy(); n.matrix_world = T @ o.matrix_world; SC.collection.objects.link(n); out.append(n)
    PROPS.append((out, y)); return out

BARREL = proto('Barrel_01'); CAN = proto('metal_trash_can', ['metal_trash_can_rust', 'metal_trash_can_rust_lid', 'metal_trash_can_rust_handle_left', 'metal_trash_can_rust_handle_right'])
BENCH = proto('modular_street_seating', ['seat_bench', 'legs_double']); BOXC = proto('cardboard_box_01'); CRATE = proto('industrial_pastic_container')
WLAMP = proto('industrial_wall_lamp')
for o in WLAMP:
    for m in o.data.materials:
        if 'glass' in m.name.lower():
            b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Emission Color'].default_value = (1, 0.75, 0.45, 1); b.inputs['Emission Strength'].default_value = 3.0
def bb(objs):
    vs = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]; return Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))), Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
# the bench kit is modular: one seat on two leg frames
for o in BENCH:
    if o.name.startswith('seat_bench'): seat = o
legs = [o for o in BENCH if o.name.startswith('legs_double')][0]
legs2 = legs.copy(); LIB.objects.link(legs2)
sl, sh = bb([seat]); sc = (sl + sh) / 2
for lg, dx in ((legs, -0.75), (legs2, 0.75)):
    ll, lh = bb([lg]); lc = (ll + lh) / 2; lg.matrix_world = Matrix.Translation(Vector((sc.x + dx - lc.x, sc.y - lc.y, -ll.z))) @ lg.matrix_world
lt = bb([legs])[1].z; seat.matrix_world = Matrix.Translation(Vector((0, 0, lt - sl.z))) @ seat.matrix_world
BENCH = [seat, legs, legs2]

# ceiling fluorescents, two rows between the beams; every fourth one dead (dark platform patches)
def fixture(x, z, ceil, dead=False, hang=0.35):
    """a 2.4 m twin-tube fluorescent fitting on two rods: steel housing, a glowing diffuser underneath (grey when the tubes are dead)"""
    y1 = ceil - hang; y0 = y1 - 0.1
    box('brushed', x - 1.2, x + 1.2, y0, y1, z - 0.16, z + 0.16, skip='b'); rect('deadtube' if dead else 'diffuser', 'y', y0, x - 1.18, x + 1.18, z - 0.14, z + 0.14, -1)
    rect('brushed', 'y', y0, x - 1.2, x + 1.2, z - 0.16, z - 0.14, -1); rect('brushed', 'y', y0, x - 1.2, x + 1.2, z + 0.14, z + 0.16, -1)
    rect('brushed', 'y', y0, x - 1.2, x - 1.18, z - 0.14, z + 0.14, -1); rect('brushed', 'y', y0, x + 1.18, x + 1.2, z - 0.14, z + 0.14, -1)
    for dx in (-0.9, 0.9): box('steel', x + dx - 0.01, x + dx + 0.01, y1, ceil, z - 0.01, z + 0.01, skip='tb')
    if not dead: LAMPS.append([x, y0 - 0.1, z])
    else: GLOWS.append([x, z, 'dead'])
k = 0
for x in range(-24, 30, 6):
    for z in (2.6, 8.4):
        fixture(x, z, HH, dead=(k % 4 == 3)); k += 1
for x in (18.0, 22.0, 26.0):
    for z in (16.0, 21.5): fixture(x, z, CH, hang=0.12)
for x in (-44, -60, -76, 44, 60, 76):                         # tunnel wall lamps, dim pools in the dark
    place(WLAMP, x, FW + 0.1, 0, 1.8); LAMPS.append([x, 1.6, FW + 0.7])
def pipe(p0, p1, r, key='rust'):
    a, b = G(*p0), G(*p1); dv = b - a; bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=r, depth=dv.length, location=(a + b) / 2)
    c = bpy.context.object; c.rotation_euler = Vector((0, 0, 1)).rotation_difference(dv.normalized()).to_euler(); c.data.materials.append(MATS[key][0]); c.name = 'pipe'
for (z, y, r) in ((-3.9, 3.72, 0.11), (-3.55, 3.78, 0.06), (-3.3, 3.8, 0.04), (10.9, 3.75, 0.09), (11.15, 3.8, 0.05)):
    pipe((PX0, y, z), (PX1, y, z), r, 'rust' if r > 0.08 else 'steel')
    for x in range(-24, 30, 3): box("steel", x + 1.48, x + 1.52, y + r, HH, z - 0.02, z + 0.02, skip="tb")   # hangers, clear of the beams
for (x, y, r) in ((15.0, 3.2, 0.05), (29.0, 3.2, 0.07)):
    pipe((x, y, CZ0), (x, y, CZ1), r, 'steel')
# water leaks streaking down the tiles from the ceiling joints (ambientCG Leaking decals, CC0)
DEC = GA + '/_staging/hollis-subway/dec'
def leak_mat(n):
    key = 'leak_' + n
    if key in MATS: return key
    m = bpy.data.materials.new(key); m.use_nodes = True; nt = m.node_tree; b = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED')
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{DEC}/{n}.png'); nt.links.new(t.outputs[0], b.inputs['Base Color']); nt.links.new(t.outputs[1], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = 0.25
    try: m.surface_render_method = 'BLENDED'
    except Exception: m.blend_method = 'BLEND'
    MATS[key] = (m, 1.0); return key
LEAKS = 0
def leak(n, x, z, face, axis, w, top, h):
    """a stain plane 6 mm off a wall: axis 'z' wall at z (facing face), 'x' wall at x"""
    global LEAKS; LEAKS += 1; key = leak_mat(n)
    if axis == 'z': pts = [(x - w / 2, top - h, z + face * 0.006), (x + w / 2, top - h, z + face * 0.006), (x + w / 2, top, z + face * 0.006), (x - w / 2, top, z + face * 0.006)]
    else: pts = [(x + face * 0.006, top - h, z - w / 2), (x + face * 0.006, top - h, z + w / 2), (x + face * 0.006, top, z + w / 2), (x + face * 0.006, top, z - w / 2)]
    me = bpy.data.meshes.new('leak'); vs = [G(*q) for q in pts]; me.from_pydata(vs, [], [[0, 1, 2, 3]]); me.uv_layers.new(); uv = me.uv_layers[0].data
    for i, (u, v) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv[i].uv = (u, v)
    n_ = me.polygons[0].normal; want = G(0, 0, face) if axis == 'z' else G(face, 0, 0)
    if n_.dot(want) < 0: me.flip_normals()
    me.materials.append(MATS[key][0]); o = bpy.data.objects.new('leak', me); SC.collection.objects.link(o)
for (n, x) in (('Leaking003', -23.0), ('Leaking005', -9.5), ('Leaking007', 4.0), ('Leaking003', 16.5), ('Leaking005', 27.0)):
    leak(n, x, FW, 1, 'z', 2.4, HH - 0.05, 1.8)
for (n, x) in (('Leaking007', -17.0), ('Leaking003', -1.0), ('Leaking005', 9.0)):
    leak(n, x, CZ0, -1, 'z', 2.0, HH - 0.05, 1.6)
leak('Leaking005', CX0, 23.0, 1, 'x', 1.8, CH - 0.02, 1.4); leak('Leaking007', CX1, 13.2, -1, 'x', 1.6, CH - 0.02, 1.3)
# a police work light left on the platform, and a Jersey-barrier barricade half across the service passage
def proto_ga(folder, fname, keep=None):
    path = f'{GA}/Models/Poly Haven/{folder}/{fname}'; before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new: mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    for o in new:
        if o.type != 'MESH' or (keep and not o.name.startswith(keep)): bpy.data.objects.remove(o, do_unlink=True)
    objs = [o for o in bpy.data.objects if o not in before]
    for o in objs:
        for c in o.users_collection: c.objects.unlink(o)
        LIB.objects.link(o); slim(o)
    return objs
FLOOD = proto_ga('flood_lights', 'flood_lights_1k.gltf', 'flood_lights_standing_double_a_'); JB = proto_ga('concrete_road_barrier', 'concrete_road_barrier.gltf')
print('flood parts', [(o.name, tuple(round(v, 2) for v in o.dimensions)) for o in FLOOD][:6])
place(FLOOD, -21.5, 9.2, 2.4); BOX.append([-21.5, 9.2, 0.5, 0.5, 1.6, False, None]); LAMPS.append([-21.0, 1.7, 8.6])
place(JB, -27.4, 5.9, math.pi / 2 + 0.15); BOX.append([-27.4, 5.9, 0.35, 1.1, 0.85, True, None])
place(JB, -29.0, 8.2, math.pi / 2 - 0.4); BOX.append([-29.0, 8.2, 0.5, 1.1, 0.85, True, None])
# benches against the back wall, trash cans by the columns, clutter at the west end
for x in (-20.0, -8.0, 4.0):
    place(BENCH, x, 10.9, 0); BOX.append([x, 10.9, 0.95, 0.35, 0.5, True, None])
for x in (-15.0, 3.0, 21.0):
    place(CAN, x + 0.55, 5.0, 0.4); BOX.append([x + 0.55, 5.0, 0.32, 0.32, 0.9, False, None])
for (x, z, r) in ((-23.5, 2.6, 0.3), (-24.2, 3.4, 1.1), (-22.6, 10.6, 0.0)):
    place(BARREL, x, z, r); BOX.append([x, z, 0.3, 0.3, 0.88, False, None])
for (x, z, r) in ((-24.6, 9.8, 0.2), (-24.0, 10.4, 1.4), (12.6, 10.8, 0.5)):
    place(CRATE, x, z, r); BOX.append([x, z, 0.35, 0.35, 0.42, True, None])
for (x, z, r) in ((-30.0, 6.0, 0.4), (-34.5, 13.0, 1.0), (-35.6, 18.5, 2.0), (-23.0, 9.6, 0.8)):
    place(BOXC, x, z, r)

# ---------------------------------------------------------------- turnstiles and the token booth (modelled here)
TZL = 14.0
def turnstile(x):
    box('brushed', x - 0.14, x + 0.14, 0, 0.98, TZL - 0.45, TZL + 0.45, skip='b')
    # the tripod hub and its three arms, turned toward the walkway on the +x side
    hub = G(x + 0.16, 0.86, TZL)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.06, depth=0.08, location=hub); c = bpy.context.object; c.rotation_euler = (0, math.pi / 2, 0); c.data.materials.append(MATS['brushed'][0]); c.name = 'turnstile_hub'
    for d in ((1, 0, 0), (0.45, -0.62, 0.64), (0.45, -0.62, -0.64)):
        dv = G(*d).normalized(); bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.02, depth=0.5, location=hub + dv * 0.27)
        c = bpy.context.object; c.rotation_euler = Vector((0, 0, 1)).rotation_difference(dv).to_euler(); c.data.materials.append(MATS['brushed'][0]); c.name = 'turnstile_arm'
    BOX.append([x, TZL, 0.16, 0.47, 1.0, True, None])
TS = [16.0, 17.6, 19.2, 20.8, 23.4, 25.0, 26.6]          # 21.5..22.6 is the open service gate the rail passes through
for x in TS: turnstile(x)
box('brushed', CX0, 15.84, 0.95, 1.0, TZL - 0.03, TZL + 0.03, skip='we')                 # railings to the walls
for x0, x1 in ((CX0, 15.84),):
    for px in (14.6, 15.3): box('brushed', px - 0.025, px + 0.025, 0, 0.95, TZL - 0.025, TZL + 0.025, skip='bt')
BOX.append([(CX0 + 15.84) / 2, TZL, (15.84 - CX0) / 2, 0.08, 1.0, True, None])
# the token booth: steel lower panels, dark glass, a roof, between the last turnstile and the east wall
BX0, BX1, BZ0, BZ1 = 27.0, 30.0, 12.6, 15.6
box('brushed', BX0, BX1, 0, 1.1, BZ0, BZ1, skip='be'); box('glass', BX0, BX1, 1.1, 2.3, BZ0, BZ1, skip='tbe'); box('steel', BX0 - 0.1, BX1, 2.3, 2.5, BZ0 - 0.1, BZ1 + 0.1, skip='e')
solid(BX0, BX1, BZ0, BZ1, 2.5)
for i in range(5):
    x = BX0 + i * (BX1 - BX0) / 4; box('steel', x - 0.03, x + 0.03, 1.1, 2.3, BZ0 - 0.03, BZ0, skip='tbs')
    x = BX0 + i * (BX1 - BX0) / 4; box('steel', x - 0.03, x + 0.03, 1.1, 2.3, BZ1, BZ1 + 0.03, skip='tbn')
for i in range(1, 4):
    z = BZ0 + i * (BZ1 - BZ0) / 4; box('steel', BX0 - 0.03, BX0, 1.1, 2.3, z - 0.03, z + 0.03, skip='tbe')
box('brushed', BX0 - 0.25, BX0, 1.05, 1.1, 13.6, 14.6, skip='e')       # the token tray
# signs: station name panels hung over the platform and on the track wall, exits over the stair openings
def sign(text, x, y, z, w, h, ry=0.0, size=0.42, wall_=0):
    """a black plate with white letters. Hung plates (wall_ 0) read both ways; wall plates face wall_ (+1/-1) with no back face"""
    if ry == 0:
        box('plate', x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - 0.02, z + 0.02, skip=('n' if wall_ > 0 else 's') if wall_ else '')
    else:
        box('plate', x - 0.02, x + 0.02, y - h / 2, y + h / 2, z - w / 2, z + w / 2, skip=('w' if wall_ > 0 else 'e') if wall_ else '')
    sides = [wall_] if wall_ else [1, -1]
    for sd in sides:
        bpy.ops.object.text_add(); t = bpy.context.object; t.data.body = text; t.data.size = size; t.data.align_x = 'CENTER'; t.data.align_y = 'CENTER'; t.data.extrude = 0.004
        if ry == 0: t.location = G(x, y, z + sd * 0.026); t.rotation_euler = (math.pi / 2, 0, 0 if sd > 0 else math.pi)
        else: t.location = G(x + sd * 0.026, y, z); t.rotation_euler = (math.pi / 2, 0, math.pi / 2 if sd > 0 else -math.pi / 2)
        t.data.materials.append(MATS['signtxt'][0]); bpy.ops.object.convert(target='MESH'); t.name = 'sign_' + text.replace(' ', '_')
sign('TOKENS', BX0 + 1.5, 2.4, BZ1 + 0.15, 1.6, 0.3, size=0.2)
for x in (-12.0, 12.0):
    sign('HOLLIS ST', x, 3.55, 3.0, 2.6, 0.55)
    for dx in (-1.0, 1.0): box('steel', x + dx - 0.01, x + dx + 0.01, 3.83, HH - 0.42, 2.99, 3.01, skip='tb')
for x in (-20.0, 0.0, 20.0): sign('HOLLIS ST', x, 2.15, FW + 0.02, 3.0, 0.6, wall_=1)
sign('EXIT', CX0 + 0.02, 2.95, 19.0, 1.0, 0.36, ry=1, size=0.26, wall_=1)
sign('EXIT', CX1 - 0.02, 2.95, 19.0, 1.0, 0.36, ry=1, size=0.26, wall_=-1)
sign('TO TRAINS', 22.0, 2.95, CZ0 + 0.3, 2.2, 0.4, size=0.28)
for dx in (-0.9, 0.9): box('steel', 22.0 + dx - 0.01, 22.0 + dx + 0.01, 3.15, CH, CZ0 + 0.29, CZ0 + 0.31, skip='tb')

# ---------------------------------------------------------------- review lighting (the game bakes its own from LAMPS)
SC.world = bpy.data.worlds.new('w'); SC.world.use_nodes = True
SC.world.node_tree.nodes['Background'].inputs[0].default_value = (0.004, 0.005, 0.008, 1)
for i, (x, y, z) in enumerate(LAMPS):
    L = bpy.data.lights.new(f'L{i}', 'POINT'); L.energy = 220 if y > 3 else 60; L.color = (0.86, 0.93, 1.0) if y > 3 else (1, 0.8, 0.55); L.shadow_soft_size = 0.4
    o = bpy.data.objects.new(f'L{i}', L); o.location = G(x, y, z); SC.collection.objects.link(o)

# ---------------------------------------------------------------- build, checks, export
SHELL = M.build('shell')
def coplanar_check(objs):
    """faces from any two meshes (or one) lying in the same plane and overlapping: the z-fighting the flicker scan finds in game"""
    rows = []
    for o in objs:
        mw = o.matrix_world
        for p in o.data.polygons:
            n = (mw.to_3x3() @ p.normal).normalized(); ax = max(range(3), key=lambda i: abs(n[i]))
            if abs(n[ax]) < 0.999: continue
            vs = [mw @ o.data.vertices[v].co for v in p.vertices]; d = round(vs[0][ax], 3)
            oth = [i for i in range(3) if i != ax]; lo = [min(v[i] for v in vs) for i in oth]; hi = [max(v[i] for v in vs) for i in oth]
            rows.append((ax, d, lo, hi, o.name, p.area))
    rows.sort(key=lambda r: (r[0], r[1])); bad = []
    i = 0
    while i < len(rows):
        j = i
        while j < len(rows) and rows[j][0] == rows[i][0] and abs(rows[j][1] - rows[i][1]) < 0.004: j += 1
        grp = rows[i:j]
        if len(grp) < 400:
            for a in range(len(grp)):
                for b in range(a + 1, len(grp)):
                    A_, B_ = grp[a], grp[b]; ox = min(A_[3][0], B_[3][0]) - max(A_[2][0], B_[2][0]); oy = min(A_[3][1], B_[3][1]) - max(A_[2][1], B_[2][1])
                    if ox > 0.01 and oy > 0.01: bad.append((A_[4], B_[4], 'xyz'[A_[0]], A_[1], round(ox * oy, 3)))
        i = j
    return bad
bad = coplanar_check(SHELL)
lines = [f'coplanar overlaps: {len(bad)}'] + [str(b) for b in bad[:40]]
# props must sit on their floor: lowest point within 2 cm of the intended height
off = []
for objs, y in PROPS:
    lo = min((o.matrix_world @ Vector(c)).z for o in objs for c in o.bound_box)
    if abs(lo - y) > 0.02 and y < 3: off.append((objs[0].name, round(lo - y, 3)))
lines.append(f'props off the floor: {len(off)}'); lines += [str(o) for o in off[:20]]
tris = sum(len(o.data.polygons) for o in SC.objects if o.type == 'MESH')
lines.append(f'faces: {tris}, lamps: {len(LAMPS)}, boxes: {len(BOX)}')
open(OUT + '/checks.txt', 'w').write('\n'.join(lines)); print('\n'.join(lines))

json.dump({'boxes': BOX, 'lamps': LAMPS, 'dead': GLOWS, 'stairsTop': {'w': TOPW, 'e': TOPE, 's': TOPS}}, open(OUT + '/layout.json', 'w'))
for o in list(LIB.objects): pass
bpy.ops.object.select_all(action='DESELECT')
for o in SC.collection.objects:
    if o.type == 'MESH': o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT + '/station.glb', export_format='GLB', use_selection=True, export_apply=True, export_lights=False, export_cameras=False, export_yup=True)

# ---------------------------------------------------------------- review renders from the stops and wide angles
if RENDER:
    eng = [i.identifier for i in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    SC.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'
    SC.render.resolution_x, SC.render.resolution_y = 1280, 720
    SC.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    SC.view_settings.exposure = 0.6
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.lens = 18
    SHOTS = [('01_start_turnstiles', (22, 1.6, 24), (22, 1.2, 10)), ('02_turnstiles_west', (22, 1.6, 19.5), (8, 2.5, 19)),
             ('03_turnstiles_east', (22, 1.6, 19.5), (36, 2.5, 19)), ('04_back_up_stairs', (22, 1.6, 15), (22, 2.5, 34)),
             ('05_platform_west', (20, 1.6, 6.5), (-26, 1.2, 7)), ('06_platform_track', (20, 1.6, 6.5), (10, 0.2, -3)),
             ('07_platform_east', (6, 1.6, 7.5), (32, 1.0, 3)), ('08_passage', (-16, 1.6, 7), (-38, 1.2, 7)),
             ('09_passage_leg', (-35, 1.6, 6.2), (-35, 1.2, 22)), ('10_track_level', (28, -0.2, -1.5), (-20, 0.5, 0)),
             ('11_hall_from_platform', (24, 1.6, 4), (24, 1.4, 22))]
    import subprocess, time
    try: SC.eevee.taa_render_samples = 16
    except Exception: pass
    SC.render.resolution_percentage = 75
    def cool():
        for _ in range(60):
            try: tc = int(subprocess.run(['nvidia-smi', '--query-gpu=temperature.gpu', '--format=csv,noheader,nounits'], capture_output=True, text=True, creationflags=0x08000000).stdout.strip().splitlines()[0])
            except Exception: return
            if tc < 78: return
            print('cooling', tc); time.sleep(10)
    for name, p, t in SHOTS:
        cool()
        cam.location = G(*p); d = G(*t) - G(*p); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = 12 if name.startswith('11') else 18
        SC.render.filepath = f'{OUT}/review/{name}.png'; bpy.ops.render.render(write_still=True); print('shot', name)
print('DONE')
