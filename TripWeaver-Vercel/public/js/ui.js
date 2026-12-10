// Small DOM and formatting helpers. Every interpolated value is escaped unless wrapped in raw().
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(String(s ?? ''));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const render = v => v == null || v === false ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(render).join('') : esc(v);
export function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < vals.length) out += render(vals[i]); });
  return new Raw(out);
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function mount(el, content) { if (el) el.innerHTML = String(content); return el; }

export const hhmm = m => {
  if (m == null || Number.isNaN(m)) return '—';
  const v = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
};
export const dur = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${r} min`; };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function fmtDate(iso, { weekday = true, year = false } = {}) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${weekday ? WD[wd] + ' ' : ''}${d} ${MON[m - 1]}${year ? ' ' + y : ''}`;
}
export const isoToLocalHHMM = iso => { // Entur/Avinor times -> Oslo clock time
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
};
export const nok = n => n == null ? '—' : `${Math.round(n).toLocaleString('en-US')} NOK`;
export const kr = n => n == null ? '—' : Math.round(n).toLocaleString('en-US');
export const range = (a, b) => a === b ? nok(a) : `${kr(a)}–${kr(b)} NOK`;
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Oslo' }).format(new Date());
export const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export function debounce(fn, ms = 250) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

export function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`; el.textContent = msg;
  document.getElementById('toasts').append(el);
  setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 4200);
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export function skeleton(lines = 3, h = 16) { return raw(Array.from({ length: lines }, (_, i) => `<div class="skel" style="height:${h}px;width:${92 - i * 14}%;margin:10px 0"></div>`).join('')); }
export function errorBox(msg) { return html`<div class="empty"><h3>Could not load this</h3><p>${msg}</p></div>`; }
export const confLabel = c => ({ high: 'High confidence', medium: 'Medium confidence', low: 'Low confidence', 'very low': 'Rough outlook', climate: 'Typical weather' }[c] || '');
export const confPill = c => c ? html`<span class="pill ${c === 'high' ? 'good' : c === 'medium' ? 'info' : ''}" title="How reliable this weather is">${confLabel(c)}</span>` : '';

// A drawn landscape for destinations without a photo: layered ridges over a fjord, under a
// blue-hour sky (with a faint aurora up north). Shapes are seeded by the id so each place differs.
export function scene(d) {
  let seed = [...d.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const ridge = (base, amp, steps) => {
    let pts = `M0 200 L0 ${base}`;
    for (let i = 1; i <= steps; i++) pts += ` L${(i * 320 / steps).toFixed(0)} ${(base - rnd() * amp).toFixed(0)}`;
    return pts + ' L320 200 Z';
  };
  const north = d.lat >= 66;
  const sky = north ? ['#0f1a2b', '#1b2a42', '#3f5a8c'] : ['#283a5c', '#3f5a8c', '#c9a3a0'];
  return raw(`<svg class="scene" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(d.name)}">
    <defs><linearGradient id="sk-${d.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient></defs>
    <rect width="320" height="200" fill="url(#sk-${d.id})"/>
    ${north ? `<path d="M-10 70 C 60 30, 120 90, 190 45 S 300 40, 330 60" stroke="#7fd6b0" stroke-opacity=".45" stroke-width="10" fill="none" style="filter:blur(3px)"/>` : `<circle cx="${(60 + rnd() * 200).toFixed(0)}" cy="128" r="16" fill="#f2b14c" fill-opacity=".7"/>`}
    <path d="${ridge(118, 46, 7)}" fill="#6f8fc4" fill-opacity=".55"/>
    <path d="${ridge(140, 40, 9)}" fill="#283a5c"/>
    <path d="${ridge(160, 26, 12)}" fill="#142033"/>
    <rect y="168" width="320" height="32" fill="#0d5c63"/><rect y="168" width="320" height="2" fill="#bfe0e2" fill-opacity=".5"/>
  </svg>`);
}

// A photo that falls back to the drawn landscape: when there is no picture, or when it fails to load.
export function photo(src, d, { alt = '', lazy = true, cls = '' } = {}) {
  if (!src) return scene(d);
  return html`<img src="${src}" alt="${alt}" ${lazy ? raw('loading="lazy"') : ''} decoding="async" class="${cls}" data-scene-id="${d.id}" data-scene-name="${d.name}" data-scene-lat="${d.lat}">`;
}
export function installPhotoFallback() {
  document.addEventListener('error', e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.dataset.sceneId || img.dataset.fell) return;
    img.dataset.fell = '1';
    const t = document.createElement('template');
    t.innerHTML = String(scene({ id: img.dataset.sceneId, name: img.dataset.sceneName, lat: Number(img.dataset.sceneLat) || 64 })).trim();
    const svg = t.content.firstElementChild;
    if (svg) { if (img.className) svg.classList.add(...img.className.split(/\s+/).filter(Boolean)); img.replaceWith(svg); }
  }, true);
}

// Links in trips come partly from web data and AI answers, and a shared trip can be edited by anyone
// with its link: only web, mail, phone, download and in-app links may open; anything else (script) is blocked.
export function installLinkGuard() {
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    const h = (a.getAttribute('href') || '').trim();
    if (h && !/^(https?:|mailto:|tel:|blob:|#|\/(?!\/))/i.test(h)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
}
