// Explore: curated Norwegian destinations on a map, with live temperature and today's daylight.
import { api, cachedApi } from '../api.js';
import { html, mount, $, $$, dur, photo } from '../ui.js';
import { icon, wx } from '../icons.js';
import { createMap } from '../map.js';
import { loadLocation, onLocation, distanceKm } from '../location.js';

let map;
export async function render(main) {
  mount(main, html`<div class="page">
    <div class="page-head"><div><h1 style="font-size:40px">Explore Norway</h1><h2 class="sr">Places</h2><p>Twenty-four places worth planning around, from the south coast to Svalbard. Temperatures and daylight are live.</p></div>
      <label class="field" style="min-width:240px"><span>Find a place</span><input class="input" id="q" placeholder="Bergen, Lofoten, fjord…"></label></div>
    <div class="filters" id="filters"></div>
    <div class="explore-grid"><div class="dest-list" id="list">${Array.from({ length: 6 }, () => html`<div class="dest-card"><div class="ph skel" style="border-radius:0"></div><div class="tx"><div class="skel" style="width:60%"></div><div class="skel" style="width:90%"></div></div></div>`)}</div>
      <aside class="sticky"><div class="map tall" id="exMap"></div></aside></div>
  </div>`);
  const { destinations, groups } = await cachedApi('/api/destinations');
  let group = 'all', q = '', nearest = false, me = null;
  const drawFilters = () => mount($('#filters'), html`<button class="chip" aria-pressed="${group === 'all'}" data-g="all">All</button>${groups.map(g => html`<button class="chip" aria-pressed="${group === g.id}" data-g="${g.id}">${g.label}</button>`)}
    ${me ? html`<span class="grow"></span><button class="chip" id="nearest" aria-pressed="${nearest}" title="Sort by distance from where your trips start">${icon('locate')}Nearest to ${me.name}</button>` : ''}`);
  drawFilters();
  let live = {};
  const away = d => (me ? distanceKm(me, d) : null);
  const visible = () => {
    const list = destinations.filter(d => (group === 'all' || d.groups.includes(group)) && (!q || (d.name + ' ' + d.region + ' ' + d.tagline + ' ' + d.highlights.join(' ')).toLowerCase().includes(q)));
    return nearest && me ? list.sort((a, b) => away(a) - away(b)) : list;
  };
  const card = d => {
    const l = live[d.id];
    return html`<a class="dest-card" href="#/d/${d.id}" data-id="${d.id}">
      <div class="ph">${photo(d.image, d, { alt: d.name, lazy: false })}${l?.now?.temp != null ? html`<span class="now">${wx(l.now.symbol)}${l.now.temp}°</span>` : ''}</div>
      <div class="tx"><h3>${d.name}</h3><span class="reg">${d.region}, ${d.area}</span><p>${d.tagline}</p>
      ${me ? html`<span class="quiet small dist">${icon('locate')}${away(d) < 12 ? 'Where you are' : `${Math.round(away(d) / 10) * 10 || Math.round(away(d))} km from ${me.name}`}</span>` : ''}
      ${l?.daylight ? html`<span class="quiet small">${icon('sun')} ${l.daylight.polar === 'polar-night' ? 'Polar night today' : l.daylight.polar === 'midnight-sun' ? 'Midnight sun today' : `${dur(l.daylight.min)} of daylight today`}</span>` : ''}</div></a>`;
  };
  const draw = () => {
    const vs = visible();
    mount($('#list'), vs.length ? html`${vs.map(card)}` : html`<div class="empty"><h3>No match</h3><p>Try another word or filter.</p></div>`);
    $$('.dest-card').forEach(c => {
      c.addEventListener('mouseenter', () => hot(c.dataset.id, true));
      c.addEventListener('mouseleave', () => hot(c.dataset.id, false));
    });
    drawMap(vs);
  };
  const hot = (id, on) => { document.querySelectorAll(`.mk-temp[data-id="${id}"], .mk[data-id="${id}"]`).forEach(m => m.closest('.leaflet-marker-icon')?.style.setProperty('z-index', on ? 9999 : '')); document.querySelectorAll(`[data-id="${id}"] .mk-temp, .mk-temp[data-id="${id}"]`).forEach(m => m.style.transform = on ? 'scale(1.18)' : ''); };
  const drawMap = vs => {
    if (!map) return;
    map.clear();
    for (const d of vs) {
      const l = live[d.id];
      const htmlMk = l?.now?.temp != null ? `<div class="mk-temp" data-id="${d.id}">${String(wx(l.now.symbol, ''))}${l.now.temp}°</div>` : null;
      map.marker({ id: d.id, lat: d.lat, lon: d.lon, kind: 'dest', html: htmlMk, title: d.name, popup: `<b>${d.name}</b><br>${d.tagline}<br><a href="#/d/${d.id}">Open</a>` }, () => { location.hash = `#/d/${d.id}`; });
    }
    if (me) map.marker({ id: 'you', lat: me.lat, lon: me.lon, kind: 'you', label: '', title: `Trips start from ${me.name}` });
    map.fit([...vs.map(d => [d.lat, d.lon]), ...(me && nearest ? [[me.lat, me.lon]] : [])], 30, 8);
  };
  $('#filters').addEventListener('click', e => {
    if (e.target.closest('#nearest')) { nearest = !nearest; drawFilters(); draw(); return; }
    const b = e.target.closest('[data-g]'); if (!b) return; group = b.dataset.g; drawFilters(); draw();
  });
  $('#q').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); draw(); });
  map = await createMap($('#exMap'), { lat: 65, lon: 14, zoom: 4 });
  draw();
  const setMe = l => { me = l && !l.abroad ? l : null; drawFilters(); draw(); };
  loadLocation().then(r => setMe(r.location)).catch(() => {});
  const offLoc = onLocation(setMe);
  api('/api/destinations?weather=1&daylight=1').then(r => { live = Object.fromEntries(r.destinations.map(d => [d.id, d])); draw(); }).catch(() => {});
  return () => { offLoc(); map?.destroy(); map = null; };
}
