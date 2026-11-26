'use strict';
// TripWeaver Norway: local web server. No npm packages needed; Node.js 18 or newer.
const major = Number(process.versions.node.split('.')[0]);
if (major < 18) {
  console.error(`\n  TripWeaver needs Node.js 18 or newer. This is Node ${process.versions.node}.\n  Use the copy in the "runtime" folder (Start TripWeaver.bat does this automatically) or install the LTS version from https://nodejs.org\n`);
  process.exit(1);
}

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const crypto = require('crypto');

const settings = require('./lib/settings');
const U = require('./lib/util');
const { cached } = require('./lib/cache');
const met = require('./providers/met');
const openmeteo = require('./providers/openmeteo');
const osm = require('./providers/osm');
const osrm = require('./providers/osrm');
const entur = require('./providers/entur');
const avinor = require('./providers/avinor');
const noaa = require('./providers/noaa');
const norgesbank = require('./providers/norgesbank');
const wiki = require('./providers/wiki');
const google = require('./providers/google');
const serpapi = require('./providers/serpapi');
const llm = require('./providers/llm');
const { request: rawRequest } = require('./lib/http');
const D = require('./planner/destinations');
const engine = require('./planner/engine');
const store = require('./planner/store');
const B = require('./planner/booking');
const { hotelNightRange } = require('./planner/costs');

const VERSION = '1.0.0';
const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const IMG_CACHE = path.join(ROOT, 'data', 'cache', 'img');
const CREDITS = (() => { try { return JSON.parse(fs.readFileSync(path.join(PUBLIC, 'img', 'destinations', 'credits.json'), 'utf8')); } catch { return {}; } })();

// ---------------------------------------------------------------- helpers
function send(res, status, body, headers = {}) {
  const isBuf = Buffer.isBuffer(body);
  const data = isBuf || typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': isBuf ? 'application/octet-stream' : (typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8'), 'Cache-Control': 'no-store', ...headers });
  res.end(data);
}
const ok = (res, body) => send(res, 200, body);
const fail = (res, status, message, extra = {}) => send(res, status, { error: message, ...extra });

function readBody(req, limit = 1e6) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('Body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('Invalid JSON')); } });
    req.on('error', reject);
  });
}
const num = (v, d = null) => { if (v == null || v === '') return d; const n = Number(v); return Number.isFinite(n) ? n : d; };
const latlon = s => { const [a, b] = String(s || '').split(',').map(Number); return Number.isFinite(a) && Number.isFinite(b) ? { lat: a, lon: b } : null; };
const inNorwayish = p => p && p.lat > 57 && p.lat < 81.5 && p.lon > 3 && p.lon < 34;

// ---------------------------------------------------------------- planning jobs (server-sent events)
const jobs = new Map();
function startJob(run) {
  const id = crypto.randomBytes(6).toString('hex');
  const job = { id, events: [], listeners: new Set(), done: false, created: Date.now() };
  jobs.set(id, job);
  const emit = (type, data) => {
    const ev = { type, data, t: Date.now() };
    job.events.push(ev);
    for (const r of job.listeners) r.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  Promise.resolve().then(() => run(emit)).then(result => {
    job.done = true; job.result = result; emit('result', result);
  }).catch(err => {
    job.done = true; console.error('[plan]', err); emit('failed', { message: err.message || String(err) });
  }).finally(() => { for (const r of job.listeners) r.end(); job.listeners.clear(); });
  return id;
}
setInterval(() => { for (const [id, j] of jobs) if (Date.now() - j.created > 20 * 60e3) jobs.delete(id); }, 60e3).unref();

function streamJob(req, res, id) {
  const job = jobs.get(id);
  if (!job) return fail(res, 404, 'Unknown job');
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.write('retry: 2000\n\n');
  for (const ev of job.events) res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev.data)}\n\n`);
  if (job.done) return res.end();
  job.listeners.add(res);
  req.on('close', () => job.listeners.delete(res));
}

// ---------------------------------------------------------------- service status checks
async function statusChecks() {
  return cached('status', 'all', 5 * 60e3, async () => {
    const t = async (name, fn) => { const t0 = Date.now(); try { const detail = await fn(); return { name, ok: true, ms: Date.now() - t0, detail }; } catch (e) { return { name, ok: false, ms: Date.now() - t0, detail: e.message }; } };
    return Promise.all([
      t('MET Norway weather', async () => { const f = await met.current(59.9139, 10.7522); return `Oslo now ${f.temp} °C`; }),
      t('Open-Meteo', async () => { const o = await openmeteo.outlook(60.39, 5.32); return `${o.length}-day outlook`; }),
      t('Entur journeys', async () => { const g = await entur.geocode('Bergen stasjon', { size: 1 }); return g[0]?.name || 'ok'; }),
      t('Avinor flights', async () => { const b = await avinor.board('OSL', 'D', { hoursBack: 0, hoursAhead: 2 }); return `${b.flights.length} departures from OSL in the next 2 h`; }),
      t('OpenStreetMap places', async () => { const p = await osm.places(69.6492, 18.9553, 'museum', { limit: 3 }); return `${p.length} museums near Tromsø`; }),
      t('OSRM routing', async () => { const r = await osrm.route([{ lat: 59.91, lon: 10.75 }, { lat: 59.95, lon: 10.78 }]); return `${r.distanceKm} km test route`; }),
      t('NOAA aurora', async () => { const k = await noaa.kp(); return `${k.series.length} Kp values`; }),
      t('Norges Bank rates', async () => { const r = await norgesbank.rates(); return `1 EUR = ${r.nokPer.EUR?.toFixed(2)} NOK (${r.date})`; })
    ]);
  }, { disk: false });
}

// ---------------------------------------------------------------- image proxy (Wikimedia only)
async function imageProxy(req, res, u) {
  let url; try { url = new URL(u); } catch { return fail(res, 400, 'Bad url'); }
  if (!/^(upload|thumb)\.wikimedia\.org$/.test(url.hostname)) return fail(res, 403, 'Only Wikimedia images are proxied');
  const h = crypto.createHash('sha1').update(url.href).digest('hex');
  const f = path.join(IMG_CACHE, h + '.img');
  if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=2592000' }); return fs.createReadStream(f).pipe(res); }
  const r = await rawRequest(url.href, { service: 'Wikimedia', timeout: 20000 });
  if (!r.ok) return fail(res, 502, 'Image unavailable');
  const buf = Buffer.from(await r.arrayBuffer());
  fs.mkdirSync(IMG_CACHE, { recursive: true }); fs.writeFileSync(f, buf);
  res.writeHead(200, { 'Content-Type': r.headers.get('content-type') || 'image/jpeg', 'Cache-Control': 'public, max-age=2592000' });
  res.end(buf);
}

// ---------------------------------------------------------------- API routes
const routes = [];
const route = (method, pattern, handler) => {
  const keys = []; const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, handler });
};

route('GET', '/api/health', async (req, res) => ok(res, {
  ok: true, version: VERSION, node: process.versions.node, ai: llm.describe(), maps: { google: !!settings.get().keys.googleMaps },
  prices: { serpapi: serpapi.hasKey() }, today: U.osloDate()
}));

route('GET', '/api/settings', async (req, res) => ok(res, settings.publicView()));
route('POST', '/api/settings', async (req, res) => {
  const b = await readBody(req);
  const patch = {};
  if (b.ai) patch.ai = { provider: ['none', 'anthropic', 'openai', 'compatible'].includes(b.ai.provider) ? b.ai.provider : 'none', model: String(b.ai.model || '').slice(0, 80), baseUrl: String(b.ai.baseUrl || '').slice(0, 200) };
  if (b.keys) { patch.keys = {}; for (const k of ['anthropic', 'openai', 'compatible', 'googleMaps', 'serpapi']) if (typeof b.keys[k] === 'string') patch.keys[k] = b.keys[k].trim(); }
  if (b.prefs) patch.prefs = { homeCity: D.byId[b.prefs.homeCity] ? b.prefs.homeCity : undefined, currency: /^[A-Z]{3}$/.test(b.prefs.currency || '') ? b.prefs.currency : undefined, contactEmail: typeof b.prefs.contactEmail === 'string' ? b.prefs.contactEmail.slice(0, 120) : undefined, mapStyle: ['auto', 'osm', 'google'].includes(b.prefs.mapStyle) ? b.prefs.mapStyle : undefined };
  settings.save(JSON.parse(JSON.stringify(patch)));
  ok(res, settings.publicView());
});
route('POST', '/api/settings/test', async (req, res) => {
  const { service } = await readBody(req);
  try {
    const r = service === 'ai' ? await llm.test() : service === 'google' ? await google.test() : service === 'serpapi' ? await serpapi.test() : null;
    if (!r) return fail(res, 400, 'Unknown service');
    ok(res, r);
  } catch (e) { ok(res, { ok: false, detail: e.message }); }
});
route('GET', '/api/status', async (req, res) => ok(res, { checks: await statusChecks(), ai: llm.describe(), google: google.hasKey(), serpapi: serpapi.hasKey() }));

route('GET', '/api/destinations', async (req, res, q) => {
  const list = D.publicList().map(d => ({ ...d, credit: CREDITS[d.id] || null }));
  if (q.get('weather') === '1') {
    await U.pool(list, 4, async d => { try { d.now = await met.current(d.lat, d.lon); } catch { d.now = null; } });
  }
  if (q.get('daylight') === '1') {
    const today = U.osloDate();
    await U.pool(list, 4, async d => { try { const s = await met.sun(d.lat, d.lon, today); d.daylight = { min: s.daylightMin, polar: s.polar, sunrise: s.sunrise, sunset: s.sunset }; } catch { d.daylight = null; } });
  }
  ok(res, { destinations: list, groups: D.AREAS.map(a => ({ id: a.id, label: a.label })) });
});
route('GET', '/api/destinations/:id', async (req, res, q, p) => {
  const d = D.byId[p.id]; if (!d) return fail(res, 404, 'Unknown destination');
  const base = D.publicList().find(x => x.id === d.id);
  let summary = null; try { summary = await wiki.summary(d.wiki || d.name); } catch {}
  ok(res, { ...base, climate: d.climate, hike: d.hike || null, credit: CREDITS[d.id] || null, wiki: summary, nearestAirports: entur.nearestAirports(d.lat, d.lon, 3) });
});

route('GET', '/api/daylight', async (req, res, q) => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q.get('date') || '') ? q.get('date') : U.osloDate();
  const ids = (q.get('ids') || D.LIGHT_STRIP.join(',')).split(',').filter(id => D.byId[id]);
  const rows = await U.pool(ids, 4, async id => { const d = D.byId[id]; const s = await met.sun(d.lat, d.lon, date); return { id, name: id === 'svalbard' ? 'Longyearbyen' : id === 'nordkapp' ? 'Honningsvåg' : d.name, lat: d.lat, ...s }; });
  ok(res, { date, now: U.osloMinutes(new Date()), today: U.osloDate(), rows });
});
route('GET', '/api/weather', async (req, res, q) => {
  const lat = num(q.get('lat')), lon = num(q.get('lon'));
  if (lat == null || lon == null) return fail(res, 400, 'lat and lon are required');
  const f = await met.forecast(lat, lon);
  ok(res, { updated: f.updated, now: f.now, hourly: f.hourly.slice(0, 48).map(h => ({ ...h, symbol: met.describeSymbol(h.symbol) })), daily: f.daily, source: f.source });
});
route('GET', '/api/outlook', async (req, res, q) => ok(res, { days: await openmeteo.outlook(num(q.get('lat')), num(q.get('lon'))) }));
route('GET', '/api/sun', async (req, res, q) => {
  const lat = num(q.get('lat')), lon = num(q.get('lon')); const date = q.get('date') || U.osloDate(); const days = U.clamp(num(q.get('days'), 1), 1, 31);
  ok(res, { days: await met.sunRange(lat, lon, date, days) });
});
route('GET', '/api/alerts', async (req, res, q) => {
  const lat = num(q.get('lat')), lon = num(q.get('lon'));
  if (lat != null && lon != null) return ok(res, { alerts: await met.alertsFor(lat, lon), source: 'MET Norway MetAlerts' });
  ok(res, { alerts: await met.alerts(), source: 'MET Norway MetAlerts' });
});
route('GET', '/api/aurora', async (req, res, q) => {
  const lat = num(q.get('lat'), 69.65), lon = num(q.get('lon'), 18.96);
  const [kp, ov] = await Promise.all([noaa.kp().catch(() => null), noaa.ovationAt(lat, lon).catch(() => null)]);
  ok(res, { kp: kp?.series || [], now: ov, kpNeeded: noaa.kpNeeded(lat) });
});
route('GET', '/api/aurora/places', async (req, res) => {
  const ids = ['tromso', 'alta', 'lofoten', 'senja', 'svalbard', 'kirkenes', 'nordkapp', 'bodo', 'trondheim', 'oslo'];
  const kp = await noaa.kp().catch(() => null);
  const today = U.osloDate();
  const from = U.osloInstant(today, 18 * 60).getTime(), to = U.osloInstant(today, 26 * 60).getTime();
  const vals = (kp?.series || []).filter(k => { const t = Date.parse(k.time); return t >= from - 3 * 3600e3 && t <= to; }).map(k => k.kp);
  const kpTonight = vals.length ? Math.max(...vals) : null;
  const rows = await U.pool(ids, 3, async id => {
    const d = D.byId[id];
    const [ov, f, sun] = await Promise.all([noaa.ovationAt(d.lat, d.lon).catch(() => null), met.forecast(d.lat, d.lon).catch(() => null), met.sun(d.lat, d.lon, today).catch(() => null)]);
    const day = f?.daily.find(x => x.date === today);
    const dark = !!sun && sun.polar !== 'midnight-sun' && sun.segments.some(s => s.phase === 'night' && s.to > 17 * 60);
    return { id, name: d.name, lat: d.lat, lon: d.lon, nowProbability: ov?.probability ?? null, cloudTonight: day?.cloudNight ?? null, darkFrom: sun?.darkFrom ?? null, ...noaa.nightOutlook({ lat: d.lat, kpMax: kpTonight, cloud: day?.cloudNight ?? null, dark }) };
  });
  ok(res, { kpTonight, rows, series: kp?.series || [] });
});
route('GET', '/api/places', async (req, res, q) => {
  const lat = num(q.get('lat')), lon = num(q.get('lon')), cat = q.get('cat') || 'sight';
  if (lat == null || lon == null) return fail(res, 400, 'lat and lon are required');
  if (q.get('source') === 'google' && google.hasKey()) return ok(res, { places: await google.textSearch(q.get('q') || cat, lat, lon, { radius: num(q.get('radius'), 5000), cat }) });
  ok(res, { places: await osm.places(lat, lon, cat, { radius: num(q.get('radius')), limit: num(q.get('limit'), 40) }) });
});
route('GET', '/api/geocode', async (req, res, q) => {
  const text = (q.get('q') || '').trim(); if (text.length < 2) return ok(res, { results: [] });
  try { ok(res, { results: await entur.geocode(text, { size: 8 }) }); }
  catch { ok(res, { results: await osm.nominatimSearch(text, 5) }); }
});
route('GET', '/api/route', async (req, res, q) => {
  const from = latlon(q.get('from')), to = latlon(q.get('to'));
  if (!from || !to) return fail(res, 400, 'from and to are required as lat,lon');
  const r = await osrm.route([from, to], ['car', 'foot', 'bike'].includes(q.get('profile')) ? q.get('profile') : 'car');
  ok(res, { ...r, googleMaps: B.directions(from, to, q.get('profile') === 'foot' ? 'walking' : q.get('profile') === 'bike' ? 'bicycling' : 'driving') });
});
route('POST', '/api/transit', async (req, res) => {
  const b = await readBody(req);
  const from = b.from?.place ? { place: b.from.place, name: b.from.name } : b.from, to = b.to?.place ? { place: b.to.place, name: b.to.name } : b.to;
  if (!from || !to) return fail(res, 400, 'from and to are required');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : U.osloDate();
  const time = /^\d{2}:\d{2}$/.test(b.time || '') ? b.time : '08:00';
  const off = U.offsetString(U.osloOffsetMinutes(U.osloInstant(date, 720)));
  const patterns = await entur.trip({ from, to, dateTime: `${date}T${time}:00${off}`, arriveBy: !!b.arriveBy, num: 6, modes: ['all', 'no-air', 'air', 'rail', 'water'].includes(b.modes) ? b.modes : 'all' });
  ok(res, { patterns, links: B.transitLinks({ operators: [...new Set(patterns.flatMap(p => p.legs.map(l => l.operator)).filter(Boolean))], modes: [...new Set(patterns.flatMap(p => p.modes))] }) });
});
route('GET', '/api/flights/airports', async (req, res) => ok(res, { airports: entur.AIRPORTS }));
route('GET', '/api/flights/board', async (req, res, q) => ok(res, await avinor.board(q.get('airport') || 'OSL', q.get('direction') === 'A' ? 'A' : 'D', { hoursBack: 1, hoursAhead: U.clamp(num(q.get('hours'), 12), 1, 24) })));
route('GET', '/api/flights/search', async (req, res, q) => {
  const from = (q.get('from') || '').toUpperCase(), to = (q.get('to') || '').toUpperCase();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q.get('date') || '') ? q.get('date') : U.addDays(U.osloDate(), 7);
  const adults = U.clamp(num(q.get('adults'), 1), 1, 9);
  if (!entur.airport(from) || !entur.airport(to)) return fail(res, 400, 'Choose two Norwegian airports');
  const [flights, prices] = await Promise.all([
    entur.flights(from, to, date),
    serpapi.hasKey() ? serpapi.flights({ from, to, date, adults }).catch(e => ({ error: e.message })) : Promise.resolve(null)
  ]);
  if (Array.isArray(prices)) for (const f of flights) {
    const key = f.legs.map(l => l.flight).join('+');
    const m = prices.find(p => p.legs.map(l => l.flight).join('+') === key);
    if (m) f.price = { amount: m.price, currency: 'NOK', source: m.source };
  }
  ok(res, { from: entur.airport(from), to: entur.airport(to), date, flights, pricesNote: prices?.error || (prices ? null : 'Add a SerpApi key in Settings to see live prices.'),
    links: B.flightLinks({ from, to, date, adults, operators: [...new Set(flights.flatMap(f => f.operators))] }) });
});
route('GET', '/api/hotels', async (req, res, q) => {
  const dest = D.byId[q.get('dest')] || null;
  const pt = dest || latlon(q.get('at'));
  if (!pt) return fail(res, 400, 'dest or at is required');
  const name = dest?.name || q.get('name') || 'Norway';
  const checkIn = /^\d{4}-\d{2}-\d{2}$/.test(q.get('checkIn') || '') ? q.get('checkIn') : U.addDays(U.osloDate(), 7);
  const nights = U.clamp(num(q.get('nights'), 2), 1, 21);
  const checkOut = U.addDays(checkIn, nights);
  const adults = U.clamp(num(q.get('adults'), 2), 1, 12);
  const tier = ['budget', 'comfort', 'upscale'].includes(q.get('tier')) ? q.get('tier') : 'comfort';
  const cats = q.get('type') === 'cabin' ? ['cabin', 'hotel'] : ['hotel'];
  let places = [];
  for (const c of cats) places.push(...await osm.places(pt.lat, pt.lon, c, { radius: c === 'cabin' ? 25000 : 8000, limit: 60 }).catch(() => []));
  let live = null;
  if (serpapi.hasKey()) live = await serpapi.hotels({ q: `hotels in ${name}, Norway`, checkIn, checkOut, adults }).catch(e => ({ error: e.message }));
  if (Array.isArray(live)) for (const p of places) {
    const m = live.find(x => U.fold(x.name).includes(U.fold(p.name).slice(0, 12)) || U.fold(p.name).includes(U.fold(x.name).slice(0, 12)));
    if (m) p.live = { perNight: m.perNight, total: m.total, rating: m.rating, reviews: m.reviews, link: m.link, source: m.source };
  }
  const rooms = Math.ceil(adults / 2);
  ok(res, { name, center: { lat: pt.lat, lon: pt.lon }, checkIn, checkOut, nights, adults, places,
    estimate: dest ? hotelNightRange(dest, tier, checkIn) : null,
    liveOnly: Array.isArray(live) ? live.filter(x => !places.some(p => p.live && p.live.link === x.link)).slice(0, 12) : [],
    pricesNote: live?.error || (live ? null : 'Add a SerpApi key in Settings to see live prices.'),
    links: B.hotelLinks({ place: name, checkIn, checkOut, adults, rooms }) });
});
route('GET', '/api/fx', async (req, res) => ok(res, await norgesbank.rates()));
route('GET', '/api/img', async (req, res, q) => imageProxy(req, res, q.get('u')));

route('POST', '/api/plan', async (req, res) => {
  const b = await readBody(req);
  const text = String(b.text || '').trim().slice(0, 4000);
  if (text.length < 8) return fail(res, 400, 'Describe the trip in a sentence or two.');
  const form = {
    startDate: /^\d{4}-\d{2}-\d{2}$/.test(b.form?.startDate || '') ? b.form.startDate : undefined,
    days: num(b.form?.days) || undefined, travelers: num(b.form?.travelers) || undefined,
    budget: num(b.form?.budget) || undefined, currency: /^[A-Z]{3}$/.test(b.form?.currency || '') ? b.form.currency : undefined,
    origin: D.byId[b.form?.origin] ? b.form.origin : undefined
  };
  const jobId = startJob(emit => engine.plan({ text, form }, emit).then(t => ({ tripId: t.id })));
  ok(res, { jobId });
});
route('GET', '/api/jobs/:id/events', async (req, res, q, p) => streamJob(req, res, p.id));
route('GET', '/api/trips', async (req, res) => ok(res, { trips: store.list() }));
route('GET', '/api/trips/:id', async (req, res, q, p) => { const t = store.load(p.id); return t ? ok(res, t) : fail(res, 404, 'Trip not found'); });
route('DELETE', '/api/trips/:id', async (req, res, q, p) => ok(res, { deleted: store.remove(p.id) }));
route('POST', '/api/trips/:id/refine', async (req, res, q, p) => {
  const b = await readBody(req);
  const message = String(b.message || '').trim().slice(0, 1500);
  if (!message) return fail(res, 400, 'Write what you want to change.');
  if (!store.load(p.id)) return fail(res, 404, 'Trip not found');
  const ops = Array.isArray(b.ops) ? b.ops : null;
  // suggestion buttons send ready-made operations
  const jobId = startJob(emit => engine.refineTrip(p.id, message, emit, ops).then(r => ({ tripId: r.trip.id, changes: r.changes, reply: r.reply })));
  ok(res, { jobId });
});
route('PATCH', '/api/trips/:id/bookings', async (req, res, q, p) => {
  const b = await readBody(req);
  const t = store.load(p.id); if (!t) return fail(res, 404, 'Trip not found');
  if (!t.bookings.some(x => x.id === b.id)) return fail(res, 400, 'Unknown booking');
  t.bookingState = t.bookingState || {};
  t.bookingState[b.id] = { status: ['todo', 'pending', 'booked'].includes(b.status) ? b.status : 'todo', ref: String(b.ref || '').slice(0, 80), at: new Date().toISOString() };
  store.save(t);
  ok(res, { bookingState: t.bookingState });
});
route('GET', '/api/trips/:id/ics', async (req, res, q, p) => {
  const t = store.load(p.id); if (!t) return fail(res, 404, 'Trip not found');
  send(res, 200, engine.ics(t), { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${t.title.replace(/[^\w\- ]+/g, '').trim() || 'trip'}.ics"` });
});

// ---------------------------------------------------------------- static files
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || !path.extname(rel)) rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC)) return fail(res, 403, 'Forbidden');
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return fail(res, 404, 'Not found');
    const ext = path.extname(file).toLowerCase();
    const long = /\/(vendor|fonts|img)\//.test(rel);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': long ? 'public, max-age=604800' : 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
}

// ---------------------------------------------------------------- server
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const r = routes.find(x => x.method === req.method && x.re.test(url.pathname));
    if (!r) return fail(res, 404, 'Unknown API route');
    const m = r.re.exec(url.pathname);
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    try { await r.handler(req, res, url.searchParams, params); }
    catch (e) {
      console.error(`[${req.method} ${url.pathname}]`, e.message);
      if (!res.headersSent) fail(res, e.status && e.status < 500 ? 502 : 502, e.message || 'Something went wrong', { service: e.service || null });
    }
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'Method not allowed');
  serveStatic(req, res, url.pathname);
});

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try { spawn(cmd[0], cmd[1], { detached: true, stdio: 'ignore', windowsVerbatimArguments: process.platform === 'win32' }).unref(); } catch {}
}

function listen(port, attempts = 0) {
  server.once('error', err => {
    if (err.code === 'EADDRINUSE' && attempts < 10) { listen(port + 1, attempts + 1); }
    else { console.error('Could not start the server:', err.message); process.exit(1); }
  });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://localhost:${port}`;
    const ai = llm.describe();
    console.log('');
    console.log('  TripWeaver Norway is running');
    console.log(`  Open ${url} in your browser`);
    console.log(`  Planner: ${ai.label}`);
    console.log(`  Maps: ${settings.get().keys.googleMaps ? 'Google Maps (falls back to OpenStreetMap)' : 'OpenStreetMap'}`);
    console.log('  Close this window or press Ctrl+C to stop.');
    console.log('');
    if (process.argv.includes('--open')) openBrowser(url);
  });
}

listen(num(process.env.PORT, 8686));
module.exports = { server };
