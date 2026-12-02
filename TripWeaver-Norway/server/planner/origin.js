'use strict';
// Where a trip starts and ends, and the app's saved location.
// A trip starts from, in order: a place the request names ("from Trondheim"), the starting point sent with the
// plan (the location shown on the Plan page), the location saved in the app, then the home city.
const U = require('../lib/util');
const settings = require('../lib/settings');
const { getJSON } = require('../lib/http');
const { cached } = require('../lib/cache');
const entur = require('../providers/entur');
const osm = require('../providers/osm');
const { byId: DEST, DESTINATIONS } = require('./destinations');

const SOURCES = ['device', 'approx', 'custom', 'home', 'request'];

// Mainland Norway, roughly, as [lat, lon] around the coast and the borders. Only used when a place's country is
// unknown (the name lookup failed), to tell a starting point abroad from one in Norway.
const NORWAY = [
  [57.95, 7.0], [58.0, 5.5], [59.0, 4.7], [61.0, 4.4], [62.3, 4.8], [63.0, 6.6], [63.5, 7.5], [64.1, 8.8], [64.9, 10.5],
  [66.5, 11.9], [67.5, 11.7], [69.4, 15.5], [70.3, 19.5], [70.7, 22.4], [71.2, 25.7], [71.1, 27.7], [70.9, 29.1], [70.4, 31.2],
  [69.75, 30.95], [69.4, 29.8], [69.05, 28.93], [69.6, 28.6], [70.08, 27.9], [69.9, 27.0], [69.4, 25.85], [68.95, 25.0],
  [68.6, 23.9], [68.85, 21.9], [69.06, 20.55], [68.43, 18.13], [68.07, 16.65], [67.5, 16.2], [66.6, 15.5], [66.0, 14.6],
  [65.1, 14.3], [64.4, 13.95], [63.6, 12.4], [63.3, 12.1], [62.6, 12.15], [61.6, 12.6], [61.0, 12.7], [60.2, 12.55],
  [59.5, 11.7], [59.1, 11.3], [58.95, 11.1], [58.6, 9.7], [58.2, 8.3]
];
function inNorway(lat, lon) {
  let inside = false;
  for (let i = 0, j = NORWAY.length - 1; i < NORWAY.length; j = i++) {
    const [yi, xi] = NORWAY[i], [yj, xj] = NORWAY[j];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const text = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, n) : null);

// A location as the app keeps it: { name, label, lat, lon, country, source, accuracy (m), at }.
function clean(l, source) {
  if (!l || typeof l !== 'object') return null;
  const lat = Number(l.lat), lon = Number(l.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const out = {
    name: text(l.name, 80) || `${lat.toFixed(3)}, ${lon.toFixed(3)}`,
    label: text(l.label, 120),
    lat: U.round(lat, 5), lon: U.round(lon, 5),
    country: /^[a-z]{2}$/i.test(l.country || '') ? l.country.toUpperCase() : null,
    source: SOURCES.includes(l.source) ? l.source : (source || 'custom'),
    accuracy: Number.isFinite(Number(l.accuracy)) && l.accuracy != null ? Math.round(Number(l.accuracy)) : null,
    at: text(l.at, 30)
  };
  if (DEST[l.id]) out.id = l.id;
  return out;
}

const fromDest = (d, source) => ({ id: d.id, name: d.name, label: d.name, lat: d.lat, lon: d.lon, country: 'NO', source, accuracy: null, at: null });
const isAbroad = l => (l.country ? l.country !== 'NO' : !inNorway(l.lat, l.lon));

function home() { const s = settings.get(); return fromDest(DEST[s.prefs.homeCity] || DEST.oslo, 'home'); }
function saved() { return clean(settings.get().prefs.location); }
function current() { return saved() || home(); }

// The built-in destination a location is in (within maxKm), if any.
function nearestDest(l, maxKm = 12) {
  let best = null;
  for (const d of DESTINATIONS) {
    if (d.custom) continue;
    const km = U.haversineKm(l, d);
    if (!best || km < best.km) best = { id: d.id, name: d.name, km: Math.round(km) };
  }
  return best && best.km <= maxKm ? best : null;
}

// Everything the pages need about a location: the place, whether it is abroad, the nearest airports and destination.
function describe(l) {
  if (!l) return null;
  const abroad = isAbroad(l);
  const near = nearestDest(l, 1e9);
  return {
    ...l, abroad,
    airports: abroad ? [] : entur.nearestAirports(l.lat, l.lon, 3),
    nearestDest: near, inDest: near && near.km <= 12 ? near.id : null
  };
}

// ---------- names, search and approximate location ------------------------------------------------
// The place at a point: Nominatim (worldwide), then Entur (Norway).
async function nameAt(lat, lon) {
  try { const r = await osm.nominatimReverse(lat, lon); if (r?.name) return r; } catch {}
  try { const r = await entur.reverse(lat, lon); if (r?.name) return r; } catch {}
  return null;
}

// Place search. Type-ahead uses Entur (Norwegian places, addresses and stops). world: also search abroad with
// Nominatim, which allows single searches but not type-ahead.
async function search(q, { world = false } = {}) {
  const out = [];
  if (!world) {
    try {
      for (const h of await entur.geocode(q, { size: 8 })) {
        out.push({ name: h.name, label: [h.name, h.locality && h.locality !== h.name ? h.locality : null, h.county].filter(Boolean).join(', '), lat: h.lat, lon: h.lon, country: h.country || 'NO', kind: h.categories?.[0] || h.layer, source: 'Entur' });
      }
    } catch {}
  }
  if (world || !out.length) {
    try {
      for (const h of await osm.nominatimSearch(q, 6, { world: true })) out.push({ name: h.name, label: h.label, lat: h.lat, lon: h.lon, country: h.country, kind: h.kind, source: 'OpenStreetMap' });
    } catch {}
  }
  const seen = new Set();
  return out.filter(h => { const k = `${h.label}|${h.lat.toFixed(2)}|${h.lon.toFixed(2)}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 10);
}

// Roughly where this PC is, from its internet connection (GeoJS, then ipwho.is). City level at best.
async function approximate() {
  return cached('ip-location', 'here', 10 * 60e3, async () => {
    try {
      const j = await getJSON('https://get.geojs.io/v1/ip/geo.json', { service: 'GeoJS', timeout: 8000, retries: 0 });
      const lat = Number(j.latitude), lon = Number(j.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lon)) return { lat, lon, city: j.city || null, region: j.region || null, countryName: j.country || null, country: j.country_code || null, accuracy: Math.round((Number(j.accuracy) || 50) * 1000), via: 'GeoJS' };
    } catch {}
    const j = await getJSON('https://ipwho.is/', { service: 'ipwho.is', timeout: 8000, retries: 0 });
    if (!j.success) throw new Error('The location service did not know this connection.');
    return { lat: Number(j.latitude), lon: Number(j.longitude), city: j.city || null, region: j.region || null, countryName: j.country || null, country: j.country_code || null, accuracy: j.city ? 25000 : 300000, via: 'ipwho.is' };
  });
}

// Turn raw input (a device fix, a map click, a search hit, an IP estimate) into a saved-quality location.
async function complete(input) {
  const l = clean(input);
  if (!l) throw new Error('A location needs a latitude and longitude.');
  const named = input && typeof input.name === 'string' && input.name.trim() && input.source !== 'device' && input.source !== 'approx';
  if (!named || !l.country) {
    const r = await nameAt(l.lat, l.lon);
    if (r) {
      if (!named) { l.name = r.name; l.label = r.label; }
      l.country = l.country || r.country;
    }
  }
  if (!l.label) l.label = l.name;
  l.at = new Date().toISOString();
  return l;
}

function save(l) { settings.save({ prefs: { location: l } }); return l; }
function clear() { settings.save({ prefs: { location: null } }); }

// ---------- resolving a trip's starting point --------------------------------------------------------
async function lookup(name) {
  try {
    const hits = await entur.geocode(name, { size: 3 });
    const h = hits.find(x => U.fold(x.name).startsWith(U.fold(name).split(/[ ,]/)[0])) || hits[0];
    if (h) return { name: h.name, label: [h.name, h.county].filter(Boolean).join(', '), lat: h.lat, lon: h.lon, country: h.country || 'NO' };
  } catch {}
  try {
    const [h] = await osm.nominatimSearch(name, 1, { world: true });
    if (h) return { name: h.name, label: h.label, lat: h.lat, lon: h.lon, country: h.country };
  } catch {}
  return null;
}

function resolveSync(spec = {}) {
  const o = spec.origin;
  if (typeof o === 'string' && DEST[o]) return fromDest(DEST[o], 'request');
  if (o && typeof o === 'object') { const c = clean(o, 'request'); if (c) return c; }
  return clean(spec.from) || current();
}

async function resolve(spec = {}) {
  const o = spec.origin;
  if (typeof o === 'string' && o.trim() && !DEST[o]) {
    const d = DESTINATIONS.find(x => [x.name, ...(x.aliases || [])].some(a => U.fold(a) === U.fold(o)));
    if (d) return withArea(fromDest(d, 'request'));
    const g = await lookup(o.trim());
    if (g) return withArea(clean({ ...g, source: 'request' }));
  }
  return withArea(resolveSync(spec));
}
function withArea(l) { return { ...l, abroad: isAbroad(l), inDest: nearestDest(l)?.id || null }; }

module.exports = { clean, current, saved, home, describe, nameAt, search, approximate, complete, save, clear, resolve, resolveSync, isAbroad, inNorway, nearestDest };
