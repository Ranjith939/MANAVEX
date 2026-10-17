// Desk artefacts and the identity wall, built from three.js primitives when the
// studio loads. They are original geometry made for MANAVEX and live only here:
// studio.glb stays exactly as tools/studio-model exports it, and these are lit
// live (scene lights + environment), like the helmet that skips the bake.
//
// Every artefact is a Group whose front (+z) faces the viewer, standing on y = 0,
// with userData { kind: 'artefact', owner, targetId } for scene.js's picking and
// an update(t) for its small idle motion (scene.js skips it under reduced motion).
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// One material language for the series: graphite, brushed aluminium, warm
// ceramic and dark glass, plus one accent light in the owner's colour.
const M = {
  graphite: new THREE.MeshStandardMaterial({ name: 'art_graphite', color: 0x24272b, roughness: 0.42, metalness: 0.65 }),
  alu: new THREE.MeshStandardMaterial({ name: 'art_alu', color: 0xb8bcc1, roughness: 0.3, metalness: 0.9 }),
  ceramic: new THREE.MeshStandardMaterial({ name: 'art_ceramic', color: 0xe6e1d7, roughness: 0.45, metalness: 0 }),
  glass: new THREE.MeshStandardMaterial({ name: 'art_glass', color: 0x050608, roughness: 0.12, metalness: 0.4 }),
};
const glow = (accent, intensity = 1) => new THREE.MeshStandardMaterial({
  color: 0x000000, emissive: new THREE.Color(accent), emissiveIntensity: intensity, roughness: 0.6,
});

function mesh(geo, mat, parent, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  parent.add(m);
  return m;
}

// A straight wire from a to b, as a geometry already placed (for merging).
const UP = new THREE.Vector3(0, 1, 0);
function wire(a, b, r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const geo = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6, 1, true);
  const m = new THREE.Matrix4().compose(
    A.clone().add(B).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(UP, B.clone().sub(A).normalize()),
    new THREE.Vector3(1, 1, 1),
  );
  return geo.applyMatrix4(m);
}
const ball = (p, r) => new THREE.SphereGeometry(r, 16, 10).translate(...p);

// One draw call per material: merges every mesh of `g` that is not inside one
// of the `moving` groups, baking its transform. Run once the artefact is built.
function compact(g, moving = []) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert();
  const inMoving = (o) => { for (let p = o; p && p !== g; p = p.parent) if (moving.includes(p)) return true; return false; };
  const byMat = new Map(), merged = [];
  g.traverse((o) => {
    if (!o.isMesh || inMoving(o)) return;
    const geo = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(geo.index ? geo.toNonIndexed() : geo);
    merged.push(o);
  });
  merged.forEach((o) => { o.removeFromParent(); o.geometry.dispose(); });
  for (const [mat, geos] of byMat) {
    g.add(new THREE.Mesh(mergeGeometries(geos), mat));
    geos.forEach((geo) => geo.dispose());
  }
  return g;
}

function artefact(name, owner, deskIndex) {
  const g = new THREE.Group();
  g.name = name;
  g.userData = { kind: 'artefact', owner, targetId: `art:${deskIndex}`, desk: deskIndex };
  return g;
}

// The plinth every artefact stands on: graphite, an aluminium top and a hairline
// of the owner's colour, so the three read as one series.
function plinth(g, r, sides, accentMat) {
  mesh(new THREE.CylinderGeometry(r, r * 1.06, 0.014, sides), M.graphite, g, [0, 0.007, 0]);
  mesh(new THREE.CylinderGeometry(r * 0.94, r * 0.94, 0.003, sides), M.alu, g, [0, 0.0155, 0]);
  mesh(new THREE.TorusGeometry(r * 1.03, 0.0011, 4, sides * 8), accentMat, g, [0, 0.0145, 0], [Math.PI / 2, 0, 0]);
}

// ------------------------------------------------------- Sumant: security core
// Three nested shield frames, stepped in depth, around one glowing network node,
// with four outer nodes wired to it: defence in depth around what matters.
export function buildSecurityCore(accent) {
  const g = artefact('artefact_security_core', 'sumant', 2);
  const light = glow(accent, 1.2);
  plinth(g, 0.05, 6, light);
  mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.04), M.alu, g, [0, 0.036, -0.012]);
  const heater = (w, h) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, h / 2);
    s.lineTo(w / 2, h / 2);
    s.lineTo(w / 2, h * 0.08);
    s.quadraticCurveTo(w / 2, -h * 0.28, 0, -h / 2);
    s.quadraticCurveTo(-w / 2, -h * 0.28, -w / 2, h * 0.08);
    s.closePath();
    return s;
  };
  const shield = new THREE.Group();
  shield.position.set(0, 0.105, 0);
  g.add(shield);
  [[1, M.alu, -0.012], [0.74, M.graphite, -0.004], [0.5, light, 0.004]].forEach(([k, mat, z]) => {
    const w = 0.096 * k, h = 0.106 * k;
    const s = heater(w, h);
    s.holes.push(heater(w * 0.8, h * 0.8));
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 1, curveSegments: 10 });
    mesh(geo, mat, shield, [0, 0, z]);
  });
  mesh(new THREE.IcosahedronGeometry(0.0085, 0), light, shield, [0, 0.003, 0.006]);
  const sats = [[-0.064, 0.03, -0.016], [0.064, 0.03, -0.016], [-0.056, -0.035, -0.012], [0.056, -0.035, -0.012]];
  mesh(mergeGeometries(sats.map((p) => ball(p, 0.0045))), M.alu, shield);
  mesh(mergeGeometries(sats.map((p) => wire([0, 0.003, -0.006], p, 0.0008))), M.alu, shield);
  g.userData.update = (t) => { light.emissiveIntensity = 0.9 + 0.35 * Math.sin(t * 1.7); };
  return compact(g);
}

// ------------------------------------------------ Charith: neural-network sculpture
// A 3–4–2 network: input nodes in aluminium, a hidden layer in ceramic that
// lights up as a signal passes, output nodes in the accent, linked layer to layer.
export function buildNeuralSculpture(accent) {
  const g = artefact('artefact_neural_network', 'charith', 3);
  const wireMat = glow(accent, 0.35);
  const hidden = M.ceramic.clone();
  hidden.emissive = new THREE.Color(accent);
  const out = glow(accent, 1.1);
  plinth(g, 0.048, 32, out);
  const cy = 0.11;
  const layers = [[3, -0.046, 0.0055], [4, 0, 0.0065], [2, 0.046, 0.0075]].map(([n, x, r], l) => ({
    r,
    nodes: Array.from({ length: n }, (_, j) => [
      x, cy + (j - (n - 1) / 2) * 0.032, (j % 2 ? 0.011 : -0.011) * (l === 1 ? 1 : -1),
    ]),
  }));
  const links = [];
  for (let l = 0; l < layers.length - 1; l++) {
    for (const a of layers[l].nodes) for (const b of layers[l + 1].nodes) links.push(wire(a, b, 0.0008));
  }
  mesh(mergeGeometries(links), wireMat, g);
  [M.alu, hidden, out].forEach((mat, l) => mesh(mergeGeometries(layers[l].nodes.map((p) => ball(p, layers[l].r))), mat, g));
  // The hidden layer's lowest node sits on a slender spine from the plinth.
  mesh(new THREE.CylinderGeometry(0.0022, 0.0022, cy - 0.048 - 0.016), M.alu, g, [0, (cy - 0.048 + 0.016) / 2, -0.011]);
  g.userData.update = (t) => {
    const wave = (d) => Math.max(0, Math.sin(t * 1.9 - d)) ** 2;
    hidden.emissiveIntensity = 0.08 + 0.55 * wave(0);
    out.emissiveIntensity = 0.7 + 0.6 * wave(1.1);
    wireMat.emissiveIntensity = 0.25 + 0.25 * wave(0.5);
  };
  g.userData.update(0);
  return compact(g);
}

// --------------------------------------------------- Vignesh: modular agent robot
// A robot on a tool dock: a sensor-bar head that scans, an arm holding a gripper,
// the other arm's empty tool port, and two spare modules docked beside it —
// an agent that plans, picks the right tool and acts.
export function buildAgentRobot(accent) {
  const g = artefact('artefact_agent_robot', 'vignesh', 4);
  const light = glow(accent, 1.3);
  // Dock with a lit front edge and two docked tool modules.
  mesh(new THREE.BoxGeometry(0.124, 0.014, 0.08), M.graphite, g, [0, 0.007, 0]);
  mesh(new THREE.BoxGeometry(0.116, 0.002, 0.072), M.alu, g, [0, 0.015, 0]);
  mesh(new THREE.BoxGeometry(0.1, 0.002, 0.001), light, g, [0, 0.008, 0.0405]);
  const probe = new THREE.Group();
  probe.position.set(0.044, 0.016, -0.02);
  g.add(probe);
  mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.02, 20), M.alu, probe, [0, 0.01, 0]);
  mesh(new THREE.ConeGeometry(0.004, 0.016, 12), M.graphite, probe, [0, 0.028, 0]);
  mesh(new THREE.TorusGeometry(0.0085, 0.0009, 4, 24), light, probe, [0, 0.004, 0], [Math.PI / 2, 0, 0]);
  const claw = new THREE.Group();
  claw.position.set(0.044, 0.016, 0.018);
  g.add(claw);
  mesh(new THREE.BoxGeometry(0.018, 0.014, 0.016), M.ceramic, claw, [0, 0.007, 0]);
  [-1, 1].forEach((s) => mesh(new THREE.BoxGeometry(0.003, 0.012, 0.007), M.alu, claw, [s * 0.005, 0.02, 0]));

  // The robot: turret, waist, torso with a module seam, sensor-bar head.
  const bot = new THREE.Group();
  bot.position.set(-0.016, 0.016, 0);
  g.add(bot);
  mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.01, 32), M.graphite, bot, [0, 0.005, 0]);
  mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.018, 24), M.alu, bot, [0, 0.019, 0]);
  mesh(new THREE.BoxGeometry(0.05, 0.05, 0.036), M.ceramic, bot, [0, 0.053, 0]);
  mesh(new THREE.BoxGeometry(0.052, 0.003, 0.038), M.graphite, bot, [0, 0.042, 0]);
  [-1, 1].forEach((s) => mesh(new THREE.BoxGeometry(0.003, 0.04, 0.03), M.graphite, bot, [s * 0.0265, 0.055, 0]));
  mesh(new THREE.BoxGeometry(0.008, 0.008, 0.001), light, bot, [0, 0.062, 0.0185]);
  mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.01, 16), M.graphite, bot, [0, 0.083, 0]);
  const head = new THREE.Group();
  head.position.set(0, 0.1, 0);
  bot.add(head);
  mesh(new THREE.BoxGeometry(0.058, 0.03, 0.04), M.graphite, head);
  mesh(new THREE.BoxGeometry(0.05, 0.017, 0.002), M.glass, head, [0, 0, 0.0205]);
  const eye = glow(accent, 1.4);
  mesh(new THREE.BoxGeometry(0.034, 0.0032, 0.001), eye, head, [0, 0.001, 0.0218]);
  [-1, 1].forEach((s) => mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 20), M.alu, head, [s * 0.031, 0, 0], [0, 0, Math.PI / 2]));
  mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.005, 16), M.alu, head, [0, 0.0175, -0.006]);

  // Arms: shoulder, upper arm, elbow, forearm, tool port. The right one holds a gripper.
  const arm = (s, shoulder, elbow) => {
    const up = new THREE.Group();
    up.position.set(s * 0.032, 0.07, 0);
    up.rotation.set(shoulder, 0, s * 0.12);
    bot.add(up);
    mesh(new THREE.SphereGeometry(0.0075, 16, 10), M.alu, up);
    mesh(new THREE.BoxGeometry(0.009, 0.026, 0.009), M.graphite, up, [0, -0.015, 0]);
    const fore = new THREE.Group();
    fore.position.set(0, -0.029, 0);
    fore.rotation.x = elbow;
    up.add(fore);
    mesh(new THREE.SphereGeometry(0.0055, 12, 8), M.alu, fore);
    mesh(new THREE.BoxGeometry(0.008, 0.024, 0.008), M.ceramic, fore, [0, -0.014, 0]);
    mesh(new THREE.TorusGeometry(0.0052, 0.0011, 4, 20), light, fore, [0, -0.027, 0], [Math.PI / 2, 0, 0]);
    return fore;
  };
  const grip = arm(1, -0.55, -0.85);
  mesh(new THREE.BoxGeometry(0.014, 0.005, 0.01), M.graphite, grip, [0, -0.031, 0]);
  [-1, 1].forEach((s) => mesh(new THREE.BoxGeometry(0.0028, 0.011, 0.006), M.alu, grip, [s * 0.005, -0.038, 0]));
  arm(-1, 0.1, -0.25);
  g.userData.update = (t) => {
    head.rotation.y = 0.38 * Math.sin(t * 0.45);
    grip.rotation.x = -0.85 + 0.12 * Math.sin(t * 0.9);
    eye.emissiveIntensity = 1.1 + 0.4 * Math.sin(t * 2.3);
  };
  return compact(g, [head, grip]);
}

// ------------------------------------------------------------- identity wall
// The MANAVEX wordmark (the page's own SVG, studio/_wordmark.html) extruded into
// dimensional letters standing off a graphite panel, halo-lit from behind, over
// a faint etched circuit motif. Built once; `width` is the wordmark's in metres.
export function buildIdentityWall(svgText, { width = 1.95, panel = [2.2, 0.82] } = {}) {
  const g = new THREE.Group();
  g.name = 'identity_wall';
  g.userData = { kind: 'identity', targetId: 'identity' };
  const [pw, ph] = panel;

  // Panel with the etched motif: thin traces with 45° bends running in from both
  // ends toward the wordmark, each ending in a via. Seeded, so it never changes.
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: Math.round((1024 * ph) / pw) });
  const x = c.getContext('2d');
  x.fillStyle = '#16181b';
  x.fillRect(0, 0, c.width, c.height);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.strokeStyle = 'rgba(205, 215, 225, 0.11)';
  x.fillStyle = 'rgba(205, 215, 225, 0.16)';
  x.lineWidth = 1.4;
  for (let i = 0; i < 22; i++) {
    const left = i % 2 === 0, y0 = 16 + rand() * (c.height - 32);
    const run = 60 + rand() * 150, bend = (rand() - 0.5) * 70;
    const sx = left ? 0 : c.width, dir = left ? 1 : -1;
    x.beginPath();
    x.moveTo(sx, y0);
    x.lineTo(sx + dir * run, y0);
    x.lineTo(sx + dir * (run + Math.abs(bend)), y0 + bend);
    x.lineTo(sx + dir * (run + Math.abs(bend) + 40 + rand() * 60), y0 + bend);
    x.stroke();
    const [ex, ey] = [sx + dir * (run + Math.abs(bend) + 40 + rand() * 60), y0 + bend];
    x.beginPath();
    x.arc(ex, ey, 3, 0, Math.PI * 2);
    x.fill();
  }
  const motif = new THREE.CanvasTexture(c);
  motif.colorSpace = THREE.SRGBColorSpace;
  motif.anisotropy = 4;
  mesh(new THREE.BoxGeometry(pw, ph, 0.03), [M.graphite, M.graphite, M.graphite, M.graphite,
    new THREE.MeshStandardMaterial({ map: motif, roughness: 0.75, metalness: 0.2 }), M.graphite], g);

  // Halo: warm brand light spilling onto the panel from behind the letters.
  const h = Object.assign(document.createElement('canvas'), { width: 512, height: 192 });
  const hx = h.getContext('2d');
  hx.setTransform(1, 0, 0, 0.375, 0, 0);
  const grad = hx.createRadialGradient(256, 256, 0, 256, 256, 256);
  grad.addColorStop(0, 'rgba(244, 155, 45, 0.5)');
  grad.addColorStop(0.55, 'rgba(244, 140, 40, 0.16)');
  grad.addColorStop(1, 'rgba(244, 140, 40, 0)');
  hx.fillStyle = grad;
  hx.fillRect(0, 0, 512, 512);
  const halo = new THREE.CanvasTexture(h);
  halo.colorSpace = THREE.SRGBColorSpace;
  mesh(new THREE.PlaneGeometry(pw * 0.98, ph * 0.96), new THREE.MeshBasicMaterial({
    map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.6,
  }), g, [0, 0, 0.0155]);

  // Letters: currentColor paths in warm off-white, the swooshes in brand orange.
  const ink = new THREE.MeshStandardMaterial({ name: 'identity_ink', color: 0xe9e4da, roughness: 0.4, metalness: 0.15, emissive: 0xe9e4da, emissiveIntensity: 0.1 });
  const swoosh = new THREE.MeshStandardMaterial({ name: 'identity_swoosh', color: 0xec7f1c, roughness: 0.35, metalness: 0.35, emissive: 0xf49b2d, emissiveIntensity: 0.2 });
  const parts = { ink: [], swoosh: [] };
  // currentColor means nothing outside the page; any colour will do, only url() fills differ.
  const { paths } = new SVGLoader().parse(svgText.replaceAll('currentColor', '#ffffff'));
  for (const p of paths) {
    const key = /^url/.test(p.userData?.style?.fill || '') ? 'swoosh' : 'ink';
    for (const s of p.toShapes(true)) {
      parts[key].push(new THREE.ExtrudeGeometry(s, { depth: 16, bevelEnabled: true, bevelThickness: 2, bevelSize: 1.2, bevelSegments: 1, curveSegments: 4 }));
    }
  }
  const word = new THREE.Group();
  g.add(word);
  const geos = [];
  for (const [key, mat] of [['ink', ink], ['swoosh', swoosh]]) {
    if (!parts[key].length) continue;
    const geo = mergeGeometries(parts[key], false);
    parts[key].forEach((e) => e.dispose());
    geos.push(geo);
    mesh(geo, mat, word);
  }
  // Fit: SVG units, y down → metres, y up (the mirror flips winding; three.js
  // turns the front face for negative-determinant matrices, so lighting holds).
  const box = new THREE.Box3();
  geos.forEach((geo) => { geo.computeBoundingBox(); box.union(geo.boundingBox); });
  const s = width / (box.max.x - box.min.x);
  word.scale.set(s, -s, s);
  word.position.set(-((box.min.x + box.max.x) / 2) * s, ((box.min.y + box.max.y) / 2) * s, 0.02 - box.min.z * s);
  return g;
}
