'use strict';
// Booking hand-off: prefilled search links on the providers' own sites.
// Nothing is booked automatically; the traveller completes each booking and marks it done.
const enc = encodeURIComponent;

function hotelLinks({ place, checkIn, checkOut, adults = 2, rooms = 1, hotelName }) {
  const q = hotelName ? `${hotelName}, ${place}` : `${place}, Norway`;
  return [
    { label: 'Booking.com', url: `https://www.booking.com/searchresults.html?ss=${enc(q)}&checkin=${checkIn}&checkout=${checkOut}&group_adults=${adults}&no_rooms=${rooms}&group_children=0&selected_currency=NOK` },
    { label: 'Hotels.com', url: `https://www.hotels.com/Hotel-Search?destination=${enc(q)}&startDate=${checkIn}&endDate=${checkOut}&rooms=${rooms}&adults=${adults}` },
    { label: 'Expedia', url: `https://www.expedia.com/Hotel-Search?destination=${enc(q)}&startDate=${checkIn}&endDate=${checkOut}&rooms=${rooms}&adults=${adults}` },
    { label: 'Airbnb', url: `https://www.airbnb.com/s/${enc(place.replace(/\s+/g, '-'))}--Norway/homes?checkin=${checkIn}&checkout=${checkOut}&adults=${adults}` },
    { label: 'Google Hotels', url: `https://www.google.com/travel/search?q=${enc('hotels in ' + q)}&hl=en&curr=NOK` }
  ];
}

const AIRLINE_SITES = {
  SAS: 'https://www.flysas.com/en/', 'Norwegian': 'https://www.norwegian.com/en/', 'Norwegian Air Shuttle': 'https://www.norwegian.com/en/',
  'Widerøe': 'https://www.wideroe.no/en', Wideroe: 'https://www.wideroe.no/en'
};
function yymmdd(d) { return d.slice(2, 4) + d.slice(5, 7) + d.slice(8, 10); }
function flightLinks({ from, to, date, adults = 1, operators = [] }) {
  const out = [
    { label: 'Google Flights', url: `https://www.google.com/travel/flights?q=${enc(`Flights from ${from} to ${to} on ${date} one way`)}&hl=en&curr=NOK` },
    // Skyscanner's address needs airport codes; a city abroad only gets the Google Flights search
    ...(/^[A-Z]{3}$/.test(from) && /^[A-Z]{3}$/.test(to) ? [{ label: 'Skyscanner', url: `https://www.skyscanner.net/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/${yymmdd(date)}/?adultsv2=${adults}&rtn=0&currency=NOK` }] : [])
  ];
  for (const op of operators) {
    const key = Object.keys(AIRLINE_SITES).find(k => op && op.toLowerCase().startsWith(k.toLowerCase()));
    if (key && !out.some(o => o.url === AIRLINE_SITES[key])) out.push({ label: op, url: AIRLINE_SITES[key] });
  }
  return out;
}

function transitLinks({ operators = [], modes = [] }) {
  const out = [{ label: 'Entur (all public transport)', url: 'https://entur.no/' }];
  const ops = operators.join(' ').toLowerCase();
  if (modes.includes('rail') || /vy|flytoget/.test(ops)) out.push({ label: 'Vy trains', url: 'https://www.vy.no/en' });
  if (/sj/.test(ops)) out.push({ label: 'SJ Nord', url: 'https://www.sj.no/en' });
  if (/go-ahead/.test(ops)) out.push({ label: 'Go-Ahead Nordic', url: 'https://www.go-aheadnordic.no/en' });
  if (/nor-way/.test(ops)) out.push({ label: 'NOR-WAY Bussekspress', url: 'https://www.nor-way.no/en' });
  if (/hurtigruten/.test(ops)) out.push({ label: 'Hurtigruten', url: 'https://www.hurtigruten.com/' });
  if (/havila/.test(ops)) out.push({ label: 'Havila Voyages', url: 'https://www.havilavoyages.com/' });
  return out;
}

function tourLinks({ query, place, date }) {
  const q = `${place} ${query}`;
  return [
    { label: 'GetYourGuide', url: `https://www.getyourguide.com/s/?q=${enc(q)}` },
    { label: 'Viator', url: `https://www.viator.com/searchResults/all?text=${enc(q)}` },
    { label: 'Visit Norway', url: `https://www.visitnorway.com/` }
  ];
}

function searchLinks(query, place) {
  return [
    { label: 'Google Maps', url: `https://www.google.com/maps/search/?api=1&query=${enc(`${query} ${place}`)}` },
    { label: 'Web search', url: `https://www.google.com/search?q=${enc(`${query} ${place} Norway`)}` }
  ];
}

function placeLinks(p) {
  const out = [];
  if (p.website) out.push({ label: 'Official website', url: p.website });
  out.push({ label: 'Google Maps', url: p.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${enc(`${p.name} ${p.lat},${p.lon}`)}` });
  return out;
}

function restaurantLinks(p, town) {
  const out = placeLinks(p);
  out.push({ label: 'Tripadvisor', url: `https://www.tripadvisor.com/Search?q=${enc(`${p.name} ${town}`)}` });
  return out;
}

function carLinks({ place, from, to }) {
  return [
    { label: 'Car rental search', url: `https://www.google.com/search?q=${enc(`car rental ${place} Norway ${from} to ${to}`)}` },
    { label: 'Rentalcars.com', url: 'https://www.rentalcars.com/' }
  ];
}

function shipLinks() {
  return [{ label: 'Hurtigruten', url: 'https://www.hurtigruten.com/' }, { label: 'Havila Voyages', url: 'https://www.havilavoyages.com/' }];
}

function railLinks(place) {
  if (/fl[åa]m/i.test(place)) return [{ label: 'Flåm Railway tickets', url: 'https://www.norwaysbest.com/' }, { label: 'Vy', url: 'https://www.vy.no/en' }];
  return [{ label: 'Vy', url: 'https://www.vy.no/en' }, { label: 'Entur', url: 'https://entur.no/' }];
}

function directions(from, to, mode = 'driving') {
  return `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lon}&destination=${to.lat},${to.lon}&travelmode=${mode}`;
}

module.exports = { hotelLinks, flightLinks, transitLinks, tourLinks, searchLinks, placeLinks, restaurantLinks, carLinks, shipLinks, railLinks, directions };
