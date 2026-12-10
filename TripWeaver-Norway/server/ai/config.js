'use strict';
// Which AI model the app talks to, what it can do, and how much research one task may do.
const settings = require('../lib/settings');

const DEFAULT_MODELS = { anthropic: 'claude-sonnet-5-5', openai: 'gpt-6.2-sol', xai: 'grok-4.3', compatible: 'local-model' };
const NAMES = { anthropic: 'Claude', openai: 'OpenAI', xai: 'Grok', compatible: 'Local model' };
const XAI_BASE = 'https://api.x.ai/v1';

// Research limits per task. "Rounds" are model turns that may call tools.
const DEPTH = {
  light: { label: 'Light', rounds: 6, searches: 3, fetches: 4, outScale: 0.7 },
  standard: { label: 'Standard', rounds: 14, searches: 10, fetches: 12, outScale: 1 },
  deep: { label: 'Deep', rounds: 28, searches: 25, fetches: 30, outScale: 1.4 }
};

const hostOf = u => { try { return new URL(u).hostname; } catch { return ''; } };

// Native web search that a key was refused (for example switched off for the organisation, or a
// model without it) is skipped for an hour, and the app's own search tool is used instead.
const nativeBroken = new Map();
const brokenKey = c => `${c.provider}|${c.model}|${require('crypto').createHash('sha256').update(String(c.apiKey || '')).digest('hex').slice(0, 12)}`;

function config() {
  const s = settings.get();
  let provider = s.ai.provider || 'none';
  if (provider === 'none') return null;
  let baseUrl = (s.ai.baseUrl || '').trim().replace(/\/+$/, '');
  let apiKey = { anthropic: s.keys.anthropic, openai: s.keys.openai, xai: s.keys.xai, compatible: s.keys.compatible }[provider];
  // A Grok key pasted under OpenAI, or entered as an "OpenAI-compatible server" at api.x.ai, is treated as Grok,
  // so it reaches xAI and gets web search.
  if (provider === 'openai' && /^xai-/i.test(String(apiKey || '').trim())) provider = 'xai';
  if (provider === 'compatible' && /(^|\.)x\.ai$/i.test(hostOf(baseUrl))) { provider = 'xai'; apiKey = apiKey || s.keys.xai; }
  if (provider === 'xai') { baseUrl = (process.env.XAI_BASE_URL || XAI_BASE).replace(/\/+$/, ''); apiKey = apiKey || s.keys.compatible; }
  // standard SDK variables let the app go through a company proxy (and let tests use a stand-in server)
  if (provider === 'anthropic') baseUrl = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/+$/, '');
  if (provider === 'openai') baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  if (provider !== 'compatible' && !apiKey) return null;
  let model = (s.ai.model || '').trim();
  if (provider === 'xai' && model && !/^grok/i.test(model)) model = ''; // an OpenAI model name left over from before
  model = model || DEFAULT_MODELS[provider];
  return { provider, apiKey, model, baseUrl, name: NAMES[provider], label: `${NAMES[provider]} · ${model}` };
}

function research() {
  const s = settings.get();
  const depth = DEPTH[s.ai.depth] ? s.ai.depth : 'standard';
  return { webSearch: s.ai.webSearch !== 'off', depth, limits: DEPTH[depth], backend: s.ai.searchBackend || 'auto' };
}

function capabilities(c = config()) {
  if (!c) return { enabled: false, tools: false, nativeSearch: false, webSearch: false, fetch: false };
  const r = research();
  const brokenUntil = nativeBroken.get(brokenKey(c)) || 0;
  const native = ['anthropic', 'openai', 'xai'].includes(c.provider) && r.webSearch && brokenUntil < Date.now();
  return { enabled: true, tools: true, nativeSearch: native, webSearch: r.webSearch, fetch: r.webSearch };
}

function markNativeBroken(c, minutes = 60) { nativeBroken.set(brokenKey(c), Date.now() + minutes * 60e3); }

function available() { return !!config(); }
function describe() {
  const c = config();
  if (!c) return { enabled: false, label: 'Built-in planner (no AI key)' };
  const cap = capabilities(c); const r = research();
  return {
    enabled: true, provider: c.provider, model: c.model, label: c.label,
    webSearch: cap.webSearch, nativeSearch: cap.nativeSearch, depth: r.depth,
    searchLabel: !cap.webSearch ? 'Web research off' : cap.nativeSearch ? `${c.name} web search` : 'Web search through Tavily'
  };
}

module.exports = { config, research, capabilities, markNativeBroken, available, describe, DEFAULT_MODELS, NAMES, DEPTH, XAI_BASE };
