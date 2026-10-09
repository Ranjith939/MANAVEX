// IoT prototyping kit on an ESD mat — Jaswant's desk. Built only from three.js
// primitives from product photos: Raspberry Pi 5, ESP32 DevKit, Arduino Uno,
// breadboard (HC-SR04, LEDs, jumpers), DHT11, MQ-2, relay, PIR, SG90 servo,
// water sensor, loose LEDs and a jumper ribbon.
// Real size in metres; mat centred on the origin, resting on y = 0, +z toward the user.
import * as THREE from 'three';

const MAT = { w: 0.5, d: 0.136, h: 0.002 };

export function buildIotKit() {
  const std = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: 0.55, ...o });
  const M = {
    mat: std('iot_mat', 0x2b4a5c, { roughness: 0.9 }),
    green: std('iot_pcb_green', 0x2e9e5b),
    darkGreen: std('iot_pcb_darkgreen', 0x1f7a3f),
    blue: std('iot_pcb_blue', 0x1560a8),
    black: std('iot_pcb_black', 0x15171a),
    red: std('iot_pcb_red', 0xc8352c),
    chip: std('iot_chip', 0x1b1b1e, { roughness: 0.4 }),
    metal: std('iot_metal', 0xb8bcc2, { roughness: 0.3, metalness: 0.85 }),
    gold: std('iot_gold', 0xd8b45a, { roughness: 0.3, metalness: 0.9 }),
    plastic: std('iot_white', 0xf0f0ee),
    fpc: std('iot_fpc', 0xe8dcc0),
    usb3: std('iot_usb3', 0x2f6fe0),
    dht: std('iot_dht', 0x58b8e8),
    relay: std('iot_relay', 0x2f74d0),
    servo: std('iot_servo', 0x2a5fd8),
    dome: std('iot_dome', 0xf4f4f6, { roughness: 0.3, flatShading: true }),
    wireR: std('iot_wire_r', 0xe03a30), wireY: std('iot_wire_y', 0xf2c230), wireG: std('iot_wire_g', 0x3cb85a),
    wireB: std('iot_wire_b', 0x2f7fe0), wireO: std('iot_wire_o', 0xf08a24), wireP: std('iot_wire_p', 0x8a4fd8),
    wireK: std('iot_wire_k', 0x202022),
    ledG: std('iot_led_g', 0x40d860, { roughness: 0.2 }), ledY: std('iot_led_y', 0xf2d040, { roughness: 0.2 }),
    ledW: std('iot_led_w', 0xe8eef2, { roughness: 0.2 }), ledR: std('iot_led_r', 0xe8302a, { roughness: 0.2 }),
    lit: std('iot_led_lit', 0x000000, { emissive: new THREE.Color(0xff3020), emissiveIntensity: 3 }),
  };

  const kit = new THREE.Group();
  kit.name = 'iot_kit';
  const part = (x, z, ry = 0, parent = kit, y = MAT.h) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    parent.add(g);
    return g;
  };
  const mesh = (geo, m, p, pos, rot = [0, 0, 0]) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(...pos);
    o.rotation.set(...rot);
    p.add(o);
    return o;
  };
  const box = (w, h, d, m, p, pos, rot) => mesh(new THREE.BoxGeometry(w, h, d), m, p, pos, rot);
  const cyl = (r, h, m, p, pos, rot, seg = 12) => mesh(new THREE.CylinderGeometry(r, r, h, seg), m, p, pos, rot);
  const tube = (pts, r, m, p) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v))), 16, r, 5), m, p, [0, 0, 0]);
  // PCB of w × d lifted 2 mm on its solder joints; returns the board-top height.
  const pcb = (w, d, m, p) => (box(w, 0.0016, d, m, p, [0, 0.0028, 0]), 0.0036);
  // Downward pin header along x: black base with the pin tails showing as a short gold strip.
  const header = (len, p, x, y, z, rows = 1) => {
    box(len, 0.0025, 0.0025 * rows, M.chip, p, [x, y + 0.00125, z]);
    box(len - 0.002, 0.0008, 0.0006 * rows, M.gold, p, [x, y + 0.0029, z]);
  };

  box(MAT.w, MAT.h, MAT.d, M.mat, kit, [0, MAT.h / 2, 0]);

  // ------------------------------------------------------- Raspberry Pi 5
  {
    const g = part(0.19, -0.012, -0.12);
    const t = pcb(0.085, 0.056, M.green, g);
    for (let i = 0; i < 20; i++) for (let j = 0; j < 2; j++) box(0.0006, 0.0085, 0.0006, M.gold, g, [-0.032 + i * 0.00254, t + 0.0043, -0.0257 + j * 0.00254]);
    box(0.051, 0.0025, 0.005, M.chip, g, [-0.008, t + 0.00125, -0.0245]);
    [-0.019, -0.002].forEach((z, k) => {
      box(0.0175, 0.016, 0.0145, M.metal, g, [0.038, t + 0.008, z]);
      [0.004, -0.004].forEach((dy) => box(0.0005, 0.0016, 0.012, k ? M.usb3 : M.chip, g, [0.0468, t + 0.008 + dy, z]));
    });
    box(0.021, 0.0135, 0.016, M.metal, g, [0.0365, t + 0.00675, 0.0175]);
    box(0.0005, 0.009, 0.011, M.chip, g, [0.0473, t + 0.006, 0.0175]);
    box(0.018, 0.0015, 0.018, M.metal, g, [-0.012, t + 0.00075, 0.005]); // SoC shield
    box(0.014, 0.0012, 0.011, M.chip, g, [-0.012, t + 0.0006, -0.0125]); // RAM
    box(0.011, 0.0012, 0.011, M.chip, g, [0.014, t + 0.0006, -0.008]); // RP1
    [-0.013, 0.001].forEach((x) => box(0.0065, 0.003, 0.0075, M.metal, g, [x, t + 0.0015, 0.0255])); // micro HDMI
    box(0.009, 0.0032, 0.0075, M.metal, g, [-0.0305, t + 0.0016, 0.0255]); // USB-C
    [0.012, 0.02].forEach((x) => box(0.004, 0.003, 0.016, M.fpc, g, [x, t + 0.0015, 0.012])); // camera/display FPC
    [[-0.039, -0.0245], [0.019, -0.0245], [-0.039, 0.0245], [0.019, 0.0245]].forEach(([x, z]) => cyl(0.003, 0.0002, M.gold, g, [x, t + 0.0001, z]));
  }

  // ------------------------------------------------------- jumper ribbon
  {
    const g = part(0.185, 0.047);
    [M.wireR, M.wireO, M.wireY, M.wireG, M.wireB, M.wireP].forEach((m, i) => {
      const z = -0.006 + i * 0.0022;
      tube([[-0.055, 0.0011, z + 0.004], [-0.02, 0.0011, z - 0.002], [0.02, 0.0011, z + 0.003], [0.055, 0.0011, z - 0.001]], 0.0011, m, g);
    });
    [-0.057, 0.057].forEach((x) => box(0.0045, 0.0025, 0.0145, M.wireK, g, [x, 0.00125, -0.0005])); // housings
  }

  // ------------------------------------------------------- Arduino Uno
  {
    const g = part(0.085, -0.005, Math.PI - 0.08);
    const t = pcb(0.0686, 0.0534, M.blue, g);
    box(0.016, 0.011, 0.012, M.metal, g, [-0.0315, t + 0.0055, -0.012]); // USB-B
    box(0.014, 0.011, 0.009, M.chip, g, [-0.0315, t + 0.0055, 0.016]); // DC jack
    [-0.0245, 0.0245].forEach((z) => box(0.045, 0.0085, 0.0025, M.chip, g, [0.008, t + 0.00425, z])); // female headers
    box(0.035, 0.004, 0.0075, M.chip, g, [0.012, t + 0.002, 0.008]); // ATmega328P
    box(0.0045, 0.002, 0.0045, M.metal, g, [-0.028, t + 0.001, -0.022]); // reset
    box(0.0035, 0.0025, 0.0015, M.metal, g, [-0.008, t + 0.00125, 0.0]); // crystal
    [-0.016, -0.0115].forEach((x) => cyl(0.0028, 0.006, M.chip, g, [x, t + 0.003, 0.016]));
    cyl(0.0006, 0.0008, M.lit, g, [0.03, t + 0.0004, -0.012], undefined, 6); // ON LED
  }

  // ------------------------------------------------------- breadboard
  {
    const g = part(0, -0.002);
    box(0.0825, 0.0085, 0.055, M.plastic, g, [0, 0.00425, 0]);
    box(0.08, 0.0002, 0.003, M.chip, g, [0, 0.0085, 0]); // centre channel
    box(0.078, 0.0002, 0.0006, M.wireR, g, [0, 0.0085, -0.0235]);
    box(0.078, 0.0002, 0.0006, M.wireB, g, [0, 0.0085, 0.0235]);
    const top = 0.0085;
    // HC-SR04 standing in the back half, transducers facing the user.
    const us = part(0, -0.014, 0, g, top + 0.0105);
    box(0.045, 0.02, 0.0015, M.blue, us, [0, 0, 0]);
    [-0.013, 0.013].forEach((x) => {
      cyl(0.008, 0.012, M.metal, us, [x, 0, 0.0068], [Math.PI / 2, 0, 0], 20);
      cyl(0.0055, 0.0002, M.chip, us, [x, 0, 0.0129], [Math.PI / 2, 0, 0], 16);
    });
    box(0.006, 0.003, 0.0015, M.metal, us, [0, -0.0075, 0.0012]);
    box(0.011, 0.002, 0.0025, M.chip, us, [0, -0.0105, 0]);
    // LEDs in the front half, the red one lit.
    [[M.lit, -0.02], [M.ledG, -0.008], [M.ledY, 0.004]].forEach(([m, x]) => {
      cyl(0.0025, 0.005, m, g, [x, top + 0.004, 0.012]);
      mesh(new THREE.SphereGeometry(0.0025, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), m, g, [x, top + 0.0065, 0.012]);
    });
    [[M.wireK, 0.026, 0.004], [M.wireR, 0.031, 0.012]].forEach(([m, x, z]) => tube([[x, top, z], [x, top + 0.006, z - 0.006], [x, top, z - 0.014]], 0.0007, m, g));
  }
  // Jumpers from the Uno's headers (it sits turned round, USB toward the Pi) into the breadboard.
  [[M.wireR, 0.062, -0.03, 0.03, -0.022], [M.wireK, 0.064, 0.019, 0.03, 0.022], [M.wireY, 0.07, -0.03, 0.02, 0.008]].forEach(([m, x0, z0, x1, z1]) => {
    tube([[x0, 0.0145, z0], [(x0 + x1) / 2, 0.03, (z0 + z1) / 2], [x1, 0.0105, z1]], 0.0008, m, kit);
  });

  // ------------------------------------------------------- loose LEDs
  [[M.ledR, -0.03, 0.046, 0.4], [M.ledG, -0.015, 0.052, -0.3], [M.ledY, 0.0, 0.045, 0.9], [M.ledW, 0.015, 0.051, 0.1], [M.ledR, 0.03, 0.047, -0.6]].forEach(([m, x, z, ry]) => {
    const g = part(x, z, ry);
    cyl(0.0025, 0.0055, m, g, [0, 0.0025, 0], [0, 0, Math.PI / 2]);
    mesh(new THREE.SphereGeometry(0.0025, 10, 6), m, g, [0.00275, 0.0025, 0]);
    [-0.0008, 0.0008].forEach((z) => box(0.018, 0.0004, 0.0004, M.metal, g, [-0.0118, 0.001, z]));
  });

  // ------------------------------------------------------- ESP32 DevKit
  {
    const g = part(-0.085, -0.032, -0.05);
    const t = pcb(0.055, 0.028, M.black, g);
    box(0.0255, 0.0008, 0.018, M.black, g, [0.0145, t + 0.0004, 0]); // WROOM module
    box(0.017, 0.0024, 0.016, M.metal, g, [0.0105, t + 0.002, 0]); // shield can
    [-0.0125, 0.0125].forEach((z) => header(0.048, g, -0.002, t, z));
    box(0.006, 0.0025, 0.008, M.metal, g, [-0.0255, t + 0.00125, 0]); // micro USB
    [-0.009, 0.009].forEach((z) => {
      box(0.004, 0.0015, 0.004, M.metal, g, [-0.022, t + 0.00075, z]);
      cyl(0.0012, 0.0012, M.chip, g, [-0.022, t + 0.0018, z], undefined, 8);
    });
    box(0.005, 0.001, 0.005, M.chip, g, [-0.012, t + 0.0005, 0]); // USB-UART
    box(0.0065, 0.0016, 0.0035, M.chip, g, [-0.004, t + 0.0008, -0.005]); // regulator
  }

  // ------------------------------------------------------- DHT11 module
  {
    const g = part(-0.075, 0.03);
    const t = pcb(0.03, 0.015, M.black, g);
    box(0.0155, 0.0055, 0.012, M.dht, g, [0.004, t + 0.00275, 0]);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) box(0.0025, 0.0003, 0.0018, M.chip, g, [-0.0005 + i * 0.0045, t + 0.0056, -0.0035 + j * 0.0035]);
    box(0.002, 0.0025, 0.0075, M.chip, g, [-0.0135, t + 0.00125, 0]);
    [-0.0025, 0, 0.0025].forEach((z) => box(0.008, 0.0006, 0.0006, M.gold, g, [-0.018, t + 0.0012, z]));
  }

  // ------------------------------------------------------- MQ-2 gas sensor
  {
    const g = part(-0.117, 0.03);
    const t = pcb(0.032, 0.022, M.blue, g);
    cyl(0.01, 0.003, M.chip, g, [0.003, t + 0.0015, 0], undefined, 20);
    cyl(0.0095, 0.0125, M.metal, g, [0.003, t + 0.0093, 0], undefined, 20);
    box(0.006, 0.004, 0.006, M.relay, g, [-0.011, t + 0.002, 0.006]); // trim pot
    header(0.0075, g, -0.0145, t, 0, 1);
  }

  // ------------------------------------------------------- relay module
  {
    const g = part(-0.155, -0.032, 0.04);
    const t = pcb(0.05, 0.026, M.black, g);
    box(0.019, 0.0155, 0.015, M.relay, g, [0.002, t + 0.00775, 0]);
    box(0.0105, 0.01, 0.015, M.relay, g, [0.019, t + 0.005, 0]); // screw terminal
    [-0.005, 0, 0.005].forEach((z) => cyl(0.0014, 0.0004, M.metal, g, [0.019, t + 0.0102, z], undefined, 8));
    [-0.0025, 0, 0.0025].forEach((z) => box(0.008, 0.0006, 0.0006, M.gold, g, [-0.026, t + 0.0012, z]));
    cyl(0.0008, 0.001, M.lit, g, [-0.016, t + 0.0005, 0.008], undefined, 6);
  }

  // ------------------------------------------------------- PIR HC-SR501
  {
    const g = part(-0.162, 0.032);
    const t = pcb(0.032, 0.024, M.darkGreen, g);
    box(0.023, 0.003, 0.023, M.plastic, g, [0, t + 0.0015, 0]);
    mesh(new THREE.SphereGeometry(0.0115, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), M.dome, g, [0, t + 0.003, 0]);
  }

  // ------------------------------------------------------- SG90 servo
  {
    const g = part(-0.21, -0.034, -0.3);
    box(0.0228, 0.0225, 0.0122, M.servo, g, [0, 0.01125, 0]);
    box(0.032, 0.0025, 0.0122, M.servo, g, [0, 0.016, 0]); // mounting tabs
    cyl(0.006, 0.004, M.servo, g, [0.0055, 0.0245, 0], undefined, 16);
    cyl(0.0025, 0.003, M.plastic, g, [0.0055, 0.028, 0], undefined, 10);
    box(0.02, 0.0015, 0.004, M.plastic, g, [0.0055, 0.0293, 0], [0, 0.6, 0]); // horn
    [M.wireO, M.wireR, M.wireK].forEach((m, i) => tube([[-0.0114, 0.004, -0.0015 + i * 0.0015], [-0.02, 0.001, 0.0], [-0.03, 0.001, 0.008 + i * 0.0015]], 0.0006, m, g));
  }

  // ------------------------------------------------------- water sensor
  {
    const g = part(-0.218, 0.028, Math.PI / 2 - 0.15);
    const t = pcb(0.062, 0.02, M.red, g);
    for (let i = 0; i < 5; i++) box(0.042, 0.0002, 0.0008, M.metal, g, [0.008, t, -0.007 + i * 0.0035]);
    [-0.0025, 0, 0.0025].forEach((z) => box(0.008, 0.0006, 0.0006, M.gold, g, [-0.034, t + 0.0012, z]));
    box(0.002, 0.0025, 0.0075, M.chip, g, [-0.028, t + 0.00125, 0]);
  }

  // Bake every part into the kit's own frame so the exporter can merge
  // meshes per material: ~30 draw calls instead of one set per part.
  kit.updateMatrixWorld(true);
  const inv = kit.matrixWorld.clone().invert();
  const meshes = [];
  kit.traverse((o) => o.isMesh && meshes.push(o));
  kit.clear();
  meshes.forEach((o) => {
    o.geometry.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    if (o.geometry.attributes.uv) o.geometry.deleteAttribute('uv');
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.scale.set(1, 1, 1);
    kit.add(o);
  });
  return kit;
}
