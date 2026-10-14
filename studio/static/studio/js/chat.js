// The AI studio guide. A native <dialog> gives focus trapping, Esc to close
// and focus return for free; the log is an aria-live region.
const MAX_HISTORY = 12;

// The inquiry form category (models.Inquiry.Kind) a question is most likely
// about; first match wins, anything else is custom software.
const KINDS = [
  ['3d', /\b3d\b|three\.?js|webgl|render/i],
  ['iot', /iot|sensor|esp32|embedded|hardware|device|nest|aqua|cropdesk|farm|field/i],
  ['ai', /\bai\b|machine learning|\bml\b|agent|chatbot|\bllm|model|housemax/i],
  ['security', /secur|cyber|infrastructure|cloud|deploy|hosting|backup/i],
];
const kindOf = (q) => (KINDS.find(([, re]) => re.test(q)) || ['software'])[0];

export function initChat() {
  const dialog = document.getElementById('ai-dialog');
  if (!dialog) return;
  const log = dialog.querySelector('.chat__log');
  const form = dialog.querySelector('.chat__form');
  const input = dialog.querySelector('#chat-input');
  const send = form.querySelector('button');
  const url = dialog.dataset.askUrl;
  const csrf = document.querySelector('[name=csrfmiddlewaretoken]')?.value || '';
  const history = [];
  let busy = false;

  function add(text, who) {
    const p = document.createElement('p');
    p.className = `msg msg--${who}`;
    p.textContent = text;
    log.append(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }

  async function ask(question) {
    question = question.trim();
    if (!question || busy) return;
    busy = true;
    send.disabled = true;
    add(question, 'you');
    const wait = add('Thinking…', 'wait');
    wait.classList.add('msg--ai');
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf },
        body: JSON.stringify({ question, history: history.slice(-MAX_HISTORY) }),
      });
      const body = await res.json().catch(() => ({}));
      wait.remove();
      if (!res.ok) {
        add(body.error || 'Something went wrong. Please try again.', 'ai').classList.add('msg--err');
      } else {
        add(body.answer, 'ai');
        // Conversion bridge: the latest answer offers to turn the question
        // into a project inquiry (handled by [data-scope] in landing.js).
        log.querySelector('.msg__scope')?.remove();
        const scope = document.createElement('button');
        scope.type = 'button';
        scope.className = 'msg__scope';
        scope.dataset.scope = '';
        scope.dataset.kind = kindOf(question);
        scope.dataset.message = `Following up on my question to your studio guide: ${question}`;
        scope.textContent = 'Scope a project like this →';
        log.append(scope);
        log.scrollTop = log.scrollHeight;
        history.push({ role: 'user', content: question }, { role: 'assistant', content: body.answer });
      }
    } catch {
      wait.remove();
      add('I could not reach the studio guide. Check your connection and try again.', 'ai').classList.add('msg--err');
    } finally {
      busy = false;
      send.disabled = false;
      input.focus();
    }
  }

  function open(question) {
    if (!dialog.open) dialog.showModal();
    if (question) ask(question);
    else input.focus();
  }

  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-open-ai]');
    if (opener) { e.preventDefault(); open(opener.dataset.question); return; }
    if (e.target.closest('[data-close-ai]')) dialog.close();
    const chip = e.target.closest('.chat__suggest [data-question]');
    if (chip) ask(chip.dataset.question);
  });
  // Click on the backdrop closes.
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value;
    input.value = '';
    ask(q);
  });
}
