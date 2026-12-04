// Onglet « Progrès » : cartes bento (score total, aujourd'hui, réalisation, série),
// courbe cumulée avec choix de période, une carte par pilier.
import * as store from '../store.js';
import { series, currentStreak, bestStreak } from '../model.js';
import { t } from '../i18n.js';
import { esc, sg, todayStr, shiftDay } from '../util.js';
import { drawCurve, sparkPath } from '../chart.js';
import { icon } from '../icons.js';
import { ART, ART_BY_ID } from '../catalog.js';
import { mini3 } from '../art.js';

const ui = { range: 30 };
let ro = null;

export function renderProgress(root) {
  if (ro) {
    ro.disconnect();
    ro = null;
  }
  const d = store.data();
  const g = d.grid;
  const all = series(d);
  if (!all.length) {
    root.innerHTML = `<section class="empty-state card"><div class="empty-mark">${icon('progress')}</div><h2>${t('pr.emptyTitle')}</h2><p class="muted">${t('pr.emptyText')}</p><button class="btn primary" data-k="go" data-v="today">${t('pr.emptyBtn')}</button><button class="link col-link" data-k="go" data-v="collection">${t('pr.colOpen')}</button></section>`;
    return;
  }
  const from = ui.range ? shiftDay(todayStr(), -(ui.range - 1)) : '0000-00-00';
  const rows = all.filter((r) => r.dt >= from);
  const last = all[all.length - 1];
  const tr = all.find((r) => r.dt === todayStr());
  const peak = Math.max(...all.map((r) => r.cum));
  const isRecord = last.cum > 0 && last.cum === peak && all.length > 1;
  const n = rows.reduce((a, r) => a + r.n, 0);
  const k = rows.reduce((a, r) => a + r.k, 0);
  const rate = n ? Math.round((k / n) * 100) : null;
  const streak = currentStreak(d);
  const best = bestStreak(d);

  const chips = [
    [7, 'pr.r7'],
    [30, 'pr.r30'],
    [90, 'pr.r90'],
    [0, 'pr.rAll'],
  ]
    .map(([v, l]) => `<button class="chip${ui.range === v ? ' on' : ''}" data-k="range" data-r="${v}" aria-pressed="${ui.range === v}">${t(l)}</button>`)
    .join('');

  const pillars = g.pillars
    .map((p, i) => {
      const pp = rows.reduce((a, r) => a + r.pp[i], 0);
      if (!pp && !p.actions.some((a) => a.t.trim())) return ''; // pilier encore vide
      const pd = rows.reduce((a, r) => a + r.pd[i], 0);
      const pct = pp ? Math.round((pd / pp) * 100) : null;
      const spark = sparkPath(rows.map((r) => r.pc[i]), 120, 32);
      return `<article class="card pcard">
        <h3>${esc(p.name.trim() || t('grid.pillar', i + 1))}</h3>
        <div class="pc-row"><span class="pc-pct num">${pct === null ? '—' : pct + '<small>%</small>'}</span>
          <svg class="spark" viewBox="0 0 120 32" preserveAspectRatio="none" aria-hidden="true"><path d="${spark}"/></svg></div>
        <div class="meter"><i style="width:${pct || 0}%"></i></div>
        <span class="muted num pc-pts">${t('pr.pts', sg(2 * pd - pp))}</span>
      </article>`;
    })
    .join('');

  root.innerHTML = `<div class="progress">
    <div class="bento">
      <article class="card stat total">
        <span class="eyebrow">${t('pr.total')}${isRecord ? ` <span class="badge">${t('pr.record')}</span>` : ''}</span>
        <span class="big num">${sg(last.cum)}</span>
        <span class="muted">${t('pr.days', all.length)}</span>
      </article>
      <article class="card stat"><span class="eyebrow">${t('pr.today')}</span><span class="mid num">${tr ? sg(tr.s) : '—'}</span></article>
      <article class="card stat"><span class="eyebrow">${t('pr.rate')}</span><span class="mid num">${rate === null ? '—' : rate + '<small>%</small>'}</span><span class="muted small">${t('pr.rateSub')}</span></article>
      <article class="card stat streak${streak ? ' live' : ''}"><span class="eyebrow">${t('pr.streak')}</span>
        <span class="mid num">${streak ? `<span class="flame">${icon('flame')}</span>` : ''}${streak}</span><span class="muted small">${t('pr.best', best)}</span></article>
      ${colCard(d)}
      <article class="card curve">
        <header class="curve-h"><span class="eyebrow">${t('pr.curve')}</span><div class="chips" role="group" aria-label="${t('pr.period')}">${chips}</div></header>
        <div class="fig"><svg id="curve" role="img" aria-label="${t('pr.chart')}"></svg></div>
      </article>
    </div>
    <h2 class="section-t">${t('pr.pillars')}</h2>
    <div class="pillars">${pillars}</div>
  </div>`;

  const svg = root.querySelector('#curve');
  const rec = isRecord && rows.length && rows[rows.length - 1].dt === last.dt;
  const paint = () => drawCurve(svg, rows.length ? rows : [last], { record: rec });
  ro = new ResizeObserver(paint);
  ro.observe(svg);
}

// Carte « Collection » : nombre de tableaux gagnés, dernière carte, tableau en cours le plus avancé.
function colCard(d) {
  const c = d.cards;
  const last = c.owned.length ? ART_BY_ID[c.owned[c.owned.length - 1].id] : null;
  let best = -1;
  let bp = -1;
  c.pillars.forEach((q, p) => {
    const k = q.img ? q.won.filter(Boolean).length : -1;
    if (k > best) {
      best = k;
      bp = p;
    }
  });
  const thumb = last
    ? `<img class="col-last" src="${last.file}" alt="" loading="lazy" decoding="async">`
    : bp >= 0 ? mini3(d, bp, 'm3 col-m3') : '';
  return `<button class="card stat col-card" data-k="go" data-v="collection">
    <span class="eyebrow">${t('pr.collection')}</span>
    <span class="col-row">${thumb}<span><span class="mid num">${c.owned.length}<small> / ${ART.length}</small></span><span class="muted small">${t('pr.colSub', c.owned.length, ART.length)}</span></span></span>
    <span class="link">${t('pr.colOpen')}${icon('right')}</span>
  </button>`;
}

export function bindProgress(root, { rerender }) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b || !root.contains(b)) return;
    if (b.dataset.k === 'range') {
      ui.range = +b.dataset.r;
      rerender();
    }
  });
}
