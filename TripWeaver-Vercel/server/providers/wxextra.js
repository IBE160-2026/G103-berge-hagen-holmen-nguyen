'use strict';
// Extra weather sources for the AI weather briefing (all free, no key):
// - ECMWF ensemble (Open-Meteo): how sure the forecast is, as a spread over 50 model runs
// - Marine forecast (Open-Meteo): wave heights for boat trips, using the nearest sea point
// - Seasonal outlook (Open-Meteo, 50 members): warmer/colder and wetter/drier than usual, up to 6 months
// - Avalanche warnings (NVE Varsom): danger level 1–5 for the region around a point
const { getJSON } = require('../lib/http');
const { cached } = require('../lib/cache');
const U = require('../lib/util');

const q = (arr, p) => { if (!arr.length) return null; const s = [...arr].sort((a, b) => a - b); const i = (s.length - 1) * p; const lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
const r1 = v => v == null ? null : Math.round(v * 10) / 10;
const members = (daily, key, i) => Object.keys(daily).filter(k => k === key || k.startsWith(key + '_member')).map(k => daily[k][i]).filter(v => v != null);

async function ensemble(lat, lon) {
  const url = `https://ensemble-api.open-meteo.com/v1/ensemble?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&models=ecmwf_ifs025` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max&timezone=Europe%2FOslo&forecast_days=15&wind_speed_unit=ms`;
  const raw = await cached('ensemble', url, 3 * 3600e3, () => getJSON(url, { service: 'Open-Meteo ensemble', timeout: 25000 }));
  const d = raw.daily;
  const days = d.time.map((date, i) => {
    const tmax = members(d, 'temperature_2m_max', i), tmin = members(d, 'temperature_2m_min', i);
    const pr = members(d, 'precipitation_sum', i), wind = members(d, 'wind_speed_10m_max', i);
    const share = (arr, f) => arr.length ? Math.round(arr.filter(f).length / arr.length * 100) : null;
    return {
      date, members: tmax.length,
      tMax: { p10: r1(q(tmax, 0.1)), median: r1(q(tmax, 0.5)), p90: r1(q(tmax, 0.9)) },
      tMin: { p10: r1(q(tmin, 0.1)), median: r1(q(tmin, 0.5)), p90: r1(q(tmin, 0.9)) },
      precip: { median: r1(q(pr, 0.5)), p90: r1(q(pr, 0.9)), chanceOver1mm: share(pr, v => v >= 1), chanceOver5mm: share(pr, v => v >= 5) },
      windMax: { median: r1(q(wind, 0.5)), p90: r1(q(wind, 0.9)), chanceOver15ms: share(wind, v => v >= 15) },
      spreadTMax: tmax.length ? r1(q(tmax, 0.9) - q(tmax, 0.1)) : null
    };
  });
  return { model: 'ECMWF IFS ensemble (50 members) via Open-Meteo', days, source: 'Open-Meteo ensemble API' };
}

// Bearing/distance offsets for the nearest sea point (the marine model has no data on land or in narrow fjords).
function ring(lat, lon) {
  const pts = [[lat, lon]];
  for (const km of [8, 20, 40, 70]) for (let b = 0; b < 360; b += 45) {
    const rad = b * Math.PI / 180;
    pts.push([lat + (km / 111) * Math.cos(rad), lon + (km / (111 * Math.cos(lat * Math.PI / 180))) * Math.sin(rad)]);
  }
  return pts;
}
async function marine(lat, lon) {
  const pts = ring(lat, lon);
  const url = `https://marine-api.open-meteo.com/v1/marine?latitude=${pts.map(p => p[0].toFixed(3)).join(',')}&longitude=${pts.map(p => p[1].toFixed(3)).join(',')}` +
    `&daily=wave_height_max,wave_period_max,wind_wave_height_max,swell_wave_height_max&timezone=Europe%2FOslo&forecast_days=8`;
  const raw = await cached('marine', url, 3 * 3600e3, () => getJSON(url, { service: 'Open-Meteo marine', timeout: 25000 }));
  const list = Array.isArray(raw) ? raw : [raw];
  const ok = list.map((r, i) => ({ r, p: pts[i] })).filter(x => (x.r.daily?.wave_height_max || []).some(v => v != null));
  if (!ok.length) return { note: 'No sea forecast near this point (inland).', days: [] };
  const best = ok.sort((a, b) => U.haversineKm({ lat, lon }, { lat: a.p[0], lon: a.p[1] }) - U.haversineKm({ lat, lon }, { lat: b.p[0], lon: b.p[1] }))[0];
  const d = best.r.daily;
  return {
    seaPoint: { lat: U.round(best.p[0], 3), lon: U.round(best.p[1], 3), kmAway: Math.round(U.haversineKm({ lat, lon }, { lat: best.p[0], lon: best.p[1] })) },
    days: d.time.map((date, i) => ({ date, waveMax: d.wave_height_max[i], windWaveMax: d.wind_wave_height_max?.[i] ?? null, swellMax: d.swell_wave_height_max?.[i] ?? null, periodMax: d.wave_period_max?.[i] ?? null })),
    guide: 'Under 1 m: calm for small boats and kayaks. 1–2 m: fine for tour boats, rough for kayaks and RIBs. Over 2.5 m: boat trips often cancelled.',
    source: 'Open-Meteo marine API'
  };
}

async function seasonal(lat, lon, from, to) {
  const url = `https://seasonal-api.open-meteo.com/v1/seasonal?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Europe%2FOslo&forecast_days=183`;
  const raw = await cached('seasonal', url, 24 * 3600e3, () => getJSON(url, { service: 'Open-Meteo seasonal', timeout: 40000 }));
  const d = raw.daily;
  const idx = d.time.map((t, i) => (t >= from && t <= to ? i : -1)).filter(i => i >= 0);
  if (!idx.length) return { note: `The seasonal forecast reaches ${d.time[d.time.length - 1]}; these dates are beyond it.`, from, to };
  const mean = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  const per = key => idx.flatMap(i => members(d, key, i));
  const prPerDay = idx.map(i => mean(members(d, 'precipitation_sum', i)));
  return {
    from, to, days: idx.length, members: members(d, 'temperature_2m_max', idx[0]).length,
    tMaxMean: r1(mean(per('temperature_2m_max'))), tMinMean: r1(mean(per('temperature_2m_min'))),
    precipPerDayMean: r1(mean(prPerDay)),
    caution: 'A seasonal model only says whether the period leans warmer or colder, wetter or drier than usual. Compare with the typical weather for the dates; single days cannot be forecast this far ahead.',
    source: 'Open-Meteo seasonal API (50 members)'
  };
}

const LEVEL = { 0: 'No rating', 1: '1 Low', 2: '2 Moderate', 3: '3 Considerable', 4: '4 High', 5: '5 Very high' };
async function avalanche(lat, lon, from, to) {
  const url = `https://api01.nve.no/hydrology/forecast/avalanche/v6.3.0/api/AvalancheWarningByCoordinates/Simple/${lat.toFixed(3)}/${lon.toFixed(3)}/2/${from}/${to}`;
  const raw = await cached('varsom', url, 3 * 3600e3, () => getJSON(url, { service: 'NVE Varsom', timeout: 15000 }));
  return {
    days: (raw || []).map(w => ({ date: String(w.ValidFrom).slice(0, 10), region: w.RegionName, level: Number(w.DangerLevel), label: LEVEL[Number(w.DangerLevel)] || w.DangerLevel, text: w.MainText })),
    note: 'Level 3 and above: avoid steep slopes unless you have avalanche training and gear or go with a guide. Published daily for the coming 2–3 days.',
    source: 'NVE Varsom avalanche warnings', url: 'https://www.varsom.no/en/'
  };
}

module.exports = { ensemble, marine, seasonal, avalanche };
