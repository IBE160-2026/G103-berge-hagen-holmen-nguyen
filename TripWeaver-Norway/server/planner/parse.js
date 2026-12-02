'use strict';
// Turns a free-text trip request into a structured TripSpec.
// The built-in parser works offline; when an AI model is configured, engine.js asks it first
// and passes its answer through normalizeSpec() so both paths produce the same shape.
const U = require('../lib/util');
const { DESTINATIONS, byId: DEST } = require('./destinations');
const { ACTIVITIES, byId: ACT, seasonCheck } = require('./catalog');
const { cleanVenue } = require('./custom');
const originMod = require('./origin');

const NUM = { one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, couple: 2 };
const num = s => { if (s == null) return null; const n = Number(s); return Number.isFinite(n) ? n : (NUM[String(s).toLowerCase()] ?? null); };
const NUMWORD = '(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen)';

// Activities are matched from most to least specific, so "water skiing" is not also "skiing".
const PRIORITY = ['northern-lights', 'midnight-sun', 'dog-sledding', 'whale-watching', 'king-crab', 'snowmobile', 'reindeer', 'scenic-train',
  'coastal-voyage', 'fjord-cruise', 'rib-safari', 'scuba-diving', 'water-skiing', 'cross-country', 'snowshoeing', 'skiing', 'glacier',
  'via-ferrata', 'rafting', 'kayaking', 'tasting', 'ice-hotel', 'bowling', 'sauna', 'spa', 'swimming', 'cycling', 'fishing', 'golf', 'zoo',
  'beach', 'wildlife', 'concert', 'church', 'museum', 'viewpoint', 'sightseeing', 'shopping', 'cafe', 'bar', 'lunch', 'dinner', 'walk', 'hiking'];

const CUISINES = [
  [/bruschetta|pasta|pizza|italian|risotto/i, 'italian'], [/seafood|fish|shellfish|oyster|lobster|king crab dinner/i, 'seafood'],
  [/sushi|japanese|ramen/i, 'japanese'], [/tapas|spanish/i, 'spanish'], [/steak/i, 'steak_house'], [/burger/i, 'burger'],
  [/norwegian|local food|nordic|traditional/i, 'regional'], [/indian|curry/i, 'indian'], [/thai/i, 'thai'], [/french|bistro/i, 'french'],
  [/vegetarian|vegan/i, 'vegetarian']
];

function sentences(text) {
  return text.replace(/\s+/g, ' ').split(/(?<=[.!?;])\s+|\n+/).map(s => s.trim()).filter(Boolean);
}

// "from Oslo", "flying in from Bergen", "we live in Trondheim": where the trip starts, not a place to visit
function findOrigin(text) {
  const f = ' ' + U.fold(text).replace(/[^a-z0-9 ]/g, ' ') + ' ';
  for (const d of DESTINATIONS) for (const a of [d.name, ...d.aliases]) {
    const k = U.fold(a).replace(/[^a-z0-9 ]/g, ' ');
    if (k.length > 2 && new RegExp(`\\b(from|leaving|departing|starting in|live in|living in|based in|home in) ${k} `).test(f)) return d.id;
  }
  return null;
}

function findDestinations(text, origin = null) {
  const f = ' ' + U.fold(text).replace(/[^a-z0-9 ]/g, ' ') + ' ';
  const hits = [];
  for (const d of DESTINATIONS) {
    let best = -1;
    for (const a of [d.name, ...d.aliases]) {
      const k = ' ' + U.fold(a).replace(/[^a-z0-9 ]/g, ' ') + ' ';
      let i = f.indexOf(k);
      // skip a mention that only says where the trip starts
      while (i >= 0 && d.id === origin && /(from|leaving|departing|starting in|live in|living in|based in|home in)$/.test(f.slice(0, i).trimEnd())) i = f.indexOf(k, i + 1);
      if (i >= 0 && (best < 0 || i < best)) best = i;
    }
    if (best >= 0) hits.push({ id: d.id, at: best });
  }
  hits.sort((a, b) => a.at - b.at);
  // "3 nights in Tromsø"
  return hits.map(h => {
    const d = DEST[h.id];
    let nights = null;
    for (const a of [d.name, ...d.aliases]) {
      const re = new RegExp(`${NUMWORD}\\s+(nights?|days?)\\s+(in|at|on)\\s+${U.fold(a).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
      const m = re.exec(U.fold(text));
      if (m) { nights = num(m[1]) - (/day/.test(m[2]) ? 1 : 0); break; }
    }
    return { id: h.id, nights };
  });
}

function destIn(snippet) {
  const f = ' ' + U.fold(snippet || '').replace(/[^a-z0-9 ]/g, ' ') + ' ';
  for (const d of DESTINATIONS) for (const a of [d.name, ...d.aliases]) {
    const k = ' ' + U.fold(a).replace(/[^a-z0-9 ]/g, ' ') + ' ';
    if (k.trim().length > 2 && f.includes(k)) return d.id;
  }
  return null;
}

function findDays(text) {
  const t = text.toLowerCase();
  let m = new RegExp(`${NUMWORD}[- ](day|days|night|nights)\\b`).exec(t);
  if (m) { const n = num(m[1]); return /night/.test(m[2]) ? n + 1 : n; }
  if (/\b(a|one) week\b|\bweek-long\b|\bweeklong\b/.test(t)) return 7;
  if (/\btwo weeks\b|\bfortnight\b/.test(t)) return 14;
  if (/\blong weekend\b/.test(t)) return 4;
  if (/\bweekend\b/.test(t)) return 3;
  return null;
}

const MONTH_RE = /(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)/;
const monthIdx = s => ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(s.slice(0, 3)) + 1;

function futureDate(month, day, today) {
  let y = Number(today.slice(0, 4));
  let d = `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (d < today) { y++; d = `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`; }
  return d;
}

function findDates(text, today) {
  const t = text.toLowerCase();
  // "3 to 7 December", "3-7 Dec", "from 3 december to 9 december"
  let m = new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|–|to|until)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE.source}`).exec(t);
  if (m) { const mo = monthIdx(m[3]); const start = futureDate(mo, +m[1], today); return { start, days: Math.max(1, +m[2] - +m[1] + 1) }; }
  m = new RegExp(`${MONTH_RE.source}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|–|to|until)\\s*(\\d{1,2})`).exec(t);
  if (m) { const mo = monthIdx(m[1]); const start = futureDate(mo, +m[2], today); return { start, days: Math.max(1, +m[3] - +m[2] + 1) }; }
  m = new RegExp(`(?:on|from|starting|arriv\\w*)\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE.source}`).exec(t)
    || new RegExp(`(?:on|from|starting|arriv\\w*)\\s+${MONTH_RE.source}\\s+(\\d{1,2})`).exec(t);
  if (m) {
    const [day, mon] = /\d/.test(m[1]) ? [+m[1], m[2]] : [+m[2], m[1]];
    return { start: futureDate(monthIdx(mon), day, today) };
  }
  if (/\btomorrow\b/.test(t)) return { start: U.addDays(today, 1) };
  if (/\bnext week\b/.test(t)) { const wd = U.weekday(today); return { start: U.addDays(today, 7 - wd) }; }
  if (/\bthis weekend\b/.test(t)) { const wd = U.weekday(today); return { start: U.addDays(today, Math.max(0, 4 - wd)) }; }
  m = new RegExp(`\\b(?:in|during|for)\\s+(?:early |mid[- ]|late )?${MONTH_RE.source}\\b`).exec(t);
  if (m) {
    const mo = monthIdx(m[1]);
    const part = /late/.test(m[0]) ? 20 : /mid/.test(m[0]) ? 12 : 3;
    let start = futureDate(mo, part, today);
    if (U.daysBetween(today, start) < 3) start = U.addDays(today, 7);
    return { start, approximate: true };
  }
  return {};
}

function findTravelers(text) {
  const t = text.toLowerCase();
  let m = new RegExp(`(?:family of|group of|party of)\\s+${NUMWORD}`).exec(t);
  if (m) return num(m[1]);
  m = new RegExp(`${NUMWORD}\\s+(people|persons|adults|travell?ers|of us|friends|guests|pax)\\b`).exec(t);
  if (m) return num(m[1]);
  m = new RegExp(`\\bfor\\s+${NUMWORD}\\b(?!\\s*(days?|nights?|hours?|weeks?|nok|kr|eur|€|\\$))`).exec(t);
  if (m && num(m[1]) <= 12) return num(m[1]);
  if (/\b(my|with)\s+(wife|husband|partner|girlfriend|boyfriend|fianc[ée]e?)\b|\bcouple\b|\bhoneymoon\b|\bromantic\b/.test(t)) return 2;
  if (/\b(solo|alone|by myself|just me)\b/.test(t)) return 1;
  return null;
}

const CURRENCY_WORDS = [[/€|eur|euros?/, 'EUR'], [/\$|usd|dollars?/, 'USD'], [/£|gbp|pounds?/, 'GBP'], [/sek|swedish/, 'SEK'], [/dkk|danish/, 'DKK'], [/nok|kr\b|kroner|krone/, 'NOK']];
function findBudget(text) {
  const t = text.toLowerCase().replace(/(\d)[ ,.](\d{3})\b/g, '$1$2').replace(/(\d)[ ,.](\d{3})\b/g, '$1$2');
  const re = /(?:below|under|less than|max(?:imum)?|budget(?:\s+(?:of|is|around))?|up to|no more than|within|around|about|total(?:\s+of)?|cost(?:s)?(?:\s+below)?)\s*(€|\$|£|nok|eur|usd|gbp|sek|kr\.?)?\s*(\d+(?:\.\d+)?)\s*(k\b|000\b)?\s*(nok|kr\.?|kroner|eur|euros?|usd|dollars?|gbp|pounds?|sek)?/;
  let m = re.exec(t);
  if (!m) {
    const m2 = /(€|\$|£)\s*(\d+(?:\.\d+)?)\s*(k\b)?/.exec(t) || /(\d+(?:\.\d+)?)\s*(k\b)?\s*(nok|kr\b|kroner|eur|euros?|usd|dollars?|gbp|pounds?)/.exec(t);
    if (m2) m = /^[€$£]/.test(m2[0]) ? [m2[0], m2[1], m2[2], m2[3], ''] : [m2[0], '', m2[1], m2[2], m2[3]];
  }
  if (!m) return null;
  let amount = Number(m[2]);
  if (m[3] && m[3].startsWith('k')) amount *= 1000;
  if (amount < 50) return null;
  const cur = (m[1] || '') + ' ' + (m[4] || '');
  let currency = 'NOK';
  for (const [r, c] of CURRENCY_WORDS) if (r.test(cur)) { currency = c; break; }
  return { amount, currency };
}

function findPrefs(text) {
  const t = text.toLowerCase();
  const p = {};
  const wake = /(?:never|not|don'?t|no)\s+(?:have to\s+)?(?:wake|get|be)\s+up\s+(?:before|earlier than)\s+(\d{1,2})(?::(\d{2}))?\s*(am|a\.m\.)?/.exec(t)
    || /(?:nothing|no (?:activities|plans)|not)\s+before\s+(\d{1,2})(?::(\d{2}))?\s*(am|a\.m\.)?/.exec(t)
    || /(?:start|begin)\s+(?:after|no earlier than|at)\s+(\d{1,2})(?::(\d{2}))?\s*(am|a\.m\.)?/.exec(t);
  if (wake) {
    const mins = (+wake[1]) * 60 + (+(wake[2] || 0));
    if (/wake|get up|be up/.test(wake[0])) p.wakeAfter = mins; else p.earliest = mins;
  } else if (/no early (mornings?|starts?)|sleep in|late riser|lie in/.test(t)) p.wakeAfter = 9 * 60;
  if (/less crowded|not crowded|uncrowded|quiet|fewer tourists|avoid (the )?crowds|off the beaten|hidden gem|peaceful/.test(t)) p.crowd = 'avoid';
  if (/outdoor seating|outside seating|terrace|al fresco|eat outside|sit outside/.test(t)) p.outdoorSeating = true;
  if (/luxury|5[- ]star|five[- ]star|boutique|high[- ]end/.test(t)) p.hotelTier = 'upscale';
  else if (/comfortable|nice hotel|good hotel|4[- ]star|four[- ]star|quality hotel/.test(t)) p.hotelTier = 'comfort';
  else if (/cheap|budget (hotel|stay)|hostel|backpack|low[- ]cost|inexpensive/.test(t)) p.hotelTier = 'budget';
  if (/cabin|rorbu|hytte|cottage|chalet/.test(t)) p.stay = 'cabin';
  if (/rent(al)? (a )?car|road ?trip|\bdrive\b|driving|by car|self[- ]drive/.test(t) && !/no car|without (a )?car|don'?t (want to )?drive/.test(t)) p.transport = 'car';
  if (/no car|without (a )?car|public transport|by train|by bus|don'?t (want to )?drive/.test(t)) p.transport = 'public';
  if (/by train|no fl(y|ying|ights?)|without flying|avoid flying|don'?t (want to )?fly|train only|overland/.test(t)) p.noFlights = true;
  if (/relaxed|slow travel|easy pace|not too (busy|packed)|take it easy|laid[- ]back/.test(t)) p.pace = 'relaxed';
  if (/packed|as much as possible|action[- ]packed|busy schedule|see everything/.test(t)) p.pace = 'packed';
  if (/vegan/.test(t)) p.diet = 'vegan'; else if (/vegetarian/.test(t)) p.diet = 'vegetarian';
  if (/wheelchair|accessib|mobility|step[- ]free/.test(t)) p.accessible = true;
  if (/\bkids?\b|children|family|toddler/.test(t)) p.family = true;
  const fit = /(beginner|unfit|not very fit|easy hikes?|low fitness)/.test(t) ? 'easy' : /(very fit|experienced hiker|challenging|demanding|strenuous)/.test(t) ? 'hard' : null;
  if (fit) p.fitness = fit;
  return p;
}

function constraintsFor(sentence, matchIndex) {
  const s = sentence.toLowerCase();
  const c = {};
  const wd = /\b(?:on|this|next)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b/.exec(s) || /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.exec(s);
  if (wd) { c.weekday = U.WEEKDAYS.findIndex(w => w.toLowerCase() === wd[1]); c.hard = true; }
  const dn = /\b(?:on\s+)?(?:the\s+)?(first|second|third|fourth|fifth|sixth|seventh|last|final)\s+day\b|\bday\s+(\d{1,2})\b/.exec(s);
  if (dn) {
    const order = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, last: -1, final: -1 };
    c.dayNumber = dn[2] ? +dn[2] : order[dn[1]]; c.hard = true;
  }
  const before = s.slice(Math.max(0, matchIndex - 45), matchIndex);
  const clause = s.slice(matchIndex).split(/,|;| and (?=(go|eat|do|have|see|visit|take|try|finish|end|start))/)[0];
  const around = before.split(/,|;| and /).pop() + ' ' + clause;
  // weather words bind to the activity's own clause, or to a leading "If it's sunny, ..." for the whole sentence
  const SUN = /sunny|sunshine|in the sun\b|good weather|nice weather|clear (day|sky|skies|weather)|blue sk(y|ies)/;
  const DRY = /not raining|no rain|dry (day|weather)|(when|if) it(?:'?s| is) dry|on a dry day|in dry weather|stays dry/;
  const wOf = str => SUN.test(str) ? 'sun' : DRY.test(str) ? 'dry' : null;
  const w = wOf(clause.split(/ and /)[0] + ' ' + before.split(/,|;| and /).pop()) || (/^\s*(if|when|whenever|on (a )?(sunny|dry|clear))\b/.test(s) ? wOf(s.slice(0, matchIndex)) : null);
  if (w) c.weather = w;
  if (/(finish|end)(ing)? (the|each|every|my|our) (day|evening) (with|by)\s*(a |an |the |some )?(\w+ )?$|last thing\s*(is |will be )?(a |an )?$|to end the day\s*$/.test(before)) c.order = 'last';
  else if (/(start|begin)(ning)? (the|each|every|my|our) day (with|by)\s*(a |an |the |some )?(\w+ )?$|first thing\s*$/.test(before)) c.order = 'first';
  if (/\b(in the )?morning\b/.test(around)) c.timeOfDay = 'morning';
  else if (/\bafternoon\b/.test(around)) c.timeOfDay = 'afternoon';
  else if (/\b(sunset|sundown|golden hour|dusk)\b/.test(around)) c.timeOfDay = 'sunset';
  else if (/\b(evening|tonight|at night)\b/.test(around)) c.timeOfDay = 'evening';
  if (/\bevery (day|night|evening)\b|\beach (day|night|evening)\b|\bdaily\b/.test(around)) c.repeat = true;
  if (/\b(must|need to|have to|has to|required|definitely|absolutely)\b/.test(s)) c.hard = true;
  if (/\b(prefer|ideally|if possible|would be nice|maybe|perhaps)\b/.test(s)) c.soft = true;
  return c;
}

// Well-known attractions people name directly; the planner looks these up by name.
// The third value is the activity a bare mention implies ("visit KODE" is a museum visit).
const NAMED_PLACES = [
  [/fl[øo]ibanen|fl[øo]yen/i, 'Fløibanen', 'viewpoint'], [/ulriken/i, 'Ulriken', 'viewpoint'], [/fjellheisen/i, 'Fjellheisen', 'viewpoint'],
  [/loen skylift/i, 'Loen Skylift', 'viewpoint'], [/stegastein/i, 'Stegastein', 'viewpoint'], [/holmenkollen/i, 'Holmenkollbakken', 'sightseeing'],
  [/vigeland/i, 'Vigelandsparken', 'sightseeing'], [/\bmunch\b/i, 'MUNCH', 'museum'], [/\bkode\b/i, 'KODE', 'museum'],
  [/polaria/i, 'Polaria', 'zoo'], [/fram museum|frammuseet/i, 'Frammuseet', 'museum'], [/nidaros/i, 'Nidarosdomen', 'church'],
  [/arctic cathedral|ishavskatedralen/i, 'Ishavskatedralen', 'church'], [/bryggen/i, 'Bryggen', 'sightseeing'],
  [/bergen aquarium|akvariet/i, 'Akvariet i Bergen', 'zoo'], [/opera ?house|operahuset/i, 'Oslo Opera House', 'viewpoint'],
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
      const a = ACT[id];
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
        return gap.length <= 12 && !/[,;]| and | then | or /i.test(gap); // "Munch museum", "dinner at Bryggen"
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
      const clause = sent.slice(Math.max(0, f.at - 40), f.at + f.text.length + 50).split(/[,;:]| and | then /).find(x => x.includes(f.text)) || '';
      const named = f.id === 'dinner' || f.id === 'lunch' || ACT[f.id].kind !== 'night' ? NAMED_PLACES.find(([r]) => r.test(clause))?.[1] || null : null;
      const item = { key: `${f.id}-${out.length + 1}`, type: f.id, label: f.implied && named ? named : ACT[f.id].label, text: f.text, sentence: sentIdx, constraints: c, cuisine, dest: destIn(clause), named };
      if (/wine/i.test(sent) && f.id === 'dinner') item.wine = true;
      if ((f.id === 'hiking' || f.id === 'walk') && /\b(short|easy|gentle|small|little|light)\b/i.test(clause)) item.short = true;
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
  sauna: ['city'], spa: ['city'], swimming: ['city'], 'via-ferrata': ['mountain', 'fjord'], tasting: ['fjord']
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

// "near me", "close to home", "within 3 hours", "a short trip": the traveller wants a place close to where they start.
function findNearness(text) {
  const t = U.fold(text);
  const hours = /\bwithin (?:about |around |roughly )?(\d+(?:[.,]\d)?|an?|one|two|three|four|five|six) ?(?:h\b|hrs?\b|hours?)/.exec(t);
  const h = hours ? (num(hours[1].replace(',', '.')) ?? (/^an?$/.test(hours[1]) ? 1 : null)) : null;
  const near = /\b(near (me|us|home|here|where (i|we) (live|am|are))|close (to )?(me|us|home|by)|nearby|not (too )?far( away)?|short (trip|drive|ride|journey)|day trip)\b/.test(t);
  return h || near ? { hours: h, near: true } : null;
}

function inferDestinations(text, activities, month, prefs, days, from = null) {
  const t = U.fold(text);
  const nearness = from ? findNearness(text) : null;
  // travelling by train or car: only land journeys count when judging what is close
  const groundOnly = prefs.noFlights || prefs.transport === 'car' || (/\b(train|rail)\b/.test(t) && !/\b(fly|flight|plane)\b/.test(t));
  const scores = DESTINATIONS.map(d => {
    let s = 0; const why = [];
    for (const a of activities) {
      const act = ACT[a.type];
      const sc = seasonCheck(act, d, month);
      if (sc.ok) {
        s += act.where ? 3 : (act.minLat ? 2.5 : 1); if ((AFFINITY[a.type] || []).some(k => d.kinds.includes(k))) s += 1;
        // the further north (towards the auroral oval), the better the odds of seeing the lights
        if (a.type === 'northern-lights') s += U.clamp((d.lat - 62) / 4, 0, 1.5);
      }
      else s -= sc.soft ? 0.5 : 2;
    }
    if (!activities.length && ['oslo', 'bergen', 'tromso'].includes(d.id)) s += 0.5;
    const kw = [[/fjord/, 'fjord'], [/arctic|north(ern)? norway|polar/, 'arctic'], [/mountain|peaks|alps/, 'mountain'], [/\bcity|cities|urban|culture/, 'city'], [/island|archipelago/, 'island'], [/beach|coast|seaside|by the sea|ocean/, 'coast'], [/ski/, 'ski']];
    for (const [r, k] of kw) if (r.test(t) && d.kinds.includes(k)) { s += 1.5; why.push(k); }
    if (d.best.includes(month)) s += 0.8;
    if (prefs.crowd === 'avoid' && ['senja', 'alesund', 'alta', 'roros', 'vesteralen', 'atlantic-road'].includes(d.id)) s += 0.8;
    if (prefs.crowd === 'avoid' && ['bergen', 'geiranger', 'flam', 'preikestolen'].includes(d.id)) s -= 0.4;
    // Where the trip starts: close places win when asked for, and short trips lean towards them a little.
    // Closeness is travel time, so a place with a direct flight counts as close as a long drive.
    if (from) {
      const h = from.abroad ? 3 + U.haversineKm(from, d) / 700 : travelHours(from, d, { noFly: groundOnly });
      const atHome = !from.abroad && U.haversineKm(from, d) < 25 && !/staycation|in (my|our) (city|town)|locally|at home/.test(t);
      if (atHome) s -= 2.5; // that is where the traveller already is, not a trip
      if (nearness?.hours) s += h <= nearness.hours ? 2 : -3 - (h - nearness.hours);
      else if (nearness) s -= (from.abroad ? h : Math.min(U.haversineKm(from, d) / 70, h + 1)) * 0.7; // "near" means near by land, unless flying is much quicker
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

function nextFriday(today) { const wd = U.weekday(today); return U.addDays(today, ((4 - wd + 7) % 7) || 7); }

/**
 * Built-in parser. form = { startDate, days, travelers, budget, currency, origin } from the planner form (all optional).
 */
function parseRequest(text, form = {}, today = U.osloDate()) {
  const notes = [];
  const dates = findDates(text, today);
  const days = findDays(text) || dates.days || form.days || 4;
  let startDate = dates.start || form.startDate || nextFriday(today);
  // "a weekend" with no date in the text: start on the Friday of that week (or the next one)
  if ((!dates.start || dates.approximate) && /\bweekend\b/i.test(text) && U.weekday(startDate) !== 4) {
    let f = startDate;
    if (U.weekday(f) === 5 && U.addDays(f, -1) > today) f = U.addDays(f, -1);
    else while (U.weekday(f) !== 4) f = U.addDays(f, 1);
    startDate = f;
    notes.push(`A weekend, so the trip runs from Friday ${startDate}. Change the dates in the form if needed.`);
  }
  if (dates.approximate && !notes.length) notes.push(`You named a month, so the trip starts on ${startDate}. Change the dates in the form if needed.`);
  const travelers = findTravelers(text) || form.travelers || 2;
  const budget = findBudget(text) || (form.budget ? { amount: Number(form.budget), currency: form.currency || 'NOK' } : null);
  const prefs = findPrefs(text);
  const activities = findActivities(text);
  // A country named as the place to go (not where the traveller comes from) is outside the app's reach.
  const other = /\b(italy|spain|france|portugal|greece|sweden|denmark|finland|iceland|germany|croatia|switzerland|austria|scotland|ireland|england|japan|thailand|usa|america|canada)\b/i.exec(text);
  const fromAbroad = other && /\b(from|leaving|departing|live in|living in|based in|home in|fly(ing)? in from|coming from)\s+(the\s+)?$/i.test(text.slice(0, other.index));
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
  }
  const namedNights = destinations.reduce((t, d) => t + (d.nights || 0), 0);
  let totalDays = days;
  if (namedNights && destinations.every(d => d.nights)) totalDays = Math.max(days, namedNights + 1);
  return normalizeSpec({
    request: text, startDate, days: totalDays, travelers, budget, prefs, activities, destinations, destinationReason,
    origin: origin || form.origin || null, from: form.from || null, notes, parsedBy: 'built-in'
  });
}

// Make any spec (from the built-in parser or an AI model) safe and complete.
function normalizeSpec(spec) {
  const today = U.osloDate();
  const out = { ...spec };
  out.days = U.clamp(Math.round(Number(spec.days) || 4), 1, 14);
  out.startDate = /^\d{4}-\d{2}-\d{2}$/.test(spec.startDate || '') && spec.startDate >= today ? spec.startDate : nextFriday(today);
  out.endDate = U.addDays(out.startDate, out.days - 1);
  out.travelers = U.clamp(Math.round(Number(spec.travelers) || 2), 1, 12);
  out.prefs = { pace: 'balanced', hotelTier: 'comfort', transport: 'any', ...(spec.prefs || {}) };
  out.prefs.dayStart = Math.max(7 * 60, out.prefs.wakeAfter ? out.prefs.wakeAfter + 45 : (out.prefs.earliest || 8 * 60 + 30));
  out.prefs.dayEnd = 22 * 60 + 30;
  // destinations
  const seen = new Set();
  out.destinations = (spec.destinations || []).map(d => {
    const id = typeof d === 'string' ? d : d.id;
    const match = DEST[id] ? id : (DESTINATIONS.find(x => [x.name, ...x.aliases].some(a => U.fold(a) === U.fold(id || ''))) || {}).id;
    return match && !seen.has(match) ? (seen.add(match), { id: match, nights: d.nights ? Math.max(1, Math.round(d.nights)) : null }) : null;
  }).filter(Boolean).slice(0, 4);
  if (!out.destinations.length) out.destinations = [{ id: 'oslo', nights: null }];
  // activities
  out.activities = (spec.activities || []).map((a, i) => {
    const type = ACT[a.type] ? a.type : (ACTIVITIES.find(x => x.re.test(a.type || a.label || '')) || {}).id;
    if (!type) return null;
    const dest = DEST[a.dest] ? a.dest : destIn(`${a.label || ''} ${a.text || ''}`);
    const c = { ...(a.constraints || {}) };
    // a fixed start (event or tour departure) and a fixed date, as the AI planner can set them
    if (c.at != null) { const at = Math.round(Number(c.at)); if (Number.isFinite(at) && at >= 0 && at < 27 * 60) c.at = at; else delete c.at; }
    if (c.date != null && !(/^\d{4}-\d{2}-\d{2}$/.test(c.date) && c.date >= out.startDate && c.date <= out.endDate)) delete c.date;
    for (const k of ['weekday', 'dayNumber']) if (c[k] == null) delete c[k];
    const venue = cleanVenue(a.venue);
    return {
      key: a.key || `${type}-${i + 1}`, type, label: String(a.label || ACT[type].label).slice(0, 80), text: a.text || null, constraints: c, cuisine: a.cuisine || [], wine: !!a.wine,
      named: typeof a.named === 'string' && a.named.trim() ? a.named.trim().slice(0, 60) : null, short: !!a.short, dest: dest && out.destinations.some(d => d.id === dest) ? dest : null,
      ...(venue ? { venue } : {}), ...(a.why ? { why: String(a.why).slice(0, 300) } : {}),
      ...(Array.isArray(a.price) && a.price.length === 2 && a.price.every(v => Number.isFinite(Number(v))) ? { price: a.price.map(v => Math.max(0, Math.round(Number(v)))) } : {})
    };
  }).filter(Boolean).slice(0, 30);
  // where the trip starts: a destination id or place name from the text, and the app's starting point
  out.origin = typeof spec.origin === 'string' ? (spec.origin.trim().slice(0, 80) || null) : (originMod.clean(spec.origin, 'request') || null);
  out.from = originMod.clean(spec.from) || null;
  if (spec.budget && spec.budget.amount) out.budget = { amount: Number(spec.budget.amount), currency: (spec.budget.currency || 'NOK').toUpperCase() };
  else out.budget = null;
  out.notes = spec.notes || [];
  return out;
}

module.exports = { inferDestinations, travelHours, destIn, parseRequest, normalizeSpec, findActivities, findBudget, findDays, findDates, findTravelers, findPrefs, findDestinations, findOrigin, findNearness };
