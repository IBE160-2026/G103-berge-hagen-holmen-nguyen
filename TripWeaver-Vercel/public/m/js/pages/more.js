// More (phone): getting around (flights, journeys, places to stay), settings, the layout, and about.
import { html, mount, $ } from '/js/ui.js';
import { icon } from '/js/icons.js';
import { state } from '/js/state.js';
import { setLayout } from '/js/layout.js';
import { placeText, loadLocation } from '/js/location.js';
import { openSheet } from '../sheet.js';
import { openWhere } from '../where.js';
import { bigTitle } from '../kit.js';

const row = (href, ic, title, sub, attrs = '') => html`<a class="m-row" href="${href}" ${attrs}><span class="ic">${icon(ic)}</span><span><b>${title}</b>${sub ? html`<small>${sub}</small>` : ''}</span><span class="end">${icon('chevron')}</span></a>`;
const btnRow = (id, ic, title, sub) => html`<button type="button" class="m-row" id="${id}"><span class="ic">${icon(ic)}</span><span><b>${title}</b>${sub ? html`<small>${sub}</small>` : ''}</span><span class="end">${icon('chevron')}</span></button>`;

export async function render(page) {
  const ai = state.health?.ai;
  const loc = await loadLocation().then(r => r.location).catch(() => null);
  mount(page, html`${bigTitle('More')}
    <p class="m-group-label">Getting around</p>
    <div class="m-sec" style="margin-top:0"><div class="m-list">
      ${row('#/flights', 'plane', 'Flights', 'Live airport boards and domestic flights')}
      ${row('#/transport', 'train', 'Trains, buses and boats', 'Journeys from door to door')}
      ${row('#/stays', 'bed', 'Places to stay', 'Hotels and cabins with booking links')}
    </div></div>
    <p class="m-group-label">This app</p>
    <div class="m-sec" style="margin-top:0"><div class="m-list">
      ${btnRow('where', loc?.source === 'device' ? 'locate' : 'pin', 'Where trips start', loc ? placeText(loc) : 'Not set')}
      ${row('#/settings', 'sliders', 'Settings', ai?.enabled ? `AI: ${ai.label.replace(' · ', ', ')}` : 'AI model, maps, live prices')}
      ${btnRow('desk', 'monitor', 'Use the desktop layout', 'For tablets and large screens')}
      ${btnRow('about', 'info', 'About TripWeaver', `Version ${state.health?.version || ''}, data sources and privacy`)}
    </div></div>
    <p class="m-note" style="margin:18px var(--gut) 0">Weather from MET Norway, timetables from Entur, flights from Avinor, maps from OpenStreetMap. Times are Norwegian time.</p>`);
  $('#where', page).addEventListener('click', openWhere);
  $('#desk', page).addEventListener('click', () => setLayout('desktop'));
  $('#about', page).addEventListener('click', about);
}

function about() {
  const h = state.health || {};
  openSheet({
    title: 'About TripWeaver',
    body: html`<div class="m-about">
      <p><b style="color:var(--granite)">TripWeaver Norway ${h.version || ''}</b>. Describe a trip in your own words; it checks live weather, daylight, timetables and opening seasons, then builds the days and lines up the bookings.</p>
      <p>${h.mode === 'hosted' ? (h.storage === 'kv' ? 'Your trips and settings are kept in this browser. A copy of each trip is kept on the server so its link opens on your other devices.' : 'Your trips, settings and any keys you add are kept in this browser. The server keeps nothing.') : 'Your trips and settings are saved on this PC.'}</p>
      <p>TripWeaver does not book or pay for anything. Booking buttons open the provider’s own site with your search filled in.</p>
      <p>Data: MET Norway (weather, sunrise and warnings, CC BY 4.0), Entur (journeys), Avinor (flights), Norges Bank (exchange rates), NOAA (aurora), OpenStreetMap contributors (places and maps), Wikimedia Commons (photos).</p>
    </div>`
  });
}
