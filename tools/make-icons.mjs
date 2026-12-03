// Génère les icônes de l'appli (SVG + PNG 192, 512, maskable 512, apple-touch 180).
// Aucune dépendance : rastérisation des carrés arrondis et encodage PNG faits main.
// Usage : node tools/make-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'icons');
mkdirSync(OUT, { recursive: true });

const BG = '#0c0c0d';
const BLOCK = '#5e5d5a';
const HI = '#dcd9d2';

// Le logo dans un carré 100 × 100 : grille 3×3, bloc central creux,
// bloc en haut à droite plus gras et plus clair.
function logoShapes() {
  const s = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const i = r * 3 + c;
      if (i === 4 || i === 2) continue;
      s.push({ x: 6 + c * 32, y: 6 + r * 32, w: 24, h: 24, r: 5, fill: BLOCK });
    }
  s.push({ x: 38, y: 38, w: 24, h: 24, r: 5.75, fill: BLOCK, ring: 3.5 });
  s.push({ x: 68, y: 4, w: 28, h: 28, r: 6, fill: HI });
  return s;
}

// Icône complète : fond (arrondi ou plein cadre) + logo mis à l'échelle et centré.
function iconShapes({ size, scale, rounded }) {
  const shapes = [{ x: 0, y: 0, w: size, h: size, r: rounded ? size * 0.225 : 0, fill: BG }];
  const k = (size * scale) / 100;
  const off = (size - size * scale) / 2;
  for (const s of logoShapes())
    shapes.push({ ...s, x: off + s.x * k, y: off + s.y * k, w: s.w * k, h: s.h * k, r: s.r * k, ring: s.ring && s.ring * k });
  return shapes;
}

const inRR = (px, py, s) => {
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  const ax = Math.abs(px - cx);
  const ay = Math.abs(py - cy);
  if (ax > s.w / 2 || ay > s.h / 2) return false;
  const dx = Math.max(ax - (s.w / 2 - s.r), 0);
  const dy = Math.max(ay - (s.h / 2 - s.r), 0);
  return dx * dx + dy * dy <= s.r * s.r;
};
const inside = (px, py, s) => {
  if (!inRR(px, py, s)) return false;
  if (!s.ring) return true;
  const inner = { x: s.x + s.ring, y: s.y + s.ring, w: s.w - 2 * s.ring, h: s.h - 2 * s.ring, r: Math.max(0, s.r - s.ring) };
  return !inRR(px, py, inner);
};
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function raster(size, shapes) {
  const SS = 4;
  const px = Buffer.alloc(size * size * 4);
  const cols = shapes.map((s) => hex(s.fill));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const fx = x + (sx + 0.5) / SS;
          const fy = y + (sy + 0.5) / SS;
          for (let i = shapes.length - 1; i >= 0; i--)
            if (inside(fx, fy, shapes[i])) {
              r += cols[i][0];
              g += cols[i][1];
              b += cols[i][2];
              a += 1;
              break;
            }
        }
      const o = (y * size + x) * 4;
      const n = SS * SS;
      if (a) {
        px[o] = Math.round(r / a);
        px[o + 1] = Math.round(g / a);
        px[o + 2] = Math.round(b / a);
      }
      px[o + 3] = Math.round((a / n) * 255);
    }
  return px;
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = t[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
})();
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(CRC(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const make = (name, size, opts) => {
  writeFileSync(join(OUT, name), png(size, raster(size, iconShapes({ size, ...opts }))));
  console.log('écrit', name);
};
make('icon-192.png', 192, { scale: 0.68, rounded: true });
make('icon-512.png', 512, { scale: 0.68, rounded: true });
make('icon-maskable-512.png', 512, { scale: 0.54, rounded: false });
make('apple-touch-icon.png', 180, { scale: 0.62, rounded: false });

// SVG : le logo seul (transparent) et l'icône (fond arrondi), mêmes proportions que les PNG.
const svgShapes = (shapes) =>
  shapes
    .map((s) =>
      s.ring
        ? `<rect x="${+(s.x + s.ring / 2).toFixed(2)}" y="${+(s.y + s.ring / 2).toFixed(2)}" width="${+(s.w - s.ring).toFixed(2)}" height="${+(s.h - s.ring).toFixed(2)}" rx="${+(s.r - s.ring / 2).toFixed(2)}" fill="none" stroke="${s.fill}" stroke-width="${+s.ring.toFixed(2)}"/>`
        : `<rect x="${+s.x.toFixed(2)}" y="${+s.y.toFixed(2)}" width="${+s.w.toFixed(2)}" height="${+s.h.toFixed(2)}" rx="${+s.r.toFixed(2)}" fill="${s.fill}"/>`
    )
    .join('\n  ');
writeFileSync(join(OUT, 'logo.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n  ${svgShapes(logoShapes())}\n</svg>\n`);
writeFileSync(join(OUT, 'icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">\n  ${svgShapes(iconShapes({ size: 512, scale: 0.68, rounded: true }))}\n</svg>\n`);
console.log('écrit logo.svg, icon.svg');
