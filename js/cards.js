// Cartes à collectionner : chaque pilier dévoile un tableau découpé en 3 × 3.
// Les 8 cases d'action portent chacune un morceau, la case du pilier porte le 9e.
//
// Règles (validées le 2026-12-04) :
// - Semaine du lundi au dimanche. Un morceau a autant d'étapes de flou que son action a
//   de jours prévus dans la semaine ; chaque validation le rend plus net.
// - Toutes les occurrences de la semaine faites : le morceau est gagné pour de bon.
//   Sinon il redevient flou la semaine suivante. Une action sans jour ne fait rien gagner.
// - 8 morceaux gagnés : le 9e se révèle, la carte entre dans la collection,
//   un nouveau tableau est tiré pour ce pilier.
// - Tirage : commune 60 %, rare 25 %, épique 12 %, légendaire 3 %, jamais une carte déjà
//   possédée. Bonus : une image complétée sans semaine ratée améliore le tirage suivant
//   du pilier (voir BONUS), jusqu'à deux niveaux.
// - Deux semaines d'affilée avec un score négatif : le pilier perd sa dernière carte,
//   qui retourne dans le tirage.
import { ART, ART_BY_ID } from './catalog.js';
import { dayView, plannedFor, idOf, pillarOf, POS } from './model.js';
import { parseYmd, shiftDay, todayStr, ymd } from './util.js';

export const RARITIES = ['common', 'rare', 'epic', 'legendary'];
// Chances de tirage (en %) selon le niveau de bonus du pilier : 0, 1 ou 2 images parfaites d'affilée.
export const BONUS = [
  [60, 25, 12, 3],
  [45, 32, 17, 6],
  [30, 38, 23, 9],
];
const MAX_LOG = 60;

export const mondayOf = (date) => {
  const d = parseYmd(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return ymd(d);
};

export const freshPillar = () => ({ img: null, won: Array(8).fill(null), missed: false, bonus: 0, neg: 0, started: null });

export function initCards(start = todayStr()) {
  return { v: 1, from: start, settled: mondayOf(start), pillars: Array.from({ length: 8 }, freshPillar), owned: [], log: [] };
}

const okD = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);

// Remet d'aplomb un état venu du stockage ou d'un import.
export function normCards(c) {
  if (!c || typeof c !== 'object' || !okD(c.from) || !okD(c.settled)) return null;
  const o = initCards(c.from);
  o.settled = mondayOf(c.settled);
  const taken = new Set();
  o.owned = (Array.isArray(c.owned) ? c.owned : [])
    .filter((x) => x && ART_BY_ID[x.id] && !taken.has(x.id) && Number.isInteger(x.p) && x.p >= 0 && x.p < 8 && taken.add(x.id))
    .map((x) => ({ id: x.id, p: x.p, at: okD(x.at) ? x.at : o.from, perfect: !!x.perfect }));
  (Array.isArray(c.pillars) ? c.pillars : []).slice(0, 8).forEach((p, i) => {
    if (!p) return;
    const q = o.pillars[i];
    if (ART_BY_ID[p.img] && !taken.has(p.img)) {
      q.img = p.img;
      taken.add(p.img);
    }
    if (Array.isArray(p.won)) q.won = Array.from({ length: 8 }, (_, a) => (okD(p.won[a]) ? p.won[a] : null));
    if (!q.img) q.won = Array(8).fill(null);
    q.missed = !!p.missed;
    q.bonus = Math.min(2, Math.max(0, p.bonus | 0));
    q.neg = Math.min(1, Math.max(0, p.neg | 0));
    q.started = okD(p.started) ? p.started : null;
  });
  o.log = (Array.isArray(c.log) ? c.log : [])
    .filter((e) => e && ['card', 'lost'].includes(e.k) && ART_BY_ID[e.id] && okD(e.at))
    .slice(-MAX_LOG)
    .map((e) => ({ k: e.k, id: e.id, p: e.p | 0, at: e.at }));
  return o;
}

// Actions prévues une date donnée : figées pour une journée enregistrée, d'après la grille sinon.
function plannedOn(data, date, today) {
  if (date > today) return plannedFor(data.grid, date);
  return dayView(data, date).planned;
}

// Avancement d'une action sur la semaine qui commence le lundi m : n prévues, k faites.
// Seules comptent les journées depuis le début des cartes et depuis le tirage de l'image en cours.
export function weekProgress(data, id, m, today = todayStr()) {
  let n = 0;
  let k = 0;
  const c = data.cards;
  const q = c && c.pillars[pillarOf(id)];
  const from = [c ? c.from : m, (q && q.started) || ''].sort().pop();
  for (let i = 0; i < 7; i++) {
    const date = shiftDay(m, i);
    if (date < from) continue;
    if (!plannedOn(data, date, today).includes(id)) continue;
    n++;
    if (date <= today) {
      const rec = data.days[date];
      if (rec && rec.done.includes(id)) k++;
    }
  }
  return { n, k };
}

// Score d'un pilier sur une semaine (journées comptées seulement, comme la courbe).
function pillarWeekScore(data, p, m) {
  let s = 0;
  for (let i = 0; i < 7; i++) {
    const date = shiftDay(m, i);
    if (date < data.cards.from || !data.days[date]) continue;
    const v = dayView(data, date);
    const dn = new Set(v.done);
    v.planned.forEach((id) => {
      if (pillarOf(id) === p) s += dn.has(id) ? 1 : -1;
    });
  }
  return s;
}

const tracked = (grid, p) => grid.pillars[p].actions.some((a) => a.t.trim() && a.d.length);

function pool(c, p) {
  const taken = new Set(c.owned.map((x) => x.id));
  c.pillars.forEach((q, i) => {
    if (q.img && i !== p) taken.add(q.img);
  });
  return ART.filter((a) => !taken.has(a.id));
}

// Tirage d'une nouvelle image pour le pilier p. Renvoie l'identifiant ou null si tout est collectionné.
export function draw(c, p, rng = Math.random) {
  const left = pool(c, p);
  if (!left.length) return null;
  const w = BONUS[c.pillars[p] && c.pillars[p].bonus] || BONUS[0];
  // Poids de chaque rareté encore disponible ; aucune boucle ouverte : on parcourt au plus
  // les 4 raretés, et on retombe sur un tirage uniforme si les poids sont inutilisables.
  const avail = RARITIES.map((r, i) => (left.some((a) => a.rarity === r) ? Math.max(0, +w[i] || 0) : 0));
  const tot = avail.reduce((a, b) => a + b, 0);
  const pick = (list) => list[Math.min(list.length - 1, Math.max(0, Math.floor((+rng() || 0) * list.length)))].id;
  if (!(tot > 0)) return pick(left);
  let x = (+rng() || 0) * tot;
  let ri = -1;
  for (let i = 0; i < avail.length; i++) {
    if (!avail[i]) continue;
    ri = i; // dernière rareté disponible, au cas où x atteindrait le total
    if (x < avail[i]) break;
    x -= avail[i];
  }
  const cand = left.filter((a) => a.rarity === RARITIES[ri]);
  return pick(cand.length ? cand : left);
}

function startImage(c, p, date, rng) {
  const q = c.pillars[p];
  q.img = draw(c, p, rng);
  q.won = Array(8).fill(null);
  q.missed = false;
  q.started = date;
  return q.img;
}

function pushLog(c, e) {
  c.log.push(e);
  if (c.log.length > MAX_LOG) c.log.splice(0, c.log.length - MAX_LOG);
}

function complete(c, p, date, rng, events) {
  const q = c.pillars[p];
  const perfect = !q.missed;
  c.owned.push({ id: q.img, p, at: date, perfect });
  pushLog(c, { k: 'card', id: q.img, p, at: date });
  events.push({ k: 'card', id: q.img, p, perfect });
  q.bonus = perfect ? Math.min(2, q.bonus + 1) : 0;
  // La nouvelle image ne compte qu'à partir du lendemain : la journée qui l'a complétée est déjà jouée.
  const nx = startImage(c, p, shiftDay(date, 1), rng);
  if (nx) events.push({ k: 'draw', id: nx, p });
}

// Fait avancer l'état des cartes jusqu'à aujourd'hui. Modifie data.cards, renvoie les événements.
export function sync(data, today = todayStr(), rng = Math.random) {
  if (!data.cards) data.cards = initCards(today);
  const c = data.cards;
  const events = [];
  const cur = mondayOf(today);
  let guard = 0;
  // 1. Semaines terminées.
  while (c.settled < cur && guard++ < 1200) {
    const m = c.settled;
    const end = shiftDay(m, 6);
    for (let p = 0; p < 8; p++) {
      const q = c.pillars[p];
      if (q.img) {
        for (let a = 0; a < 8; a++) {
          if (q.won[a]) continue;
          const { n, k } = weekProgress(data, idOf(p, a), m, today);
          if (!n) continue;
          if (k >= n) {
            q.won[a] = m;
            events.push({ k: 'piece', p, a });
          } else q.missed = true;
        }
        if (q.won.every(Boolean)) complete(c, p, end, rng, events);
      }
      if (pillarWeekScore(data, p, m) < 0) {
        q.neg++;
        if (q.neg >= 2) {
          q.neg = 0;
          const mine = c.owned.filter((x) => x.p === p);
          if (mine.length) {
            const last = mine[mine.length - 1];
            c.owned.splice(c.owned.indexOf(last), 1);
            pushLog(c, { k: 'lost', id: last.id, p, at: end });
            events.push({ k: 'lost', id: last.id, p });
          }
        }
      } else q.neg = 0;
    }
    const nx = shiftDay(m, 7);
    if (!(nx > m)) break; // date illisible : on ne tourne jamais en rond
    c.settled = nx;
  }
  // Trop de semaines d'un coup (date de départ très ancienne) : on saute au lundi courant.
  if (okD(cur) && c.settled < cur) c.settled = cur;
  // 2. Semaine en cours : un morceau se gagne dès la dernière occurrence faite
  //    (et se reperd si on décoche dans la même semaine).
  for (let p = 0; p < 8; p++) {
    const q = c.pillars[p];
    if (!q.img) continue;
    for (let a = 0; a < 8; a++) {
      if (q.won[a] && q.won[a] !== cur) continue;
      const { n, k } = weekProgress(data, idOf(p, a), cur, today);
      const ok = n > 0 && k >= n;
      if (ok && !q.won[a]) {
        q.won[a] = cur;
        events.push({ k: 'piece', p, a });
      } else if (!ok && q.won[a] === cur) q.won[a] = null;
    }
    if (q.won.every(Boolean)) complete(c, p, today, rng, events);
  }
  // 3. Un pilier suivi sans image en reçoit une.
  for (let p = 0; p < 8; p++) {
    const q = c.pillars[p];
    if (!q.img && tracked(data.grid, p)) {
      const id = startImage(c, p, today, rng);
      if (id) events.push({ k: 'draw', id, p });
    }
  }
  return events;
}

// État visuel d'un morceau (action a du pilier p) pour la semaine en cours.
// level : 0 (rien) → 1 (net). blur : 0 → 1 (fort). won : gagné pour de bon.
export function pieceState(data, p, a, today = todayStr()) {
  const q = data.cards && data.cards.pillars[p];
  if (!q || !q.img) return null;
  if (q.won[a]) return { won: true, level: 1, blur: 0, n: 0, k: 0 };
  const { n, k } = weekProgress(data, idOf(p, a), mondayOf(today), today);
  if (!n) return { won: false, level: 0, blur: 1, n, k, idle: true };
  return { won: false, level: k / n, blur: 1 - (k / n) * 0.85, n, k };
}

// Morceau i (0…8, ordre de lecture) d'une image, cadrée en carré au centre :
// taille et position de fond en pourcentages, pour une boîte de n'importe quelle taille.
// Miniature d'un tableau (240 px, art/thumbs/) : assez pour un aperçu de morceau de 26 px.
export const thumbOf = (art) => art.file.replace('art/', 'art/thumbs/');
export function pieceBg(art, i, small = false) {
  const r = art.w / art.h;
  const sx = 3 * Math.max(r, 1);
  const sy = 3 * Math.max(1 / r, 1);
  const x0 = (sx - 3) / 2 + (i % 3);
  const y0 = (sy - 3) / 2 + Math.floor(i / 3);
  const px = sx > 1 ? (x0 / (sx - 1)) * 100 : 0;
  const py = sy > 1 ? (y0 / (sy - 1)) * 100 : 0;
  return `background-image:url(${small ? thumbOf(art) : art.file});background-size:${(sx * 100).toFixed(2)}% ${(sy * 100).toFixed(2)}%;background-position:${px.toFixed(2)}% ${py.toFixed(2)}%`;
}

// Garde-fou de lisibilité pour le texte texturé : luminosité à appliquer selon le thème.
// On part des zones sombres du morceau (15e centile) en thème sombre, des zones claires
// (85e centile) en thème clair : quitte à brûler un peu l'image, le texte reste lisible.
export function texGuard(art, i) {
  const lo = Math.max(0.002, art.lo ? art.lo[i] : art.lum[i]);
  const hi = Math.max(0.002, art.hi ? art.hi[i] : art.lum[i]);
  const dark = lo < 0.22 ? Math.min(5, Math.pow(0.22 / lo, 1 / 2.2)) : 1;
  const light = hi > 0.1 ? Math.max(0.12, Math.pow(0.1 / hi, 1 / 2.2)) : 1;
  return `--bd:${dark.toFixed(2)};--bl:${light.toFixed(2)}`;
}

// Case 3 × 3 d'une action (pour le découpage) et case centrale du pilier.
export const cellOf = (a) => POS[a];
export const CENTER = 4;

export const ownedBy = (data, p) => (data.cards ? data.cards.owned.filter((x) => x.p === p) : []);
export const artOf = (id) => ART_BY_ID[id] || null;
