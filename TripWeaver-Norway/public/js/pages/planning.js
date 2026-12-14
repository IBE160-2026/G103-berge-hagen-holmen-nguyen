// Planning progress: each research step appears as it happens, then the trip opens.
// Leaving the page does not stop the planning (see planrun.js).
import { readJob, writeJob, getRun, dropRun, startRun, constraintText, TOOL_ICON } from '../planrun.js';
import { html, mount, $, fmtDate, toast } from '../ui.js';
import { icon } from '../icons.js';

const H = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// The router keeps the cleanup from the first render; "Try again" renders anew, so cleanups chain here.
let detach = null;
export async function render(main, [id]) {
  detach?.(); detach = null;
  const job = readJob(id);
  if (!job) {
    mount(main, html`<div class="page"><div class="empty"><h3>This plan is no longer here</h3><p>Planning pages last as long as the tab that started them.</p><p style="margin-top:14px"><a class="btn" href="#/">Plan a trip</a></p></div></div>`);
    return;
  }
  if (job.tripId) { location.replace(`#/trip/${job.tripId}`); return; }
  const text = job.body?.text || '';
  mount(main, html`<div class="page"><div class="weave">
    <h2>${job.body?.research ? 'Researching and planning your trip' : 'Planning your trip'}</h2>
    ${text ? html`<p class="quiet" style="margin-top:8px">“${text}”</p>` : ''}
    <div class="understood" id="understood"></div>
    <ol class="steps" id="steps"><div class="thread" id="thread" style="height:0"></div></ol>
  </div></div>`);

  let run = getRun(id);
  if (!run && job.started) {
    // the page was reloaded while the planner worked; its answer went to the old page
    mount($('#steps'), html`<li class="warn"><b>The page was reloaded before the plan was ready</b><span class="d">The trip may still appear in My trips in a minute. Or plan it again now.</span></li>`);
    const p = document.createElement('p'); p.className = 'row'; p.style.marginTop = '14px';
    p.innerHTML = String(html`<button class="btn" type="button" id="again">${icon('sparkle')}Plan it again</button><a class="btn ghost" href="#/trips">My trips</a>`);
    $('#steps').after(p);
    $('#again').addEventListener('click', () => { writeJob(id, { body: job.body }); render(main, [id]); });
    return;
  }
  if (!run) run = startRun(id, job);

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
  const spec = s => {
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
  };
  let leaving = false;
  const on = (type, d) => {
    if (leaving) return;
    if (type === 'step') add('active', d.label, d.detail, d.tool);
    else if (type === 'warn') add('warn', d.label, d.detail);
    else if (type === 'spec') spec(d);
    else if (type === 'result') { add('active', 'Done', 'Opening your trip'); setTimeout(() => { if (!leaving) location.replace(`#/trip/${d.tripId}`); }, 500); }
    else if (type === 'failed') {
      add('warn', 'Planning stopped', d.message); toast(d.message, 'bad');
      dropRun(id); writeJob(id, { body: job.body });
      const p = document.createElement('p'); p.className = 'row'; p.style.marginTop = '14px';
      p.innerHTML = String(html`<button class="btn" type="button" id="again">${icon('refresh')}Try again</button><a class="btn ghost" href="#/">Back to the planner</a>`);
      steps.after(p);
      $('#again').addEventListener('click', () => render(main, [id]));
    }
  };
  for (const [t, d] of run.events) on(t, d); // what happened while the page was away
  if (!run.result && !run.error) run.listeners.add(on);
  detach = () => { leaving = true; run.listeners.delete(on); };
  return () => { detach?.(); detach = null; };
}
