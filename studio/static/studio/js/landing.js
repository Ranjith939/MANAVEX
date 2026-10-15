// Page behaviour. The 3D studio is an enhancement: the HTML is the complete
// site, and anything here failing leaves it readable.
import { attachScreen } from 'studio/screens';
import { initChat } from 'studio/chat';
import { initLegal } from 'studio/legal';

const root = document.documentElement;
const data = JSON.parse(document.getElementById('scene-data').textContent);

initLegal();
initChat();

// ------------------------------------------------------------ 3D or not
// The decision itself is made inline in <head> (no layout jump); here we only
// start the scene, and fall back to the plain page if WebGL fails.
if (root.classList.contains('has-3d')) {
  const bar = document.querySelector('.loader');
  // The loader's sketches and logo outline draw by dash offset: normalise each length to 1.
  bar?.querySelectorAll('.loader__art .sk > :not(.sk--dash), .loader__trace path').forEach((el) => el.setAttribute('pathLength', '1'));
  import('studio/scene')
    .then(({ startStudio }) => startStudio({
      canvas: document.getElementById('studio-canvas'),
      modelUrl: document.body.dataset.model,
      lightmapUrl: document.body.dataset.lightmap,
      data,
      tier: root.dataset.tier,
      onProgress: (p) => {
        bar?.style.setProperty('--progress', p.toFixed(2));
        bar?.setAttribute('aria-valuenow', Math.round(p * 100));
      },
    }))
    .then(() => {
      root.classList.add('ready');
      bar?.setAttribute('aria-valuenow', '100');
      // The loader stays up showing "Scroll down" until the visitor scrolls, clicks or presses a key.
      const enter = () => {
        root.classList.add('entered');
        ['scroll', 'wheel', 'touchmove', 'keydown'].forEach((t) => removeEventListener(t, enter));
      };
      ['scroll', 'wheel', 'touchmove', 'keydown'].forEach((t) => addEventListener(t, enter, { passive: true }));
      bar?.addEventListener('click', enter, { once: true });
    })
    .catch((err) => {
      console.warn('Studio 3D unavailable, showing the plain page.', err);
      root.classList.remove('has-3d');
      startFallbackScreens();
    });
} else {
  startFallbackScreens();
}

// ----------------------------------------------- inline screen previews
function startFallbackScreens() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const live = new Set();
  // Projects with a real site show a still <img>; only canvases are drawn.
  const items = [...document.querySelectorAll('canvas.fallback-screen')].map((canvas) => {
    const sc = attachScreen(canvas, canvas.dataset.visual, canvas.dataset.accent);
    sc.draw(2.5);
    return { canvas, sc };
  });
  if (still) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const item = items.find((i) => i.canvas === e.target);
      e.isIntersecting ? live.add(item) : live.delete(item);
    }
  });
  items.forEach((i) => io.observe(i.canvas));
  let last = 0;
  const tick = (now) => {
    if (now - last > 40) {
      last = now;
      live.forEach((i) => i.sc.draw(now / 1000));
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ---------------------------------------------------- monitor tour
// While the tour's sticky stage is pinned, scroll progress rolls the strip so
// one frame at a time sits in the middle, and that frame's step text shows.
const clamp = (v) => Math.min(1, Math.max(0, v));
// How far through its pinned stretch a tour is (0..1); also fades the room (--in).
function tourProgress(tour) {
  const r = tour.getBoundingClientRect();
  tour.style.setProperty('--in', Math.min(clamp(1 - r.top / innerHeight), clamp(r.bottom / innerHeight)).toFixed(3));
  return clamp(-r.top / (r.height - innerHeight));
}

// A live tour frames the site itself; its ?embed mode scrolls its story to the
// progress we post, and the link shows at the end.
for (const tour of document.querySelectorAll('.tour--live')) {
  const site = tour.querySelector('.tour__site');
  const link = tour.querySelector('.tour__link');
  const origin = new URL(site.src).origin;
  tour.classList.add('is-live');
  const update = () => {
    const p = tourProgress(tour);
    site.contentWindow?.postMessage({ manavex: p }, origin);
    link.toggleAttribute('data-on', p > 0.85);
  };
  update();
  site.addEventListener('load', update);
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
}

for (const tour of document.querySelectorAll('.tour:not(.tour--live)')) {
  const strip = tour.querySelector('.tour__strip');
  const frames = [...strip.children];
  const steps = [...tour.querySelectorAll('.tour__steps > li')];
  const centre = (img) => img.offsetTop + img.offsetHeight / 2;
  let on = -1;
  tour.classList.add('is-live');
  const update = () => {
    const p = tourProgress(tour);
    // Each frame dwells in the middle for part of its share of the scroll.
    const s = p * (frames.length - 1);
    const k = Math.max(0, Math.min(Math.floor(s), frames.length - 2));
    const t = clamp((s - k - 0.3) / 0.4);
    const pos = k + t * t * (3 - 2 * t);
    const y = centre(frames[0]) + (pos / (frames.length - 1)) * (centre(frames.at(-1)) - centre(frames[0]));
    // Pivot the tilt on the view's centre so the middle frame stays square-on.
    const mid = strip.parentElement.clientHeight / 2;
    strip.style.setProperty('--o', `${mid}px`);
    strip.style.setProperty('--y', `${(mid - y).toFixed(1)}px`);
    const i = Math.round(pos);
    if (i === on) return;
    frames[on]?.classList.remove('is-on');
    frames[i].classList.add('is-on');
    steps.forEach((s) => s.toggleAttribute('data-on', s.dataset.step === frames[i].dataset.step));
    on = i;
  };
  update();
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
}

// ------------------------------------------------------ studio map rail
const railLinks = new Map([...document.querySelectorAll('[data-rail]')].map((a) => [a.dataset.rail, a]));
const chapters = [...document.querySelectorAll('[data-chapter]')];
const stage = document.querySelector('.rail__stage');
const spy = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    railLinks.forEach((a) => a.removeAttribute('aria-current'));
    const link = railLinks.get(e.target.dataset.chapter);
    link?.setAttribute('aria-current', 'step');
    if (stage && link) stage.textContent = `Stage // ${link.dataset.stage}`;
  }
}, { rootMargin: '-50% 0px -50% 0px' });
chapters.forEach((c) => spy.observe(c));

// ------------------------------------------------------ project inquiry
// Anything marked [data-scope] (monitor and service CTAs, the AI guide's
// follow-up chip) jumps to the form with the category chosen and, if the
// visitor hasn't written anything of their own, a one-line starting point.
const inquiry = document.getElementById('inquiry');
if (inquiry) {
  const field = (name) => inquiry.elements.namedItem(name);
  let prefill = '';
  let primed;
  document.addEventListener('click', (e) => {
    const cta = e.target.closest('[data-scope]');
    if (!cta) return;
    e.preventDefault();
    document.getElementById('ai-dialog')?.close();
    if (cta.dataset.kind) field('kind').value = cta.dataset.kind;
    const message = field('message');
    if (cta.dataset.message && (!message.value.trim() || message.value === prefill)) {
      message.value = prefill = cta.dataset.message;
    }
    // Flash the card so the visitor sees the context landed.
    inquiry.classList.add('is-primed');
    clearTimeout(primed);
    primed = setTimeout(() => inquiry.classList.remove('is-primed'), 1800);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    inquiry.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    field('name').focus({ preventScroll: true });
  });

  // Validate in the browser first (the server re-checks), then show progress.
  const submit = inquiry.querySelector('[type=submit]');
  const label = submit.textContent;
  inquiry.addEventListener('submit', (e) => {
    if (!inquiry.checkValidity()) {
      e.preventDefault();
      inquiry.reportValidity();
      return;
    }
    submit.disabled = true;
    submit.textContent = submit.dataset.busy;
    inquiry.setAttribute('aria-busy', 'true');
  });
  // Coming back via the back button restores the page as it was left.
  addEventListener('pageshow', () => {
    submit.disabled = false;
    submit.textContent = label;
    inquiry.removeAttribute('aria-busy');
  });
}

for (const btn of document.querySelectorAll('[data-copy]')) {
  const label = btn.textContent;
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      btn.textContent = 'Copied ✓';
    } catch {
      btn.textContent = 'Selected — copy it';
      getSelection().selectAllChildren(btn.previousElementSibling);
    }
    setTimeout(() => (btn.textContent = label), 2000);
  });
}
