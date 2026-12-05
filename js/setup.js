// Création guidée : un parcours court à l'ouverture d'une grille vide.
// 1 objectif (+ date + signe de réussite), 2 pourquoi, 3 les 8 piliers, 4 une action par pilier, 5 départ.
// On peut le quitter à tout moment : ce qui est écrit est gardé, le reste se complète dans la Grille.
// Paul sert d'exemple à chaque étape (sa réponse en petit), plutôt que de longues consignes.
import * as store from './store.js';
import { t, getLang, fmtDate } from './i18n.js';
import { ALL_DAYS } from './model.js';
import { esc } from './util.js';
import { icon } from './icons.js';
import { guideGoal, guideQ } from './guide.js';
import { paulGrid } from './paul.js';

const STEPS = 5;
const PAUL_DATE = '2027-06-30';
const PAUL = {
  en: {
    sign: 'my name will top the end-of-year ranking.',
    why: 'Choose my master’s, and make my parents proud.',
    acts: [
      'When I get home from class, I review the day’s lectures.',
      'When I sit at my desk, I do 10 exercises.',
      'When it’s 10:45 pm, I go to bed.',
      'When I wake up, I meditate for 10 minutes.',
      'When I enter the lecture hall, I sit in the front row.',
      'When I take the bus, I play a Spanish podcast.',
      'When it’s Wednesday, I join the study group.',
      'When I finish dinner, I pack my bag.',
    ],
  },
  fr: {
    sign: 'mon nom sera en tête du classement de fin d’année.',
    why: 'Choisir mon master, et rendre fiers mes parents.',
    acts: [
      'Quand je rentre de cours, je relis le cours du jour.',
      'Quand je m’assois au bureau, je fais 10 exercices.',
      'Quand il est 22 h 45, je vais me coucher.',
      'Quand je me réveille, je médite 10 minutes.',
      'Quand j’entre en amphi, je m’assois au premier rang.',
      'Quand je prends le bus, j’écoute un podcast en anglais.',
      'Quand c’est mercredi, je vais au groupe de révision.',
      'Quand je finis de dîner, je prépare mon sac.',
    ],
  },
  es: {
    sign: 'mi nombre encabezará la clasificación de fin de curso.',
    why: 'Elegir mi máster y que mis padres estén orgullosos.',
    acts: [
      'Cuando vuelvo de clase, repaso los apuntes del día.',
      'Cuando me siento al escritorio, hago 10 ejercicios.',
      'Cuando son las 22:45, me voy a la cama.',
      'Cuando me despierto, medito 10 minutos.',
      'Cuando entro en clase, me siento en primera fila.',
      'Cuando cojo el autobús, escucho un podcast en inglés.',
      'Cuando es miércoles, voy al grupo de estudio.',
      'Cuando termino de cenar, preparo la mochila.',
    ],
  },
};

let dlg;
let step = 0;
let hooks;
let paul;
let closedOnce = false; // fermé pendant cette visite : on ne le rouvre plus de soi-même

const P = () => PAUL[getLang()] || PAUL.en;
const ex = (txt) => `<p class="su-ex">${icon('user')}<span><b>Paul</b> · ${esc(txt)}</span></p>`;
const hasAction = (p) => p.actions.some((a) => a.t.trim());

// La grille est entièrement vide (rien d'écrit nulle part).
export function gridIsBlank(g) {
  return !g.goal.trim() && !g.sign.trim() && !g.why.trim() && g.pillars.every((p) => !p.name.trim() && !hasAction(p));
}
// Le parcours n'est pas fini tant qu'un pilier n'a aucune action.
export const setupUnfinished = (g) => g.pillars.some((p) => !hasAction(p));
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
    if (!b || b.disabled) return;
    const k = b.dataset.k;
    if (k === 'next') go(step + 1);
    else if (k === 'back') go(step - 1);
    else if (k === 'later' || k === 'done') close(k);
  });
  // Chaque champ s'enregistre dès qu'on le quitte.
  dlg.addEventListener('change', (e) => saveField(e.target));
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
}

export function openSetup() {
  if (!dlg || dlg.open) return;
  paul = paulGrid(getLang());
  const g = store.data().grid;
  // On reprend là où il manque quelque chose.
  step = !g.goal.trim() ? 0 : g.pillars.every((p) => p.name.trim()) ? 3 : 2;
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
  closedOnce = true;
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
  } else if (f === 'pillar') {
    const p = +el.dataset.p;
    if (g.pillars[p].name !== v) store.setPillar(p, v.slice(0, 80));
  } else if (f === 'action') {
    const p = +el.dataset.p;
    const a = slotOf(g.pillars[p]);
    const x = g.pillars[p].actions[a];
    if (x.t !== v) store.setAction(p, a, v.slice(0, 160), x.t.trim() ? x.d : ALL_DAYS);
  }
}
const saveAll = () => dlg && dlg.querySelectorAll('[data-f]').forEach(saveField);
// La case d'action modifiée ici : la première déjà remplie, sinon la première.
const slotOf = (p) => Math.max(0, p.actions.findIndex((a) => a.t.trim()));

const pname = (g, p) => g.pillars[p].name.trim() || t('grid.pillar', p + 1);

function body(g) {
  const L = P();
  if (step === 0)
    return `<h2 id="su-t" class="su-q">${t('su.goalQ')}</h2>
      <textarea data-f="goal" rows="2" maxlength="200" placeholder="${esc(guideGoal())}">${esc(g.goal)}</textarea>
      ${ex(paul.goal)}
      <label class="su-l">${t('su.date')}<input type="date" data-f="date" value="${esc(g.date)}"></label>
      <label class="su-l">${t('su.sign')}<input type="text" data-f="sign" maxlength="200" value="${esc(g.sign)}"></label>
      ${ex(`${fmtDate(PAUL_DATE, { month: 'long', year: 'numeric' })} · ${L.sign}`)}
      <div class="su-unsure"><button class="btn ghost" type="button" disabled aria-describedby="su-wip">${t('su.unsure')}</button><small id="su-wip" class="muted">Work in progress</small></div>`;
  if (step === 1)
    return `<h2 id="su-t" class="su-q">${t('su.whyQ')}</h2>
      <input type="text" data-f="why" maxlength="300" value="${esc(g.why)}" aria-labelledby="su-t">
      ${ex(L.why)}`;
  if (step === 2)
    return `<h2 id="su-t" class="su-q">${t('su.pillarsT')}</h2>
      <ul class="su-keys"><li>${t('su.key1')}</li><li>${t('su.key2')}</li></ul>
      <ol class="su-list">${g.pillars
        .map(
          (p, i) => `<li><input type="text" data-f="pillar" data-p="${i}" maxlength="80" value="${esc(p.name)}" placeholder="${esc(guideQ(i))}" aria-label="${esc(t('grid.pillar', i + 1))}">
          <small class="su-pe">${icon('user')}${esc(paul.pillars[i].name)}</small></li>`
        )
        .join('')}</ol>`;
  if (step === 3)
    return `<h2 id="su-t" class="su-q">${t('su.actT')}</h2>
      <p class="su-form">${t('su.actForm')}</p>
      <p class="su-test"><strong>${t('su.test')}</strong><small class="muted">${t('su.testSub')}</small></p>
      <ol class="su-list">${g.pillars
        .map(
          (p, i) => `<li><span class="su-pn">${esc(pname(g, i))}</span><input type="text" data-f="action" data-p="${i}" maxlength="160" value="${esc(p.actions[slotOf(p)].t)}" placeholder="${esc(t('su.actPh'))}" aria-label="${esc(pname(g, i))}">
          <small class="su-pe">${icon('user')}${esc(L.acts[i])}</small></li>`
        )
        .join('')}</ol>`;
  const missing = g.pillars.map((p, i) => (hasAction(p) ? null : pname(g, i))).filter(Boolean);
  return `<div class="su-end">${icon('logo')}<h2 id="su-t" class="su-q">${t('su.endT')}</h2>
    <p>${t('su.end')}</p>
    <p class="${missing.length ? 'muted' : 'su-ok'}">${missing.length ? esc(t('su.missing', missing.join(', '))) : t('su.ready')}</p></div>`;
}

function paint() {
  const g = store.data().grid;
  const dots = Array.from({ length: STEPS }, (_, i) => `<i class="${i === step ? 'on' : i < step ? 'past' : ''}"></i>`).join('');
  const last = step === STEPS - 1;
  dlg.innerHTML = `<div class="tour-in su-in">
    <header class="tour-top"><span class="dots" aria-hidden="true">${dots}</span>${last ? '' : `<button class="link" data-k="later">${t('su.later')}</button>`}</header>
    <div class="su-body enter">${body(g)}</div>
    <div class="tour-nav">${step > 0 ? `<button class="btn ghost" data-k="back">${t('su.back')}</button>` : '<span></span>'}${
      last ? `<button class="btn primary" data-k="done">${t('su.go')}</button>` : `<button class="btn primary" data-k="next">${t('su.next')}${icon('right')}</button>`
    }</div>
  </div>`;
  const first = dlg.querySelector('.su-body textarea, .su-body input');
  if (first && !matchMedia('(pointer: coarse)').matches) first.focus({ preventScroll: true });
  else dlg.querySelector('.btn.primary').focus({ preventScroll: true });
}
