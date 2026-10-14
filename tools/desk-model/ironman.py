# blender -b --factory-startup -P ironman.py -- <build dir>
#
# Iron Man Mark 85 action figure in its battle pose (wide crouch, nano blades in
# both hands, four back thrusters), from a product photo of the toy. Built from
# primitives with bmesh, one mesh per material. desk.py imports build_ironman()
# for the figurine on Jaswant's desk; run on its own it writes <build>/ironman.glb
# and a preview <build>/ironman.png.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

BODY = 1.75  # modelled at human scale in Blender units (Z up, facing -Y; its right hand at -X)

MATS = dict(  # colour, roughness, metallic, emission
    red=((0.42, 0.015, 0.015), 0.28, 0.85, 0),
    gold=((0.72, 0.5, 0.28), 0.32, 1.0, 0),
    dark=((0.03, 0.03, 0.035), 0.4, 0.7, 0),
    glow=((0.55, 0.85, 1.0), 0.3, 0.0, 3.0),
    blade=((0.3, 0.5, 0.8), 0.12, 0.6, 0.5),
)

def mat(name, color, rough, metal, emit):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*color, 1)
        b.inputs['Emission Strength'].default_value = emit
    return m

def basis(a, b, side=Vector((1, 0, 0))):
    """Rotation whose Z runs a→b and whose X leans toward `side`."""
    z = (b - a).normalized()
    x = side - z * side.dot(z)
    if x.length < 1e-4:
        x = Vector((0, 1, 0)) - z * z.y
    x.normalize()
    return Matrix((x, z.cross(x), z)).transposed()

V = lambda *c: Vector(c)
I3 = Matrix.Identity(3)
FWD = V(0, 1, 0)  # blades and wings lie flat to the viewer: their thin axis is world Y

def build_ironman(name, loc=(0, 0, 0), rot_z=0.0, height=BODY, parent=None):
    bms = {k: bmesh.new() for k in MATS}

    def put(k, verts, R=I3, at=V(0, 0, 0), smooth=True):
        bmesh.ops.transform(bms[k], matrix=Matrix.Translation(at) @ R.to_4x4(), verts=verts)
        for f in {f for v in verts for f in v.link_faces}:
            f.smooth = smooth

    def ell(k, at, radii, R=I3, segs=18):
        v = bmesh.ops.create_uvsphere(bms[k], u_segments=segs, v_segments=segs * 2 // 3, radius=1)['verts']
        bmesh.ops.scale(bms[k], vec=radii, verts=v)
        put(k, v, R, V(*at))

    def seg(k, a, b, r, depth=0.9, over=1.1, side=V(1, 0, 0)):
        """Armoured limb: an ellipsoid spanning a→b."""
        ell(k, (a + b) / 2, (r, r * depth, (b - a).length / 2 * over), basis(a, b, side))

    def cone(k, a, b, r1, r2, segs=16, side=V(1, 0, 0)):
        v = bmesh.ops.create_cone(bms[k], cap_ends=True, cap_tris=False, segments=segs,
                                  radius1=r1, radius2=r2, depth=(b - a).length)['verts']
        put(k, v, basis(a, b, side), (a + b) / 2, smooth=segs > 4)

    def box(k, at, size, R=I3, bevel=0.0):
        v = bmesh.ops.create_cube(bms[k], size=1)['verts']
        bmesh.ops.scale(bms[k], vec=size, verts=v)
        put(k, v, R, V(*at), smooth=False)
        if bevel:
            edges = list({e for x in v for e in x.link_edges})
            bmesh.ops.bevel(bms[k], geom=edges + v, offset=bevel, segments=2, profile=0.5, affect='EDGES')

    def blade(a, b, width, bow):
        """Nano blade: a thin leaf from a to b, bowed sideways by `bow` (+ toward local Y)."""
        L = (b - a).length
        bm = bms['blade']
        v = bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=24, radius=1)['verts']
        for x in v:
            t = x.co.z  # -1..1 along the blade
            x.co = V(x.co.x * 0.012, x.co.y * width + bow * math.cos(t * math.pi / 2), (t + 1) * L / 2)
        put('blade', v, basis(a, b, FWD), a)

    # ------------------------------------------------------------- skeleton
    P = dict(
        pelvis=V(0, 0, 0.9), waist=V(0, 0, 0.99), abs=V(0, -0.01, 1.08), chest=V(0, 0, 1.28),
        neck=V(0, 0, 1.47), head=V(0, -0.01, 1.62),
        hip_r=V(-0.1, 0, 0.84), knee_r=V(-0.36, -0.12, 0.48), ank_r=V(-0.38, -0.02, 0.105),
        hip_l=V(0.1, 0, 0.84), knee_l=V(0.27, -0.15, 0.58), ank_l=V(0.44, 0.08, 0.105),
        sh_r=V(-0.24, 0, 1.4), el_r=V(-0.42, 0.04, 1.2), wr_r=V(-0.5, -0.14, 1.02),
        sh_l=V(0.24, 0, 1.4), el_l=V(0.45, 0.06, 1.18), wr_l=V(0.41, -0.12, 0.96),
    )
    TOE = dict(r=V(-0.12, -0.18, -0.07), l=V(0.03, -0.21, -0.07))

    # ------------------------------------------------------------------ legs
    for s in 'rl':
        hip, knee, ank = P[f'hip_{s}'], P[f'knee_{s}'], P[f'ank_{s}']
        inward = V(-0.022 if s == 'l' else 0.022, 0.025, 0)  # red shows on the inner/back thigh
        seg('gold', hip, knee, 0.095)
        seg('red', hip + inward, knee + inward, 0.088)
        ell('gold', knee + V(0, -0.045, 0.01), (0.065, 0.045, 0.075))  # knee cap
        seg('red', knee, ank, 0.078, over=1.05)
        toe = ank + TOE[s]
        ell('red', ank + V(0, 0.01, -0.02), (0.062, 0.07, 0.07))  # heel
        seg('red', ank + V(0, 0.02, -0.04), toe, 0.068, depth=0.6, side=V(0, 0, 1))
        box('dark', (ank + toe) / 2 + V(0, 0, -0.065), ((toe - ank).length + 0.06, 0.09, 0.02),
            basis(V(0, 0, 0), V(0, 0, 1), toe - ank), bevel=0.006)  # sole

    # ----------------------------------------------------------------- torso
    ell('red', P['pelvis'], (0.17, 0.12, 0.11))
    ell('dark', P['waist'], (0.145, 0.105, 0.12))
    ell('red', P['abs'], (0.16, 0.115, 0.14))
    box('dark', P['abs'] + V(0, -0.1, 0), (0.035, 0.03, 0.16), bevel=0.008)
    for x in (-1, 1):
        ell('gold', P['abs'] + V(x * 0.11, -0.065, 0), (0.022, 0.02, 0.075), Matrix.Rotation(x * 0.35, 3, 'Y'))
    ell('red', P['chest'], (0.22, 0.14, 0.17))
    for x in (-1, 1):
        ell('red', P['chest'] + V(x * 0.085, -0.06, 0.04), (0.1, 0.07, 0.085))
        seg('red', P['neck'] + V(0, 0.01, -0.03), P[f'sh_{"lr"[x < 0]}'], 0.06)  # trapezius
    reactor = P['chest'] + V(0, -0.13, 0.02)
    down = V(-1, 0, 0)  # create_cone's first corner lands on local Y (= z × side): point it down
    cone('dark', reactor + V(0, 0.012, 0), reactor + V(0, -0.003, 0), 0.06, 0.06, segs=3, side=down)
    cone('glow', reactor, reactor + V(0, -0.012, 0), 0.042, 0.042, segs=3, side=down)
    cone('dark', P['neck'] + V(0, 0, -0.05), P['neck'] + V(0, 0, 0.07), 0.062, 0.055)
    box('dark', P['chest'] + V(0, 0.14, 0.06), (0.22, 0.08, 0.24), bevel=0.02)  # thruster pack

    # ------------------------------------------------------------------ head
    ell('red', P['head'], (0.095, 0.11, 0.12), segs=24)
    ell('gold', P['head'] + V(0, -0.03, -0.015), (0.083, 0.088, 0.1), segs=24)  # faceplate
    for x in (-1, 1):
        box('glow', P['head'] + V(x * 0.032, -0.12, 0.014), (0.036, 0.016, 0.012),
            Matrix.Rotation(x * 0.18, 3, 'Y'))
    ell('gold', P['head'] + V(0, -0.075, -0.075), (0.04, 0.03, 0.025))  # chin

    # ------------------------------------------------------------------ arms
    for s in 'rl':
        sh, el, wr = P[f'sh_{s}'], P[f'el_{s}'], P[f'wr_{s}']
        out = V(-0.04 if s == 'r' else 0.04, 0, 0.02)
        ell('gold', sh + out, (0.1, 0.1, 0.09))  # shoulder pad
        seg('gold', sh, el, 0.068)
        ell('dark', el, (0.05, 0.05, 0.05))
        seg('red', el, wr, 0.062, over=1.0)
        cone('gold', el + (wr - el) * 0.78, wr + (wr - el).normalized() * 0.02, 0.058, 0.052)  # cuff
        ell('red', wr + (wr - el).normalized() * 0.055, (0.05, 0.055, 0.06))  # fist

    # ---------------------------------------------------------------- blades
    hr = P['wr_r'] + (P['wr_r'] - P['el_r']).normalized() * 0.055 + V(0, -0.05, 0)
    blade(hr + V(0.1, 0, 0.26), hr + V(-0.42, -0.05, -0.42), 0.055, -0.1)
    blade(hr + V(0.02, 0, 0.04), hr + V(-0.3, -0.04, -0.3), 0.04, 0.06)
    hl = P['wr_l'] + (P['wr_l'] - P['el_l']).normalized() * 0.055 + V(0, -0.05, 0)
    blade(hl + V(-0.04, 0, 0.1), hl + V(-0.14, -0.02, -0.7), 0.05, -0.08)
    blade(hl + V(0.04, 0, 0.06), hl + V(0.1, -0.02, -0.64), 0.045, 0.08)

    # ----------------------------------------------------------------- wings
    for x in (-1, 1):
        for root, tip, L in ((V(x * 0.08, 0.17, 1.4), V(x * 0.36, 0.24, 1.98), 0.6),
                             (V(x * 0.11, 0.17, 1.3), V(x * 0.58, 0.26, 1.56), 0.5)):
            R = basis(root, tip, FWD)
            z = (tip - root).normalized()
            mid = root + z * L / 2
            box('red', mid, (0.05, 0.1, L), R, bevel=0.012)
            box('gold', mid + R @ V(-0.026, 0, 0.03), (0.004, 0.04, L * 0.8), R)  # gold spine
            for i in range(3):  # vents
                box('dark', root + z * (0.16 + i * 0.12) + R @ V(-0.027, x * 0.02, 0), (0.004, 0.03, 0.06), R)
            box('gold', root + z * (L + 0.02), (0.045, 0.08, 0.05), R, bevel=0.01)  # tip

    # ------------------------------------------------------- objects, one per material
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    root.location, root.rotation_euler.z, root.parent = loc, rot_z, parent
    k_scale = height / BODY
    for k, bm in bms.items():
        bmesh.ops.scale(bm, vec=(k_scale,) * 3, verts=bm.verts)
        me = bpy.data.meshes.new(f'{name}_{k}')
        bm.to_mesh(me)
        bm.free()
        me.materials.append(mat(f'ironman_{k}', *MATS[k]))
        o = bpy.data.objects.new(f'{name}_{k}', me)
        bpy.context.scene.collection.objects.link(o)
        o.parent = root
    return root


if __name__ == '__main__':
    OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    build_ironman('ironman', height=0.16)  # the toy's size, in metres
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'ironman.glb'), export_format='GLB',
                              export_apply=True, export_lights=False, export_cameras=False)

    # preview render (not in the GLB)
    world = bpy.data.worlds.new('world')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.35, 0.35, 0.37, 1)
    scene.world = world
    for loc, energy in (((0.3, -0.4, 0.5), 60), ((-0.4, -0.2, 0.3), 25), ((0, 0.4, 0.4), 30)):
        l = bpy.data.objects.new('light', bpy.data.lights.new('light', 'POINT'))
        l.data.energy = energy
        l.location = loc
        scene.collection.objects.link(l)
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    cam.data.lens = 70
    scene.collection.objects.link(cam)
    cam.location = (0.2, -0.5, 0.14)
    cam.rotation_euler = (Vector((0, 0, 0.088)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = scene.render.resolution_y = 900
    scene.view_settings.view_transform = 'AgX'
    scene.render.filepath = os.path.join(OUT, 'ironman.png')
    bpy.ops.render.render(write_still=True)
    print('[ironman] wrote', os.path.join(OUT, 'ironman.glb'))
