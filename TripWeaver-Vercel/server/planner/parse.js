'use strict';
// Turns a free-text trip request, in English or Norwegian, into a structured TripSpec.
// The built-in parser works offline; when an AI model is configured, engine.js asks it first
// and passes its answer through normalizeSpec() so both paths produce the same shape.
// Whatever the parser assumes or corrects goes into spec.notes, so the traveller is told.
const U = require('../lib/util');
const V = require('../lib/validate');
const { DESTINATIONS, byId: DEST } = require('./destinations');
const { ACTIVITIES, byId: ACT, seasonCheck } = require('./catalog');
const { cleanVenue } = require('./custom');
const originMod = require('./origin');
const { L, R, EN_NUM, NO_NUM, num, MONTH, monthIdx, WEEKDAY, weekdayIdx, nextDate, holiday } = require('./words');

const escRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Activities are matched from most to least specific, so "water skiing" is not also "skiing".
const PRIORITY = ['northern-lights', 'midnight-sun', 'dog-sledding', 'whale-watching', 'king-crab', 'snowmobile', 'reindeer', 'scenic-train',
  'coastal-voyage', 'fjord-cruise', 'rib-safari', 'scuba-diving', 'water-skiing', 'cross-country', 'snowshoeing', 'skiing', 'glacier',
  'via-ferrata', 'rafting', 'kayaking', 'tasting', 'ice-hotel', 'christmas-market', 'bowling', 'sauna', 'spa', 'swimming', 'cycling', 'fishing', 'golf', 'zoo',
  'beach', 'wildlife', 'concert', 'church', 'museum', 'viewpoint', 'sightseeing', 'shopping', 'cafe', 'bar', 'lunch', 'dinner', 'walk', 'hiking'];

const CUISINES = [
  [/bruschetta|pasta|pizza|italian|risotto|italiensk/i, 'italian'], [/seafood|fish|shellfish|oyster|lobster|king crab dinner|sjømat|fisk|skalldyr|østers|hummer/i, 'seafood'],
  [/sushi|japanese|ramen|japansk/i, 'japanese'], [/tapas|spanish|spansk/i, 'spanish'], [/steak|biff/i, 'steak_house'], [/burger/i, 'burger'],
  [/norwegian|local food|nordic|traditional|norsk mat|lokal mat|tradisjonsmat|husmannskost/i, 'regional'], [/indian|curry|indisk/i, 'indian'], [/thai/i, 'thai'], [/french|bistro|fransk/i, 'french'],
  [/vegetarian|vegan|vegetar/i, 'vegetarian']
];

// Lower case, one kind of dash and space, so the patterns stay simple
function prep(text) {
  return String(text || '').toLowerCase()
    .replace(/[‒-―−]/g, '-').replace(/[   ]/g, ' ').replace(/[’`´]/g, "'")
    .replace(/\s+/g, ' ').trim();
}

// Sentences, without breaking at "17. desember", "kl. 9" or "ca. 2000"
function sentences(text) {
  return String(text).replace(/\s+/g, ' ')
    .split(/(?<=[!?;])\s+|(?<=(?<![\d]|\b(?:kl|ca|nr|bl\.a|f\.eks|dvs|osv|st|mr|mrs|dr|approx))\.)\s+|\n+/i)
    .map(s => s.trim()).filter(Boolean);
}

// ---------------------------------------------------------------- where from, where to
const ORIGIN_WORDS = '(?:from|leaving|departing|starting in|live in|living in|based in|home in|flying in from|coming from|fra|reiser fra|drar fra|starter i|bor i|med utgangspunkt i|hjemme i|kommer fra)';
const ORIGIN_BEFORE = new RegExp(`${ORIGIN_WORDS}$`);
const foldWords = s => ' ' + U.fold(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' ';

// "from Oslo", "we live in Trondheim", "med utgangspunkt i Bergen": where the trip starts, not a place to visit
function findOrigin(text) {
  const f = foldWords(text);
  for (const d of DESTINATIONS) for (const a of [d.name, ...d.aliases]) {
    const k = U.fold(a).replace(/[^a-z0-9 ]/g, ' ');
    if (k.length > 2 && new RegExp(`\\b${U.fold(ORIGIN_WORDS).replace(/[^a-z0-9 ()?:|]/g, '')} ${escRe(k)} `).test(f)) return d.id;
  }
  return null;
}

function findDestinations(text, origin = null) {
  const f = foldWords(text);
  const hits = [];
  const originFold = new RegExp(`${U.fold(ORIGIN_WORDS).replace(/[^a-z0-9 ()?:|]/g, '')}$`);
  for (const d of DESTINATIONS) {
    let best = -1;
    for (const a of [d.name, ...d.aliases]) {
      const k = ' ' + U.fold(a).replace(/[^a-z0-9 ]/g, ' ') + ' ';
      let i = f.indexOf(k);
      // skip a mention that only says where the trip starts
      while (i >= 0 && d.id === origin && originFold.test(f.slice(0, i).trimEnd())) i = f.indexOf(k, i + 1);
      if (i >= 0 && (best < 0 || i < best)) best = i;
    }
    if (best >= 0) hits.push({ id: d.id, at: best });
  }
  hits.sort((a, b) => a.at - b.at);
  // "3 nights in Tromsø", "tre netter i Tromsø", "Tromsø for 3 nights", "Lofoten i fire dager"
  const t = U.fold(prep(text));
  const allNames = DESTINATIONS.flatMap(d => [d.name, ...d.aliases]).map(a => escRe(U.fold(a))).join('|');
  return hits.map(h => {
    const d = DEST[h.id];
    let nights = null;
    for (const a of [d.name, ...d.aliases]) {
      const k = escRe(U.fold(a));
      const n = `(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|en|ei|ett|to|tre|fire|fem|seks|sju|syv|atte|ni|ti)`;
      const before = new RegExp(`${n}\\s+(nights?|days?|netter|natt|dager|dag|dogn)\\s+(?:in|at|on|i|pa|paa)\\s+${k}\\b`).exec(t);
      const after = before ? null : new RegExp(`\\b${k}\\s+(?:for\\s+|i\\s+)?${n}\\s+(nights?|days?|netter|natt|dager|dogn)\\b`).exec(t);
      const m = before || after;
      // "four days in Bergen and Flåm" is the whole trip, not the nights in Bergen
      const listed = before && new RegExp(`^\\s*(?:and|og|&|,|\\+)\\s*(?:${allNames})\\b`).test(t.slice(before.index + before[0].length));
      if (m && !listed) { const v = num(m[1] === 'atte' ? 'åtte' : m[1]); if (v) { nights = v - (/^(day|dag|dogn)/.test(m[2]) ? 1 : 0); if (nights < 1) nights = null; } break; }
    }
    return { id: h.id, nights };
  });
}

function destIn(snippet) {
  const f = foldWords(snippet || '');
  const found = new Set();
  for (const d of DESTINATIONS) for (const a of [d.name, ...d.aliases]) {
    const k = ' ' + U.fold(a).replace(/[^a-z0-9 ]/g, ' ') + ' ';
    if (k.trim().length > 2 && f.includes(k)) { found.add(d.id); break; }
  }
  // "Bergen, Tromsø and Oslo with museums": the museums belong to none of them in particular
  return found.size === 1 ? [...found][0] : null;
}

// ---------------------------------------------------------------- how long
// Returns { days, nights, dayTrip, weeks, explicit } from "4 days", "tre netter", "en uke", "a long weekend", "dagstur".
function findDuration(raw) {
  const t = prep(raw);
  const out = { days: null, nights: null, dayTrip: false, explicit: false, text: null };
  out.dayTrip = new RegExp(`(?<![a-z0-9æøåéü-])(?<!\\d[- ])(day[- ]?trips?|day out|same[- ]day (trip|return)|dagstur|endagstur|dagsutflukt|dagsturen|tur for en dag)${R}`).test(t);
  // "3 days", "a day", "4-day", "fire dager", "4 dagers", "to døgn"
  const notWhen = '(?<!\\b(?:in|om|within|innen|after|etter|about in) )';
  const dayRe = [new RegExp(`${notWhen}${L}(${EN_NUM.slice(1, -1)}|a|an)[- ](day|days|night|nights)${R}`), new RegExp(`${notWhen}${L}${NO_NUM}\\s?-?\\s?(dager|dagers|døgn|dag|netter|netters|natt|overnattinger|overnatting)${R}`)];
  let best = null;
  for (const re of dayRe) {
    const g = new RegExp(re.source, 'g'); let m;
    while ((m = g.exec(t))) {
      const n = num(m[1]); if (!n) continue;
      // "en dag" inside "en dagstur" is the day trip itself; "a day in Bergen" is one day
      if (/^(day|dag)/.test(m[2]) && /^(trip|tur|s?utflukt)/.test(t.slice(m.index + m[0].length).trimStart()) && n === 1) continue;
      if (/day trip|dagstur/.test(t.slice(m.index, m.index + m[0].length + 6)) && n === 1) continue;
      if (!best || m.index < best.at) best = { at: m.index, n, unit: m[2] };
    }
  }
  if (best) {
    const night = /night|natt|nett|overnatt/.test(best.unit);
    out.explicit = true;
    out.nights = night ? best.n : null;
    out.days = night ? best.n + 1 : best.n;
    out.text = night ? `${best.n} night${best.n > 1 ? 's' : ''}` : `${best.n} day${best.n > 1 ? 's' : ''}`;
    return out;
  }
  // weeks: "a week", "two weeks", "ei uke", "to uker", "a fortnight"
  // a describing word may sit in between: "en rolig uke", "a quiet week", "to fine uker"
  const ADJ = '(?:(?:rolig|rolige|fin|fine|lang|lange|kort|aktiv|aktive|deilig|deilige|herlig|avslappende|quiet|relaxing|relaxed|lazy|long|short|busy|active|whole|full|hel|hele)\\s+)?';
  let m = new RegExp(`${notWhen}${L}(${EN_NUM.slice(1, -1)}|a|one|en|ei|ett|én|to|tre|fire|\\d)\\s?-?\\s?${ADJ}(weeks?|uker?|ukers)${R}`).exec(t);
  if (m) { const n = num(m[1]) || 1; out.days = n * 7; out.explicit = true; out.weeks = n; out.text = `${n} week${n > 1 ? 's' : ''}`; return out; }
  if (/\b(week-?long|fortnight)\b/.test(t)) { out.days = /fortnight/.test(t) ? 14 : 7; out.explicit = true; out.text = /fortnight/.test(t) ? '2 weeks' : '1 week'; return out; }
  if (new RegExp(`${L}(long weekend|langhelg|forlenget helg|langweekend)${R}`).test(t)) { out.days = 4; out.text = 'a long weekend'; return out; }
  if (new RegExp(`${L}(weekend|helg|helgetur|weekendtur)${R}`).test(t) && !new RegExp(`${L}(this weekend|next weekend|i helgen|til helgen|denne helgen|neste helg|kommende helg)${R}`).test(t)) { out.days = 3; out.text = 'a weekend'; return out; }
  if (new RegExp(`${L}(this weekend|next weekend|i helgen|til helgen|denne helgen|neste helg|kommende helg)${R}`).test(t)) { out.days = 3; out.text = 'a weekend'; out.weekend = true; return out; }
  if (out.dayTrip) { out.days = 1; out.text = 'a day trip'; }
  return out;
}
const findDays = text => findDuration(text).days;

// ---------------------------------------------------------------- when
// Returns { start, days, approximate, label } and adds notes for dates that cannot be used.
function findDates(raw, today, notes = []) {
  const t = prep(raw);
  const use = (r, label) => {
    if (r.invalid) { notes.push(`${r.text[0].toUpperCase() + r.text.slice(1)} does not exist in the calendar, so that date was not used.`); return null; }
    if (r.past) { notes.push(`${label || r.date} has already passed, so that date was not used.`); return null; }
    return r.date;
  };
  const D = '(\\d{1,2})(?:st|nd|rd|th|\\.)?';
  // "3 to 7 December", "3.-7. desember", "fra 17. til 20. des", "17-20 dec"
  let m = new RegExp(`${L}(?:from |fra |between |mellom )?${D}\\s*(?:-|to|until|till|til|og|and)\\s*${D}\\s+(?:of\\s+)?${MONTH}(?:\\s+(20\\d\\d))?`).exec(t);
  if (m) {
    const mo = monthIdx(m[3]), y = m[4] ? +m[4] : null;
    const a = use(nextDate(mo, +m[1], today, y)), b = a && nextDate(mo, +m[2], a, y || Number(a.slice(0, 4)));
    if (a && b?.date) return { start: a, days: Math.max(1, U.daysBetween(a, b.date) + 1) };
    if (a) return { start: a };
  }
  // "December 3-7", "dec 3 to 7"
  m = new RegExp(`${L}${MONTH}\\s+${D}\\s*(?:-|to|until|til)\\s*${D}${R}`).exec(t);
  if (m) {
    const mo = monthIdx(m[1]);
    const a = use(nextDate(mo, +m[2], today)), b = a && nextDate(mo, +m[3], a, Number(a.slice(0, 4)));
    if (a && b?.date) return { start: a, days: Math.max(1, U.daysBetween(a, b.date) + 1) };
    if (a) return { start: a };
  }
  // "from 28 December to 2 January", "fra 17. desember til 3. januar"
  m = new RegExp(`${L}(?:from |fra )?${D}\\s+(?:of\\s+)?${MONTH}\\s*(?:-|to|until|til)\\s*${D}\\s+(?:of\\s+)?${MONTH}`).exec(t);
  if (m) {
    const a = use(nextDate(monthIdx(m[2]), +m[1], today));
    if (a) { const b = nextDate(monthIdx(m[4]), +m[3], a); return b.date ? { start: a, days: Math.max(1, U.daysBetween(a, b.date) + 1) } : { start: a }; }
  }
  // numbers: "17.12-20.12", "17/12-20/12", "17.-20.12"
  m = new RegExp(`(?<!kl\\.? ?|klokka |klokken )${L}(\\d{1,2})[./](\\d{2})?\\.?\\s*-\\s*(\\d{1,2})[./](\\d{2})(?:[./](\\d{2,4}))?${R}`).exec(t);
  if (m && +(m[2] || m[4]) >= 1 && +(m[2] || m[4]) <= 12 && +m[4] >= 1 && +m[4] <= 12) {
    const y = m[5] ? (m[5].length === 2 ? 2000 + +m[5] : +m[5]) : null;
    const a = use(nextDate(+(m[2] || m[4]), +m[1], today, y));
    if (a) { const b = nextDate(+m[4], +m[3], a, Number(a.slice(0, 4))); return b.date ? { start: a, days: Math.max(1, U.daysBetween(a, b.date) + 1) } : { start: a }; }
  }
  // one day: ISO "2026-12-17"
  m = /\b(20\d\d)-(\d{2})-(\d{2})\b/.exec(t);
  if (m) { const a = use(nextDate(+m[2], +m[3], today, +m[1]), `${m[0]}`); if (a) return { start: a }; }
  // "3 December", "the 3rd of December", "17. desember", "den 17. des"
  m = new RegExp(`${L}(?:on |from |starting |arriving |leaving |fra |den |på )?(?:the )?${D}\\s+(?:of\\s+)?${MONTH}(?:\\s+(20\\d\\d))?`).exec(t);
  if (m) { const a = use(nextDate(monthIdx(m[2]), +m[1], today, m[3] ? +m[3] : null)); if (a) return { start: a }; }
  // "December 3", "dec 3rd"
  m = new RegExp(`${L}(?:on |from |starting |arriving )?${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?${R}(?!\\s*(?:days?|nights?|people|persons|of us|kr|nok))`).exec(t);
  if (m) { const a = use(nextDate(monthIdx(m[1]), +m[2], today)); if (a) return { start: a }; }
  // "17.12", "17/12", "17.12.2026" (day first); not a time such as "kl. 17.15"
  m = new RegExp(`(?<!kl\\.? ?|klokka |klokken |at |before |after |før |etter |fra kl\\.? ?)${L}(\\d{1,2})[./](\\d{2})(?:[./](\\d{2,4}))?${R}`).exec(t);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1) {
    const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : null;
    const a = use(nextDate(+m[2], +m[1], today, y)); if (a) return { start: a };
  }
  // holidays and school breaks
  const h = holiday(t, today);
  if (h) return { start: h.start, days: h.days, approximate: true, label: h.label };
  if (new RegExp(`${L}(day after tomorrow|i overmorgen)${R}`).test(t)) return { start: U.addDays(today, 2) };
  if (new RegExp(`${L}(tomorrow|i morgen|imorgen)${R}`).test(t)) return { start: U.addDays(today, 1) };
  const wd = U.weekday(today);
  if (new RegExp(`${L}(next weekend|neste helg)${R}`).test(t)) return { start: U.addDays(today, ((4 - wd + 7) % 7) + 7), label: 'next weekend' };
  if (new RegExp(`${L}(this weekend|i helgen|til helgen|denne helgen|kommende helg)${R}`).test(t)) return { start: U.addDays(today, Math.max(0, 4 - wd)), label: 'this weekend' };
  if (new RegExp(`${L}(next week|neste uke)${R}`).test(t)) return { start: U.addDays(today, 7 - wd) };
  m = new RegExp(`${L}(?:in|om)\\s+(${EN_NUM.slice(1, -1)}|a|an|en|ei|to|tre|fire|fem|seks)\\s+(days?|weeks?|months?|dager|uker?|måned(?:er)?)${R}`).exec(t);
  if (m) {
    const n = num(m[1]) || 1;
    const k = /week|uke/.test(m[2]) ? 7 : /month|måned/.test(m[2]) ? 30 : 1;
    if (n * k >= 1 && n * k <= 400) return { start: U.addDays(today, n * k) };
  }
  // "leaving on Friday", "fra fredag", "next Friday", "neste fredag": a weekday as the start (a bare weekday belongs to an activity)
  m = new RegExp(`${L}(?:from|leaving(?: on)?|departing(?: on)?|starting(?: on)?|arriving(?: on)?|next|this coming|fra|neste|drar(?: på)?|reiser(?: på)?|kommende)\\s+${WEEKDAY}`).exec(t);
  if (m) {
    const target = weekdayIdx(m[1]);
    let add = ((target - wd + 7) % 7) || 7;
    if (/next|neste/.test(m[0]) && add < 3) add += 7;
    return { start: U.addDays(today, add) };
  }
  // a month: "in December", "i desember", "late January", "i slutten av mars"
  m = null;
  for (const x of t.matchAll(new RegExp(`${L}(in|during|for|i|in the|til)\\s+(?:(early|mid|late|the beginning of|the middle of|the end of|beginning of|middle of|end of|begynnelsen av|starten av|midten av|slutten av)\\s+)?${MONTH}`, 'g'))) {
    if (/^(i|til)$/.test(x[1]) && /^(may|march|june|july|january|february|october|december)$/.test(x[3])) continue;
    m = [x[0], x[2], x[3]]; break;
  }
  m = m || new RegExp(`${L}(early|mid|late|tidlig i|midt i|sent i|medio|primo|ultimo|slutten av|midten av|begynnelsen av|starten av)[- ]${MONTH}`).exec(t);
  if (m) {
    const mo = monthIdx(m[2]);
    const p = m[1] || '';
    const part = /late|end|slutten|sent|ultimo/.test(p) ? 20 : /mid|middle|midten|midt|medio/.test(p) ? 12 : 3;
    let start = nextDate(mo, part, today).date;
    // the month we are in: the part of it still ahead, not next year
    if (mo === U.monthOf(today)) {
      const here = `${today.slice(0, 8)}${String(part).padStart(2, '0')}`;
      const soon = U.daysBetween(today, here) >= 3 ? here : U.addDays(today, 7);
      if (U.monthOf(soon) === mo) start = soon;
      else if (U.monthOf(U.addDays(today, 3)) === mo) start = U.addDays(today, 3);
    } else if (U.daysBetween(today, start) < 3) start = U.addDays(today, 7);
    return { start, approximate: true };
  }
  return {};
}

// ---------------------------------------------------------------- who
// Returns { count, adults, children, text } or null.
const UNITS_NOT_PEOPLE = '(?:days?|nights?|hours?|weeks?|months?|nok|kr|kroner|eur|euro|euros|€|\\$|usd|dollars?|dager|dag|døgn|netter|natt|timer|time|uker|uke|måneder|km|mil|minutes?|minutter|stjerner|stars|o\'clock)';
function findTravelers(raw) {
  const t = prep(raw);
  const N = `(${EN_NUM.slice(1, -1)}|${NO_NUM.slice(1, -1)})`;
  const pick = re => { const m = re.exec(t); return m ? num(m[1]) : null; };
  // adults and children, added up: "2 adults and 2 kids", "to voksne og tre barn"
  const adults = pick(new RegExp(`${L}${N}\\s+(adults?|grown-?ups|voksne|voksen)${R}`));
  const kids = pick(new RegExp(`${L}${N}\\s+(children|child|kids|kid|teens|teenagers|toddlers|babies|infants|barn|unger|ungdommer|tenåringer|småbarn|babyer|gutter|jenter)${R}`));
  if (adults && kids) return { count: adults + kids, adults, children: kids, text: `${adults} adult${adults > 1 ? 's' : ''} and ${kids} ${kids > 1 ? 'children' : 'child'}` };
  // a stated group: "family of four", "familie på fem", "vi er tre", "group of 6", "oss to"
  let n = pick(new RegExp(`${L}(?:family of|group of|party of|familie på|gruppe på|følge på|gjeng på)\\s+${N}${R}`));
  if (n && n <= 30) return { count: n, text: null };
  n = pick(new RegExp(`${L}(?:me and|myself and|jeg og|meg og|with|med)\\s+${N}\\s+(friends|venner|venninner|kompiser|kolleger|kollegaer|others|andre)${R}`));
  if (n) return { count: n + 1, text: `you and ${n} other${n > 1 ? 's' : ''}` };
  n = pick(new RegExp(`${L}(?:vi er|vi blir|we are|we're|there are|there will be|oss|vi)\\s+${N}${R}(?!\\s*${UNITS_NOT_PEOPLE}${R})(?!\\s*(?:familie|family|gruppe|group|gjeng|par|couple|vennegjeng))`));
  if (n && n <= 30) return { count: n, text: null };
  n = pick(new RegExp(`${L}${N}\\s+(people|persons|person|adults|travell?ers|of us|friends|guests|pax|personer|pers\\.?|stk|reisende|gjester|venner|venninner|kompiser|kolleger|kollegaer|deltakere)${R}`));
  if (n) return { count: n, adults: null, children: kids || null, text: null };
  if (adults) return { count: adults, adults, text: null };
  // "me, my wife and our two kids", "meg og kona", "with my partner"
  const partner = new RegExp(`${L}(my|with my|me and my|meg og|jeg og|med) (wife|husband|partner|girlfriend|boyfriend|fianc[ée]e?|kona|konen|kone|mannen|mann|samboeren|samboer|kjæresten|kjæreste|forloveden|partneren|venninna|venninnen|kompisen|vennen)${R}`).test(t);
  if (kids && (partner || new RegExp(`${L}(we|our|vi|våre|vår|meg|jeg|i|my)${R}`).test(t))) return { count: kids + (partner ? 2 : 1), children: kids, text: `${partner ? 2 : 1} adult${partner ? 's' : ''} and ${kids} ${kids > 1 ? 'children' : 'child'}` };
  // "for 4", "for fire" (not "for 3 nights", "for 3 netter")
  n = pick(new RegExp(`${L}for\\s+${N}${R}(?!\\s*${UNITS_NOT_PEOPLE}${R})(?!\\s*[-/.:]\\s*\\d)`));
  if (n && n <= 12) return { count: n, text: null };
  if (partner || new RegExp(`${L}(couple|honeymoon|romantic|kjæresteferie|kjærestetur|bryllupsreise|romantisk|parferie|par-tur|vi to|oss to)${R}`).test(t)) return { count: 2, text: null };
  if (new RegExp(`${L}(solo|alone|by myself|just me|on my own|alene|aleine|bare meg|på egen hånd|for meg selv)${R}`).test(t)) return { count: 1, text: null };
  return null;
}

// ---------------------------------------------------------------- money
const CURRENCY_WORDS = [[/€|eur|euros?/, 'EUR'], [/\$|usd|dollars?/, 'USD'], [/£|gbp|pounds?/, 'GBP'], [/sek|swedish|svenske/, 'SEK'], [/dkk|danish|danske/, 'DKK'], [/nok|kr\b|kroner|krone|,-/, 'NOK']];
// Returns { amount, currency, perPerson } or null: "under 20 000 kr", "maks 15k", "budsjett på 2000 euro", "€2,000", "5000 kr per person"
function findBudget(raw) {
  // thousands written with spaces, dots or commas: "20 000", "20.000", "20,000"
  const t = prep(raw).replace(/(\d)[ .,](\d{3})(?!\d)/g, '$1$2').replace(/(\d)[ .,](\d{3})(?!\d)/g, '$1$2');
  const KEY = '(?:below|under|less than|max(?:imum)?|budget(?:\\s+(?:of|is|around|about))?|up to|no more than|within|around|about|total(?:\\s+of)?|cost(?:s)?(?:\\s+below)?|maks(?:imalt)?|budsjett(?:et)?(?:\\s+(?:på|er|rundt|omtrent|ca\\.?))?|inntil|ikke mer enn|ikke over|rundt|omtrent|cirka|ca\\.?|totalt|til sammen|høyst|opp til)';
  const AMT = '(\\d+(?:[.,]\\d+)?)\\s*(k\\b|tusen\\b|000\\b|mill(?:ion)?\\b)?';
  const CUR = '(nok|kr\\.?|kroner|,-|eur|euros?|euro|usd|dollars?|gbp|pounds?|sek|dkk|svenske kroner|danske kroner)?';
  const NOT_MONEY = /^\s*(km|kilomet|mil\b|m\b|meter|metres?|people|persons?|personer|hours?|timer?|minutes?|min\b|days?|dager|nights?|netter|°|grader|degrees|stars?|stjerner|%|percent|prosent|kg|travell?ers|reisende)/;
  let m = null;
  for (const x of t.matchAll(new RegExp(`${KEY}\\s*(€|\\$|£|nok|eur|usd|gbp|sek|kr\\.?)?\\s*${AMT}\\s*${CUR}`, 'g'))) {
    if (!x[1] && !x[4] && NOT_MONEY.test(t.slice(x.index + x[0].length))) continue;
    m = x; break;
  }
  let amount, cur, at;
  if (m) { amount = parseFloat(m[2].replace(',', '.')); if (m[3]) amount *= /^k|tusen|000/.test(m[3]) ? 1000 : 1e6; cur = (m[1] || '') + ' ' + (m[4] || ''); at = m.index + m[0].length; }
  else {
    m = /(€|\$|£)\s*(\d+(?:[.,]\d+)?)\s*(k\b)?/.exec(t) || new RegExp(`${AMT}\\s*(nok|kr\\b|kr\\.|kroner|,-|eur|euros?|euro|usd|dollars?|gbp|pounds?)`).exec(t);
    if (!m) return null;
    if (/^[€$£]/.test(m[0])) { amount = parseFloat(m[2].replace(',', '.')); if (m[3]) amount *= 1000; cur = m[1]; }
    else { amount = parseFloat(m[1].replace(',', '.')); if (m[2]) amount *= /^k|tusen|000/.test(m[2]) ? 1000 : 1e6; cur = m[3]; }
    at = m.index + m[0].length;
  }
  if (!Number.isFinite(amount)) return null;
  const sign = m && t.slice(Math.max(0, m.index - 2), m.index + m[0].length).match(/-\s*\d/);
  if (sign || /(?:^|\s)-\s*\d/.test(t.slice(m.index, m.index + m[0].length))) return { invalid: true };
  if (amount < 50) return null;
  let currency = 'NOK';
  for (const [r, c] of CURRENCY_WORDS) if (r.test(cur || '')) { currency = c; break; }
  const after = t.slice(at, at + 24);
  const perPerson = /^\s*(per person|per pers\.?|pr\.? person|pr\.? pers\.?|each|a head|per head|pp\b|hver|på hver|per stykk|pr\. stk)/.test(after);
  return { amount: Math.round(amount), currency, perPerson };
}

// ---------------------------------------------------------------- how
function clock(h, mm, ampm) {
  let hh = +h;
  if (/p/.test(ampm || '') && hh < 12) hh += 12;
  return hh * 60 + (+(mm || 0));
}
function findPrefs(raw) {
  const t = prep(raw);
  const p = {};
  const T = '(?:kl\\.?\\s*|klokka\\s*|klokken\\s*)?(\\d{1,2})(?!\\d)(?:[:.](\\d{2}))?\\s*(am|a\\.m\\.|pm|p\\.m\\.)?(?!\\.?\\s*(?:jan|feb|mar|apr|ma[iy]|jun|jul|aug|sep|o[ck]t|nov|de[cs])|\\.\\d|/\\d|\\s*(?:days?|dager|nights?|netter|people|personer))';
  const wake = new RegExp(`(?:never|not|don'?t|no)\\s+(?:have to\\s+)?(?:wake|get|be)\\s+up\\s+(?:before|earlier than)\\s+${T}`).exec(t)
    || new RegExp(`(?:ikke|aldri)\\s+(?:stå opp|våkne|måtte stå opp)\\s+(?:før|tidligere enn)\\s+${T}`).exec(t);
  const start = new RegExp(`(?:nothing|no (?:activities|plans)|not|ingenting|ikke noe|ikke)\\s+(?:planned\\s+|planlagt\\s+)?(?:before|før)\\s+${T}`).exec(t)
    || new RegExp(`(?:start|begin|starte|begynne)\\s+(?:after|no earlier than|at|etter|tidligst|klokka|kl\\.?)\\s+${T}`).exec(t);
  if (wake) p.wakeAfter = clock(wake[1], wake[2], wake[3]);
  else if (start) p.earliest = clock(start[1], start[2], start[3]);
  else if (/no early (mornings?|starts?)|sleep in|late riser|lie in|sove lenge|sove ut|ingen tidlige morgener|ikke tidlig opp|late morgener/.test(t)) p.wakeAfter = 9 * 60;
  if (/less crowded|not crowded|uncrowded|quiet|fewer tourists|avoid (the )?crowds|off the beaten|hidden gem|peaceful|unngå (folkemengder|turister|trengsel|mye folk|køer)|rolige steder|lite turister|få turister|ikke for mange turister|skjulte perler|fredelig|stille steder|utenfor allfarvei/.test(t)) p.crowd = 'avoid';
  if (/outdoor seating|outside seating|terrace|al fresco|eat outside|sit outside|uteservering|sitte ute|spise utendørs/.test(t)) p.outdoorSeating = true;
  if (/luxury|5[- ]star|five[- ]star|boutique|high[- ]end|luksus|luksuriøs|fem stjerner|5 stjerner|eksklusiv/.test(t)) p.hotelTier = 'upscale';
  else if (/comfortable|nice hotel|good hotel|4[- ]star|four[- ]star|quality hotel|komfortabel|fint hotell|godt hotell|4 stjerner|fire stjerner/.test(t)) p.hotelTier = 'comfort';
  else if (/cheap|budget (hotel|stay)|hostel|backpack|low[- ]cost|inexpensive|billig|rimelig|budsjetthotell|vandrerhjem|lavpris|enkel standard|lav standard/.test(t)) p.hotelTier = 'budget';
  if (/cabin|rorbu|hytte|cottage|chalet|hytter/.test(t)) p.stay = 'cabin';
  const noCar = /no car|without (a )?car|don'?t (want to )?drive|uten bil|ingen bil|ikke bil|ikke kjøre|har ikke bil|ikke leiebil/.test(t);
  if (/rent(al)? (a )?car|road ?trip|\bdrive\b|driving|by car|self[- ]drive|leiebil|leie bil|med bil|egen bil|kjøre selv|biltur|roadtrip/.test(t) && !noCar) p.transport = 'car';
  if (noCar || /public transport|by train|by bus|kollektivt|kollektivtransport|offentlig transport|med tog|med buss|tog og buss/.test(t)) p.transport = 'public';
  if (/by train|no fl(y|ying|ights?)|without flying|avoid flying|don'?t (want to )?fly|train only|overland|med tog|ikke fly|uten å fly|unngå fly|ingen fly|bare tog|tog hele veien|flyskam/.test(t)) p.noFlights = true;
  if (/relaxed|relaxing|slow travel|easy pace|quiet (week|trip|days|holiday)|not too (busy|packed)|take it easy|laid[- ]back|rolig tempo|rolig(e)? (ferie|tur|uke|helg|dager|reise|dag)|avslappende|avslappet|slappe av|ta det med ro|ikke for travelt|ikke for mye|god tid|lavt tempo|i eget tempo/.test(t)) p.pace = 'relaxed';
  if (/packed|as much as possible|action[- ]packed|busy schedule|see everything|mest mulig|fullt program|mye på programmet|tett program|se alt|travelt program/.test(t)) p.pace = 'packed';
  if (/vegan|veganer/.test(t)) p.diet = 'vegan'; else if (/vegetarian|vegetar/.test(t)) p.diet = 'vegetarian';
  if (/wheelchair|accessib|mobility|step[- ]free|rullestol|tilgjengelig|bevegelseshemmet|rullator|trinnfri/.test(t)) p.accessible = true;
  if (/\bkids?\b|children|family|toddler|barn|unger|familie|småbarn|barnevogn|barnevennlig/.test(t)) p.family = true;
  const fit = /(beginner|unfit|not very fit|easy hikes?|low fitness|nybegynner|ikke så sprek|ikke spesielt sprek|lette turer|enkle turer|dårlig form|lett tur)/.test(t) ? 'easy'
    : /(very fit|experienced hiker|challenging|demanding|strenuous|sprek|krevende|tøff tur|tøffe turer|erfaren)/.test(t) ? 'hard' : null;
  if (fit) p.fitness = fit;
  return p;
}

// ---------------------------------------------------------------- per activity
const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, last: -1, final: -1, 'første': 1, andre: 2, tredje: 3, fjerde: 4, femte: 5, sjette: 6, sjuende: 7, syvende: 7, siste: -1 };
function constraintsFor(sentence, matchIndex) {
  const s = sentence.toLowerCase();
  const c = {};
  const wd = new RegExp(`${L}(?:on|this|next|på|neste|denne)\\s+${WEEKDAY}`).exec(s) || new RegExp(`${L}${WEEKDAY}`).exec(s);
  if (wd) { c.weekday = weekdayIdx(wd[1]); c.hard = true; }
  const dn = new RegExp(`${L}(?:on\\s+|på\\s+|den\\s+)?(?:the\\s+)?(first|second|third|fourth|fifth|sixth|seventh|last|final|første|andre|tredje|fjerde|femte|sjette|sjuende|syvende|siste)\\s+(day|dagen|dag)${R}|${L}(?:day|dag)\\s+(\\d{1,2})${R}`).exec(s);
  if (dn) { c.dayNumber = dn[3] ? +dn[3] : ORD[dn[1]]; c.hard = true; }
  const before = s.slice(Math.max(0, matchIndex - 45), matchIndex);
  const clause = s.slice(matchIndex).split(/,|;| and (?=(go|eat|do|have|see|visit|take|try|finish|end|start))| og (?=(gå|spise|gjøre|se|besøke|ta|prøve|avslutte|starte|dra))/)[0];
  const around = before.split(/,|;| and | og /).pop() + ' ' + clause;
  // weather words bind to the activity's own clause, or to a leading "If it's sunny, ..." for the whole sentence
  const SUN = /sunny|sunshine|in the sun\b|good weather|nice weather|clear (day|sky|skies|weather)|blue sk(y|ies)|sol(?![a-zæøå])|solskinn|solrik|fint vær|pent vær|godt vær|klarvær|blå himmel/;
  const DRY = /not raining|no rain|dry (day|weather)|(when|if) it(?:'?s| is) dry|on a dry day|in dry weather|stays dry|oppholdsvær|tørt vær|tørr dag|ikke regner|ikke regn|uten regn|når det er tørt/;
  const wOf = str => SUN.test(str) ? 'sun' : DRY.test(str) ? 'dry' : null;
  const w = wOf(clause.split(/ and | og /)[0] + ' ' + before.split(/,|;| and | og /).pop()) || (/^\s*(if|when|whenever|on (a )?(sunny|dry|clear)|hvis|når|om det)\b/.test(s) ? wOf(s.slice(0, matchIndex)) : null);
  if (w) c.weather = w;
  if (/(finish|end)(ing)? (the|each|every|my|our) (day|evening) (with|by)\s*(a |an |the |some )?(\w+ )?$|last thing\s*(is |will be )?(a |an )?$|to end the day\s*$|avslutte dagen med\s*(en |et |ei )?(\S+ )?$|til slutt\s*$|som det siste\s*$/.test(before)) c.order = 'last';
  else if (/(start|begin)(ning)? (the|each|every|my|our) day (with|by)\s*(a |an |the |some )?(\w+ )?$|first thing\s*$|starte dagen med\s*(en |et |ei )?(\S+ )?$|begynne dagen med\s*(en |et |ei )?(\S+ )?$/.test(before)) c.order = 'first';
  if (/\b(in the )?morning\b|om morgenen|på morgenen|formiddag/.test(around)) c.timeOfDay = 'morning';
  else if (/\bafternoon\b|ettermiddag/.test(around)) c.timeOfDay = 'afternoon';
  else if (/\b(sunset|sundown|golden hour|dusk)\b|solnedgang|skumring/.test(around)) c.timeOfDay = 'sunset';
  else if (/\b(evening|tonight|at night)\b|om kvelden|på kvelden|i kveld|kveld|om natta|om natten/.test(around)) c.timeOfDay = 'evening';
  if (/\bevery (day|night|evening)\b|\beach (day|night|evening)\b|\bdaily\b|hver dag|hver kveld|hver natt|daglig|alle dager/.test(around)) c.repeat = true;
  if (/\b(must|need to|have to|has to|required|definitely|absolutely)\b|(?<![a-zæøå])(må|skal|absolutt|helt sikkert)(?![a-zæøå])/.test(s)) c.hard = true;
  if (/\b(prefer|ideally|if possible|would be nice|maybe|perhaps)\b|(?<![a-zæøå])(gjerne|helst|hvis mulig|om mulig|kanskje)(?![a-zæøå])/.test(s)) c.soft = true;
  return c;
}

// Well-known attractions people name directly; the planner looks these up by name.
// The third value is the activity a bare mention implies ("visit KODE" is a museum visit).
const NAMED_PLACES = [
  [/fl[øo]ibanen|fl[øo]yen/i, 'Fløibanen', 'viewpoint'], [/ulriken/i, 'Ulriken', 'viewpoint'], [/fjellheisen/i, 'Fjellheisen', 'viewpoint'],
  [/loen skylift/i, 'Loen Skylift', 'viewpoint'], [/stegastein/i, 'Stegastein', 'viewpoint'], [/holmenkollen/i, 'Holmenkollbakken', 'sightseeing'],
  [/vigeland/i, 'Vigelandsparken', 'sightseeing'], [/\bmunch\b|munchmuseet/i, 'MUNCH', 'museum'], [/\bkode\b/i, 'KODE', 'museum'],
  [/polaria/i, 'Polaria', 'zoo', 120], [/fram museum|frammuseet/i, 'Frammuseet', 'museum'], [/nidaros/i, 'Nidarosdomen', 'church'],
  [/arctic cathedral|ishavskatedralen/i, 'Ishavskatedralen', 'church'], [/bryggen/i, 'Bryggen', 'sightseeing'],
  [/bergen aquarium|akvariet/i, 'Akvariet i Bergen', 'zoo', 150], [/opera ?house|operahuset|operaen/i, 'Oslo Opera House', 'viewpoint'],
  [/kon-?tiki/i, 'Kon-Tiki Museum', 'museum'], [/vikingskip|viking ship museum|vikingtidsmuseet/i, 'Vikingtidsmuseet', 'museum'],
  [/fisketorget|fish market/i, 'Fisketorget', 'sightseeing'], [/tusenfryd/i, 'TusenFryd', 'zoo'], [/kristiansand dyrepark/i, 'Kristiansand Dyrepark', 'zoo'],
  [/maihaugen/i, 'Maihaugen', 'museum', 180], [/hunderfossen/i, 'Hunderfossen familiepark', 'zoo'], [/norsk folkemuseum|folkemuseet|norwegian folk museum/i, 'Norsk Folkemuseum', 'museum', 180],
  [/nasjonalmuseet|national museum/i, 'Nasjonalmuseet', 'museum', 150], [/akershus (festning|fortress)/i, 'Akershus festning', 'sightseeing'], [/gamle bergen/i, 'Gamle Bergen Museum', 'museum'],
  [/troldhaugen/i, 'Troldhaugen', 'museum'], [/sverresborg/i, 'Sverresborg Trøndelag Folkemuseum', 'museum'], [/rockheim/i, 'Rockheim', 'museum'],
  [/polarmuseet|polar museum/i, 'Polarmuseet', 'museum', 90], [/lofotr/i, 'Lofotr Vikingmuseum', 'museum', 150], [/atlanterhavsparken|atlantic sea ?park/i, 'Atlanterhavsparken', 'zoo', 150],
  [/(?<![a-zæøå])aksla(?![a-zæøå])/i, 'Aksla', 'viewpoint'], [/oljemuseum|petroleum museum/i, 'Norsk Oljemuseum', 'museum'], [/kilden/i, 'Kilden', 'concert']
];

function findActivities(text) {
  const out = [];
  const byType = new Map();
  let sentIdx = 0;
  for (const sent of sentences(text)) {
    sentIdx++;
    const claimed = [];
    const found = [];
    for (const id of PRIORITY) {
      const a = ACT[id]; if (!a) continue;
      const re = new RegExp(a.re.source, 'gi');
      let m;
      while ((m = re.exec(sent))) {
        const span = [m.index, m.index + m[0].length];
        if (claimed.some(([x, y]) => span[0] < y && span[1] > x)) continue;
        claimed.push(span);
        found.push({ id, at: m.index, text: m[0] });
        break;
      }
    }
    // a named attraction with no activity word next to it still counts ("visit KODE")
    for (const [r, , type] of NAMED_PLACES) {
      const m = new RegExp(r.source, 'i').exec(sent);
      if (!m || found.some(f => f.id === type)) continue;
      const covered = claimed.some(([x, y]) => {
        if (m.index < y && m.index + m[0].length > x) return true; // the activity word is the name itself
        const gap = m.index >= y ? sent.slice(y, m.index) : sent.slice(m.index + m[0].length, x);
        return gap.length <= 12 && !/[,;]| and | then | or | og | så | eller /i.test(gap); // "Munch museum", "dinner at Bryggen", "middag på Bryggen"
      });
      if (covered) continue;
      claimed.push([m.index, m.index + m[0].length]);
      found.push({ id: type, at: m.index, text: m[0], implied: true });
    }
    found.sort((a, b) => a.at - b.at);
    for (const f of found) {
      const c = constraintsFor(sent, f.at);
      const cuisine = f.id === 'dinner' || f.id === 'lunch' ? CUISINES.filter(([r]) => r.test(sent)).map(([, k]) => k) : [];
      if (byType.has(f.id)) {
        // a second mention adds detail ("I want the diving to happen when it's sunny")
        const prev = byType.get(f.id);
        for (const k of ['weather', 'timeOfDay', 'order', 'repeat']) if (c[k] != null && prev.constraints[k] == null) prev.constraints[k] = c[k];
        if (cuisine.length) prev.cuisine = [...new Set([...(prev.cuisine || []), ...cuisine])];
        continue;
      }
      const clause = sent.slice(Math.max(0, f.at - 40), f.at + f.text.length + 50).split(/[,;:]| and | then | og | så /).find(x => x.includes(f.text)) || '';
      const np = f.id === 'dinner' || f.id === 'lunch' || ACT[f.id].kind !== 'night' ? NAMED_PLACES.find(([r]) => r.test(clause)) || null : null;
      const named = np?.[1] || null;
      // "akvariet" is both the activity word and the place: call it by its name
      const own = np && np[0].test(f.text);
      // the place an activity belongs to: named with it ("museums in Oslo", "Fløyen"), not a trip's list ("Oslo with museums")
      const at = clause.indexOf(f.text);
      const pre = at >= 0 ? clause.slice(0, at) : clause;
      const where = destIn(at >= 0 ? clause.slice(at) : '') || (/\b(with|and|plus|including)\b[^,.;]*$|(?<![a-zæøå])(med|og|pluss|inkludert)(?![a-zæøå])[^,.;]*$/i.test(pre) ? null : destIn(pre));
      const item = { key: `${f.id}-${out.length + 1}`, type: f.id, label: (f.implied || own) && named ? named : ACT[f.id].label, text: f.text, sentence: sentIdx, constraints: c, cuisine, dest: where, named, ...(np?.[3] && (f.implied || own) ? { minutes: np[3] } : {}) };
      if (/wine|vin(?![a-zæøå])/i.test(sent) && f.id === 'dinner') item.wine = true;
      if ((f.id === 'hiking' || f.id === 'walk') && /\b(short|easy|gentle|small|little|light)\b|(?<![a-zæøå])(kort|lett|enkel|liten|rolig)(?![a-zæøå])/i.test(clause)) item.short = true;
      out.push(item); byType.set(f.id, item);
    }
  }
  return out;
}

// Which kinds of place suit an activity best (used only to choose destinations).
const AFFINITY = {
  'scuba-diving': ['coast', 'fjord', 'island'], 'water-skiing': ['coast', 'beach', 'city'], bowling: ['city'], dinner: ['city'], lunch: ['city'],
  museum: ['city', 'culture'], concert: ['city'], shopping: ['city'], bar: ['city'], cafe: ['city'], sightseeing: ['city', 'culture'], zoo: ['city'],
  church: ['culture', 'city'], hiking: ['mountain', 'fjord', 'island', 'hike'], walk: ['mountain', 'fjord', 'island'],
  kayaking: ['fjord', 'coast', 'island'], 'fjord-cruise': ['fjord'], 'rib-safari': ['coast', 'island', 'fjord'], fishing: ['coast', 'island'],
  skiing: ['ski', 'mountain'], 'cross-country': ['ski', 'mountain'], beach: ['beach', 'coast'], cycling: ['coast', 'mountain'],
  sauna: ['city'], spa: ['city'], swimming: ['city'], 'via-ferrata': ['mountain', 'fjord'], tasting: ['fjord'], 'christmas-market': ['city', 'culture']
};

// Pick destinations when none were named: score each place by how well it fits the activities and keywords.
const HUBS = new Set(['OSL', 'BGO', 'TRD', 'SVG', 'TOS', 'BOO']);
// Rough door-to-door hours from a start to a destination: by road or rail (about 70 km/h as the crow flies),
// or flying between the nearest airports with two hours for check-in and transfers.
function travelHours(from, d, { noFly = false } = {}) {
  const { nearestAirports } = require('../providers/entur');
  const ground = U.haversineKm(from, d) / 70;
  if (noFly) return ground;
  const [a] = nearestAirports(from.lat, from.lon, 1), [b] = nearestAirports(d.lat, d.lon, 1);
  let fly = a && b && a.iata !== b.iata && a.km < 150 && b.km < 150 ? (a.km + b.km) / 60 + 2 + U.haversineKm(a, b) / 700 : Infinity;
  // small airports mostly fly to Oslo; anything else needs a change of plane
  if (!(HUBS.has(a?.iata) && HUBS.has(b?.iata)) && a?.iata !== 'OSL' && b?.iata !== 'OSL') fly += 1.5;
  return Math.min(ground, fly);
}

// "near me", "close to home", "within 3 hours", "i nærheten", "innen to timer", "a day trip"
function findNearness(text) {
  const t = prep(text);
  const hours = new RegExp(`${L}(?:within|innen|maks|max|max\\.|maksimalt|under)\\s+(?:about |around |roughly |ca\\.? |omtrent |rundt )?(\\d+(?:[.,]\\d)?|an?|one|two|three|four|five|six|en|ei|to|tre|fire|fem|seks)\\s?(?:h|hrs?|hours?|timer?|timers?)${R}`).exec(t);
  const h = hours ? (num(hours[1].replace(',', '.')) ?? (parseFloat(hours[1].replace(',', '.')) || (/^(an?|en|ei)$/.test(hours[1]) ? 1 : null))) : null;
  const near = new RegExp(`${L}(near (me|us|home|here|where (i|we) (live|am|are))|close (to )?(me|us|home|by)|nearby|not (too )?far( away)?|short (trip|drive|ride|journey)|day ?trip|dagstur|i nærheten|nær (meg|oss|hjemme|der (jeg|vi) bor)|ikke (for )?langt (unna|borte|herfra)|kort (kjøretur|togtur|reise)|kort vei)${R}`).test(t);
  return h || near ? { hours: h, near: true } : null;
}

function inferDestinations(text, activities, month, prefs, days, from = null) {
  const t = U.fold(text);
  const nearness = from ? findNearness(text) : null;
  // travelling by train or car: only land journeys count when judging what is close
  const groundOnly = prefs.noFlights || prefs.transport === 'car' || (/\b(train|rail|tog)\b/.test(t) && !/\b(fly|flight|plane|flyet)\b/.test(t));
  const scores = DESTINATIONS.map(d => {
    let s = 0; const why = [];
    for (const a of activities) {
      const act = ACT[a.type];
      const sc = seasonCheck(act, d, month);
      if (sc.ok) {
        s += act.where ? 3 : (act.minLat ? 2.5 : 1); if ((AFFINITY[a.type] || []).some(k => d.kinds.includes(k))) s += 1;
        // the further north (towards the auroral oval), the better the odds of seeing the lights
        if (a.type === 'northern-lights') s += U.clamp((d.lat - 62) / 4, 0, 1.5);
        if (act.venues?.[d.id]) s += 1.5; // a place known for it (the Christmas market in Bergen)
      }
      else s -= sc.soft ? 0.5 : 2;
    }
    if (!activities.length && ['oslo', 'bergen', 'tromso'].includes(d.id)) s += 0.5;
    const kw = [[/fjord/, 'fjord'], [/arctic|north(ern)? norway|polar|nord-norge|nordnorge|arktis/, 'arctic'], [/mountain|peaks|alps|fjell/, 'mountain'], [/\bcity|cities|urban|culture|\bby\b|byer|storby|kultur/, 'city'], [/island|archipelago|oy(er)?\b|skjaergard/, 'island'], [/beach|coast|seaside|by the sea|ocean|kyst|ved sjoen|havet/, 'coast'], [/\bski/, 'ski']];
    for (const [r, k] of kw) if (r.test(t) && d.kinds.includes(k)) { s += 1.5; why.push(k); }
    if (d.best.includes(month)) s += 0.8;
    if (prefs.crowd === 'avoid' && ['senja', 'alesund', 'alta', 'roros', 'vesteralen', 'atlantic-road'].includes(d.id)) s += 0.8;
    if (prefs.crowd === 'avoid' && ['bergen', 'geiranger', 'flam', 'preikestolen'].includes(d.id)) s -= 0.4;
    // Where the trip starts: close places win when asked for, and short trips lean towards them a little.
    // Closeness is travel time, so a place with a direct flight counts as close as a long drive.
    if (from) {
      const h = from.abroad ? 3 + U.haversineKm(from, d) / 700 : travelHours(from, d, { noFly: groundOnly });
      const atHome = !from.abroad && U.haversineKm(from, d) < 25 && !/staycation|in (my|our) (city|town)|locally|at home|hjemby|i byen min/.test(t);
      if (atHome) s -= 2.5; // that is where the traveller already is, not a trip
      if (nearness?.hours) s += h <= nearness.hours ? 2 : -3 - (h - nearness.hours);
      else if (nearness) s -= (from.abroad ? h : Math.min(U.haversineKm(from, d) / 70, h + 1)) * 0.7; // "near" means near by land, unless flying is much quicker
      else if (days <= 1) s -= Math.min(4, h / 1.2); // a day trip has to be close
      else if (days <= 3) s -= Math.min(1.2, h / 6);
      else if (days <= 5) s -= Math.min(0.5, h / 12);
    }
    return { id: d.id, s, why };
  }).sort((a, b) => b.s - a.s);
  const first = scores[0];
  const chosen = [{ id: first.id, nights: null }];
  // longer trips with mixed wishes can use a second base
  if (days >= 6 && scores[1] && scores[1].s >= first.s * 0.8) {
    const second = scores.slice(1).find(x => U.haversineKm(DEST[x.id], DEST[first.id]) < 700 && U.haversineKm(DEST[x.id], DEST[first.id]) > 60);
    if (second) chosen.push({ id: second.id, nights: null });
  }
  return chosen;
}

// Three or more places named with no order given: visit them in the order that keeps travel shortest.
const ORDER_WORDS = /\b(first|then|after that|afterwards|finally|start(ing)? (in|with)|end(ing)? (in|with)|before|followed by|til slutt|deretter|etterpå|starte i|begynne i|avslutte i|ende i|slutte i)\b|(?<![a-zæøå])(først|før|så)(?![a-zæøå])/i;
function orderDestinations(dests, start, text) {
  if (dests.length < 3 || dests.length > 5 || ORDER_WORDS.test(text) || !start) return null;
  const pts = dests.map(d => DEST[d.id]);
  const cost = order => { let km = U.haversineKm(start, pts[order[0]]); for (let i = 1; i < order.length; i++) km += U.haversineKm(pts[order[i - 1]], pts[order[i]]); return km + U.haversineKm(pts[order[order.length - 1]], start); };
  const perms = a => a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]));
  const asGiven = dests.map((_, i) => i);
  let best = asGiven, bestKm = cost(asGiven);
  const first = p => U.haversineKm(start, pts[p[0]]) * 0.001; // between two equally short routes, begin near home
  for (const p of perms(asGiven)) { const km = cost(p); if (km + first(p) < bestKm + first(best) - 1) { best = p; bestKm = km; } }
  const saved = cost(asGiven) - bestKm;
  if (best === asGiven || saved < 80) return null;
  return { dests: best.map(i => dests[i]), savedKm: Math.round(saved) };
}

// activities that make sense in every place of a trip ("museums" on a three-city trip)
const PER_PLACE = new Set(['museum', 'church', 'viewpoint', 'cafe']);

function nextFriday(today) { const wd = U.weekday(today); return U.addDays(today, ((4 - wd + 7) % 7) || 7); }
const fmtDay = s => { const [y, m, d] = s.split('-').map(Number); return `${U.WEEKDAYS[U.weekday(s)]} ${d} ${U.MONTHS[m - 1]}`; };

// Countries people may name, in English and Norwegian. "Island" (Iceland) is left out: it is also an English word.
const COUNTRIES = new RegExp(`${L}(italy|spain|france|portugal|greece|sweden|denmark|finland|iceland|germany|croatia|switzerland|austria|scotland|ireland|england|japan|thailand|usa|america|canada|italia|spania|frankrike|hellas|sverige|danmark|tyskland|kroatia|sveits|østerrike|skottland|irland|amerika)${R}`, 'i');

/**
 * Built-in parser. form = { startDate, days, travelers, budget, currency, origin } from the planner form (all optional).
 */
function parseRequest(text, form = {}, today = U.osloDate()) {
  const notes = [];
  const t = prep(text);
  const dates = findDates(text, today, notes);
  const dur = findDuration(text);
  let days = dur.days || dates.days || form.days || 4;
  // A day trip is one day with no night away, unless the request also counts nights or days
  if (dur.dayTrip && dur.explicit && dur.days > 1) notes.push(`You called it a day trip but also asked for ${dur.text}, so the plan covers ${dur.days} days.`);
  const wantsHotel = new RegExp(`${L}(hotel|hotell|overnight|overnatting|overnatte|sleep over|stay the night|sove over)${R}`).test(t);
  if (dur.dayTrip && !dur.explicit && wantsHotel) notes.push('A day trip has no night away, so no hotel is planned. Write "one night" if you want to stay over.');
  let startDate = dates.start || form.startDate || nextFriday(today);
  if (dates.label && dates.approximate) notes.push(`Planned around ${dates.label}: from ${fmtDay(startDate)}. Change the dates in the form if needed.`);
  // "a weekend" with no date in the text: start on the Friday of that week (or the next one)
  if ((!dates.start || dates.approximate) && (dur.weekend || /\bweekend\b|(?<![a-zæøå])helg(en)?(?![a-zæøå])/i.test(t)) && !dates.label && U.weekday(startDate) !== 4) {
    let f = startDate;
    if (U.weekday(f) === 5 && U.addDays(f, -1) > today) f = U.addDays(f, -1);
    else while (U.weekday(f) !== 4) f = U.addDays(f, 1);
    startDate = f;
    notes.push(`A weekend, so the trip runs from Friday ${startDate}. Change the dates in the form if needed.`);
  }
  if (dates.approximate && !dates.label && !notes.some(n => /weekend/.test(n))) notes.push(`You named a month, so the trip starts on ${startDate}. Change the dates in the form if needed.`);
  const trav = findTravelers(text);
  const travelers = trav?.count || form.travelers || 2;
  if (trav?.text) notes.push(`${trav.text[0].toUpperCase() + trav.text.slice(1)}: planned for ${trav.count} travellers.`);
  let budget = null;
  const fb = findBudget(text);
  if (fb?.invalid) notes.push('A budget has to be more than zero, so the plan has no budget limit.');
  else if (fb) {
    budget = { amount: fb.amount, currency: fb.currency };
    if (fb.perPerson) { budget.amount = fb.amount * travelers; notes.push(`Your budget of ${fb.amount.toLocaleString('en-US')} ${fb.currency} per person makes ${budget.amount.toLocaleString('en-US')} ${fb.currency} for ${travelers} travellers.`); }
  } else if (form.budget) budget = { amount: Number(form.budget), currency: form.currency || 'NOK' };
  const prefs = findPrefs(text);
  const activities = findActivities(text);
  // A country named as the place to go (not where the traveller comes from) is outside the app's reach.
  const other = COUNTRIES.exec(text);
  const fromAbroad = other && new RegExp(`(from|leaving|departing|live in|living in|based in|home in|fly(ing)? in from|coming from|fra|bor i|kommer fra|reiser fra)\\s+(the\\s+)?$`, 'i').test(text.slice(0, other.index));
  if (other && !fromAbroad) notes.push(`This app plans trips in Norway only, so ${other[1][0].toUpperCase() + other[1].slice(1)} was replaced with the closest match in Norway.`);
  const origin = findOrigin(text);
  const start = originMod.resolveSync({ origin: origin || form.origin, from: form.from });
  let destinations = findDestinations(text, origin);
  let destinationReason = 'named';
  if (!destinations.length) {
    destinations = inferDestinations(text, activities, U.monthOf(startDate), prefs, days, start);
    destinationReason = 'inferred';
    const nearness = findNearness(text);
    if (nearness) notes.push(nearness.hours ? `Chosen to be within about ${nearness.hours} hours of ${start.name}.` : `Chosen to be close to ${start.name}.`);
  } else {
    const ordered = orderDestinations(destinations, start, text);
    if (ordered) {
      destinations = ordered.dests;
      notes.push(`Visiting ${destinations.map(d => DEST[d.id].name).join(', then ')} keeps the travel about ${ordered.savedKm} km shorter than the order you wrote. Say so in the chat if you want another order.`);
    }
  }
  // "museums" on a trip with several places: one visit in each of them
  if (destinations.length > 1) {
    const extra = [];
    for (const a of activities) {
      if (!PER_PLACE.has(a.type) || a.dest || a.named || !/(s|er|ene)$/i.test(a.text || '')) continue;
      a.dest = destinations[0].id;
      for (const d of destinations.slice(1)) {
        const c = { ...a.constraints }; delete c.weekday; delete c.dayNumber;
        extra.push({ ...a, key: `${a.type}-${activities.length + extra.length + 1}`, dest: d.id, constraints: c });
      }
      notes.push(`${ACT[a.type].label}: one in each place, ${destinations.map(d => DEST[d.id].name).join(', ')}.`);
    }
    activities.push(...extra);
  }
  const namedNights = destinations.reduce((s, d) => s + (d.nights || 0), 0);
  let totalDays = days;
  if (namedNights && destinations.every(d => d.nights)) {
    if (namedNights + 1 > days && (dur.explicit || dur.dayTrip || form.days)) notes.push(`The nights you asked for (${namedNights}) need ${namedNights + 1} days, so the trip is ${namedNights + 1} days long.`);
    totalDays = Math.max(days, namedNights + 1);
  }
  return normalizeSpec({
    request: text, startDate, days: totalDays, travelers, budget, prefs, activities, destinations, destinationReason,
    origin: origin || form.origin || null, from: form.from || null, notes, parsedBy: 'built-in', dayTrip: totalDays === 1
  });
}

// Make any spec (from the built-in parser or an AI model) safe and complete. What had to change is said in notes.
function normalizeSpec(spec) {
  const today = U.osloDate();
  const out = { ...spec };
  const notes = [...(spec.notes || [])];
  const say = n => { if (!notes.includes(n)) notes.push(n); };
  // trip length
  const rawDays = Math.round(Number(spec.days));
  if (!Number.isFinite(rawDays)) { out.days = 4; if (spec.days != null) say('The trip length could not be read, so the plan covers 4 days.'); }
  else if (rawDays < 1) { out.days = 1; say(`A trip needs at least one day, so the plan covers 1 day instead of ${rawDays}.`); }
  else if (rawDays > V.MAX_DAYS) { out.days = V.MAX_DAYS; say(`You asked for ${rawDays} days. Plans cover up to ${V.MAX_DAYS} days, so this plan covers the first ${V.MAX_DAYS}. Plan the rest as a second trip.`); }
  else out.days = rawDays;
  // start date: a real day, today or later
  if (spec.startDate && !V.realDate(spec.startDate)) { out.startDate = nextFriday(today); say(`The start date ${spec.startDate} does not exist, so the trip starts on ${fmtDay(out.startDate)}. Change it in the form if needed.`); }
  else if (spec.startDate && spec.startDate < today) { out.startDate = nextFriday(today); say(`The start date ${spec.startDate} has passed, so the trip starts on ${fmtDay(out.startDate)}. Change it in the form if needed.`); }
  else if (spec.startDate && U.daysBetween(today, spec.startDate) > V.MAX_AHEAD_DAYS) { out.startDate = nextFriday(today); say(`The start date ${spec.startDate} is more than two years ahead, so the trip starts on ${fmtDay(out.startDate)}.`); }
  else out.startDate = spec.startDate || nextFriday(today);
  out.endDate = U.addDays(out.startDate, out.days - 1);
  // travellers
  const rawTrav = Math.round(Number(spec.travelers));
  if (!Number.isFinite(rawTrav)) out.travelers = 2;
  else if (rawTrav < 1) { out.travelers = 1; say('A trip needs at least one traveller, so the plan is for 1.'); }
  else if (rawTrav > V.MAX_TRAVELERS) { out.travelers = V.MAX_TRAVELERS; say(`You are ${rawTrav} travellers. Plans cover groups of up to ${V.MAX_TRAVELERS}, so rooms and prices are for ${V.MAX_TRAVELERS}; a group this size should contact tour operators for group rates.`); }
  else out.travelers = rawTrav;
  out.prefs = { pace: 'balanced', hotelTier: 'comfort', transport: 'any', ...(spec.prefs || {}) };
  if (spec.prefs?.hotelTier) out.prefs.tierSet = true;
  out.prefs.dayStart = Math.max(7 * 60, out.prefs.wakeAfter ? out.prefs.wakeAfter + 45 : (out.prefs.earliest || 8 * 60 + 30));
  out.prefs.dayEnd = 22 * 60 + 30;
  // destinations
  const seen = new Set();
  out.destinations = (spec.destinations || []).map(d => {
    const id = typeof d === 'string' ? d : d.id;
    const match = DEST[id] ? id : (DESTINATIONS.find(x => [x.name, ...x.aliases].some(a => U.fold(a) === U.fold(id || ''))) || {}).id;
    return match && !seen.has(match) ? (seen.add(match), { id: match, nights: d.nights ? Math.max(1, Math.round(d.nights)) : null }) : null;
  }).filter(Boolean);
  if (out.destinations.length > 4) { say(`A trip covers up to four places, so ${out.destinations.slice(4).map(d => DEST[d.id].name).join(' and ')} ${out.destinations.length > 5 ? 'were' : 'was'} left out.`); out.destinations = out.destinations.slice(0, 4); }
  if (!out.destinations.length) out.destinations = [{ id: 'oslo', nights: null }];
  // activities
  out.activities = (spec.activities || []).map((a, i) => {
    const type = ACT[a.type] ? a.type : (ACTIVITIES.find(x => x.re.test(a.type || a.label || '')) || {}).id;
    if (!type) return null;
    const dest = DEST[a.dest] ? a.dest : destIn(`${a.label || ''} ${a.text || ''}`);
    const c = { ...(a.constraints || {}) };
    // a fixed start (event or tour departure) and a fixed date, as the AI planner can set them
    if (c.at != null) { const at = Math.round(Number(c.at)); if (Number.isFinite(at) && at >= 0 && at < 27 * 60) c.at = at; else delete c.at; }
    if (c.date != null && !(V.realDate(c.date) && c.date >= out.startDate && c.date <= out.endDate)) delete c.date;
    for (const k of ['weekday', 'dayNumber']) if (c[k] == null) delete c[k];
    const venue = cleanVenue(a.venue);
    return {
      key: a.key || `${type}-${i + 1}`, type, label: String(a.label || ACT[type].label).slice(0, 80), text: a.text || null, constraints: c, cuisine: a.cuisine || [], wine: !!a.wine,
      named: typeof a.named === 'string' && a.named.trim() ? a.named.trim().slice(0, 60) : null, short: !!a.short, dest: dest && out.destinations.some(d => d.id === dest) ? dest : null,
      ...(Number(a.minutes) >= 30 && Number(a.minutes) <= 600 ? { minutes: Math.round(Number(a.minutes)) } : {}), ...(a.suggested ? { suggested: true } : {}),
      ...(venue ? { venue } : {}), ...(a.why ? { why: String(a.why).slice(0, 300) } : {}),
      ...(Array.isArray(a.price) && a.price.length === 2 && a.price.every(v => Number.isFinite(Number(v))) ? { price: a.price.map(v => Math.max(0, Math.round(Number(v)))) } : {})
    };
  }).filter(Boolean).slice(0, 30);
  // where the trip starts: a destination id or place name from the text, and the app's starting point
  out.origin = typeof spec.origin === 'string' ? (spec.origin.trim().slice(0, 80) || null) : (originMod.clean(spec.origin, 'request') || null);
  out.from = originMod.clean(spec.from) || null;
  // budget: a positive amount in a currency the app can convert
  out.budget = null;
  if (spec.budget && spec.budget.amount != null) {
    const amount = Number(spec.budget.amount);
    const currency = String(spec.budget.currency || 'NOK').toUpperCase();
    if (!Number.isFinite(amount) || amount <= 0) say('A budget has to be more than zero, so the plan has no budget limit.');
    else if (!V.CURRENCIES.includes(currency)) { out.budget = { amount, currency: 'NOK' }; say(`The app converts NOK, ${V.CURRENCIES.slice(1).join(', ')}; the budget is read as ${amount.toLocaleString('en-US')} NOK.`); }
    else out.budget = { amount, currency };
  }
  out.dayTrip = out.days === 1;
  out.notes = notes;
  return out;
}

module.exports = { inferDestinations, travelHours, destIn, parseRequest, normalizeSpec, findActivities, findBudget, findDays, findDuration, findDates, findTravelers, findPrefs, findDestinations, findOrigin, findNearness, orderDestinations, prep, sentences };
