// Onglet « Grille ». Téléphone : 9 blocs, toucher un bloc zoome sur ses 3×3 cases.
// Ordinateur : la grille 9×9 entière.
// Deux modes : « Cocher » (par défaut), toucher une action prévue aujourd'hui la valide comme
// dans Aujourd'hui ; « Modifier », toucher une case ouvre l'éditeur. Un appui long ouvre
// l'éditeur dans les deux modes.
import * as store from '../store.js';
import { POS, idOf, dayView } from '../model.js';
import { t, freqLabel } from '../i18n.js';
import { esc, todayStr, reducedMotion } from '../util.js';
import { toast } from '../toast.js';
import { icon } from '../icons.js';
import { openEditor } from '../editor.js';
import { piece, rarLabel } from '../art.js';
import { artOf } from '../cards.js';

export const desktopMQ = matchMedia('(min-width: 900px)');
const ui = { zoom: null, mode: 'check' };
export const resetGrid = () => {
  ui.zoom = null;
};

const pname = (g, i) => g.pillars[i].name.trim() || t('grid.pillar', i + 1);
// Ordre de lecture des blocs quand on passe de l'un à l'autre : centre puis piliers 1 à 8.
const ORDER = [4, 0, 1, 2, 3, 5, 6, 7, 8];

// Une case de la grille (bloc b, case c).
function cell(d, b, c, cx) {
  const g = d.grid;
  if (b === 4 && c === 4) {
    const tx = g.goal.trim();
    return `<button class="cell goal${tx ? '' : ' empty'}" data-k="goal"><span class="tx">${tx ? esc(tx) : t('grid.goal')}</span></button>`;
  }
  if (b === 4 || c === 4) {
    const p = POS.indexOf(b === 4 ? c : b);
    const tx = g.pillars[p].name.trim();
    // Case du pilier dans son bloc : cadre de rareté du tableau en cours et nombre de morceaux gagnés.
    const q = b !== 4 && d.cards.pillars[p];
    const art = q && artOf(q.img);
    const badge = art ? `<span class="pc-n num" title="${esc(rarLabel(art.rarity))}">${q.won.filter(Boolean).length}/8</span>` : '';
    return `<button class="cell pillar${tx ? '' : ' empty'}${art ? ' framed rar-' + art.rarity : ''}" data-k="pillar" data-p="${p}"><span class="tx">${tx ? esc(tx) : t('grid.pillar', p + 1)}</span>${badge}</button>`;
  }
  const p = POS.indexOf(b);
  const a = POS.indexOf(c);
  const x = g.pillars[p].actions[a];
  const tx = x.t.trim();
  if (!tx)
    return `<button class="cell action empty" data-k="action" data-p="${p}" data-a="${a}" aria-label="${esc(t('grid.addTo', pname(g, p)))}"><span class="plus">+</span></button>`;
  const id = idOf(p, a);
  const done = cx.done.has(id);
  const pz = piece(d, p, a);
  // En mode Cocher : une action prévue aujourd'hui se coche, les autres sont atténuées.
  const planned = cx.planned.has(id);
  const cls = cx.check ? (planned ? ' can' : ' off') : '';
  const pressed = cx.check && planned ? ` aria-pressed="${done}"` : '';
  const ck = done ? `<span class="ck" aria-hidden="true">${icon('check')}</span><span class="vh">${t('grid.doneToday')}</span>` : '';
  return `<button class="cell action${done ? ' done' : ''}${pz ? ' has-pz' : ''}${cls}" data-k="action" data-p="${p}" data-a="${a}"${pressed}>${pz}<span class="tx">${esc(tx)}</span><span class="fq">${esc(freqLabel(x.d))}</span>${ck}</button>`;
}

function block(d, b, cx) {
  return `<div class="blk${b === 4 ? ' center' : ''}${cx.check ? ' checking' : ''}">${Array.from({ length: 9 }, (_, c) => cell(d, b, c, cx)).join('')}</div>`;
}

// Carte de bloc pour la vue d'ensemble (téléphone).
function blockCard(d, b) {
  const g = d.grid;
  if (b === 4) {
    const tx = g.goal.trim();
    return `<button class="bcard center" data-k="zoom" data-b="4" aria-label="${esc(t('grid.center'))}">
      <span class="bc-goal${tx ? '' : ' empty'}">${tx ? esc(tx) : t('grid.goal')}</span></button>`;
  }
  const p = POS.indexOf(b);
  const pil = g.pillars[p];
  const n = pil.actions.filter((a) => a.t.trim()).length;
  const q = d.cards.pillars[p];
  const art = artOf(q.img);
  // Morceaux gagnés : nets dans la miniature ; les autres restent des cases grises.
  const mini = POS.map((c, i) => {
    const area = `grid-area:${Math.floor(c / 3) + 1}/${(c % 3) + 1}`;
    if (art && q.won[i]) return `<i class="f won" style="${area}">${piece(d, p, i, 'pz')}</i>`;
    return `<i class="${pil.actions[i].t.trim() ? 'f' : ''}" style="${area}"></i>`;
  }).join('');
  return `<button class="bcard${art ? ' framed rar-' + art.rarity : ''}" data-k="zoom" data-b="${b}">
    <span class="mini" aria-hidden="true">${mini}<b style="grid-area:2/2"></b></span>
    <span class="bc-name${pil.name.trim() ? '' : ' empty'}">${esc(pname(g, p))}</span>
    <span class="bc-n num">${t('grid.filled', n)}</span></button>`;
}

export function renderGrid(root) {
  const d = store.data();
  const g = d.grid;
  const v = dayView(d, todayStr());
  const cx = { done: new Set(v.done), planned: new Set(v.planned), check: ui.mode === 'check' };
  const hint = t(cx.check ? 'grid.hintCheck' : 'grid.hintCells');
  if (desktopMQ.matches) {
    root.innerHTML = `<div class="grid-view desk">${modeSwitch()}<p class="muted hint">${hint}</p>
      <div class="mandala">${Array.from({ length: 9 }, (_, b) => block(d, b, cx)).join('')}</div></div>`;
    return;
  }
  if (ui.zoom === null) {
    root.innerHTML = `<div class="grid-view">${modeSwitch()}<p class="muted hint">${t('grid.hintBlocks')}</p>
      <div class="board">${Array.from({ length: 9 }, (_, b) => blockCard(d, b)).join('')}</div></div>`;
    return;
  }
  const b = ui.zoom;
  const title = b === 4 ? t('grid.center') : pname(g, POS.indexOf(b));
  root.innerHTML = `<div class="grid-view zoomed">
    <div class="zoom-h">
      <button class="pill-btn" data-k="unzoom">${icon('left')}<span>${t('grid.all')}</span></button>
      <span class="zoom-nav"><button class="icon-btn" data-k="step" data-d="-1" aria-label="${t('grid.prevBlock')}">${icon('left')}</button><button class="icon-btn" data-k="step" data-d="1" aria-label="${t('grid.nextBlock')}">${icon('right')}</button></span>
    </div>
    ${modeSwitch()}
    <h2 class="zoom-t">${esc(title)}</h2>
    <div class="zoom-grid">${block(d, b, cx)}</div>
    <p class="muted hint">${hint}</p></div>`;
}

// Sélecteur discret « Cocher / Modifier ».
function modeSwitch() {
  const b = (m, k) => `<button class="${ui.mode === m ? 'on' : ''}" data-k="mode" data-m="${m}" aria-pressed="${ui.mode === m}">${t(k)}</button>`;
  return `<div class="seg grid-mode" role="group" aria-label="${esc(t('grid.modeLabel'))}">${b('check', 'grid.modeCheck')}${b('edit', 'grid.modeEdit')}</div>`;
}

// Animation « FLIP » : l'élément part de la place et de la taille d'un autre rectangle.
function flip(el, from, duration = 420) {
  if (!el || !from || reducedMotion()) return;
  const to = el.getBoundingClientRect();
  if (!to.width) return;
  el.animate(
    [
      { transformOrigin: 'top left', transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`, borderRadius: '28px' },
      { transformOrigin: 'top left', transform: 'none' },
    ],
    { duration, easing: 'cubic-bezier(.2,.8,.2,1)' }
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
  if (k === 'goal') openEditor({ kind: 'goal' });
  else if (k === 'pillar') openEditor({ kind: 'pillar', p: +btn.dataset.p });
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
  nb.animate([{ transform: 'scale(.94)' }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
  const ck = nb.querySelector('.ck');
  if (ck) ck.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: 0.7 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
}

export function bindGrid(root, { rerender }) {
  // Appui long sur une case : l'éditeur s'ouvre, quel que soit le mode.
  let hold = null;
  let held = false;
  const cancel = () => {
    if (hold) clearTimeout(hold.t);
    hold = null;
  };
  root.addEventListener('pointerdown', (e) => {
    held = false;
    const c = e.target.closest('.cell');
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
    if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) cancel();
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => root.addEventListener(n, cancel));
  root.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.cell')) e.preventDefault();
  });

  root.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-k]');
    if (!btn || !root.contains(btn)) return;
    if (held) {
      held = false; // le toucher qui a ouvert l'éditeur ne coche rien
      return;
    }
    const k = btn.dataset.k;
    if (k === 'goal' || k === 'pillar' || k === 'action') {
      if (ui.mode === 'check') tap(root, btn, e);
      else edit(btn);
    } else if (k === 'mode') {
      ui.mode = btn.dataset.m;
      rerender();
      const nb = root.querySelector(`[data-k="mode"][data-m="${ui.mode}"]`);
      if (nb) nb.focus({ preventScroll: true });
    } else if (k === 'zoom') {
      const from = btn.getBoundingClientRect();
      ui.zoom = +btn.dataset.b;
      rerender();
      flip(root.querySelector('.zoom-grid'), from);
      fadeIn([...root.querySelectorAll('.zoom-grid .cell')]);
    } else if (k === 'unzoom') {
      const z = root.querySelector('.zoom-grid');
      const from = z && z.getBoundingClientRect();
      const b = ui.zoom;
      ui.zoom = null;
      rerender();
      const card = root.querySelector(`.bcard[data-b="${b}"]`);
      flip(card, from, 380);
      fadeIn([...root.querySelectorAll('.bcard')].filter((x) => x !== card), 60);
      if (card) card.focus({ preventScroll: true });
    } else if (k === 'step') {
      const dir = +btn.dataset.d;
      const i = ORDER.indexOf(ui.zoom);
      ui.zoom = ORDER[(i + dir + 9) % 9];
      rerender();
      const z = root.querySelector('.zoom-grid');
      if (z && !reducedMotion())
        z.animate([{ opacity: 0, transform: `translateX(${dir * 28}px)` }, { opacity: 1, transform: 'none' }], {
          duration: 280,
          easing: 'cubic-bezier(.2,.8,.2,1)',
        });
      const nb = root.querySelector(`[data-k="step"][data-d="${dir}"]`);
      if (nb) nb.focus({ preventScroll: true });
    }
  });
  desktopMQ.addEventListener('change', rerender);
}
