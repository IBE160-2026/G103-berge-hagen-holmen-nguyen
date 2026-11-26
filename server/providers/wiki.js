'use strict';
// Wikipedia page summaries (cached for a month; Wikimedia rate-limits unauthenticated clients).
const { getJSON } = require('../lib/http');
const { cached } = require('../lib/cache');

let nextSlot = 0; // simple throttle: at most one uncached request every 1.2 s
async function throttle() {
  const now = Date.now(); const wait = Math.max(0, nextSlot - now);
  nextSlot = Math.max(now, nextSlot) + 1200;
  if (wait) await new Promise(r => setTimeout(r, wait));
}

async function summary(title) {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
  return cached('wiki', url, 30 * 86400e3, async () => {
    await throttle();
    const d = await getJSON(url, { service: 'Wikipedia', timeout: 12000, retries: 0 });
    if (d.type === 'disambiguation') return null; // "X may refer to…" is no use as a description
    return {
      title: d.title, description: d.description || null, extract: d.extract || null,
      url: d.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
      thumbnail: d.thumbnail?.source || null, source: 'Wikipedia (CC BY-SA 4.0)'
    };
  });
}

module.exports = { summary };
