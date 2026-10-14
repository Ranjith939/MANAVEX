// MANAVEX technology studio — the room the website is set in.
// Built only from three.js primitives; no existing model is reused.
//
// Units are metres. The visitor enters at +z and faces the project wall at z = -6.
// Names matter: studio/static/studio/js/scene.js finds these nodes at runtime.
//   proj_screen_0..5        wall monitors (canvas textures applied at runtime)
//   desk_k / desk_screen_k  workstations 0..4 (Jaswant, Ranjith, sumant, Charith, Vignesh)
//   desk_screen2_k          second screen (Charith, Vignesh)
//   desk_frame_k            photo frame on each desk
//   desk_lamp_k             desk lamp shade
//   led_desk_k              under-desk strip, recoloured per person
//   spin_k                  props the site rotates
//   cradle_l / cradle_r     Newton's cradle end balls the site swings (Ranjith)
//   founder / founder_screen
//   ai_kiosk / ai_screen / ai_ring
//   exit_door / exit_glow
// Screen sizes here must match SCREEN_SIZE in scene.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { buildCar } from './carModel.js';
import { buildLaptop } from './laptopModel.js';
import { buildKeyboard, buildMouse, buildMechKeyboard, buildClearMouse } from './peripheralsModel.js';
import { buildCupHolder } from './drinkModel.js';
import { buildCradle } from './cradleModel.js';
import { buildMotoFigurine } from './motoModel.js';
import { buildIotKit } from './iotModel.js';

export const ROOM = { w: 15, h: 4.2, back: -6, front: 9 };
export const WALL_MONITORS = [-5.5, -3.3, -1.1, 1.1, 3.3, 5.5].map((x) => ({ x, y: 2.35, z: -5.86 }));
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
    this.#founder();
    this.#kiosk();
    this.#exit();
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

  // -------------------------------------------------------------- materials
  #materials() {
    this.#mat('floor', 0x16181b, { roughness: 0.38, metalness: 0.1 });
    this.#mat('wall', 0x1d2024, { roughness: 0.92 });
    this.#mat('wall_feature', 0x121417, { roughness: 0.85 });
    this.#mat('slat', 0x2a2620, { roughness: 0.7 });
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
    this.#mat('plant', 0x2f5a35, { roughness: 0.85, flatShading: true });
    this.#mat('pot', 0x2b2b2e, { roughness: 0.9 });
    this.#mat('mug', 0xc9c3b6, { roughness: 0.4 });
    this.#mat('sticky_a', 0xf2c94c, { roughness: 0.9 });
    this.#mat('sticky_b', 0x6fcf97, { roughness: 0.9 });
    this.#mat('sticky_c', 0xeb8a6b, { roughness: 0.9 });
    this.#mat('sticky_d', 0x7fb2f0, { roughness: 0.9 });
    this.#mat('model_print', 0xd8d2c4, { roughness: 0.5, flatShading: true });
    this.#mat('frame_wood', 0x2c241c, { roughness: 0.6 });
    this.#glow('led_warm', 0xffb46b, 2.2);
    this.#glow('led_cool', 0x6fd3ff, 2.4);
    this.#glow('ceil_panel', 0xfff3e0, 1.6);
    this.#glow('lamp_glow', 0xffd9a0, 2.5);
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
    // Right wall with a doorway at z ∈ [2.6, 3.9].
    const dz0 = 2.6, dz1 = 3.9, dh = 2.5;
    this.#box(0.2, h, dz0 - back, M.wall, g, [w / 2 + 0.1, h / 2, (back + dz0) / 2]);
    this.#box(0.2, h, front - dz1, M.wall, g, [w / 2 + 0.1, h / 2, (dz1 + front) / 2]);
    this.#box(0.2, h - dh, dz1 - dz0, M.wall, g, [w / 2 + 0.1, dh + (h - dh) / 2, (dz0 + dz1) / 2]);
    this.#box(w, h, 0.2, M.wall, g, [0, h / 2, front + 0.1]);

    // Feature panel and vertical slats behind the monitor row.
    this.#box(13.4, 2.3, 0.04, M.wall_feature, g, [0, 2.35, back + 0.02]);
    for (let x = -6.6; x <= 6.61; x += 0.3) this.#box(0.06, 3.6, 0.05, M.slat, g, [x, 1.9, back + 0.06]);

    // LED strips: skirting and a line under the monitors.
    this.#box(w - 0.4, 0.02, 0.02, M.led_warm, g, [0, 0.04, back + 0.12]);
    this.#box(13.2, 0.015, 0.02, M.led_cool, g, [0, 1.62, back + 0.1]);
    this.#box(0.02, 0.02, d - 0.4, M.led_warm, g, [-w / 2 + 0.03, 0.04, cz]);

    // Ceiling: beams and light panels.
    for (let z = back + 1.5; z < front; z += 3) this.#box(w, 0.18, 0.12, M.desk_frame, g, [0, h - 0.09, z]);
    const panels = [[-3.5, -3], [0, -3], [3.5, -3], [-3.5, 1.5], [0, 1.5], [3.5, 1.5], [-2, 5.5], [2, 5.5]];
    panels.forEach(([x, z]) => {
      this.#box(1.7, 0.05, 0.5, M.desk_frame, g, [x, h - 0.03, z]);
      this.#box(1.6, 0.02, 0.4, M.ceil_panel, g, [x, h - 0.06, z]);
    });

    // Rug under the workstation arc.
    this.#mesh(new THREE.CircleGeometry(5.6, 64, Math.PI * 0.05, Math.PI * 0.9), M.rug, g, [0, 0.004, 4.6], [-Math.PI / 2, 0, Math.PI]);
  }

  // ----------------------------------------------------------- project wall
  #projectWall() {
    const M = this.mats;
    WALL_MONITORS.forEach(({ x, y, z }, k) => {
      const g = new THREE.Group();
      g.name = `proj_${k}`;
      g.position.set(x, y, z);
      this.group.add(g);
      this.#rbox(1.86, 1.08, 0.06, 0.012, M.bezel, g, [0, 0, 0]);
      this.#screen(1.78, 1.0, g, [0, 0, 0.031], undefined, `proj_screen_${k}`);
      this.#box(0.3, 0.2, 0.08, M.desk_frame, g, [0, 0, -0.07]);
      this.#box(0.34, 0.06, 0.012, M.desk_frame, g, [0, -0.62, 0.02]);
      this.#box(0.03, 0.006, 0.004, M.led_cool, g, [-0.14, -0.62, 0.028]);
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

    // Primary monitor on a stand, facing +z (the chair).
    const mw = k === 1 ? 1.0 : 0.66;
    const mh = 0.38;
    const my = top + 0.36;
    this.#cyl(0.012, 0.012, 0.3, M.metal, g, [0, top + 0.15, -0.26]);
    this.#rbox(0.22, 0.012, 0.16, 0.004, M.metal, g, [0, top + 0.006, -0.26]);
    this.#monitor(g, mw, mh, [0, my, -0.24], [-0.06, 0, 0], `desk_screen_${k}`);

    // Jaswant's and Ranjith's keyboards and mice are modelled from photos (see #jaswant, #ranjith).
    if (k > 1) {
      this.#rbox(0.44, 0.018, 0.14, 0.005, M.plastic_dark, g, [0, top + 0.009, 0.12]);
      this.#rbox(0.06, 0.02, 0.1, 0.01, M.plastic_dark, g, [0.34, top + 0.01, 0.13]);
    }
    this.#chair(g, k);

    // Photo frame, angled toward the chair (right of the monitor for Jaswant, left otherwise).
    const [fx, fz, fy] = k === 0 ? [0.46, -0.2, -0.35] : [-W / 2 + 0.2, -0.12, 0.35];
    const fr = new THREE.Group();
    fr.position.set(fx, top + 0.13, fz);
    fr.rotation.set(-0.25, fy, 0);
    g.add(fr);
    this.#box(0.2, 0.26, 0.015, M.frame_wood, fr, [0, 0, 0]);
    this.#mesh(new THREE.PlaneGeometry(0.16, 0.21), M.screen, fr, [0, 0.002, 0.009], undefined, `desk_frame_${k}`);

    // Desk lamp (left side for Charith, whose right side holds a second screen).
    const lx = k === 3 ? -W / 2 + 0.1 : W / 2 - 0.15;
    this.#cyl(0.07, 0.08, 0.02, M.desk_frame, g, [lx, top + 0.01, -0.25]);
    this.#cyl(0.008, 0.008, 0.42, M.metal, g, [lx, top + 0.22, -0.25], [0.2, 0, 0]);
    this.#cyl(0.03, 0.08, 0.09, M.desk_frame, g, [lx, top + 0.44, -0.18], [0.5, 0, 0]);
    this.#mesh(new THREE.CircleGeometry(0.075, 24), M.lamp_glow, g, [lx, top + 0.415, -0.15], [Math.PI / 2 + 0.5, 0, 0], `desk_lamp_${k}`);

    [this.#jaswant, this.#ranjith, this.#sumant, this.#charith, this.#vignesh][k].call(this, g, top, W);
  }

  #chair(parent, k) {
    const M = this.mats;
    const c = new THREE.Group();
    c.position.set(0.05, 0, 0.78);
    c.rotation.y = Math.PI + (k - 2) * 0.12;
    parent.add(c);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      this.#box(0.3, 0.03, 0.045, M.plastic_dark, c, [Math.cos(a) * 0.15, 0.07, Math.sin(a) * 0.15], [0, -a, 0]);
      this.#mesh(new THREE.SphereGeometry(0.025, 10, 8), M.plastic_dark, c, [Math.cos(a) * 0.29, 0.025, Math.sin(a) * 0.29]);
    }
    this.#cyl(0.025, 0.025, 0.36, M.metal, c, [0, 0.27, 0]);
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
  // Jaswant — CEO / product & engineering: laptop, notebook, a BMW M4 GT3
  // die-cast and an IoT prototyping kit.
  #jaswant(g, top) {
    const M = this.mats;
    const lp = buildLaptop(); // gold MacBook Air
    lp.position.set(-0.52, top, -0.19);
    lp.rotation.y = 0.25;
    g.add(lp);
    this.#box(0.22, 0.012, 0.28, M.paper, g, [0.42, top + 0.006, 0.05], [0, -0.2, 0]);
    this.#cyl(0.04, 0.035, 0.1, M.mug, g, [0.62, top + 0.05, -0.15]);

    // ~0.2 m long, front-right corner, nose toward the chair so the desk camera gets the photo's 3/4 view.
    const kb = buildKeyboard(); // white 68-key, RGB underglow
    kb.position.set(0, top, 0.12);
    g.add(kb);
    const mouse = buildMouse();
    mouse.position.set(0.225, top, 0.13);
    mouse.rotation.y = -0.1;
    g.add(mouse);

    const car = buildCar();
    car.scale.setScalar(1 / 24);
    car.position.set(0.62, top, 0.28);
    car.rotation.y = Math.PI + 0.5;
    g.add(car);

    // IoT kit on its mat in front of the keyboard, 1.2x so the parts read from the desk camera.
    const iot = buildIotKit();
    iot.scale.setScalar(1.2);
    iot.position.set(0.06, top, 0.295);
    g.add(iot);
  }

  // Ranjith — CTO, full-stack, 3D: ultrawide, a Newton's cradle, sketches, a desktop printer,
  // a black RGB mechanical keyboard, a clear mouse, a motorcycle figurine and a Diet Coke
  // in a cup holder clamped to the desk's front edge.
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
    const cup = buildCupHolder(); // clamped to the front edge near the right corner
    cup.position.set(0.82, top, 0.4);
    cup.rotation.y = -Math.PI / 2; // clamp's outward +x → desk front (+z)
    cup.getObjectByName('diet_coke').rotation.y = Math.PI / 2; // wordmark still toward the chair
    g.add(cup);
    const cradle = buildCradle(); // where the turntable was, end balls swing (scene.js)
    cradle.position.set(0.62, top, -0.05);
    cradle.rotation.y = -0.25;
    g.add(cradle);
    this.#box(0.3, 0.004, 0.21, M.paper, g, [-0.55, top + 0.002, 0.1], [0, 0.25, 0]);
    this.#box(0.3, 0.004, 0.21, M.paper, g, [-0.5, top + 0.006, 0.14], [0, 0.05, 0]);
    const p = new THREE.Group();
    p.position.set(-W / 2 - 0.38, 0, -0.1);
    g.add(p);
    this.#box(0.5, 0.65, 0.5, M.plastic_dark, p, [0, 0.325, 0]);
    this.#box(0.42, 0.45, 0.44, M.wall_feature, p, [0, 0.36, 0.04]);
    this.#box(0.3, 0.012, 0.3, M.pcb, p, [0, 0.2, 0.04]);
    this.#mesh(new THREE.ConeGeometry(0.05, 0.12, 8), M.model_print, p, [0, 0.27, 0.04]);
    this.#box(0.4, 0.015, 0.015, M.led_warm, p, [0, 0.58, 0.26]);
  }

  // sumant — reliability & security: server rack, laptop, security key, network switch.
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
    const lp = new THREE.Group();
    lp.position.set(-0.45, top, 0.03);
    lp.rotation.y = 0.3;
    g.add(lp);
    this.#rbox(0.32, 0.012, 0.22, 0.004, M.plastic_dark, lp, [0, 0.006, 0]);
    this.#rbox(0.32, 0.22, 0.008, 0.004, M.plastic_dark, lp, [0, 0.11, -0.11], [-0.25, 0, 0]);
    this.#rbox(0.05, 0.008, 0.018, 0.003, M.metal, g, [-0.22, top + 0.004, 0.2]);
    this.#cyl(0.006, 0.006, 0.01, M.led_warm, g, [-0.205, top + 0.01, 0.2]);
    this.#box(0.36, 0.04, 0.16, M.desk_frame, g, [0.4, top + 0.02, -0.15]);
    for (let i = 0; i < 6; i++) this.#box(0.02, 0.014, 0.004, M.rack_led_g, g, [0.27 + i * 0.05, top + 0.025, -0.069]);
  }

  // Charith — AI/ML lead: dual screens (one portrait), GPU tower, research notes.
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
    this.#box(0.36, 0.008, 0.24, M.paper, g, [-0.15, top + 0.004, 0.22], [0, -0.15, 0]);
  }

  // Vignesh — agentic AI & chatbots: monitor + tablet with the chat, a voice-assistant puck,
  // and the team's roadmap board standing beside the last desk in the row.
  #vignesh(g, top, W) {
    const M = this.mats;
    this.#roadmapBoard(g, W);
    const tb = new THREE.Group();
    tb.position.set(-0.55, top, -0.05);
    tb.rotation.set(0, 0.45, 0);
    g.add(tb);
    this.#box(0.12, 0.02, 0.1, M.desk_frame, tb, [0, 0.01, 0]);
    this.#monitor(tb, 0.18, 0.26, [0, 0.16, 0.01], [-0.3, 0, 0], 'desk_screen2_4', 0.01, 0.012);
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
    const notes = ['sticky_a', 'sticky_b', 'sticky_c', 'sticky_d'];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        if ((row * 7 + col * 3) % 4 === 0) continue;
        this.#box(0.11, 0.09, 0.004, M[notes[(row + col) % 4]], b, [-0.4 + col * 0.2, 1.52 - row * 0.22, 0.015]);
      }
      this.#box(0.98, 0.004, 0.002, M.desk_frame, b, [0, 1.42 - row * 0.22, 0.014]);
    }
  }

  // ---------------------------------------------------------------- founder
  #founder() {
    const M = this.mats;
    const g = new THREE.Group();
    g.name = 'founder';
    g.position.set(-ROOM.w / 2 + 0.06, 2.1, 4.2);
    g.rotation.y = Math.PI / 2;
    this.group.add(g);
    this.#box(1.3, 1.65, 0.05, M.frame_wood, g, [0, 0, 0]);
    this.#mesh(new THREE.PlaneGeometry(1.14, 1.49), M.screen, g, [0, 0, 0.027], undefined, 'founder_screen');
    this.#box(1.4, 0.03, 0.12, M.desk_frame, g, [0, -0.9, 0.06]);
    this.#box(0.5, 0.03, 0.05, M.metal, g, [0, 0.95, 0.15]);
    this.#box(0.46, 0.008, 0.02, M.lamp_glow, g, [0, 0.935, 0.16]);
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
    this.#mesh(new THREE.PlaneGeometry(1.6, 1.3), M.exit_light, g, [-0.9, 0.003, 0], [-Math.PI / 2, 0, 0], 'exit_spill');
  }

  // -------------------------------------------------------------- dressing
  #dressing() {
    const M = this.mats;
    const s = new THREE.Group();
    s.position.set(-ROOM.w / 2 + 0.2, 0, -1.6);
    s.rotation.y = Math.PI / 2;
    this.group.add(s);
    [0.9, 1.45, 2.0].forEach((y, row) => {
      this.#box(2.2, 0.03, 0.32, M.wood, s, [0, y, 0]);
      for (let i = 0; i < 7; i++) {
        const w = 0.08 + ((i * 37 + row * 11) % 5) * 0.04;
        const h = 0.18 + ((i * 13 + row * 7) % 4) * 0.05;
        const mat = [M.plastic_dark, M.paper, M.desk_frame, M.pcb, M.plastic_light][(i + row) % 5];
        this.#box(w, h, 0.22, mat, s, [-0.95 + i * 0.3, y + 0.015 + h / 2, 0]);
      }
    });
    this.#box(0.03, 2.1, 0.3, M.desk_frame, s, [-1.1, 1.05, 0]);
    this.#box(0.03, 2.1, 0.3, M.desk_frame, s, [1.1, 1.05, 0]);

    [[-6.6, -5.3], [6.6, -5.3], [-6.6, 7.8], [6.4, 7.6]].forEach(([x, z]) => {
      this.#cyl(0.24, 0.2, 0.5, M.pot, this.group, [x, 0.25, z]);
      this.#mesh(new THREE.IcosahedronGeometry(0.42, 1), M.plant, this.group, [x, 0.95, z], [0.3, x, 0]);
      this.#mesh(new THREE.IcosahedronGeometry(0.3, 1), M.plant, this.group, [x + 0.12, 1.3, z - 0.05], [x, 0.5, 0]);
    });

    this.#rbox(1.8, 0.42, 0.55, 0.06, M.chair, this.group, [-4.2, 0.21, 7.9]);
    const wb = new THREE.Group();
    wb.position.set(-6.9, 0, 1.6);
    wb.rotation.y = Math.PI / 2;
    this.group.add(wb);
    this.#box(2.0, 0.05, 0.7, M.wood, wb, [0, 0.9, 0]);
    [-0.9, 0.9].forEach((x) => this.#box(0.06, 0.9, 0.6, M.desk_frame, wb, [x, 0.45, 0]));
    this.#box(0.3, 0.012, 0.2, M.pcb, wb, [-0.4, 0.93, 0]);
    for (let i = 0; i < 5; i++) this.#box(0.03, 0.02, 0.012, M.copper, wb, [-0.5 + i * 0.05, 0.94, 0.07]);
    this.#cyl(0.08, 0.08, 0.2, M.plastic_light, wb, [0.3, 1.02, -0.05]);
    this.#box(0.22, 0.16, 0.14, M.plastic_dark, wb, [0.65, 1.0, 0]);
  }
}
