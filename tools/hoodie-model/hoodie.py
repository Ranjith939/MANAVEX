# blender -b --factory-startup -P hoodie.py -- <build dir>
#
# Sumant's hoodie, hung over the back of his chair (chair_2) with its printed front
# facing out, i.e. toward his desk camera: build/hoodie.glb, which
# tools/studio-model/blender/studio.py parents to chair_2. The print is
# build/print.png (print.py): the front panel maps its left 1755/2048, and a decal
# strip on the camera-side sleeve maps the "ROOT PRIVILEGES" strip on its right.
#
# Everything is authored in the chair's own three.js frame (Y-up; studioModel.js
# #chair): the backrest is a 0.46 × 0.62 × 0.05 m slab centred at (0, 0.86, -0.25),
# tilted -0.12 rad about x, its back (the chair's rear) facing -z. B(u, v, w) is a
# point u right, v up the backrest and w out of its back face from its centre.
import bpy, math, os, sys
from mathutils import Vector

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

TH = -0.12
C = Vector((0, 0.86, -0.25))
X, U, N = Vector((1, 0, 0)), Vector((0, math.cos(TH), math.sin(TH))), Vector((0, math.sin(TH), -math.cos(TH)))
def B(u, v, w):
    p = C + u * X + v * U + w * N
    return Vector((p.x, -p.z, p.y))  # three.js (Y-up) → Blender (Z-up)

def mat(name, color, rough=0.88, metal=0.0, image=None):
    m = bpy.data.materials.new(name)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if image:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(image)
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m

FABRIC = mat('hoodie_fabric', (0.026, 0.028, 0.031))
PRINT = mat('hoodie_print', (1, 1, 1), image=os.path.join(OUT, 'print.png'))
CORD = mat('hoodie_cord', (0.016, 0.016, 0.018), 0.7)
TIP = mat('hoodie_tip', (0.55, 0.56, 0.58), 0.3, 1.0)
root = bpy.data.objects.new('hoodie', None)
scene.collection.objects.link(root)

def grid(name, pts, uvs, m, thick=0.004):
    """A (rows × cols) grid of points (and UVs) as a solidified cloth mesh."""
    R, Cc = len(pts), len(pts[0])
    verts = [p for row in pts for p in row]
    faces = [(r * Cc + c, r * Cc + c + 1, (r + 1) * Cc + c + 1, (r + 1) * Cc + c) for r in range(R - 1) for c in range(Cc - 1)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if uvs:
        layer = me.uv_layers.new(name='UVMap')
        flat = [uv for row in uvs for uv in row]
        for poly in me.polygons:
            for li in poly.loop_indices:
                layer.data[li].uv = flat[me.loops[li].vertex_index]
    me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    o.parent = root
    if thick:
        s = o.modifiers.new('solidify', 'SOLIDIFY')
        s.thickness, s.offset = thick, -1
    return o

# ------------------------------------------------------------ front panel
# Lies on the backrest's back face (w = 0.033), wraps a quarter turn round each
# side edge, with soft vertical folds growing toward a slightly flared hem.
HW, TOP, BOT, FACE = 0.27, 0.31, -0.32, 0.033
def wrap(u, v, w0):
    a = abs(u) - 0.215
    if a <= 0:
        return u, w0
    r = 0.035
    phi = min(a / r, math.pi / 2)
    return math.copysign(0.215 + r * math.sin(phi), u), w0 - r + r * math.cos(phi)
pts, uvs = [], []
for i in range(41):
    v = TOP - (TOP - BOT) * i / 40
    row, uvrow = [], []
    for j in range(37):
        u = -HW + 2 * HW * j / 36
        ue, w = wrap(u, v, FACE)
        low = (TOP - v) / (TOP - BOT)
        w += 0.0035 * math.sin(u * 47 + 0.7) * low + 0.0025 * math.sin(u * 23 + v * 9) * low
        if v < -0.24:
            w += (-0.24 - v) * 0.25
        row.append(B(ue, v, w))
        # Seen from behind the chair, chair-local +x is the viewer's left: U runs the other way.
        uvrow.append(((HW - u) / (2 * HW) * 1755 / 2048, (v - BOT) / (TOP - BOT)))
    pts.append(row)
    uvs.append(uvrow)
grid('hoodie_front', pts, uvs, PRINT)

# ----------------------------------------------- over the top, and the back
# A roll over the backrest's top edge, then the back of the hoodie hanging a
# little way down the seat side (clear of the mesh insert at w ≈ -0.03).
def wrapped_row(v, w0, ripple=0.0):
    row = []
    for j in range(37):
        ue, w = wrap(-HW + 2 * HW * j / 36, v, w0)
        row.append(B(ue, v, w - ripple * math.sin(ue * 40)))
    return row
pts = []
for i in range(13):
    a = math.pi * i / 12
    pts.append(wrapped_row(TOP + 0.035 * math.sin(a), 0.0415 * math.cos(a) - 0.0085))
for i in range(1, 9):
    pts.append(wrapped_row(TOP - 0.24 * i / 8, -0.05, 0.003))
grid('hoodie_back', pts, None, FABRIC)

# A tube along a path (sleeves, cuffs, hems, cords).
def tube(name, path, radii, m, cap=True):
    pts = []
    for k, (p, r) in enumerate(zip(path, radii)):
        t = (path[min(k + 1, len(path) - 1)] - path[max(k - 1, 0)]).normalized()
        a = t.cross(Vector((1, 0, 0))).normalized()
        b2 = t.cross(a).normalized()
        pts.append([p + r * (math.cos(2 * math.pi * j / 16) * a + math.sin(2 * math.pi * j / 16) * b2) for j in range(17)])
    return grid(name, pts, None, m, thick=0)

# ------------------------------------------------- hood, over the headrest
# Hung from the top: the hood is pulled over the headrest (chair-local three.js: a
# 0.30 × 0.13 × 0.06 m pad centred at (0, 1.30, -0.32), tilted -0.18 rad), its opening
# toward the chair's back — the desk camera — so the chair "wears" the hoodie. A cut
# ellipsoid: closed over the top, the sides and the seat side; open at the back, where
# a hem frames the headrest; flattened underneath where the neck joins.
HT = -0.18
HC, HU, HZ = Vector((0, 1.30, -0.32)), Vector((0, math.cos(HT), math.sin(HT))), Vector((0, -math.sin(HT), math.cos(HT)))
def H(x, y, z):
    p = HC + x * X + y * HU + z * HZ
    return Vector((p.x, -p.z, p.y))
HR, HY0, OPEN, FLOOR = (0.2, 0.15, 0.07), 0.01, 0.55, -0.6  # semi-axes, centre y, rear cut, bottom
def hood_point(th, ph, grow=1.0):
    lump = grow * (1 + 0.035 * math.sin(3 * ph + 2 * th) + 0.02 * math.sin(7 * ph))
    x, y, z = math.sin(th) * math.cos(ph), max(math.sin(th) * math.sin(ph), FLOOR), -math.cos(th)
    return H(HR[0] * x * lump, HY0 + HR[1] * y * lump, 0.005 + HR[2] * z * lump)
TH0 = math.acos(OPEN)  # polar angle (from the rear) of the opening
pts = [[hood_point(TH0 + (math.pi - TH0) * i / 10, 2 * math.pi * j / 32) for j in range(33)] for i in range(11)]
grid('hoodie_hood', pts, None, FABRIC)
# The hem round the opening, and the neck down to the shoulders round the headrest stem.
tube('hoodie_hood_hem', [hood_point(TH0, 2 * math.pi * j / 32, 1.01) for j in range(33)], [0.008] * 33, FABRIC)
neck = []
for k in range(4):
    t = k / 3
    c = B(0, TOP + 0.01, 0).lerp(H(0, HY0 + HR[1] * FLOOR + 0.01, 0.0), t)
    rx, rz = 0.13 + 0.03 * t, 0.06
    neck.append([c + Vector((rx * math.cos(2 * math.pi * j / 24), rz * math.sin(2 * math.pi * j / 24), 0)) for j in range(25)])
grid('hoodie_neck', neck, None, FABRIC, thick=0)

# ------------------------------------------------------------- sleeves
# Each hangs from its shoulder down the side of the backrest, tapering to a cuff.

def sleeve_path(s):
    return [B(s * (0.262 + 0.02 * t), 0.27 - 0.55 * t, 0.006 * math.sin(t * 5)) for t in [k / 20 for k in range(21)]]

for s in (-1, 1):
    path = sleeve_path(s)
    tube(f'hoodie_sleeve_{s}', path, [0.048 - 0.01 * k / 20 for k in range(21)], FABRIC)
    cuff = [path[-1] + (path[-1] - path[-2]).normalized() * 0.055 * k / 4 for k in range(5)]
    tube(f'hoodie_cuff_{s}', cuff, [0.039] * 5, FABRIC)

# The decal on the sleeve facing the desk camera (chair-local -x: the chair is
# turned around, and the camera stands on desk-local +x): a strip just proud of
# the sleeve, on its outer-rear side.
s = -1
path = sleeve_path(s)
pts, uvs = [], []
for k, p in enumerate(path[2:19]):
    r = 0.048 - 0.01 * (k + 2) / 20 + 0.0015
    out = (B(s * 1, 0, 0.7) - B(0, 0, 0)).normalized()  # outward and rearward
    t = (path[k + 3] - path[k + 1]).normalized()
    side = t.cross(out).normalized()
    c = p + out * r
    pts.append([c - side * 0.02, c + side * 0.02])
    uvs.append([(1, 1 - k / 16), (1792 / 2048, 1 - k / 16)])  # text reads the right way round from outside
grid('hoodie_sleeve_print', pts, uvs, PRINT, thick=0)

# ---------------------------------------------------------- drawstrings
for s in (-1, 1):
    path = [H(s * 0.05, HY0 + HR[1] * FLOOR + 0.005, -0.04)] + [B(s * (0.045 + 0.004 * math.sin(t * 6)), 0.29 - 0.2 * t, FACE + 0.006 + 0.004 * t) for t in [k / 12 for k in range(13)]]
    tube(f'hoodie_cord_{s}', path, [0.0035] * len(path), CORD)
    end = path[-1]
    tube(f'hoodie_tip_{s}', [end, end + (path[-1] - path[-2]).normalized() * 0.016], [0.0045, 0.0045], TIP)

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'hoodie.glb'), export_format='GLB', use_selection=True,
                          export_apply=True, export_lights=False, export_cameras=False, export_yup=True,
                          export_image_format='JPEG', export_image_quality=88)
print('hoodie done')
