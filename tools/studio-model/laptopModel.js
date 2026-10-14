// MacBook Air (gold) — Jaswant's laptop. Built only from three.js primitives,
// from a product photo. Real size in metres: base on y = 0, keyboard toward
// +z, hinge at the back. The wallpaper is vertex colours on an unlit screen,
// so it glows in the dark studio without a texture.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const W = 0.304;
const D = 0.212;
const BASE_H = 0.011;
const LID_T = 0.004;
const U = 0.0187; // key pitch
const GAP = 0.0028;

// Keyboard rows, back to front: [row depth in units, key widths in units].
// Each row is 14.5 units wide; 'arrows' is the inverted-T cluster.
const ROWS = [
  [0.5, [1.5, ...Array(12).fill(1), 1]],
  [1, [...Array(13).fill(1), 1.5]],
  [1, [1.5, ...Array(13).fill(1)]],
  [1, [1.75, ...Array(11).fill(1), 1.75]],
  [1, [2.25, ...Array(10).fill(1), 2.25]],
  [1, [1, 1, 1, 1.25, 5, 1.25, 1, 'arrows']],
];

// Big Sur-style wallpaper: a red/pink wave falling from top-left, blue sky
// above it, a pale crest line and orange under the crest on the right.
function wallpaper(u, v) {
  const c = (h) => new THREE.Color(h);
  const d = v - (1.15 - 0.65 * u + 0.05 * Math.sin(u * 7));
  if (d > 0) return c(0xe9f3fb).lerp(c(0x8fd3f2), Math.min(1, d / 0.06)).lerp(c(0x2a7fd0), Math.min(1, Math.max(0, d - 0.06) * 3));
  const warm = c(0xf03a3c).lerp(c(0xf7a532), Math.max(0, u - 0.5) * 2 * Math.max(0, 1 + d * 4));
  warm.lerp(c(0xb3246e), Math.min(1, -d * 1.2)).lerp(c(0x4a1f5c), Math.max(0, 0.2 - v) * 3);
  return warm.lerp(c(0xf4e6e6), Math.max(0, 1 + d / 0.03) * 0.6);
}

// screenName: name the screen and keep its UVs, so the site can put a picture on
// it at runtime (the wallpaper then only shows in the raw model).
export function buildLaptop({ open = 0.3, screenName = '' } = {}) {
  const M = {
    gold: new THREE.MeshStandardMaterial({ name: 'mac_gold', color: 0xe4bf9f, roughness: 0.35, metalness: 0.75 }),
    pad: new THREE.MeshStandardMaterial({ name: 'mac_pad', color: 0xeccbb0, roughness: 0.22, metalness: 0.6 }),
    grille: new THREE.MeshStandardMaterial({ name: 'mac_grille', color: 0xa88a72, roughness: 0.6, metalness: 0.5 }),
    key: new THREE.MeshStandardMaterial({ name: 'mac_key', color: 0x1a1a1c, roughness: 0.6 }),
    bezel: new THREE.MeshStandardMaterial({ name: 'mac_bezel', color: 0x050506, roughness: 0.15, metalness: 0.3 }),
    screen: new THREE.MeshBasicMaterial({ name: 'mac_screen', vertexColors: true }),
  };
  const lap = new THREE.Group();
  lap.name = 'laptop';
  const add = (geo, m, pos, rot = [0, 0, 0], parent = lap) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, m, pos, parent) => add(new THREE.BoxGeometry(w, h, d), m, pos, undefined, parent);

  // ---------------------------------------------------------------- base
  add(new RoundedBoxGeometry(W, BASE_H, D, 2, 0.004), M.gold, [0, BASE_H / 2, 0]);
  const deck = BASE_H;
  [-1, 1].forEach((s) => box(0.008, 0.0004, 0.092, M.grille, [s * 0.143, deck, -0.05]));
  box(0.124, 0.0004, 0.078, M.pad, [0, deck, 0.058]);

  // Keyboard, laid out row by row from the back.
  const k = (w, d, x, z) => box(w * U - GAP, 0.0012, d * U - GAP, M.key, [x, deck + 0.0006, z]);
  let z = -0.098;
  ROWS.forEach(([depth, keys]) => {
    const zc = z + (depth * U) / 2;
    let x = (-14.5 * U) / 2;
    keys.forEach((w) => {
      if (w === 'arrows') {
        const h = 0.5;
        k(1, h, x + U / 2, zc + U / 4);
        k(1, h, x + 1.5 * U, zc - U / 4);
        k(1, h, x + 1.5 * U, zc + U / 4);
        k(1, h, x + 2.5 * U, zc + U / 4);
        x += 3 * U;
        return;
      }
      k(w, depth, x + (w * U) / 2, zc);
      x += w * U;
    });
    z += depth * U;
  });

  // ---------------------------------------------------------------- lid
  // Pivots at the hinge; `open` tilts it back from vertical (radians).
  const lid = new THREE.Group();
  lid.position.set(0, BASE_H, -D / 2 + 0.004);
  lid.rotation.x = -open;
  lap.add(lid);
  box(0.24, 0.006, 0.006, M.grille, [0, 0, 0], lid); // hinge
  add(new RoundedBoxGeometry(W, D - 0.006, LID_T, 2, 0.0015), M.gold, [0, (D - 0.006) / 2, 0], undefined, lid);
  const face = LID_T / 2 + 0.0004;
  box(W - 0.008, D - 0.014, 0.0004, M.bezel, [0, (D - 0.006) / 2, face - 0.0002], lid);

  const sw = 0.286, sh = 0.179;
  const geo = new THREE.PlaneGeometry(sw, sh, 64, 40);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) wallpaper(pos.getX(i) / sw + 0.5, pos.getY(i) / sh + 0.5).toArray(col, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const screen = add(geo, M.screen, [0, D - 0.006 - 0.009 - sh / 2, face + 0.0002], undefined, lid);
  screen.name = screenName;

  lap.traverse((o) => o.isMesh && !o.name && o.geometry.attributes.uv && o.geometry.deleteAttribute('uv'));
  return lap;
}
