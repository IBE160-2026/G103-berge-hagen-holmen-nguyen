'use strict';
// Activity catalogue: what each kind of activity needs (season, light, weather, time window),
// where to look for providers, and a rough price range in NOK per person.
// Prices are typical ranges for Norway, shown to users as estimates only.

const H = h => Math.round(h * 60);
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const WINTER = [11, 12, 1, 2, 3, 4];
const SUMMER = [6, 7, 8];

const A = [
  { id: 'northern-lights', label: 'Northern lights chase', icon: 'aurora', re: /northern lights|aurora|nordlys/i,
    kind: 'night', minutes: 300, window: [H(18.5), H(25.5)], light: 'dark', weather: { prefer: 'clear-night', sensitive: 1 },
    months: [9, 10, 11, 12, 1, 2, 3], minLat: 62, place: ['aurora'], tourQuery: 'northern lights tour', price: [1300, 2600], book: 'tour', intensity: 1,
    tip: 'Guides drive to wherever the sky is clear. Dress for −10 °C or colder.' },
  { id: 'dog-sledding', label: 'Dog sledding', icon: 'husky', re: /dog ?sled|husky|huskies|sled dogs?|hundeslede|mushing|hundekjøring|hundespann/i,
    kind: 'day', minutes: 240, window: [H(9), H(17)], light: 'preferred', weather: { prefer: 'dry', windMax: 15, sensitive: 0.4 },
    months: WINTER, minLat: 62, place: ['dogsled'], tourQuery: 'dog sledding', price: [1900, 3600], book: 'tour', intensity: 2,
    summerAlt: 'In summer, husky farms near Tromsø and on Svalbard offer wheeled cart rides instead.' },
  { id: 'whale-watching', label: 'Whale safari', icon: 'whale', re: /whale|orca|hval|humpback|spekkhugger|spekkhogger/i,
    kind: 'day', minutes: 420, window: [H(8), H(16.5)], light: 'preferred', weather: { prefer: 'dry', windMax: 12, sensitive: 0.8 },
    months: [11, 12, 1, 5, 6, 7, 8, 9], where: { tromso: [11, 12, 1], senja: [11, 12, 1], vesteralen: [5, 6, 7, 8, 9], lofoten: [11, 12, 1, 6, 7, 8] },
    place: ['whale', 'boat'], tourQuery: 'whale safari', price: [1600, 2900], book: 'tour', intensity: 1,
    tip: 'Winter safaris from Tromsø sail towards Skjervøy and last most of the day.' },
  { id: 'fjord-cruise', label: 'Fjord cruise', icon: 'boat', re: /fjord ?(cruise|boat|tour|trip)|cruise on the fjord|boat (trip|tour|ride)|sightseeing boat|sail(ing)? (on|through) the fjord|fjordcruise|fjordtur|fjordbåt|båttur|cruise på fjorden|tur på fjorden|seiltur/i,
    kind: 'day', minutes: 150, window: [H(9), H(17)], light: 'required', weather: { prefer: 'dry', windMax: 15, sensitive: 0.6 },
    months: ALL, kinds: ['fjord', 'coast', 'island'], place: ['boat'], tourQuery: 'fjord cruise', price: [450, 1100], book: 'tour', intensity: 1 },
  { id: 'hiking', label: 'Mountain hike', icon: 'hike', re: /\bhik(e|es|ing)\b|\btrek(king)?\b|mountain walk|fjelltur|summit|climb (a|the|up)|go up a mountain|fottur|topptur|tindetur|fjellvandring|tur i fjellet|tur til fjells|gå til topps|turgåing/i,
    kind: 'day', minutes: 240, window: [H(8), H(19)], light: 'required', weather: { prefer: 'dry', windMax: 14, sensitive: 0.9 },
    months: ALL, place: ['hike', 'viewpoint'], price: [0, 0], book: 'none', intensity: 3, usesHike: true,
    tip: 'Tell someone your route, check yr.no on the morning, and turn back in good time. Winter hikes need spikes and a guide on exposed routes.' },
  { id: 'walk', label: 'Easy nature walk', icon: 'walk', re: /easy walk|nature walk|stroll|gentle walk|lake walk|forest walk|gåtur|spasertur|rusletur|skogstur|naturtur|tur rundt vannet|lett tur|lette turer/i,
    kind: 'day', minutes: 120, window: [H(8), H(19)], light: 'required', weather: { prefer: 'dry', sensitive: 0.5 },
    months: ALL, place: ['park', 'viewpoint'], price: [0, 0], book: 'none', intensity: 1 },
  { id: 'skiing', label: 'Alpine skiing', icon: 'ski', re: /\bski(ing)?\b(?! ?jump)|slopes|downhill|snowboard|alpine skiing|alpint|alpinanlegg|slalåm|skisenter|skibakken?|stå på ski|snøbrett/i,
    kind: 'day', minutes: 330, window: [H(9.5), H(16.5)], light: 'preferred', weather: { prefer: 'dry', windMax: 14, sensitive: 0.5 },
    months: [12, 1, 2, 3, 4], place: ['ski'], tourQuery: 'ski pass', price: [750, 1400], book: 'website', intensity: 3,
    tip: 'Price covers a day pass and rental. Many resorts open in early December.' },
  { id: 'cross-country', label: 'Cross-country skiing', icon: 'ski', re: /cross[- ]?country( ski(ing)?)?|langrenn|nordic ski(ing)?|gå på ski|skitur|skiløyper?|turski/i,
    kind: 'day', minutes: 180, window: [H(9.5), H(16)], light: 'preferred', weather: { prefer: 'dry', sensitive: 0.4 },
    months: [12, 1, 2, 3, 4], place: ['ski', 'park'], price: [250, 450], book: 'none', intensity: 2 },
  { id: 'snowshoeing', label: 'Snowshoe walk', icon: 'snow', re: /snow ?shoe|truger|trugetur|(?<![a-zæøå])truge(?![a-zæøå])/i,
    kind: 'day', minutes: 180, window: [H(9.5), H(16)], light: 'preferred', weather: { prefer: 'dry', sensitive: 0.5 },
    months: WINTER, minLat: 60, place: ['safari'], tourQuery: 'snowshoe hike', price: [900, 1500], book: 'tour', intensity: 2 },
  { id: 'reindeer', label: 'Reindeer and Sámi culture', icon: 'reindeer', re: /reindeer|s[aá]mi|lavvo|joik|reinsdyr|reinflokk|samisk/i,
    kind: 'day', minutes: 240, window: [H(9), H(21)], light: 'none', weather: { sensitive: 0.2 },
    months: ALL, minLat: 62, place: ['safari'], tourQuery: 'reindeer sami experience', price: [1500, 2700], book: 'tour', intensity: 1 },
  { id: 'snowmobile', label: 'Snowmobile safari', icon: 'snowmobile', re: /snow ?mobile|sn[øo]scooter|skidoo|scootersafari|snøskuter/i,
    kind: 'day', minutes: 240, window: [H(9), H(20)], light: 'none', weather: { prefer: 'dry', windMax: 14, sensitive: 0.5 },
    months: [11, 12, 1, 2, 3, 4, 5], minLat: 68, place: ['safari'], tourQuery: 'snowmobile safari', price: [1900, 3800], book: 'tour', intensity: 2,
    tip: 'Driving a snowmobile needs a car driving licence.' },
  { id: 'king-crab', label: 'King crab safari', icon: 'crab', re: /king crab|crab safari|kongekrabbe|krabbesafari/i,
    kind: 'day', minutes: 210, window: [H(9), H(18)], light: 'none', weather: { windMax: 14, sensitive: 0.4 },
    months: ALL, where: { kirkenes: ALL, nordkapp: ALL }, place: ['safari', 'boat'], tourQuery: 'king crab safari', price: [1500, 2600], book: 'tour', intensity: 1 },
  { id: 'kayaking', label: 'Kayaking', icon: 'kayak', re: /kayak|kajakk|paddl|canoe|(?<![a-zæøå])padl(e|ing|etur)(?![a-zæøå])|kano(tur)?(?![a-zæøå])/i,
    kind: 'day', minutes: 180, window: [H(9), H(19)], light: 'required', weather: { prefer: 'sun', windMax: 7, sensitive: 0.9 },
    months: [4, 5, 6, 7, 8, 9, 10], place: ['kayak'], tourQuery: 'kayak tour', price: [700, 1400], book: 'tour', intensity: 2 },
  { id: 'rib-safari', label: 'RIB boat safari', icon: 'boat', re: /\brib\b|sea eagles?|eagle safari|speed ?boat|maelstrom|saltstraumen|ribtur|rib-båt|havørn|ørnesafari|malstrøm/i,
    kind: 'day', minutes: 120, window: [H(9), H(18)], light: 'required', weather: { prefer: 'dry', windMax: 10, sensitive: 0.7 },
    months: ALL, kinds: ['coast', 'fjord', 'island', 'arctic'], place: ['boat'], tourQuery: 'rib boat safari', price: [900, 1600], book: 'tour', intensity: 1 },
  { id: 'scenic-train', label: 'Scenic train ride', icon: 'train', re: /fl[åa]m ?(railway|line|bana)|fl[åa]msbana|scenic train|train ride|bergen ?(line|railway)|bergensbanen|\brauma(banen| line)?\b|\bofoten(banen| line)\b|nutshell|panoramatog|togtur på|ofotbanen/i,
    kind: 'day', minutes: 120, window: [H(8), H(18)], light: 'preferred', weather: { sensitive: 0.2 },
    months: ALL, where: { flam: ALL, lillehammer: ALL, bergen: ALL, oslo: ALL }, place: ['rail'], tourQuery: 'Flåm Railway', price: [500, 900], book: 'rail', intensity: 1 },
  { id: 'coastal-voyage', label: 'Coastal ship (Hurtigruten or Havila)', icon: 'ship', re: /hurtigruten|havila|coastal (voyage|express|ship|route)|kystruten/i,
    kind: 'day', minutes: 300, window: [H(8), H(22)], light: 'none', weather: { sensitive: 0.2 },
    months: ALL, where: { bergen: ALL, alesund: ALL, trondheim: ALL, bodo: ALL, lofoten: ALL, tromso: ALL, nordkapp: ALL, kirkenes: ALL, vesteralen: ALL },
    place: ['ferry'], price: [900, 3200], book: 'ship', intensity: 1 },
  { id: 'museum', label: 'Museum visit', icon: 'museum', re: /museums?|galler(y|ies)|exhibitions?|history|viking|\bart\b|museer|museet|museene|galleri(er|et)?(?![a-zæøå])|utstilling(er|en)?|kunstmuse|vikingskip/i,
    kind: 'day', minutes: 120, window: [H(10), H(17)], light: 'none', indoor: true, weather: { sensitive: 0 },
    months: ALL, place: ['museum'], price: [120, 260], book: 'none', intensity: 1 },
  { id: 'sightseeing', label: 'Old town walk', icon: 'city', re: /sightseeing|city walk|walking tour|old town|explore the (city|town)|wander|byvandring|bytur|gamlebyen|se byen|utforske byen|rusle rundt/i,
    kind: 'day', minutes: 120, window: [H(9), H(19)], light: 'preferred', weather: { prefer: 'dry', sensitive: 0.4 },
    months: ALL, place: ['sight'], price: [0, 0], book: 'none', intensity: 1 },
  { id: 'viewpoint', label: 'Cable car and viewpoint', icon: 'cablecar', re: /cable ?car|gondola|funicular|fl[øo]ibanen|fjellheisen|ulriken|loen skylift|viewpoint|panorama|lookout|taubane|gondol(?![a-zæøå])|fjellheis|utsiktspunkt|utsikten|utkikkspunkt/i,
    kind: 'day', minutes: 90, window: [H(9), H(22)], light: 'preferred', weather: { prefer: 'sun', sensitive: 0.6 },
    months: ALL, place: ['cablecar', 'viewpoint'], price: [150, 700], book: 'website', intensity: 1 },
  { id: 'dinner', label: 'Dinner', icon: 'dinner', re: /dinner|restaurant|fine dining|michelin|seafood|bruschetta|pizza|sushi|tapas|steak|burger|eat (at|in)|nice meal|wine\b|middag|sjømat|spise ute|god mat|gourmet|fiskesuppe|fiskerestaurant|sjømatrestaurant/i,
    kind: 'meal', meal: 'dinner', minutes: 100, window: [H(17), H(22.5)], light: 'none', weather: { sensitive: 0 },
    months: ALL, place: ['restaurant'], price: [450, 950], book: 'restaurant', intensity: 0 },
  { id: 'lunch', label: 'Lunch', icon: 'lunch', re: /\blunch\b|lunsj/i,
    kind: 'meal', meal: 'lunch', minutes: 60, window: [H(11.5), H(15)], light: 'none', weather: { sensitive: 0 },
    months: ALL, place: ['restaurant', 'cafe'], price: [200, 380], book: 'none', intensity: 0 },
  { id: 'cafe', label: 'Coffee and cinnamon buns', icon: 'cafe', re: /coffee|caf[eé]|kaffe|cinnamon bun|kanelbolle|bakery|pastr|kafe|kafé|bakeri|konditori|skillingsbolle/i,
    kind: 'day', minutes: 45, window: [H(8), H(17)], light: 'none', indoor: true, weather: { sensitive: 0 },
    months: ALL, place: ['cafe'], price: [80, 170], book: 'none', intensity: 0 },
  { id: 'bar', label: 'Bar or brewery', icon: 'bar', re: /\bbars?\b|\bpubs?\b|beer|brewery|cocktail|nightlife|drinks|(?<![a-zæøå])øl(bar)?(?![a-zæøå])|bryggeri|uteliv|utested|vinbar/i,
    kind: 'evening', minutes: 90, window: [H(19), H(24)], light: 'none', indoor: true, weather: { sensitive: 0 },
    months: ALL, place: ['bar'], price: [150, 450], book: 'none', intensity: 0 },
  { id: 'sauna', label: 'Sauna', icon: 'sauna', re: /sauna|badstu|cold plunge|ice bath|badstue|isbad|vinterbad|kaldt bad/i,
    kind: 'day', minutes: 90, window: [H(9), H(21)], light: 'none', indoor: true, weather: { sensitive: 0.1 },
    months: ALL, place: ['sauna', 'spa'], price: [200, 480], book: 'website', intensity: 1 },
  { id: 'spa', label: 'Spa and wellness', icon: 'spa', re: /\bspa\b|wellness|massage|hot tub|velvære|massasje|boblebad/i,
    kind: 'day', minutes: 150, window: [H(10), H(20)], light: 'none', indoor: true, weather: { sensitive: 0 },
    months: ALL, place: ['spa'], price: [600, 1500], book: 'website', intensity: 0 },
  { id: 'swimming', label: 'Swimming', icon: 'swim', re: /swim|pool|water ?park|bath(e|ing)|svømm|badeland|(?<![a-zæøå])bade(?![a-zæøå])|bading/i,
    kind: 'day', minutes: 120, window: [H(9), H(20)], light: 'none', indoor: true, weather: { sensitive: 0.1 },
    months: ALL, place: ['swim'], price: [100, 320], book: 'none', intensity: 1 },
  { id: 'scuba-diving', label: 'Scuba diving', icon: 'dive', re: /scuba|\bdiving\b|\bdives?\b|snorkel|dykke|dykking|snork(le|ling)/i,
    kind: 'day', minutes: 240, window: [H(9), H(17)], light: 'required', weather: { prefer: 'sun', windMax: 8, sensitive: 0.9 },
    months: ALL, place: ['diving'], tourQuery: 'scuba diving', price: [900, 2200], book: 'website', intensity: 2,
    tip: 'Norwegian water is 4–14 °C: you need drysuit experience or a guided intro dive. Bring your certification card.' },
  { id: 'water-skiing', label: 'Water skiing or wakeboarding', icon: 'wake', re: /water ?ski|wake ?board|cable park|vannski/i,
    kind: 'day', minutes: 120, window: [H(10), H(19)], light: 'required', weather: { prefer: 'sun', windMax: 6, sensitive: 0.9 },
    months: [6, 7, 8], place: ['swim', 'boat'], tourQuery: 'wakeboard', price: [500, 1200], book: 'website', intensity: 2,
    tip: 'Few operators exist in Norway and only in summer, mostly near Oslo and on the south coast.' },
  { id: 'bowling', label: 'Bowling', icon: 'bowling', re: /bowling/i,
    kind: 'day', minutes: 90, window: [H(12), H(23)], light: 'none', indoor: true, weather: { sensitive: 0 },
    months: ALL, place: ['bowling'], price: [150, 320], book: 'website', intensity: 1 },
  { id: 'fishing', label: 'Sea fishing trip', icon: 'fish', re: /fishing(?! (village|town|hamlet|cabin|port))|(?<![a-zæøå])fiske(tur|turer|ferie)?(?![a-zæøå])|angling|deep sea|havfiske|isfiske/i,
    kind: 'day', minutes: 240, window: [H(8), H(18)], light: 'required', weather: { prefer: 'dry', windMax: 10, sensitive: 0.7 },
    months: ALL, kinds: ['coast', 'fjord', 'island', 'arctic'], place: ['fishing', 'boat'], tourQuery: 'fishing trip', price: [800, 1700], book: 'tour', intensity: 1 },
  { id: 'cycling', label: 'Cycling', icon: 'bike', re: /\bcycl(e|ing)\b|\bbikes?\b|biking|e-?bikes?|mountain bik(e|ing)|sykle|sykling|sykkel|terrengsykkel/i,
    kind: 'day', minutes: 180, window: [H(9), H(19)], light: 'required', weather: { prefer: 'dry', windMax: 12, sensitive: 0.8 },
    months: [4, 5, 6, 7, 8, 9, 10], place: ['bike'], price: [300, 700], book: 'website', intensity: 2 },
  { id: 'via-ferrata', label: 'Climbing or via ferrata', icon: 'climb', re: /via ferrata|rock climbing|climbing wall|bouldering|\bclimbing\b(?! (a|the|up))|klatring|klatre(?![a-zæøå])|klatrevegg|buldring/i,
    kind: 'day', minutes: 240, window: [H(9), H(18)], light: 'required', weather: { prefer: 'dry', windMax: 10, sensitive: 0.9 },
    months: [6, 7, 8, 9], place: ['climbing'], tourQuery: 'via ferrata', price: [900, 1700], book: 'tour', intensity: 3 },
  { id: 'rafting', label: 'River rafting', icon: 'raft', re: /raft/i,
    kind: 'day', minutes: 240, window: [H(9), H(17)], light: 'required', weather: { sensitive: 0.4 },
    months: [6, 7, 8], where: { jotunheimen: [6, 7, 8], flam: [6, 7, 8], bergen: [6, 7, 8] }, place: ['boat'], tourQuery: 'rafting', price: [900, 1700], book: 'tour', intensity: 3 },
  { id: 'tasting', label: 'Cider or wine tasting', icon: 'glass', re: /vineyard|winery|wine tasting|cider|vingård|distillery|brewery tour|vinsmaking|sidersmaking|ølsmaking|siderhus|sider(?![a-zæøå])|destilleri/i,
    kind: 'day', minutes: 120, window: [H(11), H(18)], light: 'none', weather: { sensitive: 0.1 },
    months: ALL, place: ['winery'], tourQuery: 'cider tasting', price: [250, 650], book: 'website', intensity: 0,
    tip: 'Norway has only a handful of vineyards. Hardanger cider farms are the classic tasting trip.' },
  { id: 'shopping', label: 'Shopping', icon: 'bag', re: /\bshop(ping|s)?\b|souvenirs?|design stores?|knitwear|sweaters?|suvenir(er)?|butikker|handle klær|strikkegenser/i,
    kind: 'day', minutes: 120, window: [H(10), H(18)], light: 'none', indoor: true, weather: { sensitive: 0 },
    months: ALL, place: ['shopping'], price: [0, 0], book: 'none', intensity: 1 },
  { id: 'concert', label: 'Concert or show', icon: 'music', re: /concerts?|\bopera\b(?! house)|ballet|theat(re|er)|live music|jazz|\b(a|the) show\b|konsert(er)?|teater|forestilling|ballett|livemusikk/i,
    kind: 'evening', minutes: 150, window: [H(19), H(22.5)], light: 'none', indoor: true, weather: { sensitive: 0 },
    months: ALL, place: ['theatre'], price: [300, 950], book: 'website', intensity: 0 },
  { id: 'church', label: 'Church or cathedral', icon: 'church', re: /church|cathedral|stave|stavkirke|kirke|kirka|kirken|domkirke|katedral/i,
    kind: 'day', minutes: 60, window: [H(10), H(16)], light: 'none', indoor: true, weather: { sensitive: 0 },
    months: ALL, place: ['church'], price: [0, 120], book: 'none', intensity: 1 },
  { id: 'wildlife', label: 'Wildlife safari', icon: 'binoculars', re: /musk ?ox|moose|\belk\b|puffins?|bird ?watching|wildlife|seals?\b|moskus|(?<![a-zæøå])elg(?![a-zæøå])|lundefugl|fuglekikking|dyreliv|fuglefjell/i,
    kind: 'day', minutes: 240, window: [H(8), H(18)], light: 'required', weather: { prefer: 'dry', sensitive: 0.5 },
    months: ALL, place: ['safari', 'boat'], tourQuery: 'wildlife safari', price: [900, 1900], book: 'tour', intensity: 1 },
  { id: 'midnight-sun', label: 'Midnight sun', icon: 'sun', re: /midnight sun|midnattssol/i,
    kind: 'night', minutes: 120, window: [H(22.5), H(25.5)], light: 'midnight-sun', weather: { prefer: 'sun', sensitive: 0.9 },
    months: [5, 6, 7], minLat: 66.6, place: ['viewpoint'], price: [0, 0], book: 'none', intensity: 1 },
  { id: 'glacier', label: 'Guided glacier walk', icon: 'glacier', re: /glacier|folgefonna|nigardsbreen|jostedal|isbre|brevandring|breføring|bretur/i,
    kind: 'day', minutes: 360, window: [H(8), H(18)], light: 'required', weather: { prefer: 'dry', windMax: 12, sensitive: 0.8 },
    months: [6, 7, 8, 9], where: { jotunheimen: [6, 7, 8, 9], trolltunga: [6, 7, 8, 9], flam: [6, 7, 8, 9], geiranger: [6, 7, 8, 9] }, place: ['hike'], tourQuery: 'glacier hike', price: [900, 1800], book: 'tour', intensity: 3 },
  { id: 'ice-hotel', label: 'Ice or snow hotel visit', icon: 'igloo', re: /ice ?hotel|snow ?hotel|igloo|ishotell|snøhotell/i,
    kind: 'evening', minutes: 120, window: [H(10), H(21)], light: 'none', weather: { sensitive: 0 },
    months: [12, 1, 2, 3, 4], where: { alta: [12, 1, 2, 3, 4], kirkenes: [12, 1, 2, 3, 4] }, place: ['sight'], tourQuery: 'ice hotel', price: [400, 750], book: 'website', intensity: 0 },
  { id: 'beach', label: 'Beach time', icon: 'beach', re: /beach|sunbath|(?<![a-zæøå])strand(a|en)?(?![a-zæøå])|badestrand|sole seg/i,
    kind: 'day', minutes: 150, window: [H(10), H(19)], light: 'required', weather: { prefer: 'sun', windMax: 8, sensitive: 1 },
    months: SUMMER, place: ['beach'], price: [0, 0], book: 'none', intensity: 0 },
  { id: 'christmas-market', label: 'Christmas market', icon: 'star', re: /christmas (market|fair)|julemarked|julebyen|jul i vinterland|winter wonderland/i,
    kind: 'evening', minutes: 75, window: [H(15.5), H(21)], light: 'none', weather: { prefer: 'dry', sensitive: 0.3 },
    months: [11, 12], dates: ['11-15', '12-23'], place: ['market'], price: [0, 250], book: 'none', intensity: 0,
    venues: { bergen: 'Festplassen', oslo: 'Spikersuppa', trondheim: 'Torvet', stavanger: 'Torget', roros: 'Røros kirke', tromso: 'Stortorget' },
    tip: 'Most Norwegian Christmas markets run from mid-November to 23 December and are at their best after dark, from about 16:00.' },
  { id: 'golf', label: 'Golf', icon: 'golf', re: /\bgolf/i,
    kind: 'day', minutes: 240, window: [H(8), H(20)], light: 'required', weather: { prefer: 'dry', windMax: 10, sensitive: 0.7 },
    months: [5, 6, 7, 8, 9], place: ['golf'], price: [500, 1000], book: 'website', intensity: 1 },
  { id: 'zoo', label: 'Zoo, aquarium or theme park', icon: 'zoo', re: /\bzoo\b|aquarium|amusement|theme park|dyrepark|akvari(um|et)|fornøyelsespark|tivoli/i,
    kind: 'day', minutes: 240, window: [H(10), H(17)], light: 'none', weather: { prefer: 'dry', sensitive: 0.3 },
    months: ALL, place: ['zoo'], price: [250, 650], book: 'website', intensity: 1 }
];

const byId = Object.fromEntries(A.map(a => [a.id, a]));

// ---- activities the AI adds when the catalogue has no fitting type (a festival, a cooking class,
// a named kayak operator's tour). Stored in the trip spec and registered again on load.
const ICONS = new Set(['hike', 'boat', 'ship', 'kayak', 'museum', 'music', 'dinner', 'lunch', 'cafe', 'bar', 'sauna', 'spa', 'swim', 'dive', 'ski', 'snow', 'reindeer', 'husky', 'whale', 'aurora', 'snowmobile', 'crab', 'city', 'cablecar', 'church', 'binoculars', 'igloo', 'beach', 'golf', 'zoo', 'bike', 'climb', 'raft', 'glacier', 'glass', 'bag', 'fish', 'train', 'bus', 'car', 'walk', 'sun', 'moon', 'ticket', 'sparkle', 'globe', 'camera', 'star']);
const escRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function register(c) {
  if (!c) return null;
  const label = String(c.label || '').trim().slice(0, 70);
  const raw = String(c.type || c.id || '').toLowerCase();
  const id = /^x-[a-z0-9-]{2,50}$/.test(raw) ? raw : `x-${label.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)}`;
  if (!label || id === 'x-') return null;
  if (byId[id] && !byId[id].custom) return byId[id];
  const kind = ['day', 'evening', 'night'].includes(c.kind) ? c.kind : 'day';
  const minutes = Math.max(20, Math.min(720, Math.round(Number(c.minutes) || 120)));
  const def = kind === 'night' ? [H(18.5), H(25.5)] : kind === 'evening' ? [H(17), H(23.5)] : [H(8), H(20)];
  const w = Array.isArray(c.window) && c.window.length === 2 && c.window.every(v => Number.isFinite(Number(v))) && Number(c.window[1]) > Number(c.window[0]) ? c.window.map(Number) : def;
  const prefer = ['sun', 'dry', 'clear-night'].includes(c.weather?.prefer) ? c.weather.prefer : null;
  const months = Array.isArray(c.months) && c.months.length ? c.months.map(Number).filter(m => m >= 1 && m <= 12) : ALL;
  const price = Array.isArray(c.price) && c.price.length === 2 ? c.price.map(v => Math.max(0, Math.round(Number(v) || 0))) : [0, 0];
  const a = {
    id, label, icon: ICONS.has(c.icon) ? c.icon : 'sparkle', re: new RegExp(escRe(label), 'i'), kind, minutes,
    window: [Math.max(0, w[0]), Math.min(H(27), Math.max(w[1], w[0] + minutes))],
    light: ['required', 'preferred', 'none', 'dark', 'midnight-sun'].includes(c.light) ? c.light : 'none',
    weather: { prefer, sensitive: Math.max(0, Math.min(1, Number(c.weather?.sensitive ?? (prefer ? 0.6 : 0.2)))), ...(Number(c.weather?.windMax) > 0 ? { windMax: Number(c.weather.windMax) } : {}) },
    months: months.length ? months : ALL, place: [], tourQuery: String(c.tourQuery || label).slice(0, 80), price: [Math.min(price[0], price[1]), Math.max(price[0], price[1])],
    book: ['website', 'tour', 'none'].includes(c.book) ? c.book : 'website', intensity: Math.max(0, Math.min(3, Math.round(Number(c.intensity) || 1))),
    indoor: !!c.indoor, tip: c.tip ? String(c.tip).slice(0, 240) : undefined, custom: true
  };
  byId[id] = a;
  return a;
}
function registerAll(list) { return (Array.isArray(list) ? list : []).map(register).filter(Boolean); }
function customSpec(a) { return { type: a.id, label: a.label, icon: a.icon, kind: a.kind, minutes: a.minutes, window: a.window, light: a.light, weather: a.weather, months: a.months, price: a.price, book: a.book, intensity: a.intensity, indoor: a.indoor, tip: a.tip, tourQuery: a.tourQuery }; }

// Which month/destination combinations work. Returns { ok, reason, alt }.
function seasonCheck(act, dest, month, date = null) {
  if (act.dates && date) {
    const md = date.slice(5);
    const [from, to] = act.dates;
    if (md < from || md > to) {
      const f = d => `${Number(d.slice(3))} ${MONTH_ABBR[Number(d.slice(0, 2)) - 1]}`;
      return { ok: false, reason: `${act.label}s run from ${f(from)} to ${f(to)}.`, altPlaces: [] };
    }
  }
  if (act.where) {
    const m = act.where[dest.id];
    if (!m) {
      const places = Object.keys(act.where);
      return { ok: false, reason: `${act.label} is not offered around ${dest.name}.`, altPlaces: places.filter(p => act.where[p].includes(month)) };
    }
    if (!m.includes(month)) return { ok: false, reason: `${act.label} around ${dest.name} runs in ${monthsText(m)}.`, altPlaces: Object.keys(act.where).filter(p => act.where[p].includes(month)) };
  }
  if (!act.months.includes(month)) return { ok: false, reason: `${act.label} is a ${monthsText(act.months)} activity.`, altPlaces: [] };
  if (act.minLat && dest.lat < act.minLat) return { ok: false, soft: act.id === 'northern-lights', reason: act.id === 'northern-lights' ? `Northern lights are rare as far south as ${dest.name}; Tromsø, Alta or Lofoten give far better odds.` : `${act.label} needs snow and is offered further north than ${dest.name}.`, altPlaces: [] };
  if (act.kinds && !act.kinds.some(k => dest.kinds.includes(k))) return { ok: false, soft: true, reason: `${dest.name} has few ${lower(act.label)} options.`, altPlaces: [] };
  return { ok: true };
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function monthsText(ms) {
  if (ms.length === 12) return 'year-round';
  // group consecutive months, wrapping around the year
  const set = new Set(ms); const runs = []; let start = null;
  const order = Array.from({ length: 12 }, (_, i) => i + 1);
  const first = order.find(m => !set.has(m)) || 1;
  const seq = [...order.slice(first - 1), ...order.slice(0, first - 1)];
  let prev = null;
  for (const m of seq) {
    if (set.has(m)) { if (start == null) start = m; prev = m; }
    else if (start != null) { runs.push([start, prev]); start = null; }
  }
  if (start != null) runs.push([start, prev]);
  return runs.map(([a, b]) => a === b ? MONTH_ABBR[a - 1] : `${MONTH_ABBR[a - 1]}–${MONTH_ABBR[b - 1]}`).join(' and ');
}

// A label inside a sentence: "museum visit", but "Christmas market", "Sámi culture", "RIB boat safari", "Hurtigruten"
const lower = label => String(label || '').split(' ').map((w, i) => { const core = w.replace(/^[("“]/, ''); return /^(Christmas|Easter|Sámi|RIB|Hurtigruten|Havila)/.test(core) || (i > 0 && /^[A-ZÆØÅ]/.test(core)) ? w : w.toLowerCase(); }).join(' ');

module.exports = { lower, ACTIVITIES: A, byId, seasonCheck, monthsText, register, registerAll, customSpec, ICONS };
