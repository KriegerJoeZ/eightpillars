// Modèle de données et calculs, repris de l'artefact d'origine.
// grid = { goal, pillars: [ { name, actions: [ { t, d } ] } ] }  (8 × 8, d = jours prévus, 0 = dimanche … 6 = samedi)
// days = { 'AAAA-MM-JJ': { planned: ['p0a3', …], done: [...], note } }
import { parseYmd, todayStr, shiftDay } from './util.js';

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS = [1, 2, 3, 4, 5];
// Position des 8 piliers / actions autour de la case centrale d'un bloc 3×3.
export const POS = [0, 1, 2, 3, 5, 6, 7, 8];

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
export const okId = (id) => typeof id === 'string' && /^p[0-7]a[0-7]$/.test(id);
export const okDate = (k) => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k);
export const idOf = (p, a) => `p${p}a${a}`;
export const pillarOf = (id) => +id[1];
export const actionOf = (id) => +id[3];

export function normGrid(g) {
  // date : échéance de l'objectif ; sign : signe visible de réussite ; why : ce que ça changera.
  const o = {
    goal: str(g && g.goal, 200),
    date: g && okDate(g.date) ? g.date : '',
    sign: str(g && g.sign, 200),
    why: str(g && g.why, 300),
    pillars: [],
  };
  for (let i = 0; i < 8; i++) {
    const p = (g && Array.isArray(g.pillars) && g.pillars[i]) || {};
    const actions = [];
    for (let j = 0; j < 8; j++) {
      const a = (Array.isArray(p.actions) && p.actions[j]) || {};
      const d = Array.isArray(a.d)
        ? [...new Set(a.d.filter((x) => Number.isInteger(x) && x >= 0 && x < 7))].sort()
        : ALL_DAYS.slice();
      actions.push({ t: str(a.t, 160), d });
    }
    o.pillars.push({ name: str(p.name, 80), actions });
  }
  return o;
}

export function normDay(r) {
  r = r || {};
  const planned = [...new Set((Array.isArray(r.planned) ? r.planned : []).filter(okId))];
  const done = [...new Set((Array.isArray(r.done) ? r.done : []).filter(okId))];
  return { planned, done, note: str(r.note, 4000) };
}

export function normDays(days) {
  const o = {};
  if (days && typeof days === 'object') for (const k in days) if (okDate(k)) o[k] = normDay(days[k]);
  return o;
}

export const emptyData = () => ({ grid: normGrid({}), days: {} });

export const countActions = (grid) =>
  grid.pillars.reduce((n, p) => n + p.actions.filter((a) => a.t.trim()).length, 0);

// Actions prévues un jour donné, d'après la grille actuelle.
export function plannedFor(grid, date) {
  const wd = parseYmd(date).getDay();
  const out = [];
  grid.pillars.forEach((p, i) =>
    p.actions.forEach((a, j) => {
      if (a.t.trim() && a.d.includes(wd)) out.push(idOf(i, j));
    })
  );
  return out;
}

// Vue d'une journée. Un jour enregistré garde ses actions prévues figées ;
// aujourd'hui, on y ajoute ce que la grille prévoit désormais.
export function dayView(data, date) {
  const rec = data.days[date];
  let planned;
  if (rec) planned = date === todayStr() ? [...new Set([...rec.planned, ...plannedFor(data.grid, date)])] : rec.planned;
  else planned = plannedFor(data.grid, date);
  const done = (rec ? rec.done : []).filter((id) => planned.includes(id));
  return { rec, planned, done };
}

// +1 par action prévue faite, −1 par action prévue manquée.
export const score = (v) => v.done.length - (v.planned.length - v.done.length);

// Série chronologique des journées comptées, avec cumul global et par pilier.
export function series(data) {
  let cum = 0;
  const pc = Array(8).fill(0);
  return Object.keys(data.days)
    .sort()
    .map((dt) => {
      const v = dayView(data, dt);
      const dn = new Set(v.done);
      const pp = Array(8).fill(0);
      const pd = Array(8).fill(0);
      v.planned.forEach((id) => {
        const p = pillarOf(id);
        pp[p]++;
        if (dn.has(id)) pd[p]++;
      });
      for (let i = 0; i < 8; i++) pc[i] += 2 * pd[i] - pp[i];
      const s = score(v);
      cum += s;
      return { dt, s, cum, pc: pc.slice(), pp, pd, n: v.planned.length, k: v.done.length };
    });
}

// Taux de réalisation (0…1) de chaque action, de chaque pilier et de toute la grille sur les
// `n` derniers jours comptés ; null quand il n'y a pas encore de données.
export function actionRates(data, today = todayStr(), n = 30) {
  const from = shiftDay(today, -(n - 1));
  const per = {};
  const pil = Array.from({ length: 8 }, () => [0, 0]);
  const all = [0, 0];
  for (const dt in data.days) {
    if (dt < from || dt > today) continue;
    const v = dayView(data, dt);
    const dn = new Set(v.done);
    for (const id of v.planned) {
      const k = dn.has(id) ? 1 : 0;
      const x = per[id] || (per[id] = [0, 0]);
      for (const c of [x, pil[pillarOf(id)], all]) {
        c[0] += k;
        c[1]++;
      }
    }
  }
  const r = (c) => (c && c[1] ? c[0] / c[1] : null);
  return { a: (id) => r(per[id]), p: (i) => r(pil[i]), all: r(all), days: n };
}

// Jours d'affilée comptés, jusqu'à aujourd'hui (ou hier si aujourd'hui n'est pas encore compté).
export function currentStreak(data) {
  let n = 0;
  let c = data.days[todayStr()] ? todayStr() : shiftDay(todayStr(), -1);
  // Au plus autant de tours que de journées enregistrées (sortie garantie, même avec une date illisible).
  const max = Object.keys(data.days).length;
  while (n < max && data.days[c]) {
    n++;
    const prev = shiftDay(c, -1);
    if (!(prev < c)) break;
    c = prev;
  }
  return n;
}

export function bestStreak(data) {
  const keys = Object.keys(data.days).sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const k of keys) {
    run = prev && shiftDay(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

// Import : accepte le format Eight Pillars et celui de l'ancien artefact
// { grid:{goal,pillars:[{name,actions:[{t,d}]}]}, days:{…} }.
export function parseImport(obj) {
  if (!obj || typeof obj !== 'object') throw new Error('format');
  const grid = obj.grid && typeof obj.grid === 'object' ? obj.grid : Array.isArray(obj.pillars) ? obj : null;
  if (!grid || !Array.isArray(grid.pillars)) throw new Error('format');
  // cards et clicks n'existent qu'à partir de la version 2 ; store.js les remet d'aplomb.
  return { grid: normGrid(grid), days: normDays(obj.days), cards: obj.cards || null, clicks: normClicks(obj.clicks) };
}

// Clics de validation, pour la future carte de chaleur :
// { at: 'AAAA-MM-JJTHH:MM:SS' (heure locale du clic), d: journée cochée, id: case, x, y: position 0…1 dans la case }.
export const MAX_CLICKS = 50000;
const frac = (v) => (typeof v === 'number' && v >= 0 && v <= 1 ? Math.round(v * 1000) / 1000 : null);
export function normClicks(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((c) => c && okId(c.id) && okDate(c.d) && typeof c.at === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(c.at))
    .slice(-MAX_CLICKS)
    .map((c) => ({ at: c.at, d: c.d, id: c.id, x: frac(c.x), y: frac(c.y) }));
}

export function exportPayload(data) {
  return {
    app: 'eight-pillars',
    version: 2,
    exported: new Date().toISOString(),
    grid: data.grid,
    days: data.days,
    cards: data.cards,
    clicks: data.clicks,
  };
}

// --- Ajout / suppression dans la grille ---
// Les cases ont des places fixes : un pilier ou une action garde toujours son identifiant pNaM
// (on ne réordonne jamais). Ajouter prend la première place libre ; supprimer vide la place et
// efface son historique (journées, clics), pour qu'une action ajoutée plus tard au même endroit
// n'hérite d'aucune coche.
const filled = (a) => !!a.t.trim();
export const pillarUsed = (p) => !!p.name.trim() || p.actions.some(filled);
export const firstFreePillar = (grid) => grid.pillars.findIndex((p) => !pillarUsed(p));
export const firstFreeAction = (grid, p) => grid.pillars[p].actions.findIndex((a) => !filled(a));

// Retire de toutes les journées et des clics les identifiants qui vérifient match(id).
export function purgeIds(data, match) {
  for (const k of Object.keys(data.days)) {
    const r = data.days[k];
    r.planned = r.planned.filter((id) => !match(id));
    r.done = r.done.filter((id) => !match(id));
  }
  if (Array.isArray(data.clicks)) data.clicks = data.clicks.filter((c) => !match(c.id));
}

// Le pilier a-t-il un passé : une coche, ou un tableau entamé ?
export function pillarHasHistory(data, p) {
  const pre = `p${p}a`;
  const q = data.cards && data.cards.pillars[p];
  return Object.values(data.days).some((r) => r.done.some((id) => id.startsWith(pre))) || !!(q && q.won.some(Boolean));
}

export function removeAction(data, p, a) {
  const x = data.grid.pillars[p].actions[a];
  x.t = '';
  x.d = ALL_DAYS.slice();
  const id = idOf(p, a);
  purgeIds(data, (y) => y === id);
}

// freshCards : remet à neuf l'état de cartes du pilier (le tableau en cours est perdu,
// les cartes déjà gagnées restent dans la collection).
export function removePillar(data, p, freshCards) {
  const P = data.grid.pillars[p];
  P.name = '';
  P.actions.forEach((x) => {
    x.t = '';
    x.d = ALL_DAYS.slice();
  });
  const pre = `p${p}a`;
  purgeIds(data, (y) => y.startsWith(pre));
  if (data.cards && freshCards) data.cards.pillars[p] = freshCards();
}
