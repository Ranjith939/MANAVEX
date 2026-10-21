// Espresso machine with a milk jug and a glass of cappuccino — the workbench on
// the left wall. Built only from three.js primitives from a front-on product
// photo (1100 × 1100 px): black body, brushed-steel band and base plates, a
// touch panel, portafilter, steam wand and a clear milk jug on its right.
// Positions are in that photo's pixels, scaled to a real ~23 cm wide machine.
// Front faces +z, base on y = 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const K = 0.00038; // m per px
const X = (px) => (px - 547) * K, Y = (py) => (1035 - py) * K;
const DEPTH = 0.3, FRONT = DEPTH / 2;

export function buildCoffeeMachine() {
  const std = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: 0.5, ...o });
  const M = {
    black: std('coffee_black', 0x111214, { roughness: 0.3 }),
    panel: std('coffee_panel', 0x060708, { roughness: 0.1, metalness: 0.3 }),
    steel: std('coffee_steel', 0xa9adb3, { roughness: 0.3, metalness: 0.9 }),
    icon: std('coffee_icon', 0x000000, { emissive: new THREE.Color(0xdfe6ee), emissiveIntensity: 0.8 }),
    clear: std('coffee_clear', 0xe2edf3, { roughness: 0.05, transparent: true, opacity: 0.28, side: THREE.DoubleSide }),
    milk: std('coffee_milk', 0xf4f2ec, { roughness: 0.6 }),
    brew: std('coffee_brew', 0x6b3d1c, { roughness: 0.4 }),
    crema: std('coffee_crema', 0xc89a62, { roughness: 0.7 }),
  };
  const g = new THREE.Group();
  g.name = 'coffee_machine';
  const add = (geo, mat, pos, rot = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    g.add(m);
    return m;
  };
  // A box from the photo's pixel corners and a z range.
  const box = ([x0, y0, x1, y1], [z0, z1], mat, r = 0) => add(
    r ? new RoundedBoxGeometry((x1 - x0) * K, (y1 - y0) * K, z1 - z0, 2, r) : new THREE.BoxGeometry((x1 - x0) * K, (y1 - y0) * K, z1 - z0),
    mat, [(X(x0) + X(x1)) / 2, (Y(y0) + Y(y1)) / 2, (z0 + z1) / 2]);
  const tube = (pts, r, mat) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, r, 10), mat, [0, 0, 0]);
  const lathe = (pts, mat, pos) => add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 32), mat, pos);

  // Base with its two steel plates, and the drip-tray grille on top of it.
  box([250, 840, 845, 1035], [-FRONT, FRONT], M.black, 0.008);
  box([300, 960, 597, 1010], [FRONT, FRONT + 0.003], M.steel);
  box([612, 960, 800, 1010], [FRONT, FRONT + 0.003], M.steel);
  box([318, 836, 595, 842], [0.0, FRONT - 0.01], M.steel);
  // Body: a back column with the cup bay in front of it, and the left post.
  box([250, 350, 835, 845], [-FRONT, -0.03], M.black);
  box([250, 350, 318, 845], [-FRONT, FRONT - 0.02], M.black);
  // Head: glossy black, a touch panel with six buttons and a temperature line, a steel band.
  box([250, 95, 835, 365], [-FRONT, FRONT], M.black, 0.012);
  box([262, 108, 823, 278], [FRONT, FRONT + 0.002], M.panel);
  box([250, 285, 835, 350], [-FRONT - 0.001, FRONT + 0.001], M.steel);
  for (const [x, y] of [[428, 155], [542, 155], [655, 155], [428, 240], [542, 240], [655, 240]]) {
    add(new THREE.TorusGeometry(15 * K, 0.0008, 6, 24), M.icon, [X(x), Y(y), FRONT + 0.003]);
  }
  box([437, 195, 655, 199], [FRONT + 0.002, FRONT + 0.003], M.icon);
  // Group head, portafilter and its handle pointing at the viewer.
  add(new THREE.CylinderGeometry(0.032, 0.032, 45 * K, 32), M.steel, [X(415), Y(382), 0.05]);
  add(new THREE.CylinderGeometry(0.026, 0.022, 30 * K, 32), M.steel, [X(415), Y(418), 0.05]);
  tube([[X(415), Y(425), 0.05], [X(430), Y(450), 0.12], [X(440), Y(470), 0.165]], 0.011, M.black);
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 32), M.steel, [X(440), Y(475), 0.172], [Math.PI / 2, 0, 0]);
  // Milk module: black top with the froth dial, steam wand, clear jug of milk.
  box([610, 375, 822, 512], [-0.03, 0.12], M.black, 0.01);
  add(new THREE.CylinderGeometry(25 * K, 25 * K, 0.012, 24), M.steel, [X(715), Y(415), 0.126], [Math.PI / 2, 0, 0]);
  tube([[X(680), Y(490), 0.1], [X(600), Y(540), 0.11], [X(520), Y(590), 0.12]], 0.007, M.steel);
  box([612, 512, 805, 865], [-0.03, 0.11], M.clear);
  box([620, 620, 797, 858], [-0.025, 0.105], M.milk);
  // A double-walled glass of cappuccino on the drip tray.
  const cup = [X(455), Y(838), 0.07];
  lathe([[0, 0], [0.03, 0], [0.045, 0.01], [0.053, 0.045], [0.05, 0.09], [0.047, 0.097]], M.clear, cup);
  lathe([[0, 0.008], [0.03, 0.008], [0.043, 0.02], [0.049, 0.05], [0.049, 0.058], [0, 0.058]], M.brew, cup);
  add(new THREE.CylinderGeometry(0.0485, 0.0485, 0.008, 32), M.crema, [cup[0], cup[1] + 0.062, cup[2]]);
  return g;
}
