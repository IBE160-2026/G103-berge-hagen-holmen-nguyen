'use strict';
// Optional Redis storage for the hosted app (Upstash, connected from the Vercel Marketplace).
// Uses the REST API, so no npm package is needed. Without the variables the app keeps trips in
// each visitor's browser instead.
const URL_ = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const enabled = !!(URL_ && TOKEN);

async function cmd(...args) {
  if (!enabled) throw new Error('No Redis database is connected');
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(10000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`Redis: ${j.error || r.status}`);
  return j.result;
}

const PREFIX = 'tw:';
async function getJSON(key) { const v = await cmd('GET', PREFIX + key); return v == null ? null : JSON.parse(v); }
async function setJSON(key, value, ttlSeconds) { return ttlSeconds ? cmd('SET', PREFIX + key, JSON.stringify(value), 'EX', String(ttlSeconds)) : cmd('SET', PREFIX + key, JSON.stringify(value)); }
async function del(key) { return cmd('DEL', PREFIX + key); }

module.exports = { enabled, getJSON, setJSON, del };
