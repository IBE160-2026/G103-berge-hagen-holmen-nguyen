'use strict';
// Language model access: Anthropic (Claude), OpenAI, or any OpenAI-compatible server
// (LM Studio, Ollama, llama.cpp, vLLM...). Used to read free-text requests and chat edits.
const { request } = require('../lib/http');
const settings = require('../lib/settings');

const DEFAULT_MODELS = { anthropic: 'claude-sonnet-5-5', openai: 'gpt-6.2-sol', compatible: 'local-model' };

function config() {
  const s = settings.get();
  const provider = s.ai.provider || 'none';
  if (provider === 'none') return null;
  const apiKey = provider === 'anthropic' ? s.keys.anthropic : provider === 'openai' ? s.keys.openai : s.keys.compatible;
  if (provider !== 'compatible' && !apiKey) return null;
  return { provider, apiKey, model: s.ai.model || DEFAULT_MODELS[provider], baseUrl: (s.ai.baseUrl || '').replace(/\/+$/, '') };
}

function available() { return !!config(); }
function describe() {
  const c = config();
  if (!c) return { enabled: false, label: 'Built-in planner (no AI key)' };
  const names = { anthropic: 'Claude', openai: 'OpenAI', compatible: 'Local model' };
  return { enabled: true, provider: c.provider, model: c.model, label: `${names[c.provider]} · ${c.model}` };
}

async function readJSON(res, service) {
  const text = await res.text();
  let j; try { j = JSON.parse(text); } catch { j = null; }
  if (!res.ok) {
    const msg = j?.error?.message || j?.error || text.slice(0, 300);
    const e = new Error(`${service} answered ${res.status}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`);
    e.status = res.status; throw e;
  }
  return j;
}

async function complete({ system, user, maxTokens = 2500, json = true, timeout = 90000 }) {
  const c = config();
  if (!c) throw new Error('No AI model configured');
  if (c.provider === 'anthropic') {
    const res = await request('https://api.anthropic.com/v1/messages', {
      method: 'POST', service: 'Anthropic', timeout, retries: 1,
      headers: { 'x-api-key': c.apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: c.model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] })
    });
    const j = await readJSON(res, 'Anthropic');
    return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
  }
  const official = c.provider === 'openai';
  const url = official ? 'https://api.openai.com/v1/chat/completions' : `${c.baseUrl}/chat/completions`;
  const body = { model: c.model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] };
  if (official) { body.max_completion_tokens = maxTokens; if (json) body.response_format = { type: 'json_object' }; }
  else { body.max_tokens = maxTokens; body.temperature = 0.2; }
  const headers = { 'content-type': 'application/json' };
  if (c.apiKey) headers.authorization = `Bearer ${c.apiKey}`;
  const res = await request(url, { method: 'POST', service: official ? 'OpenAI' : 'Local model', timeout, retries: official ? 1 : 0, headers, body: JSON.stringify(body) });
  const j = await readJSON(res, official ? 'OpenAI' : 'Local model');
  return j.choices?.[0]?.message?.content || '';
}

// Pull the first JSON object out of a model reply (handles ```json fences and chatter).
function extractJSON(text) {
  if (!text) throw new Error('Empty reply from the model');
  let t = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  if (fence) t = fence[1];
  const start = t.indexOf('{');
  if (start < 0) throw new Error('The model did not return JSON');
  let depth = 0, inStr = false, esc = false, end = -1;
  for (let i = start; i < t.length; i++) {
    const ch = t[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) { end = i; break; } }
  }
  let body = t.slice(start, end > 0 ? end + 1 : undefined);
  try { return JSON.parse(body); } catch {
    body = body.replace(/,\s*([}\]])/g, '$1');
    return JSON.parse(body);
  }
}

async function completeJSON(opts) {
  const text = await complete({ ...opts, json: true });
  try { return extractJSON(text); }
  catch (e) {
    // one repair attempt
    const again = await complete({ ...opts, user: opts.user + '\n\nYour last reply was not valid JSON. Reply with the JSON object only.', json: true });
    return extractJSON(again);
  }
}

async function test() {
  const c = config();
  if (!c) throw new Error('Choose a provider and add its key first');
  const out = await completeJSON({ system: 'Reply with JSON only.', user: 'Return {"ok": true, "hello": "Norway"}', maxTokens: 50, timeout: 30000 });
  return { ok: !!out.ok, detail: `${describe().label} answered` };
}

module.exports = { available, describe, complete, completeJSON, extractJSON, test, DEFAULT_MODELS };
