// Clamp-on desk cup holder with a Diet Coke sleek can — Ranjith's desk. Built
// only from three.js primitives from a product photo. Real size in metres; the
// can's "Coke" wordmark faces +z.
// The wordmark is vertex colour on a dense can body, so the GLB needs no texture.
import * as THREE from 'three';

const CAN_R = 0.029; // 300 ml sleek can, ~58 × 134 mm
const CAN_H = 0.134;

// Is the point (u = arc length from the can's front, v = height) inside the
// red "Coke" wordmark? Letters are built from rings and strokes.
function inWordmark(u, v) {
  const yb = 0.066, H = 0.034, t = 0.0055; // baseline, cap height, stroke width
  const ring = (cu, cv, r, gapFrom = 9, gapTo = 9) => {
    const d = Math.hypot(u - cu, v - cv);
    const a = Math.atan2(v - cv, u - cu);
    return d < r && d > r - t && !(a > gapFrom && a < gapTo);
  };
  const seg = (u0, v0, u1, v1) => {
    const du = u1 - u0, dv = v1 - v0;
    const k = Math.max(0, Math.min(1, ((u - u0) * du + (v - v0) * dv) / (du * du + dv * dv)));
    return Math.hypot(u - u0 - k * du, v - v0 - k * dv) < t / 2;
  };
  const x = 0.0;
  return (
    ring(x - 0.03, yb + H / 2, H / 2, -0.75, 0.75) || // C
    ring(x - 0.006, yb + 0.3 * H, 0.3 * H) || // o
    seg(x + 0.011, yb, x + 0.011, yb + H) || seg(x + 0.012, yb + 0.3 * H, x + 0.024, yb + 0.62 * H) || seg(x + 0.014, yb + 0.32 * H, x + 0.025, yb) || // k
    ring(x + 0.036, yb + 0.3 * H, 0.3 * H, -0.9, -0.1) || seg(x + 0.028, yb + 0.3 * H, x + 0.044, yb + 0.3 * H) // e
  );
}

export function buildDietCoke() {
  const can = new THREE.Group();
  can.name = 'diet_coke';
  const pts = [new THREE.Vector2(0, 0.003), new THREE.Vector2(0.022, 0), new THREE.Vector2(0.0285, 0.006)];
  // Rows only need to be dense where the wordmark is (y 0.064–0.102).
  for (let y = 0.008; y <= 0.1201; y += y >= 0.062 && y < 0.103 ? 0.0015 : 0.009) pts.push(new THREE.Vector2(CAN_R, y));
  pts.push(new THREE.Vector2(0.0265, 0.128), new THREE.Vector2(0.0255, 0.132), new THREE.Vector2(0.0262, CAN_H), new THREE.Vector2(0.024, CAN_H), new THREE.Vector2(0, CAN_H - 0.001));
  const body = new THREE.LatheGeometry(pts, 72);
  const pos = body.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const silver = new THREE.Color(0xdcdde0), red = new THREE.Color(0xe0111b);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const onSide = Math.hypot(x, z) > CAN_R - 0.0005;
    (onSide && inWordmark(Math.atan2(x, z) * CAN_R, y) ? red : silver).toArray(col, i * 3);
  }
  body.setAttribute('color', new THREE.BufferAttribute(col, 3));
  body.deleteAttribute('uv');
  const metal = new THREE.MeshStandardMaterial({ name: 'coke_can', color: 0xffffff, vertexColors: true, roughness: 0.3, metalness: 0.55 });
  const tabMat = new THREE.MeshStandardMaterial({ name: 'coke_tab', color: 0xb9bcc0, roughness: 0.3, metalness: 0.9 });
  can.add(new THREE.Mesh(body, metal));
  const tab = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0008, 0.02).deleteAttribute('uv'), tabMat);
  tab.position.set(0, CAN_H + 0.0004, -0.004);
  can.add(tab);
  return can;
}

// Clamp-on desk cup holder holding the can. Origin is the desk's top edge:
// the desk lies at x < 0 under y = 0, the clamp grips its top and underside,
// and the cup hangs outside the edge (+x) with its rim just above the desk.
const DESK_T = 0.045; // desktop thickness the clamp is sized for

export function buildCupHolder() {
  const g = new THREE.Group();
  g.name = 'cup_holder';
  const graphite = new THREE.MeshStandardMaterial({ name: 'holder', color: 0x2c2e33, roughness: 0.6 });
  const steel = new THREE.MeshStandardMaterial({ name: 'holder_screw', color: 0xb9bcc0, roughness: 0.3, metalness: 0.9 });
  const add = (geo, m, pos) => {
    const mesh = new THREE.Mesh(geo.deleteAttribute('uv'), m);
    mesh.position.set(...pos);
    g.add(mesh);
    return mesh;
  };

  // Clamp: top plate, spine down the edge, lower jaw, tightening screw and knob.
  add(new THREE.BoxGeometry(0.05, 0.004, 0.05), graphite, [-0.022, 0.002, 0]);
  add(new THREE.BoxGeometry(0.006, DESK_T + 0.008, 0.05), graphite, [0.003, -DESK_T / 2, 0]);
  add(new THREE.BoxGeometry(0.05, 0.004, 0.05), graphite, [-0.022, -DESK_T - 0.002, 0]);
  add(new THREE.CylinderGeometry(0.003, 0.003, 0.02, 8), steel, [-0.028, -DESK_T - 0.012, 0]);
  add(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 16), graphite, [-0.028, -DESK_T - 0.024, 0]);

  // Cup on the outside of the spine, rim 10 mm above the desk, with a cool LED ring.
  const R = 0.036, base = -0.055, cx = 0.006 + R;
  add(new THREE.BoxGeometry(0.012, 0.03, 0.03), graphite, [0.009, -0.03, 0]);
  const profile = [[0, 0], [R, 0], [R, 0.065], [0.0315, 0.065], [0.0315, 0.004], [0, 0.004]];
  add(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 48), graphite, [cx, base, 0]);
  const ring = add(
    new THREE.TorusGeometry(0.0338, 0.0012, 6, 48),
    new THREE.MeshStandardMaterial({ name: 'holder_led', color: 0x000000, emissive: new THREE.Color(0x6fd3ff), emissiveIntensity: 2.4 }),
    [cx, base + 0.0655, 0],
  );
  ring.rotation.x = Math.PI / 2;
  const can = buildDietCoke();
  can.position.set(cx, base + 0.004, 0);
  g.add(can);
  return g;
}
