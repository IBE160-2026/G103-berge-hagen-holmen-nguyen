// Flights (phone): the live board at the airport nearest to where trips start, and domestic flights.
import { api, cachedApi } from '/js/api.js';
import { html, mount, $, $$, isoToLocalHHMM, fmtDate, today, addDays, dur, nok } from '/js/ui.js';
import { icon } from '/js/icons.js';
import { loadLocation } from '/js/location.js';
import { topBar, secHead } from '../kit.js';

const MAIN = ['OSL', 'BGO', 'TRD', 'SVG', 'TOS', 'BOO', 'AES', 'KRS', 'EVE', 'LYR', 'ALF', 'LKN'];

export async function render(page, params, query) {
  const { airports } = await cachedApi('/api/flights/airports', 3600e3);
  const here = await loadLocation().then(r => r.location).catch(() => null);
  const near = here?.airports?.[0]?.iata || 'OSL';
  let ap = MAIN.includes(near) ? near : 'OSL', dir = 'D';
  const toPick = query.get('to') || (near === 'TOS' ? 'OSL' : 'TOS');
  const opt = sel => airports.map(a => html`<option value="${a.iata}" ${a.iata === sel ? 'selected' : ''}>${a.city} (${a.iata})</option>`);
  mount(page, html`${topBar({ title: 'Flights', back: '#/more' })}
    <section class="m-sec" style="margin-top:8px">${secHead('Find a flight')}
      <form class="m-card m-pad m-form" id="fs">
        <div class="two"><label class="field"><span>From</span><select class="input" name="from">${opt(near)}</select></label><label class="field"><span>To</span><select class="input" name="to">${opt(toPick)}</select></label></div>
        <div class="two"><label class="field"><span>Date</span><input class="input" type="date" name="date" value="${addDays(today(), 7)}" min="${today()}"></label><label class="field"><span>Travellers</span><input class="input" type="number" inputmode="numeric" name="adults" value="1" min="1" max="9"></label></div>
        <button class="btn wide" type="submit">${icon('plane')}Search flights</button>
      </form><div id="fres" style="margin-top:12px"></div></section>
    <section class="m-sec">${secHead('Airport board', html`<div class="seg" id="dir"><button type="button" data-d="D" aria-pressed="true">Departures</button><button type="button" data-d="A" aria-pressed="false">Arrivals</button></div>`)}
      <div class="m-ap" id="aps">${MAIN.map(i => html`<button type="button" data-ap="${i}" aria-pressed="${i === ap}">${i}<span>${airports.find(x => x.iata === i)?.city}</span></button>`)}</div>
      <p class="m-note" id="boardSub" style="margin-bottom:8px"></p><div class="m-list" id="board"></div>
      <p class="source" style="margin-top:8px">Avinor flight data. Local times. Check with your airline before you travel.</p></section>`);

  const board = async () => {
    mount($('#board', page), html`${[1, 2, 3, 4, 5].map(() => html`<div class="skel" style="height:56px;border-radius:0"></div>`)}`);
    try {
      const b = await api(`/api/flights/board?airport=${ap}&direction=${dir}&hours=8`);
      const rows = b.flights.filter(f => Date.parse(f.scheduled) > Date.now() - 30 * 60e3).slice(0, 25);
      $('#boardSub', page).textContent = `${b.airportName}, next 8 hours. Updated ${b.lastUpdate ? isoToLocalHHMM(b.lastUpdate) : 'just now'}.`;
      mount($('#board', page), rows.length ? html`${rows.map(f => {
        const st = f.status; const newT = st?.time && st.code !== 'C' ? isoToLocalHHMM(st.time) : null;
        const changed = st?.code === 'E' && newT && newT !== isoToLocalHHMM(f.scheduled);
        const cls = st?.code === 'C' ? 'bad' : changed || f.delayed ? 'warn' : st?.code === 'D' || st?.code === 'A' ? 'good' : 'info';
        const label = st ? (st.code === 'E' && !changed ? 'On time' : `${st.text}${newT && st.code !== 'N' ? ` ${newT}` : ''}`) : f.delayed ? 'Delayed' : '';
        return html`<div class="m-board-row"><div class="t">${changed ? html`<s>${isoToLocalHHMM(f.scheduled)}</s>${newT}` : isoToLocalHHMM(f.scheduled)}</div><div><b>${f.otherName}</b><small>${f.flight}, ${f.airline}${(dir === 'D' ? f.gate : f.belt) ? `, ${dir === 'D' ? 'gate' : 'belt'} ${dir === 'D' ? f.gate : f.belt}` : ''}</small></div>${label ? html`<span class="pill ${cls}">${label}</span>` : html`<span></span>`}</div>`;
      })}` : html`<p class="quiet small" style="padding:14px">No flights in this window.</p>`);
    } catch (e) { mount($('#board', page), html`<p class="quiet small" style="padding:14px">${e.message}</p>`); }
  };
  $('#aps', page).addEventListener('click', e => { const b = e.target.closest('[data-ap]'); if (!b) return; ap = b.dataset.ap; $$('#aps button', page).forEach(x => x.setAttribute('aria-pressed', x === b)); board(); });
  $('#dir', page).addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; dir = b.dataset.d; $$('#dir button', page).forEach(x => x.setAttribute('aria-pressed', x === b)); board(); });
  board();
  const timer = setInterval(board, 3 * 60e3);
  requestAnimationFrame(() => $('#aps [aria-pressed="true"]', page)?.scrollIntoView({ inline: 'center', block: 'nearest' }));

  const search = async () => {
    const f = new FormData($('#fs', page));
    if (f.get('from') === f.get('to')) { mount($('#fres', page), html`<p class="quiet small">Pick two different airports.</p>`); return; }
    mount($('#fres', page), html`${[1, 2, 3].map(() => html`<div class="skel" style="height:70px;margin-bottom:8px;border-radius:14px"></div>`)}`);
    try {
      const r = await api(`/api/flights/search?from=${f.get('from')}&to=${f.get('to')}&date=${f.get('date')}&adults=${f.get('adults')}`);
      mount($('#fres', page), html`<p class="small" style="margin-bottom:8px"><b>${r.flights.length} ${r.flights.length === 1 ? 'flight' : 'flights'}, ${r.from.city} to ${r.to.city}, ${fmtDate(r.date)}</b>${r.pricesNote ? html`<span class="quiet" style="display:block">${r.pricesNote}</span>` : ''}</p>
        ${r.flights.length ? html`<div class="m-list">${r.flights.map(x => html`<div class="m-journey"><div class="top"><b>${isoToLocalHHMM(x.dep)} – ${isoToLocalHHMM(x.arr)}</b>${x.price ? html`<b>${nok(x.price.amount)}</b>` : html`<span>${dur(x.minutes)}</span>`}</div>
          <p class="small quiet" style="margin-top:2px">${x.price ? `${dur(x.minutes)}, ` : ''}${x.stops ? `${x.stops} ${x.stops > 1 ? 'stops' : 'stop'} (${x.via.join(', ')})` : 'direct'}, ${x.legs.map(l => l.flight).join(' + ')}, ${x.operators.join(', ')}</p></div>`)}</div>`
          : html`<div class="m-empty"><h3>No scheduled flights</h3><p>Try another date, or trains and buses.</p></div>`}
        <div class="m-links">${r.links.map((l, i) => html`<a class="btn ${i ? 'quiet' : 'ghost'} ext" href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`)}</div>`);
    } catch (e) { mount($('#fres', page), html`<p class="quiet small">${e.message}</p>`); }
  };
  $('#fs', page).addEventListener('submit', e => { e.preventDefault(); search(); });
  if (query.get('to')) search();
  return () => clearInterval(timer);
}
