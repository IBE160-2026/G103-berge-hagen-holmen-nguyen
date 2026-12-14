'use strict';
// The scheduling engine: places requested activities on days and times, respecting hard
// constraints (fixed days, season, daylight, opening windows, travel) and optimising soft ones
// (weather wishes, pace, spread, distance). Pure function of the gathered context.
const U = require('../lib/util');
const noaa = require('../providers/noaa');
const { byId: DEST } = require('./destinations');
const { byId: ACT, seasonCheck, monthsText, lower } = require('./catalog');
const B = require('./booking');
const { estimateCosts, hotelNightRange } = require('./costs');
const H = require('./hours');
const { publicHoliday, halfHoliday } = require('./words');
const fixedAt = a => (Number.isFinite(a?.constraints?.at) ? a.constraints.at : null);

const CONF = { high: 1, medium: 0.75, low: 0.5, 'very low': 0.3, climate: 0.15 };
const TIERS_DOWN = { upscale: ['comfort', 'budget'], comfort: ['budget'], budget: [] };
const PACE = { relaxed: 2, balanced: 3, packed: 5 };
const BUFFER = 15;

const ALTERNATIVES = {
  'water-skiing': ['swimming', 'sauna'], 'dog-sledding': ['reindeer', 'snowshoeing'], 'whale-watching': ['rib-safari', 'fjord-cruise'],
  'northern-lights': ['viewpoint'], skiing: ['cross-country', 'snowshoeing'], kayaking: ['fjord-cruise'], beach: ['sauna', 'swimming'],
  hiking: ['walk', 'viewpoint'], 'via-ferrata': ['viewpoint'], 'scuba-diving': ['zoo', 'rib-safari'], snowmobile: ['dog-sledding'],
  rafting: ['kayaking'], glacier: ['hiking'], 'midnight-sun': ['viewpoint'], cycling: ['walk']
};

// ---------- helpers -------------------------------------------------------------
function travel(a, b, mode) {
  if (!a || !b) return { minutes: 0, km: 0, mode: 'none' };
  const km = U.haversineKm(a, b) * 1.3;
  if (km < 0.15) return { minutes: 0, km: 0, mode: 'none' };
  if (km <= 1.6) return { minutes: Math.round(km * 13), km: U.round(km, 1), mode: 'walk' };
  if (mode === 'car') return { minutes: Math.round(km <= 20 ? 6 + km * 1.4 : 10 + km / 65 * 60), km: U.round(km, 1), mode: 'car' };
  return { minutes: Math.round(km <= 15 ? 10 + km * 2.2 : 15 + km / 55 * 60), km: U.round(km, 1), mode: km <= 15 ? 'bus or taxi' : 'bus, train or car' };
}

function lightWindow(sun) {
  // usable light for outdoor plans = the stretch of daylight plus civil twilight around solar noon
  if (!sun) return { start: 8 * 60, end: 16 * 60, len: 480 };
  if (sun.polar === 'midnight-sun') return { start: 0, end: 1440, len: 1440, polar: 'midnight-sun' };
  const noon = sun.solarNoon || 720;
  const runs = []; let cur = null;
  for (const g of sun.segments || []) {
    const lit = g.phase === 'day' || g.phase === 'civil';
    if (lit) { if (cur && g.from - cur.end <= 1) cur.end = g.to; else { cur = { start: g.from, end: g.to }; runs.push(cur); } }
    else cur = null;
  }
  const run = runs.find(r => r.start <= noon && r.end >= noon) || runs.sort((a, b) => (b.end - b.start) - (a.end - a.start))[0];
  if (!run) {
    // polar night without civil twilight (e.g. Svalbard in December): only the brightest hour or two
    return sun.usableLightMin > 30 ? { start: noon - 60, end: noon + 60, len: 120, polar: sun.polar } : { start: noon - 30, end: noon + 30, len: 60, polar: sun.polar, dark: true };
  }
  return { start: run.start, end: run.end, len: run.end - run.start, polar: sun.polar };
}

function auroraNight(ctx, day) {
  const sun = ctx.sun[day.destId]?.[day.date];
  const dest = DEST[day.destId];
  const dark = !!sun && sun.polar !== 'midnight-sun' && sun.segments.some(s => s.phase === 'night' && s.to > 17 * 60);
  let kpMax = null;
  if (ctx.kp?.length) {
    const from = U.osloInstant(day.date, 18 * 60).getTime(), to = U.osloInstant(day.date, 26 * 60).getTime();
    const vals = ctx.kp.filter(k => { const t = Date.parse(k.time); return t >= from - 3 * 3600e3 && t <= to; }).map(k => k.kp);
    if (vals.length) kpMax = Math.max(...vals);
  }
  const w = ctx.weather[day.destId]?.byDate[day.date];
  const cloud = w?.cloudNight ?? (w?.confidence === 'climate' ? null : w?.cloudDay ?? null);
  return { ...noaa.nightOutlook({ lat: dest.lat, kpMax, cloud, dark }), kpMax, cloud, dark };
}

function weatherScore(ctx, day, act, req) {
  const w = ctx.weather[day.destId]?.byDate[day.date];
  if (!w) return { s: 0, fit: null };
  const conf = CONF[w.confidence] ?? 0.3;
  const pref = req.constraints.weather === 'sun' ? (act.kind === 'night' ? 'clear-night' : 'sun') : (req.constraints.weather || act.weather?.prefer);
  let sens = act.weather?.sensitive ?? 0.4;
  if (req.constraints.weather) sens = Math.max(sens, 0.95);
  let v = 0.6; const notes = [];
  if (pref === 'sun') { v = w.sunScore ?? 0.4; }
  else if (pref === 'dry') { v = w.dryScore ?? 0.5; }
  else if (pref === 'clear-night') { const a = auroraNight(ctx, day); v = a.score ?? 0.4; }
  if (act.weather?.windMax && w.windMax != null && w.windMax > act.weather.windMax) { v *= 0.3; notes.push(`wind up to ${w.windMax} m/s`); }
  const fit = v >= 0.62 ? 'good' : v >= 0.4 ? 'fair' : 'poor';
  // expected quality: a far-off forecast counts less and drifts towards a typical day
  const expected = conf * v + (1 - conf) * 0.45;
  return { s: sens * (expected - 0.5) * 4, v, fit, conf: w.confidence, notes };
}

function fitsSeason(ctx, act, day) { return seasonCheck(act, DEST[day.destId], U.monthOf(day.date), day.date); }

function matchesDay(req, day, days) {
  const c = req.constraints || {};
  if (c.date && day.date !== c.date) return false;
  if (c.weekday != null && U.weekday(day.date) !== c.weekday) return false;
  if (c.dayNumber != null) {
    const n = c.dayNumber < 0 ? days.length + c.dayNumber + 1 : c.dayNumber;
    if (day.index !== n - 1) return false;
  }
  return true;
}

// ---------- venue choice -------------------------------------------------------------
const NAME_HINTS = {
  'whale-watching': /whale|hval|orca|marine|sea safari|havsafari/i, 'dog-sledding': /husky|dog|hunde|sled|kennel|mushing/i,
  'northern-lights': /aurora|nordlys|northern lights|arctic guide/i, 'fjord-cruise': /fjord|cruise|boat|båt|sightseeing/i,
  'rib-safari': /rib|safari|boat|båt|eagle|ørn/i, snowmobile: /snowmobile|scooter|safari/i, reindeer: /reindeer|rein|sami|sámi|lavvo/i,
  'king-crab': /crab|krabbe/i, kayaking: /kayak|kajakk|padl|paddl/i, fishing: /fish|fiske/i, wildlife: /safari|wildlife|bird|fugl/i,
  snowshoeing: /snowshoe|truger|guide/i, 'via-ferrata': /ferrata|klatr|climb/i, rafting: /raft/i, glacier: /glacier|bre/i
};
const CUISINE_TAGS = { italian: /italian|pizza|pasta/, seafood: /seafood|fish|sushi/, japanese: /japanese|sushi|ramen/, spanish: /spanish|tapas/, steak_house: /steak/, burger: /burger/, regional: /regional|norwegian|nordic|local/, indian: /indian/, thai: /thai/, french: /french/, vegetarian: /vegetarian|vegan/ };

const NOT_FOR_VISITORS = /senior|pensjonist|kantine|canteen|skole|school|sykehus|hospital|bedrift|ansatt|studentkaf|student caf|universitet|barnehage|eldresenter|helsehus|menighet/i;
// chains and fast food are fine for a quick lunch, not for a dinner someone asked for
const CHAIN = /peppes|dolly dimple|\begon\b|mcdonald|burger king|max burgers|subway|domino|pizzabakeren|o'learys|tgi friday|big bite|espresso house|starbucks|baker brun|deli de luca|kebab|grill ?bar|narvesen|7-eleven/i;

// "mostly cloudy (80% cloud), 2 mm rain": told from the numbers, so the words never contradict them
function skyText(w) {
  if (!w) return 'no forecast yet';
  const c = w.cloudDay;
  const sky = c == null ? String(w.symbol?.label || 'unsettled').toLowerCase() : c >= 85 ? 'overcast' : c >= 55 ? 'mostly cloudy' : c >= 25 ? 'partly cloudy' : 'mostly clear';
  return `${sky}${c != null ? ` (${c}% cloud)` : ''}${w.precip >= 0.5 ? `, ${w.precip} mm rain` : ''}`;
}

function chooseVenue(list, { near, req, prefs, used, month, date = null, at = null, dur = 60, exclude = null }) {
  if (!list?.length) return null;
  const want = (req?.cuisine || []).map(c => CUISINE_TAGS[c]).filter(Boolean);
  const scored = list.filter(p => !exclude?.has(p.id)).map(p => {
    let s = near ? U.haversineKm(near, p) : (p.distanceKm || 0);
    // open at the time of the visit (map data): a closed place is a last resort, one that opens much later a weaker pick
    if (date && p.openingHours && !p.named) {
      const f = H.fit(p.openingHours, date, at ?? 9 * 60, dur);
      if (f?.closed) s += 40; else if (f?.tooShort) s += 12; else if (f && at != null && f.start - at > 45) s += Math.min(6, (f.start - at) / 30);
    }
    if (want.length) s += want.some(r => r.test((p.cuisine || '') + ' ' + p.name.toLowerCase())) ? -3 : 1.5;
    if (prefs.outdoorSeating) s += p.outdoorSeating ? -0.8 : 0.3;
    if (prefs.diet && p[prefs.diet] && p[prefs.diet] !== 'no') s -= 1;
    if (p.rating) s -= (p.rating - 4) * 1.2;
    if (p.temporarilyClosed) s += 50;
    if (NOT_FOR_VISITORS.test(p.name)) s += 6; // a staff canteen or a seniors' café is not a visitor's lunch
    if (req && (req.type === 'dinner' || req.type === 'lunch') && (CHAIN.test(p.name) || /fast_food|food_court/.test(p.kind || ''))) s += 3;
    else if (!req && (CHAIN.test(p.name) || /fast_food|food_court/.test(p.kind || ''))) s += 1.5; // a local café beats a chain for a suggested meal
    if (p.named) s -= 20;
    // a sight, museum or church with its own encyclopedia article is usually the one worth the visit
    if (req && !['dinner', 'lunch', 'cafe', 'bar'].includes(req.type) && (p.wikipedia || p.wikidata)) s -= 1.5;
    if (p.known) s -= 8; // the place the town is known for (the Christmas market at Festplassen)
    if (p.nearNamed) s -= 6;
    if (used?.has(p.id)) s += 4;
    if (prefs.accessible && p.wheelchair === 'no') s += 3;
    return { p, s };
  }).sort((a, b) => a.s - b.s);
  return scored[0]?.p || null;
}

function placeOut(p, extra = {}) {
  if (!p) return null;
  return {
    id: p.id, name: p.name, lat: p.lat, lon: p.lon, address: p.address || null, website: p.website || null, phone: p.phone || null,
    openingHours: p.openingHours || null, hoursText: p.hoursText || null, rating: p.rating ?? null, ratingCount: p.ratingCount ?? null,
    cuisine: p.cuisine || null, outdoorSeating: p.outdoorSeating ?? null, stars: p.stars ?? null, kind: p.kind || null,
    source: p.source || null, sourceUrl: p.sourceUrl || null, mapsUrl: p.mapsUrl || null,
    generic: p.generic || undefined, search: p.search || undefined, named: p.named || undefined, ...extra
  };
}

// ---------- main ---------------------------------------------------------------------
function schedule(ctx, opts = {}) {
  const { spec } = ctx;
  const pins = opts.pins || {};
  const prefs = spec.prefs;
  const mode = prefs.transport === 'car' ? 'car' : 'public';
  const paceMax = PACE[prefs.pace] || 3;
  const issues = [];
  const days = ctx.days.map(d => {
    const sun = ctx.sun[d.destId]?.[d.date];
    const dest = DEST[d.destId];
    return {
      ...d, destName: dest.name, weekday: U.WEEKDAYS[U.weekday(d.date)], sun, light: lightWindow(sun),
      weather: ctx.weather[d.destId]?.byDate[d.date] || null, open: prefs.dayStart, close: prefs.dayEnd,
      assigned: [], items: [], alerts: (ctx.alerts[d.destId] || []).filter(a => !a.ends || U.osloDate(new Date(a.ends)) >= d.date)
    };
  });
  // transport shapes the edges of days
  const inbound = ctx.transport.inbound, outbound = ctx.transport.outbound;
  if (inbound?.endMin != null) days[0].open = Math.max(days[0].open, inbound.endMin + 30);
  for (const t of ctx.transport.transfers) if (t.endMin != null && days[t.dayIndex]) days[t.dayIndex].open = Math.max(days[t.dayIndex].open, t.endMin + 30);
  if (outbound?.startMin != null) {
    const last = days[days.length - 1];
    const hasAir = outbound.kind === 'flight-est' || (outbound.legs || []).some(l => l.mode === 'air');
    last.close = Math.min(last.close, outbound.startMin - (hasAir ? 45 : 20));
  }

  // ---- requests (repeat "every night" requests per day) ----
  const reqs = [];
  for (const r of spec.activities) {
    const act = ACT[r.type]; if (!act) continue;
    if (r.constraints?.repeat) {
      days.forEach((d, i) => reqs.push({ ...r, key: `${r.key}@${i}`, baseKey: r.key, constraints: { ...r.constraints, dayNumber: i + 1, hard: true }, repeatOf: r.key }));
    } else reqs.push({ ...r, baseKey: r.key });
  }

  // ---- candidate days ----
  const candidates = (req, bound = true) => {
    const act = ACT[req.type];
    const out = []; const reasons = new Set();
    for (const day of days) {
      if (!matchesDay(req, day, days)) continue;
      if (bound && req.dest && day.destId !== req.dest) continue;
      const sc = fitsSeason(ctx, act, day);
      if (!sc.ok && !sc.soft) { reasons.add(sc.reason); continue; }
      if (act.light === 'dark' && !day.sun?.segments.some(s => s.phase === 'night' && s.to > 17 * 60)) { reasons.add(`It does not get dark in ${day.destName} at this time of year.`); continue; }
      if (act.light === 'midnight-sun' && day.sun?.polar !== 'midnight-sun') { reasons.add(`There is no midnight sun in ${day.destName} on these dates.`); continue; }
      const late = act.kind === 'night' || act.kind === 'evening';
      const at = fixedAt(req);
      if (at != null) {
        // a fixed start (event, tour departure): it has to fall inside the time this day has free
        const lastEnd = late && day.role !== 'depart' && day.role !== 'single' ? 27 * 60 : day.close + 30;
        if (at < day.open - 20 || at + act.minutes > lastEnd) { reasons.add(`${req.label} starts at ${U.hhmm(at)}, which does not fit ${day.weekday} around the travel.`); continue; }
        out.push({ day, w: weatherScore(ctx, day, act, req), soft: sc.soft ? sc.reason : null });
        continue;
      }
      const open = Math.max(day.open, act.window[0]);
      const close = late && day.role !== 'depart' && day.role !== 'single' ? act.window[1] : Math.min(day.close, act.window[1]);
      let avail = close - open;
      if (act.light === 'required') avail = Math.min(close, day.light.end + 20) - Math.max(open, day.light.start);
      if (avail < act.minutes * (act.light === 'required' ? 0.7 : 1)) {
        reasons.add(act.light === 'required' ? `Not enough daylight on ${day.weekday} for ${lower(act.label)} (${U.hhmm(day.light.start)}–${U.hhmm(day.light.end)}).` : `${day.weekday} is too short for ${lower(act.label)}.`);
        continue;
      }
      if (ctx.venues[day.destId]?.[req.type] && !ctx.venues[day.destId][req.type].length && !['tour', 'none', 'website'].includes(act.book) && !act.usesHike && act.kind !== 'night') {
        reasons.add(`No ${lower(act.label)} venue found near ${day.destName} in the map data.`); continue;
      }
      const w = weatherScore(ctx, day, act, req);
      out.push({ day, w, soft: sc.soft ? sc.reason : null });
    }
    if (bound && req.dest && !out.length && !req.venue && !req.suggested) return candidates(req, false);
    return { list: out, reasons: [...reasons] };
  };

  const order = reqs.map(r => ({ r, c: candidates(r) }));
  const sens = r => Math.max(ACT[r.type].weather?.sensitive ?? 0, r.constraints.weather ? 0.95 : 0);
  // what the traveller asked for comes first; the planner's own suggestions take what is left
  order.sort((a, b) => (pins[b.r.key] ? 1 : 0) - (pins[a.r.key] ? 1 : 0)
    || (a.r.suggested ? 1 : 0) - (b.r.suggested ? 1 : 0)
    || (b.r.constraints.hard ? 1 : 0) - (a.r.constraints.hard ? 1 : 0)
    || a.c.list.length - b.c.list.length || sens(b.r) - sens(a.r) || ACT[b.r.type].minutes - ACT[a.r.type].minutes);

  const unplaced = [];
  const used = new Set();
  const banned = new Map(); // key -> Set(dayIndex)

  const assign = (r, c) => {
    const act = ACT[r.type];
    const ban = banned.get(r.key) || new Set();
    const scored = c.list.filter(x => !ban.has(x.day.index)).map(x => {
      const d = x.day;
      const load = d.assigned.reduce((t, a) => t + ACT[a.type].minutes, 0);
      const mains = d.assigned.filter(a => ACT[a.type].kind !== 'meal' && ACT[a.type].minutes >= 60).length;
      let s = x.w.s - load / 60 * 0.18;
      if (mains >= paceMax && !r.constraints.hard) s -= 3;
      if (act.intensity >= 3 && d.assigned.some(a => ACT[a.type].intensity >= 3)) s -= 1.5;
      if (['arrive', 'transfer', 'depart'].includes(d.role) && act.minutes >= 180 && act.kind !== 'night' && act.kind !== 'evening') s -= 0.6;
      if (d.assigned.some(a => a.type === r.type)) s -= 2;
      if (x.soft) s -= 1.5;
      if (r.suggested) s -= mains * 1.5 + (['arrive', 'transfer', 'depart'].includes(d.role) ? 0.8 : 0); // suggestions go to free days
      // the place's opening hours (map data): a named place closed that day, or every known place of the kind closed
      const list = ctx.venues[d.destId]?.[r.type] || [];
      const closedOn = v => { const sp = v.openingHours ? H.spansOn(v.openingHours, d.date) : null; return !!sp && !sp.length; };
      const namedV = list.find(v => v.named);
      if (namedV && closedOn(namedV)) s -= 4;
      else if (!namedV) { const known = list.filter(v => v.openingHours && H.spansOn(v.openingHours, d.date) != null); if (known.length >= 2 && known.every(closedOn)) s -= 2.5; }
      if (pins[r.key]?.date === d.date) s += 100;
      return { ...x, s };
    }).sort((a, b) => b.s - a.s);
    return scored[0] || null;
  };

  for (const { r, c } of order) {
    const best = assign(r, c);
    if (!best) { unplaced.push({ r, reasons: c.reasons.length ? c.reasons : ['No day in the trip fits.'] }); continue; }
    best.day.assigned.push({ ...r, w: best.w, softNote: best.soft });
  }

  // ---- lay out each day; push back what does not fit and retry on another day ----
  const layoutAll = () => {
    used.clear(); const failed = [];
    for (const day of days) { const res = layoutDay(ctx, day, { mode, used, pins }); day.items = res.items; for (const f of res.failed) failed.push({ day, f }); }
    return failed;
  };
  for (let round = 0; round < 6; round++) {
    const failed = layoutAll();
    if (!failed.length) break;
    let moved = false;
    for (const { day, f } of failed) {
      day.assigned = day.assigned.filter(a => a.key !== f.key);
      const ban = banned.get(f.key) || new Set(); ban.add(day.index); banned.set(f.key, ban);
      const entry = order.find(o => o.r.key === f.key);
      const best = round < 5 && entry ? assign(entry.r, entry.c) : null;
      if (best) { best.day.assigned.push({ ...entry.r, w: best.w, softNote: best.soft }); moved = true; }
      else unplaced.push({ r: entry?.r || f, reasons: [f.reason] });
    }
    if (!moved) { layoutAll(); break; }
  }

  // ---- hotels, and what the plan costs ----
  let stays = chooseHotels(ctx, days, prefs);
  let costs = estimateCosts(ctx, days, stays);
  // Over budget, and the traveller did not ask for a hotel standard: try cheaper hotels before saying so.
  let cheaper = null;
  if (costs.budget?.status === 'over' && !prefs.tierSet && stays.length) {
    for (const tier of TIERS_DOWN[prefs.hotelTier] || []) {
      const st = chooseHotels(ctx, days, { ...prefs, hotelTier: tier });
      const c = estimateCosts(ctx, days, st);
      if (c.total.min < costs.total.min - 200) { cheaper = { from: cheaper?.from || prefs.hotelTier, to: tier, saved: Math.round(((costs.total.min + costs.total.max) - (c.total.min + c.total.max)) / 2) + (cheaper?.saved || 0) }; stays = st; costs = c; }
      if (costs.budget?.status !== 'over') break;
    }
  }
  // insert check-in markers and travel legs
  for (const day of days) decorateDay(ctx, day, stays, mode);
  // free-time ideas: nothing already in the plan on another day ("Bryggen (UNESCO)" when Bryggen is on Saturday)
  const SYN = { akvariet: 'aquarium', fisketorget: 'fish', fiskemarkedet: 'fish', ishavskatedralen: 'arctic', nidarosdomen: 'nidaros', operahuset: 'opera' };
  const PLAIN = new Set(['the', 'and', 'with', 'from', 'over', 'tour', 'tours', 'unesco', 'museum', 'museums', 'visit', 'nearby', 'cable', 'trip', 'market', 'cruise', 'railway', 'church', 'cathedral', 'viewpoint', 'walk', 'park', 'beach', 'beaches', 'village', 'villages', 'hike', 'centre', 'safari', 'lights', 'northern', 'fjord', 'boat', 'trail', 'trails', 'ride', 'rides', 'town', 'island', 'bridge', 'waterfall', 'glacier', 'ski', 'skiing', 'christmas']);
  const tokens = (s, place) => new Set(U.fold(String(s).toLowerCase()).split(/[^a-z0-9]+/).map(w => SYN[w] || w).filter(w => w.length > 3 && !PLAIN.has(w) && w !== U.fold(place.toLowerCase())));
  for (const day of days) if (day.ideas?.length) {
    const seen = new Set(days.filter(d => d.destId === day.destId).flatMap(d => d.items.filter(i => i.kind === 'activity')).flatMap(i => [...tokens(`${i.title} ${i.place?.name || ''}`, day.destName)]));
    day.ideas = day.ideas.filter(h => ![...tokens(h, day.destName)].some(w => seen.has(w)));
  }

  // ---- issues: unplaced, weather mismatches, warnings ----
  const seenUnplaced = new Set();
  const placedKeys = new Set(days.flatMap(d => d.items.map(i => i.requestKey)).filter(Boolean));
  for (const { r, reasons } of unplaced) {
    if (r.suggested) continue; // the planner's own suggestion: dropped quietly when it does not fit
    if (seenUnplaced.has(r.baseKey || r.key)) continue; seenUnplaced.add(r.baseKey || r.key);
    if (r.repeatOf && placedKeys.has(r.repeatOf)) continue;
    const act = ACT[r.type];
    const suggestions = [];
    const dest = DEST[days[0].destId];
    const sc = seasonCheck(act, dest, U.monthOf(days[0].date), days[0].date);
    if (sc.altPlaces?.length) suggestions.push({ label: `Plan it in ${sc.altPlaces.slice(0, 2).map(id => DEST[id]?.name).join(' or ')} instead`, op: { op: 'add-destination', dest: sc.altPlaces[0] } });
    for (const alt of ALTERNATIVES[r.type] || []) suggestions.push({ label: `Swap for ${lower(ACT[alt].label)}`, op: { op: 'replace', key: r.baseKey || r.key, with: alt } });
    if (!sc.ok && !sc.altPlaces?.length) suggestions.push({ label: `It runs ${monthsText(act.months)}: move the trip`, op: null });
    else suggestions.push({ label: 'Add one more day', op: { op: 'days', delta: 1 } });
    if (act.summerAlt && !act.months.includes(U.monthOf(days[0].date))) suggestions.unshift({ label: act.summerAlt, op: null });
    issues.push({ id: `unplaced-${r.baseKey || r.key}`, severity: 'blocker', key: r.baseKey || r.key, title: `${r.label} could not be scheduled`, text: reasons[0], suggestions: suggestions.slice(0, 3) });
  }
  // weather wishes on fixed days
  for (const day of days) for (const it of day.items) {
    if (it.kind !== 'activity' || !it.request?.constraints?.weather) continue;
    if (it.fit?.weather === 'poor' && it.fit.conf && CONF[it.fit.conf] >= 0.5) {
      // only suggest days where it would actually fit (after arrival, before departure, in daylight if needed)
      const free = d => {
        let a = d.open, b = d.close;
        if (ACT[it.type].light === 'required' && d.light) { a = Math.max(a, d.light.start); b = Math.min(b, d.light.end + 20); }
        return b - a;
      };
      const better = days.filter(d => d.index !== day.index && d.destId === day.destId && free(d) >= it.end - it.start + 15)
        .map(d => ({ d, w: weatherScore(ctx, d, ACT[it.type], it.request) })).filter(x => x.w.v > (it.fit.v ?? 0) + 0.2).sort((a, b) => b.w.v - a.w.v)[0];
      issues.push({
        id: `weather-${it.requestKey}`, severity: 'warning', key: it.requestKey,
        title: `${it.title} on ${day.weekday}: weather does not match your wish`,
        text: `${day.weekday}: ${skyText(day.weather)}.` + (better ? ` ${better.d.weekday} looks better: ${skyText(better.d.weather)}.` : ' No other day looks clearer yet.'),
        suggestions: better ? [{ label: `Move it to ${better.d.weekday}`, op: { op: 'move', key: it.requestKey, day: better.d.index } }] : []
      });
    }
  }
  for (const day of days) for (const [key, text] of day.hoursWarn || []) if (day.items.some(i => i.requestKey === key)) issues.push({ id: `hours-${key}`, severity: 'warning', key, title: `${day.items.find(i => i.requestKey === key).title}: check the opening hours`, text, suggestions: [] });
  for (const day of days) for (const it of day.items) if (it.place?.search) issues.push({ id: `provider-${it.requestKey}`, severity: 'info', key: it.requestKey, title: `${it.title}: choose a provider`, text: `The map data lists no ${lower(ACT[it.type]?.label || it.title)} provider near ${day.destName}. The time is kept on ${day.weekday}; use the search links on the item to pick one.`, suggestions: [] });
  for (const day of days) for (const a of day.assigned) if (a.softNote && !a.suggested) issues.push({ id: `soft-${a.key}`, severity: 'info', key: a.key, title: a.label, text: a.softNote, suggestions: [] });
  if (spec.prefs.outdoorSeating && days.some(d => d.weather && d.weather.tMax < 10)) issues.push({ id: 'outdoor-seating', severity: 'info', title: 'Outdoor seating', text: 'Daytime highs are below 10 °C, so few restaurants serve outside. Places with outdoor seating are still preferred where the map data shows it.', suggestions: [] });

  if (cheaper) issues.push({
    id: 'budget-hotels', severity: 'info', title: 'Cheaper hotels to fit your budget',
    text: `The plan was over your budget, so it uses ${cheaper.to} hotels instead of ${cheaper.from} ones, which saves about ${Math.round(cheaper.saved / 100) * 100} NOK.`,
    suggestions: [{ label: `Back to ${cheaper.from} hotels`, op: { op: 'hotel', tier: cheaper.from } }]
  });
  // public holidays: shops close, and many museums and restaurants close or keep short hours
  const hol = days.map(d => ({ d, name: publicHoliday(d.date) || halfHoliday(d.date) })).filter(x => x.name);
  if (hol.length) issues.push({
    id: 'holidays', severity: 'info', title: hol.length > 1 ? 'Public holidays on your trip' : `${hol[0].name} on your trip`,
    text: `${hol.map(x => `${x.d.weekday} ${Number(x.d.date.slice(8))} ${U.MONTHS[U.monthOf(x.d.date) - 1].slice(0, 3)} (${x.name})`).join(', ')}: most shops are closed, and many museums and restaurants close or keep short hours${hol.some(x => halfHoliday(x.d.date)) ? ' (on Christmas Eve and New Year’s Eve from about 14:00)' : ''}. Book tables ahead and check opening hours.`,
    suggestions: []
  });
  // what the season means at each place
  for (const id of [...new Set(days.map(d => d.destId))]) {
    const month = U.monthOf(days.find(d => d.destId === id).date);
    for (const n of DEST[id]?.seasonNotes || []) if (n.months.includes(month)) issues.push({ id: `season-${id}`, severity: 'info', title: `${DEST[id].name} at this time of year`, text: n.text, suggestions: [] });
  }
  // children up late
  const late = prefs.family && days.flatMap(d => d.items.filter(i => i.kind === 'activity' && i.end > 23 * 60).map(i => ({ d, i })))[0];
  if (late) issues.push({ id: 'family-late', severity: 'info', key: late.i.requestKey, title: 'A late night with children', text: `${late.i.title} on ${late.d.weekday} ends around ${U.hhmm(late.i.end % 1440)}. Many tour operators take children only from about 6 to 8 years old: check before you book.`, suggestions: [] });
  if (costs.budget?.status === 'over') {
    issues.push({
      id: 'budget', severity: 'warning', title: 'Over budget',
      text: `The estimate is ${Math.round(costs.total.min).toLocaleString('en-US')}–${Math.round(costs.total.max).toLocaleString('en-US')} NOK, above your budget of ${Math.round(costs.budget.nok).toLocaleString('en-US')} NOK.`,
      suggestions: [
        (cheaper?.to || prefs.hotelTier) !== 'budget' ? { label: 'Choose a cheaper hotel', op: { op: 'hotel', tier: 'budget' } } : null,
        costs.priciest ? { label: `Drop ${lower(costs.priciest.label)}`, op: { op: 'remove', key: costs.priciest.key } } : null,
        spec.days > 2 ? { label: 'One day shorter', op: { op: 'days', delta: -1 } } : null
      ].filter(Boolean)
    });
  }
  return { days, stays, costs, issues };
}

// ---------- day layout ---------------------------------------------------------------
function layoutDay(ctx, day, opts) {
  // Try with a sit-down lunch first; if that pushes an activity out of the day, try without it.
  const snapshot = new Set(opts.used);
  const a = layoutDayInner(ctx, day, { ...opts, allowLunch: true });
  day.skipLunch = false;
  if (!a.failed.length || !a.items.some(i => i.type === 'lunch' && !i.requestKey)) return a;
  const used2 = new Set(snapshot);
  const b = layoutDayInner(ctx, day, { ...opts, used: used2, allowLunch: false });
  if (b.failed.length < a.failed.length) {
    opts.used.clear(); for (const v of used2) opts.used.add(v);
    day.skipLunch = true;
    return b;
  }
  return a;
}

function layoutDayInner(ctx, day, { mode, used, pins, allowLunch = true }) {
  const prefs = ctx.spec.prefs;
  const hoursWarn = day.hoursWarn = new Map();
  const dest = DEST[day.destId];
  const month = U.monthOf(day.date);
  const items = []; const failed = [];
  const start0 = { name: `${dest.name} centre`, lat: dest.lat, lon: dest.lon };
  let loc = start0, t = day.open;
  const light = day.light;
  const acts = day.assigned.map(a => ({ a, act: ACT[a.type] })).filter(x => x.act);
  const isNight = x => x.act.kind === 'night';
  const isEvening = x => x.act.kind === 'evening';
  const isFixed = x => fixedAt(x.a) != null;
  const dinnerReq = acts.find(x => x.a.type === 'dinner');
  const lunchReq = acts.find(x => x.a.type === 'lunch');
  // fixed-time activities (events, tour departures) are anchors: other plans are laid out around them
  const blockers = acts.filter(isFixed).map(x => ({ start: fixedAt(x.a) - 25, end: fixedAt(x.a) + x.act.minutes + BUFFER, x }));
  const clear = (s, dur) => { for (let k = 0; k < 8; k++) { const b = blockers.find(b => s < b.end && s + dur > b.start); if (!b) break; s = b.end; } return s; };
  const fixedDay = acts.filter(x => isFixed(x) && !isNight(x) && !isEvening(x) && x.act.kind !== 'meal');
  let daytime = acts.filter(x => !isNight(x) && !isEvening(x) && x.act.kind !== 'meal' && !isFixed(x));
  const night = acts.filter(isNight), evening = acts.filter(isEvening);
  const rank = x => (x.a.constraints.order === 'first' ? -100 : 0) + (x.a.constraints.order === 'last' ? 100 : 0) + (x.a.suggested ? 15 : 0)
    + (x.a.constraints.timeOfDay === 'morning' ? -20 : x.a.constraints.timeOfDay === 'afternoon' ? 20 : x.a.constraints.timeOfDay === 'sunset' ? 30 : 0)
    + (x.act.light === 'required' ? -10 - x.act.minutes / 60 : x.act.light === 'preferred' ? -5 : 0);
  // On short or polar days, daylight activities come first, even before a "finish the day with" wish.
  const shortLight = light.len < 9 * 60;
  daytime.sort((p, q) => rank(p) - rank(q));
  if (shortLight) daytime.sort((p, q) => (q.act.light === 'required') - (p.act.light === 'required') || rank(p) - rank(q));

  let lunchDone = !allowLunch || !!lunchReq || day.close < 12 * 60 + 30 || day.open > 14 * 60;
  const venue = (x, near, when = {}) => {
    if (x.a.venue) return require('./context').venuePlace(x.a, dest);
    if (x.act.usesHike && ctx.hikes[day.destId]) {
      const h = ctx.hikes[day.destId];
      return { id: `hike:${day.destId}`, name: h.name, lat: h.lat, lon: h.lon, source: 'TripWeaver trail notes', minutes: h.minutes, level: h.level, months: h.months };
    }
    let list = ctx.venues[day.destId]?.[x.a.type] || [];
    if (x.act.book === 'tour' || x.act.kind === 'night') list = list.filter(v => !/\b(bladet|avisa?|newspaper|redaksjon|forlag|trykkeri|media)\b/i.test(v.name)).filter(v => v.named || !/^(hotel|guest_house|hostel|motel|apartment|chalet|restaurant|cafe|bar|pub|fast_food|viewpoint|camp_site|cinema|theatre|arts_centre|museum|gallery|place_of_worship|school|library|supermarket|convenience|clothes|gift|bakery|pharmacy|bank|parking|bus_station|nightclub)$/.test(v.kind || '') && (x.act.re.test(v.name) || (NAME_HINTS[x.act.id] && NAME_HINTS[x.act.id].test(v.name))));
    const p = chooseVenue(list, { near, req: x.a, prefs, used, month, date: day.date, at: when.at ?? null, dur: when.dur ?? x.act.minutes, exclude: when.exclude || null });
    if (p) return p;
    if (when.exclude) return null; // looking for an open alternative: none
    if (x.act.book === 'tour' || x.act.kind === 'night' || x.act.book === 'none') return { id: `pickup:${day.destId}:${x.a.type}`, name: x.act.kind === 'night' || x.act.book === 'tour' ? `Tour pickup in ${dest.name}` : `${dest.name}`, lat: dest.lat, lon: dest.lon, source: 'Pickup point', generic: true };
    // a business the map data does not list: keep the time slot and let the person pick the provider
    if (x.act.book === 'website') return { id: `search:${day.destId}:${x.a.type}`, name: `Provider to choose in ${dest.name}`, lat: dest.lat, lon: dest.lon, source: 'Not in the map data', generic: true, search: true };
    return null;
  };
  const mealNear = () => (U.haversineKm(loc, dest) > 5 ? { lat: dest.lat, lon: dest.lon } : loc);
  const pushLunch = () => {
    const want = Math.max(t + 10, 11 * 60 + 30);
    const p = chooseVenue([...(ctx.cafes[day.destId] || []), ...(ctx.restaurants[day.destId] || [])], { near: mealNear(), req: null, prefs, used, month, date: day.date, at: want, dur: 60 });
    const tr = travel(loc, p, mode);
    let s = clear(Math.max(t + tr.minutes, 11 * 60 + 30), 60);
    const open = p?.openingHours ? H.fit(p.openingHours, day.date, s, 60) : null;
    if (open?.start > s && open.start - s <= 45) s = clear(open.start, 60);
    items.push(mealItem('lunch', s, 60, p, tr, day, dest));
    if (p) used.add(p.id);
    t = s + 60 + 5; if (p) loc = p;
    lunchDone = true;
  };

  // Within the same part of the day, go from place to place without crossing town twice: the nearest one next.
  if (daytime.length >= 2) {
    const anchor = new Map(daytime.map(x => [x, x.a.venue ? { lat: x.a.venue.lat, lon: x.a.venue.lon } : (x.act.usesHike && ctx.hikes[day.destId]) || venue(x, start0) || null]));
    const key = x => `${shortLight && x.act.light === 'required' ? 'L' : ''}${Math.round(rank(x) / 15)}`;
    const groups = [];
    for (const x of daytime) { const g = groups.find(g => g.k === key(x)); if (g) g.items.push(x); else groups.push({ k: key(x), items: [x] }); }
    const out = []; let here = start0;
    for (const g of groups) {
      const left = [...g.items];
      while (left.length) {
        let bi = 0, bd = Infinity;
        left.forEach((x, i) => { const a = anchor.get(x); const d = a ? U.haversineKm(here, a) : 0; if (d < bd) { bd = d; bi = i; } });
        const [x] = left.splice(bi, 1); out.push(x); here = anchor.get(x) || here;
      }
    }
    daytime = out;
  }
  for (const x of daytime) {
    const dur = x.a.minutes || (x.act.usesHike && ctx.hikes[day.destId]?.minutes ? Math.max(60, ctx.hikes[day.destId].minutes) : x.act.minutes);
    let p = venue(x, loc, { at: Math.max(t, x.act.window[0]), dur });
    if (!p) { failed.push({ key: x.a.key, reason: `No ${lower(x.act.label)} venue found near ${dest.name}.` }); continue; }
    if (!lunchDone && t >= 11 * 60 + 15 && t <= 14 * 60) pushLunch();
    const tr = travel(loc, p, mode);
    let s = Math.max(t + tr.minutes, x.act.window[0]);
    if (x.a.constraints.timeOfDay === 'afternoon') s = Math.max(s, 13 * 60);
    if (x.a.constraints.timeOfDay === 'sunset' && day.sun?.sunset != null && !day.sun.polar) s = Math.max(s, day.sun.sunset + 15 - dur);
    if (x.act.light === 'required') s = Math.max(s, light.start);
    // centre short daylight activities on the brightest part of a polar day
    if (x.act.light === 'required' && light.polar === 'polar-night') s = Math.max(s, Math.round(light.start + Math.max(0, (light.len - dur) / 2)));
    if (pins[x.a.key]?.date === day.date && pins[x.a.key].start != null) s = Math.max(s, pins[x.a.key].start);
    s = clear(s, dur);
    // opening hours (map data): wait for the doors to open, or go to another place of the kind that is open
    if (p.openingHours && !p.generic) {
      let f = H.fit(p.openingHours, day.date, s, dur);
      if ((f?.closed || f?.tooShort) && !p.named) {
        const alt = venue(x, loc, { at: s, dur, exclude: new Set([p.id]) });
        const fa = alt?.openingHours ? H.fit(alt.openingHours, day.date, Math.max(t + travel(loc, alt, mode).minutes, x.act.window[0]), dur) : alt ? { start: s } : null;
        if (alt && fa && !fa.closed && !fa.tooShort) { p = alt; f = fa; s = Math.max(s, fa.start); }
      }
      if (p.named && (f?.closed || f?.tooShort)) hoursWarn.set(x.a.key, f.closed ? `The map data says ${p.name} is closed on ${day.weekday}s. It is the place you named, so it stays in the plan: check its opening hours before you go.` : `The map data says ${p.name} is open ${H.describe(f.spans)} on ${day.weekday}, which is short for a ${U.dur(dur)} visit. Check before you go.`);
      else if (f?.closed) { failed.push({ key: x.a.key, reason: `${p.name} is closed on ${day.weekday}s (opening hours in the map data).` }); continue; }
      else if (f?.tooShort) { failed.push({ key: x.a.key, reason: `${p.name} is open ${H.describe(f.spans)} on ${day.weekday}, which does not leave ${U.dur(dur)} for the visit.` }); continue; }
      else if (f?.start > s) s = clear(f.start, dur);
    }
    // a free morning before an afternoon activity: lunch first
    if (!lunchDone && t <= 12 * 60 + 30 && s >= 13 * 60 + 15) { pushLunch(); s = Math.max(s, t + travel(loc, p, mode).minutes); }
    let e = s + dur;
    const lightEnd = light.end + 20;
    let runDur = dur, short = null;
    // a hike is out and back, so a short day can still hold part of it: walk out, turn back in time
    const fitHike = () => {
      const room = Math.floor((lightEnd - 10 - s) / 15) * 15;
      if (!x.act.usesHike || room < 120 || room >= dur) return false;
      runDur = room; short = { full: dur }; e = s + runDur; return true;
    };
    if (x.act.light === 'required' && e > lightEnd && !fitHike()) {
      failed.push({ key: x.a.key, reason: `Not enough daylight left on ${day.weekday} for ${lower(x.act.label)} (light ends ${U.hhmm(light.end)}).` }); continue;
    }
    if (e > Math.min(day.close, x.act.window[1])) {
      failed.push({ key: x.a.key, reason: `${day.weekday} runs out of time for ${lower(x.act.label)}.` }); continue;
    }
    // lunch first if this long activity would swallow lunchtime (a hike takes a packed lunch instead)
    if (!lunchDone && s >= 11 * 60 + 15 && s <= 14 * 60 && dur >= 120 && !x.act.usesHike) {
      pushLunch();
      const tr2 = travel(loc, p, mode);
      s = Math.max(t + tr2.minutes, s); e = s + dur;
      if ((x.act.light === 'required' && e > lightEnd) || e > Math.min(day.close, x.act.window[1])) {
        failed.push({ key: x.a.key, reason: `${day.weekday} runs out of time for ${lower(x.act.label)}.` }); continue;
      }
    }
    if (x.act.usesHike && s <= 12 * 60 + 30 && e >= 13 * 60 + 30) lunchDone = true; // packed lunch on the trail
    const item = activityItem(ctx, day, x, p, s, runDur, travel(loc, p, mode), dest, short);
    if (hoursWarn.has(x.a.key)) item.tips.unshift(hoursWarn.get(x.a.key));
    items.push(item);
    if (p.id) used.add(p.id);
    loc = p; t = e + BUFFER;
  }
  // the anchors themselves, at their fixed times
  for (const x of fixedDay) {
    const at = fixedAt(x.a), dur = x.act.minutes;
    const p = venue(x, loc);
    if (!p) { failed.push({ key: x.a.key, reason: `No place found for ${lower(x.a.label)} near ${dest.name}.` }); continue; }
    if (at < day.open - 20) { failed.push({ key: x.a.key, reason: `${x.a.label} starts at ${U.hhmm(at)}, before you are free in ${dest.name} on ${day.weekday}.` }); continue; }
    items.push(activityItem(ctx, day, x, p, at, dur, travel(loc, p, mode), dest));
    if (p.id) used.add(p.id);
    if (at + dur + BUFFER > t) { t = at + dur + BUFFER; loc = p; }
  }
  if (!lunchDone && t <= 14 * 60 + 30 && day.close >= t + 60) pushLunch();

  // rest before dinner after a long or strenuous day
  const activeMin = items.filter(i => i.kind === 'activity').reduce((s, i) => s + i.durationMin, 0);
  const strenuous = items.some(i => i.kind === 'activity' && ACT[i.type]?.intensity >= 3 && !(ACT[i.type].usesHike && (ctx.hikes[day.destId]?.level || 2) <= 1));
  const hasNight = night.length > 0;
  let dinnerAt = hasNight ? 16 * 60 + 45 : prefs.family ? 17 * 60 + 45 : 18 * 60 + 30;
  if ((activeMin >= 360 || strenuous) && t >= 14 * 60 && t + 75 <= dinnerAt && day.close > dinnerAt) {
    items.push({ id: U.uid('it'), kind: 'rest', type: 'rest', title: 'Rest at the hotel', start: t, end: t + 60, durationMin: 60, place: null, why: 'Built in after a long or strenuous day.' });
    t += 60;
  }
  // early-evening activities (a Christmas market from 16:00) fit before dinner when there is room
  for (const x of [...evening]) {
    if (isFixed(x) || x.act.window[0] > dinnerAt - x.act.minutes - 10) continue;
    const p = venue(x, loc, { at: Math.max(t, x.act.window[0]), dur: x.act.minutes }); if (!p) continue;
    const tr = travel(loc, p, mode);
    const s = clear(Math.max(t + tr.minutes, x.act.window[0]), x.act.minutes);
    // dinner can move as late as 20:00 to make room
    if (s + x.act.minutes + 10 > Math.max(dinnerAt, 20 * 60) || s + x.act.minutes > day.close || s + x.act.minutes > x.act.window[1]) continue;
    if (s + x.act.minutes + 10 > dinnerAt) dinnerAt = s + x.act.minutes + 10;
    items.push(activityItem(ctx, day, x, p, s, x.act.minutes, tr, dest));
    if (p.id) used.add(p.id);
    loc = p; t = s + x.act.minutes + BUFFER;
    evening.splice(evening.indexOf(x), 1);
  }
  // dinner
  if (day.close >= Math.max(t, dinnerAt) + 60 || dinnerReq) {
    const list = dinnerReq ? (ctx.venues[day.destId]?.dinner?.length ? ctx.venues[day.destId].dinner : ctx.restaurants[day.destId]) : ctx.restaurants[day.destId];
    const dur = dinnerReq ? ACT.dinner.minutes : 90;
    const p = chooseVenue(list || [], { near: mealNear(), req: dinnerReq?.a, prefs, used, month, date: day.date, at: Math.max(t, dinnerAt), dur });
    const tr = travel(loc, p, mode);
    let s = Math.max(t + tr.minutes, dinnerAt);
    const open = p?.openingHours ? H.fit(p.openingHours, day.date, s, dur) : null;
    if (open?.start > s && open.start - s <= 60) s = open.start;
    // an evening event at a fixed time: dinner before it when there is room, otherwise after it
    const clash = blockers.find(b => s < b.end && s + dur > b.start);
    if (clash) s = clash.start - dur - 5 >= Math.max(t + tr.minutes, 17 * 60) ? clash.start - dur - 5 : clear(s, dur);
    if (s + dur <= day.close + 30) {
      const it = mealItem('dinner', s, dur, p, tr, day, dest, dinnerReq?.a);
      items.push(it);
      if (p) { used.add(p.id); loc = p; }
      t = s + dur + 10;
    } else if (dinnerReq) failed.push({ key: dinnerReq.a.key, reason: `No time left for dinner on ${day.weekday}.` });
  }
  // evening and night
  for (const x of [...evening, ...night]) {
    const p = venue(x, loc, { at: Math.max(t, x.act.window[0]), dur: x.act.minutes });
    if (!p) { failed.push({ key: x.a.key, reason: `No ${lower(x.act.label)} option found near ${dest.name}.` }); continue; }
    const tr = travel(loc, p, mode);
    let s = Math.max(t + tr.minutes, x.act.window[0]);
    if (isNight(x) && hasNight && x.act.light === 'dark') s = Math.max(s, 18 * 60 + 30);
    if (isFixed(x)) s = fixedAt(x.a);
    else s = clear(s, x.act.minutes);
    const e = s + x.act.minutes;
    if (!isFixed(x) && e > x.act.window[1] + 30) { failed.push({ key: x.a.key, reason: `${day.weekday} evening is already full.` }); continue; }
    items.push(activityItem(ctx, day, x, p, s, x.act.minutes, tr, dest));
    loc = p; t = e + BUFFER;
  }
  items.sort((a, b) => a.start - b.start);
  return { items, failed };
}

function activityItem(ctx, day, x, p, start, dur, tr, dest, short = null) {
  const { a, act } = x;
  const w = a.w || weatherScore(ctx, day, act, a);
  const why = [];
  if (a.constraints.by === 'ai') why.push(`Moved to ${day.weekday} by the AI plan check.`);
  else if (a.constraints.weekday != null) why.push(`On ${day.weekday}, as you asked.`);
  else if (a.constraints.dayNumber != null && !a.repeatOf) why.push(`On day ${day.index + 1}, as you asked.`);
  if (a.constraints.weather === 'sun' || act.weather?.prefer === 'sun') {
    if (a.constraints.weekday == null && a.constraints.dayNumber == null) why.push(`${day.weekday} has the best ${act.kind === 'night' ? 'night sky' : 'sun'} chance on this trip${w.conf ? ` (${w.conf} confidence)` : ''}.`);
  } else if (act.weather?.prefer === 'clear-night') {
    const an = auroraNight(ctx, day);
    why.push(`${an.label}: ${an.reasons.join(' ')}`);
    const others = ctx.days.filter(d => d.date !== day.date && d.destId === day.destId).map(d => ({ d, c: ctx.weather[d.destId]?.byDate[d.date]?.cloudNight })).filter(x => x.c != null);
    if (others.length) why.push(`Other nights: ${others.map(x => `${U.WEEKDAYS[U.weekday(x.d.date)].slice(0, 3)} ${x.c}% cloud`).join(', ')}. Ask the tour company about moving the date if the forecast changes.`);
  } else if (act.weather?.sensitive >= 0.7 && a.constraints.weekday == null && w.fit === 'good') why.push(`${day.weekday} looks good for it.`);
  if (p?.named && !p.aiVenue) why.unshift(a.suggested ? `Suggested: ${dest.name} is known for it, and the day had free time.` : 'The place you named.');
  else if (a.suggested) why.unshift(`Suggested: ${dest.name} is known for it, and the day had free time.`);
  if (a.why) why.unshift(a.why);
  if (fixedAt(a) != null) why.push(`Starts at ${U.hhmm(fixedAt(a))}.`);
  if (x.a.constraints?.timeOfDay === 'sunset' && day.sun?.sunset != null && !day.sun.polar) why.push(`Timed so you are there at sunset (${U.hhmm(day.sun.sunset)}).`);
  if (short) why.push(`Daylight ends at ${U.hhmm(day.light.end)}, so this is a shorter version: walk out for ${U.dur(Math.round(dur / 2))} and turn back by ${U.hhmm(start + Math.round(dur / 2))}. The full route takes ${U.dur(short.full)}.`);
  if (p?.search) why.push(`No ${lower(act.label)} provider near ${dest.name} is in the map data; pick one with the search links.`);
  if (act.light === 'required' && !short) why.push(`Fits in the daylight (${U.hhmm(day.light.start)}–${U.hhmm(day.light.end)}).`);
  if (a.constraints.order === 'last' && day.light.len < 9 * 60 && act.light === 'required') why.push('You wanted to end the day with it, but daylight ends early, so it is the last daylight activity.');
  const tips = [];
  if (act.tip) tips.push(act.tip);
  if (p.level === 3) tips.push('Demanding route: start early and carry food, water and warm layers.');
  if (ctx.spec.prefs.crowd === 'avoid' && act.id === 'hiking') tips.push('Start before 09:00 to avoid the busiest hours on popular trails.');
  if (p.months && p.months !== 'all' && !p.months.includes(U.monthOf(day.date))) tips.push(`${p.name} is mainly hiked in ${monthsText(p.months)}. Outside that season, go with a local guide or choose a lower route.`);
  if (p?.aiVenue && p.openingHours) tips.push(`Opening hours (checked by the AI): ${p.openingHours}`);
  else if (p?.openingHours && !p.generic) { const sp = H.spansOn(p.openingHours, day.date); if (sp?.length) tips.push(`Open ${H.describe(sp)} on ${day.weekday}s, according to the map data. Check before you go.`); }
  if (p?.priceNote) tips.push(`Price (checked by the AI): ${p.priceNote}`);
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'provider'; } };
  const venueLinks = p?.aiVenue ? [p.bookingUrl ? { label: `Book on ${host(p.bookingUrl)}`, url: p.bookingUrl } : null, p.website && p.website !== p.bookingUrl ? { label: 'Website', url: p.website } : null].filter(Boolean) : [];
  const links = venueLinks.length ? [...venueLinks, ...(act.book === 'tour' ? B.tourLinks({ query: act.tourQuery || act.label, place: dest.name, date: day.date }).slice(0, 1) : [])]
    : act.book === 'tour' ? B.tourLinks({ query: act.tourQuery || act.label, place: dest.name, date: day.date })
    : act.book === 'rail' ? B.railLinks(dest.name)
    : act.book === 'ship' ? B.shipLinks()
    : p.search ? B.searchLinks(act.tourQuery || act.label, dest.name)
    : p.generic ? [] : B.placeLinks(p);
  const price = Array.isArray(a.price) ? a.price : act.price;
  const needs = ['tour', 'rail', 'ship'].includes(act.book) || (act.book === 'website' && price[1] > 300) || !!p?.bookingUrl;
  return {
    id: U.uid('it'), kind: 'activity', type: act.id, requestKey: a.baseKey || a.key, title: a.label || act.label, icon: act.icon,
    start, end: start + dur, durationMin: dur, place: placeOut(p), travel: tr,
    cost: { min: price[0], max: price[1], per: 'person', ...(p?.priceNote ? { note: p.priceNote } : {}) },
    booking: { needed: needs, kind: act.book, links, status: needs ? 'todo' : 'not-needed', note: needs ? 'Check live availability and the cancellation policy before paying.' : null },
    fit: { weather: w.fit || null, v: w.v, conf: w.conf || null, notes: w.notes || [] },
    why: why.join(' '), tips, request: { constraints: a.constraints, text: a.text }, repeatOf: a.repeatOf || null, custom: act.custom || undefined, fixed: fixedAt(a) != null || undefined, suggestion: a.suggested || undefined,
    aurora: act.id === 'northern-lights' ? auroraNight(ctx, day) : null
  };
}

function mealItem(meal, start, dur, p, tr, day, dest, req) {
  const out = {
    id: U.uid('it'), kind: 'meal', type: meal, requestKey: req?.key || null, title: req ? (req.cuisine?.length ? `Dinner: ${req.cuisine[0].replace('_', ' ')}${req.wine ? ' and wine' : ''}` : 'Dinner') : (meal === 'lunch' ? 'Lunch' : 'Dinner'),
    icon: meal === 'lunch' ? 'lunch' : 'dinner', start, end: start + dur, durationMin: dur, place: placeOut(p), travel: tr,
    cost: meal === 'lunch' ? { min: 200, max: 380, per: 'person' } : (req ? { min: 500, max: req.wine ? 1200 : 950, per: 'person' } : { min: 400, max: 850, per: 'person' }),
    booking: { needed: meal === 'dinner' && !!req, kind: 'restaurant', links: p ? B.restaurantLinks(p, dest.name) : [], status: meal === 'dinner' && req ? 'todo' : 'not-needed', note: meal === 'dinner' && req ? 'Book a table; popular places fill up on weekends.' : null },
    why: req ? (p?.aiVenue ? (req.why || 'Chosen by the AI for this.') : p?.nearNamed ? `Near ${p.nearNamed}, as you asked.` : p?.named ? 'The place you named.' : 'You asked for this.') : (p ? 'Close to the previous stop.' : 'Suggestion'), suggestion: !req
  };
  if (!p) out.title += ` in ${dest.name}`;
  return out;
}

// ---------- hotels -------------------------------------------------------------------
const BUDGET_NAME = /hostel|vandrerhjem|citybox|smarthotel|basic|budget|gjestehus|guest ?house|pensjonat|camping|motel|\bsleep|bed ?& ?breakfast|b&b|rom ?utleie|apartments?/i;
const UPSCALE_NAME = /radisson|clarion|britannia|amerikalinjen|the thief|sommerro|hotel norge|continental|bristol|\bspa\b|resort|boutique|lodge|historic|grand hotel|opera/i;
function guessTier(p) {
  if (p.stars) return p.stars <= 2 ? 'budget' : p.stars >= 5 ? 'upscale' : p.stars === 4 ? 'comfort+' : 'comfort';
  if (/hostel|guest_house|motel|camp_site/.test(p.kind) || BUDGET_NAME.test(p.name)) return 'budget';
  if (UPSCALE_NAME.test(p.name)) return 'upscale';
  return 'comfort';
}
const TIER_OK = {
  budget: p => guessTier(p) === 'budget',
  comfort: p => ['comfort', 'comfort+'].includes(guessTier(p)) || p.kind === 'apartment',
  upscale: p => ['upscale', 'comfort+'].includes(guessTier(p))
};

function chooseHotels(ctx, days, prefs) {
  const stays = [];
  for (const s of ctx.stays) {
    if (!s.nights) continue;
    const dest = DEST[s.destId];
    const sDays = days.filter(d => d.destId === s.destId);
    const checkIn = sDays[0].date, checkOut = U.addDays(checkIn, s.nights);
    const points = sDays.flatMap(d => d.items.filter(i => i.place && i.kind !== 'transport')).map(i => i.place).filter(p => U.haversineKm(p, dest) < 40);
    const ref = points.length ? points : [{ lat: dest.lat, lon: dest.lon }];
    const avoid = new Set(prefs.avoidHotels || []);
    const all = (ctx.hotels[s.destId] || []).filter(h => !avoid.has(h.id) && (prefs.stay === 'cabin' ? true : !/camp_site|alpine_hut|wilderness_hut/.test(h.kind)));
    let pool = all.filter(TIER_OK[prefs.hotelTier] || TIER_OK.comfort);
    if (prefs.stay === 'cabin') pool = all.filter(h => /chalet|apartment|guest_house|alpine_hut|camp_site/.test(h.kind)).concat(pool);
    if (pool.length < 2) pool = prefs.hotelTier === 'budget' ? all.filter(h => guessTier(h) !== 'upscale') : all;
    if (!pool.length) pool = all;
    const priced = ctx.hotelPrices[s.destId] || [];
    const priceFor = h => {
      const m = priced.find(x => U.fold(x.name).includes(U.fold(h.name).slice(0, 12)) || U.fold(h.name).includes(U.fold(x.name).slice(0, 12)));
      return m?.perNight ? { perNight: m.perNight, source: m.source, link: m.link, rating: m.rating } : null;
    };
    const avgKm = h => ref.reduce((t, p) => t + U.haversineKm(h, p), 0) / ref.length;
    const scored = pool.map(h => {
      const km = avgKm(h); const price = priceFor(h);
      let sc = km;
      if (price) sc -= 0.2; // live price known: easier to book
      if (prefs.accessible && h.wheelchair === 'no') sc += 5;
      return { h, km, price, sc };
    }).sort((a, b) => a.sc - b.sc);
    const best = scored[0];
    const median = scored.length ? scored[Math.floor(scored.length / 2)].km : null;
    const rooms = Math.ceil(ctx.spec.travelers / 2);
    const range = hotelNightRange(dest, prefs.hotelTier, checkIn);
    let why = 'No hotels found in the map data near your activities; use the search links.';
    if (best) {
      why = `On average ${U.round(best.km, 1)} km from your activities in ${dest.name}`;
      if (median && median - best.km > 0.4) {
        const perTripMin = Math.round(travel({ lat: 0, lon: 0 }, { lat: (median - best.km) / 111, lon: 0 }, prefs.transport === 'car' ? 'car' : 'public').minutes);
        const legs = Math.max(2, Math.round(points.length / Math.max(1, sDays.length)) + 1);
        why += `, which saves about ${Math.max(5, perTripMin * legs)} minutes of travel a day compared with a typical hotel there.`;
      } else why += '.';
    }
    stays.push({
      destId: s.destId, name: dest.name, nights: s.nights, checkIn, checkOut, rooms,
      hotel: best ? placeOut(best.h, { avgKm: U.round(best.km, 2) }) : null,
      price: best?.price ? { min: best.price.perNight, max: best.price.perNight, source: best.price.source, live: true } : { ...range, source: 'Estimate for the area and season', live: false },
      why, alternatives: scored.slice(1, 4).map(x => ({ ...placeOut(x.h), avgKm: U.round(x.km, 2), price: x.price?.perNight || null })),
      links: B.hotelLinks({ place: dest.name, checkIn, checkOut, adults: ctx.spec.travelers, rooms, hotelName: best?.h.name })
    });
  }
  return stays;
}

// ---------- transport items and travel between items ----------------------------------
function transportItem(t, label) {
  if (!t || t.kind === 'unknown') return t ? { id: U.uid('tr'), kind: 'transport', type: 'unknown', title: `${label}: ${t.from} to ${t.to}`, start: 8 * 60, end: 8 * 60, durationMin: 0, note: 'No connection found automatically. Check Entur or drive.', booking: { needed: true, kind: 'transit', links: B.transitLinks({}), status: 'todo' } } : null;
  if (t.kind === 'flight-est') {
    const ap = t.airport;
    const inbound = t.inbound !== false;
    return {
      id: U.uid('tr'), kind: 'transport', type: 'flight-est', title: `Fly ${t.from} to ${t.to}`, label, start: t.startMin, end: t.endMin + (t.endDate && t.endDate !== t.date ? 1440 : 0), durationMin: t.minutes,
      legs: null, geometry: null, km: t.km || null, estimated: true, airport: ap,
      booking: { needed: true, kind: 'flight', links: B.flightLinks({ from: inbound ? t.from : (ap?.iata || t.from), to: inbound ? (ap?.iata || t.to) : t.to, date: t.date }), status: 'todo', note: 'Flights from abroad are not in Entur. Compare flights from your nearest airport.' },
      note: ap ? `Times are an estimate: about ${U.dur(t.flightMinutes)} in the air ${inbound ? 'to' : 'from'} ${ap.city} (${ap.iata})${t.changeMinutes ? ', usually with a change of plane in Oslo' : ''}, plus airport time${t.groundMinutes > 30 ? ` and about ${U.dur(t.groundMinutes)} ${inbound ? 'on to' : 'from'} ${inbound ? t.to : t.from}` : ''}.` : 'Times are an estimate.',
      source: t.source
    };
  }
  const flights = t.flights || [];
  const title = t.kind === 'drive' ? `Drive ${t.from} to ${t.to}` : flights.length ? `${flights.map(f => f.flight).join(' + ')} ${t.from} to ${t.to}` : `${(t.modes || []).map(m => ({ rail: 'Train', bus: 'Bus', coach: 'Bus', water: 'Boat', air: 'Flight', tram: 'Tram', metro: 'Metro' }[m] || m)).join(' + ')} ${t.from} to ${t.to}`;
  const links = t.kind === 'drive' ? [{ label: 'Directions in Google Maps', url: B.directions(t.fromPt || DEST_COORD(t.from), t.toPt || DEST_COORD(t.to)) }]
    : flights.length ? [...B.flightLinks({ from: iataOf(flights[0].from), to: iataOf(flights[flights.length - 1].to), date: t.date, operators: [...new Set(flights.map(f => f.operator))] }), ...B.transitLinks({ operators: t.operators, modes: t.modes }).slice(0, 1)]
    : B.transitLinks({ operators: t.operators, modes: t.modes });
  return {
    id: U.uid('tr'), kind: 'transport', type: t.kind, title, label, start: t.startMin, end: t.endMin + (t.endDate && t.endDate !== t.date ? 1440 : 0), durationMin: t.minutes,
    legs: t.legs || null, geometry: t.geometry || null, ferry: t.ferry || null, km: t.km || null, estimated: !!t.estimated,
    booking: { needed: t.kind !== 'drive' || !!t.ferry, kind: flights.length ? 'flight' : t.kind === 'drive' ? 'car' : 'transit', links, status: 'todo', note: t.kind === 'drive' ? (t.ferry ? 'The route includes a car ferry; most run without booking but check timetables.' : 'Rent a car or use your own.') : 'Times from Entur; confirm on the operator’s site when booking.' },
    note: t.sample ? `Timetables for this date are not published yet. Times are from a similar day (${t.sample}); check again closer to the trip.` : (t.kind === 'drive' && t.minutes > 600 ? `A long drive of about ${Math.round(t.minutes / 60)} hours, best split over two days. Flying and renting a car on arrival is usually quicker.` : null),
    source: t.source
  };
}
const iataOf = name => (require('../providers/entur').AIRPORTS.find(a => name && name.toLowerCase().startsWith(a.name.toLowerCase().replace(' lufthavn', ''))) || {}).iata || name;
const DEST_COORD = name => { const d = Object.values(DEST).find(x => x.name === name); return d ? { lat: d.lat, lon: d.lon } : { lat: 59.91, lon: 10.75 }; };

function decorateDay(ctx, day, stays, mode) {
  const stay = stays.find(s => s.destId === day.destId);
  const hotel = stay?.hotel;
  const extra = [];
  if (day.index === 0 && ctx.transport.inbound) extra.push(transportItem(ctx.transport.inbound, 'Getting there'));
  const tr = ctx.transport.transfers.find(x => x.dayIndex === day.index);
  if (tr) extra.push(transportItem(tr, 'Moving on'));
  if (day.index === ctx.days.length - 1 && ctx.transport.outbound) extra.push(transportItem(ctx.transport.outbound, 'Going home'));
  // hotel check-in on the first day at a stay
  if (hotel && stay.checkIn === day.date) {
    const arrival = extra.length ? Math.max(...extra.map(e => e.end || 0)) : day.open - 25;
    const at = Math.max(6 * 60, arrival + 15);
    extra.push({ id: U.uid('it'), kind: 'hotel', type: 'checkin', title: `Drop bags at ${hotel.name}`, start: at, end: at, durationMin: 0, place: hotel, booking: { needed: false, status: 'not-needed', links: [] }, note: 'Check-in is usually from 15:00; most hotels store bags earlier.' });
  }
  day.items = [...extra.filter(Boolean), ...day.items].sort((a, b) => a.start - b.start);
  // travel from the previous stop for display (first activity travels from the hotel)
  let prev = hotel || { lat: DEST[day.destId].lat, lon: DEST[day.destId].lon }, first = true;
  for (const it of day.items) {
    if (it.place && it.kind !== 'hotel' && it.kind !== 'transport') {
      it.travel = travel(prev, it.place, mode); prev = it.place;
      if (it.kind === 'meal' && it.suggestion && first && hotel && it.travel.minutes <= 12) it.why = 'Close to your hotel.';
      else if (it.kind === 'meal' && it.suggestion && it.travel.minutes > 15) it.why = `Back in ${DEST[day.destId].name} after the previous stop.`;
      first = false;
    }
  }
  day.title = dayTitle(day);
  const usedNames = new Set(day.items.map(i => (i.place?.name || '').toLowerCase()));
  const acts = day.items.filter(i => i.kind === 'activity').reduce((t, i) => t + i.durationMin, 0);
  const planned = ctx.spec.activities.map(a => ACT[a.type]).filter(Boolean);
  const month = U.monthOf(day.date);
  const dark = day.sun?.segments?.some(s => s.phase === 'night' && s.to > 17 * 60);
  const inSeason = h => {
    if (/northern lights|aurora/i.test(h) && !dark) return false;
    if (/midnight sun/i.test(h) && day.sun?.polar !== 'midnight-sun') return false;
    const m = /\((\w{3})[–-](\w{3})\)/.exec(h);
    if (!m) return true;
    const idx = x => ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(x.toLowerCase()) + 1;
    const a = idx(m[1]), b = idx(m[2]);
    return a <= b ? month >= a && month <= b : month >= a || month <= b;
  };
  if (acts < 180) day.ideas = (DEST[day.destId].highlights || []).filter(h => inSeason(h) && !usedNames.has(h.toLowerCase()) && !planned.some(act => new RegExp(act.re.source, 'i').test(h))).slice(0, 4);
  if (day.items.some(i => i.type === 'northern-lights')) day.aurora = auroraNight(ctx, day);
}

function dayTitle(day) {
  const acts = day.items.filter(i => i.kind === 'activity' && i.type !== 'cafe');
  if (day.role === 'arrive' && !acts.length) return `Arrive in ${day.destName}`;
  if (day.role === 'depart' && !acts.length) return day.items.some(i => i.kind === 'transport') ? `Last morning in ${day.destName}` : `Last day in ${day.destName}`;
  if (!acts.length) return `Free day in ${day.destName}`;
  const names = acts.slice(0, 2).map(a => a.title.replace(/ or .*/, ''));
  return names.join(' and ');
}

module.exports = { schedule, lightWindow, auroraNight, weatherScore, travel };
