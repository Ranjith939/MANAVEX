// A 1:40 model battle tank — Ranjith's desk. Built only from three.js primitives
// from a photo of a die-cast model: a long rounded cast turret with a plain gun,
// a commander's cupola, a slatted stowage basket on the turret rear, six road
// wheels a side with return rollers, a front idler and a toothed rear sprocket,
// link tracks with guide horns, fenders with stowage boxes, a grilled engine deck.
// Modelled at full size in metres (gun toward +x, Y up, the tank's right at +z)
// and scaled down; tracks on y = 0. Same-material parts are merged into one mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SCALE = 1 / 40;
const TRACK = { w: 0.71, gauge: 2.92 }; // track width; centre-to-centre of the tracks
const WHEEL = { r: 0.4, xs: [-2.05, -1.2, -0.35, 0.5, 1.35, 2.2] };
const IDLER = { x: 3.05, y: 0.78, r: 0.34 };
const SPROCKET = { x: -3.05, y: 0.88, r: 0.42 };
const ROLLERS = { xs: [-1.65, -0.55, 0.55, 1.65], y: 1.18, r: 0.12 };

export function buildTank() {
  const std = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: 0.45, metalness: 0.55, ...o });
  const M = {
    hull: std('tank_hull', 0x6b6e72),
    turret: std('tank_turret', 0x45484d, { roughness: 0.3, metalness: 0.7 }),
    track: std('tank_track', 0x34363a, { roughness: 0.55, metalness: 0.6 }),
    wheel: std('tank_wheel', 0x5d6064),
    dark: std('tank_dark', 0x1b1c1f, { roughness: 0.6, metalness: 0.3 }),
  };
  const parts = { hull: [], turret: [], track: [], wheel: [], dark: [] };
  const put = (key, geo, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale));
    parts[key].push(geo.applyMatrix4(m));
  };
  const box = (key, w, h, d, pos, rot) => put(key, new THREE.BoxGeometry(w, h, d), pos, rot);
  const cyl = (key, r, h, pos, rot, seg = 20, r2 = r) => put(key, new THREE.CylinderGeometry(r, r2, h, seg), pos, rot);
  const X = [0, 0, Math.PI / 2]; // cylinder axis along x
  const Z = [Math.PI / 2, 0, 0]; // cylinder axis along z

  for (const s of [-1, 1]) {
    const z = s * TRACK.gauge / 2;
    // Running gear: dual road wheels with hubs, the idler, the toothed sprocket, return rollers.
    for (const x of WHEEL.xs) {
      for (const dz of [-0.2, 0.2]) cyl('wheel', WHEEL.r, 0.2, [x, WHEEL.r + 0.08, z + dz], Z, 24);
      cyl('dark', 0.13, 0.78, [x, WHEEL.r + 0.08, z], Z, 12);
    }
    for (const dz of [-0.2, 0.2]) cyl('wheel', IDLER.r, 0.2, [IDLER.x, IDLER.y, z + dz], Z, 20);
    for (const dz of [-0.2, 0.2]) {
      cyl('wheel', SPROCKET.r - 0.05, 0.12, [SPROCKET.x, SPROCKET.y, z + dz], Z, 20);
      for (let t = 0; t < 11; t++) {
        const a = (t / 11) * Math.PI * 2;
        box('wheel', 0.12, 0.14, 0.12, [SPROCKET.x + Math.cos(a) * (SPROCKET.r - 0.02), SPROCKET.y + Math.sin(a) * (SPROCKET.r - 0.02), z + dz], [0, 0, a]);
      }
    }
    cyl('dark', 0.16, 0.8, [SPROCKET.x, SPROCKET.y, z], Z, 12);
    for (const x of ROLLERS.xs) cyl('wheel', ROLLERS.r, 0.3, [x, ROLLERS.y, z], Z, 14);

    // Track: links spaced along a loop round the wheels, each with a guide horn.
    const pts = [
      [WHEEL.xs[0] - 0.4, 0.04], [WHEEL.xs.at(-1) + 0.35, 0.04], [IDLER.x + 0.2, IDLER.y - 0.25], [IDLER.x + 0.15, IDLER.y + 0.3],
      [IDLER.x - 0.3, IDLER.y + IDLER.r + 0.05], [ROLLERS.xs.at(-1), ROLLERS.y + ROLLERS.r + 0.05], [0, ROLLERS.y + ROLLERS.r + 0.02],
      [ROLLERS.xs[0], ROLLERS.y + ROLLERS.r + 0.05], [SPROCKET.x + 0.25, SPROCKET.y + SPROCKET.r + 0.05],
      [SPROCKET.x - 0.3, SPROCKET.y + 0.15], [SPROCKET.x - 0.15, SPROCKET.y - 0.4],
    ].map(([x, y]) => new THREE.Vector3(x, y, z));
    const loop = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    const n = 96;
    for (let i = 0; i < n; i++) {
      const u = i / n, p = loop.getPointAt(u), tg = loop.getTangentAt(u);
      const ang = Math.atan2(tg.y, tg.x);
      box('track', 0.17, 0.07, TRACK.w, [p.x, p.y, p.z], [0, 0, ang]);
      // Guide horn on the inside of the link (toward the loop's centre).
      const nx = -Math.sin(ang), ny = Math.cos(ang);
      box('track', 0.07, 0.1, 0.07, [p.x + nx * 0.07, p.y + ny * 0.07, p.z], [0, 0, ang]);
      // End connectors, the row of "studs" along each track edge.
      for (const e of [-1, 1]) cyl('track', 0.04, 0.05, [p.x, p.y, p.z + e * (TRACK.w / 2 + 0.02)], Z, 8);
    }

    // Fender over the track, dropping at the front, and its stowage boxes.
    box('hull', 6.3, 0.05, 0.8, [0, 1.5, s * 1.48]);
    box('hull', 0.55, 0.05, 0.8, [3.38, 1.36, s * 1.48], [0, 0, -0.6]);
    box('hull', 0.45, 0.05, 0.8, [-3.33, 1.4, s * 1.48], [0, 0, 0.5]);
    [[0.15, 0.85], [1.05, 0.8], [-0.75, 0.75]].forEach(([x, l]) => box('hull', l, 0.32, 0.6, [x, 1.69, s * 1.5]));
  }

  // Hull: a side profile (sloped glacis, rear plate) extruded across the width.
  const prof = new THREE.Shape([[-3.25, 0.62], [2.5, 0.52], [3.3, 0.98], [2.85, 1.58], [-3.05, 1.64], [-3.32, 1.25]].map(([x, y]) => new THREE.Vector2(x, y)));
  put('hull', new THREE.ExtrudeGeometry(prof, { depth: 2.2, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 }), [0, 0, -1.1]);
  // Engine deck grilles and exhausts at the rear; headlight guards at the front.
  for (let i = 0; i < 9; i++) box('dark', 0.06, 0.04, 1.8, [-2.9 + i * 0.2, 1.67, 0]);
  for (const s of [-1, 1]) {
    box('hull', 0.3, 0.24, 0.32, [2.95, 1.62, s * 0.85]);
    box('dark', 0.04, 0.12, 0.2, [3.11, 1.62, s * 0.85]);
  }

  // Turret: a long cast dome (front heavier than the rear) on a turret ring.
  const tx = 0.25, ty = 1.66;
  cyl('turret', 1.25, 0.12, [tx, ty + 0.06, 0], undefined, 40);
  const dome = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const dp = dome.attributes.position;
  for (let i = 0; i < dp.count; i++) {
    const x = dp.getX(i);
    dp.setX(i, x * (x > 0 ? 1.9 : 1.6)); // longer toward the gun
  }
  dome.computeVertexNormals();
  put('turret', dome, [tx, ty + 0.1, 0], undefined, [1, 0.82, 1.28]);
  // Mantlet, gun with a thicker breech sleeve and a muzzle band.
  const gy = ty + 0.55;
  cyl('turret', 0.46, 0.6, [tx + 1.95, gy, 0], X, 28, 0.3); // tapered shroud, wide end at the turret (cylinder +y → -x)
  cyl('turret', 0.17, 0.75, [tx + 2.55, gy, 0], X, 16);
  cyl('turret', 0.1, 4.5, [tx + 5.1, gy, 0], X, 16);
  cyl('turret', 0.12, 0.2, [tx + 7.3, gy, 0], X, 16);
  // Commander's cupola with vision blocks and a hatch; the loader's hatch.
  cyl('turret', 0.48, 0.3, [tx - 0.2, ty + 1.0, 0.42], undefined, 28);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    box('dark', 0.12, 0.1, 0.06, [tx - 0.2 + Math.cos(a) * 0.48, ty + 1.02, 0.42 + Math.sin(a) * 0.48], [0, -a, 0]);
  }
  cyl('turret', 0.36, 0.1, [tx - 0.2, ty + 1.2, 0.42], undefined, 24);
  box('turret', 0.55, 0.22, 0.42, [tx + 0.15, ty + 1.32, 0.42]);
  cyl('turret', 0.34, 0.06, [tx - 0.1, ty + 0.86, -0.5], undefined, 20);
  // Stowage basket on the turret rear: rails, uprights and a floor, with kit inside.
  const bx0 = tx - 2.4, bx1 = tx - 1.35, by = ty + 0.35;
  for (const y of [by, by + 0.45]) {
    for (const z of [-1.05, 1.05]) box('dark', bx1 - bx0, 0.04, 0.04, [(bx0 + bx1) / 2, y, z]);
    box('dark', 0.04, 0.04, 2.1, [bx0, y, 0]);
  }
  for (let i = 0; i <= 6; i++) {
    const z = -1.05 + i * 0.35;
    box('dark', 0.03, 0.45, 0.03, [bx0, by + 0.22, z]);
  }
  for (const z of [-1.05, 1.05]) for (let i = 0; i <= 3; i++) box('dark', 0.03, 0.45, 0.03, [bx0 + i * (bx1 - bx0) / 3, by + 0.22, z]);
  box('hull', bx1 - bx0, 0.03, 2.1, [(bx0 + bx1) / 2, by - 0.02, 0]);
  box('hull', 0.6, 0.3, 0.7, [bx0 + 0.45, by + 0.15, -0.5]);
  box('hull', 0.55, 0.26, 0.8, [bx0 + 0.45, by + 0.13, 0.45]);
  // Antenna at the turret's rear corner.
  cyl('dark', 0.06, 0.12, [tx - 1.2, ty + 0.7, -0.95], undefined, 10);
  cyl('dark', 0.015, 1.4, [tx - 1.2, ty + 1.45, -0.95], undefined, 6);

  const tank = new THREE.Group();
  tank.name = 'tank_model';
  for (const [key, geos] of Object.entries(parts)) {
    const geo = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)));
    geo.deleteAttribute('uv'); // lightmap UVs come from the bake (blender/studio.py)
    geos.forEach((g) => g.dispose());
    tank.add(new THREE.Mesh(geo, M[key]));
  }
  tank.scale.setScalar(SCALE);
  return tank;
}
