'use strict';
// MET Norway (api.met.no): Locationforecast 2.0, Sunrise 3.0 and MetAlerts 2.0.
// Terms: identify with a User-Agent, cache responses, max 4 decimals in coordinates.
const { getJSON } = require('../lib/http');
const { cached } = require('../lib/cache');
const U = require('../lib/util');
const solar = require('../lib/solar');

const BASE = 'https://api.met.no/weatherapi';
const c4 = v => Number(v).toFixed(4).replace(/0+$/, '').replace(/\.$/, '');

// ---- symbols -------------------------------------------------------------
const SYMBOL_LABELS = {
  clearsky: 'Clear', fair: 'Fair', partlycloudy: 'Partly cloudy', cloudy: 'Cloudy', fog: 'Fog',
  lightrainshowers: 'Light rain showers', rainshowers: 'Rain showers', heavyrainshowers: 'Heavy rain showers',
  lightrain: 'Light rain', rain: 'Rain', heavyrain: 'Heavy rain',
  lightsleetshowers: 'Light sleet showers', sleetshowers: 'Sleet showers', heavysleetshowers: 'Heavy sleet showers',
  lightsleet: 'Light sleet', sleet: 'Sleet', heavysleet: 'Heavy sleet',
  lightsnowshowers: 'Light snow showers', snowshowers: 'Snow showers', heavysnowshowers: 'Heavy snow showers',
  lightsnow: 'Light snow', snow: 'Snow', heavysnow: 'Heavy snow'
};
function describeSymbol(code) {
  if (!code) return { code: null, label: '—', icon: 'cloud', variant: 'day' };
  const [base, variant = 'day'] = code.split('_');
  const thunder = /thunder/.test(base);
  const core = base.replace(/andthunder$/, '');
  let icon = 'cloud';
  if (core === 'clearsky' || core === 'fair') icon = core === 'clearsky' ? 'clear' : 'fair';
  else if (core === 'partlycloudy') icon = 'partly';
  else if (core === 'fog') icon = 'fog';
  else if (/snow/.test(core)) icon = /heavy/.test(core) ? 'snow-heavy' : (/light/.test(core) ? 'snow-light' : 'snow');
  else if (/sleet/.test(core)) icon = 'sleet';
  else if (/rain/.test(core)) icon = /heavy/.test(core) ? 'rain-heavy' : (/light/.test(core) ? 'rain-light' : 'rain');
  if (thunder) icon = 'thunder';
  const label = (SYMBOL_LABELS[core] || core) + (thunder ? ' and thunder' : '');
  return { code, label, icon, variant, showers: /showers/.test(core) };
}

// Rough "how good is this period for being outside" scores, used by the scheduler.
// cloud: mean daytime cloud cover %, precipDay: mm over the whole day.
function sunScore(cloud, precipDay) { // 0..1, 1 = sunny and dry
  const wet = precipDay > 4 ? 0.3 : precipDay > 1 ? 0.55 : precipDay > 0.2 ? 0.8 : 1;
  return Math.max(0, Math.min(1, (1 - (cloud ?? 70) / 100) * wet));
}
function dryScore(precipDay) { return precipDay <= 0.2 ? 1 : precipDay <= 2 ? 0.7 : precipDay <= 6 ? 0.35 : 0.1; }

// ---- forecast ------------------------------------------------------------
async function rawForecast(lat, lon) {
  const url = `${BASE}/locationforecast/2.0/compact?lat=${c4(lat)}&lon=${c4(lon)}`;
  return cached('met-forecast', url, 30 * 60e3, () => getJSON(url, { service: 'MET Norway', timeout: 15000 }));
}

function confidenceFor(daysAhead) {
  if (daysAhead <= 2) return 'high';
  if (daysAhead <= 5) return 'medium';
  return 'low';
}

async function forecast(lat, lon) {
  const raw = await rawForecast(lat, lon);
  const ts = raw.properties.timeseries;
  const today = U.osloDate();
  const hourly = [];
  const days = new Map();
  let coveredUntil = 0;
  for (let i = 0; i < ts.length; i++) {
    const e = ts[i];
    const t = new Date(e.time);
    const det = e.data.instant.details;
    const n1 = e.data.next_1_hours, n6 = e.data.next_6_hours, n12 = e.data.next_12_hours;
    const date = U.osloDate(t), minute = U.osloMinutes(t);
    let precip = 0, symbol = null, span = 0;
    if (t.getTime() >= coveredUntil) {
      if (n1 && ts[i + 1] && (new Date(ts[i + 1].time) - t) <= 3600e3) { precip = n1.details.precipitation_amount ?? 0; span = 1; }
      else if (n6) { precip = n6.details.precipitation_amount ?? 0; span = 6; }
      else if (n1) { precip = n1.details.precipitation_amount ?? 0; span = 1; }
      if (span) coveredUntil = t.getTime() + span * 3600e3;
    }
    symbol = (n1 || n6 || n12)?.summary?.symbol_code || null;
    const h = {
      t: e.time, date, minute, temp: det.air_temperature, wind: det.wind_speed, windDir: det.wind_from_direction,
      cloud: det.cloud_area_fraction, humidity: det.relative_humidity, precip, span, symbol
    };
    hourly.push(h);
    if (!days.has(date)) days.set(date, []);
    days.get(date).push(h);
  }
  const daily = [];
  for (const [date, hs] of days) {
    if (date < today) continue;
    const temps = hs.map(h => h.temp);
    const precip = hs.reduce((s, h) => s + (h.precip || 0), 0);
    // symbol: the entry closest to local noon (prefer 6h periods starting 06/12)
    const noonish = [...hs].sort((a, b) => Math.abs(a.minute - 720) - Math.abs(b.minute - 720))[0];
    const dayHours = hs.filter(h => h.minute >= 8 * 60 && h.minute <= 18 * 60);
    const nightHours = hs.filter(h => h.minute >= 19 * 60 || h.minute <= 2 * 60);
    const avg = (arr, k) => arr.length ? arr.reduce((s, h) => s + (h[k] ?? 0), 0) / arr.length : null;
    const daysAhead = U.daysBetween(today, date);
    const cloudDay = avg(dayHours.length ? dayHours : hs, 'cloud');
    daily.push({
      date,
      tMin: Math.round(Math.min(...temps)), tMax: Math.round(Math.max(...temps)),
      precip: Math.round(precip * 10) / 10,
      windMax: Math.round(Math.max(...hs.map(h => h.wind || 0))),
      cloudDay: cloudDay == null ? null : Math.round(cloudDay),
      cloudNight: avg(nightHours, 'cloud') == null ? null : Math.round(avg(nightHours, 'cloud')),
      // the noon entry can lack a symbol at the end of the forecast: use the nearest one that has it,
      // or describe the day from cloud and rain
      symbol: describeSymbol([...hs].filter(h => h.symbol).sort((a, b) => Math.abs(a.minute - 720) - Math.abs(b.minute - 720))[0]?.symbol
        || (precip >= 1 ? 'rain' : cloudDay == null ? null : cloudDay > 85 ? 'cloudy' : cloudDay > 35 ? 'partlycloudy_day' : 'clearsky_day')),
      sunScore: Math.round(sunScore(cloudDay, precip) * 100) / 100,
      dryScore: dryScore(precip),
      hoursResolution: hs.some(h => h.span === 1) ? 1 : 6,
      confidence: confidenceFor(daysAhead),
      source: 'MET Norway'
    });
  }
  return {
    updated: raw.properties.meta?.updated_at,
    now: hourly[0] ? { ...hourly[0], symbol: describeSymbol(hourly[0].symbol) } : null,
    hourly: hourly.slice(0, 60).map(h => ({ ...h, symbol: h.symbol })),
    hourlyAll: hourly,
    daily,
    source: { name: 'MET Norway Locationforecast 2.0', url: 'https://api.met.no/', license: 'CC BY 4.0, MET Norway' }
  };
}

// Light summary used by lists and map markers.
async function current(lat, lon) {
  const f = await forecast(lat, lon);
  const d0 = f.daily[0];
  return { temp: f.now ? Math.round(f.now.temp) : null, wind: f.now?.wind, symbol: f.now?.symbol, today: d0 ? { tMin: d0.tMin, tMax: d0.tMax, precip: d0.precip, symbol: d0.symbol } : null };
}

// ---- sun -----------------------------------------------------------------
async function sun(lat, lon, date) {
  const off = U.offsetString(U.osloOffsetMinutes(U.osloInstant(date, 720)));
  const url = `${BASE}/sunrise/3.0/sun?lat=${c4(lat)}&lon=${c4(lon)}&date=${date}&offset=${encodeURIComponent(off)}`;
  const profile = solar.dayProfile(date, lat, lon);
  let met = null;
  try {
    met = await cached('met-sun', url, 365 * 86400e3, () => getJSON(url, { service: 'MET Norway', timeout: 10000 }));
  } catch { /* fall back to our own calculation */ }
  const toMin = iso => { if (!iso) return null; const m = /T(\d\d):(\d\d)/.exec(iso); return m ? (+m[1]) * 60 + (+m[2]) : null; };
  const p = met?.properties;
  const sunrise = p ? toMin(p.sunrise?.time) : profile.sunrise;
  const sunset = p ? toMin(p.sunset?.time) : profile.sunset;
  let polar = profile.polar;
  if (p && !p.sunrise?.time && !p.sunset?.time) polar = p.solarnoon?.visible === false ? 'polar-night' : (p.solarmidnight?.visible ? 'midnight-sun' : polar);
  return {
    ...profile,
    sunrise, sunset, polar,
    daylightMin: sunrise != null && sunset != null ? Math.max(0, sunset - sunrise) : (polar === 'midnight-sun' ? 1440 : (polar === 'polar-night' ? 0 : profile.daylightMin)),
    source: met ? 'MET Norway Sunrise 3.0' : 'Calculated (NOAA solar model)'
  };
}

async function sunRange(lat, lon, startDate, days) {
  const dates = Array.from({ length: days }, (_, i) => U.addDays(startDate, i));
  return U.pool(dates, 4, d => sun(lat, lon, d));
}

// ---- alerts --------------------------------------------------------------
async function alerts() {
  const url = `${BASE}/metalerts/2.0/current.json?lang=en`;
  const raw = await cached('met-alerts', url, 10 * 60e3, () => getJSON(url, { service: 'MET Norway', timeout: 15000 }));
  return (raw.features || []).map(f => {
    const p = f.properties || {};
    const level = String(p.awareness_level || '').split(';').map(s => s.trim());
    return {
      id: p.id, title: p.title, event: p.eventAwarenessName || p.event, area: p.area,
      level: level[1] || (p.riskMatrixColor || '').toLowerCase(), levelNum: Number(level[0]) || null,
      severity: p.severity, certainty: p.certainty, domain: p.geographicDomain,
      description: p.description, instruction: p.instruction, consequences: p.consequences,
      ends: p.eventEndingTime, county: p.county, geometry: f.geometry
    };
  });
}

function pointInRing(pt, ring) { // ring: [[lon,lat],...]
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
function geometryContains(geom, lat, lon) {
  if (!geom) return false;
  const pt = [lon, lat];
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
  return polys.some(poly => pointInRing(pt, poly[0]) && !poly.slice(1).some(h => pointInRing(pt, h)));
}
async function alertsFor(lat, lon) {
  const all = await alerts();
  return all.filter(a => a.domain !== 'marine' && geometryContains(a.geometry, lat, lon)).map(({ geometry, ...a }) => a);
}

module.exports = { forecast, current, sun, sunRange, alerts, alertsFor, describeSymbol, sunScore, dryScore, geometryContains };
