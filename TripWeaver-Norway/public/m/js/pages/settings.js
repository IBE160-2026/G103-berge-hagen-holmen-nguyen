// Settings (phone). On the hosted site everything is kept in this browser and goes with each request;
// in the Windows app it is saved on the PC, as on the desktop layout.
import { api, cachedApi } from '/js/api.js';
import { html, raw, mount, $, $$, toast, kr } from '/js/ui.js';
import { icon } from '/js/icons.js';
import { state } from '/js/state.js';
import { prefs, updatePrefs, writePrefs, usageSummary, resetUsage } from '/js/clientprefs.js';
import { setLayout } from '/js/layout.js';
import { loadLocation, placeText } from '/js/location.js';
import { openWhere } from '../where.js';
import { topBar } from '../kit.js';

const MODELS = { anthropic: 'claude-sonnet-5-5', openai: 'gpt-6.2-sol', xai: 'grok-4.3', compatible: 'local-model' };
const SITE = { anthropic: 'Claude', openai: 'OpenAI', xai: 'Grok' };
const OWN = ['anthropic', 'openai', 'xai', 'compatible'];
const DEPTHS = [['light', 'Light', 'Up to 3 searches and 4 pages per task.'], ['standard', 'Standard', 'Up to 10 searches and 12 pages.'], ['deep', 'Deep', 'Up to 25 searches and 30 pages. Slower and dearer.']];
const mask = v => (!v ? '' : v.length <= 8 ? '••••' : `${v.slice(0, 4)}••••${v.slice(-4)}`);

export async function render(page) {
  const hosted = state.health?.mode === 'hosted';
  const [s, { destinations }, loc] = await Promise.all([api('/api/settings'), cachedApi('/api/destinations'), loadLocation().then(r => r.location).catch(() => null)]);
  const mine = prefs(); const myKeys = mine.keys || {}; const myAI = mine.ai || {};
  const sk = s.serverKeys || {};
  const siteAI = hosted ? ['anthropic', 'openai', 'xai'].find(k => sk[k]) || null : null;
  const keyState = n => (hosted ? (myKeys[n] ? `In this browser: ${mask(myKeys[n])}` : sk[n] ? 'The site has one' : '') : (s.keys[n]?.set ? `Saved: ${s.keys[n].masked}` : ''));
  const keyField = (n, label, ph, show) => html`<div class="field m-key" ${show ? raw(`data-show="${show}"`) : ''}><span>${label}${keyState(n) ? html` <span class="pill ${hosted && !myKeys[n] ? '' : 'good'}">${keyState(n)}</span>` : ''}${hosted && myKeys[n] ? html` <button type="button" class="link-btn small" data-forget="${n}">Remove</button>` : ''}</span>
    <input class="input" name="${n}" type="password" placeholder="${keyState(n) ? 'Leave empty to keep' : ph}" autocomplete="off" aria-label="${label}"></div>`;
  const provider = hosted ? myAI.provider || '' : s.ai.provider;
  const providers = hosted
    ? [['', siteAI ? `The site’s AI (${SITE[siteAI]})` : 'The built-in planner'], ...(siteAI ? [['none', 'No AI (built-in planner)']] : []), ['anthropic', 'My Anthropic Claude key'], ['openai', 'My OpenAI key'], ['xai', 'My xAI Grok key'], ['compatible', 'My OpenAI-compatible server']]
    : [['none', 'None (built-in planner)'], ['anthropic', 'Anthropic Claude'], ['openai', 'OpenAI'], ['xai', 'xAI Grok'], ['compatible', 'Local or OpenAI-compatible server']];
  let web = (hosted ? myAI.webSearch : null) || s.ai.webSearch || 'on', depth = (hosted ? myAI.depth : null) || s.ai.depth || 'standard';

  mount(page, html`${topBar({ title: 'Settings', back: '#/more' })}
    <p class="m-note" style="margin:4px var(--gut) 0">${hosted ? 'Your settings and keys are kept in this browser only. They go with each request to this site’s server, which uses them for that request and stores nothing.' : 'Saved on this PC, in config/settings.json.'}</p>

    <p class="m-group-label">AI model</p>
    <form class="m-sec m-card m-pad m-form" id="aiForm" style="margin:0 var(--gut)">
      ${hosted ? html`<p class="small quiet">${siteAI ? `This site comes with ${SITE[siteAI]}, paid for by its owner. Add your own key to use another model or your own account.` : 'This site has no AI key of its own. Add yours for web research, guides and briefings.'}</p>` : ''}
      <label class="field"><span>${hosted ? 'Use' : 'Provider'}</span><select class="input" name="provider">${providers.map(([v, l]) => html`<option value="${v}" ${provider === v ? 'selected' : ''}>${l}</option>`)}</select></label>
      <label class="field" data-model><span>Model</span><input class="input" name="model" value="${hosted ? (OWN.includes(provider) ? myAI.model || '' : '') : s.ai.model}" placeholder="${MODELS[provider] || ''}" autocapitalize="off"></label>
      <label class="field" data-show="compatible"><span>Server address${hosted ? ' (https)' : ''}</span><input class="input" name="baseUrl" value="${hosted ? myAI.baseUrl || '' : s.ai.baseUrl}" placeholder="${hosted ? 'https://models.example.com/v1' : 'http://localhost:1234/v1'}" autocapitalize="off" inputmode="url"></label>
      ${keyField('anthropic', 'Anthropic API key', 'sk-ant-…', 'anthropic')}${keyField('openai', 'OpenAI API key', 'sk-…', 'openai')}${keyField('xai', 'xAI API key', 'xai-…', 'xai')}${keyField('compatible', 'Server key (if it needs one)', '', 'compatible')}
      <div class="row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-test="ai">Test</button></div><p class="small quiet" data-result="ai"></p>
    </form>

    <p class="m-group-label">AI research</p>
    <div class="m-sec m-card m-pad m-form" style="margin:0 var(--gut)">
      <label class="m-research" style="margin:0;padding:0;border:0"><span><b>Web search and page reading</b><small>Lets the AI search the web and read operators’ pages.</small></span><span class="m-switch"><input type="checkbox" id="web" ${web === 'on' ? raw('checked') : ''}><i></i></span></label>
      <div class="field"><span>Research depth</span><div class="seg" id="depth" style="display:grid;grid-template-columns:repeat(3,1fr)">${DEPTHS.map(([v, l]) => html`<button type="button" data-depth="${v}" aria-pressed="${depth === v}">${l}</button>`)}</div><span class="small quiet" id="depthHint">${DEPTHS.find(d => d[0] === depth)?.[2]}</span></div>
      ${hosted && !s.ai.ownAccount ? html`<p class="small quiet">With the site’s AI, research can be lighter than the owner’s setting, not deeper.</p>` : ''}
    </div>

    <p class="m-group-label">Trips</p>
    <div class="m-sec" style="margin-top:0"><div class="m-list">
      <button type="button" class="m-row" id="where"><span class="ic">${icon(loc?.source === 'device' ? 'locate' : 'pin')}</span><span><b>Where trips start</b><small>${loc ? placeText(loc) : 'Not set'}</small></span><span class="end">${icon('chevron')}</span></button>
      <label class="m-row" style="cursor:default"><span class="ic">${icon('home')}</span><span><b>Home city</b><small>Used when no location is set</small></span><select class="input" id="homeCity" style="width:auto;max-width:150px">${destinations.map(d => html`<option value="${d.id}" ${((hosted ? mine.prefs?.homeCity : null) || s.prefs.homeCity) === d.id ? 'selected' : ''}>${d.name}</option>`)}</select></label>
    </div></div>

    <p class="m-group-label">Maps and live prices</p>
    <form class="m-sec m-card m-pad m-form" id="keysForm" style="margin:0 var(--gut)">
      <label class="field"><span>Map</span><select class="input" name="mapStyle">${[['auto', 'Google Maps when available'], ['osm', 'Always OpenStreetMap'], ['google', 'Google Maps']].map(([v, l]) => html`<option value="${v}" ${s.prefs.mapStyle === v ? 'selected' : ''}>${l}</option>`)}</select></label>
      ${keyField('googleMaps', 'Google Maps Platform key', 'AIza…')}
      ${keyField('serpapi', 'SerpApi key (live hotel and flight prices)', 'Your SerpApi key')}
      ${keyField('tavily', 'Tavily key (search for local models)', 'tvly-…')}
      <button class="btn" type="submit">Save</button>
    </form>

    <p class="m-group-label" id="usageLabel">AI usage${hosted ? ' in this browser' : ''}</p>
    <div class="m-sec m-card m-pad" style="margin:0 var(--gut)" id="usage"><div class="skel" style="height:80px"></div></div>

    <p class="m-group-label">Connections</p>
    <div class="m-sec" style="margin-top:0"><div class="m-list" id="status"><div class="skel" style="height:200px;border-radius:0"></div></div></div>

    <p class="m-group-label">This device</p>
    <div class="m-sec" style="margin-top:0"><div class="m-list">
      <button type="button" class="m-row" id="desk"><span class="ic">${icon('monitor')}</span><span><b>Use the desktop layout</b><small>For tablets and large screens</small></span><span class="end">${icon('chevron')}</span></button>
      ${document.cookie.includes('tw-ui=') ? html`<button type="button" class="m-row" id="auto"><span class="ic">${icon('mobile')}</span><span><b>Pick the layout automatically</b><small>Phones get this layout, other screens the desktop one</small></span><span class="end">${icon('chevron')}</span></button>` : ''}
      ${hosted && state.health?.locked ? html`<button type="button" class="m-row" id="forget"><span class="ic">${icon('lock')}</span><span><b>Forget the access code</b><small>You will need it again to use the site</small></span><span></span></button>` : ''}
      ${hosted ? html`<button type="button" class="m-row" id="clear"><span class="ic" style="background:var(--rorbu-wash);color:var(--rorbu)">${icon('trash')}</span><span><b>Clear my settings</b><small>Keys, AI choice, location and usage meter. Trips stay.</small></span><span></span></button>` : ''}
    </div></div>`);

  const showProvider = () => {
    const p = $('[name=provider]', page).value;
    $$('[data-show]', page).forEach(el => el.hidden = el.dataset.show !== p);
    $('[data-model]', page).hidden = hosted ? !OWN.includes(p) : p === 'none';
    $('[name=model]', page).placeholder = MODELS[p] || '';
  };
  $('[name=provider]', page).addEventListener('change', showProvider); showProvider();
  const val = (f, n) => f.elements[n]?.value?.trim() || '';
  const typed = (f, names) => Object.fromEntries(names.filter(n => val(f, n)).map(n => [n, val(f, n)]));
  const save = async (patch, msg) => {
    try {
      if (hosted) updatePrefs(patch); else await api('/api/settings', { method: 'POST', body: patch });
      [state.health, state.settings] = await Promise.all([api('/api/health'), api('/api/settings')]);
      sessionStorage.removeItem('gmFailed');
      if (msg) toast(msg);
      const y = window.scrollY; await render(page); window.scrollTo({ top: y });
    } catch (e) { toast(e.message, 'bad'); }
  };
  const where = hosted ? ' in this browser' : '';
  $('#aiForm', page).addEventListener('submit', e => {
    e.preventDefault(); const f = e.target; const p = f.provider.value; const keys = typed(f, OWN);
    if (hosted && ['anthropic', 'openai', 'xai'].includes(p) && !keys[p] && !myKeys[p]) { toast('Add your key for this provider first.', 'bad'); return; }
    if (hosted && p === 'compatible' && !/^https:\/\/[^\s/]+/.test(val(f, 'baseUrl'))) { toast('Use an https address that is reachable from the internet.', 'bad'); return; }
    const ai = hosted ? { provider: p, model: OWN.includes(p) ? val(f, 'model') : '', baseUrl: p === 'compatible' ? val(f, 'baseUrl') : '' } : { provider: p, model: val(f, 'model'), baseUrl: val(f, 'baseUrl') };
    save({ ai, keys }, `AI settings saved${where}`);
  });
  $('#web', page).addEventListener('change', e => { web = e.target.checked ? 'on' : 'off'; save({ ai: { webSearch: web } }, `Web research ${web === 'on' ? 'on' : 'off'}`); });
  $('#depth', page).addEventListener('click', e => { const b = e.target.closest('[data-depth]'); if (!b) return; depth = b.dataset.depth; save({ ai: { depth } }, `Research depth: ${b.textContent}`); });
  $('#keysForm', page).addEventListener('submit', e => { e.preventDefault(); const f = e.target; save({ keys: typed(f, ['googleMaps', 'serpapi', 'tavily']), prefs: { mapStyle: f.mapStyle.value } }, `Saved${where}`); });
  $('#homeCity', page).addEventListener('change', e => save({ prefs: { homeCity: e.target.value } }, `Home city saved${where}`).then(() => loadLocation(true).catch(() => {})));
  $$('[data-forget]', page).forEach(b => b.addEventListener('click', () => { const k = b.dataset.forget; const patch = { keys: { [k]: '' } }; if (prefs().ai?.provider === k) patch.ai = { provider: '', model: '', baseUrl: '' }; save(patch, 'Key removed from this browser'); }));
  $('#where', page).addEventListener('click', openWhere);
  $$('[data-test]', page).forEach(b => b.addEventListener('click', async () => {
    const out = $(`[data-result="${b.dataset.test}"]`, page); out.textContent = 'Testing…'; out.style.color = '';
    try { const r = await api('/api/settings/test', { method: 'POST', body: { service: b.dataset.test } }); out.textContent = r.ok ? `Works: ${r.detail}` : `Failed: ${r.detail}`; out.style.color = r.ok ? 'var(--moss)' : 'var(--rorbu)'; }
    catch (e) { out.textContent = e.message; out.style.color = 'var(--rorbu)'; }
  }));
  $('#desk', page).addEventListener('click', () => setLayout('desktop'));
  $('#auto', page)?.addEventListener('click', () => setLayout(''));
  $('#forget', page)?.addEventListener('click', () => { if (confirm('Forget the access code? You will need it again to use the site.')) { updatePrefs({ access: '' }); location.reload(); } });
  $('#clear', page)?.addEventListener('click', () => { if (!confirm('Remove your keys, AI choice, location and usage meter from this browser?')) return; const keep = prefs().access; writePrefs(keep ? { access: keep } : {}); resetUsage(); location.reload(); });

  // usage and connections
  const drawUsage = u => {
    const c = u.current;
    mount($('#usage', page), html`<div class="m-progress" style="margin:0 0 8px"><div><b>${c.usd < 0.01 && c.usd > 0 ? '<$0.01' : `$${c.usd.toFixed(2)}`}</b><span>estimated</span></div><div><b>${c.tasks}</b><span>AI tasks</span></div><div><b>${c.webSearches}</b><span>searches</span></div></div>
      <p class="small quiet">${new Date(`${u.month}-01T12:00:00Z`).toLocaleString('en-GB', { month: 'long', year: 'numeric' })}: ${kr(c.inputTokens)} tokens in, ${kr(c.outputTokens)} out, ${c.pageReads} pages read. ${u.note}</p>
      <button type="button" class="btn ghost small" id="uReset" style="margin-top:10px">${icon('refresh')}Reset</button>`);
    $('#uReset', page).addEventListener('click', async () => { if (!confirm('Reset the usage meter?')) return; drawUsage(hosted ? resetUsage() : await api('/api/ai/usage/reset', { method: 'POST' })); });
  };
  if (hosted) drawUsage(usageSummary()); else api('/api/ai/usage').then(drawUsage).catch(e => mount($('#usage', page), html`<p class="quiet small">${e.message}</p>`));
  api('/api/status').then(r => mount($('#status', page), html`${r.checks.map(c => html`<div class="m-row" style="cursor:default;min-height:48px"><span class="dot ${c.ok ? 'ok' : 'bad'}" style="width:10px;height:10px;border-radius:50%;background:${c.ok ? 'var(--moss)' : 'var(--rorbu)'}"></span><span><b style="font-size:15px">${c.name}</b><small>${c.detail}</small></span><span class="end num">${c.ms} ms</span></div>`)}`))
    .catch(e => mount($('#status', page), html`<p class="quiet small" style="padding:14px">${e.message}</p>`));
}
