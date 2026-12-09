// A place (phone): the photo, what it is like now, this week's light, northern lights up north, what
// is nearby (each opens in the phone's map app), how to get there, and an AI insider guide.
import { api } from '/js/api.js';
import { html, raw, mount, $, $$, fmtDate, today, photo, toast } from '/js/ui.js';
import { icon, wx } from '/js/icons.js';
import { lightBand, daylightText } from '/js/lightband.js';
import { hourlyChart, kpChart, kpLegend } from '/js/charts.js';
import { aiOn, researchLog, runAI, sourceLinks, aiMeta } from '/js/ai.js';
import { topBar, secHead, mapUrl, osloMinutes, safeUrl } from '../kit.js';

const NEAR = [{ id: 'eat', label: 'Eat', cats: ['restaurant', 'cafe'] }, { id: 'see', label: 'See', cats: ['museum', 'sight', 'viewpoint'] }, { id: 'do', label: 'Do', cats: ['hike', 'boat', 'spa', 'ski'] }, { id: 'stay', label: 'Stay', cats: ['hotel'] }];

export async function render(page, [id]) {
  mount(page, html`${topBar({ title: '', back: '#/explore', dark: true })}<div class="skel" style="height:300px;margin-top:-52px;border-radius:0"></div>`);
  const d = await api(`/api/destinations/${id}`);
  const c = d.credit; const north = d.lat >= 62;
  mount(page, html`${topBar({ title: d.name, back: '#/explore', dark: true, solidAfter: 240 })}
    <section class="m-place-hero">${photo(d.image, d, { alt: '', lazy: false })}
      ${c ? html`<span class="credit">Photo: ${c.artist || 'Wikimedia Commons'}${c.license ? `, ${c.license}` : ''}${c.descUrl ? html` <a href="${c.descUrl}" target="_blank" rel="noopener">source</a>` : ''}</span>` : ''}
      <div class="tx"><span>${d.region}, ${d.area}</span><h1>${d.name}</h1><p>${d.tagline}</p></div></section>
    <div class="m-sec" style="margin-top:14px"><button class="btn wide" id="planHere">${icon('sparkle')}Plan a trip here</button></div>
    <section class="m-sec"><div class="m-card m-pad" id="now"><div class="skel" style="height:60px"></div></div></section>
    <section class="m-sec">${secHead('Next 48 hours')}<div class="m-card m-pad"><div id="hourly"><div class="skel" style="height:180px"></div></div><p class="source" id="wxSrc" style="margin-top:8px"></p></div></section>
    <section class="m-sec">${secHead('Daylight this week')}<div class="m-card m-pad band-rows m-week" id="week"></div></section>
    ${north ? html`<section class="m-sec">${secHead('Northern lights')}<div class="m-card m-pad"><div id="aurNow"></div><div id="kp"><div class="skel" style="height:150px"></div></div><div id="kpLeg" style="margin-top:6px"></div></div></section>` : ''}
    <section class="m-sec" id="alertsSec" hidden>${secHead('Weather warnings')}<div class="m-list" id="alerts"></div></section>
    <section class="m-sec">${secHead('Why go')}<div class="m-card m-pad"><p>${d.blurb}</p><ul class="m-hl" style="margin-top:12px">${d.highlights.map(h => html`<li>${h}</li>`)}</ul>
      ${d.wiki?.extract ? html`<p class="small quiet" style="margin-top:12px">${d.wiki.extract.slice(0, 300)}${d.wiki.extract.length > 300 ? '…' : ''} <a href="${d.wiki.url}" target="_blank" rel="noopener">Wikipedia</a></p>` : ''}</div></section>
    <section class="m-sec">${secHead('Insider guide')}<div class="m-card m-pad"><p class="small quiet">What is open and on, where to eat, and what locals would tell you, for the month you pick.</p>
      <div class="row" style="margin-top:10px;flex-wrap:nowrap">${raw('<select class="input" id="igMonth" style="flex:1" aria-label="Month"></select>')}${aiOn() ? html`<button class="btn" type="button" id="igGo">${icon('sparkle')}Write it</button>` : ''}</div>
      <div id="igLog" style="margin-top:10px"></div><div id="igBody"></div></div></section>
    <section class="m-sec">${secHead('Nearby')}<div class="seg" id="near" style="width:100%;display:grid;grid-template-columns:repeat(4,1fr)">${NEAR.map((t, i) => html`<button type="button" data-t="${t.id}" aria-pressed="${i === 0}">${t.label}</button>`)}</div><div class="m-list" id="places" style="margin-top:10px"></div></section>
    <section class="m-sec">${secHead('Getting there')}<div class="m-list">${d.nearestAirports.map(a => html`<a class="m-row" href="#/flights?to=${a.iata}"><span class="ic">${icon('plane')}</span><span><b>${a.city} (${a.iata})</b><small>${a.name}, ${a.km} km away</small></span><span class="end">${icon('chevron')}</span></a>`)}
      <a class="m-row" href="#/transport?to=${encodeURIComponent(d.name)}&tlat=${d.lat}&tlon=${d.lon}"><span class="ic">${icon('train')}</span><span><b>Trains, buses and boats</b><small>Journeys to ${d.name} from where you start</small></span><span class="end">${icon('chevron')}</span></a>
      <a class="m-row" href="#/stays?dest=${d.id}"><span class="ic">${icon('bed')}</span><span><b>Places to stay</b><small>Hotels and cabins with booking links</small></span><span class="end">${icon('chevron')}</span></a></div></section>`);

  $('#planHere', page).addEventListener('click', () => { sessionStorage.setItem('prefill', `Three days in ${d.name}: ${d.highlights.slice(0, 3).join(', ').toLowerCase()}.`); location.hash = '#/'; });

  // now and the next 48 hours
  api(`/api/weather?lat=${d.lat}&lon=${d.lon}`).then(w => {
    const n = w.now || w.hourly[0]; const today0 = w.daily?.[0];
    mount($('#now', page), html`<div class="m-now">${wx(n?.symbol || w.hourly[0]?.symbol)}<div><b style="font-size:17px">${(n?.symbol?.label || w.hourly[0]?.symbol?.label || 'Now')}</b><small>${today0 ? `Today ${today0.tMax}° / ${today0.tMin}°` : ''}${n?.wind != null ? `, wind ${Math.round(n.wind)} m/s` : ''}</small></div><span class="t">${Math.round(n?.temp ?? w.hourly[0]?.temp)}°</span></div>`);
    hourlyChart($('#hourly', page), w.hourly);
    mount($('#wxSrc', page), html`MET Norway (yr.no data), updated ${w.updated ? new Date(w.updated).toLocaleString('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit' }) : 'recently'}. CC BY 4.0.`);
  }).catch(() => {
    mount($('#now', page), html`<p class="quiet small">The forecast is not available right now. Try again in a few minutes.</p>`);
    mount($('#hourly', page), html`<p class="quiet small">No hourly forecast right now.</p>`);
  });

  api(`/api/sun?lat=${d.lat}&lon=${d.lon}&date=${today()}&days=7`).then(r => {
    mount($('#week', page), html`${r.days.map((s, i) => { const t = daylightText(s); return html`<div class="band-row sm"><div class="place">${fmtDate(s.date).split(' ').slice(0, 2).join(' ')}</div>${lightBand(s, { height: 13, now: i === 0 ? osloMinutes() : null, animate: true, index: i })}<div class="len">${t.main}</div></div>`; })}`);
  }).catch(() => mount($('#week', page), html`<p class="quiet small">Daylight data is not available right now.</p>`));

  if (north) api(`/api/aurora?lat=${d.lat}&lon=${d.lon}`).then(a => {
    kpChart($('#kp', page), a.kp, a.kpNeeded, `Kp ${a.kpNeeded} is enough here`);
    mount($('#kpLeg', page), kpLegend(a.kpNeeded));
    if (a.now) mount($('#aurNow', page), html`<p style="margin-bottom:8px"><b style="font-size:26px">${a.now.probability}%</b> <span class="quiet small">chance of aurora overhead right now (NOAA)</span></p>`);
  }).catch(() => mount($('#kp', page), html`<p class="quiet small">Aurora data is not available right now.</p>`));

  api(`/api/alerts?lat=${d.lat}&lon=${d.lon}`).then(r => {
    if (!r.alerts.length) return;
    $('#alertsSec', page).hidden = false;
    mount($('#alerts', page), html`${r.alerts.map(a => html`<div class="m-warn-row"><span class="lv" style="background:${{ yellow: '#e8b400', orange: '#e26a00', red: '#c9241c' }[a.level] || '#e8b400'}"></span><div><b>${a.event}</b><small>${a.description}</small></div></div>`)}`);
  }).catch(() => {});

  // insider guide (AI), kept per month in this browser too
  const months = Array.from({ length: 7 }, (_, i) => { const t = new Date(); t.setUTCDate(1); t.setUTCMonth(t.getUTCMonth() + i); return t.toISOString().slice(0, 7); });
  mount($('#igMonth', page), html`${months.map(m => html`<option value="${m}">${new Date(m + '-01T12:00:00Z').toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</option>`)}`);
  const gkey = m => `tw-guide:${d.id}:${m}`;
  const getGuide = async m => { try { const g = JSON.parse(localStorage.getItem(gkey(m)) || 'null'); if (g) return g; } catch {} const g = await api(`/api/ai/destination/${d.id}?month=${m}`); if (!g.none) try { localStorage.setItem(gkey(m), JSON.stringify(g)); } catch {} return g; };
  const igLoad = async () => {
    const m = $('#igMonth', page).value;
    try {
      const g = await getGuide(m);
      if (g.none) { mount($('#igBody', page), html`<p class="quiet small" style="margin-top:10px">${aiOn() ? 'No guide for this month yet.' : 'Add an AI model in Settings to write insider guides.'}</p>`); return; }
      if ($('#igGo', page)) $('#igGo', page).innerHTML = String(html`${icon('refresh')}Rewrite`);
      mount($('#igBody', page), html`<div class="m-prose" style="margin-top:12px">
        ${g.intro ? html`<p>${g.intro}</p>` : ''}${g.season ? html`<p><b>This month:</b> ${g.season}</p>` : ''}
        ${g.highlights?.length ? html`<div class="m-list" style="margin-top:10px">${g.highlights.map(h => safeUrl(h.url) ? html`<a class="m-row" href="${safeUrl(h.url)}" target="_blank" rel="noopener"><span class="ic">${icon('star')}</span><span><b>${h.name}</b><small>${h.why || ''}${h.when ? ` ${h.when}` : ''}</small></span><span class="end">${icon('chevron')}</span></a>` : html`<div class="m-row"><span class="ic">${icon('star')}</span><span><b>${h.name}</b><small>${h.why || ''}${h.when ? ` ${h.when}` : ''}</small></span><span></span></div>`)}</div>` : ''}
        ${g.insider?.length ? html`<p style="margin-top:12px"><b>Tips from locals</b></p><ul>${g.insider.map(t => html`<li>${t}</li>`)}</ul>` : ''}
        ${g.eat?.length ? html`<p style="margin-top:12px"><b>Where to eat</b></p><ul>${g.eat.map(e => html`<li>${safeUrl(e.url) ? html`<a href="${safeUrl(e.url)}" target="_blank" rel="noopener">${e.name}</a>` : e.name}${e.what ? `, ${e.what}` : ''}${e.price ? html` <span class="quiet">(${e.price})</span>` : ''}</li>`)}</ul>` : ''}
        ${g.events?.length ? html`<p style="margin-top:12px"><b>What is on</b></p><ul>${g.events.map(e => html`<li>${safeUrl(e.url) ? html`<a href="${safeUrl(e.url)}" target="_blank" rel="noopener">${e.title}</a>` : e.title}${e.date ? html` <span class="quiet">${e.date}</span>` : ''}</li>`)}</ul>` : ''}
        ${g.gettingAround ? html`<p style="margin-top:12px"><b>Getting around:</b> ${g.gettingAround}</p>` : ''}
        <div style="margin-top:10px">${sourceLinks(g.sources)}</div>${aiMeta(g.meta)}</div>`);
    } catch { mount($('#igBody', page), ''); }
  };
  $('#igMonth', page).addEventListener('change', igLoad);
  for (const m of months.slice(0, 3)) { try { const g = await getGuide(m); if (!g.none) { $('#igMonth', page).value = m; break; } } catch { break; } }
  igLoad();
  $('#igGo', page)?.addEventListener('click', async e => {
    const b = e.currentTarget; b.disabled = true; const m = $('#igMonth', page).value;
    const log = researchLog($('#igLog', page), `Writing an insider guide to ${d.name}`);
    try { const r = await runAI(`/api/ai/destination/${d.id}`, { month: m }, log); if (r?.guide) try { localStorage.setItem(gkey(m), JSON.stringify(r.guide)); } catch {} log.done(); setTimeout(() => mount($('#igLog', page), ''), 1000); await igLoad(); }
    catch (err) { log.warn({ label: 'Stopped', detail: err.message }); toast(err.message, 'bad'); }
    b.disabled = false;
  });

  // nearby, each place opens in the phone's map app
  const loadNear = async t => {
    mount($('#places', page), html`${[1, 2, 3, 4].map(() => html`<div class="skel" style="height:56px;border-radius:0"></div>`)}`);
    const all = [];
    for (const cat of t.cats) { try { const r = await api(`/api/places?lat=${d.lat}&lon=${d.lon}&cat=${cat}&limit=15`); all.push(...r.places); } catch {} }
    all.sort((a, b) => a.distanceKm - b.distanceKm);
    const list = all.slice(0, 15);
    mount($('#places', page), list.length ? html`${list.map(p => html`<a class="m-row" href="${safeUrl(p.website) || mapUrl(p.name, p.lat, p.lon)}" target="_blank" rel="noopener"><span class="ic">${icon(t.id === 'eat' ? 'dinner' : t.id === 'stay' ? 'bed' : t.id === 'do' ? 'hike' : 'museum')}</span><span><b>${p.name}</b><small>${[p.kind?.replace(/_/g, ' '), p.cuisine, p.stars ? `${p.stars} stars` : null].filter(Boolean).join(', ')}</small></span><span class="end">${p.distanceKm} km</span></a>`)}`
      : html`<p class="quiet small" style="padding:14px">Nothing in the map data for this.</p>`);
  };
  $('#near', page).addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; $$('#near button', page).forEach(x => x.setAttribute('aria-pressed', x === b)); loadNear(NEAR.find(t => t.id === b.dataset.t)); });
  loadNear(NEAR[0]);
}
