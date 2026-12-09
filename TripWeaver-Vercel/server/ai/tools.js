'use strict';
// Tools the AI can call. Each returns compact JSON so the model gets facts, not page dumps.
// All tools only read data; nothing here books, pays or changes anything outside the app.
const U = require('../lib/util');
const met = require('../providers/met');
const openmeteo = require('../providers/openmeteo');
const wx = require('../providers/wxextra');
const osm = require('../providers/osm');
const osrm = require('../providers/osrm');
const entur = require('../providers/entur');
const noaa = require('../providers/noaa');
const norgesbank = require('../providers/norgesbank');
const google = require('../providers/google');
const serpapi = require('../providers/serpapi');
const wiki = require('../providers/wiki');
const D = require('../planner/destinations');
const { hotelNightRange } = require('../planner/costs');
const fetcher = require('./fetcher');
const websearch = require('./search');

const num = (v, d = null) => (v == null || v === '' || !Number.isFinite(Number(v)) ? d : Number(v));
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const point = a => {
  const lat = num(a.lat), lon = num(a.lon);
  if (lat == null || lon == null) throw new Error('lat and lon are required');
  if (lat < 55 || lat > 82 || lon < -12 || lon > 35) throw new Error('This point is outside Norway');
  return { lat, lon };
};
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const pickPlace = p => ({ name: p.name, kind: p.kind || undefined, lat: U.round(p.lat, 5), lon: U.round(p.lon, 5), km: p.distanceKm ?? undefined, address: p.address || undefined, website: p.website || undefined, phone: p.phone || undefined, hours: p.openingHours || (p.hoursText ? p.hoursText.join('; ') : undefined), cuisine: p.cuisine || undefined, rating: p.rating || undefined, stars: p.stars || undefined, source: p.source || undefined });

const CAT_LABEL = { restaurant: 'restaurants', cafe: 'cafés', bar: 'bars and pubs', museum: 'museums', sight: 'sights', viewpoint: 'viewpoints', hotel: 'hotels', cabin: 'cabins', hike: 'trails and peaks', ski: 'ski areas', cablecar: 'cable cars', spa: 'spas', sauna: 'saunas', swim: 'pools and bathing spots', beach: 'beaches', boat: 'boat trips', kayak: 'kayak rentals', theatre: 'theatres and concert halls', church: 'churches', park: 'parks', zoo: 'zoos and aquariums', winery: 'cider farms and breweries', dogsled: 'dog-sledding operators', aurora: 'northern lights operators', whale: 'whale safari operators', safari: 'safari operators', diving: 'dive centres', rail: 'stations', ferry: 'ferry quays', shopping: 'shops', golf: 'golf courses', bike: 'bike rentals', climbing: 'climbing spots', fishing: 'fishing trips', bowling: 'bowling alleys', cinema: 'cinemas' };
const T = {};
const def = (name, description, properties, required, run, label) => { T[name] = { name, description, parameters: { type: 'object', properties, required, additionalProperties: false }, run, label }; };
const LAT = { type: 'number', description: 'Latitude (WGS84)' }, LON = { type: 'number', description: 'Longitude (WGS84)' };
const DATE = d => ({ type: 'string', description: d || 'Date as YYYY-MM-DD' });

// ---------------------------------------------------------------- the web
def('web_search', 'Search the web. Use for opening hours, prices, events, operators, seasonal closures and anything the data tools do not cover. Prefer official sites (operators, venues, visitnorway.com, municipality pages).',
  { query: { type: 'string', description: 'Search words. Add the place name and "Norway".' }, max_results: { type: 'integer', description: '1–10, default 6' } }, ['query'],
  async (a, ctx) => {
    const r = await websearch.search(a.query, { max: a.max_results || 6 });
    ctx.counters.backendSearches[r.backend] = (ctx.counters.backendSearches[r.backend] || 0) + 1;
    for (const x of r.results) ctx.seen(x.url, x.title, 'search');
    return { query: r.query, via: r.source, results: r.results };
  }, a => ({ label: 'Searching the web', detail: a.query }));

def('fetch_page', 'Read a web page (operator, venue, timetable, event page) and get its text, structured data (opening hours, prices, events) and useful links. Use "find" to pull out the parts about specific words, for example "price, winter, opening hours".',
  { url: { type: 'string', description: 'Full https:// address' }, find: { type: 'string', description: 'Optional words to look for on the page' }, max_chars: { type: 'integer', description: 'Text length to return, 1500–16000, default 7000' } }, ['url'],
  async (a, ctx) => {
    const p = await fetcher.readPage(a.url, { find: a.find, maxChars: a.max_chars });
    ctx.counters.pageReads++;
    ctx.source(p.url, p.title, 'page');
    return p;
  }, a => ({ label: 'Reading a page', detail: `${hostOf(a.url)}${a.find ? ` (looking for ${a.find})` : ''}` }));

def('wikipedia', 'Short Wikipedia summary of a place, sight or topic.', { title: { type: 'string', description: 'Article title, for example "Bryggen" or "Røros"' } }, ['title'],
  async (a, ctx) => { const s = await wiki.summary(a.title); if (!s) return { found: false }; ctx.source(s.url, `Wikipedia: ${s.title}`, 'page'); return { title: s.title, description: s.description, extract: s.extract, url: s.url }; },
  a => ({ label: 'Looking up Wikipedia', detail: a.title }));

// ---------------------------------------------------------------- places
def('geocode', 'Find coordinates for any place, address, stop or business in Norway.', { query: { type: 'string' } }, ['query'],
  async a => {
    let hits = [];
    try { hits = await entur.geocode(a.query, { size: 6 }); } catch {}
    if (!hits.length) hits = (await osm.nominatimSearch(a.query, 5)).map(h => ({ name: h.name, label: h.label || h.name, lat: h.lat, lon: h.lon, layer: h.kind }));
    return { results: hits.slice(0, 6).map(h => ({ name: h.name, label: h.label, lat: U.round(h.lat, 5), lon: U.round(h.lon, 5), type: h.layer || (h.categories || []).join(','), county: h.county || undefined })) };
  }, a => ({ label: 'Finding a place', detail: a.query }));

def('find_places', () => `Places near a point from OpenStreetMap${google.hasKey() ? ' and Google Places' : ''}: restaurants, cafés, hotels, museums, tour operators and more. Give a category, or a name/query to look for one business.`,
  {
    lat: LAT, lon: LON,
    category: { type: 'string', description: `One of: ${Object.keys(osm.CATS).join(', ')}` },
    query: { type: 'string', description: 'Business or place name to find, for example "Fløibanen" or "husky farm"' },
    radius_km: { type: 'number', description: 'Search radius in km, default 5' }, limit: { type: 'integer', description: 'Max results, default 12' }
  }, ['lat', 'lon'],
  async (a, ctx) => {
    const p = point(a); const limit = Math.min(25, num(a.limit, 12)); const radius = Math.min(60, num(a.radius_km, 5)) * 1000;
    let out = [];
    if (a.query) {
      try { const hit = await osm.namedPlace(a.query, p.lat, p.lon, Math.max(10, radius / 1000)); if (hit) out.push(hit); } catch {}
      if (google.hasKey()) { try { out.push(...await google.textSearch(a.query, p.lat, p.lon, { radius, limit })); } catch {} }
    }
    if (a.category && osm.CATS[a.category]) { try { out.push(...await osm.places(p.lat, p.lon, a.category, { radius, limit: limit * 2 })); } catch (e) { if (!out.length) throw e; } }
    if (!a.query && !a.category) throw new Error('Give a category or a query');
    const seen = new Set();
    out = out.filter(x => { const k = U.fold(x.name); if (seen.has(k)) return false; seen.add(k); return true; })
      .map(x => ({ ...x, distanceKm: x.distanceKm ?? U.round(U.haversineKm(p, x), 2) })).sort((x, y) => x.distanceKm - y.distanceKm).slice(0, limit);
    ctx.data('OpenStreetMap');
    return { count: out.length, places: out.map(pickPlace) };
  }, a => ({ label: a.query ? 'Looking for a place' : `Finding ${CAT_LABEL[a.category] || 'places'}`, detail: a.query || `within ${num(a.radius_km, 5)} km` }));

def('destination_info', 'TripWeaver’s notes on one of its curated destinations (blurb, highlights, best months, main hike, airports). Ids: ' + D.DESTINATIONS.map(d => d.id).join(', '),
  { id: { type: 'string' } }, ['id'],
  async a => {
    const d = D.byId[a.id] || D.DESTINATIONS.find(x => U.fold(x.name) === U.fold(a.id || ''));
    if (!d) return { found: false };
    return { id: d.id, name: d.name, region: d.region, lat: d.lat, lon: d.lon, kinds: d.kinds, best: d.best, tagline: d.tagline, blurb: d.blurb, highlights: d.highlights, hike: d.hike || null, easyHike: d.easyHike || null, airports: d.airports };
  }, a => ({ label: 'Reading destination notes', detail: a.id }));

// ---------------------------------------------------------------- weather and light
async function dailyWeather(p, from, to) {
  const today = U.osloDate();
  const dates = []; for (let d = from; d <= to && dates.length < 21; d = U.addDays(d, 1)) dates.push(d);
  const by = {};
  if (U.daysBetween(today, from) <= 9) { try { for (const d of (await met.forecast(p.lat, p.lon)).daily) by[d.date] = { ...d, symbol: d.symbol?.label, source: 'MET Norway' }; } catch {} }
  if (dates.some(d => !by[d]) && U.daysBetween(today, from) <= 15) { try { for (const d of await openmeteo.outlook(p.lat, p.lon)) if (!by[d.date]) by[d.date] = { ...d, symbol: d.symbol?.label, source: 'Open-Meteo' }; } catch {} }
  const missing = dates.filter(d => !by[d]);
  let climate = null;
  if (missing.length) climate = await openmeteo.climate(p.lat, p.lon, missing[0], missing.length, null);
  return dates.map(d => by[d] ? U.pick(by[d], ['date', 'symbol', 'tMin', 'tMax', 'precip', 'precipProb', 'windMax', 'cloudDay', 'cloudNight', 'confidence', 'source'])
    : { date: d, typical: true, tMax: climate?.tMax, tMin: climate?.tMin, wetChance: climate?.wetChance, snowChance: climate?.snowChance, sunnyChance: climate?.sunnyChance, confidence: 'climate', source: climate?.source });
}

def('weather_forecast', 'Day-by-day weather for a point: MET Norway forecast (up to 9 days), Open-Meteo outlook (to 15 days), then typical weather from 10 years of history. Includes sunrise, sunset and official warnings.',
  { lat: LAT, lon: LON, from: DATE('First date'), to: DATE('Last date (max 21 days)') }, ['lat', 'lon', 'from'],
  async (a, ctx) => {
    const p = point(a); const from = isDate(a.from) ? a.from : U.osloDate(); const to = isDate(a.to) && a.to >= from ? a.to : from;
    const [days, suns, alerts] = await Promise.all([dailyWeather(p, from, to), met.sunRange(p.lat, p.lon, from, Math.min(21, U.daysBetween(from, to) + 1)).catch(() => []), met.alertsFor(p.lat, p.lon).catch(() => [])]);
    for (const d of days) { const s = suns.find(x => x.date === d.date); if (s) Object.assign(d, { sunrise: s.sunrise != null ? U.hhmm(s.sunrise) : null, sunset: s.sunset != null ? U.hhmm(s.sunset) : null, daylightMin: s.daylightMin, polar: s.polar || undefined }); }
    ctx.data('MET Norway'); ctx.data('Open-Meteo');
    return { days, warnings: alerts.map(x => ({ event: x.event, level: x.level, area: x.area, ends: x.ends, description: x.description, instruction: x.instruction })) };
  }, a => ({ label: 'Checking the forecast', detail: `${a.from}${a.to && a.to !== a.from ? ` to ${a.to}` : ''}` }));

def('hourly_forecast', 'Hour-by-hour MET Norway forecast for one date (temperature, rain, wind, cloud). Only for dates within about 9 days.',
  { lat: LAT, lon: LON, date: DATE() }, ['lat', 'lon', 'date'],
  async (a, ctx) => {
    const p = point(a); const f = await met.forecast(p.lat, p.lon);
    const hours = f.hourlyAll.filter(h => h.date === a.date).map(h => ({ time: U.hhmm(h.minute), temp: U.round(h.temp, 1), precip: h.precip, rainHours: h.span || undefined, wind: U.round(h.wind, 1), cloud: Math.round(h.cloud ?? 0), symbol: h.symbol }));
    ctx.data('MET Norway');
    return hours.length ? { date: a.date, updated: f.updated, hours } : { date: a.date, note: 'Outside the hourly forecast range.' };
  }, a => ({ label: 'Reading the hourly forecast', detail: a.date }));

def('ensemble_forecast', 'How certain the next 15 days are: 50-member ECMWF ensemble with temperature ranges and the chance of rain over 1 mm and 5 mm and of strong wind per day.',
  { lat: LAT, lon: LON }, ['lat', 'lon'],
  async (a, ctx) => { const p = point(a); ctx.data('ECMWF ensemble (Open-Meteo)'); return wx.ensemble(p.lat, p.lon); },
  () => ({ label: 'Checking forecast certainty', detail: 'ECMWF ensemble, 50 runs' }));

def('marine_forecast', 'Wave heights for the next 8 days at the nearest open-sea point. Use for boat trips, whale safaris, kayaking, RIB rides and ferries.',
  { lat: LAT, lon: LON }, ['lat', 'lon'],
  async (a, ctx) => { const p = point(a); ctx.data('Open-Meteo marine'); return wx.marine(p.lat, p.lon); },
  () => ({ label: 'Checking sea conditions', detail: 'waves at the nearest sea point' }));

def('seasonal_outlook', 'For dates 16 days to 6 months ahead: whether the period leans warmer or colder, wetter or drier than usual (compare with climate_normals).',
  { lat: LAT, lon: LON, from: DATE(), to: DATE() }, ['lat', 'lon', 'from', 'to'],
  async (a, ctx) => { const p = point(a); ctx.data('Open-Meteo seasonal'); return wx.seasonal(p.lat, p.lon, a.from, a.to); },
  a => ({ label: 'Checking the seasonal outlook', detail: `${a.from} to ${a.to}` }));

def('climate_normals', 'Typical weather for a date window from 10 years of history: average high and low, chance of a wet, snowy or sunny day.',
  { lat: LAT, lon: LON, start_date: DATE(), days: { type: 'integer', description: '1–21' } }, ['lat', 'lon', 'start_date'],
  async (a, ctx) => { const p = point(a); ctx.data('Open-Meteo historical (ERA5)'); return openmeteo.climate(p.lat, p.lon, a.start_date, Math.max(1, Math.min(21, num(a.days, 3))), null); },
  a => ({ label: 'Checking typical weather', detail: a.start_date }));

def('avalanche_warning', 'NVE Varsom avalanche danger (1–5) for the region around a point, for the next 2–3 days. Use for winter hikes, ski touring and snowshoeing.',
  { lat: LAT, lon: LON, from: DATE(), to: DATE() }, ['lat', 'lon'],
  async (a, ctx) => { const p = point(a); const from = isDate(a.from) ? a.from : U.osloDate(); const to = isDate(a.to) ? a.to : U.addDays(from, 2); ctx.data('NVE Varsom'); return wx.avalanche(p.lat, p.lon, from, to); },
  () => ({ label: 'Checking avalanche warnings', detail: 'NVE Varsom' }));

def('daylight', 'Sunrise, sunset, daylight length and polar night or midnight sun for a point and dates.',
  { lat: LAT, lon: LON, date: DATE(), days: { type: 'integer', description: '1–14, default 1' } }, ['lat', 'lon', 'date'],
  async (a, ctx) => {
    const p = point(a); const s = await met.sunRange(p.lat, p.lon, a.date, Math.max(1, Math.min(14, num(a.days, 1))));
    ctx.data('MET Norway');
    return { days: s.map(x => ({ date: x.date, sunrise: x.sunrise != null ? U.hhmm(x.sunrise) : null, sunset: x.sunset != null ? U.hhmm(x.sunset) : null, daylightMin: x.daylightMin, usableLightMin: x.usableLightMin, polar: x.polar || null, darkFrom: x.darkFrom != null ? U.hhmm(x.darkFrom) : null })) };
  }, a => ({ label: 'Checking daylight', detail: a.date }));

def('aurora_forecast', 'Northern lights outlook: NOAA Kp forecast for the next 3 days, the Kp needed at this latitude, the chance of aurora overhead now, and evening cloud from MET Norway.',
  { lat: LAT, lon: LON, date: DATE('Night to check (optional)') }, ['lat', 'lon'],
  async (a, ctx) => {
    const p = point(a); const date = isDate(a.date) ? a.date : U.osloDate();
    const [kp, ov, f, sun] = await Promise.all([noaa.kp().catch(() => null), noaa.ovationAt(p.lat, p.lon).catch(() => null), met.forecast(p.lat, p.lon).catch(() => null), met.sun(p.lat, p.lon, date).catch(() => null)]);
    const from = U.osloInstant(date, 18 * 60).getTime(), to = U.osloInstant(date, 26 * 60).getTime();
    const vals = (kp?.series || []).filter(k => { const t = Date.parse(k.time); return t >= from - 3 * 3600e3 && t <= to; }).map(k => k.kp);
    const day = f?.daily.find(x => x.date === date);
    const dark = !!sun && sun.polar !== 'midnight-sun' && sun.segments.some(s => s.phase === 'night' && s.to > 17 * 60);
    ctx.data('NOAA SWPC');
    return {
      date, kpNeeded: noaa.kpNeeded(p.lat), kpMaxTonight: vals.length ? Math.max(...vals) : null, cloudTonight: day?.cloudNight ?? null, darkFrom: sun?.darkFrom != null ? U.hhmm(sun.darkFrom) : null,
      overheadNowPercent: ov?.probability ?? null, outlook: noaa.nightOutlook({ lat: p.lat, kpMax: vals.length ? Math.max(...vals) : null, cloud: day?.cloudNight ?? null, dark }),
      kpNext3Days: (kp?.series || []).filter(k => Date.parse(k.time) > Date.now() - 3 * 3600e3).slice(0, 24).map(k => ({ utc: k.time.slice(0, 16), kp: k.kp }))
    };
  }, a => ({ label: 'Checking the northern lights', detail: a.date || 'tonight' }));

// ---------------------------------------------------------------- getting around
def('public_transport', 'Journeys by train, bus, boat, ferry or domestic flight from Entur, Norway’s national journey planner. Times are Norwegian local time.',
  {
    from_name: { type: 'string' }, from_lat: LAT, from_lon: LON, to_name: { type: 'string' }, to_lat: LAT, to_lon: LON,
    date: DATE(), time: { type: 'string', description: 'HH:MM, default 08:00' }, arrive_by: { type: 'boolean' },
    modes: { type: 'string', enum: ['all', 'no-air', 'air', 'rail', 'water'] }
  }, ['from_lat', 'from_lon', 'to_lat', 'to_lon', 'date'],
  async (a, ctx) => {
    const off = U.offsetString(U.osloOffsetMinutes(U.osloInstant(a.date, 720)));
    const time = /^\d{2}:\d{2}$/.test(a.time || '') ? a.time : '08:00';
    const pats = await entur.trip({ from: { name: a.from_name || 'Start', lat: num(a.from_lat), lon: num(a.from_lon) }, to: { name: a.to_name || 'Destination', lat: num(a.to_lat), lon: num(a.to_lon) }, dateTime: `${a.date}T${time}:00${off}`, arriveBy: !!a.arrive_by, num: 5, modes: a.modes || 'all' });
    ctx.data('Entur');
    const hm = iso => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
    return {
      journeys: pats.slice(0, 5).map(p => ({
        depart: hm(p.start), arrive: hm(p.end), arriveDate: U.osloDate(new Date(p.end)), minutes: p.minutes, changes: p.changes, modes: p.modes,
        legs: p.legs.filter(l => l.mode !== 'foot' || l.minutes >= 10).map(l => `${hm(l.start)}–${hm(l.end)} ${l.mode}${l.flight ? ' ' + l.flight : l.line?.code ? ' ' + l.line.code : ''} ${l.from.name} → ${l.to.name}${l.operator ? ` (${l.operator})` : ''}`)
      })),
      note: pats.length ? null : 'No journeys found. Timetables are usually published a few months ahead.'
    };
  }, a => ({ label: 'Checking public transport', detail: `${a.from_name || 'start'} to ${a.to_name || 'destination'}, ${a.date}` }));

def('drive_route', 'Driving distance and time between two points (OSRM), including whether a car ferry is on the route.',
  { from_lat: LAT, from_lon: LON, to_lat: LAT, to_lon: LON }, ['from_lat', 'from_lon', 'to_lat', 'to_lon'],
  async (a, ctx) => { const r = await osrm.route([{ lat: num(a.from_lat), lon: num(a.from_lon) }, { lat: num(a.to_lat), lon: num(a.to_lon) }], 'car'); ctx.data('OSRM'); return { km: r.distanceKm, minutes: r.durationMin, ferry: !!r.ferry }; },
  () => ({ label: 'Checking a driving route', detail: 'OSRM' }));

def('flight_search', () => `Domestic flights between Norwegian airports on a date (Entur timetables)${serpapi.hasKey() ? ', with live prices from Google Flights' : ''}. Airports: ${entur.AIRPORTS.map(x => x.iata).join(', ')}.`,
  { from_iata: { type: 'string' }, to_iata: { type: 'string' }, date: DATE(), adults: { type: 'integer' } }, ['from_iata', 'to_iata', 'date'],
  async (a, ctx) => {
    const from = String(a.from_iata).toUpperCase(), to = String(a.to_iata).toUpperCase();
    if (!entur.airport(from) || !entur.airport(to)) throw new Error('Use two Norwegian airport codes');
    const [fl, prices] = await Promise.all([entur.flights(from, to, a.date), serpapi.hasKey() ? serpapi.flights({ from, to, date: a.date, adults: num(a.adults, 1) }).catch(() => null) : null]);
    ctx.data('Entur');
    const hm = iso => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
    return { flights: fl.slice(0, 10).map(f => ({ legs: f.legs.map(l => `${l.flight} ${l.from}→${l.to}`).join(', '), depart: hm(f.dep), arrive: hm(f.arr), minutes: f.minutes, stops: f.stops, operators: f.operators, price: Array.isArray(prices) ? prices.find(p => p.legs.map(l => l.flight).join('+') === f.legs.map(l => l.flight).join('+'))?.price ?? null : null })), pricesNote: serpapi.hasKey() ? 'Prices in NOK from Google Flights' : 'No live prices (no SerpApi key); search the airline sites.' };
  }, a => ({ label: 'Checking flights', detail: `${a.from_iata} to ${a.to_iata}, ${a.date}` }));

def('hotel_search', () => `Hotels and other places to stay near a point (OpenStreetMap)${serpapi.hasKey() ? ' with live prices from Google Hotels' : ''}, plus a typical price range per room and night.`,
  { lat: LAT, lon: LON, place_name: { type: 'string' }, check_in: DATE(), nights: { type: 'integer' }, adults: { type: 'integer' }, tier: { type: 'string', enum: ['budget', 'comfort', 'upscale'] } }, ['lat', 'lon'],
  async (a, ctx) => {
    const p = point(a); const checkIn = isDate(a.check_in) ? a.check_in : U.addDays(U.osloDate(), 14); const nights = Math.max(1, Math.min(14, num(a.nights, 2)));
    const places = await osm.places(p.lat, p.lon, 'hotel', { radius: 8000, limit: 30 }).catch(() => []);
    const near = D.DESTINATIONS.map(d => ({ d, km: U.haversineKm(p, d) })).sort((x, y) => x.km - y.km)[0];
    const est = hotelNightRange(near.km < 80 ? near.d : { ...near.d, price: 1.05, best: [6, 7, 8] }, a.tier || 'comfort', checkIn);
    let live = null;
    if (serpapi.hasKey() && a.place_name) live = await serpapi.hotels({ q: `hotels in ${a.place_name}, Norway`, checkIn, checkOut: U.addDays(checkIn, nights), adults: num(a.adults, 2) }).catch(() => null);
    ctx.data('OpenStreetMap');
    return { typicalPerRoomNight: { ...est, currency: 'NOK', basis: 'TripWeaver estimate for the area, season and tier' }, places: places.slice(0, 15).map(pickPlace), livePrices: Array.isArray(live) ? live.slice(0, 10).map(h => ({ name: h.name, perNight: h.perNight, total: h.total, rating: h.rating, link: h.link })) : null };
  }, a => ({ label: 'Looking at hotels', detail: a.place_name || 'near the point' }));

def('exchange_rates', 'Norges Bank exchange rates: NOK per unit of EUR, USD, GBP, SEK, DKK and more.', {}, [],
  async (a, ctx) => { const r = await norgesbank.rates(); ctx.data('Norges Bank'); return { date: r.date, nokPer: r.nokPer }; },
  () => ({ label: 'Checking exchange rates', detail: 'Norges Bank' }));

// ---------------------------------------------------------------- the current trip
def('trip_details', 'The full current trip: every day with items, times, places, weather, daylight, hotels, transport and cost estimates.', {}, [],
  async (a, ctx) => ctx.tripFull ? ctx.tripFull() : { note: 'No trip in this task.' },
  () => ({ label: 'Reading the whole trip', detail: '' }));

const SETS = {
  research: ['web_search', 'fetch_page', 'wikipedia'],
  places: ['geocode', 'find_places', 'destination_info'],
  weather: ['weather_forecast', 'hourly_forecast', 'ensemble_forecast', 'marine_forecast', 'seasonal_outlook', 'climate_normals', 'avalanche_warning', 'daylight', 'aurora_forecast'],
  travel: ['public_transport', 'drive_route', 'flight_search', 'hotel_search', 'exchange_rates']
};

module.exports = { T, SETS };
