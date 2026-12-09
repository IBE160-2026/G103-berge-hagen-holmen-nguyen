// Talks to the app's server: the local one on this PC, or the hosted one on Vercel.
// Long tasks (planning, chat edits, AI research) answer with a stream of progress lines.
import { headerValue, recordUsage } from './clientprefs.js';
import { state } from './state.js';

function headers(opts) {
  const h = { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) };
  const c = headerValue(); // hosted: the visitor's own keys, AI choice and location (the local server ignores it)
  if (c) h['X-TW-Client'] = c;
  return h;
}

export async function api(path, opts = {}) {
  const init = { ...opts, headers: headers(opts) };
  if (opts.body && typeof opts.body !== 'string') init.body = JSON.stringify(opts.body);
  const res = await fetch(path, init);
  const text = await res.text();
  let data; try { data = text ? JSON.parse(text) : {}; } catch { data = { error: text }; }
  if (!res.ok) {
    if (res.status === 401 && data.locked) window.dispatchEvent(new CustomEvent('tw-locked'));
    throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status, service: data.service });
  }
  return data;
}

// POST and follow the progress stream: handlers.step/warn/spec/ops/done get each event; resolves with
// the result, rejects with the reason it stopped.
export async function stream(path, body = {}, handlers = {}) {
  const res = await fetch(path, { method: 'POST', headers: headers({ body }), body: JSON.stringify(body) });
  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => '');
    let data; try { data = JSON.parse(text); } catch { data = { error: text }; }
    if (res.status === 401 && data.locked) window.dispatchEvent(new CustomEvent('tw-locked'));
    throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status });
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '', result, failed;
  const handle = line => {
    if (!line.trim()) return;
    let ev; try { ev = JSON.parse(line); } catch { return; }
    if (ev.type === 'result') result = ev.data;
    else if (ev.type === 'failed') failed = ev.data?.message || 'The task stopped';
    else if (ev.type === 'usage') recordUsage(ev.data);
    else if (ev.type !== 'ping' && ev.type !== 'start') { try { handlers[ev.type]?.(ev.data); } catch (e) { console.error(e); } }
  };
  for (;;) {
    let chunk;
    try { chunk = await reader.read(); } catch { throw new Error('Lost the connection to the planner'); }
    if (chunk.done) break;
    buf += dec.decode(chunk.value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) { handle(buf.slice(0, i)); buf = buf.slice(i + 1); }
  }
  handle(buf + dec.decode());
  if (failed) throw new Error(failed);
  if (result === undefined) throw new Error(state.health?.mode === 'hosted' ? 'The task stopped before it finished, perhaps at the server’s time limit. Try again, or choose lighter research in Settings.' : 'The planner stopped before it finished. Try again.');
  return result;
}

// Small client-side cache for GET calls that pages repeat.
const memo = new Map();
export async function cachedApi(path, ttl = 5 * 60e3) {
  const hit = memo.get(path);
  if (hit && Date.now() - hit.t < ttl) return hit.v;
  const v = await api(path);
  memo.set(path, { v, t: Date.now() });
  return v;
}
