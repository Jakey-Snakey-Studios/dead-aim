# One contact sheet of textures, read by Blender (tga, png, jpg and pictures packed inside an fbx). Changes nothing.
# blender -b --factory-startup -P tools/rocketbox/sheet.py -- <out.png> <cell px> <columns> <file or fbx> ...
import bpy, sys, os
import numpy as np
out, cell, cols, *files = sys.argv[sys.argv.index('--') + 1:]
cell, cols = int(cell), int(cols)
tiles = []


def grab(im):
    w, h = im.size
    if not w or not h:
        return
    a = np.empty(w * h * im.channels, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(h, w, im.channels)[::-1, :, :3]
    yy = (np.arange(cell) * h / cell).astype(int)
    xx = (np.arange(cell) * w / cell).astype(int)
    k = max(1, w // cell)
    s = sum(a[np.minimum(yy + d, h - 1)][:, np.minimum(xx + d, w - 1)] for d in range(k)) / k
    tiles.append((im.name, w, h, s))


for f in files:
    if f.lower().endswith('.fbx'):
        before = set(bpy.data.images)
        bpy.ops.import_scene.fbx(filepath=f)
        for im in [i for i in bpy.data.images if i not in before]:
            grab(im)
    else:
        grab(bpy.data.images.load(f))
rows = -(-len(tiles) // cols)
S = np.zeros((rows * cell, cols * cell, 4), np.float32)
S[..., 3] = 1
for i, (n, w, h, t) in enumerate(tiles):
    y, x = i // cols * cell, i % cols * cell
    S[y:y + cell, x:x + cell, :3] = t
    print('TILE', i, n, w, h)
im = bpy.data.images.new('sheet', cols * cell, rows * cell)
im.pixels.foreach_set(S[::-1].ravel())
im.filepath_raw, im.file_format = out, 'PNG'
im.save()
print('SHEET DONE')
