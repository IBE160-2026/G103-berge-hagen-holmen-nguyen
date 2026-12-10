'use strict';
// NOAA Space Weather Prediction Center: planetary Kp forecast and the OVATION aurora model.
const { getJSON } = require('../lib/http');
const { cached } = require('../lib/cache');

const KP_URL = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json';
const OVATION_URL = 'https://services.swpc.noaa.gov/json/ovation_aurora_latest.json';

async function kp() {
  const raw = await cached('noaa', KP_URL, 30 * 60e3, () => getJSON(KP_URL, { service: 'NOAA SWPC', timeout: 15000 }));
  // Two formats exist: array of objects (current) or array of arrays with a header row (older).
  let rows = [];
  if (Array.isArray(raw) && raw.length && Array.isArray(raw[0])) {
    const [head, ...rest] = raw; const idx = k => head.indexOf(k);
    rows = rest.map(r => ({ time: r[idx('time_tag')], kp: Number(r[idx('kp')]), kind: r[idx('observed')] }));
  } else if (Array.isArray(raw)) {
    rows = raw.map(r => ({ time: r.time_tag, kp: Number(r.kp), kind: r.observed }));
  }
  rows = rows.filter(r => r.time && Number.isFinite(r.kp)).map(r => ({ ...r, time: r.time.endsWith('Z') ? r.time : r.time + 'Z' }));
  return { series: rows, source: { name: 'NOAA SWPC planetary K-index forecast', url: 'https://www.swpc.noaa.gov/' } };
}

let grid = null, gridAt = 0, gridMeta = null;
async function ovationGrid() {
  if (grid && Date.now() - gridAt < 15 * 60e3) return { grid, meta: gridMeta };
  const raw = await cached('noaa-ovation', OVATION_URL, 15 * 60e3, () => getJSON(OVATION_URL, { service: 'NOAA SWPC', timeout: 20000 }), { disk: false });
  const g = new Map();
  for (const [lon, lat, v] of raw.coordinates || []) g.set(`${lon}|${lat}`, v);
  grid = g; gridAt = Date.now(); gridMeta = { observed: raw['Observation Time'], forecast: raw['Forecast Time'] };
  return { grid, meta: gridMeta };
}

// Probability (0-100) that aurora is overhead right now, from the OVATION model.
async function ovationAt(lat, lon) {
  const { grid: g, meta } = await ovationGrid();
  const L = ((Math.round(lon) % 360) + 360) % 360, B = Math.round(lat);
  let best = 0;
  for (let dl = -1; dl <= 1; dl++) for (let db = -1; db <= 1; db++) {
    best = Math.max(best, g.get(`${(L + dl + 360) % 360}|${B + db}`) || 0);
  }
  return { probability: best, ...meta };
}

// Kp needed for aurora to be seen overhead or low on the northern horizon, by latitude (rule of thumb for Norway).
function kpNeeded(lat) {
  if (lat >= 68) return 1;   // under the auroral oval: Tromsø, Lofoten north, Alta
  if (lat >= 66) return 2;   // Bodø, Lofoten south
  if (lat >= 64) return 3;   // Helgeland, Namsos
  if (lat >= 62) return 4;   // Trondheim, Ålesund
  if (lat >= 60) return 5;   // Oslo, Bergen
  return 6;                  // south coast
}

/**
 * Aurora outlook for one night at a place.
 * kpMax: highest predicted Kp for that evening (18–03 UTC); cloud: mean night cloud cover %; dark: is the sky dark?
 */
function nightOutlook({ lat, kpMax, cloud, dark, month }) {
  const reasons = [];
  if (!dark) return { level: 'none', label: 'Too bright', reasons: ['The sky does not get dark enough at this time of year.'] };
  const need = kpNeeded(lat);
  let activity = kpMax == null ? 0.5 : Math.max(0, Math.min(1, (kpMax - need + 2) / 3));
  if (kpMax != null) reasons.push(`Kp ${kpMax.toFixed(1)} expected; about Kp ${need} is enough this far north.`);
  else reasons.push('Kp is only forecast 3 days ahead; activity is assumed average.');
  let sky = cloud == null ? 0.5 : Math.max(0, 1 - cloud / 100);
  if (cloud != null) reasons.push(`${Math.round(cloud)}% cloud cover forecast for the evening.`);
  else reasons.push('Cloud cover not yet in the forecast.');
  // clouds block the view whatever the activity, so the two multiply
  const score = Math.pow(activity, 0.8) * (0.15 + 0.85 * sky);
  const level = score >= 0.55 ? 'good' : score >= 0.25 ? 'possible' : 'low';
  const label = { good: 'Good chance', possible: 'Possible', low: 'Unlikely' }[level];
  return { level, label, score: Math.round(score * 100) / 100, reasons };
}

module.exports = { kp, ovationAt, kpNeeded, nightOutlook };
