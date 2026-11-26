// Trip page: the itinerary day by day, a map of the selected day, chat edits, bookings and costs.
import { api, follow } from '../api.js';
import { html, raw, mount, $, $$, hhmm, dur, fmtDate, nok, kr, range, toast, isoToLocalHHMM, confPill, plural } from '../ui.js';
import { icon, wx } from '../icons.js';
import { lightBand, daylightText } from '../lightband.js';
import { createMap } from '../map.js';

const KIND_ICON = { transport: null, meal: null, hotel: 'checkin', rest: 'rest' };
const MODE_LABEL = { rail: 'Train', bus: 'Bus', coach: 'Coach', water: 'Boat', air: 'Flight', tram: 'Tram', metro: 'Metro', foot: 'Walk' };
const STATUS = { todo: 'To do', pending: 'Pending', booked: 'Booked' };

let trip, map, selected = 0, tab = 'plan';

export async function render(main, [id], query) {
  tab = query.get('tab') || 'plan';
  mount(main, html`<div class="page"><div class="skel" style="height:44px;width:50%"></div><div class="skel" style="height:18px;width:70%;margin-top:14px"></div><div class="skel" style="height:420px;margin-top:24px"></div></div>`);
  trip = await api(`/api/trips/${id}`);
  selected = 0;
  draw(main);
  return () => { map?.destroy?.(); map = null; };
}

function itemIcon(it) {
  if (it.kind === 'transport') return icon(it.type === 'drive' ? 'car' : (it.legs || []).some(l => l.mode === 'air') ? 'plane' : (it.legs || []).some(l => l.mode === 'water') ? 'boat' : 'train');
  if (it.kind === 'meal') return icon(it.icon || 'dinner');
  return icon(it.icon || KIND_ICON[it.kind] || it.type);
}

function bookingStatus(it, d) {
  if (!it.booking?.needed) return '';
  const id = it.kind === 'transport' ? `transport:${d.index}:${it.label || it.title}` : `item:${it.requestKey || it.id}${it.repeatOf ? '@' + d.index : ''}`;
  const st = trip.bookingState?.[id]?.status || 'todo';
  return html`<span class="pill ${st === 'booked' ? 'good' : st === 'pending' ? 'warn' : ''}">${STATUS[st]}</span>`;
}

function fitPill(it) {
  if (!it.fit?.weather || it.kind !== 'activity') return '';
  const f = it.fit.weather;
  if (it.aurora) return html`<span class="pill ${it.aurora.level === 'good' ? 'good' : it.aurora.level === 'possible' ? 'info' : 'warn'}">${it.aurora.label}</span>`;
  return html`<span class="pill ${f === 'good' ? 'good' : f === 'fair' ? 'info' : 'warn'}" title="How well the forecast suits this">${f === 'good' ? 'Good weather' : f === 'fair' ? 'OK weather' : 'Poor weather'}</span>`;
}

function itemHTML(it, d, n) {
  const p = it.place;
  const end = it.end > it.start ? hhmm(it.end) : '';
  const travel = it.travel?.minutes ? html`<span class="travel">${icon(it.travel.mode === 'walk' ? 'walk' : it.travel.mode === 'car' ? 'car' : 'bus')}${it.travel.minutes} min ${it.travel.mode === 'walk' ? 'walk' : it.travel.mode === 'car' ? 'drive' : 'by ' + it.travel.mode}</span>` : '';
  const links = (it.booking?.links || []).slice(0, 3);
  const legs = it.kind === 'transport' && it.legs ? html`<div class="legs">${it.legs.filter(l => l.mode !== 'foot' || l.minutes >= 8).map(l => html`<div class="leg"><span class="num">${isoToLocalHHMM(l.start)}–${isoToLocalHHMM(l.end)}</span>${icon(l.mode === 'foot' ? 'walk' : l.mode)}<span>${MODE_LABEL[l.mode] || l.mode}${l.flight ? ` ${l.flight}` : l.line?.code ? ` ${l.line.code}` : ''} ${l.from.name} to ${l.to.name}${l.operator ? html` <span class="quiet">(${l.operator})</span>` : ''}</span></div>`)}</div>` : '';
  const more = [
    (it.tips || []).map(t => html`<p style="margin:4px 0">${t}</p>`),
    p?.openingHours ? html`<p class="quiet">Opening hours (map data): ${p.openingHours}. Check before you go.</p>` : '',
    p?.hoursText ? html`<p class="quiet">${p.hoursText.join('; ')}</p>` : '',
    p?.phone ? html`<p>${icon('phone')} ${p.phone}</p>` : '',
    p?.rating ? html`<p>Google rating ${p.rating} (${kr(p.ratingCount)} reviews)</p>` : '',
    it.fit?.notes?.length ? html`<p class="quiet">Weather note: ${it.fit.notes.join(', ')}.</p>` : '',
    it.cost && it.cost.max > 0 ? html`<p>Typical price ${range(it.cost.min, it.cost.max)} per ${it.cost.per}. Estimate only.</p>` : '',
    p?.source ? html`<p class="source">Place data: ${p.sourceUrl ? html`<a href="${p.sourceUrl}" target="_blank" rel="noopener">${p.source}</a>` : p.source}</p>` : '',
    it.source ? html`<p class="source">Times: ${it.source}</p>` : ''
  ];
  const hasMore = more.some(x => (Array.isArray(x) ? x.length : String(x).length));
  return html`<li class="item ${it.kind}" data-item="${it.id}">
    <div class="time">${hhmm(it.start)}${end && end !== hhmm(it.start) ? html`<small>${end}${it.end >= 1440 ? ` +${Math.floor(it.end / 1440)}` : ''}</small>` : ''}</div>
    <div class="ico">${itemIcon(it)}</div>
    <div class="body">
      <div class="title">${it.title}${bookingStatus(it, d)}${fitPill(it)}${it.suggestion ? html`<span class="pill">Suggestion</span>` : ''}</div>
      ${p && it.kind !== 'hotel' ? html`<div class="place">${p.name}${p.address ? `, ${p.address}` : ''}${p.distanceKm != null && p.generic ? '' : ''}</div>` : ''}
      ${it.note ? html`<div class="why">${it.note}</div>` : ''}
      ${it.why ? html`<div class="why">${it.why}</div>` : ''}
      ${legs}
      ${(travel || links.length) ? html`<div class="extras">${travel}${links.map((l, i) => html`<a class="btn small ${i ? 'quiet' : 'ghost'} ext" href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`)}</div>` : ''}
      ${hasMore ? html`<details><summary>${icon('down')}Details</summary>${more}</details>` : ''}
    </div>
  </li>`;
}

function dayHTML(d) {
  const t = daylightText(d.sun);
  const w = d.weather;
  const [, m, dd] = d.date.split('-');
  return html`<article class="day ${d.index === selected ? 'selected' : ''}" id="day-${d.index}" data-day="${d.index}">
    <div class="day-head" role="button" tabindex="0" aria-label="Show ${d.weekday} on the map">
      <div class="day-num"><b>${+dd}</b><span>${fmtDate(d.date).split(' ')[2]}</span></div>
      <div><h3>${d.weekday}: ${d.title}</h3><div class="where">${d.destName}, ${t.main === 'Polar night' ? 'polar night' : `daylight ${t.sub}`}</div></div>
      ${w ? html`<div class="wx">${wx(w.symbol)}<div><div class="temps">${w.tMax}°<span> / ${w.tMin}°</span></div><div class="conf">${w.symbol?.label || ''}</div></div></div>` : ''}
    </div>
    <div class="day-band">${lightBand(d.sun, { height: 14, items: d.items.filter(i => i.end > i.start).map(i => ({ start: i.start, end: i.end, kind: i.kind, title: i.title })) })}</div>
    ${d.note || w?.confidence ? html`<p class="day-note">${w?.confidence ? confPill(w.confidence) : ''} ${d.note || ''}</p>` : ''}
    ${(d.alerts || []).map(a => html`<div class="issue" style="margin:0 18px 10px">${icon('alert')}<div><b>${a.event} warning (${a.level})</b><p>${a.description || a.title}</p></div></div>`)}
    <ol class="items">${d.items.map((it, n) => itemHTML(it, d, n))}</ol>
    ${d.ideas?.length ? html`<div class="ideas">${icon('sparkle')}<span>Free time ideas:</span>${d.ideas.map(x => html`<button class="chip" type="button" data-add="${x}">${x}</button>`)}</div>` : ''}
  </article>`;
}

function issuesHTML() {
  if (!trip.issues?.length) return '';
  return html`<div class="issues">${trip.issues.map(i => html`<div class="issue ${i.severity}">
    ${icon(i.severity === 'info' ? 'info' : 'alert')}
    <div><b>${i.title}</b><p>${i.text}</p>
    ${i.suggestions?.length ? html`<div class="row">${i.suggestions.map((s, k) => s.op ? html`<button class="btn small ghost" data-op="${encodeURIComponent(JSON.stringify(s.op))}" data-label="${s.label}">${s.label}</button>` : html`<span class="quiet small">${s.label}</span>`)}</div>` : ''}
    </div></div>`)}</div>`;
}

function headHTML() {
  const s = trip.spec;
  const todo = trip.bookings.filter(b => (trip.bookingState?.[b.id]?.status || 'todo') !== 'booked').length;
  return html`<header class="trip-head">
    <div>
      <a class="quiet small" href="#/trips">My trips</a>
      <h1 style="font-size:clamp(30px,3.4vw,44px);margin-top:6px">${trip.title}</h1>
      <p class="summary">${trip.summary}</p>
      <div class="meta">
        <span class="pill">${icon('calendar')}${fmtDate(s.startDate)} to ${fmtDate(s.endDate)}</span>
        <span class="pill">${icon('pin')}${trip.stays.map(x => x.name).join(', ') || trip.days[0].destName}</span>
        <span class="pill">${plural(s.travelers, 'traveller')}</span>
        <span class="pill info">${range(Math.round(trip.costs.total.min / 100) * 100, Math.round(trip.costs.total.max / 100) * 100)}</span>
        <span class="pill" title="Who read your request">${icon('sparkle')}${trip.planner?.parsedBy === 'built-in' ? 'Built-in planner' : trip.planner?.parsedBy}</span>
      </div>
    </div>
    <div class="row">
      <a class="btn ghost" href="/api/trips/${trip.id}/ics" download>${icon('calendar')}Add to calendar</a>
      <button class="btn ghost" id="print" type="button">Print</button>
    </div>
  </header>
  <div class="trip-tabs" role="tablist">
    ${[['plan', 'Itinerary'], ['bookings', `Bookings${todo ? ` (${todo} to do)` : ''}`], ['costs', 'Costs'], ['stays', 'Hotels']].map(([k, l]) => html`<button role="tab" aria-selected="${tab === k}" data-tab="${k}">${l}</button>`)}
  </div>`;
}

function draw(main) {
  mount(main, html`<div class="page">${headHTML()}<section id="tabBody"></section></div>`);
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; history.replaceState(null, '', `#/trip/${trip.id}?tab=${tab}`); draw(main); }));
  $('#print').addEventListener('click', () => window.print());
  map?.destroy?.(); map = null;
  if (tab === 'plan') drawPlan(main);
  else if (tab === 'bookings') drawBookings(main);
  else if (tab === 'costs') drawCosts();
  else drawStays();
}

// ------------------------------------------------------------ itinerary
function drawPlan(main) {
  const b = trip.costs.budget;
  mount($('#tabBody'), html`<div class="trip-grid">
    <div>${issuesHTML()}${trip.days.map(dayHTML)}
      ${trip.tips?.length ? html`<section class="panel"><h3>Tips</h3><ul>${trip.tips.map(t => html`<li>${t}</li>`)}</ul></section>` : ''}
      <p class="source" style="margin-top:12px">Sources: ${trip.sources.join(', ')}. Prices are estimates unless marked live. Opening hours and availability must be confirmed with each provider.</p>
    </div>
    <aside class="sticky">
      <div class="map tall" id="tripMap"></div>
      <section class="panel chat">
        <div><h3>Change the plan</h3><p class="sub" style="margin:0">Say what to change. Everything else stays where it is.</p></div>
        <div class="chat-log" id="chatLog">${chatHTML()}</div>
        <form id="chatForm"><input class="input" name="m" placeholder="Move the hike to the sunniest day" autocomplete="off" aria-label="Change request"><button class="btn" type="submit" aria-label="Send">${icon('send')}</button></form>
        <div class="row" style="gap:6px">${['Cheaper hotel', 'Nothing before 9', 'Add a museum', 'One more day'].map(x => html`<button class="chip" type="button" data-say="${x}">${x}</button>`)}</div>
      </section>
      ${b ? html`<section class="panel"><div class="row" style="justify-content:space-between"><b>Budget</b><span class="pill ${b.status === 'over' ? 'bad' : b.status === 'tight' ? 'warn' : 'good'}">${b.status === 'over' ? 'Over budget' : b.status === 'tight' ? 'Tight' : 'Within budget'}</span></div>
        <div class="meter ${b.status}" style="margin:12px 0 8px"><i style="left:0;width:${Math.min(100, trip.costs.total.min / b.nok * 100)}%;opacity:.55"></i><i style="left:0;width:${Math.min(100, (trip.costs.total.min + trip.costs.total.max) / 2 / b.nok * 100)}%"></i></div>
        <p class="small quiet">Estimate ${range(trip.costs.total.min, trip.costs.total.max)} against ${nok(b.nok)}${b.currency !== 'NOK' ? ` (${b.amount.toLocaleString('en-US')} ${b.currency} at Norges Bank rate ${b.rate.toFixed(2)})` : ''}.</p></section>` : ''}
    </aside>
  </div>`);
  bindPlan(main);
  initMap();
}

function chatHTML() {
  if (!trip.chat?.length) return html`<p class="quiet small">Try: “move the dog sledding to Saturday”, “replace the hotel with something cheaper”, “add a museum on day 2”.</p>`;
  return html`${trip.chat.slice(-8).map(m => html`<div class="msg ${m.role}">${m.text}${m.changes?.length ? html`<ul>${m.changes.map(c => html`<li>${c.text}</li>`)}</ul>` : ''}</div>`)}`;
}

function bindPlan(main) {
  $$('.day-head').forEach(h => {
    const pick = () => selectDay(+h.closest('.day').dataset.day);
    h.addEventListener('click', pick);
    h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  });
  $$('[data-op]').forEach(b => b.addEventListener('click', () => refine(main, b.dataset.label, JSON.parse(decodeURIComponent(b.dataset.op)))));
  $$('[data-say]').forEach(b => b.addEventListener('click', () => refine(main, b.dataset.say)));
  $$('[data-add]').forEach(b => b.addEventListener('click', () => {
    const d = b.closest('.day');
    refine(main, `Add ${b.dataset.add} on day ${+d.dataset.day + 1}`);
  }));
  $('#chatForm').addEventListener('submit', e => {
    e.preventDefault();
    const v = e.target.m.value.trim(); if (!v) return;
    e.target.m.value = '';
    refine(main, v);
  });
  const log = $('#chatLog'); log.scrollTop = log.scrollHeight;
}

async function refine(main, message, ops = null) {
  const log = $('#chatLog');
  log.insertAdjacentHTML('beforeend', String(html`<div class="msg user">${message}</div><div class="msg assistant" id="working"><b>Working</b><span class="quiet" id="workStep"> reading your change</span></div>`));
  log.scrollTop = log.scrollHeight;
  $$('#chatForm input, #chatForm button').forEach(x => x.disabled = true);
  try {
    const { jobId } = await api(`/api/trips/${trip.id}/refine`, { method: 'POST', body: { message, ops } });
    const r = await follow(jobId, { step: d => { const s = $('#workStep'); if (s) s.textContent = ` ${d.label.toLowerCase()}`; } });
    trip = await api(`/api/trips/${trip.id}`);
    draw(main);
    toast(r.changes?.length ? `Updated: ${r.changes.length} change${r.changes.length > 1 ? 's' : ''}` : 'Plan checked: nothing needed to move');
  } catch (e) {
    toast(e.message, 'bad');
    $('#working')?.remove();
    $$('#chatForm input, #chatForm button').forEach(x => x.disabled = false);
  }
}

async function initMap() {
  const el = $('#tripMap'); if (!el) return;
  const d0 = trip.days[0];
  map = await createMap(el, { lat: trip.stays[0]?.hotel?.lat || 64, lon: trip.stays[0]?.hotel?.lon || 12, zoom: 11 });
  drawDayOnMap();
}

function selectDay(i) {
  selected = i;
  $$('.day').forEach(d => d.classList.toggle('selected', +d.dataset.day === i));
  drawDayOnMap();
}

function drawDayOnMap() {
  if (!map) return;
  map.clear();
  const d = trip.days[selected];
  const pts = [];
  const stay = trip.stays.find(s => s.destId === d.destId);
  if (stay?.hotel) {
    map.marker({ id: 'hotel', lat: stay.hotel.lat, lon: stay.hotel.lon, kind: 'hotel', label: String(icon('bed', 'icon')), title: stay.hotel.name, popup: `<b>${escapeHtml(stay.hotel.name)}</b><br>Your hotel` });
    pts.push([stay.hotel.lat, stay.hotel.lon]);
  }
  let n = 0;
  const seq = [];
  for (const it of d.items) {
    if (it.kind === 'transport') {
      for (const l of it.legs || []) if (l.path?.length) { map.line(l.path, { color: l.mode === 'air' ? '#142033' : '#283a5c', weight: 3, dash: l.mode === 'air' ? '6 8' : null, opacity: 0.7 }); }
      if (it.geometry?.length) map.line(it.geometry, { color: '#283a5c', weight: 4, opacity: 0.7, animate: true });
      continue;
    }
    if (!it.place || it.kind === 'hotel') continue;
    n++;
    const p = it.place;
    map.marker({ id: it.id, lat: p.lat, lon: p.lon, kind: it.kind === 'meal' ? 'meal' : '', label: n, title: `${hhmm(it.start)} ${it.title}`, popup: `<b>${hhmm(it.start)} ${escapeHtml(it.title)}</b><br>${escapeHtml(p.name)}` }, () => {
      const row = document.querySelector(`[data-item="${it.id}"]`); row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    seq.push([p.lat, p.lon]); pts.push([p.lat, p.lon]);
  }
  if (stay?.hotel && seq.length) map.line([[stay.hotel.lat, stay.hotel.lon], ...seq], { color: '#0d5c63', weight: 3, opacity: 0.85, animate: true });
  const near = pts.filter(p => Math.abs(p[0] - (stay?.hotel?.lat ?? p[0])) < 1.5);
  map.fit(near.length ? near : pts, 50, 14);
}
const escapeHtml = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------ bookings
function drawBookings(main) {
  const st = id => trip.bookingState?.[id]?.status || 'todo';
  const counts = { booked: 0, pending: 0, todo: 0 };
  for (const b of trip.bookings) counts[st(b.id)]++;
  const kindIcon = { hotel: 'bed', flight: 'plane', transit: 'train', car: 'car', tour: 'ticket', restaurant: 'dinner', website: 'globe', rail: 'train', ship: 'ship' };
  mount($('#tabBody'), html`
    <div class="progress-strip">
      <div><span class="quiet small">Booked</span><b>${counts.booked}</b></div>
      <div><span class="quiet small">Pending</span><b>${counts.pending}</b></div>
      <div><span class="quiet small">To do</span><b>${counts.todo}</b></div>
    </div>
    <div class="issue info" style="margin-bottom:16px">${icon('info')}<div><b>How booking works</b><p>TripWeaver does not pay or book for you. Each button opens the provider’s own site with your search filled in. When you have paid, mark the item booked and add the reference. An item is only “Booked” when you say so.</p></div></div>
    <div class="booking-list">${trip.bookings.map(b => {
      const s = st(b.id); const ref = trip.bookingState?.[b.id]?.ref || '';
      return html`<div class="booking ${s}" data-b="${b.id}">
        <div class="ico">${icon(kindIcon[b.kind] || 'ticket')}</div>
        <div><b>${b.title}</b><div class="quiet small">${b.when}${b.note ? `. ${b.note}` : ''}</div>
          ${b.estimate ? html`<div class="small" style="margin-top:4px">Estimate ${range(b.estimate.min, b.estimate.max)}</div>` : ''}
          <div class="links">${(b.links || []).map((l, i) => html`<a class="btn small ${i ? 'quiet' : 'ghost'} ext" href="${l.url}" target="_blank" rel="noopener" data-open="${b.id}">${l.label}</a>`)}</div></div>
        <div class="state"><select class="input" style="height:34px" data-status="${b.id}" aria-label="Status for ${b.title}">${Object.entries(STATUS).map(([k, l]) => html`<option value="${k}" ${k === s ? 'selected' : ''}>${l}</option>`)}</select>
          <input class="input ref" data-ref="${b.id}" value="${ref}" placeholder="Booking reference" aria-label="Booking reference"></div>
      </div>`;
    })}</div>`);
  const save = async (id, status, ref) => {
    try { const r = await api(`/api/trips/${trip.id}/bookings`, { method: 'PATCH', body: { id, status, ref } }); trip.bookingState = r.bookingState; }
    catch (e) { toast(e.message, 'bad'); }
  };
  $$('[data-status]').forEach(sel => sel.addEventListener('change', async () => { const id = sel.dataset.status; await save(id, sel.value, $(`[data-ref="${CSS.escape(id)}"]`).value); draw(main); }));
  $$('[data-ref]').forEach(inp => inp.addEventListener('change', () => { const id = inp.dataset.ref; save(id, $(`[data-status="${CSS.escape(id)}"]`).value, inp.value); }));
  $$('[data-open]').forEach(a => a.addEventListener('click', () => { const id = a.dataset.open; if ((trip.bookingState?.[id]?.status || 'todo') === 'todo') save(id, 'pending', '').then(() => { const box = $(`[data-b="${CSS.escape(id)}"]`); box?.classList.add('pending'); const sel = $(`[data-status="${CSS.escape(id)}"]`); if (sel) sel.value = 'pending'; }); }));
}

// ------------------------------------------------------------ costs
function drawCosts() {
  const c = trip.costs;
  const groups = { stay: 'Stays', transport: 'Transport', activity: 'Activities', food: 'Food' };
  const colors = { stay: '#2a78d6', transport: '#eb6834', activity: '#1baf7a', food: '#eda100' };
  const sums = Object.fromEntries(Object.keys(groups).map(k => [k, c.lines.filter(l => l.kind === k).reduce((s, l) => s + (l.min + l.max) / 2, 0)]));
  const total = Object.values(sums).reduce((a, b) => a + b, 0) || 1;
  mount($('#tabBody'), html`<div class="dest-grid" style="margin-top:0">
    <section class="panel">
      <h3>Estimated total</h3>
      <p class="sub">Ranges for ${plural(trip.spec.travelers, 'traveller')}. Live prices replace estimates when a price key is set.</p>
      <div style="font-size:40px;font-weight:780;letter-spacing:-.03em">${kr(c.total.min)}–${kr(c.total.max)} <span style="font-size:20px;color:var(--slate);font-weight:600">NOK</span></div>
      <div class="cost-bar" role="img" aria-label="Share of the estimate by category">${Object.keys(groups).filter(k => sums[k] > 0).map(k => html`<i style="width:${sums[k] / total * 100}%;background:${colors[k]}" title="${groups[k]} ${nok(sums[k])}"></i>`)}</div>
      <div class="legend-row">${Object.keys(groups).filter(k => sums[k] > 0).map(k => html`<span><i style="background:${colors[k]}"></i>${groups[k]} ${kr(sums[k])}</span>`)}</div>
      ${c.budget ? html`<div class="divider"></div><p><b>Budget:</b> ${c.budget.amount.toLocaleString('en-US')} ${c.budget.currency}${c.budget.currency !== 'NOK' ? ` = ${nok(c.budget.nok)} (Norges Bank, ${c.budget.rateDate})` : ''}. <span class="pill ${c.budget.status === 'over' ? 'bad' : c.budget.status === 'tight' ? 'warn' : 'good'}">${c.budget.status === 'over' ? 'Over budget' : c.budget.status === 'tight' ? 'Tight' : 'Within budget'}</span></p>` : ''}
      ${c.fx ? html`<p class="source" style="margin-top:12px">1 EUR = ${c.fx.nokPer.EUR?.toFixed(2)} NOK, 1 USD = ${c.fx.nokPer.USD?.toFixed(2)} NOK, 1 GBP = ${c.fx.nokPer.GBP?.toFixed(2)} NOK. Norges Bank, ${c.fx.date}.</p>` : ''}
    </section>
    <section class="panel">
      <h3>Line by line</h3>
      <table class="cost-lines"><tbody>${c.lines.map(l => html`<tr><td>${l.label}<span class="note">${l.note || ''}${l.live ? ' (live price)' : ''}</span></td><td>${range(l.min, l.max)}</td></tr>`)}</tbody></table>
    </section>
  </div>`);
}

// ------------------------------------------------------------ hotels
async function drawStays() {
  mount($('#tabBody'), html`<div class="dest-grid" style="margin-top:0"><div>${trip.stays.map(s => html`<div class="stay-card">
    <div>
      <span class="quiet small">${s.name}, ${fmtDate(s.checkIn)} to ${fmtDate(s.checkOut)}, ${plural(s.nights, 'night')}</span>
      <h4 style="margin-top:4px">${s.hotel?.name || 'No hotel picked'}</h4>
      <p class="small" style="margin-top:6px">${s.why}</p>
      <p class="small quiet" style="margin-top:6px">${s.price.live ? `Live price ${nok(s.price.min)} per night (${s.price.source})` : `Typical ${range(s.price.min, s.price.max)} per room and night (estimate)`}</p>
      <div class="links">${s.links.map((l, i) => html`<a class="btn small ${i ? 'quiet' : 'ghost'} ext" href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`)}</div>
      ${s.alternatives?.length ? html`<div class="divider"></div><p class="label">Other options nearby</p>${s.alternatives.map(a => html`<div class="place-row" style="cursor:default"><div><b>${a.name}</b><div class="m">${a.avgKm} km from your activities on average${a.stars ? `, ${a.stars} stars` : ''}</div></div>${a.website ? html`<a class="small ext" href="${a.website}" target="_blank" rel="noopener">Website</a>` : ''}</div>`)}` : ''}
    </div>
  </div>`)}</div><div class="map tall" id="stayMap"></div></div>`);
  map = await createMap($('#stayMap'), { lat: trip.stays[0]?.hotel?.lat || 64, lon: trip.stays[0]?.hotel?.lon || 12, zoom: 12 });
  const pts = [];
  for (const s of trip.stays) {
    if (s.hotel) { map.marker({ id: s.hotel.id, lat: s.hotel.lat, lon: s.hotel.lon, kind: 'hotel', label: String(icon('bed')), title: s.hotel.name, popup: `<b>${escapeHtml(s.hotel.name)}</b><br>Picked hotel` }); pts.push([s.hotel.lat, s.hotel.lon]); }
    (s.alternatives || []).forEach((a, i) => { map.marker({ id: a.id, lat: a.lat, lon: a.lon, kind: 'dim', label: i + 1, title: a.name, popup: `<b>${escapeHtml(a.name)}</b><br>Alternative` }); pts.push([a.lat, a.lon]); });
    for (const d of trip.days.filter(x => x.destId === s.destId)) for (const it of d.items) if (it.kind === 'activity' && it.place) { map.marker({ id: it.id, lat: it.place.lat, lon: it.place.lon, label: '•', title: it.title, popup: `<b>${escapeHtml(it.title)}</b><br>${escapeHtml(it.place.name)}` }); pts.push([it.place.lat, it.place.lon]); }
  }
  map.fit(pts, 40, 14);
}
