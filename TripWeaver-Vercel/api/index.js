'use strict';
// Vercel Function: every /api/* request comes here (see the rewrites in vercel.json) and goes to the
// same router the Windows app uses. Pages, scripts and photos are served by Vercel's CDN from public/.
const { handle } = require('../server/app');

module.exports = (req, res) => handle(req, res);
