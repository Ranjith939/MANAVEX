# blender -b --factory-startup -P desk.py -- <photo.jpg> <build dir>
#
# Rebuilds the desk setup from the reference photo (WhatsApp Image 2026-10-14
# at 6.49.08 PM, 720x683) as a GLB: portrait code monitor, main monitor on a
# riser, charging pad, watch, wallet, Iron Man figurine (ironman.py), toy
# cars, bottle. Screen textures are perspective-corrected out of the photo,
# except where screens/<name>.jpg holds a sharp screenshot of that screen.
# Writes <build>/desk.glb, <build>/desk.blend and a preview <build>/desk.png.
import bpy, math, os, sys
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ironman import build_ironman  # the figurine

PHOTO, OUT = (os.path.abspath(a) for a in sys.argv[sys.argv.index('--') + 1:][:2])
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
D = math.radians
TOP = 0.753  # desk top + mat

# ------------------------------------------------------------------ textures
photo = bpy.data.images.load(PHOTO)
PW, PH = photo.size
px = np.empty(PW * PH * 4, np.float32)
photo.pixels.foreach_get(px)
px = px.reshape(PH, PW, 4)

def save_img(name, arr):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h)
    img.pixels.foreach_set(np.ascontiguousarray(arr, np.float32).ravel())
    img.filepath_raw = os.path.join(OUT, name + '.png')
    img.file_format = 'PNG'
    img.save()
    return img

def warp(name, quad, w, h):
    """Perspective-correct one screen out of the photo into a w x h image.
    quad = TL, TR, BR, BL corners in top-down pixel coords of a 720x683 photo."""
    src = [(x * PW / 720, y * PH / 683) for x, y in quad]
    A, b = [], []  # homography (u, v) in unit square -> photo (x, y)
    for (u, v), (x, y) in zip([(0, 0), (1, 0), (1, 1), (0, 1)], src):
        A += [[u, v, 1, 0, 0, 0, -u * x, -v * x], [0, 0, 0, u, v, 1, -u * y, -v * y]]
        b += [x, y]
    H = np.append(np.linalg.solve(A, b), 1).reshape(3, 3)
    u, v = np.meshgrid((np.arange(w) + 0.5) / w, 1 - (np.arange(h) + 0.5) / h)  # rows bottom-up
    X, Y, Z = np.tensordot(H, np.stack([u, v, np.ones_like(u)]), 1)
    cols = np.clip((X / Z).astype(int), 0, PW - 1)
    rows = np.clip(PH - 1 - (Y / Z).astype(int), 0, PH - 1)
    return save_img(name, px[rows, cols])

def screen_tex(name, quad, w, h):
    """A sharp screenshot of what the screen showed (screens/<name>.jpg), if
    there is one; otherwise the screen cut out of the photo."""
    shot = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'screens', name + '.jpg')
    if not os.path.exists(shot):
        return warp(name, quad, w, h)
    img = bpy.data.images.load(shot)
    img.scale(w, h)
    img.name = name
    img.filepath_raw = os.path.join(OUT, name + '.png')
    img.file_format = 'PNG'
    img.save()
    return img

tex_code = screen_tex('screen_code', [(26, 30), (249, 26), (264, 368), (68, 398)], 560, 1000)
tex_site = screen_tex('screen_site', [(255, 80), (641, 84), (632, 323), (264, 287)], 1100, 630)

# ----------------------------------------------------------------- materials
def mat(name, color=(0.5, 0.5, 0.5), rough=0.5, metal=0.0, emit=None, strength=0.0, image=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if image:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = image
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if strength:
            nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
    elif emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
    b.inputs['Emission Strength'].default_value = strength
    return m

M = dict(
    desk=mat('desk', (0.03, 0.03, 0.032), 0.6),
    deskmat=mat('desk_mat', (0.018, 0.024, 0.05), 0.9),
    black=mat('plastic_black', (0.015, 0.015, 0.017), 0.45),
    metal=mat('metal_dark', (0.08, 0.08, 0.09), 0.35, 1.0),
    alu=mat('aluminium', (0.62, 0.62, 0.64), 0.35, 0.3),
    white=mat('plastic_white', (0.85, 0.85, 0.83), 0.3),
    pad=mat('charger_pad', (0.45, 0.46, 0.48), 0.35, 0.6),
    wall=mat('wall', (0.72, 0.72, 0.7), 0.9),
    floor=mat('floor', (0.05, 0.045, 0.04), 0.8),
    poster=mat('poster', (0.06, 0.16, 0.04), 0.8),
    paper=mat('paper', (0.85, 0.85, 0.82), 0.9),
    yellow=mat('car_yellow', (0.8, 0.55, 0.03), 0.3, 0.2),
    bottle=mat('bottle', (0.35, 0.65, 0.45), 0.2),
    code=mat('screen_code', (0, 0, 0), 0.4, image=tex_code, strength=0.8),
    site=mat('screen_site', (0, 0, 0), 0.4, image=tex_site, strength=0.8),
)

# ---------------------------------------------------------------- primitives
def finish(o, name, m, parent=None, smooth=False):
    o.name = name
    o.data.materials.append(m)
    if parent:
        o.parent = parent
    if smooth:
        bpy.ops.object.shade_smooth()
    return o

def box(name, size, loc, m, rot=(0, 0, 0), bevel=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        mod = o.modifiers.new('bevel', 'BEVEL')
        mod.width, mod.segments = bevel, 2
    return finish(o, name, m, parent)

def cyl(name, r, h, loc, m, rot=(0, 0, 0), parent=None, verts=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    return finish(bpy.context.object, name, m, parent, smooth=True)

def blob(name, scale, loc, m, rot_z=0.0, parent=None):
    """Squashed sphere (car cabins)."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=32, ring_count=16, location=loc)
    o = bpy.context.object
    o.scale, o.rotation_euler.z = scale, rot_z
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, name, m, parent, smooth=True)

def screen(name, w, h, loc, m, parent):
    """Plane facing -Y (towards the viewer), UVs upright."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=(D(90), 0, 0))
    o = bpy.context.object
    o.scale = (w, h, 1)
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, name, m, parent)

def group(name, loc, rot_z=0.0, rot_x=0.0, parent=None):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    e.location, e.rotation_euler, e.parent = loc, (rot_x, 0, rot_z), parent
    return e

# ------------------------------------------------------------------- room
box('floor', (4, 4, 0.02), (0, 0, -0.01), M['floor'])
box('wall', (4, 0.04, 2.6), (0, 0.5, 1.3), M['wall'])
box('poster', (0.62, 0.012, 0.5), (0.25, 0.474, 1.58), M['poster'])
box('paper', (0.2, 0.004, 0.28), (0.82, 0.478, 1.5), M['paper'])

box('desk_top', (1.8, 0.75, 0.03), (0.05, 0.05, 0.735), M['desk'], bevel=0.004)
for i, (x, y) in enumerate([(-0.8, -0.28), (0.9, -0.28), (-0.8, 0.38), (0.9, 0.38)]):
    box(f'desk_leg_{i}', (0.05, 0.05, 0.72), (x, y, 0.36), M['metal'])
box('desk_mat', (1.6, 0.6, 0.003), (0.05, -0.02, 0.7515), M['deskmat'], bevel=0.001)

# ------------------------------------------------------------------ monitors
def monitor(name, w, h, center, rot_z, m, stand_z):
    g = group(name, center, rot_z)
    bz = 0.008
    box(f'{name}_body', (w + 2 * bz, 0.022, h + 2 * bz), (0, 0.011, 0), M['black'], bevel=0.003, parent=g)
    screen(f'{name}_screen', w, h, (0, -0.0005, 0), m, g)
    neck_h = center[2] - h / 2 - stand_z + 0.06
    box(f'{name}_neck', (0.05, 0.025, neck_h), (0, 0.045, -h / 2 + 0.06 - neck_h / 2), M['metal'], bevel=0.003, parent=g)
    box(f'{name}_base', (0.22, 0.16, 0.012), (0, 0.04, stand_z - center[2] + 0.006), M['metal'], bevel=0.004, parent=g)
    return g

monitor('monitor_portrait', 0.32, 0.56, (-0.40, 0.16, 1.15), D(14), M['code'], TOP)
# riser shelf the main monitor stands on
box('riser_top', (0.72, 0.24, 0.02), (0.30, 0.20, 0.86), M['black'], bevel=0.003)
for i, x in enumerate((-0.05, 0.65)):
    box(f'riser_leg_{i}', (0.02, 0.22, 0.1), (x, 0.20, 0.80), M['black'])
monitor('monitor_main', 0.62, 0.355, (0.24, 0.26, 1.18), D(-6), M['site'], 0.87)

# ----------------------------------------------------- left side: pad, watch, wallet
pad = group('charger_pad', (-0.30, -0.02, TOP))
cyl('pad_base', 0.08, 0.018, (0, 0, 0.009), M['pad'], parent=pad, verts=64)
cyl('pad_top', 0.072, 0.001, (0, 0, 0.0185), mat('pad_top', (0.6, 0.6, 0.62), 0.5, 0.3), parent=pad, verts=64)

watch = group('watch', (-0.16, 0.02, TOP), D(-30))
cyl('watch_case', 0.022, 0.012, (0, 0, 0.009), M['metal'], parent=watch)
cyl('watch_face', 0.019, 0.001, (0, 0, 0.0155), mat('watch_face', (0.01, 0.01, 0.012), 0.2), parent=watch)
for s in (-1, 1):
    box(f'watch_strap_{"ab"[s > 0]}', (0.022, 0.07, 0.004), (0, s * 0.055, 0.002), M['black'], bevel=0.0015, parent=watch)

box('wallet', (0.11, 0.075, 0.028), (-0.55, -0.08, TOP + 0.014), M['black'], rot=(0, 0, D(10)), bevel=0.006)

# The laptop, keyboard, mouse and IoT kit are the studio's own models, placed by
# tools/studio-model/studioModel.js (#jaswant) on top of this desk.

# ----------------------------------------------------------- right side props

build_ironman('figurine', (0.56, 0.13, 0.87), D(-20), height=0.12)  # on the riser

def toy_car(name, loc, rot_z, m, length):
    g = group(name, loc, rot_z)
    w, h = length * 0.45, length * 0.22
    box(f'{name}_body', (w, length, h), (0, 0, h / 2 + 0.006), m, bevel=h * 0.3, parent=g)
    blob(f'{name}_cabin', (w * 0.42, length * 0.28, h * 0.55), (0, -length * 0.05, h + 0.006), M['black'], parent=g)
    for i, (x, y) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)]):
        cyl(f'{name}_wheel_{i}', h * 0.38, w * 0.12, (x * w / 2, y * length * 0.32, h * 0.38),
            M['black'], rot=(0, D(90), 0), parent=g, verts=16)

# The blue toy car's spot (0.80, -0.28) holds the studio's own BMW (carModel.js, #jaswant).
toy_car('toy_car_yellow', (0.64, -0.03, TOP), D(5), M['yellow'], 0.07)
cyl('bottle', 0.03, 0.17, (0.84, 0.08, TOP + 0.085), M['bottle'])
cyl('bottle_cap', 0.022, 0.02, (0.84, 0.08, TOP + 0.18), M['white'])

# ------------------------------------------------------------------- export
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'desk.glb'), export_format='GLB',
                          export_apply=True, export_lights=False, export_cameras=False)

# ------------------------------------------------- preview render (not in GLB)
world = bpy.data.worlds.new('world')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.09, 0.09, 0.095, 1)
scene.world = world
cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
cam.data.lens = 28
scene.collection.objects.link(cam)
cam.location = (0.05, -1.25, 1.5)
cam.rotation_euler = (Vector((0.12, 0.08, 0.92)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x, scene.render.resolution_y = 720, 683
scene.view_settings.view_transform = 'AgX'
scene.render.filepath = os.path.join(OUT, 'desk.png')
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'desk.blend'))
print('[desk] wrote', os.path.join(OUT, 'desk.glb'))
