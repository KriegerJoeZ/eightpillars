// Feuille d'édition d'une case : objectif, pilier ou action (avec ses jours).
// Même zone d'écriture que la création guidée (consignes qui défilent), et un bouton Supprimer.
// Supprimer un pilier qui a déjà des coches ou un tableau entamé demande une confirmation
// renforcée : ses actions et le tableau en cours sont perdus, les cartes gagnées restent.
import * as store from './store.js';
import { t, WEEK_ORDER, dayLong, getLang } from './i18n.js';
import { ALL_DAYS, WEEKDAYS, pillarHasHistory } from './model.js';
import { esc } from './util.js';
import { icon } from './icons.js';
import { guideGoal, guideQ, guideActs, guidePillarNames } from './guide.js';
import { composeHTML, mountCompose } from './compose.js';
import { paulGrid } from './paul.js';

let dlg;
let ED = null;
let comp = null;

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
    else if (k === 'del') confirmDel(true);
    else if (k === 'del-no') confirmDel(false);
    else if (k === 'del-yes') del();
    else if (k === 'day') {
      const x = +b.dataset.d;
      ED.d = ED.d.includes(x) ? ED.d.filter((y) => y !== x) : [...ED.d, x];
      paintDays();
    } else if (k === 'preset') {
      ED.d = b.dataset.v === 'all' ? ALL_DAYS.slice() : b.dataset.v === 'wk' ? WEEKDAYS.slice() : [];
      paintDays();
    }
  });
}

function paintDays() {
  const w = dlg.querySelector('#ed-days');
  if (!w) return;
  const L = t('days.letters');
  w.innerHTML = WEEK_ORDER.map((x, i) => {
    const on = ED.d.includes(x);
    return `<button type="button" class="day-pill${on ? ' on' : ''}" data-k="day" data-d="${x}" aria-pressed="${on}" aria-label="${esc(dayLong(x))}">${L[i]}</button>`;
  }).join('');
}

// Nom affiché de la case, pour les confirmations.
function label() {
  const g = store.data().grid;
  const { kind, p, a } = ED;
  if (kind === 'goal') return g.goal.trim();
  if (kind === 'pillar') return g.pillars[p].name.trim() || t('grid.pillar', p + 1);
  return g.pillars[p].actions[a].t.trim();
}

export function openEditor({ kind, p, a }) {
  ensure();
  const g = store.data().grid;
  ED = { kind, p, a };
  let title;
  let sub = '';
  let value;
  let max;
  let hints;
  if (kind === 'goal') {
    title = t('ed.goalTitle');
    value = g.goal;
    hints = [guideGoal(), { t: `Paul · ${paulGrid(getLang()).goal}`, ex: true }];
    max = 200;
  } else if (kind === 'pillar') {
    title = t('ed.pillarTitle', p + 1);
    value = g.pillars[p].name;
    hints = [t('su.key1'), t('su.key2'), guideQ(p), ...guidePillarNames().map((x) => ({ t: x, ex: true }))];
    max = 80;
  } else {
    const x = g.pillars[p].actions[a];
    title = t('ed.actionTitle', g.pillars[p].name.trim() || t('grid.pillar', p + 1), a + 1);
    sub = t('ed.actionSub');
    value = x.t;
    hints = [...guideActs(p, g.pillars[p].name).map((y) => ({ t: y, ex: true })), t('su.test')];
    max = 160;
    ED.d = x.t.trim() ? x.d.slice() : ALL_DAYS.slice();
  }
  const canDel = kind === 'pillar' ? !!(g.pillars[p].name.trim() || g.pillars[p].actions.some((y) => y.t.trim())) : !!value.trim();
  dlg.innerHTML = `<form method="dialog" class="sheet-in" onsubmit="return false">
    <div class="grab" aria-hidden="true"></div>
    <header class="sheet-h"><h2 id="ed-t">${esc(title)}</h2><button type="button" class="icon-btn" data-k="cancel" aria-label="${t('st.close')}">${icon('close')}</button></header>
    ${sub ? `<p class="muted">${esc(sub)}</p>` : ''}
    ${composeHTML({ id: 'ed-x', max, rows: 3, value, label: title })}
    ${
      kind === 'action'
        ? `<span class="eyebrow">${t('ed.days')}</span><div class="g-days" id="ed-days" role="group" aria-label="${esc(t('ed.days'))}"></div>
      <div class="presets"><button type="button" class="chip" data-k="preset" data-v="all">${t('ed.every')}</button><button type="button" class="chip" data-k="preset" data-v="wk">${t('ed.weekdays')}</button><button type="button" class="chip" data-k="preset" data-v="none">${t('ed.none')}</button></div>`
        : ''
    }
    <div class="ed-foot">
      <div class="sheet-actions">${canDel ? `<button type="button" class="btn ghost ed-del" data-k="del">${icon('trash')}${t('ed.delete')}</button>` : ''}<span class="sp"></span><button type="button" class="btn ghost" data-k="cancel">${t('ed.cancel')}</button><button type="button" class="btn primary" data-k="save">${t('ed.save')}</button></div>
      <div class="ed-confirm" hidden></div>
    </div>
  </form>`;
  if (kind === 'action') paintDays();
  comp = mountCompose(dlg, hints, { onEnter: save });
  dlg.showModal();
  const x = comp.ta;
  x.focus();
  x.setSelectionRange(x.value.length, x.value.length);
}

// Confirmation dans la feuille : simple, ou renforcée pour un pilier qui a un passé.
function confirmDel(on) {
  const box = dlg.querySelector('.ed-confirm');
  const acts = dlg.querySelector('.ed-foot > .sheet-actions');
  if (!on) {
    box.hidden = true;
    acts.hidden = false;
    acts.querySelector('[data-k="del"]').focus();
    return;
  }
  const d = store.data();
  const { kind, p } = ED;
  let warn = '';
  if (kind === 'pillar') {
    const n = d.grid.pillars[p].actions.filter((x) => x.t.trim()).length;
    warn = pillarHasHistory(d, p) ? t('ed.delPillarWarn') : n ? t('ed.delPillarActs', n) : '';
  } else if (kind === 'action') {
    const id = `p${p}a${ED.a}`;
    if (Object.values(d.days).some((r) => r.done.includes(id))) warn = t('ed.delActionNote');
  }
  const strong = kind === 'pillar' && pillarHasHistory(d, p);
  box.innerHTML = `<div class="ed-cf${strong ? ' strong' : ''}" role="alertdialog" aria-labelledby="ed-cf-t" aria-describedby="ed-cf-d">
    <p id="ed-cf-t"><strong>${esc(t('ed.delQ', label()))}</strong></p>
    ${warn ? `<p id="ed-cf-d" class="muted">${esc(warn)}</p>` : ''}
    <div class="sheet-actions"><span class="sp"></span><button type="button" class="btn ghost" data-k="del-no">${t('ed.cancel')}</button><button type="button" class="btn danger" data-k="del-yes">${t('ed.delete')}</button></div></div>`;
  acts.hidden = true;
  box.hidden = false;
  box.querySelector('[data-k="del-no"]').focus();
}

function close() {
  if (dlg && dlg.open) dlg.close();
}

function del() {
  const { kind, p, a } = ED;
  close();
  if (kind === 'goal') {
    store.setGoal('');
    ['date', 'sign', 'why'].forEach((k) => store.setGoalMeta(k, ''));
  } else if (kind === 'pillar') store.deletePillar(p);
  else store.deleteAction(p, a);
}

function save() {
  if (!ED || !dlg.open) return;
  const v = comp.value();
  const { kind, p, a, d } = ED;
  close();
  if (kind === 'goal') store.setGoal(v);
  else if (kind === 'pillar') store.setPillar(p, v);
  else if (!v && store.data().grid.pillars[p].actions[a].t.trim()) store.deleteAction(p, a);
  else store.setAction(p, a, v, d);
}
