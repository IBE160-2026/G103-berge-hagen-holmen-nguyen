// Bottom sheets for the phone layout: they rise from the bottom, close with the X, a tap on the dimmed
// page, a downward drag on the handle, Escape, or the phone's Back button.
import { html, raw } from '/js/ui.js';
import { icon } from '/js/icons.js';

let open = [];
let seq = 0;

export function openSheet({ title, body = '', foot = '', full = false, onClose } = {}) {
  const id = `sh${++seq}`;
  const wrap = document.createElement('div');
  wrap.className = 'm-sheet-wrap';
  wrap.innerHTML = String(html`<div class="m-scrim" data-close></div>
    <section class="m-sheet ${full ? 'full' : ''}" role="dialog" aria-modal="true" aria-labelledby="${id}">
      <header class="m-sheet-head"><h2 id="${id}">${title}</h2><button type="button" class="m-icon-btn" data-close aria-label="Close">${icon('close')}</button></header>
      <div class="m-sheet-body">${body}</div>
      ${foot ? html`<footer class="m-sheet-foot">${foot}</footer>` : ''}
    </section>`);
  const before = document.activeElement;
  document.body.append(wrap);
  document.body.classList.add('sheet-open');
  const sheet = wrap.querySelector('.m-sheet');
  const api = { id, el: sheet, body: sheet.querySelector('.m-sheet-body'), foot: sheet.querySelector('.m-sheet-foot'), close, closed: false };
  open.push(api);
  // the phone's Back button closes the sheet instead of leaving the page
  history.pushState({ ...(history.state || {}), sheet: id }, '');
  let viaBack = false;

  function close() {
    if (api.closed) return;
    api.closed = true;
    open = open.filter(x => x !== api);
    sheet.classList.add('closing'); wrap.classList.add('closing');
    setTimeout(() => { wrap.remove(); if (!open.length) document.body.classList.remove('sheet-open'); }, 190);
    document.removeEventListener('keydown', onKey);
    if (!viaBack && history.state?.sheet === id) history.back();
    try { before?.focus?.({ preventScroll: true }); } catch {}
    onClose?.();
  }
  api.closeFromBack = () => { viaBack = true; close(); };
  const onKey = e => { if (e.key === 'Escape' && open[open.length - 1] === api) close(); };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });

  // drag the header down to close
  const head = sheet.querySelector('.m-sheet-head');
  let y0 = null, dy = 0;
  head.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; y0 = e.clientY; dy = 0; sheet.style.transition = 'none'; head.setPointerCapture(e.pointerId); });
  head.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = `translateY(${dy}px)`; });
  const end = () => {
    if (y0 == null) return; y0 = null;
    sheet.style.transition = 'transform .2s var(--ease)';
    if (dy > 90) { sheet.style.transform = 'translateY(100%)'; setTimeout(close, 160); }
    else sheet.style.transform = '';
  };
  head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);

  requestAnimationFrame(() => (sheet.querySelector('[autofocus]') || sheet.querySelector('.m-sheet-head .m-icon-btn'))?.focus({ preventScroll: true }));
  return api;
}

// Back button: close the top sheet first.
window.addEventListener('popstate', () => {
  const top = open[open.length - 1];
  if (top && history.state?.sheet !== top.id) top.closeFromBack();
});
export const sheetOpen = () => open.length > 0;
export function closeAllSheets() { for (const s of [...open].reverse()) s.closeFromBack(); }

// A list of choices in a sheet: resolves with the chosen value, or null.
export function chooser(title, options) {
  return new Promise(resolve => {
    let picked = null;
    const s = openSheet({
      title,
      body: html`<div class="m-list">${options.map((o, i) => html`<button type="button" class="m-row" data-i="${i}"><span class="ic" ${o.danger ? raw('style="background:var(--rorbu-wash);color:var(--rorbu)"') : ''}>${icon(o.icon || 'chevron')}</span><span><b>${o.label}</b>${o.sub ? html`<small>${o.sub}</small>` : ''}</span><span></span></button>`)}</div>`,
      onClose: () => resolve(picked)
    });
    s.body.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; picked = options[+b.dataset.i].value; s.close(); });
  });
}
