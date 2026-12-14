'use strict';
// TripWeaver Norway: the API and page router, shared by the Windows app (server/server.js) and the
// hosted version on Vercel (api/index.js). Long tasks (planning, chat edits, AI research) answer with
// a stream of progress lines in the same response, so they work on serverless hosting too.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { HOSTED, DATA, PUBLIC } = require('./lib/paths');
const context = require('./lib/context');
const kv = require('./lib/kv');
const settings = require('./lib/settings');
const U = require('./lib/util');
const V = require('./lib/validate');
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
const origin = require('./planner/origin');
const { hotelNightRange } = require('./planner/costs');
const aiCfg = require('./ai/config');
const aiUsage = require('./ai/usage');
const aiSearch = require('./ai/search');
const features = require('./ai/features');
const builtin = require('./ai/builtin');

const VERSION = '1.4.0';
const IMG_CACHE = path.join(DATA, 'cache', 'img');
const CREDITS = (() => { try { return JSON.parse(fs.readFileSync(path.join(PUBLIC, 'img', 'destinations', 'credits.json'), 'utf8')); } catch { return {}; } })();
// Hosted only: when set (in Vercel's environment variables), every visitor needs this code.
const PASSWORD = HOSTED ? (process.env.TRIPWEAVER_PASSWORD || '') : '';

// ---------------------------------------------------------------- helpers
function send(res, status, body, headers = {}) {
  const isBuf = Buffer.isBuffer(body);
  const data = isBuf || typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': isBuf ? 'application/octet-stream' : (typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8'), 'Cache-Control': 'no-store', ...headers });
  res.end(data);
}
const ok = (res, body) => send(res, 200, body);
// Public data that is the same for every visitor (weather, daylight, timetables): the CDN may keep it.
const okShared = (res, body, seconds) => send(res, 200, body, { 'Cache-Control': HOSTED ? `public, max-age=60, s-maxage=${seconds}, stale-while-revalidate=${seconds * 4}` : 'no-store' });
const fail = (res, status, message, extra = {}) => send(res, status, { error: message, ...extra });

function readBody(req, limit = 4.4e6) {
  const bad = () => Promise.reject(Object.assign(new Error('Invalid JSON'), { status: 400 }));
  // On Vercel the platform has already read the body (req.body parses it on first use).
  let pre; try { pre = req.body; } catch { return bad(); }
  if (pre && typeof pre === 'object' && !Buffer.isBuffer(pre)) return Promise.resolve(pre);
  if (typeof pre === 'string' || Buffer.isBuffer(pre)) { try { const t = String(pre); return Promise.resolve(t.trim() ? JSON.parse(t) : {}); } catch { return bad(); } }
  if (req.readableEnded || req.headers['content-length'] === '0') return Promise.resolve({});
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(Object.assign(new Error('Body too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); } });
    req.on('error', reject);
  });
}
const num = (v, d = null) => { if (v == null || v === '') return d; const n = Number(v); return Number.isFinite(n) ? n : d; };
const latlon = s => { const [a, b] = String(s || '').split(',').map(Number); return Number.isFinite(a) && Number.isFinite(b) ? { lat: a, lon: b } : null; };
const inNorwayish = p => p && p.lat > 57 && p.lat < 81.5 && p.lon > 3 && p.lon < 34;

// ---------------------------------------------------------------- long tasks: progress as a stream
// One JSON object per line: {type:'step'|'warn'|'spec'|'ops'|'done'|'usage'|'ping', data}, then
// {type:'result', data} or {type:'failed', data:{message}}.
function stream(res, run) {
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
  const ctx = context.get();
  const write = (type, data) => { if (!res.writableEnded && !res.destroyed) res.write(JSON.stringify({ type, data }) + '\n'); };
  const flushUsage = () => { for (const u of ctx?.usage?.splice(0) || []) write('usage', u); };
  write('start', { at: Date.now() });
  const ping = setInterval(() => write('ping', 0), 10000); // keeps proxies from closing a quiet connection
  return (async () => {
    try {
      const result = await run((type, data) => write(type, data));
      if (ctx?.pending?.length) await Promise.all(ctx.pending.splice(0));
      flushUsage();
      write('result', result);
    } catch (err) {
      console.error('[task]', err);
      flushUsage();
      write('failed', { message: err.message || String(err) });
    } finally { clearInterval(ping); res.end(); }
  })();
}

// What the browser gets back after the planner touched a trip: the trip itself and its card.
function tripResult(id, extra = {}) {
  const t = store.load(id);
  return { tripId: id, ...(t ? { trip: t, summary: store.summary(t) } : {}), ...extra };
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
  const head = type => ({ 'Content-Type': type, 'Cache-Control': 'public, max-age=2592000, s-maxage=2592000, immutable' });
  if (fs.existsSync(f)) { res.writeHead(200, head('image/jpeg')); return fs.createReadStream(f).pipe(res); }
  const r = await rawRequest(url.href, { service: 'Wikimedia', timeout: 20000 });
  if (!r.ok) return fail(res, 502, 'Image unavailable');
  const buf = Buffer.from(await r.arrayBuffer());
  try { fs.mkdirSync(IMG_CACHE, { recursive: true }); fs.writeFileSync(f, buf); } catch { /* cache is best effort */ }
  res.writeHead(200, head(r.headers.get('content-type') || 'image/jpeg'));
  res.end(buf);
}

// ---------------------------------------------------------------- insider guides: kept per place and month
const AI_DIR = path.join(DATA, 'ai');
const guideKey = (id, month) => `destination-${id.replace(/[^a-z0-9-]/g, '')}-${month}`;
async function readGuide(id, month) {
  if (HOSTED && kv.enabled) { const g = await kv.getJSON(`guide:${guideKey(id, month)}`).catch(() => null); if (g) return g; }
  try { return JSON.parse(fs.readFileSync(path.join(AI_DIR, guideKey(id, month) + '.json'), 'utf8')); } catch { return null; }
}
async function writeGuide(id, month, doc) {
  try { fs.mkdirSync(AI_DIR, { recursive: true }); fs.writeFileSync(path.join(AI_DIR, guideKey(id, month) + '.json'), JSON.stringify(doc)); } catch {}
  if (HOSTED && kv.enabled) await kv.setJSON(`guide:${guideKey(id, month)}`, doc, 60 * 60 * 24 * 60).catch(() => {});
}

// ---------------------------------------------------------------- API routes
const routes = [];
const route = (method, pattern, handler, opts = {}) => {
  const keys = []; const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, handler, open: !!opts.open });
};
const needAI = res => { if (llm.available()) return true; fail(res, 400, HOSTED ? 'Add an AI key in Settings (or ask the owner to add one on the server) to use this.' : 'Add an AI model in Settings to use this.'); return false; };

route('GET', '/api/health', async (req, res) => {
  const base = { ok: true, version: VERSION, mode: HOSTED ? 'hosted' : 'local', storage: HOSTED ? (kv.enabled ? 'kv' : 'browser') : 'disk', locked: !!PASSWORD, unlocked: !PASSWORD || context.get()?.unlocked === true };
  if (!base.unlocked) return ok(res, base); // a private site says nothing more without the code
  ok(res, { ...base, node: process.versions.node, ai: llm.describe(), maps: { google: !!settings.get().keys.googleMaps }, prices: { serpapi: serpapi.hasKey() }, today: U.osloDate() });
}, { open: true });

route('GET', '/api/settings', async (req, res) => ok(res, settings.publicView()));
route('POST', '/api/settings', async (req, res) => {
  if (HOSTED) return fail(res, 400, 'On the hosted app, your settings are kept in your browser.');
  const b = await readBody(req);
  const patch = {};
  if (b.ai) {
    patch.ai = {};
    if (b.ai.provider !== undefined) patch.ai.provider = ['none', 'anthropic', 'openai', 'xai', 'compatible'].includes(b.ai.provider) ? b.ai.provider : 'none';
    if (b.ai.model !== undefined) patch.ai.model = String(b.ai.model || '').slice(0, 80);
    if (b.ai.baseUrl !== undefined) patch.ai.baseUrl = String(b.ai.baseUrl || '').slice(0, 200);
    if (b.ai.webSearch !== undefined) patch.ai.webSearch = b.ai.webSearch === 'off' ? 'off' : 'on';
    if (b.ai.depth !== undefined) patch.ai.depth = ['light', 'standard', 'deep'].includes(b.ai.depth) ? b.ai.depth : 'standard';
    if (b.ai.searchBackend !== undefined) patch.ai.searchBackend = ['auto', 'tavily', 'brave', 'serpapi'].includes(b.ai.searchBackend) ? b.ai.searchBackend : 'auto';
  }
  if (b.keys) { patch.keys = {}; for (const k of ['anthropic', 'openai', 'xai', 'compatible', 'googleMaps', 'serpapi', 'tavily', 'brave']) if (typeof b.keys[k] === 'string') patch.keys[k] = b.keys[k].trim(); }
  if (b.prefs) patch.prefs = { homeCity: D.byId[b.prefs.homeCity] ? b.prefs.homeCity : undefined, currency: /^[A-Z]{3}$/.test(b.prefs.currency || '') ? b.prefs.currency : undefined, contactEmail: typeof b.prefs.contactEmail === 'string' ? b.prefs.contactEmail.slice(0, 120) : undefined, mapStyle: ['auto', 'osm', 'google'].includes(b.prefs.mapStyle) ? b.prefs.mapStyle : undefined };
  settings.save(JSON.parse(JSON.stringify(patch)));
  ok(res, settings.publicView());
});
route('POST', '/api/settings/test', async (req, res) => {
  const { service } = await readBody(req);
  try {
    const r = service === 'ai' ? await llm.test() : service === 'google' ? await google.test() : service === 'serpapi' ? await serpapi.test()
      : service === 'search' ? await (async () => { const x = await aiSearch.search('Fløibanen opening hours', { max: 3 }); return { ok: x.results.length > 0, detail: `${x.source} found ${x.results.length} results, for example ${x.results[0]?.title || '—'}` }; })() : null;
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
  okShared(res, { destinations: list, groups: D.AREAS.map(a => ({ id: a.id, label: a.label })) }, q.get('weather') === '1' ? 900 : 3600);
});
route('GET', '/api/destinations/:id', async (req, res, q, p) => {
  const d = D.byId[p.id]; if (!d) return fail(res, 404, 'Unknown destination');
  const base = D.publicList().find(x => x.id === d.id);
  let summary = null; try { summary = await wiki.summary(d.wiki || d.name); } catch {}
  okShared(res, { ...base, climate: d.climate, hike: d.hike || null, credit: CREDITS[d.id] || null, wiki: summary, nearestAirports: entur.nearestAirports(d.lat, d.lon, 3) }, 86400);
});

route('GET', '/api/daylight', async (req, res, q) => {
  const dv = V.dateValue(q.get('date'), { fallback: U.osloDate(), past: true });
  if (dv.error) return fail(res, 400, dv.error);
  const date = dv.value;
  const ids = (q.get('ids') || D.LIGHT_STRIP.join(',')).split(',').filter(id => D.byId[id]);
  const rows = await U.pool(ids, 4, async id => { const d = D.byId[id]; const s = await met.sun(d.lat, d.lon, date); return { id, name: id === 'svalbard' ? 'Longyearbyen' : id === 'nordkapp' ? 'Honningsvåg' : d.name, lat: d.lat, ...s }; });
  ok(res, { date, now: U.osloMinutes(new Date()), today: U.osloDate(), rows });
});
route('GET', '/api/weather', async (req, res, q) => {
  const lat = num(q.get('lat')), lon = num(q.get('lon'));
  if (lat == null || lon == null) return fail(res, 400, 'lat and lon are required');
  const f = await met.forecast(lat, lon);
  okShared(res, { updated: f.updated, now: f.now, hourly: f.hourly.slice(0, 48).map(h => ({ ...h, symbol: met.describeSymbol(h.symbol) })), daily: f.daily, source: f.source }, 900);
});
route('GET', '/api/outlook', async (req, res, q) => okShared(res, { days: await openmeteo.outlook(num(q.get('lat')), num(q.get('lon'))) }, 3600));
route('GET', '/api/sun', async (req, res, q) => {
  const lat = num(q.get('lat')), lon = num(q.get('lon'));
  const dv = V.dateValue(q.get('date'), { fallback: U.osloDate(), past: true });
  if (dv.error) return fail(res, 400, dv.error);
  const date = dv.value; const days = U.clamp(num(q.get('days'), 1), 1, 31);
  okShared(res, { days: await met.sunRange(lat, lon, date, days) }, 86400);
});
route('GET', '/api/alerts', async (req, res, q) => {
  const lat = num(q.get('lat')), lon = num(q.get('lon'));
  if (lat != null && lon != null) return okShared(res, { alerts: await met.alertsFor(lat, lon), source: 'MET Norway MetAlerts' }, 600);
  okShared(res, { alerts: await met.alerts(), source: 'MET Norway MetAlerts' }, 600);
});
route('GET', '/api/aurora', async (req, res, q) => {
  const lat = num(q.get('lat'), 69.65), lon = num(q.get('lon'), 18.96);
  const [kp, ov] = await Promise.all([noaa.kp().catch(() => null), noaa.ovationAt(lat, lon).catch(() => null)]);
  okShared(res, { kp: kp?.series || [], now: ov, kpNeeded: noaa.kpNeeded(lat) }, 600);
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
  okShared(res, { kpTonight, rows, series: kp?.series || [] }, 900);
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
// ---- location: where trips start (the device's position, a place the user set, or the home city) ----
// Hosted, the browser keeps the location and sends it with each request; the server only names it.
route('GET', '/api/location', async (req, res) => ok(res, { location: origin.describe(origin.current()), saved: !!origin.saved(), home: origin.home() }));
route('POST', '/api/location', async (req, res) => {
  const b = await readBody(req);
  let l;
  try { l = await origin.complete(b); } catch (e) { return fail(res, 400, e.message); }
  if (b.preview || HOSTED) return ok(res, { location: origin.describe(l), keep: HOSTED ? origin.clean(l) : undefined });
  origin.save(l);
  ok(res, { location: origin.describe(l), saved: true });
});
route('DELETE', '/api/location', async (req, res) => { if (!HOSTED) origin.clear(); ok(res, { location: origin.describe(HOSTED ? origin.home() : origin.current()), saved: false }); });
route('GET', '/api/location/search', async (req, res, q) => {
  const text = (q.get('q') || '').trim().slice(0, 120);
  if (text.length < 2) return ok(res, { results: [] });
  ok(res, { results: await origin.search(text, { world: q.get('world') === '1' }) });
});
route('GET', '/api/location/approx', async (req, res) => {
  let a;
  if (HOSTED) {
    // Vercel tells the function roughly where the visitor's connection is; asking a service from the
    // server would only find the server.
    const h = req.headers, lat = Number(h['x-vercel-ip-latitude']), lon = Number(h['x-vercel-ip-longitude']);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return fail(res, 502, 'Could not estimate where you are. Search for your town instead.');
    const city = h['x-vercel-ip-city'] ? decodeURIComponent(h['x-vercel-ip-city']) : null;
    a = { lat, lon, city, region: h['x-vercel-ip-country-region'] || null, countryName: h['x-vercel-ip-country'] || null, country: h['x-vercel-ip-country'] || null, accuracy: city ? 25000 : 300000, via: 'your connection' };
  } else {
    try { a = await origin.approximate(); } catch (e) { return fail(res, 502, `Could not estimate where you are: ${e.message}`); }
  }
  const l = await origin.complete({ lat: a.lat, lon: a.lon, source: 'approx', accuracy: a.accuracy, country: a.country });
  if (!a.city) { l.name = a.region || a.countryName || l.name; l.label = [a.region, a.countryName].filter(Boolean).join(', ') || l.label; }
  ok(res, { location: origin.describe(l), via: a.via, cityKnown: !!a.city });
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
  const dv = V.dateValue(b.date, { fallback: U.osloDate() });
  if (dv.error) return fail(res, 400, dv.error);
  const date = dv.value;
  if (b.time != null && b.time !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(b.time)) return fail(res, 400, 'The time must be written as HH:MM, for example 08:30.');
  const time = b.time || '08:00';
  const off = U.offsetString(U.osloOffsetMinutes(U.osloInstant(date, 720)));
  const patterns = await entur.trip({ from, to, dateTime: `${date}T${time}:00${off}`, arriveBy: !!b.arriveBy, num: 6, modes: ['all', 'no-air', 'air', 'rail', 'water'].includes(b.modes) ? b.modes : 'all' });
  ok(res, { patterns, links: B.transitLinks({ operators: [...new Set(patterns.flatMap(p => p.legs.map(l => l.operator)).filter(Boolean))], modes: [...new Set(patterns.flatMap(p => p.modes))] }) });
});
route('GET', '/api/flights/airports', async (req, res) => okShared(res, { airports: entur.AIRPORTS }, 86400));
route('GET', '/api/flights/board', async (req, res, q) => okShared(res, await avinor.board(q.get('airport') || 'OSL', q.get('direction') === 'A' ? 'A' : 'D', { hoursBack: 1, hoursAhead: U.clamp(num(q.get('hours'), 12), 1, 24) }), 120));
route('GET', '/api/flights/search', async (req, res, q) => {
  const from = (q.get('from') || '').toUpperCase(), to = (q.get('to') || '').toUpperCase();
  const dv = V.dateValue(q.get('date'), { label: 'The flight date', fallback: U.addDays(U.osloDate(), 7) });
  if (dv.error) return fail(res, 400, dv.error);
  const date = dv.value;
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
  const dv = V.dateValue(q.get('checkIn'), { label: 'The check-in date', fallback: U.addDays(U.osloDate(), 7) });
  if (dv.error) return fail(res, 400, dv.error);
  const checkIn = dv.value;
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
route('GET', '/api/fx', async (req, res) => okShared(res, await norgesbank.rates(), 3600));
route('GET', '/api/img', async (req, res, q) => imageProxy(req, res, q.get('u')), { open: true });

// ---- planning and trips
route('POST', '/api/plan', async (req, res) => {
  const b = await readBody(req);
  const text = String(b.text || '').trim().slice(0, 4000);
  if (text.length < 8) return fail(res, 400, 'Describe the trip in a sentence or two.');
  // every form field is optional, but a filled-in field that cannot be right is refused, never quietly changed
  const checked = V.planForm(b.form || {});
  if (checked.errors.length) return fail(res, 400, checked.errors.map(e => e.message).join(' '), { fields: checked.errors });
  const form = {
    ...checked.form,
    origin: D.byId[b.form?.origin] ? b.form.origin : undefined,
    from: origin.clean(b.form?.from) || undefined
  };
  const research = !!b.research && llm.available();
  return stream(res, emit => engine.plan({ text, form, research }, emit).then(t => tripResult(t.id, { research })));
});
route('GET', '/api/trips', async (req, res) => ok(res, { trips: store.list(), storage: HOSTED ? (kv.enabled ? 'kv' : 'browser') : 'disk' }));
route('GET', '/api/trips/:id', async (req, res, q, p) => {
  if (!(await store.provide(p.id))) return fail(res, 404, HOSTED ? 'This trip is not saved on this server. Trips live in the browser they were planned in.' : 'Trip not found');
  const t = store.load(p.id);
  return ok(res, q.get('with') === 'summary' ? { trip: t, summary: store.summary(t) } : t);
});
// hosted with a database: keep the browser's copy so the link opens on other devices
route('PUT', '/api/trips/:id', async (req, res, q, p) => {
  if (!HOSTED) return fail(res, 400, 'Trips are saved by the planner on this PC.');
  if (!kv.enabled) return ok(res, { stored: false });
  const b = await readBody(req);
  const t = b.trip;
  if (!t || t.id !== p.id || !t.spec || !Array.isArray(t.days)) return fail(res, 400, 'Send the whole trip');
  await kv.setJSON(`trip:${t.id}`, t, 60 * 60 * 24 * 400);
  ok(res, { stored: true });
});
route('DELETE', '/api/trips/:id', async (req, res, q, p) => ok(res, { deleted: store.remove(p.id) }));
route('POST', '/api/trips/:id/refine', async (req, res, q, p) => {
  const b = await readBody(req);
  const message = String(b.message || '').trim().slice(0, 1500);
  if (!message) return fail(res, 400, 'Write what you want to change.');
  if (!(await store.provide(p.id, b.trip))) return fail(res, 404, 'Trip not found');
  const ops = Array.isArray(b.ops) ? b.ops : null; // suggestion buttons send ready-made operations
  return stream(res, emit => engine.refineTrip(p.id, message, emit, ops).then(r => tripResult(r.trip.id, { changes: r.changes, reply: r.reply, answered: !!r.answered })));
});
route('POST', '/api/trips/:id/improve', async (req, res, q, p) => {
  const b = await readBody(req);
  if (!(await store.provide(p.id, b.trip))) return fail(res, 404, 'Trip not found');
  if (!needAI(res)) return;
  return stream(res, emit => engine.improveTrip(p.id, emit).then(r => tripResult(r.trip.id, { changes: r.changes, reply: r.reply })));
});

// ---- AI features on a trip: guide, weather briefing, budget, packing list
const TRIP_AI = { guide: features.guide, weather: features.weather, budget: features.budget, packing: features.packing };
const BUILTIN = { guide: builtin.guideBuiltin, weather: builtin.weatherBuiltin, budget: builtin.budgetBuiltin, packing: builtin.packingBuiltin };
route('POST', '/api/trips/:id/ai/:feature', async (req, res, q, p) => {
  const run = TRIP_AI[p.feature]; if (!run) return fail(res, 404, 'Unknown feature');
  const b = await readBody(req);
  if (!(await store.provide(p.id, b.trip))) return fail(res, 404, 'Trip not found');
  if (!needAI(res)) return;
  const t = store.load(p.id);
  return stream(res, async emit => {
    emit('step', { id: 'start', label: { guide: 'Writing your guide', weather: 'Preparing the weather briefing', budget: 'Researching prices', packing: 'Making your packing list' }[p.feature], detail: llm.describe().label });
    const out = await run(t, emit);
    const fresh = store.load(p.id) || t; // the trip may have been edited meanwhile
    fresh.ai = { ...(fresh.ai || {}), [p.feature]: { ...out.data, meta: out.meta, tripVersion: fresh.version, stale: false } };
    store.save(fresh);
    emit('done', { tripId: fresh.id });
    return tripResult(fresh.id, { feature: p.feature });
  });
});
const builtinFeature = async (req, res, p, body) => {
  const make = BUILTIN[p.feature]; if (!make) return fail(res, 404, 'Unknown feature');
  if (!(await store.provide(p.id, body?.trip))) return fail(res, 404, 'Trip not found');
  ok(res, make(store.load(p.id)));
};
route('GET', '/api/trips/:id/builtin/:feature', async (req, res, q, p) => builtinFeature(req, res, p, null));
route('POST', '/api/trips/:id/builtin/:feature', async (req, res, q, p) => builtinFeature(req, res, p, await readBody(req)));
route('PATCH', '/api/trips/:id/packing', async (req, res, q, p) => {
  const b = await readBody(req);
  if (!(await store.provide(p.id, b.trip))) return fail(res, 404, 'Trip not found');
  const t = store.load(p.id);
  t.packing = t.packing || { checked: {}, extra: [] };
  if (b.checked && typeof b.checked === 'object') for (const [k, v] of Object.entries(b.checked).slice(0, 400)) { const key = String(k).slice(0, 120); if (v) t.packing.checked[key] = true; else delete t.packing.checked[key]; }
  if (typeof b.add === 'string' && b.add.trim()) t.packing.extra = [...(t.packing.extra || []), b.add.trim().slice(0, 90)].slice(0, 60);
  if (typeof b.remove === 'string') t.packing.extra = (t.packing.extra || []).filter(x => x !== b.remove);
  store.save(t);
  await Promise.all(context.get()?.pending?.splice(0) || []);
  ok(res, { packing: t.packing });
});
route('PATCH', '/api/trips/:id/bookings', async (req, res, q, p) => {
  const b = await readBody(req);
  if (!(await store.provide(p.id, b.trip))) return fail(res, 404, 'Trip not found');
  const t = store.load(p.id);
  if (!t.bookings.some(x => x.id === b.id)) return fail(res, 400, 'Unknown booking');
  t.bookingState = t.bookingState || {};
  t.bookingState[b.id] = { status: ['todo', 'pending', 'booked'].includes(b.status) ? b.status : 'todo', ref: String(b.ref || '').slice(0, 80), at: new Date().toISOString() };
  store.save(t);
  await Promise.all(context.get()?.pending?.splice(0) || []);
  ok(res, { bookingState: t.bookingState });
});
const icsFile = (res, t) => send(res, 200, engine.ics(t), { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${t.title.replace(/[^\w\- ]+/g, '').trim() || 'trip'}.ics"` });
route('GET', '/api/trips/:id/ics', async (req, res, q, p) => {
  if (!(await store.provide(p.id))) return fail(res, 404, 'Trip not found');
  icsFile(res, store.load(p.id));
});
route('POST', '/api/trips/:id/ics', async (req, res, q, p) => {
  const b = await readBody(req);
  if (!(await store.provide(p.id, b.trip))) return fail(res, 404, 'Trip not found');
  icsFile(res, store.load(p.id));
});

// ---- AI status, usage, and AI tasks outside a trip
route('GET', '/api/ai/status', async (req, res) => ok(res, { ...aiCfg.describe(), research: aiCfg.research(), capabilities: aiCfg.capabilities(), searchFallback: aiSearch.describe(), usage: HOSTED ? null : aiUsage.summary() }));
route('GET', '/api/ai/usage', async (req, res) => ok(res, HOSTED ? { hosted: true } : aiUsage.summary()));
route('POST', '/api/ai/usage/reset', async (req, res) => ok(res, HOSTED ? { hosted: true } : aiUsage.reset()));

route('GET', '/api/ai/destination/:id', async (req, res, q, p) => {
  const d = D.byId[p.id]; if (!d) return fail(res, 404, 'Unknown destination');
  const month = /^\d{4}-\d{2}$/.test(q.get('month') || '') ? q.get('month') : U.osloDate().slice(0, 7);
  ok(res, (await readGuide(d.id, month)) || { none: true, month });
});
route('POST', '/api/ai/destination/:id', async (req, res, q, p) => {
  const d = D.byId[p.id]; if (!d) return fail(res, 404, 'Unknown destination');
  if (!needAI(res)) return;
  const b = await readBody(req);
  const month = /^\d{4}-\d{2}$/.test(b.month || '') ? b.month : U.osloDate().slice(0, 7);
  return stream(res, async emit => {
    emit('step', { id: 'start', label: `Writing an insider guide to ${d.name}`, detail: llm.describe().label });
    const out = await features.destinationGuide(d, month, emit);
    const doc = { ...out.data, month, meta: out.meta };
    await writeGuide(d.id, month, doc);
    return { ok: true, guide: doc };
  });
});
route('POST', '/api/ai/weather', async (req, res) => {
  if (!needAI(res)) return;
  const b = await readBody(req);
  let place = null;
  if (D.byId[b.dest]) { const d = D.byId[b.dest]; place = { name: d.name, lat: d.lat, lon: d.lon }; }
  else if (Number.isFinite(Number(b.lat)) && Number.isFinite(Number(b.lon)) && inNorwayish({ lat: Number(b.lat), lon: Number(b.lon) })) place = { name: String(b.name || 'Selected place').slice(0, 60), lat: Number(b.lat), lon: Number(b.lon) };
  if (!place) return fail(res, 400, 'Choose a place in Norway');
  const dv = V.dateValue(b.from, { label: 'The first day', fallback: U.osloDate(), ahead: 30 });
  if (dv.error) return fail(res, 400, dv.error);
  const from = dv.value;
  const days = U.clamp(num(b.days, 3), 1, 10);
  return stream(res, async emit => {
    emit('step', { id: 'start', label: `Weather briefing for ${place.name}`, detail: llm.describe().label });
    const out = await features.placeWeather({ ...place, from, days, plans: String(b.plans || '').slice(0, 300) || null }, emit);
    return { ...out.data, meta: out.meta };
  });
});

// ---------------------------------------------------------------- pages and static files (Windows app)
// Hosted, Vercel's CDN serves the files and vercel.json picks the page; here the server does the same:
// phones get the phone app (m.html), everything else the desktop app (app.html), unless the visitor chose.
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
const MOBILE_UA = /Mobi|iPhone|iPod|Android.+Mobile|Windows Phone|IEMobile|BlackBerry|Opera Mini/;
function shellFor(req) {
  const ui = /(?:^|;\s*)tw-ui=(mobile|desktop)/.exec(req.headers.cookie || '')?.[1];
  if (ui) return ui === 'mobile' ? '/m.html' : '/app.html';
  return MOBILE_UA.test(req.headers['user-agent'] || '') ? '/m.html' : '/app.html';
}
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '/index.html') rel = shellFor(req);
  else if (rel === '/m' || rel === '/m/') rel = '/m.html';
  else if (!path.extname(rel)) rel = '/app.html';
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC)) return fail(res, 403, 'Forbidden');
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return fail(res, 404, 'Not found');
    const ext = path.extname(file).toLowerCase();
    const long = /\/(vendor|fonts|img)\//.test(rel);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': long ? 'public, max-age=604800' : 'no-cache', ...(ext === '.html' ? { Vary: 'User-Agent, Cookie' } : {}) });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

// ---------------------------------------------------------------- the request handler
function readClient(req) {
  const h = req.headers['x-tw-client'];
  if (!HOSTED || typeof h !== 'string' || !h || h.length > 16000) return null;
  try { return JSON.parse(Buffer.from(h, 'base64url').toString('utf8')); } catch { return null; }
}
function codeMatches(given) {
  if (!PASSWORD) return true;
  const a = crypto.createHash('sha256').update(String(given || '')).digest();
  const b = crypto.createHash('sha256').update(PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

// Vercel sends every /api/* request to api/index.js (see vercel.json) with the original path in ?path=.
function apiPath(url) {
  const r = url.searchParams.get('__route') ?? url.searchParams.get('path');
  if ((url.pathname === '/api/index' || url.pathname === '/api/index.js' || url.pathname === '/api') && r != null) {
    url.searchParams.delete('__route'); url.searchParams.delete('path');
    return '/api/' + String(r).replace(/^\/+/, '');
  }
  return url.pathname;
}

// Vercel stops a function after maxDuration (300 s in vercel.json). Requests end a little before that, so a
// long AI task still sends its answer. TW_TIME_LIMIT (seconds) sets another limit, for example on Vercel Pro.
const TIME_LIMIT = (() => { const s = Number(process.env.TW_TIME_LIMIT); return s > 0 ? s * 1000 : process.env.VERCEL ? 300000 : 0; })();

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = apiPath(url);
  if (!pathname.startsWith('/api/')) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'Method not allowed');
    return serveStatic(req, res, pathname);
  }
  const r = routes.find(x => x.method === req.method && x.re.test(pathname));
  if (!r) return fail(res, 404, 'Unknown API route');
  const client = readClient(req);
  const ctx = { client, unlocked: codeMatches(client?.access), trips: new Map(), pending: [], usage: [], saved: null,
    deadline: TIME_LIMIT ? Date.now() + TIME_LIMIT - Math.min(15000, TIME_LIMIT / 10) : null };
  return context.run(ctx, async () => {
    if (!ctx.unlocked && !r.open) return fail(res, 401, 'This TripWeaver needs an access code.', { locked: true });
    const m = r.re.exec(pathname);
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    try { await r.handler(req, res, url.searchParams, params); }
    catch (e) {
      console.error(`[${req.method} ${pathname}]`, e.message);
      if (!res.headersSent) fail(res, e.status && e.status < 500 ? e.status : 502, e.message || 'Something went wrong', { service: e.service || null });
      else if (!res.writableEnded) res.end();
    }
  });
}

module.exports = { handle, VERSION, MOBILE_UA };
