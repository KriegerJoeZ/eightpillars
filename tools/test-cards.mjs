// Tests du moteur des cartes, en simulant des semaines. Lancer : node tools/test-cards.mjs
import { normGrid, idOf } from '../js/model.js';
import { initCards, sync, pieceState, draw, BONUS, RARITIES, mondayOf, normCards } from '../js/cards.js';
import { ART, ART_BY_ID } from '../js/catalog.js';
import { shiftDay, prng } from '../js/util.js';

let fails = 0;
const ok = (cond, msg) => {
  console.log((cond ? '  ok  ' : '  ÉCHEC ') + msg);
  if (!cond) fails++;
};

const MON = '2026-11-30'; // un lundi
ok(mondayOf('2026-12-06') === MON && mondayOf(MON) === MON && mondayOf('2026-12-03') === MON, 'lundi de la semaine');

// Grille : pilier 0 complet, action 0 les lundi/mercredi/vendredi, les autres tous les jours.
function makeData(start = MON) {
  const g = { goal: 'x', pillars: [] };
  for (let p = 0; p < 8; p++)
    g.pillars.push({ name: 'P' + p, actions: Array.from({ length: 8 }, (_, a) => ({ t: p === 0 ? `a${a}` : '', d: a === 0 ? [1, 3, 5] : [0, 1, 2, 3, 4, 5, 6] })) });
  const d = { grid: normGrid(g), days: {}, clicks: [] };
  d.cards = initCards(start);
  return d;
}
const tickAll = (d, date, ids) => {
  d.days[date] = { planned: ids.slice(), done: ids.slice(), note: '' };
};
const doDay = (d, date, done, planned) => {
  d.days[date] = { planned, done, note: '' };
};
const pillar0 = (date) => {
  const wd = new Date(date + 'T12:00').getDay();
  return Array.from({ length: 8 }, (_, a) => idOf(0, a)).filter((id) => id !== 'p0a0' || [1, 3, 5].includes(wd));
};

console.log('Flou dégressif et morceau gagné');
{
  const rng = prng(1);
  const d = makeData();
  sync(d, MON, rng);
  ok(!!d.cards.pillars[0].img, 'une image est tirée pour le pilier suivi');
  ok(!d.cards.pillars[1].img, 'pas d’image pour un pilier vide');
  let s = pieceState(d, 0, 0, MON);
  ok(s.n === 3 && s.k === 0 && s.blur === 1, 'lundi matin : 3 étapes, flou maximal');
  doDay(d, MON, ['p0a0'], pillar0(MON));
  sync(d, MON, rng);
  const b1 = pieceState(d, 0, 0, MON).blur;
  doDay(d, '2026-12-02', ['p0a0'], pillar0('2026-12-02'));
  sync(d, '2026-12-02', rng);
  const s2 = pieceState(d, 0, 0, '2026-12-02');
  ok(b1 < 1 && s2.blur < b1 && s2.blur > 0 && !s2.won, `flou dégressif (${b1.toFixed(2)} → ${s2.blur.toFixed(2)}), jamais net avant la dernière`);
  doDay(d, '2026-12-04', ['p0a0'], pillar0('2026-12-04'));
  const ev = sync(d, '2026-12-04', rng);
  ok(pieceState(d, 0, 0, '2026-12-04').won && ev.some((e) => e.k === 'piece' && e.a === 0), 'dernière occurrence faite : morceau gagné');
  d.days['2026-12-04'].done = [];
  sync(d, '2026-12-04', rng);
  ok(!pieceState(d, 0, 0, '2026-12-04').won, 'décoché dans la même semaine : le morceau repart');
  d.days['2026-12-04'].done = ['p0a0'];
  sync(d, '2026-12-04', rng);
  sync(d, '2026-12-08', rng); // semaine suivante
  ok(d.cards.pillars[0].won[0] === MON, 'semaine close : morceau gagné pour de bon');
  ok(d.cards.pillars[0].missed, 'les autres actions ratées : semaine marquée ratée');
  ok(!d.cards.pillars[0].won[1], 'action 1 ratée : morceau non gagné');
  const s3 = pieceState(d, 0, 1, '2026-12-08');
  ok(s3.k === 0 && s3.blur === 1, 'la semaine suivante, le morceau raté redevient flou');
}

console.log('Action sans jour');
{
  const d = makeData();
  d.grid.pillars[0].actions[5].d = [];
  sync(d, MON, prng(2));
  ok(pieceState(d, 0, 5, MON).idle, 'action non suivie : rien à gagner');
  for (let i = 0; i < 7; i++) tickAll(d, shiftDay(MON, i), pillar0(shiftDay(MON, i)).filter((id) => id !== 'p0a5'));
  sync(d, '2026-12-07', prng(2));
  ok(!d.cards.pillars[0].won[5], 'semaine parfaite mais action sans jour : morceau non gagné');
}

console.log('Carte complète, bonus, nouvelle image');
{
  const rng = prng(3);
  const d = makeData();
  sync(d, MON, rng);
  const first = d.cards.pillars[0].img;
  let ev = [];
  for (let i = 0; i < 7; i++) {
    const date = shiftDay(MON, i);
    tickAll(d, date, pillar0(date));
    ev = ev.concat(sync(d, date, rng));
  }
  ok(d.cards.owned.length === 1 && d.cards.owned[0].id === first, 'semaine parfaite : la carte entre dans la collection');
  ok(d.cards.owned[0].perfect && d.cards.pillars[0].bonus === 1, 'sans semaine ratée : bonus de rareté niveau 1');
  ok(ev.some((e) => e.k === 'card') && ev.some((e) => e.k === 'draw'), 'événements carte + nouveau tirage');
  ok(d.cards.pillars[0].img && d.cards.pillars[0].img !== first && d.cards.pillars[0].won.every((w) => !w), 'une nouvelle image démarre, morceaux remis à zéro');
}

console.log('Perte après deux semaines négatives');
{
  const rng = prng(4);
  const d = makeData();
  sync(d, MON, rng);
  for (let i = 0; i < 7; i++) tickAll(d, shiftDay(MON, i), pillar0(shiftDay(MON, i)));
  sync(d, shiftDay(MON, 6), rng);
  const card = d.cards.owned[0].id;
  // Deux semaines où l'on ouvre l'appli sans rien faire : journées comptées, score négatif.
  for (let i = 7; i < 14; i++) doDay(d, shiftDay(MON, i), [], pillar0(shiftDay(MON, i)));
  sync(d, shiftDay(MON, 14), rng);
  ok(d.cards.owned.length === 1 && d.cards.pillars[0].neg === 1, 'une semaine négative : avertissement, carte gardée');
  for (let i = 14; i < 21; i++) doDay(d, shiftDay(MON, i), [], pillar0(shiftDay(MON, i)));
  const ev = sync(d, shiftDay(MON, 21), rng);
  ok(d.cards.owned.length === 0 && ev.some((e) => e.k === 'lost' && e.id === card), 'deux semaines négatives : la dernière carte est perdue');
  ok(d.cards.log.some((e) => e.k === 'lost' && e.id === card), 'la perte est notée dans l’historique');
  ok(d.cards.pillars[0].neg === 0, 'le compteur repart à zéro');
}

console.log('Tirage sans doublons et chances');
{
  const c = initCards(MON);
  c.owned = ART.slice(0, 44).map((a) => ({ id: a.id, p: 0, at: MON, perfect: false }));
  c.pillars[1].img = ART[44].id;
  const seen = new Set();
  const rng = prng(5);
  for (let i = 0; i < 500; i++) seen.add(draw(c, 0, rng));
  const owned = new Set(c.owned.map((x) => x.id));
  ok([...seen].every((id) => id && !owned.has(id) && id !== ART[44].id), `jamais une carte possédée ni l’image d’un autre pilier (${seen.size} possibles)`);
  c.owned = ART.map((a) => ({ id: a.id, p: 0, at: MON, perfect: false }));
  c.pillars[1].img = null;
  ok(draw(c, 0, rng) === null, 'tout collectionné : plus de tirage');
  for (let lvl = 0; lvl < 3; lvl++) {
    const cc = initCards(MON);
    cc.pillars[0].bonus = lvl;
    const n = { common: 0, rare: 0, epic: 0, legendary: 0 };
    const r = prng(10 + lvl);
    const N = 40000;
    for (let i = 0; i < N; i++) n[ART_BY_ID[draw(cc, 0, r)].rarity]++;
    const pct = RARITIES.map((k) => Math.round((n[k] / N) * 100));
    ok(pct.every((v, i) => Math.abs(v - BONUS[lvl][i]) <= 1), `bonus ${lvl} : ${pct.join(' / ')} % (attendu ${BONUS[lvl].join(' / ')})`);
  }
}

console.log('Import et normalisation');
{
  ok(normCards(null) === null && normCards({}) === null, 'ancien format sans cartes : null');
  const d = makeData();
  sync(d, MON, prng(6));
  const back = normCards(JSON.parse(JSON.stringify(d.cards)));
  ok(JSON.stringify(back) === JSON.stringify(d.cards), 'aller-retour JSON identique');
  const bad = JSON.parse(JSON.stringify(d.cards));
  bad.owned = [{ id: 'inconnu', p: 0 }, { id: ART[0].id, p: 9 }];
  ok(normCards(bad).owned.length === 0, 'cartes invalides écartées');
}

console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
process.exit(fails ? 1 : 0);
