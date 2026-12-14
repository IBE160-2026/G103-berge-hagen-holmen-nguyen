// Talks to the app's server: the local one on this PC, or the hosted one on Vercel.
// Long tasks (planning, chat edits, AI research) answer with a stream of progress lines.
import { headerValue, recordUsage } from './clientprefs.js';
import { state } from './state.js';

// What went wrong, in words a traveller can act on, instead of "Failed to fetch" or a server's HTML error page.
const hosted = () => state.health?.mode === 'hosted';
function networkError(cause) {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const msg = offline ? 'You are offline. Check your internet connection and try again.'
    : hosted() ? 'Could not reach TripWeaver. Check your internet connection and try again in a moment.'
    : 'Could not reach TripWeaver on this PC. Check that the TripWeaver window is still open (start it again with Start TripWeaver.bat), then try again.';
  return Object.assign(new Error(msg), { network: true, cause });
}
const STATUS = {
  400: 'The request could not be used.', 401: 'This site needs its access code.', 403: 'This is not allowed here.', 404: 'Not found. It may have been deleted.',
  408: 'The server took too long to answer. Try again.', 413: 'That is too much to send at once.', 429: 'Too many requests at once. Wait a minute and try again.',
  500: 'Something went wrong on the server. Try again; if it keeps happening, restart TripWeaver.', 502: 'The server is not answering right now. Try again in a minute.',
  503: 'The server is busy or restarting. Try again in a minute.', 504: 'The server took too long to answer, perhaps at its time limit. Try again, or choose lighter research in Settings.'
};
function httpError(status, data) {
  // a JSON error from TripWeaver says what to do; an HTML page from a proxy or the host does not
  const own = typeof data?.error === 'string' && data.error.length < 600 && !/<\s*(html|!doctype|body|head)/i.test(data.error) ? data.error : null;
  const msg = own || STATUS[status] || `The server answered with an error (${status}). Try again.`;
  return Object.assign(new Error(msg), { status, service: data?.service, fields: data?.fields });
}
async function send(path, init) {
  try { return await fetch(path, init); } catch (e) { throw networkError(e); }
}

function headers(opts) {
  const h = { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) };
  const c = headerValue(); // hosted: the visitor's own keys, AI choice and location (the local server ignores it)
  if (c) h['X-TW-Client'] = c;
  return h;
}

export async function api(path, opts = {}) {
  const init = { ...opts, headers: headers(opts) };
  if (opts.body && typeof opts.body !== 'string') init.body = JSON.stringify(opts.body);
  const res = await send(path, init);
  let text;
  try { text = await res.text(); } catch (e) { throw networkError(e); }
  let data; try { data = text ? JSON.parse(text) : {}; } catch { data = { error: text }; }
  if (!res.ok) {
    if (res.status === 401 && data.locked) window.dispatchEvent(new CustomEvent('tw-locked'));
    throw httpError(res.status, data);
  }
  return data;
}

// POST and follow the progress stream: handlers.step/warn/spec/ops/done get each event; resolves with
// the result, rejects with the reason it stopped.
export async function stream(path, body = {}, handlers = {}) {
  const res = await send(path, { method: 'POST', headers: headers({ body }), body: JSON.stringify(body) });
  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => '');
    let data; try { data = JSON.parse(text); } catch { data = { error: text }; }
    if (res.status === 401 && data.locked) window.dispatchEvent(new CustomEvent('tw-locked'));
    throw httpError(res.status, data);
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
    try { chunk = await reader.read(); } catch (e) {
      throw Object.assign(new Error(typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'The connection was lost while planning (you are offline). When you are back online, plan it again; a finished trip may already be in My trips.'
        : 'The connection to TripWeaver was lost while planning. Try again; if it had nearly finished, the trip may already be in My trips.'), { network: true, cause: e });
    }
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
