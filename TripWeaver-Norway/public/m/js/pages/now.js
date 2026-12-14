// Now (phone): the weather and light where you are, tonight's northern lights, warnings, daylight
// from south to north, an AI weather briefing for any place and dates, and exchange rates.
import { api, cachedApi } from '/js/api.js';
import { html, mount, $, hhmm, fmtDate, today, toast } from '/js/ui.js';
import { icon, wx } from '/js/icons.js';
import { lightBand, daylightText, legend } from '/js/lightband.js';
import { aiOn, researchLog, runAI, sourceLinks, aiMeta } from '/js/ai.js';
import { loadLocation, onLocation } from '/js/location.js';
import { openSheet } from '../sheet.js';
import { openWhere } from '../where.js';
import { bigTitle, secHead, osloMinutes } from '../kit.js';

const LV = { yellow: '#e8b400', orange: '#e26a00', red: '#c9241c' };
const RANK = { red: 0, orange: 1, yellow: 2 };

export async function render(page) {
  mount(page, html`${bigTitle('Now', `${fmtDate(today())} in Norway`)}
    <section class="m-sec" style="margin-top:12px"><div class="m-here" id="here"><div class="skel" style="height:120px;opacity:.15"></div></div></section>
    ${aiOn() ? html`<section class="m-sec"><div class="m-list"><button type="button" class="m-row" id="brief"><span class="ic">${icon('sparkle')}</span><span><b>Weather briefing</b><small>What the forecast means for your plans, for any place and dates</small></span><span class="end">${icon('chevron')}</span></button></div></section>` : ''}
    <section class="m-sec">${secHead('Northern lights tonight')}<div class="m-list" id="aur"><div class="skel" style="height:220px;border-radius:0"></div></div><p class="m-note" id="aurNote" style="margin-top:6px"></p></section>
    <section class="m-sec">${secHead('Weather warnings')}<div class="m-list" id="alerts"><div class="skel" style="height:60px;border-radius:0"></div></div></section>
    <section class="m-sec">${secHead('Daylight, south to north')}<div class="m-card m-pad"><div class="band-rows m-bands" id="day"></div><div style="margin-top:12px;color:var(--slate)">${legend()}</div></div></section>
    <section class="m-sec">${secHead('Kroner rates')}<div class="m-fx" id="fx"></div><p class="m-note" id="fxNote" style="margin-top:6px"></p></section>`);

  const here = async l => {
    const at = l || (await loadLocation().catch(() => null))?.location;
    if (!at) return;
    try {
      const [w, s] = await Promise.all([api(`/api/weather?lat=${at.lat.toFixed(3)}&lon=${at.lon.toFixed(3)}`).catch(() => null), api(`/api/sun?lat=${at.lat.toFixed(3)}&lon=${at.lon.toFixed(3)}&date=${today()}&days=1`).then(r => r.days[0]).catch(() => null)]);
      const n = w?.now || w?.hourly?.[0]; const t = daylightText(s); const d0 = w?.daily?.[0];
      mount($('#here', page), html`<button type="button" class="m-from" id="chg" style="margin:0 0 12px">${icon(at.source === 'device' ? 'locate' : 'pin')}<span>${at.name}</span><small>Change</small></button>
        ${n ? html`<div class="m-now">${wx(n.symbol)}<div><b style="font-size:17px">${n.symbol?.label || ''}</b><small>${d0 ? `Today ${d0.tMax}° / ${d0.tMin}°` : ''}${n.wind != null ? `, wind ${Math.round(n.wind)} m/s` : ''}</small></div><span class="t">${Math.round(n.temp)}°</span></div>` : html`<p class="small" style="color:#cfd9e6">${at.abroad ? 'Weather here is shown for places in Norway.' : 'The forecast is not available right now.'}</p>`}
        ${s ? html`${lightBand(s, { height: 18, now: osloMinutes(), animate: true })}<div class="sunline">${s.polar ? html`<span>${t.main}</span><span>${t.sub}</span>` : html`<span>Sunrise ${hhmm(s.sunrise)}</span><span>${t.main} of daylight</span><span>Sunset ${hhmm(s.sunset)}</span>`}</div>` : ''}`);
      $('#chg', page).addEventListener('click', openWhere);
    } catch { mount($('#here', page), ''); }
  };
  here();
  const off = onLocation(here);

  $('#brief', page)?.addEventListener('click', briefing);

  api('/api/aurora/places').then(r => {
    const rows = r.rows.sort((a, b) => b.lat - a.lat);
    mount($('#aur', page), html`${rows.map(x => html`<a class="m-aur" href="#/d/${x.id}" style="color:inherit;text-decoration:none"><div><b>${x.name}</b><small>${[x.cloudTonight != null ? `${x.cloudTonight}% cloud` : null, x.darkFrom != null ? `dark from ${hhmm(x.darkFrom)}` : null, x.nowProbability != null ? `${x.nowProbability}% now` : null].filter(Boolean).join(', ')}</small></div><span class="pill ${x.level === 'good' ? 'good' : x.level === 'possible' ? 'info' : x.level === 'none' ? '' : 'warn'}">${x.label}</span></a>`)}`);
    mount($('#aurNote', page), html`NOAA Kp forecast, cloud from MET Norway.${r.kpTonight != null ? ` Highest Kp tonight: ${r.kpTonight.toFixed(1)}.` : ''}`);
  }).catch(e => mount($('#aur', page), html`<p class="quiet small" style="padding:14px">${e.message}</p>`));

  api('/api/alerts').then(r => {
    const list = r.alerts.filter(a => (a.domain || 'land') === 'land').sort((a, b) => (RANK[a.level] ?? 3) - (RANK[b.level] ?? 3)).slice(0, 12);
    mount($('#alerts', page), list.length ? html`${list.map(a => html`<div class="m-warn-row"><span class="lv" style="background:${LV[a.level] || LV.yellow}"></span><div><b>${a.event}: ${a.area}</b><small>${a.description}</small>${a.ends ? html`<small>Until ${new Date(a.ends).toLocaleString('en-GB', { timeZone: 'Europe/Oslo', weekday: 'short', hour: '2-digit', minute: '2-digit' })}</small>` : ''}</div></div>`)}`
      : html`<p class="quiet small" style="padding:14px">No warnings on land right now. Source: MET Norway.</p>`);
  }).catch(e => mount($('#alerts', page), html`<p class="quiet small" style="padding:14px">${e.message}</p>`));

  cachedApi('/api/destinations').then(({ destinations }) => {
    const ids = [...destinations].sort((a, b) => a.lat - b.lat).map(d => d.id).filter((x, i, a) => a.indexOf(x) === i && i % 2 === 0);
    return api(`/api/daylight?ids=${ids.join(',')}`);
  }).then(d => mount($('#day', page), html`${d.rows.map((r, i) => { const t = daylightText(r); return html`<div class="band-row sm"><div class="place">${r.name}</div>${lightBand(r, { height: 12, now: d.now, animate: true, index: i })}<div class="len">${t.main}</div></div>`; })}`))
    .catch(() => mount($('#day', page), html`<p class="quiet small">Daylight data is not available right now.</p>`));

  api('/api/fx').then(r => {
    mount($('#fx', page), html`${['EUR', 'USD', 'GBP', 'SEK', 'DKK', 'CHF'].filter(k => r.nokPer[k]).map(k => html`<div><b>${r.nokPer[k].toFixed(2)} NOK</b><span>1 ${k}</span></div>`)}`);
    mount($('#fxNote', page), html`Norges Bank, ${r.date}`);
  }).catch(() => {});
  return () => off();
}

// AI weather briefing in a sheet
async function briefing() {
  const [{ destinations }, here] = await Promise.all([cachedApi('/api/destinations'), loadLocation().then(r => r.location).catch(() => null)]);
  const mine = here && !here.abroad ? here : null;
  const s = openSheet({
    title: 'Weather briefing', full: true,
    body: html`<form class="m-form" id="wb">
      <label class="field"><span>Place</span><select class="input" name="dest">${mine ? html`<option value="here" selected>${mine.name} (where you start)</option>` : ''}${[...destinations].sort((a, b) => a.name.localeCompare(b.name)).map(d => html`<option value="${d.id}" ${!mine && d.id === 'tromso' ? 'selected' : ''}>${d.name}</option>`)}</select></label>
      <div class="two"><label class="field"><span>From</span><input class="input" type="date" name="from" value="${today()}" min="${today()}"></label>
        <label class="field"><span>Days</span><select class="input" name="days">${[1, 2, 3, 4, 5, 7].map(n => html`<option ${n === 3 ? 'selected' : ''}>${n}</option>`)}</select></label></div>
      <label class="field"><span>Plans (optional)</span><input class="input" name="plans" placeholder="hike, boat trip, northern lights"></label>
      <button class="btn wide" type="submit">${icon('sparkle')}Brief me</button></form>
      <div id="wbLog" style="margin-top:14px"></div><div id="wbBody"></div>`
  });
  const el = s.el;
  $('#wb', el).addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target; const btn = f.querySelector('button'); btn.disabled = true;
    const log = researchLog($('#wbLog', el), 'Preparing the weather briefing');
    try {
      const where = f.dest.value === 'here' && mine ? { lat: mine.lat, lon: mine.lon, name: mine.name } : { dest: f.dest.value };
      const b = await runAI('/api/ai/weather', { ...where, from: f.from.value, days: +f.days.value, plans: f.plans.value }, log);
      log.done(); setTimeout(() => mount($('#wbLog', el), ''), 800);
      mount($('#wbBody', el), html`<h3 style="font-size:19px">${b.headline || b.place?.name}</h3>${b.summary ? html`<p style="margin-top:6px">${b.summary}</p>` : ''}
        <div style="margin-top:12px">${b.days.map(d => html`<article class="m-wx risk-${d.risk}"><div class="m-wx-head"><div><b>${fmtDate(d.date)}</b></div><span></span><span class="pill ${d.risk === 'high' ? 'bad' : d.risk === 'medium' ? 'warn' : d.risk === 'none' ? 'good' : 'info'}">${{ none: 'Low risk', low: 'Some risk', medium: 'Watch out', high: 'High risk' }[d.risk] || 'Some risk'}</span></div>
          <p style="margin-top:6px">${d.summary || ''}</p>${d.details ? html`<p class="small quiet">${d.details}</p>` : ''}
          <dl class="m-facts">${[['Best window', d.bestWindow], ['Wear', d.wear]].filter(x => x[1]).map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl></article>`)}</div>
        ${b.goodFor?.length ? html`<div class="m-list" style="margin-top:12px">${b.goodFor.map(g => html`<div class="m-row" style="cursor:default"><span class="pill ${g.verdict === 'good' ? 'good' : g.verdict === 'fair' ? 'info' : 'warn'}">${g.verdict === 'good' ? 'Good' : g.verdict === 'fair' ? 'Fair' : 'Poor'}</span><span><b>${g.activity}</b>${g.note ? html`<small>${g.note}</small>` : ''}</span><span></span></div>`)}</div>` : ''}
        ${b.watch?.length ? html`<p class="small" style="margin-top:10px"><b>Check again:</b> ${b.watch.join(' ')}</p>` : ''}
        <div style="margin-top:10px">${sourceLinks(b.sources)}</div>${aiMeta(b.meta)}`);
      $('#wbBody', el).scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) { log.warn({ label: 'Stopped', detail: err.message }); toast(err.message, 'bad'); }
    btn.disabled = false;
  });
}
