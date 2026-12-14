'use strict';
// Where the app keeps its files, and whether it runs as the Windows app or hosted (Vercel).
// Hosted, the code folder is read-only: caches go to the temporary folder, trips live in the
// visitor's browser (and in a Redis database when one is connected), settings in env variables.
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const HOSTED = !!process.env.VERCEL || process.env.TW_MODE === 'hosted';
const DATA = process.env.TW_DATA_DIR || (process.env.VERCEL ? path.join(os.tmpdir(), 'tripweaver') : path.join(ROOT, 'data'));

module.exports = { ROOT, HOSTED, DATA, PUBLIC: path.join(ROOT, 'public') };
