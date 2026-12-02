'use strict';
// Language model access for the planner. The heavy lifting (providers, tools, usage) lives in
// server/ai; this file keeps the small interface the rest of the planner uses.
const cfg = require('../ai/config');
const agent = require('../ai/agent');
const { extractJSON } = require('../ai/json');

function available() { return cfg.available(); }
function describe() { return cfg.describe(); }

async function complete({ system, user, maxTokens = 2500, json = true, timeout = 90000, feature = 'text' }) {
  return agent.simple({ system, user, maxTokens, json, timeout, feature });
}
async function completeJSON(opts) { return agent.simpleJSON({ feature: 'text', ...opts }); }

// Settings "Test": a plain answer first, then one tool call, so a model that cannot use tools is spotted.
async function test() {
  const c = cfg.config();
  if (!c) throw new Error('Choose a provider and add its key first');
  const out = await agent.simpleJSON({ feature: 'test', system: 'Reply with JSON only.', user: 'Return {"ok": true, "hello": "Norway"}', maxTokens: 60, timeout: 45000 });
  if (!out.ok) return { ok: false, detail: `${c.label} answered, but not as expected` };
  let tools = 'Tool use could not be checked';
  try {
    const r = await agent.run({
      feature: 'test', web: false, json: true, maxTokens: 300, tools: ['daylight'], limits: { rounds: 2 },
      system: 'You are testing tool use. Call the daylight tool once, then reply with JSON only: {"ok": true, "sunrise": "HH:MM or null"}.',
      input: 'Get daylight for latitude 69.65, longitude 18.96 on 2026-06-21.'
    });
    tools = r.usage?.toolCalls ? 'tool use works' : 'the model answered without using tools (local models may not support them)';
  } catch (e) { tools = `tool use failed (${e.message.slice(0, 120)})`; }
  const d = cfg.describe();
  return { ok: true, detail: `${c.label} answered; ${tools}. Web research: ${d.searchLabel}.` };
}

module.exports = { available, describe, complete, completeJSON, extractJSON, test, DEFAULT_MODELS: cfg.DEFAULT_MODELS };
