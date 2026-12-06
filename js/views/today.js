// Onglet « Aujourd'hui » : diagramme du jour, actions prévues groupées par pilier, note.
import * as store from '../store.js';
import { dayView, countActions, pillarOf, actionOf } from '../model.js';
import { t, fmtDate } from '../i18n.js';
import { esc, todayStr, shiftDay, debounce, reducedMotion } from '../util.js';
import { icon } from '../icons.js';
import { toggleRules } from './collection.js';
import { piece, pieceVars, tintAttrs, paintTints, setTintLevel } from '../art.js';
import { pieceState } from '../cards.js';

const ui = { date: todayStr(), forget: null, note: null };
export const resetToday = () => {
  ui.date = todayStr();
  ui.forget = null;
};

const pname = (g, i) => g.pillars[i].name.trim() || t('grid.pillar', i + 1);

// --- Diagramme du jour ---
// Un cercle découpé en parts, une par pilier, comme les quartiers d'une orange vue de dessus :
// les quartiers se rejoignent au centre, séparés par de fins interstices. Chaque quartier a deux
// couches : le quartier gris, et un remplissage clair qui part du centre et grandit vers
// l'extérieur selon actions faites ÷ actions prévues ce jour. Tous les coins sont arrondis.
const R1 = 124; // rayon extérieur
const GAP = 4.5; // interstice entre les parts (px)
const RC = 10; // arrondi des coins extérieurs
const RA = 2.5; // arrondi de la pointe, au centre
const shown = (g) => g.pillars.map((p, i) => (p.name.trim() || p.actions.some((a) => a.t.trim()) ? i : -1)).filter((i) => i >= 0);

// Quartier de rayon R, de l'angle a0 à a1 (radians, 0 = en haut, sens des aiguilles) : deux bords
// droits parallèles aux rayons (à GAP / 2), un arc extérieur, et des coins arrondis (congés exacts).
function wedge(a0, a1, R) {
  const f = (v) => v.toFixed(2);
  if (a1 - a0 >= 2 * Math.PI - 1e-6) return `M0 ${f(-R)}A${f(R)} ${f(R)} 0 1 1 0 ${f(R)}A${f(R)} ${f(R)} 0 1 1 0 ${f(-R)}Z`;
  const g = GAP / 2;
  const al = (a1 - a0) / 2;
  const sa = Math.sin(al);
  const bm = a0 + al;
  const b = [Math.sin(bm), -Math.cos(bm)];
  const u1 = [Math.sin(a0), -Math.cos(a0)];
  const u2 = [Math.sin(a1), -Math.cos(a1)];
  const n1 = [Math.cos(a0), Math.sin(a0)];
  const n2 = [-Math.cos(a1), -Math.sin(a1)];
  // Congé de la pointe : centre sur la bissectrice.
  const ca = (g + RA) / sa;
  const Ca = [b[0] * ca, b[1] * ca];
  const Ta1 = [Ca[0] - RA * n1[0], Ca[1] - RA * n1[1]];
  const Ta2 = [Ca[0] - RA * n2[0], Ca[1] - RA * n2[1]];
  const ta = Ca[0] * u1[0] + Ca[1] * u1[1]; // position du congé de la pointe le long du bord
  // Le plus grand arrondi qui tient : le congé reste au-delà de celui de la pointe et avant la
  // bissectrice. Un remplissage trop court est porté à la plus petite forme possible.
  let rc = 0;
  let t = 0;
  for (R = Math.max(R, ta + g + 4); !rc; R += 1) {
    for (let r = Math.min(RC, (R - g) / 2 - 0.5); r >= 0.5; r -= 0.5) {
      const k = (R - r) ** 2 - (g + r) ** 2;
      if (k <= 0) continue;
      const tt = Math.sqrt(k);
      if (tt >= ta && Math.atan2(g + r, tt) <= al) {
        rc = r;
        t = tt;
        break;
      }
    }
    if (rc) break;
  }
  const side = (u, n) => {
    const C = [t * u[0] + (g + rc) * n[0], t * u[1] + (g + rc) * n[1]];
    const T1 = [t * u[0] + g * n[0], t * u[1] + g * n[1]];
    const m = R / Math.hypot(C[0], C[1]);
    return [T1, [C[0] * m, C[1] * m]];
  };
  const [A1, A2] = side(u1, n1);
  const [B1, B2] = side(u2, n2);
  const P = (q) => `${f(q[0])} ${f(q[1])}`;
  const big = al * 2 > Math.PI ? 1 : 0;
  return `M${P(Ta1)}L${P(A1)}A${f(rc)} ${f(rc)} 0 0 1 ${P(A2)}A${f(R)} ${f(R)} 0 ${big} 1 ${P(B2)}A${f(rc)} ${f(rc)} 0 0 1 ${P(B1)}L${P(Ta2)}A${RA} ${RA} 0 0 1 ${P(Ta1)}Z`;
}
const fillR = (f) => R1 * f;
// Forme du remplissage (sert aussi à découper le nom foncé).
const clipD = (a0, a1, f) => (f > 0 ? wedge(a0, a1, fillR(f)) : 'M0 0Z');
const RL = R1 * 0.6; // rayon où s'écrit le nom : vers le centre
// Nom court : le nom entier s'il est court, sinon son premier mot (ajusté ensuite à la place réelle).
function short(name) {
  if (name.length <= 12) return name;
  return name.split(/\s+/)[0];
}
// Chaque nom doit tenir dans la largeur de son quartier : on réduit un peu la taille, puis on
// coupe avec « … » s'il le faut. Mesuré après affichage (la police réelle compte).
const FS = 10.5;
const FS_MIN = 8.5;
function fitLabels(svg, n) {
  if (!svg) return;
  const step = (2 * Math.PI) / Math.max(1, n);
  const maxW = Math.min(150, 2 * RL * Math.sin(Math.min(step, Math.PI) / 2) - 10);
  svg.querySelectorAll('.sl').forEach((g) => {
    const ts = [...g.querySelectorAll('.sl-t')];
    if (!ts.length) return;
    const full = ts[0].textContent;
    let fs = FS;
    let txt = full;
    const set = () => ts.forEach((el) => { el.style.fontSize = fs + 'px'; el.textContent = txt; });
    set();
    while (ts[0].getComputedTextLength() > maxW && fs > FS_MIN) {
      fs = Math.max(FS_MIN, fs - 0.5);
      set();
    }
    while (ts[0].getComputedTextLength() > maxW && txt.length > 3) {
      txt = txt.replace(/…$/, '').slice(0, -1).trimEnd() + '…';
      set();
    }
    if (txt !== full) g.insertAdjacentHTML('afterbegin', `<title>${esc(full)}</title>`);
  });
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
      const fd = s.n && s.k ? wedge(a0, a1, fillR(s.f)) : '';
      const nm = esc(s.name);
      return `<g class="${slCls(s)}" data-p="${s.i}"><clipPath id="dl-m${s.i}"><path class="sl-mk" d="${clipD(a0, a1, s.n && s.k ? s.f : 0)}"/></clipPath><path class="sl-bg" d="${wedge(a0, a1, R1)}"/><path class="sl-fg" d="${fd}" data-f="${s.f}"/><text class="sl-t" x="${x}" y="${y}">${nm}</text><text class="sl-t on" x="${x}" y="${y}" clip-path="url(#dl-m${s.i})" aria-hidden="true">${nm}</text></g>`;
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
      const p = f > 0 ? wedge(a0, a0 + step, fillR(f)) : '';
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

// Le −1 d'une action non cochée ne s'affiche qu'à partir de 18 h, ou pour un jour passé :
// le matin, la liste ne reproche rien (décision du créateur, 2026-12-06).
const EVENING = 18;
const ptsText = (on, date) => (on ? '+1' : date < todayStr() || new Date().getHours() >= EVENING ? '−1' : '');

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
          const a = actionOf(id);
          return `<button class="task${on ? ' on' : ''}" data-k="tg" data-id="${id}" aria-pressed="${on}">
            <span class="box" aria-hidden="true">${icon('check')}</span><span class="task-t"${tintAttrs(d, i, a)}>${esc(lb)}</span>${thumb(d, i, a)}<span class="pts num" aria-hidden="true">${ptsText(on, date)}</span></button>`;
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
  fitLabels(root.querySelector('.dial'), shown(g).length);
  paintTints(root);
}

// Aperçu du morceau de tableau que l'action dévoile (flou au début, net une fois gagné).
function thumb(d, p, a) {
  const st = pieceState(d, p, a);
  if (!st) return '';
  const tip = st.won ? t('pc.won') : st.idle ? t('pc.idle') : t('pc.label', st.k, st.n);
  return `<span class="pzw" title="${esc(tip)}">${piece(d, p, a, 'pz', true)}<span class="vh">${esc(tip)}</span></span>`;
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
  b.querySelector('.pts').textContent = ptsText(on, ui.date);
  // Le morceau devient plus net (ou se brouille de nouveau) et la teinte du nom suit, en douceur.
  const d = store.data();
  const p = pillarOf(b.dataset.id);
  const a = actionOf(b.dataset.id);
  const st = pieceState(d, p, a);
  const pz = b.querySelector('.pz');
  if (pz && st) {
    pz.style.cssText = pz.style.cssText.replace(/--[bsl]:[^;]*;?/g, '') + ';' + pieceVars(st);
    pz.classList.toggle('won', !!st.won);
    const tip = st.won ? t('pc.won') : st.idle ? t('pc.idle') : t('pc.label', st.k, st.n);
    pz.parentElement.title = tip;
    pz.parentElement.querySelector('.vh').textContent = tip;
  }
  const tt = b.querySelector('.task-t');
  setTintLevel(tt, d, p, a);
  paintTints(b);
  animateSlices(root, d);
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
