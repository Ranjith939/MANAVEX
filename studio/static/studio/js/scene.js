// The 3D studio behind the page.
//
// Camera model: the page carries invisible markers (<span class="cam" data-cam="pose">).
// A marker's "scroll position" is where it crosses the middle of the viewport;
// between two markers the camera pose interpolates with smoothstep, and the
// rendered camera damps toward that pose. Scrolling is therefore the timeline:
// reversible, predictable, and never hijacked.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeScreen } from 'studio/screens';
import { buildSecurityCore, buildNeuralSculpture, buildAgentRobot, buildIdentityWall } from 'studio/artefacts';

const FOV = 42;
// Overall room brightness. Screens and LEDs ignore it (toneMapped: false), so
// the room can be well lit without washing out the monitors.
const EXPOSURE = 1.75;

// Screen sizes in metres, matching D:\GLB\js\studio\studioModel.js.
const SCREEN_SIZE = {
  proj: [1.3, 0.731], // tools/studio-model/wall_layout.json monitor.screen
  desk: [0.66, 0.38],
  desk_1: [1.0, 0.38],
  desk_screen2_2: [0.66, 0.38], // Sumant's second curved monitor
  laptop_2: [0.344, 0.194], // Sumant's 15.6" laptop (Charith's: the same, grey)
  desk_screen2_3: [0.24, 0.43],
  ai_screen: [0.57, 0.37],
  board: [1.0, 0.7],
  window_view: [11.2, 7],
  sketch: [0.29, 0.2],
  neon_sign: [1.7, 0.57],
};

// Material name → [detail texture, metres per tile, colour variation, roughness variation, panel seams].
const DETAIL = {
  floor: ['concrete', 1.6, 0.35, 0.3],
  wall: ['plaster', 2.0, 0.18, 0.08, true],
  wall_feature: ['plaster', 2.0, 0.18, 0.08],
  ceiling: ['plaster', 2.5, 0.15, 0],
  desk_top: ['wood', 1.4, 0.25, 0.15],
  wood: ['wood', 1.0, 0.25, 0.15],
  slat: ['wood', 0.9, 0.25, 0.1],
  rug: ['fabric', 0.3, 0.35, 0],
  chair: ['fabric', 0.2, 0.25, 0],
  chair_mesh: ['fabric', 0.08, 0.4, 0],
};

// A tileable greyscale texture (0–1 stretched to the full range), drawn once.
function detailTexture(kind, renderer, size = 256) {
  const hash = (x, y, px, py) => {
    const h = Math.sin((((x % px) + px) % px) * 127.1 + (((y % py) + py) % py) * 311.7) * 43758.5453;
    return h - Math.floor(h);
  };
  const noise = (x, y, px, py) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const u = (x - xi) ** 2 * (3 - 2 * (x - xi)), v = (y - yi) ** 2 * (3 - 2 * (y - yi));
    const a = hash(xi, yi, px, py), b = hash(xi + 1, yi, px, py), c = hash(xi, yi + 1, px, py), d = hash(xi + 1, yi + 1, px, py);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  // Periods px, py are the lattice cells across the tile, so every octave wraps.
  const fbm = (u, v, px, py, oct) => {
    let s = 0, amp = 0.5;
    for (let i = 0, f = 1; i < oct; i++, f *= 2, amp *= 0.5) s += amp * noise(u * px * f, v * py * f, px * f, py * f);
    return s;
  };
  const val = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      let n;
      if (kind === 'wood') { // grain runs along u
        const warp = fbm(u, v, 2, 8, 4);
        n = 0.3 * Math.sin(Math.PI * 2 * (v * 36 + warp * 3)) + 0.5 * fbm(u, v, 2, 24, 3) + 0.35 * fbm(u, v, 4, 160, 2);
      } else if (kind === 'concrete') {
        n = fbm(u, v, 5, 5, 6) + 0.35 * fbm(u, v, 40, 40, 2) - (hash(x, y, size, size) > 0.996 ? 0.5 : 0);
      } else if (kind === 'plaster') {
        n = fbm(u, v, 4, 4, 5) + 0.2 * fbm(u, v, 48, 48, 2);
      } else { // fabric: fine fibre noise over a weave
        n = fbm(u, v, 48, 48, 2) + 0.25 * Math.sin(x * Math.PI / 2) * Math.sin(y * Math.PI / 2);
      }
      val[y * size + x] = n;
    }
  }
  let lo = Infinity, hi = -Infinity;
  for (const n of val) { lo = Math.min(lo, n); hi = Math.max(hi, n); }
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  val.forEach((n, i) => {
    img.data.fill(Math.round(((n - lo) / (hi - lo)) * 255), i * 4, i * 4 + 3);
    img.data[i * 4 + 3] = 255;
  });
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

// World-space triplanar sampling of a detail texture (lightmapped meshes have
// no spare UVs), modulating base colour and roughness around their values.
// `seams` cuts fine panel grooves into vertical surfaces: a joint every 1.2 m
// along the wall and reveals at 1.05 m and 3.15 m, antialiased and fading out
// before they get thinner than a pixel.
function addDetail(mat, tex, scale, colour, rough, seams = false) {
  const f = (n) => n.toFixed(4);
  mat.customProgramCacheKey = () => `detail:${tex.id}:${f(scale)}:${f(colour)}:${f(rough)}:${seams}`;
  mat.onBeforeCompile = (s) => {
    s.uniforms.detailMap = { value: tex };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDetailPos;\nvarying vec3 vDetailN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vDetailPos = (modelMatrix * vec4(transformed, 1.0)).xyz * ${f(scale)};
        vDetailN = mat3(modelMatrix) * objectNormal;`);
    const seamCode = seams ? `
        vec3 seamN = abs(normalize(vDetailN));
        vec3 seamP = vDetailPos / ${f(scale)};
        float seamU = seamN.x > seamN.z ? seamP.z : seamP.x;
        float seamW = max(fwidth(seamU), fwidth(seamP.y));
        float seamD = min(abs(fract(seamU / 1.2 + 0.5) - 0.5) * 1.2, min(abs(seamP.y - 1.05), abs(seamP.y - 3.15)));
        float seam = (1.0 - smoothstep(0.003, 0.003 + seamW * 1.5, seamD)) * clamp(0.02 / max(seamW, 1e-4) - 1.0, 0.0, 1.0);
        diffuseColor.rgb *= 1.0 - 0.42 * seam * step(seamN.y, 0.5);` : '';
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D detailMap;
        varying vec3 vDetailPos;
        varying vec3 vDetailN;
        float detailSample() {
          vec3 w = pow(abs(normalize(vDetailN)), vec3(4.0));
          w /= w.x + w.y + w.z;
          return texture2D(detailMap, vDetailPos.zy).r * w.x
               + texture2D(detailMap, vDetailPos.xz).r * w.y
               + texture2D(detailMap, vDetailPos.yx).r * w.z;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float detailV = detailSample() * 2.0 - 1.0;
        diffuseColor.rgb *= 1.0 + ${f(colour)} * detailV;${seamCode}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + ${f(rough)} * detailV, 0.04, 1.0);`);
  };
}

export async function startStudio({ canvas, modelUrl, lightmapUrl, data, onProgress, tier }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: tier === 'high', powerPreference: 'high-performance' });
  // A phone ('low') has so few CSS pixels that 1.5 costs less than a laptop at 1.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, tier === 'mid' ? 1 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07080a);
  scene.fog = new THREE.Fog(0x07080a, 16, 34);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60);

  // Progress only reaches 1 when the studio is truly ready: the GLB download is
  // 0–0.8, parsing it 0.85, textures 0.9, shader compile 0.96; landing.js sets 1
  // when this function returns. Never steps backwards.
  let shown = 0;
  const progress = (p) => { if (p > shown) onProgress?.((shown = p)); };
  const [gltf, lightMap] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl, (e) => {
      if (e.total) progress((e.loaded / e.total) * 0.8);
    }),
    new THREE.TextureLoader().loadAsync(lightmapUrl),
  ]);
  progress(0.85);
  const root = gltf.scene;
  scene.add(root);
  root.updateMatrixWorld(true);
  const node = (name) => root.getObjectByName(name);

  // ---------------------------------------------------------------- lights
  // Most of the room's light (ambient with occlusion, ceiling panels, desk
  // lamps, screen glow, soft shadows) is baked in Blender Cycles into one
  // lightmap, stored in UV0 of every lit mesh (tools/studio-model/blender/
  // studio.py). Realtime: the wall spots and fill (for their highlights; they
  // are left out of the bake), and the desk and exit lights, which move.
  lightMap.flipY = false;
  lightMap.colorSpace = THREE.SRGBColorSpace;
  lightMap.channel = 0;
  lightMap.anisotropy = 4;
  const lightMapIntensity = node('studio')?.userData.lightmapIntensity ?? Math.PI;
  root.traverse((o) => {
    // The ceiling panels glow as lit fixtures, short of blazing white.
    if (o.material?.name === 'ceil_panel') o.material.emissiveIntensity = 0.45;
    // Blender props' LEDs and eyes keep their colour instead of clipping to white.
    if (/^prop_(led|robot_eye|gpu_rgb)/.test(o.material?.name || '')) o.material.emissiveIntensity = 1.1;
    // The project wall's cove lines: pure warm light, not bleached by the exposure.
    if (o.material?.name === 'cove_warm') o.material.toneMapped = false;
    // desk_0's screens (desk.glb, own textures) glow like every other screen: unlit, so
    // the desk lamp's highlight and reflections don't wash their picture out.
    if (o.isMesh && o.material.map && /^screen_/.test(o.material.name)) {
      o.material.map.anisotropy = 8;
      o.material = new THREE.MeshBasicMaterial({ map: o.material.map, color: new THREE.Color().setScalar(0.9), toneMapped: false });
      return;
    }
    if (!o.isMesh || !o.geometry.attributes.uv || !o.material.isMeshStandardMaterial || o.material.map) return;
    o.material.lightMap = lightMap;
    o.material.lightMapIntensity = lightMapIntensity;
  });
  // Surface detail: flat colours read as CG, so the big surfaces get grain,
  // mottling and roughness variation from tileable textures drawn here.
  const detailMaps = {};
  const patched = new Set();
  root.traverse((o) => {
    const spec = o.isMesh && DETAIL[o.material?.name];
    if (!spec || patched.has(o.material)) return;
    patched.add(o.material);
    if (o.material.name === 'floor') o.material.roughness = 0.26; // sealed concrete: blurry screen reflections
    const [kind, tile, colour, rough, seams] = spec;
    addDetail(o.material, (detailMaps[kind] ||= detailTexture(kind, renderer)), 1 / tile, colour, rough, seams);
  });
  // Few dynamic lights on purpose: every lit pixel loops over all of them.
  [-3.3, 3.3].forEach((x) => {
    const s = new THREE.SpotLight(0xdfe8ff, 34, 13, 0.85, 0.75, 1.6);
    s.position.set(x, 4.05, -2.4);
    s.target.position.set(x, 2.0, -6);
    scene.add(s, s.target);
  });
  const fill = new THREE.PointLight(0xffc690, 6, 14, 1.6);
  fill.position.set(0, 3.6, 4.5);
  scene.add(fill);
  // Soft overhead fill so shelves, chairs and corners read out of the shadows
  // (a flat ambient term: costs nothing per pixel next to the spots).
  scene.add(new THREE.HemisphereLight(0xe6ecf5, 0x3a332c, 3.0));
  // RGB floor strips (back and left walls): a rainbow flowing out of the
  // back-left corner. They get their own material, since led_warm is shared
  // with desk props; their baked spill on the floor stays warm.
  const rgbTime = { value: 0 };
  root.traverse((o) => {
    if (!o.isMesh || o.material.name !== 'led_warm') return;
    const b = new THREE.Box3().setFromObject(o);
    if (b.max.y > 0.1 || b.max.x - b.min.x < 5) return;
    o.material = o.material.clone();
    o.material.toneMapped = false; // like the screens: pure colour, not bleached by the exposure
    o.material.customProgramCacheKey = () => 'rgb-strip';
    o.material.onBeforeCompile = (s) => {
      s.uniforms.rgbTime = rgbTime;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRgbPos;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvRgbPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float rgbTime;\nvarying vec3 vRgbPos;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          // x + z is the distance along either wall from the corner; hue cycles every ~14 m.
          float hue = fract((vRgbPos.x + vRgbPos.z) * 0.07 - rgbTime * 0.12);
          vec3 rgb = clamp(abs(mod(hue * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
          totalEmissiveRadiance = rgb;`);
    };
  });

  // --------------------------------------------------------------- screens
  const screens = [];
  function screen(meshName, visual, accent, size, extra = {}, px = 768) {
    const mesh = node(meshName);
    if (!mesh) return null;
    const [w, h] = size;
    const W = px, H = Math.round((px * h) / w);
    const sc = makeScreen(visual, accent, W, H, extra);
    const tex = new THREE.CanvasTexture(sc.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    mesh.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    const item = { mesh, sc, tex, last: -1, hot: false };
    sc.draw(1.5);
    tex.needsUpdate = true;
    screens.push(item);
    return item;
  }

  // A project with a real site shows a capture of it instead of a drawn screen
  // (a team member's photo goes on their desk tablet, below). The loading screen
  // waits for these too (a broken image just leaves its screen blank).
  const photos = [];
  function photo(meshName, url) {
    const mesh = node(meshName);
    if (!mesh) return;
    let done;
    photos.push(new Promise((r) => (done = r)));
    const tex = new THREE.TextureLoader().load(url, done, undefined, done);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    mesh.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  }
  // A project with a video (Sanketa's bench test) plays it, muted and looping, while
  // its monitor is in view; reduced motion leaves it on its first frame.
  const videos = [];
  // It downloads only when the monitor first comes into view; until it plays,
  // the project's still is on the screen.
  function video(meshName, url, poster) {
    const mesh = node(meshName);
    if (!mesh) return;
    const v = document.createElement('video');
    Object.assign(v, { src: url, muted: true, loop: true, playsInline: true, preload: 'none' });
    v.setAttribute('muted', '');
    const tex = new THREE.VideoTexture(v);
    tex.colorSpace = THREE.SRGBColorSpace;
    const still = poster && new THREE.TextureLoader().load(poster);
    if (still) still.colorSpace = THREE.SRGBColorSpace;
    mesh.material = new THREE.MeshBasicMaterial({ map: still || tex, toneMapped: false });
    v.addEventListener('playing', () => { mesh.material.map = tex; }, { once: true });
    videos.push({ mesh, v });
  }
  const stillMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  data.projects.forEach((p, k) => (p.video
    ? video(`proj_screen_${k}`, p.video, p.screen)
    : p.screen
      ? photo(`proj_screen_${k}`, p.screen)
      : screen(`proj_screen_${k}`, p.visual, p.accent, SCREEN_SIZE.proj, p, 896)));
  data.team.forEach((m, k) => {
    if (m.screen) photo(`desk_screen_${k}`, m.screen); // a real capture of that monitor
    else screen(`desk_screen_${k}`, m.visual, m.accent, SCREEN_SIZE[`desk_${k}`] || SCREEN_SIZE.desk, m, k === 1 ? 1024 : 768);
  });
  if (data.team[2]?.screen2) photo('desk_screen2_2', data.team[2].screen2);
  else screen('desk_screen2_2', 'sumant2', data.team[2]?.accent, SCREEN_SIZE.desk_screen2_2, {}, 768);
  screen('desk_screen2_3', 'charith2', data.team[3]?.accent, SCREEN_SIZE.desk_screen2_3, {}, 256);
  screen('ai_screen', 'ai', '#7cf0ff', SCREEN_SIZE.ai_screen, {}, 640);
  if (data.laptop) photo('laptop_screen', data.laptop);
  screen('laptop_screen_2', 'wallpaper', '#9b7bff', SCREEN_SIZE.laptop_2, {}, 768)?.mesh.material.color.setScalar(0.8);
  screen('laptop_screen_3', 'bloom', '#4c8df6', SCREEN_SIZE.laptop_2, {}, 768)?.mesh.material.color.setScalar(0.8);
  if (data.wallArt) photo('wall_art', data.wallArt); // the project wall's design, colours final (tools/studio-model/wall_art.py)
  // The meeting-table laptops are cabled to the wall: each shows its monitor's picture.
  data.projects.forEach((_, k) => {
    const lap = node(`table_screen_${k}`), wall = node(`proj_screen_${k}`);
    if (lap && wall) lap.material = wall.material;
  });
  const board = screen('board_screen', 'board', '#f1efe9', SCREEN_SIZE.board, { projects: data.board || [] }, 768);
  board?.mesh.material.color.setScalar(0.55); // a whiteboard, not a light source, in the dark room
  screen('window_view', 'city', '#8fb4ff', SCREEN_SIZE.window_view, {}, 1600)?.mesh.material.color.setScalar(0.7);
  if (data.team[1]?.screen2) photo('desk_screen2_1', data.team[1].screen2); // Ranjith's second monitor
  // Ranjith's design sketches: paper under a desk lamp, not a light source.
  [0, 1].forEach((v) => screen(`sketch_${v}`, 'sketch', '#2f5d9e', SCREEN_SIZE.sketch, { variant: v }, 700)?.mesh.material.color.setScalar(0.62));
  screen('neon_sign', 'neon', '#6fd3ff', SCREEN_SIZE.neon_sign, {}, 1024);

  // ------------------------------------------------- per-desk accent + lamp
  // One light travels to whichever desk the camera is visiting and takes that
  // person's colour; five always-on lamps would cost five lights per pixel.
  const desks = data.team.map((m, k) => {
    const group = node(`desk_${k}`);
    const led = node(`led_desk_${k}`);
    if (led) led.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(m.accent), toneMapped: false });
    return {
      group,
      lampPos: group ? group.localToWorld(new THREE.Vector3(0, 1.25, -0.05)) : new THREE.Vector3(),
      color: new THREE.Color(m.accent).lerp(new THREE.Color(0xffd9a0), 0.55),
    };
  });
  const deskLight = new THREE.PointLight(0xffd9a0, 0, 3.4, 1.4);
  scene.add(deskLight);
  const kiosk = node('ai_kiosk');
  const exitLight = new THREE.PointLight(0xfff1dc, 0, 9, 1.4);
  exitLight.position.set(6.9, 1.8, 3.25);
  scene.add(exitLight);
  const exitGlow = node('exit_glow');
  const spinners = ['spin_4', 'ai_ring'].map(node).filter(Boolean);
  const cradle = ['cradle_l', 'cradle_r'].map(node);
  // At a desk, its chair rolls back from the desk; it returns when the camera moves on.
  const CHAIR_BACK = 0.45; // metres, along the desk's +z (away from it)
  const chairs = data.team.map((_, k) => {
    const c = node(`chair_${k}`);
    return c && { c, z: c.position.z, off: 0 };
  });

  // Tablets: one on a kickstand on every desk (SPOT), turned to the desk camera
  // (poses desk:k). Its lock screen shows the member's photo; clicking it grows
  // that member's full card out of it.
  const members = [...document.querySelectorAll('.member')];
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xaab39c, roughness: 0.32, metalness: 0.85 }); // sage aluminium
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.08, metalness: 0.2 });
  const CARD_DIM = 0.82, CARD_HOT = 1; // the screen brightens under the pointer
  const TW = 0.17, TH = 0.25, TD = 0.0065, TR = 0.013; // an 11" tablet in portrait
  const rounded = (w, h, r) => {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  const shellGeo = new THREE.ExtrudeGeometry(rounded(TW, TH, TR), { depth: TD - 0.002, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2, curveSegments: 8 });
  shellGeo.translate(0, 0, -TD / 2 + 0.001);
  const glassGeo = new THREE.ShapeGeometry(rounded(TW - 0.003, TH - 0.003, TR - 0.0015), 8);
  // Desk-local spots, each clear of that desk's props and artefact from its desk camera.
  const SPOT = [[-0.75, 0.753, 0.06], [-0.75, 0.75, -0.12], [0.66, 0.75, 0.22], [-0.62, 0.75, -0.26], [-0.66, 0.75, 0.26]];
  const tablets = data.team.map((m, k) => {
    const g = desks[k].group;
    if (!g) return null;
    const [x, top, z] = SPOT[k];
    const stand = new THREE.Group();
    stand.position.set(x, top, z);
    stand.rotation.y = Math.atan2(0.5 - x, 2.2 - z);
    g.add(stand);
    const tilt = 0.28; // leans back on its kickstand
    const tab = new THREE.Group();
    tab.rotation.x = -tilt;
    stand.add(tab);
    const shell = new THREE.Mesh(shellGeo, shellMat);
    shell.position.y = TH / 2 + 0.002;
    tab.add(shell);
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.set(0, shell.position.y, TD / 2 + 0.0002);
    tab.add(glass);
    // Kickstand: hinged high on the back, its foot on the desk behind.
    const hinge = new THREE.Vector3(0, TH * 0.68, -TD / 2).applyEuler(tab.rotation), lean = 0.42;
    const len = hinge.y / Math.cos(lean);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(TW * 0.8, len, 0.003), shellMat);
    leg.position.copy(hinge).add(new THREE.Vector3(0, -Math.cos(lean), -Math.sin(lean)).multiplyScalar(len / 2));
    leg.rotation.x = lean;
    stand.add(leg);

    const sc = makeScreen('tablet', m.accent, 480, 726, m);
    const tex = new THREE.CanvasTexture(sc.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const redraw = () => { sc.draw(0); tex.needsUpdate = true; };
    redraw();
    if (m.photo) { // the loading screen waits for it, like the other photos
      const img = new Image();
      m.img = img;
      photos.push(new Promise((done) => {
        img.onload = () => { redraw(); done(); };
        img.onerror = done;
      }));
      img.src = m.photo;
    }
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.154, 0.233),
      new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color().setScalar(CARD_DIM), toneMapped: false }));
    screenMesh.position.set(0, shell.position.y, TD / 2 + 0.0004);
    screenMesh.userData.member = k;
    tab.add(screenMesh);
    // A soft glow in the member's colour behind the tablet, so it reads as something to click.
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(TW + 0.024, TH + 0.024), new THREE.MeshBasicMaterial({
      color: new THREE.Color(m.accent), transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false,
    }));
    halo.position.set(0, shell.position.y, -TD / 2 - 0.004);
    tab.add(halo);
    screenMesh.userData.halo = halo;
    screenMesh.userData.targetId = `desk:${k}`; // in Explore, a tablet selects its desk
    return screenMesh;
  }).filter(Boolean);

  // ------------------------------------------- desk artefacts + identity wall
  // Original runtime pieces (artefacts.js). Desk-local (x, z) on the 0.75 m top
  // were found by ray-casting each desk: clear of the existing props and below
  // the desk camera's sight-lines to that desk's screens.
  const artefacts = [
    [2, buildSecurityCore, 0.45, 0.31],
    [3, buildNeuralSculpture, 0.3, -0.03],
    [4, buildAgentRobot, -0.34, 0.05],
  ].map(([k, build, x, z]) => {
    const g = desks[k]?.group;
    if (!g) return null;
    const a = build(data.team[k]?.accent || '#6fd3ff');
    a.position.set(x, 0.75, z);
    a.rotation.y = Math.atan2(0.5 - x, 2.2 - z); // front toward the desk camera (poses desk:k)
    a.scale.setScalar(1.2);
    g.add(a);
    return a;
  }).filter(Boolean);
  // Identity wall: beside the neon sign on the left wall, facing into the room.
  let identity = null;
  const neon = node('neon_sign');
  const wordmark = document.querySelector('.nav__brand .wordmark');
  if (neon && wordmark) {
    try {
      identity = buildIdentityWall(wordmark.outerHTML);
      const at = neon.getWorldPosition(new THREE.Vector3());
      identity.position.set(at.x - 0.032, at.y, at.z + 2.35); // back face on the wall (the neon's screen is 0.032 m off it)
      identity.rotation.y = Math.PI / 2;
      scene.add(identity);
    } catch (err) {
      console.warn('Studio: identity wall skipped.', err);
      identity = null;
    }
  }
  scene.updateMatrixWorld(true);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  // The canvas's size (resize below). On a phone it is the screen without the
  // browser's bars (100vh), so their showing and hiding doesn't resize the scene.
  let vw = 1, vh = 1;
  // Page UI that sits over the canvas; a click there is not a click on the room.
  const UI = 'a, button, input, textarea, select, summary, label, nav, .member__card, .panel, .terminal, .chat, .focus, .hotspots, .modebar';
  function aimRay(e) {
    if (e.target.closest?.(UI)) return false;
    ndc.set((e.clientX / vw) * 2 - 1, -(e.clientY / vh) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return true;
  }
  function cardAt(e) {
    return aimRay(e) ? ray.intersectObjects(tablets, false)[0]?.object ?? null : null;
  }

  // ----------------------------------------------------------- studio targets
  // Everything Explore can select, by stable id: screen:k,
  // desk:k, art:k, identity, board, ai, exit. Each object that picks a target
  // carries userData.targetId (on it or a parent). Desks, the kiosk and the
  // door pick through invisible boxes; a box loses to any real pickable object
  // inside it, so an artefact or tablet wins over its own desk. Poses
  // are resolved by name when focused (see poses below).
  const targets = new Map();
  const pickables = [];
  function proxy(obj) {
    const box = new THREE.Box3().setFromObject(obj);
    const m = new THREE.Mesh(new THREE.BoxGeometry(...box.getSize(new THREE.Vector3()).toArray()));
    box.getCenter(m.position);
    m.visible = false;
    m.userData = { proxy: true, box };
    m.updateMatrixWorld();
    return m;
  }
  function target(id, label, pose, objects) {
    objects = objects.filter(Boolean);
    if (!objects.length) return;
    objects.forEach((o) => {
      o.userData.targetId ??= id;
      pickables.push(o);
    });
    // The reticle frames the first object only (a monitor, not also its laptop on the table).
    const box = objects[0].userData.box || new THREE.Box3().setFromObject(objects[0]);
    targets.set(id, { id, label, pose, box });
  }
  const pad2 = (n) => String(n).padStart(2, '0');
  data.projects.forEach((p, k) => target(`screen:${k}`, `${pad2(k + 1)} · ${p.name}`, `near:${k}`, [node(`proj_screen_${k}`), node(`table_screen_${k}`)]));
  data.team.forEach((m, k) => {
    const g = desks[k].group;
    if (!g) return;
    const box = proxy(g);
    box.userData.targetId = `desk:${k}`;
    target(`desk:${k}`, `${m.name} · workstation`, `desk:${k}`, [box, tablets.find((v) => v.userData.member === k)]);
  });
  // Artefacts are mostly air (wires, nodes), so each also picks through a box
  // around it; not a proxy, so it still wins over its desk's box.
  artefacts.forEach((a) => {
    const hit = proxy(a);
    hit.userData.proxy = false;
    target(a.userData.targetId, data.team[a.userData.desk]?.artefact?.name || 'Desk artefact', a.userData.targetId, [a, hit]);
  });
  target('identity', 'MANAVEX identity wall', 'identity', [identity, neon]);
  target('board', 'Project board', 'board', [node('board_screen')]);
  target('ai', 'AI terminal', 'ai', [kiosk && proxy(kiosk)]);
  target('exit', 'Exit · Contact', 'exit', [node('exit_door') && proxy(node('exit_door'))]);
  const targetOf = (o) => {
    for (; o; o = o.parent) if (o.userData.targetId) return o.userData.targetId;
    return null;
  };
  // The target under the pointer, if nothing else in the room is in front of it.
  function pickAt(e) {
    if (!aimRay(e)) return null;
    const hits = ray.intersectObjects(pickables, true);
    let hit = hits[0];
    if (hit?.object.userData.proxy) {
      const { box } = hit.object.userData;
      hit = hits.find((h) => !h.object.userData.proxy && box.containsPoint(h.point)) || hit;
    }
    if (!hit) return null;
    const front = ray.intersectObject(root, true).find((h) => h.object.visible)?.distance ?? Infinity;
    return hit.distance <= front + 0.05 ? targetOf(hit.object) : null;
  }

  // Holograms: each member card's holo box turns a hologram of one object from
  // that member's own desk, the one that shows their skill: the IoT kit, the
  // 3D printer, the Wi-Fi testing kit, the GPU, the desk robot. One small
  // renderer, drawn only while a card is open; its canvas moves between cards.
  const HOLO_PICK = ['iot_kit', 'model_print', 'prop_wifi_kit', 'prop_gpu', 'prop_robot']; // a node, or a material inside one
  const holo = { renderer: null, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(28, 16 / 9, 0.1, 20), models: [], w: 0, h: 0 };
  holo.camera.position.set(0, 0.5, 3.1);
  holo.camera.lookAt(0, -0.02, 0);
  const holoTint = new THREE.Color();
  const holoMat = new THREE.ShaderMaterial({
    uniforms: { color: { value: holoTint }, time: rgbTime },
    vertexShader: `
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        vec4 p = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        vec4 w = modelMatrix * p;
        vN = normalize(mat3(modelMatrix) * n);
        vV = normalize(cameraPosition - w.xyz);
        vY = w.y;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    // Glass-like: faint faces, bright rims, scan lines drifting upward.
    fragmentShader: `
      uniform vec3 color; uniform float time;
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        float scan = 0.7 + 0.3 * sin(vY * 110.0 - time * 4.0);
        gl_FragColor = vec4(color * (0.1 + 0.9 * rim) * scan, 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const holoLines = new THREE.LineBasicMaterial({ color: holoTint, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  const holoBase = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(Array.from({ length: 64 }, (_, i) => new THREE.Vector3(Math.cos((i / 64) * Math.PI * 2) * 0.62, 0, Math.sin((i / 64) * Math.PI * 2) * 0.62))),
    holoLines,
  );
  function holoModel(k) {
    if (holo.models[k]) return holo.models[k];
    const desk = node(`desk_${k}`), key = HOLO_PICK[k];
    const src = desk?.getObjectByName(key) ?? desk?.children.find((c) => {
      let hit = false;
      c.traverse((o) => { hit ||= o.material?.name === key; });
      return hit;
    });
    if (!src) return null;
    const copy = src.clone(true);
    copy.position.set(0, 0, 0);
    copy.traverse((o) => {
      if (!o.isMesh) return;
      o.material = holoMat;
      if (!o.isInstancedMesh) o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 30), holoLines));
    });
    copy.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(copy), size = box.getSize(new THREE.Vector3());
    copy.position.sub(box.getCenter(new THREE.Vector3()));
    // Spin about its own vertical; a flat object (a board, a kit) also leans
    // toward the viewer, or it would read as a sliver edge-on.
    const spin = new THREE.Group().add(copy);
    const across = Math.hypot(size.x, size.z), flat = size.y < 0.4 * across;
    const s = (flat ? 1.4 : 1.15) / Math.max(across, size.y);
    spin.scale.setScalar(s);
    const model = new THREE.Group().add(spin);
    if (flat) model.rotation.x = 0.5;
    model.userData = { spin, floor: -(flat ? 0.5 : (size.y * s) / 2) - 0.04 };
    return (holo.models[k] = model);
  }
  function holoShow(k) {
    const model = holoModel(k), box = members[k]?.querySelector('.hud__tunnel');
    if (!model || !box) return;
    if (!holo.renderer) {
      holo.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      holo.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      holo.renderer.domElement.className = 'hud__holo';
    }
    box.append(holo.renderer.domElement);
    holo.scene.clear();
    holo.scene.add(model, holoBase);
    holoBase.position.y = model.userData.floor;
    holoTint.set(data.team[k]?.accent || '#6fd3ff');
  }
  function holoDraw(dt) {
    const c = holo.renderer?.domElement;
    if (openMember < 0 || !c?.isConnected) return;
    const w = c.parentElement.clientWidth, h = c.parentElement.clientHeight;
    if (w !== holo.w || h !== holo.h) {
      holo.renderer.setSize((holo.w = w), (holo.h = h), false);
      holo.camera.aspect = w / h;
      holo.camera.updateProjectionMatrix();
    }
    holo.scene.children[0].userData.spin.rotation.y += dt * 0.6;
    holo.renderer.render(holo.scene, holo.camera);
  }

  let openMember = -1, hot = null;
  // Until the first card is opened, a hint pill points at the card on the desk in view.
  let opened = false;
  try { opened = localStorage.getItem('mx-card-opened') === '1'; } catch { /* storage blocked */ }
  const hint = document.createElement('div');
  hint.className = 'vcard-hint';
  hint.setAttribute('aria-hidden', 'true');
  hint.innerHTML = '<span class="vcard-hint__dot"></span>Tap the tablet for details';
  document.body.append(hint);
  const hintPos = new THREE.Vector3();
  let cardOpener = null; // focus returns here when the card closes
  function openCard(tab) {
    closeCard();
    cardOpener = document.activeElement;
    const k = tab.userData.member;
    const card = members[k]?.querySelector('.member__card');
    if (!card) return;
    // Grow from the tablet's spot on screen.
    const p = tab.getWorldPosition(new THREE.Vector3()).project(camera);
    const sx = ((p.x + 1) / 2) * vw, sy = ((1 - p.y) / 2) * vh;
    const left = (window.innerWidth - card.offsetWidth) / 2, top = (window.innerHeight - card.offsetHeight) / 2;
    card.style.transformOrigin = `${sx - left}px ${sy - top}px`;
    members[k].classList.add('is-open');
    openMember = k;
    holoShow(k);
    if (!opened) {
      opened = true;
      try { localStorage.setItem('mx-card-opened', '1'); } catch { /* storage blocked */ }
    }
    card.querySelector('.member__close')?.focus({ preventScroll: true });
  }
  function closeCard() {
    if (openMember < 0) return;
    // Drop focus too, or :focus-within would keep the card showing.
    if (members[openMember].contains(document.activeElement)) document.activeElement.blur();
    members[openMember].classList.remove('is-open');
    openMember = -1;
    if (cardOpener?.isConnected && cardOpener !== document.body) cardOpener.focus({ preventScroll: true });
    cardOpener = null;
  }

  // One selection flow. On the scrolling page the room's only clickable things
  // are the desk tablets; in the studio (Explore) every target is, and
  // a pick goes to onSelect (explore.js).
  let mode = 'scroll';
  let focusPose = null; // the studio's camera target (see focus below)
  let onSelect = () => {};
  window.addEventListener('click', (e) => {
    if (e.target.closest('.member__close')) return closeCard();
    if (e.target.closest('.member__card')) return;
    if (mode === 'studio') {
      if (e.target.closest(UI)) return; // e.g. the panel button that just opened a card
      if (openMember >= 0) return closeCard();
      const id = pickAt(e);
      if (id) onSelect(id);
      return;
    }
    const v = cardAt(e);
    if (v) openCard(v);
    else closeCard();
  });
  // A card closes first; explore.js sees defaultPrevented and leaves its panel alone.
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openMember >= 0) {
      closeCard();
      e.preventDefault();
    }
  });
  // Hover: cards on the page; in the studio, the target under a mouse pointer,
  // picked at most ~12 times a second from the render loop.
  let hovered = null, highlighted = null, lastPointer = null, lastPick = 0;
  window.addEventListener('pointermove', (e) => {
    if (mode === 'studio') {
      lastPointer = e.pointerType === 'mouse' ? e : null;
      if (!lastPointer) hovered = null;
      return;
    }
    const v = e.pointerType === 'mouse' ? cardAt(e) : null;
    if (v === hot) return;
    hot?.material.color.setScalar(CARD_DIM);
    v?.material.color.setScalar(CARD_HOT);
    document.documentElement.style.cursor = v ? 'pointer' : '';
    hot = v;
  }, { passive: true });

  // The reticle: corner brackets and a name around the hovered target, or the
  // one whose button has keyboard focus (highlight). Not colour alone: a frame
  // and a label.
  const reticle = document.createElement('div');
  reticle.className = 'reticle';
  reticle.setAttribute('aria-hidden', 'true');
  reticle.innerHTML = '<span class="reticle__label"></span>';
  document.body.append(reticle);
  const reticleLabel = reticle.firstChild;
  const corner = new THREE.Vector3();
  let reticleId = null;
  function drawReticle() {
    const id = mode === 'studio' ? hovered || highlighted : null;
    if (id !== reticleId) {
      reticleId = id;
      reticleLabel.textContent = id ? targets.get(id)?.label || '' : '';
    }
    const t = id && targets.get(id);
    let on = !!t;
    if (t) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? t.box.max.x : t.box.min.x, i & 2 ? t.box.max.y : t.box.min.y, i & 4 ? t.box.max.z : t.box.min.z).project(camera);
        if (corner.z > 1) { on = false; break; } // behind the camera
        x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x);
        y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y);
      }
      if (on) {
        const W = vw, H = vh;
        const l = Math.max(8, ((x0 + 1) / 2) * W), r = Math.min(W - 8, ((x1 + 1) / 2) * W);
        const tp = Math.max(8, ((1 - y1) / 2) * H), b = Math.min(H - 8, ((1 - y0) / 2) * H);
        on = r - l > 4 && b - tp > 4;
        reticle.style.transform = `translate(${l.toFixed(1)}px, ${tp.toFixed(1)}px)`;
        reticle.style.width = `${(r - l).toFixed(1)}px`;
        reticle.style.height = `${(b - tp).toFixed(1)}px`;
      }
    }
    reticle.classList.toggle('is-on', on);
  }

  // ------------------------------------------------------------------ poses
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const poses = {
    wall: { p: v3(2.6, 2.25, 6.2), t: v3(2.6, 2.1, -6) }, // the whole wall, monitor grid in frame
    teamIntro: { p: v3(0.4, 3.5, 7.6), t: v3(0, 0.7, 1.0) },
    teamAll: { p: v3(-0.6, 3.1, 8.2), t: v3(0.2, 0.8, 1.0) },
  };
  // A portrait screen (a phone) widens the lens rather than crop each view to
  // a sliver: it keeps the width a square window would see at FOV, so a desk's
  // tablet, at its edge, stays in view.
  const NARROW = 1;
  const baseFov = () => (camera.aspect >= NARROW ? FOV
    : THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * NARROW) / camera.aspect)));
  const fitDistance = (w, h) => {
    const t = Math.tan(THREE.MathUtils.degToRad(baseFov() / 2));
    return Math.min(h / 2 / t, w / 2 / (t * camera.aspect));
  };
  function framePoses(aspect) {
    data.projects.forEach((_, k) => {
      const m = node(`proj_screen_${k}`);
      if (!m) return;
      const c = m.getWorldPosition(new THREE.Vector3());
      const n = v3(0, 0, 1);
      const [w, h] = SCREEN_SIZE.proj;
      poses[`screen:${k}`] = { p: c.clone().addScaledVector(n, fitDistance(w, h) * 0.86), t: c.clone() };
      poses[`near:${k}`] = { p: c.clone().addScaledVector(n, 2.0).add(v3(-0.15, -0.04, 0)), t: c.clone().add(v3(0, -0.04, 0)) };
      poses[`back:${k}`] = { p: c.clone().addScaledVector(n, 3.3).add(v3(0, 0.26, 0)), t: c.clone().add(v3(0, -0.18, 0)) };
    });
    // A tall screen can't hold a whole desk: its view slides toward the tablet,
    // the desk's one thing to tap, so the tablet and its hint stay clear of the edge.
    const lean = aspect < 1 ? 0.6 : 0;
    data.team.forEach((_, k) => {
      const g = desks[k].group;
      if (!g) return;
      const dx = (SPOT[k][0] - 0.05) * lean;
      poses[`desk:${k}`] = { p: g.localToWorld(v3(0.5 + dx, 1.72, 2.2)), t: g.localToWorld(v3(0.05 + dx, 0.95, -0.2)) };
    });
  }
  // Square on to the roadmap board (the view offset in resize() keeps it clear of the panel).
  // World space: the compressed GLB scales mesh nodes, so local units aren't metres.
  const boardFace = node('board_screen');
  if (boardFace) {
    const c = boardFace.getWorldPosition(new THREE.Vector3()).add(v3(0, -0.15, 0)); // board sits above the panel
    const n = v3(0, 0, 1).applyQuaternion(boardFace.getWorldQuaternion(new THREE.Quaternion()));
    poses.board = { p: c.clone().addScaledVector(n, 2.0), t: c };
  }
  if (kiosk) poses.ai = { p: kiosk.localToWorld(v3(0.35, 1.75, 3.1)), t: kiosk.localToWorld(v3(0, 1.4, 0)) };
  poses.exit = { p: v3(3.6, 1.7, 3.9), t: v3(7.6, 1.45, 3.25) };
  // Studio-only poses. Overview: the whole floor and the wall, from the entrance.
  // Overview: the whole studio, every desk and the whole project wall, left of the
  // object list. No lens at FOV can hold it from inside the room (the desks are
  // ~12.5 m wide but only ~8 m away), so this pose widens it to a 96° horizontal
  // view (frame() eases fov; 68° vertical at 16:10).
  poses.overview = { p: v3(0, 3.8, 8.8), t: v3(0.25, 0.85, -0.5), hfov: 96 };
  poses.hero = poses.overview; // a visitor's first view, once the loader opens: the whole studio
  // Each artefact close up, from just in front of its desk and above the chair
  // (which rolls back: near is the desk).
  artefacts.forEach((a) => {
    const k = a.userData.desk, g = desks[k].group, { x, z } = a.position;
    poses[`art:${k}`] = { p: g.localToWorld(v3(x + 0.12, 1.32, z + 0.72)), t: g.localToWorld(v3(x, 0.86, z)), near: `desk:${k}` };
  });
  if (identity) {
    const c = identity.position;
    poses.identity = { p: v3(c.x + 3.6, 2.05, c.z + 0.25), t: v3(c.x, 2.2, c.z) };
  }

  // ---------------------------------------------------------------- markers
  let markers = [];
  function measure() {
    const half = window.innerHeight * 0.5;
    markers = [...document.querySelectorAll('.cam')]
      .filter((el) => poses[el.dataset.cam])
      .map((el) => ({
        pose: el.dataset.cam,
        dim: Number(el.dataset.dim || 0),
        light: Number(el.dataset.light || 0),
        y: el.getBoundingClientRect().top + window.scrollY - half,
      }));
  }

  const smooth = (t) => t * t * (3 - 2 * t);
  const goal = { p: new THREE.Vector3(), t: new THREE.Vector3(), fov: FOV, dim: 0, light: 0, pose: 'hero', near: 'hero' };
  // A pose may widen the lens to a horizontal angle (the studio overview), so a
  // narrower window zooms out to keep the same width in view; else FOV.
  const lensOf = (pose) => (pose?.hfov
    ? Math.min(85, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(pose.hfov / 2)) / camera.aspect)))
    : baseFov());
  function evaluate() {
    const y = window.scrollY;
    if (!markers.length) return;
    let i = 0;
    while (i < markers.length - 1 && markers[i + 1].y <= y) i++;
    const a = markers[i];
    const b = markers[Math.min(i + 1, markers.length - 1)];
    const span = Math.max(1, b.y - a.y);
    const t = a === b ? 0 : smooth(Math.min(1, Math.max(0, (y - a.y) / span)));
    const pa = poses[a.pose], pb = poses[b.pose];
    goal.p.lerpVectors(pa.p, pb.p, t);
    goal.t.lerpVectors(pa.t, pb.t, t);
    goal.fov = lensOf(pa) + (lensOf(pb) - lensOf(pa)) * t;
    goal.dim = a.dim + (b.dim - a.dim) * t;
    goal.light = a.light + (b.light - a.light) * t;
    goal.near = t < 0.5 ? a.pose : b.pose;
  }

  // ------------------------------------------------------------------ sizing
  const root$ = document.documentElement;
  // Push the subject right of centre on wide screens; the reading column (or the
  // studio's panel) is on the left. The studio's overview has no panel but the
  // object list on the right, so it pushes left instead. Eased in frame().
  const shiftGoal = () => {
    const w = window.innerWidth;
    if (mode === 'studio') return w < 1100 ? 0 : focusPose?.key === 'overview' ? -0.09 : 0.14;
    if (goal.near === 'hero') return 0; // no reading column beside the first view
    return w >= 1100 ? 0.14 : w >= 900 ? 0.08 : 0;
  };
  let shift = 0;
  function applyShift() {
    if (Math.abs(shift) > 1e-4) camera.setViewOffset(vw, vh, -vw * shift, 0, vw, vh);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function resize() {
    vw = canvas.clientWidth;
    vh = canvas.clientHeight;
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    shift = shiftGoal();
    applyShift();
    framePoses(camera.aspect);
    measure();
  }
  resize();
  let resizing = false; // coalesce a drag-resize into one resize per frame
  window.addEventListener('resize', () => {
    if (resizing) return;
    resizing = true;
    requestAnimationFrame(() => { resizing = false; resize(); });
  });
  new ResizeObserver(() => measure()).observe(document.querySelector('main'));
  document.fonts?.ready.then(measure);

  evaluate();
  const cur = { p: goal.p.clone(), t: goal.t.clone(), dim: 0, light: 0 };

  // ------------------------------------------------------------------ focus
  // In the studio the camera flies to a target's pose instead of following the
  // scroll. One move at a time: a new focus restarts the move from wherever the
  // camera is, so rapid clicks re-aim it and nothing can complete late.
  // focus(null) flies back to the scroll position's pose and hands over to it.
  // The move eases in and out over a time that grows with distance, and arcs
  // up a little so it clears desks, lamps and the roadmap board.
  const move = { p: new THREE.Vector3(), t: new THREE.Vector3(), start: 0, dur: 0, lift: 0 };
  function focus(id) {
    const key = id == null ? null : targets.get(id)?.pose ?? id;
    const pose = key && poses[key];
    if (key && !pose) {
      console.warn(`Studio: no camera pose for "${id}".`);
      return false;
    }
    focusPose = pose ? { ...pose, key, near: pose.near || key, light: key === 'exit' ? 0.45 : 0 } : null;
    if (!pose) evaluate();
    const dist = (pose ? pose.p : goal.p).distanceTo(cur.p);
    move.p.copy(cur.p);
    move.t.copy(cur.t);
    move.start = elapsed;
    move.dur = stillMotion ? 0 : THREE.MathUtils.clamp(0.7 + dist * 0.16, 0.8, 2.4);
    move.lift = Math.min(0.7, dist * 0.08);
    return true;
  }

  // ------------------------------------------------------------------- loop
  const frustum = new THREE.Frustum();
  const projScreen = new THREE.Matrix4();
  const clock = new THREE.Timer();
  let elapsed = 0;
  const activeDesk = () => (goal.near.startsWith('desk:') ? Number(goal.near.split(':')[1]) : -1);
  const activeProject = () => {
    const m = /^(?:screen|near):(\d+)/.exec(goal.near);
    return m ? Number(m[1]) : -1;
  };

  let lastDesk = -1;
  function frame(now) {
    clock.update(now);
    const dt = Math.min(clock.getDelta(), 0.1);
    elapsed += dt;
    rgbTime.value = elapsed;
    if (focusPose) {
      goal.p.copy(focusPose.p);
      goal.t.copy(focusPose.t);
      goal.dim = 0;
      goal.light = focusPose.light;
      goal.near = focusPose.near;
    } else evaluate();
    const mt = move.dur ? (elapsed - move.start) / move.dur : 1;
    if (mt < 1) {
      const e = mt < 0.5 ? 4 * mt ** 3 : 1 - (-2 * mt + 2) ** 3 / 2;
      goal.p.lerpVectors(move.p, goal.p, e).y += move.lift * Math.sin(Math.PI * e);
      goal.t.lerpVectors(move.t, goal.t, e);
    }
    const k = 1 - Math.exp(-dt * 5.5);
    cur.p.lerp(goal.p, k);
    cur.t.lerp(goal.t, k);
    cur.dim += (goal.dim - cur.dim) * k;
    cur.light += (goal.light - cur.light) * k;
    const fovGoal = focusPose ? lensOf(focusPose) : goal.fov;
    if (Math.abs(camera.fov - fovGoal) > 0.01) {
      camera.fov += (fovGoal - camera.fov) * k;
      applyShift();
    }
    const sg = shiftGoal();
    if (Math.abs(sg - shift) > 1e-4) {
      shift += (sg - shift) * k;
      applyShift();
    }
    camera.position.copy(cur.p);
    camera.lookAt(cur.t);
    root$.style.setProperty('--dim', cur.dim.toFixed(3));
    root$.style.setProperty('--light', cur.light.toFixed(3));

    // Room brightens toward the exit.
    renderer.toneMappingExposure = EXPOSURE + cur.light * 0.5;
    exitLight.intensity = cur.light * 26; // its resting glow is in the lightmap
    if (exitGlow) exitGlow.scale.setScalar(1 + cur.light * 0.02);

    // Desk reveal: the approached desk's accent light comes up.
    const ad = activeDesk();
    if (ad >= 0) {
      deskLight.position.lerp(desks[ad].lampPos, k);
      deskLight.color.lerp(desks[ad].color, k);
    }
    deskLight.intensity += ((ad >= 0 ? 6 : 0) - deskLight.intensity) * k;
    spinners.forEach((s, i) => { s.rotation.y += dt * (i === 1 ? 0.8 : 0.6); });
    // Newton's cradle: one swing wave, the left ball takes the outward half,
    // the right ball the other, so they trade at the bottom at full speed.
    if (cradle[0] && cradle[1]) {
      const a = 0.5 * Math.sin(elapsed * 6);
      cradle[0].rotation.z = Math.min(0, a);
      cradle[1].rotation.z = Math.max(0, a);
    }

    // Screens redraw only when visible; the one being looked at runs fastest.
    camera.updateMatrixWorld();
    projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreen);
    const ap = activeProject();
    for (const s of screens) {
      if (!frustum.intersectsObject(s.mesh)) continue;
      const focused = s.mesh.name === `proj_screen_${ap}` || s.mesh.name === `desk_screen_${ad}`;
      const interval = focused ? 1 / 30 : tier === 'high' ? 1 / 6 : 1 / 3;
      if (elapsed - s.last < interval) continue;
      s.last = elapsed;
      s.sc.draw(elapsed);
      s.tex.needsUpdate = true;
    }
    for (const { mesh, v } of videos) {
      const show = !stillMotion && frustum.intersectsObject(mesh);
      if (show && v.paused) v.play().catch(() => {});
      else if (!show && !v.paused) v.pause();
    }

    chairs.forEach((ch, i) => {
      if (!ch) return;
      // Sumant's stays put: the hoodie hung on it, print out, faces his desk camera.
      ch.off += ((i === ad && i !== 2 ? CHAIR_BACK : 0) - ch.off) * k;
      ch.c.position.z = ch.z + ch.off;
    });
    if (openMember >= 0 && ad !== lastDesk) closeCard(); // moved on to another desk
    lastDesk = ad;
    tablets.forEach((v) => {
      const active = v.userData.member === ad && openMember < 0;
      v.userData.halo.material.opacity = active ? (stillMotion ? 0.5 : 0.38 + 0.3 * Math.sin(elapsed * 3.2)) : 0.15;
    });
    artefacts.forEach((a) => a.userData.update(stillMotion ? 0 : elapsed));
    if (mode === 'studio' && lastPointer && elapsed - lastPick > 0.08) {
      lastPick = elapsed;
      const id = pickAt(lastPointer);
      if (id !== hovered) document.documentElement.style.cursor = id ? 'pointer' : '';
      hovered = id;
    }
    drawReticle();
    const hv = mode === 'scroll' && !opened && openMember < 0 && tablets.find((v) => v.userData.member === ad);
    if (hv) {
      hv.getWorldPosition(hintPos).project(camera);
      hint.style.left = `${((hintPos.x + 1) / 2) * vw}px`;
      hint.style.top = `${((1 - hintPos.y) / 2) * vh}px`;
      hint.style.setProperty('--hint', data.team[ad]?.accent || '#6fd3ff');
    }
    hint.classList.toggle('is-on', !!hv && Math.abs(hintPos.z) < 1);

    renderer.render(scene, camera);
    holoDraw(dt);
    requestAnimationFrame(frame);
  }
  // Hold the loading screen until every texture is in and every shader is
  // compiled, so the first scroll doesn't stutter on GPU uploads.
  await Promise.all(photos);
  progress(0.9);
  // Reflections come from the studio itself: one cube capture from the middle
  // of the room, so the floor, desks and metal mirror the real screens and strips.
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  const cubeCam = new THREE.CubeCamera(0.1, 30, cubeRT);
  cubeCam.position.set(0, 1.4, 2.5);
  cubeCam.update(renderer, scene);
  scene.environment = pmrem.fromCubemap(cubeRT.texture).texture;
  scene.environmentIntensity = 2.2;
  cubeRT.dispose();
  progress(0.93);
  await renderer.compileAsync(scene, camera);
  progress(0.96);
  requestAnimationFrame(frame);

  // Hidden tab: requestAnimationFrame already stops the loop; stop the video too.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) videos.forEach(({ v }) => v.pause());
  });

  const studio = {
    measure,
    poses,
    focus,
    targets: () => [...targets.values()].map(({ id, label }) => ({ id, label })),
    // 'scroll': the page drives the camera; 'studio': Explore.
    setMode(m) {
      mode = m;
      hovered = highlighted = lastPointer = null;
      document.documentElement.style.cursor = '';
      if (m === 'scroll') closeCard();
    },
    onSelect: (fn) => { onSelect = fn; },
    highlight: (id) => { highlighted = id; },
    openCard: (k) => {
      const v = tablets.find((c) => c.userData.member === k);
      if (v) openCard(v);
      return !!v;
    },
  };
  if (location.search.includes('debug')) window.__studio = { renderer, scene, camera, goal, poses, markers: () => markers, studio };
  return studio;
}
