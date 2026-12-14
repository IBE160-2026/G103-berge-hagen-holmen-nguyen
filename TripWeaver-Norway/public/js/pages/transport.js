// Transport: door-to-door public transport (Entur) and driving routes (OSRM) on one map.
import { api } from '../api.js';
import { html, mount, $, $$, isoToLocalHHMM, dur, today, addDays, debounce, errorBox, fmtDate } from '../ui.js';
import { icon } from '../icons.js';
import { loadLocation, distanceKm } from '../location.js';
import { createMap } from '../map.js';

const MODE = { rail: 'Train', bus: 'Bus', coach: 'Coach', water: 'Boat', air: 'Flight', tram: 'Tram', metro: 'Metro', foot: 'Walk' };
let map;

function autocomplete(input, onPick) {
  const box = document.createElement('div'); box.className = 'ac-list'; box.hidden = true; input.parentElement.append(box);
  let items = [], on = -1;
  const show = list => {
    items = list; on = -1;
    box.innerHTML = '';
    for (const [i, r] of list.entries()) {
      const b = document.createElement('button'); b.type = 'button';
      b.innerHTML = String(icon(r.categories?.includes('airport') ? 'plane' : r.categories?.some(c => /rail|Station/i.test(c)) ? 'train' : r.categories?.some(c => /ferry|harbour/i.test(c)) ? 'boat' : 'pin'));
      const t = document.createElement('span'); t.textContent = r.name; const s = document.createElement('small'); s.textContent = [r.locality, r.county].filter(Boolean).join(', '); t.append(s);
      b.append(t); b.addEventListener('mousedown', e => { e.preventDefault(); pick(i); }); box.append(b);
    }
    box.hidden = !list.length;
  };
  const pick = i => { const r = items[i]; if (!r) return; input.value = r.name; box.hidden = true; onPick(r); };
  input.addEventListener('input', debounce(async () => {
    const q = input.value.trim(); if (q.length < 2) return show([]);
    try { const r = await api(`/api/geocode?q=${encodeURIComponent(q)}`); show(r.results.slice(0, 7)); } catch { show([]); }
  }, 220));
  input.addEventListener('keydown', e => {
    if (box.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); on = (on + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; [...box.children].forEach((c, i) => c.classList.toggle('on', i === on)); }
    if (e.key === 'Enter' && on >= 0) { e.preventDefault(); pick(on); }
    if (e.key === 'Escape') box.hidden = true;
  });
  input.addEventListener('blur', () => setTimeout(() => box.hidden = true, 150));
}

export async function render(main, params, query) {
  // journeys start where trips start (your location or the place you set), when that is in Norway
  const here = await loadLocation().then(r => r.location).catch(() => null);
  let from = query.get('flat') ? { name: query.get('from'), lat: +query.get('flat'), lon: +query.get('flon') }
    : here && !here.abroad ? { name: here.name, lat: here.lat, lon: here.lon } : { name: 'Oslo S', lat: 59.9111, lon: 10.7528 };
  let to = query.get('tlat') ? { name: query.get('to'), lat: +query.get('tlat'), lon: +query.get('tlon') } : { name: 'Bergen stasjon', lat: 60.3904, lon: 5.3330 };
  if (!query.get('tlat') && distanceKm(from, to) < 40) to = { name: 'Oslo S', lat: 59.9111, lon: 10.7528 };
  mount(main, html`<div class="page">
    <div class="page-head"><div><h1 style="font-size:40px">Getting around</h1><h2 class="sr">Journeys and routes</h2><p>Trains, buses, boats and domestic flights from Entur, Norway’s national journey planner, and driving routes with ferry crossings flagged.</p></div></div>
    <form class="panel od" id="tform" style="margin-bottom:20px">
      <label class="field ac"><span>From</span><input class="input" name="from" value="${from.name}" autocomplete="off"></label>
      <label class="field ac"><span>To</span><input class="input" name="to" value="${to.name}" autocomplete="off"></label>
      <label class="field"><span>Date</span><input class="input" type="date" name="date" value="${addDays(today(), 1)}"></label>
      <label class="field"><span>Leave after</span><input class="input" type="time" name="time" value="08:00"></label>
      <button class="btn" type="submit">${icon('train')}Find journeys</button>
      <div class="seg" id="modes" style="grid-column:1/-1;justify-self:start">${[['all', 'All'], ['no-air', 'No flights'], ['rail', 'Train only'], ['water', 'Boat only']].map(([k, l], i) => html`<button type="button" data-m="${k}" aria-pressed="${i === 0}">${l}</button>`)}</div>
    </form>
    <div class="trip-grid"><div><div id="pats"></div><section class="panel" id="drive" style="margin-top:16px"></section></div><aside class="sticky"><div class="map tall" id="tMap"></div></aside></div>
  </div>`);
  let modes = 'all', patterns = [];
  autocomplete($('[name=from]'), r => { from = r; });
  autocomplete($('[name=to]'), r => { to = r; });
  $('#modes').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; modes = b.dataset.m; $$('#modes button').forEach(x => x.setAttribute('aria-pressed', x === b)); search(); });
  map = await createMap($('#tMap'), { lat: 61, lon: 9, zoom: 5 });

  const showPattern = i => {
    $$('.pattern').forEach(p => p.classList.toggle('on', +p.dataset.i === i));
    const p = patterns[i]; if (!p) return;
    map.clear();
    const pts = [];
    for (const l of p.legs) if (l.path?.length) { map.line(l.path, { color: { rail: '#2f6f4f', bus: '#b4372f', coach: '#b4372f', water: '#2a78d6', air: '#142033', foot: '#7d8a93' }[l.mode] || '#0d5c63', weight: l.mode === 'foot' ? 3 : 4, dash: l.mode === 'foot' || l.mode === 'air' ? '4 7' : null, animate: l.mode !== 'air' }); pts.push(...l.path.filter((_, k) => k % 10 === 0)); }
    map.marker({ id: 'from', lat: from.lat, lon: from.lon, label: 'A', title: from.name });
    map.marker({ id: 'to', lat: to.lat, lon: to.lon, label: 'B', title: to.name });
    map.fit(pts.length ? pts : [[from.lat, from.lon], [to.lat, to.lon]], 40, 13);
  };

  const search = async () => {
    const f = new FormData($('#tform'));
    mount($('#pats'), html`${[1, 2, 3].map(() => html`<div class="skel" style="height:92px;margin-bottom:10px"></div>`)}`);
    try {
      const r = await api('/api/transit', { method: 'POST', body: { from, to, date: f.get('date'), time: f.get('time'), modes } });
      patterns = r.patterns;
      mount($('#pats'), patterns.length ? html`
        <div class="row" style="justify-content:space-between;margin-bottom:10px"><b>${from.name} to ${to.name}, ${fmtDate(f.get('date'))}</b><div class="row" style="gap:6px">${r.links.map((l, i) => html`<a class="btn small ${i ? 'quiet' : 'ghost'} ext" href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`)}</div></div>
        ${patterns.map((p, i) => {
          const total = p.legs.reduce((s, l) => s + Math.max(1, l.minutes), 0);
          return html`<div class="pattern" data-i="${i}" tabindex="0">
            <div class="top"><span class="tt">${isoToLocalHHMM(p.start)} – ${isoToLocalHHMM(p.end)}</span><span class="quiet">${dur(p.minutes)}, ${p.changes} change${p.changes === 1 ? '' : 's'}</span></div>
            <div class="legbar">${p.legs.map(l => html`<i class="m-${l.mode}" style="flex:${Math.max(1, l.minutes) / total * 100}" title="${MODE[l.mode] || l.mode} ${l.line?.code || l.flight || ''} ${l.from.name} to ${l.to.name}">${l.minutes / total > 0.12 && l.mode !== 'foot' ? (l.flight || l.line?.code || MODE[l.mode]) : ''}</i>`)}</div>
            <div class="legs">${p.legs.filter(l => l.mode !== 'foot').map(l => html`<div class="leg"><span class="num">${isoToLocalHHMM(l.start)}–${isoToLocalHHMM(l.end)}</span>${icon(l.mode)}<span>${MODE[l.mode] || l.mode} ${l.flight || l.line?.code || ''} to ${l.to.name}${l.operator ? html` <span class="quiet">(${l.operator})</span>` : ''}${l.notices?.length ? html` <span class="pill warn">${l.notices[0]}</span>` : ''}</span></div>`)}</div>
          </div>`;
        })}<p class="source" style="margin-top:10px">Source: Entur journey planner. Real-time where operators share it.</p>`
        : html`<div class="empty"><h3>No journeys found</h3><p>Try another time, or allow flights.</p></div>`);
      $$('.pattern').forEach(el => { el.addEventListener('click', () => showPattern(+el.dataset.i)); el.addEventListener('keydown', e => { if (e.key === 'Enter') showPattern(+el.dataset.i); }); });
      showPattern(0);
    } catch (e) { mount($('#pats'), errorBox(e.message)); }
    // driving alternative
    try {
      mount($('#drive'), html`<div class="skel" style="height:60px"></div>`);
      const d = await api(`/api/route?from=${from.lat},${from.lon}&to=${to.lat},${to.lon}&profile=car`);
      mount($('#drive'), html`<div class="row" style="justify-content:space-between"><div><h3>${icon('car')} Driving</h3><p class="sub" style="margin:4px 0 0">${d.distanceKm} km, about ${dur(d.durationMin)} without stops${d.ferry ? `, including ${d.ferry.km} km by car ferry` : ''}.</p></div><a class="btn ghost ext" href="${d.googleMaps}" target="_blank" rel="noopener">Directions in Google Maps</a></div><p class="source" style="margin-top:8px">${d.source}. Mountain passes can close at short notice in winter: check <a href="https://www.vegvesen.no/trafikk/" target="_blank" rel="noopener">Statens vegvesen road status</a> before you drive.</p>`);
    } catch (e) { mount($('#drive'), html`<p class="quiet">No driving route available.</p>`); }
  };
  $('#tform').addEventListener('submit', e => { e.preventDefault(); search(); });
  search();
  return () => { map?.destroy(); map = null; };
}
