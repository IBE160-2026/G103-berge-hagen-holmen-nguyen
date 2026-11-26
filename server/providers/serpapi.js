'use strict';
// SerpApi (Google Hotels / Google Flights results): live prices when a key is set.
// The free plan allows 250 searches a month, so results are cached for 6 hours.
const { getJSON, UpstreamError } = require('../lib/http');
const { cached } = require('../lib/cache');
const settings = require('../lib/settings');

function key() {
  const k = settings.get().keys.serpapi;
  if (!k) throw new UpstreamError('No SerpApi key set', { service: 'SerpApi' });
  return k;
}
function hasKey() { return !!settings.get().keys.serpapi; }

async function hotels({ q, checkIn, checkOut, adults = 2 }) {
  const url = `https://serpapi.com/search.json?engine=google_hotels&q=${encodeURIComponent(q)}&check_in_date=${checkIn}&check_out_date=${checkOut}` +
    `&adults=${adults}&currency=NOK&gl=no&hl=en&api_key=${encodeURIComponent(key())}`;
  const j = await cached('serpapi', url.replace(/api_key=[^&]+/, ''), 6 * 3600e3, () => getJSON(url, { service: 'SerpApi', timeout: 30000, retries: 0 }));
  if (j.error) throw new UpstreamError('SerpApi: ' + j.error, { service: 'SerpApi' });
  return (j.properties || []).map(p => ({
    name: p.name, type: p.type, lat: p.gps_coordinates?.latitude, lon: p.gps_coordinates?.longitude,
    perNight: p.rate_per_night?.extracted_lowest ?? null, total: p.total_rate?.extracted_lowest ?? null,
    stars: p.extracted_hotel_class ?? null, rating: p.overall_rating ?? null, reviews: p.reviews ?? null,
    amenities: (p.amenities || []).slice(0, 8), image: p.images?.[0]?.thumbnail || null, link: p.link || null,
    checkInTime: p.check_in_time || null, source: 'Google Hotels via SerpApi'
  }));
}

async function flights({ from, to, date, adults = 1 }) {
  const url = `https://serpapi.com/search.json?engine=google_flights&departure_id=${from}&arrival_id=${to}&outbound_date=${date}&type=2` +
    `&adults=${adults}&currency=NOK&hl=en&gl=no&api_key=${encodeURIComponent(key())}`;
  const j = await cached('serpapi', url.replace(/api_key=[^&]+/, ''), 6 * 3600e3, () => getJSON(url, { service: 'SerpApi', timeout: 30000, retries: 0 }));
  if (j.error) throw new UpstreamError('SerpApi: ' + j.error, { service: 'SerpApi' });
  return [...(j.best_flights || []), ...(j.other_flights || [])].map(o => ({
    price: o.price ?? null, minutes: o.total_duration ?? null,
    legs: (o.flights || []).map(f => ({ flight: (f.flight_number || '').replace(/\s+/g, ''), airline: f.airline, from: f.departure_airport?.id, to: f.arrival_airport?.id, dep: f.departure_airport?.time, arr: f.arrival_airport?.time })),
    source: 'Google Flights via SerpApi'
  }));
}

async function test() {
  const j = await getJSON(`https://serpapi.com/account.json?api_key=${encodeURIComponent(key())}`, { service: 'SerpApi', timeout: 12000 });
  if (j.error) throw new Error(j.error);
  return { ok: true, detail: `${j.plan_searches_left ?? j.total_searches_left ?? '?'} searches left this month` };
}

module.exports = { hotels, flights, hasKey, test };
