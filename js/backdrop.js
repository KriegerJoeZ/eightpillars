// Fond de l'appli : un dégradé radial et une trame de caractères ASCII, plus dense autour du
// cadran (vers 36 % de la hauteur), qui s'estompe vers les bords. Fixe : dessiné une fois,
// puis seulement au redimensionnement ou au changement de thème (aucune boucle d'animation).
// Le même dessin sert d'image (--trame) aux écrans qui passent devant la page : écran de
// démarrage, présentation, création guidée.
const SET = ' .·:;+=x*#';
const THEMES = {
  dark: { base: ['#444449', '#323236'], ink: '255,255,255' },
  light: { base: ['#f8f7f4', '#e8e6e0'], ink: '40,38,34' },
};

let cv = null;
let url = '';
let size = '';

// Les calculs se font en « unités 2× » (2 unités par pixel CSS), comme dans la maquette.
function paint() {
  const th = THEMES[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'];
  const cw = cv.clientWidth || innerWidth;
  const ch = cv.clientHeight || innerHeight;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(cw * dpr);
  cv.height = Math.round(ch * dpr);
  const g = cv.getContext('2d');
  if (!g) return;
  g.setTransform(dpr / 2, 0, 0, dpr / 2, 0, 0);
  const W = cw * 2;
  const H = ch * 2;
  const gr = g.createRadialGradient(W / 2, H * 0.36, 20, W / 2, H * 0.45, H * 0.8);
  gr.addColorStop(0, th.base[0]);
  gr.addColorStop(1, th.base[1]);
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  const cs = 24;
  g.font = `${cs}px Consolas, 'Cascadia Mono', 'SF Mono', Menlo, monospace`;
  g.textBaseline = 'top';
  const dx = cs * 0.62;
  const dy = cs * 1.15;
  for (let y = 0; y < H; y += dy)
    for (let x = 0; x < W; x += dx) {
      const d = Math.hypot((x - W / 2) / W, (y - H * 0.36) / H);
      const n = 0.9 - d * 1.5 + 0.25 * Math.sin(x * 0.013 + y * 0.02);
      const k = Math.max(0, Math.min(SET.length - 1, Math.floor(n * SET.length)));
      if (SET[k] === ' ') continue;
      g.fillStyle = `rgba(${th.ink},${(0.08 + n * 0.12).toFixed(3)})`;
      g.fillText(SET[k], x, y);
    }
  cv.toBlob((b) => {
    if (!b) return;
    const u = URL.createObjectURL(b);
    document.documentElement.style.setProperty('--trame', `url("${u}")`);
    if (url) setTimeout(((old) => () => URL.revokeObjectURL(old))(url), 1000);
    url = u;
  });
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
  paint();
}

export function initBackdrop() {
  cv = document.createElement('canvas');
  cv.id = 'trame';
  cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  drawBackdrop(true);
  let tm = 0;
  addEventListener('resize', () => {
    clearTimeout(tm);
    tm = setTimeout(() => drawBackdrop(), 150);
  });
}
