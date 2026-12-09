'use strict';
// Road routing with OSRM (FOSSGIS servers, falling back to the OSRM demo server).
const { getJSON } = require('../lib/http');
const { cached } = require('../lib/cache');

const SERVERS = {
  car: ['https://routing.openstreetmap.de/routed-car/route/v1/driving', 'https://router.project-osrm.org/route/v1/driving'],
  foot: ['https://routing.openstreetmap.de/routed-foot/route/v1/driving'],
  bike: ['https://routing.openstreetmap.de/routed-bike/route/v1/driving']
};
const TABLES = {
  car: ['https://routing.openstreetmap.de/routed-car/table/v1/driving', 'https://router.project-osrm.org/table/v1/driving']
};

const coords = pts => pts.map(p => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`).join(';');

async function tryEach(urls, suffix) {
  let last;
  for (const base of urls) {
    try {
      const j = await getJSON(base + suffix, { service: 'OSRM routing', timeout: 15000, retries: 0 });
      if (j.code !== 'Ok') throw new Error(j.message || j.code);
      return j;
    } catch (e) { last = e; }
  }
  throw last;
}

async function route(points, profile = 'car') {
  const suffix = `/${coords(points)}?overview=full&geometries=geojson&steps=true&annotations=false`;
  const key = profile + suffix;
  return cached('osrm', key, 7 * 86400e3, async () => {
    const j = await tryEach(SERVERS[profile] || SERVERS.car, suffix);
    const r = j.routes[0];
    const ferryKm = r.legs.flatMap(l => l.steps || []).filter(s => s.mode === 'ferry').reduce((t, s) => t + s.distance, 0) / 1000;
    return {
      distanceKm: Math.round(r.distance / 100) / 10,
      durationMin: Math.round(r.duration / 60),
      legs: r.legs.map(l => ({ distanceKm: Math.round(l.distance / 100) / 10, durationMin: Math.round(l.duration / 60) })),
      ferry: ferryKm > 0.2 ? { km: Math.round(ferryKm * 10) / 10 } : null,
      geometry: r.geometry.coordinates.map(([lon, lat]) => [Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5]),
      source: 'OSRM (OpenStreetMap data)'
    };
  });
}

// Travel-time matrix (minutes, km) between many points by car.
async function table(points) {
  const suffix = `/${coords(points)}?annotations=duration,distance`;
  return cached('osrm-table', suffix, 7 * 86400e3, async () => {
    const j = await tryEach(TABLES.car, suffix);
    return {
      minutes: j.durations.map(row => row.map(v => v == null ? null : Math.round(v / 60))),
      km: (j.distances || []).map(row => row.map(v => v == null ? null : Math.round(v / 100) / 10))
    };
  });
}

module.exports = { route, table };
