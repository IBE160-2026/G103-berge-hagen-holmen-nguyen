'use strict';
// Outbound HTTP with timeouts, an identifying User-Agent, and clear errors.
const settings = require('./settings');
const context = require('./context');

class UpstreamError extends Error {
  constructor(message, { status, service, url } = {}) {
    super(message); this.status = status; this.service = service; this.url = url;
  }
}

async function request(url, opts = {}) {
  const { timeout = 15000, headers = {}, method = 'GET', body, service = new URL(url).host, retries = 1, redirect = 'follow' } = opts;
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    // hosted on Vercel, no call may outlive the request (see context.timeLeft)
    const left = context.timeLeft();
    if (left < 1500) throw lastErr || new UpstreamError(`${service} was not asked: the hosted app ran out of time for this request`, { service, url });
    const wait = Math.min(timeout, left);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), wait);
    try {
      const res = await fetch(url, {
        method, body, signal: ctrl.signal, redirect,
        headers: { 'User-Agent': settings.userAgent(), 'Accept-Language': 'en', ...headers }
      });
      if (res.status === 429 || res.status >= 500) {
        lastErr = new UpstreamError(`${service} answered ${res.status}`, { status: res.status, service, url });
        if (attempt < retries) { await new Promise(r => setTimeout(r, 800 * (attempt + 1))); continue; }
        throw lastErr;
      }
      return res;
    } catch (e) {
      lastErr = e.name === 'AbortError'
        ? new UpstreamError(`${service} did not answer within ${Math.round(wait / 1000)} s${wait < timeout ? ' (the time left for this request on the hosted app)' : ''}`, { service, url })
        : (e instanceof UpstreamError ? e : new UpstreamError(`${service} could not be reached (${e.cause?.code || e.message})`, { service, url }));
      if (attempt < retries) { await new Promise(r => setTimeout(r, 600 * (attempt + 1))); continue; }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

async function getJSON(url, opts = {}) {
  const res = await request(url, { ...opts, headers: { Accept: 'application/json', ...(opts.headers || {}) } });
  if (!res.ok) {
    let detail = '';
    try {
      const text = await res.text();
      // error pages in HTML say nothing useful to a traveller; keep short plain-text or JSON reasons only
      detail = /^\s*</.test(text) ? '' : text.replace(/\s+/g, ' ').trim().slice(0, 200);
    } catch {}
    throw new UpstreamError(`${opts.service || new URL(url).host} answered ${res.status}${detail ? ': ' + detail : ''}`, { status: res.status, service: opts.service, url });
  }
  return res.json();
}

async function postJSON(url, data, opts = {}) {
  return getJSON(url, { ...opts, method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
}

async function getText(url, opts = {}) {
  const res = await request(url, opts);
  if (!res.ok) throw new UpstreamError(`${opts.service || new URL(url).host} answered ${res.status}`, { status: res.status, service: opts.service, url });
  if (opts.encoding) {
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.toString(opts.encoding);
  }
  return res.text();
}

module.exports = { request, getJSON, postJSON, getText, UpstreamError };
