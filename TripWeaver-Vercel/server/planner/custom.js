'use strict';
// Places and activities added by the AI live in the trip spec; register them before planning,
// re-planning or reading a trip so every lookup by id works.
const D = require('./destinations');
const C = require('./catalog');

function registerSpec(spec) {
  if (!spec) return spec;
  D.registerAll(spec.customDestinations);
  C.registerAll(spec.customActivities);
  return spec;
}

// A venue the AI verified: a real place with coordinates, kept with the activity.
function cleanVenue(v) {
  if (!v || typeof v !== 'object') return null;
  const lat = Number(v.lat), lon = Number(v.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 57 || lat > 81.5 || lon < 3 || lon > 34 || !v.name) return null;
  const url = u => (typeof u === 'string' && /^https?:\/\/[^\s]+$/i.test(u) ? u.slice(0, 400) : null);
  const str = (s, n) => (s == null || s === '' ? null : String(s).slice(0, n));
  return { name: str(v.name, 90), lat, lon, address: str(v.address, 140), website: url(v.website), bookingUrl: url(v.bookingUrl), hours: str(v.hours, 200), price: str(v.price, 160), source: url(v.source) };
}

module.exports = { registerSpec, cleanVenue };
