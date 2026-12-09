// Places to stay (phone): hotels or cabins near a place, live prices when there is a key, booking links.
import { api, cachedApi } from '/js/api.js';
import { html, mount, $, today, addDays, range, nok, fmtDate } from '/js/ui.js';
import { icon } from '/js/icons.js';
import { topBar, mapUrl, safeUrl } from '../kit.js';

export async function render(page, params, query) {
  const { destinations } = await cachedApi('/api/destinations');
  mount(page, html`${topBar({ title: 'Places to stay', back: '#/more' })}
    <section class="m-sec" style="margin-top:8px"><form class="m-card m-pad m-form" id="sf">
      <label class="field"><span>Where</span><select class="input" name="dest">${[...destinations].sort((a, b) => a.name.localeCompare(b.name)).map(d => html`<option value="${d.id}" ${d.id === (query.get('dest') || 'bergen') ? 'selected' : ''}>${d.name}</option>`)}</select></label>
      <div class="two"><label class="field"><span>Check in</span><input class="input" type="date" name="checkIn" value="${addDays(today(), 7)}" min="${today()}"></label><label class="field"><span>Nights</span><input class="input" type="number" inputmode="numeric" name="nights" value="2" min="1" max="21"></label></div>
      <div class="two"><label class="field"><span>Guests</span><input class="input" type="number" inputmode="numeric" name="adults" value="2" min="1" max="12"></label><label class="field"><span>Type</span><select class="input" name="type"><option value="hotel">Hotels</option><option value="cabin">Cabins</option></select></label></div>
      <label class="field"><span>Price level</span><select class="input" name="tier"><option value="budget">Budget</option><option value="comfort" selected>Comfort</option><option value="upscale">Upscale</option></select></label>
      <button class="btn wide" type="submit">${icon('bed')}Find places</button></form></section>
    <section class="m-sec" id="res"></section>`);
  const search = async () => {
    const f = new FormData($('#sf', page));
    mount($('#res', page), html`${[1, 2, 3, 4].map(() => html`<div class="skel" style="height:80px;margin-bottom:8px;border-radius:14px"></div>`)}`);
    try {
      const r = await api(`/api/hotels?dest=${f.get('dest')}&checkIn=${f.get('checkIn')}&nights=${f.get('nights')}&adults=${f.get('adults')}&type=${f.get('type')}&tier=${f.get('tier')}`);
      const list = r.places.slice(0, 30);
      mount($('#res', page), html`<div class="m-card m-pad"><b>${r.name}, ${fmtDate(r.checkIn)} to ${fmtDate(r.checkOut)}</b>
          <p class="small quiet" style="margin-top:4px">${r.estimate ? `Typical ${range(r.estimate.min, r.estimate.max)} per room and night at this level (estimate). ` : ''}${r.pricesNote || ''}</p>
          <div class="m-links">${r.links.map((l, i) => html`<a class="btn ${i ? 'quiet' : ''} ext" href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`)}</div></div>
        ${list.length ? html`<div class="m-list" style="margin-top:12px">${list.map(p => html`<div class="m-stay"><div class="row" style="justify-content:space-between;align-items:flex-start;flex-wrap:nowrap"><div><b>${p.name}</b><small>${[p.kind.replace(/_/g, ' '), p.stars ? `${p.stars} stars` : null, `${p.distanceKm} km from the centre`].filter(Boolean).join(', ')}</small></div>${p.live?.perNight ? html`<b class="num" style="white-space:nowrap">${nok(p.live.perNight)}</b>` : ''}</div>
          <div class="links">${safeUrl(p.website) ? html`<a class="btn small ghost ext" href="${safeUrl(p.website)}" target="_blank" rel="noopener">Website</a>` : ''}<a class="btn small quiet ext" href="https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${p.name}, ${r.name}`)}&checkin=${r.checkIn}&checkout=${r.checkOut}&group_adults=${r.adults}&no_rooms=${Math.ceil(r.adults / 2)}" target="_blank" rel="noopener">Booking.com</a><a class="btn small quiet" href="${mapUrl(p.name, p.lat, p.lon)}" target="_blank" rel="noopener">${icon('pin')}Map</a></div></div>`)}</div>`
          : html`<div class="m-empty"><h3>No places found</h3><p>Try cabins, or a larger town nearby.</p></div>`}
        <p class="source" style="margin-top:8px">${list[0]?.source || 'OpenStreetMap'}. Prices are estimates unless shown per night from Google Hotels.</p>`);
    } catch (e) { mount($('#res', page), html`<p class="quiet small">${e.message}</p>`); }
  };
  $('#sf', page).addEventListener('submit', e => { e.preventDefault(); search(); });
  search();
}
