// Point d'entrée : coquille de l'appli, onglets, thème, langue, présentation, service worker.
import * as store from './store.js';
import { t, setLang, detectLang } from './i18n.js';
import { $, $$ } from './util.js';
import { icon } from './icons.js';
import { renderToday, bindToday, resetToday } from './views/today.js';
import { renderGrid, bindGrid, resetGrid } from './views/grid.js';
import { renderProgress, bindProgress } from './views/progress.js';
import { initSettings, openSettings, refreshSettings, readFile } from './settings.js';
import { initTour, openTour, refreshTour } from './tour.js';
import { buildPaul } from './paul.js';
import { toast } from './toast.js';

const VIEWS = ['today', 'grid', 'progress'];
const RENDER = { today: renderToday, grid: renderGrid, progress: renderProgress };
let view = 'today';
const main = $('#view');

const THEME_COLORS = { dark: '#0c0c0d', light: '#f3f2ef' };
function applyTheme(th) {
  store.prefs.theme = th === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = store.prefs.theme;
  $('meta[name="theme-color"]').setAttribute('content', THEME_COLORS[store.prefs.theme]);
}

function applyLang(l) {
  setLang(l);
  document.title = 'Eight Pillars';
}

function paintChrome() {
  $$('.tabbar [data-v]').forEach((b) => {
    const on = b.dataset.v === view;
    b.setAttribute('aria-current', on ? 'page' : 'false');
    b.querySelector('.tab-l').textContent = t('tab.' + b.dataset.v);
  });
  $('#menu-btn').setAttribute('aria-label', t('menu'));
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
}

function go(v, { push = true } = {}) {
  if (!VIEWS.includes(v)) v = 'today';
  const changed = v !== view;
  view = v;
  if (push && location.hash !== '#' + v) history.pushState(null, '', '#' + v);
  render();
  if (changed) {
    window.scrollTo({ top: 0 });
    main.classList.remove('swap');
    void main.offsetWidth;
    main.classList.add('swap');
  }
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

$('#menu-btn').innerHTML = icon('menu');
$('#brand-mark').innerHTML = icon('logo');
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
$('#demo-banner').addEventListener('click', (e) => {
  if (e.target.closest('[data-k="demo-exit"]')) leaveDemoToMine();
});
addEventListener('popstate', () => go(location.hash.slice(1), { push: false }));

store.subscribe((kind) => {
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
  },
  setTheme(th) {
    applyTheme(th);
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
  },
});

// Déposer un fichier de sauvegarde sur la page l'importe.
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault();
  const f = e.dataTransfer && e.dataTransfer.files[0];
  if (f) readFile(f);
});

const h = location.hash.slice(1);
view = VIEWS.includes(h) ? h : store.hasOwnData() ? 'today' : 'grid';
history.replaceState(null, '', '#' + view);
render();
document.documentElement.classList.add('ready');
if (!store.prefs.tourDone) openTour();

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

