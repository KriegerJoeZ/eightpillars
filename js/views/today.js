// Onglet « Aujourd'hui » : diagramme du jour, actions prévues groupées par pilier, note.
import * as store from '../store.js';
import { dayView, countActions, pillarOf, actionOf } from '../model.js';
import { t, fmtDate } from '../i18n.js';
import { esc, todayStr, shiftDay, debounce, reducedMotion } from '../util.js';
import { icon } from '../icons.js';
import { toggleRules } from './collection.js';

const ui = { date: todayStr(), forget: null, note: null };
export const resetToday = () => {
  ui.date = todayStr();
  ui.forget = null;
};

const pname = (g, i) => g.pillars[i].name.trim() || t('grid.pillar', i + 1);

// --- Diagramme du jour ---
// Un cercle découpé en parts, une par pilier, comme les quartiers d'une orange vue de dessus,
// avec un creux au centre. Chaque quartier a deux couches : le quartier gris translucide, et
// un remplissage clair qui part du centre et grandit vers l'extérieur selon actions faites ÷
// actions prévues ce jour. Les coins sont arrondis par un trait épais de la même matière.
const R0 = 34; // rayon du creux
const R1 = 124; // rayon extérieur
const GAP = 4.5; // interstice entre les parts (px)
const RND = 18; // épaisseur du trait d'arrondi : coins de rayon RND / 2
const shown = (g) => g.pillars.map((p, i) => (p.name.trim() || p.actions.some((a) => a.t.trim()) ? i : -1)).filter((i) => i >= 0);

// Part annulaire entre les rayons r0 et r1, de l'angle a0 à a1 (radians, 0 = en haut).
// La forme est rentrée de RND / 2 : le trait rond la ramène à sa taille, coins compris.
function sector(a0, a1, r0, r1, inset = RND / 2) {
  r0 += inset;
  r1 -= inset;
  if (r1 <= r0 + 0.5) r1 = r0 + 0.5;
  const pad = (r) => Math.min(0.49 * (a1 - a0), (GAP / 2 + inset) / r);
  const pt = (a, r) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
  const o0 = a0 + pad(r1), o1 = a1 - pad(r1);
  const i0 = a0 + pad(r0), i1 = a1 - pad(r0);
  const big = (x, y) => (y - x > Math.PI ? 1 : 0);
  return `M${pt(o0, r1)}A${r1} ${r1} 0 ${big(o0, o1)} 1 ${pt(o1, r1)}L${pt(i1, r0)}A${r0} ${r0} 0 ${big(i0, i1)} 0 ${pt(i0, r0)}Z`;
}
const fillR = (f) => R0 + (R1 - R0) * f;
// Forme du remplissage sans le trait d'arrondi (pour découper le nom foncé).
const clipD = (a0, a1, f) => (f > 0 ? sector(a0, a1, R0, fillR(f), 0) : 'M0 0Z');
const RL = (R0 + R1) / 2 + 16; // rayon où s'écrit le nom
// Nom court : le nom entier s'il est court, sinon son premier mot (coupé au besoin).
function short(name) {
  if (name.length <= 12) return name;
  const w = name.split(/\s+/)[0];
  return w.length <= 12 ? w : w.slice(0, 11) + '…';
}
function slices(d, date) {
  const g = d.grid;
  const v = dayView(d, date);
  const dn = new Set(v.done);
  return shown(g).map((i) => {
    const ids = v.planned.filter((id) => pillarOf(id) === i);
    const k = ids.filter((id) => dn.has(id)).length;
    return { i, n: ids.length, k, f: ids.length ? k / ids.length : 0, name: short(pname(g, i)) };
  });
}

const slCls = (s) => 'sl' + (s.n ? (s.f >= 1 ? ' full' : '') : ' idle');

function chart(d) {
  const v = dayView(d, ui.date);
  const sl = slices(d, ui.date);
  const n = Math.max(1, sl.length);
  const step = (2 * Math.PI) / n;
  const parts = sl
    .map((s, j) => {
      const a0 = j * step;
      const a1 = a0 + step;
      const mid = a0 + step / 2;
      const x = (Math.sin(mid) * RL).toFixed(1);
      const y = (-Math.cos(mid) * RL).toFixed(1);
      // Le nom est écrit deux fois : clair sur le quartier, foncé là où le remplissage le couvre
      // (découpé à la forme du remplissage), pour rester lisible quand la limite le traverse.
      const fd = s.n && s.k ? sector(a0, a1, R0, fillR(s.f)) : '';
      const nm = esc(s.name);
      return `<g class="${slCls(s)}" data-p="${s.i}"><clipPath id="dl-m${s.i}"><path class="sl-mk" d="${clipD(a0, a1, s.n && s.k ? s.f : 0)}"/></clipPath><path class="sl-bg" d="${sector(a0, a1, R0, R1)}"/><path class="sl-fg" d="${fd}" data-f="${s.f}"/><text class="sl-t" x="${x}" y="${y}">${nm}</text><text class="sl-t on" x="${x}" y="${y}" clip-path="url(#dl-m${s.i})" aria-hidden="true">${nm}</text></g>`;
    })
    .join('');
  return `<svg class="dial" viewBox="-130 -130 260 260" role="img" aria-label="${esc(t('today.chart', v.done.length, v.planned.length))}">
    <defs>
      <radialGradient id="dl-fill" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${R1}"><stop offset="0.25" class="dl-f0"/><stop offset="1" class="dl-f1"/></radialGradient>
      <radialGradient id="dl-full" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${R1}"><stop offset="0.25" class="dl-f0"/><stop offset="1" class="dl-f2"/></radialGradient>
      <filter id="dl-glow" filterUnits="userSpaceOnUse" x="-140" y="-140" width="280" height="280"><feDropShadow class="dl-sh" dx="0" dy="1.5" stdDeviation="4"/></filter>
    </defs>
    ${parts}</svg>`;
}

// Fait « se redresser » la part d'un pilier de son ancien remplissage au nouveau.
const tweens = new Map();
function animateSlices(root, d) {
  const sl = slices(d, ui.date);
  const n = Math.max(1, sl.length);
  const step = (2 * Math.PI) / n;
  const rm = reducedMotion();
  sl.forEach((s, j) => {
    const gEl = root.querySelector(`.dial .sl[data-p="${s.i}"]`);
    if (!gEl) return;
    const fg = gEl.querySelector('.sl-fg');
    const from = +fg.dataset.f;
    const to = s.f;
    gEl.setAttribute('class', slCls(s));
    if (from === to) return;
    fg.dataset.f = to;
    const a0 = j * step;
    const mk = gEl.querySelector('.sl-mk');
    const draw = (f) => {
      const p = f > 0 ? sector(a0, a0 + step, R0, fillR(f)) : '';
      fg.setAttribute('d', p);
      if (mk) mk.setAttribute('d', clipD(a0, a0 + step, f));
    };
    cancelAnimationFrame(tweens.get(s.i));
    if (rm) return draw(to);
    const t0 = performance.now();
    const dur = 560;
    const ease = (x) => 1 - Math.pow(1 - x, 3);
    const tick = (now) => {
      const x = Math.min(1, (now - t0) / dur);
      draw(from + (to - from) * ease(x));
      if (x < 1) tweens.set(s.i, requestAnimationFrame(tick));
    };
    tweens.set(s.i, requestAnimationFrame(tick));
  });
  const v = dayView(d, ui.date);
  const svg = root.querySelector('.dial');
  if (svg) svg.setAttribute('aria-label', t('today.chart', v.done.length, v.planned.length));
}

// Interrupteur « journée comptée » : l'éteindre retire le jour de la courbe (après confirmation
// s'il contient des cases cochées ou une note, qui seraient effacées).
function status(d) {
  const date = ui.date;
  const v = dayView(d, date);
  const on = !!v.rec;
  if (ui.forget === date)
    return `<div class="status confirm"><span>${t('today.forgetQ')}</span><span class="row-btns"><button class="btn sm" data-k="forget2">${t('today.forgetYes')}</button><button class="btn sm ghost" data-k="forget0">${t('ed.cancel')}</button></span></div>`;
  return `<div class="status${on ? ' ok' : ''}"><span id="count-l"${on ? '' : ' class="muted"'}>${t(on ? 'today.counted' : 'today.notCounted')}</span><button class="switch" role="switch" aria-checked="${on}" aria-labelledby="count-l" data-k="count"><i></i></button></div>`;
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
      const rows = ids
        .map((id) => {
          const on = dn.has(id);
          const lb = p.actions[actionOf(id)].t.trim() || t('today.removed');
          return `<button class="task${on ? ' on' : ''}" data-k="tg" data-id="${id}" aria-pressed="${on}">
            <span class="box" aria-hidden="true">${icon('check')}</span><span class="task-t">${esc(lb)}</span></button>`;
        })
        .join('');
      return `<section class="card group"><h3 class="group-h">${esc(pname(g, i))}</h3><div class="group-l">${rows}</div></section>`;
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
      <div class="a-score"><div class="dial-wrap" id="dial-wrap">${chart(d)}</div></div>
      <div class="a-main">
        ${groups || `<p class="muted card pad">${t('today.none')}</p>`}
      </div>
      <div class="a-journal">${journal(v, date)}<div class="day-foot">${ui.note === date || (v.rec && v.rec.note) ? '' : `<button class="btn ghost note-btn" data-k="note-open">${icon('note')}<span>${t('today.addNote')}</span></button>`}<div id="day-status">${status(d)}</div></div></div>
    </div>
  </div>`;
}

// Note du jour : un simple bouton, qui déroule le champ de texte (ouvert d'office s'il y a déjà une note).
function journal(v, date) {
  const note = v.rec ? v.rec.note : '';
  if (!note && ui.note !== date) return '';
  return `<div class="card journal">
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

function repaintScore() {
  const w = document.getElementById('day-status');
  if (w) w.innerHTML = status(store.data());
}

// Cocher sans redessiner la page : la case s'anime, la part du pilier se remplit en douceur.
function toggle(root, b, at) {
  // L'état d'avant est déjà dans le diagramme (data-f) : il sert de point de départ.
  const oldDial = root.querySelector('.dial');
  store.toggleDone(ui.date, b.dataset.id, at);
  const fresh = document.querySelector(`.task[data-id="${b.dataset.id}"]`);
  if (fresh !== b) {
    // La page a été redessinée (journée tout juste comptée) : on rejoue la part depuis l'ancien état.
    const w = root.querySelector('#dial-wrap');
    if (w && oldDial) {
      w.replaceChildren(oldDial);
      animateSlices(root, store.data());
    }
    return;
  }
  const on = !b.classList.contains('on');
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', String(on));
  animateSlices(root, store.data());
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
      toggle(root, b, at);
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
