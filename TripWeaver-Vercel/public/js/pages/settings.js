// Settings: live service checks, the AI model and how much it may research, optional keys
// (Google Maps, live prices, web search), the AI usage meter and preferences.
import { api, cachedApi } from '../api.js';
import { html, raw, mount, $, $$, toast, kr } from '../ui.js';
import { icon } from '../icons.js';
import { locationButton, loadLocation } from '../location.js';
import { state } from '../state.js';
import { renderRailFoot, setLayout } from '../app.js';
import { prefs, updatePrefs, writePrefs, usageSummary, resetUsage } from '../clientprefs.js';

const MODELS = { anthropic: 'claude-sonnet-5-5', openai: 'gpt-6.2-sol', xai: 'grok-4.3', compatible: 'local-model' };
const HINT = {
  anthropic: 'Claude Sonnet 5.5 is a good default; claude-opus-5-5 is stronger and dearer. Web search costs $10 per 1,000 searches.',
  openai: 'Web search costs $10 per 1,000 searches on top of tokens.',
  xai: 'grok-4.3 is the cheapest; grok-4.7 is stronger. Web search costs $5 per 1,000 searches. Create the key under API Keys on console.x.ai.',
  compatible: 'LM Studio, Ollama, llama.cpp or vLLM. The model should support tool calling; web search goes through Tavily.'
};
const DEPTHS = [['light', 'Light', 'Up to 3 searches and 4 pages per task. Quick and cheap.'], ['standard', 'Standard', 'Up to 10 searches and 12 pages. A good balance.'], ['deep', 'Deep', 'Up to 25 searches and 30 pages, longer answers. Thorough, slower, dearer.']];
const FEATURE = { plan: 'Trip research', review: 'Plan check', chat: 'Trip chat', guide: 'Guide', weather: 'Weather briefing', budget: 'Budget', packing: 'Packing list', destination: 'Insider guide', 'place-weather': 'Weather briefing', 'read-request': 'Reading a request', 'write-up': 'Writing the plan', test: 'Test' };

export async function render(main) {
  if (state.health?.mode === 'hosted') return renderHosted(main);
  const [s, { destinations }] = await Promise.all([api('/api/settings'), cachedApi('/api/destinations')]);
  const k = s.keys;
  const keyField = (name, label, ph, show) => html`<label class="field" ${show ? raw(`data-show="${show}"`) : ''}><span>${label} ${k[name]?.set ? html`<span class="pill good">saved ${k[name].masked}</span>` : ''}</span><input class="input" name="${name}" type="password" placeholder="${k[name]?.set ? 'Leave empty to keep' : ph}" autocomplete="off"></label>`;
  mount(main, html`<div class="page">
    <div class="page-head"><div><h1 style="font-size:40px">Settings</h1><p>Everything works without keys. An AI model adds web research, guides, weather briefings, budgets and packing lists. Keys are saved only on this PC, in config/settings.json.</p></div></div><h2 class="sr">All settings</h2>
    <div class="settings-grid">
      <form class="panel form-stack" id="aiForm">
        <div><h3>AI model</h3><p class="sub" style="margin:0">Reads requests, researches trips and writes the guide, weather briefing, budget and packing list.</p></div>
        <label class="field"><span>Provider</span><select class="input" name="provider">
          ${[['none', 'None (built-in planner)'], ['anthropic', 'Anthropic Claude'], ['openai', 'OpenAI'], ['xai', 'xAI Grok'], ['compatible', 'Local or OpenAI-compatible server (LM Studio, Ollama…)']].map(([v, l]) => html`<option value="${v}" ${s.ai.provider === v ? 'selected' : ''}>${l}</option>`)}</select></label>
        <label class="field" data-hide="none"><span>Model</span><input class="input" name="model" value="${s.ai.model}" placeholder="${MODELS[s.ai.provider] || 'claude-sonnet-5-5'}"></label>
        <p class="small quiet" id="hint"></p>
        <label class="field" data-show="compatible"><span>Server address</span><input class="input" name="baseUrl" value="${s.ai.baseUrl}" placeholder="http://localhost:1234/v1"></label>
        ${keyField('anthropic', 'Anthropic API key', 'sk-ant-…', 'anthropic')}
        ${keyField('openai', 'OpenAI API key', 'sk-…', 'openai')}
        ${keyField('xai', 'xAI API key', 'xai-…', 'xai')}
        ${keyField('compatible', 'Server key (if it needs one)', '', 'compatible')}
        <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-test="ai">Test</button><span class="small quiet" data-result="ai"></span></div>
      </form>

      <form class="panel form-stack" id="researchForm">
        <div><h3>AI research</h3><p class="sub" style="margin:0">How much the AI may look up for one task. Claude, OpenAI and Grok search with their own web search; local models use Tavily.</p></div>
        <div class="field"><span>Web search and page reading</span><div class="seg" id="webSeg">${[['on', 'On'], ['off', 'Off']].map(([v, l]) => html`<button type="button" data-web="${v}" aria-pressed="${(s.ai.webSearch || 'on') === v}">${l}</button>`)}</div></div>
        <div class="field"><span>Research depth</span><div class="seg" id="depthSeg">${DEPTHS.map(([v, l]) => html`<button type="button" data-depth="${v}" aria-pressed="${(s.ai.depth || 'standard') === v}">${l}</button>`)}</div><span class="small quiet" id="depthHint"></span></div>
        <div class="divider" style="margin:4px 0"></div>
        <p class="small quiet">Search for local models (optional): Tavily works without a key at a low rate. A free Tavily key (1,000 searches a month) or a Brave Search key raises the limit.</p>
        ${keyField('tavily', 'Tavily API key', 'tvly-…')}
        ${keyField('brave', 'Brave Search API key', 'Your Brave key')}
        <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-test="search">Test web search</button><span class="small quiet" data-result="search"></span></div>
      </form>

      <section class="panel"><div class="row" style="justify-content:space-between"><div><h3>AI usage</h3><p class="sub" style="margin:0" id="usageSub">This month, estimated from list prices</p></div><button class="btn small ghost" id="usageReset" type="button">${icon('refresh')}Reset</button></div>
        <div id="usage"><div class="skel" style="height:120px;margin-top:12px"></div></div></section>

      <section class="panel"><div class="row" style="justify-content:space-between"><div><h3>Connections</h3><p class="sub" style="margin:0">Free services checked live from this PC</p></div><button class="btn small ghost" id="recheck" type="button">${icon('refresh')}Check again</button></div>
        <div class="status-list" id="status" style="margin-top:12px">${[1, 2, 3, 4, 5, 6, 7, 8].map(() => html`<div><span class="dot"></span><span class="skel" style="height:14px"></span><span></span></div>`)}</div></section>

      <form class="panel form-stack" id="mapForm">
        <div><h3>Google Maps and Places</h3><p class="sub" style="margin:0">Adds Google’s map, ratings and opening hours. If the key is missing or rejected, the app uses OpenStreetMap.</p></div>
        ${keyField('googleMaps', 'Google Maps Platform key', 'AIza…')}
        <label class="field"><span>Map to show</span><select class="input" name="mapStyle">${[['auto', 'Google Maps when available, else OpenStreetMap'], ['osm', 'Always OpenStreetMap'], ['google', 'Google Maps']].map(([v, l]) => html`<option value="${v}" ${s.prefs.mapStyle === v ? 'selected' : ''}>${l}</option>`)}</select></label>
        <p class="small quiet">Enable “Maps JavaScript API” and “Places API (New)” for the key in Google Cloud.</p>
        <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-test="google">Test</button><span class="small quiet" data-result="google"></span></div>
      </form>

      <form class="panel form-stack" id="priceForm">
        <div><h3>Live hotel and flight prices</h3><p class="sub" style="margin:0">Prices from Google Hotels and Google Flights through SerpApi. The free plan gives 250 searches a month; results are cached for 6 hours. The AI uses them too.</p></div>
        ${keyField('serpapi', 'SerpApi key', 'Your SerpApi key')}
        <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-test="serpapi">Test</button><span class="small quiet" data-result="serpapi"></span></div>
      </form>

      <form class="panel form-stack" id="prefForm">
        <div><h3>Preferences</h3><p class="sub" style="margin:0">Where your trips start and end, and how the app identifies itself to free data services.</p></div>
        <div class="field"><span>Trips start from</span><div id="setLoc"></div></div>
        <p class="small quiet" style="margin-top:-6px">Your current location, or any place you choose. It is saved only on this PC; place names come from OpenStreetMap and Entur. A starting place written in a request (“from Bergen”) wins.</p>
        <label class="field"><span>Home city (used when no location is set)</span><select class="input" name="homeCity">${destinations.map(d => html`<option value="${d.id}" ${s.prefs.homeCity === d.id ? 'selected' : ''}>${d.name}</option>`)}</select></label>
        <label class="field"><span>Contact email (optional)</span><input class="input" name="contactEmail" type="email" value="${s.prefs.contactEmail}" placeholder="you@example.com"></label>
        <p class="small quiet">MET Norway and Wikimedia ask apps to include a contact. It is sent only in the request header to those services.</p>
        <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" id="setPhone">${icon('mobile')}Phone layout</button>${document.cookie.includes('tw-ui=') ? html`<button class="btn ghost" type="button" id="toAuto">Pick by device</button>` : ''}</div>
      </form>
    </div>
  </div>`);

  const showProvider = () => {
    const p = $('[name=provider]').value;
    $$('[data-show]').forEach(el => el.hidden = el.dataset.show !== p);
    $$('[data-hide]').forEach(el => el.hidden = el.dataset.hide === p);
    $('[name=model]').placeholder = MODELS[p] || '';
    $('#hint').textContent = HINT[p] || 'The built-in planner understands common requests without an AI model.';
  };
  $('[name=provider]').addEventListener('change', showProvider); showProvider();
  let web = s.ai.webSearch || 'on', depth = s.ai.depth || 'standard';
  const depthHint = () => { $('#depthHint').textContent = DEPTHS.find(d => d[0] === depth)?.[2] || ''; };
  depthHint();
  $('#webSeg').addEventListener('click', e => { const b = e.target.closest('[data-web]'); if (!b) return; web = b.dataset.web; $$('#webSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('#depthSeg').addEventListener('click', e => { const b = e.target.closest('[data-depth]'); if (!b) return; depth = b.dataset.depth; $$('#depthSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); depthHint(); });

  const save = async (patch, msg) => {
    try {
      state.settings = await api('/api/settings', { method: 'POST', body: patch });
      state.health = await api('/api/health'); renderRailFoot();
      sessionStorage.removeItem('gmFailed');
      toast(msg);
    } catch (e) { toast(e.message, 'bad'); }
  };
  const val = (f, n) => f.elements[n]?.value?.trim() || '';
  $('#aiForm').addEventListener('submit', e => { e.preventDefault(); const f = e.target; const keys = {}; for (const n of ['anthropic', 'openai', 'xai', 'compatible']) if (val(f, n)) keys[n] = val(f, n); save({ ai: { provider: f.provider.value, model: val(f, 'model'), baseUrl: val(f, 'baseUrl') }, keys }, 'AI settings saved').then(() => { for (const n of ['anthropic', 'openai', 'xai', 'compatible']) f.elements[n].value = ''; }); });
  $('#researchForm').addEventListener('submit', e => { e.preventDefault(); const f = e.target; const keys = {}; for (const n of ['tavily', 'brave']) if (val(f, n)) keys[n] = val(f, n); save({ ai: { webSearch: web, depth }, keys }, 'Research settings saved'); });
  $('#mapForm').addEventListener('submit', e => { e.preventDefault(); const f = e.target; save({ keys: val(f, 'googleMaps') ? { googleMaps: val(f, 'googleMaps') } : {}, prefs: { mapStyle: f.mapStyle.value } }, 'Map settings saved'); });
  $('#priceForm').addEventListener('submit', e => { e.preventDefault(); const f = e.target; if (val(f, 'serpapi')) save({ keys: { serpapi: val(f, 'serpapi') } }, 'Price key saved'); });
  $('#prefForm').addEventListener('submit', e => { e.preventDefault(); const f = e.target; save({ prefs: { homeCity: f.homeCity.value, contactEmail: val(f, 'contactEmail') } }, 'Preferences saved').then(() => loadLocation(true)); });
  locationButton($('#setLoc'));
  $('#setPhone').addEventListener('click', () => setLayout('mobile'));
  $('#toAuto')?.addEventListener('click', () => setLayout(''));
  $$('[data-test]').forEach(b => b.addEventListener('click', async () => {
    const out = $(`[data-result="${b.dataset.test}"]`); out.textContent = 'Testing…'; out.style.color = '';
    try { const r = await api('/api/settings/test', { method: 'POST', body: { service: b.dataset.test } }); out.textContent = r.ok ? `Works: ${r.detail}` : `Failed: ${r.detail}`; out.style.color = r.ok ? 'var(--moss)' : 'var(--rorbu)'; }
    catch (e) { out.textContent = e.message; out.style.color = 'var(--rorbu)'; }
    loadUsage();
  }));

  const loadUsage = async () => {
    try { drawUsage($('#usage'), await api('/api/ai/usage')); } catch (e) { mount($('#usage'), html`<p class="quiet">${e.message}</p>`); }
  };
  $('#usageReset').addEventListener('click', async () => { if (!confirm('Reset the usage meter? This only clears the app’s own counter.')) return; await api('/api/ai/usage/reset', { method: 'POST' }); loadUsage(); });
  loadUsage();

  $('#recheck').addEventListener('click', () => drawStatus($('#status')));
  drawStatus($('#status'));
}

function drawUsage(el, u) {
  const c = u.current;
  const month = new Date(`${u.month}-01T12:00:00Z`).toLocaleString('en-GB', { month: 'long', year: 'numeric' });
  $('#usageSub').textContent = `${month}, estimated from list prices`;
  mount(el, html`<div class="usage-grid">
      <div><b>${c.usd < 0.01 && c.usd > 0 ? '<$0.01' : `$${c.usd.toFixed(2)}`}</b><span>estimated cost</span></div>
      <div><b>${c.tasks}</b><span>AI tasks</span></div>
      <div><b>${c.webSearches}</b><span>web searches</span></div>
      <div><b>${c.pageReads}</b><span>pages read</span></div>
    </div>
    <p class="small quiet">${kr(c.inputTokens)} tokens in, ${kr(c.outputTokens)} tokens out, ${c.toolCalls} data lookups. ${u.note}</p>
    ${u.recent.length ? html`<table class="usage-table" style="margin-top:10px"><thead><tr><th>Task</th><th>Model</th><th class="n">Searches</th><th class="n">Pages</th><th class="n">Cost</th></tr></thead><tbody>${u.recent.slice(0, 8).map(r => html`<tr><td>${FEATURE[r.feature] || r.feature}${r.ok === false ? html` <span class="pill bad">failed</span>` : ''}<span class="muted" style="display:block;font-size:12px">${new Date(r.at).toLocaleString('en-GB', { timeZone: 'Europe/Oslo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></td><td class="small">${r.model}</td><td class="n">${r.webSearches}</td><td class="n">${r.pageReads}</td><td class="n">${r.usd < 0.01 ? (r.usd > 0 ? '<1¢' : '—') : `$${r.usd.toFixed(2)}`}</td></tr>`)}</tbody></table>` : html`<p class="quiet small">No AI tasks yet this month.</p>`}`);
}

async function drawStatus(el) {
  try {
    const r = await api('/api/status');
    mount(el, html`${r.checks.map(c => html`<div><span class="dot ${c.ok ? 'ok' : 'bad'}"></span><span><b>${c.name}</b> <span class="quiet small">${c.detail}</span></span><span class="small quiet num">${c.ms} ms</span></div>`)}
      <div><span class="dot ${r.ai.enabled ? 'ok' : ''}"></span><span><b>AI model</b> <span class="quiet small">${r.ai.label}${r.ai.enabled ? `, ${r.ai.searchLabel}` : ''}</span></span><span></span></div>
      <div><span class="dot ${r.google ? 'ok' : ''}"></span><span><b>Google Maps</b> <span class="quiet small">${r.google ? 'key saved' : 'no key, using OpenStreetMap'}</span></span><span></span></div>
      <div><span class="dot ${r.serpapi ? 'ok' : ''}"></span><span><b>Live prices</b> <span class="quiet small">${r.serpapi ? 'SerpApi key saved' : 'no key, showing estimates'}</span></span><span></span></div>`);
  } catch (e) { mount(el, html`<p class="quiet">${e.message}</p>`); }
}


// ---------------------------------------------------------------- the hosted app
// Each visitor's settings live in their own browser and go with each request; the server keeps none.
const SITE = { anthropic: 'Claude', openai: 'OpenAI', xai: 'Grok' };
const OWN = ['anthropic', 'openai', 'xai', 'compatible'];
const maskKey = v => (!v ? '' : v.length <= 8 ? '••••' : `${v.slice(0, 4)}••••${v.slice(-4)}`);

async function renderHosted(main) {
  const [s, { destinations }] = await Promise.all([api('/api/settings'), cachedApi('/api/destinations')]);
  const mine = prefs(); const myKeys = mine.keys || {}; const myAI = mine.ai || {}; const myPrefs = mine.prefs || {};
  const sk = s.serverKeys || {};
  const siteAI = ['anthropic', 'openai', 'xai'].find(k => sk[k]) || null;
  const keyField = (name, label, ph, show) => html`<div class="field" ${show ? raw(`data-show="${show}"`) : ''}>
    <span>${label} ${myKeys[name] ? html`<span class="pill good">in this browser ${maskKey(myKeys[name])}</span> <button type="button" class="link-btn small" data-forget="${name}">Remove</button>` : sk[name] ? html`<span class="pill">the site has one</span>` : ''}</span>
    <input class="input" name="${name}" type="password" placeholder="${myKeys[name] ? 'Leave empty to keep' : ph}" autocomplete="off" aria-label="${label}"></div>`;
  const provider = myAI.provider || '';
  const web = myAI.webSearch || s.ai.webSearch || 'on', depth = myAI.depth || s.ai.depth || 'standard';
  mount(main, html`<div class="page">
    <div class="page-head"><div><h1 style="font-size:40px">Settings</h1><p>Everything works without keys. Your settings and any keys you add are kept in this browser only. They go with each request to this site’s server, which uses them for that request and stores nothing.</p></div></div><h2 class="sr">All settings</h2>
    <div class="settings-grid">
      <form class="panel form-stack" id="aiForm">
        <div><h3>AI model</h3><p class="sub" style="margin:0">${siteAI ? `This site comes with ${SITE[siteAI]}, paid for by its owner. Add your own key to use another model or your own account.` : 'This site has no AI key of its own. Add yours to get web research, guides, weather briefings, budgets and packing lists.'}</p></div>
        <label class="field"><span>Use</span><select class="input" name="provider">
          ${[['', siteAI ? `The site’s AI (${SITE[siteAI]})` : 'The built-in planner'], ['none', 'No AI (built-in planner)'], ['anthropic', 'My Anthropic Claude key'], ['openai', 'My OpenAI key'], ['xai', 'My xAI Grok key'], ['compatible', 'My OpenAI-compatible server']].filter(([v]) => !(v === 'none' && !siteAI)).map(([v, l]) => html`<option value="${v}" ${provider === v ? 'selected' : ''}>${l}</option>`)}</select></label>
        <label class="field" data-own><span>Model</span><input class="input" name="model" value="${OWN.includes(provider) ? myAI.model || '' : ''}" placeholder="${MODELS[provider] || ''}"></label>
        <p class="small quiet" id="hint"></p>
        <label class="field" data-show="compatible"><span>Server address (https, reachable from the internet)</span><input class="input" name="baseUrl" value="${myAI.baseUrl || ''}" placeholder="https://models.example.com/v1"></label>
        ${keyField('anthropic', 'Anthropic API key', 'sk-ant-…', 'anthropic')}
        ${keyField('openai', 'OpenAI API key', 'sk-…', 'openai')}
        ${keyField('xai', 'xAI API key', 'xai-…', 'xai')}
        ${keyField('compatible', 'Server key (if it needs one)', '', 'compatible')}
        <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-test="ai">Test</button><span class="small quiet" data-result="ai"></span></div>
      </form>

      <form class="panel form-stack" id="researchForm">
        <div><h3>AI research</h3><p class="sub" style="margin:0">How much the AI may look up for one task.${s.ai.ownAccount ? '' : ' With the site’s AI you can make research lighter than the owner’s setting, not deeper.'}</p></div>
        <div class="field"><span>Web search and page reading</span><div class="seg" id="webSeg">${[['on', 'On'], ['off', 'Off']].map(([v, l]) => html`<button type="button" data-web="${v}" aria-pressed="${web === v}">${l}</button>`)}</div></div>
        <div class="field"><span>Research depth</span><div class="seg" id="depthSeg">${DEPTHS.map(([v, l]) => html`<button type="button" data-depth="${v}" aria-pressed="${depth === v}">${l}</button>`)}</div><span class="small quiet" id="depthHint"></span></div>
        <div class="divider" style="margin:4px 0"></div>
        <p class="small quiet">Search for your own model server (optional): a Tavily or Brave Search key raises the free limit.</p>
        ${keyField('tavily', 'Tavily API key', 'tvly-…')}
        ${keyField('brave', 'Brave Search API key', 'Your Brave key')}
        <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-test="search">Test web search</button><span class="small quiet" data-result="search"></span></div>
      </form>

      <section class="panel"><div class="row" style="justify-content:space-between"><div><h3>AI usage in this browser</h3><p class="sub" style="margin:0" id="usageSub">This month, estimated from list prices</p></div><button class="btn small ghost" id="usageReset" type="button">${icon('refresh')}Reset</button></div>
        <div id="usage"></div></section>

      <section class="panel"><div class="row" style="justify-content:space-between"><div><h3>Connections</h3><p class="sub" style="margin:0">Free services, checked live from the site’s server</p></div><button class="btn small ghost" id="recheck" type="button">${icon('refresh')}Check again</button></div>
        <div class="status-list" id="status" style="margin-top:12px">${[1, 2, 3, 4, 5, 6, 7, 8].map(() => html`<div><span class="dot"></span><span class="skel" style="height:14px"></span><span></span></div>`)}</div></section>

      <form class="panel form-stack" id="mapForm">
        <div><h3>Google Maps and Places</h3><p class="sub" style="margin:0">${sk.googleMaps ? 'This site has a Google Maps key. ' : ''}Google’s map adds ratings and opening hours. Without a key the app uses OpenStreetMap.</p></div>
        ${keyField('googleMaps', 'Your Google Maps Platform key', 'AIza…')}
        <label class="field"><span>Map to show</span><select class="input" name="mapStyle">${[['auto', 'Google Maps when available, else OpenStreetMap'], ['osm', 'Always OpenStreetMap'], ['google', 'Google Maps']].map(([v, l]) => html`<option value="${v}" ${s.prefs.mapStyle === v ? 'selected' : ''}>${l}</option>`)}</select></label>
        <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-test="google">Test</button><span class="small quiet" data-result="google"></span></div>
      </form>

      <form class="panel form-stack" id="priceForm">
        <div><h3>Live hotel and flight prices</h3><p class="sub" style="margin:0">${sk.serpapi ? 'This site shows live prices from Google Hotels and Google Flights. ' : 'Prices from Google Hotels and Google Flights through SerpApi; the free plan gives 250 searches a month. '}Your own key is used instead when you add one.</p></div>
        ${keyField('serpapi', 'SerpApi key', 'Your SerpApi key')}
        <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-test="serpapi">Test</button><span class="small quiet" data-result="serpapi"></span></div>
      </form>

      <form class="panel form-stack" id="prefForm">
        <div><h3>Where trips start</h3><p class="sub" style="margin:0">Your current location, or any place you choose. It is kept in this browser. A starting place written in a request (“from Bergen”) wins.</p></div>
        <div class="field"><span>Trips start from</span><div id="setLoc"></div></div>
        <label class="field"><span>Home city (used when no location is set)</span><select class="input" name="homeCity">${destinations.map(d => html`<option value="${d.id}" ${(myPrefs.homeCity || s.prefs.homeCity) === d.id ? 'selected' : ''}>${d.name}</option>`)}</select></label>
        <div class="row"><button class="btn" type="submit">Save</button></div>
      </form>

      <section class="panel form-stack">
        <div><h3>This device</h3><p class="sub" style="margin:0">The site picks a layout for your screen: phones get the phone layout.</p></div>
        <div class="row"><button class="btn ghost" type="button" id="setPhone">${icon('mobile')}Use the phone layout</button>${document.cookie.includes('tw-ui=') ? html`<button class="btn ghost" type="button" id="toAuto">Pick automatically</button>` : ''}</div>
        ${state.health?.locked ? html`<div class="divider" style="margin:4px 0"></div><p class="small">${icon('lock')} This site asks for an access code. Yours is saved in this browser.</p><div class="row"><button class="btn ghost small" type="button" id="forgetCode">Forget the access code</button></div>` : ''}
        <div class="divider" style="margin:4px 0"></div>
        <p class="small quiet">Remove your keys, AI choice, location and usage meter from this browser. Your trips stay.</p>
        <div class="row"><button class="btn ghost small" type="button" id="clearAll">${icon('trash')}Clear my settings</button></div>
      </section>
    </div>
  </div>`);

  const showProvider = () => {
    const p = $('[name=provider]').value;
    $$('[data-show]').forEach(el => el.hidden = el.dataset.show !== p);
    $$('[data-own]').forEach(el => el.hidden = !OWN.includes(p));
    $('[name=model]').placeholder = MODELS[p] || '';
    $('#hint').textContent = OWN.includes(p) ? `${HINT[p] || ''} Your key stays in this browser and goes to the site’s server with each request over HTTPS.`
      : p === 'none' ? 'Requests are read by the built-in planner. It understands common requests and the places in the app.'
        : siteAI ? 'The site’s owner chose the model and pays for it.' : 'The built-in planner understands common requests without an AI model.';
  };
  $('[name=provider]').addEventListener('change', showProvider); showProvider();
  let webV = web, depthV = depth;
  const depthHint = () => { $('#depthHint').textContent = DEPTHS.find(d => d[0] === depthV)?.[2] || ''; };
  depthHint();
  $('#webSeg').addEventListener('click', e => { const b = e.target.closest('[data-web]'); if (!b) return; webV = b.dataset.web; $$('#webSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('#depthSeg').addEventListener('click', e => { const b = e.target.closest('[data-depth]'); if (!b) return; depthV = b.dataset.depth; $$('#depthSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); depthHint(); });

  const refresh = async msg => {
    try {
      [state.health, state.settings] = await Promise.all([api('/api/health'), api('/api/settings')]);
      renderRailFoot(); sessionStorage.removeItem('gmFailed');
      if (msg) toast(msg);
      const y = window.scrollY; await renderHosted(main); window.scrollTo({ top: y });
    } catch (e) { toast(e.message, 'bad'); }
  };
  const val = (f, n) => f.elements[n]?.value?.trim() || '';
  const typedKeys = (f, names) => Object.fromEntries(names.filter(n => val(f, n)).map(n => [n, val(f, n)]));
  $('#aiForm').addEventListener('submit', e => {
    e.preventDefault(); const f = e.target; const p = f.provider.value;
    const keys = typedKeys(f, OWN);
    if (['anthropic', 'openai', 'xai'].includes(p) && !keys[p] && !myKeys[p]) { toast('Add your key for this provider first.', 'bad'); f.elements[p]?.focus(); return; }
    if (p === 'compatible' && !/^https:\/\/[^\s/]+/.test(val(f, 'baseUrl'))) { toast('Use an https address that is reachable from the internet.', 'bad'); f.baseUrl.focus(); return; }
    updatePrefs({ ai: { provider: p, model: OWN.includes(p) ? val(f, 'model') : '', baseUrl: p === 'compatible' ? val(f, 'baseUrl') : '' }, keys });
    refresh('AI settings saved in this browser');
  });
  $('#researchForm').addEventListener('submit', e => { e.preventDefault(); updatePrefs({ ai: { webSearch: webV, depth: depthV }, keys: typedKeys(e.target, ['tavily', 'brave']) }); refresh('Research settings saved in this browser'); });
  $('#mapForm').addEventListener('submit', e => { e.preventDefault(); const f = e.target; updatePrefs({ keys: typedKeys(f, ['googleMaps']), prefs: { mapStyle: f.mapStyle.value } }); refresh('Map settings saved in this browser'); });
  $('#priceForm').addEventListener('submit', e => { e.preventDefault(); const k = typedKeys(e.target, ['serpapi']); if (!k.serpapi) return; updatePrefs({ keys: k }); refresh('Price key saved in this browser'); });
  $('#prefForm').addEventListener('submit', e => { e.preventDefault(); updatePrefs({ prefs: { homeCity: e.target.homeCity.value } }); loadLocation(true).catch(() => {}); refresh('Saved in this browser'); });
  $$('[data-forget]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.forget; const patch = { keys: { [k]: '' } };
    if (prefs().ai?.provider === k) patch.ai = { provider: '', model: '', baseUrl: '' };
    updatePrefs(patch); refresh('Key removed from this browser');
  }));
  locationButton($('#setLoc'));
  $$('[data-test]').forEach(b => b.addEventListener('click', async () => {
    const out = $(`[data-result="${b.dataset.test}"]`); out.textContent = 'Testing…'; out.style.color = '';
    try { const r = await api('/api/settings/test', { method: 'POST', body: { service: b.dataset.test } }); out.textContent = r.ok ? `Works: ${r.detail}` : `Failed: ${r.detail}`; out.style.color = r.ok ? 'var(--moss)' : 'var(--rorbu)'; }
    catch (e) { out.textContent = e.message; out.style.color = 'var(--rorbu)'; }
    drawUsage($('#usage'), usageSummary());
  }));
  drawUsage($('#usage'), usageSummary());
  $('#usageReset').addEventListener('click', () => { if (confirm('Reset the usage meter in this browser?')) drawUsage($('#usage'), resetUsage()); });
  $('#recheck').addEventListener('click', () => drawStatus($('#status')));
  drawStatus($('#status'));
  $('#setPhone').addEventListener('click', () => setLayout('mobile'));
  $('#toAuto')?.addEventListener('click', () => setLayout(''));
  $('#forgetCode')?.addEventListener('click', () => { if (!confirm('Forget the access code? You will need it again to use the site.')) return; updatePrefs({ access: '' }); location.reload(); });
  $('#clearAll').addEventListener('click', () => {
    if (!confirm('Remove your keys, AI choice, location and usage meter from this browser?')) return;
    const keep = prefs().access; writePrefs(keep ? { access: keep } : {}); resetUsage(); location.reload();
  });
}
