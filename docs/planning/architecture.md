---
title: "TripWeaver Norway – Architecture Document"
version: "1.0"
status: "Current implementation baseline"
updated: "2026-11-30"
course: "IBE160 – Programmering med KI"
team: "G103 – Team Alpha Omega"
product: "TripWeaver Norway"
---

# TripWeaver Norway – Architecture Document

## 1. Purpose

This document describes the technical architecture of the TripWeaver Norway MVP developed for IBE160.

The purpose is to explain:

- how the application is structured
- how the frontend and backend communicate
- how the planning engine is organised
- how external APIs are isolated
- how travel data flows through the system
- how trips are stored
- how configuration and API credentials are handled
- how failures from external services should be managed
- how the architecture supports future development

This document describes the architecture of the application that currently exists rather than the larger long-term TripWeaver AI vision.

---

# 2. Architecture Goals

The architecture is designed around the following goals.

### AG-01 – Separation of concerns

Frontend presentation, planning logic and external API integrations should be kept separate.

### AG-02 – Replaceable external providers

External services should be accessed through provider modules rather than directly throughout the application.

This makes it easier to replace one provider without rewriting the complete application.

### AG-03 – Graceful failure

Failure of one external provider should not unnecessarily crash the complete application.

### AG-04 – Maintainable planning logic

Trip-planning functionality should be organised into focused modules instead of one large server file.

### AG-05 – Safe configuration

API credentials and secrets must remain outside committed source code.

### AG-06 – AI independence

Core travel-planning functionality should remain usable without requiring an LLM for every operation.

### AG-07 – Traceability

Major architectural components should be traceable to requirements, stories, implementation files and tests.

---

# 3. High-Level Architecture

TripWeaver Norway uses a modular client-server architecture.

The main architecture consists of four layers:

1. **Frontend**
2. **Backend / application server**
3. **Planning layer**
4. **Provider integration layer**

A simplified architecture is:

```text
┌───────────────────────────────┐
│            User               │
└───────────────┬───────────────┘
                │
                ▼
┌───────────────────────────────┐
│          Frontend             │
│                               │
│ public/index.html             │
│ public/js/pages/*             │
│ public/js/api.js              │
│ public/js/map.js              │
│ public/js/ui.js               │
│ public/js/state.js            │
└───────────────┬───────────────┘
                │ HTTP
                ▼
┌───────────────────────────────┐
│        Node.js Backend        │
│                               │
│ server/server.js              │
│ server/lib/*                  │
└───────────────┬───────────────┘
                │
        ┌───────┴────────┐
        ▼                ▼
┌───────────────┐  ┌─────────────────┐
│ Planner Layer │  │ Provider Layer  │
│               │  │                 │
│ engine.js     │  │ met.js          │
│ schedule.js   │  │ entur.js        │
│ context.js    │  │ avinor.js       │
│ costs.js      │  │ osm.js          │
│ refine.js     │  │ osrm.js         │
│ store.js      │  │ openmeteo.js    │
└───────┬───────┘  │ norgesbank.js   │
        │          │ wiki.js         │
        │          │ llm.js          │
        │          └────────┬────────┘
        │                   │
        ▼                   ▼
┌───────────────┐  ┌─────────────────┐
│ Local Data /  │  │ External APIs   │
│ Trip Storage  │  │ and services    │
└───────────────┘  └─────────────────┘
```

---

# 4. Frontend Architecture

The frontend is located primarily under:

```text
public/
```

The frontend is implemented as a browser-based interface using HTML, CSS and JavaScript.

## 4.1 Main frontend files

```text
public/
├── index.html
├── css/
│   └── app.css
│
├── js/
│   ├── api.js
│   ├── app.js
│   ├── charts.js
│   ├── icons.js
│   ├── lightband.js
│   ├── map.js
│   ├── state.js
│   ├── ui.js
│   │
│   └── pages/
│       ├── conditions.js
│       ├── destination.js
│       ├── explore.js
│       ├── flights.js
│       ├── home.js
│       ├── planning.js
│       ├── settings.js
│       ├── stays.js
│       ├── transport.js
│       ├── trip.js
│       └── trips.js
│
└── vendor/
    └── leaflet/
```

## 4.2 Frontend responsibilities

The frontend is responsible for:

- displaying destinations
- collecting user input
- navigating between application views
- displaying trip information
- presenting weather information
- presenting transport and flight information
- displaying maps
- displaying accommodation information
- showing planned itineraries
- displaying errors and loading states
- maintaining temporary client-side state
- communicating with the backend

---

# 5. Frontend Page Structure

The application separates major areas into page-specific JavaScript modules.

### `home.js`

Handles the application's primary home experience.

### `explore.js`

Supports destination discovery and exploration.

### `destination.js`

Displays information about a selected destination.

### `planning.js`

Supports the trip-planning workflow.

### `trip.js`

Displays detailed information for a single trip.

### `trips.js`

Displays saved or available trips.

### `conditions.js`

Displays weather and travel-condition information.

### `transport.js`

Displays transportation-related information.

### `flights.js`

Displays aviation and flight-related information.

### `stays.js`

Displays accommodation-related information.

### `settings.js`

Handles configurable application settings.

This page-based structure keeps view-specific logic outside the main application file.

---

# 6. Shared Frontend Modules

## `api.js`

Responsible for communication between the frontend and backend.

Conceptually:

```text
Frontend page
     ↓
api.js
     ↓
HTTP request
     ↓
Node backend
```

Pages should avoid implementing provider-specific network logic directly.

---

## `map.js`

Contains shared map functionality.

The application includes Leaflet resources under:

```text
public/vendor/leaflet/
```

Mapping functionality can use geographic data returned from the backend and provider layer.

---

## `state.js`

Provides shared frontend application state.

This prevents individual pages from independently maintaining conflicting representations of important application state.

---

## `ui.js`

Contains reusable user-interface behaviour.

Shared UI behaviour should be placed here instead of duplicated across individual pages where appropriate.

---

# 7. Backend Architecture

The backend is located under:

```text
server/
```

The main server entry point is:

```text
server/server.js
```

The backend acts as the central connection between:

- the browser
- planning logic
- external APIs
- configuration
- local application data

The frontend should not need to know how individual travel-data providers work.

Instead:

```text
Frontend
   ↓
Backend
   ↓
Provider / Planner
```

---

# 8. Backend Utility Layer

Shared backend utilities are located in:

```text
server/lib/
```

Current modules include:

```text
server/lib/cache.js
server/lib/http.js
server/lib/settings.js
server/lib/solar.js
server/lib/util.js
```

## `cache.js`

Provides caching functionality for external information.

Caching can reduce:

- repeated API requests
- external API load
- response time
- risk of reaching provider rate limits

Generated cache files are runtime artefacts and should not form part of the final source-code repository unless explicitly required as labelled fixtures.

---

## `http.js`

Provides reusable HTTP-related functionality for communication with external services.

Centralising HTTP behaviour reduces duplicated request code across provider modules.

---

## `settings.js`

Handles server configuration.

Configuration should include values such as:

- optional API credentials
- service configuration
- feature settings
- environment-specific values

Secrets must not be hard-coded.

---

## `solar.js`

Contains solar/daylight-related functionality.

This can support travel information where daylight or sunset conditions are relevant.

---

## `util.js`

Contains common reusable backend functionality that does not belong to one individual provider or planner module.

---

# 9. Planning Layer

The planning layer is located under:

```text
server/planner/
```

Its responsibility is to transform travel information into useful planning state.

Current modules include:

```text
booking.js
catalog.js
context.js
costs.js
destinations.js
engine.js
parse.js
refine.js
schedule.js
store.js
```

---

# 10. Planning Components

## `engine.js`

Acts as a central component of the planning process.

The planning engine coordinates relevant planning modules to produce or update a trip plan.

Conceptually:

```text
Trip request
    ↓
Context
    ↓
Planning engine
    ↓
Schedule / destination / cost logic
    ↓
Trip result
```

---

## `context.js`

Builds or maintains the context required during planning.

Context may include:

- destination
- dates
- existing trip information
- preferences
- available provider information
- planning constraints

---

## `parse.js`

Supports interpretation and structuring of planning input.

Where natural-language or flexible user input is used, parsing should convert input into structured information that other modules can validate.

---

## `schedule.js`

Contains itinerary and scheduling functionality.

Scheduling logic is kept separate from UI rendering so that planning can be tested independently.

---

## `refine.js`

Supports adjustments or refinements to an existing plan.

The goal is to avoid rebuilding unrelated parts of a trip when only one part needs to change.

---

## `costs.js`

Handles travel cost estimation.

Cost values should be treated as estimates unless supported by an appropriate current provider response.

---

## `destinations.js`

Contains destination-related planning functionality.

This module may combine internal destination information with external provider data.

---

## `catalog.js`

Provides catalogue-style data or information used by planning functionality.

---

## `booking.js`

Supports booking-related planning or provider handoff logic.

For the IBE160 MVP, this module must not be interpreted as evidence that TripWeaver performs completed direct bookings.

The current scope is planning and provider handoff.

---

## `store.js`

Handles trip persistence.

Trip storage is separated from itinerary generation so persistence logic can be changed later without rewriting the planning engine.

---

# 11. Persistence Architecture

The current MVP does not require a separate production database.

Trip persistence is handled through the existing application storage layer:

```text
server/planner/store.js
```

Therefore the current architecture is:

```text
Planner
   ↓
Store abstraction
   ↓
Current local persistence
```

A dedicated database is not required for the current course MVP unless the team later chooses to introduce one.

This decision reduces:

- setup complexity
- deployment complexity
- authentication requirements
- database administration

### Limitation

Local persistence is appropriate for an MVP but should not automatically be treated as a scalable production architecture.

Possible future alternatives include:

- PostgreSQL
- SQLite
- cloud database services

These are future architectural options, not current implementation claims.

---

# 12. Provider Integration Layer

External travel-data integrations are located under:

```text
server/providers/
```

Current provider modules include:

```text
avinor.js
entur.js
google.js
llm.js
met.js
noaa.js
norgesbank.js
openmeteo.js
osm.js
osrm.js
serpapi.js
wiki.js
```

The provider layer is one of the most important architectural decisions in the project.

Instead of allowing planning modules to directly depend on external APIs, provider-specific logic is isolated.

This creates:

```text
Planner
   ↓
Provider interface/module
   ↓
External service
```

rather than:

```text
Planner
   ↓
Provider-specific API implementation everywhere
```

---

# 13. Provider Responsibilities

| Module          | Architectural role                    |
| --------------- | ------------------------------------- |
| `met.js`        | Norwegian weather information         |
| `openmeteo.js`  | Additional weather information        |
| `noaa.js`       | Additional weather/environmental data |
| `entur.js`      | Public-transport information          |
| `avinor.js`     | Aviation-related information          |
| `osm.js`        | Geographic/location information       |
| `osrm.js`       | Route calculation                     |
| `norgesbank.js` | Currency/exchange-rate information    |
| `wiki.js`       | Destination/background information    |
| `google.js`     | Optional Google-related integration   |
| `serpapi.js`    | Optional external search integration  |
| `llm.js`        | Optional LLM integration              |

A provider module existing in the repository does not automatically mean the associated external service is required for the core MVP.

Optional integrations must fail gracefully.

---

# 14. External API Strategy

TripWeaver Norway should prefer:

1. official APIs
2. permitted public APIs
3. open data services
4. clearly documented fallback behaviour

External data must not automatically be considered verified.

For example:

```text
Weather forecast
≠
Guaranteed future weather
```

and:

```text
Hotel found online
≠
Hotel available for booking
```

and:

```text
Flight information found
≠
Ticket booked
```

---

# 15. Data Flow

A typical destination request may follow this flow:

```text
1. User selects a destination
        ↓
2. Frontend page handles the action
        ↓
3. public/js/api.js sends HTTP request
        ↓
4. server/server.js receives request
        ↓
5. Backend selects planner/provider
        ↓
6. Provider requests external information
        ↓
7. Provider normalises response
        ↓
8. Backend returns structured response
        ↓
9. Frontend renders information
```

A planning request follows a similar flow:

```text
User input
   ↓
Frontend
   ↓
Backend
   ↓
Parse / context
   ↓
Planning engine
   ↓
Destination + schedule + cost logic
   ↓
Optional provider information
   ↓
Trip result
   ↓
Storage
   ↓
Frontend trip view
```

---

# 16. AI Architecture

TripWeaver contains:

```text
server/providers/llm.js
```

The LLM is treated as a provider rather than the application's central architecture.

This is intentional.

The architecture should not be:

```text
User
 ↓
LLM
 ↓
Everything
```

Instead:

```text
User
 ↓
Application logic
 ↓
Optional LLM assistance
 ↓
Validation / planning logic
 ↓
Result
```

The LLM may help with:

- interpreting flexible user requests
- suggestions
- explanation
- refinement
- generating alternatives

The LLM should not be used as the authoritative source for:

- flight availability
- weather
- transport departures
- opening hours
- hotel availability
- booking confirmation
- currency rates

Where reliable structured sources exist, those should be preferred.

---

# 17. Configuration and Secrets

The project includes:

```text
.env.example
```

This file documents expected configuration without containing real secrets.

Real credentials should be stored in:

```text
.env
```

or equivalent local environment configuration.

The real `.env` file must not be committed.

### Rule

```text
.env.example  → Git repository
.env          → Local machine only
```

API keys must never be placed in:

- frontend JavaScript
- committed configuration
- documentation screenshots
- test logs
- Git history

---

# 18. Caching Strategy

The application includes a cache layer through:

```text
server/lib/cache.js
```

Cached external responses can improve:

- performance
- resilience
- API quota usage

However, cached data introduces freshness considerations.

Therefore cached external information should not automatically be described as current live information.

Runtime cache data should normally be excluded from Git.

---

# 19. Error Handling

External services are unreliable by nature.

The architecture therefore expects failures such as:

- timeout
- unavailable provider
- rate limiting
- invalid API credential
- incomplete response
- malformed data
- no result for selected destination

Provider failures should be converted into controlled application states.

Expected pattern:

```text
Provider request
       ↓
Success? ─── Yes ──→ Normalised result
       │
       No
       ↓
Controlled error/fallback
       ↓
Backend response
       ↓
User-facing explanation
```

The application must not silently replace missing provider information with invented facts.

---

# 20. Frontend Error States

The frontend should provide states for:

- loading
- success
- empty response
- unavailable data
- invalid input
- provider failure

Example:

Instead of:

> No weather.

Prefer:

> Weather information is currently unavailable. Your trip has still been saved and other planning features remain available.

---

# 21. Security Architecture

The MVP does not process direct payments.

This significantly reduces the security scope.

The main current security concerns are:

- API-key protection
- safe handling of external data
- input validation
- preventing secrets from entering Git
- avoiding sensitive information in logs

External provider responses should not automatically be trusted.

Where applicable:

```text
External input
      ↓
Validation
      ↓
Normalisation
      ↓
Application use
```

---

# 22. Deployment and Runtime

TripWeaver Norway runs as a Node.js web application.

Current local startup uses:

```bash
node server/server.js --open
```

The server serves the application and exposes the functionality needed by the frontend.

The architecture does not require separate frontend and backend development servers for the current MVP.

This keeps local setup simple for:

- developers
- group members
- reviewers
- sensor

---

# 23. Repository Structure

Recommended final project structure:

```text
TripWeaver-Norway/
│
├── .env.example
├── README.md
│
├── public/
│   ├── index.html
│   ├── css/
│   ├── fonts/
│   ├── img/
│   ├── js/
│   └── vendor/
│
├── server/
│   ├── server.js
│   │
│   ├── lib/
│   │   ├── cache.js
│   │   ├── http.js
│   │   ├── settings.js
│   │   ├── solar.js
│   │   └── util.js
│   │
│   ├── planner/
│   │   ├── booking.js
│   │   ├── catalog.js
│   │   ├── context.js
│   │   ├── costs.js
│   │   ├── destinations.js
│   │   ├── engine.js
│   │   ├── parse.js
│   │   ├── refine.js
│   │   ├── schedule.js
│   │   └── store.js
│   │
│   └── providers/
│       ├── avinor.js
│       ├── entur.js
│       ├── google.js
│       ├── llm.js
│       ├── met.js
│       ├── noaa.js
│       ├── norgesbank.js
│       ├── openmeteo.js
│       ├── osm.js
│       ├── osrm.js
│       ├── serpapi.js
│       └── wiki.js
│
└── docs/
    ├── planning/
    ├── process/
    └── testing/
```

Generated cache data and unnecessary runtime binaries should not be considered part of the source architecture.

---

# 24. Important Architecture Decisions

## ADR-01 – Node.js backend

**Decision:** Use the existing Node.js server architecture.

**Reason:**

- the current application already uses it
- frontend and backend can run together
- simple local startup
- JavaScript across major parts of the system
- suitable for external HTTP API integrations

---

## ADR-02 – Browser-based frontend without a large framework

**Decision:** Continue using the existing modular JavaScript frontend for the MVP.

**Reason:**

- already implemented
- avoids a framework migration close to delivery
- keeps deployment simple
- page-specific modules already provide structure

---

## ADR-03 – Provider abstraction

**Decision:** External APIs remain isolated in `server/providers/`.

**Reason:**

- reduces vendor coupling
- improves maintainability
- simplifies error handling
- makes providers easier to test and replace

---

## ADR-04 – Separate planning layer

**Decision:** Core travel-planning logic remains in `server/planner/`.

**Reason:**

- planning logic can be developed independently from UI
- planner code is easier to test
- external provider logic does not need to dominate scheduling logic

---

## ADR-05 – LLM as optional provider

**Decision:** AI is an optional service rather than the only planning mechanism.

**Reason:**

- application remains demonstrable without an AI key
- structured APIs are more trustworthy for factual travel information
- lowers cost and reliability risk
- supports demo/fallback mode

---

## ADR-06 – No direct booking in MVP

**Decision:** TripWeaver Norway may support provider information and handoff, but direct purchasing is outside the IBE160 MVP.

**Reason:**

- commercial APIs may require contracts
- payment handling introduces large security requirements
- live availability cannot be guaranteed
- focusing on planning produces a more realistic working project

---

## ADR-07 – No production database required for MVP

**Decision:** Continue using the existing trip storage abstraction for the course version.

**Reason:**

- reduces unnecessary infrastructure
- current application already has persistence logic
- accounts are not a required MVP feature

A database can be introduced later if requirements change.

---

# 25. Trade-Offs

The chosen architecture prioritises:

**simplicity and working functionality**

over:

**large-scale production infrastructure**

This means the current architecture intentionally does not include:

- microservices
- payment infrastructure
- complex authentication
- distributed databases
- event-driven infrastructure
- container orchestration

These technologies could be appropriate for a much larger commercial TripWeaver platform, but they would add unnecessary complexity to the current course project.

---

# 26. Known Limitations

The architecture currently has several limitations.

### External-service dependency

Some functionality depends on third-party services.

### Local persistence

Current trip storage is suitable for the MVP but is not intended as proof of a production-scale database architecture.

### Optional provider configuration

Not all provider modules may be configured on every developer machine.

### No direct booking confirmation

The application cannot treat planning results as confirmed reservations.

### AI reliability

LLM-generated suggestions can be inaccurate and must not replace verified provider data.

---

# 27. Testing Implications

The modular architecture allows separate testing of:

### Planner

Examples:

- scheduling
- parsing
- cost calculation
- trip refinement

### Providers

Examples:

- successful response
- provider unavailable
- malformed external data
- timeout

### Backend

Examples:

- valid request
- invalid request
- unavailable provider
- missing optional configuration

### Frontend

Examples:

- page navigation
- empty states
- error states
- map rendering
- trip display

### End-to-end

Example:

```text
Create trip
→ destination
→ weather
→ planning
→ transportation
→ trip overview
```

---

# 28. Traceability

Architecture decisions should connect to requirements and implementation.

| Architecture area | Example implementation             | Relevant requirements          |
| ----------------- | ---------------------------------- | ------------------------------ |
| Frontend          | `public/js/pages/`                 | Usability / trip presentation  |
| Backend           | `server/server.js`                 | Reliability / API coordination |
| Planning          | `server/planner/`                  | Trip planning and itinerary    |
| Weather           | `providers/met.js`, `openmeteo.js` | Weather requirements           |
| Transport         | `providers/entur.js`               | Transportation requirements    |
| Flights           | `providers/avinor.js`              | Flight information             |
| Map               | `map.js`, `osm.js`, `osrm.js`      | Maps and routing               |
| Storage           | `planner/store.js`                 | Save/reopen trip               |
| AI                | `providers/llm.js`                 | Optional AI assistance         |
| Configuration     | `.env.example`, `settings.js`      | Secrets and reproducibility    |

Current implementation evidence includes:

**Commit:** `427836d`  
**Description:** `feat: add TripWeaver Norway MVP`

**Pull Request:** PR #5

Future architecture-related changes should preferably use focused commits.

Example:

```text
refactor(ADR-03): centralise provider error handling
```

---

# 29. Future Architecture

If TripWeaver develops beyond the course project, future architecture could introduce:

- production database
- user authentication
- cloud deployment
- background jobs
- provider monitoring
- booking partner integrations
- structured AI tool calling
- more advanced itinerary optimisation
- automated integration testing
- caching infrastructure
- international destination support

These are future possibilities and are not requirements for the current MVP.

---

# 30. Architecture Summary

TripWeaver Norway uses a straightforward modular architecture:

```text
Frontend
   ↓
Node.js Backend
   ↓
Planning Layer
   ↙           ↘
Storage       Provider Layer
                  ↓
             External APIs
```

The most important architectural principles are:

- separate UI from planning logic
- separate provider-specific code from planner logic
- use structured external data for factual information
- treat AI as an assistant rather than a source of truth
- fail gracefully when external providers are unavailable
- keep secrets outside source control
- keep the application reproducible for reviewers
- prioritise a working MVP over unnecessary production complexity

This architecture supports the current TripWeaver Norway MVP while leaving room for future expansion without requiring the course project to implement the full long-term TripWeaver AI platform.

---

**End of TripWeaver Norway Architecture Document v1.0**
