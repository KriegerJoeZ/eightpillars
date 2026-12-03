// État de l'appli et persistance locale (localStorage). Aucune donnée ne quitte l'appareil.
import { normGrid, normDays, emptyData, dayView } from './model.js';

const DATA_KEY = 'eight-pillars:data:v1';
const PREFS_KEY = 'eight-pillars:prefs:v1';

const listeners = new Set();
let mine = emptyData();
let demo = null; // données de Paul quand on explore sa grille (jamais enregistrées)

export const prefs = { theme: 'dark', lang: null, tourDone: false };

export function load() {
  try {
    const j = JSON.parse(localStorage.getItem(DATA_KEY) || 'null');
    if (j) mine = { grid: normGrid(j.grid), days: normDays(j.days) };
  } catch (e) {
    /* données illisibles : on repart d'une grille vide */
  }
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'));
  } catch (e) {}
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
}

export function enterDemo(d) {
  demo = d;
  emit('data');
}
export function leaveDemo() {
  demo = null;
  emit('data');
}

// --- grille ---
export function setGoal(v) {
  data().grid.goal = v;
  persist();
  emit('data');
}
export function setPillar(p, v) {
  data().grid.pillars[p].name = v;
  persist();
  emit('data');
}
export function setAction(p, a, t, d) {
  const x = data().grid.pillars[p].actions[a];
  x.t = t;
  x.d = d.slice().sort();
  persist();
  emit('data');
}

// --- journées ---
function saveDay(date, rec, kind = 'data') {
  data().days[date] = rec;
  persist();
  emit(kind);
}
export function toggleDone(date, id) {
  const v = dayView(data(), date);
  const dn = new Set(v.done);
  dn.has(id) ? dn.delete(id) : dn.add(id);
  saveDay(date, { planned: v.planned, done: [...dn], note: v.rec ? v.rec.note : '' }, v.rec ? 'toggle' : 'data');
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
  persist();
  emit('data');
}

// --- import / remise à zéro ---
export function replaceAll(d) {
  demo = null;
  mine = { grid: normGrid(d.grid), days: normDays(d.days) };
  persist();
  emit('data');
}
export function resetAll() {
  demo = null;
  mine = emptyData();
  persist();
  emit('data');
}
