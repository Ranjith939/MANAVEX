// Page behaviour. The 3D studio is an enhancement: the HTML is the complete
// site, and anything here failing leaves it readable.
import { attachScreen } from 'studio/screens';
import { initChat } from 'studio/chat';
import { initLegal } from 'studio/legal';
import Lenis from 'lenis';

const root = document.documentElement;
const data = JSON.parse(document.getElementById('scene-data').textContent);

initLegal();
initChat();

// Smooth wheel scrolling. Lenis moves the real window scroll, so the scroll
// listeners, scrollY reads and native smooth scrolls below all keep working;
// it leaves touch native and turns itself off under prefers-reduced-motion.
const lenis = new Lenis({ autoRaf: true, allowNestedScroll: true });

// ------------------------------------------------------------ 3D or not
// The decision itself is made inline in <head> (no layout jump); here we only
// start the scene, and fall back to the plain page if WebGL fails.
if (root.classList.contains('has-3d')) {
  const bar = document.querySelector('.loader');
  // Sketches and the logo outline draw by dash offset: normalise each length to 1.
  bar?.querySelectorAll('.loader__art .sk :not(g, .sk--dash), .story__art .sk > :not(.sk--dash), .loader__trace path').forEach((el) => el.setAttribute('pathLength', '1'));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) bar?.querySelector('.loader__art')?.pauseAnimations();
  lenis.stop(); // the page stays locked under the loader until the studio is ready
  import('studio/scene')
    .then(({ startStudio }) => Promise.all([startStudio({
      canvas: document.getElementById('studio-canvas'),
      modelUrl: document.body.dataset.model,
      lightmapUrl: document.body.dataset.lightmap,
      data,
      tier: root.dataset.tier,
      onProgress: (p) => {
        bar?.style.setProperty('--progress', p.toFixed(2));
        bar?.setAttribute('aria-valuenow', Math.round(p * 100));
      },
    }), import('studio/explore')]))
    .then(([studio, { initExplore }]) => {
      root.classList.add('ready');
      lenis.start();
      bar?.setAttribute('aria-valuenow', '100');
      bar?.style.setProperty('--progress', '1'); // the logo completes only now, with the studio ready
      if (bar) initStory(bar);
      initExplore(studio, { lenis, data }); // Explore (explore.js)
    })
    .catch((err) => {
      console.warn('Studio 3D unavailable, showing the plain page.', err);
      root.classList.remove('has-3d');
      lenis.start();
      startFallbackScreens();
    });
} else {
  startFallbackScreens();
}

// ------------------------------------------------------ the wordless story
// The loader stays up after loading, showing "Scroll down". The page's first
// stretch (.story, 600vh) then scrolls a story told only in pictures, on its
// own sketches (_story_art.html) as the loading sketches fade: the view travels
// a project's journey, idea to users, in data-step order; each sketch draws
// itself in as the view arrives and fills with colour while a pulse runs the
// route between them. The view then pulls back to the whole coloured journey,
// the logo returns, and the loader fades into the studio.
// Scrolling back replays it; a click fast-forwards to the studio.
function initStory(loader) {
  const track = document.querySelector('.story');
  const bg = loader.querySelector('.loader__art');
  const art = loader.querySelector('.story__art');
  const logo = loader.querySelector('.loader__logo');
  if (!track || !bg || !art || !logo) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cl = (v) => Math.min(1, Math.max(0, v));
  const sm = (t) => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const FULL = [0, 0, 1600, 900];

  // One stop per data-step: the union of its groups' boxes, framed 16:9 with room around it.
  const stops = [];
  art.querySelectorAll('.sk[data-step]').forEach((g) => {
    const b = g.getBBox();
    const s = (stops[Number(g.dataset.step) - 1] ||= { groups: [], x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
    s.groups.push(g);
    s.x0 = Math.min(s.x0, b.x); s.y0 = Math.min(s.y0, b.y);
    s.x1 = Math.max(s.x1, b.x + b.width); s.y1 = Math.max(s.y1, b.y + b.height);
  });
  for (const s of stops) {
    const cx = (s.x0 + s.x1) / 2, cy = (s.y0 + s.y1) / 2;
    const w = Math.max(560, Math.max(s.x1 - s.x0, ((s.y1 - s.y0) * 16) / 9) * 1.9);
    s.c = [cx, cy];
    s.box = [cx - w / 2, cy - (w * 9) / 32, w, (w * 9) / 16];
  }
  const N = stops.length;

  // The route: gentle arcs through the stops' centres; cum[i] is its length at stop i.
  const svgNS = 'http://www.w3.org/2000/svg';
  const route = art.querySelector('.loader__route');
  const trail = art.querySelector('.loader__trail');
  const pulse = art.querySelector('.loader__pulse');
  let d = `M${stops[0].c.join(' ')}`;
  const cum = [0];
  for (let i = 1; i < N; i++) {
    const [ax, ay] = stops[i - 1].c, [bx, by] = stops[i].c;
    const q = `Q${(ax + bx) / 2} ${Math.min(ay, by) - 70} ${bx} ${by}`;
    const piece = document.createElementNS(svgNS, 'path');
    piece.setAttribute('d', `M${ax} ${ay} ${q}`);
    cum.push(cum[i - 1] + piece.getTotalLength());
    d += ` ${q}`;
  }
  route.setAttribute('d', d);
  const L = cum[N - 1];

  // Timeline over story progress s (0-1).
  const A = 0.06, B = 0.76, seg = (B - A) / N;
  function frame() {
    const s = cl(scrollY / track.offsetHeight);
    loader.classList.toggle('story-on', s > 0.002);
    loader.style.setProperty('--story', s.toFixed(4));
    // Each sketch draws in as the view travels to it, then fills with colour.
    stops.forEach((st, i) => {
      const at = A + i * seg - (i ? seg * 0.5 : 0);
      const draw = still ? (s > 0.002 ? 1 : 0) : cl((s - at) / (seg * 0.5));
      const f = still ? (s > A ? 1 : 0) : cl((s - (A + i * seg)) / (seg * 0.45));
      st.groups.forEach((g) => { g.style.setProperty('--draw', draw.toFixed(3)); g.style.setProperty('--fill', f.toFixed(3)); });
    });
    bg.style.opacity = (1 - cl(s / A)) * 0.75;
    // Where along the tour: stop k, f through it (hold, then travel to the next).
    const u = (s - A) / seg, k = Math.max(0, Math.min(N - 1, Math.floor(u))), f = u - k;
    const go = k < N - 1 ? sm(cl((f - 0.5) / 0.5)) : 0;
    let box = FULL;
    if (!still) {
      if (s < A) box = mix(FULL, stops[0].box, sm(s / A));
      else if (s < B) box = mix(stops[k].box, stops[Math.min(k + 1, N - 1)].box, go);
      else box = mix(stops[N - 1].box, FULL, sm(cl((s - B) / 0.09)));
    }
    art.setAttribute('viewBox', box.map((v) => v.toFixed(1)).join(' '));
    // The data pulse and the lit trail behind it.
    const pos = s < A ? 0 : s >= B ? L : cum[k] + (cum[Math.min(k + 1, N - 1)] - cum[k]) * go;
    // The trail is redrawn up to the pulse (dash offsets misbehave with non-scaling strokes).
    const lit = [];
    for (let l = 0; l < pos; l += 12) { const q = route.getPointAtLength(l); lit.push(`${q.x.toFixed(1)} ${q.y.toFixed(1)}`); }
    const p = route.getPointAtLength(pos);
    lit.push(`${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
    trail.setAttribute('d', pos > 0 ? `M${lit.join(' L')}` : '');
    pulse.setAttribute('cx', p.x.toFixed(1));
    pulse.setAttribute('cy', p.y.toFixed(1));
    pulse.setAttribute('r', ((7 * box[2]) / 1600).toFixed(2));
    pulse.style.opacity = s > A * 0.5 && s < B + 0.08 ? 1 : 0;
    route.style.opacity = cl(s / A);
    // The logo steps back for the tour, returns over the whole system, then the
    // loader opens into the studio as the logo grows through the viewer.
    const out = cl(s / 0.04), back = sm(cl((s - 0.84) / 0.07)), through = sm(cl((s - 0.93) / 0.07));
    logo.style.opacity = Math.max(1 - out, back);
    logo.style.transform = `scale(${((1 - out * 0.15) * (1 - back) + back) * (1 + through * 0.6)})`;
    art.style.opacity = 1 - back * 0.4;
    loader.style.opacity = 1 - through;
    loader.style.visibility = s >= 1 ? 'hidden' : '';
  }
  let queued = false;
  const request = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; frame(); });
  };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request);
  loader.addEventListener('click', () => scrollTo({ top: track.offsetHeight, behavior: still ? 'auto' : 'smooth' }));
  frame();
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
