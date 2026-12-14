'use strict';
// Built-in versions of the guide, weather briefing, budget and packing list. They need no AI:
// they are worked out from the trip's own data (forecasts, daylight, activities, cost estimates)
// and give the same shape of answer, so the trip page works with or without a model.
const U = require('../lib/util');
const D = require('../planner/destinations');
const { byId: ACT } = require('../planner/catalog');

const hm = U.hhmm;
const types = trip => new Set(trip.days.flatMap(d => d.items.filter(i => i.kind === 'activity').map(i => i.type)));
const temps = trip => {
  const w = trip.days.map(d => d.weather).filter(Boolean);
  return { min: w.length ? Math.min(...w.map(x => x.tMin ?? 99)) : null, max: w.length ? Math.max(...w.map(x => x.tMax ?? -99)) : null, wet: w.some(x => (x.precip ?? 0) >= 1 || (x.wetChance ?? 0) >= 40), veryWet: w.some(x => (x.precip ?? 0) >= 6), windy: w.some(x => (x.windMax ?? 0) >= 12), snow: w.some(x => /snow|sleet/i.test(x.symbol?.label || '') || (x.snowChance ?? 0) >= 30) };
};

// ---------------------------------------------------------------- packing
const PROVIDED = {
  'dog-sledding': 'Most dog-sledding operators lend thermal suits, boots and mittens.',
  snowmobile: 'Snowmobile safaris usually include a thermal suit, boots and a helmet.',
  'northern-lights': 'Many northern lights tours lend thermal suits and bring tripods, hot drinks and take photos.',
  'whale-watching': 'RIB safaris lend flotation suits; big boats have indoor lounges.',
  'rib-safari': 'RIB operators lend flotation suits, goggles and gloves.',
  glacier: 'Guided glacier walks include crampons, harness, rope and helmet.',
  kayaking: 'Kayak tours provide the kayak, paddle, spray deck and often a dry or wet suit.',
  snowshoeing: 'Snowshoe tours include snowshoes and poles.',
  fishing: 'Fishing trips include rods and bait.',
  'scuba-diving': 'Dive centres rent tanks, weights and drysuits; bring your certification card.',
  skiing: 'Skis, boots and helmets can be rented at every resort.'
};
function packingBuiltin(trip) {
  const t = temps(trip); const ty = types(trip);
  const nights = Math.max(1, trip.days.length - 1);
  const cold = t.min != null && t.min <= 3, freezing = t.min != null && t.min <= -5, warm = t.max != null && t.max >= 18;
  const dark = trip.days.some(d => d.sun?.polar === 'polar-night' || (d.sun?.daylightMin ?? 600) < 360);
  const midnight = trip.days.some(d => d.sun?.polar === 'midnight-sun');
  const has = (...k) => k.some(x => ty.has(x));
  const outdoorsCold = cold && has('northern-lights', 'dog-sledding', 'snowmobile', 'whale-watching', 'reindeer', 'snowshoeing', 'cross-country', 'skiing', 'hiking', 'walk');
  const cat = (name, items) => ({ name, items: items.filter(Boolean) });
  const it = (name, qty, why, essential = false) => ({ name, qty, why, essential });
  const coldestDay = trip.days.filter(d => d.weather).sort((a, b) => (a.weather.tMin ?? 0) - (b.weather.tMin ?? 0))[0];
  const categories = [
    cat('Clothing', [
      cold ? it('Thermal base layers (merino wool)', `${Math.min(3, Math.ceil(nights / 2) + 1)} sets`, `Lows down to ${t.min} °C${coldestDay ? ` (${coldestDay.weekday})` : ''}.`, t.min <= 0) : null,
      it('Warm mid layer (wool sweater or fleece)', t.min != null && t.min < 10 ? '2' : '1', 'Indoors are warm, outdoors cold: layers you can take off.'),
      cold ? it('Insulated jacket (down or synthetic)', '1', `For evenings and ${has('northern-lights') ? 'the northern lights night' : 'standing still outdoors'}.`, true) : it('Light jacket', '1', 'Evenings are cool even in summer.'),
      t.wet || t.windy ? it('Waterproof, windproof jacket with hood', '1', t.veryWet ? 'Heavy rain is forecast on at least one day.' : 'Rain and wind are likely.', true) : null,
      t.veryWet || has('hiking', 'kayaking', 'fishing', 'whale-watching', 'rib-safari') ? it('Waterproof trousers', '1', 'Rain, spray on boats, or wet trails.') : null,
      cold ? it('Warm hat, buff or scarf', '1 each', 'Wind makes it feel colder than the thermometer says.', t.min <= 0) : null,
      cold ? it(freezing || outdoorsCold ? 'Mittens plus thin liner gloves' : 'Gloves', '1 pair', freezing ? `Down to ${t.min} °C.` : 'Cold hands end outdoor plans early.', freezing) : null,
      it('Wool socks', `${Math.max(3, Math.min(8, nights + 1))} pairs`, 'Warm even when damp.'),
      it('Everyday clothes', `${Math.min(nights + 1, 6)} days' worth`, 'Hotels and cabins often have no laundry; pack to re-wear.'),
      warm ? it('Light clothes for warm days', 'a few', `Highs up to ${t.max} °C.`) : null,
      has('sauna', 'swimming', 'spa', 'beach') ? it('Swimwear and flip-flops', '1', 'For the sauna, pool or a fjord dip.') : null,
      trip.days.some(d => d.items.some(i => i.type === 'dinner' && i.requestKey)) ? it('One smart-casual outfit', '1', 'For the dinners you asked for; dress codes are relaxed.') : null
    ]),
    cat('Footwear', [
      has('hiking') ? it('Hiking boots, broken in', '1 pair', 'For the mountain hike; trails are rocky and often wet.', true) : null,
      cold || t.snow ? it('Insulated winter boots with good grip', '1 pair', t.snow ? 'Snow and ice are likely.' : `Lows of ${t.min} °C.`, freezing || t.snow) : it('Comfortable walking shoes', '1 pair', 'You will walk a lot between sights.', true),
      cold ? it('Ice grips (brodder)', '1 pair', 'Streets and paths get icy; cheap in any Norwegian sports shop.') : null
    ]),
    cat('Activity gear', [
      it('Daypack (20–30 l)', '1', 'Layers, water and snacks for day trips.', true),
      has('hiking', 'walk') ? it('Water bottle and snacks', '1', 'Few kiosks on trails; tap and stream water is good.') : null,
      has('hiking') ? it('Offline map on your phone (Norgeskart or Ut.no)', '—', 'Mobile coverage is patchy in the mountains.') : null,
      has('northern-lights') ? it('Tripod and spare camera batteries', '1', 'Aurora photos need long exposures; cold drains batteries.') : null,
      has('northern-lights', 'dog-sledding', 'snowmobile') && cold ? it('Chemical hand and toe warmers', '4–6', 'For long nights outdoors.') : null,
      has('whale-watching', 'fjord-cruise', 'rib-safari', 'fishing', 'coastal-voyage') ? it('Seasickness tablets', '1 pack', 'The open sea can be rough, especially in winter.') : null,
      has('kayaking', 'whale-watching', 'rib-safari', 'fjord-cruise', 'fishing') ? it('Dry bag for phone and camera', '1', 'Spray on boats and kayaks.') : null,
      has('skiing', 'cross-country') ? it('Ski goggles and a neck gaiter', '1', 'Rent skis there; bring what touches your face.') : null,
      has('scuba-diving') ? it('Dive certification card and logbook', '1', 'Required by dive centres.', true) : null
    ]),
    cat('Light and dark', [
      dark ? it('Headlamp', '1 per person', 'Short days or polar night: dark by mid-afternoon.', true) : null,
      dark ? it('Reflector (refleks) for your coat', '1 per person', 'Norwegians wear them on dark roads; often handed out free.') : null,
      midnight ? it('Sleep mask', '1 per person', 'The sun does not set; blackout curtains vary.', true) : null,
      warm || midnight || t.snow ? it('Sunglasses and sun cream', '1', t.snow ? 'Sun on snow is bright.' : 'Long, bright days.') : null
    ]),
    cat('Health and care', [
      it('Personal medicines and a small first-aid kit', '—', 'Pharmacies (apotek) close early in small towns.', true),
      has('hiking', 'walk') ? it('Blister plasters', '1 pack', 'For the hike.') : null,
      cold ? it('Lip balm and rich hand cream', '1', 'Cold, dry air.') : null
    ]),
    cat('Documents and money', [
      it('Passport or national ID card', '1 per person', 'Needed for flights and hotels.', true),
      it('Travel insurance details', '—', 'Mountain rescue and medical care are expensive without it.', true),
      it('Bank card with contactless payment', '1–2', 'Cards are taken almost everywhere; cash is rarely needed.', true),
      trip.spec.prefs?.transport === 'car' || has('snowmobile') ? it('Driving licence', '1', trip.spec.prefs?.transport === 'car' ? 'For the rental car.' : 'Needed to drive a snowmobile.', true) : null,
      it('Booking references', '—', 'Saved in the Bookings tab once you have booked.')
    ]),
    cat('Electronics', [
      it('Phone and charger', '1', 'Tickets, maps and the Entur app.', true),
      cold ? it('Power bank', '1', 'Cold drains phone batteries fast.') : null,
      it('Plug adapter (type C/F, 230 V)', '1', 'Norway uses the two-pin European plug.')
    ])
  ].filter(c => c.items.length);
  const provided = [...ty].filter(k => PROVIDED[k]).map(k => ({ item: ACT[k]?.label || k, by: PROVIDED[k] }));
  const rent = [];
  if (cold) rent.push({ item: 'Ice grips (brodder)', where: 'Sports shops and supermarkets', why: 'Cheap and made for local ice.' });
  if (has('skiing', 'cross-country')) rent.push({ item: 'Skis, boots and poles', where: 'Rental at the resort or a sports shop', why: 'Saves luggage fees.' });
  const summary = [
    t.min != null ? `Expect ${t.min} to ${t.max} °C${t.wet ? ', with rain' : ''}${t.snow ? ' and snow' : ''}${t.windy ? ' and wind' : ''}.` : 'No forecast yet; pack for typical weather.',
    dark ? 'Days are short, so pack for the dark too.' : midnight ? 'The sun hardly sets: bring a sleep mask.' : 'Layers beat one heavy coat.'
  ].join(' ');
  return {
    summary, categories, providedByOperators: provided, rentOrBuyThere: rent,
    leaveAtHome: ['An umbrella: wind turns it inside out; a hood works better.', 'Lots of cash: cards and phone payments are standard.'],
    tips: ['Dress in layers you can take off indoors.', 'Tap water is excellent everywhere: bring a refillable bottle.', 'Wool keeps you warm even when damp; cotton does not.'],
    sources: []
  };
}

// ---------------------------------------------------------------- weather
function wearFor(w) {
  if (!w) return null;
  const lo = w.tMin ?? 10;
  if (lo <= -10) return 'Full winter kit: thermal layers, insulated jacket, mittens, hat and winter boots.';
  if (lo <= -2) return 'Thermal base layer, warm jacket, hat, gloves and boots with grip.';
  if (lo <= 6) return `Layers with a warm jacket${(w.precip ?? 0) >= 1 ? ' and a waterproof shell' : ''}, hat and gloves.`;
  if (lo <= 12) return `A sweater and a light jacket${(w.precip ?? 0) >= 1 ? ', with rain gear' : ''}.`;
  return `Light layers${(w.precip ?? 0) >= 1 ? ' and a rain jacket' : ''}; it cools down in the evening.`;
}
function weatherBuiltin(trip) {
  const days = trip.days.map(d => {
    const w = d.weather;
    const risks = [];
    if (d.alerts?.length) risks.push(...d.alerts.map(a => `${a.event} warning (${a.level})`));
    if ((w?.windMax ?? 0) >= 15) risks.push(`Strong wind, up to ${w.windMax} m/s: boat trips may be cancelled.`);
    if ((w?.precip ?? 0) >= 10) risks.push(`Heavy rain: ${w.precip} mm.`);
    if (d.sun?.polar === 'polar-night') risks.push('Polar night: only a few hours of twilight.');
    const risk = d.alerts?.some(a => /orange|red/.test(a.level)) || (w?.windMax ?? 0) >= 20 ? 'high' : risks.length ? 'medium' : (w?.precip ?? 0) >= 2 ? 'low' : 'none';
    const conf = { high: 'A firm forecast for the next couple of days.', medium: 'A forecast 3–5 days out; details may shift.', low: 'A forecast a week or more out; treat it as a trend.', 'very low': 'Rough outlook only.', climate: 'Too far ahead for a forecast: typical weather for the dates.' }[w?.confidence] || null;
    return {
      index: d.index, summary: w ? `${w.symbol?.label || 'Mixed'}, ${w.tMin}–${w.tMax} °C` : 'No forecast yet',
      details: w ? [w.precip != null ? `${w.precip} mm of rain or snow over the day.` : w.wetChance != null ? `${w.wetChance}% chance of a wet day.` : null, w.windMax != null ? `Wind up to ${w.windMax} m/s.` : null, w.cloudDay != null ? `${w.cloudDay}% cloud in the daytime.` : null].filter(Boolean).join(' ') : '',
      temps: w ? `${w.tMin} to ${w.tMax} °C` : null, risk, risks,
      bestWindow: d.light && d.sun?.polar !== 'midnight-sun' ? `Daylight ${hm(d.light.start)}–${hm(d.light.end)}` : null, certainty: conf,
      activities: d.items.filter(i => i.kind === 'activity' && i.fit?.weather).map(i => ({ id: i.id, verdict: i.fit.weather === 'good' ? 'go' : i.fit.weather === 'fair' ? 'watch' : 'rethink', note: i.aurora ? i.aurora.label : i.fit.weather === 'good' ? 'The forecast suits it.' : i.fit.weather === 'fair' ? 'Workable; check the forecast that morning.' : 'The forecast does not suit it.' })),
      wear: wearFor(w)
    };
  });
  const t = temps(trip);
  return {
    headline: t.min != null ? `${t.min} to ${t.max} °C${t.wet ? ', some rain' : ', mostly dry'}${t.windy ? ', windy spells' : ''}` : 'No forecast yet',
    summary: `Worked out from MET Norway and Open-Meteo data in the plan. ${trip.days.some(d => d.weather?.confidence === 'climate') ? 'Days far ahead show typical weather, not a forecast.' : 'Forecasts change: check again a day or two before.'}`,
    confidence: [...new Set(trip.days.map(d => d.weather?.confidence).filter(Boolean))].length > 1 ? 'mixed' : (trip.days[0]?.weather?.confidence === 'high' ? 'high' : trip.days[0]?.weather?.confidence === 'medium' ? 'medium' : 'low'),
    days, planB: [], watch: ['Check yr.no the evening before outdoor plans.'], sources: [{ title: 'Yr (MET Norway)', url: 'https://www.yr.no/en' }]
  };
}

// ---------------------------------------------------------------- budget
// Scale per-day amounts so they add up to the total exactly (whole kroner, largest remainder).
function spreadToTotal(days, total) {
  const sum = days.reduce((t, d) => t + Math.max(0, Number(d.typical) || 0), 0);
  const raw = days.map(d => (sum > 0 ? Math.max(0, Number(d.typical) || 0) * total / sum : total / days.length));
  const out = raw.map(v => Math.floor(v));
  let left = Math.round(total) - out.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => ({ i, r: v - Math.floor(v) })).sort((a, b) => b.r - a.r);
  for (let k = 0; left > 0 && order.length; k = (k + 1) % order.length, left--) out[order[k].i]++;
  return days.map((d, i) => ({ ...d, typical: out[i] }));
}
function budgetBuiltin(trip) {
  const c = trip.costs; const n = trip.spec.travelers;
  const names = { stay: 'Stays', transport: 'Transport', activity: 'Activities', food: 'Food and drink' };
  const categories = Object.entries(names).map(([k, name]) => {
    const lines = c.lines.filter(l => l.kind === k).map(l => ({ label: l.label, low: l.min, high: l.max, basis: l.note || 'TripWeaver estimate', verified: !!l.live, source: null, itemId: null }));
    const low = lines.reduce((s, l) => s + l.low, 0), high = lines.reduce((s, l) => s + l.high, 0);
    return { name, low, typical: Math.round((low + high) / 2), high, lines };
  }).filter(x => x.lines.length);
  const total = { low: c.total.min, typical: Math.round((c.total.min + c.total.max) / 2), high: c.total.max };
  // the planner's own split: every cost on its day, so the days add up to the total
  const perDay = c.perDay?.length === trip.days.length ? c.perDay.map(d => ({ index: d.index, typical: d.typical, low: d.min, high: d.max, note: d.note }))
    : spreadToTotal(trip.days.map(d => {
      let sum = 0;
      for (const i of d.items) if (i.cost && i.kind !== 'transport') sum += ((i.cost.min + i.cost.max) / 2) * (i.cost.per === 'person' ? n : 1);
      const stay = trip.stays.find(s => d.date >= s.checkIn && d.date < s.checkOut);
      if (stay) sum += ((stay.price.min + stay.price.max) / 2) * stay.rooms;
      return { index: d.index, typical: sum, note: stay ? `Includes a night at ${stay.hotel?.name || 'the hotel'}.` : 'No hotel night.' };
    }), total.typical);
  const b = c.budget;
  return {
    currency: 'NOK', travelers: n, total, perPerson: { low: Math.round(total.low / n), typical: Math.round(total.typical / n), high: Math.round(total.high / n) },
    converted: b && b.currency !== 'NOK' ? { currency: b.currency, rate: b.rate, typical: Math.round(total.typical / b.rate) } : null,
    categories, perDay,
    budgetCheck: b ? { status: b.status, text: `Your budget is ${b.amount.toLocaleString('en-US')} ${b.currency}${b.currency !== 'NOK' ? ` (${b.nok.toLocaleString('en-US')} NOK)` : ''}; the estimate is ${total.low.toLocaleString('en-US')}–${total.high.toLocaleString('en-US')} NOK.` } : { status: 'none', text: 'No budget given.' },
    savings: [
      { tip: 'Breakfast is included at most hotels: make it a big one and have a light lunch.', saves: `about ${150 * n} NOK a day` },
      { tip: 'Buy snacks, drinks and lunch at supermarkets (Rema 1000, Kiwi, Coop).', saves: 'about 40% on lunches' },
      { tip: 'Use day or 24-hour tickets for local buses and trams.', saves: 'varies by city' },
      { tip: 'Tap water is free and excellent; ask for "springvann" in restaurants.', saves: 'about 60 NOK per bottle' }
    ],
    forgotten: ['Road tolls and ferry tickets when driving', 'Alcohol: beer is often 100–140 NOK in bars; wine and spirits are sold only at Vinmonopolet', 'Airport express trains and late taxis', 'Checked luggage on domestic flights'],
    payment: ['Cards and phone payments are accepted almost everywhere; some places do not take cash at all.', 'Prices include 25% VAT (15% for food); tipping is not expected but rounding up is welcome.', 'Shops with a Tax Free sign refund VAT for non-EU visitors on purchases over 315 NOK.'],
    sources: c.fx ? [{ title: `Norges Bank exchange rates (${c.fx.date})`, url: 'https://www.norges-bank.no/en/topics/Statistics/exchange_rates/' }] : []
  };
}

// ---------------------------------------------------------------- guide
const PHRASES = [['Hei', 'Hi'], ['Takk', 'Thank you'], ['Tusen takk', 'Thanks a lot'], ['Unnskyld', 'Excuse me / sorry'], ['Kan jeg betale med kort?', 'Can I pay by card?'], ['Hvor er …?', 'Where is …?'], ['Skål!', 'Cheers!'], ['Ha det bra', 'Goodbye']];
const FOOD = [
  { test: d => ['bergen'].includes(d.id), dish: 'Fiskesuppe (Bergen fish soup)', where: 'Bergen', why: 'Creamy local classic; try it near the fish market.' },
  { test: d => d.id === 'bergen', dish: 'Skillingsboller', where: 'Bergen bakeries', why: 'Big cinnamon buns, a Bergen speciality.' },
  { test: d => d.lat > 65, dish: 'Reindeer (finnbiff or bidos)', where: 'North Norway', why: 'Sámi-rooted stews and sautés.' },
  { test: d => d.lat > 66 && d.kinds.includes('coast'), dish: 'Skrei (spring cod) or tørrfisk', where: 'Lofoten and the north coast', why: 'Arctic cod, fresh in winter and dried on racks.' },
  { test: d => d.id === 'alesund', dish: 'Bacalao', where: 'Ålesund', why: 'Salt-cod stew from the klippfisk town.' },
  { test: () => true, dish: 'Brunost on waffles', where: 'Cafés everywhere', why: 'Sweet brown cheese: very Norwegian.' },
  { test: () => true, dish: 'Kanelbolle', where: 'Any bakery', why: 'Cinnamon buns with coffee: the national snack.' }
];
function guideBuiltin(trip) {
  const dests = [...new Set(trip.days.map(d => d.destId))].map(id => D.byId[id]).filter(Boolean);
  return {
    intro: trip.summary || null,
    days: trip.days.map(d => ({
      index: d.index, headline: d.title, overview: d.note || null,
      items: d.items.filter(i => i.kind === 'activity' || (i.kind === 'meal' && !i.suggestion)).map(i => ({
        id: i.id, about: i.why || null, tips: i.tips || [], hours: i.place?.openingHours ? `${i.place.openingHours} (map data; check before you go)` : null,
        price: i.cost && i.cost.max > 0 ? `Typically ${i.cost.min}–${i.cost.max} NOK per ${i.cost.per} (estimate)` : null, booking: i.booking?.note || null,
        gettingThere: i.travel?.minutes ? `About ${i.travel.minutes} min from the previous stop (${i.travel.mode}).` : null, sources: i.place?.website ? [i.place.website] : []
      })),
      extras: (d.ideas || []).map(x => ({ title: x, why: `A highlight of ${d.destName}.`, where: d.destName, url: null }))
    })),
    events: [],
    places: dests.map(d => ({ name: d.name, background: [d.tagline, d.blurb].filter(Boolean).join('. ').replace(/\.\./g, '.'), localTips: d.highlights || [] })),
    food: FOOD.filter(f => dests.some(f.test)).slice(0, 5).map(({ dish, where, why }) => ({ dish, where, why })),
    phrases: PHRASES.map(([no, en]) => ({ no, en })),
    goodToKnow: [
      'Cards and phone payments work almost everywhere.', 'Tap water is safe and very good.',
      'Allemannsretten (the right to roam) lets you walk and camp on uncultivated land; leave no trace.',
      'Shops close early on Saturdays and most are closed on Sundays; supermarkets sell beer only until 20:00 on weekdays (18:00 Saturdays).',
      'In an emergency call 112 (police), 113 (ambulance) or 110 (fire).'
    ],
    sources: []
  };
}

module.exports = { spreadToTotal, packingBuiltin, weatherBuiltin, budgetBuiltin, guideBuiltin };
