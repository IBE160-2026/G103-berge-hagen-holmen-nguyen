// A trip on a phone: one day at a time with the day's light as its timeline, swipe between days,
// tap a stop for directions, booking links and details; the map, bookings, the AI guide, weather,
// budget and packing list one tap away; and "Ask or change" for edits in plain words.
import { html, raw, mount, $, $$, hhmm, dur, fmtDate, nok, kr, range, toast, isoToLocalHHMM, plural, today, photo, confPill } from '/js/ui.js';
import { icon, wx } from '/js/icons.js';
import { lightBand, daylightText } from '/js/lightband.js';
import { createMap } from '/js/map.js';
import { aiOn, aiLabel, researchLog, sourceLinks, urlChips, aiMeta } from '/js/ai.js';
import { loadTrip, refineTrip, improveTrip, tripFeature, builtinFeature, setPacking, setBooking, downloadCalendar, exportTrip, tripLink, deleteTrip, hosted, serverCopies } from '/js/tripstore.js';
import { openSheet, chooser } from '../sheet.js';
import { topBar, liveTrip, tripDates, directionsUrl, mapUrl, telUrl, share, osloMinutes, safeUrl } from '../kit.js';

const MODE = { rail: 'Train', bus: 'Bus', coach: 'Coach', water: 'Boat', air: 'Flight', tram: 'Tram', metro: 'Metro', foot: 'Walk' };
const STATUS = { todo: 'To do', pending: 'Pending', booked: 'Booked' };
const VIEWS = [['days', 'Days'], ['map', 'Map'], ['bookings', 'Bookings'], ['guide', 'Guide'], ['weather', 'Weather'], ['costs', 'Budget'], ['packing', 'Packing'], ['hotels', 'Hotels']];
const KIND_ICON = { hotel: 'checkin', rest: 'rest' };

let trip, view = 'days', sel = 0, page, map = null;
// the "Ask or change" button shrinks to its icon once the day is scrolled, so it hides less of the plan
const fabSize = () => document.getElementById('ask')?.classList.toggle('mini', window.scrollY > 300);

export async function render(el, [id], query) {
  page = el; view = query.get('tab') === 'plan' ? 'days' : query.get('tab') || 'days';
  mount(page, html`${topBar({ title: '', back: '#/trips' })}<div class="m-sec"><div class="skel" style="height:220px;border-radius:20px"></div><div class="skel" style="height:44px;margin-top:14px"></div><div class="skel" style="height:300px;margin-top:14px"></div></div>`);
  try { trip = await loadTrip(id); }
  catch (e) {
    if (e.status !== 404) throw e;
    mount(page, html`${topBar({ title: 'Trip', back: '#/trips' })}<div class="m-empty" style="padding-top:40px"><h3>This trip is not on this device</h3><p>Trips are kept in the browser they were planned in. On the device that has it, open the trip, choose Export in its menu, then Import on Trips here.</p><a class="btn" href="#/trips">Trips</a></div>`);
    return;
  }
  const t = today();
  sel = trip.days.findIndex(d => d.date === t); if (sel < 0) sel = 0;
  draw();
  window.addEventListener('scroll', fabSize, { passive: true });
  return () => { window.removeEventListener('scroll', fabSize); map?.destroy?.(); map = null; };
}

// ------------------------------------------------------------------ frame
function draw() {
  const s = trip.spec;
  const dest = trip.stays?.[0]?.destId || trip.days[0]?.destId;
  const cover = dest && !String(dest).startsWith('x-') ? `/img/destinations/${dest}.jpg` : null;
  const todo = trip.bookings.filter(b => (trip.bookingState?.[b.id]?.status || 'todo') !== 'booked').length;
  mount(page, html`${topBar({ title: trip.title, back: '#/trips', dark: true, solidAfter: 190, actions: html`<button type="button" class="m-icon-btn" id="menu" aria-label="Trip menu">${icon('more')}</button>` })}
    <section class="m-trip-hero">${photo(cover, { id: dest || 'trip', name: trip.title, lat: trip.days[0]?.lat || 64 }, { lazy: false })}
      <div class="tx">${liveTrip({ startDate: s.startDate, endDate: s.endDate }) ? html`<span class="m-live">Happening now</span>` : ''}<h1>${trip.title}</h1>
        <p>${tripDates(s.startDate, s.endDate)}, ${plural(s.travelers, 'traveller')}${trip.origin?.name ? `, from ${trip.origin.name}` : ''}</p>
        <p>${range(Math.round(trip.costs.total.min / 100) * 100, Math.round(trip.costs.total.max / 100) * 100)} estimated</p></div></section>
    <nav class="m-views" id="views" aria-label="Trip views">${VIEWS.map(([k, l]) => html`<button type="button" data-v="${k}" aria-pressed="${view === k}">${l}${k === 'bookings' && todo ? ` (${todo})` : ''}${trip.ai?.[k === 'costs' ? 'budget' : k] ? html`<i class="ai-dot" title="Written by the AI"></i>` : ''}</button>`)}</nav>
    <section id="view"></section>
    ${view === 'days' || view === 'map' ? html`<button type="button" class="m-fab" id="ask" aria-label="${aiOn() ? 'Ask or change the plan' : 'Change the plan'}">${icon('chat')}<span>${aiOn() ? 'Ask or change' : 'Change'}</span></button>` : ''}`);
  fabSize();
  $('#views', page).addEventListener('click', e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    view = b.dataset.v; history.replaceState(history.state, '', `#/trip/${trip.id}?tab=${view}`);
    const y = Math.min(window.scrollY, 190); draw(); window.scrollTo({ top: y });
  });
  requestAnimationFrame(() => $('#views [aria-pressed="true"]', page)?.scrollIntoView({ inline: 'center', block: 'nearest' }));
  $('#menu', page).addEventListener('click', menu);
  $('#ask', page)?.addEventListener('click', () => openChat());
  map?.destroy?.(); map = null;
  const v = $('#view', page);
  if (view === 'days') drawDays(v);
  else if (view === 'map') drawMap(v);
  else if (view === 'bookings') drawBookings(v);
  else if (view === 'hotels') drawHotels(v);
  else aiView(v, AI[view]);
}

async function menu() {
  const pick = await chooser(trip.title, [
    { value: 'ics', label: 'Add to calendar', sub: 'A calendar file with every stop', icon: 'calendar' },
    ...(hosted() && serverCopies() ? [{ value: 'share', label: 'Share link', sub: 'Anyone with it can open and change the trip', icon: 'share' }] : []),
    ...(hosted() ? [{ value: 'export', label: 'Export as a file', sub: 'To open it in another browser', icon: 'download' }] : []),
    { value: 'delete', label: 'Delete trip', icon: 'trash', danger: true }
  ]);
  if (pick === 'ics') downloadCalendar(trip).catch(e => toast(e.message, 'bad'));
  if (pick === 'share') share({ title: trip.title, text: `${trip.title}, ${tripDates(trip.spec.startDate, trip.spec.endDate)}`, url: tripLink(trip) });
  if (pick === 'export') exportTrip(trip);
  if (pick === 'delete' && confirm(`Delete “${trip.title}”? This cannot be undone.`)) { await deleteTrip(trip.id).catch(() => {}); toast('Trip deleted'); location.hash = '#/trips'; }
}

// ------------------------------------------------------------------ days
const itemIcon = it => {
  if (it.kind === 'transport') return icon(it.type === 'drive' ? 'car' : it.type === 'flight-est' || (it.legs || []).some(l => l.mode === 'air') ? 'plane' : (it.legs || []).some(l => l.mode === 'water') ? 'boat' : 'train');
  if (it.kind === 'meal') return icon(it.icon || 'dinner');
  return icon(it.icon || KIND_ICON[it.kind] || it.type);
};
const bookingId = (it, d) => (it.kind === 'transport' ? `transport:${d.index}:${it.label || it.title}` : `item:${it.requestKey || it.id}${it.repeatOf ? '@' + d.index : ''}`);
const statusOf = id => trip.bookingState?.[id]?.status || 'todo';
const fitPill = it => {
  if (it.kind !== 'activity' || !it.fit?.weather) return '';
  if (it.aurora) return html`<span class="pill ${it.aurora.level === 'good' ? 'good' : it.aurora.level === 'possible' ? 'info' : 'warn'}">${it.aurora.label}</span>`;
  const f = it.fit.weather;
  return html`<span class="pill ${f === 'good' ? 'good' : f === 'fair' ? 'info' : 'warn'}">${f === 'good' ? 'Good weather' : f === 'fair' ? 'OK weather' : 'Poor weather'}</span>`;
};

function drawDays(v) {
  const d = trip.days[sel];
  const isToday = d.date === today(), now = osloMinutes();
  const nextIdx = isToday ? d.items.findIndex(i => (i.end > i.start ? i.end : i.start + 30) >= now) : -1;
  const t = daylightText(d.sun);
  const w = d.weather;
  mount(v, html`
    <div class="m-days" id="days" role="group" aria-label="Days">${trip.days.map((x, i) => html`<button type="button" data-day="${i}" aria-pressed="${i === sel}" class="${x.date === today() ? 'today' : ''}"><small>${x.weekday.slice(0, 3)}</small><b>${+x.date.slice(8)}</b>${x.weather ? html`${wx(x.weather.symbol)}<span>${x.weather.tMax}°</span>` : html`<span>Day ${i + 1}</span>`}</button>`)}</div>
    <article class="m-day" id="day">
      ${sel === 0 ? issues() : ''}
      <div class="m-day-head"><h2>${d.title}</h2><p>${d.weekday} ${fmtDate(d.date, { weekday: false })}, ${d.destName}${w ? `, ${w.tMax}° / ${w.tMin}°, ${(w.symbol?.label || '').toLowerCase()}` : ''}</p></div>
      <div class="m-dayline" aria-label="The day's light with the plan">
        ${lightBand(d.sun, { height: 30, now: isToday ? now : null, items: d.items.filter(i => i.end > i.start).map(i => ({ start: i.start, end: i.end, kind: i.kind, title: i.title })) })}
        <div class="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
        <div class="sunline">${d.sun?.polar ? html`<span><b>${t.main}</b></span><span>${t.sub}</span>` : html`<span>Sunrise <b>${hhmm(d.sun?.sunrise)}</b></span><span><b>${t.main}</b> of light</span><span>Sunset <b>${hhmm(d.sun?.sunset)}</b></span>`}</div>
      </div>
      ${w?.confidence ? html`<p class="note">${confPill(w.confidence)} ${d.note || ''}</p>` : d.note ? html`<p class="note">${d.note}</p>` : ''}
      ${(d.alerts || []).map(a => html`<div class="m-alert">${icon('alert')}<div><b>${a.event} warning (${a.level})</b>${a.description || a.title}</div></div>`)}
      <ol class="m-tl">${d.items.map((it, n) => html`<li class="${it.kind} ${n === nextIdx ? 'now' : nextIdx > n ? 'past' : ''}" data-item="${n}">
        <div class="tm">${hhmm(it.start)}${it.end > it.start && hhmm(it.end) !== hhmm(it.start) ? html`<small>${hhmm(it.end)}</small>` : ''}</div>
        <div class="dot">${itemIcon(it)}</div>
        <div class="bd"><b>${it.title}</b>${it.place && it.kind !== 'hotel' ? html`<small>${it.place.name}</small>` : it.kind === 'transport' && it.legs?.length ? html`<small>${it.legs.filter(l => l.mode !== 'foot').map(l => `${MODE[l.mode] || l.mode}${l.flight ? ` ${l.flight}` : l.line?.code ? ` ${l.line.code}` : ''}`).join(', ')}</small>` : ''}
          ${(it.booking?.needed || fitPill(it) || it.suggestion) ? html`<div class="pills">${it.booking?.needed ? html`<span class="pill ${statusOf(bookingId(it, d)) === 'booked' ? 'good' : statusOf(bookingId(it, d)) === 'pending' ? 'warn' : ''}">${STATUS[statusOf(bookingId(it, d))]}</span>` : ''}${fitPill(it)}${it.suggestion ? html`<span class="pill">Suggestion</span>` : ''}</div>` : ''}</div>
        ${it.travel?.minutes ? html`<div class="travel" style="grid-column:3">${icon(it.travel.mode === 'walk' ? 'walk' : it.travel.mode === 'car' ? 'car' : 'bus')}${it.travel.minutes} min ${it.travel.mode === 'walk' ? 'walk' : it.travel.mode === 'car' ? 'drive' : `by ${it.travel.mode}`} before</div>` : ''}
      </li>`)}</ol>
      ${d.ideas?.length ? html`<p class="m-group-label" style="margin:18px 0 4px">Free time ideas</p><div class="m-ideas-row">${d.ideas.map(x => html`<button class="chip" type="button" data-add="${x}">${icon('plus')}${x}</button>`)}</div>` : ''}
      ${sel === trip.days.length - 1 && trip.tips?.length ? html`<div class="m-ai-card" style="margin-top:18px"><h3>Tips</h3><ul>${trip.tips.map(x => html`<li>${x}</li>`)}</ul></div>` : ''}
      <p class="m-swipe-hint">${trip.days.length > 1 ? 'Swipe sideways for the next day' : ''}</p>
      <p class="source" style="margin-top:10px">Prices are estimates unless marked live. Confirm opening hours and availability with each provider.</p>
    </article>`);
  $('#days', page).addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (b) pickDay(+b.dataset.day); });
  requestAnimationFrame(() => $('#days [aria-pressed="true"]', page)?.scrollIntoView({ inline: 'center', block: 'nearest' }));
  $$('[data-item]', page).forEach(li => li.addEventListener('click', () => itemSheet(d, d.items[+li.dataset.item])));
  $$('[data-add]', page).forEach(b => b.addEventListener('click', () => openChat(`Add ${b.dataset.add} on day ${sel + 1}`)));
  $$('[data-op]', page).forEach(b => b.addEventListener('click', () => openChat(b.dataset.label, JSON.parse(decodeURIComponent(b.dataset.op)))));
  swipe($('#day', page), dir => pickDay(sel + dir));
}
function pickDay(i) {
  if (i < 0 || i >= trip.days.length || i === sel) return;
  sel = i;
  const top = $('#views', page)?.getBoundingClientRect().top ?? 0;
  drawDays($('#view', page));
  if (window.scrollY > 190 && top <= 70) window.scrollTo({ top: 190 + 1 });
}
function swipe(el, go) {
  let x0 = null, y0 = 0;
  el.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
  el.addEventListener('touchend', e => {
    if (x0 == null) return; const t = e.changedTouches[0]; const dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) go(dx < 0 ? 1 : -1);
  }, { passive: true });
}
function issues() {
  if (!trip.issues?.length && !trip.notes?.length) return '';
  const notes = trip.notes?.length ? html`<div class="m-alert info" role="note" style="margin-bottom:10px">${icon('info')}<div><b>How your request was read</b><ul>${trip.notes.map(n => html`<li>${n}</li>`)}</ul></div></div>` : '';
  return html`${notes}${(trip.issues || []).map(i => html`<div class="m-alert ${i.severity === 'info' ? 'info' : i.severity === 'error' ? 'bad' : ''}" style="margin-bottom:10px">${icon(i.severity === 'info' ? 'info' : 'alert')}<div><b>${i.title}</b>${i.text}${i.suggestions?.some(s => s.op) ? html`<div class="row">${i.suggestions.filter(s => s.op).map(s => html`<button class="btn small ghost" type="button" data-op="${encodeURIComponent(JSON.stringify(s.op))}" data-label="${s.label}">${s.label}</button>`)}</div>` : ''}</div></div>`)}`;
}

// one stop, in a sheet: what phones are good at first (directions, call, book), then the details
function itemSheet(d, it) {
  const p = it.place;
  const bid = it.booking?.needed ? bookingId(it, d) : null;
  const facts = [
    p?.openingHours ? ['Opening', `${p.openingHours} (map data, check before you go)`] : null,
    p?.hoursText ? ['Opening', p.hoursText.join('; ')] : null,
    it.cost && it.cost.max > 0 ? ['Price', `${range(it.cost.min, it.cost.max)} per ${it.cost.per}, estimate`] : null,
    it.fit?.notes?.length ? ['Weather', it.fit.notes.join(', ')] : null,
    p?.rating ? ['Rating', `${p.rating} on Google (${kr(p.ratingCount)} reviews)`] : null,
    p?.address ? ['Address', p.address] : null
  ].filter(Boolean);
  const s = openSheet({
    title: it.title,
    body: html`<div class="m-item-head"><span class="ic">${itemIcon(it)}</span><div><b>${hhmm(it.start)}${it.end > it.start ? `–${hhmm(it.end)}` : ''}</b><small>${d.weekday}, ${p?.name || d.destName}</small></div></div>
      <div class="m-actions">
        ${p ? html`<a href="${directionsUrl(p.lat, p.lon)}" target="_blank" rel="noopener">${icon('map')}Directions</a>` : ''}
        ${p?.phone ? html`<a href="${telUrl(p.phone)}">${icon('phone')}Call</a>` : ''}
        ${safeUrl(p?.website) ? html`<a href="${safeUrl(p.website)}" target="_blank" rel="noopener">${icon('globe')}Website</a>` : ''}
        ${(it.booking?.links || []).slice(0, 2).map(l => html`<a href="${l.url}" target="_blank" rel="noopener" data-booklink>${icon('ticket')}${l.label.length > 16 ? 'Book' : l.label}</a>`)}
      </div>
      ${it.note ? html`<p style="margin-top:10px">${it.note}</p>` : ''}${it.why ? html`<p class="quiet" style="margin-top:8px">${it.why}</p>` : ''}
      ${it.legs?.length ? html`<div class="m-legs">${it.legs.filter(l => l.mode !== 'foot' || l.minutes >= 8).map(l => html`<div class="leg"><span class="t">${isoToLocalHHMM(l.start)}–${isoToLocalHHMM(l.end)}</span>${icon(l.mode === 'foot' ? 'walk' : l.mode)}<span>${MODE[l.mode] || l.mode}${l.flight ? ` ${l.flight}` : l.line?.code ? ` ${l.line.code}` : ''}, ${l.from.name} to ${l.to.name}${l.operator ? html` <span class="quiet">(${l.operator})</span>` : ''}</span></div>`)}</div>` : ''}
      ${(it.tips || []).length ? html`<ul class="m-prose" style="margin-top:12px">${it.tips.map(x => html`<li>${x}</li>`)}</ul>` : ''}
      ${facts.length ? html`<dl class="m-facts">${facts.map(([k, val]) => html`<div><dt>${k}</dt><dd>${val}</dd></div>`)}</dl>` : ''}
      ${bid ? html`<div style="margin-top:16px"><p class="label">Booking</p><div class="seg" id="bseg" style="width:100%;display:grid;grid-template-columns:repeat(3,1fr);margin-top:6px">${Object.entries(STATUS).map(([k, l]) => html`<button type="button" data-st="${k}" aria-pressed="${statusOf(bid) === k}">${l}</button>`)}</div>
        <input class="input" id="bref" value="${trip.bookingState?.[bid]?.ref || ''}" placeholder="Booking reference" style="width:100%;margin-top:8px" aria-label="Booking reference"></div>` : ''}
      ${p?.source || it.source ? html`<p class="source" style="margin-top:14px">${p?.source ? html`Place: ${p.sourceUrl ? html`<a href="${p.sourceUrl}" target="_blank" rel="noopener">${p.source}</a>` : p.source}. ` : ''}${it.source ? `Times: ${it.source}.` : ''}</p>` : ''}
      ${p ? html`<a class="btn ghost wide" style="margin-top:14px" href="${mapUrl(p.name, p.lat, p.lon)}" target="_blank" rel="noopener">${icon('pin')}Show on Google Maps</a>` : ''}`
  });
  if (!bid) return;
  const save = async (status, ref) => { try { await setBooking(trip, { id: bid, status, ref }); } catch (e) { toast(e.message, 'bad'); } };
  $('#bseg', s.el).addEventListener('click', async e => {
    const b = e.target.closest('[data-st]'); if (!b) return;
    $$('#bseg button', s.el).forEach(x => x.setAttribute('aria-pressed', x === b));
    await save(b.dataset.st, $('#bref', s.el).value); redraw();
  });
  $('#bref', s.el).addEventListener('change', e => save(statusOf(bid), e.target.value));
  $$('[data-booklink]', s.el).forEach(a => a.addEventListener('click', () => { if (statusOf(bid) === 'todo') save('pending', '').then(redraw); }));
}
const redraw = () => { const y = window.scrollY; draw(); window.scrollTo({ top: y }); };

// ------------------------------------------------------------------ map
async function drawMap(v) {
  mount(v, html`<div class="m-map-wrap"><div class="map" id="tMap"></div><div class="m-map-days"><div class="m-days" id="mdays">${trip.days.map((x, i) => html`<button type="button" data-day="${i}" aria-pressed="${i === sel}"><small>${x.weekday.slice(0, 3)}</small><b>${+x.date.slice(8)}</b><span>${x.destName.slice(0, 9)}</span></button>`)}</div></div></div>`);
  map = await createMap($('#tMap', page), { lat: trip.stays[0]?.hotel?.lat || 64, lon: trip.stays[0]?.hotel?.lon || 12, zoom: 11, layers: false });
  const show = () => {
    map.clear();
    const d = trip.days[sel]; const pts = []; const seq = [];
    const stay = trip.stays.find(s => s.destId === d.destId);
    if (stay?.hotel) { map.marker({ id: 'hotel', lat: stay.hotel.lat, lon: stay.hotel.lon, kind: 'hotel', label: String(icon('bed', 'icon')), title: stay.hotel.name, popup: `<b>${esc(stay.hotel.name)}</b><br>Your hotel` }); pts.push([stay.hotel.lat, stay.hotel.lon]); }
    let n = 0;
    for (const it of d.items) {
      if (it.kind === 'transport') { for (const l of it.legs || []) if (l.path?.length) map.line(l.path, { color: l.mode === 'air' ? '#142033' : '#283a5c', weight: 3, dash: l.mode === 'air' ? '6 8' : null, opacity: 0.7 }); if (it.geometry?.length) map.line(it.geometry, { color: '#283a5c', weight: 4, opacity: 0.7 }); continue; }
      if (!it.place || it.kind === 'hotel') continue;
      n++; const p = it.place;
      map.marker({ id: it.id, lat: p.lat, lon: p.lon, kind: it.kind === 'meal' ? 'meal' : '', label: n, title: `${hhmm(it.start)} ${it.title}`, popup: `<b>${hhmm(it.start)} ${esc(it.title)}</b><br>${esc(p.name)}<br><a href="${directionsUrl(p.lat, p.lon)}" target="_blank" rel="noopener">Directions</a>` });
      seq.push([p.lat, p.lon]); pts.push([p.lat, p.lon]);
    }
    if (stay?.hotel && seq.length) map.line([[stay.hotel.lat, stay.hotel.lon], ...seq], { color: '#0d5c63', weight: 3, opacity: 0.85 });
    const near = pts.filter(q => Math.abs(q[0] - (stay?.hotel?.lat ?? q[0])) < 1.5);
    map.fit(near.length ? near : pts, 60, 14);
  };
  show();
  $('#mdays', page).addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (!b) return; sel = +b.dataset.day; $$('#mdays button', page).forEach(x => x.setAttribute('aria-pressed', x === b)); show(); });
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------------ bookings
const KIND = { hotel: 'bed', flight: 'plane', transit: 'train', car: 'car', tour: 'ticket', restaurant: 'dinner', website: 'globe', rail: 'train', ship: 'ship' };
function drawBookings(v) {
  const c = { booked: 0, pending: 0, todo: 0 }; for (const b of trip.bookings) c[statusOf(b.id)]++;
  mount(v, html`<div class="m-sec" style="margin-top:12px">
    <div class="m-progress"><div><b>${c.booked}</b><span>Booked</span></div><div><b>${c.pending}</b><span>Pending</span></div><div><b>${c.todo}</b><span>To do</span></div></div>
    <p class="small quiet" style="margin-bottom:12px">TripWeaver does not pay or book. Each button opens the provider’s site with your search filled in. Mark it booked when you have paid.</p>
    ${trip.bookings.length ? trip.bookings.map(b => html`<div class="m-book ${statusOf(b.id)}" data-b="${b.id}">
      <div class="m-book-head"><span class="ic">${icon(KIND[b.kind] || 'ticket')}</span><div><b>${b.title}</b><small>${b.when}${b.note ? `. ${b.note}` : ''}</small>${b.estimate ? html`<small>Estimate ${range(b.estimate.min, b.estimate.max)}</small>` : ''}</div></div>
      <div class="links">${(b.links || []).map((l, i) => html`<a class="btn small ${i ? 'quiet' : 'ghost'} ext" href="${l.url}" target="_blank" rel="noopener" data-open>${l.label}</a>`)}</div>
      <div class="seg">${Object.entries(STATUS).map(([k, l]) => html`<button type="button" data-st="${k}" aria-pressed="${statusOf(b.id) === k}">${l}</button>`)}</div>
      <input class="input" data-ref value="${trip.bookingState?.[b.id]?.ref || ''}" placeholder="Booking reference" aria-label="Booking reference for ${b.title}"></div>`) : html`<div class="m-empty"><h3>Nothing to book</h3><p>Everything in this plan is free or pay-on-the-day.</p></div>`}
  </div>`);
  $$('.m-book', v).forEach(box => {
    const id = box.dataset.b;
    const save = async (status, ref) => { try { await setBooking(trip, { id, status, ref }); } catch (e) { toast(e.message, 'bad'); } };
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-st]');
      if (b) { await save(b.dataset.st, $('[data-ref]', box).value); redraw(); }
      if (e.target.closest('[data-open]') && statusOf(id) === 'todo') { await save('pending', ''); redraw(); }
    });
    $('[data-ref]', box).addEventListener('change', e => save(statusOf(id), e.target.value));
  });
}

// ------------------------------------------------------------------ hotels
function drawHotels(v) {
  mount(v, html`<div class="m-sec" style="margin-top:12px">${trip.stays.map(s => html`<div class="m-ai-card">
    <p class="small quiet">${s.name}, ${fmtDate(s.checkIn)} to ${fmtDate(s.checkOut)}, ${plural(s.nights, 'night')}</p>
    <h3 style="margin-top:4px">${s.hotel?.name || 'No hotel picked'}</h3>
    <p class="small" style="margin-top:6px">${s.why}</p>
    <p class="small quiet" style="margin-top:6px">${s.price.live ? `Live price ${nok(s.price.min)} per night (${s.price.source})` : `Typical ${range(s.price.min, s.price.max)} per room and night (estimate)`}</p>
    <div class="m-links">${s.links.map((l, i) => html`<a class="btn ${i ? 'quiet' : 'ghost'} ext" href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`)}${s.hotel ? html`<a class="btn quiet" href="${directionsUrl(s.hotel.lat, s.hotel.lon)}" target="_blank" rel="noopener">${icon('map')}Directions</a>` : ''}</div>
    ${s.alternatives?.length ? html`<p class="label" style="margin-top:14px">Other options nearby</p><div class="m-list" style="margin-top:6px">${s.alternatives.map(a => html` <a class="m-row" href="${safeUrl(a.website) || mapUrl(a.name, a.lat, a.lon)}" target="_blank" rel="noopener"><span class="ic">${icon('bed')}</span><span><b>${a.name}</b><small>${a.avgKm} km from your activities on average${a.stars ? `, ${a.stars} stars` : ''}</small></span><span class="end">${icon('chevron')}</span></a>`)}</div>` : ''}
  </div>`)}</div>`);
}

// ------------------------------------------------------------------ AI views
const AI = {
  guide: { feature: 'guide', title: 'AI travel guide', text: 'Reads the venues’ own pages for hours and prices on your dates, looks for events, and writes a guide to every stop.', button: 'Write my guide', again: 'Rewrite', working: 'Writing your guide', done: 'Your guide is ready', draw: guideView },
  weather: { feature: 'weather', title: 'AI weather briefing', text: 'Reads MET Norway’s forecast and the ensemble for certainty, and says what it means for each plan.', button: 'Brief me', again: 'Update', working: 'Preparing the briefing', done: 'Weather briefing ready', draw: weatherView },
  costs: { feature: 'budget', title: 'AI price research', text: 'Checks real prices on operators’ and hotels’ sites, adds the costs people forget and finds ways to save.', button: 'Research prices', again: 'Check again', working: 'Researching prices', done: 'Budget updated', draw: budgetView },
  packing: { feature: 'packing', title: 'AI packing list', text: 'Checks the forecast for each day and your activities, and says why each thing is on the list.', button: 'Make my list', again: 'Make a new list', working: 'Making your list', done: 'Packing list ready', draw: packingView }
};
async function aiView(v, f) {
  const data = trip.ai?.[f.feature];
  mount(v, html`<div class="m-sec" style="margin-top:12px">
    ${aiOn() ? html`<div class="m-ai-go">${icon('sparkle')}<div><b>${f.title}</b><p>${data?.stale ? 'The plan has changed since this was written. ' : ''}${f.text}</p></div><button class="btn ${data ? 'ghost' : ''}" type="button" id="aiGo">${icon(data ? 'refresh' : 'sparkle')}${data ? f.again : f.button}</button></div>` : ''}
    <div id="aiLog"></div><div id="aiBody"><div class="skel" style="height:280px;border-radius:18px"></div></div></div>`);
  let shown = data;
  if (!shown) { try { shown = await builtinFeature(trip, f.feature); } catch (e) { mount($('#aiBody', v), html`<div class="m-empty"><p>${e.message}</p></div>`); return; } }
  if (!document.body.contains(v)) return;
  f.draw($('#aiBody', v), shown, !!data);
  $('#aiGo', v)?.addEventListener('click', async e => {
    const btn = e.currentTarget; btn.disabled = true;
    const log = researchLog($('#aiLog', v), f.working);
    try {
      const r = await tripFeature(trip, f.feature, { step: x => log.step(x), warn: x => log.warn(x) });
      log.done(); trip = r.trip || await loadTrip(trip.id);
      if (document.body.contains(v)) redraw();
      toast(f.done);
    } catch (err) { log.warn({ label: 'Stopped', detail: err.message }); btn.disabled = false; toast(err.message, 'bad'); }
  });
}
const builtinNote = what => html`<p class="ai-meta">${icon('info')}<span>Built-in ${what}, worked out from the plan’s own data${aiOn() ? '. Use the button above for a researched version.' : '.'}</span></p>`;
const itemById = id => { for (const d of trip.days) { const it = d.items.find(i => i.id === id); if (it) return { it, d }; } return null; };

function guideView(el, g, isAI) {
  mount(el, html`
    ${g.intro ? html`<div class="m-ai-card"><p class="lead">${g.intro}</p>${isAI ? aiMeta(g.meta) : builtinNote('guide')}</div>` : (isAI ? '' : builtinNote('guide'))}
    ${g.events?.length ? html`<div class="m-ai-card"><h3>On during your trip</h3>${g.events.map(e => html`<div class="m-gi"><span class="ic">${icon('star')}</span><div><b>${safeUrl(e.url) ? html`<a href="${safeUrl(e.url)}" target="_blank" rel="noopener">${e.title}</a>` : e.title}</b><p class="quiet">${[e.date ? fmtDate(e.date) : null, e.where, e.why].filter(Boolean).join(', ')}</p></div></div>`)}</div>` : ''}
    ${g.days.map(gd => { const d = trip.days[gd.index]; if (!d) return ''; return html`<div class="m-ai-card"><p class="small quiet">${d.weekday} ${fmtDate(d.date, { weekday: false })}, ${d.destName}</p><h3>${gd.headline || d.title}</h3>${gd.overview ? html`<p style="margin-top:6px">${gd.overview}</p>` : ''}
      ${gd.items.map(gi => { const f = itemById(gi.id); if (!f) return ''; const it = f.it; return html`<div class="m-gi"><span class="ic">${itemIcon(it)}</span><div><b>${hhmm(it.start)} ${it.title}</b>${gi.about ? html`<p>${gi.about}</p>` : ''}
        ${(gi.hours || gi.price || gi.booking || gi.gettingThere) ? html`<dl class="m-facts">${[['Hours', gi.hours], ['Price', gi.price], ['Booking', gi.booking], ['Getting there', gi.gettingThere]].filter(x => x[1]).map(([k, val]) => html`<div><dt>${k}</dt><dd>${val}</dd></div>`)}</dl>` : ''}
        ${gi.tips?.length ? html`<ul class="m-prose" style="margin-top:6px;font-size:14px">${gi.tips.map(x => html`<li>${x}</li>`)}</ul>` : ''}${urlChips(gi.sources)}</div></div>`; })}
      ${gd.extras?.length ? html`<p class="label" style="margin-top:10px">If you have time</p><div class="m-ideas-row">${gd.extras.map(x => safeUrl(x.url) ? html`<a class="chip" href="${safeUrl(x.url)}" target="_blank" rel="noopener">${x.title}</a>` : html`<span class="chip">${x.title}</span>`)}</div>` : ''}</div>`; })}
    ${g.places.map(p => html`<div class="m-ai-card"><h3>${p.name}</h3>${p.background ? html`<p style="margin-top:6px">${p.background}</p>` : ''}${p.localTips?.length ? html`<ul>${p.localTips.map(x => html`<li>${x}</li>`)}</ul>` : ''}</div>`)}
    ${g.food?.length ? html`<div class="m-ai-card"><h3>Eat and drink</h3><ul>${g.food.map(f => html`<li><b>${f.dish}</b>${f.where ? `, ${f.where}` : ''}${f.why ? html`<span class="small quiet" style="display:block">${f.why}</span>` : ''}</li>`)}</ul></div>` : ''}
    ${g.phrases?.length ? html`<div class="m-ai-card"><h3>A few words of Norwegian</h3><dl class="m-facts">${g.phrases.map(p => html`<div><dt lang="no" style="color:var(--granite)">${p.no}</dt><dd class="quiet">${p.en}</dd></div>`)}</dl></div>` : ''}
    ${g.goodToKnow?.length ? html`<div class="m-ai-card"><h3>Good to know</h3><ul>${g.goodToKnow.map(x => html`<li>${x}</li>`)}</ul></div>` : ''}
    <div style="margin-top:12px">${sourceLinks(g.sources)}</div>`);
}

const RISK = { none: ['good', 'Low risk'], low: ['info', 'Some risk'], medium: ['warn', 'Watch out'], high: ['bad', 'High risk'] };
const VERDICT = { go: ['good', 'Go'], watch: ['info', 'Watch'], rethink: ['warn', 'Rethink'] };
function weatherView(el, w, isAI) {
  mount(el, html`<div class="m-ai-card"><h3>${w.headline || 'Weather for your trip'}</h3>${w.summary ? html`<p style="margin-top:6px">${w.summary}</p>` : ''}${w.confidence ? html`<p style="margin-top:8px"><span class="pill ${w.confidence === 'high' ? 'good' : w.confidence === 'low' ? 'warn' : 'info'}">${{ high: 'High', medium: 'Medium', low: 'Low', mixed: 'Mixed' }[w.confidence]} confidence</span></p>` : ''}${isAI ? aiMeta(w.meta) : builtinNote('briefing')}</div>
    <div style="margin-top:12px">${w.days.map(b => { const d = trip.days[b.index]; if (!d) return ''; const x = d.weather; const rk = RISK[b.risk] || RISK.low; return html`<article class="m-wx risk-${b.risk}">
      <div class="m-wx-head"><div><b>${d.weekday} ${+d.date.slice(8)}</b><span class="small quiet" style="display:block">${d.destName}</span></div>${x ? wx(x.symbol) : ''}<div class="t">${x ? html`<b>${x.tMax}°</b><span>${x.tMin}°</span>` : ''}</div></div>
      <div class="row" style="gap:6px;margin:8px 0 4px"><span class="pill ${rk[0]}">${rk[1]}</span>${x?.confidence ? confPill(x.confidence) : ''}</div>
      <p>${b.summary || ''}</p>${b.details ? html`<p class="small quiet" style="margin-top:4px">${b.details}</p>` : ''}
      <dl class="m-facts">${[['Best window', b.bestWindow], ['How sure', b.certainty], ['Wear', b.wear]].filter(z => z[1]).map(([k, val]) => html`<div><dt>${k}</dt><dd>${val}</dd></div>`)}</dl>
      ${b.risks?.length ? html`<ul class="m-prose" style="margin-top:8px;font-size:14px">${b.risks.map(r => html`<li>${r}</li>`)}</ul>` : ''}
      ${b.activities?.length ? html`<div style="margin-top:8px;display:grid;gap:6px">${b.activities.map(a => { const f = itemById(a.id); if (!f) return ''; const vd = VERDICT[a.verdict] || VERDICT.watch; return html`<div class="small"><span class="pill ${vd[0]}">${vd[1]}</span> <b>${f.it.title}</b>${a.note ? html`<span class="quiet" style="display:block">${a.note}</span>` : ''}</div>`; })}</div>` : ''}
    </article>`; })}</div>
    ${w.planB?.length ? html`<div class="m-ai-card" style="margin-top:12px"><h3>Plan B</h3><ul>${w.planB.map(p => html`<li>${p.index != null && trip.days[p.index] ? html`<b>${trip.days[p.index].weekday}:</b> ` : ''}${p.idea}${p.trigger ? html`<span class="small quiet" style="display:block">${p.trigger}</span>` : ''}</li>`)}</ul></div>` : ''}
    ${w.watch?.length ? html`<div class="m-ai-card"><h3>Check again</h3><ul>${w.watch.map(x => html`<li>${x}</li>`)}</ul></div>` : ''}
    <div style="margin-top:12px">${sourceLinks(w.sources)}</div>`);
}

function budgetView(el, b, isAI) {
  const st = b.budgetCheck?.status; const cats = b.categories || [];
  const maxDay = Math.max(1, ...b.perDay.map(d => d.typical || 0));
  mount(el, html`<div class="m-ai-card"><p class="small quiet">${plural(b.travelers || trip.spec.travelers, 'traveller')}, all ${trip.days.length} days</p>
      <div class="m-budget-total">${kr(b.total.typical)} <small>NOK typical</small></div>
      <p class="small quiet">Range ${kr(b.total.low)} to ${kr(b.total.high)} NOK, ${kr(b.perPerson?.typical)} per person${b.converted?.typical ? `, about ${kr(b.converted.typical)} ${b.converted.currency}` : ''}</p>
      ${b.budgetCheck && st !== 'none' ? html`<p style="margin-top:10px"><span class="pill ${st === 'over' ? 'bad' : st === 'tight' ? 'warn' : 'good'}">${st === 'over' ? 'Over budget' : st === 'tight' ? 'Tight' : 'Within budget'}</span> ${b.budgetCheck.text}</p>` : ''}
      ${isAI ? aiMeta(b.meta) : builtinNote('estimate')}</div>
    ${cats.map(c => html`<div class="m-ai-card"><div class="row" style="justify-content:space-between"><h3>${c.name}</h3><b class="num">${range(c.low, c.high)}</b></div>
      <table class="m-lines"><tbody>${c.lines.map(l => html`<tr><td>${l.label}${l.verified ? html` <span class="pill good">Checked</span>` : ''}<span class="note">${l.basis || ''}${l.source ? html` ${urlChips([l.source])}` : ''}</span></td><td>${range(l.low, l.high)}</td></tr>`)}</tbody></table></div>`)}
    <div class="m-ai-card"><h3>By day</h3><p class="m-note" style="margin-top:4px">Hotel, travel, activities and meals each day, plus a share of local transport. The days add up to the total.</p><div class="day-bars" style="margin-top:8px">${b.perDay.map(d => { const day = trip.days[d.index]; return html`<div class="db-row"><span>${day ? day.weekday.slice(0, 3) : ''}</span><span class="db-track"><i style="width:${(d.typical || 0) / maxDay * 100}%"></i></span><span class="num">${kr(d.typical)}</span></div>`; })}
      <div class="db-row db-total"><span>Total</span><span></span><span class="num">${kr(b.perDay.reduce((t, d) => t + (d.typical || 0), 0))}</span></div></div></div>
    ${b.savings?.length ? html`<div class="m-ai-card"><h3>Ways to save</h3><ul>${b.savings.map(x => html`<li>${x.tip}${x.saves ? html` <span class="pill good">${x.saves}</span>` : ''}</li>`)}</ul></div>` : ''}
    ${b.forgotten?.length ? html`<div class="m-ai-card"><h3>Easy to forget</h3><ul>${b.forgotten.map(x => html`<li>${x}</li>`)}</ul></div>` : ''}
    ${b.payment?.length ? html`<div class="m-ai-card"><h3>Paying in Norway</h3><ul>${b.payment.map(x => html`<li>${x}</li>`)}</ul></div>` : ''}
    <div style="margin-top:12px">${sourceLinks(b.sources)}</div>`);
}

function packingView(el, p, isAI) {
  const checked = trip.packing?.checked || {}; const extra = trip.packing?.extra || [];
  const key = (c, i) => `${c}|${i}`;
  const all = [...p.categories.flatMap(c => c.items.map(i => key(c.name, i.name))), ...extra.map(x => key('Own', x))];
  const done = all.filter(k => checked[k]).length;
  mount(el, html`<div class="m-ai-card"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><h3>Packing list</h3>${p.summary ? html`<p class="small quiet" style="margin-top:4px">${p.summary}</p>` : ''}</div><b class="num" id="pc" style="font-size:22px">${done}/${all.length}</b></div>
      <div class="meter" style="margin-top:10px"><i id="pb" style="left:0;width:${all.length ? done / all.length * 100 : 0}%;background:var(--moss)"></i></div>${isAI ? aiMeta(p.meta) : builtinNote('list')}</div>
    ${p.categories.map(c => html`<div class="m-ai-card m-pack"><h3>${c.name}</h3><ul>${c.items.map(i => html`<li><label><input type="checkbox" data-pack="${key(c.name, i.name)}" ${checked[key(c.name, i.name)] ? raw('checked') : ''}><span><b>${i.name}</b>${i.qty && i.qty !== '—' ? html` <span class="quiet">${i.qty}</span>` : ''}${i.essential ? html` <span class="pill info">Essential</span>` : ''}${i.why ? html`<span class="why">${i.why}</span>` : ''}</span></label></li>`)}</ul></div>`)}
    <div class="m-ai-card m-pack"><h3>Your own items</h3><ul>${extra.map(x => html`<li><label><input type="checkbox" data-pack="${key('Own', x)}" ${checked[key('Own', x)] ? raw('checked') : ''}><span><b>${x}</b> <button type="button" class="link-btn small" data-unpack="${x}">Remove</button></span></label></li>`)}</ul>
      <form id="packAdd" class="m-chat-form" style="margin-top:10px"><input class="input" name="item" placeholder="Add something to bring" maxlength="90" aria-label="Add an item"><button class="btn" type="submit" aria-label="Add">${icon('plus')}</button></form></div>
    ${p.providedByOperators?.length ? html`<div class="m-ai-card"><h3>Lent by the operators</h3><ul>${p.providedByOperators.map(x => html`<li><b>${x.item}</b><span class="small quiet" style="display:block">${x.by}</span></li>`)}</ul></div>` : ''}
    ${p.rentOrBuyThere?.length ? html`<div class="m-ai-card"><h3>Rent or buy there</h3><ul>${p.rentOrBuyThere.map(x => html`<li><b>${x.item}</b>${x.where ? `, ${x.where}` : ''}${x.why ? html`<span class="small quiet" style="display:block">${x.why}</span>` : ''}</li>`)}</ul></div>` : ''}
    ${p.leaveAtHome?.length ? html`<div class="m-ai-card"><h3>Leave at home</h3><ul>${p.leaveAtHome.map(x => html`<li>${x}</li>`)}</ul></div>` : ''}
    ${p.tips?.length ? html`<div class="m-ai-card"><h3>Tips</h3><ul>${p.tips.map(x => html`<li>${x}</li>`)}</ul></div>` : ''}
    <div style="margin-top:12px">${sourceLinks(p.sources)}</div>`);
  const save = async body => { try { await setPacking(trip, body); } catch (e) { toast(e.message, 'bad'); } };
  $$('[data-pack]', el).forEach(cb => cb.addEventListener('change', () => {
    trip.packing = trip.packing || { checked: {}, extra: [] }; trip.packing.checked[cb.dataset.pack] = cb.checked;
    const n = $$('[data-pack]', el).filter(x => x.checked).length, t = $$('[data-pack]', el).length;
    $('#pc', el).textContent = `${n}/${t}`; $('#pb', el).style.width = `${t ? n / t * 100 : 0}%`;
    save({ checked: { [cb.dataset.pack]: cb.checked } });
  }));
  $('#packAdd', el).addEventListener('submit', async e => { e.preventDefault(); const val = e.target.item.value.trim(); if (!val) return; await save({ add: val }); packingView(el, p, isAI); });
  $$('[data-unpack]', el).forEach(b => b.addEventListener('click', async e => { e.preventDefault(); await save({ remove: b.dataset.unpack }); packingView(el, p, isAI); }));
}

// ------------------------------------------------------------------ ask or change
const SAY = () => (aiOn() ? ['What should I wear?', 'Cheaper hotel', 'Nothing before 9', 'Add a museum'] : ['Cheaper hotel', 'Nothing before 9', 'Add a museum', 'One more day']);
function openChat(say = '', ops = null) {
  const msgs = () => html`${trip.chat?.length ? trip.chat.slice(-12).map(m => html`<div class="msg ${m.role}">${m.text}${m.changes?.length ? html`<ul>${m.changes.map(c => html`<li>${c.text}</li>`)}</ul>` : ''}${m.sources?.length ? html`<div>${urlChips(m.sources.map(x => x.url))}</div>` : ''}</div>`)
    : html`<p class="quiet small">${aiOn() ? 'Ask anything about the trip, or say what to change. Try “is the gondola open in December?” or “move the cruise to the driest day”.' : 'Say what to change. Try “move the dog sledding to Saturday” or “add a museum on day 2”.'}</p>`}`;
  const s = openSheet({
    title: aiOn() ? 'Ask or change the plan' : 'Change the plan', full: true,
    body: html`<div class="m-chat" id="chat">${msgs()}</div>`,
    foot: html`<div style="width:100%"><div class="m-say" id="say">${aiOn() ? html`<button class="chip" type="button" id="improve">${icon('sparkle')}Improve with AI</button>` : ''}${SAY().map(x => html`<button class="chip" type="button" data-say="${x}">${x}</button>`)}</div>
      <form class="m-chat-form" id="chatForm"><input class="input" name="m" placeholder="${aiOn() ? 'Ask or say what to change' : 'Say what to change'}" autocomplete="off" enterkeyhint="send" aria-label="Message"><button class="btn" type="submit" aria-label="Send">${icon('send')}</button></form></div>`
  });
  const el = s.el, log = $('#chat', el), body = s.body;
  const down = () => { body.scrollTop = body.scrollHeight; };
  down();
  const busy = on => $$('#chatForm input, #chatForm button, #say button', el).forEach(x => x.disabled = on);
  const send = async (message, ops2 = null, improve = false) => {
    if (!improve) log.insertAdjacentHTML('beforeend', String(html`<div class="msg user">${message}</div>`));
    log.insertAdjacentHTML('beforeend', String(html`<div class="msg assistant" id="working"><b>${improve ? 'Checking the plan' : 'Working'}</b><span class="quiet" id="ws"> ${improve ? `with ${aiLabel()}` : 'reading your change'}</span></div>`));
    down(); busy(true);
    const step = { step: d => { const w = $('#ws', el); if (w) w.textContent = ` ${d.label.toLowerCase()}${d.detail && d.tool ? `: ${d.detail}` : ''}`; } };
    try {
      const r = improve ? await improveTrip(trip, step) : await refineTrip(trip, message, ops2, step);
      trip = r.trip || await loadTrip(trip.id);
      mount(log, msgs()); down();
      toast(r.answered ? 'Answered' : r.changes?.length ? `Updated: ${plural(r.changes.length, 'change')}` : improve ? 'The AI found nothing to change' : 'Plan checked: nothing needed to move');
      redraw();
    } catch (e) { $('#working', el)?.remove(); toast(e.message, 'bad'); }
    busy(false);
  };
  $('#chatForm', el).addEventListener('submit', e => { e.preventDefault(); const val = e.target.m.value.trim(); if (!val) return; e.target.m.value = ''; e.target.m.blur(); send(val); });
  $('#say', el).addEventListener('click', e => {
    if (e.target.closest('#improve')) return send('', null, true);
    const b = e.target.closest('[data-say]'); if (b) send(b.dataset.say);
  });
  if (say) send(say, ops);
}
