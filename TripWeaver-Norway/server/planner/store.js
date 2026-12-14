'use strict';
// Saved trips.
// Windows app: JSON files in data/trips on this PC.
// Hosted: the browser keeps the visitor's trips and sends the one it works on with each request; this
// store holds it for that request, hands back what the planner saved, and (when a Redis database is
// connected) keeps a copy so a trip link opens on any device.
const fs = require('fs');
const path = require('path');

const { registerSpec } = require('./custom');
const D = require('./destinations');
const { DATA, HOSTED } = require('../lib/paths');
const context = require('../lib/context');
const kv = require('../lib/kv');

const DIR = path.join(DATA, 'trips');
if (!HOSTED) fs.mkdirSync(DIR, { recursive: true });
const file = id => path.join(DIR, String(id).replace(/[^a-z0-9_-]/gi, '') + '.json');
const clone = t => JSON.parse(JSON.stringify(t));

function save(trip) {
  trip.updatedAt = new Date().toISOString();
  if (!HOSTED) { fs.writeFileSync(file(trip.id), JSON.stringify(trip)); return trip; }
  const ctx = context.get();
  if (ctx) {
    ctx.trips.set(trip.id, clone(trip));
    ctx.saved = trip.id;
    if (kv.enabled) ctx.pending.push(kv.setJSON(`trip:${trip.id}`, trip, 60 * 60 * 24 * 400).catch(e => console.error('[kv save]', e.message)));
  }
  return trip;
}
function load(id) {
  let t = null;
  if (!HOSTED) { try { t = JSON.parse(fs.readFileSync(file(id), 'utf8')); } catch { return null; } }
  else { const x = context.get()?.trips.get(id); if (!x) return null; t = clone(x); }
  registerSpec(t.spec); // places and activities the AI added
  return t;
}
function remove(id) {
  if (HOSTED) { if (kv.enabled) kv.del(`trip:${id}`).catch(() => {}); return true; }
  try { fs.unlinkSync(file(id)); return true; } catch { return false; }
}

// Hosted: put a trip in the request's store, from the request body or from the database.
async function provide(id, fromBody) {
  const ctx = context.get();
  if (!HOSTED || !ctx) return !!load(id);
  if (fromBody && typeof fromBody === 'object' && fromBody.id === id && fromBody.spec && Array.isArray(fromBody.days)) { ctx.trips.set(id, fromBody); return true; }
  if (kv.enabled) { const t = await kv.getJSON(`trip:${id}`).catch(() => null); if (t) { ctx.trips.set(id, t); return true; } }
  return false;
}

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
  if (HOSTED) return []; // hosted, each browser lists its own trips
  const out = [];
  for (const f of fs.readdirSync(DIR)) {
    if (!f.endsWith('.json')) continue;
    try { out.push(summary(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')))); } catch {}
  }
  return out.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

module.exports = { save, load, remove, list, summary, cover, provide };
