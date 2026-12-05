// Onglet « Aujourd'hui » : score du jour, actions prévues groupées par pilier, journal.
import * as store from '../store.js';
import { dayView, score, countActions, pillarOf, actionOf } from '../model.js';
import { t, fmtDate } from '../i18n.js';
import { esc, sg, todayStr, shiftDay, debounce } from '../util.js';
import { icon } from '../icons.js';
import { piece, texStyle } from '../art.js';
import { pieceState } from '../cards.js';
import { toggleRules } from './collection.js';

const ui = { date: todayStr(), forget: null, note: null };
export const resetToday = () => {
  ui.date = todayStr();
  ui.forget = null;
};

const pname = (g, i) => g.pillars[i].name.trim() || t('grid.pillar', i + 1);

function scoreCard(d) {
  const date = ui.date;
  const v = dayView(d, date);
  const s = score(v);
  const miss = v.planned.length - v.done.length;
  // Interrupteur « journée comptée » : l'éteindre retire le jour de la courbe (après confirmation
  // s'il contient des cases cochées ou une note, qui seraient effacées).
  const on = !!v.rec;
  const status =
    ui.forget === date
      ? `<div class="status"><span>${t('today.forgetQ')}</span><span class="row-btns"><button class="btn sm" data-k="forget2">${t('today.forgetYes')}</button><button class="btn sm ghost" data-k="forget0">${t('ed.cancel')}</button></span></div>`
      : `<div class="status${on ? ' ok' : ''}"><span id="count-l"${on ? '' : ' class="muted"'}>${t(on ? 'today.counted' : 'today.notCounted')}</span><button class="switch" role="switch" aria-checked="${on}" aria-labelledby="count-l" data-k="count"><i></i></button></div>`;
  const pct = v.planned.length ? v.done.length / v.planned.length : 0;
  return `<div class="card score-card">
    <div class="score-top"><span class="eyebrow">${t('today.score')}</span>
      <svg class="ring" viewBox="0 0 36 36" aria-hidden="true"><circle class="ring-bg" cx="18" cy="18" r="15.5"/><circle class="ring-fg" cx="18" cy="18" r="15.5" pathLength="100" style="stroke-dasharray:${(pct * 100).toFixed(1)} 100"/></svg></div>
    <div class="big num" id="day-score">${sg(s)}</div>
    <p class="muted counts">${t('today.counts', v.done.length, miss, v.planned.length)}</p>
    <div id="day-status">${status}</div>
  </div>`;
}

export function renderToday(root) {
  const d = store.data();
  const g = d.grid;
  if (!countActions(g)) {
    root.innerHTML = `<section class="empty-state card"><div class="empty-mark">${icon('logo')}</div><h2>${t('today.emptyTitle')}</h2><p class="muted">${t('today.emptyText')}</p><button class="btn primary" data-k="go" data-v="grid">${t('today.emptyBtn')}</button></section>`;
    return;
  }
  const date = ui.date;
  const today = todayStr();
  const v = dayView(d, date);
  const dn = new Set(v.done);

  const groups = g.pillars
    .map((p, i) => {
      const ids = v.planned.filter((id) => pillarOf(id) === i);
      if (!ids.length) return '';
      const pts = ids.reduce((n, id) => n + (dn.has(id) ? 1 : -1), 0);
      const rows = ids
        .map((id) => {
          const on = dn.has(id);
          const lb = p.actions[actionOf(id)].t.trim() || t('today.removed');
          return `<button class="task${on ? ' on' : ''}" data-k="tg" data-id="${id}" aria-pressed="${on}">
            <span class="box" aria-hidden="true">${icon('check')}</span>${label(d, id, lb)}${thumb(d, id)}<span class="pts num">${on ? '+1' : '−1'}</span></button>`;
        })
        .join('');
      return `<section class="card group"><header class="group-h"><h3>${esc(pname(g, i))}</h3><span class="num muted">${sg(pts)}</span></header>${rows}</section>`;
    })
    .join('');

  root.innerHTML = `
  <div class="today">
    <div class="day-nav">
      <button class="icon-btn" data-k="prev" aria-label="${t('today.prev')}">${icon('left')}</button>
      <div class="day-title"><h1>${esc(fmtDate(date))}</h1>${date !== today ? `<button class="link" data-k="tday">${t('today.back')}</button>` : `<span class="muted goal-line">${esc(g.goal.trim() || t('today.noGoal'))}</span>`}</div>
      <button class="icon-btn" data-k="next" aria-label="${t('today.next')}" ${date >= today ? 'disabled' : ''}>${icon('right')}</button>
    </div>
    <div class="today-grid">
      <div id="score-wrap" class="a-score">${scoreCard(d)}</div>
      <div class="a-main">
        ${groups || `<p class="muted card pad">${t('today.none')}</p>`}
      </div>
      ${journal(v, date)}
    </div>
  </div>`;
}

// Note du jour : un simple bouton, qui déroule le champ de texte (ouvert d'office s'il y a déjà une note).
function journal(v, date) {
  const note = v.rec ? v.rec.note : '';
  if (!note && ui.note !== date)
    return `<button class="btn ghost wide note-btn a-journal" data-k="note-open">${icon('note')}<span>${t('today.addNote')}</span></button>`;
  return `<div class="card journal a-journal">
        <label class="eyebrow" for="note">${t('today.journal')}</label>
        <textarea id="note" rows="4" maxlength="4000" placeholder="${esc(t('today.journalPh'))}">${esc(note)}</textarea>
        <span class="saved muted" id="note-saved" aria-live="polite"></span>
      </div>`;
}

const saveNote = debounce((el) => {
  const created = !dayView(store.data(), ui.date).rec;
  if (store.setNote(ui.date, el.value)) {
    const s = document.getElementById('note-saved');
    if (s) {
      s.textContent = t('today.saved');
      s.classList.add('show');
      setTimeout(() => s.classList.remove('show'), 1200);
    }
    if (created) repaintScore();
  }
}, 350);

// Nom de l'action texturé par son morceau de tableau, et vignette du morceau (floue ou nette).
function label(d, id, lb) {
  const st = texStyle(d, pillarOf(id), actionOf(id));
  return `<span class="task-t${st ? ' tex' : ''}" style="${st}">${esc(lb)}</span>`;
}
function thumb(d, id) {
  const p = pillarOf(id);
  const a = actionOf(id);
  const st = pieceState(d, p, a);
  if (!st) return '';
  const tip = st.won ? t('pc.won') : st.idle ? t('pc.idle') : t('pc.label', st.k, st.n);
  return `<span class="pzw" title="${esc(tip)}">${piece(d, p, a, 'pz')}<span class="vh">${esc(tip)}</span></span>`;
}

function repaintScore() {
  const w = document.getElementById('score-wrap');
  if (w) w.innerHTML = scoreCard(store.data());
}

// Cocher sans redessiner la page : la case s'anime, le score se met à jour.
function toggle(b, at) {
  store.toggleDone(ui.date, b.dataset.id, at);
  const fresh = document.querySelector(`.task[data-id="${b.dataset.id}"]`);
  if (fresh !== b) return; // la page a été redessinée (journée tout juste comptée)
  const on = !b.classList.contains('on');
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', String(on));
  b.querySelector('.pts').textContent = on ? '+1' : '−1';
  // Le morceau de tableau se met à jour (plus net, ou de nouveau flou si on décoche).
  const d = store.data();
  const tt = b.querySelector('.task-t');
  tt.replaceWith(document.createRange().createContextualFragment(label(d, b.dataset.id, tt.textContent)));
  const w = b.querySelector('.pzw');
  if (w) w.outerHTML = thumb(d, b.dataset.id);
  const grp = b.closest('.group');
  const pts = [...grp.querySelectorAll('.task')].reduce((n, x) => n + (x.classList.contains('on') ? 1 : -1), 0);
  grp.querySelector('.group-h .num').textContent = sg(pts);
  repaintScore();
}

export function bindToday(root, { go, rerender }) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b || !root.contains(b)) return;
    const k = b.dataset.k;
    if (k === 'go') go(b.dataset.v);
    else if (k === 'rules') toggleRules();
    else if (k === 'tg') {
      // Position du doigt dans la case (0…1), gardée pour la future carte de chaleur.
      let at = null;
      if (e.detail > 0 && e.clientX) {
        const r = b.getBoundingClientRect();
        at = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      }
      toggle(b, at);
    } else if (k === 'prev') {
      ui.date = shiftDay(ui.date, -1);
      ui.forget = null;
      rerender();
    } else if (k === 'next') {
      if (ui.date < todayStr()) {
        ui.date = shiftDay(ui.date, 1);
        ui.forget = null;
        rerender();
      }
    } else if (k === 'tday') {
      resetToday();
      rerender();
    } else if (k === 'count') {
      const v = dayView(store.data(), ui.date);
      if (!v.rec) store.validateDay(ui.date);
      else if (v.done.length || v.rec.note.trim()) {
        ui.forget = ui.date;
        repaintScore();
      } else store.forgetDay(ui.date);
    } else if (k === 'note-open') {
      ui.note = ui.date;
      rerender();
      const n = document.getElementById('note');
      if (n) n.focus();
    } else if (k === 'forget0') {
      ui.forget = null;
      repaintScore();
    } else if (k === 'forget2') {
      ui.forget = null;
      store.forgetDay(ui.date);
    }
  });
  root.addEventListener('input', (e) => {
    if (e.target.id === 'note') saveNote(e.target);
  });
}
