// Fond de l'appli : un dégradé radial et une trame de caractères ASCII, plus dense autour du
// cadran (vers 36 % de la hauteur), qui s'estompe vers les bords. Le motif vient d'un bruit
// organique (bruit de valeur à plusieurs octaves).
//
// Le fond répond aux gestes comme une eau calme : pas de glissement d'ensemble, seulement un
// remous local et bref autour du point de contact, allongé dans le sens du geste, qui retombe
// en moins d'une seconde. Au repos, une respiration très lente de la densité.
// Les caractères s'effacent autour des textes et des zones d'écriture (masque au bord irrégulier).
//
// Batterie : 30 images/s au plus pendant un geste, puis 6 images/s au repos ; arrêt quand
// l'onglet est caché ; image fixe avec prefers-reduced-motion.
// Le tutoriel et la création guidée reçoivent une image fixe, masquée autour de leurs textes.
const SET = ' .·:;+=x*#';
const THEMES = {
  dark: { base: ['#444449', '#323236'], ink: [255, 255, 255], a0: 0.045, a1: 0.075 },
  light: { base: ['#f8f7f4', '#e8e6e0'], ink: [40, 38, 31], a0: 0.05, a1: 0.08 },
};
const FONT_PX = 12; // taille des caractères (px CSS)
const CW = FONT_PX * 0.62; // pas horizontal
const CH = FONT_PX * 1.15; // pas vertical
const FPS_MAX = 30;
const FPS_IDLE = 6;
const MARGIN = 18; // marge douce du masque autour des textes (px)

// Ce qui est posé directement sur le fond et doit rester lisible.
const MAIN_TEXT =
  '.appbar, .demo-banner:not([hidden]), .day-title, .day-foot > *, .grid-bar > *, #view h1, #view h2, #view h3, #view p, #view label, #view input, #view textarea, #view .section-t';

// --- Bruit de valeur à plusieurs octaves (fbm) ---
const PERM = new Uint8Array(512);
{
  let s = 1234567;
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}
const hash = (x, y) => PERM[(PERM[x & 255] + y) & 255] / 255;
const smooth = (t) => t * t * (3 - 2 * t);
function vnoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y) {
  let v = vnoise(x, y) * 0.55;
  v += vnoise(x * 2.03 + y * 0.24 + 17.1, y * 2.03 - x * 0.24 + 3.7) * 0.3;
  v += vnoise(x * 4.1 - 9.3, y * 4.1 + 21.7) * 0.15;
  return v;
}
const K = 0.085; // échelle du bruit, en cases

// --- Grille de caractères (fixe à l'écran) ---
let cv = null;
let ctx = null;
let img = null;
let base = null; // pixels du dégradé
let glyphs = null; // pour chaque caractère : ses pixels (x, y, opacité)
let th = THEMES.dark;
let W = 0;
let H = 0;
let dim = 1; // atténuation de la trame selon la largeur (setup)
let dpr = 1;
let cols = 0;
let rows = 0;
let N0 = null; // densité de base de chaque case (bruit + éloignement du centre)
let PH = null; // phase de respiration de chaque case
let mask = null; // masque des textes de la page (0 → 1)
let size = '';
let url = '';
let still = false;

const ripples = []; // remous en cours : { x, y, dx, dy, a, t0 }
let raf = 0;
let lastDraw = 0;
let act = 0;
let maskDirty = true;
const REST = 8000; // ms sans geste avant que la trame ne se fige

const density = (c, r, sx, sy) => {
  const dx = (c * CW - W / 2) / W;
  const dy = (r * CH - H * 0.36) / H;
  return 0.8 - Math.sqrt(dx * dx + dy * dy) * 1.6 + (fbm(c * K + sx, r * K * 1.15 + sy) - 0.5) * 1.5;
};

function setup() {
  th = THEMES[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'];
  W = cv.clientWidth || innerWidth;
  H = cv.clientHeight || innerHeight;
  // Sur grand écran la trame couvre beaucoup plus de surface : on l'estompe pour qu'elle reste un fond.
  dim = W > 1024 ? 0.6 : W > 700 ? 0.8 : 1;
  // Au plus 2,4 millions de pixels : sur les très grands écrans, la trame est un peu moins fine.
  // Plafond 1,5 : c'est une texture estompée, plus de finesse ne se voit pas et coûte cher.
  dpr = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(2.4e6 / (W * H)));
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  ctx = cv.getContext('2d');
  const gr = ctx.createRadialGradient(cv.width / 2, cv.height * 0.36, 10 * dpr, cv.width / 2, cv.height * 0.45, cv.height * 0.8);
  gr.addColorStop(0, th.base[0]);
  gr.addColorStop(1, th.base[1]);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, cv.width, cv.height);
  base = ctx.getImageData(0, 0, cv.width, cv.height).data.slice();
  img = ctx.createImageData(cv.width, cv.height);
  // Pixels de chaque caractère, à la résolution de l'écran.
  const gw = Math.ceil(CW * dpr) + 2;
  const gh = Math.ceil(CH * dpr) + 2;
  const a = document.createElement('canvas');
  a.width = gw;
  a.height = gh;
  const ac = a.getContext('2d', { willReadFrequently: true });
  ac.scale(dpr, dpr);
  ac.font = `${FONT_PX}px Consolas, 'Cascadia Mono', 'SF Mono', Menlo, monospace`;
  ac.textBaseline = 'top';
  ac.fillStyle = '#fff';
  glyphs = [null];
  for (let i = 1; i < SET.length; i++) {
    ac.clearRect(0, 0, gw, gh);
    ac.fillText(SET[i], 0.5, 0.5);
    const d = ac.getImageData(0, 0, gw, gh).data;
    const off = [];
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) if (d[(y * gw + x) * 4 + 3] > 10) off.push(x, y, d[(y * gw + x) * 4 + 3] / 255);
    glyphs.push(off);
  }
  // Densité de base et phase de respiration de chaque case : calculées une fois.
  cols = Math.ceil(W / CW) + 1;
  rows = Math.ceil(H / CH) + 1;
  N0 = new Float32Array(cols * rows);
  PH = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      N0[r * cols + c] = density(c, r, 0, 0);
      PH[r * cols + c] = vnoise(c * 0.05 + 40, r * 0.06 - 12) * 6.283;
    }
  mask = new Float32Array(cols * rows);
  maskDirty = true;
}

// Masque des zones de texte : 1 dans le rectangle, puis une marge douce au bord irrégulier.
function buildMask(rects) {
  const m = new Float32Array(cols * rows);
  for (const b of rects) {
    if (b.width < 1 || b.height < 1) continue;
    const ext = MARGIN + 10;
    const c0 = Math.max(0, Math.floor((b.left - ext) / CW));
    const c1 = Math.min(cols - 1, Math.ceil((b.right + ext) / CW));
    const r0 = Math.max(0, Math.floor((b.top - ext) / CH));
    const r1 = Math.min(rows - 1, Math.ceil((b.bottom + ext) / CH));
    for (let r = r0; r <= r1; r++) {
      const y = r * CH + CH / 2;
      const oy = Math.max(b.top - y, 0, y - b.bottom);
      for (let c = c0; c <= c1; c++) {
        const x = c * CW + CW / 2;
        const ox = Math.max(b.left - x, 0, x - b.right);
        // Bord irrégulier : un peu de bruit lisse et un peu de hasard par case.
        const j = (vnoise(c * 0.3, r * 0.3) - 0.5) * 14 + (hash(c, r) - 0.5) * 8;
        const d = Math.sqrt(ox * ox + oy * oy) + j;
        const v = d <= 0 ? 1 : d >= MARGIN ? 0 : 1 - smooth(d / MARGIN);
        const i = r * cols + c;
        if (v > m[i]) m[i] = v;
      }
    }
  }
  return m;
}
// Un élément effacé (opacité nulle ou caché, lui ou un parent) ne compte pas.
function shown(e, root) {
  for (let x = e; x && x !== root && x.nodeType === 1; x = x.parentElement) {
    const cs = getComputedStyle(x);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return false;
  }
  return true;
}
const rectsOf = (root, sel) =>
  [...root.querySelectorAll(sel)]
    .filter((e) => shown(e, root))
    .map((e) => e.getBoundingClientRect())
    .filter((b) => b.bottom > 0 && b.top < H && b.right > 0 && b.left < W);

// Écrit une image complète dans out (pixels) : densité de base, respiration, remous, masque.
function render(out, m, t, live) {
  out.set(base);
  const Wd = cv.width;
  const Hd = cv.height;
  const [ir, ig, ib] = th.ink;
  const breath = live ? 0.03 : 0;
  const ts = t / 1000;
  const waves = live ? ripples.filter((w) => ts - w.t0 < 1.2) : [];
  for (let r = 0; r < rows; r++) {
    const y = r * CH;
    const py = Math.round(y * dpr);
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const mk = m[i];
      if (mk > 0.97) continue;
      let n = N0[i];
      // Remous : la trame se déforme et frémit autour du point de contact, dans le sens du geste.
      if (waves.length) {
        const x = c * CW + CW / 2;
        const yc = y + CH / 2;
        let sx = 0;
        let sy = 0;
        let sh = 0;
        for (const w of waves) {
          const ex = x - w.x;
          const ey = yc - w.y;
          const al = ex * w.dx + ey * w.dy;
          const ac = -ex * w.dy + ey * w.dx;
          const d2 = w.dx || w.dy ? (al * al) / 2.4 + ac * ac : ex * ex + ey * ey;
          if (d2 > 9000) continue;
          const age = ts - w.t0;
          const env = w.a * Math.exp(-age * 5.5) * Math.exp(-d2 / 2450);
          if (env < 0.01) continue;
          const dd = Math.sqrt(ex * ex + ey * ey) + 0.01;
          const wave = Math.sin(dd * 0.16 - age * 15);
          const ux = w.dx || ex / dd;
          const uy = w.dy || ey / dd;
          sx += ux * env * wave * 0.55;
          sy += uy * env * wave * 0.55;
          sh += env * wave * 0.16;
        }
        if (sx || sy || sh) n = density(c, r, sx, sy) + sh;
      }
      if (breath) n += breath * Math.sin(ts * 0.45 + PH[i]);
      if (mk > 0) n *= 1 - 0.95 * mk;
      let g = Math.floor(n * SET.length);
      if (g <= 0) continue;
      if (g >= SET.length) g = SET.length - 1;
      const alpha = Math.min(1, th.a0 + n * th.a1) * (1 - 0.92 * mk) * dim;
      const px = Math.round(c * CW * dpr);
      const off = glyphs[g];
      for (let j = 0; j < off.length; j += 3) {
        const X = px + off[j];
        const Y = py + off[j + 1];
        if (X >= Wd || Y >= Hd) continue;
        const q = (Y * Wd + X) * 4;
        const f = alpha * off[j + 2];
        out[q] += (ir - out[q]) * f;
        out[q + 1] += (ig - out[q + 1]) * f;
        out[q + 2] += (ib - out[q + 2]) * f;
      }
    }
  }
}

function paint(t = performance.now()) {
  if (maskDirty) {
    maskDirty = false;
    mask = buildMask(rectsOf(document, MAIN_TEXT));
  }
  render(img.data, mask, t, !still);
  ctx.putImageData(img, 0, 0);
}

// Image fixe (sans masque) pour l'écran de démarrage, et repli des dialogues.
function snapshot() {
  cv.toBlob((b) => {
    if (!b) return;
    const u = URL.createObjectURL(b);
    document.documentElement.style.setProperty('--trame', `url("${u}")`);
    if (url) setTimeout(((old) => () => URL.revokeObjectURL(old))(url), 1000);
    url = u;
  });
}

// --- Boucle : 30 images/s pendant un remous, 6 images/s au repos ---
function frame(now) {
  raf = 0;
  if (document.hidden || !cv) return;
  if (still) {
    if (maskDirty) paint(now);
    return;
  }
  while (ripples.length && now / 1000 - ripples[0].t0 > 1.2) ripples.shift();
  if (ripples.length) act = now;
  const calm = Math.min(1, (now - act) / 1200);
  const fps = FPS_MAX + (FPS_IDLE - FPS_MAX) * calm;
  if (maskDirty || now - lastDraw >= 1000 / fps - 4) {
    lastDraw = now;
    paint(now);
  }
  // Après quelques secondes sans geste, la trame se fige : plus aucun calcul jusqu'au prochain geste.
  if (now - act > REST) return;
  raf = requestAnimationFrame(frame);
}
function run() {
  if (!raf && cv && !document.hidden) raf = requestAnimationFrame(frame);
}

// Un remous au point (x, y), allongé dans la direction (dx, dy) ; force a de 0 à 1.
function stir(x, y, dx, dy, a) {
  if (still || !cv) return;
  const l = Math.hypot(dx, dy);
  ripples.push({ x, y, dx: l ? dx / l : 0, dy: l ? dy / l : 0, a: Math.max(0.15, Math.min(1, a)), t0: performance.now() / 1000 });
  if (ripples.length > 10) ripples.shift();
  act = performance.now();
  run();
}

// À appeler quand la page change (vue redessinée) : le masque des textes est recalculé.
export function refreshBackdrop() {
  maskDirty = true;
  act = Math.max(act, performance.now() - REST + 3000);
  run();
}

export function drawBackdrop(force = false) {
  if (!cv) return;
  // Sur téléphone, la barre d'adresse qui apparaît ou disparaît change un peu la hauteur :
  // on ne redessine que si la largeur change ou si la hauteur change nettement.
  const w = cv.clientWidth;
  const h = cv.clientHeight;
  const [w0, h0] = size.split('x').map(Number);
  if (!force && w === w0 && Math.abs(h - h0) < 140) return;
  size = `${w}x${h}`;
  setup();
  // Image fixe sans masque d'abord (écran de démarrage), puis la page masquée.
  render(img.data, new Float32Array(cols * rows), 0, false);
  ctx.putImageData(img, 0, 0);
  snapshot();
  maskDirty = true;
  act = performance.now();
  run();
}

// Fond fixe d'un dialogue plein écran (tutoriel, création guidée) : la même trame, sans
// mouvement, avec le masque de ses propres textes. sel : ce qui doit rester lisible.
const stills = new WeakMap();
export function stillBackdrop(dlg, sel, delay = 60) {
  if (!cv || !dlg) return;
  clearTimeout(stills.get(dlg));
  stills.set(
    dlg,
    setTimeout(() => {
      if (!dlg.open) return;
      const im = ctx.createImageData(cv.width, cv.height);
      render(im.data, buildMask(rectsOf(dlg, sel)), 0, false);
      const oc = document.createElement('canvas');
      oc.width = cv.width;
      oc.height = cv.height;
      oc.getContext('2d').putImageData(im, 0, 0);
      oc.toBlob((b) => {
        if (!b || !dlg.open) return;
        const old = dlg.dataset.trame;
        const u = URL.createObjectURL(b);
        dlg.style.setProperty('--trame', `url("${u}")`);
        dlg.dataset.trame = u;
        if (old) setTimeout(() => URL.revokeObjectURL(old), 1000);
      });
    }, delay),
  );
}

export function initBackdrop() {
  cv = document.createElement('canvas');
  cv.id = 'trame';
  cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  still = mq.matches;
  mq.addEventListener('change', () => {
    still = mq.matches;
    ripples.length = 0;
    refreshBackdrop();
  });
  drawBackdrop(true);
  let tm = 0;
  addEventListener('resize', () => {
    clearTimeout(tm);
    tm = setTimeout(() => drawBackdrop(), 150);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else run();
  });

  // Défilement : les textes bougent, le masque suit, recalculé au plus ~8 fois par seconde
  // et une dernière fois à l'arrêt (le recalcul à chaque évènement saturait les petits téléphones).
  let st = 0;
  let se = 0;
  addEventListener(
    'scroll',
    () => {
      if (!st) st = setTimeout(() => ((st = 0), refreshBackdrop()), 120);
      clearTimeout(se);
      se = setTimeout(() => refreshBackdrop(), 160);
    },
    { passive: true },
  );
  // Souris et stylet : un remous derrière le pointeur, dans le sens du mouvement.
  let pp = null;
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (!pp) pp = { x: e.clientX, y: e.clientY, t: now };
      const dt = now - pp.t;
      if (dt < 60) return;
      const vx = (e.clientX - pp.x) / dt;
      const vy = (e.clientY - pp.y) / dt;
      const sp = Math.hypot(vx, vy);
      if (sp > 0.15) stir(e.clientX, e.clientY, vx, vy, sp / 2.2);
      pp = { x: e.clientX, y: e.clientY, t: now };
    },
    { passive: true },
  );
  addEventListener('pointerdown', (e) => stir(e.clientX, e.clientY, 0, 0, 0.6), { passive: true });
  // Molette : un remous au pointeur, dans le sens du défilement du contenu.
  let lw = 0;
  addEventListener(
    'wheel',
    (e) => {
      const now = performance.now();
      if (now - lw < 70 || !pp) return;
      lw = now;
      stir(pp.x, pp.y, 0, -Math.sign(e.deltaY), (Math.min(1, Math.abs(e.deltaY) / 120) || 0.3) * 0.7);
    },
    { passive: true },
  );
  // Doigt : un remous sous le doigt, dans le sens du glissé.
  let tp = null;
  addEventListener(
    'touchstart',
    (e) => {
      const t = e.touches[0];
      tp = t ? { x: t.clientX, y: t.clientY, t: performance.now() } : null;
    },
    { passive: true },
  );
  addEventListener(
    'touchmove',
    (e) => {
      const t = e.touches[0];
      if (!t || !tp) return;
      const now = performance.now();
      const dt = now - tp.t;
      if (dt < 50) return;
      const vx = (t.clientX - tp.x) / dt;
      const vy = (t.clientY - tp.y) / dt;
      stir(t.clientX, t.clientY, vx, vy, Math.hypot(vx, vy) / 2);
      tp = { x: t.clientX, y: t.clientY, t: now };
    },
    { passive: true },
  );
}
