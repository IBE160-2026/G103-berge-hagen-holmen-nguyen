// Destination: photo, live forecast, daylight this week, northern lights, getting there, nearby places.
import { api } from '../api.js';
import { html, mount, $, $$, fmtDate, today, addDays, errorBox, hhmm, dur, scene } from '../ui.js';
import { icon } from '../icons.js';
import { lightBand, daylightText, legend } from '../lightband.js';
import { hourlyChart, forecastTable, kpChart, kpLegend } from '../charts.js';
import { createMap } from '../map.js';

const TABS = [
  { id: 'stay', label: 'Stay', cats: ['hotel'] },
  { id: 'eat', label: 'Eat', cats: ['restaurant', 'cafe'] },
  { id: 'see', label: 'See', cats: ['museum', 'sight', 'viewpoint'] },
  { id: 'do', label: 'Do', cats: ['hike', 'boat', 'spa', 'ski'] }
];
let map;

export async function render(main, [id]) {
  mount(main, html`<div class="page"><div class="dest-hero skel" style="border-radius:22px"></div></div>`);
  const d = await api(`/api/destinations/${id}`);
  const c = d.credit;
  const north = d.lat >= 62;
  mount(main, html`<div class="page">
    <section class="dest-hero">
      ${d.image ? html`<img src="${d.image}" alt="${d.name}">` : scene(d)}
      ${c ? html`<span class="credit">Photo: ${c.artist || 'Wikimedia Commons'}${c.license ? `, ${c.license}` : ''} ${c.descUrl ? html`<a href="${c.descUrl}" target="_blank" rel="noopener">source</a>` : ''}</span>` : ''}
      <div class="tx"><div><span style="color:#cfd9e6">${d.region}, ${d.area}</span><h1>${d.name}</h1><p class="tag">${d.tagline}</p></div>
        <button class="btn big" id="planHere">${icon('sparkle')}Plan a trip here</button></div>
    </section>
    <div class="dest-grid">
      <div class="grid" style="gap:20px">
        <section class="panel"><h3>About</h3><p style="margin:8px 0 14px">${d.blurb}</p>
          <ul class="highlights">${d.highlights.map(h => html`<li>${h}</li>`)}</ul>
          ${d.wiki?.extract ? html`<div class="divider"></div><p class="small quiet">${d.wiki.extract.slice(0, 420)}${d.wiki.extract.length > 420 ? '…' : ''} <a href="${d.wiki.url}" target="_blank" rel="noopener">Wikipedia</a></p>` : ''}
        </section>
        <section class="panel"><h3>Weather</h3><p class="sub">Next 48 hours and 10 days from MET Norway (yr.no data).</p>
          <div id="hourly">${'' }<div class="skel" style="height:200px"></div></div><div class="divider"></div><div id="daily"><div class="skel" style="height:240px"></div></div>
          <p class="source" id="wxSrc" style="margin-top:10px"></p></section>
        <section class="panel"><h3>Daylight this week</h3><p class="sub">Sunrise and sunset from MET Norway; twilight calculated for the same spot.</p><div class="band-rows" id="week"></div><div style="margin-top:12px;color:var(--slate)">${legend()}</div></section>
        <section class="panel"><div class="row" style="justify-content:space-between"><div><h3>Nearby</h3><p class="sub" style="margin:0">Places from OpenStreetMap${''}</p></div><div class="seg" id="tabs">${TABS.map((t, i) => html`<button type="button" data-t="${t.id}" aria-pressed="${i === 0}">${t.label}</button>`)}</div></div>
          <div class="dest-grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);margin-top:14px"><div class="place-list" id="places"></div><div class="map" id="dMap" style="height:520px"></div></div></section>
      </div>
      <aside class="grid" style="gap:20px">
        ${north ? html`<section class="panel"><h3>Northern lights</h3><p class="sub">NOAA forecast of geomagnetic activity (Kp). Clear, dark skies matter as much.</p><div id="aurNow"></div><div id="kp"><div class="skel" style="height:160px"></div></div><div id="kpLeg"></div></section>` : ''}
        <section class="panel"><h3>Getting there</h3><p class="sub">Nearest airports and the fastest public transport from Oslo.</p>
          <div id="airports">${d.nearestAirports.map(a => html`<div class="place-row" style="cursor:default"><div><b>${a.city}</b> <span class="quiet">(${a.iata})</span><div class="m">${a.name}, ${a.km} km away</div></div><a class="btn small ghost" href="#/flights?from=OSL&to=${a.iata}">Flights</a></div>`)}</div>
          <div id="fromOslo" style="margin-top:10px"></div></section>
        <section class="panel" id="alertsBox" hidden><h3>Weather warnings</h3><div id="alerts"></div></section>
      </aside>
    </div>
  </div>`);
  $('#planHere').addEventListener('click', () => {
    sessionStorage.setItem('prefill', `Three days in ${d.name}: ${d.highlights.slice(0, 3).join(', ').toLowerCase()}.`);
    location.hash = '#/';
  });

  // weather
  api(`/api/weather?lat=${d.lat}&lon=${d.lon}`).then(w => {
    hourlyChart($('#hourly'), w.hourly);
    mount($('#daily'), forecastTable(w.daily.slice(0, 10)));
    mount($('#wxSrc'), html`MET Norway, updated ${w.updated ? new Date(w.updated).toLocaleString('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) : 'recently'}. CC BY 4.0.`);
  }).catch(e => mount($('#daily'), errorBox(e.message)));

  // daylight week
  api(`/api/sun?lat=${d.lat}&lon=${d.lon}&date=${today()}&days=7`).then(r => {
    mount($('#week'), html`${r.days.map((s, i) => { const t = daylightText(s); return html`<div class="band-row sm" style="grid-template-columns:86px 1fr 110px"><div class="place" style="color:var(--granite)">${fmtDate(s.date).split(' ').slice(0, 2).join(' ')}</div>${lightBand(s, { height: 14, animate: true, index: i })}<div class="len" style="color:var(--granite)">${t.main}<small style="color:var(--slate)">${t.sub}</small></div></div>`; })}`);
  }).catch(() => mount($('#week'), html`<p class="quiet">Daylight data unavailable.</p>`));

  // aurora
  if (north) api(`/api/aurora?lat=${d.lat}&lon=${d.lon}`).then(a => {
    kpChart($('#kp'), a.kp, a.kpNeeded, `Kp ${a.kpNeeded} is enough here`);
    mount($('#kpLeg'), kpLegend(a.kpNeeded));
    if (a.now) mount($('#aurNow'), html`<p style="margin-bottom:10px"><b style="font-size:26px">${a.now.probability}%</b> <span class="quiet">chance of aurora overhead right now (NOAA OVATION model)</span></p>`);
  }).catch(() => mount($('#kp'), html`<p class="quiet small">Aurora data unavailable.</p>`));

  // from Oslo
  if (d.id !== 'oslo') {
    const date = addDays(today(), 7);
    api('/api/transit', { method: 'POST', body: { from: { name: 'Oslo S', lat: 59.9111, lon: 10.7528 }, to: { name: d.name, lat: d.lat, lon: d.lon }, date, time: '07:00' } }).then(r => {
      const p = r.patterns.sort((a, b) => a.minutes - b.minutes)[0];
      mount($('#fromOslo'), p ? html`<div class="divider"></div><p class="small"><b>From Oslo on ${fmtDate(date)}:</b> ${dur(p.minutes)}, ${p.changes} change${p.changes === 1 ? '' : 's'}, by ${p.modes.map(m => ({ air: 'plane', rail: 'train', bus: 'bus', coach: 'bus', water: 'boat' }[m] || m)).join(', ')}.</p><a class="btn small ghost" style="margin-top:8px" href="#/transport?to=${encodeURIComponent(d.name)}&tlat=${d.lat}&tlon=${d.lon}">See journeys</a>` : '');
    }).catch(() => {});
  }
  api(`/api/alerts?lat=${d.lat}&lon=${d.lon}`).then(r => {
    if (!r.alerts.length) return;
    $('#alertsBox').hidden = false;
    mount($('#alerts'), html`${r.alerts.map(a => html`<div class="alert-row"><span class="lvl lvl-${a.level}"></span><div><b>${a.event}</b><p class="small">${a.description}</p>${a.instruction ? html`<p class="small quiet">${a.instruction}</p>` : ''}</div><span class="pill">${a.level}</span></div>`)}<p class="source">MET Norway MetAlerts</p>`);
  }).catch(() => {});

  // nearby
  map = await createMap($('#dMap'), { lat: d.lat, lon: d.lon, zoom: 12, layers: true });
  const loadTab = async t => {
    mount($('#places'), html`${[1, 2, 3, 4, 5].map(() => html`<div class="skel" style="height:40px;margin:8px 0"></div>`)}`);
    const all = [];
    for (const cat of t.cats) {
      try { const r = await api(`/api/places?lat=${d.lat}&lon=${d.lon}&cat=${cat}&limit=20`); all.push(...r.places); } catch {}
    }
    all.sort((a, b) => a.distanceKm - b.distanceKm);
    const list = all.slice(0, 30);
    mount($('#places'), list.length ? html`${list.map((p, i) => html`<div class="place-row" data-i="${i}"><div><b>${p.name}</b><div class="m">${[p.kind?.replace(/_/g, ' '), p.cuisine, p.stars ? `${p.stars} stars` : null].filter(Boolean).join(', ')}${p.address ? `, ${p.address}` : ''}</div></div><div class="m num">${p.distanceKm} km</div></div>`)}<p class="source" style="padding:10px 4px">${list[0]?.source || 'OpenStreetMap'}. Check opening hours before you go.</p>`
      : html`<p class="quiet" style="padding:12px 4px">Nothing found in the map data for this category.</p>`);
    map.clear();
    map.marker({ id: 'c', lat: d.lat, lon: d.lon, kind: 'dest', title: d.name });
    list.forEach((p, i) => map.marker({ id: p.id, lat: p.lat, lon: p.lon, label: i + 1, kind: t.id === 'eat' ? 'meal' : t.id === 'stay' ? 'hotel' : '', title: p.name, popup: `<b>${p.name.replace(/</g, '&lt;')}</b>${p.website ? `<br><a href="${p.website}" target="_blank" rel="noopener">Website</a>` : ''}` }));
    map.fit(list.map(p => [p.lat, p.lon]).concat([[d.lat, d.lon]]), 30, 15);
    $$('.place-row[data-i]').forEach(r => r.addEventListener('click', () => { const p = list[+r.dataset.i]; map.flyTo(p.lat, p.lon, 16); }));
  };
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; $$('#tabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); loadTab(TABS.find(t => t.id === b.dataset.t)); });
  loadTab(TABS[0]);
  return () => { map?.destroy(); map = null; };
}
