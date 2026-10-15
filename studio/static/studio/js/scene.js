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

const FOV = 42;
// Overall room brightness. Screens and LEDs ignore it (toneMapped: false), so a
// low value keeps the studio dark while the monitors glow.
const EXPOSURE = 0.8;

// Screen sizes in metres, matching D:\GLB\js\studio\studioModel.js.
const SCREEN_SIZE = {
  proj: [1.78, 1.0],
  desk: [0.66, 0.38],
  desk_1: [1.0, 0.38],
  desk_screen2_3: [0.24, 0.43],
  desk_screen2_4: [0.18, 0.26],
  ai_screen: [0.57, 0.37],
  board: [1.0, 0.7],
  window_view: [11.2, 7],
  sketch: [0.29, 0.2],
  neon_sign: [1.7, 0.57],
  frame: [0.16, 0.21],
};

// Material name → [detail texture, metres per tile, colour variation, roughness variation].
const DETAIL = {
  floor: ['concrete', 1.6, 0.35, 0.3],
  wall: ['plaster', 2.0, 0.18, 0.08],
  wall_feature: ['plaster', 2.0, 0.18, 0.08],
  ceiling: ['plaster', 2.5, 0.15, 0],
  desk_top: ['wood', 1.4, 0.25, 0.15],
  wood: ['wood', 1.0, 0.25, 0.15],
  slat: ['wood', 0.9, 0.25, 0.1],
  frame_wood: ['wood', 0.5, 0.3, 0.1],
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
function addDetail(mat, tex, scale, colour, rough) {
  const f = (n) => n.toFixed(4);
  mat.customProgramCacheKey = () => `detail:${tex.id}:${f(scale)}:${f(colour)}:${f(rough)}`;
  mat.onBeforeCompile = (s) => {
    s.uniforms.detailMap = { value: tex };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDetailPos;\nvarying vec3 vDetailN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vDetailPos = (modelMatrix * vec4(transformed, 1.0)).xyz * ${f(scale)};
        vDetailN = mat3(modelMatrix) * objectNormal;`);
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
        diffuseColor.rgb *= 1.0 + ${f(colour)} * detailV;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + ${f(rough)} * detailV, 0.04, 1.0);`);
  };
}

export async function startStudio({ canvas, modelUrl, lightmapUrl, data, onProgress, tier }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: tier === 'high', powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, tier === 'high' ? 1.5 : 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07080a);
  scene.fog = new THREE.Fog(0x07080a, 11, 28);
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
    // A dark studio: the ceiling panels glow softly instead of blazing white.
    if (o.material?.name === 'ceil_panel') o.material.emissiveIntensity = 0.12;
    // Blender props' LEDs and eyes keep their colour instead of clipping to white.
    if (/^prop_(led|robot_eye|gpu_rgb)/.test(o.material?.name || '')) o.material.emissiveIntensity = 1.1;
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
    const [kind, tile, colour, rough] = spec;
    addDetail(o.material, (detailMaps[kind] ||= detailTexture(kind, renderer)), 1 / tile, colour, rough);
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

  // A project with a real site shows a capture of it instead of a drawn screen;
  // a team member with a photo gets it in their desk frame. The loading screen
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
    if (m.photo) photo(`desk_frame_${k}`, m.photo);
    else screen(`desk_frame_${k}`, 'photo', m.accent, SCREEN_SIZE.frame, m, 160);
  });
  screen('desk_screen2_3', 'charith2', data.team[3]?.accent, SCREEN_SIZE.desk_screen2_3, {}, 256);
  screen('desk_screen2_4', 'vignesh2', data.team[4]?.accent, SCREEN_SIZE.desk_screen2_4, {}, 256);
  screen('ai_screen', 'ai', '#7cf0ff', SCREEN_SIZE.ai_screen, {}, 640);
  if (data.laptop) photo('laptop_screen', data.laptop);
  // Each wall monitor's name plate: its number and project name, drawn once
  // the mono font is in (the loading screen waits for it).
  photos.push(document.fonts.load('600 60px "JetBrains Mono"').catch(() => {}).then(() => data.projects.forEach((p, k) => {
    const mesh = node(`proj_plate_${k}`);
    if (!mesh) return;
    const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 134 }); // 0.46 × 0.06 m
    const g = c.getContext('2d');
    g.fillStyle = '#0c0e11';
    g.fillRect(0, 0, c.width, c.height);
    g.font = '600 60px "JetBrains Mono", ui-monospace, monospace';
    g.letterSpacing = '6px';
    g.textBaseline = 'middle';
    g.fillStyle = p.accent || '#6fd3ff';
    g.fillText(String(k + 1).padStart(2, '0'), 28, c.height / 2);
    g.fillStyle = '#c9d4dc';
    g.fillText(p.name.toUpperCase(), 150, c.height / 2, c.width - 178);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    mesh.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  })));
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

  // Visiting cards: one in a little stand at the front-left of every desk, turned to
  // the desk camera (poses desk:k). Clicking one grows that member's full card out of it.
  const members = [...document.querySelectorAll('.member')];
  const standMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.35, metalness: 0.6 });
  const CARD_DIM = 0.62, CARD_HOT = 0.85; // paper, not a light source; brighter under the pointer
  const vcards = data.team.map((m, k) => {
    const g = desks[k].group;
    if (!g) return null;
    // desk_0 is desk.glb (wider, cluttered front-left); the rest are 1.6 m (Ranjith's 1.9 m).
    const [x, top, z] = k === 0 ? [-0.75, 0.753, 0.06] : [(k === 1 ? -0.95 : -0.8) + 0.13, 0.75, 0.28];
    const stand = new THREE.Group();
    stand.position.set(x, top, z);
    stand.rotation.y = Math.atan2(0.5 - x, 2.2 - z);
    stand.scale.setScalar(1.35); // a touch over real size, so the name reads from the desk camera
    g.add(stand);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, 0.035), standMat);
    base.position.y = 0.006;
    stand.add(base);
    const sc = makeScreen('vcard', m.accent, 600, 350, m);
    sc.draw(0);
    const tex = new THREE.CanvasTexture(sc.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const tilt = 0.35, hh = 0.035; // leans back; half its 7 cm height
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 2 * hh),
      new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color().setScalar(CARD_DIM), toneMapped: false }));
    card.position.set(0, 0.01 + hh * Math.cos(tilt), -hh * Math.sin(tilt));
    card.rotation.x = -tilt;
    card.userData.member = k;
    stand.add(card);
    // A soft glow in the member's colour behind the card, so it reads as something to click.
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.11), new THREE.MeshBasicMaterial({
      color: new THREE.Color(m.accent), transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false,
    }));
    halo.position.copy(card.position).add(new THREE.Vector3(0, 0, -0.004).applyEuler(card.rotation));
    halo.rotation.copy(card.rotation);
    stand.add(halo);
    card.userData.halo = halo;
    return card;
  }).filter(Boolean);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  // Page UI that sits over the canvas; a click there is not a click on the room.
  const UI = 'a, button, input, textarea, select, summary, label, nav, .rail, .member__card, .panel, .terminal, .chat';
  function cardAt(e) {
    if (e.target.closest?.(UI)) return null;
    ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(vcards, false)[0]?.object ?? null;
  }
  let openMember = -1, hot = null;
  // Until the first card is opened, a hint pill points at the card on the desk in view.
  let opened = false;
  try { opened = localStorage.getItem('mx-card-opened') === '1'; } catch { /* storage blocked */ }
  const hint = document.createElement('div');
  hint.className = 'vcard-hint';
  hint.setAttribute('aria-hidden', 'true');
  hint.innerHTML = '<span class="vcard-hint__dot"></span>Tap the card for details';
  document.body.append(hint);
  const hintPos = new THREE.Vector3();
  function openCard(vcard) {
    closeCard();
    const k = vcard.userData.member;
    const card = members[k]?.querySelector('.member__card');
    if (!card) return;
    // Grow from the visiting card's spot on screen.
    const p = vcard.getWorldPosition(new THREE.Vector3()).project(camera);
    const sx = ((p.x + 1) / 2) * window.innerWidth, sy = ((1 - p.y) / 2) * window.innerHeight;
    const left = (window.innerWidth - card.offsetWidth) / 2, top = (window.innerHeight - card.offsetHeight) / 2;
    card.style.transformOrigin = `${sx - left}px ${sy - top}px`;
    members[k].classList.add('is-open');
    openMember = k;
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
  }
  window.addEventListener('click', (e) => {
    if (e.target.closest('.member__close')) return closeCard();
    if (e.target.closest('.member__card')) return;
    const v = cardAt(e);
    if (v) openCard(v);
    else closeCard();
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCard(); });
  window.addEventListener('pointermove', (e) => {
    const v = e.pointerType === 'mouse' ? cardAt(e) : null;
    if (v === hot) return;
    hot?.material.color.setScalar(CARD_DIM);
    v?.material.color.setScalar(CARD_HOT);
    document.documentElement.style.cursor = v ? 'pointer' : '';
    hot = v;
  }, { passive: true });

  // ------------------------------------------------------------------ poses
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const poses = {
    hero: { p: v3(-1.6, 1.75, 8.3), t: v3(0.6, 1.7, -3) },
    wall: { p: v3(0, 2.35, 4.1), t: v3(0, 2.15, -6) },
    teamIntro: { p: v3(0.4, 3.5, 7.6), t: v3(0, 0.7, 1.0) },
    teamAll: { p: v3(-0.6, 3.1, 8.2), t: v3(0.2, 0.8, 1.0) },
  };
  const fitDistance = (w, h) => {
    const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    return Math.min(h / 2 / t, w / 2 / (t * camera.aspect));
  };
  function monitorPoses(aspect) {
    data.projects.forEach((_, k) => {
      const m = node(`proj_screen_${k}`);
      if (!m) return;
      const c = m.getWorldPosition(new THREE.Vector3());
      const n = v3(0, 0, 1);
      const [w, h] = SCREEN_SIZE.proj;
      poses[`screen:${k}`] = { p: c.clone().addScaledVector(n, fitDistance(w, h) * 0.86), t: c.clone() };
      poses[`near:${k}`] = { p: c.clone().addScaledVector(n, 2.7).add(v3(-0.2, -0.05, 0)), t: c.clone().add(v3(0, -0.05, 0)) };
      poses[`back:${k}`] = { p: c.clone().addScaledVector(n, 4.4).add(v3(0, 0.35, 0)), t: c.clone().add(v3(0, -0.25, 0)) };
    });
    void aspect;
  }
  data.team.forEach((_, k) => {
    const g = desks[k].group;
    if (!g) return;
    poses[`desk:${k}`] = { p: g.localToWorld(v3(0.5, 1.72, 2.2)), t: g.localToWorld(v3(0.05, 0.95, -0.2)) };
  });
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
  const goal = { p: new THREE.Vector3(), t: new THREE.Vector3(), dim: 0, light: 0, pose: 'hero', near: 'hero' };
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
    goal.dim = a.dim + (b.dim - a.dim) * t;
    goal.light = a.light + (b.light - a.light) * t;
    goal.near = t < 0.5 ? a.pose : b.pose;
  }

  // ------------------------------------------------------------------ sizing
  const root$ = document.documentElement;
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Push the subject right of centre on wide screens; the reading column is on the left.
    const shift = w >= 1100 ? 0.14 : w >= 900 ? 0.08 : 0;
    if (shift) camera.setViewOffset(w, h, -w * shift, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    monitorPoses(camera.aspect);
    measure();
  }
  resize();
  window.addEventListener('resize', resize);
  new ResizeObserver(() => measure()).observe(document.querySelector('main'));
  document.fonts?.ready.then(measure);

  evaluate();
  const cur = { p: goal.p.clone(), t: goal.t.clone(), dim: 0, light: 0 };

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
    evaluate();
    const k = 1 - Math.exp(-dt * 5.5);
    cur.p.lerp(goal.p, k);
    cur.t.lerp(goal.t, k);
    cur.dim += (goal.dim - cur.dim) * k;
    cur.light += (goal.light - cur.light) * k;
    camera.position.copy(cur.p);
    camera.lookAt(cur.t);
    root$.style.setProperty('--dim', cur.dim.toFixed(3));
    root$.style.setProperty('--light', cur.light.toFixed(3));

    // Room brightens toward the exit.
    renderer.toneMappingExposure = EXPOSURE + cur.light * 0.5;
    exitLight.intensity = cur.light * 26; // its resting glow is in the lightmap
    if (exitGlow) exitGlow.scale.setScalar(1 + cur.light * 0.02);

    // Desk reveal: the approached desk's lamp and accent light come up.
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
      ch.off += ((i === ad ? CHAIR_BACK : 0) - ch.off) * k;
      ch.c.position.z = ch.z + ch.off;
    });
    if (openMember >= 0 && ad !== lastDesk) closeCard(); // moved on to another desk
    lastDesk = ad;
    vcards.forEach((v) => {
      const active = v.userData.member === ad && openMember < 0;
      v.userData.halo.material.opacity = active ? (stillMotion ? 0.5 : 0.38 + 0.3 * Math.sin(elapsed * 3.2)) : 0.15;
    });
    const hv = !opened && openMember < 0 && vcards.find((v) => v.userData.member === ad);
    if (hv) {
      hv.getWorldPosition(hintPos).project(camera);
      hint.style.left = `${((hintPos.x + 1) / 2) * window.innerWidth}px`;
      hint.style.top = `${((1 - hintPos.y) / 2) * window.innerHeight}px`;
      hint.style.setProperty('--hint', data.team[ad]?.accent || '#6fd3ff');
    }
    hint.classList.toggle('is-on', !!hv && Math.abs(hintPos.z) < 1);

    renderer.render(scene, camera);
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

  if (location.search.includes('debug')) window.__studio = { renderer, scene, camera, goal, poses, markers: () => markers };
  return { measure, poses };
}
