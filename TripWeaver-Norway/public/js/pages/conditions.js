// Conditions: weather warnings, tonight's northern lights outlook, daylight everywhere, exchange rates.
import { api, cachedApi } from '../api.js';
import { html, mount, $, $$, hhmm, errorBox, fmtDate, today } from '../ui.js';
import { icon } from '../icons.js';
import { lightBand, daylightText, legend } from '../lightband.js';
import { kpChart, kpLegend } from '../charts.js';
import { createMap } from '../map.js';

const LV = { yellow: '#e8b400', orange: '#e26a00', red: '#c9241c' };
let map;
export async function render(main) {
  mount(main, html`<div class="page">
    <div class="page-head"><div><h1 style="font-size:40px">Conditions now</h1><p>What affects plans across Norway today: official weather warnings, the northern lights outlook for tonight and how much daylight each place gets.</p></div></div>
    <div class="cond-grid">
      <section class="panel"><div class="row" style="justify-content:space-between"><div><h3>Weather warnings</h3><p class="sub" style="margin:0">MET Norway, valid now</p></div><div class="seg" id="dom"><button type="button" data-d="land" aria-pressed="true">Land</button><button type="button" data-d="marine" aria-pressed="false">Sea</button></div></div>
        <div class="map" id="wMap" style="height:340px;margin:14px 0"></div><div id="alerts"></div></section>
      <section class="panel"><h3>Northern lights tonight</h3><p class="sub">Kp forecast from NOAA, cloud cover from MET Norway, darkness from the sun’s position.</p>
        <div id="kp"><div class="skel" style="height:160px"></div></div><div id="kpLeg" style="margin:8px 0 14px"></div><div id="aur"></div></section>
      <section class="panel"><h3>Daylight today, south to north</h3><p class="sub">${fmtDate(today())}, with the time now marked</p><div class="band-rows" id="day"></div><div style="margin-top:12px;color:var(--slate)">${legend()}</div></section>
      <section class="panel"><h3>Exchange rates</h3><p class="sub">Norwegian kroner per unit, from Norges Bank</p><div id="fx"></div></section>
    </div>
  </div>`);
  map = await createMap($('#wMap'), { lat: 65, lon: 14, zoom: 4, layers: false });
  let domain = 'land', alerts = [];
  const drawAlerts = () => {
    const list = alerts.filter(a => (a.domain || 'land') === domain);
    map.clear();
    for (const a of list) if (a.geometry) map.polygon(a.geometry, { color: LV[a.level] || '#e8b400', fillOpacity: 0.28, popup: `<b>${a.event}</b><br>${a.area}` });
    mount($('#alerts'), list.length ? html`${list.map(a => html`<div class="alert-row"><span class="lvl lvl-${a.level}"></span><div><b>${a.event}: ${a.area}</b><p class="small">${a.description}</p>${a.ends ? html`<p class="small quiet">Until ${new Date(a.ends).toLocaleString('en-GB', { timeZone: 'Europe/Oslo', weekday: 'short', hour: '2-digit', minute: '2-digit' })}</p>` : ''}</div><span class="pill ${a.level === 'red' ? 'bad' : 'warn'}">${a.level}</span></div>`)}`
      : html`<p class="quiet">No ${domain === 'land' ? 'land' : 'sea'} warnings right now.</p>`);
    if (!list.length) map.fit([[58, 5], [71, 31]], 10, 5);
  };
  $('#dom').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; domain = b.dataset.d; $$('#dom button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawAlerts(); });
  api('/api/alerts').then(r => { alerts = r.alerts; drawAlerts(); }).catch(e => mount($('#alerts'), errorBox(e.message)));

  api('/api/aurora/places').then(r => {
    kpChart($('#kp'), r.series, null);
    mount($('#kpLeg'), kpLegend(null));
    mount($('#aur'), html`<table class="aurora-table"><thead><tr><th>Place</th><th>Tonight</th><th class="n">Cloud</th><th class="n">Dark from</th><th class="n">Now</th></tr></thead><tbody>${r.rows.sort((a, b) => b.lat - a.lat).map(x => html`<tr><td><a href="#/d/${x.id}">${x.name}</a></td><td><span class="pill ${x.level === 'good' ? 'good' : x.level === 'possible' ? 'info' : x.level === 'none' ? '' : 'warn'}">${x.label}</span></td><td class="n">${x.cloudTonight != null ? `${x.cloudTonight}%` : '—'}</td><td class="n">${x.darkFrom != null ? hhmm(x.darkFrom) : '—'}</td><td class="n">${x.nowProbability != null ? `${x.nowProbability}%` : '—'}</td></tr>`)}</tbody></table>
      <p class="source" style="margin-top:8px">“Now” is NOAA’s OVATION estimate of aurora overhead in the next half hour. ${r.kpTonight != null ? `Highest Kp expected tonight: ${r.kpTonight.toFixed(1)}.` : ''}</p>`);
  }).catch(e => mount($('#aur'), errorBox(e.message)));

  const { destinations } = await cachedApi('/api/destinations');
  const ids = [...destinations].sort((a, b) => a.lat - b.lat).map(d => d.id).filter((id, i, a) => a.indexOf(id) === i);
  api(`/api/daylight?ids=${ids.join(',')}`).then(d => {
    mount($('#day'), html`${d.rows.map((r, i) => { const t = daylightText(r); return html`<div class="band-row sm" style="grid-template-columns:118px 1fr 104px"><div class="place" style="color:var(--granite);font-size:14px">${r.name}</div>${lightBand(r, { height: 12, now: d.now, animate: true, index: i })}<div class="len" style="color:var(--granite);font-size:13.5px">${t.main}</div></div>`; })}`);
  }).catch(e => mount($('#day'), errorBox(e.message)));

  api('/api/fx').then(r => {
    const names = { EUR: 'Euro', USD: 'US dollar', GBP: 'British pound', SEK: 'Swedish krona', DKK: 'Danish krone', CHF: 'Swiss franc', PLN: 'Polish złoty', JPY: 'Japanese yen', CAD: 'Canadian dollar', AUD: 'Australian dollar' };
    mount($('#fx'), html`<table class="aurora-table"><tbody>${['EUR', 'USD', 'GBP', 'SEK', 'DKK', 'CHF', 'PLN', 'JPY', 'CAD', 'AUD'].filter(k => r.nokPer[k]).map(k => [k, r.nokPer[k]]).map(([k, v]) => html`<tr><td><b>${k}</b> <span class="quiet">${names[k] || ''}</span></td><td class="n">${v < 1 ? v.toFixed(4) : v.toFixed(2)} NOK</td></tr>`)}</tbody></table><p class="source" style="margin-top:8px">Norges Bank, ${r.date}</p>`);
  }).catch(e => mount($('#fx'), errorBox(e.message)));
  return () => { map?.destroy(); map = null; };
}
