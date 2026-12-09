'use strict';
// Gathers everything the scheduler needs from the live services, reporting progress as it goes.
const U = require('../lib/util');
const settings = require('../lib/settings');
const met = require('../providers/met');
const openmeteo = require('../providers/openmeteo');
const osm = require('../providers/osm');
const osrm = require('../providers/osrm');
const entur = require('../providers/entur');
const noaa = require('../providers/noaa');
const norgesbank = require('../providers/norgesbank');
const google = require('../providers/google');
const serpapi = require('../providers/serpapi');
const { byId: DEST } = require('./destinations');
const originMod = require('./origin');
const { byId: ACT, seasonCheck } = require('./catalog');

function allocateDays(spec) {
  const D = spec.days, N = Math.max(0, D - 1);
  let dests = spec.destinations.map(d => ({ ...d }));
  if (N === 0) dests = dests.slice(0, 1);
  if (dests.length > Math.max(1, N)) dests = dests.slice(0, Math.max(1, N));
  let nights;
  if (dests.every(d => d.nights)) {
    nights = dests.map(d => d.nights);
    let diff = N - nights.reduce((a, b) => a + b, 0);
    while (diff !== 0) { const i = diff > 0 ? nights.length - 1 : nights.findIndex(n => n > 1); if (i < 0) break; nights[i] += diff > 0 ? 1 : -1; diff += diff > 0 ? -1 : 1; }
  } else {
    const base = Math.floor(N / dests.length), rem = N % dests.length;
    nights = dests.map((_, i) => base + (i < rem ? 1 : 0));
  }
  const days = [];
  let di = 0;
  dests.forEach((d, k) => {
    const n = Math.max(nights[k], k === dests.length - 1 ? 0 : 1);
    for (let j = 0; j < n; j++) days.push({ destId: d.id, role: j === 0 ? (k === 0 ? 'arrive' : 'transfer') : 'stay' });
  });
  while (days.length < D) days.push({ destId: dests[dests.length - 1].id, role: 'stay' });
  days.length = D;
  days[D - 1].role = D === 1 ? 'single' : 'depart';
  if (D > 1 && days[0].role !== 'arrive') days[0].role = 'arrive';
  return {
    stays: dests.map((d, k) => ({ destId: d.id, nights: nights[k] })),
    days: days.map((d, i) => ({ index: i, date: U.addDays(spec.startDate, i), ...d }))
  };
}

// Pick a journey: inbound/transfers want early arrival, outbound wants an afternoon departure.
function pickPattern(patterns, want) {
  if (!patterns?.length) return null;
  const local = iso => U.osloMinutes(new Date(iso));
  if (want === 'arrive-early') {
    const ok = patterns.filter(p => local(p.end) <= 14 * 60).sort((a, b) => a.minutes - b.minutes || a.end.localeCompare(b.end));
    return ok[0] || [...patterns].sort((a, b) => a.end.localeCompare(b.end))[0];
  }
  const ok = patterns.filter(p => local(p.start) >= 14 * 60).sort((a, b) => a.start.localeCompare(b.start));
  return ok[0] || patterns[patterns.length - 1];
}

async function journey(opts) {
  const r = await journeyInner(opts);
  // keep the end points, so directions and maps work for any starting point, not only the destinations
  if (r) { r.fromPt = { lat: opts.from.lat, lon: opts.from.lon }; r.toPt = { lat: opts.to.lat, lon: opts.to.lon }; }
  return r;
}

// From abroad: Entur only knows Norway, so estimate a flight to the Norwegian airport nearest the destination
// (or from the airport nearest the start, going home) and say so.
function flightFromAbroad({ from, to, date, want, km }) {
  const inbound = !!from.abroad;
  const local = inbound ? to : from;
  const ap = entur.nearestAirports(local.lat, local.lon, 1)[0];
  const airKm = U.haversineKm(inbound ? from : ap, inbound ? ap : to);
  const flight = Math.round(airKm / 750 * 60 + 35);
  const ground = Math.round(Math.min(240, (ap?.km || 0) / 60 * 60 + 25));
  // flights from abroad mostly land at the big airports; elsewhere expect a change of plane, usually in Oslo
  const change = ap && !['OSL', 'BGO', 'SVG', 'TRD'].includes(ap.iata) ? 75 : 0;
  const minutes = flight + change + 120 + ground; // check-in and security, then the trip from the Norwegian airport
  const start = want === 'arrive-early' ? 7 * 60 : 12 * 60 + 30;
  return {
    kind: 'flight-est', estimated: true, from: from.name, to: to.name, date, startMin: start, endMin: start + minutes, minutes, km: Math.round(km),
    airport: ap ? { iata: ap.iata, name: ap.name, city: ap.city, lat: ap.lat, lon: ap.lon, km: ap.km } : null, inbound, flightMinutes: flight, changeMinutes: change, groundMinutes: ground,
    endDate: start + minutes >= 1440 ? U.addDays(date, 1) : date,
    source: 'Estimate from distance (flights from abroad are not in Entur)'
  };
}

async function journeyInner({ from, to, date, want, mode, emit, label, earliest }) {
  const km = U.haversineKm(from, to);
  if (km < 3) return null;
  if ((from.abroad || to.abroad) && mode !== 'car' && km > 300) return flightFromAbroad({ from, to, date, want, km });
  const off = U.offsetString(U.osloOffsetMinutes(U.osloInstant(date, 720)));
  if (mode === 'car') {
    try {
      const r = await osrm.route([from, to], 'car');
      if (r.durationMin <= 11 * 60) {
        const dep = want === 'arrive-early' ? Math.max(8 * 60, earliest || 0) : 13 * 60;
        return { kind: 'drive', from: from.name, to: to.name, date, startMin: dep, endMin: dep + r.durationMin + Math.round(r.durationMin / 120) * 15, minutes: r.durationMin, km: r.distanceKm, ferry: r.ferry, geometry: r.geometry, source: r.source };
      }
    } catch (e) { emit?.('warn', { label: `${label}: driving route unavailable`, detail: e.message }); }
  }
  try {
    const search = (d, at) => entur.trip({
      from: { name: from.name, lat: from.lat, lon: from.lon }, to: { name: to.name, lat: to.lat, lon: to.lon },
      dateTime: `${d}T${at || (want === 'arrive-early' ? U.hhmm(Math.max(6 * 60 + 30, (earliest || 0) - 15)) : '13:30')}:00${U.offsetString(U.osloOffsetMinutes(U.osloInstant(d, 720)))}`, num: 8, modes: mode === 'public-no-air' ? 'no-air' : 'all'
    });
    let patterns = await search(date);
    let sample = null;
    if (!patterns.length && want !== 'arrive-early') patterns = await search(date, '06:00');
    if (U.daysBetween(U.osloDate(), date) > 20) {
      // Timetables are published some months ahead, flights and trains often later than buses. Compare with
      // a typical journey from a similar day soon and keep it when it is clearly better.
      let d = U.addDays(U.osloDate(), 7);
      while (U.weekday(d) !== U.weekday(date)) d = U.addDays(d, 1);
      let typical = await search(d);
      if (!typical.length && want !== 'arrive-early') typical = await search(d, '06:00');
      const now = pickPattern(patterns, want), usual = pickPattern(typical, want);
      if (usual && (!now || usual.minutes < now.minutes * 0.8)) { patterns = typical; sample = d; }
    }
    const p = pickPattern(patterns, want);
    if (p) {
      const transit = p.legs.filter(l => l.mode !== 'foot');
      return {
        kind: 'transit', from: from.name, to: to.name, date,
        startMin: U.osloMinutes(new Date(p.start)), endMin: U.osloMinutes(new Date(p.end)),
        minutes: p.minutes, changes: p.changes, modes: p.modes,
        legs: p.legs.map(l => ({ ...l, path: l.path && l.path.length > 400 ? l.path.filter((_, i) => i % Math.ceil(l.path.length / 400) === 0) : l.path })),
        operators: [...new Set(transit.map(l => l.operator).filter(Boolean))],
        flights: transit.filter(l => l.mode === 'air').map(l => ({ flight: l.flight, operator: l.operator, from: l.from.name, to: l.to.name, dep: l.start, arr: l.end })),
        sample, endDate: sample ? U.addDays(date, U.daysBetween(sample, U.osloDate(new Date(p.end)))) : U.osloDate(new Date(p.end)),
        source: sample ? `Entur journey planner (typical day, ${sample})` : 'Entur journey planner'
      };
    }
  } catch (e) { emit?.('warn', { label: `${label}: public transport search failed`, detail: e.message }); }
  // Last resort: a road estimate so the plan still shows something honest.
  try {
    const r = await osrm.route([from, to], 'car');
    const dep = want === 'arrive-early' ? 8 * 60 : 13 * 60;
    return { kind: 'drive', estimated: true, from: from.name, to: to.name, date, startMin: dep, endMin: dep + r.durationMin, minutes: r.durationMin, km: r.distanceKm, ferry: r.ferry, geometry: r.geometry, source: r.source };
  } catch { return { kind: 'unknown', from: from.name, to: to.name, date, km: Math.round(km) }; }
}

// Find candidate venues for an activity at a destination.
async function venuesFor(actId, dest, spec, emit) {
  const act = ACT[actId];
  const keyGoogle = google.hasKey();
  const cats = act.place || [];
  const out = [];
  const seen = new Set();
  const add = list => { for (const p of list) { const k = U.fold(p.name); if (!seen.has(k)) { seen.add(k); out.push(p); } } };
  if (keyGoogle && actId !== 'hiking' && actId !== 'northern-lights') {
    const cuisine = (spec.activities.find(a => a.type === actId)?.cuisine || [])[0];
    const q = actId === 'dinner' && cuisine ? `${cuisine.replace('_', ' ')} restaurant` : (act.tourQuery || act.label);
    try { add(await google.textSearch(`${q} in ${dest.name}, Norway`, dest.lat, dest.lon, { radius: 30000, limit: 10, cat: cats[0] || actId })); }
    catch (e) { emit?.('warn', { label: 'Google Places failed, using OpenStreetMap', detail: e.message }); }
  }
  for (const cat of cats) {
    if (out.length >= 12) break;
    try { add(await osm.places(dest.lat, dest.lon, cat, { limit: 25 })); }
    catch (e) { emit?.('warn', { label: `OpenStreetMap search for ${cat} failed`, detail: e.message }); }
  }
  return out;
}

// A venue found by the AI, in the same shape as map data.
function venuePlace(a, near) {
  const v = a.venue;
  let host = null; try { host = v.source ? new URL(v.source).hostname.replace(/^www\./, '') : null; } catch {}
  return {
    id: `venue:${a.key}`, name: v.name, lat: v.lat, lon: v.lon, address: v.address || null, website: v.website || null, openingHours: v.hours || null,
    distanceKm: near ? U.round(U.haversineKm(near, v), 2) : null, source: host ? `Found by the AI (${host})` : 'Found by the AI', sourceUrl: v.source || v.website || null,
    named: true, aiVenue: true, bookingUrl: v.bookingUrl || null, priceNote: v.price || null
  };
}

async function refineHike(dest, month, short = false) {
  if (!dest.hike) return null;
  // out of season, or a short hike asked for: use the destination's easier all-year route if it has one
  const off = dest.hike.months !== 'all' && month && !dest.hike.months.includes(month);
  const h = { ...((off || short) && dest.easyHike ? dest.easyHike : dest.hike) };
  try {
    const hits = await osm.nominatimSearch(h.q, 3);
    const near = hits.find(x => U.haversineKm(x, h) < 15);
    if (near) { h.lat = near.lat; h.lon = near.lon; }
  } catch { /* keep curated coordinates */ }
  return h;
}

async function gather(spec, emit = () => {}, opts = {}) {
  const s = settings.get();
  const today = U.osloDate();
  const alloc = allocateDays(spec);
  const destIds = [...new Set(alloc.days.map(d => d.destId))];
  // Where the trip starts and ends: the request's own "from …", the app's location, or the home city.
  // It is kept on the spec so later edits plan from the same place.
  const origin = await originMod.resolve(spec);
  if (!spec.from && typeof spec.origin !== 'string') spec.from = originMod.clean(origin);
  const ctx = { today, spec, origin: U.pick(origin, ['id', 'name', 'label', 'lat', 'lon', 'country', 'source', 'abroad', 'inDest']), ...alloc,
    weather: {}, sun: {}, alerts: {}, kp: null, venues: {}, hikes: {}, hotels: {}, hotelPrices: {}, restaurants: {}, cafes: {},
    transport: { inbound: null, transfers: [], outbound: null }, fx: null, sources: new Set(), warnings: [] };
  const warn = (label, detail) => { ctx.warnings.push({ label, detail }); emit('warn', { label, detail }); };
  const step = (id, label, detail) => emit('step', { id, label, detail });

  // 1) weather, light and warnings per destination
  for (const id of destIds) {
    const d = DEST[id];
    const dates = alloc.days.filter(x => x.destId === id).map(x => x.date);
    const first = dates[0], last = dates[dates.length - 1];
    const ahead = U.daysBetween(today, first);
    step(`weather-${id}`, `Checking the weather for ${d.name}`, ahead <= 9 ? `MET Norway forecast, ${first} to ${last}` : ahead <= 15 ? 'Open-Meteo 16-day outlook' : 'Typical weather for those dates (10 years of history)');
    const byDate = {}; const hourly = {};
    try {
      if (ahead <= 9) {
        const f = await met.forecast(d.lat, d.lon);
        ctx.sources.add('MET Norway');
        for (const day of f.daily) byDate[day.date] = day;
        for (const h of f.hourlyAll) { (hourly[h.date] ||= []).push(h); }
      }
    } catch (e) { warn(`MET Norway forecast for ${d.name} unavailable`, e.message); }
    try {
      if (ahead <= 15 && dates.some(dt => !byDate[dt])) {
        const o = await openmeteo.outlook(d.lat, d.lon);
        ctx.sources.add('Open-Meteo');
        for (const day of o) if (!byDate[day.date]) byDate[day.date] = day;
      }
    } catch (e) { warn(`Open-Meteo outlook for ${d.name} unavailable`, e.message); }
    const missing = dates.filter(dt => !byDate[dt]);
    if (missing.length) {
      const c = await openmeteo.climate(d.lat, d.lon, missing[0], missing.length, d.climate);
      ctx.sources.add(c.source);
      for (const dt of missing) byDate[dt] = {
        date: dt, tMax: c.tMax, tMin: c.tMin, wetChance: c.wetChance, snowChance: c.snowChance, sunnyChance: c.sunnyChance,
        symbol: { code: null, label: 'Typical for the season', icon: 'climate', variant: 'day' },
        sunScore: c.sunnyChance != null ? c.sunnyChance / 100 : 0.35, dryScore: c.wetChance != null ? 1 - c.wetChance / 100 : 0.5,
        confidence: 'climate', source: c.source
      };
    }
    ctx.weather[id] = { byDate, hourly };
    step(`light-${id}`, `Daylight in ${d.name}`, 'MET Norway sunrise times and twilight');
    const suns = await met.sunRange(d.lat, d.lon, first, dates.length);
    ctx.sun[id] = Object.fromEntries(suns.map(x => [x.date, x]));
    if (suns[0]?.polar === 'polar-night') step(`polar-${id}`, `Polar night in ${d.name}`, 'The sun stays below the horizon, so daylight activities are kept to the bright hours around noon');
    if (ahead <= 3) {
      try { ctx.alerts[id] = await met.alertsFor(d.lat, d.lon); if (ctx.alerts[id].length) step(`alerts-${id}`, `${ctx.alerts[id].length} weather warning(s) for ${d.name}`, ctx.alerts[id].map(a => a.event).join(', ')); }
      catch (e) { warn('MET weather warnings unavailable', e.message); }
    }
  }

  // 2) aurora data when relevant
  const wantsAurora = spec.activities.some(a => a.type === 'northern-lights');
  if (wantsAurora) {
    step('aurora', 'Checking the northern lights forecast', 'NOAA Kp index for the next 3 nights');
    try { ctx.kp = (await noaa.kp()).series; ctx.sources.add('NOAA SWPC'); } catch (e) { warn('NOAA aurora forecast unavailable', e.message); }
  }

  // 3) venues for each requested activity
  for (const id of destIds) {
    const d = DEST[id];
    const month = U.monthOf(alloc.days.find(x => x.destId === id).date);
    ctx.venues[id] = {};
    for (const a of spec.activities) {
      if (ctx.venues[id][a.type]) continue;
      const act = ACT[a.type];
      if (!act) continue;
      if (a.dest && a.dest !== id && spec.activities.filter(x => x.type === a.type).every(x => x.dest && x.dest !== id)) continue;
      // venues the AI already verified need no map search
      const sameType = spec.activities.filter(x => x.type === a.type && (!x.dest || x.dest === id));
      if (sameType.length && sameType.every(x => x.venue)) { ctx.venues[id][a.type] = sameType.map(x => venuePlace(x, d)); continue; }
      if (a.type === 'hiking' || a.type === 'walk') {
        ctx.hikes[id] = await refineHike(d, month, spec.activities.some(x => (x.type === 'hiking' || x.type === 'walk') && x.short));
      }
      const sc = seasonCheck(act, d, month);
      if (!sc.ok && !sc.soft && act.where) { ctx.venues[id][a.type] = []; continue; }
      step(`venues-${id}-${a.type}`, `Finding ${act.label.toLowerCase()} options near ${d.name}`, google.hasKey() ? 'Google Places and OpenStreetMap' : 'OpenStreetMap');
      ctx.venues[id][a.type] = await venuesFor(a.type, d, spec, emit);
      // a request that names a specific place ("Fløibanen", "KODE") gets that place first
      const named = spec.activities.find(x => x.type === a.type && x.named && (!x.dest || x.dest === id))?.named;
      if (named) {
        try {
          const p = await osm.namedPlace(named, d.lat, d.lon);
          const list = ctx.venues[id][a.type] || [];
          if (p && (a.type === 'dinner' || a.type === 'lunch') && !/restaurant|cafe|pub|bar|fast_food|food_court/.test(p.kind)) {
            // "dinner at Bryggen": an area, not a restaurant, so prefer restaurants close to it
            ctx.venues[id][a.type] = list.map(v => U.haversineKm(v, p) < 0.7 ? { ...v, nearNamed: p.name } : v);
          } else if (p) ctx.venues[id][a.type] = [p, ...list.filter(v => v.id !== p.id && v.name !== p.name)];
        } catch { /* keep category results */ }
      }
      ctx.sources.add(google.hasKey() ? 'Google Places' : 'OpenStreetMap');
    }
    // meals and stays
    step(`food-${id}`, `Finding restaurants and cafés in ${d.name}`, 'OpenStreetMap');
    try { ctx.restaurants[id] = await osm.places(d.lat, d.lon, 'restaurant', { radius: 2500, limit: 60 }); } catch (e) { ctx.restaurants[id] = []; warn('Restaurant search failed', e.message); }
    try { ctx.cafes[id] = await osm.places(d.lat, d.lon, 'cafe', { radius: 2000, limit: 30 }); } catch { ctx.cafes[id] = []; }
    step(`hotels-${id}`, `Finding places to stay in ${d.name}`, serpapi.hasKey() ? 'OpenStreetMap and live prices from Google Hotels (SerpApi)' : 'OpenStreetMap');
    try {
      const cats = spec.prefs.stay === 'cabin' ? ['cabin', 'hotel'] : ['hotel'];
      const lists = [];
      for (const c of cats) lists.push(...await osm.places(d.lat, d.lon, c, { radius: c === 'cabin' ? 25000 : 6000, limit: 40 }));
      ctx.hotels[id] = lists;
    } catch (e) { ctx.hotels[id] = []; warn('Hotel search failed', e.message); }
    if (serpapi.hasKey()) {
      const stay = alloc.stays.find(x => x.destId === id);
      const checkIn = alloc.days.find(x => x.destId === id).date;
      try {
        ctx.hotelPrices[id] = await serpapi.hotels({ q: `hotels in ${d.name}, Norway`, checkIn, checkOut: U.addDays(checkIn, Math.max(1, stay?.nights || 1)), adults: spec.travelers });
        ctx.sources.add('Google Hotels via SerpApi');
      } catch (e) { warn('Live hotel prices unavailable', e.message); }
    }
  }

  // 4) getting there and away
  const mode = spec.prefs.transport === 'car' ? 'car' : spec.prefs.noFlights ? 'public-no-air' : 'public';
  const firstDest = DEST[alloc.days[0].destId];
  const lastDest = DEST[alloc.days[alloc.days.length - 1].destId];
  const asPt = d => ({ name: d.name, lat: d.lat, lon: d.lon, abroad: !!d.abroad });
  // No journey when the traveller already is at the first or last place (within about 10 km).
  const away = d => origin.inDest !== d.id && U.haversineKm(origin, d) > 10;
  const via = origin.abroad && mode !== 'car' ? 'Flights from abroad are estimated; Entur covers travel within Norway' : mode === 'car' ? 'OSRM road routing' : 'Entur: trains, buses, boats and domestic flights';
  if (away(firstDest)) {
    step('inbound', `Planning the journey from ${origin.name} to ${firstDest.name}`, via);
    ctx.transport.inbound = await journey({ from: asPt(origin), to: asPt(firstDest), date: spec.startDate, want: 'arrive-early', mode, emit, label: 'Outbound journey', earliest: spec.prefs.wakeAfter || spec.prefs.earliest ? spec.prefs.dayStart : null });
  }
  for (const day of alloc.days.filter(x => x.role === 'transfer')) {
    const prev = alloc.days[day.index - 1];
    const a = DEST[prev.destId], b = DEST[day.destId];
    step(`transfer-${day.index}`, `Planning ${a.name} to ${b.name}`, mode === 'car' ? 'OSRM road routing' : 'Entur journey planner');
    ctx.transport.transfers.push({ dayIndex: day.index, ...(await journey({ from: asPt(a), to: asPt(b), date: day.date, want: 'arrive-early', mode, emit, label: 'Transfer', earliest: spec.prefs.dayStart }) || {}) });
  }
  if (spec.days > 1 && away(lastDest)) {
    step('outbound', `Planning the journey home to ${origin.name}`, via);
    ctx.transport.outbound = await journey({ from: asPt(lastDest), to: asPt(origin), date: spec.endDate, want: 'depart-afternoon', mode, emit, label: 'Return journey' });
  }
  for (const t of [ctx.transport.inbound, ctx.transport.outbound, ...ctx.transport.transfers]) if (t?.source) ctx.sources.add(t.source);

  // 5) exchange rates for the budget
  try { ctx.fx = await norgesbank.rates(); ctx.sources.add('Norges Bank'); } catch (e) { warn('Exchange rates unavailable', e.message); }
  return ctx;
}

module.exports = { gather, allocateDays, journey, venuesFor, venuePlace };
