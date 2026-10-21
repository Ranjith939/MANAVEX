// MANAVEX technology studio — the room the website is set in.
// Built only from three.js primitives; no existing model is reused.
//
// Units are metres. The visitor enters at +z and faces the project wall at z = -6.
// Names matter: studio/static/studio/js/scene.js finds these nodes at runtime.
//   proj_screen_0..5        wall monitors, a 2 × 3 grid in steel frames (wall_layout.json; textures at runtime)
//   desk_k / desk_screen_k  workstations 0..4 (Jaswant, Ranjith, sumant, Charith, Vignesh);
//                           desk_0 holds tools/desk-model's desk.glb, with no screen/frame/led nodes (no desk has a lamp)
//   desk_screen2_k          second screen (Sumant: the second curved monitor; Charith)
//   led_desk_k              under-desk strip, recoloured per person
//   chair_k                 desk chair; the site rolls it back at that desk
//   spin_k                  props the site rotates
//   cradle_l / cradle_r     Newton's cradle end balls the site swings (Ranjith)
//   board_screen            roadmap board beside the last desk (all projects)
//   window_view             night city behind the right-wall windows
//   wall_art                the project wall's printed design (wall_art.py → wall-art.webp, applied at runtime)
//   wall_logo               MANAVEX letters on the project wall (added by blender/studio.py)
//   neon_sign               MANAVEX neon on the left wall
//   sketch_0..1             Ranjith's 3D-design sketches
//   desk_screen2_1          Ranjith's second monitor
//   laptop_screen           Jaswant's MacBook screen (screenshot applied at runtime)
//   table_screen_0..5       laptops on the meeting table, each cabled to (and mirroring) proj_screen_k
//   ai_kiosk / ai_screen / ai_ring
//   exit_door / exit_glow
// Screen sizes here must match SCREEN_SIZE in scene.js.
import fs from 'fs';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { buildCar } from './carModel.js';
import { buildKeyboard, buildMouse, buildMechKeyboard, buildClearMouse, buildOfficeMouse, build75Keyboard } from './peripheralsModel.js';
import { buildIotKit } from './iotModel.js';
import { buildLaptop, buildSilverLaptop } from './laptopModel.js';
import { buildCupHolder } from './drinkModel.js';
import { buildCradle } from './cradleModel.js';
import { buildMotoFigurine } from './motoModel.js';
import { buildCharger } from './chargerModel.js';
import { buildTank } from './tankModel.js';
import { buildCoffeeMachine } from './coffeeModel.js';

export const ROOM = { w: 15, h: 4.2, back: -6, front: 9 };
// The project wall's design, shared with blender/studio.py and wall_art.py.
export const WALL = JSON.parse(fs.readFileSync(new URL('./wall_layout.json', import.meta.url), 'utf8'));
// Monitor groups: centred on their steel frame, which sits on the mural (5 mm off the wall).
export const WALL_MONITORS = WALL.monitors.map(([x, y]) => ({ x, y, z: ROOM.back + 0.005 + WALL.monitor.frameDepth / 2 }));
// Windows in the right wall (x = ROOM.w / 2): z ranges, sill and head heights.
export const WINDOWS = [[-4.8, -2.8], [-1.8, 0.2]];
const SILL = 0.85, HEAD = 3.0;
export const DESKS = [
  { x: -4.7, z: 1.9 },
  { x: -2.35, z: 1.15 },
  { x: 0, z: 0.9 },
  { x: 2.35, z: 1.15 },
  { x: 4.7, z: 1.9 },
];

export class StudioModel {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'studio';
    this.mats = {};
    this.#materials();
    this.#room();
    this.#projectWall();
    DESKS.forEach((d, k) => this.#desk(d, k));
    this.#meetingTable();
    this.#kiosk();
    this.#exit();
    this.#neonSign();
    this.#windows();
    this.#dressing();
  }

  // ---------------------------------------------------------------- helpers
  #mat(name, color, o = {}) {
    const m = new THREE.MeshStandardMaterial({ name, color, roughness: 0.6, metalness: 0, ...o });
    this.mats[name] = m;
    return m;
  }

  #glow(name, color, intensity = 2) {
    return this.#mat(name, 0x000000, { emissive: new THREE.Color(color), emissiveIntensity: intensity, roughness: 1 });
  }

  #mesh(geo, mat, parent, pos = [0, 0, 0], rot = [0, 0, 0], name = '') {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    if (name) m.name = name;
    parent.add(m);
    return m;
  }

  #box(w, h, d, mat, parent, pos, rot, name) {
    return this.#mesh(new THREE.BoxGeometry(w, h, d), mat, parent, pos, rot, name);
  }

  #rbox(w, h, d, r, mat, parent, pos, rot, name) {
    return this.#mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat, parent, pos, rot, name);
  }

  #cyl(rt, rb, h, mat, parent, pos, rot, name, seg = 24) {
    return this.#mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, parent, pos, rot, name);
  }

  // A cable through the given points (desk-local or group-local), as a thin tube.
  #cable(parent, pts, r = 0.005) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    return this.#mesh(new THREE.TubeGeometry(curve, 40, r, 6), this.mats.plastic_dark, parent);
  }

  #screen(w, h, parent, pos, rot, name) {
    // Placeholder surface; the site swaps in a canvas texture.
    return this.#mesh(new THREE.PlaneGeometry(w, h), this.mats.screen, parent, pos, rot, name);
  }

  // Bezel + screen in their own frame, so the screen always sits just in
  // front of the bezel along its (rotated) normal.
  #monitor(parent, w, h, pos, rot, name, bezel = 0.015, depth = 0.025) {
    const g = new THREE.Group();
    g.position.set(...pos);
    g.rotation.set(...rot);
    parent.add(g);
    this.#rbox(w + bezel * 2, h + bezel * 2, depth, Math.min(0.006, depth / 3), this.mats.bezel, g, [0, 0, 0]);
    this.#screen(w, h, g, [0, 0, depth / 2 + 0.0015], undefined, name);
    return g;
  }

  // A curved monitor (radius R, edges toward the viewer at +z): bezel and screen are
  // bent around a vertical axis R in front of the panel, keeping the screen's UVs.
  #curvedMonitor(parent, w, h, pos, rot, name, R = 1.0, bezel = 0.015, depth = 0.025) {
    const g = new THREE.Group();
    g.position.set(...pos);
    g.rotation.set(...rot);
    parent.add(g);
    const bend = (geo) => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = p.getX(i) / R, r = R - p.getZ(i);
        p.setXYZ(i, r * Math.sin(a), p.getY(i), R - r * Math.cos(a));
      }
      geo.computeVertexNormals();
      return geo;
    };
    this.#mesh(bend(new THREE.BoxGeometry(w + bezel * 2, h + bezel * 2, depth, 32, 1, 1)), this.mats.bezel, g);
    this.#mesh(bend(new THREE.PlaneGeometry(w, h, 32, 1).translate(0, 0, depth / 2 + 0.0015)), this.mats.screen, g, undefined, undefined, name);
    this.#rbox(0.12, 0.1, 0.03, 0.006, this.mats.bezel, g, [0, 0, -depth / 2 - 0.012]); // VESA mount
    return g;
  }

  // -------------------------------------------------------------- materials
  #materials() {
    this.#mat('floor', 0x16181b, { roughness: 0.38, metalness: 0.1 });
    this.#mat('wall', 0x1d2024, { roughness: 0.92 });
    this.#mat('wall_feature', 0x121417, { roughness: 0.85 });
    this.#mat('wall_art', 0x0b0c0e, { roughness: 0.9 });
    this.#mat('wall_frame', 0x14171b, { roughness: 0.5, metalness: 0.5 });
    this.#mat('frame_rim', 0x5c636c, { roughness: 0.35, metalness: 0.85 });
    this.#mat('ceiling', 0x101113, { roughness: 1 });
    this.#mat('rug', 0x24272c, { roughness: 1 });
    this.#mat('bezel', 0x0b0c0e, { roughness: 0.35, metalness: 0.4 });
    this.#mat('screen', 0x05070a, { roughness: 0.2, emissive: new THREE.Color(0x0b1a22), emissiveIntensity: 1 });
    this.#mat('desk_top', 0x3a3229, { roughness: 0.55 });
    this.#mat('desk_frame', 0x1a1c1f, { roughness: 0.4, metalness: 0.6 });
    this.#mat('metal', 0x8a8f96, { roughness: 0.3, metalness: 0.9 });
    this.#mat('chair', 0x202226, { roughness: 0.8 });
    this.#mat('chair_mesh', 0x2d3036, { roughness: 0.95 });
    this.#mat('plastic_dark', 0x141518, { roughness: 0.5 });
    this.#mat('plastic_light', 0xd9d6cf, { roughness: 0.55 });
    this.#mat('paper', 0xe8e3d8, { roughness: 0.95 });
    this.#mat('board', 0xf1efe9, { roughness: 0.4 });
    this.#mat('pcb', 0x1f5c3a, { roughness: 0.5 });
    this.#mat('copper', 0xb87333, { roughness: 0.35, metalness: 0.9 });
    this.#mat('wood', 0x5a4632, { roughness: 0.7 });
    this.#mat('plant', 0x2f5a35, { roughness: 0.6, side: THREE.DoubleSide });
    this.#mat('plant_dark', 0x1f4128, { roughness: 0.6, side: THREE.DoubleSide });
    this.#mat('soil', 0x1a1410, { roughness: 1 });
    this.#mat('blind', 0xb3b1aa, { roughness: 0.5, metalness: 0.3 });
    this.#mat('alu', 0x2a2d31, { roughness: 0.35, metalness: 0.7 });
    this.#mat('skirting', 0x141619, { roughness: 0.5 });
    this.#mat('red', 0x9c1d18, { roughness: 0.35 });
    this.#mat('pot', 0x2b2b2e, { roughness: 0.9 });
    this.#mat('mug', 0xc9c3b6, { roughness: 0.4 });
    this.#mat('sticky_a', 0xf2c94c, { roughness: 0.9 });
    this.#mat('sticky_b', 0x6fcf97, { roughness: 0.9 });
    this.#mat('sticky_c', 0xeb8a6b, { roughness: 0.9 });
    this.#mat('sticky_d', 0x7fb2f0, { roughness: 0.9 });
    this.#mat('model_print', 0xd8d2c4, { roughness: 0.5, flatShading: true });
    this.#mat('cable_light', 0xbfc3c8, { roughness: 0.5 });
    this.#mat('oak', 0xb48a5a, { roughness: 0.6 });
    this.#mat('book_cream', 0xd9c79a, { roughness: 0.85 });
    this.#mat('book_green', 0x55603a, { roughness: 0.7 });
    this.#mat('book_black', 0x24252a, { roughness: 0.6 });
    this.#mat('book_rust', 0x9a4a2c, { roughness: 0.7 });
    this.#mat('book_orange', 0xb8692c, { roughness: 0.7 });
    this.#mat('book_rose', 0xc4a6a0, { roughness: 0.85 });
    this.#mat('book_blue', 0x9cb3c0, { roughness: 0.85 });
    this.#mat('book_gold', 0xc2a058, { roughness: 0.35, metalness: 0.7 });
    this.#mat('tulip_a', 0x6e2950, { roughness: 0.6 });
    this.#mat('tulip_b', 0xd9a52e, { roughness: 0.6 });
    this.#mat('tulip_c', 0xa8336b, { roughness: 0.6 });
    this.#glow('led_warm', 0xffb46b, 2.2);
    this.#glow('cove_warm', 0xffa860, 2.4);
    this.#glow('led_cool', 0x6fd3ff, 2.4);
    this.#glow('ceil_panel', 0xfff3e0, 1.6);
    this.#glow('rack_led_g', 0x4cff9a, 3);
    this.#glow('rack_led_a', 0xffb347, 3);
    this.#glow('ai_glow', 0x7cf0ff, 3);
    this.#glow('exit_light', 0xfff6e8, 4);
    this.#glow('gpu_glow', 0x9b7bff, 2.5);
  }

  // ------------------------------------------------------------------- room
  #room() {
    const { w, h, back, front } = ROOM;
    const d = front - back;
    const cz = (front + back) / 2;
    const M = this.mats;
    const g = new THREE.Group();
    g.name = 'room';
    this.group.add(g);

    this.#box(w, 0.1, d, M.floor, g, [0, -0.05, cz], undefined, 'floor');
    this.#box(w, 0.1, d, M.ceiling, g, [0, h + 0.05, cz]);
    this.#box(w, h, 0.2, M.wall, g, [0, h / 2, back - 0.1]);
    this.#box(0.2, h, d, M.wall, g, [-w / 2 - 0.1, h / 2, cz]);
    // Right wall, built around its openings: the windows ([z0, z1], sill, head) and the doorway.
    const seg = (z0, z1, y0, y1) => this.#box(0.2, y1 - y0, z1 - z0, M.wall, g, [w / 2 + 0.1, (y0 + y1) / 2, (z0 + z1) / 2]);
    let z = back;
    for (const [a, b, y0, y1] of [...WINDOWS.map(([a, b]) => [a, b, SILL, HEAD]), [2.6, 3.9, 0, 2.5]]) {
      seg(z, a, 0, h);
      if (y0 > 0) seg(a, b, 0, y0);
      seg(a, b, y1, h);
      z = b;
    }
    seg(z, front, 0, h);
    this.#box(w, h, 0.2, M.wall, g, [0, h / 2, front + 0.1]);

    // Skirting on the walls without an LED strip (front, and right around the doorway).
    this.#box(w, 0.09, 0.015, M.skirting, g, [0, 0.045, front - 0.008]);
    [[back + 0.12, 2.6], [3.9, front]].forEach(([a, b]) => this.#box(0.015, 0.09, b - a, M.skirting, g, [w / 2 - 0.008, 0.045, (a + b) / 2]));

    // The project wall's printed design (wall_art: the site maps wall-art.webp onto it;
    // its own dark material keeps it from glowing in the bake).
    this.#mesh(new THREE.PlaneGeometry(w, h), M.wall_art, g, [0, h / 2, back + 0.005], undefined, 'wall_art');

    // Warm cove light round the project wall, as in its design: the skirting strip, a
    // line along the top and one down the right edge (cove_warm; the left wall's
    // skirting keeps led_warm, which the site turns into its RGB strip).
    const { top: coveTop, rightX } = WALL.cove;
    this.#box(w - 0.4, 0.02, 0.02, M.cove_warm, g, [0, 0.04, back + 0.12]);
    this.#box(w - 0.2, 0.02, 0.03, M.cove_warm, g, [0, coveTop, back + 0.02]);
    this.#box(0.02, coveTop - 0.06, 0.03, M.cove_warm, g, [rightX, (coveTop + 0.06) / 2, back + 0.02]);
    this.#box(0.02, 0.02, d - 0.4, M.led_warm, g, [-w / 2 + 0.03, 0.04, cz]);

    // Ceiling: beams and light panels.
    for (let z = back + 1.5; z < front; z += 3) this.#box(w, 0.18, 0.12, M.desk_frame, g, [0, h - 0.09, z]);
    const panels = [[-3.5, -3], [0, -3], [3.5, -3], [-3.5, 1.5], [0, 1.5], [3.5, 1.5], [-2, 5.5], [2, 5.5]];
    panels.forEach(([x, z]) => {
      this.#box(1.7, 0.05, 0.5, M.desk_frame, g, [x, h - 0.03, z]);
      this.#box(1.6, 0.02, 0.4, M.ceil_panel, g, [x, h - 0.06, z]);
    });

    // Ceiling services: square AC diffusers between the light panels, smoke detectors.
    [[-1.75, -0.8], [1.75, -0.8], [-1.75, 3.6], [1.75, 3.6], [0, 6.8]].forEach(([x, z]) => {
      this.#box(0.6, 0.02, 0.6, M.plastic_light, g, [x, h - 0.01, z]);
      for (let i = 0; i < 4; i++) this.#box(0.5 - i * 0.12, 0.012, 0.5 - i * 0.12, M.desk_frame, g, [x, h - 0.022 - i * 0.004, z]);
    });
    [[-5, -1], [5, -1], [-5, 6], [5, 6], [0, 2.9]].forEach(([x, z]) => {
      this.#cyl(0.055, 0.06, 0.03, M.plastic_light, g, [x, h - 0.015, z], undefined, '', 32);
      this.#cyl(0.006, 0.006, 0.004, M.rack_led_g, g, [x + 0.03, h - 0.032, z]);
    });

    // Rug under the workstation arc.
    this.#mesh(new THREE.CircleGeometry(5.6, 64, Math.PI * 0.05, Math.PI * 0.9), M.rug, g, [0, 0.004, 4.6], [-Math.PI / 2, 0, Math.PI]);
  }

  // ----------------------------------------------------------- project wall
  // The monitor grid (wall_layout.json), as in the wall's design: each monitor in a
  // recessed steel frame with a light metal rim, mounted flush on the wall.
  #projectWall() {
    const M = this.mats;
    const { screen: [sw, sh], bezel, frame: [fw, fh], frameDepth: fd } = WALL.monitor;
    const r = 0.012, bd = 0.03;
    WALL_MONITORS.forEach(({ x, y, z }, k) => {
      const g = new THREE.Group();
      g.name = `proj_${k}`;
      g.position.set(x, y, z);
      this.group.add(g);
      this.#box(fw, fh, fd, M.wall_frame, g, [0, 0, 0]);
      [[fw, r, 0, fh / 2 - r / 2], [fw, r, 0, r / 2 - fh / 2], [r, fh - 2 * r, r / 2 - fw / 2, 0], [r, fh - 2 * r, fw / 2 - r / 2, 0]]
        .forEach(([w, h, px, py]) => this.#box(w, h, 0.004, M.frame_rim, g, [px, py, fd / 2 + 0.002]));
      this.#rbox(sw + 2 * bezel, sh + 2 * bezel, bd, 0.006, M.bezel, g, [0, 0, fd / 2 + bd / 2]);
      this.#screen(sw, sh, g, [0, 0, fd / 2 + bd + 0.0015], undefined, `proj_screen_${k}`);
    });
  }

  // ------------------------------------------------------------- workstation
  #desk({ x, z }, k) {
    const M = this.mats;
    const g = new THREE.Group();
    g.name = `desk_${k}`;
    g.position.set(x, 0, z);
    // Turn a little toward the wall's centre, mission-control style.
    g.rotation.y = Math.atan2(x, z + 9) * 0.9;
    this.group.add(g);
    // Jaswant's desk, monitors and props are the photo-built tools/desk-model/build/desk.glb,
    // which blender/studio.py imports into this group; the chair and #jaswant's props are built here.
    // Monitor power and data, over the back edge and down to a floor box.
    const top0 = k === 0 ? 0.753 : 0.75;
    const bx = k === 0 ? 0.3 : 0.05;
    this.#cable(g, [[bx, top0 + 0.04, -0.3], [bx + 0.08, top0 + 0.01, -0.39], [bx + 0.12, top0 - 0.06, -0.43], [bx + 0.16, 0.35, -0.45], [bx + 0.2, 0.02, -0.5], [bx + 0.45, 0.006, -0.62]]);
    this.#cable(g, [[bx - 0.06, top0 + 0.03, -0.31], [bx + 0.04, top0 + 0.005, -0.4], [bx + 0.1, top0 - 0.07, -0.44], [bx + 0.14, 0.3, -0.46], [bx + 0.19, 0.02, -0.52], [bx + 0.43, 0.006, -0.63]], 0.0035);
    this.#rbox(0.16, 0.05, 0.09, 0.01, this.mats.plastic_dark, g, [bx + 0.5, 0.025, -0.64]); // floor power box
    if (k === 0) {
      this.#chair(g, k);
      return this.#jaswant(g);
    }

    const top = 0.75;
    const W = k === 1 ? 1.9 : 1.6;
    this.#rbox(W, 0.045, 0.8, 0.01, M.desk_top, g, [0, top - 0.022, 0]);
    [-1, 1].forEach((s) => {
      const lx = s * (W / 2 - 0.08);
      this.#box(0.05, top - 0.05, 0.05, M.desk_frame, g, [lx, (top - 0.05) / 2, 0]);
      this.#box(0.06, 0.03, 0.72, M.desk_frame, g, [lx, 0.015, 0]);
      this.#box(0.05, 0.04, 0.7, M.desk_frame, g, [lx, top - 0.065, 0]);
    });
    this.#box(W - 0.2, 0.32, 0.02, M.desk_frame, g, [0, top - 0.25, -0.34]);
    this.#box(W - 0.1, 0.012, 0.012, M.led_cool, g, [0, top - 0.055, 0.38], undefined, `led_desk_${k}`);

    // Primary monitor on a stand, facing +z (the chair); Sumant has two curved ones (#sumant).
    const mw = k === 1 ? 1.0 : 0.66;
    const mh = 0.38;
    const my = top + 0.36;
    if (k !== 2) {
      this.#cyl(0.012, 0.012, 0.3, M.metal, g, [0, top + 0.15, -0.26]);
      this.#rbox(0.22, 0.012, 0.16, 0.004, M.metal, g, [0, top + 0.006, -0.26]);
      this.#monitor(g, mw, mh, [0, my, -0.24], [-0.06, 0, 0], `desk_screen_${k}`);
    }

    // Ranjith's keyboard and mouse are modelled from photos (see #ranjith).
    // (Everyone else's keyboard and mouse are built in their own method below.)
    this.#chair(g, k);

    // (Each desk's tablet, with the member's photo, is added at runtime by scene.js.)

    [null, this.#ranjith, this.#sumant, this.#charith, this.#vignesh][k].call(this, g, top, W);
  }

  #chair(parent, k) {
    const M = this.mats;
    const c = new THREE.Group();
    c.name = `chair_${k}`; // scene.js rolls it back while the camera is at this desk
    c.position.set(0.05, 0, 0.78);
    c.rotation.y = Math.PI + (k - 2) * 0.12;
    // Sumant's sits pulled out to the left and turned a little, so from his desk camera
    // the hoodie's print on it and everything on the desk are all in clear view (it does
    // not roll back at his desk: scene.js).
    if (k === 2) {
      c.position.x -= 0.35;
      c.rotation.y -= 0.2;
    }
    parent.add(c);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      this.#box(0.3, 0.03, 0.045, M.plastic_dark, c, [Math.cos(a) * 0.15, 0.07, Math.sin(a) * 0.15], [0, -a, 0]);
      // Twin-wheel caster: a fork under the leg tip and two wheels either side of it.
      const cx = Math.cos(a) * 0.29, cz = Math.sin(a) * 0.29;
      this.#box(0.02, 0.03, 0.03, M.plastic_dark, c, [cx, 0.05, cz], [0, -a, 0]);
      [-1, 1].forEach((sd) => {
        const ox = -Math.sin(a) * 0.014 * sd, oz = Math.cos(a) * 0.014 * sd;
        this.#cyl(0.022, 0.022, 0.012, M.plastic_dark, c, [cx + ox, 0.022, cz + oz], [0, -a, Math.PI / 2], '', 16);
      });
    }
    this.#cyl(0.025, 0.025, 0.36, M.metal, c, [0, 0.27, 0]);
    this.#cyl(0.036, 0.04, 0.13, M.plastic_dark, c, [0, 0.15, 0], undefined, '', 24); // gas-lift sleeve
    this.#box(0.04, 0.12, 0.03, M.desk_frame, c, [0, 1.2, -0.3], [-0.12, 0, 0]); // headrest stem
    this.#rbox(0.3, 0.13, 0.06, 0.025, M.chair, c, [0, 1.3, -0.32], [-0.18, 0, 0]);
    this.#rbox(0.5, 0.08, 0.48, 0.03, M.chair, c, [0, 0.48, 0]);
    this.#rbox(0.46, 0.62, 0.05, 0.02, M.chair, c, [0, 0.86, -0.25], [-0.12, 0, 0]);
    this.#rbox(0.4, 0.54, 0.02, 0.01, M.chair_mesh, c, [0, 0.86, -0.22], [-0.12, 0, 0]);
    this.#box(0.05, 0.3, 0.05, M.desk_frame, c, [0, 0.62, -0.26], [-0.1, 0, 0]);
    [-1, 1].forEach((s) => {
      this.#box(0.03, 0.2, 0.03, M.desk_frame, c, [s * 0.25, 0.6, 0]);
      this.#rbox(0.06, 0.03, 0.26, 0.01, M.chair, c, [s * 0.25, 0.71, 0.01]);
    });
  }

  // ---------------------------------------------------- per-person dressing
  // Jaswant — the studio's own gold MacBook Air, white keyboard, mouse and IoT kit,
  // scattered over desk.glb's free spots (its local frame: desk top at 0.753, chair toward +z).
  #jaswant(g) {
    const top = 0.753;
    const place = (o, x, z, yaw, scale = 1) => {
      o.position.set(x, top, z);
      o.rotation.y = yaw;
      o.scale.setScalar(scale);
      g.add(o);
    };
    place(buildLaptop({ screenName: 'laptop_screen' }), 0.04, 0.12, -0.21); // centre front, where the photo's laptop sat
    place(buildIotKit(), -0.45, 0.225, 0.08, 0.9); // front left, by the wallet
    place(buildKeyboard(), 0.43, 0.14, -0.22); // angled, right of the laptop
    place(buildMouse(), 0.665, 0.19, -0.4);
    place(buildCar(), 0.8, 0.28, Math.PI + 0.5, 1 / 24); // where the photo's blue toy car sat
  }

  // Ranjith — CTO, full-stack, 3D: ultrawide, a Newton's cradle, sketches, a desktop printer,
  // a black RGB mechanical keyboard, a clear mouse, a motorcycle figurine, a model tank, a
  // supercharged muscle car and a Diet Coke in a cup holder clamped to the desk's front edge.
  #ranjith(g, top, W) {
    const M = this.mats;
    const kb = buildMechKeyboard();
    kb.position.set(0, top, 0.12);
    g.add(kb);
    const mouse = buildClearMouse();
    mouse.position.set(0.32, top, 0.13);
    mouse.rotation.y = -0.1;
    g.add(mouse);
    // Front-right, nose (local +x) pointed at the chair (#chair, at 0.05, 0.78).
    const moto = buildMotoFigurine();
    moto.position.set(0.68, top, 0.24);
    moto.rotation.y = Math.atan2(-(0.78 - 0.24), 0.05 - 0.68);
    g.add(moto);
    // A 1:18 supercharged muscle car under the ultrawide, right of the keyboard,
    // three-quarters on to the desk camera with its nose to the left.
    const charger = buildCharger();
    charger.position.set(0.3, top, -0.12);
    charger.rotation.y = Math.atan2(-0.8, -0.6);
    charger.scale.setScalar(1 / 18);
    g.add(charger);
    // A 1:40 model tank front-left, in front of the sketches, gun turned toward the desk camera.
    const tank = buildTank();
    tank.position.set(-0.6, top + 0.005, 0.315); // its track loop dips 5 mm below its origin
    tank.rotation.y = -0.25;
    g.add(tank);
    const cup = buildCupHolder(); // clamped to the front edge near the right corner
    cup.position.set(0.82, top, 0.4);
    cup.rotation.y = -Math.PI / 2; // clamp's outward +x → desk front (+z)
    cup.getObjectByName('diet_coke').rotation.y = Math.PI / 2; // wordmark still toward the chair
    g.add(cup);
    const cradle = buildCradle(); // where the turntable was, end balls swing (scene.js)
    cradle.position.set(0.62, top, -0.05);
    cradle.rotation.y = -0.25;
    g.add(cradle);
    // Two sheets of 3D-design sketches; the site draws them (screens.js "sketch").
    [[-0.55, 0.002, 0.1, 0.25], [-0.5, 0.006, 0.14, 0.05]].forEach(([x, y, z, yaw], i) => {
      this.#box(0.3, 0.004, 0.21, M.paper, g, [x, top + y, z], [0, yaw, 0]);
      this.#mesh(new THREE.PlaneGeometry(0.29, 0.2), M.screen, g, [x, top + y + 0.0025, z], [-Math.PI / 2, 0, yaw], `sketch_${i}`);
    });
    // A second, 16:9 monitor on a pole arm above the ultrawide (screen: desk_screen2_1).
    this.#cyl(0.014, 0.014, 0.8, M.metal, g, [0, top + 0.4, -0.34]);
    this.#box(0.05, 0.05, 0.08, M.desk_frame, g, [0, top + 0.77, -0.29]);
    this.#monitor(g, 0.6, 0.3375, [0, top + 0.77, -0.24], [-0.14, 0, 0], 'desk_screen2_1');
    const p = new THREE.Group();
    p.position.set(-W / 2 - 0.38, 0, -0.1);
    g.add(p);
    this.#box(0.5, 0.65, 0.5, M.plastic_dark, p, [0, 0.325, 0]);
    this.#box(0.42, 0.45, 0.44, M.wall_feature, p, [0, 0.36, 0.04]);
    this.#box(0.3, 0.012, 0.3, M.pcb, p, [0, 0.2, 0.04]);
    this.#mesh(new THREE.ConeGeometry(0.05, 0.12, 8), M.model_print, p, [0, 0.27, 0.04]);
    this.#box(0.4, 0.015, 0.015, M.led_warm, p, [0, 0.58, 0.26]);
  }

  // Sumant — reliability & security: two curved monitors, the laptop (security key beside it) in
  // the middle, a server rack with the network switch on top; the NAS and the Wi-Fi testing kit
  // are Blender props (blender/studio.py PROPS).
  #sumant(g, top, W) {
    const M = this.mats;
    const r = new THREE.Group();
    r.position.set(W / 2 + 0.42, 0, -0.1);
    r.rotation.y = -0.2;
    g.add(r);
    this.#box(0.56, 1.3, 0.6, M.plastic_dark, r, [0, 0.65, 0]);
    for (let u = 0; u < 7; u++) {
      const y = 0.18 + u * 0.16;
      this.#box(0.5, 0.12, 0.02, M.bezel, r, [0, y, 0.305]);
      for (let l = 0; l < 4; l++) {
        const mat = (u + l) % 5 === 0 ? M.rack_led_a : M.rack_led_g;
        this.#box(0.014, 0.014, 0.006, mat, r, [-0.2 + l * 0.03, y, 0.318]);
      }
    }
    // Dual curved monitors on their own stands, turned a little toward the chair.
    [-1, 1].forEach((s, i) => {
      const x = s * 0.355;
      this.#cyl(0.012, 0.012, 0.36, M.metal, g, [x, top + 0.18, -0.29]);
      this.#rbox(0.22, 0.012, 0.16, 0.004, M.metal, g, [x, top + 0.006, -0.28]);
      this.#curvedMonitor(g, 0.66, 0.38, [x, top + 0.42, -0.22], [-0.06, -s * 0.12, 0], i ? 'desk_screen2_2' : 'desk_screen_2');
    });
    // A silver 15.6" laptop in the middle (lid clear of the monitors), a plain full-size
    // mechanical keyboard in front of it and a black wireless mouse (peripheralsModel.js).
    const lp = buildSilverLaptop({ open: 0.25, screenName: 'laptop_screen_2' });
    lp.position.set(0, top, 0.0);
    g.add(lp);
    const kb = buildMechKeyboard({ plain: true });
    kb.position.set(0, top, 0.235);
    g.add(kb);
    const ms = buildOfficeMouse();
    ms.position.set(0.31, top, 0.24);
    ms.rotation.y = -0.12;
    g.add(ms);
    this.#rbox(0.05, 0.008, 0.018, 0.003, M.metal, g, [0.215, top + 0.004, 0.07], [0, 0.3, 0]); // security key, by the laptop
    this.#cyl(0.006, 0.006, 0.01, M.led_warm, g, [0.229, top + 0.01, 0.066]);
    // Network switch on top of the rack, ports and LEDs to the front.
    this.#box(0.44, 0.045, 0.3, M.desk_frame, r, [0, 1.3225, 0.12]);
    for (let i = 0; i < 6; i++) this.#box(0.03, 0.016, 0.004, M.rack_led_g, r, [-0.15 + i * 0.06, 1.325, 0.272]);
  }

  // Charith — AI/ML lead: dual screens (one portrait), GPU tower, research notes, and a grey
  // laptop, a two-tone 75% keyboard and a light-grey mouse (laptopModel.js, peripheralsModel.js).
  #charith(g, top, W) {
    const M = this.mats;
    this.#cyl(0.012, 0.012, 0.3, M.metal, g, [0.58, top + 0.15, -0.24]);
    this.#rbox(0.18, 0.012, 0.14, 0.004, M.metal, g, [0.58, top + 0.006, -0.24]);
    this.#monitor(g, 0.24, 0.43, [0.6, top + 0.4, -0.2], [-0.04, -0.4, 0], 'desk_screen2_3');
    const t = new THREE.Group();
    t.position.set(-W / 2 - 0.3, 0, -0.05);
    g.add(t);
    this.#rbox(0.24, 0.52, 0.5, 0.01, M.plastic_dark, t, [0, 0.26, 0]);
    this.#box(0.004, 0.42, 0.4, M.gpu_glow, t, [0.122, 0.27, 0]);
    for (let i = 0; i < 4; i++) this.#box(0.22, 0.012, 0.3, M.paper, g, [-0.5, top + 0.006 + i * 0.012, 0.0], [0, 0.1 * i, 0]);
    // Laptop front-left of centre (between the notes and the neural sculpture, its lid clear of
    // the monitor), the keyboard in front of it, the mouse to its right, short of the GPU stand.
    const lp = buildSilverLaptop({ finish: 'grey', screenName: 'laptop_screen_3' });
    lp.position.set(-0.1, top, 0.05);
    g.add(lp);
    const kb = build75Keyboard();
    kb.position.set(0.08, top, 0.27);
    g.add(kb);
    const ms = buildOfficeMouse({ color: 0xb4b7bc });
    ms.position.set(0.33, top, 0.29);
    ms.rotation.y = -0.1;
    g.add(ms);
  }

  // Vignesh — agentic AI & chatbots: monitor, a dark 75% keyboard with cyan accents and a
  // graphite mouse, a voice-assistant puck, and the team's roadmap board beside the last desk.
  #vignesh(g, top, W) {
    const M = this.mats;
    this.#roadmapBoard(g, W);
    const kb = build75Keyboard({ theme: 'midnight' });
    kb.position.set(0, top, 0.13);
    g.add(kb);
    const ms = buildOfficeMouse({ color: 0x2a2d33 });
    ms.position.set(0.24, top, 0.12);
    ms.rotation.y = -0.1;
    g.add(ms);
    this.#cyl(0.07, 0.08, 0.12, M.plastic_light, g, [0.6, top + 0.06, -0.12], undefined, '', 32);
    const ring = new THREE.Group();
    ring.name = 'spin_4';
    ring.position.set(0.6, top + 0.122, -0.12);
    g.add(ring);
    this.#mesh(new THREE.TorusGeometry(0.068, 0.006, 8, 48), M.ai_glow, ring, [0, 0, 0], [Math.PI / 2, 0, 0]);
    this.#mesh(new THREE.TorusGeometry(0.08, 0.012, 8, 24, Math.PI), M.plastic_dark, g, [0.35, top + 0.02, 0.2], [-Math.PI / 2, 0, 0.4]);
  }

  // Sticky-note roadmap on a stand, to the desk's right, angled toward its chair.
  #roadmapBoard(g, W) {
    const M = this.mats;
    const b = new THREE.Group();
    b.position.set(W / 2 + 0.55, 0, -0.15);
    b.rotation.y = -0.45;
    g.add(b);
    [-0.5, 0.5].forEach((s) => {
      this.#box(0.035, 1.75, 0.035, M.desk_frame, b, [s * 0.95, 0.875, 0]);
      this.#box(0.035, 0.03, 0.5, M.desk_frame, b, [s * 0.95, 0.02, 0]);
    });
    this.#box(1.05, 0.75, 0.025, M.board, b, [0, 1.3, 0]);
    // The site draws every project onto this face as sticky notes (screens.js "board").
    this.#screen(1.0, 0.7, b, [0, 1.3, 0.02], undefined, 'board_screen'); // in front of the posts
  }

  // ------------------------------------------------------------- neon sign
  // MANAVEX in neon on the left wall, on a dark backing board (neon_sign: the
  // site draws the tubes and their glow).
  #neonSign() {
    const M = this.mats;
    const g = new THREE.Group();
    g.position.set(-ROOM.w / 2 + 0.03, 2.25, 4.2);
    g.rotation.y = Math.PI / 2;
    this.group.add(g);
    this.#rbox(1.75, 0.62, 0.03, 0.01, M.plastic_dark, g, [0, 0, 0]);
    this.#screen(1.7, 0.57, g, [0, 0, 0.017], undefined, 'neon_sign');
    [-0.75, 0.75].forEach((x) => this.#cyl(0.012, 0.012, 0.04, M.metal, g, [x, 0.24, 0.035], [Math.PI / 2, 0, 0]));
  }

  // ---------------------------------------------------------- meeting table
  // A long table between the desks and the project wall: one laptop per wall
  // monitor, each cabled over the table's back edge and across the floor to a
  // floor box under its monitor's column. Papers, a notebook and pens between them.
  #meetingTable() {
    const M = this.mats;
    const Z = -2.7, L = 3.4, D = 1.2, top = 0.75;
    const g = new THREE.Group();
    g.name = 'meeting_table';
    g.position.set(0, 0, Z);
    this.group.add(g);
    this.#rbox(L, 0.04, D, 0.012, M.desk_top, g, [0, top - 0.02, 0]);
    [-1.25, 1.25].forEach((x) => {
      this.#box(0.08, top - 0.06, 0.8, M.desk_frame, g, [x, (top - 0.04) / 2, 0]); // panel leg
      this.#box(0.1, 0.02, 1.0, M.desk_frame, g, [x, 0.01, 0]); // foot
    });
    this.#box(2.4, 0.08, 0.04, M.desk_frame, g, [0, top - 0.1, 0]); // stretcher

    const laptopZ = 0.25, back = -D / 2;
    WALL_MONITORS.forEach((mon, k) => {
      const x = -1.4 + k * 0.56;
      const lap = buildLaptop({ screenName: `table_screen_${k}` });
      lap.name = '';
      lap.position.set(x, top, laptopZ);
      lap.rotation.y = (x / L) * -0.25; // fan slightly toward the middle
      g.add(lap);
      // Laptop port → back edge → floor → across to its column's floor box (in front of the
      // wall's cove strip), side by side by row.
      const cx = x - 0.2, rx = mon.x - 0.4 + Math.floor(k / 2) * 0.07, wz = ROOM.back - Z + 0.33;
      const floor = [0.15, 0.4, 0.65, 0.9].map((t) => [cx + (rx - cx) * t, 0.006, -0.85 + (wz + 0.85) * t]);
      this.#cable(g, [
        [x - 0.15, top + 0.006, laptopZ - 0.07], [cx, top + 0.006, laptopZ - 0.16], [cx, top + 0.006, back + 0.25],
        [cx, top + 0.006, back + 0.03], [cx, top - 0.04, back - 0.03], [cx, 0.35, back - 0.07], [cx, 0.03, back - 0.15],
        [cx, 0.006, -0.85], ...floor, [rx, 0.006, wz], [rx, 0.035, wz - 0.06],
      ], 0.006).material = M.cable_light;
    });
    [...new Set(WALL_MONITORS.map((m) => m.x))].forEach((col) => {
      this.#box(0.32, 0.05, 0.12, M.plastic_dark, g, [col - 0.33, 0.025, ROOM.back - Z + 0.25]);
    });

    // A4 sheets with a few printed lines, a stack, a notebook and pens on the back half.
    const sheet = (x, z, yaw, lift = 0) => {
      const p = new THREE.Group();
      p.position.set(x, top + 0.0004 + lift, z);
      p.rotation.y = yaw;
      g.add(p);
      this.#box(0.21, 0.0008, 0.297, M.paper, p, [0, 0, 0]);
      for (let i = 0; i < 6; i++) this.#box(i ? 0.15 - (i % 3) * 0.03 : 0.09, 0.0002, 0.005, M.plastic_dark, p, [i ? -0.01 + (i % 3) * 0.015 : -0.03, 0.0005, -0.11 + i * 0.03]);
    };
    sheet(-1.12, -0.25, 0.22);
    sheet(-0.02, -0.3, -0.12);
    sheet(0.08, -0.22, 0.3, 0.001);
    sheet(1.1, -0.27, -0.35);
    [0, 1, 2, 3].forEach((i) => sheet(0.56, -0.32, 0.05 * i - 0.06, i * 0.0012)); // stack
    this.#rbox(0.15, 0.012, 0.21, 0.004, M.plastic_dark, g, [-0.56, top + 0.006, -0.28], [0, 0.4, 0]); // notebook
    this.#cyl(0.004, 0.004, 0.14, M.metal, g, [-0.42, top + 0.004, -0.3], [Math.PI / 2, 0, 0.6], '', 8);
    this.#cyl(0.004, 0.004, 0.14, M.red, g, [0.3, top + 0.004, -0.4], [Math.PI / 2, 0, -0.9], '', 8);
    this.#cyl(0.04, 0.035, 0.1, M.mug, g, [1.45, top + 0.05, -0.35], undefined, '', 16);
  }

  // --------------------------------------------------------------- AI kiosk
  #kiosk() {
    const M = this.mats;
    const g = new THREE.Group();
    g.name = 'ai_kiosk';
    g.position.set(5.3, 0, 5.6);
    g.rotation.y = -0.75;
    this.group.add(g);
    this.#cyl(0.42, 0.48, 0.08, M.desk_frame, g, [0, 0.04, 0], undefined, '', 48);
    this.#mesh(new THREE.TorusGeometry(0.45, 0.01, 8, 64), M.ai_glow, g, [0, 0.085, 0], [Math.PI / 2, 0, 0]);
    this.#cyl(0.09, 0.12, 1.0, M.bezel, g, [0, 0.58, 0], undefined, '', 32);
    this.#monitor(g, 0.57, 0.37, [0, 1.22, 0.02], [-0.35, 0, 0], 'ai_screen', 0.025, 0.04);
    const ring = new THREE.Group();
    ring.name = 'ai_ring';
    ring.position.set(0, 1.78, 0);
    g.add(ring);
    this.#mesh(new THREE.TorusGeometry(0.2, 0.012, 12, 64), M.ai_glow, ring, [0, 0, 0]);
    this.#mesh(new THREE.TorusGeometry(0.14, 0.006, 12, 64), M.led_cool, ring, [0, 0, 0], [Math.PI / 2, 0, 0]);
    this.#mesh(new THREE.IcosahedronGeometry(0.06, 0), M.ai_glow, ring, [0, 0, 0]);
  }

  // ------------------------------------------------------------------- exit
  #exit() {
    const M = this.mats;
    const g = new THREE.Group();
    g.name = 'exit_door';
    g.position.set(ROOM.w / 2 + 0.1, 0, 3.25);
    this.group.add(g);
    this.#box(0.24, 2.56, 0.06, M.desk_frame, g, [0, 1.28, -0.68]);
    this.#box(0.24, 2.56, 0.06, M.desk_frame, g, [0, 1.28, 0.68]);
    this.#box(0.24, 0.06, 1.42, M.desk_frame, g, [0, 2.53, 0]);
    this.#mesh(new THREE.PlaneGeometry(1.3, 2.5), M.exit_light, g, [0.08, 1.25, 0], [0, -Math.PI / 2, 0], 'exit_glow');
    // The door stands open into the room, light pouring past it: a leaf on its
    // hinge at the far jamb, with a frosted vision panel, push plate and kick plate.
    const leaf = new THREE.Group();
    leaf.position.set(-0.12, 0, -0.64);
    leaf.rotation.y = -1.35;
    g.add(leaf);
    this.#box(0.045, 2.48, 1.26, M.desk_frame, leaf, [0, 1.25, 0.63]);
    this.#box(0.05, 1.1, 0.22, M.blind, leaf, [0, 1.55, 0.95]); // frosted vision panel
    this.#box(0.054, 0.28, 0.1, M.metal, leaf, [0, 1.05, 1.12]); // push plate
    this.#cyl(0.012, 0.012, 0.3, M.metal, leaf, [-0.06, 1.05, 1.12]); // pull handle
    this.#box(0.05, 0.22, 1.2, M.metal, leaf, [0, 0.12, 0.63]); // kick plate
    this.#mesh(new THREE.PlaneGeometry(1.6, 1.3), M.exit_light, g, [-0.9, 0.003, 0], [-Math.PI / 2, 0, 0], 'exit_spill');
  }

  // ---------------------------------------------------------------- windows
  // Aluminium frames lining the wall openings, half-lowered venetian blinds, and
  // the night city outside (window_view: the site draws it; it glows in the bake,
  // so cool light falls through the slats).
  #windows() {
    const M = this.mats;
    const g = new THREE.Group();
    g.name = 'windows';
    this.group.add(g);
    const x = ROOM.w / 2 + 0.1; // wall centre line
    WINDOWS.forEach(([a, b]) => {
      const zc = (a + b) / 2, span = b - a, hgt = HEAD - SILL, yc = (SILL + HEAD) / 2;
      [a + 0.03, b - 0.03].forEach((zz) => this.#box(0.2, hgt, 0.06, M.alu, g, [x, yc, zz]));
      [SILL + 0.03, HEAD - 0.03, 2.25].forEach((y) => this.#box(0.2, 0.06, span, M.alu, g, [x, y, zc]));
      this.#box(0.08, hgt, 0.05, M.alu, g, [x, yc, zc]); // mullion
      this.#box(0.28, 0.03, span + 0.1, M.wood, g, [x - 0.13, SILL - 0.015, zc]); // sill board
      // Blinds lowered to 1.55 m, slats tilted half open.
      this.#box(0.06, 0.05, span, M.alu, g, [x - 0.17, HEAD - 0.03, zc]);
      for (let y = HEAD - 0.08; y > 1.55; y -= 0.045) this.#box(0.05, 0.003, span - 0.04, M.blind, g, [x - 0.17, y, zc], [0, 0, 0.6]);
      this.#box(0.06, 0.012, span - 0.04, M.alu, g, [x - 0.17, 1.53, zc]);
    });
    // Wide enough for oblique views, but ending short of the doorway (z 2.6) so it can't be seen through it.
    const span = [WINDOWS[0][0] - 4, WINDOWS.at(-1)[1] + 0.8];
    this.#screen(span[1] - span[0], 7, g, [x + 2, 2.2, (span[0] + span[1]) / 2], [0, -Math.PI / 2, 0], 'window_view');
  }

  // A leafy floor plant: lance leaves arching out of the pot, seeded so no two match.
  #plant(x, z, seed) {
    const M = this.mats;
    const p = new THREE.Group();
    p.position.set(x, 0, z);
    this.group.add(p);
    this.#cyl(0.24, 0.19, 0.5, M.pot, p, [0, 0.25, 0]);
    this.#cyl(0.22, 0.22, 0.02, M.soil, p, [0, 0.49, 0]);
    const leaf = new THREE.SphereGeometry(1, 12, 6);
    const n = 40;
    for (let i = 0; i < n; i++) {
      const r = (k) => { const v = Math.sin((seed * 31 + i * 7 + k) * 12.9898) * 43758.5453; return v - Math.floor(v); };
      const stem = new THREE.Group();
      stem.position.set(0, 0.5, 0);
      stem.rotation.y = i * 2.39996 + r(1) * 0.4; // golden angle
      p.add(stem);
      const len = 0.2 + r(2) * 0.22;
      const tilt = 0.2 + (i / n) * 1.1 + r(3) * 0.25; // inner leaves upright, outer ones arching out
      const rise = 0.15 + r(5) * 0.45; // leaves sprout up the stems, not all from the soil
      const m = this.#mesh(leaf, i % 3 ? M.plant : M.plant_dark, stem, [0, rise + Math.cos(tilt) * len, Math.sin(tilt) * len], [tilt, 0, (r(6) - 0.5) * 0.6]);
      m.scale.set(0.09 + r(4) * 0.06, len, 0.012);
    }
    for (let j = 0; j < 5; j++) { // stems the upper leaves grow from
      const a = j * 1.26 + seed;
      this.#cyl(0.008, 0.013, 0.6, M.plant_dark, p, [Math.cos(a) * 0.04, 0.78, Math.sin(a) * 0.04], [Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12], '', 8);
    }
  }

  // -------------------------------------------------------------- bookshelf
  // Modular oak cubbies on the left wall, laid out from a photo ("books shelf.jpg",
  // 593 × 914 px): every box, row and stack below is in that photo's pixels, scaled
  // so its books come out a real ~25 cm tall. Open-backed, so the wall shows through.
  #bookshelf() {
    const M = this.mats;
    const g = new THREE.Group();
    g.position.set(-ROOM.w / 2, 0, -1.6);
    g.rotation.y = Math.PI / 2; // local +x runs along the wall (the photo's right), +z into the room
    this.group.add(g);
    const k = 0.0024, T = 0.02, D = 0.28, Z = D - 0.11; // m per px, board, box depth, book centre
    const X = (px) => (px - 294) * k, Y = (py) => 0.2 + (888 - py) * k;
    // A cubby from its outer corners; returns the y of its floor.
    const cubby = ([x0, y0, x1, y1]) => {
      const l = X(x0), r = X(x1), b = Y(y1), t = Y(y0);
      [b + T / 2, t - T / 2].forEach((y) => this.#box(r - l, T, D, M.oak, g, [(l + r) / 2, y, D / 2]));
      [l + T / 2, r - T / 2].forEach((x) => this.#box(T, t - b - 2 * T, D, M.oak, g, [x, (b + t) / 2, D / 2]));
      return b + T;
    };
    const book = (w, h, mat, band, pos, rot) => {
      const b = new THREE.Group();
      b.position.set(...pos);
      if (rot) b.rotation.z = rot;
      g.add(b);
      this.#box(w * 0.94, h, 0.2, mat, b, [0, 0, 0]);
      if (band) [-0.32, 0.32].forEach((f) => this.#box(w * 0.94 + 0.002, 0.012, 0.202, band, b, [0, f * h, 0]));
    };
    // Upright books between x0 and x1 (px), slightly uneven heights; returns the row's right edge.
    const row = (x0, x1, n, hPx, floor, mat, band) => {
      const w = ((x1 - x0) * k) / n;
      for (let i = 0; i < n; i++) {
        const h = hPx * k * (1 - 0.03 * ((i * 7) % 3));
        book(w, h, mat, band, [X(x0) + w * (i + 0.5), floor + h / 2, Z]);
      }
      return X(x1);
    };
    // The last book of a row, leaning back onto it.
    const lean = (right, w, h, floor, mat, band, a = 0.25) =>
      book(w, h, mat, band, [right + (w / 2) * Math.cos(a) + (h / 2) * Math.sin(a), floor + (w / 2) * Math.sin(a) + (h / 2) * Math.cos(a), Z], a);
    // Books lying flat, a little out of line.
    const stack = (cx, wPx, n, tPx, floor, mats) => {
      for (let i = 0; i < n; i++) {
        const w = wPx * k * (0.92 + 0.04 * ((i * 5) % 3)), t = tPx * k;
        this.#box(w, t * 0.96, 0.2 - 0.01 * ((i * 3) % 2), mats[i % mats.length], g, [X(cx) + 0.006 * (((i * 3) % 3) - 1), floor + t * (i + 0.5), Z]);
      }
    };
    const lathe = (pts, mat, pos) => this.#mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 24), mat, g, pos);
    const cream = [M.book_cream, M.paper];

    stack(122, 100, 8, 12, cubby([33, 32, 205, 195]), cream);
    let f = cubby([208, 32, 555, 197]);
    lean(row(220, 418, 12, 110, f, M.book_green, M.book_gold), 0.026, 112 * k, f, M.book_green, M.book_gold);
    const cx = X(490); // candle holder
    this.#cyl(0.03, 0.03, 0.01, M.desk_frame, g, [cx, f + 0.005, Z]);
    this.#cyl(0.007, 0.01, 0.13, M.desk_frame, g, [cx, f + 0.075, Z]);
    this.#cyl(0.022, 0.012, 0.015, M.desk_frame, g, [cx, f + 0.147, Z]);
    this.#cyl(0.015, 0.015, 0.035, M.plastic_light, g, [cx, f + 0.172, Z]);
    row(47, 95, 6, 125, cubby([33, 210, 122, 375]), M.book_orange, M.book_black);
    f = cubby([125, 210, 457, 375]);
    [[178, 78, 8], [256, 78, 6], [330, 68, 4], [405, 68, 7]].forEach(([c, w, n]) => stack(c, w, n, 13, f, cream));
    row(487, 540, 6, 125, cubby([474, 210, 553, 375]), M.book_orange, M.book_black);
    row(45, 175, 8, 105, cubby([33, 388, 187, 550]), M.book_black, M.red);
    // Tulips in a dark glass vase.
    f = cubby([205, 388, 362, 550]);
    const vx = X(288);
    lathe([[0, 0], [0.03, 0], [0.05, 0.03], [0.055, 0.06], [0.04, 0.1], [0.025, 0.122], [0.03, 0.13]], M.bezel, [vx, f, Z]);
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 1.3, dz = 0.03 * (((i * 5) % 3) - 1), len = 0.13 + 0.02 * ((i * 7) % 3);
      const base = [vx, f + 0.12, Z];
      const tip = [vx + Math.sin(a) * len, f + 0.12 + Math.cos(a) * len, Z + dz];
      this.#cable(g, [base, [(base[0] + tip[0]) / 2, (base[1] + tip[1]) / 2 + 0.01, Z + dz / 2], tip], 0.0025).material = M.plant;
      this.#mesh(new THREE.SphereGeometry(0.018, 10, 8), [M.tulip_a, M.tulip_b, M.tulip_c][i % 3], g, tip).scale.set(1, 1.35, 1);
    }
    // A tall silver vase with one twisted branch.
    f = cubby([390, 388, 543, 730]);
    const tx = X(475);
    lathe([[0, 0], [0.022, 0], [0.026, 0.02], [0.014, 0.12], [0.008, 0.24], [0.011, 0.25]], M.metal, [tx, f, Z]);
    this.#cable(g, Array.from({ length: 14 }, (_, i) => {
      const t = i / 13;
      return [tx + 0.03 * Math.sin(t * 14) * t, f + 0.24 + t * 0.47, Z + 0.025 * Math.cos(t * 11) * t];
    }), 0.003);
    stack(76, 42, 5, 10, cubby([33, 568, 108, 728]), cream);
    f = cubby([119, 570, 363, 728]);
    lean(row(128, 270, 9, 100, f, M.book_rust, M.plastic_dark), 0.03, 104 * k, f, M.book_rust, M.plastic_dark);
    f = cubby([35, 742, 285, 885]);
    stack(107, 115, 8, 14, f, cream);
    stack(217, 105, 3, 15, f, cream);
    f = cubby([300, 742, 553, 888]);
    stack(360, 90, 12, 10, f, [M.book_rose, M.book_cream, M.book_blue, M.paper, M.book_rose, M.book_blue]);
    stack(470, 125, 2, 38, f, cream);
  }

  // -------------------------------------------------------------- dressing
  #dressing() {
    const M = this.mats;
    this.#bookshelf();

    // (The back-right plant stands on the pier between the windows, clear of the monitor grid.)
    [[-6.6, -5.3], [6.7, -2.3], [-6.6, 7.8], [6.4, 7.6]].forEach(([x, z], i) => this.#plant(x, z, i + 1));

    // The small things every real room has: an AC unit, sockets, a light switch,
    // a fire extinguisher by the exit and a wall clock.
    const L = -ROOM.w / 2, R = ROOM.w / 2;
    this.#rbox(0.22, 0.3, 1.0, 0.05, M.plastic_light, this.group, [L + 0.11, 3.45, -4.2]);
    this.#box(0.02, 0.012, 0.85, M.plastic_dark, this.group, [L + 0.225, 3.33, -4.2]);
    const plate = (pos, rotY) => {
      const s = new THREE.Group();
      s.position.set(...pos);
      s.rotation.y = rotY;
      this.group.add(s);
      this.#rbox(0.085, 0.085, 0.01, 0.003, M.plastic_light, s, [0, 0, 0]);
      this.#box(0.05, 0.05, 0.004, M.paper, s, [0, 0, 0.006]);
    };
    [-2.5, 3.6].forEach((z) => plate([L + 0.005, 0.3, z], Math.PI / 2));
    plate([R - 0.005, 0.3, 1.0], -Math.PI / 2);
    plate([R - 0.005, 1.15, 2.4], -Math.PI / 2); // light switch by the door
    const ext = new THREE.Group();
    ext.position.set(R - 0.14, 0, 4.25);
    this.group.add(ext);
    this.#box(0.02, 0.1, 0.06, M.desk_frame, ext, [0.12, 0.75, 0]);
    this.#cyl(0.07, 0.07, 0.5, M.red, ext, [0, 0.55, 0], undefined, '', 24);
    this.#mesh(new THREE.SphereGeometry(0.07, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.red, ext, [0, 0.8, 0]);
    this.#cyl(0.02, 0.025, 0.08, M.desk_frame, ext, [0, 0.89, 0]);
    this.#box(0.12, 0.015, 0.025, M.desk_frame, ext, [-0.04, 0.93, 0]);
    const clock = new THREE.Group();
    clock.position.set(L + 0.03, 2.75, 1.6);
    clock.rotation.y = Math.PI / 2;
    this.group.add(clock);
    this.#cyl(0.18, 0.18, 0.04, M.desk_frame, clock, [0, 0, 0], [Math.PI / 2, 0, 0], '', 48);
    this.#cyl(0.165, 0.165, 0.01, M.paper, clock, [0, 0, 0.018], [Math.PI / 2, 0, 0], '', 48);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.#box(0.008, i % 3 ? 0.015 : 0.03, 0.004, M.plastic_dark, clock, [Math.sin(a) * 0.145, Math.cos(a) * 0.145, 0.025], [0, 0, -a]);
    }
    this.#box(0.01, 0.09, 0.004, M.plastic_dark, clock, [Math.sin(5.3) * 0.045, Math.cos(5.3) * 0.045, 0.027], [0, 0, -5.3]); // hour, ~10:10
    this.#box(0.007, 0.13, 0.004, M.plastic_dark, clock, [Math.sin(1.05) * 0.065, Math.cos(1.05) * 0.065, 0.03], [0, 0, -1.05]);

    this.#rbox(1.8, 0.42, 0.55, 0.06, M.chair, this.group, [-4.2, 0.21, 7.9]);
    const wb = new THREE.Group();
    wb.position.set(-6.9, 0, 1.6);
    wb.rotation.y = Math.PI / 2;
    this.group.add(wb);
    this.#box(2.0, 0.05, 0.7, M.wood, wb, [0, 0.9, 0]);
    [-0.9, 0.9].forEach((x) => this.#box(0.06, 0.9, 0.6, M.desk_frame, wb, [x, 0.45, 0]));
    this.#box(0.3, 0.012, 0.2, M.pcb, wb, [-0.4, 0.93, 0]);
    for (let i = 0; i < 5; i++) this.#box(0.03, 0.02, 0.012, M.copper, wb, [-0.5 + i * 0.05, 0.94, 0.07]);
    const coffee = buildCoffeeMachine(); // between the board and the canister, against the wall
    coffee.position.set(0, 0.925, -0.15);
    wb.add(coffee);
    this.#cyl(0.08, 0.08, 0.2, M.plastic_light, wb, [0.3, 1.02, -0.05]);
    this.#box(0.22, 0.16, 0.14, M.plastic_dark, wb, [0.65, 1.0, 0]);
  }
}
