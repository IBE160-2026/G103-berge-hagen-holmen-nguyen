'use strict';
// Getting JSON out of model replies: strips thinking tags and code fences, finds the first object,
// and if the reply was cut off, closes open strings and brackets so the finished part survives.

function stripNoise(text) {
  let t = String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/<\/?(answer|json|output)>/g, '').trim();
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  if (fence && fence[1].includes('{')) t = fence[1];
  return t;
}

// Scan from the first "{" and return the balanced object text (or the whole tail if unbalanced).
function sliceObject(t) {
  const start = t.indexOf('{');
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < t.length; i++) {
    const ch = t[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') { depth--; if (depth === 0) return { text: t.slice(start, i + 1), complete: true }; }
  }
  return { text: t.slice(start), complete: false };
}

// Close a JSON text that was cut off mid-way.
function closeJSON(s) {
  const stack = []; let inStr = false, esc = false, lastSafe = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{' || ch === '[') stack.push(ch === '{' ? '}' : ']');
    else if (ch === '}' || ch === ']') stack.pop();
    if (!inStr && (ch === ',' || ch === '{' || ch === '[' || ch === '}' || ch === ']')) lastSafe = i;
  }
  let out = s;
  if (inStr) out += '"';
  // drop a dangling key or a trailing comma so the object stays valid
  out = out.replace(/,\s*"[^"]*"\s*:?\s*"?[^"{}[\],]*$/, '').replace(/,\s*$/, '').replace(/:\s*$/, ': null');
  try { JSON.parse(out + stack.slice().reverse().join('')); return out + stack.slice().reverse().join(''); } catch {}
  // fall back to the last structural character we saw outside a string
  out = s.slice(0, lastSafe + 1).replace(/,\s*$/, '');
  const st = []; inStr = false; esc = false;
  for (const ch of out) {
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true; else if (ch === '{' || ch === '[') st.push(ch === '{' ? '}' : ']'); else if (ch === '}' || ch === ']') st.pop();
  }
  return out + st.reverse().join('');
}

function extractJSON(text) {
  if (!text) throw new Error('Empty reply from the model');
  const t = stripNoise(text);
  const obj = sliceObject(t);
  if (!obj) throw new Error('The model did not return JSON');
  const tryParse = s => { try { return JSON.parse(s); } catch { return JSON.parse(s.replace(/,\s*([}\]])/g, '$1')); } };
  if (obj.complete) return tryParse(obj.text);
  const fixed = closeJSON(obj.text);
  const out = tryParse(fixed);
  Object.defineProperty(out, '__truncated', { value: true, enumerable: false });
  return out;
}

module.exports = { extractJSON, closeJSON };
