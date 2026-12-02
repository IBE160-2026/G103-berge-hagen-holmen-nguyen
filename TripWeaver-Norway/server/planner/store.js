'use strict';
// Saved trips live as JSON files in data/trips on this PC.
const fs = require('fs');
const path = require('path');

const { registerSpec } = require('./custom');
const D = require('./destinations');

const DIR = path.join(__dirname, '..', '..', 'data', 'trips');
fs.mkdirSync(DIR, { recursive: true });
const file = id => path.join(DIR, String(id).replace(/[^a-z0-9_-]/gi, '') + '.json');

function save(trip) {
  trip.updatedAt = new Date().toISOString();
  fs.writeFileSync(file(trip.id), JSON.stringify(trip));
  return trip;
}
function load(id) {
  let t = null;
  try { t = JSON.parse(fs.readFileSync(file(id), 'utf8')); } catch { return null; }
  registerSpec(t.spec); // places and activities the AI added
  return t;
}
function remove(id) { try { fs.unlinkSync(file(id)); return true; } catch { return false; } }

// The trip's picture: the first place in it that has a photo; otherwise the app draws a landscape.
function cover(t) {
  registerSpec(t.spec);
  const ids = [...new Set([...(t.stays || []).map(s => s.destId), ...(t.days || []).map(d => d.destId)])].filter(Boolean);
  for (const id of ids) { const img = D.imageFor(id); if (img) return { cover: img, coverDest: { id, name: D.byId[id]?.name || id, lat: D.byId[id]?.lat || 64 } }; }
  const id = ids[0];
  return { cover: null, coverDest: { id: id || 'trip', name: D.byId[id]?.name || t.title || 'Trip', lat: D.byId[id]?.lat || 64 } };
}

function summary(t) {
  const states = Object.values(t.bookingState || {});
  const total = (t.bookings || []).length;
  const booked = (t.bookings || []).filter(b => (t.bookingState?.[b.id]?.status) === 'booked').length;
  const pending = (t.bookings || []).filter(b => (t.bookingState?.[b.id]?.status) === 'pending').length;
  return {
    id: t.id, title: t.title, startDate: t.spec.startDate, endDate: t.spec.endDate, days: t.spec.days, travelers: t.spec.travelers,
    destinations: t.stays.map(s => s.name), ...cover(t), updatedAt: t.updatedAt, createdAt: t.createdAt,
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

module.exports = { save, load, remove, list, summary, cover };
