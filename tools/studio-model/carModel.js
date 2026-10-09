// BMW M4 GT3 die-cast (Hot Wheels livery) — a desk prop for Jaswant's workstation.
// Built only from three.js primitives, from a photo of the toy.
// Modelled at full size in metres (nose at +x, Y up, wheels on y = 0); the
// caller scales it down. Livery is geometry, not textures, so the GLB stays
// texture-free like the rest of the studio.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const mat = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: 0.6, metalness: 0, ...o });
const glow = (name, color, intensity) =>
  mat(name, 0x000000, { emissive: new THREE.Color(color), emissiveIntensity: intensity, roughness: 1 });

const WHEEL_R = 0.36;
const AXLES = [1.45, -1.42];
const BODY_W = 1.95;
const CABIN_W = 1.5;

export function buildCar() {
  const M = {
    paint: mat('car_paint', 0x17181b, { roughness: 0.62, metalness: 0.15 }),
    trim: mat('car_trim', 0x0a0a0b, { roughness: 0.45 }),
    glass: mat('car_glass', 0x3b4249, { roughness: 0.08, metalness: 0.6 }),
    white: mat('car_white', 0xf3f3f0, { roughness: 0.5 }),
    blue: mat('car_blue', 0x1fa3ea, { roughness: 0.5 }),
    violet: mat('car_violet', 0x3d3a9c, { roughness: 0.5 }),
    red: mat('car_red', 0xe5442b, { roughness: 0.5 }),
    orange: mat('car_orange', 0xf08a24, { roughness: 0.5 }),
    rubber: mat('car_rubber', 0x0d0d0e, { roughness: 0.9 }),
    rim: mat('car_rim', 0x141416, { roughness: 0.35, metalness: 0.5 }),
    head: glow('car_headlight', 0xdfe9ff, 1.2),
    tail: glow('car_taillight', 0xff2a1a, 1.5),
  };
  const car = new THREE.Group();
  car.name = 'car';

  const add = (geo, m, pos = [0, 0, 0], rot = [0, 0, 0], parent = car) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, m, pos, rot, parent) => add(new THREE.BoxGeometry(w, h, d), m, pos, rot, parent);
  const rbox = (w, h, d, r, m, pos, rot, parent) => add(new RoundedBoxGeometry(w, h, d, 2, r), m, pos, rot, parent);
  // Side profile extruded across the car. The flat caps are the car's sides
  // (exactly the profile); the bevel pushes the top/front/back walls out by `b`.
  const extrude = (shape, width, b, m) => {
    const depth = width - 2 * b;
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 10 });
    geo.translate(0, 0, -depth / 2);
    return add(geo, m);
  };
  // A flat decal on both sides at |z| = z. The far side is built from the
  // x-mirrored outline and turned round, so both faces point outward.
  const decal = (pts, m, z, sides = [1, -1]) => sides.forEach((s) => {
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * s, y))));
    if (s < 0) geo.rotateY(Math.PI);
    geo.translate(0, 0, s * z);
    add(geo, m);
  });
  // A thin slab lying on a sloped panel: centre (x, y), slope angle a (rad about z).
  const slab = (len, wid, m, x, y, z, a) => [1, -1].forEach((s) => box(len, 0.008, wid, m, [x, y, s * z], [0, 0, a]));

  // ---------------------------------------------------------------- body
  const r = 0.47;
  const body = new THREE.Shape();
  body.moveTo(-2.28, 0.16);
  body.lineTo(AXLES[1] - r, 0.16);
  body.absarc(AXLES[1], WHEEL_R, r, Math.PI, 0, true);
  body.lineTo(AXLES[1] + r, 0.16);
  body.lineTo(AXLES[0] - r, 0.16);
  body.absarc(AXLES[0], WHEEL_R, r, Math.PI, 0, true);
  body.lineTo(AXLES[0] + r, 0.16);
  body.lineTo(2.3, 0.12);
  body.lineTo(2.42, 0.2);
  body.lineTo(2.38, 0.5);
  body.lineTo(2.22, 0.66);
  body.lineTo(1.5, 0.84);
  body.lineTo(0.7, 0.9);
  body.lineTo(-1.9, 0.92);
  body.lineTo(-2.32, 0.9);
  body.lineTo(-2.36, 0.5);
  body.closePath();
  extrude(body, BODY_W, 0.06, M.paint);

  const cabin = new THREE.Shape();
  cabin.moveTo(0.8, 0.88);
  cabin.lineTo(-0.05, 1.22);
  cabin.lineTo(-0.85, 1.24);
  cabin.lineTo(-1.95, 0.9);
  cabin.closePath();
  extrude(cabin, CABIN_W, 0.12, M.paint);

  // Wide GT3 arches.
  AXLES.forEach((x) => [1, -1].forEach((s) => {
    add(new THREE.TorusGeometry(r + 0.02, 0.08, 6, 16, Math.PI), M.paint, [x, WHEEL_R, s * (BODY_W / 2 - 0.05)]);
  }));

  // ---------------------------------------------------------------- glass
  // Windshield and rear window sit on the cabin's sloped walls (offset by the bevel).
  box(0.82, 0.01, CABIN_W - 0.2, M.glass, [0.42, 1.166, 0], [0, 0, -0.38]);
  box(0.75, 0.01, CABIN_W - 0.45, M.glass, [-1.437, 1.19, 0], [0, 0, 0.3]);
  decal([[0.6, 0.95], [-0.04, 1.16], [-0.7, 1.17], [-0.95, 0.95]], M.glass, CABIN_W / 2 + 0.003);

  // ---------------------------------------------------------------- livery
  const zs = BODY_W / 2 + 0.003;
  decal([[0.98, 0.2], [1.14, 0.2], [0.74, 0.9], [0.58, 0.9]], M.white, zs);
  decal([[2.3, 0.58], [1.6, 0.8], [1.5, 0.74], [2.24, 0.5]], M.blue, zs);
  decal([[2.36, 0.4], [1.95, 0.52], [1.9, 0.44], [2.38, 0.3]], M.white, zs);
  decal([[-0.48, 0.3], [-0.62, 0.3], [-1.15, 0.9], [-1.01, 0.9]], M.blue, zs);
  decal([[-0.66, 0.3], [-0.8, 0.3], [-1.33, 0.9], [-1.19, 0.9]], M.violet, zs);
  decal([[-0.84, 0.3], [-1.06, 0.3], [-1.62, 0.9], [-1.4, 0.9]], M.red, zs);
  decal([[-0.36, 0.22], [0.2, 0.22], [0.2, 0.29], [-0.36, 0.29]], M.orange, zs); // "M4 GT3"
  // Door roundel: a white plate carrying a seven-segment "2", mirrored per
  // side about the plate centre so it reads correctly from both sides.
  decal([[-0.36, 0.34], [0.12, 0.34], [0.12, 0.82], [-0.36, 0.82]], M.white, zs);
  const seg = (x0, y0, x1, y1) => [1, -1].forEach((s) => {
    const [a, b] = [x0, x1].map((x) => -0.12 + s * (x + 0.12)).sort((p, q) => p - q);
    decal([[a, y0], [b, y0], [b, y1], [a, y1]], M.trim, zs + 0.002, [s]);
  });
  seg(-0.24, 0.71, 0.0, 0.76); // top
  seg(-0.05, 0.58, 0.0, 0.76); // upper right
  seg(-0.24, 0.56, 0.0, 0.61); // middle
  seg(-0.24, 0.41, -0.19, 0.61); // lower left
  seg(-0.24, 0.41, 0.0, 0.46); // bottom

  // Hood: white and blue stripes along each side, two big vents in the middle.
  slab(0.82, 0.12, M.white, 1.1, 0.935, 0.62, -0.075);
  slab(0.74, 0.12, M.white, 1.86, 0.815, 0.62, -0.245);
  slab(0.82, 0.08, M.blue, 1.1, 0.936, 0.47, -0.075);
  slab(0.74, 0.08, M.blue, 1.86, 0.816, 0.47, -0.245);
  slab(0.4, 0.3, M.trim, 1.85, 0.82, 0.2, -0.245);

  // ---------------------------------------------------------------- nose and tail
  [1, -1].forEach((s) => {
    rbox(0.04, 0.5, 0.34, 0.04, M.white, [2.44, 0.38, s * 0.19]); // kidney surround
    rbox(0.05, 0.44, 0.28, 0.03, M.trim, [2.45, 0.38, s * 0.19]); // kidney
    box(0.22, 0.02, 0.4, M.head, [2.346, 0.626, s * 0.68], [0, 0, -0.785]);
    box(0.04, 0.08, 0.5, M.tail, [-2.4, 0.78, s * 0.6]);
    box(2.1, 0.07, 0.05, M.trim, [0.0, 0.17, s * (BODY_W / 2 + 0.01)]); // side skirt
    rbox(0.2, 0.1, 0.14, 0.03, M.paint, [0.6, 1.02, s * 0.88]); // mirror
    box(0.04, 0.06, 0.12, M.trim, [0.6, 0.96, s * 0.78]);
  });
  box(0.3, 0.025, BODY_W + 0.1, M.trim, [2.38, 0.1, 0]); // splitter
  for (let i = 0; i < 5; i++) box(0.32, 0.14, 0.02, M.trim, [-2.28, 0.18, -0.5 + i * 0.25]); // diffuser fins

  // Rear wing on swan-neck mounts.
  box(0.55, 0.04, BODY_W + 0.1, M.trim, [-2.1, 1.5, 0], [0, 0, -0.15]);
  [1, -1].forEach((s) => {
    box(0.66, 0.3, 0.02, M.trim, [-2.1, 1.45, s * (BODY_W / 2 + 0.06)]);
    box(0.16, 0.58, 0.03, M.trim, [-1.98, 1.22, s * 0.42], [0, 0, -0.3]);
  });

  // ---------------------------------------------------------------- wheels
  AXLES.forEach((x) => [1, -1].forEach((s) => {
    const w = new THREE.Group();
    w.position.set(x, WHEEL_R, s * 0.86);
    car.add(w);
    add(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.3, 20), M.rubber, [0, 0, 0], [Math.PI / 2, 0, 0], w);
    add(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 20), M.rim, [0, 0, s * 0.151], [Math.PI / 2, 0, 0], w);
    for (let i = 0; i < 5; i++) box(0.46, 0.05, 0.02, M.rim, [0, 0, s * 0.165], [0, 0, (i * Math.PI) / 5], w);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), M.trim, [0, 0, s * 0.175], [Math.PI / 2, 0, 0], w);
  }));

  // No textures on the car, so UVs are dead weight (and block quantisation).
  car.traverse((o) => o.isMesh && o.geometry.deleteAttribute('uv'));
  return car;
}
