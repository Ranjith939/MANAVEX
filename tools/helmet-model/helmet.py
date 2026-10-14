# blender -b --factory-startup -P helmet.py -- <build dir>
#
# Builds the KYRDA ICON full-face helmet (gloss orange over carbon, from the
# five product photos of 2026-10-14) as a GLB: shell with a diagonal
# orange/carbon split and white pinstripe, smoked visor, top and chin vents,
# rear spoiler, visor pivots and the ICON / KYRDA lettering.
# Writes <build>/helmet.glb, <build>/helmet.blend and previews <build>/helmet_*.png.
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Matrix, Quaternion, Vector

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
D = math.radians
W, L, H = 0.13, 0.165, 0.15  # half width (x), half length (y, front = -y), half height (z)

# ------------------------------------------------------------------ textures
def save_img(name, arr):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h)
    img.pixels.foreach_set(np.ascontiguousarray(arr, np.float32).ravel())
    img.filepath_raw = os.path.join(OUT, name + '.png')
    img.file_format = 'PNG'
    img.save()
    return img

def carbon_weave(n=256, cell=16):
    """2x2 twill: tows alternate direction in diagonal steps, each with a sheen."""
    i, j = np.mgrid[0:n, 0:n]
    horiz = ((i // cell + j // cell) % 4) < 2
    fi, fj = (i % cell + 0.5) / cell, (j % cell + 0.5) / cell
    sheen = np.where(horiz, np.sin(np.pi * fi), np.sin(np.pi * fj)) ** 2
    rgb = (0.07 + 0.2 * sheen)[..., None] * np.array([1.0, 0.96, 0.82])
    return save_img('carbon', np.dstack([rgb, np.ones((n, n))]))

# ----------------------------------------------------------------- materials
def mat(name, color, rough=0.5, metal=0.0, coat=0.0, image=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.03
    if image:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = image
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m

M = dict(
    orange=mat('paint_orange', (1.0, 0.13, 0.0), 0.25, coat=1.0),
    carbon=mat('carbon', (1, 1, 1), 0.3, coat=1.0, image=carbon_weave()),
    gloss=mat('black_gloss', (0.01, 0.01, 0.012), 0.12, coat=1.0),
    white=mat('stripe_white', (0.85, 0.85, 0.85), 0.3, coat=1.0),
    trim=mat('rubber_trim', (0.02, 0.02, 0.022), 0.7),
    liner=mat('liner', (0.012, 0.012, 0.014), 0.95),
    visor=mat('visor_smoke', (0.006, 0.008, 0.012), 0.04, coat=1.0),
    plastic=mat('plastic_black', (0.018, 0.018, 0.02), 0.45),
    steel=mat('steel', (0.7, 0.7, 0.72), 0.25, 1.0),
)
SHELL_MATS = ['orange', 'carbon', 'gloss', 'white', 'trim', 'liner']  # liner last: solidify offsets into it

# ------------------------------------------------------------- shell geometry
def smoothstep(e0, e1, x):
    t = min(max((x - e0) / (e1 - e0), 0.0), 1.0)
    return t * t * (3 - 2 * t)

def helmet_bm(scale=1.0):
    """Ellipsoid with the chin pulled forward, down and pinched into a point."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=160, v_segments=96, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        f = max(0.0, -y) ** 1.5 * smoothstep(0.1, -0.8, z)
        y *= 1 - 0.12 * max(0.0, -y) * (1 - f)
        v.co = Vector((x * (1 - 0.3 * f) * W, (y - 0.4 * f) * L, (z - 0.15 * f) * H)) * scale
    return bm

# Zones are lists of half-spaces a*|x|/W + b*y/L + c*z/H > k (mirror-symmetric);
# their planes are bisected into the mesh first so every material edge is a clean cut.
def inside(p, zone):
    return all(a * abs(p.x) / W + b * p.y / L + c * p.z / H > k for a, b, c, k in zone)

def cut(bm, zone, clear=False):
    for a, b, c, k in zone:
        for sa in {a, -a}:
            no = Vector((sa / W, b / L, c / H))
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-7,
                                   plane_co=no * (k / no.length_squared), plane_no=no, clear_inner=clear)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0015)  # bisect slivers shade as a saw-tooth

NECK = [(0, -0.05, 1, -0.75)]                         # neck opening, lower at the chin
RIM = [(0, 0.05, -1, 0.67)]                           # black rubber edge round the opening
def VISOR(i):                                          # i insets the eye port under the visor
    return [(0, -1, 0, 0.33 + i), (0, 0, -1, -0.40 + i), (0, -0.351, 1, -0.034 + i),
            (1.2, 0, 1, -0.05 + i)]                     # last: nose notch
CARBON = [(0, 1.35, -1, 0.325), (0, 0, -1, -0.35)]   # rear-lower side of the diagonal, below the spoiler
STRIPE = [(0, 1.35, -1, 0.309), (0, -1.35, 1, -0.325), (0, 0, -1, -0.35)]
REAR = [(-1, 0, 0, -0.38), (0, 1, 0, 0)]  # gloss black centre of the back

def mesh_obj(name, bm, mats):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    for m in mats:
        me.materials.append(M[m])
    return o

bm = helmet_bm()
cut(bm, NECK, clear=True)
for z in (RIM, VISOR(0.02), CARBON, STRIPE, REAR):
    cut(bm, z)
uv = bm.loops.layers.uv.new('UVMap')
for f in bm.faces:
    f.smooth = True
    c = f.calc_center_median()
    if inside(c, RIM):
        k = 'trim'
    elif inside(c, VISOR(0.02)):
        k = 'liner'
    elif inside(c, STRIPE):
        k = 'white'
    elif inside(c, CARBON):
        k = 'gloss' if inside(c, REAR) else 'carbon'
    else:
        k = 'orange'
    f.material_index = SHELL_MATS.index(k)
    for lp in f.loops:  # side projection: the carbon sits on the flanks
        lp[uv].uv = (lp.vert.co.y / 0.06, lp.vert.co.z / 0.06)
bottom = min(v.co.z for v in bm.verts)
shell = mesh_obj('shell', bm, SHELL_MATS)

def hit(origin, direction):
    """Point and normal where a ray from outside meets the bare shell."""
    ok, loc, nor, _ = shell.ray_cast(Vector(origin), Vector(direction).normalized())
    assert ok, origin
    return loc, nor

sol = shell.modifiers.new('solidify', 'SOLIDIFY')
sol.thickness, sol.offset = 0.022, -1
sol.material_offset = sol.material_offset_rim = 10  # clamped to the last slot: liner

bm = helmet_bm(1.035)
cut(bm, VISOR(0))
bmesh.ops.delete(bm, geom=[f for f in bm.faces if not inside(f.calc_center_median(), VISOR(0))], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
for f in bm.faces:
    f.smooth = True
visor = mesh_obj('visor', bm, ['visor'])
visor.modifiers.new('solidify', 'SOLIDIFY').thickness = 0.0025

# ------------------------------------------------------------------- parts
def place(o, loc, nor, twist=0.0, lift=0.0):
    """Stand o on the surface: local Z along the normal, twisted about it."""
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = nor.to_track_quat('Z', 'Y') @ Quaternion((0, 0, 1), twist)
    o.location = loc + nor * lift
    return o

def box(name, size, m, bevel=0.002):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name, o.scale = name, size
    bpy.ops.object.transform_apply(scale=True)
    mod = o.modifiers.new('bevel', 'BEVEL')
    mod.width, mod.segments = bevel, 3
    bpy.ops.object.shade_smooth()
    o.data.materials.append(M[m])
    return o

def disc(name, r, depth, m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=r, depth=depth)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(M[m])
    bpy.ops.object.shade_smooth()
    return o

for sx in (1, -1):
    s = 'L' if sx > 0 else 'R'
    # top intakes, splayed into a V seen from the front
    loc, nor = hit((sx * 0.04, -0.5, 0.68 * H), (0, 1, 0))
    place(box(f'vent_top_{s}', (0.014, 0.045, 0.008), 'plastic'), loc, nor, D(-28 * sx))
    # visor pivot plate and its screw
    loc, nor = hit((sx * 0.5, -0.30 * L, 0.28 * H), (-sx, 0, 0))
    place(disc(f'visor_pivot_{s}', 0.017, 0.004, 'gloss'), loc, nor, lift=0.003)
    place(disc(f'visor_screw_{s}', 0.005, 0.003, 'steel'), loc, nor, lift=0.005)
    # side release button
    loc, nor = hit((sx * 0.5, -0.12 * L, -0.12 * H), (-sx, 0, 0))
    place(disc(f'button_{s}', 0.0075, 0.005, 'gloss'), loc, nor, lift=0.001)

loc, nor = hit((0, 0.5, 0.62 * H), (0, -1, -0.3))
place(box('vent_rear', (0.09, 0.016, 0.01), 'plastic'), loc, nor)
loc, nor = hit((0, -0.5, -0.5 * H), (0, 1, 0))
place(box('vent_chin', (0.03, 0.02, 0.006), 'plastic'), loc, nor)
loc, nor = hit((0, 0.5, 0.33 * H), (0, -1, 0))
spoiler = box('spoiler', (0.10, 0.04, 0.014), 'gloss', 0.004)
spoiler.location = loc + Vector((0, 0.012, 0.004))
spoiler.rotation_euler.x = D(10)

# -------------------------------------------------------------------- text
def side_text(name, body, size, y, z, up, sx, spacing=1.0):
    """Lettering laid on the shell's flank, letter tops towards `up` (y, z)."""
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body, cu.size, cu.space_character = body, size, spacing
    cu.align_x, cu.align_y = 'CENTER', 'CENTER'
    o = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o.select_set(False)
    loc, n = hit((sx * 0.5, y, z), (-sx, 0, 0))
    t = Vector((0, *up))
    t = (t - n * t.dot(n)).normalized()
    r = t.cross(n)
    o.matrix_world = Matrix(((*r, 0), (*t, 0), (*n, 0), (*loc, 1))).transposed()
    o.data.materials.append(M['white'])
    sw = o.modifiers.new('wrap', 'SHRINKWRAP')
    sw.target, sw.wrap_method, sw.offset = shell, 'NEAREST_SURFACEPOINT', 0.0007
    return o

TO_ORANGE = (-1.35 / L, 1 / H)  # across the orange/carbon split
for sx in (1, -1):
    s = 'L' if sx > 0 else 'R'
    side_text(f'text_icon_{s}', 'ICON', 0.024, 0.03, -0.04, TO_ORANGE, sx, spacing=1.4)
    side_text(f'text_kyrda_{s}', 'KYRDA', 0.0085, 0.03, -0.088, (0.15, 1), sx)

# ------------------------------------------------------------------- export
root = bpy.data.objects.new('helmet', None)
scene.collection.objects.link(root)
for o in scene.collection.objects:
    if o is not root:
        o.parent = root
root.location.z = -bottom  # rests on its chin and neck roll at z = 0
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'helmet.glb'), export_format='GLB',
                          export_apply=True, export_lights=False, export_cameras=False)

# ------------------------------------------------ preview renders (not in GLB)
world = bpy.data.worlds.new('world')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.8, 0.8, 0.8, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6
scene.world = world
for name, rot, energy in (('key', (D(50), 0, D(-40)), 4.0), ('rim', (D(60), 0, D(150)), 2.5)):
    sun = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN'))
    sun.data.energy, sun.rotation_euler = energy, rot
    scene.collection.objects.link(sun)
cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
cam.data.lens = 70
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = scene.render.resolution_y = 800
scene.view_settings.view_transform = 'AgX'
target = Vector((0, 0, -bottom))
for view, d in (('34', (-0.6, -0.8, 0.15)), ('side', (1, 0, 0.05)), ('front', (0, -1, 0.05)),
                ('back', (0, 1, 0.1)), ('right', (-1, 0, 0.05))):
    cam.location = target + Vector(d).normalized() * 0.85
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = os.path.join(OUT, f'helmet_{view}.png')
    bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'helmet.blend'))
print('[helmet] wrote', os.path.join(OUT, 'helmet.glb'))
