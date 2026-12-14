'use strict';
// Checks for values that come from outside (the plan form, API calls, chat edits). A value that cannot
// be right is refused with a message that says what to change; nothing is corrected without a word.
const U = require('./util');

const MAX_DAYS = 14, MAX_TRAVELERS = 12, MAX_AHEAD_DAYS = 730;
const CURRENCIES = ['NOK', 'EUR', 'USD', 'GBP', 'SEK', 'DKK'];

// "2026-02-30" has the right shape but no such day exists
function realDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

const fmt = s => { const [y, m, d] = s.split('-').map(Number); return `${d} ${U.MONTHS[m - 1]} ${y}`; };

// A date from a form or a query string. Returns { value } or { error }.
// opts: { label, fallback, past: allow dates before today, ahead: most days ahead allowed }
function dateValue(raw, opts = {}) {
  const label = opts.label || 'The date';
  if (raw == null || raw === '') return { value: opts.fallback ?? null };
  const s = String(raw).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return { error: `${label} must be written as YYYY-MM-DD, for example ${U.addDays(U.osloDate(), 7)}.` };
  if (!realDate(s)) return { error: `${label} ${s} does not exist in the calendar. Pick a real date.` };
  const today = U.osloDate();
  if (!opts.past && s < today) return { error: `${label} (${fmt(s)}) has already passed. Pick today or a later date.` };
  const ahead = opts.ahead ?? MAX_AHEAD_DAYS;
  if (U.daysBetween(today, s) > ahead) return { error: `${label} is too far ahead. Plans can start up to ${Math.round(ahead / 365)} years from today.` };
  return { value: s };
}

// A whole number within limits. Returns { value } or { error }.
function intValue(raw, { label, min, max, unit }) {
  if (raw == null || raw === '') return { value: null };
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) return { error: `${label} must be a whole number from ${min} to ${max}${unit ? ' ' + unit : ''}.` };
  if (n < min || n > max) return { error: `${label} must be from ${min} to ${max}${unit ? ' ' + unit : ''}; you entered ${n}.` };
  return { value: n };
}

// The plan form: every field is optional, and a field that is filled in must make sense.
function planForm(form = {}) {
  const errors = [];
  const out = {};
  const d = dateValue(form.startDate, { label: 'The start date' });
  if (d.error) errors.push({ field: 'startDate', message: d.error }); else if (d.value) out.startDate = d.value;
  const days = intValue(form.days, { label: 'Trip length', min: 1, max: MAX_DAYS, unit: 'days' });
  if (days.error) errors.push({ field: 'days', message: days.error }); else if (days.value) out.days = days.value;
  const trav = intValue(form.travelers, { label: 'Travellers', min: 1, max: MAX_TRAVELERS });
  if (trav.error) errors.push({ field: 'travelers', message: trav.error }); else if (trav.value) out.travelers = trav.value;
  if (form.budget != null && form.budget !== '') {
    const b = Number(form.budget);
    if (!Number.isFinite(b)) errors.push({ field: 'budget', message: 'Budget must be a number, or leave it empty.' });
    else if (b <= 0) errors.push({ field: 'budget', message: `Budget must be more than zero; you entered ${b}. Leave it empty for no limit.` });
    else if (b > 10000000) errors.push({ field: 'budget', message: 'Budget is too large. Enter the total for the whole trip.' });
    else out.budget = b;
  }
  if (form.currency != null && form.currency !== '') {
    const c = String(form.currency).toUpperCase();
    if (!CURRENCIES.includes(c)) errors.push({ field: 'currency', message: `Currency must be one of ${CURRENCIES.join(', ')}.` });
    else out.currency = c;
  }
  return { form: out, errors };
}

module.exports = { realDate, dateValue, intValue, planForm, MAX_DAYS, MAX_TRAVELERS, MAX_AHEAD_DAYS, CURRENCIES };
