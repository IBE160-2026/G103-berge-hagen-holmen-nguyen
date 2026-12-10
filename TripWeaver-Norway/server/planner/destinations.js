'use strict';
// Curated Norwegian destinations. Descriptions are our own; photos come from Wikimedia Commons
// (credits in public/img/destinations/credits.json). Coordinates are town centres or trailheads.

const D = [
  {
    id: 'oslo', name: 'Oslo', region: 'Oslo', area: 'Eastern Norway', lat: 59.9139, lon: 10.7522,
    kinds: ['city', 'culture'], climate: 'east', airports: ['OSL', 'TRF'], rail: true, price: 1.15,
    aliases: ['oslo', 'christiania', 'holmenkollen', 'vigeland', 'bygdoy', 'bygdøy'], best: [5, 6, 7, 8, 9, 12],
    tagline: 'Fjord-side capital with forest at the end of the metro',
    blurb: 'Walk on the Opera House roof, warm up in a floating sauna on the harbour, and reach ski trails and forest lakes by metro.',
    highlights: ['Opera House roof walk', 'Floating saunas in Bjørvika', 'Vigeland sculpture park', 'Munch museum', 'Holmenkollen ski jump'],
    hike: { name: 'Sognsvann lake loop', q: 'Sognsvann, Oslo', lat: 59.9786, lon: 10.7290, minutes: 90, level: 1, months: 'all' },
    wiki: 'Oslo'
  },
  {
    id: 'bergen', name: 'Bergen', region: 'Vestland', area: 'Fjord Norway', lat: 60.3913, lon: 5.3221,
    kinds: ['city', 'culture', 'fjord', 'mountain'], climate: 'west', airports: ['BGO'], rail: true, price: 1.1,
    aliases: ['bergen', 'bryggen', 'floyen', 'fløyen', 'floibanen', 'fløibanen', 'ulriken'], best: [5, 6, 7, 8, 9],
    tagline: 'Wooden wharves, seven mountains and the way into the fjords',
    blurb: 'Bryggen’s wharf houses, the Fløibanen funicular and fjord cruises from the harbour. Rain is frequent, so keep an indoor plan ready.',
    highlights: ['Bryggen (UNESCO)', 'Fløibanen funicular', 'Ulriken cable car', 'Fish market', 'Fjord cruise to Mostraumen'],
    hike: { name: 'Vidden: Ulriken to Fløyen', q: 'Ulriken, Bergen', lat: 60.3779, lon: 5.3869, minutes: 330, level: 3, months: [5, 6, 7, 8, 9] },
    easyHike: { name: 'Fløyen to Brushytten', q: 'Fløyen, Bergen', lat: 60.3943, lon: 5.3427, minutes: 150, level: 1, months: 'all' },
    wiki: 'Bergen'
  },
  {
    id: 'tromso', name: 'Tromsø', region: 'Troms', area: 'North Norway', lat: 69.6492, lon: 18.9553,
    kinds: ['arctic', 'city', 'aurora'], climate: 'north', airports: ['TOS'], rail: false, price: 1.2,
    aliases: ['tromso', 'tromsø', 'tromsoe', 'fjellheisen', 'arctic cathedral', 'ishavskatedralen'], best: [9, 10, 11, 12, 1, 2, 3, 6, 7],
    tagline: 'Arctic city under the northern lights',
    blurb: 'Base for aurora chases, husky rides and winter whale safaris. From late November to mid-January the sun stays below the horizon.',
    highlights: ['Northern lights tours', 'Dog sledding', 'Whale safari (Nov–Jan)', 'Fjellheisen cable car', 'Arctic Cathedral'],
    hike: { name: 'Fjellstua via the Sherpa steps', q: 'Fjellheisen, Tromsø', lat: 69.6403, lon: 18.9960, minutes: 150, level: 2, months: [5, 6, 7, 8, 9, 10] },
    easyHike: { name: 'Prestvannet lake and the Tromsøya forest trails', q: 'Prestvannet, Tromsø', lat: 69.6640, lon: 18.9380, minutes: 90, level: 1, months: 'all' },
    wiki: 'Tromsø'
  },
  {
    id: 'lofoten', name: 'Lofoten', region: 'Nordland', area: 'North Norway', lat: 67.9330, lon: 13.0880,
    kinds: ['island', 'coast', 'mountain', 'aurora', 'arctic'], climate: 'north', airports: ['LKN', 'SVJ', 'BOO', 'EVE'], rail: false, price: 1.25,
    aliases: ['lofoten', 'reine', 'hamnoy', 'hamnøy', 'svolvaer', 'svolvær', 'henningsvaer', 'henningsvær', 'moskenes'], best: [2, 3, 6, 7, 8, 9],
    tagline: 'Red fishing cabins under steep granite peaks',
    blurb: 'Stay in a rorbu cabin in Reine or Hamnøy, hike above the fjords in summer and watch for northern lights from September to March.',
    highlights: ['Reine and Hamnøy villages', 'Reinebringen stairs', 'Rorbu cabins', 'Haukland and Uttakleiv beaches', 'Northern lights over the bays'],
    hike: { name: 'Reinebringen', q: 'Reinebringen', lat: 67.9367, lon: 13.0755, minutes: 150, level: 2, months: [5, 6, 7, 8, 9, 10] },
    wiki: 'Lofoten'
  },
  {
    id: 'geiranger', name: 'Geiranger', region: 'Møre og Romsdal', area: 'Fjord Norway', lat: 62.1008, lon: 7.2059,
    kinds: ['fjord', 'mountain'], climate: 'west', airports: ['AES', 'MOL'], rail: false, price: 1.2,
    aliases: ['geiranger', 'geirangerfjord', 'geirangerfjorden', 'seven sisters', 'dalsnibba'], best: [5, 6, 7, 8, 9],
    tagline: 'Waterfalls tumbling into a UNESCO fjord',
    blurb: 'Cruise or kayak past the Seven Sisters waterfall and drive the Eagle Road. Mountain roads and many services close from October to May.',
    highlights: ['Geirangerfjord (UNESCO)', 'Seven Sisters waterfall', 'Dalsnibba viewpoint', 'Eagle Road bends', 'Fjord kayaking'],
    hike: { name: 'Skageflå mountain farm', q: 'Skageflå', lat: 62.1158, lon: 7.1467, minutes: 240, level: 2, months: [5, 6, 7, 8, 9] },
    wiki: 'Geirangerfjord'
  },
  {
    id: 'flam', name: 'Flåm', region: 'Vestland', area: 'Fjord Norway', lat: 60.8628, lon: 7.1136,
    kinds: ['fjord', 'mountain', 'rail'], climate: 'west', airports: ['SOG', 'BGO'], rail: true, price: 1.2,
    aliases: ['flam', 'flåm', 'aurland', 'naeroyfjord', 'nærøyfjord', 'sognefjord', 'flam railway', 'flåm railway', 'flåmsbana', 'norway in a nutshell', 'stegastein', 'gudvangen', 'undredal'], best: [5, 6, 7, 8, 9],
    tagline: 'Steep railway down to the narrowest fjord',
    blurb: 'Ride the Flåm Railway, sail the narrow Nærøyfjord and look down from the Stegastein viewpoint. Works well as a day or two from Bergen.',
    highlights: ['Flåm Railway', 'Nærøyfjord cruise (UNESCO)', 'Stegastein viewpoint', 'Undredal stave church', 'Brekkefossen waterfall'],
    hike: { name: 'Brekkefossen waterfall', q: 'Brekkefossen', lat: 60.8530, lon: 7.1070, minutes: 90, level: 1, months: [4, 5, 6, 7, 8, 9, 10] },
    wiki: 'Flåm'
  },
  {
    id: 'alesund', name: 'Ålesund', region: 'Møre og Romsdal', area: 'Fjord Norway', lat: 62.4722, lon: 6.1495,
    kinds: ['city', 'coast'], climate: 'west', airports: ['AES'], rail: false, price: 1.0,
    aliases: ['alesund', 'ålesund', 'aalesund'], best: [5, 6, 7, 8, 9],
    tagline: 'Art Nouveau town on the open coast',
    blurb: 'Climb the 418 steps to the Aksla viewpoint, visit the Atlantic Sea Park and use the town as a base for Geiranger and the Hjørundfjord.',
    highlights: ['Aksla viewpoint', 'Art Nouveau centre', 'Atlantic Sea Park aquarium', 'Hjørundfjord day trip', 'Bird island Runde (summer)'],
    hike: { name: 'Aksla stairs', q: 'Fjellstua, Ålesund', lat: 62.4730, lon: 6.1570, minutes: 60, level: 1, months: 'all' },
    wiki: 'Ålesund'
  },
  {
    id: 'trondheim', name: 'Trondheim', region: 'Trøndelag', area: 'Central Norway', lat: 63.4305, lon: 10.3951,
    kinds: ['city', 'culture'], climate: 'mid', airports: ['TRD'], rail: true, price: 1.0,
    aliases: ['trondheim', 'nidaros', 'nidarosdomen'], best: [5, 6, 7, 8, 12],
    tagline: 'Medieval cathedral city with a strong food scene',
    blurb: 'Nidaros Cathedral, the colourful Bakklandet wharves and a busy food culture. A natural stop on the train between Oslo and the north.',
    highlights: ['Nidaros Cathedral', 'Bakklandet and the Old Town Bridge', 'Ringve music museum', 'Local food restaurants', 'Christmas market'],
    hike: { name: 'Bymarka forest to Gråkallen', q: 'Gråkallen', lat: 63.4219, lon: 10.2512, minutes: 150, level: 2, months: 'all' },
    wiki: 'Trondheim'
  },
  {
    id: 'stavanger', name: 'Stavanger', region: 'Rogaland', area: 'Fjord Norway', lat: 58.9700, lon: 5.7331,
    kinds: ['city', 'fjord', 'coast'], climate: 'west', airports: ['SVG'], rail: true, price: 1.05,
    aliases: ['stavanger', 'lysefjord', 'lysefjorden', 'kjerag'], best: [5, 6, 7, 8, 9],
    tagline: 'White wooden old town and the Lysefjord',
    blurb: 'Old Stavanger’s white houses, the Petroleum Museum and boat trips into the Lysefjord. The base for Preikestolen and Kjerag.',
    highlights: ['Old Stavanger', 'Norwegian Petroleum Museum', 'Lysefjord cruise', 'Preikestolen nearby', 'Solastranden beach'],
    hike: { name: 'Dalsnuten', q: 'Dalsnuten', lat: 58.8705, lon: 5.9406, minutes: 120, level: 1, months: 'all' },
    wiki: 'Stavanger'
  },
  {
    id: 'preikestolen', name: 'Preikestolen', region: 'Rogaland', area: 'Fjord Norway', lat: 58.9864, lon: 6.1904,
    kinds: ['fjord', 'mountain', 'hike'], climate: 'west', airports: ['SVG'], rail: false, price: 1.0,
    aliases: ['preikestolen', 'pulpit rock', 'preachers pulpit', "preacher's pulpit"], best: [4, 5, 6, 7, 8, 9, 10],
    tagline: 'A flat cliff 604 m above the Lysefjord',
    blurb: 'The 8 km return hike takes 4–5 hours. Go early or late to avoid crowds; from November to March only hike with a guide.',
    highlights: ['Pulpit Rock hike', 'Lysefjord views', 'Preikestolen Fjellstue lodge', 'Refsvatnet lake', 'Sunrise hikes in summer'],
    hike: { name: 'Preikestolen (Pulpit Rock)', q: 'Preikestolen fjellstue', lat: 58.9921, lon: 6.1368, minutes: 270, level: 2, months: [4, 5, 6, 7, 8, 9, 10] },
    wiki: 'Preikestolen'
  },
  {
    id: 'kristiansand', name: 'Kristiansand', region: 'Agder', area: 'Southern Norway', lat: 58.1467, lon: 7.9956,
    kinds: ['city', 'coast', 'beach'], climate: 'south', airports: ['KRS'], rail: true, price: 0.95,
    aliases: ['kristiansand', 'sorlandet', 'sørlandet'], best: [6, 7, 8],
    tagline: 'Beaches and skerries on the southern coast',
    blurb: 'Norway’s summer coast: island-hopping boats, Bystranda beach, the Posebyen old town and the zoo and amusement park.',
    highlights: ['Kristiansand Zoo and Amusement Park', 'Posebyen old town', 'Kilden concert hall', 'Skerry boat trips', 'Bystranda beach'],
    hike: { name: 'Baneheia lakes', q: 'Baneheia', lat: 58.1560, lon: 7.9870, minutes: 90, level: 1, months: 'all' },
    wiki: 'Kristiansand'
  },
  {
    id: 'svalbard', name: 'Svalbard', region: 'Svalbard', area: 'Svalbard', lat: 78.2232, lon: 15.6267,
    kinds: ['arctic', 'aurora', 'wildlife'], climate: 'svalbard', airports: ['LYR'], rail: false, price: 1.4,
    aliases: ['svalbard', 'longyearbyen', 'spitsbergen'], best: [2, 3, 4, 5, 6, 7, 8, 11, 12],
    tagline: 'High-Arctic town between glaciers and polar bear land',
    blurb: 'Longyearbyen has polar night from late October to mid-February. Outside town you must travel with a guide because of polar bears.',
    highlights: ['Polar night and midnight sun', 'Snowmobile and dog sled tours', 'Svalbard Museum', 'Ice caves (guided)', 'Northern lights by day in polar night'],
    wiki: 'Svalbard'
  },
  {
    id: 'alta', name: 'Alta', region: 'Finnmark', area: 'North Norway', lat: 69.9689, lon: 23.2716,
    kinds: ['arctic', 'aurora', 'culture'], climate: 'finnmark', airports: ['ALF'], rail: false, price: 1.05,
    aliases: ['alta', 'sorrisniva'], best: [9, 10, 11, 12, 1, 2, 3],
    tagline: 'Dry inland skies, rock art and an ice hotel',
    blurb: 'Drier inland weather gives good aurora odds. See the 7,000-year-old rock carvings and the Northern Lights Cathedral.',
    highlights: ['Rock carvings (UNESCO)', 'Northern Lights Cathedral', 'Sorrisniva Igloo Hotel', 'Dog sledding', 'Reindeer and Sámi culture'],
    wiki: 'Alta, Norway'
  },
  {
    id: 'kirkenes', name: 'Kirkenes', region: 'Finnmark', area: 'North Norway', lat: 69.7271, lon: 30.0450,
    kinds: ['arctic', 'wildlife'], climate: 'finnmark', airports: ['KKN'], rail: false, price: 1.1,
    aliases: ['kirkenes', 'sor-varanger', 'sør-varanger'], best: [11, 12, 1, 2, 3, 4, 6, 7],
    tagline: 'King crab, snow hotel and the end of the coastal route',
    blurb: 'Fish for king crab through the ice, sleep in the snow hotel and finish a coastal voyage at the Russian border.',
    highlights: ['King crab safari', 'Snowhotel Kirkenes', 'Husky rides', 'Coastal route end port', 'Pasvik valley'],
    wiki: 'Kirkenes'
  },
  {
    id: 'bodo', name: 'Bodø', region: 'Nordland', area: 'North Norway', lat: 67.2804, lon: 14.4049,
    kinds: ['city', 'coast', 'arctic'], climate: 'north', airports: ['BOO'], rail: true, price: 1.0,
    aliases: ['bodo', 'bodø', 'saltstraumen'], best: [3, 6, 7, 8, 9],
    tagline: 'The world’s strongest tidal current and the ferry to Lofoten',
    blurb: 'Watch the Saltstraumen maelstrom, see sea eagles on a RIB safari and take the ferry or a short flight to Lofoten.',
    highlights: ['Saltstraumen maelstrom', 'Norwegian Aviation Museum', 'Sea eagle safari', 'Ferry to Lofoten', 'Kjerringøy trading post'],
    hike: { name: 'Keiservarden', q: 'Keiservarden', lat: 67.3076, lon: 14.4743, minutes: 120, level: 1, months: [5, 6, 7, 8, 9, 10] },
    wiki: 'Bodø'
  },
  {
    id: 'senja', name: 'Senja', region: 'Troms', area: 'North Norway', lat: 69.2296, lon: 17.9811,
    kinds: ['island', 'coast', 'mountain', 'aurora'], climate: 'north', airports: ['BDU', 'TOS'], rail: false, price: 1.1,
    aliases: ['senja', 'segla', 'finnsnes', 'mefjordvaer', 'mefjordvær', 'husoy', 'husøy'], best: [2, 3, 6, 7, 8, 9],
    tagline: 'Lofoten’s quieter neighbour',
    blurb: 'Jagged peaks, fishing hamlets and the Senja scenic route, with far fewer visitors. Finnsnes is the gateway town.',
    highlights: ['Segla hike', 'Senja scenic route', 'Bergsbotn viewing platform', 'Tungeneset rocks', 'Husøy island village'],
    hike: { name: 'Segla', q: 'Segla, Senja', lat: 69.5203, lon: 17.4650, minutes: 210, level: 3, months: [6, 7, 8, 9] },
    wiki: 'Senja'
  },
  {
    id: 'roros', name: 'Røros', region: 'Trøndelag', area: 'Central Norway', lat: 62.5747, lon: 11.3842,
    kinds: ['culture', 'mountain', 'ski'], climate: 'mountain', airports: ['RRS', 'TRD'], rail: true, price: 1.0,
    aliases: ['roros', 'røros'], best: [12, 1, 2, 3, 7, 8],
    tagline: 'Wooden mining town in one of Norway’s coldest corners',
    blurb: 'A UNESCO copper-mining town with turf-roofed houses, horse sleigh rides and a well-known Christmas market in early December.',
    highlights: ['Old mining town (UNESCO)', 'Christmas market', 'Horse sleigh rides', 'Olavsgruva mine', 'Local food producers'],
    wiki: 'Røros (town)'
  },
  {
    id: 'lillehammer', name: 'Lillehammer', region: 'Innlandet', area: 'Eastern Norway', lat: 61.1153, lon: 10.4662,
    kinds: ['mountain', 'ski', 'culture'], climate: 'east', airports: ['OSL'], rail: true, price: 1.0,
    aliases: ['lillehammer', 'hafjell', 'kvitfjell', 'maihaugen'], best: [12, 1, 2, 3, 6, 7, 8],
    tagline: 'Olympic slopes and an open-air museum by Lake Mjøsa',
    blurb: 'Ski at Hafjell or Kvitfjell in winter and walk through 200 historic buildings at Maihaugen. Two hours from Oslo by train.',
    highlights: ['Hafjell ski resort', 'Maihaugen open-air museum', 'Olympic ski jumps', 'Cross-country trails', 'Lake Mjøsa'],
    hike: { name: 'Nevelfjell', q: 'Nevelfjell', lat: 61.1770, lon: 10.6140, minutes: 180, level: 2, months: [6, 7, 8, 9] },
    wiki: 'Lillehammer'
  },
  {
    id: 'trolltunga', name: 'Odda and Trolltunga', region: 'Vestland', area: 'Fjord Norway', lat: 60.0690, lon: 6.5450,
    kinds: ['fjord', 'mountain', 'hike'], climate: 'west', airports: ['BGO', 'HAU'], rail: false, price: 1.05,
    aliases: ['trolltunga', 'odda', 'hardanger', 'hardangerfjord', 'hardangerfjorden', 'folgefonna', 'tyssedal'], best: [6, 7, 8, 9],
    tagline: 'The troll’s tongue above the Hardangerfjord',
    blurb: 'Trolltunga is a 20–28 km, 10–12 hour hike, safe without a guide only from mid-June to mid-September. Hardanger’s cider farms are close by.',
    highlights: ['Trolltunga hike', 'Hardangerfjord', 'Folgefonna glacier', 'Cider farms', 'Låtefossen waterfall'],
    hike: { name: 'Trolltunga', q: 'Skjeggedal, Odda', lat: 60.1240, lon: 6.6420, minutes: 660, level: 3, months: [6, 7, 8, 9] },
    wiki: 'Trolltunga'
  },
  {
    id: 'jotunheimen', name: 'Jotunheimen', region: 'Innlandet', area: 'Eastern Norway', lat: 61.4936, lon: 8.8104,
    kinds: ['mountain', 'hike'], climate: 'mountain', airports: ['OSL'], rail: false, price: 1.0,
    aliases: ['jotunheimen', 'besseggen', 'gjendesheim', 'gjende', 'galdhopiggen', 'galdhøpiggen'], best: [6, 7, 8, 9],
    tagline: 'Home of the giants: Norway’s highest peaks',
    blurb: 'Hike the Besseggen ridge between two coloured lakes (boat from Gjendesheim, mid-June to September) or climb Galdhøpiggen with a guide.',
    highlights: ['Besseggen ridge', 'Galdhøpiggen, 2,469 m', 'DNT mountain huts', 'Gjende boat', 'Glacier walks'],
    hike: { name: 'Besseggen ridge', q: 'Gjendesheim', lat: 61.4936, lon: 8.8104, minutes: 420, level: 3, months: [6, 7, 8, 9] },
    wiki: 'Jotunheimen'
  },
  {
    id: 'atlantic-road', name: 'Atlantic Ocean Road', region: 'Møre og Romsdal', area: 'Fjord Norway', lat: 63.0164, lon: 7.3533,
    kinds: ['coast', 'road'], climate: 'west', airports: ['KSU', 'MOL'], rail: false, price: 1.0,
    aliases: ['atlantic road', 'atlantic ocean road', 'atlanterhavsvegen', 'atlanterhavsveien', 'kristiansund', 'molde'], best: [5, 6, 7, 8, 9, 10, 11],
    tagline: 'Eight bridges hopping between islets',
    blurb: 'An 8 km road across the sea. Calm days are good for fishing and walks; autumn storms are a sight of their own.',
    highlights: ['Storseisundet bridge', 'Storm watching', 'Sea fishing', 'Bud fishing village', 'Trollkirka cave'],
    wiki: 'Atlantic Ocean Road'
  },
  {
    id: 'nordkapp', name: 'North Cape', region: 'Finnmark', area: 'North Norway', lat: 70.9821, lon: 25.9704,
    kinds: ['arctic', 'coast', 'aurora'], climate: 'finnmark', airports: ['HVG'], rail: false, price: 1.15,
    aliases: ['north cape', 'nordkapp', 'honningsvag', 'honningsvåg', 'magerøya'], best: [5, 6, 7, 8],
    tagline: 'Cliffs at the top of mainland Europe',
    blurb: 'Honningsvåg is the base for the North Cape plateau. In winter the last stretch of road is driven in convoy and can close in storms.',
    highlights: ['North Cape plateau', 'Midnight sun (mid-May to late July)', 'King crab safari', 'Gjesværstappan bird cliffs', 'Coastal route port'],
    wiki: 'North Cape (Norway)'
  },
  {
    id: 'vesteralen', name: 'Andenes', region: 'Nordland', area: 'North Norway', lat: 69.3143, lon: 16.1194,
    kinds: ['coast', 'wildlife', 'arctic'], climate: 'north', airports: ['ANX', 'EVE'], rail: false, price: 1.05,
    aliases: ['andenes', 'vesteralen', 'vesterålen', 'andoya', 'andøya', 'bleik'], best: [5, 6, 7, 8, 9],
    tagline: 'Whale safaris to the edge of the continental shelf',
    blurb: 'Sperm whales feed close to shore from late May to September. In summer, puffins nest on Bleiksøya.',
    highlights: ['Whale safari (May–Sep)', 'Andøya Space visitor centre', 'Puffins at Bleik', 'Andøya scenic route', 'White sand beaches'],
    wiki: 'Vesterålen'
  },
  {
    id: 'trysil', name: 'Trysil', region: 'Innlandet', area: 'Eastern Norway', lat: 61.3152, lon: 12.2638,
    kinds: ['ski', 'mountain'], climate: 'mountain', airports: ['OSL'], rail: false, price: 1.1,
    aliases: ['trysil', 'trysilfjellet'], best: [12, 1, 2, 3, 4, 7, 8],
    tagline: 'Norway’s largest ski resort',
    blurb: 'Slopes for every level from December to April, long cross-country trails and summer mountain biking. About 3 hours from Oslo.',
    highlights: ['Alpine skiing', 'Cross-country trails', 'Ski-in ski-out cabins', 'Summer bike park', 'Trysil river'],
    wiki: 'Trysil'
  }
];

const byId = Object.fromEntries(D.map(d => [d.id, d]));

// Hero strip: places from south to north for the "daylight today" bands.
const LIGHT_STRIP = ['kristiansand', 'oslo', 'bergen', 'trondheim', 'bodo', 'tromso', 'nordkapp', 'svalbard'];

const AREAS = [
  { id: 'fjords', label: 'Fjords', test: d => d.kinds.includes('fjord') },
  { id: 'arctic', label: 'Arctic and aurora', test: d => d.kinds.includes('arctic') || d.kinds.includes('aurora') },
  { id: 'cities', label: 'Cities', test: d => d.kinds.includes('city') },
  { id: 'mountains', label: 'Mountains and hiking', test: d => d.kinds.some(k => ['mountain', 'hike', 'ski'].includes(k)) },
  { id: 'coast', label: 'Coast and islands', test: d => d.kinds.some(k => ['coast', 'island', 'beach'].includes(k)) }
];

const fs = require('fs');
const path = require('path');
// Which places have a photo: the photo credits list (public/img/destinations/credits.json), so the
// hosted server knows without carrying the pictures themselves.
const PHOTOS = (() => { try { return new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'img', 'destinations', 'credits.json'), 'utf8')))); } catch { return new Set(); } })();
const hasPhoto = id => PHOTOS.has(id);

// ---- places the AI adds (any town, island or valley in Norway). Kept in the trip spec and
// registered again whenever the trip is loaded, so the scheduler can treat them like the rest.
const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const KINDS = ['city', 'culture', 'fjord', 'mountain', 'arctic', 'aurora', 'island', 'coast', 'beach', 'ski', 'hike', 'nature'];
function guessClimate(lat, lon, kinds = []) {
  if (lat > 74) return 'svalbard';
  if (lat > 69.3 && lon > 21) return 'finnmark';
  if (lat > 65) return 'north';
  if (kinds.includes('mountain') && !kinds.includes('coast') && !kinds.includes('fjord')) return 'mountain';
  if (lat > 62.5) return 'mid';
  if (lon < 7.6) return 'west';
  if (lat < 59.2) return 'south';
  return 'east';
}
const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/å/g, 'a').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

function register(c) {
  if (!c) return null;
  const lat = Number(c.lat), lon = Number(c.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 57 || lat > 81.5 || lon < 3 || lon > 34) return null;
  const name = String(c.name || '').trim().slice(0, 60);
  if (!name) return null;
  const id = c.id && /^x-[a-z0-9-]{2,50}$/.test(c.id) ? c.id : `x-${slug(name)}`;
  if (byId[id] && !byId[id].custom) return byId[id];
  const kinds = (Array.isArray(c.kinds) ? c.kinds : []).filter(k => KINDS.includes(k));
  const { nearestAirports } = require('../providers/entur');
  const hike = c.hike && Number.isFinite(Number(c.hike.lat)) && Number.isFinite(Number(c.hike.lon))
    ? { name: String(c.hike.name || `Walk near ${name}`).slice(0, 80), q: `${c.hike.name || name}, ${name}`, lat: Number(c.hike.lat), lon: Number(c.hike.lon), minutes: Math.max(45, Math.min(600, Number(c.hike.minutes) || 150)), level: Math.max(1, Math.min(3, Number(c.hike.level) || 2)), months: 'all' }
    : null;
  const d = {
    id, name, region: String(c.region || '').slice(0, 60), area: String(c.area || c.region || 'Norway').slice(0, 60), lat, lon,
    kinds: kinds.length ? kinds : ['nature'], climate: guessClimate(lat, lon, kinds),
    airports: nearestAirports(lat, lon, 2).map(a => a.iata), rail: !!c.rail, price: Math.max(0.8, Math.min(1.6, Number(c.price) || 1.1)),
    aliases: [name.toLowerCase()], best: Array.isArray(c.best) && c.best.length ? c.best.filter(m => m >= 1 && m <= 12) : ALL_MONTHS,
    tagline: String(c.tagline || '').slice(0, 140), blurb: String(c.blurb || '').slice(0, 600),
    highlights: (Array.isArray(c.highlights) ? c.highlights : []).map(h => String(h).slice(0, 80)).slice(0, 6),
    hike, wiki: c.wiki ? String(c.wiki).slice(0, 80) : name, image: typeof c.image === 'string' && /^\/api\/img\?u=/.test(c.image) ? c.image : null, custom: true
  };
  byId[id] = d;
  return d;
}
function registerAll(list) { return (Array.isArray(list) ? list : []).map(register).filter(Boolean); }
// The stored form of a custom place (what goes into the trip spec).
function customSpec(d) { return { id: d.id, name: d.name, lat: d.lat, lon: d.lon, region: d.region, area: d.area, kinds: d.kinds, tagline: d.tagline, blurb: d.blurb, highlights: d.highlights, hike: d.hike, wiki: d.wiki, image: d.image, price: d.price, best: d.best }; }

function imageFor(id) {
  const d = byId[id];
  if (!d) return null;
  if (hasPhoto(id)) return `/img/destinations/${id}.jpg`;
  return d.image || null;
}

function publicList() {
  return D.map(d => ({
    id: d.id, name: d.name, region: d.region, area: d.area, lat: d.lat, lon: d.lon, kinds: d.kinds, tagline: d.tagline,
    blurb: d.blurb, highlights: d.highlights, best: d.best, airports: d.airports, image: hasPhoto(d.id) ? `/img/destinations/${d.id}.jpg` : null,
    groups: AREAS.filter(a => a.test(d)).map(a => a.id)
  }));
}

module.exports = { DESTINATIONS: D, byId, LIGHT_STRIP, AREAS, publicList, register, registerAll, customSpec, hasPhoto, imageFor, guessClimate, slug };
