'use strict';
// Google Places API (New) text search. Only used when a Google Maps Platform key is set.
const { postJSON, UpstreamError } = require('../lib/http');
const { cached } = require('../lib/cache');
const settings = require('../lib/settings');
const U = require('../lib/util');

const FIELDS = [
  'places.id', 'places.displayName', 'places.formattedAddress', 'places.location', 'places.rating', 'places.userRatingCount',
  'places.priceLevel', 'places.websiteUri', 'places.googleMapsUri', 'places.regularOpeningHours.weekdayDescriptions',
  'places.currentOpeningHours.openNow', 'places.businessStatus', 'places.primaryTypeDisplayName', 'places.outdoorSeating',
  'places.reservable', 'places.servesVegetarianFood', 'places.servesWine', 'places.accessibilityOptions'
].join(',');

const PRICE = { PRICE_LEVEL_FREE: 0, PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4 };

function hasKey() { return !!settings.get().keys.googleMaps; }

async function textSearch(query, lat, lon, { radius = 5000, limit = 10, cat = 'place' } = {}) {
  const key = settings.get().keys.googleMaps;
  if (!key) throw new UpstreamError('No Google Maps key set', { service: 'Google Places' });
  const body = {
    textQuery: query, maxResultCount: Math.min(20, limit), languageCode: 'en', regionCode: 'NO',
    locationBias: { circle: { center: { latitude: lat, longitude: lon }, radius: Math.min(50000, radius) } }
  };
  const ck = JSON.stringify(body);
  const j = await cached('google-places', ck, 24 * 3600e3, () => postJSON('https://places.googleapis.com/v1/places:searchText', body, {
    service: 'Google Places', timeout: 12000, headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS }
  }));
  return (j.places || []).filter(p => p.businessStatus !== 'CLOSED_PERMANENTLY').map(p => ({
    id: 'google:' + p.id, name: p.displayName?.text, lat: p.location.latitude, lon: p.location.longitude, cat,
    kind: p.primaryTypeDisplayName?.text || cat, address: p.formattedAddress,
    distanceKm: Math.round(U.haversineKm({ lat, lon }, { lat: p.location.latitude, lon: p.location.longitude }) * 100) / 100,
    rating: p.rating ?? null, ratingCount: p.userRatingCount ?? null, priceLevel: PRICE[p.priceLevel] ?? null,
    website: p.websiteUri || null, mapsUrl: p.googleMapsUri || null,
    openNow: p.currentOpeningHours?.openNow ?? null, hoursText: p.regularOpeningHours?.weekdayDescriptions || null,
    outdoorSeating: p.outdoorSeating ?? null, reservable: p.reservable ?? null, vegetarian: p.servesVegetarianFood ?? null,
    wine: p.servesWine ?? null, wheelchair: p.accessibilityOptions?.wheelchairAccessibleEntrance ? 'yes' : null,
    temporarilyClosed: p.businessStatus === 'CLOSED_TEMPORARILY', source: 'Google Places', sourceUrl: p.googleMapsUri || null
  }));
}

async function test() {
  const r = await textSearch('Bryggen Bergen', 60.397, 5.324, { limit: 1, radius: 2000 });
  return { ok: true, detail: r[0] ? `Found ${r[0].name}` : 'Key works' };
}

module.exports = { textSearch, hasKey, test };
