// App shell: navigation, hash router with view transitions, shared state.
import { api } from './api.js';
import { html, mount, $, errorBox, reducedMotion, installPhotoFallback, installLinkGuard } from './ui.js';
import { icon } from './icons.js';
import { state } from './state.js';
import { destroyMaps } from './map.js';
import { loadLocation, refreshDevice } from './location.js';
import { watchLock } from './lock.js';
import { setLayout } from './layout.js';

const NAV = [
  { href: '#/', label: 'Plan', icon: 'plan', match: /^#\/?$|^#\/plan|^#\/trip/ },
  { href: '#/explore', label: 'Explore', icon: 'explore', match: /^#\/(explore|d\/)/ },
  { href: '#/flights', label: 'Flights', icon: 'plane', match: /^#\/flights/ },
  { href: '#/stays', label: 'Stays', icon: 'bed', match: /^#\/stays/ },
  { href: '#/transport', label: 'Transport', icon: 'train', match: /^#\/transport/ },
  { href: '#/conditions', label: 'Conditions', icon: 'cloudsun', match: /^#\/(conditions|now)/ },
  { href: '#/trips', label: 'My trips', icon: 'suitcase', match: /^#\/trips/ },
  { href: '#/settings', label: 'Settings', icon: 'sliders', match: /^#\/(settings|more)/ }
];

const ROUTES = [
  [/^#\/?$/, () => import('./pages/home.js')],
  [/^#\/plan\/([\w-]+)$/, () => import('./pages/planning.js')],
  [/^#\/trip\/([\w-]+)$/, () => import('./pages/trip.js')],
  [/^#\/explore$/, () => import('./pages/explore.js')],
  [/^#\/d\/([\w-]+)$/, () => import('./pages/destination.js')],
  [/^#\/flights$/, () => import('./pages/flights.js')],
  [/^#\/stays$/, () => import('./pages/stays.js')],
  [/^#\/transport$/, () => import('./pages/transport.js')],
  [/^#\/conditions$/, () => import('./pages/conditions.js')],
  [/^#\/trips$/, () => import('./pages/trips.js')],
  [/^#\/settings$/, () => import('./pages/settings.js')],
  // addresses from the phone layout (a shared link, or a switch of layout)
  [/^#\/more$/, () => import('./pages/settings.js')],
  [/^#\/now$/, () => import('./pages/conditions.js')]
];

function renderNav() {
  const h = location.hash || '#/';
  mount($('#nav'), html`${NAV.map(n => html`<li><a href="${n.href}" ${n.match.test(h.split('?')[0]) ? html`aria-current="page"` : ''}>${icon(n.icon)}<span>${n.label}</span></a></li>`)}`);
}

export function renderRailFoot() {
  const ai = state.health?.ai;
  const maps = state.health?.maps?.google ? 'Google Maps' : 'OpenStreetMap';
  mount($('#railFoot'), html`
    <span class="pill ${ai?.enabled ? 'good' : ''}" title="Who reads your requests">${icon('sparkle')}${ai?.enabled ? ai.label.replace(/ \(.+/, '') : 'Built-in planner'}</span>
    ${ai?.enabled ? html`<span>Research: ${ai.searchLabel}</span>` : ''}
    <span>Maps: ${maps}</span>
    <span>Data: MET Norway, Entur, Avinor, OpenStreetMap</span>
    <button type="button" class="link-btn rail-switch" id="toPhone">${icon('mobile')}Phone layout</button>`);
  $('#toPhone')?.addEventListener('click', () => setLayout('mobile'));
}

export { setLayout } from './layout.js';

let cleanup = null;
let current = 0;
async function route() {
  const full = location.hash || '#/';
  const [path, qs] = full.split('?');
  const query = new URLSearchParams(qs || '');
  renderNav();
  const found = ROUTES.find(([re]) => re.test(path));
  const main = $('#main');
  const token = ++current;
  const go = async () => {
    if (typeof cleanup === 'function') { try { cleanup(); } catch {} }
    cleanup = null;
    destroyMaps();
    if (!found) { mount(main, html`<div class="page">${errorBox(`There is no page at ${path}.`)}<p style="margin-top:12px"><a class="btn" href="#/">Go to Plan</a> <a class="btn ghost" href="#/trips">My trips</a></p></div>`); return; }
    const params = found[0].exec(path).slice(1);
    try {
      const mod = await found[1]();
      if (token !== current) return;
      cleanup = await mod.render(main, params, query);
    } catch (e) {
      console.error(e);
      mount(main, html`<div class="page">${errorBox(e.message)}</div>`);
    }
  };
  if (document.startViewTransition && !reducedMotion() && state.booted) {
    // animate to whatever has rendered after a moment; slow data keeps filling in afterwards
    const t = document.startViewTransition(() => Promise.race([go(), new Promise(r => setTimeout(r, 1200))]));
    t.ready.catch(() => {}); t.finished.catch(() => {}); // a resize can cancel the animation; the page still renders
  } else await go();
  state.booted = true;
  main.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

async function boot() {
  installPhotoFallback();
  installLinkGuard();
  renderNav();
  try { state.health = await api('/api/health'); } catch (e) { console.error(e); }
  if (watchLock(state.health)) return; // private site without the right code: only the code screen
  try { state.settings = await api('/api/settings'); } catch (e) { console.error(e); }
  // where trips start; when it follows this device, refresh it quietly in the background
  loadLocation().then(refreshDevice).catch(() => {});
  renderRailFoot();
  window.addEventListener('hashchange', route);
  route();
}
boot();
