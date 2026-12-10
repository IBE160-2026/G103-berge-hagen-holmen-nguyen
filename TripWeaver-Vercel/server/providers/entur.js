'use strict';
// Entur: Norway's national journey planner (trains, buses, boats, domestic flights) and geocoder.
const { getJSON, postJSON } = require('../lib/http');
const { cached } = require('../lib/cache');
const U = require('../lib/util');

const HEAD = { 'ET-Client-Name': 'personal-tripweaver' };
const GQL = 'https://api.entur.io/journey-planner/v3/graphql';

// ---- geocoder -------------------------------------------------------------
async function geocode(text, { size = 8, lat, lon, layers } = {}) {
  let url = `https://api.entur.io/geocoder/v1/autocomplete?text=${encodeURIComponent(text)}&lang=en&size=${size}`;
  if (lat != null && lon != null) url += `&focus.point.lat=${lat}&focus.point.lon=${lon}`;
  if (layers) url += `&layers=${layers}`;
  const j = await cached('entur-geo', url, 7 * 86400e3, () => getJSON(url, { service: 'Entur geocoder', headers: HEAD, timeout: 10000 }));
  return (j.features || []).map(f => ({
    id: f.properties.id, name: f.properties.name, label: f.properties.label,
    lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0],
    layer: f.properties.layer, categories: f.properties.category || [], county: f.properties.county || null,
    locality: f.properties.locality || null, country: ISO2[f.properties.country_a] || (f.properties.country_a ? f.properties.country_a.slice(0, 2) : null), source: 'Entur'
  }));
}
const ISO2 = { NOR: 'NO', SWE: 'SE', FIN: 'FI', DNK: 'DK', DEU: 'DE', GBR: 'GB', RUS: 'RU' };

// What is at a point in Norway (fallback when Nominatim is unavailable).
async function reverse(lat, lon) {
  const url = `https://api.entur.io/geocoder/v1/reverse?point.lat=${lat.toFixed(4)}&point.lon=${lon.toFixed(4)}&size=3&lang=en&boundary.circle.radius=5`;
  const j = await cached('entur-rev', url, 30 * 86400e3, () => getJSON(url, { service: 'Entur geocoder', headers: HEAD, timeout: 10000 }));
  const p = (j.features || [])[0]?.properties;
  if (!p) return null;
  const name = p.locality || p.county || p.name;
  return { name, label: [name, p.county && p.county !== name ? p.county : null].filter(Boolean).join(', '), country: ISO2[p.country_a] || null, source: 'Entur' };
}

// ---- polyline ------------------------------------------------------------
function decodePolyline(str) {
  let index = 0, lat = 0, lng = 0; const out = [];
  while (index < str.length) {
    let b, shift = 0, result = 0;
    do { b = str.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += (result & 1) ? ~(result >> 1) : (result >> 1);
    shift = 0; result = 0;
    do { b = str.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += (result & 1) ? ~(result >> 1) : (result >> 1);
    out.push([lat / 1e5, lng / 1e5]);
  }
  return out;
}

// ---- trips ---------------------------------------------------------------
const loc = p => p.place
  ? `{place: ${JSON.stringify(p.place)}${p.name ? `, name: ${JSON.stringify(p.name)}` : ''}}`
  : `{name: ${JSON.stringify(p.name || 'Point')}, coordinates: {latitude: ${Number(p.lat).toFixed(5)}, longitude: ${Number(p.lon).toFixed(5)}}}`;

const MODE_SETS = {
  all: null,
  'no-air': ['rail', 'bus', 'coach', 'tram', 'metro', 'water'],
  air: ['air'],
  rail: ['rail'],
  water: ['water']
};

function buildTripQuery({ from, to, dateTime, arriveBy = false, num = 6, searchWindow, modes = 'all', withPoints = true }) {
  const set = MODE_SETS[modes];
  const modesArg = set ? `, modes: {accessMode: foot, egressMode: foot, transportModes: [${set.map(m => `{transportMode: ${m}}`).join(', ')}]}` : '';
  const sw = searchWindow ? `, searchWindow: ${Math.round(searchWindow)}` : '';
  return `{
    trip(from: ${loc(from)}, to: ${loc(to)}, dateTime: ${JSON.stringify(dateTime)}, arriveBy: ${arriveBy}, numTripPatterns: ${num}${sw}${modesArg}) {
      tripPatterns {
        aimedStartTime aimedEndTime expectedStartTime expectedEndTime duration walkDistance
        legs {
          mode transportSubmode distance duration realtime
          aimedStartTime aimedEndTime expectedStartTime expectedEndTime
          fromPlace { name latitude longitude }
          toPlace { name latitude longitude }
          line { id publicCode name authority { name } operator { name } }
          operator { name }
          serviceJourney { id publicCode }
          ${withPoints ? 'pointsOnLink { points }' : ''}
          situations { summary { value language } }
        }
      }
    }
  }`;
}

function normalizeLeg(l) {
  const flight = l.mode === 'air' ? (l.serviceJourney?.publicCode || null) : null;
  return {
    mode: l.mode, submode: l.transportSubmode, km: Math.round((l.distance || 0) / 100) / 10, minutes: Math.round((l.duration || 0) / 60),
    start: l.expectedStartTime || l.aimedStartTime, end: l.expectedEndTime || l.aimedEndTime,
    aimedStart: l.aimedStartTime, aimedEnd: l.aimedEndTime, realtime: !!l.realtime,
    from: { name: l.fromPlace?.name, lat: l.fromPlace?.latitude, lon: l.fromPlace?.longitude },
    to: { name: l.toPlace?.name, lat: l.toPlace?.latitude, lon: l.toPlace?.longitude },
    line: l.line ? { code: l.line.publicCode || flight, name: l.line.name, operator: l.line.operator?.name || l.operator?.name || l.line.authority?.name } : null,
    flight,
    operator: l.operator?.name || l.line?.operator?.name || null,
    notices: (l.situations || []).map(s => (s.summary || []).find(x => x.language === 'en')?.value || s.summary?.[0]?.value).filter(Boolean),
    path: l.pointsOnLink?.points ? decodePolyline(l.pointsOnLink.points) : null
  };
}

async function trip(opts) {
  const query = buildTripQuery(opts);
  const key = query.replace(/\s+/g, ' ');
  const ttl = 10 * 60e3;
  const j = await cached('entur-trip', key, ttl, () => postJSON(GQL, { query }, { service: 'Entur', headers: HEAD, timeout: 20000 }), { disk: false });
  if (j.errors?.length) throw new Error('Entur: ' + j.errors.map(e => e.message).join('; '));
  return (j.data?.trip?.tripPatterns || []).map(p => {
    const legs = p.legs.map(normalizeLeg);
    const transit = legs.filter(l => l.mode !== 'foot');
    return {
      start: p.expectedStartTime || p.aimedStartTime, end: p.expectedEndTime || p.aimedEndTime,
      minutes: Math.round(p.duration / 60), walkKm: Math.round((p.walkDistance || 0) / 100) / 10,
      changes: Math.max(0, transit.length - 1), modes: [...new Set(transit.map(l => l.mode))], legs
    };
  });
}

// ---- airports and flights --------------------------------------------------
const AIRPORTS = [
  ['OSL', 'Oslo', 'Oslo lufthavn', 60.1939, 11.1004], ['BGO', 'Bergen', 'Bergen lufthavn', 60.2934, 5.2181],
  ['TRD', 'Trondheim', 'Trondheim lufthavn', 63.4578, 10.9240], ['SVG', 'Stavanger', 'Stavanger lufthavn', 58.8767, 5.6378],
  ['TOS', 'Tromsø', 'Tromsø lufthavn', 69.6833, 18.9189], ['BOO', 'Bodø', 'Bodø lufthavn', 67.2692, 14.3653],
  ['AES', 'Ålesund', 'Ålesund lufthavn', 62.5625, 6.1197], ['KRS', 'Kristiansand', 'Kristiansand lufthavn', 58.2042, 8.0854],
  ['EVE', 'Harstad/Narvik', 'Harstad/Narvik lufthavn', 68.4913, 16.6781], ['LYR', 'Longyearbyen', 'Svalbard lufthavn', 78.2461, 15.4656],
  ['ALF', 'Alta', 'Alta lufthavn', 69.9761, 23.3717], ['KKN', 'Kirkenes', 'Kirkenes lufthavn', 69.7258, 29.8913],
  ['LKN', 'Leknes', 'Leknes lufthavn', 68.1525, 13.6094], ['SVJ', 'Svolvær', 'Svolvær lufthavn', 68.2433, 14.6692],
  ['HAU', 'Haugesund', 'Haugesund lufthavn', 59.3453, 5.2084], ['MOL', 'Molde', 'Molde lufthavn', 62.7447, 7.2625],
  ['KSU', 'Kristiansund', 'Kristiansund lufthavn', 63.1118, 7.8245], ['BDU', 'Bardufoss', 'Bardufoss lufthavn', 69.0558, 18.5404],
  ['ANX', 'Andenes', 'Andøya lufthavn', 69.2925, 16.1442], ['HFT', 'Hammerfest', 'Hammerfest lufthavn', 70.6797, 23.6686],
  ['HVG', 'Honningsvåg', 'Honningsvåg lufthavn', 71.0097, 25.9836], ['SOG', 'Sogndal', 'Sogndal lufthavn', 61.1561, 7.1378],
  ['TRF', 'Sandefjord', 'Sandefjord lufthavn', 59.1867, 10.2586], ['RRS', 'Røros', 'Røros lufthavn', 62.5784, 11.3423],
  ['MQN', 'Mo i Rana', 'Mo i Rana lufthavn', 66.3639, 14.3014], ['HOV', 'Ørsta/Volda', 'Ørsta-Volda lufthavn', 62.1800, 6.0742]
].map(([iata, city, name, lat, lon]) => ({ iata, city, name, lat, lon }));
const KNOWN_NSR = { OSL: 'NSR:StopPlace:58211', TOS: 'NSR:StopPlace:59260' };

function airport(iata) { return AIRPORTS.find(a => a.iata === String(iata).toUpperCase()) || null; }
function nearestAirports(lat, lon, n = 2) {
  return AIRPORTS.map(a => ({ ...a, km: Math.round(U.haversineKm({ lat, lon }, a)) })).sort((a, b) => a.km - b.km).slice(0, n);
}

async function airportPlaceId(iata) {
  if (KNOWN_NSR[iata]) return KNOWN_NSR[iata];
  const a = airport(iata); if (!a) return null;
  return cached('entur-airport', iata, 365 * 86400e3, async () => {
    const hits = await geocode(a.name, { size: 6, lat: a.lat, lon: a.lon, layers: 'venue' });
    const ap = hits.filter(h => h.categories.includes('airport')).sort((x, y) => U.haversineKm(x, a) - U.haversineKm(y, a))[0];
    if (!ap) throw new Error(`Entur has no stop for ${a.name}`);
    return ap.id;
  });
}

async function flights(fromIata, toIata, date, { directOnly = false } = {}) {
  const [fromId, toId] = await Promise.all([airportPlaceId(fromIata), airportPlaceId(toIata)]);
  if (!fromId || !toId) throw new Error('Unknown airport');
  const off = U.offsetString(U.osloOffsetMinutes(U.osloInstant(date, 720)));
  const patterns = await trip({ from: { place: fromId }, to: { place: toId }, dateTime: `${date}T05:00:00${off}`, num: 24, searchWindow: 1140, modes: 'air', withPoints: false });
  const seen = new Set();
  const out = [];
  for (const p of patterns) {
    const air = p.legs.filter(l => l.mode === 'air');
    if (!air.length || air.some(l => !l.flight)) continue;
    if (U.osloDate(new Date(p.start)) !== date) continue;
    const sig = air.map(l => l.flight + l.start).join('>');
    if (seen.has(sig)) continue; seen.add(sig);
    if (directOnly && air.length > 1) continue;
    out.push({
      dep: air[0].start, arr: air[air.length - 1].end, minutes: Math.round((new Date(air[air.length - 1].end) - new Date(air[0].start)) / 60000),
      stops: air.length - 1, via: air.slice(0, -1).map(l => l.to.name),
      legs: air.map(l => ({ flight: l.flight, operator: l.operator, from: l.from.name, to: l.to.name, dep: l.start, arr: l.end })),
      operators: [...new Set(air.map(l => l.operator).filter(Boolean))]
    });
  }
  out.sort((a, b) => a.dep.localeCompare(b.dep));
  return out;
}

module.exports = { geocode, reverse, trip, flights, AIRPORTS, airport, nearestAirports, airportPlaceId, decodePolyline };
