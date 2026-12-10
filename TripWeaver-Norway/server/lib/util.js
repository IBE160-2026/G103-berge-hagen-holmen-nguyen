'use strict';
// Small shared helpers: dates in Norwegian time, distances, text matching.

const TZ = 'Europe/Oslo';

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function round(v, d = 0) { const f = 10 ** d; return Math.round(v * f) / f; }

function haversineKm(a, b) {
  const R = 6371, toRad = x => x * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

// Offset of Europe/Oslo from UTC, in minutes, at a given instant (60 in winter, 120 in summer).
const offsetFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
});
function osloOffsetMinutes(date = new Date()) {
  const p = Object.fromEntries(offsetFmt.formatToParts(date).map(x => [x.type, x.value]));
  const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((asUTC - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}
function offsetString(mins) {
  const s = mins >= 0 ? '+' : '-'; const a = Math.abs(mins);
  return `${s}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}
// Local (Oslo) calendar date "YYYY-MM-DD" for an instant.
function osloDate(date = new Date()) {
  const p = Object.fromEntries(offsetFmt.formatToParts(date).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
// Minutes since local midnight for an instant.
function osloMinutes(date) {
  const p = Object.fromEntries(offsetFmt.formatToParts(date).map(x => [x.type, x.value]));
  return (+p.hour) * 60 + (+p.minute);
}
// Instant for a local Oslo date + minutes since midnight.
function osloInstant(dateStr, minutes = 0) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, 0, minutes));
  const off = osloOffsetMinutes(new Date(guess.getTime() - 120 * 60000));
  let t = new Date(guess.getTime() - off * 60000);
  const off2 = osloOffsetMinutes(t);
  if (off2 !== off) t = new Date(guess.getTime() - off2 * 60000);
  return t;
}
function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}
function daysBetween(a, b) {
  const ta = Date.UTC(...a.split('-').map((v, i) => i === 1 ? v - 1 : +v));
  const tb = Date.UTC(...b.split('-').map((v, i) => i === 1 ? v - 1 : +v));
  return Math.round((tb - ta) / 86400000);
}
function weekday(dateStr) { // 0 = Monday
  const [y, m, d] = dateStr.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function monthOf(dateStr) { return Number(dateStr.slice(5, 7)); }

function hhmm(mins) {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
function parseHHMM(s) {
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(String(s || '').trim());
  return m ? (+m[1]) * 60 + (+m[2]) : null;
}

// Lower-case, strip diacritics (ø→o, å→a, æ→ae) for forgiving matching.
function fold(s) {
  return String(s || '').toLowerCase()
    .replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a')
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Ids: time plus random bytes. Trips get 12 random bytes, so a trip link cannot be guessed.
function uid(prefix = '', bytes = 4) {
  return prefix + Date.now().toString(36) + require('crypto').randomBytes(bytes).toString('hex');
}

function pick(obj, keys) { const o = {}; for (const k of keys) if (obj[k] !== undefined) o[k] = obj[k]; return o; }

// Run async tasks with limited concurrency.
async function pool(items, limit, fn) {
  const out = new Array(items.length); let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx], idx); }
  });
  await Promise.all(workers);
  return out;
}

// 90 -> "1 h 30 min", 45 -> "45 min"
const dur = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${r} min`; };

module.exports = {
  TZ, sleep, clamp, round, haversineKm, osloOffsetMinutes, offsetString, osloDate, osloMinutes, osloInstant,
  addDays, daysBetween, weekday, WEEKDAYS, MONTHS, monthOf, hhmm, parseHHMM, fold, uid, pick, pool, dur
};
