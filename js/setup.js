// Création guidée : un parcours court à l'ouverture d'une grille vide.
// 1 objectif (+ date + signe de réussite), 2 pourquoi, 3 les piliers (de 1 à 8, un par un).
// Les actions s'ajoutent ensuite dans la Grille, pilier par pilier.
// On peut le quitter à tout moment : ce qui est écrit est gardé.
// Une mini-grille en haut se remplit sous les yeux : objectif, piliers, actions.
import * as store from './store.js';
import { t, getLang, fmtDate } from './i18n.js';
import { POS } from './model.js';
import { esc, rich } from './util.js';
import { icon, logo } from './icons.js';
import { guideGoal, guideQ, guidePillarNames } from './guide.js';
import { composeHTML, mountCompose } from './compose.js';
import { paulGrid } from './paul.js';
import { stillBackdrop } from './backdrop.js';

// Ce qui doit rester lisible sur le fond : la trame s'efface autour.
const READ = '.tour-top, .su-lead, .cmp, .su-body textarea, .su-body input, .su-date, .su-ex, .su-chips li, .su-uw small';
const calm = () => dlg && stillBackdrop(dlg, READ, 600); // après l'entrée animée (0,45 s)

const STEPS = 3;
const PAUL_DATE = '2027-06-30';
const PAUL = {
  en: {
    sign: 'my name will top the end-of-year ranking.',
    why: 'Choose my master’s, and make my parents proud.',
  },
  fr: {
    sign: 'mon nom sera en tête du classement de fin d’année.',
    why: 'Choisir mon master, et rendre fiers mes parents.',
  },
  es: {
    sign: 'mi nombre encabezará la clasificación de fin de curso.',
    why: 'Elegir mi máster y que mis padres estén orgullosos.',
  },
};

let dlg;
let step = 0;
let hooks;
let paul;
let comp = null; // zone d'écriture des piliers
let closedOnce = false; // fermé pendant cette visite : on ne le rouvre plus de soi-même
let mini = null; // état précédent de la mini-grille, pour n'animer que ce qui change

const P = () => PAUL[getLang()] || PAUL.en;
const ex = (txt) => `<p class="su-ex">${icon('user')}<span><b>Paul</b> · ${esc(txt)}</span></p>`;
const hasAction = (p) => p.actions.some((a) => a.t.trim());
const named = (g) => g.pillars.filter((p) => p.name.trim()).length;

// La grille est entièrement vide (rien d'écrit nulle part).
export function gridIsBlank(g) {
  return !g.goal.trim() && !g.sign.trim() && !g.why.trim() && g.pillars.every((p) => !p.name.trim() && !hasAction(p));
}
// Le parcours reste proposé tant qu'il n'y a ni objectif ni pilier.
export const setupUnfinished = (g) => !g.goal.trim() || !named(g);
export const setupAuto = () => !closedOnce;

export function initSetup(h) {
  hooks = h;
  dlg = document.createElement('dialog');
  dlg.className = 'tour setup';
  dlg.id = 'setup';
  dlg.setAttribute('aria-labelledby', 'su-t');
  document.body.appendChild(dlg);
  dlg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
    const k = b.dataset.k;
    if (k === 'next') go(step + 1);
    else if (k === 'back') go(step - 1);
    else if (k === 'add') addPillar();
    else if (k === 'later' || k === 'done') close(k);
    else if (k === 'su-p') hooks.edit({ kind: 'pillar', p: +b.dataset.p });
  });
  // Chaque champ s'enregistre dès qu'on le quitte.
  dlg.addEventListener('change', (e) => saveField(e.target));
  // Champ date : « Pour quand ? » centré tant qu'aucune date n'est choisie ; un toucher ouvre le calendrier.
  dlg.addEventListener('input', (e) => {
    if (e.target.type === 'date') e.target.parentElement.classList.toggle('empty', !e.target.value);
  });
  dlg.addEventListener('click', (e) => {
    const d = e.target.closest('.su-date input');
    if (d && d.showPicker) {
      try {
        d.showPicker();
      } catch (err) {}
    }
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('input')) {
      e.preventDefault();
      const all = [...dlg.querySelectorAll('input:not([disabled]),textarea')];
      const nx = all[all.indexOf(e.target) + 1];
      nx ? nx.focus() : go(step + 1);
    }
  });
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    close('later');
  });
  // Un pilier modifié ou supprimé depuis la feuille d'édition : on met la liste à jour.
  store.subscribe(() => {
    if (dlg.open && step === 2) paintPillars();
    if (dlg.open) paintMini();
  });
}

export function openSetup() {
  if (!dlg || dlg.open) return;
  paul = paulGrid(getLang());
  const g = store.data().grid;
  // On reprend là où il manque quelque chose.
  step = !g.goal.trim() ? 0 : 2;
  mini = null;
  paint();
  dlg.showModal();
}
export function refreshSetup() {
  if (dlg && dlg.open) {
    saveAll();
    paul = paulGrid(getLang());
    paint();
  }
}

function close(how) {
  saveAll();
  if (how === 'done' && comp && comp.value()) store.addPillar(comp.value());
  closedOnce = true;
  comp = null;
  dlg.close();
  hooks.onClose(how);
}

function go(n) {
  saveAll();
  step = Math.max(0, Math.min(STEPS - 1, n));
  paint();
}

function saveField(el) {
  const f = el.dataset && el.dataset.f;
  if (!f) return;
  const g = store.data().grid;
  const v = el.value.trim() ? el.value : '';
  if (f === 'goal') {
    if (g.goal !== v) store.setGoal(v.slice(0, 200));
  } else if (f === 'date' || f === 'sign' || f === 'why') {
    if (g[f] !== v) store.setGoalMeta(f, v.slice(0, f === 'why' ? 300 : 200));
  }
}
const saveAll = () => dlg && dlg.querySelectorAll('[data-f]').forEach(saveField);

function addPillar() {
  if (!comp) return;
  const v = comp.value();
  if (!v) return comp.ta.focus();
  if (store.addPillar(v) < 0) return;
  paintPillars(true);
}

// Consignes de la zone des piliers : questions clés, question du prochain pilier, idées de Paul.
function pillarHints(g) {
  const nx = g.pillars.findIndex((p) => !p.name.trim());
  const ideas = paul.pillars.map((p) => ({ t: `Paul · ${p.name}`, ex: true }));
  const names = guidePillarNames().map((n) => ({ t: n, ex: true }));
  const out = [t('su.key1'), t('su.key2')];
  if (nx >= 0) out.push(guideQ(nx));
  for (let i = 0; i < 4; i++) out.push(ideas[(i * 3 + named(g)) % 8], names[(i * 3 + 1 + named(g)) % 8]);
  return out;
}

// La liste des piliers et la zone d'écriture (redessinées sans toucher au reste de l'étape).
function paintPillars(added = false) {
  const w = dlg.querySelector('#su-pw');
  if (!w) return;
  const g = store.data().grid;
  const n = named(g);
  const full = n >= 8;
  const chips = g.pillars
    .map((p, i) => (p.name.trim() ? `<li><button type="button" class="su-chip" data-k="su-p" data-p="${i}" aria-label="${esc(t('ed.pillarTitle', i + 1))} · ${esc(p.name)}">${esc(p.name)}${icon('note')}</button></li>` : ''))
    .join('');
  w.innerHTML = `${full ? '' : `<div class="su-add">${composeHTML({ id: 'su-px', max: 80, rows: 2, label: t('su.pillarsL').replace(/\*/g, '') })}<button type="button" class="btn primary su-addb" data-k="add">${icon('plus')}${t('su.add')}</button></div>`}
    <ul class="su-chips">${chips}</ul>`;
  comp = full ? null : mountCompose(w, pillarHints(g), { onEnter: addPillar });
  const nb = dlg.querySelector('[data-k="done"]');
  if (nb) nb.disabled = !n;
  calm();
  if (added) {
    const last = [...w.querySelectorAll('.su-chip')].pop();
    if (last) last.classList.add('pop');
    if (comp) comp.ta.focus({ preventScroll: true });
  }
}

// Mini-grille 9 × 9 : cubes gris ; l'objectif écrit devient un contour blanc, un pilier un cube
// blanc plein, une action un cube plus discret. Chaque changement rebondit brièvement.
function paintMini() {
  const w = dlg.querySelector('.su-mini');
  if (!w) return;
  const g = store.data().grid;
  const st = [];
  for (let b = 0; b < 9; b++)
    for (let c = 0; c < 9; c++) {
      let k = '';
      if (b === 4 && c === 4) k = g.goal.trim() ? 'g' : '';
      else if (b === 4 || c === 4) k = g.pillars[POS.indexOf(b === 4 ? c : b)].name.trim() ? 'p' : '';
      else k = g.pillars[POS.indexOf(b)].actions[POS.indexOf(c)].t.trim() ? 'a' : '';
      st.push(k);
    }
  const prev = mini;
  mini = st;
  if (!w.children.length)
    w.innerHTML = Array.from({ length: 9 }, (_, b) => `<span>${Array.from({ length: 9 }, () => '<i></i>').join('')}</span>`).join('');
  const cells = w.querySelectorAll('i');
  st.forEach((k, i) => {
    const el = cells[i];
    el.className = k;
    if (prev && k && prev[i] !== k) {
      el.classList.remove('pop');
      el.getBoundingClientRect();
      el.classList.add('pop');
    }
  });
}

function body(g) {
  const L = P();
  if (step === 0)
    return `<p id="su-t" class="su-lead">${rich(t('su.goalL'))}</p>
      <textarea data-f="goal" rows="2" maxlength="200" placeholder="${esc(guideGoal())}">${esc(g.goal)}</textarea>
      ${ex(paul.goal)}
      <label class="su-date${g.date ? '' : ' empty'}"><input type="date" data-f="date" value="${esc(g.date)}" aria-label="${esc(t('su.date'))}"><span aria-hidden="true">${t('su.date')}</span></label>
      <input type="text" class="su-c" data-f="sign" maxlength="200" value="${esc(g.sign)}" placeholder="${esc(t('su.sign'))}" aria-label="${esc(t('su.sign'))}">
      ${ex(`${fmtDate(PAUL_DATE, { month: 'long', year: 'numeric' })} · ${L.sign}`)}`;
  if (step === 1)
    return `<p id="su-t" class="su-lead">${rich(t('su.whyL'))}</p>
      <input type="text" data-f="why" maxlength="300" value="${esc(g.why)}" aria-labelledby="su-t">
      ${ex(L.why)}
      <div class="su-logo">${logo('loop slow')}</div>`;
  return `<p id="su-t" class="su-lead">${rich(t('su.pillarsL'))}</p>
    <div id="su-pw" class="su-pw"></div>`;
}

function nav() {
  if (step === 0)
    // « Je ne sais pas encore quoi viser » : visible mais pas encore branché (un toucher ne fait rien).
    return `<div class="su-uw"><button class="btn primary su-unsure-b" type="button" aria-disabled="true" aria-describedby="su-wip">${t('su.unsure')}</button><small id="su-wip">Work in progress</small></div>
      <button class="btn primary" data-k="next">${t('su.next')}${icon('right')}</button>`;
  const back = `<button class="btn ghost" data-k="back">${t('su.back')}</button>`;
  if (step === STEPS - 1) return `${back}<button class="btn primary" data-k="done">${t('su.continue')}${icon('right')}</button>`;
  return `${back}<button class="btn primary" data-k="next">${t('su.next')}${icon('right')}</button>`;
}

function paint() {
  const g = store.data().grid;
  const dots = Array.from({ length: STEPS }, (_, i) => `<i class="${i === step ? 'on' : i < step ? 'past' : ''}"></i>`).join('');
  comp = null;
  dlg.innerHTML = `<div class="tour-in su-in">
    <header class="tour-top"><span class="dots" aria-hidden="true">${dots}</span><span class="su-mini" aria-hidden="true"></span><button class="link" data-k="later">${t('su.later')}</button></header>
    <div class="su-body enter">${body(g)}</div>
    <div class="tour-nav${step === 0 ? ' su-nav0' : ''}">${nav()}</div>
  </div>`;
  paintMini();
  if (step === 2) paintPillars();
  calm();
  const first = dlg.querySelector('.su-body textarea, .su-body input');
  if (first && !matchMedia('(pointer: coarse)').matches) first.focus({ preventScroll: true });
  else dlg.querySelector('.tour-nav .btn.primary:not([aria-disabled])').focus({ preventScroll: true });
}
