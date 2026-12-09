// A planning request and its run, shared by the desktop and phone layouts.
// The Plan page stores the request under a short id and opens #/plan/<id>; the planning page sends it
// to the planner and follows the progress. Leaving the page does not stop the planning, and coming
// back replays what happened meanwhile.
import { planTrip } from './tripstore.js';
import { toast } from './ui.js';

const KEY = id => `plan:${id}`;
export function newPlan(body) {
  const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  sessionStorage.setItem(KEY(id), JSON.stringify({ body }));
  return id;
}
export const readJob = id => { try { return JSON.parse(sessionStorage.getItem(KEY(id)) || 'null'); } catch { return null; } };
export const writeJob = (id, job) => { try { sessionStorage.setItem(KEY(id), JSON.stringify(job)); } catch {} };

// runs: { events:[[type,data]], listeners:Set, result, error }
const runs = new Map();
export const getRun = id => runs.get(id);
export const dropRun = id => runs.delete(id);
export function startRun(id, job) {
  const run = { events: [], listeners: new Set(), result: null, error: null };
  runs.set(id, run);
  writeJob(id, { ...job, started: true });
  const emit = (type, data) => { run.events.push([type, data]); for (const l of [...run.listeners]) l(type, data); };
  planTrip(job.body, { step: d => emit('step', d), warn: d => emit('warn', d), spec: d => emit('spec', d) })
    .then(r => {
      run.result = r; writeJob(id, { ...job, started: true, tripId: r.tripId });
      if (!run.listeners.size) toast(`Your trip is ready: ${r.trip?.title || 'see My trips'}`);
      emit('result', r);
    })
    .catch(e => {
      run.error = e;
      if (!run.listeners.size) toast(`Planning stopped: ${e.message}`, 'bad');
      emit('failed', e);
    });
  return run;
}

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
// "Wed, when sunny, to end the day": what the planner understood about one activity.
export function constraintText(c = {}) {
  const out = [];
  if (c.weekday != null) out.push(WD[c.weekday]);
  if (c.dayNumber != null) out.push(c.dayNumber < 0 ? 'last day' : `day ${c.dayNumber}`);
  if (c.weather === 'sun') out.push('when sunny'); else if (c.weather === 'dry') out.push('when dry');
  if (c.timeOfDay) out.push(c.timeOfDay);
  if (c.order === 'last') out.push('to end the day'); else if (c.order === 'first') out.push('first thing');
  if (c.repeat) out.push('every day');
  return out.join(', ');
}
export const TOOL_ICON = { web_search: 'search', fetch_page: 'doc', wikipedia: 'book', geocode: 'pin', find_places: 'pin', destination_info: 'explore', weather_forecast: 'cloudsun', hourly_forecast: 'clock', ensemble_forecast: 'chart', marine_forecast: 'wave', seasonal_outlook: 'calendar', climate_normals: 'calendar', avalanche_warning: 'alert', daylight: 'sun', aurora_forecast: 'aurora', public_transport: 'train', drive_route: 'car', flight_search: 'plane', hotel_search: 'bed', exchange_rates: 'euro', trip_details: 'suitcase' };
