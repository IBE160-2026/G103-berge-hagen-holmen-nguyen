// Destination: photo, live forecast, daylight this week, northern lights, getting there, nearby places.
import { api } from '../api.js';
import { html, raw, mount, $, $$, fmtDate, today, addDays, errorBox, hhmm, dur, photo, toast } from '../ui.js';
import { icon } from '../icons.js';
import { lightBand, daylightText, legend } from '../lightband.js';
import { hourlyChart, forecastTable, kpChart, kpLegend } from '../charts.js';
import { createMap } from '../map.js';
import { aiOn, researchLog, runAI, sourceLinks, aiMeta, connectCard } from '../ai.js';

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
      ${photo(d.image, d, { alt: d.name, lazy: false })}
      ${c ? html`<span class="credit">Photo: ${c.artist || 'Wikimedia Commons'}${c.license ? `, ${c.license}` : ''} ${c.descUrl ? html`<a href="${c.descUrl}" target="_blank" rel="noopener">source</a>` : ''}</span>` : ''}
      <div class="tx"><div><span style="color:#cfd9e6">${d.region}, ${d.area}</span><h1>${d.name}</h1><h2 class="sr">About ${d.name}</h2><p class="tag">${d.tagline}</p></div>
        <button class="btn big" id="planHere">${icon('sparkle')}Plan a trip here</button></div>
    </section>
    <div class="dest-grid">
      <div class="grid" style="gap:20px">
        <section class="panel"><h3>About</h3><p style="margin:8px 0 14px">${d.blurb}</p>
          <ul class="highlights">${d.highlights.map(h => html`<li>${h}</li>`)}</ul>
          ${d.wiki?.extract ? html`<div class="divider"></div><p class="small quiet">${d.wiki.extract.slice(0, 420)}${d.wiki.extract.length > 420 ? '…' : ''} <a href="${d.wiki.url}" target="_blank" rel="noopener">Wikipedia</a></p>` : ''}
        </section>
        <section class="panel" id="insider"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><h3>Insider guide</h3><p class="sub" style="margin:0">What is open and on, where to eat, and what locals would tell you, researched for the month you pick.</p></div>
          <div class="row" style="gap:8px">${raw('<select class="input" id="igMonth" style="height:34px;width:auto" aria-label="Month"></select>')}${aiOn() ? html`<button class="btn small" type="button" id="igGo">${icon('sparkle')}Write it</button>` : ''}</div></div>
          <div id="igLog" style="margin-top:12px"></div><div id="igBody"></div></section>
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

  // insider guide (AI), cached per month
  const months = Array.from({ length: 7 }, (_, i) => { const t = new Date(); t.setUTCDate(1); t.setUTCMonth(t.getUTCMonth() + i); return t.toISOString().slice(0, 7); });
  mount($('#igMonth'), html`${months.map(m => html`<option value="${m}">${new Date(m + '-01T12:00:00Z').toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</option>`)}`);
  const igRender = g => mount($('#igBody'), html`
    ${g.intro ? html`<p style="margin-top:12px;font-size:16.5px">${g.intro}</p>` : ''}
    ${g.season ? html`<p style="margin-top:10px"><b>This month:</b> ${g.season}</p>` : ''}
    ${g.highlights?.length ? html`<div class="ig-cards">${g.highlights.map(h => html`<div class="ig-card"><b>${h.url ? html`<a href="${h.url}" target="_blank" rel="noopener" class="ext">${h.name}</a>` : h.name}</b><p class="small">${h.why || ''}</p>${h.when ? html`<span class="quiet tiny">${h.when}</span>` : ''}</div>`)}</div>` : ''}
    <div class="ig-cols">
      ${g.insider?.length ? html`<div><h4>Tips from locals</h4><ul class="plain-list">${g.insider.map(t => html`<li>${t}</li>`)}</ul></div>` : ''}
      ${g.eat?.length ? html`<div><h4>Where to eat</h4><ul class="plain-list">${g.eat.map(e => html`<li><b>${e.url ? html`<a href="${e.url}" target="_blank" rel="noopener">${e.name}</a>` : e.name}</b>${e.what ? html` · ${e.what}` : ''}${e.price ? html` <span class="quiet small">(${e.price})</span>` : ''}</li>`)}</ul></div>` : ''}
      ${g.events?.length ? html`<div><h4>What is on</h4><ul class="plain-list">${g.events.map(e => html`<li>${e.url ? html`<a href="${e.url}" target="_blank" rel="noopener">${e.title}</a>` : e.title}${e.date ? html` <span class="quiet small">${e.date}</span>` : ''}</li>`)}</ul></div>` : ''}
      ${g.avoid?.length ? html`<div><h4>Avoid</h4><ul class="plain-list">${g.avoid.map(t => html`<li>${t}</li>`)}</ul></div>` : ''}
      ${g.gettingAround ? html`<div><h4>Getting around</h4><p class="small">${g.gettingAround}</p></div>` : ''}
      ${g.dayTrips?.length ? html`<div><h4>Day trips</h4><ul class="plain-list">${g.dayTrips.map(t => html`<li><b>${t.name}</b>${t.time ? html` <span class="quiet small">${t.time}</span>` : ''}${t.why ? html`<span class="small quiet" style="display:block">${t.why}</span>` : ''}</li>`)}</ul></div>` : ''}
    </div>
    <div style="margin-top:12px">${sourceLinks(g.sources)}</div>${aiMeta(g.meta)}`);
  const igLoad = async () => {
    const m = $('#igMonth').value;
    try { const g = await getGuide(d.id, m); if (!g.none) { igRender(g); if ($('#igGo')) $('#igGo').innerHTML = String(html`${icon('refresh')}Rewrite`); } else mount($('#igBody'), aiOn() ? html`<p class="quiet small" style="margin-top:10px">No guide for this month yet.</p>` : connectCard('an insider guide')); }
    catch { mount($('#igBody'), ''); }
  };
  $('#igMonth').addEventListener('change', igLoad);
  // open on the first month that already has a guide, if any
  for (const m of months) { try { const g = await getGuide(d.id, m); if (!g.none) { $('#igMonth').value = m; break; } } catch { break; } }
  $('#igGo')?.addEventListener('click', async () => {
    const b = $('#igGo'); b.disabled = true;
    const log = researchLog($('#igLog'), `Writing an insider guide to ${d.name}`);
    try { const r = await runAI(`/api/ai/destination/${d.id}`, { month: $('#igMonth').value }, log); keepGuide(d.id, $('#igMonth').value, r?.guide); log.done(); setTimeout(() => mount($('#igLog'), ''), 1200); await igLoad(); }
    catch (e) { log.warn({ label: 'Stopped', detail: e.message }); toast?.(e.message); }
    b.disabled = false;
  });
  igLoad();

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

// Insider guides: the server keeps them, and this browser keeps its own copy (on the hosted app the
// server's copy may be on another machine, or gone after a while).
const gkey = (id, m) => `tw-guide:${id}:${m}`;
function keepGuide(id, m, g) { if (!g) return; try { localStorage.setItem(gkey(id, m), JSON.stringify(g)); } catch {} }
async function getGuide(id, m) {
  try { const g = JSON.parse(localStorage.getItem(gkey(id, m)) || 'null'); if (g) return g; } catch {}
  const g = await api(`/api/ai/destination/${id}?month=${m}`);
  if (!g.none) keepGuide(id, m, g);
  return g;
}
