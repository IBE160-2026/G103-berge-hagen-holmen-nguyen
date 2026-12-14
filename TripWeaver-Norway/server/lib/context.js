'use strict';
// Per-request context. Hosted, each request carries the visitor's own settings (keys, AI choice,
// location) and the trip it works on; deep code reads them from here without passing them around.
const { AsyncLocalStorage } = require('async_hooks');
const als = new AsyncLocalStorage();

const run = (ctx, fn) => als.run(ctx, fn);
const get = () => als.getStore() || null;

// Milliseconds this request may still run. On Vercel a function stops after a fixed time, so long AI
// work checks this and finishes in time. Infinity when there is no limit (the Windows app).
const timeLeft = () => { const d = get()?.deadline; return d ? d - Date.now() : Infinity; };

module.exports = { run, get, timeLeft };
