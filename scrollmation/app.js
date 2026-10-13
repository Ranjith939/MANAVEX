// Scroll-driven image sequence: Blender frames drawn to a canvas, scrubbed by
// GSAP ScrollTrigger while the .sequence section scrolls past.

const FRAME_COUNT = 100; // ← set to the number of frames in ./frames/
const frameSrc = (i) => `./frames/frame_${String(i + 1).padStart(4, '0')}.webp`;
const MAX_DPR = 2; // canvas memory grows with dpr²; 2 is already sharp on Retina

const canvas = document.querySelector('#sequence');
const ctx = canvas.getContext('2d');
const loader = document.querySelector('.loader');

// ponytail: every frame stays decoded in memory (≈ width × height × 4 bytes each,
// ~370 MB for 100 frames at 1280×720). Past that, keep a sliding window of
// ImageBitmaps around the current frame instead of all of them.
const frames = new Array(FRAME_COUNT);
const state = { frame: 0 }; // ScrollTrigger tweens this; render() reads it
let drawn = -1;
let queued = false;

// --------------------------------------------------------------- rendering
function render() {
  queued = false;
  let i = Math.round(state.frame);
  while (i > 0 && !frames[i]) i--; // a missing frame shows the one before it
  const img = frames[i];
  if (!img || i === drawn) return;
  // "cover" fit, like object-fit: cover
  const W = canvas.width, H = canvas.height;
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  drawn = i;
}

// At most one draw per display frame, and only when something changed.
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(render);
}

// Backing store = CSS size × devicePixelRatio, so it stays crisp on high-DPI
// screens and follows every viewport change (resize, rotation, mobile URL bar).
new ResizeObserver(() => {
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  drawn = -1; // resizing clears the canvas
  schedule();
}).observe(canvas);

// ---------------------------------------------------------------- preload
// Fetch and decode everything up front so scrolling never waits on the network
// or the decoder (that wait is what shows up as flicker / blank frames).
let done = 0;
const preload = Array.from({ length: FRAME_COUNT }, (_, i) => {
  const img = new Image();
  img.src = frameSrc(i);
  return img.decode()
    .then(() => { frames[i] = img; if (i === 0) schedule(); })
    .catch(() => console.warn(`Missing frame: ${img.src}`))
    .finally(() => { loader.textContent = `Loading frames ${++done} / ${FRAME_COUNT}`; });
});

// ---------------------------------------------------------- scroll engine
Promise.all(preload).then(() => {
  loader.hidden = true;
  gsap.registerPlugin(ScrollTrigger);
  gsap.to(state, {
    frame: FRAME_COUNT - 1,
    ease: 'none',
    onUpdate: schedule,
    scrollTrigger: {
      trigger: '.sequence',
      start: 'top top',
      end: 'bottom bottom',
      // Seconds the frame takes to catch up with the scrollbar: the smoothing.
      // Reduced-motion users get a direct 1:1 link instead.
      scrub: matchMedia('(prefers-reduced-motion: reduce)').matches ? true : 0.5,
    },
  });
});
