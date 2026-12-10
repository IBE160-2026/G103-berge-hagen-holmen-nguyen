'use strict';
// The AI agent: gives the model a task, lets it call tools (web search, page reading and the
// app's own data services) for as many rounds as the research depth allows, and returns its
// final answer with the sources it used. Works with three wire formats:
// Claude Messages API, the Responses API (OpenAI and xAI Grok) and Chat Completions (local servers).
const { request } = require('../lib/http');
const context = require('../lib/context');
const U = require('../lib/util');
const cfg = require('./config');
const usage = require('./usage');
const { T } = require('./tools');
const { extractJSON } = require('./json');

const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return String(u || ''); } };
const desc = t => (typeof t.description === 'function' ? t.description() : t.description);

// Model servers the hosted app may call without checks: the providers' own, and any the owner set.
const TRUSTED = () => ['https://api.anthropic.com', 'https://api.openai.com', 'https://api.x.ai', process.env.ANTHROPIC_BASE_URL, process.env.OPENAI_BASE_URL, process.env.XAI_BASE_URL, process.env.LOCAL_LLM_BASE_URL]
  .filter(Boolean).map(u => String(u).trim().replace(/\/+$/, ''));
async function call(url, { headers = {}, body, timeout = 600000, service }) {
  // Hosted, a visitor may point the app at their own model server: only public https addresses.
  const untrusted = require('../lib/paths').HOSTED && !TRUSTED().some(t => url === t || url.startsWith(t + '/'));
  if (untrusted) {
    if (!/^https:\/\//.test(url)) throw new Error('On the hosted app, a model server must use an https address that is reachable from the internet.');
    await require('./fetcher').assertPublic(new URL(url));
  }
  const res = await request(url, { method: 'POST', service, timeout, retries: 1, redirect: untrusted ? 'error' : 'follow', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const text = await res.text();
  let j = null; try { j = JSON.parse(text); } catch {}
  if (!res.ok) {
    const m = j?.error?.message || j?.error || j?.message || text.slice(0, 400);
    const e = new Error(`${service} answered ${res.status}: ${typeof m === 'string' ? m : JSON.stringify(m)}`.slice(0, 600));
    e.status = res.status; throw e;
  }
  if (!j) throw new Error(`${service} sent a reply that is not JSON`);
  return j;
}

// Request fields a provider may not know. When one is refused by name (xAI answers
// "Argument not supported: …"), the request goes again without it, and later rounds leave it out.
const OPTIONAL = ['max_turns', 'max_tool_calls', 'prompt_cache_key', 'parallel_tool_calls', 'tool_choice', 'include', 'store', 'text'];
async function callFlexible(url, opts, dropped = new Set()) {
  const body = { ...opts.body };
  for (const k of dropped) delete body[k];
  for (let attempt = 0; ; attempt++) {
    try { return await call(url, { ...opts, body }); }
    catch (e) {
      const k = e.status === 400 && attempt < 3 && OPTIONAL.find(f => f in body && new RegExp(`\\b${f}\\b`).test(e.message));
      if (!k) throw e;
      dropped.add(k); delete body[k];
    }
  }
}

// ---------------------------------------------------------------- time
// Hosted on Vercel, a request has a fixed time to run (context.timeLeft). A task keeps part of it for
// the work that follows (reserveMs), asks for its final answer while there is still time to write it
// (answerMs), and no model call may run past the time that is left. The Windows app has no limit.
const MIN_CALL_MS = 15000;
const outOfTime = round => Object.assign(new Error('There was not enough time left on the hosted app to finish this AI task.'), { outOfTime: true, round });
function timing(ctx, round) {
  const left = ctx.timeLeft();
  if (left < MIN_CALL_MS) throw outOfTime(round);
  return { last: round >= ctx.limits.rounds || left < ctx.answerMs, timeout: Math.min(600000, left) };
}
// after a tool round: is the next model turn the last one?
const lastNext = (ctx, round) => round >= ctx.limits.rounds - 1 || ctx.timeLeft() < ctx.answerMs;
const LAST_ROUND = 'That was the last tool round for this task. Give your final answer now.';
const ANSWER_NOW = 'Please give your final answer now, as the JSON object.';

// ---------------------------------------------------------------- run context
function makeCtx({ emit = () => {}, limits, tripFull }) {
  const sources = new Map(), searched = new Map(), dataSet = new Set();
  let n = 0;
  return {
    limits, tripFull, emit, sources, searched, dataSet, truncated: false,
    timeLeft: () => Infinity, answerMs: 30000,
    counters: { pageReads: 0, toolCalls: 0, backendSearches: {}, nativeSearches: 0, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, rounds: 0 },
    step(label, detail, extra = {}) { emit('step', { id: `ai-${++n}`, label, detail, ...extra }); },
    source(url, title, kind) { if (url && /^https?:/.test(url) && !sources.has(url)) sources.set(url, { url, title: (title || hostOf(url)).slice(0, 140), kind }); },
    seen(url, title) { if (url && !searched.has(url)) searched.set(url, { url, title: (title || hostOf(url)).slice(0, 140) }); },
    data(name) { dataSet.add(name); }
  };
}

function serialize(out) {
  let s; try { s = JSON.stringify(out); } catch { s = String(out); }
  return s.length > 15000 ? s.slice(0, 15000) + '…(cut)' : s;
}

async function execTool(name, args, ctx) {
  const t = T[name];
  if (!t) return { error: `There is no tool called ${name}.` };
  const searches = Object.values(ctx.counters.backendSearches).reduce((a, b) => a + b, 0);
  if (name === 'web_search' && searches >= ctx.limits.searches) return { error: 'The web search limit for this task is reached. Work with what you have.' };
  if (name === 'fetch_page' && ctx.counters.pageReads >= ctx.limits.fetches) return { error: 'The page-reading limit for this task is reached. Work with what you have.' };
  const lab = t.label ? t.label(args || {}) : { label: name };
  ctx.step(lab.label, lab.detail, { tool: name });
  ctx.counters.toolCalls++;
  // a tool gets a minute at most, and less when the time left must go to the final answer
  const limit = Math.max(5000, Math.min(60000, (ctx.timeLeft ? ctx.timeLeft() : Infinity) - (ctx.answerMs || 0)));
  let timer;
  try {
    return await Promise.race([t.run(args || {}, ctx), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('The tool took too long')), limit); })]);
  } catch (e) { return { error: e.message || String(e) }; }
  finally { clearTimeout(timer); }
}

// ---------------------------------------------------------------- Claude (Messages API)
async function anthropicLoop(c, { system, input, fnTools, native, ctx, maxTokens }) {
  const L = ctx.limits;
  const tools = fnTools.map(t => ({ name: t.name, description: desc(t), input_schema: t.parameters }));
  if (native) tools.push({ type: 'web_search_20250305', name: 'web_search', max_uses: L.searches, user_location: { type: 'approximate', country: 'NO', timezone: 'Europe/Oslo' } });
  const messages = [{ role: 'user', content: [{ type: 'text', text: input }] }];
  const sys = [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }];
  for (let round = 0; round <= L.rounds; round++) {
    const { last, timeout } = timing(ctx, round);
    // keep one moving cache point on the newest user turn so each round re-reads the history cheaply
    for (const m of messages) if (m.role === 'user' && Array.isArray(m.content)) for (const b of m.content) delete b.cache_control;
    const tail = messages[messages.length - 1];
    if (tail.role === 'user' && Array.isArray(tail.content) && tail.content.length) tail.content[tail.content.length - 1].cache_control = { type: 'ephemeral' };
    const body = { model: c.model, max_tokens: maxTokens, system: sys, messages };
    if (tools.length) { body.tools = tools; if (last) body.tool_choice = { type: 'none' }; }
    let j;
    try { j = await call(`${c.baseUrl}/v1/messages`, { service: c.name, timeout, headers: { 'x-api-key': c.apiKey, 'anthropic-version': '2023-06-01' }, body }); }
    catch (e) { e.round = round; throw e; }
    ctx.counters.rounds++;
    const u = j.usage || {};
    ctx.counters.inputTokens += (u.input_tokens || 0) + Math.round((u.cache_creation_input_tokens || 0) * 1.25);
    ctx.counters.cacheReadTokens += u.cache_read_input_tokens || 0;
    ctx.counters.outputTokens += u.output_tokens || 0;
    ctx.counters.nativeSearches += u.server_tool_use?.web_search_requests || 0;
    const content = j.content || [];
    for (const b of content) {
      if (b.type === 'server_tool_use' && b.name === 'web_search') ctx.step('Searching the web', b.input?.query || '', { tool: 'web_search' });
      if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const r of b.content) ctx.seen(r.url, r.title);
      if (b.type === 'text' && Array.isArray(b.citations)) for (const ci of b.citations) ctx.source(ci.url, ci.title, 'web');
    }
    if (j.stop_reason === 'pause_turn' && !last) { messages.push({ role: 'assistant', content }); continue; }
    if (j.stop_reason === 'tool_use' && !last) {
      messages.push({ role: 'assistant', content });
      const uses = content.filter(b => b.type === 'tool_use');
      if (!uses.length) continue;
      const results = await U.pool(uses, 3, async b => ({ type: 'tool_result', tool_use_id: b.id, content: serialize(await execTool(b.name, b.input, ctx)) }));
      if (lastNext(ctx, round)) results.push({ type: 'text', text: LAST_ROUND });
      messages.push({ role: 'user', content: results });
      continue;
    }
    if (j.stop_reason === 'max_tokens') ctx.truncated = true;
    const text = content.filter(b => b.type === 'text').map(b => b.text).join('');
    if (!text.trim() && !last) { messages.push({ role: 'assistant', content: content.length ? content : [{ type: 'text', text: '…' }] }, { role: 'user', content: [{ type: 'text', text: ANSWER_NOW }] }); continue; }
    return text;
  }
  return '';
}

// ---------------------------------------------------------------- OpenAI and Grok (Responses API)
function responseText(j) {
  const parts = (j.output || []).filter(o => o.type === 'message').flatMap(o => o.content || []).filter(p => p.type === 'output_text' || p.type === 'text');
  return parts.length ? parts.map(p => p.text).join('') : (j.output_text || '');
}
function countResponseUsage(k, j) {
  const u = j.usage || {};
  const cachedIn = u.input_tokens_details?.cached_tokens || 0;
  k.inputTokens += Math.max(0, (u.input_tokens || 0) - cachedIn); k.cacheReadTokens += cachedIn;
  k.outputTokens += u.output_tokens || 0;
}
async function responsesLoop(c, { system, input, fnTools, native, ctx, maxTokens }) {
  const L = ctx.limits;
  const url = `${c.baseUrl}/responses`;
  const xai = c.provider === 'xai';
  // OpenAI makes function tools strict by default, which demands every field; ours have optional ones
  const tools = fnTools.map(t => ({ type: 'function', name: t.name, description: desc(t), parameters: t.parameters, ...(c.provider === 'openai' ? { strict: false } : {}) }));
  if (native) tools.push({ type: 'web_search' });
  // Grok: xAI does not take "instructions" together with "previous_response_id", and cannot continue a
  // response kept under zero data retention. So every round sends the whole conversation, including
  // Grok's encrypted reasoning, and xAI stores nothing. OpenAI continues its stored response instead.
  const stateless = xai;
  const include = [...(native ? ['web_search_call.action.sources'] : []), ...(stateless ? ['reasoning.encrypted_content'] : [])];
  const history = [{ role: 'user', content: input }];
  const conversation = `tw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const dropped = new Set();
  let next = history.slice(), prev = null;
  for (let round = 0; round <= L.rounds; round++) {
    const { last, timeout } = timing(ctx, round);
    // reasoning models count their thinking in max_output_tokens, so leave room for it
    const body = { model: c.model, instructions: system, input: stateless ? history : next, max_output_tokens: maxTokens + 6000 };
    if (stateless) { body.store = false; body.prompt_cache_key = conversation; }
    else if (prev) body.previous_response_id = prev;
    if (tools.length) { body.tools = tools; if (last) body.tool_choice = 'none'; }
    if (include.length) body.include = include;
    // server-side search: OpenAI counts searches, xAI counts the model's search turns
    if (native) { if (xai) body.max_turns = Math.max(2, Math.min(8, L.searches)); else body.max_tool_calls = L.searches; }
    let j;
    try { j = await callFlexible(url, { service: c.name, timeout, headers: { authorization: `Bearer ${c.apiKey}` }, body }, dropped); }
    catch (e) { e.round = round; throw e; }
    ctx.counters.rounds++;
    countResponseUsage(ctx.counters, j);
    const out = j.output || [];
    for (const o of out) {
      if (o.type === 'web_search_call') {
        ctx.counters.nativeSearches++;
        ctx.step('Searching the web', o.action?.query || (o.action?.url ? `Opening ${hostOf(o.action.url)}` : ''), { tool: 'web_search' });
        for (const s of o.action?.sources || []) ctx.seen(s.url, s.title);
        if (o.action?.url) ctx.source(o.action.url, null, 'web');
      }
      if (o.type === 'message') for (const p of o.content || []) for (const an of p.annotations || []) if (an.url) ctx.source(an.url, an.title, 'web');
    }
    // the whole turn goes back with the next request, unchanged: reasoning, searches, calls and text.
    // Reasoning without its encrypted content cannot be sent back when nothing is stored, so it stays out.
    if (stateless) history.push(...out.filter(o => o.type !== 'reasoning' || o.encrypted_content));
    const calls = out.filter(o => o.type === 'function_call');
    if (!calls.length || last) {
      if (j.status === 'incomplete') ctx.truncated = true;
      const text = responseText(j);
      // a turn that ended after searching, without an answer: ask for the answer
      if (!text.trim() && !last) {
        const ask = { role: 'user', content: ANSWER_NOW };
        if (stateless) history.push(ask); else { prev = j.id; next = [ask]; }
        continue;
      }
      return text;
    }
    const results = await U.pool(calls, 3, async fc => {
      let args = {}; try { args = JSON.parse(fc.arguments || '{}'); } catch {}
      return { type: 'function_call_output', call_id: fc.call_id, output: serialize(await execTool(fc.name, args, ctx)) };
    });
    if (lastNext(ctx, round)) results.push({ role: 'user', content: LAST_ROUND });
    if (stateless) history.push(...results); else { next = results; prev = j.id; }
  }
  return '';
}

// ---------------------------------------------------------------- local servers (Chat Completions)
async function chatLoop(c, { system, input, fnTools, ctx, maxTokens }) {
  const L = ctx.limits;
  const url = `${c.baseUrl}/chat/completions`;
  let tools = fnTools.map(t => ({ type: 'function', function: { name: t.name, description: desc(t), parameters: t.parameters } }));
  const messages = [{ role: 'system', content: system }, { role: 'user', content: input }];
  const headers = c.apiKey ? { authorization: `Bearer ${c.apiKey}` } : {};
  for (let round = 0; round <= L.rounds; round++) {
    const { last, timeout } = timing(ctx, round);
    const body = { model: c.model, messages, max_tokens: maxTokens, temperature: 0.3 };
    if (tools.length && !last) { body.tools = tools; body.tool_choice = 'auto'; }
    let j;
    try { j = await call(url, { service: c.name, headers, body, timeout }); }
    catch (e) {
      // some local models refuse tool definitions: carry on without tools
      if (tools.length && e.status >= 400 && e.status < 500 && round === 0) { tools = []; ctx.emit('warn', { label: 'This model cannot call tools, so it answers from the trip data only', detail: e.message.slice(0, 160) }); round--; continue; }
      e.round = round; throw e;
    }
    ctx.counters.rounds++;
    ctx.counters.inputTokens += j.usage?.prompt_tokens || 0; ctx.counters.outputTokens += j.usage?.completion_tokens || 0;
    const msg = j.choices?.[0]?.message || {};
    if (msg.tool_calls?.length && !last) {
      messages.push({ role: 'assistant', content: msg.content || '', tool_calls: msg.tool_calls });
      const results = await U.pool(msg.tool_calls, 2, async tc => {
        let args = {}; try { args = JSON.parse(tc.function?.arguments || '{}'); } catch {}
        return { role: 'tool', tool_call_id: tc.id, content: serialize(await execTool(tc.function?.name, args, ctx)) };
      });
      messages.push(...results);
      if (lastNext(ctx, round)) messages.push({ role: 'user', content: LAST_ROUND });
      continue;
    }
    if (j.choices?.[0]?.finish_reason === 'length') ctx.truncated = true;
    if (!String(msg.content || '').trim() && !last) { messages.push({ role: 'assistant', content: '' }, { role: 'user', content: ANSWER_NOW }); continue; }
    return msg.content || '';
  }
  return '';
}

const loopFor = c => (c.provider === 'anthropic' ? anthropicLoop : c.provider === 'compatible' ? chatLoop : responsesLoop);

// Native web search refused for this key or model (switched off for the organisation, or a model
// without it). Only a refusal of the first request that is about search counts: any other error is
// a real one and is shown as it is.
function searchRefused(e) {
  const m = String(e?.message || '');
  return [400, 403, 404, 422].includes(e?.status) && !e.round && /search/i.test(m)
    && /not (supported|enabled|available|allowed|permitted)|unsupported|disabled|permission|access|invalid/i.test(m)
    && !/previous_response|instructions/i.test(m);
}

// ---------------------------------------------------------------- public: run a task
/**
 * run({ feature, system, input, tools, web, json, maxTokens, emit, limits, tripFull, reserveMs })
 *  -> { text, json, sources, searched, data, usage, model, provider, truncated }
 * reserveMs: time to keep for the work after this task when the request has a time limit (Vercel).
 */
async function run(opts) {
  const c = cfg.config();
  if (!c) throw new Error('No AI model is set up. Add one in Settings.');
  const r = cfg.research(); const cap = cfg.capabilities(c);
  const limits = { ...r.limits, ...(opts.limits || {}) };
  const web = opts.web !== false && cap.webSearch;
  const native = web && cap.nativeSearch;
  let names = [...new Set(opts.tools || [])];
  if (!web) names = names.filter(n => n !== 'web_search' && n !== 'fetch_page');
  if (native) names = names.filter(n => n !== 'web_search');
  else if (web && !names.includes('web_search') && names.includes('fetch_page')) names.unshift('web_search');
  const ctx = makeCtx({ emit: opts.emit, limits, tripFull: opts.tripFull });
  const maxTokens = Math.round((opts.maxTokens || 6000) * (limits.outScale || 1));
  const reserve = opts.reserveMs || 0;
  ctx.timeLeft = () => context.timeLeft() - reserve;
  ctx.answerMs = Math.min(90000, Math.max(25000, maxTokens * 6));
  const t0 = Date.now();
  let text = '', ok = true;
  const args = { system: opts.system, input: opts.input, fnTools: names.map(n => T[n]).filter(Boolean), native, ctx, maxTokens };
  try {
    try { text = await loopFor(c)(c, args); }
    catch (e) {
      if (!native || !searchRefused(e)) throw e;
      cfg.markNativeBroken(c);
      ctx.emit('warn', { label: `${c.name} web search is not available for this key, so Tavily search is used instead`, detail: e.message.slice(0, 200) });
      text = await loopFor(c)(c, { ...args, native: false, fnTools: [T.web_search, ...args.fnTools.filter(t => t.name !== 'web_search')] });
    }
  } catch (e) { ok = false; throw e; }
  finally {
    ctx.usage = usage.record({ feature: opts.feature || 'task', provider: c.provider, model: c.model, ok, ms: Date.now() - t0, ...ctx.counters, inputTokens: ctx.counters.inputTokens, nativeSearches: ctx.counters.nativeSearches });
  }
  let json = null;
  if (opts.json) {
    try { json = extractJSON(text); }
    catch {
      ctx.emit('step', { id: 'ai-repair', label: 'Tidying the answer', detail: 'Asking the model to restate it as JSON' });
      const again = await simple({ feature: (opts.feature || 'task') + '-repair', system: 'Return the same content as one valid JSON object that follows the schema in the instructions. No other text.', user: `Instructions:\n${opts.system.slice(-3000)}\n\nYour answer:\n${text.slice(0, 30000)}`, maxTokens, json: true });
      json = extractJSON(again);
    }
    if (json?.__truncated) ctx.truncated = true;
  }
  return {
    text, json, sources: [...ctx.sources.values()].slice(0, 60), searched: [...ctx.searched.values()].slice(0, 40), data: [...ctx.dataSet],
    usage: ctx.usage, model: c.label, provider: c.provider, truncated: ctx.truncated, at: new Date().toISOString(), webSearch: web ? (native ? `${c.name} web search` : 'Tavily web search') : 'off'
  };
}

// ---------------------------------------------------------------- public: one plain completion
async function simple({ feature = 'text', system, user, maxTokens = 2500, json = true, timeout = 120000 }) {
  const c = cfg.config();
  if (!c) throw new Error('No AI model configured');
  const left = context.timeLeft();
  if (left < MIN_CALL_MS) throw outOfTime(0);
  const t0 = Date.now(); const k = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0 }; let ok = true;
  try {
    if (c.provider === 'anthropic') {
      const j = await call(`${c.baseUrl}/v1/messages`, { service: c.name, timeout: Math.min(timeout, left), headers: { 'x-api-key': c.apiKey, 'anthropic-version': '2023-06-01' }, body: { model: c.model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] } });
      k.inputTokens = j.usage?.input_tokens || 0; k.outputTokens = j.usage?.output_tokens || 0;
      return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
    }
    if (c.provider === 'openai' || c.provider === 'xai') {
      // The Responses API for both: xAI has deprecated Chat Completions, and it serves every OpenAI model.
      const body = { model: c.model, instructions: system, input: user, max_output_tokens: maxTokens + (c.provider === 'openai' ? 4000 : 3000), store: false };
      if (json && c.provider === 'openai' && /json/i.test(system + user)) body.text = { format: { type: 'json_object' } };
      const j = await callFlexible(`${c.baseUrl}/responses`, { service: c.name, timeout: Math.min(timeout, left), headers: { authorization: `Bearer ${c.apiKey}` }, body });
      countResponseUsage(k, j);
      const text = responseText(j);
      if (!text.trim() && j.status === 'incomplete') throw new Error(`${c.name} stopped before it answered (${j.incomplete_details?.reason || 'incomplete'})`);
      return text;
    }
    // local and other OpenAI-compatible servers
    const body = { model: c.model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: maxTokens, temperature: 0.2 };
    const headers = c.apiKey ? { authorization: `Bearer ${c.apiKey}` } : {};
    const j = await call(`${c.baseUrl}/chat/completions`, { service: c.name, timeout: Math.min(600000, left), headers, body });
    k.inputTokens = j.usage?.prompt_tokens || 0; k.outputTokens = j.usage?.completion_tokens || 0;
    return j.choices?.[0]?.message?.content || '';
  } catch (e) { ok = false; throw e; }
  finally { usage.record({ feature, provider: c.provider, model: c.model, ok, ms: Date.now() - t0, ...k, rounds: 1 }); }
}

async function simpleJSON(opts) {
  const text = await simple({ ...opts, json: true });
  try { return extractJSON(text); }
  catch {
    const again = await simple({ ...opts, user: opts.user + '\n\nYour last reply was not valid JSON. Reply with the JSON object only.', json: true });
    return extractJSON(again);
  }
}

module.exports = { run, simple, simpleJSON, execTool };
