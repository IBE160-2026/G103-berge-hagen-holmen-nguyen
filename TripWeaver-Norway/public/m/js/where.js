// Where trips start, on a phone: this device's position, a place you search for, or the home city.
import { api } from '/js/api.js';
import { html, mount, $, debounce, toast } from '/js/ui.js';
import { icon } from '/js/icons.js';
import { loadLocation, saveLocation, clearLocation, devicePosition, onLocation, SOURCE_TEXT, placeText } from '/js/location.js';
import { openSheet } from './sheet.js';

const acc = l => (l?.accuracy ? (l.accuracy >= 5000 ? `within about ${Math.round(l.accuracy / 1000)} km` : l.accuracy >= 1000 ? `within ${(l.accuracy / 1000).toFixed(1)} km` : `within ${Math.max(5, Math.round(l.accuracy / 5) * 5)} m`) : '');
const iconFor = l => (l?.source === 'device' ? 'locate' : l?.source === 'home' ? 'home' : 'pin');

// The "Starting from" button on the Plan page; it redraws when the place changes.
export function fromButton(el, { dark = true } = {}) {
  const draw = l => mount(el, html`<button type="button" class="m-from" ${dark ? '' : html`style="background:var(--ice);border-color:var(--frost);color:var(--granite)"`}>${icon(iconFor(l))}<span>${l ? `From ${l.name}` : 'Finding where you are…'}</span><small>Change</small></button>`);
  el.addEventListener('click', e => { if (e.target.closest('.m-from')) openWhere(); });
  loadLocation().then(r => draw(r.location)).catch(() => draw(null));
  return onLocation(draw);
}

export async function openWhere() {
  const info = await loadLocation().catch(() => null);
  const cur = info?.location;
  const s = openSheet({
    title: 'Where do trips start?', full: true,
    body: html`<p class="quiet small" style="margin-bottom:12px">Trips are planned from here and back, with the journey, its times and its cost.</p>
      ${cur ? html`<div class="m-loc-now"><span class="ic">${icon(iconFor(cur))}</span><div><b>${placeText(cur)}</b><small>${[SOURCE_TEXT[cur.source], acc(cur), cur.abroad ? 'outside Norway, the trip there is estimated as a flight' : cur.airports?.[0] ? `nearest airport ${cur.airports[0].city} (${cur.airports[0].iata})` : ''].filter(Boolean).join(', ')}</small></div></div>` : ''}
      <button type="button" class="btn wide" id="wDevice">${icon('locate')}Use my current location</button>
      <p class="small quiet" id="wStatus" role="status" aria-live="polite" style="margin-top:8px">Your phone asks first.</p>
      <label class="field" style="margin-top:18px"><span>Or search for a town, address or station</span><input class="input" id="wQ" type="search" placeholder="Lillehammer, Tromsø, Gothenburg…" autocomplete="off" enterkeyhint="search"></label>
      <div class="m-loc-hits" id="wHits"></div>`,
    foot: info?.saved ? html`<button type="button" class="btn ghost" id="wHome">${icon('home')}Use home city (${info.home?.name || 'Oslo'})</button>` : ''
  });
  const el = s.el;
  const status = (msg, bad) => { const p = $('#wStatus', el); p.textContent = msg; p.style.color = bad ? 'var(--rorbu)' : ''; };
  const done = l => { toast(`Trips now start from ${l.name}`); s.close(); };

  $('#wDevice', el).addEventListener('click', async e => {
    const b = e.currentTarget; b.disabled = true; status('Finding your location…');
    try { done(await saveLocation({ ...(await devicePosition()), source: 'device' })); }
    catch (err) {
      status(err.message, true);
      if (!$('#wApprox', el)) {
        $('#wStatus', el).insertAdjacentHTML('afterend', String(html`<button type="button" class="btn ghost small" id="wApprox" style="margin-top:8px">${icon('globe')}Use my approximate area instead</button>`));
        $('#wApprox', el).addEventListener('click', async ev => {
          ev.currentTarget.disabled = true; status('Estimating from your internet connection…');
          try { const r = await api('/api/location/approx'); done(await saveLocation(r.location)); }
          catch (x) { status(x.message, true); ev.currentTarget.disabled = false; }
        });
      }
    } finally { b.disabled = false; }
  });

  let hits = [];
  const show = (list, q, world) => {
    hits = list;
    mount($('#wHits', el), html`${list.length ? html`<div class="m-list">${list.map((h, i) => html`<button type="button" class="m-row" data-i="${i}"><span class="ic">${icon('pin')}</span><span><b>${h.name}</b>${h.label && h.label !== h.name ? html`<small>${h.label}${h.country && h.country !== 'NO' ? `, ${h.country}` : ''}</small>` : ''}</span><span></span></button>`)}</div>` : html`<p class="quiet small">No places found.</p>`}
      ${world ? '' : html`<button type="button" class="btn ghost small" data-world style="margin-top:10px">${icon('globe')}Search outside Norway for “${q}”</button>`}`);
  };
  const run = async (world = false) => {
    const q = $('#wQ', el).value.trim();
    if (q.length < 2) { mount($('#wHits', el), ''); return; }
    try { const r = await api(`/api/location/search?q=${encodeURIComponent(q)}${world ? '&world=1' : ''}`); if ($('#wQ', el).value.trim() === q) show(r.results, q, world); }
    catch (err) { mount($('#wHits', el), html`<p class="small" style="color:var(--rorbu)">${err.message}</p>`); }
  };
  $('#wQ', el).addEventListener('input', debounce(() => run(false), 300));
  $('#wQ', el).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); run(true); } });
  $('#wHits', el).addEventListener('click', async e => {
    if (e.target.closest('[data-world]')) return run(true);
    const b = e.target.closest('[data-i]'); if (!b) return;
    try { done(await saveLocation({ ...hits[+b.dataset.i], source: 'custom' })); } catch (err) { toast(err.message, 'bad'); }
  });
  $('#wHome', el)?.addEventListener('click', async () => {
    try { const l = await clearLocation(); toast(`Trips start from ${l.name} again`); s.close(); } catch (err) { toast(err.message, 'bad'); }
  });
}
