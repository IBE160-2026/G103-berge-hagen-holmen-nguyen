// Trains, buses and boats (phone): journeys from where you are, each leg listed, plus the drive.
import { api } from '/js/api.js';
import { html, mount, $, isoToLocalHHMM, dur, today, addDays, debounce, fmtDate } from '/js/ui.js';
import { icon } from '/js/icons.js';
import { loadLocation, distanceKm } from '/js/location.js';
import { topBar, directionsUrl } from '../kit.js';

const MODE = { rail: 'Train', bus: 'Bus', coach: 'Coach', water: 'Boat', air: 'Flight', tram: 'Tram', metro: 'Metro', foot: 'Walk' };

function suggest(input, onPick) {
  const box = document.createElement('div'); box.className = 'm-ac-list'; box.hidden = true; input.parentElement.append(box);
  let items = [];
  input.addEventListener('input', debounce(async () => {
    const q = input.value.trim(); if (q.length < 2) { box.hidden = true; return; }
    try { items = (await api(`/api/geocode?q=${encodeURIComponent(q)}`)).results.slice(0, 6); } catch { items = []; }
    box.innerHTML = String(html`${items.map((r, i) => html`<button type="button" data-i="${i}">${icon(r.categories?.includes('airport') ? 'plane' : r.categories?.some(c => /rail|Station/i.test(c)) ? 'train' : 'pin')}<span>${r.name}<small>${[r.locality, r.county].filter(Boolean).join(', ')}</small></span></button>`)}`);
    box.hidden = !items.length;
  }, 250));
  box.addEventListener('pointerdown', e => { const b = e.target.closest('[data-i]'); if (!b) return; e.preventDefault(); const r = items[+b.dataset.i]; input.value = r.name; box.hidden = true; input.blur(); onPick(r); });
  input.addEventListener('blur', () => setTimeout(() => { box.hidden = true; }, 150));
}

export async function render(page, params, query) {
  const here = await loadLocation().then(r => r.location).catch(() => null);
  let from = here && !here.abroad ? { name: here.name, lat: here.lat, lon: here.lon } : { name: 'Oslo S', lat: 59.9111, lon: 10.7528 };
  let to = query.get('tlat') ? { name: query.get('to'), lat: +query.get('tlat'), lon: +query.get('tlon') } : { name: 'Bergen stasjon', lat: 60.3904, lon: 5.3330 };
  if (!query.get('tlat') && distanceKm(from, to) < 40) to = { name: 'Oslo S', lat: 59.9111, lon: 10.7528 };
  let modes = 'all';
  mount(page, html`${topBar({ title: 'Trains, buses and boats', back: '#/more' })}
    <section class="m-sec" style="margin-top:8px"><form class="m-card m-pad m-form" id="tf" autocomplete="off">
      <label class="field m-ac"><span>From</span><input class="input" name="from" value="${from.name}" enterkeyhint="next"></label>
      <label class="field m-ac"><span>To</span><input class="input" name="to" value="${to.name}" enterkeyhint="search"></label>
      <div class="two"><label class="field"><span>Date</span><input class="input" type="date" name="date" value="${addDays(today(), 1)}"></label><label class="field"><span>Leave after</span><input class="input" type="time" name="time" value="08:00"></label></div>
      <div class="seg" id="modes" style="display:grid;grid-template-columns:repeat(3,1fr)">${[['all', 'All'], ['no-air', 'No flights'], ['rail', 'Train']].map(([k, l], i) => html`<button type="button" data-m="${k}" aria-pressed="${i === 0}">${l}</button>`)}</div>
      <button class="btn wide" type="submit">${icon('train')}Find journeys</button></form></section>
    <section class="m-sec"><div id="pats"></div><div id="drive" style="margin-top:12px"></div></section>`);
  suggest($('[name=from]', page), r => { from = r; });
  suggest($('[name=to]', page), r => { to = r; });
  $('#modes', page).addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; modes = b.dataset.m; [...$('#modes', page).children].forEach(x => x.setAttribute('aria-pressed', x === b)); search(); });

  const search = async () => {
    const f = new FormData($('#tf', page));
    mount($('#pats', page), html`${[1, 2, 3].map(() => html`<div class="skel" style="height:96px;margin-bottom:8px;border-radius:14px"></div>`)}`);
    try {
      const r = await api('/api/transit', { method: 'POST', body: { from, to, date: f.get('date'), time: f.get('time'), modes } });
      mount($('#pats', page), r.patterns.length ? html`<p class="small" style="margin-bottom:8px"><b>${from.name} to ${to.name}, ${fmtDate(f.get('date'))}</b></p>
        <div class="m-list">${r.patterns.map(p => html`<div class="m-journey"><div class="top"><b>${isoToLocalHHMM(p.start)} – ${isoToLocalHHMM(p.end)}</b><span>${dur(p.minutes)}, ${p.changes} ${p.changes === 1 ? 'change' : 'changes'}</span></div>
          <div class="modes">${p.legs.filter(l => l.mode !== 'foot').map(l => html`<span>${icon(l.mode)}${l.flight || l.line?.code || MODE[l.mode] || l.mode}</span>`)}</div>
          <div class="m-legs">${p.legs.filter(l => l.mode !== 'foot').map(l => html`<div class="leg"><span class="t">${isoToLocalHHMM(l.start)}–${isoToLocalHHMM(l.end)}</span>${icon(l.mode)}<span>${MODE[l.mode] || l.mode} to ${l.to.name}${l.operator ? html` <span class="quiet">(${l.operator})</span>` : ''}${l.notices?.length ? html` <span class="pill warn">${l.notices[0]}</span>` : ''}</span></div>`)}</div></div>`)}</div>
        <div class="m-links">${r.links.map((l, i) => html`<a class="btn ${i ? 'quiet' : 'ghost'} ext" href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`)}</div>
        <p class="source" style="margin-top:8px">Entur journey planner, real time where operators share it.</p>`
        : html`<div class="m-empty"><h3>No journeys found</h3><p>Try another time, or allow flights.</p></div>`);
    } catch (e) { mount($('#pats', page), html`<p class="quiet small">${e.message}</p>`); }
    try {
      const d = await api(`/api/route?from=${from.lat},${from.lon}&to=${to.lat},${to.lon}&profile=car`);
      mount($('#drive', page), html`<div class="m-card m-pad"><b>${icon('car')} Driving</b><p class="small" style="margin-top:4px">${d.distanceKm} km, about ${dur(d.durationMin)} without stops${d.ferry ? `, with ${d.ferry.km} km by car ferry` : ''}.</p>
        <a class="btn ghost wide" style="margin-top:10px" href="${directionsUrl(to.lat, to.lon, 'driving')}" target="_blank" rel="noopener">${icon('map')}Directions</a>
        <p class="source" style="margin-top:8px">${d.source}. Mountain passes can close in winter: check <a href="https://www.vegvesen.no/trafikk/" target="_blank" rel="noopener">road status</a>.</p></div>`);
    } catch { mount($('#drive', page), ''); }
  };
  $('#tf', page).addEventListener('submit', e => { e.preventDefault(); document.activeElement?.blur?.(); search(); });
  search();
}
