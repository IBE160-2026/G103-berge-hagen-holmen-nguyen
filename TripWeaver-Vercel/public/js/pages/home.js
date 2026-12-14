// Plan page: the trip request composer first (with where the trip starts), then daylight across Norway today.
import { api } from '../api.js';
import { html, raw, mount, $, $$, hhmm, fmtDate, today, addDays, toast, reducedMotion, range, photo } from '../ui.js';
import { icon } from '../icons.js';
import { lightBand, daylightText, legend } from '../lightband.js';
import { state } from '../state.js';
import { locationButton, locationNow } from '../location.js';
import { listTrips, hosted } from '../tripstore.js';
import { newPlan } from '../planrun.js';

const researchPref = () => { try { return localStorage.getItem('tw-research') !== 'off'; } catch { return true; } };
const EXAMPLES = [
  { label: 'Bergen at Christmas', text: 'Four days in Bergen in mid-December with my partner: the Christmas market, Fløyen, a fjord trip and good seafood, plus one night in Voss for the gondola. We like small museums. Train, no car.' },
  { label: 'Aurora week in Tromsø', text: 'Five days in Tromsø in December with my partner: northern lights, dog sledding, a whale safari and a floating sauna. Nothing before 9 am. Budget 35,000 NOK.' },
  { label: 'Fjords by train', text: 'Four days in Bergen and Flåm in June, by train from Oslo: the Flåm Railway, a fjord cruise on the Nærøyfjord, a short hike when it is dry and seafood dinners. We prefer quiet places.' },
  { label: 'Lofoten with friends', text: 'A week in Lofoten in August for 4 friends: mountain hikes when it is dry, kayaking, a beach day and fish restaurants. Rent a car, cabins please.' },
  { label: 'Oslo weekend', text: 'A weekend in Oslo: museums, a sauna on the fjord, the Opera House roof and good coffee. Relaxed pace.' },
  { label: 'Weekend near home', text: 'A relaxed weekend within 3 hours of home: a short hike if it is dry, a sauna and a good dinner. Train, no car.' },
  { label: 'The brief’s example', text: 'Five days in Norway. On Wednesday I want to eat bruschetta and drink wine at a nice restaurant, go bowling, scuba dive and finish the day with a mountain hike. I want the diving to happen when it’s sunny. Find a comfortable hotel near most activities and keep the total below €2,000. I prefer less crowded places and restaurants with outdoor seating.' }
];

export async function render(main) {
  const ai = state.health?.ai;
  const start = addDays(today(), 7);
  mount(main, html`<div class="page">
    <section class="hero plan-hero" aria-labelledby="hero-title">
      <h1 id="hero-title">Plan a Norway trip by describing it</h1>
      <p class="lede">Write what you want to do. TripWeaver checks live weather, daylight, timetables and opening hours, then builds the days from where you start and lines up the bookings.</p>
    </section>

    <form class="composer" id="composer" autocomplete="off">
      <div class="composer-head">
        <div id="locBtn"></div>
        <div class="ai-line">${icon('sparkle')}<span>${ai?.enabled ? `Your request is read by ${ai.label.replace(' · ', ', ')}.` : 'Your request is read by the built-in planner. Add an AI model in Settings for research, any place in Norway and events.'}</span></div>
      </div>
      <label class="sr" for="req">Describe your trip</label>
      <textarea id="req" name="text" rows="3" required minlength="8" placeholder="${EXAMPLES[0].text}"></textarea>
      <div class="controls">
        <label class="field"><span>Start date</span><input class="input" type="date" name="startDate" value="${start}" min="${today()}"></label>
        <label class="field"><span>Days</span><input class="input" type="number" name="days" value="4" min="1" max="14"></label>
        <label class="field"><span>Travellers</span><input class="input" type="number" name="travelers" value="2" min="1" max="12"></label>
        <label class="field"><span>Budget (optional)</span><span class="row" style="gap:6px;flex-wrap:nowrap"><input class="input" type="number" name="budget" min="1" step="500" placeholder="Total" style="width:100%"><select class="input" name="currency" style="width:96px;padding:0 8px"><option>NOK</option><option>EUR</option><option>USD</option><option>GBP</option><option>SEK</option><option>DKK</option></select></span></label>
        <button class="btn big" type="submit" id="go">${icon('sparkle')}Plan my trip</button>
      </div>
      ${ai?.enabled ? html`<div class="ai-mode"><label class="switch"><input type="checkbox" id="research" ${researchPref() ? raw('checked') : ''}><span class="track"></span>Research online first</label><span>${ai.webSearch ? 'The AI searches the web, reads operators’ pages and checks forecasts, timetables and events, then plans. It can add any place in Norway. Takes 1–3 minutes.' : 'The AI checks forecasts, places and timetables with the app’s data tools before planning (web search is off in Settings).'}</span></div>` : ''}
      <div class="examples"><span class="label">Try</span>${EXAMPLES.map((e, i) => html`<button type="button" class="chip" data-ex="${i}">${e.label}</button>`)}</div>
    </form>

    <section class="hero daylight" aria-labelledby="day-title">
      <div class="hero-top">
        <div><h2 id="day-title">Daylight across Norway today</h2><p class="lede">From the south coast to Svalbard, with the time now marked. It shapes what fits in a day.</p></div>
        <div class="hero-meta" id="heroMeta">Daylight today<b>${fmtDate(today())}</b><span>&nbsp;</span></div>
      </div>
      <div class="band-rows" id="bands">${Array.from({ length: 8 }, () => html`<div class="band-row"><span class="skel" style="height:14px;opacity:.15"></span><span class="skel" style="height:18px;opacity:.15"></span><span></span></div>`)}</div>
      <div class="band-axis" aria-hidden="true"><span></span><div style="position:relative;height:14px">${[0, 6, 12, 18, 24].map(h => html`<span style="position:absolute;left:${h / 24 * 100}%;transform:translateX(${h === 0 ? '0' : h === 24 ? '-100%' : '-50%'})">${String(h).padStart(2, '0')}</span>`)}</div><span></span></div>
      ${legend()}
    </section>

    <div class="home-cols">
      <section class="panel">
        <h3>How a plan is made</h3>
        <p class="sub">Dates and a starting place in the text win over the form. Anything the plan cannot do is flagged with the smallest change that fixes it.</p>
        <div class="how">
          <div>${icon('plan')}<b>You describe it</b><p>Places, activities, fixed days, weather wishes, budget and pace, in your own words. “Near home” or “within 3 hours” works too.</p></div>
          <div>${icon('cloudsun')}<b>It checks reality</b><p>MET Norway forecasts, daylight, Entur timetables, flights, opening seasons and travel times.</p></div>
          <div>${icon('ticket')}<b>You book</b><p>Each booking opens the provider’s own site, prefilled. You mark it booked and keep the reference.</p></div>
        </div>
      </section>
      <section class="panel"><h3>Recent trips</h3><p class="sub">${hosted() ? 'Saved in this browser.' : 'Saved on this PC.'}</p><div class="recent" id="recent">${[1, 2].map(() => html`<div class="skel" style="height:54px"></div>`)}</div></section>
    </div>
  </div>`);

  const form = $('#composer');
  const ta = $('#req');
  const offLoc = locationButton($('#locBtn'));
  const pre = sessionStorage.getItem('prefill');
  if (pre) { ta.value = pre; sessionStorage.removeItem('prefill'); setTimeout(() => ta.focus(), 50); }
  $$('[data-ex]', form).forEach(b => b.addEventListener('click', () => { ta.value = EXAMPLES[+b.dataset.ex].text; ta.focus(); }));
  let phIdx = 0;
  const ph = reducedMotion() ? null : setInterval(() => { phIdx = (phIdx + 1) % EXAMPLES.length; if (!ta.value) ta.placeholder = EXAMPLES[phIdx].text; }, 5000);
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) form.requestSubmit(); });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(form);
    const text = (fd.get('text') || '').toString().trim();
    if (text.length < 8) { toast('Describe the trip in a sentence or two.'); ta.focus(); return; }
    const budget = fd.get('budget');
    if (budget !== '' && budget != null && !(Number(budget) > 0)) { toast('Budget must be more than zero. Leave it empty for no limit.', 'bad'); form.elements.budget.focus(); return; }
    // say what is wrong instead of quietly changing it
    const days = Number(fd.get('days')), travelers = Number(fd.get('travelers')), startDate = String(fd.get('startDate') || '');
    if (!Number.isInteger(days) || days < 1 || days > 14) { toast(`Trip length must be from 1 to 14 days${fd.get('days') ? `; you entered ${fd.get('days')}` : ''}.`, 'bad'); form.elements.days.focus(); return; }
    if (!Number.isInteger(travelers) || travelers < 1 || travelers > 12) { toast(`Travellers must be from 1 to 12${fd.get('travelers') ? `; you entered ${fd.get('travelers')}` : ''}.`, 'bad'); form.elements.travelers.focus(); return; }
    if (startDate && startDate < today()) { toast('The start date has already passed. Pick today or a later date.', 'bad'); form.elements.startDate.focus(); return; }
    $('#go').disabled = true;
    const research = !!$('#research')?.checked;
    try { if ($('#research')) localStorage.setItem('tw-research', research ? 'on' : 'off'); } catch {}
    const id = newPlan({ text, research, form: { startDate: fd.get('startDate'), days: +fd.get('days'), travelers: +fd.get('travelers'), budget: fd.get('budget') ? +fd.get('budget') : null, currency: fd.get('currency'), from: locationNow() } });
    location.hash = `#/plan/${id}`;
  });

  // daylight bands for today, south to north
  api('/api/daylight').then(d => {
    mount($('#heroMeta'), html`Daylight today<b>${fmtDate(d.date)}</b><span>${hhmm(d.now)} in Norway</span>`);
    mount($('#bands'), html`${d.rows.map((r, i) => {
      const t = daylightText(r);
      return html`<div class="band-row"><div class="place">${r.name}<small>${r.lat.toFixed(1)}° N</small></div>${lightBand(r, { height: 18, now: d.now, animate: true, index: i })}<div class="len">${t.main}<small>${t.sub}</small></div></div>`;
    })}`);
  }).catch(() => mount($('#bands'), html`<p style="color:#b9c6d8">Daylight data is not available right now.</p>`));

  listTrips().then(trips => {
    mount($('#recent'), trips.length ? html`${trips.slice(0, 3).map(t => html`<a href="#/trip/${t.id}">${photo(t.cover, t.coverDest)}<div><b>${t.title}</b><div class="quiet small">${fmtDate(t.startDate, { weekday: false })} to ${fmtDate(t.endDate, { weekday: false })}, ${t.destinations.join(', ')}</div></div><span class="quiet small">${t.estimate ? range(Math.round(t.estimate.min / 1000) * 1000, Math.round(t.estimate.max / 1000) * 1000) : ''}</span></a>`)}`
      : html`<p class="quiet">No trips yet. Describe one above, or start from an example.</p>`);
  }).catch(() => mount($('#recent'), html`<p class="quiet">Could not load saved trips.</p>`));

  return () => { if (ph) clearInterval(ph); offLoc(); };
}
