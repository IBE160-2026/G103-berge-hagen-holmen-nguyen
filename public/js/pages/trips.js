// My trips: saved plans with booking progress.
import { api } from '../api.js';
import { html, mount, $$, fmtDate, range, toast, plural } from '../ui.js';
import { icon } from '../icons.js';

export async function render(main) {
  const draw = async () => {
    const { trips } = await api('/api/trips');
    mount(main, html`<div class="page">
      <div class="page-head"><div><h1 style="font-size:40px">My trips</h1><p>Plans are saved on this PC in the app’s data folder.</p></div><a class="btn" href="#/">${icon('sparkle')}Plan a new trip</a></div>
      ${trips.length ? html`<div class="trip-cards">${trips.map(t => {
        const b = t.bookings; const tot = Math.max(1, b.total);
        return html`<a class="trip-card" href="#/trip/${t.id}">
          <img src="${t.cover}" alt="" loading="lazy">
          <div class="tx"><h3>${t.title}</h3>
            <span class="quiet small">${fmtDate(t.startDate)} to ${fmtDate(t.endDate)}, ${t.destinations.join(', ')}, ${plural(t.travelers, 'traveller')}</span>
            ${t.estimate ? html`<span class="small">Estimate ${range(Math.round(t.estimate.min / 100) * 100, Math.round(t.estimate.max / 100) * 100)}</span>` : ''}
            <div class="bar" role="img" aria-label="${b.booked} of ${b.total} bookings done"><i style="width:${b.booked / tot * 100}%;background:var(--moss)"></i><i style="width:${b.pending / tot * 100}%;background:#e0b24f"></i></div>
            <div class="row" style="justify-content:space-between"><span class="quiet small">${b.booked} booked, ${b.pending} pending, ${b.todo} to do</span><button class="btn small quiet" data-del="${t.id}" type="button" aria-label="Delete ${t.title}">${icon('trash')}</button></div>
          </div></a>`;
      })}</div>` : html`<div class="empty"><h3>No trips yet</h3><p>Describe a trip on the Plan page and it will appear here.</p><p style="margin-top:14px"><a class="btn" href="#/">Plan a trip</a></p></div>`}
    </div>`);
    $$('[data-del]').forEach(b => b.addEventListener('click', async e => {
      e.preventDefault(); e.stopPropagation();
      if (!confirm('Delete this trip? This cannot be undone.')) return;
      await api(`/api/trips/${b.dataset.del}`, { method: 'DELETE' }); toast('Trip deleted'); draw();
    }));
  };
  await draw();
}
