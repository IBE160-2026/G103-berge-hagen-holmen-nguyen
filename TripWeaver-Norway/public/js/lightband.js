// Daylight band: 24 hours of a Norwegian day as night, twilight, blue hour and daylight.
import { raw, hhmm, dur } from './ui.js';

const COL = { night: '#1d2c45', nautical: '#2d426b', civil: '#5a78b2', day: 'url(#lbSun)' };
let uid = 0;

/**
 * sun: { segments:[{from,to,phase}], sunrise, sunset, solarNoon, polar }
 * opts: { height, now (minutes) , items:[{start,end,kind,title}], animate, index, axis }
 */
export function lightBand(sun, opts = {}) {
  const H = opts.height || 18, W = 1440, id = `lb${++uid}`;
  const segs = sun?.segments || [{ from: 0, to: 1440, phase: 'night' }];
  const noon = sun?.solarNoon || 720;
  const itemsH = opts.items?.length ? 12 : 0;
  const axisH = opts.axis ? 16 : 0;
  const totalH = H + itemsH + axisH + (opts.now != null ? 4 : 0);
  let s = `<svg class="lightband" viewBox="0 -2 ${W} ${totalH + 2}" preserveAspectRatio="none" role="img" aria-label="${ariaFor(sun)}" style="--i:${opts.index || 0}">`;
  s += `<defs><linearGradient id="lbSun" x1="0" x2="1"><stop offset="0" stop-color="#f0a83a"/><stop offset=".5" stop-color="#fad78f"/><stop offset="1" stop-color="#f0a83a"/></linearGradient>`;
  s += `<clipPath id="${id}c"><rect x="0" y="0" width="${W}" height="${H}" rx="${H / 2}"/></clipPath></defs>`;
  s += `<g clip-path="url(#${id}c)">`;
  for (const g of segs) {
    const w = Math.max(0, g.to - g.from);
    if (!w) continue;
    const cls = g.phase === 'day' ? 'lb-day' : (g.phase === 'civil' || g.phase === 'nautical') ? 'lb-tw' : '';
    s += `<rect class="${opts.animate ? cls : ''}" x="${g.from}" y="0" width="${w + 0.5}" height="${H}" fill="${COL[g.phase] || COL.night}"><title>${label(g)}</title></rect>`;
  }
  s += `</g>`;
  if (opts.items?.length) {
    for (const it of opts.items) {
      const a = Math.max(0, it.start), b = Math.min(1440, Math.max(it.end, it.start + 20));
      const fill = it.kind === 'activity' ? 'var(--fjord)' : it.kind === 'transport' ? 'var(--nautical)' : it.kind === 'meal' ? '#c9922e' : 'var(--frost-2)';
      s += `<rect x="${a}" y="${H + 4}" width="${Math.max(14, b - a)}" height="7" rx="3.5" fill="${fill}"><title>${hhmm(it.start)}–${hhmm(it.end)} ${esc(it.title)}</title></rect>`;
    }
  }
  if (opts.now != null) {
    s += `<line x1="${opts.now}" x2="${opts.now}" y1="-2" y2="${H + 2}" stroke="#ffffff" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
  }
  if (opts.axis) {
    const y = H + itemsH + 13;
    for (const h of [0, 6, 12, 18, 24]) s += `<text x="${Math.min(W - 4, Math.max(4, h * 60))}" y="${y}" text-anchor="${h === 0 ? 'start' : h === 24 ? 'end' : 'middle'}" font-size="11" fill="currentColor" opacity=".7">${String(h).padStart(2, '0')}</text>`;
  }
  s += `</svg>`;
  return raw(s);
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function label(g) {
  const n = { day: 'Daylight', civil: 'Blue hour (civil twilight)', nautical: 'Twilight', night: 'Night' }[g.phase] || g.phase;
  return `${n} ${hhmm(g.from)}–${hhmm(g.to)}`;
}
function ariaFor(sun) {
  if (!sun) return 'Daylight unknown';
  if (sun.polar === 'polar-night') return 'Polar night: the sun does not rise';
  if (sun.polar === 'midnight-sun') return 'Midnight sun: the sun does not set';
  return `Sunrise ${hhmm(sun.sunrise)}, sunset ${hhmm(sun.sunset)}`;
}

export function daylightText(sun) {
  if (!sun) return { main: '—', sub: '' };
  const len = phase => (sun.segments || []).filter(s => s.phase === phase).reduce((t, s) => t + s.to - s.from, 0);
  const tw = len('civil'), naut = len('nautical');
  if (sun.polar === 'polar-night') return { main: 'Polar night', sub: tw ? `${dur(tw)} blue hour` : naut ? `${dur(naut)} twilight` : 'dark all day' };
  if (sun.polar === 'midnight-sun') return { main: 'Midnight sun', sub: '24 h daylight' };
  return { main: dur(sun.daylightMin), sub: `${hhmm(sun.sunrise)}–${hhmm(sun.sunset)}` };
}

export function legend() {
  return raw(`<div class="lb-legend"><span><i style="background:${COL.night}"></i>Night</span><span><i style="background:${COL.nautical}"></i>Twilight</span><span><i style="background:${COL.civil}"></i>Blue hour</span><span><i style="background:linear-gradient(90deg,#f0a83a,#fad78f)"></i>Daylight</span></div>`);
}
