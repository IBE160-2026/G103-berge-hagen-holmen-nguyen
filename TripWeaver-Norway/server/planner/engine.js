'use strict';
// Orchestrates planning: understand the request (AI model or built-in parser), gather live data,
// schedule, price, explain, and save. Also handles follow-up edits.
const U = require('../lib/util');
const llm = require('../providers/llm');
const { parseRequest, normalizeSpec } = require('./parse');
const { fillFreeDays } = require('./context');
const { gather } = require('./context');
const { schedule, weatherScore } = require('./schedule');
const { DESTINATIONS, byId: DEST } = require('./destinations');
const { ACTIVITIES, byId: ACT } = require('./catalog');
const refine = require('./refine');
const store = require('./store');
const { registerSpec } = require('./custom');
const features = require('../ai/features');
const originMod = require('./origin');
const { timeLeft } = require('../lib/context');

// ---------- AI prompts ------------------------------------------------------------
function specPrompt(text, form, today) {
  const dests = DESTINATIONS.map(d => `${d.id}: ${d.name} (${d.area}; ${d.kinds.join(', ')})`).join('\n');
  const acts = ACTIVITIES.map(a => `${a.id}: ${a.label}`).join('\n');
  return {
    system: `You turn travel requests into a JSON trip specification for a planner that only covers Norway.
Rules:
- Reply with one JSON object and nothing else.
- Use only destination ids and activity type ids from the lists. Pick the closest type for unusual wishes and keep the user's words in "label". Set "dest" when an activity belongs to one of the trip's places (the Nærøyfjord cruise to flam, Fløyen to bergen). Set "named" to the attraction or business the user names for it (Fløibanen, KODE, Polaria), otherwise null.
- If the user names another country or a place outside Norway, choose the Norwegian destination(s) that best match the wishes and add a note saying so.
- Separate hard requirements (fixed days, "must") from soft wishes (weather, "prefer").
- weekday uses 0 = Monday ... 6 = Sunday. dayNumber is 1-based within the trip. Times are minutes after midnight.
- Do not invent dates, budgets or traveller counts that the user did not give; use the form values instead.
- The traveller starts from form.from (where they are, or a place they set). Set "origin" only when the text names another starting point ("from Bergen"). When the text asks for somewhere near, close, or within some hours, choose destinations that are quick to reach from the start; short trips also favour closer places.
Schema:
{"origin":"Bergen"|null,"destinations":[{"id":"tromso","nights":3}],"startDate":"YYYY-MM-DD","days":5,"travelers":2,"budget":{"amount":2000,"currency":"EUR"}|null,
 "prefs":{"wakeAfter":540|null,"earliest":540|null,"pace":"relaxed|balanced|packed","crowd":"avoid"|null,"hotelTier":"budget|comfort|upscale","stay":"hotel|cabin","transport":"any|car|public","outdoorSeating":true|false,"diet":"vegetarian|vegan"|null,"accessible":false,"family":false,"fitness":"easy|normal|hard"},
 "activities":[{"type":"scuba-diving","label":"Scuba dive","dest":"bergen"|null,"named":null,"constraints":{"weekday":2,"dayNumber":null,"weather":"sun|dry"|null,"timeOfDay":"morning|afternoon|evening"|null,"order":"first|last"|null,"repeat":false,"hard":true},"cuisine":["italian"],"wine":false}],
 "notes":["short notes for the user about assumptions"]}
Destinations:
${dests}
Activity types:
${acts}`,
    user: `Today is ${today}. Form values (use when the text does not say): ${JSON.stringify(form)}.
Request: """${text}"""`
  };
}

async function aiSpec(text, form, today, timeout = 90000) {
  const p = specPrompt(text, form, today);
  const raw = await llm.completeJSON({ feature: 'read-request', system: p.system, user: p.user, maxTokens: 2500, timeout });
  const builtIn = parseRequest(text, form, today);
  // fill gaps from the built-in parser so a terse model answer still works
  const merged = {
    ...builtIn, ...raw,
    request: text,
    prefs: { ...builtIn.prefs, ...(raw.prefs || {}) },
    origin: raw.origin || builtIn.origin || null, from: builtIn.from || null,
    // keep the AI's reading, but carry over places the built-in parser recognised by name
    activities: Array.isArray(raw.activities) && raw.activities.length
      ? raw.activities.map(a => a && !a.named ? { ...a, named: builtIn.activities.find(b => b.type === a.type && b.named)?.named || null } : a)
      : builtIn.activities,
    destinations: Array.isArray(raw.destinations) && raw.destinations.length ? raw.destinations : builtIn.destinations,
    notes: [...(raw.notes || [])],
    destinationReason: raw.destinations?.length ? 'ai' : builtIn.destinationReason,
    parsedBy: llm.describe().label
  };
  for (const k of ['wakeAfter', 'earliest', 'diet', 'crowd']) if (merged.prefs[k] == null) delete merged.prefs[k];
  return normalizeSpec(merged);
}

async function aiNarrate(trip, timeout = 90000) {
  const compact = {
    request: trip.request,
    days: trip.days.map(d => ({ index: d.index, date: d.date, weekday: d.weekday, place: d.destName, weather: d.weather ? `${d.weather.symbol?.label}, ${d.weather.tMin}–${d.weather.tMax} °C (${d.weather.confidence})` : null,
      daylight: d.sun ? (d.sun.polar === 'polar-night' ? 'polar night' : `${U.hhmm(d.sun.sunrise ?? 0)}–${U.hhmm(d.sun.sunset ?? 0)}`) : null,
      items: d.items.map(i => `${U.hhmm(i.start)} ${i.title}${i.place ? ' @ ' + i.place.name : ''}`) })),
    issues: trip.issues.map(i => i.title + ': ' + i.text), estimate: trip.costs.total, budget: trip.costs.budget
  };
  const raw = await llm.completeJSON({
    feature: 'write-up',
    system: 'You write short, plain-English copy for a Norway trip plan. Use only facts in the data: never add venues, prices, times or claims. Reply with JSON only: {"title": "max 6 words", "summary": "2 sentences", "days": [{"index": 0, "title": "max 6 words", "note": "one practical sentence"}], "tips": ["up to 3 practical tips"]}',
    user: JSON.stringify(compact), maxTokens: 1500, timeout
  });
  if (raw.title) trip.title = String(raw.title).slice(0, 70);
  if (raw.summary) trip.summary = String(raw.summary).slice(0, 500);
  for (const d of raw.days || []) {
    const day = trip.days[d.index];
    if (!day) continue;
    if (d.title) day.title = String(d.title).slice(0, 60);
    if (d.note) day.note = String(d.note).slice(0, 240);
  }
  if (Array.isArray(raw.tips)) trip.tips = raw.tips.slice(0, 3).map(t => String(t).slice(0, 240));
}

function templateNarrate(trip) {
  const places = [...new Set(trip.stays.map(s => s.name))];
  const acts = [...new Set(trip.days.flatMap(d => d.items.filter(i => i.kind === 'activity').map(i => nameIn(i))))];
  trip.title = `${trip.spec.days} days in ${places.join(' and ') || trip.days[0]?.destName}`;
  const first = trip.days[0], last = trip.days[trip.days.length - 1];
  trip.summary = `${fmtDate(first.date)} to ${fmtDate(last.date)} for ${trip.spec.travelers} ${trip.spec.travelers === 1 ? 'traveller' : 'travellers'}` +
    (acts.length ? `, with ${listText(acts.slice(0, 4))}${acts.length > 4 ? ' and more' : ''}.` : '.');
  for (const d of trip.days) {
    const notes = [];
    const usable = d.light?.len || 0;
    if (d.sun?.polar === 'polar-night') notes.push(`Polar night: the sun stays down, but twilight gives about ${Math.round(usable / 60)} hours of usable light around noon. Bring a headlamp.`);
    else if (d.sun && d.sun.daylightMin < 90) notes.push(`The sun is up for only ${d.sun.daylightMin} minutes; twilight gives about ${Math.round(usable / 60)} hours of usable light.`);
    else if (d.sun && d.sun.daylightMin < 7 * 60) notes.push(`Short day: about ${Math.round(d.sun.daylightMin / 60)} hours of sun and ${Math.round(usable / 60)} hours of usable light.`);
    if (d.weather?.confidence === 'climate') notes.push('Too far ahead for a forecast; weather shown is typical for the season.');
    else if (d.weather && (d.weather.precip ?? 0) >= 5) notes.push('Wet day forecast: pack waterproofs.');
    if (d.alerts?.length) notes.push(`Weather warning: ${d.alerts[0].event}.`);
    const outdoor = d.items.filter(i => i.kind === 'activity' && ACT[i.type] && !ACT[i.type].indoor && ACT[i.type].kind !== 'night');
    const wet = d.weather && ((d.weather.precip ?? 0) >= 4 || (d.weather.confidence === 'climate' && (d.weather.wetChance ?? 0) >= 55));
    if (wet && outdoor.length) {
      // indoor options not already in the trip at this place ("Bergen Aquarium" is the "Akvariet i Bergen" on day 3)
      const here = trip.days.filter(x => x.destId === d.destId).flatMap(x => x.items);
      const used = h => { const w = words(h, d.destName); return here.some(i => { const t = words(`${i.title} ${i.place?.name || ''}`, d.destName); return [...w].some(x => t.has(x)); }); };
      const indoor = [...new Set([...(DEST[d.destId]?.rainy || []), ...(DEST[d.destId]?.highlights || []).filter(h => INDOOR.test(h))])].filter(h => !used(h)).slice(0, 2);
      notes.push(`Rain plan: if it pours, swap ${nameIn(outdoor[0])} for ${indoor.length ? listText(indoor) : `a museum or café in ${d.destName}`}, and do it on a drier day.`);
    }
    if (d.skipLunch) notes.push('A full day: bring a packed lunch, there is no slot for a sit-down lunch.');
    d.note = notes.join(' ');
  }
}

// An activity's name in a sentence: "the fjord cruise", but "Fløibanen", "Bryggen" and "Christmas market"
const nameIn = i => (i.title === ACT[i.type]?.label && !/^(Christmas|Easter)/.test(i.title) ? i.title.toLowerCase() : i.title);
// the words that tell places apart, in one language: "Akvariet i Bergen" and "Bergen Aquarium" share "aquarium"
const SYN = { akvariet: 'aquarium', akvarium: 'aquarium', museet: 'museum', domkirke: 'cathedral', domkirken: 'cathedral', nidarosdomen: 'nidaros', ishavskatedralen: 'arctic' };
const PLAIN = new Set(['the', 'and', 'of', 'in', 'at', 'museum', 'museums', 'art', 'centre', 'center', 'visit', 'tour']);
const words = (s, place = '') => new Set(U.fold(String(s).toLowerCase()).split(/[^a-z0-9]+/).map(w => SYN[w] || w).filter(w => w.length > 2 && !PLAIN.has(w) && w !== U.fold(place.toLowerCase())));

// highlights that work in the rain
const INDOOR = /museum|museet|gallery|aquarium|akvariet|polaria|cathedral|church|kirke|spa|sauna|baths|market hall|science|opera|library|centre|center|kode|munch|fram|kon-tiki/i;
const fmtDate = s => { const [y, m, d] = s.split('-').map(Number); return `${d} ${U.MONTHS[m - 1].slice(0, 3)}`; };
const listText = a => a.length <= 1 ? (a[0] || '') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;

// ---------- trip assembly ---------------------------------------------------------
function bookingsFor(trip) {
  const out = [];
  for (const s of trip.stays) {
    out.push({ id: `stay:${s.destId}`, kind: 'hotel', title: s.hotel ? s.hotel.name : `Hotel in ${s.name}`, when: `${fmtDate(s.checkIn)} – ${fmtDate(s.checkOut)}`, dayIndex: trip.days.findIndex(d => d.date === s.checkIn), links: s.links, estimate: { min: s.price.min * s.nights * s.rooms, max: s.price.max * s.nights * s.rooms }, note: `${s.nights} night${s.nights > 1 ? 's' : ''}, ${s.rooms} room${s.rooms > 1 ? 's' : ''}` });
  }
  for (const d of trip.days) for (const i of d.items) {
    if (!i.booking?.needed) continue;
    const id = i.kind === 'transport' ? `transport:${d.index}:${i.label || i.title}` : `item:${i.requestKey || i.id}${i.repeatOf ? '@' + d.index : ''}`;
    const per = i.cost?.per === 'person' ? trip.spec.travelers : 1;
    out.push({ id, kind: i.booking.kind, title: i.title, when: `${d.weekday} ${fmtDate(d.date)}, ${U.hhmm(i.start)}`, dayIndex: d.index, itemId: i.id, links: i.booking.links, note: i.booking.note, estimate: i.cost ? { min: i.cost.min * per, max: i.cost.max * per } : null });
  }
  return out;
}

function assemble(spec, ctx, res, prev) {
  const now = new Date().toISOString();
  const trip = {
    id: prev?.id || U.uid('trip_', 12), version: (prev?.version || 0) + 1, createdAt: prev?.createdAt || now, updatedAt: now,
    request: spec.request, spec, origin: ctx.origin, stays: res.stays,
    days: res.days.map(d => ({
      index: d.index, date: d.date, weekday: d.weekday, destId: d.destId, destName: d.destName, role: d.role, title: d.title, note: d.note || '',
      sun: d.sun ? { sunrise: d.sun.sunrise, sunset: d.sun.sunset, civilDawn: d.sun.civilDawn, civilDusk: d.sun.civilDusk, daylightMin: d.sun.daylightMin, polar: d.sun.polar, segments: d.sun.segments, solarNoon: d.sun.solarNoon, source: d.sun.source } : null,
      light: d.light, weather: d.weather, alerts: (d.alerts || []).map(a => ({ event: a.event, level: a.level, title: a.title, description: a.description, instruction: a.instruction })),
      aurora: d.aurora || null, ideas: d.ideas || [], skipLunch: !!d.skipLunch, items: d.items
    })),
    costs: res.costs, issues: res.issues, sources: [...ctx.sources], warnings: ctx.warnings,
    // what the planner assumed or had to change in the request, so the traveller is told
    notes: [...new Set([...(spec.notes || []), ...(ctx.notes || [])])],
    transport: { inbound: ctx.transport.inbound, outbound: ctx.transport.outbound, transfers: ctx.transport.transfers },
    planner: { parsedBy: spec.parsedBy || 'built-in', ai: llm.describe() },
    bookingState: prev?.bookingState || {}, chat: prev?.chat || [], history: prev ? [...(prev.history || []), { version: prev.version, at: prev.updatedAt, title: prev.title }].slice(-10) : []
  };
  trip.bookings = bookingsFor(trip);
  return trip;
}

function specSummary(spec) {
  return {
    destinations: spec.destinations.map(d => DEST[d.id]?.name), reason: spec.destinationReason, startDate: spec.startDate, endDate: spec.endDate,
    days: spec.days, travelers: spec.travelers, budget: spec.budget, prefs: spec.prefs,
    activities: spec.activities.map(a => ({ label: a.label, constraints: a.constraints })), notes: spec.notes, parsedBy: spec.parsedBy,
    from: typeof spec.origin === 'string' && spec.origin && !DEST[spec.origin] ? { name: spec.origin, source: 'request' } : (({ name, source }) => ({ name, source }))(originMod.resolveSync(spec))
  };
}

// ---------- public API --------------------------------------------------------------
// Research mode: the AI searches, reads pages and checks data, then writes a richer spec
// (any place in Norway, custom activities, verified venues, events at fixed times).
async function researchedSpec(text, form, today, emit) {
  emit('step', { id: 'research', label: 'Researching your trip', detail: `${llm.describe().label}${llm.describe().webSearch ? ', with web search' : ''}` });
  const { raw, research } = await features.researchSpec(text, form, today, emit);
  const builtIn = parseRequest(text, form, today);
  registerSpec(raw);
  const merged = {
    ...builtIn, ...raw, request: text, prefs: { ...builtIn.prefs, ...(raw.prefs || {}) },
    origin: raw.origin || builtIn.origin || null, from: builtIn.from || null,
    activities: raw.activities?.length ? raw.activities : builtIn.activities,
    destinations: raw.destinations?.length ? raw.destinations : builtIn.destinations,
    notes: [...(raw.notes || [])], destinationReason: raw.destinations?.length ? 'ai' : builtIn.destinationReason,
    parsedBy: `${llm.describe().label} (researched)`
  };
  for (const k of ['wakeAfter', 'earliest', 'diet', 'crowd']) if (merged.prefs[k] == null) delete merged.prefs[k];
  return { spec: normalizeSpec(merged), research };
}

async function plan({ text, form = {}, research = false }, emit = () => {}) {
  const today = U.osloDate();
  const ai = llm.available();
  emit('step', { id: 'read', label: research && ai ? 'Reading your request' : 'Reading your request', detail: ai ? llm.describe().label : 'Built-in planner' });
  let spec, findings = null;
  if (ai && research) {
    try { ({ spec, research: findings } = await researchedSpec(text, form, today, emit)); }
    catch (e) { emit('warn', { label: 'AI research failed, so the plan uses a quick read of your request instead', detail: e.message }); }
  }
  // Hosted on Vercel a request has a time limit (timeLeft): the quick read leaves time for the rest of the plan
  if (!spec && ai && timeLeft() > 55000) {
    try { spec = await aiSpec(text, form, today, Math.min(90000, timeLeft() - 40000)); }
    catch (e) { emit('warn', { label: 'The AI model could not be reached, so the built-in planner took over', detail: e.message }); }
  }
  if (!spec) spec = parseRequest(text, form, today);
  // the built-in planner fills free days with what each place is known for
  if (spec.parsedBy === 'built-in') fillFreeDays(spec);
  emit('spec', specSummary(spec));
  const ctx = await gather(spec, emit);
  emit('step', { id: 'schedule', label: 'Arranging the days', detail: 'Fixed days first, then weather, daylight, travel time and pace' });
  const res = schedule(ctx);
  let trip = assemble(spec, ctx, res, null);
  if (findings) trip.ai = { research: findings };
  emit('step', { id: 'explain', label: 'Writing up the plan', detail: ai ? llm.describe().label : 'Built-in planner' });
  templateNarrate(trip);
  // the AI write-up and the plan check are extras: with a time limit they run only when there is time for them
  if (ai && timeLeft() > 45000) { try { await aiNarrate(trip, Math.min(90000, timeLeft() - 30000)); } catch (e) { emit('warn', { label: 'AI summary skipped', detail: e.message }); } }
  // research mode: let the AI look over the finished schedule once and fix what it can
  if (ai && research && timeLeft() < 60000) emit('warn', { label: 'Plan check skipped', detail: 'There was not enough time left on the hosted app for it. The plan is complete without it.' });
  else if (ai && research) {
    try {
      emit('step', { id: 'review', label: 'Checking the plan', detail: 'The AI looks over the days, weather fit and issues' });
      const rv = await features.review(trip, emit);
      if (rv.ops.length) {
        const out = await replan(trip, rv.ops, emit, { by: 'ai', fresh: true });
        trip = out.trip;
        trip.ai = { ...(trip.ai || {}), research: findings, review: { notes: rv.notes, changes: out.changes, meta: rv.meta } };
      } else if (findings) trip.ai.review = { notes: rv.notes.length ? rv.notes : ['The plan looked good; nothing changed.'], changes: [], meta: rv.meta };
    } catch (e) { emit('warn', { label: 'Plan check skipped', detail: e.message }); }
  }
  store.save(trip);
  emit('done', { tripId: trip.id });
  return trip;
}

// "Sunniest day" style targets: the best day by weather where the activity also fits the free time.
function bestDayFor(prev) {
  return (act, kind, next = prev.spec) => {
    const cat = ACT[act.type];
    let best = null;
    for (const d of prev.days) {
      if (!d.weather || !cat) continue;
      if (act.dest && d.destId !== act.dest) continue; // a Bergen fjord cruise stays in Bergen
      // the other score breaks ties: of two equally grey days, the dry one wins
      const v = kind === 'driest' ? (d.weather.dryScore ?? 0.5) + 0.1 * (d.weather.sunScore ?? 0.4)
        : cat.kind === 'night' ? (d.aurora?.score ?? (1 - (d.weather.cloudNight ?? d.weather.cloudDay ?? 70) / 100))
        : (d.weather.sunScore ?? 0.4) + 0.1 * (d.weather.dryScore ?? 0.5);
      // the time actually free that day: after an arrival, before a departure, and in daylight if it needs it
      let from = Math.max(cat.window?.[0] ?? 9 * 60, next.prefs?.dayStart ?? prev.spec.prefs?.dayStart ?? 0), to = cat.window?.[1] ?? 21 * 60;
      for (const t of d.items.filter(i => i.kind === 'transport')) { if (t.start < 12 * 60) from = Math.max(from, t.end + 30); else to = Math.min(to, t.start - 45); }
      if (cat.light === 'required' && d.light) { from = Math.max(from, d.light.start); to = Math.min(to, d.light.end + 20); }
      const fits = to - from >= cat.minutes + 15;
      if (fits && (!best || v > best.v)) best = { i: d.index, v };
    }
    return best?.i ?? null;
  };
}

// Apply edit operations and re-plan, keeping everything the edit did not touch in place.
// opts.by = 'ai' marks changes the AI made on its own (not asked for in chat);
// opts.fresh lays the days out again instead of keeping untouched activities at their times.
async function replan(prev, ops, emit = () => {}, opts = {}) {
  emit('ops', { ops });
  const applied = refine.applyOps(prev, ops, { bestDay: bestDayFor(prev), by: opts.by, keepTimes: !opts.fresh });
  const spec = { ...applied.spec, parsedBy: prev.spec.parsedBy };
  // trips made before the location setting keep starting where they did
  if (!spec.from && typeof spec.origin !== 'string' && prev.origin?.lat != null) spec.from = { ...prev.origin, source: prev.origin.source || 'home' };
  registerSpec(spec);
  emit('step', { id: 'data', label: 'Updating live data', detail: 'Reusing cached forecasts and places where nothing changed' });
  const ctx = await gather(spec, emit);
  emit('step', { id: 'schedule', label: 'Re-arranging only what changed', detail: `${Object.keys(applied.pins).length} activities kept in place` });
  const res = schedule(ctx, { pins: applied.pins });
  const trip = assemble(spec, ctx, res, prev);
  trip.ai = prev.ai || undefined; trip.packing = prev.packing || undefined;
  templateNarrate(trip);
  trip.title = prev.title && prev.planner?.ai?.enabled ? prev.title : trip.title;
  if (llm.available() && timeLeft() > 30000) { try { await aiNarrate(trip, Math.min(90000, timeLeft() - 15000)); } catch {} }
  const changes = refine.diff(prev, trip);
  const noteText = applied.notes.map(n => {
    if (typeof n === 'string') return n;
    const placed = trip.days.some(d => d.items.some(i => i.requestKey === n.key));
    if (placed) return n.text;
    const issue = trip.issues.find(i => i.key === n.key);
    return `${n.text.split(' moved')[0]} could not be placed${issue ? ': ' + issue.text : '.'}`;
  });
  // the AI's notes on a day plan go stale once the plan changes
  if (trip.ai) for (const k of ['guide', 'weather', 'budget', 'packing']) if (trip.ai[k]) trip.ai[k].stale = true;
  return { trip, changes, notes: noteText };
}

async function refineTrip(tripId, message, emit = () => {}, presetOps = null) {
  const prev = store.load(tripId);
  if (!prev) throw new Error('Trip not found');
  emit('step', { id: 'read', label: 'Reading your message', detail: llm.available() ? llm.describe().label : 'Built-in planner' });
  let ops = Array.isArray(presetOps) ? presetOps : [], reply = null, sources = [], aiMeta = null;
  const now = () => new Date().toISOString();
  if (!ops.length && llm.available()) {
    try {
      const out = await features.assistant(prev, message, emit);
      ops = out.ops; reply = out.reply; sources = out.sources; aiMeta = out.meta;
      if (!ops.length) {
        // a question, or advice: answer without changing the plan
        prev.chat = [...(prev.chat || []), { role: 'user', text: message, at: now() }, { role: 'assistant', text: reply, sources, at: now(), model: aiMeta?.model }];
        store.save(prev);
        emit('done', { tripId: prev.id });
        return { trip: prev, changes: [], reply, ops: [], answered: true };
      }
    } catch (e) { emit('warn', { label: 'The AI model could not be reached, so the built-in planner took over', detail: e.message }); }
  }
  if (!ops.length) ops = refine.parseOps(message, prev);
  if (!ops.length) {
    const msg = 'I could not tell what to change. Try for example: "move the hike to the sunniest day", "add a museum on Friday", "cheaper hotel" or "nothing before 9".';
    prev.chat = [...(prev.chat || []), { role: 'user', text: message, at: now() }, { role: 'assistant', text: msg, at: now() }];
    store.save(prev);
    return { trip: prev, changes: [], reply: msg, ops: [] };
  }
  const { trip, changes, notes } = await replan(prev, ops, emit);
  const failed = notes.filter(n => /could not be placed/.test(n));
  const text = reply ? [reply, ...failed].join(' ') : [...notes, ...(changes.length ? [] : ['Nothing else needed to move.'])].join(' ');
  trip.chat = [...(prev.chat || []), { role: 'user', text: message, at: now() }, { role: 'assistant', text, changes, sources, at: now(), model: aiMeta?.model }];
  store.save(trip);
  emit('done', { tripId: trip.id });
  return { trip, changes, reply: text, ops };
}

// The AI looks over an existing trip and improves it (the "Improve with AI" button).
async function improveTrip(tripId, emit = () => {}) {
  const prev = store.load(tripId);
  if (!prev) throw new Error('Trip not found');
  emit('step', { id: 'review', label: 'Checking the plan', detail: llm.describe().label });
  const rv = await features.review(prev, emit);
  const now = new Date().toISOString();
  if (!rv.ops.length) {
    const text = rv.notes.length ? rv.notes.join(' ') : 'The plan looks good as it is; nothing to change.';
    prev.chat = [...(prev.chat || []), { role: 'assistant', text, at: now, model: rv.meta?.model }];
    store.save(prev);
    return { trip: prev, changes: [], reply: text };
  }
  const { trip, changes, notes } = await replan(prev, rv.ops, emit, { by: 'ai' });
  const text = rv.notes.length ? rv.notes.join(' ') : notes.join(' ');
  trip.chat = [...(prev.chat || []), { role: 'assistant', text, changes, at: now, model: rv.meta?.model }];
  store.save(trip);
  emit('done', { tripId: trip.id });
  return { trip, changes, reply: text };
}

// Calendar export (iCalendar, Europe/Oslo time).
function ics(trip) {
  const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const dt = (date, mins) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCMinutes(mins); return d.toISOString().slice(0, 16).replace(/[-:]/g, '') + '00'; };
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TripWeaver Norway//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Oslo', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  for (const d of trip.days) for (const i of d.items) {
    if (i.kind === 'hotel') continue;
    const end = Math.max(i.end || i.start + 30, i.start + 15);
    lines.push('BEGIN:VEVENT', `UID:${i.id}@tripweaver.local`, `DTSTAMP:${stamp}`, `DTSTART;TZID=Europe/Oslo:${dt(d.date, i.start)}`, `DTEND;TZID=Europe/Oslo:${dt(d.date, end)}`,
      `SUMMARY:${esc(i.title)}`, `LOCATION:${esc(i.place ? [i.place.name, i.place.address].filter(Boolean).join(', ') : d.destName)}`,
      `DESCRIPTION:${esc([i.why, i.booking?.note].filter(Boolean).join(' '))}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

module.exports = { plan, refineTrip, improveTrip, replan, ics, specSummary };
