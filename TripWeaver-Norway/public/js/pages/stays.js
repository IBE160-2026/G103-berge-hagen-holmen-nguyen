// Stays: places to sleep near a destination (OpenStreetMap), live prices with SerpApi, booking links.
import { api, cachedApi } from '../api.js';
import { html, mount, $, $$, today, addDays, range, nok, errorBox, fmtDate } from '../ui.js';
import { icon } from '../icons.js';
import { createMap } from '../map.js';

let map;
export async function render(main, params, query) {
  const { destinations } = await cachedApi('/api/destinations');
  mount(main, html`<div class="page">
    <div class="page-head"><div><h1 style="font-size:40px">Places to stay</h1><h2 class="sr">Search and results</h2><p>Hotels, guest houses and cabins from OpenStreetMap, sorted by distance from the centre. Each booking site opens with your dates filled in.</p></div></div>
    <form class="panel od" id="sform" style="grid-template-columns:1.3fr 170px 100px 110px 150px 150px auto;margin-bottom:20px">
      <label class="field"><span>Where</span><select class="input" name="dest">${destinations.map(d => html`<option value="${d.id}" ${d.id === (query.get('dest') || 'bergen') ? 'selected' : ''}>${d.name}</option>`)}</select></label>
      <label class="field"><span>Check in</span><input class="input" type="date" name="checkIn" value="${addDays(today(), 7)}" min="${today()}"></label>
      <label class="field"><span>Nights</span><input class="input" type="number" name="nights" value="2" min="1" max="21"></label>
      <label class="field"><span>Guests</span><input class="input" type="number" name="adults" value="2" min="1" max="12"></label>
      <label class="field"><span>Type</span><select class="input" name="type"><option value="hotel">Hotels</option><option value="cabin">Cabins and huts</option></select></label>
      <label class="field"><span>Price level</span><select class="input" name="tier"><option value="budget">Budget</option><option value="comfort" selected>Comfort</option><option value="upscale">Upscale</option></select></label>
      <button class="btn" type="submit">${icon('bed')}Search</button>
    </form>
    <div class="explore-grid"><div id="res"></div><aside class="sticky"><div class="map tall" id="sMap"></div></aside></div>
  </div>`);
  map = await createMap($('#sMap'), { lat: 61, lon: 9, zoom: 5 });
  const search = async () => {
    const f = new FormData($('#sform'));
    mount($('#res'), html`${[1, 2, 3, 4].map(() => html`<div class="skel" style="height:96px;margin-bottom:12px"></div>`)}`);
    try {
      const r = await api(`/api/hotels?dest=${f.get('dest')}&checkIn=${f.get('checkIn')}&nights=${f.get('nights')}&adults=${f.get('adults')}&type=${f.get('type')}&tier=${f.get('tier')}`);
      const list = r.places.slice(0, 40);
      mount($('#res'), html`
        <section class="panel" style="margin-bottom:16px"><div class="row" style="justify-content:space-between"><div><b>${r.name}, ${fmtDate(r.checkIn)} to ${fmtDate(r.checkOut)}</b><p class="small quiet">${r.estimate ? `Typical ${range(r.estimate.min, r.estimate.max)} per room and night at this level (estimate).` : ''} ${r.pricesNote || ''}</p></div></div>
          <div class="links">${r.links.map((l, i) => html`<a class="btn small ${i ? 'quiet' : ''} ext" href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`)}</div></section>
        ${list.length ? list.map((p, i) => html`<div class="stay-card" data-i="${i}">
          <div><h3>${i + 1}. ${p.name}</h3><p class="small quiet">${[p.kind.replace(/_/g, ' '), p.stars ? `${p.stars} stars` : null, `${p.distanceKm} km from the centre`].filter(Boolean).join(', ')}</p>
            ${p.address ? html`<p class="small">${p.address}</p>` : ''}
            <div class="links">${p.website ? html`<a class="small ext" href="${p.website}" target="_blank" rel="noopener">Website</a>` : ''}${p.phone ? html`<span class="small quiet">${p.phone}</span>` : ''}
              <a class="small ext" href="https://www.booking.com/searchresults.html?ss=${encodeURIComponent(p.name + ', ' + r.name)}&checkin=${r.checkIn}&checkout=${r.checkOut}&group_adults=${r.adults}&no_rooms=${Math.ceil(r.adults / 2)}" target="_blank" rel="noopener">Booking.com</a>
              <a class="small ext" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name + ' ' + p.lat + ',' + p.lon)}" target="_blank" rel="noopener">Google Maps</a></div></div>
          <div style="text-align:right">${p.live?.perNight ? html`<b style="font-size:18px">${nok(p.live.perNight)}</b><div class="quiet small">per night, Google Hotels</div>` : ''}</div>
        </div>`) : html`<div class="empty"><h3>No places found</h3><p>Try cabins, or a larger town nearby.</p></div>`}
        ${r.liveOnly?.length ? html`<h3 style="margin:18px 0 10px">More with live prices</h3>${r.liveOnly.map(x => html`<div class="stay-card"><div><h3>${x.name}</h3><p class="small quiet">${x.stars ? `${x.stars} stars, ` : ''}${x.rating ? `rated ${x.rating}` : ''}</p>${x.link ? html`<a class="small ext" href="${x.link}" target="_blank" rel="noopener">Hotel site</a>` : ''}</div><div style="text-align:right"><b>${nok(x.perNight)}</b><div class="quiet small">per night</div></div></div>`)}` : ''}
        <p class="source">Places: ${list[0]?.source || 'OpenStreetMap'}. Prices and availability are confirmed only on the booking site.</p>`);
      map.clear();
      map.marker({ id: 'c', lat: r.center.lat, lon: r.center.lon, kind: 'dest', title: r.name });
      list.forEach((p, i) => map.marker({ id: p.id, lat: p.lat, lon: p.lon, kind: 'hotel', label: i + 1, title: p.name, popup: `<b>${p.name.replace(/</g, '&lt;')}</b><br>${p.distanceKm} km from the centre` }));
      map.fit(list.slice(0, 20).map(p => [p.lat, p.lon]).concat([[r.center.lat, r.center.lon]]), 30, 15);
      $$('.stay-card[data-i]').forEach(c => c.addEventListener('mouseenter', () => { const p = list[+c.dataset.i]; map.flyTo(p.lat, p.lon, 15); }));
    } catch (e) { mount($('#res'), errorBox(e.message)); }
  };
  $('#sform').addEventListener('submit', e => { e.preventDefault(); search(); });
  search();
  return () => { map?.destroy(); map = null; };
}
