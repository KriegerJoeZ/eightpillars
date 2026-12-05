// Présentation du premier lancement : la grille de Paul se remplit étape par étape.
import { t, getLang, freqLabel } from './i18n.js';
import { buildPaul, TOUR_DAY } from './paul.js';
import { series, pillarOf, actionOf } from './model.js';
import { esc, sg, reducedMotion } from './util.js';
import { icon } from './icons.js';
import { sparkPath } from './chart.js';
import { ART_BY_ID } from './catalog.js';
import { pieceBg } from './cards.js';
import { artTitle, artDate, rarLabel } from './art.js';

const STEPS = 8;
const TOUR_ART = 'vermeer-street'; // mise en cache d'office par le service worker
let dlg;
let step = 0;
let paul;
let ticked;
let hooks;

export function initTour(h) {
  hooks = h;
  dlg = document.createElement('dialog');
  dlg.className = 'tour';
  dlg.id = 'tour';
  dlg.setAttribute('aria-labelledby', 'tour-t');
  document.body.appendChild(dlg);
  dlg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    const k = b.dataset.k;
    if (k === 'next') go(step + 1);
    else if (k === 'back') go(step - 1);
    else if (k === 'skip') finish('skip');
    else if (k === 'start') finish('start');
    else if (k === 'explore') finish('explore');
    else if (k === 'tick') {
      const id = b.dataset.id;
      ticked.has(id) ? ticked.delete(id) : ticked.add(id);
      paintDay();
      const again = dlg.querySelector(`[data-k="tick"][data-id="${id}"]`);
      if (again) again.focus({ preventScroll: true });
    }
  });
  document.addEventListener('keydown', (e) => {
    if (!dlg.open || (e.target.closest && e.target.closest('textarea,input'))) return;
    if (e.key === 'ArrowRight' && step < STEPS - 1) go(step + 1);
    else if (e.key === 'ArrowLeft' && step > 0) go(step - 1);
  });
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    finish('skip');
  });
}

export function openTour() {
  paul = buildPaul(getLang());
  ticked = new Set();
  step = 0;
  paint(true);
  if (!dlg.open) dlg.showModal();
}
export const tourOpen = () => dlg && dlg.open;
export function refreshTour() {
  if (tourOpen()) {
    paul = buildPaul(getLang());
    paint(false);
  }
}

function finish(how) {
  dlg.close();
  hooks.onFinish(how, paul);
}

function go(n) {
  step = Math.max(0, Math.min(STEPS - 1, n));
  paint(true);
}

// Grille 9×9 miniature : quelles cases sont remplies à l'étape s.
function miniGrid(s, animate) {
  let html = '';
  let k = 0;
  for (let b = 0; b < 9; b++) {
    let cells = '';
    for (let c = 0; c < 9; c++) {
      const type = b === 4 && c === 4 ? 'g' : b === 4 || c === 4 ? 'p' : 'a';
      const stepOf = type === 'g' ? 1 : type === 'p' ? 2 : 3;
      const filled = s >= stepOf;
      const isNew = animate && s === stepOf;
      const hl = s === 3 && b === 2 ? ' hl' : ''; // pilier « Santé et énergie » (pilier 3)
      cells += `<i class="${filled ? 'f-' + type : ''}${isNew ? ' new' : ''}${hl}" style="--i:${isNew ? (type === 'a' ? k++ : type === 'p' ? k++ * 4 : 0) : 0}"></i>`;
    }
    html += `<span class="tb">${cells}</span>`;
  }
  return `<div class="tour-grid" aria-hidden="true">${html}</div>`;
}

function dayScore() {
  return TOUR_DAY.reduce((n, id) => n + (ticked.has(id) ? 1 : -1), 0);
}

function paintDay() {
  const w = dlg.querySelector('#tour-day');
  if (!w) return;
  const g = paul.grid;
  w.innerHTML = `<div class="tour-score"><span class="eyebrow">${t('today.score')}</span><span class="big num">${sg(dayScore())}</span></div>
    ${TOUR_DAY.map((id) => {
      const on = ticked.has(id);
      const a = g.pillars[pillarOf(id)].actions[actionOf(id)];
      return `<button class="task${on ? ' on' : ''}" data-k="tick" data-id="${id}" aria-pressed="${on}"><span class="box" aria-hidden="true">${icon('check')}</span><span class="task-t">${esc(a.t)}<small class="muted">${esc(g.pillars[pillarOf(id)].name)}</small></span><span class="pts num">${on ? '+1' : '−1'}</span></button>`;
    }).join('')}`;
}

function curve() {
  const rows = series(paul);
  const vals = rows.map((r) => r.cum);
  const d = sparkPath(vals, 300, 140, 8);
  const last = vals[vals.length - 1];
  return `<div class="tour-curve"><div class="tc-head"><span class="eyebrow">${t('pr.total')}</span><span class="big num">${sg(last)}</span></div>
    <svg viewBox="0 0 300 140" preserveAspectRatio="none" aria-hidden="true"><path class="tc-line${reducedMotion() ? '' : ' draw'}" d="${d}" pathLength="1"/></svg></div>`;
}

// Un tableau qui se dévoile morceau par morceau, puis la carte gagnée.
function artReveal() {
  const a = ART_BY_ID[TOUR_ART];
  const order = [0, 1, 2, 5, 8, 7, 6, 3];
  const cells = Array.from({ length: 9 }, (_, c) => {
    const k = c === 4 ? 8 : order.indexOf(c);
    return `<i class="${c === 4 ? 'ta-c' : ''}"><span class="pz" style="${pieceBg(a, c)};--i:${k}"></span></i>`;
  }).join('');
  return `<div class="tour-art rar-${a.rarity}${reducedMotion() ? ' still' : ''}">
    <div class="ta-grid" aria-hidden="true">${cells}</div>
    <div class="ta-cap"><span class="rar-tag">${rarLabel(a.rarity)}</span><strong>${esc(artTitle(a))}</strong><small class="muted">${esc(a.artist)} · ${esc(artDate(a))}</small></div>
  </div>`;
}

function visual(s, animate) {
  const g = paul.grid;
  if (s <= 3) {
    let caption = '';
    if (s === 0) caption = `<div class="paul"><span class="avatar">P</span><span><strong>Paul</strong><small class="muted">${esc(g.goal)}</small></span></div>`;
    if (s === 1) caption = `<p class="tour-goal">${esc(g.goal)}</p>`;
    if (s === 2) caption = `<div class="tour-chips">${g.pillars.map((p, i) => `<span class="tchip" style="--i:${i}">${esc(p.name)}</span>`).join('')}</div>`;
    if (s === 3)
      caption = `<ul class="tour-acts">${g.pillars[2].actions.map((a, i) => `<li style="--i:${i}"><span>${esc(a.t)}</span><small class="muted">${esc(freqLabel(a.d))}</small></li>`).join('')}</ul>`;
    return miniGrid(s, animate) + caption;
  }
  if (s === 4) return `<div id="tour-day" class="tour-day"></div>`;
  if (s === 5) return curve();
  if (s === 6) return artReveal();
  return `<div class="tour-end">${icon('logo')}<span class="wordmark">Eight Pillars</span></div>`;
}

function paint(animate) {
  const s = step;
  const dots = Array.from({ length: STEPS }, (_, i) => `<i class="${i === s ? 'on' : i < s ? 'past' : ''}"></i>`).join('');
  const last = s === STEPS - 1;
  const nav = last
    ? `<div class="tour-exits"><button class="btn primary wide" data-k="start">${hooks.hasData() ? t('tour.mine') : t('tour.start')}</button><button class="btn ghost wide" data-k="explore">${t('tour.explore')}</button></div>`
    : `<div class="tour-nav">${s > 0 ? `<button class="btn ghost" data-k="back">${t('tour.back')}</button>` : '<span></span>'}<button class="btn primary" data-k="next">${t('tour.next')}${icon('right')}</button></div>`;
  dlg.innerHTML = `<div class="tour-in">
    <header class="tour-top"><span class="dots" aria-hidden="true">${dots}</span>${last ? '' : `<button class="link" data-k="skip">${t('tour.skip')}</button>`}</header>
    <div class="tour-visual${animate ? ' enter' : ''}">${visual(s, animate)}</div>
    <div class="tour-text${animate ? ' enter' : ''}"><h2 id="tour-t">${t('tour.s' + s + 't')}</h2><p>${t('tour.s' + s)}</p></div>
    ${nav}
  </div>`;
  if (s === 4) paintDay();
  const primary = dlg.querySelector('.btn.primary');
  if (primary) primary.focus({ preventScroll: true });
}
