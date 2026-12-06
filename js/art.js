// Affichage des tableaux : morceaux flous ou nets, texte texturé, cartes, carte gagnée.
import { ART_TEXT } from './art-text.js';
import { pieceBg, texGuard, pieceState, artOf, cellOf, CENTER, thumbOf } from './cards.js';
import { t, getLang, fmtDate } from './i18n.js';
import { esc } from './util.js';
import { logo } from './icons.js';

export const ART_CACHE = 'eight-pillars-art-1'; // même nom que dans sw.js

export const rarLabel = (r) => t('rar.' + r);
const tx = (art, k) => {
  const e = ART_TEXT[art.id];
  return (e && (e[k][getLang()] || e[k].en)) || art.title;
};
export const artTitle = (art) => tx(art, 't');

// Titre d'une œuvre : la rareté se lit sur la police (dégradé métallique), sans étiquette.
// Commune sobre, rare argent, épique violet métallique, légendaire or avec étoiles et reflet.
const STARS = '<span class="mt-st" aria-hidden="true"><i></i><i></i><i></i></span>';
export function titleHTML(art, tag = 'strong', cls = '') {
  return `<${tag} class="mt-h rar-${art.rarity}${cls ? ' ' + cls : ''}"><span class="mt">${esc(artTitle(art))}</span>${art.rarity === 'legendary' ? STARS : ''}</${tag}>`;
}
export const artInscr = (art) => tx(art, 'i');

// Date d'une œuvre dans la langue choisie : « ca. 1830–32 » → « vers 1830–1832 » ;
// les plages abrégées sont complétées (1902–6 → 1902–1906).
const fullRange = (s) => s.replace(/\b(\d{4})–(\d{1,2})\b/g, (_, a, b) => `${a}–${a.slice(0, 4 - b.length)}${b}`);
export function artDate(art) {
  const w = t('art.date');
  let d = art.date.trim();
  const rw = d.match(/^(\d{4}); reworked by (\d{4})$/);
  if (rw) return `${rw[1]}, ${w.rework(rw[2])}`;
  d = fullRange(d);
  return d.replace(/^(ca\.|c\.)\s*/, `${w.ca}\u00a0`);
}

// Variables CSS d'un morceau selon son état : --b flou (0…1), --s saturation, --l luminosité.
export function pieceVars(st) {
  if (!st) return '';
  if (st.won) return '--b:0;--s:1;--l:1';
  if (st.idle) return '--b:1;--s:0;--l:.5';
  return `--b:${st.blur.toFixed(3)};--s:${(0.2 + 0.6 * st.level).toFixed(2)};--l:${(0.75 + 0.25 * st.level).toFixed(2)}`;
}

// Morceau d'une action (p, a) : fond découpé + état de la semaine. Renvoie '' si pas d'image.
export function piece(data, p, a, cls = 'pz', small = false) {
  const q = data.cards && data.cards.pillars[p];
  const art = q && artOf(q.img);
  if (!art) return '';
  const st = pieceState(data, p, a);
  return `<span class="${cls}${st.won ? ' won' : ''}" style="${pieceBg(art, cellOf(a), small)};${pieceVars(st)}" aria-hidden="true"></span>`;
}

// Style du nom d'une action texturé par son morceau (background-clip:text) + garde-fou de lisibilité.
export function texStyle(data, p, a) {
  const q = data.cards && data.cards.pillars[p];
  const art = q && artOf(q.img);
  if (!art) return '';
  const st = pieceState(data, p, a);
  const sat = st.won ? 1.1 : st.idle ? 0 : 0.15 + 0.75 * st.level;
  return `${pieceBg(art, cellOf(a))};${texGuard(art, cellOf(a))};--ts:${sat.toFixed(2)}`;
}

// Petite grille 3 × 3 du tableau en cours d'un pilier (le centre reste caché jusqu'à la fin).
export function mini3(data, p, cls = 'm3') {
  const q = data.cards.pillars[p];
  const art = artOf(q.img);
  if (!art) return `<span class="${cls} none" aria-hidden="true"></span>`;
  const cells = Array.from({ length: 9 }, (_, c) => {
    if (c === CENTER) return `<i class="m3c">?</i>`;
    const a = [0, 1, 2, 3, null, 4, 5, 6, 7][c];
    return `<i>${piece(data, p, a, 'pz')}</i>`;
  }).join('');
  return `<span class="${cls} rar-${art.rarity}" aria-hidden="true">${cells}</span>`;
}

// Carte complète (image, titre, auteur, date, musée, inscription, rareté).
export function cardHTML(art, { at = null, big = false } = {}) {
  return `<article class="acard rar-${art.rarity}${big ? ' acard-lg' : ''}" style="--dom:${art.color}">
    <div class="acard-img"><span class="ld">${logo('loop')}</span><img src="${art.file}" alt="${esc(artTitle(art))} — ${esc(art.artist)}" loading="lazy" decoding="async" width="${art.w}" height="${art.h}"></div>
    <div class="acard-meta">
      ${titleHTML(art, 'h3')}
      <p class="acard-by">${esc(art.artist)} · ${esc(artDate(art))}</p>
      <p class="acard-mus muted">${esc(art.museum)}</p>
      <p class="acard-ins">${esc(artInscr(art))}</p>
      ${at ? `<p class="acard-at muted">${t('col.won', fmtDate(at, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>` : ''}
    </div>
  </article>`;
}

// Les images ne sont mises en cache qu'une fois tirées (ou gagnées).
export function prefetchArt(ids) {
  if (!('caches' in window) || !/^https?:$/.test(location.protocol)) return;
  const arts = [...new Set(ids)].map((id) => artOf(id)).filter(Boolean);
  // Miniatures d'abord (aperçus d'Aujourd'hui), puis les tableaux entiers pour l'usage hors ligne.
  const urls = [...arts.map(thumbOf), ...arts.map((a) => a.file)].map((f) => new URL(f, location.href).href);
  caches
    .open(ART_CACHE)
    .then((c) =>
      Promise.all(
        urls.map((u) =>
          c.match(u).then((hit) => hit || fetch(u, { cache: 'no-cache' }).then((r) => r.ok && c.put(u, r)))
        )
      )
    )
    .catch(() => {});
}
export function currentArtIds(data) {
  const c = data.cards;
  return c ? [...c.pillars.map((q) => q.img).filter(Boolean), ...c.owned.map((x) => x.id)] : [];
}

// Fenêtre « Carte gagnée ».
let wonDlg;
export function showCardWon(ev, data, { onSee } = {}) {
  const art = artOf(ev.id);
  if (!art) return;
  if (!wonDlg) {
    wonDlg = document.createElement('dialog');
    wonDlg.className = 'won-dlg';
    wonDlg.setAttribute('aria-labelledby', 'won-t');
    document.body.appendChild(wonDlg);
    wonDlg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]');
      if (e.target === wonDlg || (b && b.dataset.k === 'won-ok')) wonDlg.close();
      else if (b && b.dataset.k === 'won-see') {
        wonDlg.close();
        if (wonDlg._see) wonDlg._see();
      }
    });
  }
  wonDlg._see = onSee;
  const pil = data.grid.pillars[ev.p];
  const pname = (pil && pil.name.trim()) || t('grid.pillar', ev.p + 1);
  const next = artOf(data.cards.pillars[ev.p].img);
  wonDlg.innerHTML = `<div class="won-in">
    <header><span class="eyebrow">${esc(t('won.sub', pname))}</span><h2 id="won-t">${t('won.title')}</h2></header>
    ${cardHTML(art, { big: true })}
    ${ev.perfect ? `<p class="won-note">${t('won.perfect')}</p>` : ''}
    ${next ? `<p class="won-next muted"><span class="rar-dot rar-${next.rarity}"></span>${t('won.next')}</p>` : `<p class="won-next muted">${t('col.allDone')}</p>`}
    <div class="row-btns"><button class="btn primary" data-k="won-see">${t('won.see')}</button><button class="btn ghost" data-k="won-ok">${t('won.ok')}</button></div>
  </div>`;
  if (!wonDlg.open) wonDlg.showModal();
  wonDlg.querySelector('[data-k="won-ok"]').focus({ preventScroll: true });
  wonDlg.scrollTop = 0; // on arrive toujours par le titre « Carte gagnée »
}

// --- Teinte des noms d'action ---
// Chaque nom prend deux couleurs de son morceau (moyenne de la moitié gauche, puis de la moitié
// droite) en dégradé doux, ramenées à une clarté lisible sur le fond et d'autant plus vives que
// le morceau avance. Calculées une fois par tableau, gardées dans le stockage local.
const TINT_KEY = 'eight-pillars:tint:v1';
let tints;
try {
  tints = JSON.parse(localStorage.getItem(TINT_KEY)) || {};
} catch {
  tints = {};
}
const sampling = new Map();
function sampleArt(art) {
  if (tints[art.id]) return Promise.resolve(tints[art.id]);
  if (sampling.has(art.id)) return sampling.get(art.id);
  const pr = new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      try {
        const W = img.naturalWidth;
        const H = img.naturalHeight;
        const s = Math.min(W, H);
        const c = s / 3;
        const cv = document.createElement('canvas');
        cv.width = 72;
        cv.height = 8;
        const g = cv.getContext('2d', { willReadFrequently: true });
        for (let i = 0; i < 9; i++) g.drawImage(img, (W - s) / 2 + (i % 3) * c, (H - s) / 2 + Math.floor(i / 3) * c, c, c, i * 8, 0, 8, 8);
        const px = g.getImageData(0, 0, 72, 8).data;
        const out = [];
        for (let i = 0; i < 9; i++) {
          const half = (x0) => {
            const m = [0, 0, 0];
            for (let y = 0; y < 8; y++)
              for (let x = x0; x < x0 + 4; x++) {
                const o = (y * 72 + i * 8 + x) * 4;
                m[0] += px[o];
                m[1] += px[o + 1];
                m[2] += px[o + 2];
              }
            return m.map((v) => Math.round(v / 32));
          };
          out.push([half(0), half(4)]);
        }
        tints[art.id] = out;
        try {
          localStorage.setItem(TINT_KEY, JSON.stringify(tints));
        } catch {}
        res(out);
      } catch {
        res(null);
      }
    };
    img.onerror = () => res(null);
    img.src = thumbOf(art); // deux teintes moyennes : la miniature suffit
  });
  sampling.set(art.id, pr);
  return pr;
}
// Couleur RVB → HSL ramenée à une clarté lisible (thème sombre : clair ; thème clair : foncé).
function readable([r, g, b], level) {
  r /= 255;
  g /= 255;
  b /= 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  let l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  const light = document.documentElement.dataset.theme === 'light';
  s = Math.min(0.7, s * 1.25) * (0.3 + 0.7 * level);
  l = light ? Math.min(0.36, Math.max(0.22, l)) : Math.min(0.84, Math.max(0.7, l));
  return `hsl(${h.toFixed(0)} ${(s * 100).toFixed(0)}% ${(l * 100).toFixed(0)}%)`;
}
// Niveau 0…1 d'un morceau pour la teinte (gagné : 1, rien de prévu : 0).
const tintLevel = (st) => (!st ? 0 : st.won ? 1 : st.idle ? 0 : 0.25 + 0.75 * st.level);

// Attributs à poser sur le nom d'une action ; la couleur arrive avec paintTints.
export function tintAttrs(data, p, a) {
  const q = data.cards && data.cards.pillars[p];
  const art = q && artOf(q.img);
  if (!art) return '';
  const lv = tintLevel(pieceState(data, p, a)).toFixed(2);
  const tc = tints[art.id];
  const st = tc ? ` style="--t1:${readable(tc[cellOf(a)][0], +lv)};--t2:${readable(tc[cellOf(a)][1], +lv)}"` : '';
  return ` data-tn="${art.id}" data-cell="${cellOf(a)}" data-lv="${lv}"${st}`;
}
// Colore (ou recolore) les noms d'action présents sous root.
export function paintTints(root) {
  root.querySelectorAll('[data-tn]').forEach((el) => {
    const art = artOf(el.dataset.tn);
    if (!art) return;
    sampleArt(art).then((tc) => {
      if (!tc) return;
      const c = tc[+el.dataset.cell];
      el.style.setProperty('--t1', readable(c[0], +el.dataset.lv));
      el.style.setProperty('--t2', readable(c[1], +el.dataset.lv));
      el.classList.add('tn');
    });
  });
}
export function setTintLevel(el, data, p, a) {
  if (el && el.dataset.tn) el.dataset.lv = tintLevel(pieceState(data, p, a)).toFixed(2);
}
