// Petits outils partagés : échappement HTML, dates locales AAAA-MM-JJ, formatage des scores.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const pad2 = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const parseYmd = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
// Horloge de test : ?clock=AAAA-MM-JJ fige la date du jour (pour simuler des semaines).
// Dans ce mode, les données vont dans un espace de stockage séparé (voir store.js).
export const CLOCK = (() => {
  try {
    const c = new URLSearchParams(location.search).get('clock');
    return /^\d{4}-\d\d-\d\d$/.test(c || '') ? c : null;
  } catch (e) {
    return null;
  }
})();
export const todayStr = () => CLOCK || ymd(new Date());
export const shiftDay = (s, n) => {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

// Signe typographique : +3, −2 (vrai signe moins), 0.
export const sg = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0');

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const debounce = (fn, ms) => {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Petit générateur pseudo-aléatoire déterministe (pour les données de démonstration).
export function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Texte avec *mots mis en avant* (même écriture que la présentation de Paul) : échappé, puis <em>.
export const rich = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
