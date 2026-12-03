// Onglet « Grille ». Téléphone : 9 blocs, toucher un bloc zoome sur ses 3×3 cases.
// Ordinateur : la grille 9×9 entière. Toute case s'édite d'un toucher.
import * as store from '../store.js';
import { POS, idOf, dayView } from '../model.js';
import { t, freqLabel } from '../i18n.js';
import { esc, todayStr, reducedMotion } from '../util.js';
import { icon } from '../icons.js';
import { openEditor } from '../editor.js';

export const desktopMQ = matchMedia('(min-width: 900px)');
const ui = { zoom: null };
export const resetGrid = () => {
  ui.zoom = null;
};

const pname = (g, i) => g.pillars[i].name.trim() || t('grid.pillar', i + 1);
// Ordre de lecture des blocs quand on passe de l'un à l'autre : centre puis piliers 1 à 8.
const ORDER = [4, 0, 1, 2, 3, 5, 6, 7, 8];

// Une case de la grille (bloc b, case c).
function cell(g, b, c, doneToday) {
  if (b === 4 && c === 4) {
    const tx = g.goal.trim();
    return `<button class="cell goal${tx ? '' : ' empty'}" data-k="goal"><span class="tx">${tx ? esc(tx) : t('grid.goal')}</span></button>`;
  }
  if (b === 4 || c === 4) {
    const p = POS.indexOf(b === 4 ? c : b);
    const tx = g.pillars[p].name.trim();
    return `<button class="cell pillar${tx ? '' : ' empty'}" data-k="pillar" data-p="${p}"><span class="tx">${tx ? esc(tx) : t('grid.pillar', p + 1)}</span></button>`;
  }
  const p = POS.indexOf(b);
  const a = POS.indexOf(c);
  const x = g.pillars[p].actions[a];
  const tx = x.t.trim();
  if (!tx)
    return `<button class="cell action empty" data-k="action" data-p="${p}" data-a="${a}" aria-label="${esc(t('grid.addTo', pname(g, p)))}"><span class="plus">+</span></button>`;
  const done = doneToday.has(idOf(p, a));
  return `<button class="cell action${done ? ' done' : ''}" data-k="action" data-p="${p}" data-a="${a}"><span class="tx">${esc(tx)}</span><span class="fq">${esc(freqLabel(x.d))}</span></button>`;
}

function block(g, b, doneToday) {
  return `<div class="blk${b === 4 ? ' center' : ''}">${Array.from({ length: 9 }, (_, c) => cell(g, b, c, doneToday)).join('')}</div>`;
}

// Carte de bloc pour la vue d'ensemble (téléphone).
function blockCard(g, b) {
  if (b === 4) {
    const tx = g.goal.trim();
    return `<button class="bcard center" data-k="zoom" data-b="4" aria-label="${esc(t('grid.center'))}">
      <span class="bc-goal${tx ? '' : ' empty'}">${tx ? esc(tx) : t('grid.goal')}</span></button>`;
  }
  const p = POS.indexOf(b);
  const pil = g.pillars[p];
  const n = pil.actions.filter((a) => a.t.trim()).length;
  const mini = POS.map((c, i) => `<i class="${pil.actions[i].t.trim() ? 'f' : ''}" style="grid-area:${Math.floor(c / 3) + 1}/${(c % 3) + 1}"></i>`).join('');
  return `<button class="bcard" data-k="zoom" data-b="${b}">
    <span class="mini" aria-hidden="true">${mini}<b style="grid-area:2/2"></b></span>
    <span class="bc-name${pil.name.trim() ? '' : ' empty'}">${esc(pname(g, p))}</span>
    <span class="bc-n num">${t('grid.filled', n)}</span></button>`;
}

export function renderGrid(root) {
  const d = store.data();
  const g = d.grid;
  const doneToday = new Set(dayView(d, todayStr()).done);
  if (desktopMQ.matches) {
    root.innerHTML = `<div class="grid-view desk"><p class="muted hint">${t('grid.hintCells')}</p>
      <div class="mandala">${Array.from({ length: 9 }, (_, b) => block(g, b, doneToday)).join('')}</div></div>`;
    return;
  }
  if (ui.zoom === null) {
    root.innerHTML = `<div class="grid-view"><p class="muted hint">${t('grid.hintBlocks')}</p>
      <div class="board">${Array.from({ length: 9 }, (_, b) => blockCard(g, b)).join('')}</div></div>`;
    return;
  }
  const b = ui.zoom;
  const title = b === 4 ? t('grid.center') : pname(g, POS.indexOf(b));
  root.innerHTML = `<div class="grid-view zoomed">
    <div class="zoom-h">
      <button class="pill-btn" data-k="unzoom">${icon('left')}<span>${t('grid.all')}</span></button>
      <span class="zoom-nav"><button class="icon-btn" data-k="step" data-d="-1" aria-label="${t('grid.prevBlock')}">${icon('left')}</button><button class="icon-btn" data-k="step" data-d="1" aria-label="${t('grid.nextBlock')}">${icon('right')}</button></span>
    </div>
    <h2 class="zoom-t">${esc(title)}</h2>
    <div class="zoom-grid">${block(g, b, doneToday)}</div>
    <p class="muted hint">${t('grid.hintCells')}</p></div>`;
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

export function bindGrid(root, { rerender }) {
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-k]');
    if (!btn || !root.contains(btn)) return;
    const k = btn.dataset.k;
    if (k === 'goal') openEditor({ kind: 'goal' });
    else if (k === 'pillar') openEditor({ kind: 'pillar', p: +btn.dataset.p });
    else if (k === 'action') openEditor({ kind: 'action', p: +btn.dataset.p, a: +btn.dataset.a });
    else if (k === 'zoom') {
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
