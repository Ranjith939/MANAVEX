// Explore: the studio as a place to look around, beside the scrolling page.
//
// Entering (html.in-studio) stops scrolling; any screen, desk, artefact or
// fixture can be selected (in the room or from the list) to fly to it and open
// its panel; closing the panel returns to the overview. Leaving returns to the
// page where it was left, or jumps to the section a panel action names.
// Everything said comes from scene_data, i.e. studio/content.py; every action
// opens something that exists on the page.
const root = document.documentElement;
const pad2 = (k) => String(k + 1).padStart(2, '0');
const host = (url) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

export function initExplore(studio, { lenis, data }) {
  const ui = document.querySelector('.studio-ui');
  if (!ui) return;
  const panel = ui.querySelector('.focus');
  const $ = (s) => panel.querySelector(s);
  const known = new Set(studio.targets().map((t) => t.id));
  ui.querySelectorAll('[data-target]').forEach((b) => { if (!known.has(b.dataset.target)) b.closest('li').hidden = true; });
  let exploring = false, current = null, returnTo = null;

  // ------------------------------------------------------------ panel content
  function describe(id) {
    const [kind, i] = id.split(':');
    const k = Number(i);
    if (kind === 'screen') {
      const p = data.projects[k];
      return {
        accent: p.accent,
        kicker: `Monitor ${pad2(k)}${p.category ? ` · ${p.category}` : ''}`,
        title: p.name,
        sub: p.context,
        text: p.tagline || `Monitor ${pad2(k)} shows ${p.name}. Open the project to step inside it.`,
        actions: [
          { label: 'Open the project story', run: () => leave(`project-${p.slug}`) },
          p.url && { label: `Visit ${host(p.url)}`, href: p.url },
        ],
      };
    }
    if (kind === 'desk') {
      const m = data.team[k];
      return {
        accent: m.accent,
        kicker: `Workstation ${pad2(k)}`,
        title: m.name,
        sub: m.role,
        text: m.summary,
        details: m.specialties.slice(0, 4),
        note: m.artefact && `On the desk: ${m.artefact.name}`,
        actions: [
          { label: `Open ${m.name.split(' ').at(-1)}'s card`, run: () => studio.openCard(k) },
          m.artefact && { label: `Look at the ${m.artefact.name.toLowerCase()}`, run: () => select(`art:${k}`) },
        ],
      };
    }
    if (kind === 'art') {
      const m = data.team[k];
      return {
        accent: m.accent,
        kicker: `On ${m.name}'s desk`,
        title: m.artefact.name,
        text: m.artefact.about,
        actions: [{ label: `Meet ${m.name}`, run: () => select(`desk:${k}`) }],
      };
    }
    const fixed = {
      identity: {
        kicker: 'Identity wall',
        title: data.company.name,
        text: data.company.positioning,
        details: data.services,
        actions: [{ label: 'See what we build', run: () => leave('services') }],
      },
      board: {
        kicker: 'The project board',
        title: 'Everything we have built',
        text: 'Every project on one board, including the ones without a monitor of their own.',
        details: data.board.map((p) => (p.link ? { text: p.name, href: p.link } : p.name)),
        actions: [{ label: 'Browse the projects', run: () => leave('projects') }],
      },
      ai: {
        kicker: 'MX-Guide · AI terminal',
        title: 'Ask our AI',
        text: "The studio guide answers from our approved project, team and service records — and says so when it doesn't know.",
        actions: [{ label: 'Open the terminal', ai: true }],
      },
      exit: {
        kicker: 'Exit · Contact',
        title: "Have an idea? Let's build it.",
        text: "Tell us what you're building. Send the project inquiry form and the team replies to your email.",
        actions: [{ label: 'Start a project', run: () => leave('contact') }],
      },
    };
    return fixed[id];
  }

  function render(d) {
    panel.style.setProperty('--accent', d.accent || '');
    $('.focus__kicker').textContent = d.kicker;
    $('.focus__title').textContent = d.title;
    for (const [sel, text] of [['.focus__sub', d.sub], ['.focus__text', d.text], ['.focus__note', d.note]]) {
      $(sel).textContent = text || '';
      $(sel).hidden = !text;
    }
    const details = $('.focus__details');
    // A detail is text, or { text, href } for a link to a live site.
    details.replaceChildren(...(d.details || []).map((t) => {
      const li = document.createElement('li');
      if (!t.href) li.textContent = t;
      else {
        const a = Object.assign(document.createElement('a'), { href: t.href, target: '_blank', rel: 'noopener', textContent: t.text });
        a.insertAdjacentHTML('beforeend', ' <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span>');
        li.append(a);
      }
      return li;
    }));
    details.hidden = !details.children.length;
    $('.focus__actions').replaceChildren(...d.actions.filter(Boolean).map((a, i) => {
      const el = document.createElement(a.href ? 'a' : 'button');
      el.className = `btn btn--sm ${i ? 'btn--ghost' : 'btn--primary'}`;
      el.textContent = a.label;
      if (a.href) {
        Object.assign(el, { href: a.href, target: '_blank', rel: 'noopener' });
        el.insertAdjacentHTML('beforeend', ' <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span>');
      } else {
        el.type = 'button';
        if (a.ai) el.dataset.openAi = ''; // chat.js opens the terminal
        else el.addEventListener('click', a.run);
      }
      return el;
    }));
    panel.hidden = false;
  }

  // ------------------------------------------------------------ enter / leave
  function enter() {
    if (exploring) return;
    exploring = true;
    returnTo = document.activeElement;
    // Skip the loader's story if it is still running: the studio starts after it.
    const story = document.querySelector('.story');
    if (story && scrollY < story.offsetHeight) scrollTo({ top: story.offsetHeight, behavior: 'instant' });
    lenis.stop();
    root.classList.add('in-studio');
    ui.hidden = false;
    studio.setMode('studio');
    overview();
  }

  // Back to the page, where it was left or at section `to`.
  function leave(to) {
    if (!exploring) return;
    exploring = false;
    panel.hidden = true;
    ui.hidden = true;
    current = null;
    root.classList.remove('in-studio');
    studio.setMode('scroll');
    studio.highlight(null);
    lenis.start();
    const el = to && document.getElementById(to);
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
    studio.focus(null); // fly from here to wherever the page now is
    const land = el ? el.querySelector('h2, h3') || el : returnTo;
    if (el) land.tabIndex = -1;
    if (land?.isConnected && land !== document.body) land.focus({ preventScroll: true });
  }

  function markCurrent() {
    ui.querySelectorAll('[data-target]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.target === current)));
  }

  function select(id) {
    if (!studio.focus(id)) return;
    current = id;
    render(describe(id));
    markCurrent();
    $('.focus__title').focus({ preventScroll: true });
  }

  function overview() {
    current = null;
    studio.focus('overview');
    panel.hidden = true;
    markCurrent();
  }

  function closePanel() {
    const back = current;
    overview();
    ui.querySelector(`[data-target="${back}"]`)?.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------- input
  studio.onSelect(select);

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-studio]')) return enter();
    if (!exploring) return;
    if (t.closest('[data-studio-exit]')) return leave();
    const hot = t.closest('[data-target]');
    if (hot) return select(hot.dataset.target);
    if (t.closest('[data-focus-close]')) return closePanel();
    // A link to a page section (nav, brand) leaves the studio and lands there.
    const a = t.closest('a[href^="#"]');
    const target = a && document.getElementById(a.getAttribute('href').slice(1));
    if (target?.closest('main, .foot')) {
      e.preventDefault();
      leave(target.id);
    }
  }, true);

  addEventListener('keydown', (e) => {
    if (!exploring || e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return;
    if (e.target.closest?.('input, textarea, select')) return;
    e.preventDefault();
    if (current) closePanel();
    else leave();
  });

  // The list's button under the pointer or keyboard focus frames its object in the room.
  const hl = (e) => studio.highlight(e.target.closest?.('[data-target]')?.dataset.target ?? null);
  ui.addEventListener('focusin', hl);
  ui.addEventListener('pointerover', hl);
  ui.addEventListener('focusout', () => studio.highlight(null));
  ui.addEventListener('pointerleave', () => studio.highlight(null));
}
