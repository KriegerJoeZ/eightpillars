// Feuille « Réglages et aide » : langue, thème, export / import, aide, mentions.
import * as store from './store.js';
import { t, LANGS, LANG_NAMES, getLang } from './i18n.js';
import { parseImport, exportPayload, countActions } from './model.js';
import { esc, todayStr } from './util.js';
import { icon } from './icons.js';
import { toast } from './toast.js';

export const VERSION = '1.2.0';
let dlg;
let hooks;
let pending = null; // données lues dans un fichier, en attente de confirmation
let confirmReset = false;

export function initSettings(h) {
  hooks = h;
  dlg = document.createElement('dialog');
  dlg.className = 'sheet';
  dlg.id = 'settings';
  dlg.setAttribute('aria-labelledby', 'st-t');
  document.body.appendChild(dlg);
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.hidden = true;
  input.id = 'import-file';
  document.body.appendChild(input);
  input.addEventListener('change', async () => {
    const f = input.files && input.files[0];
    input.value = '';
    if (f) await readFile(f);
  });

  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) return dlg.close();
    const b = e.target.closest('[data-k]');
    if (!b) return;
    const k = b.dataset.k;
    if (k === 'close') dlg.close();
    else if (k === 'lang') hooks.setLang(b.dataset.v);
    else if (k === 'theme') hooks.setTheme(b.dataset.v);
    else if (k === 'export') exportData();
    else if (k === 'import') input.click();
    else if (k === 'import-ok') {
      store.replaceAll(pending);
      pending = null;
      dlg.close();
      toast(t('im.done'));
      hooks.afterImport();
    } else if (k === 'import-no') {
      pending = null;
      paint();
    } else if (k === 'reset') {
      confirmReset = true;
      paint();
    } else if (k === 'reset-no') {
      confirmReset = false;
      paint();
    } else if (k === 'reset-ok') {
      confirmReset = false;
      store.resetAll();
      dlg.close();
      toast(t('reset.done'));
      hooks.afterImport();
    } else if (k === 'tour') {
      dlg.close();
      hooks.replayTour();
    }
  });
  dlg.addEventListener('close', () => {
    pending = null;
    confirmReset = false;
  });
}

export async function readFile(f) {
  try {
    const obj = JSON.parse(await f.text());
    pending = parseImport(obj);
    if (!dlg.open) dlg.showModal();
    paint();
  } catch (e) {
    pending = null;
    toast(t('im.error'));
  }
}

function exportData() {
  const blob = new Blob([JSON.stringify(exportPayload(store.data()), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `eight-pillars-${todayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(t('ex.done'));
}

function seg(k, items, cur) {
  return `<div class="seg" role="group">${items
    .map(([v, l]) => `<button type="button" class="${v === cur ? 'on' : ''}" data-k="${k}" data-v="${v}" aria-pressed="${v === cur}">${esc(l)}</button>`)
    .join('')}</div>`;
}

function paint() {
  const demo = store.isDemo();
  const importBox = pending
    ? `<div class="confirm card"><strong>${t('im.title')}</strong>
        <p>${esc(t('im.summary', pending.grid.goal.trim(), countActions(pending.grid), Object.keys(pending.days).length))}</p>
        <p class="muted small">${t('im.warn')}</p>
        <div class="row-btns"><button class="btn ghost" data-k="import-no">${t('ed.cancel')}</button><button class="btn primary" data-k="import-ok">${t('im.ok')}</button></div></div>`
    : '';
  const resetBox = confirmReset
    ? `<div class="confirm card danger"><p>${t('st.resetQ')}</p><div class="row-btns"><button class="btn ghost" data-k="reset-no">${t('ed.cancel')}</button><button class="btn danger" data-k="reset-ok">${t('st.resetYes')}</button></div></div>`
    : '';
  dlg.innerHTML = `<div class="sheet-in">
    <div class="grab" aria-hidden="true"></div>
    <header class="sheet-h"><h2 id="st-t">${t('st.title')}</h2><button class="icon-btn" data-k="close" aria-label="${t('st.close')}">${icon('close')}</button></header>
    <section class="st-sec"><span class="eyebrow">${t('st.language')}</span>${seg('lang', LANGS.map((l) => [l, LANG_NAMES[l]]), getLang())}</section>
    <section class="st-sec"><span class="eyebrow">${t('st.theme')}</span>${seg('theme', [['dark', t('st.dark')], ['light', t('st.light')]], store.prefs.theme)}</section>
    <section class="st-sec"><span class="eyebrow">${t('st.data')}</span><p class="muted small">${t('st.privacy')}</p>
      ${importBox}
      <div class="list-btns">
        <button class="list-btn" data-k="export" ${demo ? 'disabled' : ''}>${icon('download')}<span>${t('st.export')}</span></button>
        <button class="list-btn" data-k="import">${icon('upload')}<span>${t('st.import')}</span></button>
        <button class="list-btn danger" data-k="reset" ${demo ? 'disabled' : ''}>${icon('trash')}<span>${t('st.reset')}</span></button>
      </div>${resetBox}</section>
    <section class="st-sec"><span class="eyebrow">${t('st.help')}</span>
      <p>${t('st.h1')}</p><p>${t('st.h2')}</p><p>${t('st.h3')}</p>
      <div class="list-btns"><button class="list-btn" data-k="tour">${icon('replay')}<span>${t('st.tour')}</span></button></div></section>
    <footer class="st-foot muted small"><p>${t('st.legal')}</p><p>Eight Pillars · ${t('st.version', VERSION)}</p></footer>
  </div>`;
}

export function openSettings() {
  paint();
  if (!dlg.open) dlg.showModal();
}
export function refreshSettings() {
  if (dlg && dlg.open) paint();
}
