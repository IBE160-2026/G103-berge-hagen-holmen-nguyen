// One map interface, two engines: Google Maps when a key works, OpenStreetMap (Leaflet) otherwise.
// If Google fails to load or rejects the key, every map on the page switches to OpenStreetMap.
import { toast } from './ui.js';
import { state } from './state.js';

const TILES = {
  map: { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', maxZoom: 19 },
  topo: { url: 'https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png', attribution: '&copy; <a href="https://www.kartverket.no/">Kartverket</a>', maxZoom: 18 },
  osm: { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', maxZoom: 19 }
};

let googleState = 'unknown'; // unknown | loading | ready | failed
let googleWaiters = [];
const liveMaps = new Set();

function wantGoogle() {
  const s = state.settings;
  return !!(s?.googleMapsKey && s?.prefs?.mapStyle !== 'osm' && googleState !== 'failed' && sessionStorage.getItem('gmFailed') !== '1');
}

function loadGoogle() {
  if (googleState === 'ready') return Promise.resolve(true);
  if (googleState === 'failed') return Promise.resolve(false);
  return new Promise(resolve => {
    googleWaiters.push(resolve);
    if (googleState === 'loading') return;
    googleState = 'loading';
    const done = ok => { googleState = ok ? 'ready' : 'failed'; googleWaiters.forEach(r => r(ok)); googleWaiters = []; };
    const timer = setTimeout(() => done(false), 9000);
    window.__gmReady = () => { clearTimeout(timer); done(!!window.google?.maps); };
    window.gm_authFailure = () => googleFailed('Google Maps rejected the API key');
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(state.settings.googleMapsKey)}&v=weekly&callback=__gmReady&loading=async`;
    s.async = true; s.onerror = () => { clearTimeout(timer); done(false); };
    document.head.append(s);
  });
}

function googleFailed(reason) {
  if (googleState === 'failed' && sessionStorage.getItem('gmFailed') === '1') return;
  googleState = 'failed';
  sessionStorage.setItem('gmFailed', '1');
  toast(`${reason}. Showing OpenStreetMap instead.`);
  for (const m of liveMaps) m.switchTo('leaflet');
}

// ---------------- engines ----------------
class LeafletEngine {
  constructor(el, view, layer) {
    this.kind = 'leaflet';
    this.map = L.map(el, { zoomControl: true, attributionControl: true, scrollWheelZoom: true, worldCopyJump: false, zoomSnap: 0.5 }).setView([view.lat, view.lon], view.zoom);
    this.map.zoomControl.setPosition('bottomright');
    this.setLayer(layer || 'map');
    this.layers = [];
    this.map.on('zoomend', () => this.declutter());
  }
  // Weather pills that would overlap shrink to dots (first listed wins); hovering a dot shows its pill.
  declutter() {
    const pills = this.layers.filter(l => l.twPill).map(l => l.getElement()?.querySelector('.mk-wrap')).filter(Boolean);
    pills.forEach(p => p.classList.remove('compact'));
    const kept = [];
    for (const p of pills) {
      const r = p.getBoundingClientRect();
      if (kept.some(k => r.left < k.right + 3 && r.right > k.left - 3 && r.top < k.bottom + 3 && r.bottom > k.top - 3)) p.classList.add('compact');
      else kept.push(r);
    }
  }
  setLayer(name) {
    const t = TILES[name] || TILES.map;
    if (this.tiles) this.map.removeLayer(this.tiles);
    this.tiles = L.tileLayer(t.url, { attribution: t.attribution, subdomains: t.subdomains || 'abc', maxZoom: t.maxZoom, crossOrigin: false }).addTo(this.map);
    this.map.getContainer().classList.toggle('tw-osm', name !== 'topo');
  }
  clear() { for (const l of this.layers) this.map.removeLayer(l); this.layers = []; }
  marker(m, onClick) {
    const html = `<div class="mk ${m.kind || ''}" data-id="${m.id}">${m.label ?? ''}</div>`;
    const size = m.kind === 'dest' ? 14 : m.html ? null : 30;
    const icon = m.html ? L.divIcon({ className: '', html: `<div class="mk-wrap">${m.html}</div>`, iconSize: [0, 0], iconAnchor: [0, 0] }) : L.divIcon({ className: '', html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
    const mk = L.marker([m.lat, m.lon], { icon, title: m.title || '', keyboard: false, riseOnHover: true }).addTo(this.map);
    if (m.html) { mk.twPill = true; cancelAnimationFrame(this.dc); this.dc = requestAnimationFrame(() => this.declutter()); }
    if (m.popup) mk.bindPopup(m.popup, { maxWidth: 280 });
    if (onClick) mk.on('click', () => onClick(m));
    mk.on('mouseover', () => m.onHover?.(m, true)); mk.on('mouseout', () => m.onHover?.(m, false));
    this.layers.push(mk); return mk;
  }
  line(coords, o) {
    const l = L.polyline(coords, { color: o.color || '#0d5c63', weight: o.weight || 4, opacity: o.opacity ?? 0.9, dashArray: o.dash || null, className: o.animate ? 'route-line' : '' }).addTo(this.map);
    this.layers.push(l); return l;
  }
  polygon(geojson, o) {
    const l = L.geoJSON(geojson, { style: { color: o.color, weight: 1.5, fillColor: o.color, fillOpacity: o.fillOpacity ?? 0.22 } }).addTo(this.map);
    if (o.popup) l.bindPopup(o.popup); this.layers.push(l); return l;
  }
  fit(points, pad = 40, maxZoom = 13) { if (!points.length) return; if (points.length === 1) this.map.setView(points[0], Math.min(maxZoom, 12)); else this.map.fitBounds(L.latLngBounds(points), { padding: [pad, pad], maxZoom }); requestAnimationFrame(() => this.declutter()); }
  view(lat, lon, zoom) { this.map.flyTo([lat, lon], zoom, { duration: 0.8 }); }
  onClick(cb) { this.map.on('click', e => cb(e.latlng.lat, e.latlng.lng)); this.map.getContainer().style.cursor = 'crosshair'; }
  resize() { this.map.invalidateSize(); }
  destroy() { this.map.remove(); }
}

class GoogleEngine {
  constructor(el, view) {
    this.kind = 'google';
    const g = google.maps;
    this.map = new g.Map(el, { center: { lat: view.lat, lng: view.lon }, zoom: view.zoom, mapTypeControl: false, streetViewControl: false, fullscreenControl: false, clickableIcons: false });
    this.layers = []; this.info = new g.InfoWindow();
  }
  setLayer(name) { this.map.setMapTypeId(name === 'topo' ? 'terrain' : 'roadmap'); }
  clear() { for (const l of this.layers) l.setMap(null); this.layers = []; }
  marker(m, onClick) {
    const g = google.maps;
    const color = { meal: '#8a5a00', hotel: '#142033', transport: '#283a5c', dest: '#142033', dim: '#7d8a93', you: '#2a78d6' }[m.kind] || '#0d5c63';
    const mk = new g.Marker({
      map: this.map, position: { lat: m.lat, lng: m.lon }, title: m.title || '',
      label: m.label && String(m.label).length <= 2 ? { text: String(m.label), color: '#fff', fontWeight: '700', fontSize: '12px' } : null,
      icon: { path: g.SymbolPath.CIRCLE, scale: m.kind === 'dest' ? 6 : 13, fillColor: color, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 }
    });
    if (m.popup) mk.addListener('click', () => { this.info.setContent(m.popup); this.info.open({ map: this.map, anchor: mk }); });
    if (onClick) mk.addListener('click', () => onClick(m));
    this.layers.push(mk); return mk;
  }
  line(coords, o) { const l = new google.maps.Polyline({ map: this.map, path: coords.map(([a, b]) => ({ lat: a, lng: b })), strokeColor: o.color || '#0d5c63', strokeWeight: o.weight || 4, strokeOpacity: o.opacity ?? 0.9 }); this.layers.push(l); return l; }
  polygon(geojson, o) {
    const d = new google.maps.Data({ map: this.map }); d.addGeoJson({ type: 'Feature', geometry: geojson, properties: {} });
    d.setStyle({ strokeColor: o.color, strokeWeight: 1.5, fillColor: o.color, fillOpacity: o.fillOpacity ?? 0.22 });
    const wrap = { setMap: m => d.setMap(m) }; this.layers.push(wrap); return wrap;
  }
  fit(points, pad = 40, maxZoom = 13) {
    if (!points.length) return;
    const b = new google.maps.LatLngBounds(); points.forEach(([a, c]) => b.extend({ lat: a, lng: c }));
    this.map.fitBounds(b, pad);
    const l = google.maps.event.addListenerOnce(this.map, 'idle', () => { if (this.map.getZoom() > maxZoom) this.map.setZoom(maxZoom); });
  }
  view(lat, lon, zoom) { this.map.panTo({ lat, lng: lon }); this.map.setZoom(zoom); }
  onClick(cb) { this.map.addListener('click', e => cb(e.latLng.lat(), e.latLng.lng())); this.map.setOptions({ draggableCursor: 'crosshair' }); }
  resize() {}
  destroy() { this.clear(); }
}

// ---------------- public map object (replays its content if the engine changes) ----------------
class TwMap {
  constructor(el, opts) {
    this.el = el; this.opts = opts; this.view = { lat: opts.lat ?? 64.5, lon: opts.lon ?? 13, zoom: opts.zoom ?? 4 };
    this.ops = []; this.layerName = opts.layer || 'map'; this.engine = null;
    liveMaps.add(this);
    this.src = document.createElement('div'); this.src.className = 'map-src';
  }
  async init() {
    if (wantGoogle() && await loadGoogle()) { try { this.make('google'); return this; } catch (e) { googleFailed('Google Maps could not start'); } }
    this.make('leaflet');
    return this;
  }
  make(kind) {
    if (this.engine) { try { this.engine.destroy(); } catch {} this.el.innerHTML = ''; }
    const inner = document.createElement('div'); inner.style.cssText = 'position:absolute;inset:0';
    this.el.append(inner);
    this.engine = kind === 'google' ? new GoogleEngine(inner, this.view) : new LeafletEngine(inner, this.view, this.layerName);
    this.src.textContent = kind === 'google' ? 'Google Maps' : (this.layerName === 'topo' ? 'Kartverket topographic map' : 'OpenStreetMap');
    this.el.append(this.src);
    if (this.opts.layers !== false) this.addLayerToggle();
    for (const op of this.ops) this.apply(op);
    if (this.clickCb) this.engine.onClick(this.clickCb);
  }
  switchTo(kind) { if (this.engine?.kind !== kind) this.make(kind); }
  addLayerToggle() {
    const box = document.createElement('div'); box.className = 'map-tools';
    box.innerHTML = `<div class="seg" role="group" aria-label="Map style"><button type="button" data-l="map" aria-pressed="${this.layerName === 'map'}">Map</button><button type="button" data-l="topo" aria-pressed="${this.layerName === 'topo'}">Topo</button></div>`;
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      this.layerName = b.dataset.l; this.engine.setLayer(this.layerName);
      box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      this.src.textContent = this.engine.kind === 'google' ? 'Google Maps' : (this.layerName === 'topo' ? 'Kartverket topographic map' : 'OpenStreetMap');
    });
    this.el.append(box);
  }
  apply(op) {
    const e = this.engine;
    if (op.t === 'marker') e.marker(op.m, op.onClick);
    else if (op.t === 'line') e.line(op.coords, op.o);
    else if (op.t === 'poly') e.polygon(op.g, op.o);
    else if (op.t === 'fit') e.fit(op.points, op.pad, op.maxZoom);
    else if (op.t === 'view') e.view(op.lat, op.lon, op.zoom);
  }
  run(op) { this.ops.push(op); this.apply(op); }
  clear() { this.ops = []; this.engine.clear(); }
  marker(m, onClick) { this.run({ t: 'marker', m, onClick }); }
  line(coords, o = {}) { if (coords?.length > 1) this.run({ t: 'line', coords, o }); }
  polygon(g, o = {}) { this.run({ t: 'poly', g, o }); }
  fit(points, pad, maxZoom) { this.run({ t: 'fit', points: points.filter(Boolean), pad, maxZoom }); }
  flyTo(lat, lon, zoom = 11) { this.view = { lat, lon, zoom }; this.engine.view(lat, lon, zoom); }
  // a click anywhere on the map (not on a marker): cb(lat, lon)
  onMapClick(cb) { this.clickCb = cb; this.engine?.onClick(cb); }
  resize() { this.engine?.resize(); }
  destroy() { liveMaps.delete(this); try { this.engine?.destroy(); } catch {} }
}

export async function createMap(el, opts = {}) {
  el.style.position = el.style.position || 'relative';
  const m = new TwMap(el, opts);
  return m.init();
}
export function destroyMaps() { for (const m of [...liveMaps]) if (!document.body.contains(m.el)) m.destroy(); }
