// Présentation du premier lancement : la grille de Paul, racontée en 8 temps.
// Pas de boutons Suivant / Retour : on avance en faisant défiler (doigt, molette, pavé tactile,
// flèches du clavier). Une seule position continue `pos` (0 … 7) pilote toutes les transitions :
// elles suivent le geste et se rejouent à l'envers quand on revient.
// Tout passe par transform / opacity / filter (pas de mise en page à chaque image).
import { t, getLang } from './i18n.js';
import { buildPaul, TOUR_DAY } from './paul.js';
import { series, pillarOf, actionOf } from './model.js';
import { esc, sg, reducedMotion } from './util.js';
import { icon } from './icons.js';
import { sparkPath } from './chart.js';
import { ART_BY_ID } from './catalog.js';
import { pieceBg } from './cards.js';
import { titleHTML, artDate } from './art.js';
import { stillBackdrop } from './backdrop.js';

// Textes du tutoriel : la trame du fond s'efface autour (image fixe, recalculée à chaque étape).
const READ = '.tour-top, .tour-text, .tour-foot, .tour-in h1, .tour-in h2, .tour-in p, .ta-cap, .tc-h, .exits';
let maskAt = -1;

const STEPS = 8;
const LAST = STEPS - 1;
// Libellés des morceaux : un nombre reste collé à son unité (« 23 h », « 30 min », « 2 litres »).
const keep = (x) => x.replace(/(\d)\s+(?=\S)/g, '$1\u00a0').replace(/\s+(h|min|km)\b/g, '\u00a0$1');
const TOUR_ART = 'hokusai-wave'; // mise en cache d'office par le service worker
const HEALTH = 2; // pilier « Santé et énergie » de Paul
const HEALTH_BLOCK = 2; // son bloc dans la grille 9 × 9 (en haut à droite)
const REVEAL = [0, 2, 6, 8, 1, 3, 5, 7]; // ordre de dévoilement des 8 morceaux ; le centre en dernier

let dlg;
let paul;
let ticked;
let hooks;
let rm = false; // prefers-reduced-motion : simples fondus
let pos = 0; // position affichée
let target = 0; // position visée
let raf = 0;
let els = null; // éléments de la scène, gardés pour ne pas les rechercher à chaque image
let lastStep = -1;

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (a, b) => clamp((pos - a) / (b - a)); // avancement entre deux positions
const eo = (x) => 1 - Math.pow(1 - x, 3);
const eio = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// Écrit une valeur de style seulement si elle a changé.
function css(el, k, v) {
  const c = el._c || (el._c = {});
  if (c[k] === v) return;
  c[k] = v;
  el.style[k] = v;
}
const op = (el, v) => {
  css(el, 'opacity', v <= 0.001 ? '0' : v >= 0.999 ? '1' : v.toFixed(3));
  css(el, 'visibility', v <= 0.001 ? 'hidden' : 'visible');
};
const tf = (el, v) => css(el, 'transform', rm ? 'none' : v);

// Texte avec *mots en italique* : liste de morceaux { s, em }.
function parts(str) {
  return str.split(/(\*[^*]+\*)/).filter(Boolean).map((s) => (s[0] === '*' ? { s: s.slice(1, -1), em: true } : { s, em: false }));
}
const plain = (ps) => ps.map((p) => p.s).join('');
// Les n premiers caractères, italiques comprises.
function typed(ps, n) {
  let out = '';
  for (const p of ps) {
    if (n <= 0) break;
    const s = esc(p.s.slice(0, n));
    out += p.em ? `<em>${s}</em>` : s;
    n -= p.s.length;
  }
  return out;
}
function write(el, html) {
  if (el._h === html) return;
  el._h = html;
  el.innerHTML = html;
}
function writeText(el, str, f) {
  if (rm) f = 1;
  const n = Math.round(str.length * clamp(f));
  if (el._n === n && el._s === str) return;
  el._n = n;
  el._s = str;
  el.textContent = str.slice(0, n);
}

export function initTour(h) {
  hooks = h;
  dlg = document.createElement('dialog');
  dlg.className = 'tour';
  dlg.id = 'tour';
  dlg.setAttribute('aria-label', 'Eight Pillars');
  document.body.appendChild(dlg);
  dlg.addEventListener('click', (e) => {
    // Le clic qui suit aussitôt un glissé ne compte pas (il n'est pas toujours émis).
    if (e.timeStamp - dragEnd < 80) return;
    const b = e.target.closest('[data-k]');
    if (!b) return;
    const k = b.dataset.k;
    if (k === 'skip') finish('skip');
    else if (k === 'start') finish('start');
    else if (k === 'explore') finish('explore');
    else if (k === 'tick') {
      const id = b.dataset.id;
      ticked.has(id) ? ticked.delete(id) : ticked.add(id);
      paintDay();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (!dlg.open || (e.target.closest && e.target.closest('textarea,input'))) return;
    const k = e.key;
    const at = Math.round(target);
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown') moveTo(at + 1);
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') moveTo(at - 1);
    else if (k === 'Home') moveTo(0);
    else if (k === 'End') moveTo(LAST);
    else if (k === ' ' && !(e.target.closest && e.target.closest('button'))) moveTo(at + 1);
    else return;
    e.preventDefault();
  });
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    finish('skip');
  });
  addEventListener('resize', () => {
    if (els) els.gw = 0; // largeur de la grille, remesurée au besoin
    maskAt = -1;
  });
  dlg.addEventListener('wheel', onWheel, { passive: false });
  dlg.addEventListener('pointerdown', onDown);
  dlg.addEventListener('pointermove', onMove);
  dlg.addEventListener('pointerup', onUp);
  dlg.addEventListener('pointercancel', onUp);
}

export function openTour() {
  paul = buildPaul(getLang());
  ticked = new Set();
  pos = target = 0;
  maskAt = -1;
  build();
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.tour-in').focus({ preventScroll: true });
}
export const tourOpen = () => dlg && dlg.open;
export function refreshTour() {
  if (tourOpen()) {
    paul = buildPaul(getLang());
    build();
  }
}

function finish(how) {
  cancelAnimationFrame(raf);
  raf = 0;
  dlg.close();
  hooks.onFinish(how, paul);
}

// --- Défilement ---
// Deux façons d'avancer : pendant la molette, la scène suit en douceur (lissage) ;
// pour se poser sur une étape (fin de geste, clavier), un trajet d'une durée fixe,
// lent au début et à la fin, pour que chaque transition se voie en entier.
let tween = null;
const sine = (x) => (1 - Math.cos(Math.PI * x)) / 2;
function moveTo(n) {
  target = clamp(n, 0, LAST);
  const dist = Math.abs(target - pos);
  tween = dist < 1e-3 ? null : { from: pos, t0: performance.now(), dur: rm ? 220 : Math.min(1400, 520 + 520 * dist) };
  loop();
}
function loop() {
  if (raf) return;
  const stepFn = (now) => {
    if (tween) {
      const k = clamp((now - tween.t0) / tween.dur);
      pos = tween.from + (target - tween.from) * sine(k);
      if (k >= 1) tween = null;
    } else {
      const d = target - pos;
      pos = Math.abs(d) < 0.002 ? target : pos + d * (rm ? 0.4 : 0.16);
    }
    render();
    raf = pos === target && !tween ? 0 : requestAnimationFrame(stepFn);
  };
  raf = requestAnimationFrame(stepFn);
}
// Après un geste, on se pose sur l'étape la plus proche dans le sens du mouvement.
function settle(dir) {
  const fl = Math.floor(target + 1e-6);
  const fr = target - fl;
  if (fr > 1e-3) target = dir > 0 ? (fr > 0.12 ? fl + 1 : fl) : dir < 0 ? (fr < 0.88 ? fl : fl + 1) : Math.round(target);
  moveTo(target);
}

let wheelT = 0;
let wheelDir = 0;
function onWheel(e) {
  if (e.ctrlKey) return;
  e.preventDefault();
  const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 800 : 1;
  const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * k;
  if (!d) return;
  wheelDir = Math.sign(d);
  target = clamp(target + d / 420, 0, LAST);
  tween = null;
  loop();
  clearTimeout(wheelT);
  wheelT = setTimeout(() => settle(wheelDir), 140);
}

let drag = null;
let dragEnd = -1e9;
function onDown(e) {
  if (e.button > 0 || e.target.closest('.tour-exits, .tour-top')) return;
  // On reprend la scène là où elle est, même si elle glissait vers une étape.
  tween = null;
  target = pos;
  drag = { x: e.clientX, y: e.clientY, from: pos, axis: null, id: e.pointerId, t: e.timeStamp, last: e.clientX, lastY: e.clientY, v: 0 };
}
function onMove(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.axis) {
    if (Math.hypot(dx, dy) < 9) return;
    drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    try {
      dlg.setPointerCapture(e.pointerId);
    } catch (er) {}
  }
  const span = drag.axis === 'x' ? Math.min(innerWidth, 520) * 0.8 : innerHeight * 0.55;
  const delta = drag.axis === 'x' ? -dx : -dy;
  const dt = Math.max(1, e.timeStamp - drag.t);
  const step = drag.axis === 'x' ? drag.last - e.clientX : drag.lastY - e.clientY;
  drag.v = 0.7 * drag.v + 0.3 * (step / dt);
  drag.t = e.timeStamp;
  drag.last = e.clientX;
  drag.lastY = e.clientY;
  pos = target = clamp(drag.from + delta / span, 0, LAST);
  tween = null;
  cancelAnimationFrame(raf);
  raf = 0;
  render();
}
function onUp(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (!d.axis) return;
  dragEnd = e.timeStamp;
  const dir = Math.abs(d.v) > 0.25 ? Math.sign(d.v) : Math.sign(target - d.from) * (Math.abs(target - d.from) > 0.25 ? 1 : 0);
  settle(dir || 0);
}

// --- Construction de la scène (une fois par ouverture ou changement de langue) ---
function build() {
  rm = reducedMotion();
  const g = paul.grid;
  const a = ART_BY_ID[TOUR_ART];
  const rows = series(paul);
  const vals = rows.map((r) => r.cum);
  // Grille 9 × 9 : 9 blocs de 9 cases, chaque case a un fond (vide) et un remplissage.
  let grid = '';
  for (let b = 0; b < 9; b++) {
    let cells = '';
    for (let c = 0; c < 9; c++) {
      const type = b === 4 && c === 4 ? 'g' : b === 4 || c === 4 ? 'p' : 'a';
      cells += `<i><b class="f-${type}"></b></i>`;
    }
    grid += `<span class="tb">${cells}${b === HEALTH_BLOCK ? '<s class="tb-ring"></s>' : ''}</span>`;
  }
  const acts = g.pillars[HEALTH].actions;
  const tiles = Array.from({ length: 9 }, (_, c) => {
    const ai = [0, 1, 2, 3, null, 4, 5, 6, 7][c];
    const lb = ai === null ? g.pillars[HEALTH].name : acts[ai].t;
    return `<i class="tt${c === 4 ? ' ctr' : ''}"><span class="pz" style="${pieceBg(a, c)}"></span><span class="lb">${esc(keep(lb))}</span></i>`;
  }).join('');
  dlg.innerHTML = `<div class="tour-in${rm ? ' rm' : ''}" tabindex="-1">
    <header class="tour-top"><span class="dots" aria-hidden="true">${Array.from({ length: STEPS }, () => '<i></i>').join('')}</span><button class="link" data-k="skip">${t('tour.skip')}</button></header>
    <div class="tv" aria-hidden="true">
      <div class="tl l-paul"><span class="paul-ic">${icon('user')}</span><strong>Paul</strong></div>
      <div class="tl l-grid"><div class="tour-grid">${grid}</div>
        <div class="tcap"><p class="c-goal"></p>
          <div class="c-chips">${g.pillars.map(() => '<span class="tchip"></span>').join('')}</div>
          <ul class="c-acts">${acts.map(() => '<li></li>').join('')}</ul></div></div>
      <div class="tl l-day"><div class="tour-score"><span class="eyebrow">${t('today.score')}</span><span class="big num"></span></div>
        <div class="tour-day">${TOUR_DAY.map((id) => {
          const x = g.pillars[pillarOf(id)].actions[actionOf(id)];
          return `<button class="task" data-k="tick" data-id="${id}" aria-pressed="false"><span class="box" aria-hidden="true">${icon('check')}</span><span class="task-t">${esc(x.t)}<small class="muted">${esc(g.pillars[pillarOf(id)].name)}</small></span><span class="pts num"></span></button>`;
        }).join('')}</div></div>
      <div class="tl l-curve"><div class="tc-head"><span class="eyebrow">${t('pr.total')}</span><span class="big num"></span></div>
        <svg viewBox="0 0 300 140" preserveAspectRatio="none"><path class="tc-line" d="${sparkPath(vals, 300, 140, 8)}"/></svg></div>
      <div class="tl l-art rar-${a.rarity}"><div class="ta-grid">${tiles}</div>
        <div class="ta-cap">${titleHTML(a)}<small class="art-by">${esc(a.artist)} · ${esc(artDate(a))}</small></div></div>
      <div class="tl l-end">${icon('logo')}<span class="wordmark">Eight Pillars</span></div>
    </div>
    <div class="tour-text"><p class="tmain" aria-hidden="true"></p><p class="vh" aria-live="polite"></p></div>
    <div class="tour-foot"><p class="tour-hint">${icon('left')}<span>${t('tour.hint')}</span>${icon('right')}</p>
    <div class="tour-exits"><button class="btn primary wide" data-k="start">${hooks.hasData() ? t('tour.mine') : t('tour.start')}</button><button class="btn ghost wide" data-k="explore">${t('tour.explore')}</button></div></div>
  </div>`;
  const $ = (s) => dlg.querySelector(s);
  const $$ = (s) => [...dlg.querySelectorAll(s)];
  // Place de chaque case dans la grille 9 × 9 (ligne, colonne), pour les vagues.
  const cells = $$('.tour-grid .tb').flatMap((blk, b) =>
    [...blk.querySelectorAll('b')].map((el, c) => {
      const r = Math.floor(b / 3) * 3 + Math.floor(c / 3);
      const col = (b % 3) * 3 + (c % 3);
      return { el, b, c, w: (r + col) / 16, type: b === 4 && c === 4 ? 'g' : b === 4 || c === 4 ? 'p' : 'a' };
    })
  );
  els = {
    inner: $('.tour-in'),
    dots: $$('.dots i'),
    skip: $('[data-k="skip"]'),
    paul: $('.l-paul'),
    gridL: $('.l-grid'),
    grid: $('.tour-grid'),
    blocks: $$('.tour-grid .tb'),
    ring: $('.tb-ring'),
    cells,
    cap: $('.tcap'),
    goal: $('.c-goal'),
    chipsBox: $('.c-chips'),
    chips: $$('.tchip'),
    actsBox: $('.c-acts'),
    acts: $$('.c-acts li'),
    day: $('.l-day'),
    score: $('.l-day .big'),
    tasks: $$('.l-day .task'),
    curve: $('.l-curve'),
    total: $('.l-curve .big'),
    line: $('.l-curve svg'),
    last: vals[vals.length - 1] || 0,
    art: $('.l-art'),
    tiles: $$('.l-art .tt'),
    artCap: $('.ta-cap'),
    end: $('.l-end'),
    text: $('.tmain'),
    live: $('.tour-text .vh'),
    hint: $('.tour-hint'),
    exits: $('.tour-exits'),
    texts: Array.from({ length: STEPS }, (_, i) => parts(t('tour.s' + i))),
  };
  lastStep = -1;
  render();
}

function paintDay() {
  render(true);
}

// --- Rendu d'une position ---
function render(force) {
  if (!els) return;
  const E = els;
  const g = paul.grid;
  const at = Math.round(pos);
  // Arrivé sur une étape : le fond s'efface autour de ses textes.
  if (Math.abs(pos - at) < 0.002 && at !== maskAt) {
    maskAt = at;
    stillBackdrop(dlg, READ, 120);
  }
  E.dots.forEach((d, i) => (d.className = i === at ? 'on' : i < at ? 'past' : ''));
  op(E.skip, 1 - seg(6.4, 6.7));
  op(E.hint, 1 - seg(0.05, 0.35));

  // Texte principal : l'ancien s'efface, le nouveau s'écrit.
  const i = Math.min(LAST, Math.floor(pos));
  const f = pos - i;
  if (rm) write(E.text, typed(E.texts[at], 1e4));
  else if (f < 0.4 || i === LAST) write(E.text, typed(E.texts[i], Math.round(plain(E.texts[i]).length * (i === LAST ? 1 : 1 - f / 0.4))));
  else write(E.text, typed(E.texts[i + 1], Math.round(plain(E.texts[i + 1]).length * clamp((f - 0.4) / 0.5))));
  if (rm) op(E.text, 1 - 2 * Math.abs(pos - at) * 0.8);
  if (at !== lastStep) {
    lastStep = at;
    E.live.textContent = plain(E.texts[at]);
  }

  // 0 → 1 : Paul s'efface, puis la grille apparaît bloc par bloc (haut gauche → bas droite).
  const pf = seg(0, 0.3);
  op(E.paul, 1 - pf);
  tf(E.paul, `scale(${1 - 0.08 * pf})`);
  E.blocks.forEach((el, b) => {
    const a = rm ? seg(0.3, 0.8) : eo(seg(0.3 + b * 0.06, 0.52 + b * 0.06));
    op(el, a);
    tf(el, `scale(${0.6 + 0.4 * a})`);
  });
  // Remplissages : objectif (0 → 1), piliers (1 → 2), actions (2 → 3), en vague.
  for (const c of E.cells) {
    let v;
    if (c.type === 'g') v = seg(0.55, 0.85);
    else if (c.type === 'p') v = rm ? seg(1.2, 1.8) : seg(1.1 + c.w * 0.6, 1.35 + c.w * 0.6);
    else v = rm ? seg(2.2, 2.8) : seg(2.1 + c.w * 0.6, 2.35 + c.w * 0.6);
    op(c.el, v);
  }
  op(E.ring, seg(2.75, 3));

  // 3 → 4 : zoom dans le bloc « Santé et énergie » jusqu'à la page où l'on coche.
  // Le centre du bloc (en haut à droite, à un tiers de la grille) vient au centre en grossissant.
  const z = eio(seg(3.05, 3.85));
  const sc = 1 + 2.6 * z;
  const w3 = (E.gw || (E.gw = E.grid.offsetWidth)) / 3;
  const m = w3 * (sc - 1 + z); // le centre du bloc se rapproche du centre en ligne droite
  tf(E.grid, `translate(${(-m).toFixed(1)}px, ${m.toFixed(1)}px) scale(${sc.toFixed(3)})`);
  op(E.grid, 1 - seg(3.4, 3.8));
  op(E.gridL, pos < 4.2 ? 1 : 0);

  // Légendes sous la grille : l'objectif, les piliers, les actions, qui s'écrivent.
  op(E.goal, seg(0.4, 0.5) * (1 - seg(1.05, 1.25)));
  writeText(E.goal, g.goal, seg(0.45, 0.95));
  op(E.chipsBox, seg(1.15, 1.2) * (1 - seg(2.05, 2.25)));
  E.chips.forEach((el, k) => {
    const v = seg(1.2 + k * 0.06, 1.5 + k * 0.06);
    op(el, v > 0 ? 1 : 0);
    writeText(el, g.pillars[k].name, v);
  });
  op(E.actsBox, seg(2.2, 2.25) * (1 - seg(3.1, 3.4)));
  tf(E.actsBox, `scale(${1 + 0.5 * z})`);
  E.acts.forEach((el, k) => {
    const v = seg(2.25 + k * 0.06, 2.55 + k * 0.06);
    op(el, v > 0 ? 1 : 0);
    writeText(el, g.pillars[HEALTH].actions[k].t, v);
  });

  // 4 : la page du soir. 4 → 5 : les actions se cochent toutes seules, puis la courbe décolle.
  const dIn = seg(3.5, 3.95);
  const dOut = seg(4.24, 4.4);
  op(E.day, dIn * (1 - dOut));
  tf(E.day, `scale(${0.9 + 0.1 * eo(dIn)}) translateY(${-24 * dOut}px)`);
  css(E.day, 'pointerEvents', pos > 3.8 && pos < 4.4 ? 'auto' : 'none');
  let score = 0;
  E.tasks.forEach((el, k) => {
    const id = el.dataset.id;
    const on = ticked.has(id) || pos >= 4.03 + k * 0.035;
    score += on ? 1 : -1;
    if (force || el._on !== on) {
      el._on = on;
      el.classList.toggle('on', on);
      el.setAttribute('aria-pressed', String(on));
      el.querySelector('.pts').textContent = on ? '+1' : '−1';
    }
  });
  write(E.score, sg(score));
  const cIn = seg(4.32, 4.48);
  const draw = sine(seg(4.35, 5)); // la courbe monte sur les deux tiers du geste, en douceur
  op(E.curve, cIn * (1 - seg(5.05, 5.25)));
  tf(E.curve, `translateY(${(1 - eo(cIn)) * 20}px)`);
  // La courbe se dévoile de gauche à droite (découpe, sans recalcul de tracé).
  css(E.line, 'clipPath', `inset(-10% ${((rm ? 0 : 1 - draw) * 100).toFixed(2)}% -10% 0)`);
  write(E.total, sg(Math.round(E.last * (rm ? 1 : draw))));

  // 5 → 6 : La Grande Vague en 9 morceaux flous qui deviennent nets un à un (paliers de flou),
  // avec le nom des actions, puis les morceaux se rejoignent (effet de la vidéo de présentation).
  const aIn = seg(5.15, 5.35);
  op(E.art, aIn * (1 - seg(6.1, 6.35)));
  tf(E.art, `scale(${0.94 + 0.06 * eo(aIn)})`);
  const join = eio(seg(5.86, 6));
  const gap = 7 * (1 - join);
  E.tiles.forEach((el, c) => {
    const k = c === 4 ? 8 : REVEAL.indexOf(c);
    const kt = 5.45 + k * 0.05;
    const p = seg(kt - 0.12, kt);
    const st = p >= 1 ? 1 : Math.floor(p * 4) / 4;
    css(el.firstChild, 'filter', `blur(${(12 * (1 - st)).toFixed(1)}px) saturate(${(0.4 + 0.6 * st).toFixed(2)}) brightness(${(0.55 + 0.45 * st).toFixed(2)})`);
    const r = Math.floor(c / 3) - 1;
    const col = (c % 3) - 1;
    tf(el, `translate(${col * gap}px, ${r * gap}px) scale(${(1 + 0.01 * join).toFixed(4)})`);
    css(el, 'borderRadius', `${(7 * (1 - join)).toFixed(1)}px`);
    op(el.lastChild, 1 - seg(5.84, 5.94));
  });
  op(E.artCap, seg(5.9, 6));

  // 6 → 7 : le logo, puis les deux sorties.
  const eIn = seg(6.4, 6.8);
  op(E.end, eIn);
  // Le logo rejoue son apparition chaque fois que la dernière étape arrive à l'écran.
  if (eIn > 0 && !E.endOn) {
    E.endOn = true;
    const l = E.end.querySelector('.logo');
    l.classList.remove('anim');
    void l.getBoundingClientRect();
    l.classList.add('anim');
  } else if (eIn === 0) E.endOn = false;
  tf(E.end, `scale(${0.85 + 0.15 * eo(eIn)})`);
  const x = seg(6.6, 7);
  op(E.exits, x);
  css(E.exits, 'pointerEvents', x > 0.9 ? 'auto' : 'none');
  E.exits.inert = x < 0.9;
}
