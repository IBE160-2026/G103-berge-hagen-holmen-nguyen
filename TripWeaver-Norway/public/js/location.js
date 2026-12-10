// Where trips start: this device's position, a place you set, or the home city. Shared by every page.
import { api } from './api.js';
import { html, raw, mount, $, $$, debounce, toast } from './ui.js';
import { updatePrefs } from './clientprefs.js';
import { state } from './state.js';
import { icon } from './icons.js';
import { createMap } from './map.js';

let current = null;            // { location, saved, home }
let loading = null;
const listeners = new Set();

export async function loadLocation(force = false) {
  if (current && !force) return current;
  if (!loading || force) loading = api('/api/location').then(r => { changed(r); return current; }).finally(() => { loading = null; });
  return loading;
}
export const locationNow = () => current?.location || null;
export function onLocation(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function changed(r) {
  current = { ...(current || {}), ...r };
  for (const fn of [...listeners]) { try { fn(current.location); } catch (e) { console.error(e); } }
}

// Windows app: the server saves it on this PC. Hosted: the server names the place and this browser
// keeps it (it goes with each request).
export async function saveLocation(loc) {
  const r = await api('/api/location', { method: 'POST', body: loc });
  if (r.keep) updatePrefs({ prefs: { location: r.keep } });
  changed({ location: r.location, saved: true });
  return r.location;
}
export async function clearLocation() {
  if (state.health?.mode === 'hosted') updatePrefs({ prefs: { location: '' } });
  const r = await api('/api/location', { method: 'DELETE' });
  changed({ location: r.location, saved: false });
  return r.location;
}

const km = (a, b) => {
  const R = 6371, t = x => x * Math.PI / 180;
  const h = Math.sin(t(b.lat - a.lat) / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(t(b.lon - a.lon) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
export const distanceKm = km;

// The browser's position. On Windows it comes from Windows location services (or Wi-Fi positioning).
export function devicePosition({ timeout = 15000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('This browser cannot share its location.'));
    // browsers share the position only with secure pages; http://localhost counts, a network address does not
    if (!window.isSecureContext) return reject(new Error(`Browsers share your position only with secure pages. Open the app as http://localhost:${location.port || 8686} on this PC, or set a place instead.`));
    const hosted = state.health?.mode === 'hosted';
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy }),
      e => reject(Object.assign(new Error(e.code === 1
        ? 'Location access is blocked for this page. Allow it with the location icon at the right of the address bar, or set a place instead.'
        : e.code === 3 ? 'Finding your location took too long.'
          : hosted ? 'This device could not tell where it is. Turn on location services, or set a place instead.'
            : 'The computer could not tell where it is. On Windows, turn on Location in Settings > Privacy & security > Location, or set a place instead.'), { code: e.code })),
      { enableHighAccuracy: false, timeout, maximumAge: 5 * 60e3 });
  });
}

export async function useDevice() { return saveLocation({ ...(await devicePosition()), source: 'device' }); }

// When the location follows this device and the browser already allows it, refresh it quietly (laptops move).
export async function refreshDevice() {
  const l = locationNow();
  if (l?.source !== 'device' || !navigator.permissions) return;
  try {
    const st = await navigator.permissions.query({ name: 'geolocation' });
    if (st.state !== 'granted') return;
    const p = await devicePosition({ timeout: 10000 });
    if (km(p, l) > 1) await saveLocation({ ...p, source: 'device' });
  } catch { /* keep the last known place */ }
}

export const SOURCE_TEXT = { device: 'Your location', approx: 'Approximate', custom: 'Set by you', home: 'Home city', request: 'From your request' };
export const placeText = l => (l ? l.label || l.name : '');
const accuracyText = l => (l?.accuracy ? (l.accuracy >= 5000 ? `within about ${Math.round(l.accuracy / 1000)} km` : l.accuracy >= 1000 ? `within ${(l.accuracy / 1000).toFixed(1)} km` : `within ${Math.max(5, Math.round(l.accuracy / 5) * 5)} m`) : '');

// The "From" button used on the Plan page: shows where trips start and opens the dialog.
export function locationButton(el) {
  const draw = l => mount(el, html`<button type="button" class="loc-btn" aria-haspopup="dialog">
      <span class="ic">${icon(l?.source === 'device' ? 'locate' : l?.source === 'home' ? 'home' : 'pin')}</span>
      <span class="tx"><small>Starting from</small><b>${l ? l.name : 'Finding…'}</b></span>
      <span class="src">${l ? (l.abroad ? `${SOURCE_TEXT[l.source] || ''}, abroad` : SOURCE_TEXT[l.source] || '') : ''}</span>
      <span class="chg">Change</span>
    </button>`);
  draw(locationNow());
  el.addEventListener('click', e => { if (e.target.closest('.loc-btn')) openLocationDialog(); });
  const off = onLocation(draw);
  loadLocation().then(r => draw(r.location)).catch(() => mount(el, html`<span class="quiet small">Location unavailable</span>`));
  return off;
}

// ---------- the dialog: use my location, search for a place, or pick a spot on the map ----------
export async function openLocationDialog() {
  const info = await loadLocation().catch(() => null);
  const cur = info?.location;
  const dlg = document.createElement('dialog');
  dlg.className = 'loc-dialog';
  dlg.setAttribute('aria-labelledby', 'locTitle');
  dlg.innerHTML = String(html`<div class="loc-in">
    <header><div><h2 id="locTitle">Where do your trips start?</h2><p class="sub">Trips are planned from here and back, with the journey, its times and its cost.</p></div>
      <button type="button" class="icon-btn" data-close aria-label="Close">${icon('close')}</button></header>
    <div class="loc-body">
      <div class="loc-left">
        <div class="loc-cur" id="locCur"></div>
        <div class="loc-device">
          <button type="button" class="btn" id="locDevice">${icon('locate')}Use my current location</button>
          <p class="small quiet" id="locStatus" role="status" aria-live="polite">${state.health?.mode === 'hosted' ? 'Your browser asks first. The place is kept in this browser.' : 'Your browser asks first. Nothing leaves this PC except the place lookup.'}</p>
        </div>
        <div class="loc-or"><span>or choose a place</span></div>
        <div class="loc-search">
          <label class="field"><span>Search for a town, address or station</span><input class="input" id="locQ" type="search" placeholder="Lillehammer, Storgata 1 Tromsø, Gothenburg…" autocomplete="off" aria-controls="locResults"></label>
          <div class="loc-results" id="locResults" role="listbox" aria-label="Places found"></div>
        </div>
      </div>
      <div class="loc-right">
        <div class="loc-map" id="locMap"></div>
        <p class="small quiet">Or click the map to choose a spot.</p>
      </div>
    </div>
    <footer>
      ${info?.saved ? html`<button type="button" class="btn ghost" id="locHome">${icon('home')}Use home city (${info.home?.name || 'Oslo'})</button>` : ''}
      <span class="grow"></span>
      <button type="button" class="btn ghost" data-close>Cancel</button>
      <button type="button" class="btn" id="locSave" disabled>Start trips here</button>
    </footer>
  </div>`);
  document.body.append(dlg);
  dlg.showModal();

  let pending = null, map = null;
  const status = (msg, kind = '') => { const s = $('#locStatus', dlg); s.textContent = msg; s.className = `small ${kind || 'quiet'}`; };
  const showCur = (l, chosen) => mount($('#locCur', dlg), l ? html`<span class="ic">${icon(l.source === 'device' ? 'locate' : l.source === 'home' ? 'home' : 'pin')}</span>
      <div><small>${chosen ? 'Chosen' : 'Now'}</small><b>${placeText(l)}</b><span class="quiet small">${[SOURCE_TEXT[l.source], accuracyText(l), l.abroad ? 'Outside Norway: the trip there is estimated as a flight' : l.airports?.[0] ? `nearest airport ${l.airports[0].city} (${l.airports[0].iata}), ${l.airports[0].km} km` : ''].filter(Boolean).join(' · ')}</span></div>` : '');
  const mark = (l, zoom) => {
    if (!map || !l) return;
    map.clear();
    map.marker({ id: 'you', lat: l.lat, lon: l.lon, kind: 'you', label: '', title: placeText(l) });
    map.flyTo(l.lat, l.lon, zoom || (l.accuracy > 20000 ? 7 : 11));
  };
  const choose = (l, why) => {
    pending = l;
    showCur(l, true);
    mark(l);
    const b = $('#locSave', dlg); b.disabled = false; b.textContent = `Start trips from ${l.name}`;
    if (why) status(why, 'quiet');
  };
  showCur(cur, false);

  const close = () => { try { map?.destroy(); } catch {} dlg.close(); dlg.remove(); };
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dlg.addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target === dlg) close(); });

  // current position
  $('#locDevice', dlg).addEventListener('click', async () => {
    const b = $('#locDevice', dlg); b.disabled = true; status('Finding your location…');
    try {
      // a device fix is what the button promised: save it straight away
      const l = await saveLocation({ ...(await devicePosition()), source: 'device' });
      toast(`Trips now start from ${l.name} (${accuracyText(l) || 'your location'})`);
      close();
    } catch (e) {
      status(e.message, 'bad');
      const s = $('#locStatus', dlg);
      const alt = document.createElement('button'); alt.type = 'button'; alt.className = 'btn small ghost'; alt.style.marginTop = '8px';
      alt.innerHTML = String(html`${icon('globe')}Use an approximate location instead`);
      alt.addEventListener('click', async () => {
        alt.disabled = true; status('Estimating from your internet connection…');
        try {
          const r = await api('/api/location/approx');
          choose(r.location, r.cityKnown ? `Roughly ${r.location.name}, from your internet connection (${r.via}). Check it on the map, then save.` : `Only the area is known (${r.location.label}). Search for your town for a better start.`);
        } catch (err) { status(err.message, 'bad'); }
      });
      s.after(alt);
    } finally { b.disabled = false; }
  });

  // search: type-ahead in Norway, Enter (or the button) searches the whole world
  const results = $('#locResults', dlg);
  let hits = [];
  const showHits = (list, q, world) => {
    hits = list;
    mount(results, list.length ? html`${list.map((h, i) => html`<button type="button" role="option" data-i="${i}"><b>${h.name}</b><span>${h.label && h.label !== h.name ? h.label : ''}${h.country && h.country !== 'NO' ? ` · ${h.country}` : ''}</span></button>`)}
        ${world ? '' : html`<button type="button" class="world" data-world>${icon('globe')}Search outside Norway for “${q}”</button>`}`
      : html`<p class="quiet small">No places found.${world ? '' : html` <button type="button" class="link-btn" data-world>Search outside Norway</button>`}</p>`);
  };
  const run = async (world = false) => {
    const q = $('#locQ', dlg).value.trim();
    if (q.length < 2) { mount(results, ''); return; }
    try { const r = await api(`/api/location/search?q=${encodeURIComponent(q)}${world ? '&world=1' : ''}`); if ($('#locQ', dlg).value.trim() === q) showHits(r.results, q, world); }
    catch (e) { mount(results, html`<p class="bad small">${e.message}</p>`); }
  };
  $('#locQ', dlg).addEventListener('input', debounce(() => run(false), 300));
  $('#locQ', dlg).addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); run(true); }
    if (e.key === 'ArrowDown') { e.preventDefault(); results.querySelector('button')?.focus(); }
  });
  results.addEventListener('keydown', e => {
    const all = $$('button', results), i = all.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' && i < all.length - 1) { e.preventDefault(); all[i + 1].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? all[i - 1] : $('#locQ', dlg)).focus(); }
  });
  results.addEventListener('click', async e => {
    if (e.target.closest('[data-world]')) return run(true);
    const b = e.target.closest('[data-i]'); if (!b) return;
    const h = hits[+b.dataset.i];
    try {
      const r = await api('/api/location', { method: 'POST', body: { ...h, source: 'custom', preview: true } });
      choose(r.location);
      mount(results, ''); $('#locQ', dlg).value = h.name;
    } catch (err) { toast(err.message, 'bad'); }
  });

  // map: click to choose a spot
  try {
    const at = cur || { lat: 61, lon: 10 };
    map = await createMap($('#locMap', dlg), { lat: at.lat, lon: at.lon, zoom: cur ? 9 : 5, layers: false });
    if (cur) map.marker({ id: 'you', lat: cur.lat, lon: cur.lon, kind: 'you', label: '', title: placeText(cur) });
    map.onMapClick(async (lat, lon) => {
      status('Looking up the place…');
      try {
        const r = await api('/api/location', { method: 'POST', body: { lat, lon, source: 'custom', preview: true } });
        choose(r.location, `Chosen on the map: ${r.location.label || r.location.name}.`);
      } catch (err) { status(err.message, 'bad'); }
    });
  } catch { mount($('#locMap', dlg), html`<p class="quiet small" style="padding:20px">The map could not load. Search for the place instead.</p>`); }

  $('#locSave', dlg).addEventListener('click', async () => {
    if (!pending) return;
    try { const l = await saveLocation(pending); toast(`Trips now start from ${l.name}`); close(); }
    catch (e) { toast(e.message, 'bad'); }
  });
  $('#locHome', dlg)?.addEventListener('click', async () => {
    try { const l = await clearLocation(); toast(`Trips start from ${l.name} again`); close(); }
    catch (e) { toast(e.message, 'bad'); }
  });
  setTimeout(() => $('#locQ', dlg)?.focus(), 50);
}
