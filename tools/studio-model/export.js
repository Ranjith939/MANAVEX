// node tools/studio-model/export.js [out.glb]
// Builds the studio and writes it, optimised, to studio/static/studio/models/studio.glb,
// plus the desk props on their own (Jaswant: car, laptop, keyboard, mouse, iot;
// Ranjith: mech_keyboard, clear_mouse, cup_holder, cradle, moto) next to it.
// Runs on the three.js + gltf-transform toolchain in D:\GLB (node_modules here
// is a junction to D:\GLB\node_modules — see README "3D model").
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, join, prune, quantize, weld } from '@gltf-transform/functions';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { StudioModel } from './studioModel.js';
import { buildCar } from './carModel.js';
import { buildLaptop } from './laptopModel.js';
import { buildKeyboard, buildMouse, buildMechKeyboard, buildClearMouse } from './peripheralsModel.js';
import { buildCupHolder } from './drinkModel.js';
import { buildCradle } from './cradleModel.js';
import { buildMotoFigurine } from './motoModel.js';
import { buildIotKit } from './iotModel.js';

// GLTFExporter needs FileReader, which Node lacks.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onload?.({ target: this }); this.onloadend?.({ target: this }); }
  async readAsDataURL(blob) {
    this.result = `data:${blob.type || 'application/octet-stream'};base64,` + Buffer.from(await blob.arrayBuffer()).toString('base64');
    this.onload?.({ target: this }); this.onloadend?.({ target: this });
  }
};

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2] || path.join(here, '../../studio/static/studio/models/studio.glb'));

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

async function writeGlb(group, file) {
  const raw = await new GLTFExporter().parseAsync(group, { binary: true });
  const doc = await io.readBinary(new Uint8Array(raw));
  // join merges unnamed sibling meshes per material (fewer draw calls); named
  // nodes stay separate because the site animates or textures them. No flatten:
  // the site rotates groups and reads desk transforms. keepAttributes: there are
  // no textures in the file, so prune would otherwise strip the screens' UVs.
  await doc.transform(dedup(), join({ keepNamed: true }), weld(), quantize(), prune({ keepAttributes: true }));
  const glb = await io.writeBinary(doc);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, glb);
  console.log(`wrote ${path.relative(process.cwd(), file)} (${(glb.byteLength / 1024).toFixed(0)} KB, ${doc.getRoot().listMeshes().length} meshes)`);
}

await writeGlb(new StudioModel().group, out);
await writeGlb(buildCar(), path.join(path.dirname(out), 'car.glb'));
await writeGlb(buildLaptop(), path.join(path.dirname(out), 'laptop.glb'));
await writeGlb(buildKeyboard(), path.join(path.dirname(out), 'keyboard.glb'));
await writeGlb(buildMouse(), path.join(path.dirname(out), 'mouse.glb'));
await writeGlb(buildIotKit(), path.join(path.dirname(out), 'iot.glb'));
await writeGlb(buildMechKeyboard(), path.join(path.dirname(out), 'mech_keyboard.glb'));
await writeGlb(buildClearMouse(), path.join(path.dirname(out), 'clear_mouse.glb'));
await writeGlb(buildCupHolder(), path.join(path.dirname(out), 'cup_holder.glb'));
await writeGlb(buildCradle(), path.join(path.dirname(out), 'cradle.glb'));
await writeGlb(buildMotoFigurine(), path.join(path.dirname(out), 'moto.glb'));
