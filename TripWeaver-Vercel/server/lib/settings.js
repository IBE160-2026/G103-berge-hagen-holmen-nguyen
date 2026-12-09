'use strict';
// Settings: API keys and preferences.
// Windows app: stored only on this PC in config/settings.json; environment variables (or a .env file
// next to the launcher) fill empty fields.
// Hosted (Vercel): the server's keys come from environment variables, and each visitor's own keys,
// AI choice and location come with every request from their browser (see lib/context.js).
const fs = require('fs');
const path = require('path');
const { ROOT, HOSTED } = require('./paths');
const context = require('./context');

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
  if (HOSTED) return;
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
  if (!HOSTED) { try { saved = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {} }
  current = deepMerge(DEFAULTS, saved);
  return current;
}

const KEY_NAMES = Object.keys(DEFAULTS.keys);
const RANK = { light: 0, standard: 1, deep: 2 };
const str = v => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 200) : null);
// Hosted: the visitor's own settings, sent by their browser with each request.
// Their own keys are used as they are. Their choice of provider, model, server address and research depth
// applies only to an AI account of their own; with the site's key they can switch the AI or its web
// research off, or make research lighter, but not pick a dearer model or deeper research on the owner's bill.
function applyClient(s, c) {
  if (!c || typeof c !== 'object') return;
  const own = {};
  for (const k of KEY_NAMES) if (str(c.keys?.[k])) { s.keys[k] = c.keys[k].trim().slice(0, 300); own[k] = true; }
  const ai = c.ai || {};
  const want = str(ai.provider);
  const ownAI = !!want && ((['anthropic', 'openai', 'xai'].includes(want) && own[want]) || (want === 'compatible' && !!str(ai.baseUrl)));
  if (want === 'none') { s.ai.provider = 'none'; s.ai.off = true; }
  else if (ownAI) {
    s.ai.provider = want;
    s.ai.model = str(ai.model) || ''; // empty: the provider's default, not the owner's pick for another provider
    if (want === 'compatible') s.ai.baseUrl = str(ai.baseUrl);
    if (RANK[ai.depth] != null) s.ai.depth = ai.depth;
    if (ai.webSearch === 'on') s.ai.webSearch = 'on';
    if (['auto', 'tavily', 'brave', 'serpapi'].includes(ai.searchBackend)) s.ai.searchBackend = ai.searchBackend;
  } else if (RANK[ai.depth] != null && RANK[ai.depth] < (RANK[s.ai.depth] ?? 1)) s.ai.depth = ai.depth;
  if (ai.webSearch === 'off') s.ai.webSearch = 'off';
  s.ai.ownAccount = ownAI;
  const p = c.prefs || {};
  if (typeof p.homeCity === 'string' && /^[a-z0-9-]{2,40}$/.test(p.homeCity)) s.prefs.homeCity = p.homeCity;
  if (p.location && typeof p.location === 'object') s.prefs.location = p.location;
  if (typeof p.currency === 'string' && /^[A-Z]{3}$/.test(p.currency)) s.prefs.currency = p.currency;
  if (['auto', 'osm', 'google'].includes(p.mapStyle)) s.prefs.mapStyle = p.mapStyle;
}

function get() {
  if (!current) load();
  // Fill blanks from the environment without writing them to disk.
  const s = JSON.parse(JSON.stringify(current));
  for (const [p, env] of Object.entries(ENV_MAP)) {
    const [a, b] = p.split('.');
    if (!s[a][b] && process.env[env]) s[a][b] = process.env[env];
  }
  if (HOSTED) applyClient(s, context.get()?.client);
  if (s.ai.provider === 'none' && !s.ai.off) {
    if (s.keys.anthropic) s.ai.provider = 'anthropic';
    else if (s.keys.openai) s.ai.provider = 'openai';
    else if (s.keys.xai) s.ai.provider = 'xai';
  }
  return s;
}

function save(patch) {
  if (HOSTED) throw Object.assign(new Error('On the hosted app, settings are kept in your browser.'), { status: 400 });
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
    ai: { provider: s.ai.provider, model: s.ai.model, baseUrl: s.ai.baseUrl, webSearch: s.ai.webSearch, depth: s.ai.depth, searchBackend: s.ai.searchBackend, ...(HOSTED ? { ownAccount: !!s.ai.ownAccount, off: !!s.ai.off } : {}) },
    keys: Object.fromEntries(Object.entries(s.keys).map(([k, v]) => [k, { set: !!v, masked: mask(v) }])),
    prefs: s.prefs,
    // The Google Maps JavaScript key has to reach the browser to draw a Google map.
    googleMapsKey: s.keys.googleMaps || '',
    hosted: HOSTED,
    // hosted: which keys the server itself has (set as environment variables in Vercel)
    serverKeys: HOSTED ? Object.fromEntries(Object.entries(ENV_MAP).filter(([p]) => p.startsWith('keys.')).map(([p, env]) => [p.slice(5), !!process.env[env]])) : null
  };
}

function userAgent() {
  const s = get();
  const contact = s.prefs.contactEmail ? `; ${s.prefs.contactEmail}` : '';
  const where = HOSTED ? `hosted${process.env.VERCEL_PROJECT_PRODUCTION_URL ? ' at ' + process.env.VERCEL_PROJECT_PRODUCTION_URL : ''}` : 'running locally';
  return `TripWeaverNorway/1.3 (personal trip planner ${where}${contact})`;
}

module.exports = { get, save, load, publicView, userAgent, mask, ROOT, HOSTED };
