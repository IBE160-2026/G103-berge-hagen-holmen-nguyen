// Talks to the local server. Planning runs as a job that streams progress (server-sent events).
export async function api(path, opts = {}) {
  const init = { ...opts, headers: { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) } };
  if (opts.body && typeof opts.body !== 'string') init.body = JSON.stringify(opts.body);
  const res = await fetch(path, init);
  const text = await res.text();
  let data; try { data = text ? JSON.parse(text) : {}; } catch { data = { error: text }; }
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status, service: data.service });
  return data;
}

export function follow(jobId, handlers = {}) {
  return new Promise((resolve, reject) => {
    const es = new EventSource(`/api/jobs/${jobId}/events`);
    let finished = false;
    const on = (type, fn) => es.addEventListener(type, e => { try { fn(JSON.parse(e.data)); } catch (err) { console.error(err); } });
    for (const t of ['step', 'warn', 'spec', 'ops', 'done']) on(t, d => handlers[t]?.(d));
    on('result', d => { finished = true; es.close(); resolve(d); });
    on('failed', d => { finished = true; es.close(); reject(new Error(d.message)); });
    es.onerror = () => { if (!finished && es.readyState === EventSource.CLOSED) reject(new Error('Lost connection to the planner')); };
  });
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
