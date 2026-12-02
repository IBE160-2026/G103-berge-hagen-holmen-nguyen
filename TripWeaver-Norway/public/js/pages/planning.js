// Planning progress: each research step appears as it happens, then the trip opens.
import { follow } from '../api.js';
import { html, mount, $, fmtDate, toast } from '../ui.js';
import { icon } from '../icons.js';

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TOOL_ICON = { web_search: 'search', fetch_page: 'doc', wikipedia: 'book', geocode: 'pin', find_places: 'pin', destination_info: 'explore', weather_forecast: 'cloudsun', hourly_forecast: 'clock', ensemble_forecast: 'chart', marine_forecast: 'wave', seasonal_outlook: 'calendar', climate_normals: 'calendar', avalanche_warning: 'alert', daylight: 'sun', aurora_forecast: 'aurora', public_transport: 'train', drive_route: 'car', flight_search: 'plane', hotel_search: 'bed', exchange_rates: 'euro', trip_details: 'suitcase' };
const H = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function constraintText(c = {}) {
  const out = [];
  if (c.weekday != null) out.push(WD[c.weekday]);
  if (c.dayNumber != null) out.push(c.dayNumber < 0 ? 'last day' : `day ${c.dayNumber}`);
  if (c.weather === 'sun') out.push('when sunny'); else if (c.weather === 'dry') out.push('when dry');
  if (c.timeOfDay) out.push(c.timeOfDay);
  if (c.order === 'last') out.push('to end the day'); else if (c.order === 'first') out.push('first thing');
  if (c.repeat) out.push('every day');
  return out.join(', ');
}

export async function render(main, [jobId]) {
  const req = sessionStorage.getItem(`req:${jobId}`);
  mount(main, html`<div class="page"><div class="weave">
    <h2>${sessionStorage.getItem(`research:${jobId}`) ? 'Researching and planning your trip' : 'Planning your trip'}</h2>
    ${req ? html`<p class="quiet" style="margin-top:8px">“${req}”</p>` : ''}
    <div class="understood" id="understood"></div>
    <ol class="steps" id="steps"><div class="thread" id="thread" style="height:0"></div></ol>
  </div></div>`);
  const steps = $('#steps');
  let last = null;
  const add = (cls, title, detail, tool) => {
    if (last) { last.classList.remove('active'); if (!last.classList.contains('warn')) last.classList.add('done'); }
    const li = document.createElement('li'); li.className = cls + (tool ? ' tool' : '');
    if (tool) li.insertAdjacentHTML('beforeend', String(icon(TOOL_ICON[tool] || 'sparkle')));
    const b = document.createElement('b'); b.textContent = title;
    li.append(b);
    if (detail) { const d = document.createElement('span'); d.className = 'd'; d.textContent = detail; li.append(d); }
    steps.append(li); last = cls === 'warn' ? last : li;
    const th = $('#thread'); if (th) th.style.height = `${Math.max(0, steps.scrollHeight - 30)}px`;
  };
  run(jobId, add, steps);
}

async function run(jobId, add, steps) {
  try {
    const result = await follow(jobId, {
      step: d => add('active', d.label, d.detail, d.tool),
      warn: d => add('warn', d.label, d.detail),
      spec: s => {
        const chips = [
          s.from ? html`<span class="pill">${icon(s.from.source === 'device' ? 'locate' : 'home')}From ${s.from.name}</span>` : '',
          ...s.destinations.map(n => html`<span class="pill info">${icon('pin')}${n}${s.reason === 'inferred' ? ' (suggested)' : ''}</span>`),
          html`<span class="pill">${icon('calendar')}${fmtDate(s.startDate)} to ${fmtDate(s.endDate)}</span>`,
          html`<span class="pill">${s.travelers} ${s.travelers === 1 ? 'traveller' : 'travellers'}</span>`,
          s.budget ? html`<span class="pill">Budget ${s.budget.amount.toLocaleString('en-US')} ${s.budget.currency}</span>` : '',
          s.prefs.wakeAfter ? html`<span class="pill">Wake after ${H(s.prefs.wakeAfter)}</span>` : (s.prefs.earliest ? html`<span class="pill">Nothing before ${H(s.prefs.earliest)}</span>` : ''),
          s.prefs.crowd === 'avoid' ? html`<span class="pill">Quiet places</span>` : '',
          ...s.activities.map(a => html`<span class="pill good">${a.label}${constraintText(a.constraints) ? `: ${constraintText(a.constraints)}` : ''}</span>`)
        ];
        mount($('#understood'), html`<p class="label" style="margin-bottom:8px">Understood${s.parsedBy && s.parsedBy !== 'built-in' ? ` by ${s.parsedBy}` : ''}</p><div class="spec-grid">${chips}</div>${(s.notes || []).map(n => html`<p class="quiet small" style="margin-top:8px">${n}</p>`)}`);
      }
    });
    add('active', 'Done', 'Opening your trip');
    setTimeout(() => { location.replace(`#/trip/${result.tripId}`); }, 500);
  } catch (e) {
    add('warn', 'Planning stopped', e.message);
    toast(e.message, 'bad');
    const p = document.createElement('p'); p.innerHTML = '<a class="btn ghost" href="#/">Back to the planner</a>'; steps.after(p);
  }
}
