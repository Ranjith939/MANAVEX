// Cookie consent and the legal dialog. The dialog is a native <dialog> (focus
// trap, Esc, focus return for free) opened by the #privacy / #terms / #cookies
// hashes, so legal links work from anywhere — including links from other sites.
const KEY = 'manavex_cookie_consent_v1';
const MAX_AGE = 365 * 24 * 3600 * 1000; // ask again after 12 months
const TABS = ['privacy', 'terms', 'cookies'];

function readConsent() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY));
    return c && Date.now() - Date.parse(c.timestamp) < MAX_AGE ? c : null;
  } catch {
    return null;
  }
}

// Analytics initialise only on this event with analytics === true.
// ponytail: withdrawing consent stops analytics from the next page load; the
// script can't be unloaded from a page it already runs in (it sets no cookies).
addEventListener('manavex:consent-updated', (e) => {
  const src = document.body.dataset.analytics;
  if (!e.detail.analytics || !src || document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement('script');
  s.src = src;
  s.defer = true;
  document.head.append(s);
});

export function initLegal() {
  const banner = document.querySelector('.consent-banner');
  const dialog = document.getElementById('legal');
  const form = dialog?.querySelector('[data-consent-form]');
  const saved = form?.querySelector('[data-consent-saved]');

  function apply(c) {
    if (banner) banner.hidden = !!c;
    if (form) form.elements.analytics.checked = !!c?.analytics;
    if (c) dispatchEvent(new CustomEvent('manavex:consent-updated', { detail: c }));
  }

  function save(analytics) {
    const c = { necessary: true, analytics, timestamp: new Date().toISOString(), version: '1.0' };
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* private mode: applies for this visit */ }
    apply(c);
  }

  apply(readConsent());
  banner?.addEventListener('click', (e) => {
    const choice = e.target.closest('[data-consent]')?.dataset.consent;
    if (choice) save(choice === 'all');
  });

  if (!dialog) return;
  const panels = [...dialog.querySelectorAll('[data-legal-panel]')];
  const tabs = [...dialog.querySelectorAll('[data-legal-tab]')];
  const body = dialog.querySelector('.legal__body');

  function route() {
    const tab = location.hash.slice(1);
    if (!TABS.includes(tab)) {
      // A link out of a policy (e.g. #inquiry): close, then go there — closing
      // returns focus to the opener, which would otherwise scroll back to it.
      if (dialog.open) {
        dialog.close();
        document.getElementById(tab)?.scrollIntoView();
      }
      return;
    }
    panels.forEach((p) => (p.hidden = p.dataset.legalPanel !== tab));
    tabs.forEach((a) => a.toggleAttribute('aria-current', a.dataset.legalTab === tab));
    if (saved) saved.hidden = true;
    document.getElementById('ai-dialog')?.close();
    if (!dialog.open) dialog.showModal();
    body.scrollTop = 0;
    tabs.find((a) => a.dataset.legalTab === tab).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  route();
  addEventListener('hashchange', route);

  // Closing drops the hash, so the same legal link opens the dialog again.
  dialog.addEventListener('close', () => {
    if (TABS.includes(location.hash.slice(1))) history.replaceState(null, '', location.pathname + location.search);
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close-legal]')) dialog.close();
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    save(form.elements.analytics.checked);
    saved.hidden = false;
    setTimeout(() => dialog.close(), 1200);
  });
}
