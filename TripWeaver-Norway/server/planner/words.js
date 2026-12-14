'use strict';
// Words the built-in planner reads in English and Norwegian: numbers, months, weekdays, holidays and
// relative dates. Kept apart from parse.js so the patterns can be tested on their own.
const U = require('../lib/util');
const { realDate } = require('../lib/validate');

// \b treats æ, ø and å as non-letters, so word edges are spelled out
const L = '(?<![a-z0-9æøåéü])';
const R = '(?![a-z0-9æøåéü])';

const NUM_EN = { one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, twenty: 20, couple: 2 };
const NUM_NO = { en: 1, ei: 1, ett: 1, et: 1, 'én': 1, to: 2, tre: 3, fire: 4, fem: 5, seks: 6, sju: 7, syv: 7, 'åtte': 8, ni: 9, ti: 10, elleve: 11, tolv: 12, tretten: 13, fjorten: 14, femten: 15, seksten: 16, tjue: 20 };
const EN_NUM = '(\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|twenty)';
const NO_NUM = '(\\d{1,3}|en|ei|ett|et|én|to|tre|fire|fem|seks|sju|syv|åtte|ni|ti|elleve|tolv|tretten|fjorten|femten|seksten|tjue)';
const num = s => {
  if (s == null) return null;
  const t = String(s).toLowerCase().trim();
  if (/^\d+$/.test(t)) return Number(t);
  return NUM_EN[t] ?? NUM_NO[t] ?? null;
};

// English and Norwegian month names and short forms ("des.", "okt", "mars")
const MONTH = `(jan(?:uary|uar)?|feb(?:ruary|ruar)?|mar(?:ch|s)?|apr(?:il)?|ma[iy]|jun[ei]?|jul[iy]?|aug(?:ust)?|sept?(?:ember)?|o[ck]t(?:ober)?|nov(?:ember)?|de[cs](?:ember)?)\\.?${R}`;
const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'ma', 'jun', 'jul', 'aug', 'sep', 'o', 'nov', 'de'];
function monthIdx(s) {
  const t = String(s).toLowerCase();
  if (/^ma[iy]/.test(t)) return 5;
  if (/^mar/.test(t)) return 3;
  if (/^o[ck]t/.test(t)) return 10;
  if (/^de[cs]/.test(t)) return 12;
  const i = MONTH_KEYS.findIndex(k => k.length === 3 && t.startsWith(k));
  return i >= 0 ? i + 1 : null;
}

const WEEKDAY_WORDS = [['monday', 'mandag'], ['tuesday', 'tirsdag'], ['wednesday', 'onsdag'], ['thursday', 'torsdag'], ['friday', 'fredag'], ['saturday', 'lørdag'], ['sunday', 'søndag']];
const WEEKDAY = `(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mandag|tirsdag|onsdag|torsdag|fredag|lørdag|søndag)(?:en|s)?${R}`;
const weekdayIdx = w => { const t = String(w).toLowerCase(); return WEEKDAY_WORDS.findIndex(pair => pair.some(x => t.startsWith(x))); };

const pad = n => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

// The next time a day and month comes round (this year, or next year once it has passed).
// Returns { date } or { invalid } for a day that does not exist (31 June, 30 February).
function nextDate(month, day, today, year = null) {
  if (year) {
    const s = ymd(year, month, day);
    if (!realDate(s)) return { invalid: true, text: `${day} ${U.MONTHS[month - 1]} ${year}` };
    return s < today ? { past: true, date: s } : { date: s };
  }
  let y = Number(today.slice(0, 4));
  if (!realDate(ymd(y, month, day)) && !realDate(ymd(y + 1, month, day))) return { invalid: true, text: `${day} ${U.MONTHS[month - 1]}` };
  let s = ymd(y, month, day);
  // 29 February only exists in leap years: take the next one that has it
  while ((!realDate(s) || s < today) && y < Number(today.slice(0, 4)) + 8) { y++; s = ymd(y, month, day); }
  return { date: s };
}

// Easter Sunday (Gregorian calendar), for "i påsken" and "over Easter"
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(y, month, day);
}
// Monday of an ISO week (school holidays are set by week number in Norway)
function isoWeekMonday(y, w) {
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const mon = new Date(jan4); mon.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7) + (w - 1) * 7);
  return mon.toISOString().slice(0, 10);
}

// Holidays and school breaks: where they start and how long they usually last.
const HOLIDAYS = [
  { re: new RegExp(`${L}(christmas eve|julaften)${R}`), label: 'Christmas Eve', at: y => ymd(y, 12, 24), days: 3 },
  { re: new RegExp(`${L}(romjul(?:a|en)?|between christmas and new year)${R}`), label: 'the days between Christmas and New Year', at: y => ymd(y, 12, 27), days: 4 },
  { re: new RegExp(`${L}(new year'?s?(?: eve)?|nyttår(?:saften|sfeiring)?|nyttårsaften)${R}`), label: 'New Year', at: y => ymd(y, 12, 30), days: 3 },
  { re: new RegExp(`${L}(?:at|over|during|for|around|i|over|rundt|til|i løpet av)\\s+(?:the\\s+)?(christmas|xmas|jul(?:a|en|ehelga|ehøytiden)?)${R}(?!\\s*(market|fair|marked))`), label: 'Christmas', at: y => ymd(y, 12, 22), days: 4 },
  { re: new RegExp(`${L}(easter|påske(?:n|ferien|uka)?)${R}`), label: 'Easter', at: y => U.addDays(easter(y), -3), days: 5 },
  { re: new RegExp(`${L}(whitsun|pentecost|pinse(?:n|helga)?)${R}`), label: 'Whitsun', at: y => U.addDays(easter(y), 48), days: 3 },
  { re: new RegExp(`${L}(ascension day|kristi himmelfart)${R}`), label: 'Ascension Day', at: y => U.addDays(easter(y), 39), days: 4 },
  { re: new RegExp(`${L}(17\\.? mai|17(?:th)? (?:of )?may|may 17(?:th)?|constitution day|nasjonaldagen)${R}`), label: 'Constitution Day (17 May)', at: y => ymd(y, 5, 16), days: 3 },
  { re: new RegExp(`${L}(vinterferie(?:n)?|winter (?:school )?holidays?|winter break)${R}`), label: 'the winter school holiday (week 8; some counties use week 9)', at: y => isoWeekMonday(y, 8), days: 5 },
  { re: new RegExp(`${L}(høstferie(?:n)?|autumn (?:school )?holidays?|autumn break)${R}`), label: 'the autumn school holiday (week 40)', at: y => isoWeekMonday(y, 40), days: 5 },
  { re: new RegExp(`${L}(fellesferie(?:n)?|sommerferie(?:n)?|summer holidays?)${R}`), label: 'the summer holiday (fellesferien, July)', at: y => isoWeekMonday(y, 28), days: 7 }
];
function holiday(t, today) {
  for (const h of HOLIDAYS) {
    if (!h.re.test(t)) continue;
    let y = Number(today.slice(0, 4));
    let start = h.at(y);
    if (start < today) start = h.at(++y);
    return { start, days: h.days, label: h.label };
  }
  return null;
}

// Norwegian public holidays (shops, museums and many restaurants close or keep short hours)
function publicHoliday(date) {
  const y = Number(date.slice(0, 4)), md = date.slice(5);
  const fixed = { '01-01': 'New Year’s Day', '05-01': 'Labour Day', '05-17': 'Constitution Day', '12-25': 'Christmas Day', '12-26': 'Boxing Day' };
  if (fixed[md]) return fixed[md];
  const e = easter(y);
  const moving = { [U.addDays(e, -3)]: 'Maundy Thursday', [U.addDays(e, -2)]: 'Good Friday', [e]: 'Easter Sunday', [U.addDays(e, 1)]: 'Easter Monday', [U.addDays(e, 39)]: 'Ascension Day', [U.addDays(e, 49)]: 'Whit Sunday', [U.addDays(e, 50)]: 'Whit Monday' };
  return moving[date] || null;
}
// Days when most things close early: Christmas Eve and New Year's Eve
const halfHoliday = date => ({ '12-24': 'Christmas Eve', '12-31': 'New Year’s Eve' })[date.slice(5)] || null;

module.exports = { publicHoliday, halfHoliday, L, R, NUM_EN, NUM_NO, EN_NUM, NO_NUM, num, MONTH, monthIdx, WEEKDAY, WEEKDAY_WORDS, weekdayIdx, nextDate, easter, isoWeekMonday, holiday, ymd };
