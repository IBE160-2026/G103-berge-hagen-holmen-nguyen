// Trips (phone): saved plans, the one happening now first, with booking progress.
import { html, mount, $, $$, toast, photo, range, plural, today } from '/js/ui.js';
import { icon } from '/js/icons.js';
import { listTrips, deleteTrip, importTrip, exportTrip, loadTrip, hosted, serverCopies } from '/js/tripstore.js';
import { chooser } from '../sheet.js';
import { bigTitle, liveTrip, tripDates, skelRows } from '../kit.js';

export async function render(page) {
  const where = !hosted() ? 'Saved on this PC.' : serverCopies() ? 'Saved in this browser, with a copy on the server for your other devices.' : 'Saved in this browser.';
  mount(page, html`${bigTitle('Trips', where, hosted() ? html`<label class="m-icon-btn" for="imp" aria-label="Import a trip" style="background:var(--paper);border:1px solid var(--frost)">${icon('upload')}</label><input type="file" id="imp" accept=".json,application/json" hidden>` : '', 'Saved trips')}
    <div class="m-sec" id="list" style="margin-top:12px">${skelRows(3, 112)}</div>`);
  const draw = async () => {
    let trips = [];
    try { trips = await listTrips(); } catch (e) { mount($('#list', page), html`<div class="m-empty"><h3>Could not load your trips</h3><p>${e.message}</p></div>`); return; }
    const d = today();
    const live = trips.filter(liveTrip), next = trips.filter(t => t.startDate > d).sort((a, b) => a.startDate.localeCompare(b.startDate)), past = trips.filter(t => t.endDate < d);
    const card = t => {
      const b = t.bookings; const tot = Math.max(1, b.total);
      return html`<div class="m-trip-row ${liveTrip(t) ? 'live' : ''}"><a href="#/trip/${t.id}">
        <div class="ph">${photo(t.cover, t.coverDest)}</div>
        <div class="tx">${liveTrip(t) ? html`<span class="m-live">Happening now</span>` : ''}<h3>${t.title}</h3>
          <small>${tripDates(t.startDate, t.endDate)}, ${plural(t.travelers, 'traveller')}</small>
          <small>${b.total ? `${b.booked} of ${b.total} booked` : 'Nothing to book'}${t.estimate ? `, ${range(Math.round(t.estimate.min / 1000) * 1000, Math.round(t.estimate.max / 1000) * 1000)}` : ''}</small>
          <div class="bar" role="img" aria-label="${b.booked} of ${b.total} bookings done"><i style="width:${b.booked / tot * 100}%;background:var(--moss)"></i><i style="width:${b.pending / tot * 100}%;background:#e0b24f"></i></div></div></a>
        <button type="button" class="m-icon-btn more" data-more="${t.id}" aria-label="More for ${t.title}">${icon('more')}</button></div>`;
    };
    mount($('#list', page), trips.length ? html`
      ${live.length ? html`${live.map(card)}` : ''}
      ${next.length ? html`<p class="m-group-label" style="margin-left:0">Coming up</p>${next.map(card)}` : ''}
      ${past.length ? html`<p class="m-group-label" style="margin-left:0">Earlier</p>${past.map(card)}` : ''}`
      : html`<div class="m-empty"><h3>No trips yet</h3><p>Describe one on the Plan tab and it appears here.</p><a class="btn" href="#/">${icon('sparkle')}Plan a trip</a></div>`);
    $$('[data-more]', page).forEach(b => b.addEventListener('click', async e => {
      e.preventDefault(); e.stopPropagation();
      const id = b.dataset.more; const t = trips.find(x => x.id === id);
      const pick = await chooser(t.title, [
        { value: 'open', label: 'Open', icon: 'suitcase' },
        ...(hosted() ? [{ value: 'export', label: 'Export as a file', sub: 'To open it in another browser', icon: 'download' }] : []),
        { value: 'delete', label: 'Delete', sub: 'This cannot be undone', icon: 'trash', danger: true }
      ]);
      if (pick === 'open') location.hash = `#/trip/${id}`;
      if (pick === 'export') { try { exportTrip(await loadTrip(id)); } catch (err) { toast(err.message, 'bad'); } }
      if (pick === 'delete' && confirm(`Delete “${t.title}”? This cannot be undone.`)) { try { await deleteTrip(id); toast('Trip deleted'); } catch (err) { toast(err.message, 'bad'); } draw(); }
    }));
  };
  $('#imp', page)?.addEventListener('change', async e => {
    const f = e.target.files?.[0]; if (!f) return;
    try { const t = await importTrip(f); toast(`Imported ${t.title}`); location.hash = `#/trip/${t.id}`; } catch (err) { toast(err.message, 'bad'); }
  });
  await draw();
}
