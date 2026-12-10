// Planning (phone): what the planner understood, then each step as it happens. The run carries on if
// the page is left; a message says when the trip is ready.
import { readJob, writeJob, getRun, dropRun, startRun, constraintText, TOOL_ICON } from '/js/planrun.js';
import { html, mount, $, fmtDate, toast } from '/js/ui.js';
import { icon } from '/js/icons.js';

const H = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
let detach = null;

export async function render(page, [id]) {
  detach?.(); detach = null;
  const job = readJob(id);
  if (!job) {
    mount(page, html`<div class="m-weave"><a class="m-icon-btn" href="#/" style="color:#fff" aria-label="Back">${icon('back')}</a><h1>This plan is no longer here</h1><p class="req">Planning pages last as long as the tab that started them.</p><a class="btn" href="#/" style="margin-top:18px">Plan a trip</a></div>`);
    return;
  }
  if (job.tripId) { location.replace(`#/trip/${job.tripId}`); return; }
  mount(page, html`<div class="m-weave">
    <a class="m-icon-btn" href="#/" data-back style="color:#fff;margin-left:-10px" aria-label="Back to Plan">${icon('back')}</a>
    <h1>${job.body?.research ? 'Researching and planning' : 'Planning your trip'}</h1>
    <p class="req">“${job.body?.text || ''}”</p>
    <div id="understood"></div>
    <ol class="steps" id="steps"><div class="thread" id="thread" style="height:0"></div></ol>
    <p class="leave" id="leave">You can leave this screen. The trip opens here when it is ready, or appears in Trips.</p>
  </div>`);

  let run = getRun(id);
  if (!run && job.started) {
    mount($('#steps', page), html`<li class="warn"><b>The page was reloaded before the plan was ready</b><span class="d">The trip may still appear in Trips in a minute. Or plan it again now.</span></li>`);
    $('#leave', page).innerHTML = String(html`<button class="btn wide" type="button" id="again">${icon('sparkle')}Plan it again</button><a class="btn ghost wide" href="#/trips" style="margin-top:10px">Trips</a>`);
    $('#again', page).addEventListener('click', () => { writeJob(id, { body: job.body }); render(page, [id]); });
    return;
  }
  if (!run) run = startRun(id, job);

  const steps = $('#steps', page);
  let last = null;
  const add = (cls, title, detail, tool) => {
    if (last) { last.classList.remove('active'); if (!last.classList.contains('warn')) last.classList.add('done'); }
    const li = document.createElement('li'); li.className = cls + (tool ? ' tool' : '');
    const b = document.createElement('b');
    if (tool) b.insertAdjacentHTML('beforeend', String(icon(TOOL_ICON[tool] || 'sparkle')));
    b.append(title); li.append(b);
    if (detail) { const d = document.createElement('span'); d.className = 'd'; d.textContent = detail; li.append(d); }
    steps.append(li); last = cls === 'warn' ? last : li;
    const th = $('#thread', page); if (th) th.style.height = `${Math.max(0, steps.scrollHeight - 30)}px`;
    if (li.getBoundingClientRect().bottom > window.innerHeight - 40) li.scrollIntoView({ block: 'end', behavior: 'smooth' });
  };
  const spec = s => mount($('#understood', page), html`<p class="label" style="margin-top:16px">Understood${s.parsedBy && s.parsedBy !== 'built-in' ? ` by ${s.parsedBy}` : ''}</p><div class="spec-grid">${[
    s.from ? html`<span class="pill">${icon(s.from.source === 'device' ? 'locate' : 'home')}From ${s.from.name}</span>` : '',
    ...s.destinations.map(n => html`<span class="pill info">${icon('pin')}${n}${s.reason === 'inferred' ? ' (suggested)' : ''}</span>`),
    html`<span class="pill">${icon('calendar')}${fmtDate(s.startDate)} to ${fmtDate(s.endDate)}</span>`,
    html`<span class="pill">${s.travelers} ${s.travelers === 1 ? 'traveller' : 'travellers'}</span>`,
    s.budget ? html`<span class="pill">Budget ${s.budget.amount.toLocaleString('en-US')} ${s.budget.currency}</span>` : '',
    s.prefs.wakeAfter ? html`<span class="pill">Wake after ${H(s.prefs.wakeAfter)}</span>` : (s.prefs.earliest ? html`<span class="pill">Nothing before ${H(s.prefs.earliest)}</span>` : ''),
    s.prefs.crowd === 'avoid' ? html`<span class="pill">Quiet places</span>` : '',
    ...s.activities.map(a => html`<span class="pill good">${a.label}${constraintText(a.constraints) ? `: ${constraintText(a.constraints)}` : ''}</span>`)
  ]}</div>${(s.notes || []).map(n => html`<p class="quiet small" style="margin-top:8px">${n}</p>`)}`);

  let leaving = false;
  const on = (type, d) => {
    if (leaving) return;
    if (type === 'step') add('active', d.label, d.detail, d.tool);
    else if (type === 'warn') add('warn', d.label, d.detail);
    else if (type === 'spec') spec(d);
    else if (type === 'result') { add('active', 'Done', 'Opening your trip'); setTimeout(() => { if (!leaving) location.replace(`#/trip/${d.tripId}`); }, 450); }
    else if (type === 'failed') {
      add('warn', 'Planning stopped', d.message); toast(d.message, 'bad');
      dropRun(id); writeJob(id, { body: job.body });
      $('#leave', page).innerHTML = String(html`<button class="btn wide" type="button" id="again">${icon('refresh')}Try again</button><a class="btn ghost wide" href="#/" style="margin-top:10px">Change the request</a>`);
      $('#again', page).addEventListener('click', () => render(page, [id]));
    }
  };
  for (const [t, d] of run.events) on(t, d);
  if (!run.result && !run.error) run.listeners.add(on);
  detach = () => { leaving = true; run.listeners.delete(on); };
  return () => { detach?.(); detach = null; };
}
