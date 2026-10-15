// node tools/studio-model/export.js
// Three stages, one command:
//   1. three.js builds the studio (studioModel.js + props) → build/studio-raw.glb
//   2. Blender (blender/studio.py) bevels it, lights it, bakes a Cycles lightmap
//      → build/studio-lit.glb + build/lightmap.png (+ build/studio.blend to open)
//   3. gltf-transform merges, quantises and meshopt-compresses it →
//      studio/static/studio/models/studio.glb (the only model the site loads)
//      and studio-light.webp (its lightmap).
// Blender comes from $BLENDER, else `blender` on PATH. Extra arguments go to
// studio.py (e.g. `-- --samples 64` for a quick bake, `--stills` for renders).
// Runs on the three.js + gltf-transform toolchain in D:\GLB (node_modules here
// is a junction to D:\GLB\node_modules — see README "3D model").
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, join, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { execFileSync } from 'child_process';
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
const build = path.join(here, 'build');
const site = path.join(here, '../../studio/static/studio/models');
fs.mkdirSync(build, { recursive: true });

// One export at a time: concurrent runs race to write studio.glb and the last
// to finish wins. The lock holds this process's PID; a lock left by a run that
// was killed (its PID no longer alive) is taken over.
const lock = path.join(build, 'export.lock');
try {
  fs.writeFileSync(lock, String(process.pid), { flag: 'wx' });
} catch {
  const pid = Number(fs.readFileSync(lock, 'utf8'));
  let alive = pid > 0;
  try { process.kill(pid, 0); } catch (e) { alive = e.code === 'EPERM'; }
  if (alive) {
    console.error(`Another export (pid ${pid}) is running. Wait for it, or delete ${lock} if it is gone.`);
    process.exit(1);
  }
  fs.writeFileSync(lock, String(process.pid));
}
process.on('exit', () => { try { if (fs.readFileSync(lock, 'utf8') === String(process.pid)) fs.rmSync(lock); } catch {} });

// 1. three.js
const raw = await new GLTFExporter().parseAsync(new StudioModel().group, { binary: true });
fs.writeFileSync(path.join(build, 'studio-raw.glb'), Buffer.from(raw));

// 2. Blender
execFileSync(process.env.BLENDER || 'blender', [
  '-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(here, 'blender/studio.py'),
  '--', build, ...process.argv.slice(2),
], { stdio: 'inherit' });

// 3. web
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(path.join(build, 'studio-lit.glb'));
// Blender names every object; blank the generated names (Mesh_12, Node_7.001)
// so join can merge those meshes again. Real names are the site's contract.
for (const n of [...doc.getRoot().listNodes(), ...doc.getRoot().listMeshes()]) {
  if (/^(Mesh|Node)_\d+(\.\d+)?$/.test(n.getName())) n.setName('');
}
// join merges unnamed sibling meshes per material (fewer draw calls); named
// nodes stay separate because the site animates or textures them. No flatten:
// the site rotates groups and reads desk transforms. keepAttributes: most
// meshes carry UVs no texture in the file uses (runtime screens, lightmap),
// which prune would otherwise strip.
await doc.transform(dedup(), join({ keepNamed: true }), weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
const glb = await io.writeBinary(doc);
fs.writeFileSync(path.join(site, 'studio.glb'), glb);
const webp = await sharp(path.join(build, 'lightmap.png')).webp({ quality: 92, smartSubsample: true }).toBuffer();
fs.writeFileSync(path.join(site, 'studio-light.webp'), webp);
console.log(`wrote studio.glb (${(glb.byteLength / 1024).toFixed(0)} KB, ${doc.getRoot().listMeshes().length} meshes), studio-light.webp (${(webp.byteLength / 1024).toFixed(0)} KB)`);
