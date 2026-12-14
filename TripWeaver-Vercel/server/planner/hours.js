'use strict';
// Opening hours from OpenStreetMap ("Mo-Fr 10:00-17:00; Sa,Su 11:00-16:00; Mo off") read for one date, so the
// planner can visit places while they are open. Covers the common forms: weekday ranges and lists, several
// time spans, spans past midnight, "off"/"closed", "24/7" and month ranges. Public holidays (PH) and anything
// unusual are ignored; when a value cannot be read at all, the hours count as unknown and nothing is assumed.
const U = require('../lib/util');
const { publicHoliday } = require('./words');

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function dayList(spec) {
  const out = new Set();
  for (const part of spec.split(',').map(x => x.trim()).filter(Boolean)) {
    const m = /^(Mo|Tu|We|Th|Fr|Sa|Su)(?:\s*-\s*(Mo|Tu|We|Th|Fr|Sa|Su))?$/.exec(part);
    if (!m) { if (/^PH$/.test(part)) continue; return null; }
    const a = DAYS.indexOf(m[1]), b = m[2] ? DAYS.indexOf(m[2]) : a;
    for (let i = a; ; i = (i + 1) % 7) { out.add(i); if (i === b) break; }
  }
  return out;
}
function monthList(spec) {
  const out = new Set();
  for (const part of spec.split(',').map(x => x.trim())) {
    const m = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s*-\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?$/.exec(part);
    if (!m) return null;
    const a = MONTHS.indexOf(m[1]), b = m[2] ? MONTHS.indexOf(m[2]) : a;
    for (let i = a; ; i = (i + 1) % 12) { out.add(i + 1); if (i === b) break; }
  }
  return out;
}
const mins = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

// Parse once: a list of rules { months, days, spans } in order; later rules replace earlier ones for their days.
const memo = new Map();
function parse(oh) {
  if (!oh || typeof oh !== 'string') return null;
  if (memo.has(oh)) return memo.get(oh);
  let rules = [];
  try {
    const text = oh.replace(/\s+/g, ' ').trim();
    if (/^24\/7$/.test(text)) rules = [{ days: new Set([0, 1, 2, 3, 4, 5, 6]), spans: [[0, 1440]] }];
    else {
      for (let seg of text.split(';').map(x => x.trim()).filter(Boolean)) {
        let months = null, dates = null;
        // exceptions on set dates ("Dec 24-25 off", "May 17 off", "Dec 31 10:00-14:00"): only for those days
        const dd = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2})(?:\s*-\s*(?:(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+)?(\d{1,2}))?(?::)?\s+/.exec(seg);
        if (dd) {
          const m1 = MONTHS.indexOf(dd[1]) + 1, m2 = dd[3] ? MONTHS.indexOf(dd[3]) + 1 : m1;
          const md = (m, d) => `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          dates = [md(m1, +dd[2]), md(m2, +(dd[4] || dd[2]))];
          seg = seg.slice(dd[0].length);
        }
        // holidays, school holidays, weeks and easter cannot be placed here: leave such rules out
        if (/\b(easter|SH|week|PH\s*[+-])\b/i.test(seg)) continue;
        const mm = dates ? null : /^((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s*-\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?(?:\s*,\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s*-\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?)*)(?::)?\s+/.exec(seg);
        if (mm) { months = monthList(mm[1]); seg = seg.slice(mm[0].length); if (!months) throw new Error('months'); }
        // one segment can hold several "days times" units: "Su-Th 14:00-22:00, Fr,Sa 14:00-02:30"
        const unit = /((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:\s*-\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))?\s*,?\s*)+)?\s*((?:\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}\+?\s*,?\s*)+|off|closed|24\/7)/gi;
        let m, any = false, rest = seg;
        while ((m = unit.exec(seg))) {
          any = true;
          const dayPart = (m[1] || '').replace(/,\s*$/, '').trim();
          if (dayPart && /^PH$/i.test(dayPart)) { // public holidays: their own rule, used on those days
            const t0 = m[2].toLowerCase();
            rules.push({ ph: true, months, dates, days: new Set([0, 1, 2, 3, 4, 5, 6]), spans: t0 === 'off' || t0 === 'closed' ? [] : [...m[2].matchAll(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g)].map(x => { const a = mins(x[1]); let b = mins(x[2]); if (b <= a) b += 1440; return [a, b]; }) });
            rest = rest.replace(m[0], ''); continue;
          }
          const days = dayPart ? dayList(dayPart.replace(/\s*,?\s*PH\s*,?/g, ',').replace(/^,|,$/g, '')) : new Set([0, 1, 2, 3, 4, 5, 6]);
          if (!days) throw new Error('days');
          const t = m[2].toLowerCase();
          const spans = t === 'off' || t === 'closed' ? [] : t === '24/7' ? [[0, 1440]]
            : [...m[2].matchAll(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g)].map(x => { const a = mins(x[1]); let b = mins(x[2]); if (b <= a) b += 1440; return [a, b]; });
          rules.push({ months, dates, days: dates && !dayPart ? new Set([0, 1, 2, 3, 4, 5, 6]) : days, spans });
          rest = rest.replace(m[0], '');
        }
        if (!any) throw new Error('segment');
        if (/\d{1,2}:\d{2}|sunrise|sunset/.test(rest)) throw new Error('unread times');
      }
    }
  } catch { rules = null; }
  if (rules && !rules.length) rules = null;
  memo.set(oh, rules);
  return rules;
}

// Open spans on a date in minutes after midnight (a span may run past 1440), [] when closed, or null when unknown.
function spansOn(oh, date) {
  const rules = parse(oh);
  if (!rules) return null;
  const wd = U.weekday(date), month = U.monthOf(date);
  let spans = null, matched = false;
  const md = date.slice(5);
  const holiday = !!publicHoliday(date);
  for (const r of rules) {
    if (r.ph && !holiday) continue;
    if (r.dates && (r.dates[0] <= r.dates[1] ? md < r.dates[0] || md > r.dates[1] : md < r.dates[0] && md > r.dates[1])) continue;
    if (r.months && !r.months.has(month)) continue;
    if (!r.days.has(wd)) continue;
    spans = r.spans; matched = true;
  }
  // a day no rule names is closed (OSM's rule), unless every rule is for other months
  if (!matched) return rules.some(r => !r.ph && !r.dates && (!r.months || r.months.has(month))) ? [] : null;
  return spans;
}

// Fit a visit of `dur` minutes starting no earlier than `from` into the open spans; latest start allowed `until`.
// Returns { start } or { closed: true } / { tooShort: true, spans } or null when the hours are unknown.
function fit(oh, date, from, dur, until = 1440 * 2) {
  const spans = spansOn(oh, date);
  if (spans == null) return null;
  if (!spans.length) return { closed: true };
  for (const [a, b] of spans) {
    const s = Math.max(from, a);
    if (s + dur <= b && s <= until) return { start: s, span: [a, b] };
  }
  return { tooShort: true, spans };
}

const hm = m => U.hhmm(m % 1440);
const describe = spans => (spans == null ? null : !spans.length ? 'closed' : spans.some(([a, b]) => a <= 0 && b >= 1440) ? 'open all day' : spans.map(([a, b]) => `${hm(a)}–${b > 1440 ? hm(b) + ' (after midnight)' : hm(b)}`).join(' and '));

module.exports = { parse, spansOn, fit, describe };
