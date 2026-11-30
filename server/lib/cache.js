'use strict';
// Two-level cache (memory + disk) with in-flight de-duplication and stale fallback.
// Keeps the app fast, kind to free APIs, and usable when a service is briefly down.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..', '..', 'data', 'cache');
const mem = new Map();          // key -> { expires, value, savedAt }
const inflight = new Map();     // key -> Promise
const MEM_MAX = 1500;

function fileFor(ns, key) {
  const h = crypto.createHash('sha1').update(key).digest('hex');
  return path.join(ROOT, ns, h.slice(0, 2), h + '.json');
}

function readDisk(ns, key) {
  try {
    const raw = fs.readFileSync(fileFor(ns, key), 'utf8');
    return JSON.parse(raw);
  } catch { return null; }
}

function writeDisk(ns, key, entry) {
  const f = fileFor(ns, key);
  try {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(entry));
  } catch (e) { /* disk cache is best effort */ }
}

function remember(k, entry) {
  mem.set(k, entry);
  if (mem.size > MEM_MAX) mem.delete(mem.keys().next().value);
}

/**
 * cached('met', url, 30*60e3, () => fetch...)  -> value
 * opts.disk (default true), opts.staleOnError (default true)
 * Returns the value; attaches nothing. Use cachedMeta for freshness info.
 */
async function cached(ns, key, ttlMs, producer, opts = {}) {
  const r = await cachedMeta(ns, key, ttlMs, producer, opts);
  return r.value;
}

async function cachedMeta(ns, key, ttlMs, producer, opts = {}) {
  const disk = opts.disk !== false;
  const k = ns + '|' + key;
  const now = Date.now();
  let entry = mem.get(k);
  if (!entry && disk) { entry = readDisk(ns, key); if (entry) remember(k, entry); }
  if (entry && entry.expires > now) return { value: entry.value, cached: true, savedAt: entry.savedAt };
  if (inflight.has(k)) return inflight.get(k);
  const p = (async () => {
    try {
      const value = await producer();
      const fresh = { value, expires: Date.now() + ttlMs, savedAt: Date.now() };
      remember(k, fresh);
      if (disk) writeDisk(ns, key, fresh);
      return { value, cached: false, savedAt: fresh.savedAt };
    } catch (err) {
      if (entry && opts.staleOnError !== false) {
        return { value: entry.value, cached: true, stale: true, savedAt: entry.savedAt, error: err.message };
      }
      throw err;
    } finally {
      inflight.delete(k);
    }
  })();
  inflight.set(k, p);
  return p;
}

function clearNamespace(ns) {
  for (const k of [...mem.keys()]) if (k.startsWith(ns + '|')) mem.delete(k);
  try { fs.rmSync(path.join(ROOT, ns), { recursive: true, force: true }); } catch {}
}

module.exports = { cached, cachedMeta, clearNamespace };
