# blender -b --factory-startup -P props.py -- <build dir>
#
# Role props for three workstations, modelled in Blender and written to
# <build>/props.glb, which tools/studio-model/blender/studio.py imports onto the
# desks (it is not shipped on its own; studio.glb is the only model the site loads).
#   prop_nas, prop_wifi_kit Sumant — reliability & security: a 2-bay NAS and a Wi-Fi security-testing kit
#   prop_gpu               Charith — AI/ML: a graphics card on a display stand
#   prop_robot             Vignesh — agentic AI & chatbots: a little desk robot
# Blender Z-up, metres; each prop's front faces -Y (the chair side of a desk), its
# root sits on z = 0 at its footprint's centre.
import bpy, math, os, sys

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
D = math.radians


# ----------------------------------------------------------------- materials
def mat(name, color, rough=0.5, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Base Color'].default_value = (0, 0, 0, 1)  # pure emitter: no lightmap
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    return m

M = dict(
    nas=mat('prop_nas_body', (0.025, 0.026, 0.03), 0.55),
    bay=mat('prop_nas_bay', (0.05, 0.052, 0.058), 0.4, 0.2),
    white=mat('prop_white', (0.82, 0.82, 0.8), 0.35),
    grey=mat('prop_grey', (0.18, 0.19, 0.2), 0.45, 0.3),
    shroud=mat('prop_gpu_shroud', (0.06, 0.062, 0.068), 0.35, 0.55),
    alu=mat('prop_alu', (0.55, 0.56, 0.58), 0.3, 0.9),
    fan=mat('prop_fan', (0.015, 0.015, 0.017), 0.6),
    pcb=mat('prop_pcb', (0.02, 0.09, 0.04), 0.5),
    acrylic=mat('prop_acrylic', (0.6, 0.65, 0.7), 0.08),
    visor=mat('prop_visor', (0.004, 0.005, 0.006), 0.12, 0.4),
    led_g=mat('prop_led_green', (0, 0, 0), emit=(0.3, 1.0, 0.6), strength=4),
    led_b=mat('prop_led_blue', (0, 0, 0), emit=(0.35, 0.7, 1.0), strength=4),
    led_a=mat('prop_led_amber', (0, 0, 0), emit=(1.0, 0.6, 0.2), strength=4),
    rgb=mat('prop_gpu_rgb', (0, 0, 0), emit=(0.62, 0.45, 1.0), strength=3),
    eye=mat('prop_robot_eye', (0, 0, 0), emit=(0.45, 0.94, 1.0), strength=5),
    kit=mat('prop_kit_body', (0.012, 0.012, 0.014), 0.5),
    yellow=mat('prop_kit_yellow', (0.9, 0.62, 0.006), 0.4),
    rubber=mat('prop_rubber', (0.018, 0.018, 0.02), 0.65),
    brass=mat('prop_brass', (0.8, 0.55, 0.22), 0.3, 1.0),
)


# ---------------------------------------------------------------- primitives
def finish(o, name, m, parent, bevel=0.0, smooth=False):
    o.name = o.data.name = name
    o.data.materials.append(m)
    o.parent = parent
    if bevel:
        mod = o.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = 'ANGLE'
        mod.harden_normals = False
    if smooth or bevel:
        for p in o.data.polygons:
            p.use_smooth = True
        if bevel:
            o.data.set_sharp_from_angle(angle=D(35)) if hasattr(o.data, 'set_sharp_from_angle') else None
    return o

def box(name, size, loc, m, parent, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, name, m, parent, bevel)

def cyl(name, r, h, loc, m, parent, rot=(0, 0, 0), verts=32, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=verts, location=loc, rotation=rot)
    return finish(bpy.context.object, name, m, parent, bevel)

def sphere(name, r, loc, m, parent, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=24, ring_count=12)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, name, m, parent, smooth=True)

def root(name):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    return e


# --------------------------------------------- Sumant: NAS and Wi-Fi testing kit
nas = root('prop_nas')
W, Dp, H = 0.105, 0.17, 0.17
box('nas_body', (W, Dp, H), (0, 0, H / 2 + 0.006), M['nas'], nas, bevel=0.008)
for i, x in enumerate((-0.024, 0.024)):  # two drive bays, door slots and latches
    box(f'nas_bay_{i}', (0.042, 0.006, 0.13), (x, -Dp / 2 - 0.001, 0.088), M['bay'], nas, bevel=0.002)
    for k in range(9):
        box(f'nas_vent_{i}_{k}', (0.03, 0.002, 0.003), (x, -Dp / 2 - 0.0045, 0.04 + k * 0.011), M['fan'], nas)
for k, m in enumerate((M['led_b'], M['led_g'], M['led_g'], M['led_a'])):  # status LEDs down the top edge
    cyl(f'nas_led_{k}', 0.0022, 0.003, (-0.03 + k * 0.02, -Dp / 2 - 0.002, 0.163), m, nas, rot=(D(90), 0, 0), verts=12)
cyl('nas_power', 0.006, 0.004, (0.034, -Dp / 2 - 0.002, 0.163), M['grey'], nas, rot=(D(90), 0, 0), verts=24)
for i, x in enumerate((-0.04, 0.04)):  # rubber feet
    for j, y in enumerate((-0.06, 0.06)):
        cyl(f'nas_foot_{i}{j}', 0.008, 0.006, (x, y, 0.003), M['fan'], nas, verts=16)

# Wi-Fi security-testing kit (Sumant): a matte black multi-radio unit with four
# rubber antennas on gold SMA connectors, yellow radio-wave and checker graphics
# on its lid, and a two-antenna radio dongle cabled in front of it. An original
# design with a generic signal emblem (no maker's logo).
def flat(name, verts, faces, m, parent, thick=0.0008):
    """A thin raised graphic: a flat outline (x, y on the lid), solidified upward."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x, y, 0) for x, y in verts], [], faces)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    sol = o.modifiers.new('solidify', 'SOLIDIFY')
    sol.thickness, sol.offset = thick, 1
    return finish(o, name, m, parent)

def arc(name, cx, cy, r0, r1, a0, a1, z, m, parent, seg=40):
    pts = [(a0 + (a1 - a0) * i / seg) for i in range(seg + 1)]
    verts = [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in pts for r in (r0, r1)]
    o = flat(name, verts, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(seg)], m, parent)
    o.location.z = z
    return o

def antenna(name, base, tilt_y, tilt_x, h, parent):
    """Gold SMA collar, black hinge knuckle, then the tapered rubber whip."""
    x, y, z = base
    cyl(f'{name}_sma', 0.0065, 0.008, (x, y, z + 0.004), M['brass'], parent, verts=20)
    sphere(f'{name}_knuckle', 0.0085, (x, y, z + 0.016), M['rubber'], parent)
    whip = root(f'{name}_whip')
    whip.parent = parent
    whip.location = (x, y, z + 0.016)
    whip.rotation_euler = (tilt_x, tilt_y, 0)
    cyl(f'{name}_sleeve', 0.0078, 0.05, (0, 0, 0.03), M['rubber'], whip, verts=24, bevel=0.002)
    bpy.ops.mesh.primitive_cone_add(radius1=0.0068, radius2=0.0052, depth=h - 0.05, vertices=24, location=(0, 0, 0.05 + (h - 0.05) / 2))
    finish(bpy.context.object, f'{name}_rod', M['rubber'], whip, smooth=True)
    sphere(f'{name}_tip', 0.0052, (0, 0, h), M['rubber'], whip)

kit = root('prop_wifi_kit')
BW, BD, BH = 0.15, 0.115, 0.026  # main unit; front (-Y) toward the chair
box('kit_body', (BW, BD, BH), (0, 0.02, BH / 2 + 0.003), M['kit'], kit, bevel=0.004)
top = BH + 0.003
for i, x in enumerate((-0.055, 0.055)):  # rubber feet
    for j, y in enumerate((-0.025, 0.065)):
        cyl(f'kit_foot_{i}{j}', 0.006, 0.003, (x, y, 0.0015), M['rubber'], kit, verts=12)
# Lid graphics: concentric radio waves fanning back from an emblem near the front.
ex, ey = 0.0, -0.005
for k, (r0, r1) in enumerate(((0.026, 0.031), (0.037, 0.042), (0.048, 0.053), (0.059, 0.064))):
    arc(f'kit_wave_{k}', ex, ey, r0, r1, D(20), D(160), top, M['yellow'], kit)
arc('kit_emblem_ring', ex, ey, 0.014, 0.019, 0, D(360), top, M['yellow'], kit, seg=48)
arc('kit_emblem_dot', ex, ey, 0.0, 0.0045, 0, D(360), top, M['yellow'], kit, seg=24)
for k in range(2):  # a signal glyph inside the ring
    arc(f'kit_emblem_sig_{k}', ex, ey + 0.002, 0.007 + k * 0.0045, 0.009 + k * 0.0045, D(40), D(140), top, M['yellow'], kit, seg=16)
# A stepped checker band across the front of the lid, and a corner stripe.
for k in range(14):
    x0, y0 = -0.07 + k * 0.01, -0.03 if k % 2 else -0.025
    flat(f'kit_check_{k}', [(x0, y0), (x0 + 0.008, y0), (x0 + 0.008, y0 - 0.005), (x0, y0 - 0.005)], [(0, 1, 2, 3)], M['yellow'], kit).location.z = top
flat('kit_stripe', [(-0.074, 0.074), (-0.052, 0.074), (-0.074, 0.052)], [(0, 1, 2)], M['yellow'], kit).location.z = top
# Front: status LEDs, a power button and a USB port; a vent row on the sides.
for k, m in enumerate((M['led_g'], M['led_g'], M['led_a'])):
    box(f'kit_led_{k}', (0.004, 0.002, 0.0025), (0.04 + k * 0.009, -BD / 2 + 0.019, 0.016), m, kit)
cyl('kit_button', 0.0035, 0.003, (-0.05, -BD / 2 + 0.019, 0.016), M['grey'], kit, rot=(D(90), 0, 0), verts=16)
box('kit_usb', (0.012, 0.003, 0.005), (-0.025, -BD / 2 + 0.019, 0.015), M['fan'], kit)
for s in (-1, 1):
    for k in range(8):
        box(f'kit_vent_{s}_{k}', (0.002, 0.004, 0.012), (s * (BW / 2 + 0.0005), -0.01 + k * 0.009, 0.016), M['fan'], kit)
# Four antennas off the corners, splayed slightly outward.
for k, (x, y) in enumerate(((-1, 0.06), (1, 0.06), (-1, -0.02), (1, -0.02))):
    bx = x * (BW / 2 + 0.006)
    box(f'kit_mount_{k}', (0.012, 0.016, 0.014), (bx, y, 0.012), M['kit'], kit, bevel=0.002)
    antenna(f'kit_ant_{k}', (bx + x * 0.004, y, 0.012), x * D(7), D(-4 if y > 0 else 3), 0.19, kit)

# The radio dongle, cabled in front of the unit, its two antennas off the sides.
dg = root('kit_dongle')
dg.parent = kit
dg.location = (0, -0.085, 0)
box('dongle_body', (0.058, 0.042, 0.018), (0, 0, 0.012), M['kit'], dg, bevel=0.003)
arc('dongle_ring', 0, 0.002, 0.009, 0.0125, 0, D(360), 0.021, M['yellow'], dg, seg=40)
arc('dongle_dot', 0, 0.002, 0.0, 0.004, 0, D(360), 0.021, M['yellow'], dg, seg=20)
box('dongle_cable', (0.008, 0.03, 0.006), (0, 0.035, 0.007), M['rubber'], dg, bevel=0.002)
for s in (-1, 1):
    cyl(f'dongle_sma_{s}', 0.006, 0.014, (s * 0.036, 0, 0.012), M['brass'], dg, rot=(0, D(90), 0), verts=20)
    antenna(f'dongle_ant_{s}', (s * 0.048, 0, -0.004), s * D(12), D(-2), 0.17, dg)


# ------------------------------------------------------- Charith: graphics card
gpu = root('prop_gpu')
stand_h = 0.012
box('gpu_stand', (0.32, 0.075, stand_h), (0, 0, stand_h / 2), M['acrylic'], gpu, bevel=0.003)
L, T, Hc = 0.29, 0.046, 0.118  # card length (x), thickness (y), height (z), standing on its edge
z0 = stand_h + Hc / 2 + 0.004
box('gpu_shroud', (L, T * 0.62, Hc), (0, -T * 0.12, z0), M['shroud'], gpu, bevel=0.006)
box('gpu_backplate', (L - 0.006, 0.003, Hc - 0.006), (0, T * 0.22, z0), M['alu'], gpu, bevel=0.0015)
box('gpu_pcb', (L - 0.01, 0.0018, Hc - 0.012), (0, T * 0.19, z0), M['pcb'], gpu)
box('gpu_bracket', (0.003, T + 0.006, Hc + 0.012), (-L / 2 - 0.003, 0, z0 + 0.004), M['alu'], gpu, bevel=0.001)
box('gpu_rgb', (L * 0.7, 0.004, 0.006), (0.01, -T * 0.43 - 0.001, z0 + Hc / 2 - 0.012), M['rgb'], gpu)
for f, x in enumerate((-0.068, 0.068)):  # two fans: ring, hub, seven blades
    fy = -T * 0.43 - 0.001
    bpy.ops.mesh.primitive_torus_add(major_radius=0.047, minor_radius=0.004, location=(x, fy, z0),
                                     rotation=(D(90), 0, 0), major_segments=48, minor_segments=8)
    finish(bpy.context.object, f'gpu_fan_ring_{f}', M['grey'], gpu, smooth=True)
    cyl(f'gpu_fan_hub_{f}', 0.016, 0.006, (x, fy - 0.001, z0), M['shroud'], gpu, rot=(D(90), 0, 0), verts=32)
    for b in range(7):
        a = b / 7 * math.tau
        r = 0.03
        box(f'gpu_fan_blade_{f}_{b}', (0.03, 0.0018, 0.014), (x + math.cos(a) * r, fy + 0.002, z0 + math.sin(a) * r),
            M['fan'], gpu, rot=(D(18), -a, 0))
for k in range(3):  # power connector on the top edge
    box(f'gpu_pin_{k}', (0.008, 0.012, 0.006), (0.09 + k * 0.009, 0.004, z0 + Hc / 2 + 0.003), M['fan'], gpu)


# ------------------------------------------------------------ Vignesh: robot
bot = root('prop_robot')
cyl('robot_base', 0.032, 0.012, (0, 0, 0.006), M['grey'], bot, verts=48, bevel=0.003)
box('robot_body', (0.062, 0.05, 0.058), (0, 0, 0.044), M['white'], bot, bevel=0.016)
cyl('robot_chest', 0.008, 0.003, (0, -0.0255, 0.046), M['eye'], bot, rot=(D(90), 0, 0), verts=24)
box('robot_neck', (0.018, 0.018, 0.01), (0, 0, 0.078), M['grey'], bot, bevel=0.003)
box('robot_head', (0.09, 0.066, 0.062), (0, 0, 0.112), M['white'], bot, bevel=0.02)
box('robot_visor', (0.072, 0.004, 0.04), (0, -0.033, 0.113), M['visor'], bot, bevel=0.009)
for i, x in enumerate((-0.016, 0.016)):  # eyes on the visor
    cyl(f'robot_eye_{i}', 0.0065, 0.003, (x, -0.0355, 0.116), M['eye'], bot, rot=(D(90), 0, 0), verts=24)
box('robot_smile', (0.016, 0.002, 0.0028), (0, -0.0355, 0.102), M['eye'], bot)
for i, x in enumerate((-0.047, 0.047)):  # ear pods
    cyl(f'robot_ear_{i}', 0.011, 0.008, (x, 0, 0.113), M['grey'], bot, rot=(0, D(90), 0), verts=24)
cyl('robot_antenna', 0.0018, 0.03, (0.012, 0.004, 0.157), M['grey'], bot, verts=12)
sphere('robot_antenna_tip', 0.0055, (0.012, 0.004, 0.173), M['eye'], bot)
for i, s in enumerate((-1, 1)):  # arms, waving one
    rot = (0, D(s * 25 if s < 0 else -150), 0)
    cyl(f'robot_arm_{i}', 0.0075, 0.04, (s * 0.04, 0, 0.05 if s < 0 else 0.07), M['white'], bot, rot=rot, verts=16, bevel=0.003)


# ------------------------------------------------------------------ export
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'props.glb'), export_format='GLB', use_selection=True,
                          export_apply=True, export_lights=False, export_cameras=False, export_yup=True)

# Preview render (not shipped): the four props side by side.
for name, x in (('prop_nas', -0.5), ('prop_wifi_kit', -0.22), ('prop_gpu', 0.12), ('prop_robot', 0.42)):
    bpy.data.objects[name].location.x = x
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
cam.location = (0, -1.55, 0.5)
cam.rotation_euler = (D(72), 0, 0)
scene.camera = cam
for loc, energy in (((-0.6, -0.8, 1.0), 60), ((0.8, -0.4, 0.8), 30)):
    l = bpy.data.objects.new('light', bpy.data.lights.new('light', 'AREA'))
    l.data.energy = energy
    l.data.size = 0.6
    l.location = loc
    l.rotation_euler = (D(50), 0, D(-30 if loc[0] < 0 else 40))
    scene.collection.objects.link(l)
bpy.ops.mesh.primitive_plane_add(size=4, location=(0, 0, 0))
bpy.context.object.data.materials.append(mat('floor', (0.12, 0.1, 0.08), 0.6))
w = bpy.data.worlds.new('w')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.03, 0.035, 0.04, 1)
scene.world = w
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x, scene.render.resolution_y = 1400, 600
scene.render.filepath = os.path.join(OUT, 'props.png')
bpy.ops.render.render(write_still=True)
print('props done')
