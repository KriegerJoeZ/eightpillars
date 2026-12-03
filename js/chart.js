// Courbes en SVG, dessinées à la taille réelle de leur conteneur.
import { sg, esc } from './util.js';
import { fmtDate } from './i18n.js';

function nice(x) {
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  const f = x / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

// rows : [{ dt, cum, s }] — courbe cumulée avec axes discrets.
export function drawCurve(svg, rows, { record = false } = {}) {
  const W = svg.clientWidth;
  const H = svg.clientHeight;
  if (!W || !H || !rows.length) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const narrow = W < 480;
  const L = narrow ? 34 : 44;
  const R = narrow ? 40 : 56;
  const T = 18;
  const B = 28;
  const n = rows.length;
  const X = (i) => (n === 1 ? L + (W - L - R) / 2 : L + (i / (n - 1)) * (W - L - R));
  let lo = Math.min(0, ...rows.map((r) => r.cum));
  let hi = Math.max(0, ...rows.map((r) => r.cum));
  if (hi - lo < 4) {
    hi += 2;
    lo -= 2;
  }
  const st = Math.max(1, nice((hi - lo) / 4));
  lo = Math.floor(lo / st) * st;
  hi = Math.ceil(hi / st) * st;
  const Y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  let o = '';
  for (let v = lo; v <= hi + 1e-9; v += st) {
    const y = Y(v).toFixed(1);
    o += `<line class="${v === 0 ? 'ax0' : 'ax'}" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text class="lbl" x="${L - 8}" y="${+y + 4}" text-anchor="end">${sg(v)}</text>`;
  }
  const lab = (dt) => esc(fmtDate(dt, { day: 'numeric', month: 'short' }));
  o += `<text class="lbl" x="${L}" y="${H - 8}">${lab(rows[0].dt)}</text>`;
  if (n > 1) o += `<text class="lbl" x="${W - R}" y="${H - 8}" text-anchor="end">${lab(rows[n - 1].dt)}</text>`;
  const pts = rows.map((r, i) => [X(i), Y(r.cum)]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
  const area = `${line}L${pts[n - 1][0].toFixed(1)},${Y(lo).toFixed(1)}L${pts[0][0].toFixed(1)},${Y(lo).toFixed(1)}Z`;
  o += `<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="g0"/><stop offset="1" class="g1"/></linearGradient></defs>`;
  o += `<path class="area" d="${area}" fill="url(#cg)"/>`;
  o += `<path class="line" d="${line}" pathLength="1"/>`;
  if (n <= 45)
    rows.forEach((r, i) => {
      o += `<circle class="${r.s < 0 ? 'dot neg' : 'dot'}" cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="2.6"/>`;
    });
  const e = pts[n - 1];
  o += `<circle class="${record ? 'end rec' : 'end'}" cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="5"/>`;
  o += `<text class="endlbl${record ? ' rec' : ''}" x="${(e[0] + 9).toFixed(1)}" y="${(e[1] + 5).toFixed(1)}">${sg(rows[n - 1].cum)}</text>`;
  svg.innerHTML = o;
}

// Petite courbe sans axe (cartes par pilier, présentation).
export function sparkPath(values, W, H, pad = 3) {
  if (!values.length) return '';
  let lo = Math.min(0, ...values);
  let hi = Math.max(0, ...values);
  if (hi === lo) hi = lo + 1;
  const n = values.length;
  return values
    .map((v, i) => {
      const x = n === 1 ? W / 2 : pad + (i / (n - 1)) * (W - 2 * pad);
      const y = pad + ((hi - v) / (hi - lo)) * (H - 2 * pad);
      return (i ? 'L' : 'M') + x.toFixed(1) + ',' + y.toFixed(1);
    })
    .join('');
}
