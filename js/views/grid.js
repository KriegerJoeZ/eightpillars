// Onglet « Grille », à trois niveaux de zoom :
// - « piliers » (par défaut) : l'objectif et les 8 piliers, nom centré, reflet métallique sous le pointeur ;
// - « bloc » : un pilier ouvert, ses 8 actions autour (on y coche ou on modifie) ;
// - « grille entière » : les 81 cases, dont les 64 actions.
// Passer d'un niveau à l'autre donne l'impression de zoomer : la case du pilier grandit jusqu'à
// devenir son bloc, les piliers deviennent le bloc central de la grille entière. Bouton, pincement
// ou Ctrl + molette pour dézoomer et rezoomer.
// Deux modes : « Cocher » (par défaut), toucher une action prévue aujourd'hui la valide comme
// dans Aujourd'hui ; « Modifier », toucher une case ouvre l'éditeur. Un appui long ouvre
// l'éditeur dans les deux modes.
// Interrupteur « Réussite » : chaque case se colore du rouge au vert selon le taux de réalisation
// sur 30 jours, avec le pourcentage écrit dessus (la couleur n'est jamais la seule indication).
import * as store from '../store.js';
import { POS, idOf, dayView, actionRates, ALL_DAYS } from '../model.js';
import { t, freqLabel, WEEK_ORDER, dayLong } from '../i18n.js';
import { esc, rich, todayStr, reducedMotion } from '../util.js';
import { toast } from '../toast.js';
import { icon } from '../icons.js';
import { openEditor } from '../editor.js';
import { piece, rarLabel } from '../art.js';
import { artOf } from '../cards.js';
import { guideGoal, guideQ, guideEx, guideActs, guidePillarNames } from '../guide.js';
import { composeHTML, mountCompose } from '../compose.js';
import { setupUnfinished } from '../setup.js';

export const desktopMQ = matchMedia('(min-width: 900px)');
// draft : texte et jours en cours d'écriture dans la zone d'ajout du bloc ouvert.
const ui = { level: 'pillars', zoom: null, mode: 'check', draft: { b: null, t: '', d: ALL_DAYS.slice() }, focus: false };
export const resetGrid = () => {
  ui.level = 'pillars';
  ui.zoom = null;
};
// Ouvre directement le bloc du pilier p (fin de la création guidée).
export function openBlock(p) {
  ui.level = 'block';
  ui.zoom = POS[p];
  ui.mode = 'edit'; // la zone d'ajout est visible d'emblée
  ui.focus = true;
}

// Les cases qui se remplissent rebondissent brièvement (même ressort que le logo animé).
// seen : état rempli/vide de chaque case au dernier rendu ; seule une case qui passe de vide
// à remplie est animée. Un grand changement d'un coup (import, démo) n'anime rien.
let seen = null;
function popChanges(root, d) {
  const g = d.grid;
  const st = { g: !!g.goal.trim(), demo: store.isDemo() };
  g.pillars.forEach((P, p) => {
    st['p' + p] = !!P.name.trim();
    P.actions.forEach((x, a) => (st[idOf(p, a)] = !!x.t.trim()));
  });
  const prev = seen;
  seen = st;
  if (!prev || prev.demo !== st.demo) return;
  const fresh = Object.keys(st).filter((k) => k !== 'demo' && st[k] && !prev[k]);
  if (!fresh.length || fresh.length > 3) return;
  const els = [];
  fresh.forEach((k) => {
    if (k === 'g') els.push(...root.querySelectorAll('.cell.goal, .ptile.goal'));
    else if (k[0] === 'p' && k.length === 2) els.push(...root.querySelectorAll(`.cell.pillar[data-p="${k[1]}"], .ptile[data-p="${k[1]}"]`));
    else els.push(...root.querySelectorAll(`.cell.action[data-p="${k[1]}"][data-a="${k[3]}"]`));
  });
  els.forEach((el) =>
    reducedMotion()
      ? el.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' })
      : el.animate([{ transform: 'scale(.78)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' })
  );
}

// Zone d'ajout sous le bloc ouvert : nommer le pilier s'il est vide, sinon ajouter ses actions
// (jusqu'à 8), avec les jours prévus en pastilles L M M J V S D.
function adder(d, b) {
  if (store.isDemo()) return '';
  const p = POS.indexOf(b);
  const P = d.grid.pillars[p];
  if (ui.draft.b !== b) ui.draft = { b, t: '', d: ALL_DAYS.slice() };
  if (!P.name.trim())
    return `<section class="g-add" aria-labelledby="g-add-t"><p id="g-add-t" class="su-lead">${rich(t('gr.pillarL'))}</p>
      ${composeHTML({ id: 'g-px', max: 80, value: ui.draft.t, label: t('gr.pillarL').replace(/\*/g, '') })}
      <div class="g-add-row"><span></span><button type="button" class="btn primary" data-k="g-addp">${icon('plus')}${t('su.add')}</button></div></section>`;
  const n = P.actions.filter((x) => x.t.trim()).length;
  if (n >= 8) return '';
  const L = t('days.letters');
  const pills = WEEK_ORDER.map((x, i) => {
    const on = ui.draft.d.includes(x);
    return `<button type="button" class="day-pill${on ? ' on' : ''}" data-k="g-day" data-d="${x}" aria-pressed="${on}" aria-label="${esc(dayLong(x))}">${L[i]}</button>`;
  }).join('');
  const nm = P.name.trim().replace(/\*/g, '');
  return `<section class="g-add" aria-labelledby="g-add-t"><p id="g-add-t" class="su-lead">${rich(t('gr.actL', nm))}</p>
    ${composeHTML({ id: 'g-ax', max: 160, value: ui.draft.t, label: t('gr.actL', nm).replace(/\*/g, '') })}
    <div class="g-add-row"><div class="g-days" role="group" aria-label="${esc(t('ed.days'))}">${pills}</div><button type="button" class="btn primary" data-k="g-adda">${icon('plus')}${t('su.add')}</button></div></section>`;
}
function mountAdder(root, d) {
  const box = root.querySelector('.g-add');
  if (!box) return;
  const p = POS.indexOf(ui.zoom);
  const P = d.grid.pillars[p];
  const named = !!P.name.trim();
  const hints = named
    ? [...guideActs(p, P.name).map((x) => ({ t: x, ex: true })), t('su.test')]
    : [t('su.key1'), t('su.key2'), guideQ(p), ...guidePillarNames().map((x) => ({ t: x, ex: true }))];
  const c = mountCompose(box, hints, { onEnter: () => addFromGrid(root), onInput: (v) => (ui.draft.t = v) });
  if (c && ui.focus) {
    ui.focus = false;
    if (!matchMedia('(pointer: coarse)').matches) c.ta.focus({ preventScroll: true });
  }
}
function addFromGrid(root) {
  const ta = root.querySelector('#g-ax, #g-px');
  if (!ta) return;
  const v = ta.value.replace(/\s+/g, ' ').trim();
  if (!v) return ta.focus();
  const p = POS.indexOf(ui.zoom);
  ui.draft.t = '';
  ui.focus = true;
  if (ta.id === 'g-px') store.setPillar(p, v.slice(0, 80));
  else {
    if (!ui.draft.d.length) ui.draft.d = ALL_DAYS.slice();
    store.addAction(p, v, ui.draft.d);
    ui.draft.d = ALL_DAYS.slice();
  }
}

// Ordre des blocs quand on passe de l'un à l'autre (les 8 piliers, dans le sens de lecture).
const ORDER = [0, 1, 2, 3, 5, 6, 7, 8];
const EASE = 'cubic-bezier(.2,.8,.2,1)';

// Couleur de réussite d'une case : teinte du rouge (0 %) au vert (100 %) + pourcentage écrit.
function heat(r) {
  if (r === null || r === undefined) return '';
  const pct = Math.round(r * 100);
  return `<span class="ht" style="--h:${Math.round(r * 120)}" aria-hidden="true"></span><span class="hr num" title="${esc(t('grid.rateT', pct))}">${pct}<small>%</small></span>`;
}

// Une case de la grille (bloc b, case c).
function cell(d, b, c, cx) {
  const g = d.grid;
  const R = cx.rates;
  if (b === 4 && c === 4) {
    const tx = g.goal.trim();
    return `<button class="cell goal${tx ? '' : ' empty'}" data-k="goal">${R ? heat(R.all) : ''}<span class="tx">${tx ? esc(tx) : esc(guideGoal())}</span></button>`;
  }
  if (b === 4 || c === 4) {
    const p = POS.indexOf(b === 4 ? c : b);
    const tx = g.pillars[p].name.trim();
    // Case du pilier dans son bloc : cadre de rareté du tableau en cours et nombre de morceaux gagnés.
    const q = b !== 4 && d.cards.pillars[p];
    const art = q && artOf(q.img);
    const badge = art ? `<span class="pc-n num" title="${esc(rarLabel(art.rarity))}">${q.won.filter(Boolean).length}/8</span>` : '';
    return `<button class="cell pillar${tx ? '' : ' empty'}${art ? ' framed rar-' + art.rarity : ''}" data-k="pillar" data-p="${p}">${R ? heat(R.p(p)) : ''}<span class="tx">${tx ? esc(tx) : esc(guideQ(p))}</span>${badge}</button>`;
  }
  const p = POS.indexOf(b);
  const a = POS.indexOf(c);
  const x = g.pillars[p].actions[a];
  const tx = x.t.trim();
  if (!tx)
    return `<button class="cell action empty" data-k="action" data-p="${p}" data-a="${a}" aria-label="${esc(t('grid.addTo', g.pillars[p].name.trim() || t('grid.pillar', p + 1)))}"><span class="tx ex">${esc(guideEx(p, a))}</span></button>`;
  const id = idOf(p, a);
  const done = cx.done.has(id);
  const pz = piece(d, p, a);
  // En mode Cocher : une action prévue aujourd'hui se coche, les autres sont atténuées.
  const planned = cx.planned.has(id);
  const cls = cx.check ? (planned ? ' can' : ' off') : '';
  const pressed = cx.check && planned ? ` aria-pressed="${done}"` : '';
  const ck = done ? `<span class="ck" aria-hidden="true">${icon('check')}</span><span class="vh">${t('grid.doneToday')}</span>` : '';
  return `<button class="cell action${done ? ' done' : ''}${pz ? ' has-pz' : ''}${cls}" data-k="action" data-p="${p}" data-a="${a}"${pressed}>${pz}${R ? heat(R.a(id)) : ''}<span class="tx">${esc(tx)}</span><span class="fq">${esc(freqLabel(x.d))}</span>${ck}</button>`;
}

function block(d, b, cx) {
  return `<div class="blk${b === 4 ? ' center' : ''}${cx.check ? ' checking' : ''}">${Array.from({ length: 9 }, (_, c) => cell(d, b, c, cx)).join('')}</div>`;
}

// Vue des piliers : l'objectif au centre, chaque pilier avec son nom, rien d'autre.
function tile(d, b, cx) {
  const g = d.grid;
  const R = cx.rates;
  if (b === 4) {
    const tx = g.goal.trim();
    return `<button class="ptile goal${tx ? '' : ' empty'}" data-k="goal-tile" data-b="4">${R ? heat(R.all) : ''}<span class="tx">${esc(tx || guideGoal())}</span></button>`;
  }
  const p = POS.indexOf(b);
  const tx = g.pillars[p].name.trim();
  return `<button class="ptile metal${tx ? '' : ' empty'}" data-k="zoom" data-b="${b}" data-p="${p}">${R ? heat(R.p(p)) : ''}<span class="tx">${esc(tx || guideQ(p))}</span></button>`;
}

// Barre du haut : changer de niveau à gauche, interrupteur « Réussite » à droite.
function bar(left) {
  const on = !!store.prefs.heat;
  // Tant qu'un pilier n'a aucune action, la création guidée reste à portée de main.
  const g = store.data().grid;
  const su = !store.isDemo() && setupUnfinished(g) ? `<button class="pill-btn su-btn" data-k="setup">${icon('note')}<span>${t('su.open')}</span></button>` : '';
  return `<div class="grid-bar"><span class="gb-l">${left}${su}</span><span class="heat-sw"><span aria-hidden="true">${t('grid.heat')}</span><button class="switch sm" role="switch" aria-checked="${on}" aria-label="${esc(t('grid.heatLabel'))}" data-k="heat"><i></i></button></span></div>`;
}
const lvlBtn = (k, ic, label) => `<button class="pill-btn lvl-btn" data-k="${k}">${icon(ic)}<span>${label}</span></button>`;

// Sélecteur discret « Cocher / Modifier ». Dans un pilier encore sans action, « Modifier »
// s'appelle « Ajouter » (même comportement).
function modeSwitch(add = false) {
  const b = (m, k) => `<button class="${ui.mode === m ? 'on' : ''}" data-k="mode" data-m="${m}" aria-pressed="${ui.mode === m}">${t(k)}</button>`;
  return `<div class="seg grid-mode" role="group" aria-label="${esc(t('grid.modeLabel'))}">${b('check', 'grid.modeCheck')}${b('edit', add ? 'grid.modeAdd' : 'grid.modeEdit')}</div>`;
}

export function renderGrid(root) {
  const d = store.data();
  const v = dayView(d, todayStr());
  const cx = { done: new Set(v.done), planned: new Set(v.planned), check: ui.mode === 'check', rates: store.prefs.heat ? actionRates(d) : null };
  const heatCls = cx.rates ? ' heat-on' : '';
  if (ui.level === 'block' && ui.zoom !== null) {
    // La zone d'écriture n'apparaît qu'en mode Modifier ; le bloc rapetisse alors pour lui laisser la place.
    const add = ui.mode === 'edit' ? adder(d, ui.zoom) : '';
    const P = d.grid.pillars[POS.indexOf(ui.zoom)];
    const none = !P.actions.some((x) => x.t.trim());
    root.innerHTML = `<div class="grid-view zoomed${add ? ' editing' : ''}${heatCls}">
      ${bar(lvlBtn('unzoom', 'left', t('grid.pillars')))}
      <div class="zoom-row"><button class="icon-btn" data-k="step" data-d="-1" aria-label="${t('grid.prevBlock')}">${icon('left')}</button>${modeSwitch(none)}<button class="icon-btn" data-k="step" data-d="1" aria-label="${t('grid.nextBlock')}">${icon('right')}</button></div>
      <div class="zoom-grid">${block(d, ui.zoom, cx)}</div>${add}</div>`;
    mountAdder(root, d);
    popChanges(root, d);
    return;
  }
  if (ui.level === 'all') {
    root.innerHTML = `<div class="grid-view lvl-all${heatCls}">
      ${bar(lvlBtn('to-pillars', 'pillars', t('grid.pillars')))}
      <div class="zoom-row">${modeSwitch()}</div>
      <div class="all-scroll"><div class="mandala">${Array.from({ length: 9 }, (_, b) => block(d, b, cx)).join('')}</div></div></div>`;
    popChanges(root, d);
    return;
  }
  root.innerHTML = `<div class="grid-view lvl-pillars${heatCls}">
    ${bar(lvlBtn('to-all', 'grid', t('grid.whole')))}
    <div class="ptiles">${Array.from({ length: 9 }, (_, b) => tile(d, b, cx)).join('')}</div></div>`;
  popChanges(root, d);
}

// Animation « FLIP » : l'élément part de la place et de la taille d'un autre rectangle.
function flip(el, from, duration = 420) {
  if (!el || !from || reducedMotion()) return;
  const to = el.getBoundingClientRect();
  if (!to.width) return;
  el.animate(
    [
      { transformOrigin: 'top left', transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` },
      { transformOrigin: 'top left', transform: 'none' },
    ],
    { duration, easing: EASE }
  );
}
function fadeIn(els, delay = 120) {
  if (reducedMotion()) return;
  els.forEach((el, i) =>
    el.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], {
      duration: 260,
      delay: delay + i * 14,
      easing: 'ease-out',
      fill: 'backwards',
    })
  );
}

// Ouvre l'éditeur de la case touchée.
function edit(btn) {
  const k = btn.dataset.k;
  if (k === 'goal' || k === 'goal-tile') openEditor({ kind: 'goal' });
  else if (k === 'pillar' || k === 'zoom') openEditor({ kind: 'pillar', p: +btn.dataset.p });
  else if (k === 'action') openEditor({ kind: 'action', p: +btn.dataset.p, a: +btn.dataset.a });
}

// Mode Cocher : toucher une case.
function tap(root, btn, e) {
  const d = store.data();
  const k = btn.dataset.k;
  if (btn.classList.contains('empty')) return edit(btn); // rien à cocher : on écrit dedans
  if (k === 'goal') return toast(t('grid.holdEdit', d.grid.goal.trim()));
  if (k === 'pillar') return toast(t('grid.holdEdit', d.grid.pillars[+btn.dataset.p].name.trim()));
  const p = +btn.dataset.p;
  const a = +btn.dataset.a;
  const x = d.grid.pillars[p].actions[a];
  if (!btn.classList.contains('can')) return toast(t('grid.notToday', x.t.trim(), freqLabel(x.d)));
  // Position du doigt dans la case (0…1), comme dans Aujourd'hui.
  let at = null;
  if (e.detail > 0 && e.clientX) {
    const r = btn.getBoundingClientRect();
    at = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }
  const old = btn.querySelector('.pz');
  const before = old && old.getAttribute('style');
  store.toggleDone(todayStr(), idOf(p, a), at); // la vue est redessinée aussitôt
  const nb = root.querySelector(`.cell.action[data-p="${p}"][data-a="${a}"]`);
  if (!nb) return;
  if (e.detail === 0) nb.focus({ preventScroll: true });
  if (reducedMotion()) return;
  // Le morceau passe en douceur de son ancien flou au nouveau.
  const pz = nb.querySelector('.pz');
  if (pz && before) {
    const now = pz.getAttribute('style');
    pz.setAttribute('style', before);
    pz.getBoundingClientRect();
    pz.setAttribute('style', now);
  }
  nb.animate([{ transform: 'scale(.94)' }, { transform: 'none' }], { duration: 280, easing: EASE });
  const ck = nb.querySelector('.ck');
  if (ck) ck.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: 0.7 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
}

export function bindGrid(root, { rerender }) {
  // --- Changements de niveau, avec l'impression de zoomer ---
  const nav = {
    // Piliers → bloc : la case du pilier grandit jusqu'à devenir le bloc.
    open(b, fromEl) {
      const from = fromEl && fromEl.getBoundingClientRect();
      ui.level = 'block';
      ui.zoom = b;
      rerender();
      flip(root.querySelector('.zoom-grid'), from);
      fadeIn([...root.querySelectorAll('.zoom-grid .cell')]);
    },
    // Bloc → piliers : le bloc rétrécit jusqu'à redevenir la case de son pilier.
    close() {
      const z = root.querySelector('.zoom-grid');
      const from = z && z.getBoundingClientRect();
      const b = ui.zoom;
      ui.level = 'pillars';
      ui.zoom = null;
      rerender();
      const tileEl = root.querySelector(`.ptile[data-b="${b}"]`);
      flip(tileEl, from, 380);
      fadeIn([...root.querySelectorAll('.ptile')].filter((x) => x !== tileEl), 60);
      if (tileEl) tileEl.focus({ preventScroll: true });
    },
    // Piliers → grille entière : les piliers deviennent le bloc central, le reste apparaît autour.
    whole() {
      const board = root.querySelector('.ptiles');
      const from = board && board.getBoundingClientRect();
      ui.level = 'all';
      ui.zoom = null;
      rerender();
      const m = root.querySelector('.mandala');
      const c = m && m.querySelector('.blk.center');
      if (!m || !c || !from || reducedMotion()) return;
      const mr = m.getBoundingClientRect();
      const cr = c.getBoundingClientRect();
      const s = from.width / cr.width;
      const tx = from.left - mr.left - (cr.left - mr.left) * s;
      const ty = from.top - mr.top - (cr.top - mr.top) * s;
      m.animate([{ transformOrigin: 'top left', transform: `translate(${tx}px, ${ty}px) scale(${s})` }, { transformOrigin: 'top left', transform: 'none' }], { duration: 480, easing: EASE });
      fadeIn([...m.querySelectorAll('.blk:not(.center)')], 80);
    },
    // Grille entière → piliers : on rezoome sur le bloc central.
    pillars() {
      const c = root.querySelector('.mandala .blk.center');
      const from = c && c.getBoundingClientRect();
      ui.level = 'pillars';
      rerender();
      flip(root.querySelector('.ptiles'), from, 420);
    },
    out() {
      if (ui.level === 'block') nav.close();
      else if (ui.level === 'pillars') nav.whole();
    },
    in() {
      if (ui.level === 'all') nav.pillars();
    },
  };

  // --- Appui long (éditeur), reflet métallique, pincement ---
  let hold = null;
  let held = false;
  let start = null; // point de départ du toucher, pour distinguer un glissé d'un toucher
  const pts = new Map();
  let pinch0 = 0;
  const cancel = () => {
    if (hold) clearTimeout(hold.t);
    hold = null;
  };
  const dist = () => {
    const [a, b] = [...pts.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  root.addEventListener('pointerdown', (e) => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      cancel();
      pinch0 = dist();
      return;
    }
    held = false;
    start = { x: e.clientX, y: e.clientY };
    const c = e.target.closest('.cell, .ptile');
    if (!c || !root.contains(c) || e.button > 0) return;
    cancel();
    hold = {
      x: e.clientX,
      y: e.clientY,
      t: setTimeout(() => {
        hold = null;
        held = true;
        if (navigator.vibrate) navigator.vibrate(12);
        edit(c);
      }, 550),
    };
  });
  root.addEventListener('pointermove', (e) => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && pinch0) {
      const r = dist() / pinch0;
      if (r < 0.7 || r > 1.4) {
        pinch0 = 0;
        r < 1 ? nav.out() : nav.in();
      }
      return;
    }
    if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) cancel();
    // Reflet métallique : un dégradé brossé suit le doigt ou la souris sur la case du pilier.
    const tl = e.target.closest && e.target.closest('.ptile.metal');
    if (tl) {
      const b = tl.getBoundingClientRect();
      const x = (e.clientX - b.left) / b.width;
      const y = (e.clientY - b.top) / b.height;
      tl.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      tl.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      tl.style.setProperty('--ma', `${(100 + x * 50 - y * 20).toFixed(1)}deg`);
      tl.classList.add('shine');
    }
  });
  const up = (e) => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch0 = 0;
    cancel();
    if (e.pointerType !== 'mouse') root.querySelectorAll('.ptile.shine').forEach((x) => x.classList.remove('shine'));
  };
  // Écouté sur toute la page : la vue peut se redessiner pendant le geste (le doigt levé ne
  // tomberait alors plus dans la grille).
  ['pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, up));
  root.addEventListener('pointerout', (e) => {
    const tl = e.target.closest && e.target.closest('.ptile.shine');
    if (tl && !tl.contains(e.relatedTarget)) tl.classList.remove('shine');
    if (!root.contains(e.relatedTarget)) cancel();
  });
  root.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.cell, .ptile')) e.preventDefault();
  });
  // Ctrl + molette (ou pincement du pavé tactile) : dézoomer / rezoomer.
  let wheelAt = 0;
  root.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const now = Date.now();
      if (now - wheelAt < 500 || Math.abs(e.deltaY) < 2) return;
      wheelAt = now;
      e.deltaY > 0 ? nav.out() : nav.in();
    },
    { passive: false }
  );

  root.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-k]');
    if (!btn || !root.contains(btn)) return;
    if (held) {
      held = false; // le toucher qui a ouvert l'éditeur ne coche rien
      return;
    }
    const k = btn.dataset.k;
    // Un glissé sur une case de pilier (pour le reflet) n'ouvre pas le pilier.
    if (btn.classList.contains('ptile') && start && e.detail > 0 && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) return;
    if (k === 'goal' || k === 'pillar' || k === 'action') {
      if (ui.mode === 'check') tap(root, btn, e);
      else edit(btn);
    } else if (k === 'goal-tile') edit(btn);
    else if (k === 'zoom') nav.open(+btn.dataset.b, btn);
    else if (k === 'unzoom') nav.close();
    else if (k === 'g-adda' || k === 'g-addp') addFromGrid(root);
    else if (k === 'g-day') {
      const x = +btn.dataset.d;
      const on = !ui.draft.d.includes(x);
      ui.draft.d = on ? [...ui.draft.d, x] : ui.draft.d.filter((y) => y !== x);
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on);
    }
    else if (k === 'to-all') nav.whole();
    else if (k === 'to-pillars') nav.pillars();
    else if (k === 'heat') {
      store.prefs.heat = !store.prefs.heat;
      store.savePrefs();
      rerender();
      const nb = root.querySelector('[data-k="heat"]');
      if (nb) nb.focus({ preventScroll: true });
    } else if (k === 'mode') {
      if (ui.mode === btn.dataset.m) return;
      const z0 = root.querySelector('.zoom-grid');
      const from = z0 && z0.getBoundingClientRect();
      ui.mode = btn.dataset.m;
      if (ui.mode === 'edit') ui.focus = true;
      rerender();
      // Le bloc passe en douceur de son ancienne taille à la nouvelle ; la zone d'écriture apparaît.
      if (ui.level === 'block') {
        flip(root.querySelector('.zoom-grid'), from, 320);
        const ga = root.querySelector('.g-add');
        if (ga && !reducedMotion()) ga.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 80, easing: EASE, fill: 'backwards' });
      }
      const nb = root.querySelector(`[data-k="mode"][data-m="${ui.mode}"]`);
      if (nb) nb.focus({ preventScroll: true });
    } else if (k === 'step') {
      const dir = +btn.dataset.d;
      const i = ORDER.indexOf(ui.zoom);
      ui.zoom = ORDER[(i + dir + ORDER.length) % ORDER.length];
      rerender();
      const z = root.querySelector('.zoom-grid');
      if (z && !reducedMotion())
        z.animate([{ opacity: 0, transform: `translateX(${dir * 28}px)` }, { opacity: 1, transform: 'none' }], {
          duration: 280,
          easing: EASE,
        });
      const nb = root.querySelector(`[data-k="step"][data-d="${dir}"]`);
      if (nb) nb.focus({ preventScroll: true });
    }
  });
  desktopMQ.addEventListener('change', rerender);
}
