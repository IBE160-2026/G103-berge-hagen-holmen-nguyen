// Trips, wherever they live. Windows app: on this PC, through the local server.
// Hosted: in this browser (IndexedDB); the trip goes with each request that changes it, and when the
// server has a database, a copy is kept there so the trip's link opens on other devices too.
import { api, stream } from './api.js';
import { state } from './state.js';

export const hosted = () => state.health?.mode === 'hosted';
export const serverCopies = () => state.health?.storage === 'kv';

// ---------- IndexedDB: { id, trip, summary, savedAt } ----------
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const r = indexedDB.open('tripweaver', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('trips', { keyPath: 'id' });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error || new Error('This browser cannot store trips (private mode?)'));
  });
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction('trips', mode); const st = t.objectStore('trips');
    const req = fn(st);
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  });
}
// If this browser will not store data (some private windows), trips last until the tab closes.
const mem = new Map();
let warned = false;
const fallback = (op, e) => {
  if (!warned) { warned = true; console.warn('Trips are kept in memory only:', e?.message || e); import('./ui.js').then(m => m.toast('This browser is not saving data, so trips last until you close the tab. Export a trip to keep it.')); }
  return op();
};
const idbGet = id => tx('readonly', s => s.get(id)).catch(e => fallback(() => mem.get(id), e)).then(r => r || mem.get(id));
const idbAll = () => tx('readonly', s => s.getAll()).catch(e => fallback(() => [], e)).then(all => [...(all || []), ...[...mem.values()].filter(m => !(all || []).some(a => a.id === m.id))]);
const idbPut = rec => tx('readwrite', s => s.put(rec)).catch(e => fallback(() => { mem.set(rec.id, rec); }, e));
const idbDel = id => { mem.delete(id); return tx('readwrite', s => s.delete(id)).catch(() => {}); };

// A card for the list, worked out here when the server did not send one.
function localSummary(t) {
  const total = (t.bookings || []).length, st = id => t.bookingState?.[id]?.status;
  const booked = (t.bookings || []).filter(b => st(b.id) === 'booked').length, pending = (t.bookings || []).filter(b => st(b.id) === 'pending').length;
  const destId = t.stays?.[0]?.destId || t.days?.[0]?.destId;
  return { id: t.id, title: t.title, startDate: t.spec.startDate, endDate: t.spec.endDate, days: t.spec.days, travelers: t.spec.travelers,
    destinations: (t.stays || []).map(s => s.name), cover: destId && !String(destId).startsWith('x-') ? `/img/destinations/${destId}.jpg` : null,
    coverDest: { id: destId || 'trip', name: t.stays?.[0]?.name || t.title, lat: 64 }, updatedAt: t.updatedAt, createdAt: t.createdAt,
    bookings: { total, booked, pending, todo: total - booked - pending }, estimate: t.costs?.total || null, request: t.request };
}

async function keep(trip, summary, { sync = false } = {}) {
  if (!hosted() || !trip) return trip;
  await idbPut({ id: trip.id, trip, summary: summary || localSummary(trip), savedAt: Date.now() });
  if (sync && serverCopies()) api(`/api/trips/${trip.id}`, { method: 'PUT', body: { trip } }).catch(() => {});
  return trip;
}

// ---------- reading ----------
export async function listTrips() {
  if (!hosted()) return (await api('/api/trips')).trips;
  const all = await idbAll();
  return all.map(r => ({ ...r.summary, ...localSummary(r.trip), cover: r.summary?.cover ?? localSummary(r.trip).cover, coverDest: r.summary?.coverDest || localSummary(r.trip).coverDest }))
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}
export async function loadTrip(id) {
  if (!hosted()) return api(`/api/trips/${id}`);
  const rec = await idbGet(id);
  if (rec?.trip) return rec.trip;
  // opened from a link on another device: the server's copy, when it keeps them
  const r = await api(`/api/trips/${id}?with=summary`);
  await keep(r.trip, r.summary);
  return r.trip;
}
export async function deleteTrip(id) {
  if (!hosted()) return api(`/api/trips/${id}`, { method: 'DELETE' });
  await idbDel(id);
  if (serverCopies()) api(`/api/trips/${id}`, { method: 'DELETE' }).catch(() => {});
}

// ---------- the planner: each returns { trip, ...result } and keeps the new version ----------
const withTrip = trip => (hosted() ? { trip } : {});
async function done(r) { if (r?.trip) await keep(r.trip, r.summary); return r; }

export async function planTrip(body, handlers) { return done(await stream('/api/plan', body, handlers)); }
export async function refineTrip(trip, message, ops, handlers) { return done(await stream(`/api/trips/${trip.id}/refine`, { message, ops, ...withTrip(trip) }, handlers)); }
export async function improveTrip(trip, handlers) { return done(await stream(`/api/trips/${trip.id}/improve`, withTrip(trip), handlers)); }
export async function tripFeature(trip, feature, handlers) { return done(await stream(`/api/trips/${trip.id}/ai/${feature}`, withTrip(trip), handlers)); }
export async function builtinFeature(trip, feature) {
  return hosted() ? api(`/api/trips/${trip.id}/builtin/${feature}`, { method: 'POST', body: { trip } }) : api(`/api/trips/${trip.id}/builtin/${feature}`);
}

// ---------- small edits: packing ticks and booking status ----------
export async function setPacking(trip, patch) {
  if (!hosted()) { const r = await api(`/api/trips/${trip.id}/packing`, { method: 'PATCH', body: patch }); trip.packing = r.packing; return trip.packing; }
  const p = trip.packing = trip.packing || { checked: {}, extra: [] };
  for (const [k, v] of Object.entries(patch.checked || {})) { if (v) p.checked[k] = true; else delete p.checked[k]; }
  if (patch.add) p.extra = [...(p.extra || []), String(patch.add).slice(0, 90)].slice(0, 60);
  if (patch.remove) p.extra = (p.extra || []).filter(x => x !== patch.remove);
  trip.updatedAt = new Date().toISOString();
  await keep(trip, null, { sync: true });
  return p;
}
export async function setBooking(trip, { id, status, ref }) {
  if (!hosted()) { const r = await api(`/api/trips/${trip.id}/bookings`, { method: 'PATCH', body: { id, status, ref } }); trip.bookingState = r.bookingState; return trip.bookingState; }
  trip.bookingState = trip.bookingState || {};
  trip.bookingState[id] = { status: ['todo', 'pending', 'booked'].includes(status) ? status : 'todo', ref: String(ref || '').slice(0, 80), at: new Date().toISOString() };
  trip.updatedAt = new Date().toISOString();
  await keep(trip, null, { sync: true });
  return trip.bookingState;
}

// ---------- calendar file, sharing, moving trips between browsers ----------
export async function downloadCalendar(trip) {
  if (!hosted()) { location.href = `/api/trips/${trip.id}/ics`; return; }
  let res;
  try { res = await fetch(`/api/trips/${trip.id}/ics`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-TW-Client': (await import('./clientprefs.js')).headerValue() }, body: JSON.stringify({ trip }) }); }
  catch { throw new Error(navigator.onLine === false ? 'You are offline. Check your internet connection and try again.' : 'Could not reach TripWeaver to make the calendar file. Check your connection and try again.'); }
  if (!res.ok) throw new Error('Could not make the calendar file. Try again in a moment.');
  saveFile(await res.blob(), `${trip.title.replace(/[^\w\- ]+/g, '').trim() || 'trip'}.ics`);
}
export function exportTrip(trip) {
  saveFile(new Blob([JSON.stringify({ tripweaver: 1, trip })], { type: 'application/json' }), `${trip.title.replace(/[^\w\- ]+/g, '').trim() || 'trip'}.tripweaver.json`);
}
export async function importTrip(file) {
  const j = JSON.parse(await file.text());
  const t = j?.trip;
  if (!t?.id || !t.spec || !Array.isArray(t.days)) throw new Error('That file is not a TripWeaver trip');
  await keep(t, null, { sync: true });
  return t;
}
export function tripLink(trip) { return `${location.origin}/#/trip/${trip.id}`; }
function saveFile(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
