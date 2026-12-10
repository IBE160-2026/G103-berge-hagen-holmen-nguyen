// TripWeaver Norway, phone layout: the bottom tabs, the router and page changes.
// Data, trips, planning runs and the access code are shared with the desktop layout (/js/*).
import { api } from '/js/api.js';
import { html, mount, $, reducedMotion, installPhotoFallback, installLinkGuard } from '/js/ui.js';
import { icon } from '/js/icons.js';
import { state } from '/js/state.js';
import { destroyMaps } from '/js/map.js';
import { loadLocation, refreshDevice } from '/js/location.js';
import { watchLock } from '/js/lock.js';
import { closeAllSheets } from './sheet.js';

const TABS = [
  { href: '#/', label: 'Plan', icon: 'sparkle', match: /^#\/?$|^#\/plan\// },
  { href: '#/trips', label: 'Trips', icon: 'suitcase', match: /^#\/trips?(\/|$)/ },
  { href: '#/explore', label: 'Explore', icon: 'explore', match: /^#\/(explore|d\/)/ },
  { href: '#/now', label: 'Now', icon: 'cloudsun', match: /^#\/(now|conditions)/ },
  { href: '#/more', label: 'More', icon: 'more', match: /^#\/(more|settings|flights|transport|stays)/ }
];
// [pattern, page module, depth]: depth 0 are the tabs, deeper pages slide in over them
const ROUTES = [
  [/^#\/?$/, () => import('./pages/plan.js'), 0],
  [/^#\/plan\/([\w-]+)$/, () => import('./pages/planning.js'), 1],
  [/^#\/trips$/, () => import('./pages/trips.js'), 0],
  [/^#\/trip\/([\w-]+)$/, () => import('./pages/trip.js'), 1],
  [/^#\/explore$/, () => import('./pages/explore.js'), 0],
  [/^#\/d\/([\w-]+)$/, () => import('./pages/place.js'), 1],
  [/^#\/(?:now|conditions)$/, () => import('./pages/now.js'), 0],
  [/^#\/more$/, () => import('./pages/more.js'), 0],
  [/^#\/settings$/, () => import('./pages/settings.js'), 1],
  [/^#\/flights$/, () => import('./pages/flights.js'), 1],
  [/^#\/transport$/, () => import('./pages/transport.js'), 1],
  [/^#\/stays$/, () => import('./pages/stays.js'), 1]
];

function renderTabs(path) {
  mount($('#tabs'), html`${TABS.map(t => html`<a href="${t.href}" ${t.match.test(path) ? html`aria-current="page"` : ''}>${icon(t.icon)}<span>${t.label}</span></a>`)}`);
}

// Where the user has been, to tell Back from a new page and to keep each tab's scroll position.
const stack = [];
const scrolls = new Map();
let cleanup = null, token = 0, lastDepth = 0, lastHash = null;

async function route() {
  const full = location.hash || '#/';
  const [path, qs] = full.split('?');
  const query = new URLSearchParams(qs || '');
  const back = stack.length > 1 && stack[stack.length - 2] === full;
  if (back) stack.pop(); else if (stack[stack.length - 1] !== full) stack.push(full);
  if (stack.length > 40) stack.splice(0, stack.length - 40);
  if (lastHash) scrolls.set(lastHash, window.scrollY);
  lastHash = full;

  closeAllSheets();
  renderTabs(path);
  const found = ROUTES.find(([re]) => re.test(path));
  const my = ++token;
  if (typeof cleanup === 'function') { try { cleanup(); } catch {} }
  cleanup = null;
  destroyMaps();
  const main = $('#main');
  const depth = found ? found[2] : 0;
  const page = document.createElement('div');
  page.className = `m-page ${reducedMotion() ? '' : depth > lastDepth ? 'push' : depth < lastDepth ? 'pop' : ''}`;
  lastDepth = depth;
  main.replaceChildren(page);
  window.scrollTo({ top: 0 });
  if (!found) { mount(page, html`<div class="m-empty" style="padding-top:80px"><h3>This page does not exist</h3><a class="btn" href="#/">Go to Plan</a></div>`); return; }
  try {
    const mod = await found[1]();
    if (my !== token) return;
    cleanup = await mod.render(page, found[0].exec(path).slice(1), query);
  } catch (e) {
    console.error(e);
    if (my === token) mount(page, html`<div class="m-empty" style="padding-top:80px"><h3>Could not load this</h3><p>${e.message}</p><a class="btn" href="#/">Go to Plan</a></div>`);
  }
  // tabs keep their place when you come back to them
  if (my === token && (back || depth === 0) && scrolls.has(full)) requestAnimationFrame(() => window.scrollTo({ top: scrolls.get(full) }));
  onScroll();
}

// Back buttons go back through history when there is somewhere to go back to.
document.addEventListener('click', e => {
  const b = e.target.closest('[data-back]');
  if (!b) return;
  if (stack.length > 1) { e.preventDefault(); history.back(); }
});

// The top bar gets a hairline once the page scrolls; on photos it turns solid past the photo.
function onScroll() {
  const top = document.getElementById('mTop');
  if (!top) return;
  const y = window.scrollY;
  top.classList.toggle('scrolled', y > 4);
  const after = Number(top.dataset.solidAfter || 0);
  if (after) top.classList.toggle('on-dark', y < after);
}
window.addEventListener('scroll', onScroll, { passive: true });

// Hide the tabs while the on-screen keyboard is up.
if (window.visualViewport) {
  const kb = () => document.body.classList.toggle('kbd', window.innerHeight - window.visualViewport.height > 150);
  window.visualViewport.addEventListener('resize', kb);
}

async function boot() {
  installPhotoFallback();
  installLinkGuard();
  renderTabs((location.hash || '#/').split('?')[0]);
  try { state.health = await api('/api/health'); } catch (e) { console.error(e); }
  if (watchLock(state.health)) return; // private site without the right code: only the code screen
  try { state.settings = await api('/api/settings'); } catch (e) { console.error(e); }
  loadLocation().then(refreshDevice).catch(() => {});
  window.addEventListener('hashchange', route);
  route();
}
boot();
