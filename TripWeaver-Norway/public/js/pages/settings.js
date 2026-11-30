// Settings: live service checks, optional keys (AI model, Google Maps, live prices) and preferences.
import { api, cachedApi } from '../api.js';
import { html, mount, $, $$, toast } from '../ui.js';
import { icon } from '../icons.js';
import { state } from '../state.js';
import { renderRailFoot } from '../app.js';

const MODELS = { anthropic: 'claude-sonnet-5-5', openai: 'gpt-6.2-sol', compatible: 'local-model' };

export async function render(main) {
  const [s, { destinations }] = await Promise.all([api('/api/settings'), cachedApi('/api/destinations')]);
  const k = s.keys;
  mount(main, html`<div class="page">
    <div class="page-head"><div><h1 style="font-size:40px">Settings</h1><p>Everything works without keys. Keys add AI planning, Google Maps and live prices. They are saved only on this PC, in config/settings.json.</p></div></div>
    <div class="settings-grid">
      <section class="panel"><div class="row" style="justify-content:space-between"><div><h3>Connections</h3><p class="sub" style="margin:0">Free services checked live from this PC</p></div><button class="btn small ghost" id="recheck" type="button">${icon('refresh')}Check again</button></div>
        <div class="status-list" id="status" style="margin-top:12px">${[1, 2, 3, 4, 5, 6, 7, 8].map(() => html`<div><span class="dot"></span><span class="skel" style="height:14px"></span><span></span></div>`)}</div></section>

      <form class="panel form-stack" id="aiForm">
        <div><h3>AI model</h3><p class="sub" style="margin:0">Reads free-text requests and chat edits. Without it, the built-in planner understands common requests.</p></div>
        <label class="field"><span>Provider</span><select class="input" name="provider">
          ${[['none', 'None (built-in planner)'], ['anthropic', 'Anthropic Claude'], ['openai', 'OpenAI'], ['compatible', 'Local or OpenAI-compatible server (LM Studio, Ollama…)']].map(([v, l]) => html`<option value="${v}" ${s.ai.provider === v ? 'selected' : ''}>${l}</option>`)}</select></label>
        <label class="field"><span>Model</span><input class="input" name="model" value="${s.ai.model}" placeholder="${MODELS[s.ai.provider] || 'claude-sonnet-5-5'}"></label>
        <label class="field" data-show="compatible"><span>Server address</span><input class="input" name="baseUrl" value="${s.ai.baseUrl}" placeholder="http://localhost:1234/v1"></label>
        <label class="field" data-show="anthropic"><span>Anthropic API key ${k.anthropic.set ? html`<span class="pill good">saved ${k.anthropic.masked}</span>` : ''}</span><input class="input" name="anthropic" type="password" placeholder="${k.anthropic.set ? 'Leave empty to keep' : 'sk-ant-…'}" autocomplete="off"></label>
        <label class="field" data-show="openai"><span>OpenAI API key ${k.openai.set ? html`<span class="pill good">saved ${k.openai.masked}</span>` : ''}</span><input class="input" name="openai" type="password" placeholder="${k.openai.set ? 'Leave empty to keep' : 'sk-…'}" autocomplete="off"></label>
        <label class="field" data-show="compatible"><span>Server key (if it needs one) ${k.compatible.set ? html`<span class="pill good">saved</span>` : ''}</span><input class="input" name="compatible" type="password" autocomplete="off"></label>
        <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-test="ai">Test</button><span class="small quiet" data-result="ai"></span></div>
      </form>

      <form class="panel form-stack" id="mapForm">
        <div><h3>Google Maps and Places</h3><p class="sub" style="margin:0">Adds Google’s map, ratings and opening hours. If the key is missing or rejected, the app uses OpenStreetMap.</p></div>
        <label class="field"><span>Google Maps Platform key ${k.googleMaps.set ? html`<span class="pill good">saved ${k.googleMaps.masked}</span>` : ''}</span><input class="input" name="googleMaps" type="password" placeholder="${k.googleMaps.set ? 'Leave empty to keep' : 'AIza…'}" autocomplete="off"></label>
        <label class="field"><span>Map to show</span><select class="input" name="mapStyle">${[['auto', 'Google Maps when available, else OpenStreetMap'], ['osm', 'Always OpenStreetMap'], ['google', 'Google Maps']].map(([v, l]) => html`<option value="${v}" ${s.prefs.mapStyle === v ? 'selected' : ''}>${l}</option>`)}</select></label>
        <p class="small quiet">Enable “Maps JavaScript API” and “Places API (New)” for the key in Google Cloud.</p>
        <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-test="google">Test</button><span class="small quiet" data-result="google"></span></div>
      </form>

      <form class="panel form-stack" id="priceForm">
        <div><h3>Live hotel and flight prices</h3><p class="sub" style="margin:0">Prices from Google Hotels and Google Flights through SerpApi. The free plan gives 250 searches a month; results are cached for 6 hours.</p></div>
        <label class="field"><span>SerpApi key ${k.serpapi.set ? html`<span class="pill good">saved ${k.serpapi.masked}</span>` : ''}</span><input class="input" name="serpapi" type="password" placeholder="${k.serpapi.set ? 'Leave empty to keep' : 'Your SerpApi key'}" autocomplete="off"></label>
        <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-test="serpapi">Test</button><span class="small quiet" data-result="serpapi"></span></div>
      </form>

      <form class="panel form-stack" id="prefForm">
        <div><h3>Preferences</h3><p class="sub" style="margin:0">Where your trips start and end, and how the app identifies itself to free data services.</p></div>
        <label class="field"><span>Home city</span><select class="input" name="homeCity">${destinations.map(d => html`<option value="${d.id}" ${s.prefs.homeCity === d.id ? 'selected' : ''}>${d.name}</option>`)}</select></label>
        <label class="field"><span>Contact email (optional)</span><input class="input" name="contactEmail" type="email" value="${s.prefs.contactEmail}" placeholder="you@example.com"></label>
        <p class="small quiet">MET Norway and Wikimedia ask apps to include a contact. It is sent only in the request header to those services.</p>
        <div class="row"><button class="btn" type="submit">Save</button></div>
      </form>
    </div>
  </div>`);

  const showProvider = () => { const p = $('[name=provider]').value; $$('[data-show]').forEach(el => el.hidden = el.dataset.show !== p); $('[name=model]').placeholder = MODELS[p] || ''; };
  $('[name=provider]').addEventListener('change', showProvider); showProvider();

  const save = async (patch, msg) => {
    try {
      state.settings = await api('/api/settings', { method: 'POST', body: patch });
      state.health = await api('/api/health'); renderRailFoot();
      sessionStorage.removeItem('gmFailed');
      toast(msg);
    } catch (e) { toast(e.message, 'bad'); }
  };
  const val = (f, n) => f.elements[n]?.value?.trim() || '';
  $('#aiForm').addEventListener('submit', e => { e.preventDefault(); const f = e.target; const keys = {}; for (const n of ['anthropic', 'openai', 'compatible']) if (val(f, n)) keys[n] = val(f, n); save({ ai: { provider: f.provider.value, model: val(f, 'model'), baseUrl: val(f, 'baseUrl') }, keys }, 'AI settings saved'); });
  $('#mapForm').addEventListener('submit', e => { e.preventDefault(); const f = e.target; save({ keys: val(f, 'googleMaps') ? { googleMaps: val(f, 'googleMaps') } : {}, prefs: { mapStyle: f.mapStyle.value } }, 'Map settings saved'); });
  $('#priceForm').addEventListener('submit', e => { e.preventDefault(); const f = e.target; if (val(f, 'serpapi')) save({ keys: { serpapi: val(f, 'serpapi') } }, 'Price key saved'); });
  $('#prefForm').addEventListener('submit', e => { e.preventDefault(); const f = e.target; save({ prefs: { homeCity: f.homeCity.value, contactEmail: val(f, 'contactEmail') } }, 'Preferences saved'); });
  $$('[data-test]').forEach(b => b.addEventListener('click', async () => {
    const out = $(`[data-result="${b.dataset.test}"]`); out.textContent = 'Testing…';
    try { const r = await api('/api/settings/test', { method: 'POST', body: { service: b.dataset.test } }); out.textContent = r.ok ? `Works: ${r.detail}` : `Failed: ${r.detail}`; out.style.color = r.ok ? 'var(--moss)' : 'var(--rorbu)'; }
    catch (e) { out.textContent = e.message; out.style.color = 'var(--rorbu)'; }
  }));

  const loadStatus = async () => {
    try {
      const r = await api('/api/status');
      mount($('#status'), html`${r.checks.map(c => html`<div><span class="dot ${c.ok ? 'ok' : 'bad'}"></span><span><b>${c.name}</b> <span class="quiet small">${c.detail}</span></span><span class="small quiet num">${c.ms} ms</span></div>`)}
        <div><span class="dot ${r.ai.enabled ? 'ok' : ''}"></span><span><b>AI model</b> <span class="quiet small">${r.ai.label}</span></span><span></span></div>
        <div><span class="dot ${r.google ? 'ok' : ''}"></span><span><b>Google Maps</b> <span class="quiet small">${r.google ? 'key saved' : 'no key, using OpenStreetMap'}</span></span><span></span></div>
        <div><span class="dot ${r.serpapi ? 'ok' : ''}"></span><span><b>Live prices</b> <span class="quiet small">${r.serpapi ? 'SerpApi key saved' : 'no key, showing estimates'}</span></span><span></span></div>`);
    } catch (e) { mount($('#status'), html`<p class="quiet">${e.message}</p>`); }
  };
  $('#recheck').addEventListener('click', loadStatus);
  loadStatus();
}
