'use strict';
// AI usage meter: tokens, web searches, pages read and an estimated cost, per month and per task.
// Saved on this PC in data/ai-usage.json. Prices are list prices in USD and only an estimate:
// your provider's dashboard is the real bill.
const fs = require('fs');
const path = require('path');

const { DATA, HOSTED } = require('../lib/paths');
const context = require('../lib/context');
const FILE = path.join(DATA, 'ai-usage.json');

// USD per million tokens [input, output] and per web search. Checked November 2026.
const PRICES = [
  { p: 'anthropic', m: /fable|mythos/, in: 8, out: 40 },
  { p: 'anthropic', m: /opus-5-5/, in: 4, out: 20 },
  { p: 'anthropic', m: /opus/, in: 5, out: 25 },
  { p: 'anthropic', m: /haiku-5/, in: 0.1, out: 0.5 },
  { p: 'anthropic', m: /haiku/, in: 1, out: 5 },
  { p: 'anthropic', m: /sonnet-5/, in: 2, out: 10 },
  { p: 'anthropic', m: /./, in: 3, out: 15 },
  { p: 'openai', m: /astra/, in: 8, out: 40 },
  { p: 'openai', m: /luna/, in: 0.1, out: 0.5 },
  { p: 'openai', m: /gpt-5\.5/, in: 5, out: 30 },
  { p: 'openai', m: /gpt-5\.4-mini/, in: 0.75, out: 4.5 },
  { p: 'openai', m: /gpt-5\.4/, in: 2.5, out: 15 },
  { p: 'openai', m: /./, in: 2, out: 10 },
  { p: 'xai', m: /grok-4\.3|grok-4\.20/, in: 1.25, out: 2.5 },
  { p: 'xai', m: /./, in: 2, out: 6 },
  { p: 'compatible', m: /./, in: 0, out: 0 }
];
const SEARCH_USD = { anthropic: 0.01, openai: 0.01, xai: 0.005, compatible: 0 };
const BACKEND_USD = { brave: 0.005, serpapi: 0, tavily: 0, 'tavily-keyless': 0 };

function priceFor(provider, model) {
  return PRICES.find(x => x.p === provider && x.m.test(model || '')) || { in: 0, out: 0 };
}

function cost({ provider, model, inputTokens = 0, outputTokens = 0, cacheReadTokens = 0, nativeSearches = 0, backendSearches = {} }) {
  const pr = priceFor(provider, model);
  let usd = (inputTokens * pr.in + outputTokens * pr.out + cacheReadTokens * pr.in * 0.1) / 1e6;
  usd += nativeSearches * (SEARCH_USD[provider] || 0);
  for (const [b, n] of Object.entries(backendSearches)) usd += n * (BACKEND_USD[b] || 0);
  return Math.round(usd * 10000) / 10000;
}

let data = null;
function load() {
  if (data) return data;
  try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { data = {}; }
  data.months = data.months || {}; data.recent = data.recent || [];
  return data;
}
function save() { try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(data, null, 1)); } catch { /* best effort */ } }

const monthKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Oslo', year: 'numeric', month: '2-digit' }).format(new Date());

function record(task) {
  load();
  const k = monthKey();
  const m = data.months[k] ||= { tasks: 0, inputTokens: 0, outputTokens: 0, webSearches: 0, pageReads: 0, toolCalls: 0, usd: 0, byFeature: {} };
  const usd = cost(task);
  const searches = (task.nativeSearches || 0) + Object.values(task.backendSearches || {}).reduce((a, b) => a + b, 0);
  m.tasks++; m.inputTokens += task.inputTokens || 0; m.outputTokens += task.outputTokens || 0;
  m.webSearches += searches; m.pageReads += task.pageReads || 0; m.toolCalls += task.toolCalls || 0;
  m.usd = Math.round((m.usd + usd) * 10000) / 10000;
  const f = m.byFeature[task.feature] ||= { tasks: 0, usd: 0 };
  f.tasks++; f.usd = Math.round((f.usd + usd) * 10000) / 10000;
  const entry = {
    at: new Date().toISOString(), feature: task.feature, provider: task.provider, model: task.model, ok: task.ok !== false,
    inputTokens: task.inputTokens || 0, outputTokens: task.outputTokens || 0, webSearches: searches, pageReads: task.pageReads || 0,
    toolCalls: task.toolCalls || 0, rounds: task.rounds || 0, usd, ms: task.ms || 0
  };
  data.recent = [entry, ...data.recent].slice(0, 30);
  save();
  // hosted: each visitor keeps their own meter in the browser; the request hands the entry back
  if (HOSTED) context.get()?.usage?.push(entry);
  return entry;
}

function summary() {
  load();
  const k = monthKey();
  return { month: k, current: data.months[k] || { tasks: 0, inputTokens: 0, outputTokens: 0, webSearches: 0, pageReads: 0, toolCalls: 0, usd: 0, byFeature: {} }, recent: data.recent.slice(0, 12), note: 'Estimated from list prices. Your provider’s dashboard shows the actual bill.' };
}

function reset() { data = { months: {}, recent: [] }; save(); return summary(); }

module.exports = { record, summary, reset, cost, priceFor };
