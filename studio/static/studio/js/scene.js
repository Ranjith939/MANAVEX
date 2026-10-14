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
const EXPOSURE = 0.55;

// Screen sizes in metres, matching D:\GLB\js\studio\studioModel.js.
const SCREEN_SIZE = {
  proj: [1.78, 1.0],
  desk: [0.66, 0.38],
  desk_1: [1.0, 0.38],
  desk_screen2_3: [0.24, 0.43],
  desk_screen2_4: [0.18, 0.26],
  ai_screen: [0.57, 0.37],
  founder_screen: [1.14, 1.49],
  frame: [0.16, 0.21],
};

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

  const [gltf, lightMap] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl, (e) => {
      if (e.total) onProgress?.(e.loaded / e.total);
    }),
    new THREE.TextureLoader().loadAsync(lightmapUrl),
  ]);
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
    if (!o.isMesh || !o.geometry.attributes.uv || !o.material.isMeshStandardMaterial) return;
    o.material.lightMap = lightMap;
    o.material.lightMapIntensity = lightMapIntensity;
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
  data.projects.forEach((p, k) => (p.screen
    ? photo(`proj_screen_${k}`, p.screen)
    : screen(`proj_screen_${k}`, p.visual, p.accent, SCREEN_SIZE.proj, p, 896)));
  data.team.forEach((m, k) => {
    screen(`desk_screen_${k}`, m.visual, m.accent, SCREEN_SIZE[`desk_${k}`] || SCREEN_SIZE.desk, m, k === 1 ? 1024 : 768);
    if (m.photo) photo(`desk_frame_${k}`, m.photo);
    else screen(`desk_frame_${k}`, 'photo', m.accent, SCREEN_SIZE.frame, m, 160);
  });
  screen('desk_screen2_3', 'charith2', data.team[3]?.accent, SCREEN_SIZE.desk_screen2_3, {}, 256);
  screen('desk_screen2_4', 'vignesh2', data.team[4]?.accent, SCREEN_SIZE.desk_screen2_4, {}, 256);
  screen('ai_screen', 'ai', '#7cf0ff', SCREEN_SIZE.ai_screen, {}, 640);
  screen('founder_screen', 'founder', '#ffd9a0', SCREEN_SIZE.founder_screen, data.founder, 512);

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
  const founder = node('founder');
  if (founder) poses.founder = { p: founder.localToWorld(v3(-0.35, -0.1, 3.2)), t: founder.localToWorld(v3(0, -0.05, 0)) };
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

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  // Hold the loading screen until every texture is in and every shader is
  // compiled, so the first scroll doesn't stutter on GPU uploads.
  await Promise.all(photos);
  await renderer.compileAsync(scene, camera);
  requestAnimationFrame(frame);

  if (location.search.includes('debug')) window.__studio = { renderer, scene, camera, goal, markers: () => markers };
  return { measure, poses };
}
