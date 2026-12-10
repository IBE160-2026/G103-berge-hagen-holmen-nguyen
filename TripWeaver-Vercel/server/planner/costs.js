'use strict';
// Cost estimates in NOK. Every figure is a range; live prices replace estimates where a key is set.
const U = require('../lib/util');
const { byId: ACT } = require('./catalog');

const TIER = { budget: [950, 1500], comfort: [1500, 2400], upscale: [2500, 4800] };

function seasonFactor(dest, date) {
  const m = U.monthOf(date);
  let f = dest.best.includes(m) ? 1.12 : 0.95;
  const md = date.slice(5);
  if (md >= '12-20' || md <= '01-02') f *= 1.15; // Christmas and New Year
  return f;
}

function hotelNightRange(dest, tier, date) {
  const [lo, hi] = TIER[tier] || TIER.comfort;
  const f = dest.price * seasonFactor(dest, date);
  return { min: Math.round(lo * f / 50) * 50, max: Math.round(hi * f / 50) * 50 };
}

function legCost(leg) {
  const km = leg.km || 0;
  switch (leg.mode) {
    case 'air': return [700, 1900];
    case 'rail': return km > 150 ? [Math.max(250, km * 0.45), Math.max(500, km * 1.25)] : [60, 350];
    case 'bus': case 'coach': return km > 60 ? [Math.max(150, km * 0.35), Math.max(300, km * 0.9)] : [45, 120];
    case 'water': return km > 30 ? [250, 1100] : [45, 250];
    case 'tram': case 'metro': return [45, 45];
    default: return [0, 0];
  }
}

function journeyCost(t, travelers) {
  if (!t || t.kind === 'unknown') return null;
  if (t.kind === 'flight-est') {
    // one-way economy fares to Norway by distance, plus the trip from the airport
    const km = t.km || 1000;
    const [lo, hi] = km < 900 ? [900, 2600] : km < 1800 ? [1200, 3600] : km < 3500 ? [1800, 5200] : [3500, 9500];
    return { min: Math.round((lo + 100) * travelers), max: Math.round((hi + 450) * travelers), per: 'group', note: `${travelers} × flight (estimate)` };
  }
  if (t.kind === 'drive') {
    const km = t.km || 0;
    return { min: Math.round(km * 1.5 + (t.ferry ? 150 : 0)), max: Math.round(km * 2.4 + (t.ferry ? 450 : 0)), per: 'group', note: 'fuel, tolls' + (t.ferry ? ' and ferry' : '') };
  }
  let lo = 0, hi = 0;
  for (const l of t.legs || []) { const [a, b] = legCost(l); lo += a; hi += b; }
  return { min: Math.round(lo * travelers), max: Math.round(hi * travelers), per: 'group', note: `${travelers} × ticket` };
}

function estimateCosts(ctx, days, stays) {
  const { spec } = ctx;
  const n = spec.travelers;
  const lines = [];
  const add = (kind, label, min, max, note, extra = {}) => lines.push({ kind, label, min: Math.round(min), max: Math.round(max), note, ...extra });
  // stays
  for (const s of stays) {
    const per = s.price;
    add('stay', `${s.hotel?.name || 'Hotel'} (${s.nights} night${s.nights > 1 ? 's' : ''} × ${s.rooms} room${s.rooms > 1 ? 's' : ''})`, per.min * s.nights * s.rooms, per.max * s.nights * s.rooms, per.live ? per.source : 'estimate for the area, tier and season', { live: !!per.live });
  }
  // transport
  const tIn = journeyCost(ctx.transport.inbound, n); if (tIn) add('transport', `Getting to ${days[0].destName}`, tIn.min, tIn.max, tIn.note);
  for (const t of ctx.transport.transfers) { const c = journeyCost(t, n); if (c) add('transport', `${t.from} to ${t.to}`, c.min, c.max, c.note); }
  const tOut = journeyCost(ctx.transport.outbound, n); if (tOut) add('transport', 'Going home', tOut.min, tOut.max, tOut.note);
  if (spec.prefs.transport === 'car') add('transport', `Rental car (${days.length} days)`, 650 * days.length, 1300 * days.length, 'plus fuel for local driving');
  else add('transport', 'Local buses, taxis and boats', 90 * n * days.length, 260 * n * days.length, 'day tickets and the odd taxi');
  // activities and meals
  let priciest = null;
  for (const d of days) for (const it of d.items) {
    if (!it.cost || it.kind === 'transport') continue;
    const mult = it.cost.per === 'person' ? n : 1;
    if (it.cost.max <= 0) continue;
    add(it.kind === 'meal' ? 'food' : 'activity', `${it.title} (${d.weekday.slice(0, 3)})`, it.cost.min * mult, it.cost.max * mult, it.kind === 'meal' && it.suggestion ? 'suggested meal' : (it.cost.per === 'person' ? `${n} × typical price` : 'typical price'), { key: it.requestKey });
    if (it.kind === 'activity' && (!priciest || it.cost.max * mult > priciest.max)) priciest = { key: it.requestKey, label: it.title, max: it.cost.max * mult };
  }
  // breakfast is usually included in Norwegian hotels; add a small daily extra for coffee and snacks
  add('food', 'Coffee, snacks and groceries', 80 * n * days.length, 200 * n * days.length, 'breakfast is usually included at hotels');
  const total = { min: lines.reduce((s, l) => s + l.min, 0), max: lines.reduce((s, l) => s + l.max, 0) };
  let budget = null;
  if (spec.budget?.amount) {
    const rate = spec.budget.currency === 'NOK' ? 1 : ctx.fx?.nokPer?.[spec.budget.currency];
    const nok = rate ? spec.budget.amount * rate : null;
    if (nok) budget = { ...spec.budget, nok: Math.round(nok), rate, rateDate: ctx.fx?.date || null, status: total.min > nok ? 'over' : total.max > nok ? 'tight' : 'within' };
  }
  return { currency: 'NOK', lines, total, budget, priciest, fx: ctx.fx ? { date: ctx.fx.date, nokPer: ctx.fx.nokPer } : null };
}

module.exports = { estimateCosts, hotelNightRange, journeyCost };
