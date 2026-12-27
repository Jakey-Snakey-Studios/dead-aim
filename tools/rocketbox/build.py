# Microsoft Rocketbox people (MIT) into Hollis Street's dead.
# blender -b --factory-startup -P tools/rocketbox/build.py -- "<Game Assets>" <out folder> <key,key,...|all>
#
# In an artist's order, nothing patched later than the layer it belongs to:
#   1. face   the jaw hangs and the lids droop, with the model's own face bones, then that becomes the rest shape
#   2. hands  finger shape copied by joint direction from Mixamo's "zombie idle" (no made-up curl)
#   3. rig    3ds Max Biped names and parents become Mixamo ones, face bones fold into the head
#   4. skin   painted by where each texel sits on the BODY (metres), so blood runs down across texture seams. Flesh inside
#             wounds is the painted muscle of Mixamo's Copzombie, colour and bumps; splashes are the studio's blood decals
import bpy, sys, os, math, json
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

GA, OUT, KEYS = sys.argv[sys.argv.index('--') + 1:][:3]
SRC = os.path.join(GA, 'Models', 'People', 'Rocketbox (MIT)')
ZOM = os.path.join(GA, 'Mixamo', 'Major Invasion', 'Zombies')
BLOOD = os.path.join(GA, 'Decals', 'Blood', 'Studio made')
N = 1024
os.makedirs(OUT, exist_ok=True)

# tint: dead skin; jaw: degrees open; lids: metres down (left, right); bites: (bone, offset in metres, radius)
# x+ is the body's own left, y- is forward, z+ is up. splash: (picture, x, z, size in metres, turn, front or back)
CAST = {
    'nurse': dict(tie=1, src='Medical_Female_01', tint=(.62, .65, .60), jaw=15, lids=(.0035, .001), eye=(.80, .82, .78), arms=True, grime=.55, seed=3,
                  bites=[('L Clavicle', (.075, -.035, .055), .058), ('R Forearm', (-.07, -.03, -.06), .046), ('Spine', (-.09, -.10, .03), .05)],
                  splash=[('blood_splat_02', -.03, 1.27, .42, .4, 1), ('blood_spray_03', .09, 1.02, .46, 2.1, 1), ('blood_splat_05', -.07, .62, .3, 1.2, 1), ('blood_splat_04', .04, 1.2, .4, 2.6, -1)]),
    'doctor': dict(src='Medical_Male_03', tint=(.60, .64, .57), jaw=19, lids=(.001, .004), eye=(.84, .84, .74), arms=False, grime=.5, seed=11,
                   bites=[('R Clavicle', (-.03, -.05, .075), .055), ('Spine1', (.10, -.13, .0), .062)],
                   splash=[('blood_splat_01', .02, 1.3, .46, 1.1, 1), ('blood_spray_01', -.1, 1.0, .5, .2, 1), ('blood_splat_06', .12, .8, .34, 3., 1), ('blood_splat_03', -.05, 1.25, .42, .9, -1)]),
    'fireman': dict(src='Fire_Male_06', tint=(.52, .53, .46), jaw=17, lids=(.002, .002), eye=(.88, .88, .84), arms=False, grime=.6, seed=23,
                    bites=[('L UpperArm', (.09, -.04, -.03), .06), ('Spine', (.07, -.14, .07), .07)],
                    splash=[('blood_splat_04', -.04, 1.32, .44, 2., 1), ('blood_spray_05', .06, .95, .44, .5, 1), ('blood_splat_02', 0, 1.2, .44, 0, -1)]),
    'builder': dict(src='Construction_Male_07', tint=(.63, .64, .55), jaw=22, lids=(.004, .0015), eye=(.82, .84, .80), arms=False, grime=.62, seed=31,
                    bites=[('R UpperArm', (-.08, -.03, -.05), .06), ('L Thigh', (.03, -.07, -.22), .065)],
                    splash=[('blood_splat_05', .03, 1.28, .44, .3, 1), ('blood_spray_02', -.05, .98, .46, 1.7, 1), ('blood_splat_01', .03, 1.18, .42, 2.2, -1)]),
    'clerk': dict(src='Business_Male_07', tint=(.61, .62, .60), jaw=16, lids=(.0015, .0035), eye=(.86, .86, .82), arms=False, grime=.5, seed=47,
                  bites=[('L Clavicle', (.05, -.06, .05), .055), ('R Forearm', (-.06, -.04, -.05), .055), ('Spine', (.08, -.15, .05), .065)],
                  splash=[('blood_splat_03', -.02, 1.3, .48, 1.5, 1), ('blood_spray_04', .1, 1.06, .46, .9, 1), ('blood_splat_06', -.06, 1.2, .4, .2, -1)]),
    'guard': dict(src='Security_Male_01', tint=(.62, .62, .58), jaw=18, lids=(.003, .003), eye=(.86, .85, .76), arms=False, grime=.45, seed=59,
                  bites=[('R Clavicle', (-.09, -.04, .045), .058), ('Spine1', (-.09, -.12, -.03), .06), ('L Forearm', (.06, -.04, -.05), .05)],
                  splash=[('blood_splat_02', .02, 1.3, .46, 2.8, 1), ('blood_spray_06', -.08, 1.0, .48, .3, 1), ('blood_splat_01', .05, 1.22, .42, 1., -1)]),
    # second batch (Jacob, 26 Dec 2026: "Yes, love them. DO more"). arms may name the bones whose surface can be skin, for clothes in skin-like colours
    'chef': dict(src='Chef_Female_01', hat=1, tint=(.63, .65, .59), jaw=18, lids=(.002, .004), eye=(.82, .83, .78), arms=False, grime=.5, seed=67,
                 bites=[('L Forearm', (.06, -.03, -.05), .05), ('R Clavicle', (-.07, -.035, .05), .055)],
                 splash=[('blood_splat_01', .0, 1.12, .52, .7, 1), ('blood_splat_05', -.05, .72, .42, 1.9, 1), ('blood_spray_02', .08, .55, .4, .4, 1), ('blood_splat_03', .03, 1.2, .36, 2.2, -1)]),
    'orderly': dict(src='Medical_Male_04', tint=(.61, .65, .60), jaw=9, lids=(.003, .001), eye=(.84, .85, .80), arms=True, grime=.5, seed=71,
                    bites=[('L Forearm', (.05, -.03, -.05), .055), ('R UpperArm', (-.10, -.03, -.09), .05), ('Spine1', (-.08, -.12, .02), .06)],
                    splash=[('blood_splat_04', .03, 1.28, .48, 2.4, 1), ('blood_spray_03', -.06, .98, .48, .8, 1), ('blood_splat_02', .09, .7, .32, .1, 1), ('blood_splat_06', -.04, 1.2, .42, 1.3, -1)]),
    'medic': dict(src='Medical_Female_03', tint=(.62, .64, .60), jaw=17, lids=(.004, .002), eye=(.80, .82, .80), arms=False, grime=.58, seed=79,
                  bites=[('L UpperArm', (.08, -.03, -.05), .055), ('Spine', (-.07, -.12, .06), .06)],
                  splash=[('blood_splat_02', -.03, 1.25, .44, 1.7, 1), ('blood_spray_05', .07, .95, .44, 2.6, 1), ('blood_splat_05', .02, 1.15, .4, .6, -1)]),
    'trucker': dict(src='Delivery_Male_01', tint=(.62, .62, .55), jaw=20, lids=(.0015, .003), eye=(.84, .83, .74), arms=False, grime=.6, seed=83,
                    bites=[('R Forearm', (-.06, -.04, -.05), .055), ('L Clavicle', (.09, -.05, .045), .058), ('R Thigh', (-.03, -.08, -.2), .06)],
                    splash=[('blood_splat_06', -.02, 1.28, .5, .5, 1), ('blood_spray_01', .05, .95, .44, 1.1, 1), ('blood_splat_04', .02, 1.2, .42, 2.9, -1)]),
    'local': dict(src='Female_Adult_08', tint=(.64, .66, .62), jaw=16, lids=(.002, .002), eye=(.83, .85, .82), arms=('Hand', 'Finger', 'Forearm', 'UpperArm', 'Clavicle', 'Neck'), grime=.52, seed=89,
                  bites=[('R UpperArm', (-.07, -.03, -.07), .046), ('L Clavicle', (.04, -.035, .05), .05), ('Spine', (.07, -.10, .05), .055)],
                  splash=[('blood_splat_03', .02, 1.2, .44, 2., 1), ('blood_spray_06', -.06, .8, .42, .3, 1), ('blood_splat_01', .0, 1.15, .38, 1.4, -1)]),
    'teacher': dict(src='Business_Female_02', fade=.72, tint=(.63, .64, .60), jaw=15, lids=(.001, .003), eye=(.82, .82, .78), arms=False, grime=.5, seed=97,
                    bites=[('L Clavicle', (.07, -.035, .05), .055), ('R Forearm', (-.05, -.03, -.05), .046)],
                    splash=[('blood_splat_05', -.02, 1.25, .46, .9, 1), ('blood_spray_04', .06, .95, .42, 2.2, 1), ('blood_splat_02', -.03, 1.18, .4, .3, -1)]),
    'jogger': dict(src='Sports_Male_04', tint=(.60, .63, .58), jaw=23, lids=(.0005, .0005), eye=(.86, .86, .80), arms=True, grime=.45, seed=101,
                   bites=[('L Thigh', (.04, -.07, -.25), .06), ('R Clavicle', (-.08, -.05, .045), .055), ('L Forearm', (.05, -.03, -.05), .05)],
                   splash=[('blood_splat_02', .02, 1.26, .46, .2, 1), ('blood_splat_06', -.07, .82, .32, 1.8, 1), ('blood_spray_02', .08, 1.0, .42, .9, 1), ('blood_splat_05', .03, 1.2, .4, 2.5, -1)]),
    'gymgoer': dict(src='Sports_Female_02', tint=(.62, .65, .60), jaw=21, lids=(.001, .001), eye=(.84, .85, .82), arms=('Hand', 'Finger', 'Forearm', 'UpperArm', 'Clavicle', 'Neck', 'Spine2'), grime=.48, seed=107,
                    bites=[('R Clavicle', (-.05, -.03, .05), .052), ('L UpperArm', (.07, -.03, -.07), .046), ('Spine', (-.07, -.10, .04), .055)],
                    splash=[('blood_splat_01', .02, 1.18, .44, 2.7, 1), ('blood_spray_03', -.05, .82, .4, 1.5, 1), ('blood_splat_04', .0, 1.15, .38, .8, -1)]),
}


# ---------- small tools ----------
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a * (1 - t[..., None]) + b * t[..., None]


MASK = None                                             # only texels that hold skin or cloth are worked out


def noise(p):
    if MASK is not None and p.shape[:-1] == MASK.shape:
        r = np.zeros(MASK.shape, np.float32)
        r[MASK] = noise(p[MASK])
        return r
    p = p.astype(np.float32)
    i = np.floor(p)
    f = p - i
    f = f * f * (3 - 2 * f)
    i = i.astype(np.int64).astype(np.uint32)
    H = [[(i[..., a] + np.uint32(d)) * np.uint32(k) for d in (0, 1)] for a, k in ((0, 374761393), (1, 668265263), (2, 2147483647))]
    G = [[1 - f[..., a], f[..., a]] for a in range(3)]
    r = np.zeros(p.shape[:-1], np.float32)
    for dx in (0, 1):
        for dy in (0, 1):
            hx, gx = H[0][dx] + H[1][dy] + np.uint32(1274126177), G[0][dx] * G[1][dy]
            for dz in (0, 1):
                n = hx + H[2][dz]
                n = (n ^ (n >> np.uint32(13))) * np.uint32(1274126177)
                r += gx * G[2][dz] * (((n ^ (n >> np.uint32(16))) & np.uint32(0xffff)).astype(np.float32) / 65535)
    return r


def fbm(p, o=4):
    s, a, t = 0, .5, 0
    for k in range(o):
        s = s + a * noise(p * 2 ** k + 17.3 * k)
        t += a
        a *= .5
    return s / t


def pix(im):
    w, h = im.size
    a = np.empty(w * h * im.channels, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(h, w, im.channels)[::-1]          # row 0 is the top


def fit(a, n):
    h, w = a.shape[:2]
    if h > n:
        k = h // n
        a = a[:n * k, :, :].reshape(n, k, w, -1).mean(1)
    if w > n:
        k = w // n
        a = a[:, :n * k, :].reshape(a.shape[0], n, k, -1).mean(2)
    return a


def sample(a, u, v, mirror=True):
    h, w = a.shape[:2]
    if mirror:
        u, v = np.abs((u % 2) - 1), np.abs((v % 2) - 1)
    x, y = np.clip(u, 0, 1) * (w - 1.001), np.clip(v, 0, 1) * (h - 1.001)
    xi, yi = x.astype(int), y.astype(int)
    fx, fy = (x - xi)[..., None], (y - yi)[..., None]
    return (a[yi, xi] * (1 - fx) + a[yi, xi + 1] * fx) * (1 - fy) + (a[yi + 1, xi] * (1 - fx) + a[yi + 1, xi + 1] * fx) * fy


def save(name, a, noncolor=False):
    h, w = a.shape[:2]
    b = np.ones((h, w, 4), np.float32)
    b[..., :a.shape[2]] = np.clip(a, 0, 1)
    im = bpy.data.images.new(name, w, h, alpha=a.shape[2] == 4)
    if noncolor:
        im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(b[::-1].ravel())
    im.filepath_raw, im.file_format = os.path.join(OUT, name + '.png'), 'PNG'
    im.save()
    return im


# ---------- shared sources, read once ----------
def shared():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(ZOM, 'Copzombie.fbx'))
    col = next(i for i in bpy.data.images if i.name == 'file2')
    nor = next(i for i in bpy.data.images if i.name == 'Map #3')
    box = (slice(1085, 1245), slice(1540, 1700))       # the flayed forearm: muscle and tendon, well clear of the grey around it
    flesh, fnor = pix(col)[box][..., :3].copy(), pix(nor)[box][..., :3].copy()
    dec = {}
    for f in sorted(os.listdir(BLOOD)):
        if f.endswith('.png'):
            a = fit(pix(bpy.data.images.load(os.path.join(BLOOD, f))), 512)
            dec[f[:-4]] = (a[..., 3] if a.shape[2] == 4 and a[..., 3].min() < .5 else 1 - a[..., :3].mean(-1)).copy()
    # finger directions of a real zombie hand, in the hand's own frame
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(ZOM, 'Scary Zombie Pack', 'zombie idle.fbx'))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    bpy.context.scene.frame_set(20)
    pb = {b.name.split(':')[-1]: arm.matrix_world @ b.head for b in arm.pose.bones}
    F = {}
    for s in ('Left', 'Right'):
        B = frame(pb[s + 'Hand'], pb[s + 'HandMiddle1'], pb[s + 'HandIndex1'], pb[s + 'HandPinky1'])
        for f in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'):
            for j in (1, 2, 3):
                a, b = pb.get(f'{s}Hand{f}{j}'), pb.get(f'{s}Hand{f}{j + 1}')
                if a and b:
                    F[f'{s}Hand{f}{j}'] = B.transposed() @ (b - a).normalized()
    return flesh, fnor, dec, F


def frame(wrist, middle, index, pinky):
    x = (middle - wrist).normalized()
    y = (pinky - index)
    y = (y - x * y.dot(x)).normalized()
    return Matrix((x, y, x.cross(y))).transposed()


# ---------- rig names ----------
NAME = {'Bip01 Pelvis': 'Hips', 'Bip01 Spine': 'Spine', 'Bip01 Spine1': 'Spine1', 'Bip01 Spine2': 'Spine2', 'Bip01 Neck': 'Neck', 'Bip01 Head': 'Head'}
for a, s in (('L', 'Left'), ('R', 'Right')):
    for u, m in (('Clavicle', 'Shoulder'), ('UpperArm', 'Arm'), ('Forearm', 'ForeArm'), ('Hand', 'Hand'), ('Thigh', 'UpLeg'), ('Calf', 'Leg'), ('Foot', 'Foot'), ('Toe0', 'ToeBase')):
        NAME[f'Bip01 {a} {u}'] = s + m
    for k, f in enumerate(('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')):
        for j, e in enumerate(('', '1', '2')):
            NAME[f'Bip01 {a} Finger{k}{e}'] = f'{s}Hand{f}{j + 1}'
PARENT = {'LeftUpLeg': 'Hips', 'RightUpLeg': 'Hips', 'LeftShoulder': 'Spine2', 'RightShoulder': 'Spine2'}


def turn(pb, R):
    h = pb.head.copy()
    pb.matrix = Matrix.Translation(h) @ R.to_4x4() @ Matrix.Translation(-h) @ pb.matrix
    bpy.context.view_layer.update()


def shift(pb, d):
    pb.matrix = Matrix.Translation(Vector(d)) @ pb.matrix
    bpy.context.view_layer.update()


# ---------- where every texel sits on the body ----------
def maps(ob, mi, vsk):
    me = ob.data
    uv = me.uv_layers[0].data
    P = np.zeros((N, N, 3), np.float32)
    Q = np.zeros((N, N, 3), np.float32)
    K = np.zeros((N, N), np.float32)
    C = np.zeros((N, N), bool)
    for t in me.loop_triangles:
        if t.material_index != mi:
            continue
        q = np.array([uv[l].uv for l in t.loops])
        q = np.stack([(q[:, 0] % 1.00001) * N, (1 - (q[:, 1] % 1.00001)) * N], 1) - .5
        lo, hi = np.floor(q.min(0)).astype(int), np.ceil(q.max(0)).astype(int) + 1
        lo, hi = np.maximum(lo, 0), np.minimum(hi, N)
        if (hi <= lo).any():
            continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1]))
        a, b, c = q
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9:
            continue
        w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d
        w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d
        w0 = 1 - w1 - w2
        m = (w0 >= -.02) & (w1 >= -.02) & (w2 >= -.02)
        W = np.stack([w0, w1, w2], -1)[m]
        P[Y[m], X[m]] = W @ np.array([me.vertices[v].co for v in t.vertices])
        Q[Y[m], X[m]] = W @ np.array([me.vertices[v].normal for v in t.vertices])
        K[Y[m], X[m]] = W @ np.array([vsk[v] for v in t.vertices])
        C[Y[m], X[m]] = True
    for _ in range(8):                                  # carry the edge outward so mip levels do not pull in clean paint
        for ax, st in ((0, 1), (0, -1), (1, 1), (1, -1)):
            r = np.roll(C, st, ax) & ~C
            for A in (P, Q, K):
                A[r] = np.roll(A, st, ax)[r]
            C |= r
    return P, Q, K, C


# ---------- the paint ----------
def paint(c, nm, P, Q, K, C, D, kind, B, src):
    global MASK
    flesh, fnor, dec, _ = src
    MASK = C
    s = D['seed']
    p = P + s * 3.7
    lum = (c * [.299, .587, .114]).sum(-1)
    big, med, fine = fbm(p * 6), fbm(p * 24), fbm(p * 90, 3)
    front = ss(.1, -.35, Q[..., 1])
    rough_edge = (med - .5) * .55 + (fine - .5) * .35
    warm = (c[..., 0] - c[..., 2]) / np.maximum(c[..., 0], .02)
    U, V = np.meshgrid((np.arange(N) + .5) / N, (np.arange(N) + .5) / N)
    out = c.copy()
    inmouth = np.zeros((N, N), bool)
    eyes = np.zeros((N, N), np.float32)
    if kind == 'head':
        inmouth = (U < .20) & (V > .60) & (V < .999) & (K > .5) & (lum < .75) & (np.abs(P[..., 0]) < .045) & (U < .175)
        eyes = ss(.085, .06, np.hypot(U - .2625, V - .931))
        sk = np.where(inmouth, 0, 1) * (1 - eyes)
        if D.get('tie'):                                # a tan hair tie at the back of the head reads as bare scalp: make it dark
            tie = ss(.115, .13, P[..., 1] - B['LEye'][1]) * ss(.0, .02, P[..., 2] - B['LEye'][2]) * ss(.16, .26, lum)
            c = mix(c, c * .24, tie)
            lum = (c * [.299, .587, .114]).sum(-1)
        if D.get('hat'):                                # a pale cloth hat shares the head picture: it is cloth, not scalp
            sk = sk * (1 - ss(.20, .10, warm) * ss(.30, .42, lum) * ss(.025, .04, P[..., 2] - B['LEye'][2]))
    elif kind == 'body':
        sk = ss(.35, .75, K) * ss(.16, .28, warm) * ss(.12, .25, lum)
    else:
        sk = np.full((N, N), float(kind == 'hair'), np.float32)      # loose strands go grey with the scalp hair
    # dead skin: drained, mottled, bruised where blood settles, thin dark veins
    grey = lum[..., None] * np.array(D['tint']) * 1.42
    dead = c * .30 + grey * .70
    dead = mix(dead, dead * [.72, .60, .70], ss(.50, .72, big) * .85)
    dead = mix(dead, dead * [.93, .95, .80], ss(.55, .75, fbm(p * 13 + 40)) * .7)
    warp = P + (np.stack([noise(p * 30), noise(p * 30 + 9), noise(p * 30 + 21)], -1) - .5) * .035
    ridge = 1 - np.abs(2 * fbm(warp * 19 + s, 3) - 1)
    vein = ss(.955, .995, ridge) * ss(.46, .62, fbm(p * 9 + 80, 2))
    dead = mix(dead, dead * [.58, .54, .66], vein * .5)
    dead *= (.86 + .28 * fine)[..., None]
    if kind == 'head':
        for e, k in (('LEye', 1.), ('REye', .9)):
            d = np.linalg.norm((P - B[e]) * [1, .7, 1.15], axis=-1)
            dead = mix(dead, dead * [.34, .25, .29], np.exp(-(d / .030) ** 2) * k * .92)
        for x in (1, -1):                               # hollow cheeks
            d = np.linalg.norm((P - (np.array(B['MouthCorner']) * [x, 1, 1] + [x * .022, .018, .012])) * [1, .6, .8], axis=-1)
            dead = mix(dead, dead * [.58, .52, .54], np.exp(-(d / .022) ** 2) * .75)
    out = mix(out, dead, sk)
    # cloth and gear: dirt from the ground up, soaked and rubbed in
    cloth = (1 - sk) * (1 - eyes) * ~inmouth
    up = ss(1.0, .02, P[..., 2])
    dirt = np.clip(ss(.38, .78, big * .6 + med * .4 + up * .22) * D['grime'] + up * .25, 0, .85)
    out = mix(out, lum[..., None] * np.array([.44, .37, .28]) * .9 + np.array([.03, .024, .016]), dirt * cloth * .8)
    out = mix(out, out * [.78, .75, .68], cloth * .7)
    if D.get('fade'):                                   # red cloth hides blood: wash it out first
        g = (out * [.299, .587, .114]).sum(-1)
        out = mix(out, g[..., None] * np.array([1.02, .93, .80]) * 1.15, cloth * D['fade'] * float(kind == 'body'))
    BLD, DRY = np.array([.150, .011, .010]), np.array([.125, .034, .022])

    def bleed(m, o):                                    # a wet middle with a drier, browner rim that soaks into what is under it
        core, rim = ss(.45, .75, m), ss(.05, .45, m)
        o = mix(o, o * np.array([.50, .21, .16]) + DRY * .28, rim * .9)
        return mix(o, BLD * (.55 + .9 * fine)[..., None], core * .93)
    def drips(x0, z0, spread, longest, sd, k):          # separate runs of blood: each its own place, width, wander and length
        rng, m = np.random.RandomState(int(sd * 10) + s), np.zeros((N, N), np.float32)
        for _ in range(9):
            x, w, L = x0 + rng.uniform(-1, 1) * spread, rng.uniform(.0016, .0052), longest * rng.uniform(.25, 1) ** 1.4
            t = (z0 - P[..., 2]) / L
            wob = np.interp(P[..., 2] * 26 % 60, np.arange(61), rng.uniform(-.010, .010, 61))
            a = ss(w * 1.5, w * .55, np.abs(P[..., 0] - x - wob * np.clip(t * 2, 0, 1)) * (1 + .35 * np.clip(t, 0, 1))) * ss(-.10, .02, t) * ss(1.02, .93, t)
            m = np.maximum(m, a * (k + (1 - k) * med))
        return m
    # splashes, thrown on from the front or the back
    for name, x, z, size, ang, side in D['splash']:
        if 'splat' in name:                             # a soaked stain: a ragged blot that has sagged, and run from its lower edge
            dx, dz = (P[..., 0] - x) / (size * .30), (P[..., 2] - z) / (size * .36)
            blot = np.hypot(dx, np.where(dz < 0, dz * .75, dz * 1.25)) + (big - .5) * 1.5 + rough_edge * 1.1
            face = ss(.05, -.45, Q[..., 1] * side)
            m = np.maximum(ss(1.05, .30, blot) * (.35 + .85 * ss(.30, .62, med)), drips(x, z - size * .12, size * .22, .10 + size * .35, ang * 7, .6))
            out = bleed(m * face * ~inmouth * (1 - eyes), out)
            continue
        u, v = (P[..., 0] - x) * side / size, (z - P[..., 2]) / size
        ca, sa = math.cos(ang), math.sin(ang)
        a = sample(dec[name][..., None], u * ca - v * sa + .5, u * sa + v * ca + .5, False)[..., 0]
        a = np.where((np.abs(u * ca - v * sa) < .49) & (np.abs(u * sa + v * ca) < .49), a, 0)
        out = bleed(a * ss(.15, -.25, Q[..., 1] * side) * ~inmouth * (1 - eyes) * (.72 + .5 * med), out)
    # the mouth: it has eaten. Smeared round the lips, then runs down chin, neck and chest in separate streams
    M = np.array(B['mouth'])
    r = np.linalg.norm((P - M) * [.85, .8, 1.], axis=-1) + rough_edge * .030
    down = M[2] - P[..., 2]
    smear = ss(.060, .010, r + (big - .5) * .050 + (med - .5) * .045) * (.12 + 1.15 * ss(.42, .64, med * .5 + fine * .5))   # broken up, or it reads as lipstick
    chin = ss(.042, .006, np.abs(P[..., 0] - M[0]) + (med - .5) * .055 + (big - .5) * .03) * ss(.0, .012, down) * ss(.085, .035, down + (big - .5) * .07) * (.25 + .9 * ss(.38, .62, med * .6 + fine * .4))
    run = np.maximum(drips(M[0], M[2] - .012, .026, .36, 1, .85), drips(M[0], M[2] - .08, .05, .30, 2, .7))
    bib = ss(1.1, .35, np.hypot((P[..., 0] - M[0]) / .085, (P[..., 2] - M[2] + .215) / .085) + (big - .5) * 1.7 + rough_edge) * (.3 + .8 * ss(.36, .62, med))
    out = bleed(np.maximum.reduce([smear, chin, run, bib]) * front * ~inmouth * (1 - eyes), out)
    # hands that have been in someone
    hand = np.zeros((N, N), np.float32)
    for w, f, k in (('L Hand', 'L Finger2', .95), ('R Hand', 'R Finger2', 1.)):
        a, b = np.array(B[w]), np.array(B[f])
        t = ((P - a) @ (b - a)) / ((b - a) @ (b - a))
        near = np.linalg.norm(P - (a + b) / 2, axis=-1) < .19
        hand = np.maximum(hand, near * ss(-.35, .75, t + rough_edge * 1.5) * k)
    out = bleed(hand * (.60 + .55 * med) * (kind == 'body'), out)
    # bites and tears
    nm = nm.copy()
    for bone, off, rad in D['bites']:
        ctr = np.array(B[bone]) + off
        d = np.linalg.norm(P - ctr, axis=-1) / rad
        if kind in ('extra', 'hair') or d[C].min() > 1.2:
            continue
        near = d[C].min()                               # the surface nearest the point is the middle of the wound
        e = d - near + rough_edge * .95
        q = (P - ctr) / .115
        w = np.abs(Q) ** 4
        w /= np.maximum(w.sum(-1, keepdims=True), 1e-6)
        tri = lambda a: sample(a, q[..., 1] + .5, q[..., 2] + .5) * w[..., :1] + sample(a, q[..., 0] + .5, q[..., 2] + .5) * w[..., 1:2] + sample(a, q[..., 0] + .5, q[..., 1] + .5) * w[..., 2:3]
        f, fn = tri(flesh), tri(fnor)
        f = f * (.62 + .5 * ss(0, .75, e))[..., None]   # darkest where it is deepest
        soak = ss(1.55, .80, e + (med - .5) * .5)
        out = bleed(soak * .72, out)
        gap = ss(.86, .78, e)
        if kind == 'body':                              # torn cloth: a ring of dead skin shows before the meat
            out = mix(out, np.array(D['tint']) * [.52, .40, .36] * (.7 + .5 * fine)[..., None], gap)
            out = mix(out, out * .30, ss(.80, .86, e) * ss(.94, .87, e))
            gap = ss(.66, .56, e + (fine - .5) * .3)
        out = mix(out, f, gap)
        out = mix(out, out * [.34, .16, .16], ss(.42, .62, e) * ss(.80, .66, e) * .75)
        fn = fn - .5
        nn = nm - .5
        nn[..., :2] = nn[..., :2] * (1 - gap[..., None]) + fn[..., :2] * gap[..., None] * 1.25
        nm = nn + .5
    if kind == 'head':                                  # clouded eyes: the iris is milk, the white has gone yellow and bloodshot
        d = np.hypot(U - .2625, V - .931)
        e = np.array(D['eye'])
        white = lum[..., None] * np.array([.60, .55, .46]) + (c - lum[..., None]) * .28
        out = mix(out, white, ss(.075, .055, d))
        out = mix(out, e * (.40 + .20 * ss(0, .017, d))[..., None], ss(.0215, .0165, d) * .93)
        out[inmouth] = (c * [.95, .72, .60])[inmouth]
    return np.clip(out, 0, 1), np.clip(nm, 0, 1)


# ---------- one body ----------
def build(key, src):
    D = CAST[key]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    d = os.path.join(SRC, D['src'])
    bpy.ops.import_scene.fbx(filepath=os.path.join(d, D['src'] + '.fbx'))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    ob = next(o for o in bpy.data.objects if o.type == 'MESH')
    for o in (arm, ob):
        o.animation_data_clear()
    for o in bpy.data.objects:
        o.select_set(o in (arm, ob))
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    B = {b.name.replace('Bip01 ', ''): np.array(arm.matrix_world @ b.head_local) for b in arm.data.bones}
    B['mouth'] = (B['MUpperLip'] + B['MBottomLip']) / 2
    B['MouthCorner'] = B['LMouthCorner']
    single(ob, B)
    # paint first: places are measured on the body as it came
    me = ob.data
    me.calc_loop_triangles()
    gn = {g.index: g.name for g in ob.vertex_groups}
    pat = D['arms'] if isinstance(D['arms'], tuple) else ('',) if D['arms'] else ('Hand', 'Finger')   # short sleeves and an open neck: go by colour alone
    vsk = [sum(g.weight for g in v.groups if any(x in gn[g.group] for x in pat)) for v in me.vertices]
    files = {f: os.path.join(d, f) for f in os.listdir(d) if f.endswith('.tga')}
    extras = 0
    for i, m in enumerate(list(me.materials)):
        base = m.name.split('.')[0].replace('_A_', '_')
        if base + '_color.tga' not in files and base + '_opacity_color.tga' in files:
            base += '_opacity'
        if base + '_color.tga' not in files:
            print('MATERIAL', base, 'has no picture of that name', sorted(files))
        kind = 'head' if base.endswith('_head') else 'body' if base.endswith('_body') else 'extra'
        raw = fit(pix(bpy.data.images.load(files[base + '_color.tga'])), N)
        nf = files.get(base + '_normal.tga')
        nor = fit(pix(bpy.data.images.load(nf)), N)[..., :3] if nf else None
        hair = base.endswith('_opacity')
        label = kind + (str(extras) if kind == 'extra' and extras else '')      # hair and glasses can both be extras
        extras += kind == 'extra'
        c = raw[..., :3]
        if c.shape[0] < N or c.shape[1] < N:            # small gear pictures (helmet, stethoscope) are painted at full size
            U, V = np.meshgrid(np.arange(N) / N, np.arange(N) / N)
            raw = sample(raw, U, V, False)
            c = raw[..., :3]
            nor = sample(nor, U, V, False) if nor is not None else None
        P, Q, K, C = maps(ob, i, vsk if kind == 'body' else [1.] * len(me.vertices))
        flat = nor if nor is not None else np.ones((N, N, 3), np.float32) * [.5, .5, 1]
        glass = 'glasses' in base
        o, n2 = paint(c, flat, P, Q, K, C, D, 'hair' if hair and not glass else kind, B, src)
        o = np.where(C[..., None], o, c * .5)
        if hair:
            o = np.concatenate([o, ss(.62, .82, raw[..., 3:4]) if glass else raw[..., 3:4]], -1)      # frames stay, lenses go clear
        mat = bpy.data.materials.new(f'{key}_{label}{"_hair" if hair else ""}')
        mat.use_nodes = True
        nt = mat.node_tree
        bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        bs.inputs['Roughness'].default_value = .74
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = save(f'{key}_{label}_c', o)
        nt.links.new(t.outputs['Color'], bs.inputs['Base Color'])
        if hair:
            nt.links.new(t.outputs['Alpha'], bs.inputs['Alpha'])
        if nor is not None:
            t2 = nt.nodes.new('ShaderNodeTexImage')
            t2.image = save(f'{key}_{label}_n', n2, True)
            nmn = nt.nodes.new('ShaderNodeNormalMap')
            nt.links.new(t2.outputs['Color'], nmn.inputs['Color'])
            nt.links.new(nmn.outputs['Normal'], bs.inputs['Normal'])
        me.materials[i] = mat
    # face and hands, with the bones that came with the body
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    pb = arm.pose.bones
    turn(pb['Bip01 MJaw'], Matrix.Rotation(math.radians(D['jaw']), 3, 'X'))
    for n in ('LMouthCorner', 'RMouthCorner'):
        shift(pb['Bip01 ' + n], (0, .003, -.0045 * D['jaw'] / 16))
    for n, a in (('LEyeBlinkTop', D['lids'][0]), ('REyeBlinkTop', D['lids'][1])):
        shift(pb['Bip01 ' + n], (0, 0, -a))
    for n in ('MInnerEyebrow', 'LInnerEyebrow', 'RInnerEyebrow', 'MMiddleEyebrow'):
        if 'Bip01 ' + n in pb:
            shift(pb['Bip01 ' + n], (0, 0, -.0025))
    inv = {v: k for k, v in NAME.items()}
    at = lambda n: pb[inv[n]].head.copy()
    for s in ('Left', 'Right'):
        for f in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'):
            for j in (1, 2):
                n = f'{s}Hand{f}{j}'
                if n not in src[3]:
                    continue
                F = frame(at(s + 'Hand'), at(s + 'HandMiddle1'), at(s + 'HandIndex1'), at(s + 'HandPinky1'))
                have = (at(f'{s}Hand{f}{j + 1}') - at(n)).normalized()
                turn(pb[inv[n]], have.rotation_difference(F @ src[3][n]).to_matrix())
                if j == 2:                              # the last joint bends on by half of what the middle one did
                    q = have.rotation_difference(F @ src[3][n])
                    turn(pb[inv[f'{s}Hand{f}3']], Matrix.Rotation(q.angle * .3, 3, q.axis) if q.angle > 1e-4 else Matrix.Identity(3))
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.context.view_layer.objects.active = ob
    md = next(m for m in ob.modifiers if m.type == 'ARMATURE')
    bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.pose.armature_apply(selected=False)
    # Mixamo names and parents; everything else on the head becomes the head
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    fold = {b.name: 'Bip01 Head' for b in eb if b.name not in NAME}
    for a in fold:
        b = eb[a].parent
        while b and b.name not in NAME:
            b = b.parent
        fold[a] = b.name if b else 'Bip01 Pelvis'
    for b in list(eb):
        if b.name in NAME:
            continue
        for ch in list(b.children):
            if ch.name in NAME:
                ch.parent = None
    for a, m in NAME.items():
        b = eb[a]
        b.use_connect = False
        par = PARENT.get(m)
        if par:
            b.parent = eb[inv[par]]
    for a in fold:
        eb.remove(eb[a])
    bpy.ops.object.mode_set(mode='OBJECT')
    ix = {g.name: g.index for g in ob.vertex_groups}
    for n in set(NAME) - set(ix):
        ix[n] = ob.vertex_groups.new(name=n).index
    for v in me.vertices:
        W = {}
        for g in v.groups:
            n = ob.vertex_groups[g.group].name
            n = n if n in NAME else fold.get(n, 'Bip01 Pelvis')
            W[n] = W.get(n, 0) + g.weight
        W = dict(sorted(W.items(), key=lambda t: -t[1])[:4]) or {'Bip01 Hips' if False else 'Bip01 Head': 1.}
        k = sum(W.values())
        for g in list(v.groups):
            ob.vertex_groups[g.group].remove([v.index])
        for n, w in W.items():
            ob.vertex_groups[ix[n]].add([v.index], w / k, 'REPLACE')
    for g in list(ob.vertex_groups):
        if g.name not in NAME:
            ob.vertex_groups.remove(g)
    for g in ob.vertex_groups:
        g.name = 'mixamorig:' + NAME[g.name]
    for b in arm.data.bones:
        if b.name in NAME:
            b.name = 'mixamorig:' + NAME[b.name]
    m = ob.modifiers.new('Armature', 'ARMATURE')
    m.object = arm
    ob.name, me.name, arm.name = key, key, key + '_rig'
    zs = [(ob.matrix_world @ v.co).z for v in me.vertices]
    chk = dict(key=key, bones=len(arm.data.bones), roots=[b.name for b in arm.data.bones if not b.parent], height=round(max(zs) - min(zs), 3), floor=round(min(zs), 4),
               tris=len(me.loop_triangles), sums=round(min(sum(g.weight for g in v.groups) for v in me.vertices), 3), most=max(len(v.groups) for v in me.vertices))
    print('CHECK', json.dumps(chk))
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    arm.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, key + '.glb'), export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_tangents=False)
    for mat in me.materials:                            # the pictures cut hair out hard, as the game does
        if mat.name.endswith('_hair'):
            nt = mat.node_tree
            bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
            lk = bs.inputs['Alpha'].links[0]
            fr, mt = lk.from_socket, nt.nodes.new('ShaderNodeMath')
            mt.operation = 'GREATER_THAN'
            mt.inputs[1].default_value = .42
            nt.links.new(fr, mt.inputs[0])
            nt.links.new(mt.outputs[0], bs.inputs['Alpha'])
    look(key, ob, B)


# ---------- Rocketbox hair is modelled twice, an inner copy lying exactly on the outer one. The two flicker through each other, so the inner one goes ----------
def single(ob, B):
    import bmesh
    me = ob.data
    soft = [i for i, m in enumerate(me.materials) if m.name.split('.')[0].endswith('_opacity') or 'hair' in m.name.lower()]
    mid = Vector(B['Head']) + Vector((0, 0, .08))
    bm = bmesh.new()
    bm.from_mesh(me)
    seen, gone = {}, []
    for f in bm.faces:
        if f.material_index in soft:
            seen.setdefault(tuple(sorted(tuple(round(x * 4000) for x in v.co) for v in f.verts)), []).append(f)
    for g in seen.values():
        g.sort(key=lambda f: -f.normal.dot(f.calc_center_median() - mid))
        gone += g[1:]
    n = len(bm.faces)
    bmesh.ops.delete(bm, geom=gone, context='FACES')
    # strips that lie on each other flicker as well: each goes a little further out than the ones it touches
    bm.normal_update()
    left, strips = {f for f in bm.faces if f.material_index in soft}, []
    while left:
        todo, got = [left.pop()], []
        while todo:
            f = todo.pop()
            got.append(f)
            for v in f.verts:
                for h in v.link_faces:
                    if h in left:
                        left.remove(h)
                        todo.append(h)
        strips.append(got)
    strips.sort(key=len, reverse=True)
    tree = [BVHTree.FromPolygons([v.co.copy() for f in g for v in f.verts], [tuple(range(i * 3, i * 3 + 3)) for i in range(len(g))]) if all(len(f.verts) == 3 for f in g) else None for g in strips]
    pts = [[f.calc_center_median() for f in g] + [v.co.copy() for v in {v for f in g for v in f.verts}] for g in strips]
    near = lambda i, j: any(tree[a] and any(tree[a].find_nearest(p, .0025)[0] is not None for p in pts[b]) for a, b in ((i, j), (j, i)))
    level = []
    for i, g in enumerate(strips):
        used = {level[j] for j in range(i) if near(i, j)}
        level.append(next(k for k in range(1, 99) if k not in used))
    for g, k in zip(strips, level):
        for v in {v for f in g for v in f.verts}:
            d = v.normal if v.normal.dot(v.co - mid) > 0 else -v.normal
            v.co += d * .0008 * k
    print('STRIPS', len(strips), 'levels', sorted(level))
    # some of it was lit inside out and glowed through the gaps: every face looks out from the head, and so does its light
    out = lambda p: (Vector(p) - Vector((mid.x, mid.y, min(mid.z, p[2])))).normalized()
    for f in bm.faces:
        if f.material_index in soft and f.normal.dot(out(f.calc_center_median())) < 0:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    if soft:
        N = [n.vector.copy() for n in me.corner_normals]
        for p in me.polygons:
            if p.material_index in soft:
                for l in p.loop_indices:
                    N[l] = (out(me.vertices[me.loops[l].vertex_index].co) + p.normal * .5).normalized()
        me.normals_split_custom_set(N)
    print('SINGLE', [me.materials[i].name for i in soft], 'faces', n, '->', len(me.polygons), 'custom normals', me.has_custom_normals)


# ---------- pictures to judge it by: whole body front, side and back, then the face ----------
def look(key, ob, B):
    sc = bpy.context.scene
    for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
        try:
            sc.render.engine = e
            break
        except TypeError:
            pass
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.32, .34, .38, 1), .55
    for loc, en, col in (((-2, -3, 3.2), 190, (1, .94, .86)), ((2.6, -1.6, 2), 60, (.75, .85, 1)), ((.6, 3, 2.6), 150, (.85, .92, 1))):
        l = bpy.data.lights.new('l', 'AREA')
        l.energy, l.color, l.size = en, col, 1.2
        o = bpy.data.objects.new('l', l)
        sc.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 1.1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('c')
    co = bpy.data.objects.new('c', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    sc.eevee.taa_render_samples = 16
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'PNG'
    hz = float(B['Head'][2]) + .07
    shots = [((0, -4.6, 1.15), (0, 0, .93), 55, 520, 800), ((3.2, -3.3, 1.2), (0, 0, .93), 55, 520, 800), ((0, 4.6, 1.15), (0, 0, .93), 55, 520, 800),
             ((-.28, -.95, hz + .03), (0, -.02, hz - .02), 62, 800, 800)]
    for i, (loc, at, lens, x, y) in enumerate(shots):
        co.location, cam.lens = loc, lens
        co.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.resolution_x, sc.render.resolution_y = x, y
        sc.render.filepath = os.path.join(OUT, f'{key}_v{i}.png')
        bpy.ops.render.render(write_still=True)
    ims = [pix(bpy.data.images.load(os.path.join(OUT, f'{key}_v{i}.png')))[..., :3] for i in range(4)]
    save(key + '_sheet', np.concatenate(ims, 1))
    for i in range(4):
        os.remove(os.path.join(OUT, f'{key}_v{i}.png'))


src = shared()
for k in (list(CAST) if KEYS == 'all' else KEYS.split(',')):
    try:
        build(k, src)
    except Exception:
        import traceback
        traceback.print_exc()
        print('FAILED', k)
print('BUILD DONE')
