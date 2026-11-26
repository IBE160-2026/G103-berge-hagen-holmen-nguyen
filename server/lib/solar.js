'use strict';
// Sun position (NOAA algorithm). Used to draw daylight and twilight bands for any
// Norwegian place and date, including polar night and midnight sun.
const { osloInstant } = require('./util');

const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

function elevation(date, lat, lon) {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const T = (jd - 2451545) / 36525;
  const L0 = ((280.46646 + T * (36000.76983 + T * 0.0003032)) % 360 + 360) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = rad(M);
  const C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
  const omega = 125.04 - 1934.136 * T;
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(rad(omega));
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(rad(omega));
  const decl = deg(Math.asin(Math.sin(rad(eps)) * Math.sin(rad(lambda))));
  const y = Math.tan(rad(eps / 2)) ** 2, L0r = rad(L0);
  const eqTime = 4 * deg(y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r)
    - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr));
  const utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  let tst = (utcMin + eqTime + 4 * lon) % 1440; if (tst < 0) tst += 1440;
  let ha = tst / 4 - 180; if (ha < -180) ha += 360;
  const cosZ = Math.sin(rad(lat)) * Math.sin(rad(decl)) + Math.cos(rad(lat)) * Math.cos(rad(decl)) * Math.cos(rad(ha));
  return 90 - deg(Math.acos(Math.max(-1, Math.min(1, cosZ))));
}

const PHASES = [ // threshold (deg) -> phase name when the sun is above it
  [-0.833, 'day'], [-6, 'civil'], [-12, 'nautical'], [-90, 'night']
];
function phaseOf(el) { for (const [t, p] of PHASES) if (el > t) return p; return 'night'; }

/**
 * Light profile for one local (Oslo) date at lat/lon, in minutes after local midnight.
 * Returns segments [{from,to,phase}], sunrise/sunset (minutes or null), daylight minutes,
 * civil twilight minutes, max elevation and a polar flag.
 */
function dayProfile(dateStr, lat, lon, step = 4) {
  const start = osloInstant(dateStr, 0).getTime();
  const samples = [];
  for (let m = 0; m <= 1440; m += step) samples.push([m, elevation(new Date(start + m * 60000), lat, lon)]);
  const segs = [];
  let cur = { from: 0, phase: phaseOf(samples[0][1]) };
  const cross = (a, b, thr) => a[0] + (thr - a[1]) / (b[1] - a[1]) * (b[0] - a[0]);
  let sunrise = null, sunset = null, civilDawn = null, civilDusk = null;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    const pa = phaseOf(a[1]), pb = phaseOf(b[1]);
    if (pa !== pb) {
      // find which threshold was crossed (could be more than one in a 4-min step, rare)
      const thr = PHASES.map(p => p[0]).filter(t => (a[1] - t) * (b[1] - t) < 0);
      for (const t of (b[1] > a[1] ? thr.sort((x, y) => x - y) : thr.sort((x, y) => y - x))) {
        const at = cross(a, b, t);
        if (t === -0.833) { if (b[1] > a[1]) sunrise = sunrise ?? at; else sunset = at; }
        if (t === -6) { if (b[1] > a[1]) civilDawn = civilDawn ?? at; else civilDusk = at; }
        segs.push({ ...cur, to: at });
        cur = { from: at, phase: phaseOf(b[1] > a[1] ? t + 0.01 : t - 0.01) };
      }
    }
  }
  segs.push({ ...cur, to: 1440 });
  const els = samples.map(s => s[1]);
  const maxEl = Math.max(...els), minEl = Math.min(...els);
  const len = p => segs.filter(s => s.phase === p).reduce((t, s) => t + (s.to - s.from), 0);
  const noonIdx = els.indexOf(maxEl);
  return {
    date: dateStr,
    segments: segs.map(s => ({ from: Math.round(s.from), to: Math.round(s.to), phase: s.phase })).filter(s => s.to > s.from),
    sunrise: sunrise == null ? null : Math.round(sunrise),
    sunset: sunset == null ? null : Math.round(sunset),
    civilDawn: civilDawn == null ? null : Math.round(civilDawn),
    civilDusk: civilDusk == null ? null : Math.round(civilDusk),
    solarNoon: samples[noonIdx][0],
    daylightMin: Math.round(len('day')),
    civilMin: Math.round(len('civil')),
    usableLightMin: Math.round(len('day') + len('civil')),
    maxElevation: Math.round(maxEl * 10) / 10,
    polar: maxEl < -0.833 ? 'polar-night' : (minEl > -0.833 ? 'midnight-sun' : null),
    darkFrom: (segs.find(s => s.phase === 'night' && s.from > 600) || {}).from ?? null
  };
}

module.exports = { elevation, dayProfile };
