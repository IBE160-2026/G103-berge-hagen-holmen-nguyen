'use strict';
// Local settings: API keys and preferences. Stored only on this PC in config/settings.json.
// Environment variables (or a .env file next to the launcher) are used when a field is empty.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const FILE = path.join(ROOT, 'config', 'settings.json');

const DEFAULTS = {
  // webSearch: let the AI search the web and read pages; depth: how much research one task may do
  ai: { provider: 'none', model: '', baseUrl: 'http://localhost:1234/v1', apiKey: '', webSearch: 'on', depth: 'standard', searchBackend: 'auto' },
  keys: { anthropic: '', openai: '', xai: '', compatible: '', googleMaps: '', serpapi: '', tavily: '', brave: '' },
  prefs: {
    homeCity: 'oslo',          // where trips start and end when no location is set
    location: null,            // { name, label, lat, lon, country, source: device|approx|custom, accuracy, at }
    currency: 'NOK',           // display currency for totals (NOK always shown too)
    contactEmail: '',          // added to the User-Agent sent to MET Norway / Wikimedia, as they ask
    mapStyle: 'auto'           // auto | osm | google
  }
};

const ENV_MAP = {
  'keys.anthropic': 'ANTHROPIC_API_KEY',
  'keys.openai': 'OPENAI_API_KEY',
  'keys.xai': 'XAI_API_KEY',
  'keys.tavily': 'TAVILY_API_KEY',
  'keys.brave': 'BRAVE_SEARCH_API_KEY',
  'keys.compatible': 'LOCAL_LLM_API_KEY',
  'keys.googleMaps': 'GOOGLE_MAPS_API_KEY',
  'keys.serpapi': 'SERPAPI_API_KEY',
  'ai.provider': 'AI_PROVIDER',
  'ai.model': 'AI_MODEL',
  'ai.baseUrl': 'LOCAL_LLM_BASE_URL',
  'prefs.contactEmail': 'CONTACT_EMAIL'
};

function loadDotEnv() {
  const f = path.join(ROOT, '.env');
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!m || line.trim().startsWith('#')) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
}
loadDotEnv();

// Values under these keys are replaced whole, never merged (a new location must not keep fields of the old one).
const REPLACE = new Set(['location']);
function deepMerge(base, over) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(over || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !REPLACE.has(k)) out[k] = deepMerge(base[k], v);
    else if (v !== undefined) out[k] = v;
  }
  return out;
}

let current = null;
function load() {
  let saved = {};
  try { saved = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
  current = deepMerge(DEFAULTS, saved);
  return current;
}

function get() {
  if (!current) load();
  // Fill blanks from the environment without writing them to disk.
  const s = JSON.parse(JSON.stringify(current));
  for (const [p, env] of Object.entries(ENV_MAP)) {
    const [a, b] = p.split('.');
    if (!s[a][b] && process.env[env]) s[a][b] = process.env[env];
  }
  if (s.ai.provider === 'none') {
    if (s.keys.anthropic) s.ai.provider = 'anthropic';
    else if (s.keys.openai) s.ai.provider = 'openai';
    else if (s.keys.xai) s.ai.provider = 'xai';
  }
  return s;
}

function save(patch) {
  if (!current) load();
  const next = deepMerge(current, patch);
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(next, null, 2));
  current = next;
  return get();
}

function mask(v) {
  if (!v) return '';
  return v.length <= 8 ? '••••' : v.slice(0, 4) + '••••' + v.slice(-4);
}

// What the browser is allowed to see: masked keys plus flags.
function publicView() {
  const s = get();
  return {
    ai: { provider: s.ai.provider, model: s.ai.model, baseUrl: s.ai.baseUrl, webSearch: s.ai.webSearch, depth: s.ai.depth, searchBackend: s.ai.searchBackend },
    keys: Object.fromEntries(Object.entries(s.keys).map(([k, v]) => [k, { set: !!v, masked: mask(v) }])),
    prefs: s.prefs,
    // The Google Maps JavaScript key has to reach the browser to draw a Google map.
    googleMapsKey: s.keys.googleMaps || ''
  };
}

function userAgent() {
  const s = get();
  const contact = s.prefs.contactEmail ? `; ${s.prefs.contactEmail}` : '';
  return `TripWeaverNorway/1.0 (personal trip planner running locally${contact})`;
}

module.exports = { get, save, load, publicView, userAgent, mask, ROOT };
