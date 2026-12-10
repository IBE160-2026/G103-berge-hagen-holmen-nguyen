'use strict';
// Avinor open flight data: live departures/arrivals for Norwegian airports.
// Avinor asks clients not to poll more often than every 3 minutes, so results are cached for 3 minutes.
const { getText } = require('../lib/http');
const { cached } = require('../lib/cache');

const BASE = 'https://asrv.avinor.no';

const unxml = s => s == null ? null : s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");

async function nameTable(kind) { // kind: airlineNames | airportNames
  return cached('avinor-names', kind, 7 * 86400e3, async () => {
    const xml = await getText(`${BASE}/${kind}/v1.0`, { service: 'Avinor', encoding: 'latin1', timeout: 15000 });
    const map = {};
    const re = /<\w+Name\s+code="([^"]+)"\s+name="([^"]*)"\s*\/>/g; let m;
    while ((m = re.exec(xml))) map[m[1]] = unxml(m[2]);
    return map;
  });
}

async function statusTable() {
  return cached('avinor-names', 'flightStatuses', 7 * 86400e3, async () => {
    const xml = await getText(`${BASE}/flightStatuses/v1.0`, { service: 'Avinor', encoding: 'latin1', timeout: 15000 });
    const map = {}; const re = /code="([^"]+)"\s+statusTextEn="([^"]*)"/g; let m;
    while ((m = re.exec(xml))) map[m[1]] = m[2];
    return map;
  });
}

function tag(block, name) {
  const m = new RegExp(`<${name}>([^<]*)</${name}>`).exec(block);
  return m ? unxml(m[1]) : null;
}

async function board(airport, direction = 'D', { hoursBack = 1, hoursAhead = 12 } = {}) {
  const ap = String(airport).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
  const dir = direction === 'A' ? 'A' : 'D';
  const url = `${BASE}/XmlFeed/v1.0?airport=${ap}&direction=${dir}&TimeFrom=${hoursBack}&TimeTo=${hoursAhead}`;
  const [xml, airlines, airports, statuses] = await Promise.all([
    cached('avinor', url, 3 * 60e3, () => getText(url, { service: 'Avinor', encoding: 'latin1', timeout: 15000 }), { disk: false }),
    nameTable('airlineNames').catch(() => ({})),
    nameTable('airportNames').catch(() => ({})),
    statusTable().catch(() => ({ N: 'New info', E: 'New time', D: 'Departed', A: 'Arrived', C: 'Cancelled' }))
  ]);
  const lastUpdate = (/lastUpdate="([^"]+)"/.exec(xml) || [])[1] || null;
  const flights = [];
  const re = /<flight uniqueID="([^"]+)">([\s\S]*?)<\/flight>/g; let m;
  while ((m = re.exec(xml))) {
    const b = m[2];
    const st = /<status code="([^"]*)"(?: time="([^"]*)")?\s*\/>/.exec(b);
    const code = tag(b, 'airline');
    const other = tag(b, 'airport');
    const via = tag(b, 'via_airport');
    flights.push({
      id: m[1], flight: tag(b, 'flight_id'), airline: airlines[code] || code, airlineCode: code,
      scheduled: tag(b, 'schedule_time'), domInt: tag(b, 'dom_int'),
      otherAirport: other, otherName: airports[other] || other,
      via: via ? via.split(',').map(v => airports[v] || v) : [],
      gate: tag(b, 'gate'), checkIn: tag(b, 'check_in'), belt: tag(b, 'belt'),
      delayed: tag(b, 'delayed') === 'Y',
      status: st ? { code: st[1], text: statuses[st[1]] || st[1], time: st[2] || null } : null
    });
  }
  flights.sort((a, b) => (a.scheduled || '').localeCompare(b.scheduled || ''));
  return {
    airport: ap, airportName: airports[ap] || ap, direction: dir, lastUpdate, flights,
    source: { name: 'Avinor flight data', url: 'https://avinor.no/' }
  };
}

module.exports = { board, nameTable };
