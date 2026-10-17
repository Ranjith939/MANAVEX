// A 1970-style black muscle car with a supercharger through the hood, as a
// die-cast — a desk prop for Ranjith's workstation. Built only from three.js
// primitives, from a photo; no badges or logos.
// Modelled at full size in metres (nose at +x, Y up, wheels on y = 0); the
// caller scales it down. Texture-free, like carModel.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const mat = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: 0.6, metalness: 0, ...o });
const glow = (name, color, intensity) =>
  mat(name, 0x000000, { emissive: new THREE.Color(color), emissiveIntensity: intensity, roughness: 1 });

const WHEEL_R = 0.34;
const AXLES = [1.5, -1.47];
const BODY_W = 1.95;
const CABIN_W = 1.5;

export function buildCharger() {
  const M = {
    paint: mat('charger_paint', 0x0b0b0d, { roughness: 0.22, metalness: 0.35 }), // gloss black
    trim: mat('charger_trim', 0x060607, { roughness: 0.5 }),
    glass: mat('charger_glass', 0x22272c, { roughness: 0.06, metalness: 0.6 }),
    chrome: mat('charger_chrome', 0xd9dde2, { roughness: 0.14, metalness: 1 }),
    alloy: mat('charger_alloy', 0xb9bec4, { roughness: 0.28, metalness: 1 }),
    grille: mat('charger_grille', 0x2a2c30, { roughness: 0.4, metalness: 0.6 }),
    red: mat('charger_red', 0xc8201c, { roughness: 0.4 }),
    rubber: mat('charger_rubber', 0x0d0d0e, { roughness: 0.9 }),
    tail: glow('charger_taillight', 0xff2a1a, 1.4),
  };
  const car = new THREE.Group();
  car.name = 'charger';

  const add = (geo, m, pos = [0, 0, 0], rot = [0, 0, 0], parent = car) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, m, pos, rot, parent) => add(new THREE.BoxGeometry(w, h, d), m, pos, rot, parent);
  const rbox = (w, h, d, r, m, pos, rot, parent) => add(new RoundedBoxGeometry(w, h, d, 2, r), m, pos, rot, parent);
  const cyl = (r, h, m, pos, rot, parent, seg = 20) => add(new THREE.CylinderGeometry(r, r, h, seg), m, pos, rot, parent);
  // Side profile extruded across the car (see carModel.js): caps are the sides at ±width/2.
  const extrude = (shape, width, b, m) => {
    const depth = width - 2 * b;
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 10 });
    geo.translate(0, 0, -depth / 2);
    return add(geo, m);
  };
  // A flat decal on both sides at |z| = z, each facing outward.
  const decal = (pts, m, z) => [1, -1].forEach((s) => {
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * s, y))));
    if (s < 0) geo.rotateY(Math.PI);
    geo.translate(0, 0, s * z);
    add(geo, m);
  });

  // ---------------------------------------------------------------- body
  // Long and low: a flat hood and deck, a vertical grille face and a cut-off tail.
  const r = 0.42;
  const body = new THREE.Shape();
  body.moveTo(-2.62, 0.2);
  body.lineTo(AXLES[1] - r, 0.2);
  body.absarc(AXLES[1], WHEEL_R, r, Math.PI, 0, true);
  body.lineTo(AXLES[1] + r, 0.2);
  body.lineTo(AXLES[0] - r, 0.2);
  body.absarc(AXLES[0], WHEEL_R, r, Math.PI, 0, true);
  body.lineTo(AXLES[0] + r, 0.2);
  body.lineTo(2.6, 0.2);
  body.lineTo(2.66, 0.3);
  body.lineTo(2.66, 0.74);
  body.lineTo(2.58, 0.82);
  body.lineTo(1.0, 0.88);
  body.lineTo(-1.9, 0.9);
  body.lineTo(-2.58, 0.88);
  body.lineTo(-2.66, 0.78);
  body.lineTo(-2.64, 0.3);
  body.closePath();
  extrude(body, BODY_W, 0.06, M.paint);

  // Fastback roof: steep windshield, long roof, sloping rear glass.
  const cabin = new THREE.Shape();
  cabin.moveTo(0.95, 0.86);
  cabin.lineTo(0.15, 1.32);
  cabin.lineTo(-0.95, 1.33);
  cabin.lineTo(-1.85, 0.9);
  cabin.closePath();
  extrude(cabin, CABIN_W, 0.1, M.paint);

  // ---------------------------------------------------------------- glass and chrome trim
  box(0.92, 0.01, CABIN_W - 0.16, M.glass, [0.6, 1.177, 0], [0, 0, -0.52]);
  box(0.99, 0.01, CABIN_W - 0.5, M.glass, [-1.443, 1.205, 0], [0, 0, 0.446]);
  decal([[0.78, 0.95], [0.14, 1.25], [-0.9, 1.26], [-1.6, 0.95]], M.glass, CABIN_W / 2 + 0.003);
  decal([[0.82, 0.93], [0.8, 0.95], [-1.62, 0.95], [-1.64, 0.93]], M.chrome, CABIN_W / 2 + 0.004); // window sill
  decal([[2.5, 0.8], [-2.52, 0.8], [-2.52, 0.78], [2.5, 0.78]], M.chrome, BODY_W / 2 + 0.003); // beltline
  decal([[0.25, 0.7], [0.08, 0.7], [0.08, 0.67], [0.25, 0.67]], M.chrome, BODY_W / 2 + 0.004); // door handle
  [1, -1].forEach((s) => rbox(0.14, 0.08, 0.1, 0.03, M.chrome, [0.82, 0.94, s * 0.86])); // mirrors

  // ---------------------------------------------------------------- nose and tail
  // Full-width blacked-out grille (hidden headlamps) in a chrome surround, chrome
  // bumper. The profile's bevel puts the nose and tail faces at ±(2.66 + 0.06).
  box(0.03, 0.42, 1.8, M.trim, [2.722, 0.53, 0]);
  [0.75, 0.31].forEach((y) => box(0.03, 0.025, 1.84, M.chrome, [2.735, y, 0]));
  [1, -1].forEach((s) => box(0.03, 0.44, 0.025, M.chrome, [2.735, 0.53, s * 0.91]));
  for (let i = 0; i < 6; i++) box(0.02, 0.012, 1.76, M.grille, [2.74, 0.38 + i * 0.065, 0]);
  rbox(0.12, 0.09, 1.98, 0.03, M.chrome, [2.75, 0.25, 0]);
  // Full-width tail lamps in a chrome surround, chrome bumper.
  box(0.03, 0.15, 1.72, M.tail, [-2.722, 0.66, 0]);
  [0.745, 0.575].forEach((y) => box(0.03, 0.02, 1.76, M.chrome, [-2.735, y, 0]));
  rbox(0.12, 0.09, 1.98, 0.03, M.chrome, [-2.74, 0.28, 0]);

  // ---------------------------------------------------------------- supercharger
  // A finned blower case on its manifold through the hood, belt-driven from the
  // front, an injector hat on top with its butterfly openings. Oversized, as on the car.
  const bl = new THREE.Group();
  bl.position.set(1.62, 0.88, 0);
  bl.scale.setScalar(1.3);
  car.add(bl);
  const o = [0, 0, 0];
  box(0.6, 0.08, 0.52, M.chrome, [0, 0.04, 0], o, bl);
  rbox(0.62, 0.22, 0.4, 0.04, M.chrome, [0, 0.19, 0], o, bl);
  for (let i = 0; i < 6; i++) box(0.018, 0.2, 0.44, M.alloy, [-0.25 + i * 0.1, 0.19, 0], o, bl);
  [[0.19, 0.075], [0.04, 0.06]].forEach(([y, pr]) => cyl(pr, 0.06, M.chrome, [0.35, y, 0.08], [Math.PI / 2, 0, 0], bl));
  box(0.02, 0.17, 0.05, M.rubber, [0.35, 0.115, 0.115], o, bl);
  rbox(0.44, 0.13, 0.36, 0.03, M.chrome, [0, 0.365, 0], o, bl);
  [[-0.1, -0.08], [-0.1, 0.08], [0.1, -0.08], [0.1, 0.08]].forEach(([dx, dz]) => box(0.11, 0.01, 0.1, M.trim, [dx, 0.432, dz], o, bl));
  box(0.012, 0.05, 0.16, M.red, [0.222, 0.37, 0], o, bl); // plate on the hat's front

  // ---------------------------------------------------------------- wheels
  // Polished five-spoke rims, red calipers behind them; wider rubber at the back.
  AXLES.forEach((x, rear) => [1, -1].forEach((s) => {
    const w = new THREE.Group();
    w.position.set(x, WHEEL_R, s * 0.83);
    car.add(w);
    const tw = rear ? 0.32 : 0.26;
    cyl(WHEEL_R, tw, M.rubber, [0, 0, 0], [Math.PI / 2, 0, 0], w);
    cyl(0.25, 0.02, M.alloy, [0, 0, s * (tw / 2 + 0.002)], [Math.PI / 2, 0, 0], w);
    box(0.12, 0.16, 0.04, M.red, [0.11, 0.05, s * (tw / 2 + 0.005)], [0, 0, 0.5], w);
    for (let i = 0; i < 5; i++) box(0.47, 0.06, 0.025, M.chrome, [0, 0, s * (tw / 2 + 0.02)], [0, 0, (i * Math.PI) / 5], w);
    add(new THREE.TorusGeometry(0.245, 0.016, 6, 28), M.chrome, [0, 0, s * (tw / 2 + 0.02)], [0, 0, 0], w); // rim lip
    cyl(0.06, 0.04, M.chrome, [0, 0, s * (tw / 2 + 0.03)], [Math.PI / 2, 0, 0], w, 10);
  }));

  car.traverse((o) => o.isMesh && o.geometry.deleteAttribute('uv'));
  return car;
}
