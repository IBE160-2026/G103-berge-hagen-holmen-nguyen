'use strict';
// Follow-up edits: turn a chat message into small operations on the trip spec,
// then apply them so everything the user did not mention stays where it was.
const U = require('../lib/util');
const { ACTIVITIES, byId: ACT } = require('./catalog');
const { DESTINATIONS, byId: DEST } = require('./destinations');
const { findPrefs } = require('./parse');
const C = require('./catalog');
const Dst = require('./destinations');
const { cleanVenue } = require('./custom');

const WD = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7 };

function findExisting(clause, spec) {
  // match an activity already in the trip by its pattern or label words
  for (const a of spec.activities) {
    const act = ACT[a.type];
    if (act && act.re.test(clause)) return a;
    if (a.label && clause.toLowerCase().includes(a.label.toLowerCase())) return a;
  }
  if (/\bdinner|restaurant/i.test(clause)) return spec.activities.find(a => a.type === 'dinner') || null;
  return null;
}

function findType(clause) {
  return ACTIVITIES.find(a => a.re.test(clause))?.id || null;
}

function dayTarget(clause, trip) {
  const s = clause.toLowerCase();
  if (/sunn(iest|ier)|clearest|best weather|nicest weather|brightest/.test(s)) return { day: 'sunniest' };
  if (/driest|least rain/.test(s)) return { day: 'driest' };
  const wd = WD.findIndex(w => new RegExp(`\\b${w}`).test(s));
  if (wd >= 0) return { weekday: wd };
  let m = /\bday\s+(\d{1,2})\b/.exec(s); if (m) return { day: +m[1] - 1 };
  m = /\b(first|second|third|fourth|fifth|sixth|seventh)\s+day\b/.exec(s); if (m) return { day: ORD[m[1]] - 1 };
  if (/\blast day\b/.test(s)) return { day: trip.days.length - 1 };
  if (/\bmorning\b/.test(s)) return { timeOfDay: 'morning' };
  if (/\bafternoon\b/.test(s)) return { timeOfDay: 'afternoon' };
  if (/\bevening\b/.test(s)) return { timeOfDay: 'evening' };
  return null;
}

// Built-in understanding of follow-up messages (used when no AI model is configured).
function parseOps(message, trip) {
  const spec = trip.spec;
  const ops = [];
  const clauses = message.replace(/\s+/g, ' ').split(/[.;!?]\s*|,\s*(?:and\s+)?|\s+and\s+(?=(?:move|add|remove|drop|swap|replace|make|change|use|book|skip|cancel|find|keep|set|put|plan)\b)/i).map(c => c.trim()).filter(Boolean);
  for (const c of clauses) {
    const s = c.toLowerCase();
    // hotel changes first ("replace the hotel with something cheaper")
    if (/\b(hotel|accommodation|place to stay|room)\b/.test(s)) {
      if (/cheap|less expensive|lower price|budget|save money/.test(s)) { ops.push({ op: 'hotel', tier: 'cheaper' }); continue; }
      if (/nicer|better|luxur|upgrade|fancier|more comfortable|5[- ]star|4[- ]star/.test(s)) { ops.push({ op: 'hotel', tier: 'nicer' }); continue; }
      if (/cabin|rorbu|hytte|cottage/.test(s)) { ops.push({ op: 'set', field: 'stay', value: 'cabin' }); continue; }
    }
    const prefs = findPrefs(c);
    if (prefs.wakeAfter != null) { ops.push({ op: 'set', field: 'wakeAfter', value: prefs.wakeAfter }); continue; }
    if (prefs.earliest != null) { ops.push({ op: 'set', field: 'earliest', value: prefs.earliest }); continue; }
    let m;
    // a new starting point: "we start from Trondheim", "leaving from Bergen instead", "I live in Stavanger"
    if ((m = /\b(?:start(?:ing)?|leav(?:e|ing)|depart(?:ing)?|travel(?:l)?ing|com(?:e|ing)|fly(?:ing)?)\s+(?:in\s+)?from\s+([a-zæøåäöü .'-]{2,40}?)(?:\s+instead)?$|\b(?:we|i)\s+live\s+in\s+([a-zæøåäöü .'-]{2,40}?)$/.exec(s))) {
      const place = (m[1] || m[2]).trim();
      if (!/^(here|home|my location|where i am)$/.test(place) && !/\bto\b/.test(place)) { ops.push({ op: 'origin', place: c.slice(s.indexOf(place), s.indexOf(place) + place.length) }); continue; }
    }
    if ((m = /\b(?:add|plus|one more|an? extra|extend( the trip)? by)\s+(one|two|three|\d)\s+(?:more\s+)?days?\b/.exec(s)) || /\b(one more day|an extra day|another day)\b/.test(s)) {
      const n = m ? ({ one: 1, two: 2, three: 3 }[m[2]] || +m[2] || 1) : 1; ops.push({ op: 'days', delta: n }); continue;
    }
    if (/\b(one day (less|shorter)|shorten|shorter trip|remove a day|cut a day)\b/.test(s)) { ops.push({ op: 'days', delta: -1 }); continue; }
    if ((m = /\bbudget\b.*?(\d[\d\s,.]*)\s*(k)?\s*(nok|kr|eur|€|usd|\$|gbp|£)?/.exec(s))) {
      let amt = Number(m[1].replace(/[\s,.]/g, '')); if (m[2]) amt *= 1000;
      const cur = /eur|€/.test(m[3] || s) ? 'EUR' : /usd|\$/.test(m[3] || s) ? 'USD' : /gbp|£/.test(m[3] || s) ? 'GBP' : 'NOK';
      if (amt > 50) { ops.push({ op: 'budget', amount: amt, currency: cur }); continue; }
    }
    if ((m = /\b(\d+|two|three|four|five|six)\s+(people|persons|travell?ers|adults|of us)\b/.exec(s))) {
      ops.push({ op: 'travelers', value: { two: 2, three: 3, four: 4, five: 5, six: 6 }[m[1]] || +m[1] }); continue;
    }
    if (/\b(by car|rent a car|drive|driving)\b/.test(s) && !/don'?t|no car|without/.test(s)) { ops.push({ op: 'set', field: 'transport', value: 'car' }); continue; }
    if (/\b(no car|public transport|by train|don'?t want to drive)\b/.test(s)) { ops.push({ op: 'set', field: 'transport', value: 'public' }); continue; }
    if (/\b(relax|slower|less packed|fewer activities|take it easy)\b/.test(s)) { ops.push({ op: 'set', field: 'pace', value: 'relaxed' }); continue; }
    if (/\b(swap|replace|instead of|exchange)\b/.test(s)) {
      const parts = s.split(/\b(?:with|for|by|instead of)\b/);
      const existing = findExisting(parts[0], spec) || findExisting(c, spec);
      const type = findType(parts.slice(1).join(' '));
      if (existing && type) { ops.push({ op: 'replace', key: existing.key, with: type }); continue; }
    }
    if (/\b(remove|drop|skip|cancel|delete|no more|get rid of|don'?t want)\b/.test(s)) {
      const existing = findExisting(c, spec);
      if (existing) { ops.push({ op: 'remove', key: existing.key }); continue; }
    }
    if (/\b(move|shift|put|reschedule|change|do|plan)\b/.test(s)) {
      const existing = findExisting(c, spec);
      const target = dayTarget(c, trip);
      if (existing && target) { ops.push({ op: 'move', key: existing.key, ...target }); continue; }
    }
    if (/\b(add|include|also|want|would like|book|try|plus|and a)\b/.test(s) || findType(c)) {
      const type = findType(c);
      if (type && !findExisting(c, spec)) {
        const target = dayTarget(c, trip) || {};
        const dest = DESTINATIONS.find(d => [d.name, ...d.aliases].some(a => new RegExp(`\\b${U.fold(a)}\\b`).test(U.fold(c))));
        ops.push({ op: 'add', type, label: ACT[type].label, ...target, dest: dest?.id }); continue;
      }
    }
    if ((m = new RegExp(`\\b(?:go to|visit|add|include)\\s+(${DESTINATIONS.flatMap(d => [d.name, ...d.aliases]).map(a => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i').exec(c))) {
      const d = DESTINATIONS.find(x => [x.name, ...x.aliases].some(a => U.fold(a) === U.fold(m[1])));
      if (d) { ops.push({ op: 'add-destination', dest: d.id }); continue; }
    }
  }
  return ops;
}

const TIERS = ['budget', 'comfort', 'upscale'];

// Apply ops to a copy of the spec. Returns { spec, pins, notes, touched }.
function applyOps(trip, ops, ctxHelpers = {}) {
  const spec = JSON.parse(JSON.stringify(trip.spec));
  const notes = []; const touched = new Set();
  const dayOf = key => trip.days.find(d => d.items.some(i => i.requestKey === key));
  // settings first, so a move can see the new day start ("never before 9") when it picks a day
  const ordered = [...ops.filter(o => o.op !== 'move'), ...ops.filter(o => o.op === 'move')];
  for (const o of ordered) {
    const act = o.key ? spec.activities.find(a => a.key === o.key) : null;
    switch (o.op) {
      case 'move': {
        if (!act) break;
        touched.add(act.key);
        const c = act.constraints = { ...act.constraints };
        delete c.weekday; delete c.dayNumber; delete c.timeOfDay; delete c.by;
        if (ctxHelpers.by) c.by = ctxHelpers.by;
        if (o.day === 'sunniest' || o.day === 'driest') {
          const idx = ctxHelpers.bestDay?.(act, o.day, spec);
          if (idx != null) { c.dayNumber = idx + 1; c.hard = true; notes.push({ key: act.key, day: idx, text: `${act.label} moved to the ${o.day === 'sunniest' ? 'sunniest' : 'driest'} day that suits it (${trip.days[idx]?.weekday || 'day ' + (idx + 1)}).` }); }
          c.weather = o.day === 'sunniest' ? 'sun' : 'dry';
        } else if (o.weekday != null) { c.weekday = o.weekday; c.hard = true; }
        else if (o.day != null && Number.isFinite(+o.day)) { c.dayNumber = +o.day + 1; c.hard = true; }
        if (o.timeOfDay) c.timeOfDay = o.timeOfDay;
        if (Number.isFinite(Number(o.at))) c.at = Math.round(Number(o.at)); else if (o.day != null || o.weekday != null) delete c.at;
        if (o.day != null || o.weekday != null) delete c.date;
        break;
      }
      case 'remove':
        if (act) { spec.activities = spec.activities.filter(a => a.key !== act.key); notes.push(`Removed ${act.label.toLowerCase()}.`); }
        break;
      case 'replace': {
        if (!act || !ACT[o.with]) break;
        const prevDay = dayOf(act.key);
        act.type = o.with; act.label = ACT[o.with].label; act.cuisine = []; delete act.venue; delete act.why; delete act.price; touched.add(act.key);
        act.constraints = { ...act.constraints, ...(prevDay && !act.constraints.weekday && !act.constraints.dayNumber ? { dayNumber: prevDay.index + 1 } : {}) };
        notes.push(`Swapped in ${ACT[o.with].label.toLowerCase()}.`);
        break;
      }
      case 'add-custom':
      case 'add': {
        let type = null;
        if (o.op === 'add-custom') {
          const a = C.register({ ...(o.activity || {}), label: o.activity?.label || o.label });
          if (!a) break;
          type = a.id;
          spec.customActivities = [...(spec.customActivities || []).filter(x => x.type !== a.id), C.customSpec(a)];
        } else type = ACT[o.type] ? o.type : findType(o.label || o.type || '');
        if (!type) break;
        const key = `${type}-${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 4)}`;
        const c = {};
        if (o.weekday != null) { c.weekday = o.weekday; c.hard = true; }
        if (o.day != null && Number.isFinite(+o.day)) { c.dayNumber = +o.day + 1; c.hard = true; }
        if (/^\d{4}-\d{2}-\d{2}$/.test(o.date || '')) { c.date = o.date; c.hard = true; }
        if (Number.isFinite(Number(o.at))) c.at = Math.round(Number(o.at));
        if (o.timeOfDay) c.timeOfDay = o.timeOfDay;
        const venue = cleanVenue(o.venue);
        const label = String(o.label || o.activity?.label || ACT[type].label).slice(0, 80);
        spec.activities.push({ key, type, label, constraints: c, cuisine: [], dest: o.dest && DEST[o.dest] ? o.dest : null, ...(venue ? { venue } : {}), ...(o.why ? { why: String(o.why).slice(0, 300) } : {}) });
        touched.add(key);
        if (o.dest && DEST[o.dest] && !spec.destinations.some(d => d.id === o.dest)) spec.destinations.push({ id: o.dest, nights: null });
        notes.push(`Added ${label.toLowerCase()}${venue ? ` at ${venue.name}` : ''}.`);
        break;
      }
      case 'set-venue': {
        const venue = cleanVenue(o.venue);
        if (!act || !venue) break;
        act.venue = venue; touched.add(act.key);
        notes.push(`${act.label} now at ${venue.name}.`);
        break;
      }
      case 'add-place': {
        const d = Dst.register(o.place);
        if (!d) break;
        spec.customDestinations = [...(spec.customDestinations || []).filter(x => x.id !== d.id), Dst.customSpec(d)];
        if (!spec.destinations.some(x => x.id === d.id)) {
          spec.destinations.push({ id: d.id, nights: o.nights || null });
          spec.destinations = spec.destinations.map(x => ({ ...x, nights: o.nights ? x.nights : null }));
          if (spec.days < spec.destinations.length + 1) { spec.days = spec.destinations.length + 1; spec.endDate = U.addDays(spec.startDate, spec.days - 1); }
        }
        notes.push(`Added ${d.name}.`);
        break;
      }
      case 'origin': {
        // where the trip starts and ends: a place name, a destination id, or a point with a name
        const place = typeof o.place === 'string' ? o.place.trim().slice(0, 80) : null;
        if (place) { spec.origin = DEST[place] ? place : (Object.values(DEST).find(d => U.fold(d.name) === U.fold(place))?.id || place); }
        else if (o.lat != null && o.lon != null) spec.origin = { name: String(o.name || 'Chosen place').slice(0, 80), lat: +o.lat, lon: +o.lon, source: 'request' };
        else break;
        notes.push(`The trip now starts and ends in ${DEST[spec.origin]?.name || spec.origin.name || spec.origin}.`);
        break;
      }
      case 'set':
        spec.prefs = { ...spec.prefs, [o.field]: o.value };
        if (o.field === 'wakeAfter') { spec.prefs.dayStart = Math.max(7 * 60, o.value + 45); notes.push(`Nothing starts before ${U.hhmm(spec.prefs.dayStart)} so you can wake after ${U.hhmm(o.value)}.`); }
        if (o.field === 'earliest') { spec.prefs.dayStart = o.value; notes.push(`Days now start at ${U.hhmm(o.value)}.`); }
        break;
      case 'hotel': {
        spec.prefs.avoidHotels = [...new Set([...(spec.prefs.avoidHotels || []), ...trip.stays.map(st => st.hotel?.id).filter(Boolean)])];
        const cur = TIERS.indexOf(spec.prefs.hotelTier || 'comfort');
        const next = o.tier === 'cheaper' ? TIERS[Math.max(0, cur - 1)] : o.tier === 'nicer' ? TIERS[Math.min(2, cur + 1)] : (TIERS.includes(o.tier) ? o.tier : TIERS[cur]);
        spec.prefs.hotelTier = next;
        notes.push(next === TIERS[cur] ? `The hotel is already in the ${next} range; picked the closest alternative.` : `Hotels now in the ${next} range.`);
        if (next === TIERS[cur]) spec.prefs.hotelNudge = (spec.prefs.hotelNudge || 0) + 1;
        break;
      }
      case 'days': {
        const v = o.value != null ? +o.value : spec.days + (+o.delta || 0);
        spec.days = U.clamp(v, 1, 14); spec.endDate = U.addDays(spec.startDate, spec.days - 1);
        spec.destinations = spec.destinations.map(d => ({ ...d, nights: null }));
        notes.push(`The trip is now ${spec.days} days.`);
        break;
      }
      case 'dates':
        if (/^\d{4}-\d{2}-\d{2}$/.test(o.startDate || '')) { spec.startDate = o.startDate; spec.endDate = U.addDays(o.startDate, spec.days - 1); notes.push(`New start date ${o.startDate}.`); }
        break;
      case 'budget':
        spec.budget = { amount: +o.amount, currency: (o.currency || 'NOK').toUpperCase() }; notes.push('Budget updated.');
        break;
      case 'travelers':
        spec.travelers = U.clamp(+o.value || spec.travelers, 1, 12); notes.push(`Planning for ${spec.travelers} travellers.`);
        break;
      case 'add-destination':
        if (DEST[o.dest] && !spec.destinations.some(d => d.id === o.dest)) {
          spec.destinations.push({ id: o.dest, nights: o.nights || null });
          spec.destinations = spec.destinations.map(d => ({ ...d, nights: o.nights ? d.nights : null }));
          if (spec.days < spec.destinations.length + 1) { spec.days = spec.destinations.length + 1; spec.endDate = U.addDays(spec.startDate, spec.days - 1); }
          notes.push(`Added ${DEST[o.dest].name}.`);
        }
        break;
      case 'remove-destination':
        if (spec.destinations.length > 1) { spec.destinations = spec.destinations.filter(d => d.id !== o.dest); notes.push(`Removed ${DEST[o.dest]?.name || o.dest}.`); }
        break;
    }
  }
  // keep every untouched activity where it was
  const pins = {};
  const structural = ops.some(o => ['days', 'dates', 'add-destination', 'remove-destination', 'add-place', 'origin'].includes(o.op));
  if (!structural) {
    for (const d of trip.days) for (const it of d.items) {
      if (!it.requestKey || touched.has(it.requestKey) || it.repeatOf) continue;
      if (spec.activities.some(a => a.key === it.requestKey)) pins[it.requestKey] = { date: d.date, start: ctxHelpers.keepTimes === false || spec.prefs.dayStart > it.start ? null : it.start };
    }
  }
  return { spec, pins, notes, touched: [...touched] };
}

// Describe what changed between two versions of a trip.
function diff(before, after) {
  const loc = t => { const m = new Map(); for (const d of t.days) for (const i of d.items) if (i.requestKey && i.kind !== 'transport') m.set(i.requestKey, { day: d, item: i }); return m; };
  const a = loc(before), b = loc(after);
  const changes = [];
  for (const [k, v] of b) {
    const old = a.get(k);
    if (!old) changes.push({ kind: 'added', text: `${v.item.title} on ${v.day.weekday} at ${U.hhmm(v.item.start)}` });
    else if (old.day.date !== v.day.date) changes.push({ kind: 'moved', text: `${v.item.title}: ${old.day.weekday} → ${v.day.weekday}, ${U.hhmm(v.item.start)}` });
    else if (Math.abs(old.item.start - v.item.start) >= 15) changes.push({ kind: 'retimed', text: `${v.item.title}: ${U.hhmm(old.item.start)} → ${U.hhmm(v.item.start)}` });
  }
  for (const [k, v] of a) if (!b.has(k)) changes.push({ kind: 'removed', text: `${v.item.title} (${v.day.weekday})` });
  const hotelsA = before.stays.map(s => s.hotel?.name).join(', '), hotelsB = after.stays.map(s => s.hotel?.name).join(', ');
  if (hotelsA !== hotelsB) changes.push({ kind: 'hotel', text: `Hotel: ${hotelsA || 'none'} → ${hotelsB || 'none'}` });
  const ca = before.costs?.total, cb = after.costs?.total;
  if (ca && cb && Math.abs((ca.min + ca.max) / 2 - (cb.min + cb.max) / 2) > 200) {
    const delta = Math.round(((cb.min + cb.max) / 2 - (ca.min + ca.max) / 2) / 100) * 100;
    changes.push({ kind: 'cost', text: `Estimated total ${delta > 0 ? 'up' : 'down'} about ${Math.abs(delta).toLocaleString('en-US')} NOK` });
  }
  return changes;
}

module.exports = { parseOps, applyOps, diff };
