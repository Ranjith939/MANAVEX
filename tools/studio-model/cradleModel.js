// Newton's cradle — Ranjith's desk. Built only from three.js primitives from a
// product photo. Real size in metres, base on y = 0, balls in a row along x.
// The end balls hang from pivot groups `cradle_l` / `cradle_r` (at the top bar,
// swinging about z) that scene.js animates; the middle three stay still.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const TOP = 0.16; // top bar height = pivot height
const HALF_W = 0.065; // frame half-width
const HALF_D = 0.05; // front/back frame offset
const BALL_R = 0.0095;
const STRING = 0.11; // pivot to ball centre

export function buildCradle() {
  const g = new THREE.Group();
  g.name = 'cradle';
  const frame = new THREE.MeshStandardMaterial({ name: 'cradle_frame', color: 0x111214, roughness: 0.3 });
  const chrome = new THREE.MeshStandardMaterial({ name: 'cradle_ball', color: 0xd8dbe0, roughness: 0.12, metalness: 1 });
  const thread = new THREE.MeshStandardMaterial({ name: 'cradle_string', color: 0xc8cacc, roughness: 0.6 });
  const yellow = new THREE.MeshStandardMaterial({ name: 'cradle_bead', color: 0xf2d21a, roughness: 0.4 });
  const add = (geo, m, parent, pos, rot = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geo.deleteAttribute('uv'), m);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    parent.add(mesh);
    return mesh;
  };

  // Stepped plinth.
  add(new RoundedBoxGeometry(0.17, 0.008, 0.14, 2, 0.003), frame, g, [0, 0.004, 0]);
  add(new RoundedBoxGeometry(0.155, 0.012, 0.125, 2, 0.004), frame, g, [0, 0.012, 0]);

  // Two inverted-U tube frames, front and back, with a bead at each string anchor.
  const r = 0.012;
  [-HALF_D, HALF_D].forEach((z) => {
    const path = new THREE.CurvePath();
    const v = (x, y) => new THREE.Vector3(x, y, z);
    path.add(new THREE.LineCurve3(v(-HALF_W, 0.018), v(-HALF_W, TOP - r)));
    path.add(new THREE.QuadraticBezierCurve3(v(-HALF_W, TOP - r), v(-HALF_W, TOP), v(-HALF_W + r, TOP)));
    path.add(new THREE.LineCurve3(v(-HALF_W + r, TOP), v(HALF_W - r, TOP)));
    path.add(new THREE.QuadraticBezierCurve3(v(HALF_W - r, TOP), v(HALF_W, TOP), v(HALF_W, TOP - r)));
    path.add(new THREE.LineCurve3(v(HALF_W, TOP - r), v(HALF_W, 0.018)));
    add(new THREE.TubeGeometry(path, 48, 0.005, 10), frame, g, [0, 0, 0]);
    for (let i = -2; i <= 2; i++) add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.002, 10), yellow, g, [i * 2 * BALL_R, TOP, z - Math.sign(z) * 0.0052], [Math.PI / 2, 0, 0]);
  });

  // Balls on V-strings. Each hangs in a pivot frame at the top bar.
  const len = Math.hypot(STRING - BALL_R, HALF_D);
  const tilt = Math.atan2(HALF_D, STRING - BALL_R);
  for (let i = -2; i <= 2; i++) {
    const p = new THREE.Group();
    p.position.set(i * 2 * BALL_R, TOP, 0);
    if (Math.abs(i) === 2) p.name = i < 0 ? 'cradle_l' : 'cradle_r';
    g.add(p);
    add(new THREE.SphereGeometry(BALL_R, 24, 16), chrome, p, [0, -STRING, 0]);
    [-1, 1].forEach((s) => add(new THREE.CylinderGeometry(0.0004, 0.0004, len, 4), thread, p, [0, -(STRING - BALL_R) / 2, s * HALF_D / 2], [s * tilt, 0, 0]));
  }
  return g;
}
