// Icônes en SVG inline (traits de 1,75 px, couleur héritée).
const P = {
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  menu: '<circle cx="12" cy="5.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18.5" r="1.3"/>',
  today: '<rect x="4" y="5" width="16" height="15" rx="3.5"/><path d="M4 10h16M9 3v4M15 3v4"/><path d="M9 14.5l2 2 4-4"/>',
  grid: '<rect x="3.5" y="3.5" width="5" height="5" rx="1.3"/><rect x="9.5" y="3.5" width="5" height="5" rx="1.3"/><rect x="15.5" y="3.5" width="5" height="5" rx="1.3"/><rect x="3.5" y="9.5" width="5" height="5" rx="1.3"/><rect x="9.5" y="9.5" width="5" height="5" rx="1.3"/><rect x="15.5" y="9.5" width="5" height="5" rx="1.3"/><rect x="3.5" y="15.5" width="5" height="5" rx="1.3"/><rect x="9.5" y="15.5" width="5" height="5" rx="1.3"/><rect x="15.5" y="15.5" width="5" height="5" rx="1.3"/>',
  progress: '<path d="M4 19h16"/><path d="M5 15l4.5-4.5 3.5 3 6-6.5"/><path d="M15 7h4v4"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
  replay: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4 4v4.5h4.5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".6"/>',
  note: '<path d="M5 19h3.5L18.5 9a2.1 2.1 0 0 0-3-3L5.5 16v3z"/><path d="M14 7.5l2.5 2.5"/>',
  pillars: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9.4 4v16M14.6 4v16M4 9.4h16M4 14.6h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>',
  // « user-round », bibliothèque Lucide (licence ISC).
  user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  flame: '<path d="M12 21c-3.6 0-6-2.5-6-5.8 0-3.5 2.7-5.4 3.6-8.7.2-.7 1-.9 1.4-.3 1 1.4 1.4 3 1.4 4.3 0 0 1-1 1.3-2.3.1-.5.8-.7 1.1-.2C16.4 9.9 18 12.4 18 15.2 18 18.5 15.6 21 12 21z"/>',
};

// Le logo : grille 3×3, bloc central creux, bloc en haut à droite plus gras et plus clair.
// Les 9 blocs sont rangés dans l'ordre d'apparition de l'animation (sens des aiguilles d'une
// montre depuis le haut à gauche, puis le centre, puis le bloc clair) : --i donne le décalage.
// cls : 'anim' (apparition une fois), 'loop' (indicateur d'attente, en boucle) ou rien (fixe).
const B = [[6, 6], [38, 6], [70, 38], [70, 70], [38, 70], [6, 70], [6, 38]];
export function logo(cls = 'anim') {
  return `<svg class="logo${cls ? ' ' + cls : ''}" viewBox="0 0 100 100" aria-hidden="true">${B.map(([x, y], i) => `<rect class="lg-b" x="${x}" y="${y}" width="24" height="24" rx="5" style="--i:${i}"/>`).join('')}<rect class="lg-c" x="39.75" y="39.75" width="20.5" height="20.5" rx="4" fill="none" stroke-width="3.5" style="--i:7"/><rect class="lg-h" x="68" y="4" width="28" height="28" rx="6" style="--i:8"/></svg>`;
}

export function icon(name) {
  if (name === 'logo') return logo();
  const fill = name === 'menu';
  return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" ${fill ? 'fill="currentColor" stroke="none"' : 'fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"'}>${P[name] || ''}</svg>`;
}
