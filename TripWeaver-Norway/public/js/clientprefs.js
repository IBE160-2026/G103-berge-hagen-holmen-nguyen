// The visitor's own settings on the hosted app: AI keys and model, where trips start, home city and
// the access code. Kept in this browser only and sent with each request to the app's server.
const KEY = 'tw-client';

export function readPrefs() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}
export function writePrefs(next) {
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: settings last for this visit */ }
  memo = next;
}
let memo = null;
const current = () => memo || (memo = readPrefs());

// Merge a patch: { keys:{…}, ai:{…}, prefs:{…}, access } — empty strings remove a value.
export function updatePrefs(patch) {
  const p = JSON.parse(JSON.stringify(current()));
  for (const sec of ['keys', 'ai', 'prefs']) {
    if (!patch[sec]) continue;
    p[sec] = p[sec] || {};
    for (const [k, v] of Object.entries(patch[sec])) {
      if (v === '' || v == null) delete p[sec][k]; else p[sec][k] = v;
    }
  }
  if ('access' in patch) { if (patch.access) p.access = patch.access; else delete p.access; }
  writePrefs(p);
  return p;
}
export const prefs = () => current();

// Header value: base64url of the JSON (UTF-8, so place names like Tromsø survive).
export function headerValue() {
  const p = current();
  if (!p || !Object.keys(p).length) return '';
  const bytes = new TextEncoder().encode(JSON.stringify(p));
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// AI usage on the hosted app: each visitor's own meter, kept in this browser.
const USAGE = 'tw-usage';
const monthKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Oslo', year: 'numeric', month: '2-digit' }).format(new Date());
const blank = () => ({ tasks: 0, inputTokens: 0, outputTokens: 0, webSearches: 0, pageReads: 0, toolCalls: 0, usd: 0, byFeature: {} });
function readUsage() { try { return JSON.parse(localStorage.getItem(USAGE) || '{}'); } catch { return {}; } }
export function recordUsage(e) {
  if (!e) return;
  const d = readUsage(); d.months = d.months || {}; d.recent = d.recent || [];
  const m = d.months[monthKey()] ||= blank();
  m.tasks++; m.inputTokens += e.inputTokens || 0; m.outputTokens += e.outputTokens || 0; m.webSearches += e.webSearches || 0;
  m.pageReads += e.pageReads || 0; m.toolCalls += e.toolCalls || 0; m.usd = Math.round((m.usd + (e.usd || 0)) * 10000) / 10000;
  const f = m.byFeature[e.feature] ||= { tasks: 0, usd: 0 }; f.tasks++; f.usd = Math.round((f.usd + (e.usd || 0)) * 10000) / 10000;
  d.recent = [e, ...d.recent].slice(0, 30);
  try { localStorage.setItem(USAGE, JSON.stringify(d)); } catch {}
}
export function usageSummary() {
  const d = readUsage();
  return { month: monthKey(), current: d.months?.[monthKey()] || blank(), recent: (d.recent || []).slice(0, 12), note: 'Estimated from list prices, for this browser. The provider’s dashboard shows the actual bill.' };
}
export function resetUsage() { try { localStorage.removeItem(USAGE); } catch {} return usageSummary(); }
