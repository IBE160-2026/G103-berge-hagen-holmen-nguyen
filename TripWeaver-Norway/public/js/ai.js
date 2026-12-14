// Shared pieces for the AI features: a live research log, running AI jobs, sources and the
// "who wrote this" line, and the card that points to Settings when no AI model is set up.
import { stream } from './api.js';
import { html, raw, mount } from './ui.js';
import { icon } from './icons.js';
import { state } from './state.js';

export const aiOn = () => !!state.health?.ai?.enabled;
export const aiLabel = () => state.health?.ai?.label || 'AI';

const TOOL_ICON = {
  web_search: 'search', fetch_page: 'doc', wikipedia: 'book', geocode: 'pin', find_places: 'pin', destination_info: 'explore',
  weather_forecast: 'cloudsun', hourly_forecast: 'clock', ensemble_forecast: 'chart', marine_forecast: 'wave', seasonal_outlook: 'calendar',
  climate_normals: 'calendar', avalanche_warning: 'alert', daylight: 'sun', aurora_forecast: 'aurora', public_transport: 'train',
  drive_route: 'car', flight_search: 'plane', hotel_search: 'bed', exchange_rates: 'euro', trip_details: 'suitcase'
};

// A list that fills in as the AI searches, reads pages and checks data.
export function researchLog(el, title = 'Working on it') {
  mount(el, html`<div class="ai-run"><div class="ai-run-head"><span class="ai-spinner" aria-hidden="true"></span><b>${title}</b><span class="quiet small" data-count></span></div><ol class="ai-log" aria-live="polite"></ol></div>`);
  const list = el.querySelector('.ai-log'), count = el.querySelector('[data-count]');
  let n = 0;
  const add = (cls, d) => {
    const li = document.createElement('li');
    li.className = `ai-step ${cls}`;
    li.innerHTML = String(html`${icon(cls === 'warn' ? 'alert' : TOOL_ICON[d.tool] || 'sparkle')}<span><b>${d.label}</b>${d.detail ? html`<span class="quiet"> ${d.detail}</span>` : ''}</span>`);
    list.append(li);
    for (const c of list.children) c.classList.toggle('now', c === li);
    list.scrollTop = list.scrollHeight;
    if (d.tool) { n++; count.textContent = `${n} ${n === 1 ? 'lookup' : 'lookups'}`; }
  };
  return { step: d => add('', d), warn: d => add('warn', d), done: () => el.querySelector('.ai-run')?.classList.add('finished') };
}

// Run an AI task and show its steps in the log; resolves with the task's result.
export function runAI(url, body, log) {
  return stream(url, body, { step: d => log?.step(d), warn: d => log?.warn(d) });
}

const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
export function sourceLinks(list, { title = 'Sources', open = false } = {}) {
  if (!list?.length) return '';
  return html`<details class="ai-sources" ${open ? raw('open') : ''}><summary>${icon('doc')}${title} (${list.length})</summary><ul>${list.map(s => html`<li><a href="${s.url}" target="_blank" rel="noopener" class="ext">${s.title || host(s.url)}</a> <span class="muted">${host(s.url)}</span></li>`)}</ul></details>`;
}
export const urlChips = urls => (urls?.length ? html`<span class="src-chips">${urls.map(u => html`<a href="${u}" target="_blank" rel="noopener" title="${u}">${host(u)}</a>`)}</span>` : '');

export function aiMeta(meta, { prefix = 'Written by' } = {}) {
  if (!meta) return '';
  const u = meta.usage || {};
  const when = meta.at ? new Date(meta.at).toLocaleString('en-GB', { timeZone: 'Europe/Oslo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const bits = [
    u.webSearches ? `${u.webSearches} web ${u.webSearches === 1 ? 'search' : 'searches'}` : null,
    u.pageReads ? `${u.pageReads} ${u.pageReads === 1 ? 'page' : 'pages'} read` : null,
    u.toolCalls ? `${u.toolCalls} lookups` : null,
    u.usd != null ? (u.usd < 0.01 ? 'under 1 cent' : `about $${u.usd.toFixed(2)}`) : null
  ].filter(Boolean);
  return html`<p class="ai-meta">${icon('sparkle')}<span>${prefix} ${meta.model}${meta.webSearch && meta.webSearch !== 'off' ? `, with ${meta.webSearch}` : ''}${when ? `, ${when}` : ''}.${bits.length ? ` ${bits.join(', ')}.` : ''}${meta.truncated ? ' The answer was cut short; refresh for the full version.' : ''}</span></p>`;
}

export function connectCard(what) {
  return html`<div class="ai-callout">${icon('sparkle')}<div><b>Connect an AI model for ${what}</b><p>Add a Claude, OpenAI or Grok key, or a local model, in Settings. The AI then searches the web, reads operators’ pages and checks live data before it writes.</p></div><a class="btn small" href="#/settings">Open Settings</a></div>`;
}

// The call to action at the top of an AI tab: what it does, and the button.
export function aiAction({ title, text, button, id, done, stale }) {
  if (!aiOn()) return connectCard(title.replace(/^AI /, '').replace(/^./, c => c.toLowerCase()));
  return html`<div class="ai-callout ${done ? 'done' : ''}">${icon('sparkle')}<div><b>${title}</b><p>${stale ? 'The plan has changed since this was written. ' : ''}${text}</p></div><button class="btn small ${done ? 'ghost' : ''}" type="button" id="${id}">${icon(done ? 'refresh' : 'sparkle')}${button}</button></div>`;
}
