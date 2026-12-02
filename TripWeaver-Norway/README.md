# TripWeaver Norway

Plan a Norway trip by describing it. TripWeaver reads your request, checks live weather, daylight, timetables, flights and places, builds a day-by-day plan, and opens each booking on the provider’s own site with your details filled in.

## Start it (Windows)

1. Unzip the folder anywhere, for example `Documents\TripWeaver-Norway`.
2. Double-click **Start TripWeaver.bat**.
3. Your browser opens at `http://localhost:8686`. Keep the black window open while you use the app; close it to stop.

Nothing needs installing: the folder includes the official Node.js runtime (`runtime\node.exe`, v24 LTS). If Windows asks whether to run the file, choose **Run** or **More info → Run anyway**. If port 8686 is busy, the app picks the next free port and prints it in the window.

On macOS or Linux, install Node.js 18 or newer and run `node server/server.js --open` in this folder.

## What works without any keys

| Data | Source |
| --- | --- |
| Weather forecast, sunrise and sunset, weather warnings | MET Norway (yr.no data) |
| 16-day outlook and typical weather for later dates | Open-Meteo |
| Maps | OpenStreetMap, Kartverket topographic map |
| Hotels, restaurants, sights, activity providers | OpenStreetMap (Overpass, Nominatim) |
| Trains, buses, boats, domestic flights | Entur journey planner |
| Live airport boards | Avinor |
| Northern lights forecast | NOAA Space Weather Prediction Center |
| Exchange rates | Norges Bank |
| Destination photos and text | Wikimedia Commons, Wikipedia |
| Driving routes | OSRM |
| Place names for your location | OpenStreetMap Nominatim, Entur geocoder |

## Optional keys (Settings page)

| Key | Adds |
| --- | --- |
| Anthropic (Claude), OpenAI, xAI (Grok) or a local model (LM Studio, Ollama, llama.cpp) | The AI features below. Without a key, the built-in planner handles common requests and the trip tabs show built-in versions. |
| Tavily or Brave Search | Web search for local models. Tavily also works without a key at a low rate. Claude, OpenAI and Grok use their own web search. |
| Google Maps Platform | Google map, ratings and opening hours from Google Places. If the key fails, the app falls back to OpenStreetMap automatically. |
| SerpApi | Live hotel and flight prices from Google Hotels and Google Flights (free plan: 250 searches a month). The AI uses them too. |

## AI features

With an AI model set up, the AI researches before it writes. It can search the web, read web pages (operators, venues, timetables) and use the app's own live data: MET Norway forecasts, the ECMWF ensemble (how sure a forecast is), sea and avalanche forecasts, daylight, the northern lights, OpenStreetMap places, Entur journeys, flights, hotels and exchange rates.

| Where | What the AI does |
| --- | --- |
| Plan page, **Research online first** | Researches the request, then plans. It can add any town or valley in Norway, events on your dates at their real start times, and venues it checked (with opening hours, prices and booking pages). It then checks the finished plan once and fixes what it can. |
| Trip, **Itinerary** chat | Answers questions with sources ("is the gondola open on Sunday?") and changes the plan. **Improve with AI** asks it to look over the whole plan. |
| Trip, **Guide** | A guide to every stop, with opening hours and prices from the providers' own pages, events, background, food and useful phrases. |
| Trip, **Weather** | A day-by-day briefing: how sure the forecast is, the best hours, risks, what to wear, and a verdict for each activity. |
| Trip, **Budget** | Researched prices, line by line, marked "Checked" when verified on the provider's site, with per-day costs, ways to save and costs people forget. |
| Trip, **Packing** | A packing list tied to the forecast and the activities, with what operators lend. Tick items off as you pack. |
| Destination page | An insider guide for the month you pick. |
| Conditions page | A weather briefing for any place and dates. |

Every AI answer lists its sources and says which model wrote it. The app never books or pays for anything.

**Research depth** (Settings): Light (up to 3 searches and 4 pages per task), Standard (10 and 12) or Deep (25 and 30). **Web research** can be switched off.

**Cost**: Settings shows an estimated monthly cost from list prices, and each AI answer shows its own. As a rough guide, a researched trip plan uses 5–15 searches and costs about 10–40 US cents in tokens and search fees (Grok 4.3 and Claude Sonnet 5.5 are similar); a guide, briefing, budget or packing list about 3–20 cents. Light depth costs less, Deep more. Your provider's dashboard shows the real bill.

**Grok**: choose "xAI Grok" as the provider and paste an API key from console.x.ai (API Keys, not a management key). A Grok key pasted under OpenAI, or entered as an "OpenAI-compatible server" at `https://api.x.ai/v1`, is detected and also works with web search.

Keys are stored only on this PC in `config\settings.json`. You can also put them in a `.env` file next to the launcher (see `.env.example`).

## Where trips start

Trips are planned from where you start and back: the train, bus or flight there, its times and its cost. The **Starting from** button at the top of the Plan page (and in Settings) sets it:

- **Use my current location**: the browser asks once, then shares this PC's position (on Windows it comes from Windows location services; turn on Location in Settings > Privacy & security > Location if it fails). If that is off, the app can use an approximate location from your internet connection instead.
- **Search** for a town, address or station in Norway (Entur), or press Enter to search abroad too (OpenStreetMap).
- **Click the map** to choose any spot.
- **Use home city** goes back to the home city from Settings.

A start in the request itself (“from Bergen”) wins. Phrases like “near home” or “within 3 hours” pick places close to your start, and Explore can sort places by distance from it. From abroad, the trip there is an estimated flight with a Google Flights link, because Entur only covers travel within Norway. In a trip's chat you can write “we start from Trondheim instead”.

Your location is saved only in `config\settings.json` on this PC. To name the place, its coordinates are sent to OpenStreetMap Nominatim and Entur; the approximate location asks GeoJS (or ipwho.is).

## How booking works

TripWeaver never pays or books for you. Each booking button opens Booking.com, Hotels.com, Expedia, Airbnb, the airline, Vy, Entur or a tour site with your search prefilled. Mark items as booked in the trip’s Bookings tab and add the reference. Prices shown are estimates unless they say “live”.

## Where things are saved

- `data\trips` – your saved trips (one JSON file each), including the AI's guide, briefing, budget and packing list
- `data\ai` – insider guides for destinations
- `data\ai-usage.json` – the AI usage meter
- `data\cache` – cached answers from the data services, so the app is fast and polite to free APIs
- `config\settings.json` – your keys, preferences and where trips start

Delete `data\cache` at any time; it refills itself.

## Folder layout

```
Start TripWeaver.bat   launcher
runtime\               bundled Node.js
server\                local web server and planner
  providers\           one file per data service
  planner\             destinations, activities, parser, scheduler, costs, booking links
  ai\                  AI providers, tools, web search, page reader, usage meter, features
public\                the web app (HTML, CSS, JavaScript, fonts, photos, Leaflet)
```

## Credits

- Typeface: Schibsted Grotesk (SIL Open Font License), `public\fonts\OFL-SchibstedGrotesk.txt`
- Map library: Leaflet (BSD 2-Clause), `public\vendor\leaflet\LICENSE`
- Photos: Wikimedia Commons authors, listed in `public\img\destinations\CREDITS.md` and shown on each destination page
- Avalanche warnings: NVE / Varsom (NLOD). Ensemble, marine and seasonal forecasts: Open-Meteo (CC BY 4.0). Web search for local models: Tavily.
- Weather data: MET Norway (CC BY 4.0). Map data: © OpenStreetMap contributors (ODbL). Transport data: Entur (NLOD). Flight data: Avinor.
