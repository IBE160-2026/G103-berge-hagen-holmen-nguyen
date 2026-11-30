# G103 — Team Alpha Omega

Gruppeprosjekt i **IBE160 Programmering med KI** ved Høgskolen i Molde, høsten 2026 (15 studiepoeng).

## Team

- Bjornar Berge
- Tomas Hagen
- Lars Skaufel Holmen
- Nhatphong Nguyen

## Project

TripWeaver Norway is the final MVP developed by the group. The repository also contains planning, AI-process, testing and quality-assurance documentation.

# TripWeaver Norway

Plan a Norway trip by describing it. TripWeaver reads your request, checks live weather, daylight, timetables, flights and places, builds a day-by-day plan, and opens each booking on the provider’s own site with your details filled in.

## Start it (Windows)

1. Unzip the folder anywhere, for example `Documents\TripWeaver-Norway`.
2. Double-click **Start TripWeaver.bat**.
3. Your browser opens at `http://localhost:8686`. Keep the black window open while you use the app; close it to stop.

Nothing needs installing: the folder includes the official Node.js runtime (`runtime\node.exe`, v24 LTS). If Windows asks whether to run the file, choose **Run** or **More info → Run anyway**. If port 8686 is busy, the app picks the next free port and prints it in the window.

On macOS or Linux, install Node.js 18 or newer and run `node server/server.js --open` in this folder.

## What works without any keys

| Data                                                   | Source                                    |
| ------------------------------------------------------ | ----------------------------------------- |
| Weather forecast, sunrise and sunset, weather warnings | MET Norway (yr.no data)                   |
| 16-day outlook and typical weather for later dates     | Open-Meteo                                |
| Maps                                                   | OpenStreetMap, Kartverket topographic map |
| Hotels, restaurants, sights, activity providers        | OpenStreetMap (Overpass, Nominatim)       |
| Trains, buses, boats, domestic flights                 | Entur journey planner                     |
| Live airport boards                                    | Avinor                                    |
| Northern lights forecast                               | NOAA Space Weather Prediction Center      |
| Exchange rates                                         | Norges Bank                               |
| Destination photos and text                            | Wikimedia Commons, Wikipedia              |
| Driving routes                                         | OSRM                                      |

## Optional keys (Settings page)

| Key                                                               | Adds                                                                                                                           |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Anthropic, OpenAI or a local model (LM Studio, Ollama, llama.cpp) | Understands any free-text request and chat edit. Without a key, the built-in planner handles common requests.                  |
| Google Maps Platform                                              | Google map, ratings and opening hours from Google Places. If the key fails, the app falls back to OpenStreetMap automatically. |
| SerpApi                                                           | Live hotel and flight prices from Google Hotels and Google Flights (free plan: 250 searches a month).                          |

Keys are stored only on this PC in `config\settings.json`. You can also put them in a `.env` file next to the launcher (see `.env.example`).

## How booking works

TripWeaver never pays or books for you. Each booking button opens Booking.com, Hotels.com, Expedia, Airbnb, the airline, Vy, Entur or a tour site with your search prefilled. Mark items as booked in the trip’s Bookings tab and add the reference. Prices shown are estimates unless they say “live”.

## Where things are saved

- `data\trips` – your saved trips (one JSON file each)
- `data\cache` – cached answers from the data services, so the app is fast and polite to free APIs
- `config\settings.json` – your keys and preferences

Delete `data\cache` at any time; it refills itself.

## Folder layout

```
Start TripWeaver.bat   launcher
runtime\               bundled Node.js
server\                local web server and planner
  providers\           one file per data service
  planner\             destinations, activities, parser, scheduler, costs, booking links
public\                the web app (HTML, CSS, JavaScript, fonts, photos, Leaflet)
```

## Credits

- Typeface: Schibsted Grotesk (SIL Open Font License), `public\fonts\OFL-SchibstedGrotesk.txt`
- Map library: Leaflet (BSD 2-Clause), `public\vendor\leaflet\LICENSE`
- Photos: Wikimedia Commons authors, listed in `public\img\destinations\CREDITS.md` and shown on each destination page
- Weather data: MET Norway (CC BY 4.0). Map data: © OpenStreetMap contributors (ODbL). Transport data: Entur (NLOD). Flight data: Avinor.

## Project documentation

### Planning

- `productbrief.md`
- `docs/planning/prd.md`
- `docs/planning/architecture.md`
- `docs/planning/epics-and-stories.md`
- `docs/planning/ux-design.md`

### AI process

- `docs/process/ai-log.md`
- `docs/process/ai-decisions.md`
- `docs/process/traceability.md`

### Testing and validation

- `docs/testing/functional-scope-validation.md`
- `docs/testing/qa-test-report.md`
- `docs/testing/ux-validation.md`
- `docs/testing/code-architecture-review.md`
- `docs/testing/evidence/`
