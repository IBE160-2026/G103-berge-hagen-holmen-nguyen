// Trip page: the itinerary day by day, a map of the selected day, chat edits, bookings and costs.
import { loadTrip, refineTrip, improveTrip, tripFeature, builtinFeature, setPacking, setBooking, downloadCalendar, exportTrip, tripLink, hosted, serverCopies } from '../tripstore.js';
import { html, raw, mount, $, $$, hhmm, dur, fmtDate, nok, kr, range, toast, isoToLocalHHMM, confPill, plural } from '../ui.js';
import { icon, wx } from '../icons.js';
import { lightBand, daylightText } from '../lightband.js';
import { createMap } from '../map.js';
import { aiOn, aiLabel, researchLog, sourceLinks, urlChips, aiMeta, aiAction } from '../ai.js';

const KIND_ICON = { transport: null, meal: null, hotel: 'checkin', rest: 'rest' };
const MODE_LABEL = { rail: 'Train', bus: 'Bus', coach: 'Coach', water: 'Boat', air: 'Flight', tram: 'Tram', metro: 'Metro', foot: 'Walk' };
const STATUS = { todo: 'To do', pending: 'Pending', booked: 'Booked' };

let trip, map, selected = 0, tab = 'plan', mainEl;

export async function render(main, [id], query) {
  tab = query.get('tab') || 'plan';
  mount(main, html`<div class="page"><div class="skel" style="height:44px;width:50%"></div><div class="skel" style="height:18px;width:70%;margin-top:14px"></div><div class="skel" style="height:420px;margin-top:24px"></div></div>`);
  try { trip = await loadTrip(id); }
  catch (e) {
    if (e.status !== 404 || !hosted()) throw e;
    mount(main, html`<div class="page"><div class="empty"><h3>This trip is not in this browser</h3><p>${serverCopies() ? 'It may have been deleted. ' : ''}Trips are kept in the browser they were planned in. On the device that has it, open the trip and choose Export, then use Import on My trips here.</p><p style="margin-top:14px" class="row" ><a class="btn" href="#/trips">My trips</a><a class="btn ghost" href="#/">Plan a trip</a></p></div></div>`);
    return;
  }
  selected = 0; mainEl = main;
  draw(main);
  return () => { map?.destroy?.(); map = null; };
}

function itemIcon(it) {
  if (it.kind === 'transport') return icon(it.type === 'drive' ? 'car' : it.type === 'flight-est' || (it.legs || []).some(l => l.mode === 'air') ? 'plane' : (it.legs || []).some(l => l.mode === 'water') ? 'boat' : 'train');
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
    <div class="day-head" role="button" tabindex="0" title="Show ${d.weekday} on the map">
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

// What the planner assumed or had to change in the request (a date that does not exist, a trip longer than 14 days)
function notesHTML() {
  if (!trip.notes?.length) return '';
  return html`<div class="issue info notes" role="note">${icon('info')}<div><b>How your request was read</b><ul>${trip.notes.map(n => html`<li>${n}</li>`)}</ul></div></div>`;
}

function issuesHTML() {
  if (!trip.issues?.length && !trip.notes?.length) return '';
  return html`<div class="issues">${notesHTML()}${(trip.issues || []).map(i => html`<div class="issue ${i.severity}">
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
        ${trip.origin?.name ? html`<span class="pill" title="Where the trip starts and ends">${icon(trip.origin.source === 'device' ? 'locate' : 'home')}From ${trip.origin.name}</span>` : ''}
        <span class="pill">${icon('pin')}${trip.stays.map(x => x.name).join(', ') || trip.days[0].destName}</span>
        <span class="pill">${plural(s.travelers, 'traveller')}</span>
        <span class="pill info">${range(Math.round(trip.costs.total.min / 100) * 100, Math.round(trip.costs.total.max / 100) * 100)}</span>
        <span class="pill" title="Who read your request">${icon('sparkle')}${trip.planner?.parsedBy === 'built-in' ? 'Built-in planner' : trip.planner?.parsedBy}</span>
      </div>
    </div>
    <div class="row">
      <button class="btn ghost" id="ics" type="button">${icon('calendar')}Add to calendar</button>
      ${hosted() && serverCopies() ? html`<button class="btn ghost" id="share" type="button">${icon('link')}Copy link</button>` : ''}
      ${hosted() ? html`<button class="btn ghost" id="export" type="button" title="Save the trip as a file to open in another browser">${icon('download')}Export</button>` : ''}
      <button class="btn ghost" id="print" type="button">Print</button>
    </div>
  </header>
  <div class="trip-tabs" role="tablist">
    ${[['plan', 'Itinerary', 'plan'], ['guide', 'Guide', 'book'], ['weather', 'Weather', 'cloudsun'], ['costs', 'Budget', 'wallet'], ['packing', 'Packing', 'list'], ['bookings', `Bookings${todo ? ` (${todo} to do)` : ''}`, 'ticket'], ['stays', 'Hotels', 'bed']].map(([k, l, ic]) => html`<button role="tab" aria-selected="${tab === k}" data-tab="${k}">${icon(ic)}${l}${trip.ai?.[k === 'costs' ? 'budget' : k] ? html`<i class="ai-dot" title="Written by the AI"></i>` : ''}</button>`)}
  </div>`;
}

function draw(main) {
  const TAB_NAME = { plan: 'Itinerary', guide: 'Guide', weather: 'Weather', costs: 'Budget', packing: 'Packing', bookings: 'Bookings', stays: 'Hotels' };
  mount(main, html`<div class="page">${headHTML()}<h2 class="sr">${TAB_NAME[tab] || 'Itinerary'}</h2><section id="tabBody"></section></div>`);
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; history.replaceState(null, '', `#/trip/${trip.id}?tab=${tab}`); draw(main); }));
  $('#print').addEventListener('click', () => window.print());
  $('#ics').addEventListener('click', () => downloadCalendar(trip).catch(e => toast(e.message, 'bad')));
  $('#export')?.addEventListener('click', () => exportTrip(trip));
  $('#share')?.addEventListener('click', async () => {
    const url = tripLink(trip);
    try { await navigator.clipboard.writeText(url); toast('Link copied. Anyone with it can open and change this trip.'); }
    catch { prompt('Copy this link', url); }
  });
  map?.destroy?.(); map = null;
  if (tab === 'plan') drawPlan(main);
  else if (tab === 'bookings') drawBookings(main);
  else if (tab === 'guide') aiTab(GUIDE);
  else if (tab === 'weather') aiTab(WEATHER);
  else if (tab === 'costs') aiTab(BUDGET);
  else if (tab === 'packing') aiTab(PACKING);
  else drawStays();
}

// ------------------------------------------------------------ itinerary
function drawPlan(main) {
  const b = trip.costs.budget;
  mount($('#tabBody'), html`<div class="trip-grid">
    <div>${researchHTML()}${issuesHTML()}${trip.days.map(dayHTML)}
      ${trip.tips?.length ? html`<section class="panel"><h3>Tips</h3><ul>${trip.tips.map(t => html`<li>${t}</li>`)}</ul></section>` : ''}
      <p class="source" style="margin-top:12px">Sources: ${trip.sources.join(', ')}. Prices are estimates unless marked live. Opening hours and availability must be confirmed with each provider.</p>
    </div>
    <aside class="sticky">
      <div class="map tall" id="tripMap"></div>
      <section class="panel chat">
        <div><h3>${aiOn() ? 'Ask or change the plan' : 'Change the plan'}</h3><p class="sub" style="margin:0">${aiOn() ? `Ask anything about the trip, or say what to change. ${aiLabel()} looks things up before it answers.` : 'Say what to change. Everything else stays where it is.'}</p></div>
        <div class="chat-log" id="chatLog">${chatHTML()}</div>
        <form id="chatForm"><input class="input" name="m" placeholder="${aiOn() ? 'Is Fløibanen open on Sunday morning?' : 'Move the hike to the sunniest day'}" autocomplete="off" aria-label="Message"><button class="btn" type="submit" aria-label="Send">${icon('send')}</button></form>
        <div class="row" style="gap:6px">${aiOn() ? html`<button class="chip ai-chip" type="button" id="improve">${icon('sparkle')}Improve with AI</button>` : ''}${(aiOn() ? ['What should I wear?', 'Cheaper hotel', 'Add a museum'] : ['Cheaper hotel', 'Nothing before 9', 'Add a museum', 'One more day']).map(x => html`<button class="chip" type="button" data-say="${x}">${x}</button>`)}</div>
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
  if (!trip.chat?.length) return html`<p class="quiet small">${aiOn() ? 'Try: “what is on in Bergen that Friday evening?”, “add a jazz concert on day 2”, “is the gondola open in December?”, “move the cruise to the driest day”.' : 'Try: “move the dog sledding to Saturday”, “replace the hotel with something cheaper”, “add a museum on day 2”.'}</p>`;
  return html`${trip.chat.slice(-8).map(m => html`<div class="msg ${m.role}">${m.text}${m.changes?.length ? html`<ul>${m.changes.map(c => html`<li>${c.text}</li>`)}</ul>` : ''}${m.sources?.length ? html`<div class="msg-src">${urlChips(m.sources.map(x => x.url))}</div>` : ''}</div>`)}`;
}

function bindPlan(main) {
  $$('.day-head').forEach(h => {
    const pick = () => selectDay(+h.closest('.day').dataset.day);
    h.addEventListener('click', pick);
    h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  });
  $$('[data-op]').forEach(b => b.addEventListener('click', () => refine(main, b.dataset.label, JSON.parse(decodeURIComponent(b.dataset.op)))));
  $$('[data-say]').forEach(b => b.addEventListener('click', () => refine(main, b.dataset.say)));
  $('#improve')?.addEventListener('click', () => improve(main));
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
    const r = await refineTrip(trip, message, ops, { step: d => { const s = $('#workStep'); if (s) s.textContent = ` ${d.label.toLowerCase()}${d.detail && d.tool ? `: ${d.detail}` : ''}`; } });
    trip = r.trip || await loadTrip(trip.id);
    draw(main);
    $('#chatLog')?.scrollTo({ top: 1e6 });
    toast(r.answered ? 'Answered' : r.changes?.length ? `Updated: ${r.changes.length} change${r.changes.length > 1 ? 's' : ''}` : 'Plan checked: nothing needed to move');
  } catch (e) {
    toast(e.message, 'bad');
    $('#working')?.remove();
    $$('#chatForm input, #chatForm button').forEach(x => x.disabled = false);
  }
}

async function improve(main) {
  const log = $('#chatLog');
  log.insertAdjacentHTML('beforeend', String(html`<div class="msg assistant" id="working"><b>Checking the plan</b><span class="quiet" id="workStep"> with ${aiLabel()}</span></div>`));
  log.scrollTop = log.scrollHeight;
  $$('#chatForm input, #chatForm button, #improve').forEach(x => x.disabled = true);
  try {
    const r = await improveTrip(trip, { step: d => { const s = $('#workStep'); if (s) s.textContent = ` ${d.label.toLowerCase()}${d.detail && d.tool ? `: ${d.detail}` : ''}`; } });
    trip = r.trip || await loadTrip(trip.id);
    draw(main);
    $('#chatLog')?.scrollTo({ top: 1e6 });
    toast(r.changes?.length ? `Improved: ${r.changes.length} change${r.changes.length > 1 ? 's' : ''}` : 'The AI found nothing to change');
  } catch (e) { toast(e.message, 'bad'); $('#working')?.remove(); $$('#chatForm input, #chatForm button, #improve').forEach(x => x.disabled = false); }
}

// What the AI found while researching the trip (research mode).
function researchHTML() {
  const r = trip.ai?.research; const rv = trip.ai?.review;
  if (!r && !rv) return '';
  return html`<section class="panel ai-findings">
    <div class="row" style="justify-content:space-between"><h3>${icon('sparkle')}What the AI found</h3>${r?.meta ? html`<span class="pill info">${r.meta.usage?.webSearches || 0} searches, ${r.meta.usage?.pageReads || 0} pages, ${r.meta.usage?.toolCalls || 0} lookups</span>` : ''}</div>
    ${r?.summary ? html`<p style="margin-top:8px">${r.summary}</p>` : ''}
    ${r?.events?.length ? html`<div class="ai-events">${r.events.map(e => html`<a class="ai-event" href="${e.url || '#'}" target="_blank" rel="noopener">${icon('calendar')}<span><b>${e.title}</b><span class="quiet small">${[e.date ? fmtDate(e.date) : null, e.where].filter(Boolean).join(', ')}</span></span></a>`)}</div>` : ''}
    ${r?.findings?.length ? html`<ul class="ai-facts">${r.findings.map(f => html`<li>${f.fact}${f.url ? html` ${urlChips([f.url])}` : ''}</li>`)}</ul>` : ''}
    ${r?.warnings?.length ? html`<ul class="ai-warns">${r.warnings.map(w => html`<li>${icon('alert')}<span>${w}</span></li>`)}</ul>` : ''}
    ${rv?.notes?.length ? html`<p class="small" style="margin-top:10px"><b>Plan check:</b> ${rv.notes.join(' ')}</p>` : ''}
    ${r ? sourceLinks(r.sources, { title: 'Pages the AI used' }) : ''}
    ${r?.meta ? aiMeta(r.meta, { prefix: 'Researched by' }) : ''}
  </section>`;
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
    try { await setBooking(trip, { id, status, ref }); }
    catch (e) { toast(e.message, 'bad'); }
  };
  $$('[data-status]').forEach(sel => sel.addEventListener('change', async () => { const id = sel.dataset.status; await save(id, sel.value, $(`[data-ref="${CSS.escape(id)}"]`).value); draw(main); }));
  $$('[data-ref]').forEach(inp => inp.addEventListener('change', () => { const id = inp.dataset.ref; save(id, $(`[data-status="${CSS.escape(id)}"]`).value, inp.value); }));
  $$('[data-open]').forEach(a => a.addEventListener('click', () => { const id = a.dataset.open; if ((trip.bookingState?.[id]?.status || 'todo') === 'todo') save(id, 'pending', '').then(() => { const box = $(`[data-b="${CSS.escape(id)}"]`); box?.classList.add('pending'); const sel = $(`[data-status="${CSS.escape(id)}"]`); if (sel) sel.value = 'pending'; }); }));
}

// ------------------------------------------------------------ AI tabs: guide, weather, budget, packing
// Each tab shows the AI's version when there is one, otherwise the built-in version worked out
// from the trip's own data, with a button to let the AI research and write it.
async function aiTab(f) {
  const data = trip.ai?.[f.feature];
  mount($('#tabBody'), html`<div id="aiTop">${aiAction({ title: f.title, text: f.text, button: data ? f.again : f.button, id: 'aiGo', done: !!data, stale: data?.stale })}</div><div id="aiLog"></div><div id="aiBody"><div class="skel" style="height:240px"></div></div>`);
  let shown = data;
  if (!shown) { try { shown = await builtinFeature(trip, f.feature); } catch (e) { mount($('#aiBody'), html`<div class="empty"><p>${e.message}</p></div>`); } }
  if (shown && tab === f.tab) f.render($('#aiBody'), shown, !!data);
  $('#aiGo')?.addEventListener('click', async () => {
    const btn = $('#aiGo'); btn.disabled = true;
    const log = researchLog($('#aiLog'), f.working);
    $('#aiLog').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    try {
      const r = await tripFeature(trip, f.feature, { step: d => log.step(d), warn: d => log.warn(d) });
      log.done();
      trip = r.trip || await loadTrip(trip.id);
      if (tab === f.tab) draw(mainEl);
      toast(f.doneToast);
    } catch (e) { log.warn({ label: 'Stopped', detail: e.message }); btn.disabled = false; toast(e.message, 'bad'); }
  });
}
const itemById = id => { for (const d of trip.days) { const it = d.items.find(i => i.id === id); if (it) return { it, d }; } return null; };
const builtinNote = what => html`<p class="ai-meta">${icon('info')}<span>Built-in ${what}, worked out from the plan’s own data${aiOn() ? '. Use the button above for a researched version.' : '.'}</span></p>`;

// ---- guide
const GUIDE = { feature: 'guide', tab: 'guide', title: 'AI travel guide', text: 'The AI reads the venues’ and operators’ own pages for opening hours and prices on your dates, looks for events, and writes a guide to every stop.', button: 'Write my guide', again: 'Rewrite', working: 'Writing your guide', doneToast: 'Your guide is ready', render: renderGuide };
function renderGuide(el, g, isAI) {
  const fact = (label, v) => (v ? html`<div><dt>${label}</dt><dd>${v}</dd></div>` : '');
  mount(el, html`<div class="guide-grid">
    <div class="grid" style="gap:16px">
      ${g.intro ? html`<section class="panel guide-intro"><p class="lead">${g.intro}</p>${isAI ? aiMeta(g.meta) : builtinNote('guide')}</section>` : (isAI ? '' : builtinNote('guide'))}
      ${g.events?.length ? html`<section class="panel"><h3>${icon('calendar')} On during your trip</h3><div class="ai-events" style="margin-top:10px">${g.events.map(e => html`<a class="ai-event" href="${e.url || '#'}" target="_blank" rel="noopener">${icon('star')}<span><b>${e.title}</b><span class="quiet small">${[e.date ? fmtDate(e.date) : null, e.where, e.why].filter(Boolean).join(' · ')}</span></span></a>`)}</div></section>` : ''}
      ${g.days.map(gd => {
        const d = trip.days[gd.index]; if (!d) return '';
        const [, , dd] = d.date.split('-');
        return html`<section class="panel guide-day">
          <div class="gd-head"><div class="day-num"><b>${+dd}</b><span>${fmtDate(d.date).split(' ')[2]}</span></div><div><h3>${gd.headline || d.title}</h3><p class="quiet small">${d.weekday}, ${d.destName}</p></div></div>
          ${gd.overview ? html`<p class="gd-over">${gd.overview}</p>` : ''}
          ${gd.items.length ? html`<ol class="guide-items">${gd.items.map(gi => { const f = itemById(gi.id); if (!f) return ''; const it = f.it; return html`<li>
            <div class="ico">${itemIcon(it)}</div>
            <div class="gi-body"><div class="gi-title"><span class="num">${hhmm(it.start)}</span> ${it.title}</div>${it.place ? html`<div class="quiet small">${it.place.name}</div>` : ''}
              ${gi.about ? html`<p>${gi.about}</p>` : ''}
              ${(gi.hours || gi.price || gi.booking || gi.gettingThere) ? html`<dl class="gi-facts">${fact('Hours', gi.hours)}${fact('Price', gi.price)}${fact('Booking', gi.booking)}${fact('Getting there', gi.gettingThere)}</dl>` : ''}
              ${gi.tips?.length ? html`<ul class="gi-tips">${gi.tips.map(t => html`<li>${t}</li>`)}</ul>` : ''}
              ${urlChips(gi.sources)}
            </div></li>`; })}</ol>` : ''}
          ${gd.extras?.length ? html`<div class="ideas" style="padding:4px 0 0">${icon('bulb')}<span>If you have time:</span>${gd.extras.map(x => x.url ? html`<a class="chip" href="${x.url}" target="_blank" rel="noopener" title="${x.why || ''}">${x.title}</a>` : html`<span class="chip" title="${x.why || ''}">${x.title}</span>`)}</div>` : ''}
        </section>`;
      })}
    </div>
    <aside class="grid" style="gap:16px;align-content:start">
      ${g.places.map(p => html`<section class="panel"><h3>${p.name}</h3>${p.background ? html`<p style="margin-top:6px">${p.background}</p>` : ''}${p.localTips?.length ? html`<ul class="highlights" style="margin-top:12px">${p.localTips.map(t => html`<li>${t}</li>`)}</ul>` : ''}</section>`)}
      ${g.food?.length ? html`<section class="panel"><h3>Eat and drink</h3><ul class="plain-list">${g.food.map(f => html`<li><b>${f.dish}</b>${f.where ? html` <span class="quiet">· ${f.where}</span>` : ''}${f.why ? html`<span class="small quiet" style="display:block">${f.why}</span>` : ''}</li>`)}</ul></section>` : ''}
      ${g.phrases?.length ? html`<section class="panel"><h3>A few words of Norwegian</h3><table class="phrases">${g.phrases.map(p => html`<tr><td lang="no"><b>${p.no}</b></td><td class="quiet">${p.en}</td></tr>`)}</table></section>` : ''}
      ${g.goodToKnow?.length ? html`<section class="panel"><h3>Good to know</h3><ul class="plain-list">${g.goodToKnow.map(t => html`<li>${t}</li>`)}</ul></section>` : ''}
      ${sourceLinks(g.sources)}
    </aside>
  </div>`);
}

// ---- weather
const WEATHER = { feature: 'weather', tab: 'weather', title: 'AI weather briefing', text: 'The AI reads MET Norway’s forecast, the 50-run ECMWF ensemble for certainty, hourly data for the best windows, sea and avalanche forecasts where they matter, and says what it means for each plan.', button: 'Brief me', again: 'Update the briefing', working: 'Preparing the weather briefing', doneToast: 'Weather briefing ready', render: renderWeather };
const VERDICT = { go: ['good', 'Go'], watch: ['info', 'Watch'], rethink: ['warn', 'Rethink'] };
const RISK = { none: ['good', 'Low risk'], low: ['info', 'Some risk'], medium: ['warn', 'Watch out'], high: ['bad', 'High risk'] };
function renderWeather(el, w, isAI) {
  mount(el, html`
    <section class="panel wx-brief"><div class="row" style="justify-content:space-between;align-items:flex-start"><h2>${w.headline || 'Weather for your trip'}</h2>${w.confidence ? html`<span class="pill ${w.confidence === 'high' ? 'good' : w.confidence === 'low' ? 'warn' : 'info'}">${{ high: 'High', medium: 'Medium', low: 'Low', mixed: 'Mixed' }[w.confidence]} confidence</span>` : ''}</div>
      ${w.summary ? html`<p style="margin-top:8px;max-width:80ch">${w.summary}</p>` : ''}${isAI ? aiMeta(w.meta) : builtinNote('briefing')}</section>
    <div class="wx-days">${w.days.map(b => {
      const d = trip.days[b.index]; if (!d) return '';
      const x = d.weather; const [, , dd] = d.date.split('-'); const rk = RISK[b.risk] || RISK.low;
      return html`<article class="wx-day risk-${b.risk}">
        <div class="wx-day-head"><div class="day-num"><b>${+dd}</b><span>${fmtDate(d.date).split(' ')[2]}</span></div><div><b>${d.weekday}</b><span class="quiet small" style="display:block">${d.destName}</span></div>${x ? wx(x.symbol) : ''}<div class="wx-t">${x ? html`<b>${x.tMax}°</b><span>${x.tMin}°</span>` : ''}</div></div>
        <div class="row" style="gap:6px;margin:8px 0 4px"><span class="pill ${rk[0]}">${rk[1]}</span>${x?.confidence ? confPill(x.confidence) : ''}</div>
        <p class="wx-sum">${b.summary || ''}</p>
        ${b.details ? html`<p class="small">${b.details}</p>` : ''}
        <div class="day-band" style="padding:8px 0 2px">${lightBand(d.sun, { height: 10 })}</div>
        <dl class="gi-facts">${b.bestWindow ? html`<div><dt>Best window</dt><dd>${b.bestWindow}</dd></div>` : ''}${b.certainty ? html`<div><dt>How sure</dt><dd>${b.certainty}</dd></div>` : ''}${b.wear ? html`<div><dt>Wear</dt><dd>${b.wear}</dd></div>` : ''}</dl>
        ${b.risks?.length ? html`<ul class="ai-warns">${b.risks.map(r => html`<li>${icon('alert')}<span>${r}</span></li>`)}</ul>` : ''}
        ${b.activities?.length ? html`<div class="wx-acts">${b.activities.map(a => { const f = itemById(a.id); if (!f) return ''; const v = VERDICT[a.verdict] || VERDICT.watch; return html`<div><span class="pill ${v[0]}">${v[1]}</span><span><b>${f.it.title}</b>${a.note ? html`<span class="quiet small" style="display:block">${a.note}</span>` : ''}</span></div>`; })}</div>` : ''}
      </article>`;
    })}</div>
    ${(w.planB?.length || w.watch?.length) ? html`<div class="settings-grid" style="margin-top:16px">
      ${w.planB?.length ? html`<section class="panel"><h3>Plan B</h3><ul class="plain-list">${w.planB.map(p => html`<li>${p.index != null && trip.days[p.index] ? html`<b>${trip.days[p.index].weekday}:</b> ` : ''}${p.idea}${p.trigger ? html`<span class="small quiet" style="display:block">${p.trigger}</span>` : ''}</li>`)}</ul></section>` : ''}
      ${w.watch?.length ? html`<section class="panel"><h3>Check again</h3><ul class="plain-list">${w.watch.map(x => html`<li>${x}</li>`)}</ul></section>` : ''}
    </div>` : ''}
    <div style="margin-top:14px">${sourceLinks(w.sources)}</div>`);
}

// ---- budget
const BUDGET = { feature: 'budget', tab: 'costs', title: 'AI price research', text: 'The AI checks real prices on operators’, hotels’ and transport sites, adds the costs people forget, converts to your currency and suggests ways to save.', button: 'Research prices', again: 'Check prices again', working: 'Researching prices', doneToast: 'Budget updated with researched prices', render: renderBudget };
const CAT_COL = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#6250d6', '#56636c', '#b4372f'];
function renderBudget(el, b, isAI) {
  const tot = b.total; const cats = b.categories || [];
  const sum = cats.reduce((s, c) => s + (c.typical || (c.low + c.high) / 2), 0) || 1;
  const maxDay = Math.max(1, ...b.perDay.map(d => d.typical || 0));
  const st = b.budgetCheck?.status;
  mount(el, html`<div class="dest-grid" style="margin-top:0">
    <div class="grid" style="gap:16px">
      <section class="panel">
        <h3>Estimated total</h3><p class="sub">${plural(b.travelers || trip.spec.travelers, 'traveller')}, all ${trip.days.length} days, in Norwegian kroner.</p>
        <div class="big-total">${kr(tot.typical)} <small>NOK typical</small></div>
        <p class="quiet">Range ${kr(tot.low)}–${kr(tot.high)} NOK · ${kr(b.perPerson?.typical)} NOK per person${b.converted?.typical ? ` · about ${kr(b.converted.typical)} ${b.converted.currency}` : ''}</p>
        <div class="cost-bar" role="img" aria-label="Share of the total by category">${cats.map((c, i) => html`<i style="width:${(c.typical || (c.low + c.high) / 2) / sum * 100}%;background:${CAT_COL[i % CAT_COL.length]}" title="${c.name}"></i>`)}</div>
        <div class="legend-row">${cats.map((c, i) => html`<span><i style="background:${CAT_COL[i % CAT_COL.length]}"></i>${c.name} ${kr(c.typical || (c.low + c.high) / 2)}</span>`)}</div>
        ${b.budgetCheck && st !== 'none' ? html`<div class="divider"></div><p><span class="pill ${st === 'over' ? 'bad' : st === 'tight' ? 'warn' : 'good'}">${st === 'over' ? 'Over budget' : st === 'tight' ? 'Tight' : 'Within budget'}</span> ${b.budgetCheck.text}</p>` : ''}
        ${isAI ? aiMeta(b.meta) : builtinNote('estimate')}
      </section>
      ${cats.map((c, i) => html`<section class="panel"><div class="row" style="justify-content:space-between"><h3><i class="cat-dot" style="background:${CAT_COL[i % CAT_COL.length]}"></i>${c.name}</h3><b class="num">${range(c.low, c.high)}</b></div>
        <table class="cost-lines" style="margin-top:8px"><tbody>${c.lines.map(l => html`<tr><td>${l.label}${l.verified ? html` <span class="pill good" title="Price checked on the provider's site">Checked</span>` : ''}<span class="note">${l.basis || ''}${l.source ? html` ${urlChips([l.source])}` : ''}</span></td><td>${range(l.low, l.high)}</td></tr>`)}</tbody></table></section>`)}
    </div>
    <aside class="grid" style="gap:16px;align-content:start">
      <section class="panel"><h3>By day</h3><p class="sub">Typical spend each day: that night’s hotel, travel that day, activities and meals, and a share of local transport. The days add up to the total.</p>
        <div class="day-bars">${b.perDay.map(d => { const day = trip.days[d.index]; return html`<div class="db-row" title="${d.note || ''}"><span>${day ? day.weekday.slice(0, 3) : ''}</span><span class="db-track"><i style="width:${(d.typical || 0) / maxDay * 100}%"></i></span><span class="num">${kr(d.typical)}</span></div>`; })}
        <div class="db-row db-total"><span>Total</span><span></span><span class="num">${kr(b.perDay.reduce((t, d) => t + (d.typical || 0), 0))}</span></div></div></section>
      ${b.savings?.length ? html`<section class="panel"><h3>Ways to save</h3><ul class="plain-list">${b.savings.map(x => html`<li>${x.tip}${x.saves ? html` <span class="pill good">${x.saves}</span>` : ''}</li>`)}</ul></section>` : ''}
      ${b.forgotten?.length ? html`<section class="panel"><h3>Easy to forget</h3><ul class="plain-list">${b.forgotten.map(x => html`<li>${x}</li>`)}</ul></section>` : ''}
      ${b.payment?.length ? html`<section class="panel"><h3>Paying in Norway</h3><ul class="plain-list">${b.payment.map(x => html`<li>${x}</li>`)}</ul></section>` : ''}
      ${trip.costs.fx ? html`<p class="source">1 EUR = ${trip.costs.fx.nokPer.EUR?.toFixed(2)} NOK, 1 USD = ${trip.costs.fx.nokPer.USD?.toFixed(2)} NOK, 1 GBP = ${trip.costs.fx.nokPer.GBP?.toFixed(2)} NOK. Norges Bank, ${trip.costs.fx.date}.</p>` : ''}
      ${sourceLinks(b.sources)}
    </aside>
  </div>`);
}

// ---- packing
const PACKING = { feature: 'packing', tab: 'packing', title: 'AI packing list', text: 'The AI checks the forecast for each day, your activities and what tour operators lend, then writes a list that says why each thing is on it.', button: 'Make my list', again: 'Make a new list', working: 'Making your packing list', doneToast: 'Packing list ready', render: renderPacking };
function renderPacking(el, p, isAI) {
  const checked = trip.packing?.checked || {}; const extra = trip.packing?.extra || [];
  const key = (c, i) => `${c}|${i}`;
  const all = [...p.categories.flatMap(c => c.items.map(i => key(c.name, i.name))), ...extra.map(x => key('Own', x))];
  const done = all.filter(k => checked[k]).length;
  mount(el, html`<div class="dest-grid" style="margin-top:0">
    <div class="grid" style="gap:16px">
      <section class="panel"><div class="pack-head"><div><h3>Packing list</h3>${p.summary ? html`<p class="quiet" style="margin-top:4px">${p.summary}</p>` : ''}</div>
        <div class="pack-progress"><b class="num" id="packCount">${done}/${all.length}</b><span class="quiet small">packed</span></div></div>
        <div class="meter" style="margin-top:12px"><i id="packBar" style="left:0;width:${all.length ? done / all.length * 100 : 0}%;background:var(--moss)"></i></div>
        ${isAI ? aiMeta(p.meta) : builtinNote('list')}</section>
      ${p.categories.map(c => html`<section class="panel"><h3>${c.name}</h3><ul class="pack-list">${c.items.map(i => html`<li><label><input type="checkbox" data-pack="${key(c.name, i.name)}" ${checked[key(c.name, i.name)] ? raw('checked') : ''}><span><b>${i.name}</b>${i.qty && i.qty !== '—' ? html` <span class="qty">${i.qty}</span>` : ''}${i.essential ? html` <span class="pill info">Essential</span>` : ''}${i.why ? html`<span class="why">${i.why}</span>` : ''}</span></label></li>`)}</ul></section>`)}
      <section class="panel"><h3>Your own items</h3>
        <ul class="pack-list">${extra.map(x => html`<li><label><input type="checkbox" data-pack="${key('Own', x)}" ${checked[key('Own', x)] ? raw('checked') : ''}><span><b>${x}</b></span></label><button class="link-btn small" type="button" data-unpack="${x}">Remove</button></li>`)}</ul>
        <form id="packAdd" class="row" style="margin-top:10px;flex-wrap:nowrap"><input class="input" name="item" placeholder="Add something to bring" style="flex:1" maxlength="90"><button class="btn small" type="submit">${icon('plus')}Add</button></form></section>
    </div>
    <aside class="grid" style="gap:16px;align-content:start">
      ${p.providedByOperators?.length ? html`<section class="panel"><h3>Lent by the operators</h3><ul class="plain-list">${p.providedByOperators.map(x => html`<li><b>${x.item}</b><span class="small quiet" style="display:block">${x.by}</span></li>`)}</ul></section>` : ''}
      ${p.rentOrBuyThere?.length ? html`<section class="panel"><h3>Rent or buy there</h3><ul class="plain-list">${p.rentOrBuyThere.map(x => html`<li><b>${x.item}</b>${x.where ? html` <span class="quiet">· ${x.where}</span>` : ''}${x.why ? html`<span class="small quiet" style="display:block">${x.why}</span>` : ''}</li>`)}</ul></section>` : ''}
      ${p.leaveAtHome?.length ? html`<section class="panel"><h3>Leave at home</h3><ul class="plain-list">${p.leaveAtHome.map(x => html`<li>${x}</li>`)}</ul></section>` : ''}
      ${p.tips?.length ? html`<section class="panel"><h3>Tips</h3><ul class="plain-list">${p.tips.map(x => html`<li>${x}</li>`)}</ul></section>` : ''}
      <button class="btn ghost" type="button" id="packPrint">${icon('print')}Print the list</button>
      ${sourceLinks(p.sources)}
    </aside>
  </div>`);
  const save = async body => { try { await setPacking(trip, body); } catch (e) { toast(e.message, 'bad'); } };
  $$('[data-pack]', el).forEach(cb => cb.addEventListener('change', async () => {
    trip.packing = trip.packing || { checked: {}, extra: [] }; trip.packing.checked[cb.dataset.pack] = cb.checked;
    const n = $$('[data-pack]', el).filter(x => x.checked).length, t = $$('[data-pack]', el).length;
    $('#packCount').textContent = `${n}/${t}`; $('#packBar').style.width = `${t ? n / t * 100 : 0}%`;
    await save({ checked: { [cb.dataset.pack]: cb.checked } });
  }));
  $('#packAdd').addEventListener('submit', async e => { e.preventDefault(); const v = e.target.item.value.trim(); if (!v) return; await save({ add: v }); renderPacking(el, p, isAI); });
  $$('[data-unpack]', el).forEach(b => b.addEventListener('click', async () => { await save({ remove: b.dataset.unpack }); renderPacking(el, p, isAI); }));
  $('#packPrint').addEventListener('click', () => { document.body.classList.add('print-pack'); window.print(); setTimeout(() => document.body.classList.remove('print-pack'), 500); });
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
