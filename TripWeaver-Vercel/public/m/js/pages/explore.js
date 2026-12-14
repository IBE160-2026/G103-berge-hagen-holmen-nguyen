// Explore (phone): places worth planning around, with live temperature and today's daylight;
// a list to scroll by default, a map one tap away, nearest first when trips start in Norway.
import { api, cachedApi } from '/js/api.js';
import { html, mount, $, $$, dur, photo } from '/js/ui.js';
import { icon, wx } from '/js/icons.js';
import { createMap } from '/js/map.js';
import { loadLocation, onLocation, distanceKm } from '/js/location.js';
import { bigTitle } from '../kit.js';

// kept while the app is open, so coming back finds the same filter
const ui = { group: 'all', q: '', nearest: false, map: false };
let map = null;

export async function render(page) {
  mount(page, html`${bigTitle('Explore', 'Places worth planning around, from the south coast to Svalbard.', html`<button type="button" class="m-icon-btn" id="mapBtn" aria-pressed="${ui.map}" aria-label="${ui.map ? 'Show the list' : 'Show the map'}" style="background:var(--paper);border:1px solid var(--frost)">${icon(ui.map ? 'list' : 'map')}</button>`, 'Places')}
    <div class="m-search">${icon('search')}<input class="input" id="q" type="search" placeholder="Bergen, fjord, northern lights…" value="${ui.q}" autocomplete="off" enterkeyhint="search" aria-label="Find a place"></div>
    <div class="m-chips" id="filters"></div>
    <div class="m-sec" id="list" style="margin-top:12px">${Array.from({ length: 3 }, () => html`<div class="skel" style="aspect-ratio:16/10;border-radius:20px;margin-bottom:12px"></div>`)}</div>`);
  const { destinations, groups } = await cachedApi('/api/destinations');
  let live = {}, me = null;
  const away = d => (me ? distanceKm(me, d) : null);
  const drawFilters = () => mount($('#filters', page), html`${me ? html`<button class="chip" id="nearest" aria-pressed="${ui.nearest}">${icon('locate')}Nearest</button>` : ''}<button class="chip" aria-pressed="${ui.group === 'all'}" data-g="all">All</button>${groups.map(g => html`<button class="chip" aria-pressed="${ui.group === g.id}" data-g="${g.id}">${g.label}</button>`)}`);
  const visible = () => {
    const list = destinations.filter(d => (ui.group === 'all' || d.groups.includes(ui.group)) && (!ui.q || `${d.name} ${d.region} ${d.tagline} ${d.highlights.join(' ')}`.toLowerCase().includes(ui.q)));
    return ui.nearest && me ? list.sort((a, b) => away(a) - away(b)) : list;
  };
  const card = d => {
    const l = live[d.id]; const km = away(d);
    return html`<a class="m-dest" href="#/d/${d.id}">${photo(d.image, d, { alt: '' })}
      ${l?.now?.temp != null ? html`<span class="now">${wx(l.now.symbol)}${l.now.temp}°</span>` : ''}
      <div class="tx"><h3>${d.name}</h3><p>${d.tagline}</p><div class="meta"><span>${d.region}</span>${km != null ? html`<span>${km < 12 ? 'Where you are' : `${Math.round(km / 10) * 10 || Math.round(km)} km away`}</span>` : ''}${l?.daylight ? html`<span>${l.daylight.polar === 'polar-night' ? 'Polar night today' : l.daylight.polar === 'midnight-sun' ? 'Midnight sun today' : `${dur(l.daylight.min)} of daylight`}</span>` : ''}</div></div></a>`;
  };
  const draw = async () => {
    const vs = visible();
    map?.destroy?.(); map = null;
    if (ui.map) {
      mount($('#list', page), html`<div class="m-map"><div class="map" id="exMap" style="height:calc(100dvh - 300px);min-height:340px"></div></div><p class="m-note" style="margin-top:8px">${vs.length} places. Tap a marker, then its name.</p>`);
      map = await createMap($('#exMap', page), { lat: 65, lon: 14, zoom: 4, layers: false });
      for (const d of vs) {
        const l = live[d.id];
        map.marker({ id: d.id, lat: d.lat, lon: d.lon, kind: 'dest', html: l?.now?.temp != null ? `<div class="mk-temp" data-id="${d.id}">${String(wx(l.now.symbol, ''))}${l.now.temp}°</div>` : null, title: d.name, popup: `<b><a href="#/d/${d.id}">${d.name}</a></b><br>${d.tagline}` });
      }
      if (me) map.marker({ id: 'you', lat: me.lat, lon: me.lon, kind: 'you', label: '', title: `Trips start from ${me.name}` });
      map.fit(vs.map(d => [d.lat, d.lon]), 30, 8);
      return;
    }
    mount($('#list', page), vs.length ? html`${vs.map(card)}` : html`<div class="m-empty"><h3>No match</h3><p>Try another word or filter.</p></div>`);
  };
  drawFilters(); draw();
  $('#filters', page).addEventListener('click', e => {
    if (e.target.closest('#nearest')) { ui.nearest = !ui.nearest; drawFilters(); draw(); return; }
    const b = e.target.closest('[data-g]'); if (!b) return; ui.group = b.dataset.g; drawFilters(); draw();
  });
  let qt; $('#q', page).addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { ui.q = e.target.value.trim().toLowerCase(); draw(); }, 150); });
  $('#mapBtn', page).addEventListener('click', e => {
    ui.map = !ui.map; const b = e.currentTarget;
    b.setAttribute('aria-pressed', ui.map); b.setAttribute('aria-label', ui.map ? 'Show the list' : 'Show the map');
    b.innerHTML = String(icon(ui.map ? 'list' : 'map')); draw();
  });
  const setMe = l => { me = l && !l.abroad ? l : null; if (!me) ui.nearest = false; drawFilters(); draw(); };
  loadLocation().then(r => setMe(r.location)).catch(() => {});
  const off = onLocation(setMe);
  api('/api/destinations?weather=1&daylight=1').then(r => { live = Object.fromEntries(r.destinations.map(d => [d.id, d])); if (document.body.contains(page)) draw(); }).catch(() => {});
  return () => { off(); map?.destroy?.(); map = null; };
}
