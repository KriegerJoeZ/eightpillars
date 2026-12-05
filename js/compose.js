// Zone d'écriture avec des consignes grises qui défilent : questions clés, questions du pilier,
// exemples. Ce sont des inspirations : elles ne remplissent jamais rien. Dès qu'on écrit, le
// défilement s'arrête (et la consigne disparaît tant que la zone n'est pas vide).
// Avec prefers-reduced-motion, les consignes changent par un fondu, sans glissement.
import { esc } from './util.js';

const PERIOD = 3400;

// rows : hauteur de la zone ; label : nom accessible (les consignes sont décoratives).
export function composeHTML({ id, max, rows = 2, value = '', label = '', cls = '' }) {
  return `<div class="cmp${value ? ' typed' : ''}${cls ? ' ' + cls : ''}">
    <textarea id="${id}" rows="${rows}" maxlength="${max}" aria-label="${esc(label)}" enterkeyhint="done">${esc(value)}</textarea>
    <div class="cmp-h" aria-hidden="true"><span class="cmp-t"></span></div>
  </div>`;
}

// hints : textes (ou { t, ex } pour un exemple, en italique). onEnter : Entrée sans Maj.
export function mountCompose(root, hints, { onEnter, onInput } = {}) {
  const box = root.classList && root.classList.contains('cmp') ? root : root.querySelector('.cmp');
  if (!box) return null;
  const ta = box.querySelector('textarea');
  const h = box.querySelector('.cmp-h');
  const list = hints.filter(Boolean).map((x) => (typeof x === 'string' ? { t: x } : x));
  let i = 0;
  let timer = 0;
  let stopped = !!ta.value;
  const show = (k, animate) => {
    const x = list[k % list.length];
    if (!x) return;
    const sp = document.createElement('span');
    sp.className = 'cmp-t' + (x.ex ? ' ex' : '');
    sp.textContent = x.t;
    const old = h.querySelector('.cmp-t:not(.out)');
    if (animate && old) {
      old.classList.add('out');
      sp.classList.add('in');
      h.appendChild(sp);
      sp.getBoundingClientRect();
      sp.classList.remove('in');
      setTimeout(() => old.remove(), 600);
    } else {
      h.innerHTML = '';
      h.appendChild(sp);
    }
  };
  const stop = () => {
    stopped = true;
    clearInterval(timer);
  };
  show(0, false);
  if (!stopped && list.length > 1)
    timer = setInterval(() => {
      if (!box.isConnected) return clearInterval(timer);
      if (document.hidden || stopped) return;
      i++;
      show(i, true);
    }, PERIOD);
  ta.addEventListener('input', () => {
    const typed = !!ta.value;
    box.classList.toggle('typed', typed);
    if (typed) stop();
    if (onInput) onInput(ta.value);
  });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (onEnter) onEnter();
    }
  });
  return {
    ta,
    stop,
    value: () => ta.value.replace(/\s+/g, ' ').trim(),
    clear() {
      ta.value = '';
      box.classList.remove('typed');
    },
  };
}
