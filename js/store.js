// État de l'appli et persistance locale (localStorage). Aucune donnée ne quitte l'appareil.
import { normGrid, normDays, normClicks, emptyData, dayView, MAX_CLICKS, firstFreePillar, firstFreeAction, removeAction, removePillar } from './model.js';
import { normCards, initCards, sync, freshPillar } from './cards.js';
import { todayStr, CLOCK, prng, pad2 } from './util.js';

// Avec l'horloge de test (?clock=…), on travaille dans un espace séparé : les vraies données ne bougent pas.
const NS = CLOCK ? 'eight-pillars-test' : 'eight-pillars';
const DATA_KEY = NS + ':data:v1';
const PREFS_KEY = NS + ':prefs:v1';

const listeners = new Set();
let mine = withCards(emptyData());
let demo = null; // données de Paul quand on explore sa grille (jamais enregistrées)
let demoRng = prng(7);
let pending = []; // événements de cartes à montrer (gain, perte…)

export const prefs = { theme: 'dark', lang: null, tourDone: false };

function withCards(d, cards = null, clicks = []) {
  d.cards = normCards(cards) || initCards(todayStr());
  d.clicks = normClicks(clicks);
  return d;
}

export function load() {
  try {
    const j = JSON.parse(localStorage.getItem(DATA_KEY) || 'null');
    if (j) mine = withCards({ grid: normGrid(j.grid), days: normDays(j.days) }, j.cards, j.clicks);
  } catch (e) {
    /* données illisibles : on repart d'une grille vide */
  }
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'));
  } catch (e) {}
  runSync();
  persist();
}

function persist() {
  if (demo) return;
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(mine));
  } catch (e) {
    console.warn('Eight Pillars: storage failed', e);
  }
}

export function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch (e) {}
}

export const data = () => demo || mine;
export const isDemo = () => !!demo;
export const hasOwnData = () => mine.grid.pillars.some((p) => p.actions.some((a) => a.t.trim())) || !!mine.grid.goal.trim();

export const subscribe = (f) => listeners.add(f);
function emit(kind) {
  listeners.forEach((f) => f(kind));
  if (pending.length) {
    const ev = pending;
    pending = [];
    listeners.forEach((f) => f('cards', ev));
  }
}

// Fait avancer les cartes (semaines écoulées, morceaux gagnés, tirages).
function runSync() {
  const ev = sync(data(), todayStr(), demo ? demoRng : Math.random);
  if (ev.length) pending.push(...ev);
  return ev;
}
// Appelé au retour sur l'appli (un nouveau jour ou une nouvelle semaine a pu commencer).
export function tick() {
  if (runSync().length) {
    persist();
    emit('data');
  }
}
// Événements accumulés au démarrage, à montrer une fois l'interface prête.
export function takeEvents() {
  const ev = pending;
  pending = [];
  return ev;
}

export function enterDemo(d) {
  demo = d;
  demoRng = prng(7);
  runSync();
  pending = [];
  emit('data');
}
export function leaveDemo() {
  demo = null;
  emit('data');
}

function changed(kind = 'data') {
  runSync();
  persist();
  emit(kind);
}

// --- grille ---
export function setGoal(v) {
  data().grid.goal = v;
  changed();
}
// Champs de l'objectif posés par la création guidée : date, sign, why.
export function setGoalMeta(k, v) {
  if (!['date', 'sign', 'why'].includes(k)) return;
  data().grid[k] = v;
  changed();
}
export function setPillar(p, v) {
  data().grid.pillars[p].name = v;
  changed();
}
export function setAction(p, a, t, d) {
  const x = data().grid.pillars[p].actions[a];
  x.t = t;
  x.d = d.slice().sort();
  changed();
}

// Ajout à la première place libre ; renvoie la place prise (-1 si tout est plein).
export function addPillar(name) {
  const g = data().grid;
  const p = firstFreePillar(g);
  if (p < 0 || !name.trim()) return -1;
  g.pillars[p].name = name.slice(0, 80);
  changed();
  return p;
}
export function addAction(p, t, d) {
  const a = firstFreeAction(data().grid, p);
  if (a < 0 || !t.trim()) return -1;
  setAction(p, a, t.slice(0, 160), d);
  return a;
}
export function deleteAction(p, a) {
  removeAction(data(), p, a);
  changed();
}
export function deletePillar(p) {
  removePillar(data(), p, freshPillar);
  changed();
}

// --- journées ---
function saveDay(date, rec, kind = 'data') {
  data().days[date] = rec;
  changed(kind);
}
// at : position du doigt dans la case (fractions 0…1), enregistrée à chaque validation.
export function toggleDone(date, id, at = null) {
  const v = dayView(data(), date);
  const dn = new Set(v.done);
  const on = !dn.has(id);
  on ? dn.add(id) : dn.delete(id);
  if (on) recordClick(date, id, at);
  saveDay(date, { planned: v.planned, done: [...dn], note: v.rec ? v.rec.note : '' }, v.rec ? 'toggle' : 'data');
}
function recordClick(date, id, at) {
  const n = new Date();
  const stamp = `${todayStr()}T${pad2(n.getHours())}:${pad2(n.getMinutes())}:${pad2(n.getSeconds())}`;
  const f = (v) => (typeof v === 'number' && isFinite(v) ? Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000 : null);
  const c = data().clicks;
  c.push({ at: stamp, d: date, id, x: f(at && at.x), y: f(at && at.y) });
  if (c.length > MAX_CLICKS) c.splice(0, c.length - MAX_CLICKS);
}
export function validateDay(date) {
  const v = dayView(data(), date);
  saveDay(date, { planned: v.planned, done: v.done, note: v.rec ? v.rec.note : '' });
}
// Le journal s'enregistre sans redessiner la page (pour ne pas perdre le curseur).
export function setNote(date, note) {
  const v = dayView(data(), date);
  if (!v.rec && !note.trim()) return false;
  if (v.rec && v.rec.note === note) return false;
  saveDay(date, { planned: v.planned, done: v.done, note: note.slice(0, 4000) }, 'note');
  return true;
}
export function forgetDay(date) {
  delete data().days[date];
  changed();
}

// --- import / remise à zéro ---
// Un ancien fichier (sans cartes) démarre les cartes à la date de l'import.
export function replaceAll(d) {
  demo = null;
  mine = withCards({ grid: normGrid(d.grid), days: normDays(d.days) }, d.cards, d.clicks);
  changed();
}
export function resetAll() {
  demo = null;
  mine = withCards(emptyData());
  changed();
}
