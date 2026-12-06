// Point d'entrée : coquille de l'appli, onglets, thème, langue, présentation, service worker.
import * as store from './store.js';
import { t, setLang, detectLang } from './i18n.js';
import { $, $$ } from './util.js';
import { icon, logo } from './icons.js';
import { renderToday, bindToday, resetToday } from './views/today.js';
import { renderGrid, bindGrid, resetGrid, openBlock } from './views/grid.js';
import { openEditor } from './editor.js';
import { renderProgress, bindProgress } from './views/progress.js';
import { initSettings, openSettings, refreshSettings, readFile } from './settings.js';
import { initTour, openTour, refreshTour, tourOpen } from './tour.js';
import { initSetup, openSetup, refreshSetup, gridIsBlank, setupAuto } from './setup.js';
import { buildPaul } from './paul.js';
import { toast } from './toast.js';
import { renderCollection, renderCredits } from './views/collection.js';
import { showCardWon, prefetchArt, currentArtIds, artTitle } from './art.js';
import { artOf } from './cards.js';
import { initBackdrop, drawBackdrop, refreshBackdrop } from './backdrop.js';

const VIEWS = ['today', 'grid', 'progress', 'collection', 'credits'];
const RENDER = { today: renderToday, grid: renderGrid, progress: renderProgress, collection: renderCollection, credits: renderCredits };
// Collection et crédits s'ouvrent depuis Progrès : c'est cet onglet qui reste allumé.
const TAB_OF = { collection: 'progress', credits: 'progress' };
let view = 'today';
let installEv = null; // invitation à installer (beforeinstallprompt), gardée pour le bouton
// iPhone et iPad : Safari ne propose jamais l'installation, le bouton explique le geste.
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const main = $('#view');

const THEME_COLORS = { dark: '#323236', light: '#e8e6e0' };
function applyTheme(th) {
  store.prefs.theme = th === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = store.prefs.theme;
  $('meta[name="theme-color"]').setAttribute('content', THEME_COLORS[store.prefs.theme]);
}

function applyLang(l) {
  setLang(l);
  document.title = 'Eight Pillars';
  $('meta[name="description"]').setAttribute('content', t('app.desc'));
}

function paintChrome() {
  $$('.tabbar [data-v]').forEach((b) => {
    const on = b.dataset.v === (TAB_OF[view] || view);
    b.setAttribute('aria-current', on ? 'page' : 'false');
    b.querySelector('.tab-l').textContent = t('tab.' + b.dataset.v);
  });
  $('#menu-btn').setAttribute('aria-label', t('menu'));
  paintInstall();
  const banner = $('#demo-banner');
  if (store.isDemo()) {
    banner.hidden = false;
    banner.innerHTML = `<span>${t('demo.banner')}</span><button class="btn sm primary" data-k="demo-exit">${t('demo.start')}</button>`;
  } else {
    banner.hidden = true;
    banner.innerHTML = '';
  }
}

function render() {
  paintChrome();
  main.dataset.view = view;
  RENDER[view](main);
  refreshBackdrop(); // le fond s'efface autour des textes de la vue
}

function go(v, { push = true } = {}) {
  if (!VIEWS.includes(v)) v = 'today';
  const changed = v !== view;
  view = v;
  if (push && location.hash !== '#' + v) history.pushState(null, '', '#' + v);
  render();
  maybeSetup();
  if (changed) {
    window.scrollTo({ top: 0 });
    main.classList.remove('swap');
    void main.offsetWidth;
    main.classList.add('swap');
  }
}

// Grille vide ouverte : la création guidée démarre d'elle-même (une fois par visite).
const blankMine = () => !store.isDemo() && gridIsBlank(store.data().grid);
function maybeSetup() {
  if (view !== 'grid' || store.isDemo() || !store.prefs.tourDone || tourOpen() || !setupAuto()) return;
  if (gridIsBlank(store.data().grid)) openSetup();
}

function leaveDemoToMine() {
  store.leaveDemo();
  resetToday();
  resetGrid();
  go(store.hasOwnData() ? 'today' : 'grid');
}

// --- démarrage ---
store.load();
applyTheme(store.prefs.theme);
applyLang(store.prefs.lang || detectLang());
initBackdrop();

$('#menu-btn').innerHTML = icon('menu');
$('#brand-mark').innerHTML = logo('');
$$('.tabbar [data-v]').forEach((b) => b.querySelector('.tab-i').insertAdjacentHTML('afterbegin', icon(b.dataset.v)));

bindToday(main, { go, rerender: render });
bindGrid(main, { rerender: render });
bindProgress(main, { rerender: render });

$('.tabbar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-v]');
  if (!b) return;
  if (b.dataset.v === view && view === 'grid') resetGrid();
  go(b.dataset.v);
});
$('#menu-btn').addEventListener('click', openSettings);
main.addEventListener('click', (e) => {
  if (e.target.closest('[data-k="setup"]')) openSetup();
});
$('#demo-banner').addEventListener('click', (e) => {
  if (e.target.closest('[data-k="demo-exit"]')) leaveDemoToMine();
});
addEventListener('popstate', () => go(location.hash.slice(1), { push: false }));

store.subscribe((kind, ev) => {
  if (kind === 'cards') return onCards(ev);
  if (kind === 'note') return;
  if (kind === 'toggle' && view === 'today') return; // la vue s'est mise à jour elle-même
  render();
});

initSettings({
  setLang(l) {
    store.prefs.lang = l;
    store.savePrefs();
    applyLang(l);
    if (store.isDemo()) store.enterDemo(buildPaul(l));
    render();
    refreshSettings();
    refreshTour();
    refreshSetup();
  },
  setTheme(th) {
    applyTheme(th);
    drawBackdrop(true);
    store.savePrefs();
    refreshSettings();
    render();
  },
  afterImport() {
    resetToday();
    resetGrid();
    go('today');
  },
  replayTour: () => openTour(),
});

initTour({
  hasData: () => store.hasOwnData(),
  onFinish(how, paul) {
    store.prefs.tourDone = true;
    store.savePrefs();
    if (how === 'explore') {
      store.enterDemo(paul);
      resetToday();
      resetGrid();
      go('today');
    } else if (how === 'start') leaveDemoToMine();
    // « Passer » : sur une grille vide, on va dans la Grille et la création guidée s'ouvre.
    else if (blankMine()) go('grid');
  },
});

initSetup({
  // Fin du parcours : on arrive dans la Grille, sur le premier pilier qui attend ses actions.
  onClose(how) {
    resetGrid();
    const g = store.data().grid;
    if (how === 'done') {
      const p = g.pillars.findIndex((x) => x.name.trim() && !x.actions.some((a) => a.t.trim()));
      if (p >= 0) openBlock(p);
      go('grid');
    } else render();
  },
  edit: openEditor,
});

// Événements des cartes : morceau gagné pour de bon, carte gagnée, carte perdue, nouveau tirage.
function onCards(ev) {
  const d = store.data();
  const draws = ev.filter((e) => e.k === 'draw').map((e) => e.id);
  if (draws.length) prefetchArt(draws);
  const won = ev.filter((e) => e.k === 'card');
  const lost = ev.filter((e) => e.k === 'lost');
  const pieces = ev.filter((e) => e.k === 'piece');
  lost.forEach((e) => toast(t('lost.toast', artTitle(artOf(e.id)))));
  if (won.length) {
    prefetchArt(won.map((e) => e.id));
    showCardWon(won[won.length - 1], d, { onSee: () => go('collection') });
  } else if (pieces.length && !lost.length) {
    const p = pieces[pieces.length - 1].p;
    toast(t('pc.toast', d.grid.pillars[p].name.trim() || t('grid.pillar', p + 1)));
  }
  if (won.length || lost.length || view === 'collection' || view === 'progress') render();
}

// Déposer un fichier de sauvegarde sur la page l'importe.
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault();
  const f = e.dataTransfer && e.dataTransfer.files[0];
  if (f) readFile(f);
});

const h = location.hash.slice(1);
view = VIEWS.includes(h) ? h : store.hasOwnData() ? 'today' : 'grid';
// Grille vide à l'ouverture (tutoriel déjà vu) : on part de la Grille, où s'ouvre la création guidée.
if (store.prefs.tourDone && blankMine()) view = 'grid';
history.replaceState(null, '', '#' + view);
render();
document.documentElement.classList.add('ready');
if (!store.prefs.tourDone) openTour();
else maybeSetup();
// Ce qui s'est passé depuis la dernière visite (semaines closes, carte perdue…), puis cache des images tirées.
{
  const ev = store.takeEvents().filter((e) => e.k !== 'piece');
  if (ev.length && store.prefs.tourDone) onCards(ev);
  prefetchArt(currentArtIds(store.data()));
}
// Écran de démarrage : il part dès que l'appli est prête, au plus tard à la fin
// du premier cycle du logo (1,35 s depuis l'ouverture) ; le logo de la barre s'anime ensuite.
{
  const splash = $('#splash');
  const cycle = 8 * 125 + 350;
  setTimeout(() => {
    const mark = $('#brand-mark');
    if (mark) mark.innerHTML = logo('anim');
    if (!splash) return; // page d'une version précédente encore en cache
    splash.classList.add('out');
    setTimeout(() => splash.remove(), 300);
  }, Math.max(0, cycle - performance.now()));
}
// Une image d'œuvre chargée cache l'indicateur d'attente posé derrière elle.
const artLoaded = (e) => {
  const im = e.target;
  if (im.tagName === 'IMG' && im.parentElement && im.parentElement.classList.contains('acard-img')) im.parentElement.classList.add('loaded');
};
document.addEventListener('load', artLoaded, true);
document.addEventListener('error', artLoaded, true);

// Au retour sur l'appli, un nouveau jour ou une nouvelle semaine a pu commencer.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') store.tick();
});

// Installation : sur Chrome, Edge et Samsung Internet, le bouton n'apparaît que si le navigateur
// la propose ; sur iPhone et iPad (Safari ne la propose jamais), il explique le geste à faire.
// Jamais quand l'appli est déjà ouverte comme appli installée.
function standalone() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}
function paintInstall() {
  const b = $('#install-btn');
  b.hidden = !(installEv || IOS) || standalone();
  if (b.hidden) return;
  b.innerHTML = `${icon('download')}<span>${t('st.installShort')}</span>`;
  b.title = t('st.install');
}
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEv = e;
  paintInstall();
});
addEventListener('appinstalled', () => {
  installEv = null;
  paintInstall();
});
$('#install-btn').addEventListener('click', async () => {
  if (!installEv) {
    if (IOS) toast(t('st.installIos'), 7000);
    return;
  }
  const ev = installEv;
  ev.prompt();
  try {
    await ev.userChoice;
  } catch (e) {}
  installEv = null; // l'événement ne sert qu'une fois
  paintInstall();
});

// Hors ligne : le service worker garde l'appli en cache.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  const first = !navigator.serviceWorker.controller;
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      if (!first) return;
      const w = reg.installing || reg.waiting;
      if (w)
        w.addEventListener('statechange', () => {
          if (w.state === 'activated') toast(t('sw.ready'));
        });
    })
    .catch((e) => console.warn('Eight Pillars: service worker', e));
}

