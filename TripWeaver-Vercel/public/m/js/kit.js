// Small pieces the phone pages share: top bars, section heads, dates, links that phones are good at.
import { html, raw, today, fmtDate } from '/js/ui.js';
import { icon } from '/js/icons.js';
import { toast } from '/js/ui.js';

// A top bar with a back button. dark: sits on a photo until the page scrolls past it.
export function topBar({ title = '', back = '#/', actions = '', dark = false, solidAfter = 0 } = {}) {
  return html`<header class="m-top ${dark ? 'on-dark' : ''}" id="mTop" ${solidAfter ? raw(`data-solid-after="${solidAfter}"`) : ''}>
    ${back ? html`<a class="m-icon-btn" href="${back}" data-back aria-label="Back">${icon('back')}</a>` : html`<span></span>`}
    <h1>${title}</h1><div class="acts">${actions}</div></header>`;
}
// "group" names what the page lists below the title, as a heading for screen readers (the cards use h3)
export const bigTitle = (title, sub = '', side = '', group = '') => html`<header class="m-title"><div><h1>${title}</h1>${sub ? html`<p>${sub}</p>` : ''}</div>${side}</header>${group ? html`<h2 class="sr">${group}</h2>` : ''}`;
export const secHead = (title, side = '') => html`<div class="m-sec-head"><h2>${title}</h2>${side}</div>`;

// Is the trip happening now? Then pages open on today.
export const liveTrip = t => { const d = today(); return !!t && t.startDate <= d && d <= t.endDate; };
export const tripDates = (a, b) => (a === b ? fmtDate(a) : `${fmtDate(a, { weekday: false })} to ${fmtDate(b, { weekday: false })}`);

// Directions in the phone's map app (Google Maps opens the app when it is installed).
export const directionsUrl = (lat, lon, mode = '') => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}${mode ? `&travelmode=${mode}` : ''}`;
export const mapUrl = (name, lat, lon) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name ? `${name} ${lat},${lon}` : `${lat},${lon}`)}`;
export const telUrl = p => `tel:${String(p).replace(/[^\d+]/g, '')}`;
// Links that come from web data or the AI: only web addresses, never script.
export const safeUrl = u => (typeof u === 'string' && /^https?:\/\/[^\s]+$/i.test(u.trim()) ? u.trim() : null);

// The phone's share sheet when there is one, else copy.
export async function share({ title, text, url }) {
  if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { prompt('Copy this link', url); }
}

// The time now in Norway, in minutes after midnight (the planner's clock).
export function osloMinutes() {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  return Number(p.find(x => x.type === 'hour').value) * 60 + Number(p.find(x => x.type === 'minute').value);
}

export const skelRows = (n = 4, h = 64) => html`${Array.from({ length: n }, () => html`<div class="skel" style="height:${h}px;margin-bottom:10px;border-radius:16px"></div>`)}`;
