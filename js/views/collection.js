// « Collection » (depuis Progrès) : tableaux en cours, cartes gagnées, pertes, règles ;
// et « Crédits » : chaque œuvre, sa source et sa licence.
import * as store from '../store.js';
import { ART, ART_BY_ID } from '../catalog.js';
import { artOf, ownedBy } from '../cards.js';
import { t, fmtDate } from '../i18n.js';
import { esc } from '../util.js';
import { icon } from '../icons.js';
import { cardHTML, mini3, rarLabel, artTitle } from '../art.js';

// Le bouton « i » déplie l'explication des cartes.
const ui = { rules: false };
export function toggleRules() {
  ui.rules = !ui.rules;
  const s = document.getElementById('col-rules');
  const b = document.querySelector('[data-k="rules"]');
  if (s) s.hidden = !ui.rules;
  if (b) b.setAttribute('aria-expanded', String(ui.rules));
}

const pname = (g, i) => g.pillars[i].name.trim() || t('grid.pillar', i + 1);

function current(d, p) {
  const g = d.grid;
  const q = d.cards.pillars[p];
  const art = artOf(q.img);
  const hasActions = g.pillars[p].actions.some((a) => a.t.trim());
  if (!art && !hasActions && !ownedBy(d, p).length) return '';
  const k = q.won.filter(Boolean).length;
  let lines = '';
  if (art) {
    lines += `<span class="cur-st">${t('col.pieces', k)}</span>`;
    lines += `<span class="muted small">${q.missed ? t('col.missed') : t('col.perfect')}</span>`;
    if (q.bonus) lines += `<span class="muted small">${t('col.bonus', q.bonus)}</span>`;
  } else lines += `<span class="muted small">${ART.length === d.cards.owned.length ? t('col.allDone') : t('col.noImg')}</span>`;
  const risk = q.neg && ownedBy(d, p).length ? `<p class="risk small">${t('col.risk')}</p>` : '';
  return `<article class="card cur${art ? ' rar-' + art.rarity : ''}">
    ${mini3(d, p)}
    <div class="cur-meta">
      <span class="eyebrow">${esc(pname(g, p))}</span>
      <strong>${t('col.mystery')}</strong>
      ${art ? `<span class="rar-tag">${rarLabel(art.rarity)}</span>` : ''}
      ${lines}
    </div>${risk}
  </article>`;
}

export function renderCollection(root) {
  const d = store.data();
  const c = d.cards;
  const owned = c.owned.slice().reverse();
  const losses = c.log.filter((e) => e.k === 'lost').slice(-3).reverse();
  const cur = d.grid.pillars.map((_, p) => current(d, p)).join('');
  root.innerHTML = `<div class="collection">
    <div class="sub-h"><button class="pill-btn" data-k="go" data-v="progress">${icon('left')}<span>${t('col.back')}</span></button></div>
    <header class="col-h"><h1>${t('col.title')}</h1><button class="icon-btn info-btn" data-k="rules" aria-expanded="${ui.rules}" aria-controls="col-rules" aria-label="${esc(t('col.rulesT'))}">${icon('info')}</button><span class="big num">${t('col.count', c.owned.length, ART.length)}</span></header>
    <section class="card rules" id="col-rules"${ui.rules ? '' : ' hidden'}>
      <h2>${t('col.rulesT')}</h2>
      <p>${t('col.rules1')}</p><p>${t('col.rules2')}</p><p>${t('col.rules3')}</p>
    </section>
    ${losses.map((e) => `<p class="card loss small">${t('col.lost', esc(artTitle(ART_BY_ID[e.id])), esc(pname(d.grid, e.p)))} <span class="muted">${esc(fmtDate(e.at, { day: 'numeric', month: 'short' }))}</span></p>`).join('')}
    <h2 class="section-t">${t('col.current')}</h2>
    <div class="cur-list">${cur}</div>
    <h2 class="section-t">${t('col.mine')}</h2>
    ${owned.length ? `<div class="cards-grid">${owned.map((x) => cardHTML(ART_BY_ID[x.id], { at: x.at })).join('')}</div>` : `<p class="card pad muted">${t('col.empty')}</p>`}
    <p class="col-foot"><button class="link" data-k="go" data-v="credits">${t('col.credits')}</button></p>
  </div>`;
}

export function renderCredits(root) {
  const rows = ART.map(
    (a) => `<li class="cred">
      <span class="rar-dot rar-${a.rarity}" title="${rarLabel(a.rarity)}"></span>
      <div><strong>${esc(artTitle(a))}</strong>${artTitle(a) === a.title ? '' : ` <span class="muted">(${esc(a.title)})</span>`}<br>
      ${esc(a.artist)}, ${esc(a.date)} · ${esc(a.museum)}, ${esc(a.ref)}<br>
      <span class="muted small">${t('cred.license')} ${esc(a.license)} · <a href="${esc(a.src)}" target="_blank" rel="noopener">${t('cred.source')}</a></span></div>
    </li>`
  ).join('');
  root.innerHTML = `<div class="credits">
    <div class="sub-h"><button class="pill-btn" data-k="go" data-v="collection">${icon('left')}<span>${t('col.title')}</span></button></div>
    <h1>${t('cred.title')}</h1>
    <p class="muted">${t('cred.intro')}</p>
    <ol class="cred-list">${rows}</ol>
  </div>`;
}
// Les boutons data-k="go" sont gérés par le gestionnaire commun de #view (voir views/today.js).
