// Adventure-motorcycle figurine on a clear acrylic disc — Ranjith's desk.
// Built only from three.js primitives from a photo of the figurine: orange /
// white / black bike with spoked wheels, tall screen, handguards and a rack,
// ridden by a figure in a black helmet, jacket and jeans.
// The bike is modelled at full size in metres (nose at +x, Y up, rider's right
// at +z) and scaled to 1:12; the disc is figurine-sized. Base on y = 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const SCALE = 1 / 12;
const DISC = { r: 0.11, h: 0.006 };
const FRONT = { x: 0.72, r: 0.36 };
const REAR = { x: -0.71, r: 0.34 };
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

export function buildMotoFigurine() {
  const std = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: 0.5, ...o });
  const M = {
    orange: std('moto_orange', 0xf26a10, { roughness: 0.4 }),
    fender: std('moto_fender', 0xf26a10, { roughness: 0.4, side: THREE.DoubleSide }),
    white: std('moto_white', 0xf2f2f0, { roughness: 0.4 }),
    black: std('moto_black', 0x141416),
    engine: std('moto_engine', 0x2a2c30, { roughness: 0.4, metalness: 0.5 }),
    rubber: std('moto_tyre', 0x111112, { roughness: 0.9 }),
    silver: std('moto_silver', 0xb8bcc2, { roughness: 0.3, metalness: 0.9 }),
    screen: std('moto_screen', 0xd8e4ee, { roughness: 0.05, transparent: true, opacity: 0.35 }),
    lamp: std('moto_lamp', 0x000000, { emissive: new THREE.Color(0xeaf2ff), emissiveIntensity: 2.5 }),
    jacket: std('rider_jacket', 0x24272c, { roughness: 0.85 }),
    denim: std('rider_jeans', 0x2b3340, { roughness: 0.9 }),
    helmet: std('rider_helmet', 0x0e0f11, { roughness: 0.25 }),
    visor: std('rider_visor', 0x26282c, { roughness: 0.1, metalness: 0.6 }),
    acrylic: std('acrylic', 0xe8f2f8, { roughness: 0.05, transparent: true, opacity: 0.28 }),
  };

  const fig = new THREE.Group();
  fig.name = 'moto_figurine';
  const bike = new THREE.Group();
  bike.scale.setScalar(SCALE);
  bike.position.y = DISC.h;
  fig.add(bike);

  const add = (geo, m, pos, rot = [0, 0, 0], parent = bike) => {
    if (geo.attributes.uv) geo.deleteAttribute('uv');
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.copy(pos);
    mesh.rotation.set(...rot);
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, m, pos, rz = 0) => add(new THREE.BoxGeometry(w, h, d), m, pos, [0, 0, rz]);
  const rbox = (w, h, d, r, m, pos, rz = 0) => add(new RoundedBoxGeometry(w, h, d, 2, r), m, pos, [0, 0, rz]);
  // A cylinder (or capsule) from a to b.
  const rod = (a, b, r, m, capsule = false, parent = bike) => {
    const d = b.clone().sub(a);
    const geo = capsule ? new THREE.CapsuleGeometry(r, d.length(), 3, 8) : new THREE.CylinderGeometry(r, r, d.length(), 6);
    const mesh = add(geo, m, a.clone().add(b).multiplyScalar(0.5), undefined, parent);
    mesh.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return mesh;
  };

  // ---------------------------------------------------------------- wheels
  [FRONT, REAR].forEach((w, i) => {
    const g = new THREE.Group();
    g.position.set(w.x, w.r, 0);
    bike.add(g);
    const o = V(0, 0, 0);
    add(new THREE.TorusGeometry(w.r - 0.06, 0.06, 8, 28), M.rubber, o, undefined, g);
    add(new THREE.TorusGeometry(w.r - 0.12, 0.012, 5, 28), M.black, o, undefined, g);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), M.silver, o, [Math.PI / 2, 0, 0], g);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const rim = w.r - 0.12;
      rod(V(Math.cos(a) * 0.04, Math.sin(a) * 0.04, k % 2 ? 0.04 : -0.04), V(Math.cos(a + 0.2) * rim, Math.sin(a + 0.2) * rim, 0), 0.004, M.silver, false, g);
    }
    add(new THREE.CylinderGeometry(i ? 0.12 : 0.16, i ? 0.12 : 0.16, 0.008, 24), M.silver, V(0, 0, 0.08), [Math.PI / 2, 0, 0], g); // brake disc
  });

  // ------------------------------------------------- fork, bars, front end
  const head = V(0.5, 1.05);
  [-1, 1].forEach((s) => {
    rod(V(FRONT.x, FRONT.r, s * 0.1), V(0.61, 0.7, s * 0.1), 0.032, M.black);
    rod(V(0.61, 0.7, s * 0.1), V(head.x, head.y, s * 0.1), 0.026, M.silver);
  });
  box(0.08, 0.05, 0.28, M.black, head);
  rod(V(0.42, 1.2, -0.36), V(0.42, 1.2, 0.36), 0.012, M.black);
  rod(head, V(0.44, 1.2), 0.02, M.black);
  [-1, 1].forEach((s) => rbox(0.15, 0.05, 0.06, 0.015, M.orange, V(0.47, 1.2, s * 0.36), -0.2)); // handguards

  // Low orange front fender: a shell over the top-front of the tyre.
  add(new THREE.CylinderGeometry(0.39, 0.39, 0.14, 14, 1, true, 1.92, 1.57).rotateX(Math.PI / 2), M.fender, V(FRONT.x, FRONT.r));
  // Fairing nose, headlight and tall screen, all leaning back.
  rbox(0.22, 0.3, 0.32, 0.04, M.black, V(0.62, 1.0), 0.45);
  rbox(0.02, 0.15, 0.14, 0.01, M.lamp, V(0.72, 1.047), 0.45);
  box(0.012, 0.32, 0.26, M.screen, V(0.58, 1.3), 0.5);
  [-1, 1].forEach((s) => rbox(0.18, 0.12, 0.02, 0.008, M.orange, V(0.55, 1.03, s * 0.16), 0.3));

  // ----------------------------------------------- tank, seat, tail, rack
  rbox(0.45, 0.26, 0.4, 0.06, M.white, V(0.28, 0.98), 0.1);
  [-1, 1].forEach((s) => {
    rbox(0.32, 0.16, 0.02, 0.008, M.orange, V(0.33, 0.95, s * 0.205), 0.25);
    box(0.25, 0.12, 0.03, M.black, V(0.36, 0.77, s * 0.19), 0.2);
  });
  rbox(0.65, 0.1, 0.26, 0.04, M.black, V(-0.3, 0.93), 0.05);
  rbox(0.25, 0.1, 0.2, 0.03, M.white, V(-0.62, 0.95), -0.05);
  box(0.25, 0.02, 0.12, M.black, V(-0.86, 0.76), 0.6); // plate hanger
  [-1, 1].forEach((s) => rod(V(-0.55, 1.03, s * 0.1), V(-0.85, 1.03, s * 0.1), 0.012, M.black)); // rack
  rod(V(-0.85, 1.03, -0.1), V(-0.85, 1.03, 0.1), 0.012, M.black);
  [-1, 1].forEach((s) => { // pannier frames
    const z = s * 0.24;
    rod(V(-0.25, 0.85, z), V(-0.75, 0.85, z), 0.012, M.black);
    rod(V(-0.75, 0.85, z), V(-0.75, 0.55, z), 0.012, M.black);
    rod(V(-0.75, 0.55, z), V(-0.35, 0.6, z), 0.012, M.black);
  });

  // --------------------------------- engine, frame, swingarm, exhaust, pegs
  rbox(0.42, 0.36, 0.26, 0.05, M.engine, V(0.05, 0.5));
  rbox(0.45, 0.04, 0.26, 0.015, M.silver, V(0.12, 0.27), -0.15); // skid plate
  [-1, 1].forEach((s) => {
    rod(V(head.x - 0.02, 1.0, s * 0.11), V(-0.15, 0.62, s * 0.13), 0.022, M.black);
    rod(V(head.x - 0.02, 1.0, s * 0.11), V(-0.15, 0.9, s * 0.11), 0.022, M.black);
    rod(V(-0.12, 0.55, s * 0.12), V(REAR.x, REAR.r, s * 0.1), 0.03, M.black);
    rod(V(-0.02, 0.42, s * 0.16), V(-0.02, 0.42, s * 0.26), 0.015, M.silver);
  });
  rod(V(0.1, 0.35, 0.12), V(-0.25, 0.55, 0.18), 0.025, M.black);
  rod(V(-0.25, 0.57, 0.18), V(-0.55, 0.65, 0.18), 0.06, M.black);

  // ----------------------------------------------------------------- rider
  rbox(0.25, 0.18, 0.3, 0.06, M.denim, V(-0.12, 1.03));
  rod(V(-0.1, 1.1), V(0.1, 1.5), 0.14, M.jacket, true).scale.z = 1.45;
  rod(V(0.13, 1.58), V(0.17, 1.66), 0.05, M.jacket, true);
  [-1, 1].forEach((s) => {
    const sh = V(0.12, 1.55, s * 0.19), el = V(0.3, 1.32, s * 0.3), hand = V(0.43, 1.21, s * 0.32);
    rod(sh, el, 0.055, M.jacket, true);
    rod(el, hand, 0.05, M.jacket, true);
    add(new THREE.SphereGeometry(0.05, 10, 8), M.black, hand);
    const hip = V(-0.1, 1.0, s * 0.12), knee = V(0.25, 0.95, s * 0.2), ankle = V(0.04, 0.5, s * 0.21);
    rod(hip, knee, 0.075, M.denim, true);
    rod(knee, ankle, 0.06, M.denim, true);
    rbox(0.2, 0.1, 0.09, 0.03, M.black, V(0.07, 0.44, s * 0.21));
  });
  const helmet = add(new THREE.SphereGeometry(0.15, 16, 12), M.helmet, V(0.18, 1.8));
  helmet.scale.set(1.1, 1, 0.95);
  rbox(0.08, 0.08, 0.17, 0.035, M.helmet, V(0.28, 1.7)); // chin bar
  rbox(0.05, 0.1, 0.22, 0.02, M.visor, V(0.3, 1.8), 0.15);
  rbox(0.18, 0.012, 0.2, 0.005, M.helmet, V(0.27, 1.91), -0.2); // peak

  // ---------------------------------------------------------- acrylic disc
  add(new THREE.CylinderGeometry(DISC.r, DISC.r, DISC.h, 48), M.acrylic, V(0, DISC.h / 2), undefined, fig);
  return fig;
}
