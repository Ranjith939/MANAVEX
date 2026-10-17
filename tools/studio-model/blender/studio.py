# blender -b --factory-startup -P studio.py -- <build dir> [--samples N] [--size PX] [--stills]
#
# The Blender stage of tools/studio-model/export.js. Reads build/studio-raw.glb
# (the three.js studio) and:
#   1. chamfers hard box edges so they catch light,
#   2. lights the room (ambient, ceiling panels, glowing screens),
#   3. bakes that Cycles lighting (direct + bounced, soft shadows, occlusion)
#      into one lightmap atlas, stored in UV0 of every lit mesh,
#   4. writes build/studio-lit.glb, build/lightmap.png and build/studio.blend,
#   5. with --stills, renders Cycles stills to build/render-*.png.
# The site multiplies the lightmap in (scene.js) and adds the few realtime
# lights it keeps (wall spots, fill, desk and exit lights) on top.
import bpy, bmesh, json, math, os, re, sys, time
import numpy as np
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(argv[0])
def opt(name, default):
    return type(default)(argv[argv.index(name) + 1]) if name in argv else default
SAMPLES = opt('--samples', 256)
SIZE = opt('--size', 2048)
STILLS = '--stills' in argv
t0 = time.time()
def log(*a):
    print(f'[studio {time.time() - t0:6.1f}s]', *a, flush=True)

def P(x, y, z):
    """three.js (Y-up) coordinates → Blender (Z-up)."""
    return Vector((x, -z, y))

bpy.ops.wm.read_factory_settings(use_empty=True)
# merge_vertices: three.js exports many meshes unindexed; unmerged, every
# triangle would become its own lightmap island (faceted light, 3x vertices).
bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, 'studio-raw.glb'), merge_vertices=True)
scene = bpy.context.scene
objs = {o.name: o for o in scene.objects}

# ------------------------------------------------------- Jaswant's desk (desk_0)
# tools/desk-model/build/desk.glb, built from a photo of the real desk, minus
# its own room. Both files are Blender Z-up with the chair side at -Y, so its
# roots go straight under desk_0. Mesh_N names let export.js join them by material.
before = set(scene.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(os.path.dirname(__file__), '../../desk-model/build/desk.glb'))
for name in ('floor', 'wall', 'poster', 'paper', 'bottle', 'bottle_cap'):  # the helmet takes the bottle's spot
    bpy.data.objects.remove(next(o for o in set(scene.objects) - before if o.name.split('.')[0] == name))
for i, o in enumerate(set(scene.objects) - before):
    if not o.parent:
        o.parent = objs['desk_0']
    if o.type == 'MESH':
        o.name = o.data.name = f'Mesh_{9000 + i}'

# ------------------------------------------------------- role props (desks 2–4)
# tools/props-model/build/props.glb, modelled in Blender (props-model/props.py).
# Each prop root goes under its desk at a free spot — desk-local three.js (x, z)
# on the 0.75 m top — turned so its front (-Y) faces that desk's camera
# (scene.js poses desk:k, at three.js (0.5, ·, 2.2) in the desk's frame).
PROPS = {
    'prop_nas': ('desk_2', 0.64, 0.06),     # Sumant
    'prop_wifi_kit': ('desk_2', -0.5, 0.08),  # front-left, where the laptop was
    'prop_gpu': ('desk_3', 0.55, 0.24),     # Charith
    'prop_robot': ('desk_4', 0.62, 0.15),   # Vignesh
}
before = set(scene.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(os.path.dirname(__file__), '../../props-model/build/props.glb'))
added = set(scene.objects) - before
for o in added:
    spec = PROPS.get(o.name.split('.')[0])
    if spec and not o.parent:
        desk, x, z = spec
        o.parent = objs[desk]
        o.location = P(x, 0.75, z)
        dx, dy = 0.5 - x, -2.2 + z  # Blender-plane vector to the desk camera
        o.rotation_mode = 'XYZ'
        o.rotation_euler = (0, 0, math.atan2(dx, -dy))
assert all(any(o.name.split('.')[0] == n for o in added) for n in PROPS), 'a role prop is missing from props.glb'
for i, o in enumerate(o for o in added if o.type == 'MESH'):
    o.name = o.data.name = f'Mesh_{9700 + i}'

# The KYRDA ICON helmet (tools/helmet-model/build/helmet.glb) stands where the
# photo's bottle was, turned towards the chair. It skips the bake (its ~60k
# curved faces crashed the 2 GB GPU) and is lit live by scene.js's lights and
# environment. Its shell is split by material so only the carbon keeps UV0:
# three.js gives each material its own mesh sharing UV0, and scene.js
# lightmaps any untextured mesh that has one.
before = set(scene.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(os.path.dirname(__file__), '../../helmet-model/build/helmet.glb'))
helmet = next(o for o in set(scene.objects) - before if not o.parent)
helmet.parent = objs['desk_0']
helmet.location = (0.82, 0.12, 0.753 + helmet.location.z)  # desk top + mat, as in desk.py
helmet.rotation_mode = 'XYZ'
helmet.rotation_euler = (0, 0, math.radians(-30))
bpy.ops.object.select_all(action='DESELECT')
for o in set(scene.objects) - before:
    o.select_set(o.type == 'MESH' and len(o.data.materials) > 1)
bpy.context.view_layer.objects.active = next(iter(bpy.context.selected_objects))
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.separate(type='MATERIAL')
bpy.ops.object.mode_set(mode='OBJECT')
unbaked = {o for o in set(scene.objects) - before if o.type == 'MESH'}
for i, o in enumerate(unbaked):
    o.name = o.data.name = f'Mesh_{9500 + i}'

# Sumant's hoodie (tools/hoodie-model: print.py → hoodie.py → build/hoodie.glb), hung
# over the back of his chair, printed front out. It is authored in chair_2's own
# frame, so its root goes straight under it (and rolls back with the chair). Lit
# live like the helmet: its print is a texture, and baked fabric next to live-lit
# print would not match.
before = set(scene.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(os.path.dirname(__file__), '../../hoodie-model/build/hoodie.glb'))
hoodie = next(o for o in set(scene.objects) - before if not o.parent)
hoodie.parent = objs['chair_2']
for i, o in enumerate(o for o in set(scene.objects) - before if o.type == 'MESH'):
    o.name = o.data.name = f'Mesh_{9600 + i}'
    unbaked.add(o)

# Headphones on Charith's desk: a third-party model (tools/headphones-model/CREDITS.md,
# CC BY 4.0, credited in the site footer). It comes rigged: the pose is applied to
# the mesh and the skeleton (and the importer's bone-shape icosphere) dropped. Then it
# is scaled to a real 18 cm and laid flat, headband to the back, at a free spot on the
# desk's front left. Lit live like the helmet.
before = set(scene.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(os.path.dirname(__file__), '../../headphones-model/headphones.glb'))
added = set(scene.objects) - before
parts = [o for o in added if o.type == 'MESH' and o.name.startswith('Object_')]
for o in parts:
    bpy.context.view_layer.objects.active = o
    for m in [m for m in o.modifiers if m.type == 'ARMATURE']:
        bpy.ops.object.modifier_apply(modifier=m.name)
    world_m = o.matrix_world.copy()
    o.parent = None
    o.matrix_world = world_m
bpy.ops.object.select_all(action='DESELECT')
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in added - set(parts):
    bpy.data.objects.remove(o)
for o in [o for o in scene.objects if o.type == 'MESH' and o.name.startswith('Icosphere')]:
    bpy.data.objects.remove(o)  # the importer's bone shape, unlinked from the scene but still listed
lo = Vector(map(min, *[v.co for o in parts for v in o.data.vertices]))
hi = Vector(map(max, *[v.co for o in parts for v in o.data.vertices]))
hp = bpy.data.objects.new('headphones', None)
scene.collection.objects.link(hp)
for o in parts:
    o.data.transform(Matrix.Translation(-(lo + hi) / 2))  # centred on the origin
    o.parent = hp
hp.scale = (0.18 / (hi.x - lo.x),) * 3
hp.rotation_euler = (math.radians(-90), 0, math.radians(18))  # flat, headband toward the back (+Y), turned a little
bpy.context.view_layer.update()
bottom = min((o.matrix_world @ v.co).z for o in parts for v in o.data.vertices)
hp.location.z -= bottom  # rest on z = 0 before it goes onto the desk
hp.parent = objs['desk_3']
hp.location = P(-0.41, 0.75, 0.29) + Vector((0, 0, hp.location.z))
for i, o in enumerate(parts):
    o.name = o.data.name = f'Mesh_{9800 + i}'
    unbaked.add(o)
log(f'headphones: {len(parts)} meshes, {sum(len(o.data.polygons) for o in parts)} faces')

# ------------------------------------------------------------------ wall logo
# The MANAVEX wordmark (the site's own, studio/_wordmark.html) as dimensional
# letters on the project wall, where ../wall_layout.json puts it: white letters
# and brand-orange swooshes, extruded and bevelled (wall_art.py prints a blue halo
# behind them). Kept out of the bake like the helmet; the site lights it live,
# and a faint self-glow keeps its colours in the dark room.
HERE = os.path.dirname(__file__)
LOGO = json.load(open(os.path.join(HERE, '../wall_layout.json')))['logo']
svg = open(os.path.join(HERE, '../../..', LOGO['source']), encoding='utf-8').read()
svg = re.sub(r'\{#.*?#\}', '', svg, flags=re.S).strip()
head = svg[:svg.index('<defs>')]

def logo_material(name, rgb, metallic, roughness, glow):
    m = bpy.data.materials.new(name)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Metallic'].default_value = metallic
    b.inputs['Roughness'].default_value = roughness
    b.inputs['Emission Color'].default_value = (*rgb, 1)
    b.inputs['Emission Strength'].default_value = glow
    return m

ink = logo_material('logo_ink', (0.86, 0.84, 0.8), 0.6, 0.3, 0.06)
# A deep base orange: the room's exposure and tone mapping lift it to the logo's #F49B2D.
swoosh = logo_material('logo_swoosh', (0.85, 0.18, 0.01), 0.25, 0.32, 0.2)
parts = []
for fill, body in re.findall(r'<g fill="([^"]+)">(.*?)</g>', svg, flags=re.S):  # letters, then swooshes
    path = os.path.join(OUT, f'wordmark-{len(parts)}.svg')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f'{head}<g fill="#ffffff">{body}</g></svg>')
    before = set(scene.objects)
    bpy.ops.import_curve.svg(filepath=path)
    curves = [o for o in scene.objects if o not in before]
    bpy.ops.object.select_all(action='DESELECT')
    for o in curves:
        o.select_set(True)
    bpy.context.view_layer.objects.active = curves[0]
    if len(curves) > 1:
        bpy.ops.object.join()
    part = bpy.context.view_layer.objects.active
    part.data.materials.clear()
    part.data.materials.append(swoosh if fill.startswith('url') else ink)
    for sp in part.data.splines:
        sp.material_index = 0
    parts.append(part)
assert len(parts) == 2, 'the wordmark should have a letters group and a swooshes group'

# Size to the layout's width, then extrude and bevel in metres (curve units ÷ scale).
bpy.context.view_layer.update()
box = [p.matrix_world @ Vector(c) for p in parts for c in p.bound_box]
s = LOGO['width'] / (max(v.x for v in box) - min(v.x for v in box))
bevel = 0.003
for p in parts:
    p.scale = [v * s for v in p.scale]
    k = abs(p.scale.x)
    cu = p.data
    cu.dimensions, cu.fill_mode = '2D', 'BOTH'
    cu.extrude = (LOGO['depth'] / 2 - bevel) / k  # extrude runs both ways from the outline
    cu.bevel_depth, cu.bevel_resolution = bevel / k, 1
    cu.resolution_u = 3  # the wordmark has ~680 curves; 3 steps each keep it smooth at wall scale
bpy.ops.object.select_all(action='DESELECT')
for p in parts:
    p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.convert(target='MESH')
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bpy.ops.object.join()
logo = bpy.context.view_layer.objects.active
logo.name = logo.data.name = 'wall_logo'
logo.rotation_euler = (math.pi / 2, 0, 0)  # drawing plane XY → standing on the wall, facing the room (-Y)
bpy.context.view_layer.update()
cx, cy = LOGO['center']
target = P(cx, cy, -6 + 0.005 + LOGO['standoff'] + LOGO['depth'] / 2)
corners = [logo.matrix_world @ Vector(c) for c in logo.bound_box]
logo.location += target - sum(corners, Vector()) / 8
bpy.context.view_layer.update()
placed = logo.matrix_world.copy()
logo.parent = objs['studio']
logo.matrix_world = placed
unbaked.add(logo)
log(f"wall logo: {logo.dimensions.x:.2f} × {logo.dimensions.y:.2f} m, {len(logo.data.polygons)} faces, materials {[m.name for m in logo.data.materials]}")

# ------------------------------------------------------------ classify meshes
# Runtime-textured surfaces (scene.js swaps their material for a canvas or a
# photo), meshes with their own texture (desk.glb's screens, which
# keep UV0 for it) and pure emitters need no lightmap; everything else gets one.
RUNTIME = ('proj_screen_', 'desk_screen', 'ai_screen', 'board_screen', 'window_view', 'wall_art', 'neon_sign', 'sketch_', 'laptop_screen', 'table_screen_', 'led_desk_')
def emitter(m):  # unlit (no Principled BSDF on import), or black + emissive
    b = m.node_tree.nodes.get('Principled BSDF')
    return not b or (b.inputs['Emission Strength'].default_value > 0 and max(b.inputs['Base Color'].default_value[:3]) == 0)
def textured(o):
    return any(m and any(n.type == 'TEX_IMAGE' for n in m.node_tree.nodes) for m in o.data.materials)
meshes = [o for o in scene.objects if o.type == 'MESH']
lit = [o for o in meshes if o not in unbaked and not o.name.startswith(RUNTIME) and not textured(o) and not all(emitter(m) for m in o.data.materials if m)]
for o in meshes:  # emitters use no texture, so no UVs either
    if o not in lit and not o.name.startswith(RUNTIME) and not textured(o):
        for layer in list(o.data.uv_layers):
            o.data.uv_layers.remove(layer)
log(f'{len(meshes)} meshes, {len(lit)} lightmapped')

# ------------------------------------------------------- outside of the room
# The shell's walls, floor and ceiling are boxes; the faces outside the room
# are never seen. Dropping them saves geometry and half the shell's lightmap.
ROOM = (P(-7.5, 0, 9), P(7.5, 4.2, -6))  # three.js #room interior, as min/max
lo = Vector(map(min, *ROOM)) - Vector((0.01,) * 3)
hi = Vector(map(max, *ROOM)) + Vector((0.01,) * 3)
culled = 0
for o in lit:
    if o.parent and o.parent.name == 'room':
        bm = bmesh.new()
        bm.from_mesh(o.data)
        out = [f for f in bm.faces if not all(a <= c <= b for a, c, b in zip(lo, o.matrix_world @ f.calc_center_median(), hi))]
        culled += len(out)
        bmesh.ops.delete(bm, geom=out, context='FACES')
        bm.to_mesh(o.data)
        bm.free()
log(f'culled {culled} faces outside the room')

# --------------------------------------------------------------------- bevels
# Box primitives come in with split, hard edges. Weld them and add a small
# chamfer with hardened normals, so edges catch light like real furniture.
bevelled = 0
for o in lit:
    me = o.data
    if len(me.polygons) not in (6, 12) or len({v.co.to_tuple(5) for v in me.vertices}) != 8:
        continue
    d = sorted(o.dimensions)
    if d[0] < 0.015 or d[2] > 5:  # too thin to show it, or the room shell
        continue
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    mod = o.modifiers.new('bevel', 'BEVEL')
    mod.width = min(0.006, d[0] * 0.12)
    mod.segments = 1
    mod.limit_method = 'NONE'
    mod.harden_normals = True
    with bpy.context.temp_override(object=o, active_object=o):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bevelled += 1
log(f'bevelled {bevelled} boxes')

# -------------------------------------------------------------- lightmap UVs
# All lit meshes, in world space, joined into one bake mesh: one unwrap gives
# every surface the same texel density, and one bake object is fastest. Loop
# order is kept, so each object's slice of UVs is copied straight back.
bm = bmesh.new()
slices, mats = [], []
for o in lit:
    me = o.data
    tmp = me.copy()
    tmp.transform(o.matrix_world)
    assert o.matrix_world.determinant() > 0, f'{o.name} is mirrored; its loops would need reordering'
    slot = [mats.index(m) if m in mats else (mats.append(m) or len(mats) - 1) for m in me.materials]
    nf = len(bm.faces)
    bm.from_mesh(tmp)
    bm.faces.ensure_lookup_table()
    for f in bm.faces[nf:]:
        f.material_index = slot[f.material_index] if slot else 0
    slices.append((o, len(me.loops)))
    bpy.data.meshes.remove(tmp)
bake_me = bpy.data.meshes.new('lm_bake')
bm.to_mesh(bake_me)
bm.free()
for uv in list(bake_me.uv_layers):
    bake_me.uv_layers.remove(uv)
bake_me.uv_layers.new(name='lightmap')
bake = bpy.data.objects.new('lm_bake', bake_me)
scene.collection.objects.link(bake)
# Materials get bake-only copies, so the image nodes never reach the export.
for m in mats:
    bake_me.materials.append(m.copy() if m else bpy.data.materials.new('none'))

bpy.ops.object.select_all(action='DESELECT')
bake.select_set(True)
bpy.context.view_layer.objects.active = bake
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0, area_weight=0.0, scale_to_bounds=False)
bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.average_islands_scale()
# Bring everything into the 0–1 tile first: the packer packs into the closest UDIM.
bpy.ops.object.mode_set(mode='OBJECT')
uv = np.zeros(len(bake_me.loops) * 2)
bake_me.uv_layers['lightmap'].data.foreach_get('uv', uv)
uv = (uv - uv.min()) / (uv.max() - uv.min()) * 0.999
bake_me.uv_layers['lightmap'].data.foreach_set('uv', uv)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.uv.select_all(action='SELECT')
margin = 3 / SIZE  # ≥3 texels between islands
# (margin_method='FRACTION' collapses every island in 5.2; ADD is in UV units too.)
bpy.ops.uv.pack_islands(rotate=True, margin_method='ADD', margin=margin, shape_method='CONCAVE')
bpy.ops.object.mode_set(mode='OBJECT')
# Texel density report (world area per UV area).
uv = np.zeros(len(bake_me.loops) * 2)
bake_me.uv_layers['lightmap'].data.foreach_get('uv', uv)
uv = uv.reshape(-1, 2)
uv_area = sum(abs(np.cross(np.append(uv[p.loop_indices[i]] - uv[p.loop_indices[0]], 0), np.append(uv[p.loop_indices[i + 1]] - uv[p.loop_indices[0]], 0))[2]) / 2
              for p in bake_me.polygons for i in range(1, p.loop_total - 1))
world_area = sum(p.area for p in bake_me.polygons)
log(f'bake mesh: {len(bake_me.polygons)} faces, UV {uv.min():.3f}..{uv.max():.3f}, ~{SIZE * math.sqrt(uv_area / world_area):.0f} texels/m')

# Copy each object's slice back as its only UV set (UV0: lit meshes have no
# texture; textured and runtime-textured meshes are not in this list).
offset = 0
for o, n in slices:
    me = o.data
    for layer in list(me.uv_layers):
        me.uv_layers.remove(layer)
    me.uv_layers.new(name='lightmap').data.foreach_set('uv', uv[offset:offset + n].ravel())
    offset += n
assert offset == len(uv)

# --------------------------------------------------------------------- lights
# The sources a real room has; scene.js adds the realtime ones on top.
# Units: a three.js point/spot of 1 cd ≈ 12.7 W here (measured with a bake).
def light(name, kind, pos, energy, color=(1, 1, 1), aim=None, **props):
    data = bpy.data.lights.new(name, kind)
    data.energy = energy
    data.color = color
    for k, v in props.items():
        setattr(data, k, v)
    o = bpy.data.objects.new(name, data)
    o.location = pos
    if aim is not None:
        o.rotation_euler = (aim - pos).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(o)
    return o

# Soft ambient from the whole ceiling (the site's old hemisphere light), now
# with real occlusion: darker under desks, chairs and shelves.
light('ambient', 'AREA', P(0, 4.02, 1.5), 110, (0.72, 0.82, 1.0), aim=P(0, 0, 1.5), shape='RECTANGLE', size=14.6, size_y=14.6)
# Under each ceiling panel (three.js #room panels), pointing down.
for x, z in [(-3.5, -3), (0, -3), (3.5, -3), (-3.5, 1.5), (0, 1.5), (3.5, 1.5), (-2, 5.5), (2, 5.5)]:
    light('panel', 'AREA', P(x, 4.08, z), 45, (1.0, 0.93, 0.84), aim=P(x, 0, z), shape='RECTANGLE', size=1.6, size_y=0.4,
          spread=math.radians(55))  # pools on the floor, not an even wash
# The wall spots and the warm fill stay realtime in scene.js (their highlights
# are most of what they add on these dark surfaces), so they are not baked.
light('exit_spill', 'AREA', P(7.45, 1.3, 3.25), 40, (1.0, 0.94, 0.86), aim=P(5, 0.4, 3.25), shape='RECTANGLE', size=1.2, size_y=2.4)
world = bpy.data.worlds.new('studio')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.002, 0.0024, 0.003, 1)
scene.world = world

# Screens glow while baking (the site draws content on them at runtime).
screen_mat = bpy.data.materials.get('screen')
SCREEN_GLOW = ((0.45, 0.62, 0.85, 1), 1.2)
def screens_glow(on):
    b = screen_mat.node_tree.nodes['Principled BSDF']
    if on:
        screens_glow.saved = (tuple(b.inputs['Emission Color'].default_value), b.inputs['Emission Strength'].default_value)
    color, strength = SCREEN_GLOW if on else screens_glow.saved
    b.inputs['Emission Color'].default_value = color
    b.inputs['Emission Strength'].default_value = strength

# ---------------------------------------------------------------------- cycles
scene.render.engine = 'CYCLES'
cyc = scene.cycles
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
        gpus = [d for d in prefs.devices if d.type == kind]
    except TypeError:
        continue
    if gpus:
        for d in prefs.devices:
            d.use = d.type == kind
        cyc.device = 'GPU'
        log('cycles on', kind, [d.name for d in gpus])
        break
cyc.samples = SAMPLES
cyc.use_denoising = True
cyc.max_bounces = 6

# ------------------------------------------------------------------------ bake
img = bpy.data.images.new('lightmap', SIZE, SIZE, float_buffer=True)
img.colorspace_settings.name = 'Non-Color'
for m in bake_me.materials:
    n = m.node_tree.nodes.new('ShaderNodeTexImage')
    n.image = img
    m.node_tree.nodes.active = n
for o in lit:
    o.hide_render = True
screens_glow(True)
bpy.ops.object.select_all(action='DESELECT')
bake.select_set(True)
bpy.context.view_layer.objects.active = bake
scene.render.bake.margin = 6
scene.render.bake.margin_type = 'EXTEND'
log(f'baking {SIZE}px at {SAMPLES} samples')
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True)
log('baked')

# Denoise the atlas with OIDN through the compositor (bakes are not denoised).
def denoise(image):
    tree = bpy.data.node_groups.new('denoise', 'CompositorNodeTree')
    src = tree.nodes.new('CompositorNodeImage')
    src.image = image
    dn = tree.nodes.new('CompositorNodeDenoise')
    out = tree.nodes.new('NodeGroupOutput')
    tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    tree.links.new(src.outputs['Image'], dn.inputs['Image'])
    tree.links.new(dn.outputs['Image'], out.inputs[0])
    scene.compositing_node_group = tree
    scene.render.use_compositing = True
    r = scene.render
    r.resolution_x = r.resolution_y = image.size[0]
    r.resolution_percentage = 100
    keep = cyc.samples
    cyc.samples = 1
    hidden = [o for o in scene.objects if not o.hide_render]
    for o in hidden:
        o.hide_render = True
    bpy.ops.render.render()
    for o in hidden:
        o.hide_render = False
    cyc.samples = keep
    scene.render.use_compositing = False
    path = os.path.join(OUT, 'lightmap-denoised.exr')
    r.image_settings.file_format = 'OPEN_EXR'
    r.image_settings.color_depth = '32'
    bpy.data.images['Render Result'].save_render(path)
    d = bpy.data.images.load(path)
    d.colorspace_settings.name = 'Non-Color'
    px = np.array(d.pixels[:], dtype=np.float32).reshape(-1, 4)
    bpy.data.images.remove(d)
    return px

px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
try:
    px[:, :3] = np.maximum(denoise(img)[:, :3], 0)
    log('denoised')
except Exception as e:  # an un-denoised lightmap still works, just grainier
    log('denoise skipped:', e)

# Encode for 8-bit: sRGB curve over [0, scale], so darks keep precision.
# lightMapIntensity on the site = scale · π (three.js lightmaps are irradiance,
# Cycles' diffuse light pass is irradiance / π).
rgb = px[:, :3]
peak = rgb.max(axis=1)
scale = float(np.percentile(peak[peak > 0], 99.9)) or 1.0
v = np.clip(rgb / scale, 0, 1)
v = np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(v, 1 / 2.4) - 0.055)
out = bpy.data.images.new('lightmap_png', SIZE, SIZE)
out.colorspace_settings.name = 'Non-Color'
out.pixels.foreach_set(np.concatenate([v, np.ones((len(v), 1), np.float32)], axis=1).ravel())
out.filepath_raw = os.path.join(OUT, 'lightmap.png')
out.file_format = 'PNG'
out.save()
log(f'lightmap.png written, scale {scale:.4f}')

screens_glow(False)
for o in lit:
    o.hide_render = False
bpy.data.objects.remove(bake)
for m in list(bake_me.materials):
    bpy.data.materials.remove(m)
bpy.data.meshes.remove(bake_me)

# ---------------------------------------------------------------------- export
root = objs['studio']
root['lightmapIntensity'] = scale * math.pi  # → node extras → userData in three.js
bpy.ops.object.select_all(action='DESELECT')
for o in scene.objects:
    o.select_set(o.type in ('MESH', 'EMPTY'))
bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT, 'studio-lit.glb'), export_format='GLB', use_selection=True,
    export_extras=True, export_apply=True, export_texcoords=True, export_normals=True,
    export_lights=False, export_cameras=False, export_animations=False, export_yup=True,
    export_image_format='JPEG', export_image_quality=85)  # desk_0's photo screens
log('studio-lit.glb written')

# ---------------------------------------------------------------------- stills
# Cycles renders of the site's camera poses (scene.js `poses`), FOV 42°.
def show_screens():
    """Put the site's screen content (capture_screens.py) on the screens."""
    for o in scene.objects:
        path = os.path.join(OUT, 'screens', o.name + '.png')
        if o.type != 'MESH' or not os.path.exists(path):
            continue
        m = bpy.data.materials.new(o.name)
        nt = m.node_tree
        nt.nodes.clear()
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(path)
        flip = nt.nodes.new('ShaderNodeMapping')  # canvas rows run top-down
        flip.inputs['Location'].default_value[1] = 1
        flip.inputs['Scale'].default_value[1] = -1
        nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['UV'], flip.inputs['Vector'])
        nt.links.new(flip.outputs['Vector'], tex.inputs['Vector'])
        em = nt.nodes.new('ShaderNodeEmission')
        nt.links.new(tex.outputs['Color'], em.inputs['Color'])
        nt.links.new(em.outputs['Emission'], nt.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
        o.data.materials[0] = m

if STILLS:
    screens_glow(True)
    show_screens()
    # The lights scene.js keeps realtime (left out of the bake).
    for x in (-3.3, 3.3):
        light('wall_spot', 'SPOT', P(x, 4.05, -2.4), 600, (0.87, 0.91, 1.0), aim=P(x, 2.0, -6),
              spot_size=1.7, spot_blend=0.75, shadow_soft_size=0.15)
    light('fill', 'POINT', P(0, 3.6, 4.5), 76, (1.0, 0.78, 0.56), shadow_soft_size=0.4)
    cyc.samples = 128
    scene.view_settings.exposure = 0.8
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_depth = '8'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.sensor_fit = 'VERTICAL'
    cam.data.angle = math.radians(42)
    for name, p, t in [
        ('hero', P(-0.6, 1.75, 8.6), P(1.9, 1.45, -3)),
        ('wall', P(2.6, 2.25, 6.2), P(2.6, 2.1, -6)),
        ('team', P(-0.6, 3.1, 8.2), P(0.2, 0.8, 1.0)),
    ]:
        cam.location = p
        cam.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = os.path.join(OUT, f'render-{name}.png')
        bpy.ops.render.render(write_still=True)
        log('rendered', name)
    screens_glow(False)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'studio.blend'))
log('done')
