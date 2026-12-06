// Message bref en bas de l'écran (dans la couche supérieure, au-dessus des feuilles ouvertes).
let el;
let timer;
export function toast(msg, ms = 2400) {
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    if ('popover' in el) el.popover = 'manual';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  if (el.showPopover) {
    try {
      el.hidePopover();
    } catch (e) {}
    el.showPopover();
  }
  el.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.hidePopover && el.matches(':popover-open') && el.hidePopover(), 300);
  }, ms);
}
