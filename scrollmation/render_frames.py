"""Render the scrollmation's frames: a camera fly-through of the MANAVEX studio.

    "D:/Blender Foundation/Blender 5.2/blender.exe" -b tools/studio-model/build/studio.blend \
        -P scrollmation/render_frames.py -- [--frames 100] [--size 1280x720] [--only N]

Writes scrollmation/frames/frame_0001.webp … in EEVEE. Nothing is saved back
to the .blend. --only N renders just frame N (for checking the look).
"""
import math
import os
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
arg = lambda name, default: argv[argv.index(name) + 1] if name in argv else default
FRAMES = int(arg('--frames', 100))
W, H = map(int, arg('--size', '1280x720').split('x'))
ONLY = int(arg('--only', 0))

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
OUT = os.path.join(HERE, 'frames')


def P(x, y, z):
    """three.js (Y-up) coordinates, as used by studioModel.js → Blender (Z-up)."""
    return Vector((x, -z, y))


# Camera keys: (position, look-at), in the site's coordinates (scene.js poses).
KEYS = [
    (P(-1.6, 1.75, 8.3), P(0.6, 1.7, -3)),    # entrance, the whole room
    (P(0, 2.35, 4.1), P(0, 2.15, -6)),        # the project wall
    (P(-3.6, 2.3, -2.4), P(-3.0, 2.25, -6)),  # close along the monitors…
    (P(3.0, 2.3, -2.4), P(3.6, 2.25, -6)),    # …left to right
    (P(4.0, 2.4, 5.0), P(-0.8, 1.1, 0.8)),    # swing round to the desks
    (P(-0.6, 3.1, 8.2), P(0.2, 0.8, 1.0)),    # the team, from above
]


def catmull_rom(points, u):
    """Smooth curve through all points, u in [0, len - 1]."""
    i = min(int(u), len(points) - 2)
    t = u - i
    p0, p1, p2, p3 = (points[max(0, min(len(points) - 1, j))] for j in (i - 1, i, i + 1, i + 2))
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)


scene = bpy.context.scene

# The wall's new order (studio/content.py): CropDesk, ATEON Labs, Dot, NEST,
# HOUSEMAX, Aqua Nest. The .blend still has the old screens (…NEST, SEED,
# HOUSEMAX, Dot…), so remap them; ATEON and Dot use the site's live-tour stills.
build = os.path.join(REPO, 'tools', 'studio-model', 'build', 'screens')
img = os.path.join(REPO, 'studio', 'static', 'studio', 'img')
SCREENS = {
    1: os.path.join(img, 'ateon-labs', 'screen.jpg'),
    2: os.path.join(img, 'the-dot-project', 'screen.jpg'),
    3: os.path.join(build, 'proj_screen_1.png'),
    4: os.path.join(build, 'proj_screen_3.png'),
}
for k, path in SCREENS.items():
    mat = bpy.data.objects[f'proj_screen_{k}'].data.materials[0]
    node = next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE')
    node.image = bpy.data.images.load(path)

scene.render.engine = 'BLENDER_EEVEE'
scene.eevee.taa_render_samples = 32
# 18 shadowed lights overflow EEVEE's 2048 shadow tiles; the soft ceiling
# panels and ambient fill barely cast visible shadows, so they go without.
for o in scene.objects:
    if o.type == 'LIGHT' and o.name.startswith(('panel', 'ambient')):
        o.data.use_shadow = False
scene.view_settings.exposure += 0.7  # EEVEE has no bounce light; Cycles stills used 0.8
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 80

cam = scene.camera
cam.data.sensor_fit = 'VERTICAL'
cam.data.angle = math.radians(42)

os.makedirs(OUT, exist_ok=True)
positions = [p for p, _ in KEYS]
targets = [t for _, t in KEYS]
for f in range(FRAMES):
    if ONLY and f + 1 != ONLY:
        continue
    s = f / (FRAMES - 1)
    s = s * s * (3 - 2 * s)  # ease in and out of the whole move
    u = s * (len(KEYS) - 1)
    pos, target = catmull_rom(positions, u), catmull_rom(targets, u)
    cam.location = pos
    cam.rotation_euler = (target - pos).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = os.path.join(OUT, f'frame_{f + 1:04d}.webp')
    bpy.ops.render.render(write_still=True)
    print(f'frame {f + 1}/{FRAMES}', flush=True)
