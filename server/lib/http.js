'use strict';
// Outbound HTTP with timeouts, an identifying User-Agent, and clear errors.
const settings = require('./settings');

class UpstreamError extends Error {
  constructor(message, { status, service, url } = {}) {
    super(message); this.status = status; this.service = service; this.url = url;
  }
}

async function request(url, opts = {}) {
  const { timeout = 15000, headers = {}, method = 'GET', body, service = new URL(url).host, retries = 1 } = opts;
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, {
        method, body, signal: ctrl.signal,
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
        ? new UpstreamError(`${service} did not answer within ${Math.round(timeout / 1000)} s`, { service, url })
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
    try { detail = (await res.text()).slice(0, 300); } catch {}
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
