// Fond de l'appli : un dégradé radial et une trame de caractères ASCII, plus dense autour du
// cadran (vers 36 % de la hauteur), qui s'estompe vers les bords. Le motif vient d'un bruit
// organique (bruit de valeur à plusieurs octaves) pour ne pas laisser voir de répétition.
//
// Le champ est vivant, comme de l'eau : faire défiler, glisser au doigt, bouger la souris ou
// changer de vue lui donne une vitesse dans la direction du geste, qui retombe avec inertie ;
// une petite onde part du point de contact ; au repos, une dérive très lente.
// Batterie : 30 images/s au plus pendant un geste, retour progressif vers 9 images/s au repos,
// arrêt complet quand l'onglet est caché. Avec prefers-reduced-motion, le fond reste fixe.
//
// Une image fixe du même dessin (--trame) sert aux écrans qui passent devant la page : écran
// de démarrage, présentation, création guidée.
const SET = ' .·:;+=x*#';
const THEMES = {
  dark: { base: ['#444449', '#323236'], ink: '#ffffff', a0: 0.045, a1: 0.075 },
  light: { base: ['#f8f7f4', '#e8e6e0'], ink: '#28261f', a0: 0.05, a1: 0.08 },
};
const FONT_PX = 12; // taille des caractères (px CSS)
const CW = FONT_PX * 0.62; // pas horizontal
const CH = FONT_PX * 1.15; // pas vertical
const FPS_MAX = 30;
const FPS_IDLE = 9;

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
// Trois octaves, légèrement tournées l'une par rapport à l'autre : résultat dans [0, 1].
function fbm(x, y) {
  let v = vnoise(x, y) * 0.55;
  v += vnoise(x * 2.03 + 0.8 * y * 0.3 + 17.1, y * 2.03 - x * 0.24 + 3.7) * 0.3;
  v += vnoise(x * 4.1 - 9.3, y * 4.1 + 21.7) * 0.15;
  return v;
}

let cv = null;
let ctx = null;
let base = null; // dégradé, dessiné une fois par taille et par thème
let glyphs = null; // pour chaque caractère : ses pixels (décalage, opacité), lus une fois
let img = null; // image de travail (pixels), réécrite à chaque image
let th = THEMES.dark;
let W = 0;
let H = 0;
let dpr = 1;
let url = '';
let size = '';
let still = false; // prefers-reduced-motion

// Mouvement du champ (px CSS) : décalage, vitesse, onde locale.
const M = { ox: 0, oy: 0, vx: 0, vy: 0, t: 0, act: 0, wave: null };
let raf = 0;
let last = 0;
let lastDraw = 0;

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// Les caractères sont posés directement dans les pixels de l'image (bien plus rapide que des
// milliers d'appels de dessin) : chaque caractère est rendu une fois, puis recopié.
function setup() {
  th = THEMES[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'];
  W = cv.clientWidth || innerWidth;
  H = cv.clientHeight || innerHeight;
  // Au plus 2,4 millions de pixels : sur les très grands écrans, la trame est un peu moins fine.
  dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2.4e6 / (W * H)));
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  ctx = cv.getContext('2d');
  // Dégradé de base, gardé en pixels.
  const gr = ctx.createRadialGradient(cv.width / 2, cv.height * 0.36, 10 * dpr, cv.width / 2, cv.height * 0.45, cv.height * 0.8);
  gr.addColorStop(0, th.base[0]);
  gr.addColorStop(1, th.base[1]);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, cv.width, cv.height);
  base = ctx.getImageData(0, 0, cv.width, cv.height).data.slice();
  img = ctx.createImageData(cv.width, cv.height);
  // Pixels de chaque caractère, à la résolution de l'écran.
  const cw = Math.ceil(CW * dpr) + 2;
  const ch = Math.ceil(CH * dpr) + 2;
  const a = document.createElement('canvas');
  a.width = cw;
  a.height = ch;
  const ac = a.getContext('2d', { willReadFrequently: true });
  ac.scale(dpr, dpr);
  ac.font = `${FONT_PX}px Consolas, 'Cascadia Mono', 'SF Mono', Menlo, monospace`;
  ac.textBaseline = 'top';
  ac.fillStyle = '#fff';
  glyphs = [null];
  for (let i = 1; i < SET.length; i++) {
    ac.clearRect(0, 0, cw, ch);
    ac.fillText(SET[i], 0.5, 0.5);
    const d = ac.getImageData(0, 0, cw, ch).data;
    const off = [];
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (d[(y * cw + x) * 4 + 3] > 10) off.push(x, y, d[(y * cw + x) * 4 + 3] / 255);
    glyphs.push(off);
  }
}

function paint() {
  const Wd = cv.width;
  const Hd = cv.height;
  const out = img.data;
  out.set(base);
  const [ir, ig, ib] = rgb(th.ink);
  const cols = Math.ceil(W / CW) + 2;
  const rows = Math.ceil(H / CH) + 2;
  // La grille glisse avec le décalage : partie entière pour l'échantillonnage, reste pour le dessin.
  const gx = Math.floor(M.ox / CW);
  const gy = Math.floor(M.oy / CH);
  const fx = M.ox - gx * CW;
  const fy = M.oy - gy * CH;
  const cx = W / 2;
  const cy = H * 0.36;
  const wv = M.wave;
  const age = wv ? (M.t - wv.t0) / 1000 : 0;
  const wAmp = wv ? 9 * Math.exp(-age * 1.6) : 0;
  const k = 0.085; // échelle du bruit, en cases
  const drift = M.t / 1000;
  for (let r = -1; r < rows; r++) {
    const y = r * CH + fy;
    const dy = (y - cy) / H;
    const wy = r - gy;
    const py = Math.round(y * dpr);
    for (let c = -1; c < cols; c++) {
      const x = c * CW + fx;
      const dx = (x - cx) / W;
      let sx = (c - gx) * k;
      let sy = wy * k * 1.15;
      if (wAmp > 0.3) {
        const ex = x - wv.x;
        const ey = y - wv.y;
        const dd = Math.sqrt(ex * ex + ey * ey) + 0.001;
        if (dd < 220) {
          const w = (wAmp * Math.exp(-dd / 90) * Math.sin(dd * 0.07 - age * 7)) / dd;
          sx += ex * w * 0.04;
          sy += ey * w * 0.04;
        }
      }
      const n = 0.8 - Math.sqrt(dx * dx + dy * dy) * 1.6 + (fbm(sx + drift * 0.11, sy - drift * 0.07) - 0.5) * 1.5;
      let i = Math.floor(n * SET.length);
      if (i <= 0) continue;
      if (i >= SET.length) i = SET.length - 1;
      const al = Math.min(1, th.a0 + n * th.a1);
      const px = Math.round(x * dpr);
      const off = glyphs[i];
      for (let j = 0; j < off.length; j += 3) {
        const X = px + off[j];
        const Y = py + off[j + 1];
        if (X < 0 || Y < 0 || X >= Wd || Y >= Hd) continue;
        const q = (Y * Wd + X) * 4;
        const f = al * off[j + 2];
        out[q] += (ir - out[q]) * f;
        out[q + 1] += (ig - out[q + 1]) * f;
        out[q + 2] += (ib - out[q + 2]) * f;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

function snapshot() {
  cv.toBlob((b) => {
    if (!b) return;
    const u = URL.createObjectURL(b);
    document.documentElement.style.setProperty('--trame', `url("${u}")`);
    if (url) setTimeout(((old) => () => URL.revokeObjectURL(old))(url), 1000);
    url = u;
  });
}

// --- Boucle : 30 images/s pendant un geste, puis ralentit jusqu'à 9 images/s ---
function frame(now) {
  raf = 0;
  if (document.hidden || still) return;
  const dt = Math.min(0.1, (now - (last || now)) / 1000);
  last = now;
  M.t = now;
  // Inertie : la vitesse retombe comme dans un liquide ; dérive lente et naturelle au repos.
  const damp = Math.exp(-dt * 1.9);
  M.vx *= damp;
  M.vy *= damp;
  const dir = now / 23000;
  M.ox += (M.vx + Math.cos(dir) * 5) * dt;
  M.oy += (M.vy + Math.sin(dir * 1.3) * 3.5) * dt;
  if (M.wave && now - M.wave.t0 > 2600) M.wave = null;
  const speed = Math.hypot(M.vx, M.vy);
  const busy = speed > 4 || M.wave;
  if (busy) M.act = now;
  // Retour progressif vers le rythme de repos, sur environ 2 s.
  const calm = Math.min(1, (now - M.act) / 2000);
  const fps = FPS_MAX + (FPS_IDLE - FPS_MAX) * calm;
  if (now - lastDraw >= 1000 / fps - 4) {
    lastDraw = now;
    paint();
  }
  raf = requestAnimationFrame(frame);
}
function run() {
  if (!raf && !still && !document.hidden && cv) {
    last = 0;
    raf = requestAnimationFrame(frame);
  }
}

// Donne une poussée au champ (px/s), dans la direction du geste.
export function pushBackdrop(vx, vy) {
  if (still) return;
  const lim = 1400;
  M.vx = Math.max(-lim, Math.min(lim, M.vx + vx));
  M.vy = Math.max(-lim, Math.min(lim, M.vy + vy));
  M.act = performance.now();
  run();
}
function ripple(x, y) {
  if (still) return;
  M.wave = { x, y, t0: performance.now() };
  M.act = M.wave.t0;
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
  M.t = performance.now();
  paint();
  snapshot();
  run();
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
    if (still) {
      cancelAnimationFrame(raf);
      raf = 0;
      M.vx = M.vy = 0;
      M.wave = null;
      paint();
    } else run();
  });
  drawBackdrop(true);
  let tm = 0;
  addEventListener('resize', () => {
    clearTimeout(tm);
    tm = setTimeout(() => drawBackdrop(), 150);
  });
  document.addEventListener('visibilitychange', () => (document.hidden ? (cancelAnimationFrame(raf), (raf = 0)) : run()));

  // Défilement : le contenu monte, le champ suit le contenu.
  let sy = scrollY;
  let st = performance.now();
  addEventListener(
    'scroll',
    () => {
      const now = performance.now();
      const d = scrollY - sy;
      const dt = Math.max(16, now - st);
      sy = scrollY;
      st = now;
      pushBackdrop(0, ((-d / dt) * 1000) * 0.18);
    },
    { passive: true },
  );
  // Souris et stylet : le champ suit le pointeur ; un appui fait une petite onde.
  let pp = null;
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return; // le doigt est suivi par touchmove (même pendant un défilement)
      const now = performance.now();
      if (pp) {
        const dt = Math.max(8, now - pp.t);
        pushBackdrop(((e.clientX - pp.x) / dt) * 1000 * 0.06, ((e.clientY - pp.y) / dt) * 1000 * 0.06);
      }
      pp = { x: e.clientX, y: e.clientY, t: now };
    },
    { passive: true },
  );
  addEventListener('pointerdown', (e) => ripple(e.clientX, e.clientY), { passive: true });
  // Doigt : glissés dans les quatre directions.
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
      const dt = Math.max(8, now - tp.t);
      // Le défilement vertical est déjà compté par l'événement scroll : ici, surtout l'horizontal.
      pushBackdrop(((t.clientX - tp.x) / dt) * 1000 * 0.12, ((t.clientY - tp.y) / dt) * 1000 * 0.04);
      tp = { x: t.clientX, y: t.clientY, t: now };
    },
    { passive: true },
  );
}
