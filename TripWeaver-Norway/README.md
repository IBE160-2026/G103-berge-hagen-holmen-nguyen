# TripWeaver Norway

Plan a Norway trip by describing it. TripWeaver reads your request, checks live weather, daylight, timetables, flights and places, builds a day-by-day plan, and opens each booking on the provider’s own site with your details filled in.

The same folder runs two ways: as a **Windows app** on your PC, or as a **website on Vercel** that you open on any phone, tablet or computer. Phones get their own layout.

## Run locally (Windows, macOS or Linux)

Use this `TripWeaver-Norway` directory for local use and deployment. Install Node.js 24 LTS from https://nodejs.org/ (the Git repository does not bundle the Node.js executable).

On Windows, double-click **Start TripWeaver.bat** after installing Node.js 24 LTS. Alternatively, open a terminal in this directory and run:

```sh
node --version
npm start
```

No npm dependencies need installing. The browser opens at `http://localhost:8686` (or the port printed in the terminal). Keep the terminal open while using the app. Press Ctrl+C to stop.

For automated tests, run `npm test`. See [START-HERE.md](../START-HERE.md) for sensor instructions. On Windows, use `npm.cmd start` or `npm.cmd test` if PowerShell blocks npm scripts.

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

### The built-in planner

Without an AI key, the built-in planner reads the request itself, in English or Norwegian ("fire dager i Bergen fra 17. desember, to voksne og to barn, budsjett 20 000 kr").

- It understands dates, holidays (jul, påske, vinterferie), trip length, travellers, budget, pace and activities in both languages.
- What it had to correct or assume is listed on the trip under "How your request was read", for example a 40-day request shortened to 14 days.
- Free days get what each place is known for at that time of year, marked "Suggestion". Remove them in the chat ("fjern Bryggen").
- It checks opening hours from the map data, public holidays, daylight and the weather, and gives each wet day a rain plan.
- Over budget, it tries cheaper hotels first. The cost of each day adds up to the trip total.

Invalid input is refused with a message that says what to fix: a budget of zero or less, a date that does not exist (2027-02-30), a trip longer than 14 days, or more than 12 travellers.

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

**Grok**: choose "xAI Grok" as the provider and paste an API key from console.x.ai (API Keys, not a management key). A Grok key pasted under OpenAI, or entered as an "OpenAI-compatible server" at `https://api.x.ai/v1`, is detected and also works with web search. The app sends Grok the whole conversation in each round and asks xAI to store nothing, so it also works for teams with zero data retention.

Keys are stored only on this PC in `config\settings.json`. You can also put them in a `.env` file in this directory (see `.env.example`).

## Where trips start

Trips are planned from where you start and back: the train, bus or flight there, its times and its cost. The **Starting from** button at the top of the Plan page (and in Settings) sets it:

- **Use my current location**: the browser asks once, then shares this PC's position (on Windows it comes from Windows location services; turn on Location in Settings > Privacy & security > Location if it fails). If that is off, the app can use an approximate location from your internet connection instead.
- **Search** for a town, address or station in Norway (Entur), or press Enter to search abroad too (OpenStreetMap).
- **Click the map** to choose any spot.
- **Use home city** goes back to the home city from Settings.

A start in the request itself (“from Bergen”) wins. Phrases like “near home” or “within 3 hours” pick places close to your start, and Explore can sort places by distance from it. From abroad, the trip there is an estimated flight with a Google Flights link, because Entur only covers travel within Norway. In a trip's chat you can write “we start from Trondheim instead”.

Your location is saved only in `config\settings.json` on this PC. To name the place, its coordinates are sent to OpenStreetMap Nominatim and Entur; the approximate location asks GeoJS (or ipwho.is).

## Phone layout

Phones get a layout made for one hand; tablets and computers get the desktop layout, which adapts to the window.

- Tabs at the bottom: **Plan**, **Trips**, **Explore**, **Now** (weather, light and northern lights where you are) and **More** (flights, journeys, places to stay, settings).
- A trip shows one day at a time, with the day's light as its timeline. Swipe sideways for the next day. A trip happening now opens on today and marks the next stop.
- Tap a stop for directions in your map app, the phone number, booking links and its booking status.
- **Ask or change** opens the trip chat from the bottom of the screen.
- Switch layouts any time: on a phone, **More > Use the desktop layout**; on the desktop layout, **Phone layout** at the bottom of the side bar or in Settings.
- On the website, **Add to Home Screen** gives TripWeaver its own icon and a full-screen window.

## Optional: put it online (Vercel)

Current V5 web preview: https://tripweaver-vercelv5.vercel.app/

Local startup from GitHub is the primary delivery for assessment.

Set the Vercel project's Root Directory to `TripWeaver-Norway` if you choose to deploy. Hosting is optional for assessment.

The folder deploys to Vercel as it is: no build step and no packages to install. The pages are served from `public/`, and every `/api/...` request goes to one function (`api/index.js`) that runs the same code as the Windows app.

**Deploy**

1. Put the folder in a GitHub repository. `.gitignore` keeps your keys (`config/settings.json`, `.env`) and your trips (`data/`) out of it.
2. On vercel.com choose **Add New > Project**, import the repository, keep **Framework Preset: Other**, and leave the build settings empty. Choose **Deploy**.
3. Optional: add environment variables (**Settings > Environment Variables**), then redeploy.

Or, with Node.js installed, run `npx vercel` in the folder and then `npx vercel --prod`.

**Environment variables** (all optional)

| Variable | What it does |
| --- | --- |
| `TRIPWEAVER_PASSWORD` | An access code every visitor enters once. Set it whenever you add AI keys below, or anyone who finds the address can use them. |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `XAI_API_KEY` | The site's own AI model. `AI_PROVIDER` and `AI_MODEL` pick the provider and model. |
| `TAVILY_API_KEY`, `BRAVE_SEARCH_API_KEY` | Web search for models without their own. |
| `GOOGLE_MAPS_API_KEY` | Google maps and places. The key is visible to browsers, so restrict it to your site's address in Google Cloud. |
| `SERPAPI_API_KEY` | Live hotel and flight prices. |
| `CONTACT_EMAIL` | A real contact address for MET Norway and Wikimedia (MET Norway refuses made-up addresses such as example.com). |
| `TW_TIME_LIMIT` | Seconds a request may run, if you raised `maxDuration` in `vercel.json` (Pro plan). Default: 300. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) | Added for you when you connect **Upstash for Redis** from the Vercel Marketplace (the project's **Storage** tab). Trips then say “with a copy on the server” on the Trips page. See below. |

**On the website**

- Each visitor's trips are saved in their own browser. **Export** in a trip's menu saves it as a file; **Import** on Trips opens it in another browser.
- With Upstash for Redis connected, a copy of each trip is also kept on the server, so a trip's link opens on your other devices. Anyone with a trip's link can open and change it; the links are long and random.
- Visitors can add their own AI, map and price keys in Settings. They are kept in their browser and sent with each request; the server uses them for that request only and stores nothing.
- With the site's AI, visitors can switch research off or make it lighter, but only their own key lets them pick another model or deeper research.
- "Use my current location" works on phones (the site is https). "Use my approximate area" uses Vercel's estimate of where the visitor's connection is.
- A request may run for 5 minutes, the Hobby plan's limit, and the app keeps to it: research asks the model for its answer while there is still time, and if time runs short the optional plan check is skipped. On a Pro plan you can raise `maxDuration` in `vercel.json` (up to 800) and set `TW_TIME_LIMIT` to the same number of seconds.
- The function runs in Stockholm (`arn1`), close to the Norwegian data services. Change `regions` in `vercel.json` to move it.
- Vercel's Hobby plan is for personal, non-commercial use. Map tiles come from OpenStreetMap, whose free servers are meant for light use.

## How booking works

TripWeaver never pays or books for you. Each booking button opens Booking.com, Hotels.com, Expedia, Airbnb, the airline, Vy, Entur or a tour site with your search prefilled. Mark items as booked in the trip’s Bookings tab and add the reference. Prices shown are estimates unless they say “live”.

## Where things are saved

On the website: trips in the visitor's browser (and in Redis when connected), settings and keys in the browser, nothing else.

In the Windows app:

- `data\trips` – your saved trips (one JSON file each), including the AI's guide, briefing, budget and packing list
- `data\ai` – insider guides for destinations
- `data\ai-usage.json` – the AI usage meter
- `data\cache` – cached answers from the data services, so the app is fast and polite to free APIs
- `config\settings.json` – your keys, preferences and where trips start

Delete `data\cache` at any time; it refills itself.

## Folder layout

```
server\                the planner and its API, shared by both versions
  app.js               every API route; server.js starts it on your PC
  providers\           one file per data service
  planner\             destinations, activities, parser, scheduler, costs, booking links
  ai\                  AI providers, tools, web search, page reader, usage meter, features
api\index.js           the Vercel function (calls server\app.js)
public\                the web app
  app.html, js\, css\  desktop layout (and everything both layouts share)
  m.html, m\           phone layout
tests\                 automated tests
Start TripWeaver.bat  Windows launcher (requires installed Node.js 24)
vercel.json            Vercel settings: routes, phone or desktop page, function time limit
```

## Credits

- Typeface: Schibsted Grotesk (SIL Open Font License), `public\fonts\OFL-SchibstedGrotesk.txt`
- Map library: Leaflet (BSD 2-Clause), `public\vendor\leaflet\LICENSE`
- Photos: Wikimedia Commons authors, listed in `public\img\destinations\CREDITS.md` and shown on each destination page
- Avalanche warnings: NVE / Varsom (NLOD). Ensemble, marine and seasonal forecasts: Open-Meteo (CC BY 4.0). Web search for local models: Tavily.
- Weather data: MET Norway (CC BY 4.0). Map data: © OpenStreetMap contributors (ODbL). Transport data: Entur (NLOD). Flight data: Avinor.
