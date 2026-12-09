'use strict';
// TripWeaver Norway: the local web server for the Windows app. No npm packages needed; Node.js 18 or
// newer. The routes live in app.js, which the hosted version (api/index.js on Vercel) shares.
const major = Number(process.versions.node.split('.')[0]);
if (major < 18) {
  console.error(`\n  TripWeaver needs Node.js 18 or newer. This is Node ${process.versions.node}.\n  Use the copy in the "runtime" folder (Start TripWeaver.bat does this automatically) or install the LTS version from https://nodejs.org\n`);
  process.exit(1);
}

const http = require('http');
const { spawn } = require('child_process');
const settings = require('./lib/settings');
const llm = require('./providers/llm');
const { handle } = require('./app');

const server = http.createServer((req, res) => { handle(req, res); });

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try { spawn(cmd[0], cmd[1], { detached: true, stdio: 'ignore', windowsVerbatimArguments: process.platform === 'win32' }).unref(); } catch {}
}

function listen(port, attempts = 0) {
  server.once('error', err => {
    if (err.code === 'EADDRINUSE' && attempts < 10) { listen(port + 1, attempts + 1); }
    else { console.error('Could not start the server:', err.message); process.exit(1); }
  });
  server.listen(port, process.env.HOST || '127.0.0.1', () => {
    const url = `http://localhost:${port}`;
    const ai = llm.describe();
    console.log('');
    console.log('  TripWeaver Norway is running');
    console.log(`  Open ${url} in your browser`);
    console.log(`  Planner: ${ai.label}`);
    console.log(`  Maps: ${settings.get().keys.googleMaps ? 'Google Maps (falls back to OpenStreetMap)' : 'OpenStreetMap'}`);
    console.log('  Close this window or press Ctrl+C to stop.');
    console.log('');
    if (process.argv.includes('--open')) openBrowser(url);
  });
}

const n = Number(process.env.PORT);
listen(Number.isFinite(n) && n > 0 ? n : 8686);
module.exports = { server };
