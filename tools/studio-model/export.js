// node tools/studio-model/export.js [out.glb]
// Builds the studio, desk props included, and writes it, optimised, to
// studio/static/studio/models/studio.glb — the only model file the site loads.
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

const model = new StudioModel();
const raw = await new GLTFExporter().parseAsync(model.group, { binary: true });

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.readBinary(new Uint8Array(raw));
// join merges unnamed sibling meshes per material (fewer draw calls); named
// nodes stay separate because the site animates or textures them. No flatten:
// the site rotates groups and reads desk transforms. keepAttributes: there are
// no textures in the file, so prune would otherwise strip the screens' UVs.
await doc.transform(dedup(), join({ keepNamed: true }), weld(), quantize(), prune({ keepAttributes: true }));
const glb = await io.writeBinary(doc);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, glb);
console.log(`wrote ${path.relative(process.cwd(), out)} (${(glb.byteLength / 1024).toFixed(0)} KB, ${doc.getRoot().listMeshes().length} meshes)`);
