// Explore: curated Norwegian destinations on a map, with live temperature and today's daylight.
import { api, cachedApi } from '../api.js';
import { html, mount, $, $$, dur, scene } from '../ui.js';
import { icon, wx } from '../icons.js';
import { createMap } from '../map.js';

let map;
export async function render(main) {
  mount(main, html`<div class="page">
    <div class="page-head"><div><h1 style="font-size:40px">Explore Norway</h1><p>Twenty-four places worth planning around, from the south coast to Svalbard. Temperatures and daylight are live.</p></div>
      <label class="field" style="min-width:240px"><span>Find a place</span><input class="input" id="q" placeholder="Bergen, Lofoten, fjord…"></label></div>
    <div class="filters" id="filters"></div>
    <div class="explore-grid"><div class="dest-list" id="list">${Array.from({ length: 6 }, () => html`<div class="dest-card"><div class="ph skel" style="border-radius:0"></div><div class="tx"><div class="skel" style="width:60%"></div><div class="skel" style="width:90%"></div></div></div>`)}</div>
      <aside class="sticky"><div class="map tall" id="exMap"></div></aside></div>
  </div>`);
  const { destinations, groups } = await cachedApi('/api/destinations');
  let group = 'all', q = '';
  mount($('#filters'), html`<button class="chip" aria-pressed="true" data-g="all">All</button>${groups.map(g => html`<button class="chip" aria-pressed="false" data-g="${g.id}">${g.label}</button>`)}`);
  let live = {};
  const visible = () => destinations.filter(d => (group === 'all' || d.groups.includes(group)) && (!q || (d.name + ' ' + d.region + ' ' + d.tagline + ' ' + d.highlights.join(' ')).toLowerCase().includes(q)));
  const card = d => {
    const l = live[d.id];
    return html`<a class="dest-card" href="#/d/${d.id}" data-id="${d.id}">
      <div class="ph">${d.image ? html`<img src="${d.image}" alt="${d.name}" loading="lazy">` : scene(d)}${l?.now?.temp != null ? html`<span class="now">${wx(l.now.symbol)}${l.now.temp}°</span>` : ''}</div>
      <div class="tx"><h3>${d.name}</h3><span class="reg">${d.region}, ${d.area}</span><p>${d.tagline}</p>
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
    map.fit(vs.map(d => [d.lat, d.lon]), 30, 8);
  };
  $('#filters').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; group = b.dataset.g; $$('#filters .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
  $('#q').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); draw(); });
  map = await createMap($('#exMap'), { lat: 65, lon: 14, zoom: 4 });
  draw();
  api('/api/destinations?weather=1&daylight=1').then(r => { live = Object.fromEntries(r.destinations.map(d => [d.id, d])); draw(); }).catch(() => {});
  return () => { map?.destroy(); map = null; };
}
