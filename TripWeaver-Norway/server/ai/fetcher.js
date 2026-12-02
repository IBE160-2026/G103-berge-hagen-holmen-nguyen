'use strict';
// Reads a public web page for the AI: refuses local and private addresses, follows a few
// redirects, caps the size, and turns HTML into readable text plus any structured data
// (opening hours, prices, events) the page publishes as JSON-LD.
const dns = require('dns').promises;
const net = require('net');
const settings = require('../lib/settings');
const { cached } = require('../lib/cache');

const MAX_BYTES = 2.5e6;
const TIMEOUT = 15000;

// ---------------------------------------------------------------- address safety
function privateV4(ip) {
  const p = ip.split('.').map(Number);
  return p[0] === 10 || p[0] === 127 || p[0] === 0 || (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
    (p[0] === 192 && p[1] === 168) || (p[0] === 100 && p[1] >= 64 && p[1] <= 127) || (p[0] === 192 && p[1] === 0 && p[2] === 0) ||
    (p[0] === 198 && (p[1] === 18 || p[1] === 19)) || p[0] >= 224;
}
function privateIP(ip) {
  if (net.isIPv4(ip)) return privateV4(ip);
  const v = ip.toLowerCase();
  if (v === '::1' || v === '::') return true;
  if (v.startsWith('::ffff:')) return privateV4(v.slice(7));
  return /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith('ff');
}
async function assertPublic(u) {
  if (!/^https?:$/.test(u.protocol)) throw new Error('Only http and https pages can be read');
  if (u.username || u.password) throw new Error('Addresses with a user name are not allowed');
  if (u.port && !['80', '443', '8080'].includes(u.port)) throw new Error('Only standard web ports are allowed');
  const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host || host === 'localhost' || /\.(localhost|local|internal|lan|home|corp)$/.test(host)) throw new Error('Local addresses are not allowed');
  if (net.isIP(host)) { if (privateIP(host)) throw new Error('Private network addresses are not allowed'); return; }
  let addrs;
  try { addrs = await dns.lookup(host, { all: true }); } catch { throw new Error(`Could not find ${host}`); }
  if (!addrs.length || addrs.some(a => privateIP(a.address))) throw new Error('This address points into a private network');
}

// ---------------------------------------------------------------- HTML to text
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', aring: 'å', Aring: 'Å', oslash: 'ø', Oslash: 'Ø', aelig: 'æ', AElig: 'Æ', eacute: 'é', euro: '€', copy: '©', reg: '®', deg: '°', middot: '·', bull: '•', times: '×', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', shy: '' };
function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); try { return String.fromCodePoint(n); } catch { return ''; } }
    return ENT[e] ?? ENT[e.toLowerCase()] ?? m;
  });
}
const attr = (tag, name) => { const m = new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag); return m ? decode(m[2] ?? m[3] ?? m[4] ?? '') : null; };

function metaOf(html) {
  const out = {};
  const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html); if (t) out.title = decode(t[1]).replace(/\s+/g, ' ').trim();
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0]; const key = (attr(tag, 'name') || attr(tag, 'property') || '').toLowerCase(); const val = attr(tag, 'content');
    if (!val) continue;
    if (key === 'description' || key === 'og:description') out.description = out.description || val.trim();
    if (key === 'og:title' && !out.title) out.title = val.trim();
    if (key === 'article:modified_time' || key === 'og:updated_time') out.updated = val;
  }
  const lang = /<html[^>]*\blang\s*=\s*["']?([\w-]+)/i.exec(html); if (lang) out.lang = lang[1];
  return out;
}

// Keep the parts of schema.org data that matter for a trip.
function structured(html) {
  const out = [];
  const KEEP = ['@type', 'name', 'description', 'url', 'telephone', 'email', 'priceRange', 'openingHours', 'startDate', 'endDate', 'eventStatus', 'duration', 'servesCuisine', 'acceptsReservations', 'isAccessibleForFree', 'availability'];
  const walk = (o, depth = 0) => {
    if (!o || typeof o !== 'object' || depth > 5 || out.length >= 12) return;
    if (Array.isArray(o)) { o.forEach(x => walk(x, depth + 1)); return; }
    if (o['@graph']) walk(o['@graph'], depth + 1);
    const type = [].concat(o['@type'] || []).join(',');
    if (!type || /WebSite|WebPage|BreadcrumbList|SearchAction|ImageObject|SiteNavigation|ListItem|Organization$/.test(type) && !o.openingHours && !o.openingHoursSpecification) {
      for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v, depth + 1);
      return;
    }
    const x = {};
    for (const k of KEEP) if (o[k] != null && o[k] !== '') x[k] = typeof o[k] === 'string' ? o[k].slice(0, 300) : o[k];
    if (o.address) x.address = typeof o.address === 'string' ? o.address : [o.address.streetAddress, o.address.postalCode, o.address.addressLocality].filter(Boolean).join(', ');
    if (o.geo?.latitude) x.geo = { lat: Number(o.geo.latitude), lon: Number(o.geo.longitude) };
    if (o.openingHoursSpecification) x.openingHoursSpecification = [].concat(o.openingHoursSpecification).slice(0, 14).map(s => ({ days: [].concat(s.dayOfWeek || []).map(d => String(d).replace(/.*\//, '')).join(','), opens: s.opens, closes: s.closes, validFrom: s.validFrom, validThrough: s.validThrough }));
    const offers = [].concat(o.offers || []).slice(0, 8).map(f => ({ name: f.name, price: f.price ?? f.lowPrice, highPrice: f.highPrice, currency: f.priceCurrency, validFrom: f.validFrom, availability: f.availability ? String(f.availability).replace(/.*\//, '') : undefined })).filter(f => f.price != null || f.name);
    if (offers.length) x.offers = offers;
    if (o.location) x.location = typeof o.location === 'string' ? o.location : o.location.name || o.location.address?.addressLocality;
    if (Object.keys(x).length > 1) out.push(x);
    for (const k of ['subEvent', 'event', 'containsPlace', 'hasMenu']) if (o[k]) walk(o[k], depth + 1);
  };
  for (const m of html.matchAll(/<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1].trim())); } catch { /* broken JSON-LD is common */ }
  }
  return out;
}

const LINK_HINT = /pris|price|prices|ticket|billett|book|booking|åpningstid|opening|hours|timetable|rutetid|schedule|menu|meny|tour|tur|activities|aktivitet|contact|kontakt|season|sesong|event|program|calendar|kalender|faq|praktisk|practical|getting/i;
function linksOf(html, base) {
  const out = []; const seen = new Set();
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = attr(m[1], 'href'); if (!href || href.startsWith('#') || /^(javascript|mailto|tel):/i.test(href)) continue;
    let abs; try { abs = new URL(href, base).href; } catch { continue; }
    const text = decode(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!text || seen.has(abs) || !(LINK_HINT.test(text) || LINK_HINT.test(abs))) continue;
    seen.add(abs); out.push({ text, url: abs });
    if (out.length >= 25) break;
  }
  return out;
}

function htmlToText(html) {
  let h = html.replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe|canvas|object|head)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, ' ');
  h = h.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (m, n, t) => `\n\n${'#'.repeat(Math.min(3, +n))} ${t.replace(/<[^>]+>/g, ' ').trim()}\n`)
    .replace(/<li\b[^>]*>/gi, '\n- ').replace(/<(td|th)\b[^>]*>/gi, ' | ')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|section|article|tr|table|ul|ol|dl|dt|dd|header|footer|main|aside|figure|figcaption|blockquote|form|label)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  const lines = decode(h).split('\n').map(l => l.replace(/[ \t ]+/g, ' ').trim()).filter(l => l && l !== '|' && l !== '-');
  // drop repeated lines (menus, cookie notices) but keep the first copy
  const seen = new Set(); const out = [];
  for (const l of lines) { const k = l.toLowerCase(); if (l.length < 120 && seen.has(k)) continue; seen.add(k); out.push(l); }
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

// Lines around the words asked for, so a long page still answers the question.
function focus(text, find, maxChars) {
  const words = String(find || '').toLowerCase().split(/[,;]|\s+/).map(w => w.trim()).filter(w => w.length >= 3).slice(0, 8);
  if (!words.length) return null;
  const lines = text.split('\n'); const keep = new Set();
  lines.forEach((l, i) => { const low = l.toLowerCase(); if (words.some(w => low.includes(w))) for (let k = i - 2; k <= i + 3; k++) if (k >= 0 && k < lines.length) keep.add(k); });
  if (!keep.size) return null;
  let out = ''; let last = -2;
  for (const i of [...keep].sort((a, b) => a - b)) { if (i !== last + 1) out += '\n…\n'; out += lines[i] + '\n'; last = i; if (out.length > maxChars) break; }
  return out.slice(0, maxChars);
}

// ---------------------------------------------------------------- fetching
async function readCapped(res) {
  const reader = res.body?.getReader?.();
  if (!reader) return Buffer.from(await res.arrayBuffer()).subarray(0, MAX_BYTES);
  const chunks = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); size += value.length;
    if (size >= MAX_BYTES) { try { await reader.cancel(); } catch {} break; }
  }
  return Buffer.concat(chunks.map(c => Buffer.from(c)));
}

function charsetOf(type, buf) {
  const m = /charset=([\w-]+)/i.exec(type || '') || /<meta[^>]+charset=["']?([\w-]+)/i.exec(buf.subarray(0, 4000).toString('latin1'));
  const cs = (m?.[1] || 'utf-8').toLowerCase();
  return cs === 'iso-8859-1' || cs === 'latin1' ? 'windows-1252' : cs;
}

async function rawFetch(url) {
  let u = new URL(url);
  for (let hop = 0; hop < 6; hop++) {
    await assertPublic(u);
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
    let res;
    try {
      res = await fetch(u.href, {
        redirect: 'manual', signal: ctrl.signal,
        headers: {
          'User-Agent': `Mozilla/5.0 (compatible; ${settings.userAgent()})`, 'Accept-Language': 'en,nb;q=0.8,no;q=0.7',
          Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,text/plain;q=0.8,*/*;q=0.5'
        }
      });
    } catch (e) { clearTimeout(timer); throw new Error(e.name === 'AbortError' ? `${u.hostname} did not answer within ${TIMEOUT / 1000} s` : `${u.hostname} could not be reached`); }
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      clearTimeout(timer);
      const loc = res.headers.get('location'); if (!loc) throw new Error('Redirect without a target');
      u = new URL(loc, u); continue;
    }
    try {
      const buf = await readCapped(res);
      return { status: res.status, type: res.headers.get('content-type') || '', buf, finalUrl: u.href };
    } finally { clearTimeout(timer); }
  }
  throw new Error('Too many redirects');
}

// Fallback for pages built in the browser (little text in the HTML): Tavily's extract endpoint.
async function tavilyExtract(url) {
  const s = settings.get();
  const headers = { 'Content-Type': 'application/json' };
  if (s.keys.tavily) headers.Authorization = `Bearer ${s.keys.tavily}`; else headers['X-Tavily-Access-Mode'] = 'keyless';
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch('https://api.tavily.com/extract', { method: 'POST', headers, body: JSON.stringify({ urls: [url] }), signal: ctrl.signal });
    if (!res.ok) return null;
    const j = await res.json();
    return j.results?.[0]?.raw_content || null;
  } catch { return null; } finally { clearTimeout(timer); }
}

/**
 * readPage(url, { find, maxChars }) -> { url, title, description, text, structured, links, truncated }
 */
async function readPage(url, { find = null, maxChars = 7000 } = {}) {
  let u; try { u = new URL(String(url).trim()); } catch { throw new Error('That is not a web address'); }
  maxChars = Math.max(1500, Math.min(16000, Number(maxChars) || 7000));
  const page = await cached('page', u.href, 6 * 3600e3, async () => {
    const r = await rawFetch(u.href);
    if (r.status >= 400) throw new Error(`${u.hostname} answered ${r.status}${r.status === 403 ? ' (the site blocks automated readers)' : ''}`);
    const type = r.type.toLowerCase();
    const body = new TextDecoder(charsetOf(type, r.buf), { fatal: false }).decode(r.buf);
    if (/pdf/.test(type)) {
      const ext = await tavilyExtract(r.finalUrl);
      if (ext) return { url: r.finalUrl, title: 'PDF document', text: ext, structured: [], links: [] };
      throw new Error('This is a PDF; it could not be read');
    }
    if (/json/.test(type)) return { url: r.finalUrl, title: u.hostname, text: body, structured: [], links: [] };
    if (!/html|xml/.test(type) && !/text\//.test(type)) throw new Error(`Not a text page (${type || 'unknown type'})`);
    if (!/html/.test(type) && !/<html/i.test(body.slice(0, 500))) return { url: r.finalUrl, title: u.hostname, text: body, structured: [], links: [] };
    const meta = metaOf(body);
    let text = htmlToText(body);
    let via = null;
    if (text.length < 400) {
      // probably built with JavaScript: try an extraction service
      const ext = await tavilyExtract(r.finalUrl);
      if (ext && ext.length > text.length) { text = ext; via = 'Tavily extract'; }
    }
    return { url: r.finalUrl, title: meta.title || u.hostname, description: meta.description || null, lang: meta.lang || null, updated: meta.updated || null, text, structured: structured(body), links: linksOf(body, r.finalUrl), via };
  }, { staleOnError: true });
  const focused = find ? focus(page.text, find, maxChars - 600) : null;
  const text = focused ? `${page.text.slice(0, 500)}\n…\n[Parts matching "${find}"]\n${focused}` : page.text.slice(0, maxChars);
  return {
    url: page.url, title: page.title, description: page.description, lang: page.lang, updated: page.updated,
    text, truncated: page.text.length > text.length, fullLength: page.text.length,
    structured: page.structured?.slice(0, 8) || [], links: page.links?.slice(0, 20) || [], via: page.via || undefined
  };
}

module.exports = { readPage, assertPublic, privateIP, htmlToText, structured };
