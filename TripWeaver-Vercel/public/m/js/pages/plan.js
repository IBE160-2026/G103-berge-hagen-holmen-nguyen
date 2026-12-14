// Plan (phone): describe the trip, check where it starts and today's light there, then plan.
import { api } from '/js/api.js';
import { html, raw, mount, $, $$, fmtDate, today, addDays, toast, range, photo, hhmm, dur, reducedMotion } from '/js/ui.js';
import { icon } from '/js/icons.js';
import { lightBand, daylightText } from '/js/lightband.js';
import { state } from '/js/state.js';
import { loadLocation, locationNow, onLocation } from '/js/location.js';
import { listTrips } from '/js/tripstore.js';
import { newPlan } from '/js/planrun.js';
import { openSheet } from '../sheet.js';
import { fromButton } from '../where.js';
import { osloMinutes, tripDates } from '../kit.js';

const IDEAS = [
  { label: 'Aurora week in Tromsø', text: 'Five days in Tromsø in December with my partner: northern lights, dog sledding, a whale safari and a floating sauna. Nothing before 9 am. Budget 35,000 NOK.' },
  { label: 'Bergen at Christmas', text: 'Four days in Bergen in mid-December with my partner: the Christmas market, Fløyen, a fjord trip and good seafood, plus one night in Voss for the gondola. Train, no car.' },
  { label: 'Weekend near home', text: 'A relaxed weekend within 3 hours of home: a short hike if it is dry, a sauna and a good dinner. Train, no car.' },
  { label: 'Fjords by train', text: 'Four days in Bergen and Flåm in June, by train from Oslo: the Flåm Railway, a fjord cruise on the Nærøyfjord, a short hike when it is dry and seafood dinners. We prefer quiet places.' },
  { label: 'Lofoten with friends', text: 'A week in Lofoten in August for 4 friends: mountain hikes when it is dry, kayaking, a beach day and fish restaurants. Rent a car, cabins please.' },
  { label: 'Oslo weekend', text: 'A weekend in Oslo: museums, a sauna on the fjord, the Opera House roof and good coffee. Relaxed pace.' }
];
const CUR = ['NOK', 'EUR', 'USD', 'GBP', 'SEK', 'DKK'];
// the trip details stay as set while the app is open
const form = { startDate: null, days: 4, travelers: 2, budget: null, currency: 'NOK' };
let draft = '';

export async function render(page) {
  const ai = state.health?.ai;
  form.startDate = form.startDate && form.startDate >= today() ? form.startDate : addDays(today(), 7);
  const research = (() => { try { return localStorage.getItem('tw-research') !== 'off'; } catch { return true; } })();
  mount(page, html`
    <header class="m-plan-head">
      <a class="brand" href="#/"><svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="rgba(255,255,255,.12)"/><path d="M7 27 L14 17 L19 23 L25 12 L33 27" fill="none" stroke="var(--sun)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/><path d="M7 31 H33" stroke="var(--blue-hour-2)" stroke-width="2.6" stroke-linecap="round"/></svg><b>TripWeaver</b> <span>Norway</span></a>
      <h1>Describe the trip you want</h1>
      <div id="from"></div>
      <div class="m-today" id="today" aria-live="polite"><div class="skel" style="height:16px;opacity:.18"></div><p>&nbsp;</p></div>
    </header>
    <form class="m-composer" id="composer" autocomplete="off">
      <label class="sr" for="req">Describe your trip</label>
      <textarea id="req" name="text" rows="4" required minlength="8" placeholder="${IDEAS[0].text}" enterkeyhint="enter"></textarea>
      <div class="m-details" id="details"></div>
      ${ai?.enabled ? html`<label class="m-research"><span><b>Research online first</b><small>${ai.webSearch ? 'Searches the web and checks events. 1 to 3 minutes.' : 'Checks forecasts, places and timetables first.'}</small></span><span class="m-switch"><input type="checkbox" id="research" ${research ? raw('checked') : ''}><i></i></span></label>` : ''}
      <button class="btn m-go" type="submit" id="go">${icon('sparkle')}Plan my trip</button>
      <p class="m-note" style="margin-top:8px;text-align:center">${ai?.enabled ? `Read by ${ai.label.replace(' · ', ', ')}` : 'Read by the built-in planner. Add an AI model in More, then Settings.'}</p>
    </form>
    <section class="m-sec"><h2>Ideas</h2><div class="m-scroll-x m-ideas" style="margin-top:10px">${IDEAS.map((x, i) => html`<button type="button" class="idea" data-idea="${i}"><b>${x.label}</b><span>${x.text}</span></button>`)}</div></section>
    <section class="m-sec" id="recentSec" hidden><div class="m-sec-head"><h2>Your trips</h2><a href="#/trips">All trips</a></div><div class="m-scroll-x" id="recent"></div></section>`);

  const ta = $('#req', page);
  ta.value = sessionStorage.getItem('prefill') || draft;
  sessionStorage.removeItem('prefill');
  const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight + 2, window.innerHeight * 0.4)}px`; };
  ta.addEventListener('input', () => { draft = ta.value; grow(); });
  grow();
  const offFrom = fromButton($('#from', page));

  const drawDetails = () => mount($('#details', page), html`
    <button type="button" class="chip" data-d>${icon('calendar')}${fmtDate(form.startDate)}</button>
    <button type="button" class="chip" data-d>${form.days} ${form.days === 1 ? 'day' : 'days'}</button>
    <button type="button" class="chip" data-d>${form.travelers} ${form.travelers === 1 ? 'traveller' : 'travellers'}</button>
    <button type="button" class="chip" data-d>${icon('wallet')}${form.budget ? `${form.budget.toLocaleString('en-US')} ${form.currency}` : 'Budget'}</button>`);
  drawDetails();
  $('#details', page).addEventListener('click', e => { if (e.target.closest('[data-d]')) openDetails(drawDetails); });
  $$('[data-idea]', page).forEach(b => b.addEventListener('click', () => { ta.value = draft = IDEAS[+b.dataset.idea].text; grow(); ta.focus(); window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); }));

  $('#composer', page).addEventListener('submit', e => {
    e.preventDefault();
    const text = ta.value.trim();
    if (text.length < 8) { toast('Describe the trip in a sentence or two.'); ta.focus(); return; }
    const r = !!$('#research', page)?.checked;
    try { if ($('#research', page)) localStorage.setItem('tw-research', r ? 'on' : 'off'); } catch {}
    $('#go', page).disabled = true;
    draft = '';
    const id = newPlan({ text, research: r, form: { startDate: form.startDate, days: form.days, travelers: form.travelers, budget: form.budget, currency: form.currency, from: locationNow() } });
    location.hash = `#/plan/${id}`;
  });

  // today's light where trips start: the app's signature, live
  const drawToday = async l => {
    const at = l || (await loadLocation().catch(() => null))?.location;
    if (!at) return;
    try {
      const { days } = await api(`/api/sun?lat=${at.lat.toFixed(3)}&lon=${at.lon.toFixed(3)}&date=${today()}&days=1`);
      const s = days[0]; const t = daylightText(s);
      mount($('#today', page), html`${lightBand(s, { height: 16, now: osloMinutes(), animate: true })}
        <p><span>Today in <b>${at.name}</b></span><span>${s.polar ? html`<b>${t.main}</b>, ${t.sub}` : html`<b>${t.main}</b> of daylight, ${t.sub}`}</span></p>`);
    } catch { mount($('#today', page), ''); }
  };
  drawToday();
  const offLoc = onLocation(drawToday);

  listTrips().then(trips => {
    if (!trips.length) return;
    $('#recentSec', page).hidden = false;
    mount($('#recent', page), html`${trips.slice(0, 6).map(t => html`<a class="m-mini-trip" href="#/trip/${t.id}"><div class="ph">${photo(t.cover, t.coverDest)}</div><div class="tx"><b>${t.title}</b><small>${tripDates(t.startDate, t.endDate)}${t.estimate ? `, ${range(Math.round(t.estimate.min / 1000) * 1000, Math.round(t.estimate.max / 1000) * 1000)}` : ''}</small></div></a>`)}`);
  }).catch(() => {});

  return () => { offFrom(); offLoc(); };
}

function openDetails(onDone) {
  const s = openSheet({
    title: 'Trip details',
    body: html`<div class="m-form">
      <p class="small quiet">Dates and numbers written in your request win over these.</p>
      <label class="field"><span>Start date</span><input class="input" type="date" name="startDate" value="${form.startDate}" min="${today()}"></label>
      <div class="two">
        <div class="field"><span>Days</span><div class="m-stepper" data-k="days" data-min="1" data-max="14"><button type="button" data-step="-1" aria-label="Fewer days">−</button><output>${form.days}</output><button type="button" data-step="1" aria-label="More days">+</button></div></div>
        <div class="field"><span>Travellers</span><div class="m-stepper" data-k="travelers" data-min="1" data-max="12"><button type="button" data-step="-1" aria-label="Fewer travellers">−</button><output>${form.travelers}</output><button type="button" data-step="1" aria-label="More travellers">+</button></div></div>
      </div>
      <div class="two">
        <label class="field"><span>Budget, total (optional)</span><input class="input" type="number" inputmode="numeric" name="budget" min="1" step="500" value="${form.budget || ''}" placeholder="No limit" aria-describedby="budErr"></label>
        <label class="field"><span>Currency</span><select class="input" name="currency">${CUR.map(c => html`<option ${c === form.currency ? 'selected' : ''}>${c}</option>`)}</select></label>
      </div>
      <p class="small" id="budErr" role="alert" hidden style="color:var(--rorbu);margin-top:-4px"></p>
    </div>`,
    foot: html`<button type="button" class="btn" data-ok>Done</button>`,
    onClose: () => save()
  });
  const el = s.el;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-step]');
    if (b) {
      const st = b.closest('.m-stepper'); const k = st.dataset.k;
      form[k] = Math.max(+st.dataset.min, Math.min(+st.dataset.max, form[k] + Number(b.dataset.step)));
      st.querySelector('output').textContent = form[k];
    }
    if (e.target.closest('[data-ok]') && check()) s.close();
  });
  // a budget of zero or less cannot be planned for: say so instead of quietly dropping it
  function check(focus = true) {
    const v = $('[name=budget]', el).value, err = $('#budErr', el);
    if (v !== '' && !(Number(v) > 0)) { err.textContent = 'Budget must be more than zero. Leave it empty for no limit.'; err.hidden = false; if (focus) $('[name=budget]', el).focus(); return false; }
    err.hidden = true; return true;
  }
  function save() {
    const d = $('[name=startDate]', el).value;
    if (d && d >= today()) form.startDate = d; else if (d) toast('That start date has passed, so the date was not changed.');
    const raw = $('[name=budget]', el).value, bud = Number(raw);
    check(false); // a budget of zero or less is shown as an error next to the field, and left out
    form.budget = bud > 0 ? bud : null;
    form.currency = $('[name=currency]', el).value;
    onDone();
  }
  el.addEventListener('change', save);
}
