// Tests de l'ajout et de la suppression dans la grille. Lancer : node tools/test-grid-edit.mjs
import { normGrid, idOf, firstFreePillar, firstFreeAction, removeAction, removePillar, pillarHasHistory, dayView, exportPayload, parseImport, normDays, series } from '../js/model.js';
import { initCards, sync, freshPillar, normCards, pieceState } from '../js/cards.js';
import { shiftDay } from '../js/util.js';

let fails = 0;
const ok = (cond, msg) => {
  console.log((cond ? '  ok  ' : '  ÉCHEC ') + msg);
  if (!cond) fails++;
};

const MON = '2026-11-30';
const TODAY = '2026-12-05';
// Piliers 0 à 2 remplis (3 actions chacun), le reste vide.
const g = { goal: 'x', pillars: [] };
for (let p = 0; p < 8; p++)
  g.pillars.push({ name: p < 3 ? 'P' + p : '', actions: Array.from({ length: 8 }, (_, a) => ({ t: p < 3 && a < 3 ? `p${p}-${a}` : '', d: [0, 1, 2, 3, 4, 5, 6] })) });
const data = { grid: normGrid(g), days: {}, clicks: [] };
data.cards = initCards(shiftDay(MON, -7));
sync(data, shiftDay(MON, -7), () => 0.3);
// Deux semaines : tout coché, sauf p1a1 manquée un jour.
const ids = [];
for (let p = 0; p < 3; p++) for (let a = 0; a < 3; a++) ids.push(idOf(p, a));
for (let i = -7; i <= 5; i++) {
  const d = shiftDay(MON, i);
  data.days[d] = { planned: ids.slice(), done: ids.filter((id) => !(id === 'p1a1' && i === 2)), note: i === 0 ? 'note' : '' };
  data.clicks.push(...ids.map((id) => ({ at: d + 'T20:00:00', d, id, x: 0.5, y: 0.5 })));
}
sync(data, TODAY, () => 0.3);
const keep = (id) => Object.keys(data.days).map((k) => [data.days[k].planned.includes(id), data.days[k].done.includes(id)].join()).join('|');
const before = { p0a0: keep('p0a0'), p2a2: keep('p2a2'), p1a0: keep('p1a0') };
const owned0 = data.cards.owned.length;

ok(firstFreePillar(data.grid) === 3, 'premier pilier libre');
ok(firstFreeAction(data.grid, 1) === 3, 'première action libre');
ok(pillarHasHistory(data, 1) && !pillarHasHistory(data, 5), 'historique d’un pilier');

// Supprimer une action : son historique part, les autres restent.
removeAction(data, 1, 1);
const hasId = (id) => Object.values(data.days).some((r) => r.planned.includes(id) || r.done.includes(id)) || data.clicks.some((c) => c.id === id);
ok(!hasId('p1a1'), 'action supprimée : plus aucune trace dans les journées ni les clics');
ok(data.grid.pillars[1].actions[1].t === '', 'action supprimée : case vide');
ok(keep('p1a0') === before.p1a0 && keep('p0a0') === before.p0a0, 'les autres actions gardent leur historique');
ok(data.days[MON].note === 'note', 'le journal est gardé');
ok(firstFreeAction(data.grid, 1) === 1, 'la place libérée est reprise en premier');

// Une nouvelle action à la même place n'hérite d'aucune coche.
data.grid.pillars[1].actions[1] = { t: 'nouvelle', d: [0, 1, 2, 3, 4, 5, 6] };
const v = dayView(data, shiftDay(TODAY, -1));
ok(!v.done.includes('p1a1') && !v.planned.includes('p1a1'), 'pas de coche héritée les jours passés');
ok(!dayView(data, TODAY).done.includes('p1a1'), 'pas de coche héritée aujourd’hui');
sync(data, TODAY, () => 0.3);
const ps = pieceState(data, 1, 1, TODAY);
ok(!ps || ps.won || ps.k === 0, 'le morceau de la nouvelle action ne compte aucune coche ancienne');

// Supprimer un pilier : actions, historique et tableau en cours partent ; les cartes gagnées restent.
data.cards.owned.push({ id: data.cards.pillars[2].img, p: 2, at: MON, perfect: true });
const owned1 = data.cards.owned.length;
removePillar(data, 2, freshPillar);
ok(data.grid.pillars[2].name === '' && data.grid.pillars[2].actions.every((a) => !a.t), 'pilier supprimé : nom et actions vides');
ok(![0, 1, 2, 3, 4, 5, 6, 7].some((a) => hasId(idOf(2, a))), 'pilier supprimé : aucune trace p2a*');
ok(!data.cards.pillars[2].img && data.cards.pillars[2].won.every((x) => !x), 'pilier supprimé : tableau en cours remis à zéro');
ok(data.cards.owned.length === owned1 && owned1 === owned0 + 1, 'les cartes gagnées restent dans la collection');
ok(keep('p0a0') === before.p0a0, 'pilier voisin intact');
ok(firstFreePillar(data.grid) === 2, 'la place du pilier est reprise en premier');

// Export puis import : rien ne réapparaît, rien ne se perd.
const j = JSON.parse(JSON.stringify(exportPayload(data)));
const back = parseImport(j);
const d2 = { grid: back.grid, days: normDays(back.days), clicks: back.clicks, cards: normCards(back.cards) };
ok(JSON.stringify(d2.days) === JSON.stringify(data.days), 'aller-retour export/import : journées identiques');
ok(d2.clicks.length === data.clicks.length && !d2.clicks.some((c) => c.id.startsWith('p2a')), 'aller-retour : clics identiques');
ok(JSON.stringify(d2.grid) === JSON.stringify(data.grid), 'aller-retour : grille identique');
ok(d2.cards.owned.length === data.cards.owned.length, 'aller-retour : collection identique');
ok(series(d2).length === series(data).length, 'aller-retour : courbe identique');
sync(data, TODAY, () => 0.3);
ok(!data.cards.pillars[2].img, 'un pilier vide ne reçoit pas de tableau');

console.log(fails ? `\n${fails} échec(s).` : '\nTout est bon.');
process.exit(fails ? 1 : 0);
