'use strict';
// OpenStreetMap: Overpass (places near a point) and Nominatim (fallback search).
const { request, getJSON, UpstreamError } = require('../lib/http');
const { cached } = require('../lib/cache');
const U = require('../lib/util');

const MIRRORS = (process.env.OVERPASS_MIRRORS || [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
].join(',')).split(',').map(s => s.trim()).filter(Boolean);
const brokenUntil = new Map(); // mirror -> timestamp; skip mirrors that failed recently

async function overpass(query) {
  return cached('overpass', query, 24 * 3600e3, async () => {
    let lastErr;
    const order = [...MIRRORS].sort((a, b) => (brokenUntil.get(a) || 0) - (brokenUntil.get(b) || 0));
    for (const url of order) {
      if ((brokenUntil.get(url) || 0) > Date.now()) { lastErr = lastErr || new Error('Overpass mirrors are busy'); continue; }
      try {
        const res = await request(url, {
          method: 'POST', service: 'OpenStreetMap Overpass', timeout: 10000, retries: 0,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
          body: 'data=' + encodeURIComponent(query)
        });
        if (!res.ok) throw new UpstreamError(`Overpass answered ${res.status}`, { status: res.status });
        const text = await res.text();
        if (!text.startsWith('{')) throw new UpstreamError('Overpass returned an error page');
        return JSON.parse(text);
      } catch (e) { lastErr = e; brokenUntil.set(url, Date.now() + 5 * 60e3); }
    }
    throw lastErr || new Error('Overpass unavailable');
  });
}

// Category -> Overpass selectors (without the area filter) and default search radius in metres.
const CATS = {
  hotel: { r: 4000, q: ['nwr["tourism"~"^(hotel|guest_house|hostel|motel|apartment|chalet)$"]["name"]'] },
  cabin: { r: 25000, q: ['nwr["tourism"~"^(chalet|alpine_hut|wilderness_hut|camp_site)$"]["name"]'] },
  restaurant: { r: 1500, q: ['nwr["amenity"="restaurant"]["name"]'] },
  cafe: { r: 1200, q: ['nwr["amenity"="cafe"]["name"]'] },
  bar: { r: 1500, q: ['nwr["amenity"~"^(bar|pub|biergarten)$"]["name"]'] },
  museum: { r: 6000, q: ['nwr["tourism"="museum"]["name"]'] },
  sight: { r: 5000, q: ['nwr["tourism"~"^(attraction|artwork)$"]["name"]', 'nwr["historic"~"^(monument|castle|fort|church|ruins|archaeological_site|ship|building)$"]["name"]'] },
  viewpoint: { r: 15000, q: ['nwr["tourism"="viewpoint"]["name"]'] },
  church: { r: 15000, q: ['nwr["amenity"="place_of_worship"]["religion"="christian"]["name"]'] },
  hike: { r: 25000, q: ['node["natural"="peak"]["name"]', 'nwr["tourism"~"^(alpine_hut|wilderness_hut)$"]["name"]', 'nwr["highway"="trailhead"]'] },
  ski: { r: 30000, q: ['nwr["landuse"="winter_sports"]["name"]', 'nwr["sport"~"skiing"]["name"]["leisure"]'] },
  cablecar: { r: 20000, q: ['nwr["aerialway"~"^(cable_car|gondola|funicular)$"]["name"]', 'nwr["railway"="funicular"]["name"]'] },
  spa: { r: 8000, q: ['nwr["leisure"~"^(sauna|spa)$"]["name"]', 'nwr["amenity"~"^(sauna|spa|public_bath)$"]["name"]'] },
  sauna: { r: 10000, q: ['nwr["leisure"="sauna"]["name"]', 'nwr["amenity"="sauna"]["name"]', 'nwr["sauna"="yes"]["name"]', 'nwr["amenity"="public_bath"]["name"]'] },
  swim: { r: 10000, q: ['nwr["leisure"~"^(swimming_pool|water_park|swimming_area)$"]["name"]["access"!="private"]', 'nwr["leisure"="bathing_place"]["name"]'] },
  beach: { r: 20000, q: ['nwr["natural"="beach"]["name"]'] },
  bowling: { r: 25000, q: ['nwr["leisure"="bowling_alley"]', 'nwr["sport"~"^(10pin|9pin|bowling)$"]["name"]'] },
  diving: { r: 60000, q: ['nwr["shop"="scuba_diving"]', 'nwr["sport"="scuba_diving"]["name"]', 'nwr["amenity"="dive_centre"]'] },
  boat: { r: 15000, q: ['nwr["amenity"="boat_rental"]["name"]', 'nwr["name"~"(fjord ?cruise|fjordcruise|sightseeing|(^| )rib( |$)|båttur|boat tour|cruise)",i]["amenity"!="restaurant"]'] },
  kayak: { r: 25000, q: ['nwr["amenity"="boat_rental"]["name"]', 'nwr["name"~"(kayak|kajakk|padling|paddl)",i]'] },
  bike: { r: 8000, q: ['nwr["amenity"="bicycle_rental"]', 'nwr["service:bicycle:rental"="yes"]["name"]'] },
  climbing: { r: 40000, q: ['nwr["sport"="climbing"]["name"]', 'nwr["highway"="via_ferrata"]', 'nwr["name"~"via ferrata",i]'] },
  golf: { r: 30000, q: ['nwr["leisure"="golf_course"]["name"]'] },
  cinema: { r: 8000, q: ['nwr["amenity"="cinema"]["name"]'] },
  theatre: { r: 6000, q: ['nwr["amenity"~"^(theatre|arts_centre|concert_hall)$"]["name"]'] },
  shopping: { r: 2000, q: ['nwr["shop"~"^(mall|department_store|outdoor|gift|art|craft)$"]["name"]'] },
  park: { r: 6000, q: ['nwr["leisure"~"^(park|garden)$"]["name"]', 'nwr["boundary"="national_park"]["name"]'] },
  zoo: { r: 40000, q: ['nwr["tourism"~"^(zoo|aquarium|theme_park)$"]["name"]'] },
  winery: { r: 60000, q: ['nwr["craft"~"^(winery|cider|brewery|distillery)$"]["name"]', 'nwr["landuse"="vineyard"]["name"]', 'nwr["name"~"(sider|cider|vingård|vineyard|winery|bryggeri|brewery)",i]["shop"]'] },
  fishing: { r: 30000, q: ['nwr["shop"="fishing"]["name"]', 'nwr["name"~"(fishing|fiske|havfiske)",i]["tourism"]'] },
  dogsled: { r: 60000, q: ['nwr["name"~"(husky|hundeslede|dog ?sled|sled ?dog|hundespann)",i]["emergency"!~"."]["highway"!~"."]'] },
  aurora: { r: 40000, q: ['nwr["name"~"(nordlys|aurora|northern lights)",i]["tourism"]', 'nwr["name"~"(nordlys|aurora|northern lights)",i]["office"]', 'nwr["name"~"(nordlys|aurora|northern lights)",i]["shop"]'] },
  whale: { r: 60000, q: ['nwr["name"~"(whale|hval|marine safari|sea safari|havsafari)",i]["emergency"!~"."]["highway"!~"."]'] },
  safari: { r: 60000, q: ['nwr["name"~"(safari|reindeer|reinsdyr|snowmobile|snøscooter|sami|lavvo)",i]["tourism"]', 'nwr["name"~"(safari|reindeer|reinsdyr|snowmobile|snøscooter)",i]["office"]'] },
  rail: { r: 15000, q: ['nwr["railway"="station"]["name"]'] },
  ferry: { r: 15000, q: ['nwr["amenity"="ferry_terminal"]["name"]'] },
  market: { r: 3000, q: ['nwr["amenity"="marketplace"]["name"]', 'nwr["name"~"(julemarked|christmas market|julebyen)",i]'] }
};

function normalize(el, cat, center) {
  const t = el.tags || {};
  const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
  if (lat == null || lon == null) return null;
  const name = (t.name || t['name:en'] || (cat === 'bowling' ? 'Bowling alley' : cat === 'diving' ? 'Dive centre' : '')).split(';')[0].trim();
  if (!name) return null;
  // beauty salons are often tagged as spas; they are not what a sauna or spa request means
  if ((cat === 'spa' || cat === 'sauna') && (/nail|negl|hair|fris[øo]r|beauty|skj[øo]nnhet|lash|brow|tattoo|barber|hud ?pleie|massasje ?klinikk/i.test(name) || t.shop)) return null;
  if (cat === 'sauna' && !/sauna|badstu|bad\b|bath|spa/i.test(name + ' ' + (t.leisure || '') + ' ' + (t.amenity || '') + ' ' + (t.sauna || ''))) return null;
  let website = t.website || t['contact:website'] || t.url || null;
  if (website && !/^https?:\/\//i.test(website)) website = 'https://' + website;
  const addr = [t['addr:street'] && `${t['addr:street']} ${t['addr:housenumber'] || ''}`.trim(), t['addr:city'] || t['addr:place']].filter(Boolean).join(', ');
  const kind = t.tourism || t.amenity || t.leisure || t.shop || t.historic || t.craft || t.natural || t.sport || t.aerialway || t.railway || t.office || cat;
  return {
    id: `osm:${el.type}/${el.id}`, name, nameEn: t['name:en'] || null, lat, lon, cat, kind,
    distanceKm: center ? Math.round(U.haversineKm(center, { lat, lon }) * 100) / 100 : null,
    address: addr || null, website, phone: t.phone || t['contact:phone'] || null,
    openingHours: t.opening_hours || null, cuisine: t.cuisine ? t.cuisine.replace(/_/g, ' ').replace(/;/g, ', ') : null,
    stars: t.stars ? Number(String(t.stars).replace(/[^0-9.]/g, '')) || null : null,
    outdoorSeating: t.outdoor_seating === 'yes', wheelchair: t.wheelchair || null,
    vegetarian: t['diet:vegetarian'] || null, vegan: t['diet:vegan'] || null,
    elevation: t.ele ? Number(t.ele) || null : null, fee: t.fee || null, rooms: t.rooms ? Number(t.rooms) || null : null,
    description: t.description || null, wikipedia: t.wikipedia || null, wikidata: t.wikidata || null, operator: t.operator || null,
    source: 'OpenStreetMap', sourceUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`
  };
}

// Nominatim phrases per category (fallback when Overpass is busy). Max one request per second.
const NOT_VENUE_CAT = /^(emergency|highway|boundary|landuse|man_made|power|barrier|waterway|building|place|aeroway)$/;
const NOT_VENUE_TYPE = /^(defibrillator|parking|parking_space|toilets|waste_basket|waste_disposal|bench|post_box|recycling|atm|charging_station|fuel|vending_machine|telephone|shelter|bicycle_parking|drinking_water|fire_hydrant|grit_bin|letter_box|post_office|clock|hunting_stand|bus_stop|platform)$/;

const PHRASES = {
  hotel: ['hotel', 'guest house'], cabin: ['chalet', 'hut'], restaurant: ['restaurant'], cafe: ['cafe'], bar: ['bar', 'pub'],
  museum: ['museum'], sight: ['attraction'], viewpoint: ['viewpoint'], church: ['church'], hike: ['peak'], ski: ['ski', 'alpinsenter'],
  cablecar: ['cable car', 'gondola'], spa: ['spa', 'sauna'], sauna: ['sauna', 'badstu'], swim: ['swimming pool'], beach: ['beach'], bowling: ['bowling'],
  diving: ['dive', 'diving'], boat: ['boat rental', 'cruise'], kayak: ['kayak'], bike: ['bicycle rental'], climbing: ['climbing'],
  golf: ['golf'], cinema: ['cinema'], theatre: ['theatre'], shopping: ['mall'], park: ['park'], zoo: ['zoo', 'aquarium'],
  winery: ['cider', 'brewery'], fishing: ['fishing'], dogsled: ['husky', 'hundeslede'], aurora: ['northern lights', 'aurora'],
  whale: ['whale', 'hval'], safari: ['safari', 'reindeer'], rail: ['railway station'], ferry: ['ferry terminal']
};
let nomNext = 0;
async function nomThrottle() { const now = Date.now(); const wait = Math.max(0, nomNext - now); nomNext = Math.max(now, nomNext) + 1100; if (wait) await new Promise(r => setTimeout(r, wait)); }

async function nominatimCategory(lat, lon, cat, r, limit) {
  const phrases = PHRASES[cat] || [cat];
  const dLat = r / 111000, dLon = r / (111000 * Math.cos(lat * Math.PI / 180));
  const box = [lon - dLon, lat + dLat, lon + dLon, lat - dLat].map(v => v.toFixed(4)).join(',');
  const out = [];
  for (const ph of phrases) {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(ph)}&viewbox=${box}&bounded=1&format=jsonv2&limit=50&extratags=1&addressdetails=1&countrycodes=no&accept-language=en`;
    const rows = await cached('nominatim-cat', url, 7 * 86400e3, async () => { await nomThrottle(); return getJSON(url, { service: 'OpenStreetMap Nominatim', timeout: 12000, retries: 0 }); });
    for (const x of rows) {
      if (!x.name) continue; // unnamed features only carry an address, not a place people can find
      // street furniture and infrastructure that happen to carry a business name (a defibrillator at a fish farm)
      if (NOT_VENUE_CAT.test(x.category) || NOT_VENUE_TYPE.test(x.type)) continue;
      const tags = { ...(x.extratags || {}), name: x.name, [x.category]: x.type };
      if (x.address) { tags['addr:street'] = x.address.road; tags['addr:housenumber'] = x.address.house_number; tags['addr:city'] = x.address.city || x.address.town || x.address.village; }
      out.push(normalize({ type: x.osm_type, id: x.osm_id, lat: +x.lat, lon: +x.lon, tags }, cat, { lat, lon }));
    }
    if (out.filter(Boolean).length >= limit) break;
  }
  return out.filter(Boolean).map(p => ({ ...p, source: 'OpenStreetMap (Nominatim)' }));
}

async function places(lat, lon, cat, { radius, limit = 40 } = {}) {
  const def = CATS[cat];
  if (!def) throw new Error(`Unknown place category: ${cat}`);
  const r = Math.round(radius || def.r);
  const la = lat.toFixed(4), lo = lon.toFixed(4);
  const body = def.q.map(sel => `${sel}(around:${r},${la},${lo});`).join('');
  const query = `[out:json][timeout:25];(${body});out center tags 250;`;
  const center = { lat, lon };
  // Hedged lookup: Overpass is richer, but if it is slow or down, Nominatim answers instead.
  const viaOverpass = overpass(query).then(j => (j.elements || []).map(el => normalize(el, cat, center)));
  const normalized = await new Promise(resolve => {
    let settled = false, fallbackStarted = false;
    const fallback = () => {
      if (fallbackStarted) return; fallbackStarted = true;
      nominatimCategory(lat, lon, cat, r, limit).then(list => { if (!settled) { settled = true; resolve(list); } }).catch(() => { if (!settled) { settled = true; resolve([]); } });
    };
    const timer = setTimeout(fallback, 7000);
    viaOverpass.then(list => { clearTimeout(timer); if (!settled) { settled = true; resolve(list); } }).catch(() => { clearTimeout(timer); fallback(); });
  });
  const seen = new Set();
  const list = [];
  for (const p of normalized) {
    if (!p) continue;
    const key = U.fold(p.name) + '|' + Math.round(p.lat * 500) + '|' + Math.round(p.lon * 500);
    if (seen.has(key)) continue;
    seen.add(key); list.push(p);
  }
  list.sort((a, b) => a.distanceKm - b.distanceKm);
  return list.slice(0, limit);
}

// Look up a named place (e.g. "Fløibanen") near a point; used when a request names a specific attraction.
async function namedPlace(name, lat, lon, km = 30) {
  const dLat = km / 111, dLon = km / (111 * Math.cos(lat * Math.PI / 180));
  const box = [lon - dLon, lat + dLat, lon + dLon, lat - dLat].map(v => v.toFixed(4)).join(',');
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(name)}&viewbox=${box}&bounded=1&format=jsonv2&limit=3&extratags=1&countrycodes=no&accept-language=en`;
  const rows = await cached('nominatim-named', url, 14 * 86400e3, async () => { await nomThrottle(); return getJSON(url, { service: 'OpenStreetMap Nominatim', timeout: 12000, retries: 0 }); });
  const x = rows.find(r => r.name);
  if (!x) return null;
  const p = normalize({ type: x.osm_type, id: x.osm_id, lat: +x.lat, lon: +x.lon, tags: { ...(x.extratags || {}), name: x.name, [x.category]: x.type } }, 'named', { lat, lon });
  return p ? { ...p, named: true, source: 'OpenStreetMap (Nominatim)' } : null;
}

// Nominatim search (used sparingly, never for type-ahead, per its usage policy).
// world: search every country (a starting point abroad), otherwise Norway only.
async function nominatimSearch(q, limit = 5, { world = false } = {}) {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2${world ? '' : '&countrycodes=no'}&limit=${limit}&accept-language=en&addressdetails=1&q=${encodeURIComponent(q)}`;
  const rows = await cached('nominatim', url, 7 * 86400e3, async () => { await nomThrottle(); return getJSON(url, { service: 'OpenStreetMap Nominatim', timeout: 12000 }); });
  return rows.map(r => ({
    id: `nominatim:${r.osm_type}/${r.osm_id}`, name: r.name || r.display_name.split(',')[0], label: shortLabel(r) || r.display_name,
    lat: +r.lat, lon: +r.lon, kind: r.type, country: (r.address?.country_code || '').toUpperCase() || null, source: 'OpenStreetMap Nominatim'
  }));
}

// "Lillestrøm, Akershus" or "Gothenburg, Sweden": a place name people recognise, from Nominatim's address parts.
function placeName(a = {}) {
  return a.city || a.town || a.village || a.hamlet || a.suburb || a.municipality || a.island || a.county || a.state || null;
}
function shortLabel(r) {
  const a = r.address || {};
  const name = r.name && !/^\d/.test(r.name) ? r.name : placeName(a);
  const area = (a.country_code || '').toLowerCase() === 'no' ? (a.county || a.state) : a.country;
  return [name, area && area !== name ? area : null].filter(Boolean).join(', ') || null;
}

// What is at a point: the town or village, its area and the country. Zoom 14 names the suburb or village.
async function nominatimReverse(lat, lon) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&zoom=14&addressdetails=1&accept-language=en`;
  const r = await cached('nominatim-rev', url, 30 * 86400e3, async () => { await nomThrottle(); return getJSON(url, { service: 'OpenStreetMap Nominatim', timeout: 12000 }); });
  if (!r || r.error) return null;
  const a = r.address || {};
  const name = placeName(a) || r.name || null;
  const country = (a.country_code || '').toUpperCase() || null;
  const area = country === 'NO' ? (a.county || a.state) : a.country;
  return { name, label: [name, area && area !== name ? area : null].filter(Boolean).join(', ') || r.display_name, country, source: 'OpenStreetMap Nominatim' };
}

module.exports = { places, overpass, nominatimSearch, nominatimReverse, namedPlace, CATS };
