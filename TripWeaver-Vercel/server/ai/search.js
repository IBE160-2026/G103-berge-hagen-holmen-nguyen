'use strict';
// Web search for models that cannot search by themselves (local models, or when the provider's
// own search is unavailable). Tavily works without a key at a low rate; a Tavily or Brave key
// raises the limit, and a SerpApi key can be used for Google results.
const settings = require('../lib/settings');
const { cached } = require('../lib/cache');

async function post(url, body, headers, timeout = 20000) {
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctrl.signal });
    const text = await res.text();
    let j = null; try { j = JSON.parse(text); } catch {}
    if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}${j?.detail?.error || j?.error ? ': ' + (j.detail?.error || j.error) : ''}`);
    return j;
  } catch (e) { throw e.name === 'AbortError' ? new Error('Search did not answer in time') : e; }
  finally { clearTimeout(timer); }
}
async function get(url, headers, timeout = 20000) {
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json', ...headers }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
    return await res.json();
  } catch (e) { throw e.name === 'AbortError' ? new Error('Search did not answer in time') : e; }
  finally { clearTimeout(timer); }
}

const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

async function tavily(query, max) {
  const key = settings.get().keys.tavily;
  const headers = key ? { Authorization: `Bearer ${key}` } : { 'X-Tavily-Access-Mode': 'keyless' };
  const j = await post('https://api.tavily.com/search', { query, max_results: max, search_depth: 'basic', include_answer: false }, headers);
  return { backend: key ? 'tavily' : 'tavily-keyless', source: 'Tavily', results: (j.results || []).map(r => ({ title: clip(r.title, 140), url: r.url, snippet: clip(r.content, 700), published: r.published_date || undefined })) };
}
async function brave(query, max) {
  const key = settings.get().keys.brave;
  const j = await get(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${max}&country=NO&search_lang=en&text_decorations=false`, { 'X-Subscription-Token': key });
  return { backend: 'brave', source: 'Brave Search', results: (j.web?.results || []).slice(0, max).map(r => ({ title: clip(r.title, 140), url: r.url, snippet: clip([r.description, ...(r.extra_snippets || [])].join(' '), 700), published: r.page_age || undefined })) };
}
async function serp(query, max) {
  const key = settings.get().keys.serpapi;
  const j = await get(`https://serpapi.com/search.json?engine=google&q=${encodeURIComponent(query)}&gl=no&hl=en&num=${max}&api_key=${encodeURIComponent(key)}`);
  return { backend: 'serpapi', source: 'Google via SerpApi', results: (j.organic_results || []).slice(0, max).map(r => ({ title: clip(r.title, 140), url: r.link, snippet: clip(r.snippet, 700), published: r.date || undefined })) };
}

function order() {
  const s = settings.get();
  const want = s.ai.searchBackend || 'auto';
  const list = [];
  if (want === 'brave' && s.keys.brave) list.push(brave);
  if (want === 'serpapi' && s.keys.serpapi) list.push(serp);
  if (s.keys.tavily) list.push(tavily);
  if (s.keys.brave && !list.includes(brave)) list.push(brave);
  if (!list.includes(tavily)) list.push(tavily); // keyless
  return list;
}

async function search(query, { max = 6 } = {}) {
  const q = clip(query, 300);
  if (q.length < 2) throw new Error('Empty search');
  max = Math.max(1, Math.min(10, Number(max) || 6));
  return cached('websearch', `${q}|${max}`, 6 * 3600e3, async () => {
    let lastErr;
    for (const fn of order()) {
      try { const r = await fn(q, max); if (r.results.length || fn === tavily) return { query: q, ...r }; }
      catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('No search service answered');
  });
}

function describe() {
  const s = settings.get();
  return s.keys.tavily ? 'Tavily (your key)' : s.keys.brave ? 'Brave Search (your key)' : 'Tavily (no key, low rate)';
}

module.exports = { search, describe };
