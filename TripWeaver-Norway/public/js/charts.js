// Small SVG charts: 48-hour temperature and precipitation (two stacked panels sharing time,
// never two y-axes), the 10-day forecast table, and the 3-day Kp (aurora activity) chart.
import { html, raw, hhmm, fmtDate, confPill } from './ui.js';
import { wx } from './icons.js';

let W = 720;
const widthOf = el => Math.max(320, Math.min(1100, Math.round(el.getBoundingClientRect().width) || 720));

function niceTicks(lo, hi, n = 4) {
  const span = Math.max(1, hi - lo), step0 = span / n, mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map(s => s * mag).find(s => s >= step0) || mag * 10;
  const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, out = [];
  for (let v = a; v <= b + step * 0.01; v += step) out.push(Math.round(v * 10) / 10);
  return out;
}

const clock = iso => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
const dayName = iso => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', weekday: 'short' }).format(new Date(iso));

// Hourly temperature (line) above precipitation (columns); one crosshair tooltip for both.
export function hourlyChart(el, hourly) {
  W = widthOf(el);
  const hs = hourly.filter(h => h.temp != null).slice(0, 48);
  if (hs.length < 3) { el.innerHTML = '<p class="quiet small">Hourly data not available.</p>'; return; }
  const L = 34, R = 10, top = 12, H1 = 120, gap = 26, H2 = 56, bottom = 22;
  const n = hs.length, x = i => L + (i / (n - 1)) * (W - L - R);
  const temps = hs.map(h => h.temp);
  const tt = niceTicks(Math.min(...temps) - 1, Math.max(...temps) + 1, 3);
  const tmin = tt[0], tmax = tt[tt.length - 1];
  const yT = v => top + (1 - (v - tmin) / (tmax - tmin || 1)) * H1;
  const pmax = Math.max(1, ...hs.map(h => h.precip || 0));
  const pt = niceTicks(0, pmax, 2); const pTop = pt[pt.length - 1];
  const y2 = top + H1 + gap;
  const yP = v => y2 + H2 - (v / pTop) * H2;
  const bw = Math.min(10, (W - L - R) / n - 2);
  const zero = tmin < 0 && tmax > 0 ? yT(0) : null;
  let s = `<svg viewBox="0 0 ${W} ${y2 + H2 + bottom}" role="img" aria-label="Temperature and precipitation for the next 48 hours">`;
  s += `<text x="0" y="${top - 2}" font-size="11.5" fill="var(--slate)">°C</text>`;
  for (const v of tt) s += `<line class="grid-line" x1="${L}" x2="${W - R}" y1="${yT(v)}" y2="${yT(v)}"/><text x="${L - 6}" y="${yT(v) + 4}" text-anchor="end" font-size="11.5" fill="var(--slate)" class="num">${v}</text>`;
  if (zero != null) s += `<line x1="${L}" x2="${W - R}" y1="${zero}" y2="${zero}" stroke="var(--frost-2)" stroke-width="1"/>`;
  const path = hs.map((h, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${yT(h.temp).toFixed(1)}`).join('');
  s += `<path d="${path}" fill="none" stroke="var(--fjord)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  s += `<text x="0" y="${y2 - 6}" font-size="11.5" fill="var(--slate)">mm</text>`;
  for (const v of pt) s += `<line class="grid-line" x1="${L}" x2="${W - R}" y1="${yP(v)}" y2="${yP(v)}"/><text x="${L - 6}" y="${yP(v) + 4}" text-anchor="end" font-size="11.5" fill="var(--slate)">${v}</text>`;
  hs.forEach((h, i) => {
    const p = h.precip || 0; if (p <= 0) return;
    const hgt = Math.max(2, (p / pTop) * H2), bx = x(i) - bw / 2, by = y2 + H2 - hgt;
    s += `<path d="M${bx} ${y2 + H2}V${by + 3}q0 -3 3 -3h${bw - 6}q3 0 3 3V${y2 + H2}z" fill="var(--rain)"/>`;
  });
  // day labels at local midnight, hour ticks every 6 hours
  hs.forEach((h, i) => {
    const c = clock(h.t);
    if (c === '00:00') s += `<line x1="${x(i)}" x2="${x(i)}" y1="${top}" y2="${y2 + H2}" stroke="var(--frost)" stroke-width="1"/><text x="${x(i) + 4}" y="${top + 10}" font-size="11.5" fill="var(--slate)">${dayName(h.t)}</text>`;
    if (/^(00|06|12|18):00$/.test(c)) s += `<text x="${x(i)}" y="${y2 + H2 + 16}" text-anchor="middle" font-size="11.5" fill="var(--slate)">${c.slice(0, 2)}</text>`;
  });
  s += `<line class="xh" x1="0" x2="0" y1="${top}" y2="${y2 + H2}" stroke="var(--granite)" stroke-width="1" opacity="0"/><circle class="xd" r="4.5" fill="var(--fjord)" stroke="#fff" stroke-width="2" opacity="0"/>`;
  s += `<rect class="hit" x="${L}" y="0" width="${W - L - R}" height="${y2 + H2}" fill="transparent"/></svg><div class="tip"></div>`;
  el.classList.add('chart'); el.innerHTML = s;
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), xh = el.querySelector('.xh'), xd = el.querySelector('.xd');
  const move = ev => {
    const r = svg.getBoundingClientRect();
    const px = (ev.clientX - r.left) / r.width * W;
    const i = Math.max(0, Math.min(n - 1, Math.round((px - L) / (W - L - R) * (n - 1))));
    const h = hs[i];
    xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.setAttribute('opacity', 1);
    xd.setAttribute('cx', x(i)); xd.setAttribute('cy', yT(h.temp)); xd.setAttribute('opacity', 1);
    tip.innerHTML = '';
    const head = document.createElement('div'); head.className = 'quiet'; head.textContent = `${dayName(h.t)} ${clock(h.t)}`;
    const t = document.createElement('div'); t.innerHTML = `<span class="k" style="background:var(--fjord)"></span><b>${Math.round(h.temp)} °C</b>`;
    const p = document.createElement('div'); p.innerHTML = `<span class="k" style="background:var(--rain)"></span><b>${(h.precip || 0).toFixed(1)} mm</b> <span class="quiet">wind ${Math.round(h.wind ?? 0)} m/s</span>`;
    tip.append(head, t, p);
    tip.style.left = `${(x(i) / W) * 100}%`; tip.style.top = `${(yT(h.temp) / (y2 + H2 + bottom)) * 100}%`; tip.classList.add('on');
  };
  const leave = () => { tip.classList.remove('on'); xh.setAttribute('opacity', 0); xd.setAttribute('opacity', 0); };
  svg.addEventListener('pointermove', move); svg.addEventListener('pointerleave', leave);
}

// Daily forecast as a table: the format yr.no readers know, with a temperature range bar.
export function forecastTable(days) {
  if (!days?.length) return html`<p class="quiet">No forecast available.</p>`;
  const lo = Math.min(...days.map(d => d.tMin)), hi = Math.max(...days.map(d => d.tMax));
  const span = Math.max(1, hi - lo);
  return html`<table class="fc"><tbody>${days.map(d => html`<tr>
    <td class="d">${fmtDate(d.date).split(' ').slice(0, 2).join(' ')}</td>
    <td class="ic">${wx(d.symbol)}</td>
    <td class="pr">${d.precip != null ? `${d.precip} mm` : (d.wetChance != null ? `${d.wetChance}% wet` : '')}</td>
    <td class="tmin">${d.tMin}°</td>
    <td class="rng"><div class="rng-track"><i style="left:${((d.tMin - lo) / span) * 100}%;right:${100 - ((d.tMax - lo) / span) * 100}%"></i></div></td>
    <td class="tmax"><b>${d.tMax}°</b></td>
    <td class="cf">${d.windMax != null ? html`<span class="quiet small">${d.windMax} m/s</span>` : ''}</td>
  </tr>`)}</tbody></table>`;
}

// Kp index: 3-hour bars, observed vs forecast, with the Kp a place needs.
export function kpChart(el, series, need = null, needLabel = '') {
  W = widthOf(el);
  const now = Date.now();
  const pts = series.filter(k => Date.parse(k.time) > now - 24 * 3600e3).slice(0, 32);
  if (!pts.length) { el.innerHTML = '<p class="quiet small">No Kp forecast available.</p>'; return; }
  const L = 28, R = 8, top = 10, H = 140, bottom = 24, n = pts.length;
  const slot = (W - L - R) / n, bw = Math.min(16, slot - 2);
  const y = v => top + H - (v / 9) * H;
  let s = `<svg viewBox="0 0 ${W} ${top + H + bottom}" role="img" aria-label="Planetary Kp index, observed and forecast">`;
  for (const v of [0, 3, 6, 9]) s += `<line class="grid-line" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11.5" fill="var(--slate)">${v}</text>`;
  pts.forEach((k, i) => {
    const bx = L + i * slot + (slot - bw) / 2, h = Math.max(2, (k.kp / 9) * H), by = top + H - h;
    const fc = k.kind === 'observed' ? 'var(--blue-hour)' : 'var(--blue-hour-2)';
    s += `<path class="bar" data-i="${i}" d="M${bx} ${top + H}V${by + 3}q0 -3 3 -3h${bw - 6}q3 0 3 3V${top + H}z" fill="${fc}"/>`;
    const hr = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', hourCycle: 'h23' }).format(new Date(k.time));
    if (hr === '00' || hr === '01') s += `<text x="${bx + bw / 2}" y="${top + H + 16}" text-anchor="middle" font-size="11.5" fill="var(--slate)">${dayName(k.time)}</text>`;
  });
  if (need != null) s += `<line x1="${L}" x2="${W - R}" y1="${y(need)}" y2="${y(need)}" stroke="var(--sun)" stroke-width="2"><title>${needLabel}</title></line>`;
  s += `</svg><div class="tip"></div>`;
  el.classList.add('chart'); el.innerHTML = s;
  const tip = el.querySelector('.tip');
  el.querySelectorAll('.bar').forEach(b => {
    b.addEventListener('pointerenter', () => {
      const k = pts[+b.dataset.i];
      tip.innerHTML = '';
      const t = document.createElement('div'); t.innerHTML = `<b>Kp ${k.kp.toFixed(1)}</b> <span class="quiet">${k.kind === 'observed' ? 'observed' : 'forecast'}</span>`;
      const w = document.createElement('div'); w.className = 'quiet'; w.textContent = `${dayName(k.time)} ${clock(k.time)}`;
      tip.append(t, w);
      const bb = b.getBBox();
      tip.style.left = `${((bb.x + bb.width / 2) / W) * 100}%`; tip.style.top = `${(bb.y / (top + H + bottom)) * 100}%`; tip.classList.add('on');
      b.setAttribute('opacity', '.8');
    });
    b.addEventListener('pointerleave', () => { tip.classList.remove('on'); b.removeAttribute('opacity'); });
  });
}

export function kpLegend(need) {
  return raw(`<div class="legend-row"><span><i style="background:var(--blue-hour)"></i>Observed</span><span><i style="background:var(--blue-hour-2)"></i>Forecast</span>${need != null ? `<span><i style="background:var(--sun);height:3px"></i>Kp ${need} is enough here</span>` : ''}</div>`);
}
