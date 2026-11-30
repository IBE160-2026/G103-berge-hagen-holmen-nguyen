'use strict';
// Saved trips live as JSON files in data/trips on this PC.
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', '..', 'data', 'trips');
fs.mkdirSync(DIR, { recursive: true });
const file = id => path.join(DIR, String(id).replace(/[^a-z0-9_-]/gi, '') + '.json');

function save(trip) {
  trip.updatedAt = new Date().toISOString();
  fs.writeFileSync(file(trip.id), JSON.stringify(trip));
  return trip;
}
function load(id) {
  try { return JSON.parse(fs.readFileSync(file(id), 'utf8')); } catch { return null; }
}
function remove(id) { try { fs.unlinkSync(file(id)); return true; } catch { return false; } }

function summary(t) {
  const states = Object.values(t.bookingState || {});
  const total = (t.bookings || []).length;
  const booked = (t.bookings || []).filter(b => (t.bookingState?.[b.id]?.status) === 'booked').length;
  const pending = (t.bookings || []).filter(b => (t.bookingState?.[b.id]?.status) === 'pending').length;
  return {
    id: t.id, title: t.title, startDate: t.spec.startDate, endDate: t.spec.endDate, days: t.spec.days, travelers: t.spec.travelers,
    destinations: t.stays.map(s => s.name), cover: `/img/destinations/${t.days[0]?.destId}.jpg`, updatedAt: t.updatedAt, createdAt: t.createdAt,
    bookings: { total, booked, pending, todo: total - booked - pending }, estimate: t.costs?.total || null, request: t.request
  };
}

function list() {
  const out = [];
  for (const f of fs.readdirSync(DIR)) {
    if (!f.endsWith('.json')) continue;
    try { out.push(summary(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')))); } catch {}
  }
  return out.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

module.exports = { save, load, remove, list, summary };
