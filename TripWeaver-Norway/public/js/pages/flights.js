// Flights: live Avinor departure/arrival boards and domestic flight search (Entur timetables).
import { api, cachedApi } from '../api.js';
import { html, mount, $, $$, isoToLocalHHMM, fmtDate, today, addDays, dur, nok, errorBox } from '../ui.js';
import { icon } from '../icons.js';
import { loadLocation } from '../location.js';

const MAIN = ['OSL', 'BGO', 'TRD', 'SVG', 'TOS', 'BOO', 'AES', 'KRS', 'EVE', 'LYR', 'ALF', 'LKN'];
let timer;

export async function render(main, params, query) {
  const { airports } = await cachedApi('/api/flights/airports', 3600e3);
  // start from the airport nearest to where trips start
  const here = await loadLocation().then(r => r.location).catch(() => null);
  const near = here?.airports?.[0]?.iata || 'OSL';
  let ap = query.get('board') || (MAIN.includes(near) ? near : 'OSL'), dir = 'D';
  const opt = sel => airports.map(a => html`<option value="${a.iata}" ${a.iata === sel ? 'selected' : ''}>${a.city} (${a.iata})</option>`);
  mount(main, html`<div class="page">
    <div class="page-head"><div><h1 style="font-size:40px">Flights in Norway</h1><h2 class="sr">Boards and connections</h2><p>Live departure and arrival boards from Avinor, which runs Norway’s state airports, and domestic connections from the national timetable.</p></div></div>
    <section class="panel" style="margin-bottom:20px">
      <h3>Find a flight</h3><p class="sub">Scheduled domestic flights, including connections. Prices open on the airline or comparison site.</p>
      <form id="fsearch" class="od" style="grid-template-columns:1fr 1fr 170px 120px auto">
        <label class="field"><span>From</span><select class="input" name="from">${opt(query.get('from') || near)}</select></label>
        <label class="field"><span>To</span><select class="input" name="to">${opt(query.get('to') || (near === 'TOS' ? 'OSL' : 'TOS'))}</select></label>
        <label class="field"><span>Date</span><input class="input" type="date" name="date" value="${query.get('date') || addDays(today(), 7)}" min="${today()}"></label>
        <label class="field"><span>Travellers</span><input class="input" type="number" name="adults" value="1" min="1" max="9"></label>
        <button class="btn" type="submit">${icon('plane')}Search</button>
      </form>
      <div id="fres" style="margin-top:16px"></div>
    </section>
    <section class="panel">
      <div class="row" style="justify-content:space-between;margin-bottom:14px"><div><h3>Airport board</h3><p class="sub" style="margin:0" id="boardSub">Updated every 3 minutes</p></div>
        <div class="seg" id="dir"><button type="button" data-d="D" aria-pressed="true">Departures</button><button type="button" data-d="A" aria-pressed="false">Arrivals</button></div></div>
      <div class="ap-pills" id="aps">${MAIN.map(i => { const a = airports.find(x => x.iata === i); return html`<button type="button" data-ap="${i}" aria-pressed="${i === ap}">${i}<span>${a?.city}</span></button>`; })}</div>
      <div id="board" style="margin-top:16px;overflow-x:auto"></div>
      <p class="source" style="margin-top:10px">Source: Avinor flight data. Times are local. Check with your airline before you travel.</p>
    </section>
  </div>`);

  const loadBoard = async () => {
    mount($('#board'), html`${[1, 2, 3, 4, 5, 6].map(() => html`<div class="skel" style="height:34px;margin:8px 0"></div>`)}`);
    try {
      const b = await api(`/api/flights/board?airport=${ap}&direction=${dir}&hours=10`);
      const now = Date.now();
      const rows = b.flights.filter(f => Date.parse(f.scheduled) > now - 40 * 60e3).slice(0, 30);
      mount($('#boardSub'), html`${b.airportName}, ${dir === 'D' ? 'departures' : 'arrivals'} for the next 10 hours. Updated ${b.lastUpdate ? isoToLocalHHMM(b.lastUpdate) : 'just now'}.`);
      mount($('#board'), rows.length ? html`<table class="board"><thead><tr><th>Time</th><th>Flight</th><th>${dir === 'D' ? 'To' : 'From'}</th><th>Airline</th><th>${dir === 'D' ? 'Gate' : 'Belt'}</th><th>Status</th></tr></thead><tbody>${rows.map((f, i) => {
        const st = f.status;
        const newT = st?.time && st.code !== 'C' ? isoToLocalHHMM(st.time) : null;
        const changed = st?.code === 'E' && newT && newT !== isoToLocalHHMM(f.scheduled);
        const cls = st?.code === 'C' ? 'bad' : changed || f.delayed ? 'warn' : st?.code === 'D' || st?.code === 'A' ? 'good' : 'info';
        if (st?.code === 'E' && !changed) st.text = 'On time';
        return html`<tr style="animation-delay:${Math.min(i, 20) * 18}ms"><td class="t">${newT && newT !== isoToLocalHHMM(f.scheduled) && st.code === 'E' ? html`<span class="new">${isoToLocalHHMM(f.scheduled)}</span>${newT}` : isoToLocalHHMM(f.scheduled)}</td><td class="fl">${f.flight}</td><td>${f.otherName}${f.via.length ? html` <span class="quiet small">via ${f.via.join(', ')}</span>` : ''}</td><td class="quiet">${f.airline}</td><td class="num">${(dir === 'D' ? f.gate : f.belt) || ''}</td><td class="st">${st ? html`<span class="pill ${cls}">${st.text}${newT && st.code !== 'E' && st.code !== 'N' ? ` ${newT}` : ''}</span>` : f.delayed ? html`<span class="pill warn">Delayed</span>` : ''}</td></tr>`;
      })}</tbody></table>` : html`<p class="quiet">No flights in this window.</p>`);
    } catch (e) { mount($('#board'), errorBox(e.message)); }
  };
  $('#aps').addEventListener('click', e => { const b = e.target.closest('[data-ap]'); if (!b) return; ap = b.dataset.ap; $$('#aps button').forEach(x => x.setAttribute('aria-pressed', x === b)); loadBoard(); });
  $('#dir').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; dir = b.dataset.d; $$('#dir button').forEach(x => x.setAttribute('aria-pressed', x === b)); loadBoard(); });
  loadBoard();
  timer = setInterval(loadBoard, 3 * 60e3);

  const search = async () => {
    const f = new FormData($('#fsearch'));
    if (f.get('from') === f.get('to')) { mount($('#fres'), html`<p class="quiet">Pick two different airports.</p>`); return; }
    mount($('#fres'), html`${[1, 2, 3].map(() => html`<div class="skel" style="height:70px;margin:10px 0"></div>`)}`);
    try {
      const r = await api(`/api/flights/search?from=${f.get('from')}&to=${f.get('to')}&date=${f.get('date')}&adults=${f.get('adults')}`);
      mount($('#fres'), html`
        <div class="row" style="justify-content:space-between;margin-bottom:10px"><b>${r.flights.length} flight${r.flights.length === 1 ? '' : 's'} from ${r.from.city} to ${r.to.city}, ${fmtDate(r.date)}</b>
          <div class="row" style="gap:6px">${r.links.map((l, i) => html`<a class="btn small ${i ? 'quiet' : 'ghost'} ext" href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`)}</div></div>
        ${r.pricesNote ? html`<p class="quiet small" style="margin-bottom:10px">${r.pricesNote}</p>` : ''}
        <div class="flight-res">${r.flights.length ? r.flights.map(x => html`<div class="flight">
          <div><div class="tt">${isoToLocalHHMM(x.dep)}</div><div class="quiet small">${r.from.iata}</div></div>
          <div><div class="quiet small" style="text-align:center">${dur(x.minutes)}${x.stops ? `, ${x.stops} stop${x.stops > 1 ? 's' : ''} (${x.via.join(', ')})` : ', direct'}</div><div class="line"></div><div class="small" style="text-align:center">${x.legs.map(l => l.flight).join(' + ')} <span class="quiet">${x.operators.join(', ')}</span></div></div>
          <div style="text-align:right"><div class="tt">${isoToLocalHHMM(x.arr)}</div><div class="quiet small">${r.to.iata}</div></div>
          <div style="text-align:right">${x.price ? html`<b>${nok(x.price.amount)}</b><div class="quiet small">Google Flights</div>` : html`<span class="quiet small">Price on booking</span>`}</div>
        </div>`) : html`<div class="empty"><h3>No scheduled flights found</h3><p>Try another date, or the Transport page for trains and buses.</p></div>`}</div>
        <p class="source" style="margin-top:10px">Timetable: Entur national journey planner (Avinor data).</p>`);
    } catch (e) { mount($('#fres'), errorBox(e.message)); }
  };
  $('#fsearch').addEventListener('submit', e => { e.preventDefault(); search(); });
  if (query.get('to')) search();
  return () => clearInterval(timer);
}
