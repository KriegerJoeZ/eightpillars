// Feuille d'édition d'une case : objectif, pilier ou action (avec ses jours).
import * as store from './store.js';
import { t, WEEK_ORDER, dayShort, dayLong } from './i18n.js';
import { ALL_DAYS, WEEKDAYS } from './model.js';
import { esc } from './util.js';
import { icon } from './icons.js';
import { guideGoal, guideQ, guideEx } from './guide.js';

let dlg;
let ED = null;

function ensure() {
  if (dlg) return;
  dlg = document.createElement('dialog');
  dlg.className = 'sheet';
  dlg.id = 'editor';
  dlg.setAttribute('aria-labelledby', 'ed-t');
  document.body.appendChild(dlg);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) return close();
    const b = e.target.closest('[data-k]');
    if (!b) return;
    const k = b.dataset.k;
    if (k === 'cancel') close();
    else if (k === 'save') save();
    else if (k === 'day') {
      const x = +b.dataset.d;
      ED.d = ED.d.includes(x) ? ED.d.filter((y) => y !== x) : [...ED.d, x];
      paintDays();
    } else if (k === 'preset') {
      ED.d = b.dataset.v === 'all' ? ALL_DAYS.slice() : b.dataset.v === 'wk' ? WEEKDAYS.slice() : [];
      paintDays();
    }
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'TEXTAREA' && !e.shiftKey) {
      e.preventDefault();
      save();
    }
  });
}

function paintDays() {
  const w = dlg.querySelector('#ed-days');
  if (!w) return;
  w.innerHTML = WEEK_ORDER.map(
    (x) => `<button type="button" class="day-chip${ED.d.includes(x) ? ' on' : ''}" data-k="day" data-d="${x}" aria-pressed="${ED.d.includes(x)}" aria-label="${esc(dayLong(x))}">${esc(dayShort(x).slice(0, 2))}</button>`
  ).join('');
}

export function openEditor({ kind, p, a }) {
  ensure();
  const g = store.data().grid;
  ED = { kind, p, a };
  let title;
  let sub = '';
  let value;
  let max;
  let ph; // consigne du modèle guidé, en gris, jamais enregistrée
  if (kind === 'goal') {
    title = t('ed.goalTitle');
    value = g.goal;
    ph = guideGoal();
    max = 200;
  } else if (kind === 'pillar') {
    title = t('ed.pillarTitle', p + 1);
    value = g.pillars[p].name;
    ph = guideQ(p);
    max = 80;
  } else {
    const x = g.pillars[p].actions[a];
    title = t('ed.actionTitle', g.pillars[p].name.trim() || t('grid.pillar', p + 1), a + 1);
    sub = t('ed.actionSub');
    value = x.t;
    ph = guideEx(p, a);
    max = 160;
    ED.d = x.d.slice();
  }
  dlg.innerHTML = `<form method="dialog" class="sheet-in" onsubmit="return false">
    <div class="grab" aria-hidden="true"></div>
    <header class="sheet-h"><h2 id="ed-t">${esc(title)}</h2><button type="button" class="icon-btn" data-k="cancel" aria-label="${t('st.close')}">${icon('close')}</button></header>
    ${sub ? `<p class="muted">${esc(sub)}</p>` : ''}
    <textarea id="ed-x" rows="3" maxlength="${max}" placeholder="${esc(ph)}">${esc(value)}</textarea>
    ${
      kind === 'action'
        ? `<span class="eyebrow">${t('ed.days')}</span><div class="days" id="ed-days"></div>
      <div class="presets"><button type="button" class="chip" data-k="preset" data-v="all">${t('ed.every')}</button><button type="button" class="chip" data-k="preset" data-v="wk">${t('ed.weekdays')}</button><button type="button" class="chip" data-k="preset" data-v="none">${t('ed.none')}</button></div>`
        : ''
    }
    <div class="sheet-actions"><button type="button" class="btn ghost" data-k="cancel">${t('ed.cancel')}</button><button type="button" class="btn primary" data-k="save">${t('ed.save')}</button></div>
  </form>`;
  if (kind === 'action') paintDays();
  dlg.showModal();
  const x = dlg.querySelector('#ed-x');
  x.focus();
  x.setSelectionRange(x.value.length, x.value.length);
}

function close() {
  if (dlg && dlg.open) dlg.close();
}

function save() {
  if (!ED || !dlg.open) return;
  const v = dlg.querySelector('#ed-x').value.replace(/\s+/g, ' ').trim();
  const { kind, p, a, d } = ED;
  close();
  if (kind === 'goal') store.setGoal(v);
  else if (kind === 'pillar') store.setPillar(p, v);
  else store.setAction(p, a, v, d);
}
