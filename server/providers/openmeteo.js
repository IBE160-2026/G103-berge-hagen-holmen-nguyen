'use strict';
// Open-Meteo: 16-day outlook (days MET does not cover) and typical weather for dates
// further ahead (10 years of history for the same calendar window).
const { getJSON } = require('../lib/http');
const { cached } = require('../lib/cache');
const U = require('../lib/util');

function wmo(code) {
  const c = Number(code);
  const map = {
    0: ['clear', 'Clear'], 1: ['fair', 'Mainly clear'], 2: ['partly', 'Partly cloudy'], 3: ['cloud', 'Overcast'],
    45: ['fog', 'Fog'], 48: ['fog', 'Freezing fog'], 51: ['rain-light', 'Light drizzle'], 53: ['rain-light', 'Drizzle'], 55: ['rain', 'Heavy drizzle'],
    56: ['sleet', 'Freezing drizzle'], 57: ['sleet', 'Freezing drizzle'], 61: ['rain-light', 'Light rain'], 63: ['rain', 'Rain'], 65: ['rain-heavy', 'Heavy rain'],
    66: ['sleet', 'Freezing rain'], 67: ['sleet', 'Freezing rain'], 71: ['snow-light', 'Light snow'], 73: ['snow', 'Snow'], 75: ['snow-heavy', 'Heavy snow'],
    77: ['snow-light', 'Snow grains'], 80: ['rain-light', 'Rain showers'], 81: ['rain', 'Rain showers'], 82: ['rain-heavy', 'Heavy showers'],
    85: ['snow-light', 'Snow showers'], 86: ['snow-heavy', 'Heavy snow showers'], 95: ['thunder', 'Thunderstorm'], 96: ['thunder', 'Thunderstorm, hail'], 99: ['thunder', 'Thunderstorm, hail']
  };
  const [icon, label] = map[c] || ['cloud', 'Cloudy'];
  return { code: `wmo-${c}`, label, icon, variant: 'day' };
}

async function outlook(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,cloud_cover_mean,wind_speed_10m_max,sunshine_duration,daylight_duration` +
    `&forecast_days=16&timezone=Europe%2FOslo&wind_speed_unit=ms`;
  const raw = await cached('openmeteo', url, 3 * 3600e3, () => getJSON(url, { service: 'Open-Meteo', timeout: 15000 }));
  const d = raw.daily; const today = U.osloDate();
  return d.time.map((date, i) => {
    const ahead = U.daysBetween(today, date);
    const cloud = d.cloud_cover_mean?.[i];
    const precip = d.precipitation_sum?.[i] ?? 0;
    const sunRatio = d.daylight_duration?.[i] ? (d.sunshine_duration?.[i] || 0) / d.daylight_duration[i] : null;
    // blend modelled sunshine with cloud cover; fog keeps a day from counting as sunny
    const fromSun = sunRatio != null ? Math.min(1, sunRatio * 1.3) : null, fromCloud = cloud != null ? 1 - cloud / 100 : null;
    let sun = fromSun != null && fromCloud != null ? (fromSun + fromCloud) / 2 : (fromSun ?? fromCloud ?? 0.3);
    if ([45, 48].includes(d.weather_code[i])) sun = Math.min(sun, 0.4);
    return {
      date, tMax: Math.round(d.temperature_2m_max[i]), tMin: Math.round(d.temperature_2m_min[i]),
      precip: Math.round(precip * 10) / 10, precipProb: d.precipitation_probability_max?.[i] ?? null,
      windMax: Math.round(d.wind_speed_10m_max?.[i] ?? 0), cloudDay: cloud == null ? null : Math.round(cloud),
      symbol: wmo(d.weather_code[i]),
      sunScore: Math.round(Math.max(0, Math.min(1, sun)) * 100) / 100,
      dryScore: precip <= 0.2 ? 1 : precip <= 2 ? 0.7 : precip <= 6 ? 0.35 : 0.1,
      confidence: ahead <= 9 ? 'low' : 'very low', source: 'Open-Meteo'
    };
  });
}

// Approximate long-term monthly averages [high, low, wet days] used when history cannot be fetched.
const NORMALS = {
  east: [[-1, -7, 10], [0, -7, 8], [4, -4, 9], [10, 1, 9], [16, 6, 10], [20, 10, 11], [22, 13, 12], [21, 12, 13], [16, 8, 12], [9, 4, 13], [4, 0, 13], [0, -5, 12]],
  west: [[4, -1, 20], [4, -1, 17], [6, 0, 19], [10, 3, 15], [14, 7, 14], [17, 10, 14], [19, 12, 15], [19, 12, 17], [15, 9, 19], [11, 6, 20], [7, 3, 20], [5, 1, 21]],
  south: [[3, -2, 15], [3, -2, 12], [5, -1, 13], [10, 3, 11], [14, 7, 11], [18, 11, 11], [20, 13, 12], [20, 13, 13], [16, 10, 15], [11, 6, 16], [7, 3, 17], [4, 0, 16]],
  mid: [[1, -5, 14], [1, -5, 12], [4, -3, 13], [9, 1, 11], [14, 5, 11], [17, 9, 12], [20, 11, 13], [19, 11, 14], [15, 7, 15], [9, 3, 16], [4, -1, 15], [2, -4, 15]],
  north: [[-1, -6, 17], [-1, -6, 15], [1, -4, 15], [4, -2, 13], [9, 2, 11], [13, 6, 11], [16, 9, 12], [15, 9, 13], [11, 5, 15], [6, 1, 16], [2, -2, 16], [0, -4, 17]],
  finnmark: [[-7, -15, 9], [-6, -14, 8], [-2, -10, 8], [3, -5, 7], [9, 1, 8], [15, 6, 9], [18, 9, 10], [16, 8, 11], [10, 4, 11], [3, -2, 11], [-2, -8, 10], [-5, -12, 10]],
  mountain: [[-8, -17, 10], [-7, -16, 8], [-3, -12, 9], [2, -6, 8], [9, 0, 10], [15, 5, 12], [17, 8, 13], [15, 6, 13], [10, 2, 12], [3, -3, 11], [-3, -9, 11], [-7, -15, 11]],
  svalbard: [[-12, -19, 7], [-12, -19, 6], [-11, -19, 6], [-7, -14, 5], [-1, -6, 4], [4, 1, 5], [8, 4, 7], [7, 3, 8], [2, -2, 8], [-3, -8, 8], [-7, -13, 6], [-10, -16, 7]]
};

function normalsFor(climateZone, date) {
  const m = U.monthOf(date) - 1;
  const [hi, lo, wet] = (NORMALS[climateZone] || NORMALS.east)[m];
  const days = new Date(Date.UTC(2001, m + 1, 0)).getUTCDate();
  return {
    date, tMax: hi, tMin: lo, wetChance: Math.round(wet / days * 100), sunScore: 0.35, dryScore: 1 - wet / days,
    symbol: { code: null, label: 'Typical for the season', icon: 'climate', variant: 'day' },
    confidence: 'climate', source: 'Long-term averages (approximate)'
  };
}

// Typical weather for a date window, from the last 10 years of ERA5 history.
async function climate(lat, lon, startDate, days, climateZone) {
  const y = Number(startDate.slice(0, 4));
  const end = U.addDays(startDate, Math.max(0, days - 1));
  const fix29 = s => s.replace(/-02-29$/, '-02-28');
  const from = fix29(`${y - 10}-${startDate.slice(5)}`), to = fix29(`${y - 1}-${end.slice(5)}`);
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}` +
    `&start_date=${from}&end_date=${to}` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,sunshine_duration,daylight_duration,wind_speed_10m_max&timezone=Europe%2FOslo`;
  try {
    const raw = await cached('climate', url, 30 * 86400e3, () => getJSON(url, { service: 'Open-Meteo archive', timeout: 20000 }));
    const d = raw.daily;
    const wanted = new Set(Array.from({ length: days }, (_, i) => U.addDays(startDate, i).slice(5)));
    // widen each date by +-3 days for a steadier average
    const near = md => { for (let k = -3; k <= 3; k++) { if (wanted.has(U.addDays(`2001-${md}`, k).slice(5))) return true; } return false; };
    const pick = d.time.map((t, i) => i).filter(i => near(d.time[i].slice(5)));
    if (!pick.length) throw new Error('no history');
    const mean = arr => arr.reduce((s, v) => s + v, 0) / arr.length;
    const hi = mean(pick.map(i => d.temperature_2m_max[i])), lo = mean(pick.map(i => d.temperature_2m_min[i]));
    const wet = pick.filter(i => (d.precipitation_sum[i] || 0) >= 1).length / pick.length;
    const snowy = pick.filter(i => (d.snowfall_sum[i] || 0) >= 1).length / pick.length;
    const sunny = pick.filter(i => d.daylight_duration[i] > 0 && d.sunshine_duration[i] / d.daylight_duration[i] > 0.5).length / pick.length;
    return {
      tMax: Math.round(hi), tMin: Math.round(lo), wetChance: Math.round(wet * 100), snowChance: Math.round(snowy * 100),
      sunnyChance: Math.round(sunny * 100), years: '10 years', source: 'Open-Meteo historical (ERA5)'
    };
  } catch (e) {
    const n = normalsFor(climateZone, startDate);
    return { tMax: n.tMax, tMin: n.tMin, wetChance: n.wetChance, snowChance: null, sunnyChance: null, years: null, source: n.source };
  }
}

module.exports = { outlook, climate, normalsFor, wmo };
