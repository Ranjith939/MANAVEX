// Jaswant's keyboard and mouse, built only from three.js primitives from
// product photos. Real size in metres, resting on y = 0, user side toward +z.
// RGB lighting is vertex colours on unlit materials, so it glows without textures.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Colour at t ∈ [0, 1] along evenly spaced hex stops.
function gradient(stops, t) {
  const f = Math.min(Math.max(t, 0), 1) * (stops.length - 1);
  const i = Math.min(Math.floor(f), stops.length - 2);
  return new THREE.Color(stops[i]).lerp(new THREE.Color(stops[i + 1]), f - i);
}

function paint(geo, colorAt) {
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) colorAt(i, pos).toArray(col, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

const stripUv = (g) => (g.attributes.uv && g.deleteAttribute('uv'), g);

// ------------------------------------------------------------------ keyboard
// 65% / 68-key layout, white caps on a white case, underglow cyan → blue → pink.
const U = 0.019; // key pitch
const KB_ROWS = [
  [...Array(13).fill(1), 2, 1],
  [1.5, ...Array(12).fill(1), 1.5, 1],
  [1.75, ...Array(11).fill(1), 2.25, 1],
  [2.25, ...Array(10).fill(1), 1.75, 1, 1],
  [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1, 1],
];
const KB_GLOW = [0x5fdcff, 0x3d4bff, 0x9a3cff, 0xff3fb0, 0xff3366];

export function buildKeyboard() {
  const kb = new THREE.Group();
  kb.name = 'keyboard';
  const white = new THREE.MeshStandardMaterial({ name: 'kb_white', color: 0xf1f1f4, roughness: 0.45 });
  const cap = new THREE.MeshStandardMaterial({ name: 'kb_cap', color: 0xf7f7f9, roughness: 0.5 });
  const glow = new THREE.MeshBasicMaterial({ name: 'kb_glow', vertexColors: true });
  const red = new THREE.MeshStandardMaterial({ name: 'kb_red', color: 0xd83a32, roughness: 0.5 });
  const add = (geo, m, pos) => {
    const mesh = new THREE.Mesh(stripUv(geo), m);
    mesh.position.set(...pos);
    kb.add(mesh);
    return mesh;
  };

  const w = 16 * U, d = 5 * U, caseH = 0.014;
  add(new RoundedBoxGeometry(w + 0.012, caseH, d + 0.012, 2, 0.004), white, [0, caseH / 2, 0]);
  const plate = new THREE.BoxGeometry(w, 0.002, d, 24, 1, 1);
  add(paint(plate, (i, p) => gradient(KB_GLOW, p.getX(i) / w + 0.5)), glow, [0, caseH + 0.0005, 0]);
  add(new THREE.BoxGeometry(0.04, 0.003, 0.002), red, [w / 2 - 0.035, 0.004, d / 2 + 0.0065]);

  KB_ROWS.forEach((row, r) => {
    let x = -w / 2;
    const z = -d / 2 + (r + 0.5) * U;
    row.forEach((n) => {
      add(new RoundedBoxGeometry(n * U - 0.0035, 0.009, U - 0.0035, 1, 0.0015), cap, [x + (n * U) / 2, caseH + 0.0065, z]);
      x += n * U;
    });
  });
  return kb;
}

// --------------------------------------------------------------------- mouse
// White right-handed mouse, ~125 × 68 × 40 mm, front toward -z. An RGB strip
// runs from the left side round the back to the right side.
const MOUSE_GLOW = [0x3d4bff, 0xb03cff, 0xff4a5a, 0xff8a2a, 0xc8ff3a, 0x3cf0e0];

// Unit upper-hemisphere point → mouse shell of half-width w, height h and
// half-length l, narrowed by `taper` and lowered by `drop` toward the nose.
const RGB_MOUSE = { w: 0.034, h: 0.04, l: 0.0625, taper: 0.15, drop: 0.3 };
function shell(x, y, z, s = RGB_MOUSE) {
  const front = ((1 - z) / 2) ** 2; // 0 at the back, 1 at the nose, no crease
  return new THREE.Vector3(x * s.w * (1 - s.taper * front), y * s.h * (1 - s.drop * front), z * s.l);
}

function shellGeometry(s) {
  const geo = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...shell(p.getX(i), p.getY(i), p.getZ(i), s).toArray());
  geo.computeVertexNormals();
  return geo;
}

export function buildMouse() {
  const m = new THREE.Group();
  m.name = 'mouse';
  const body = new THREE.MeshStandardMaterial({ name: 'mouse_shell', color: 0xeeeef3, roughness: 0.45 });
  const teal = new THREE.MeshStandardMaterial({ name: 'mouse_wheel', color: 0x2fb7c0, roughness: 0.5 });
  const rgb = new THREE.MeshBasicMaterial({ name: 'mouse_rgb', vertexColors: true });
  const logo = new THREE.MeshStandardMaterial({ name: 'mouse_logo', color: 0x000000, emissive: new THREE.Color(0x2ff0d0), emissiveIntensity: 2 });
  const add = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(stripUv(geo), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    m.add(mesh);
    return mesh;
  };

  add(shellGeometry(RGB_MOUSE), body);

  // Scroll wheel (half sunk), DPI button, side buttons, logo — heights follow the shell.
  add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.007, 20), teal, [0, 0.0225, -0.036], [0, 0, Math.PI / 2]);
  add(new RoundedBoxGeometry(0.006, 0.003, 0.011, 1, 0.001), body, [0, 0.034, -0.017]);
  [-0.005, 0.012].forEach((z) => add(new RoundedBoxGeometry(0.003, 0.006, 0.015, 1, 0.001), body, [-0.0292, 0.02, z]));
  add(new THREE.BoxGeometry(0.006, 0.001, 0.006), logo, [0, 0.031, 0.04], [0.49, 0, 0]);

  // RGB strip: a tube laid on the shell from the left side, round the back, to the right side.
  const lat = 0.6;
  const pts = [];
  for (let a = -Math.PI / 2; a <= Math.PI / 2 + 1e-6; a += Math.PI / 24) {
    pts.push(shell(Math.cos(lat) * Math.sin(a), Math.sin(lat), Math.cos(lat) * Math.cos(a)).multiplyScalar(1.01));
  }
  const tubular = 64, radial = 5;
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), tubular, 0.0011, radial);
  add(paint(tube, (i) => gradient(MOUSE_GLOW, Math.floor(i / (radial + 1)) / tubular)), rgb);
  return m;
}

// ------------------------------------------------------- mechanical keyboard
// Ranjith's full-size black mechanical board: floating caps, each over its own
// RGB glow pad coloured by row, a lit logo panel above the arrows, three
// indicator LEDs and a volume knob. plain: Sumant's version of the same board — black
// caps with white legends, no RGB or logo panel, a black knob.
// Each entry: [x of first key in units, row, key widths]; negative widths are gaps.
const MK_KEYS = [
  [0, 0, [1, -1, 1, 1, 1, 1, -0.5, 1, 1, 1, 1, -0.5, 1, 1, 1, 1]],
  [0, 1, [...Array(13).fill(1), 2]],
  [0, 2, [1.5, ...Array(12).fill(1), 1.5]],
  [0, 3, [1.75, ...Array(11).fill(1), 2.25]],
  [0, 4, [2.25, ...Array(10).fill(1), 2.75]],
  [0, 5, [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25]],
  [15.25, 0, [1, 1, 1]], [15.25, 1, [1, 1, 1]], [15.25, 2, [1, 1, 1]], [16.25, 4, [1]], [15.25, 5, [1, 1, 1]],
  [18.5, 1, [1, 1, 1, 1]], [18.5, 2, [1, 1, 1]], [18.5, 3, [1, 1, 1]], [18.5, 4, [1, 1, 1]], [18.5, 5, [2, 1]],
];
const MK_TALL = [[21.5, 2], [21.5, 4]]; // numpad + and Enter span two rows
const MK_GLOW = [0xff3a1a, 0xff2238, 0x2f6bff, 0x2fe06a, 0xa040ff, 0xff2a3a]; // per row, as in the photo

export function buildMechKeyboard({ plain = false } = {}) {
  const kb = new THREE.Group();
  kb.name = 'mech_keyboard';
  const black = new THREE.MeshStandardMaterial({ name: 'mk_case', color: 0x121315, roughness: 0.5, metalness: 0.2 });
  const cap = new THREE.MeshStandardMaterial({ name: 'mk_cap', color: 0x17181a, roughness: 0.6 });
  const glow = MK_GLOW.map((c, r) => new THREE.MeshBasicMaterial({ name: `mk_glow_${r}`, color: c }));
  const silver = new THREE.MeshStandardMaterial({ name: 'mk_knob', color: 0xc9ccd1, roughness: 0.25, metalness: 0.9 });
  const orange = new THREE.MeshStandardMaterial({ name: 'mk_logo', color: 0x000000, emissive: new THREE.Color(0xff9a2a), emissiveIntensity: 2.5 });
  const blueLed = new THREE.MeshStandardMaterial({ name: plain ? 'mk_led_white' : 'mk_led', color: 0x000000, emissive: new THREE.Color(plain ? 0xe8eef5 : 0x3a7dff), emissiveIntensity: plain ? 1.5 : 3 });
  const legend = new THREE.MeshBasicMaterial({ name: 'mk_legend', color: 0xd8dadf });
  const add = (geo, m, pos, rot = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(stripUv(geo), m);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    kb.add(mesh);
    return mesh;
  };

  const w = 22.5 * U, d = 6.25 * U, caseH = 0.012;
  const x0 = -w / 2, z0 = -d / 2;
  const rowZ = (r) => z0 + (r + (r > 0 ? 0.25 : 0) + 0.5) * U; // F-row sits a quarter key apart
  add(new RoundedBoxGeometry(w + 0.014, caseH, d + 0.014, 2, 0.004), black, [0, caseH / 2, 0]);

  const key = (x, r, n, h = 1) => {
    const pos = [x0 + x * U + (n * U) / 2, caseH + 0.0085, rowZ(r) + ((h - 1) * U) / 2];
    add(new THREE.BoxGeometry(n * U - 0.003, 0.009, h * U - 0.003), cap, pos);
    if (plain) add(new THREE.BoxGeometry(0.0035, 0.0004, 0.0022), legend, [pos[0] - (n * U) / 2 + 0.0055, caseH + 0.0132, pos[2] - (h * U) / 2 + 0.0055]);
    else add(new THREE.BoxGeometry(n * U - 0.0012, 0.001, h * U - 0.0012), glow[r], [pos[0], caseH + 0.0005, pos[2]]);
  };
  MK_KEYS.forEach(([x, r, widths]) => widths.forEach((n) => {
    if (n > 0) key(x, r, n);
    x += Math.abs(n);
  }));
  MK_TALL.forEach(([x, r]) => key(x, r, 1, 2));

  // Logo panel between the nav keys and the arrows; LEDs and knob over the numpad.
  if (!plain) {
    add(new THREE.BoxGeometry(3 * U - 0.003, 0.002, U - 0.003), cap, [x0 + 16.75 * U, caseH + 0.003, rowZ(3)]);
    add(new THREE.BoxGeometry(0.036, 0.0005, 0.0055), orange, [x0 + 16.75 * U, caseH + 0.0042, rowZ(3)]);
  }
  [19, 20, 21].forEach((x) => add(new THREE.CylinderGeometry(0.0012, 0.0012, 0.001, 8), blueLed, [x0 + x * U, caseH + 0.0005, rowZ(0)]));
  add(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 28), plain ? black : silver, [x0 + 22 * U, caseH + 0.007, rowZ(0)]);
  add(new THREE.CylinderGeometry(0.008, 0.008, 0.0005, 20), plain ? silver : black, [x0 + 22 * U, caseH + 0.0142, rowZ(0)]);

  // USB cable out of the back-left edge, down to the desk and away.
  const cx = x0 + 1.6 * U;
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(cx, caseH - 0.004, z0 - 0.007), new THREE.Vector3(cx, caseH - 0.002, z0 - 0.03),
    new THREE.Vector3(cx + 0.01, 0.003, z0 - 0.07), new THREE.Vector3(cx + 0.03, 0.002, z0 - 0.14),
  ]), 20, 0.0018, 6), black, [0, 0, 0]);
  return kb;
}

// ---------------------------------------------------------- clear mouse
// Ranjith's slim transparent mouse: a clear shell over a light-blue chassis,
// white centre strip with silver wheel, orange switches, a stowed USB dongle.
const CLEAR_MOUSE = { w: 0.029, h: 0.024, l: 0.057, taper: 0.05, drop: 0.1 };

export function buildClearMouse() {
  const m = new THREE.Group();
  m.name = 'clear_mouse';
  const std = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: 0.5, ...o });
  const M = {
    clear: std('cm_shell', 0xdcebf5, { roughness: 0.05, transparent: true, opacity: 0.3 }),
    pcb: std('cm_pcb', 0x16181b, { roughness: 0.6 }),
    blue: std('cm_chassis', 0xa9cfe8),
    white: std('cm_white', 0xf4f5f6, { roughness: 0.4 }),
    steel: std('cm_wheel', 0xc4c8cd, { roughness: 0.25, metalness: 0.9 }),
    orange: std('cm_switch', 0xf07a2a),
    led: std('cm_led', 0x000000, { emissive: new THREE.Color(0x3a6dff), emissiveIntensity: 3 }),
  };
  const add = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(stripUv(geo), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    m.add(mesh);
    return mesh;
  };
  // A flat ellipse slab lying on the desk plane.
  const ellipse = (rx, rz, h) => {
    const sh = new THREE.Shape();
    sh.absellipse(0, 0, rx, rz, 0, Math.PI * 2);
    return new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 32 }).rotateX(-Math.PI / 2);
  };

  add(ellipse(0.025, 0.052, 0.003), M.pcb, [0, 0.0005, 0]);
  add(ellipse(0.021, 0.046, 0.007), M.blue, [0, 0.0035, 0]);
  add(new THREE.BoxGeometry(0.012, 0.003, 0.05), M.white, [0, 0.012, -0.018]); // centre strip
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 24), M.steel, [0, 0.0122, -0.03], [0, 0, Math.PI / 2]);
  [-0.016, -0.008].forEach((z) => add(new THREE.BoxGeometry(0.007, 0.0012, 0.006), M.white, [0, 0.0141, z]));
  [-1, 1].forEach((s) => add(new THREE.BoxGeometry(0.006, 0.006, 0.006), M.orange, [s * 0.012, 0.0125, -0.033]));
  add(new THREE.BoxGeometry(0.014, 0.005, 0.017), M.white, [0, 0.0135, 0.012]); // USB dongle
  add(new THREE.BoxGeometry(0.002, 0.001, 0.008), M.led, [0.01, 0.011, -0.012]);
  add(new THREE.BoxGeometry(0.016, 0.001, 0.005), M.white, [0, 0.011, 0.036]); // name plate
  [[-0.015, -0.005], [0.015, -0.005], [-0.012, 0.03], [0.012, 0.03], [0, 0.042]].forEach(([x, z]) =>
    add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.002, 10), M.white, [x, 0.0115, z]));
  add(shellGeometry(CLEAR_MOUSE), M.clear); // last, so it draws over the internals
  return m;
}

// ---------------------------------------------------------- office mouse
// Sumant's plain black wireless mouse (Charith's, in light grey), ~100 × 60 × 36 mm, symmetric, front toward
// -z: a split between the buttons, a recessed wheel, a small light under it and a
// plain grey ring near the palm (no maker's logo).
const OFFICE_MOUSE = { w: 0.03, h: 0.036, l: 0.05, taper: 0.12, drop: 0.25 };
export function buildOfficeMouse({ color = 0x1a1b1d } = {}) {
  const m = new THREE.Group();
  m.name = 'office_mouse';
  const body = new THREE.MeshStandardMaterial({ name: `om_shell_${color.toString(16)}`, color, roughness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ name: 'om_dark', color: 0x070708, roughness: 0.6 });
  const wheel = new THREE.MeshStandardMaterial({ name: 'om_wheel', color: 0x2a2b2e, roughness: 0.5 });
  const grey = new THREE.MeshStandardMaterial({ name: 'om_grey', color: 0x8d9095, roughness: 0.4, metalness: 0.4 });
  const add = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(stripUv(geo), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    m.add(mesh);
    return mesh;
  };
  add(shellGeometry(OFFICE_MOUSE), body);
  add(new THREE.BoxGeometry(0.0012, 0.003, 0.03), dark, [0, 0.0262, -0.027], [-0.49, 0, 0]); // button split (heights follow the shell)
  add(new RoundedBoxGeometry(0.009, 0.004, 0.017, 1, 0.002), dark, [0, 0.0278, -0.022], [-0.45, 0, 0]); // wheel well
  add(new THREE.CylinderGeometry(0.0068, 0.0068, 0.006, 20), wheel, [0, 0.0262, -0.022], [0, 0, Math.PI / 2]);
  add(new THREE.BoxGeometry(0.0015, 0.0006, 0.004), grey, [0, 0.0331, -0.007]); // indicator
  add(new THREE.TorusGeometry(0.0062, 0.0006, 6, 32), grey, [0, 0.0289, 0.03], [Math.PI / 2 - 0.55, 0, 0]);
  return m;
}

// ------------------------------------------------------- 75% keyboard
// Charith's two-tone 75% mechanical board (theme 'grey'; Vignesh's is 'midnight': dark caps,
// cyan Esc and Enter): a charcoal case over a grey plate, light
// grey alpha caps, dark modifiers, nav column and arrows, the F-row in alternating
// blocks of four, a black knob with a silver top at the top right.
// Rows back to front: [x of first key in units, key widths, dark key indices].
const K75 = [
  [0, [1, -0.25, 1, 1, 1, 1, -0.25, 1, 1, 1, 1, -0.25, 1, 1, 1, 1, -0.25, 1], [0, 6, 7, 8, 9, 17]], // Esc, F1–4, F5–8 (dark), F9–12, Del; negatives are gaps
  [0, [...Array(13).fill(1), 2, 1], [13, 14]],
  [0, [1.5, ...Array(12).fill(1), 1.5, 1], [0, 14]],
  [0, [1.75, ...Array(11).fill(1), 2.25, 1], [0, 12, 13]],
  [0, [2.25, ...Array(10).fill(1), 1.75, 1, 1], [0, 11, 12, 13]],
  [0, [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1, 1], [0, 1, 2, 4, 5, 6, 7, 8, 9]],
];
// Colours per theme: case, plate, alpha caps, modifier caps, legend on alphas, accent caps.
const K75_THEMES = {
  grey: [0x2e3034, 0x6c7076, 0xd7dade, 0x3b3e43, 0x34373c, null],
  midnight: [0x15171b, 0x24272c, 0x2c3036, 0x1b1d21, 0xd5dbe2, 0x4fc9dc],
};
const K75_ACCENT = [[0, 0], [3, 12]]; // [row, key]: Esc and Enter
export function build75Keyboard({ theme = 'grey' } = {}) {
  const kb = new THREE.Group();
  kb.name = 'keyboard_75';
  const [caseC, plateC, lightC, darkC, inkC, accentC] = K75_THEMES[theme];
  const M = {
    case: new THREE.MeshStandardMaterial({ name: `k75_case_${theme}`, color: caseC, roughness: 0.45, metalness: 0.35 }),
    plate: new THREE.MeshStandardMaterial({ name: `k75_plate_${theme}`, color: plateC, roughness: 0.5, metalness: 0.3 }),
    light: new THREE.MeshStandardMaterial({ name: `k75_cap_light_${theme}`, color: lightC, roughness: 0.55 }),
    dark: new THREE.MeshStandardMaterial({ name: `k75_cap_dark_${theme}`, color: darkC, roughness: 0.55 }),
    accent: accentC && new THREE.MeshStandardMaterial({ name: `k75_cap_accent_${theme}`, color: accentC, roughness: 0.5 }),
    inkDark: new THREE.MeshBasicMaterial({ name: `k75_ink_${theme}`, color: inkC }),
    inkLight: new THREE.MeshBasicMaterial({ name: 'k75_ink_light', color: 0xe6e8eb }),
    knob: new THREE.MeshStandardMaterial({ name: 'k75_knob', color: 0x121315, roughness: 0.4, metalness: 0.5 }),
    silver: new THREE.MeshStandardMaterial({ name: 'k75_knob_top', color: 0xc9ccd1, roughness: 0.25, metalness: 0.9 }),
  };
  const add = (geo, m, pos) => {
    const mesh = new THREE.Mesh(stripUv(geo), m);
    mesh.position.set(...pos);
    kb.add(mesh);
    return mesh;
  };
  const u = 0.019, w = 16 * u, d = 6.25 * u, caseH = 0.016;
  const x0 = -w / 2, z0 = -d / 2;
  add(new RoundedBoxGeometry(w + 0.02, caseH, d + 0.02, 2, 0.005), M.case, [0, caseH / 2, 0]);
  add(new THREE.BoxGeometry(w + 0.004, 0.002, d + 0.004), M.plate, [0, caseH + 0.001, 0]);
  const rowZ = (r) => z0 + (r + (r > 0 ? 0.25 : 0) + 0.5) * u;
  K75.forEach(([x, widths, darks], r) => widths.forEach((n, i) => {
    if (n < 0) { x -= n; return; }
    const cx = x0 + (x + n / 2) * u, cz = rowZ(r), dark = darks.includes(i);
    const accent = M.accent && K75_ACCENT.some(([ar, ai]) => ar === r && ai === i);
    add(new RoundedBoxGeometry(n * u - 0.0028, 0.009, u - 0.0028, 1, 0.0015), accent ? M.accent : dark ? M.dark : M.light, [cx, caseH + 0.0065, cz]);
    add(new THREE.BoxGeometry(0.0034, 0.0004, 0.0022), dark ? M.inkLight : M.inkDark, [cx - (n * u) / 2 + 0.0055, caseH + 0.0112, cz - u / 2 + 0.0055]);
    x += n;
  }));
  // The knob sits at the end of the F-row, where the 75% layout leaves one unit free.
  add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.014, 28), M.knob, [x0 + 15.5 * u, caseH + 0.008, rowZ(0)]);
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.0006, 24), M.silver, [x0 + 15.5 * u, caseH + 0.0153, rowZ(0)]);
  return kb;
}
